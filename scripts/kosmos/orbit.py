"""Generate the Orbit installation (Blender 4.3+) and four transparent render passes."""
import bpy, math, sys
from pathlib import Path
from mathutils import Vector
from mathutils.noise import noise_vector
from math import sin, cos, pi
src = Path(__file__).resolve().parents[2]
dst = src / 'assets/img/kosmos'
staging = Path(sys.argv[-1]) if '--' in sys.argv else None
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
dst.mkdir(exist_ok=True, parents=True)

def mat(name, color, metallic=.0, rough=.35, emit=0):
    m=bpy.data.materials.new(name)
    m.use_nodes = True
    b=m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*color,1)
    b.inputs['Metallic'].default_value=metallic
    b.inputs['Roughness'].default_value=rough
    b.inputs['Emission Color'].default_value=(*color,1)
    b.inputs['Emission Strength'].default_value=emit
    return m,b
stone,bs=mat('Obsidian, Kupfer und Licht',(.25,.095,.063),.20,.46)
attr=stone.node_tree.nodes.new('ShaderNodeVertexColor')
attr.layer_name='Mineral'
stone.node_tree.links.new(attr.outputs['Color'], bs.inputs['Base Color'])
copper,_=mat('Poliertes Rosékupfer',(.64,.26,.12),.76,.25,.06)
fine,_=mat('Lichtfaden',(.86,.43,.21),.55,.27,.25)
ember,_=mat('Sternpunkte',(.99,.48,.21),.18,.4,1.1)

bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=.91)
orb=bpy.context.object
orb.name='Orbit • der glühende Kern'
orb.data.materials.append(stone)
colors=orb.data.color_attributes.new(name='Mineral',type='FLOAT_COLOR',domain='POINT')
for v in orb.data.vertices:
    n=v.co.normalized()
    x,y,z=n
    warp=noise_vector(n*3.1)
    grain=noise_vector(n*24)
    wave=sin(x*15 + y*6 - z*12 + 3.9*warp.x + 1.7*warp.z + 1.2*sin(8*z+3*y))
    ridge=max(0,(wave-.67)/.33)**3
    breakup=.45+.55*max(0,sin(y*43+z*28+warp.y*8))
    vein=ridge*breakup
    dust=max(0,grain.y+.14)
    v.co *= 1 + .044*warp.y + .018*grain.z - .036*ridge
    colors.data[v.index].color = (.037 + .061*dust + .70*vein, .023 + .025*dust + .235*vein, .034 + .021*dust + .096*vein, 1)
for p in orb.data.polygons: p.use_smooth=True

def sweep(name, points, radii, material, closed=False):
    cu=bpy.data.curves.new(name,'CURVE')
    cu.dimensions='3D'; cu.resolution_u=1; cu.bevel_resolution=2
    cu.bevel_depth=1
    sp=cu.splines.new('POLY'); sp.points.add(len(points)-1)
    sp.use_cyclic_u=closed
    for p,co,r in zip(sp.points,points,radii): p.co=(*co,1);p.radius=r
    obj=bpy.data.objects.new(name,cu); scene.collection.objects.link(obj)
    obj.data.materials.append(material)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True); bpy.context.view_layer.objects.active=obj
    bpy.ops.object.convert(target='MESH')
    for p in obj.data.polygons: p.use_smooth=True

# Irregular tapered strokes, not identical hoops: varied inclinations and smaller satellite arcs.
from mathutils import Euler
for i,(rad,tilt,span,phase,thick) in enumerate([
    (1.22,(.45,.38,-.31),2*pi-.35,.15,.028),
    (1.35,(.49,.49,-.37),2*pi-.82,1.65,.011),
    (1.48,(.40,.73,-.60),4.32,2.25,.011),
    (1.13,(-.58,.22,.47),3.72,-.63,.016),
    (1.57,(.42,.59,-.34),2.28,-.38,.009),
]):
    rot=Euler(tilt,'XYZ').to_matrix()
    coords=[]; widths=[]
    for j in range(172):
        t=j/171;a=phase+t*span
        r=rad*(1+.075*cos(2*a+.4*i)) + .07*(t-.5)
        coords.append(rot@Vector((r*cos(a), r*sin(a)*.94,.09*sin(a*2+i))))
        widths.append(thick*(.20+.80*sin(pi*t)**.52)*(.64+.36*sin(a+.7)**2))
    sweep('Kupferorbit %02d' % i,coords,widths,copper if i in (0,3) else fine)
    if i != 3:
        for j in (.10,.88):
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.023 if i<2 else .014,location=coords[int(j*171)])
            o=bpy.context.object;o.name='Funke';o.data.materials.append(ember)

# Single self-contained model, no embedded blob/external textures needed.
bpy.ops.export_scene.gltf(filepath=str(dst/'orbit.glb'), export_format='GLB', export_yup=True, export_materials='EXPORT',
                          export_vertex_color='MATERIAL', export_cameras=False, export_lights=False)
if not staging: sys.exit()
staging.mkdir(parents=True,exist_ok=True)
scene.render.engine='CYCLES'; scene.cycles.samples=44; scene.cycles.use_denoising=False
scene.render.threads_mode='FIXED'; scene.render.threads=8
scene.cycles.max_bounces=4
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.world.use_nodes=True; scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.24,.15,.17,1)
scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.5
scene.view_settings.view_transform='AgX'

def point(o,target): o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
for idx,(pos,energy,size,color) in enumerate([
    ((-3,-2,4),720,3.8,(1,.70,.48)), ((1,4,2),1050,2.9,(1,.52,.33)), ((4,-1,1),670,2.7,(1,.70,.56)), ((-3,-5,-3),165,4.0,(.72,.56,1)),
]):
    data=bpy.data.lights.new('Softbox '+str(idx),'AREA');data.energy=energy;data.shape='DISK';data.size=size;data.color=color
    obj=bpy.data.objects.new(data.name,data);scene.collection.objects.link(obj);obj.location=pos;point(obj,(0,0,0))
cam=bpy.data.cameras.new('Perspective'); camera=bpy.data.objects.new('Perspective',cam);scene.collection.objects.link(camera);scene.camera=camera
scene.render.resolution_x=970;scene.render.resolution_y=970
for name,pos,lens,target in [
    ('front',(2.85,-5.7,1.66),53,(0,0,0)),
    ('side',(-5.3,-2.05,2.35),54,(0,0,0)),
    ('detail',(2.8,-3.08,.67),69,(.12,-.20,.12)),
]:
    camera.location=pos;cam.lens=lens;point(camera,target)
    scene.render.filepath=str(staging/(name+'.png'));bpy.ops.render.render(write_still=True)
