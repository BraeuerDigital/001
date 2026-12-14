"""Parametric walnut chair. Blender 4.3+, no linked textures or remote assets.

blender -b -t 5 -P scripts/signatur/studio-stuhl.py -- /tmp/bd-signatur
Pass a shot name as the second argument to render just one angle.
"""
import math
import sys
from pathlib import Path
from math import cos, sin, pi
import bpy
import bmesh
import numpy as np
from mathutils import Vector

OUT = Path(__file__).resolve().parents[2] / "assets/img/signatur"
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
work = Path(args[0]) if args else Path("/tmp/bd-signatur")
work.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
parts = []
feet = []
rng = np.random.default_rng(42)


def noise(u, v, nx, ny):
    """Smooth interpolated value noise, stable across renders."""
    field = rng.normal(0, 1, (ny + 1, nx + 1))
    u, v = u * nx, v * ny
    i, j = np.floor(u).astype(int) % nx, np.floor(v).astype(int) % ny
    a, b = u % 1, v % 1
    a, b = a*a*(3-2*a), b*b*(3-2*b)
    return ((1-a)*field[j,i] + a*field[j,i+1])*(1-b) + ((1-a)*field[j+1,i] + a*field[j+1,i+1])*b


def texture(name, rgb, alpha=None):
    """Bake the same grain into Blender and the embedded browser material."""
    h, w = rgb.shape[:2]
    data = np.ones((h, w, 4), dtype=np.float32)
    data[:, :, :3] = np.clip(rgb, 0, 1)
    if alpha is not None:
        data[:, :, 3] = np.clip(alpha, 0, 1)
    img = bpy.data.images.new(name, width=w, height=h, alpha=alpha is not None)
    img.pixels.foreach_set(data.ravel())
    img.file_format = "PNG" if alpha is not None else "JPEG"
    img.filepath_raw = str(work / (name + (".png" if alpha is not None else ".jpg")))
    img.save(quality=88)
    return bpy.data.images.load(img.filepath_raw)


def walnut_grain():
    v, u = np.mgrid[0:512, 0:768] / np.array([512,768])[:,None,None]
    # Bent cathedrals under finer, longitudinal pores. Every part gets its own UV cut.
    t = v + .019*noise(u,v,3,4) + .002*noise(u,v,9,10) + .007*np.sin(10*u+7*v)
    t += .052*np.exp(-((u-.59)**2/.017 + (v-.54)**2/.065))
    late = .5 + .5*np.cos(2*pi*(t*34 + .75*noise(u,t,2,7)))
    g = 1 + .095*noise(u,t,3,13) + .067*noise(u,t,6,104) + .058*noise(u,t,9,350)
    g += .024*noise(u,t,37,240) + .021*rng.normal(size=t.shape) - .127*late**8
    return texture("Walnut", g[:,:,None]*[.413,.246,.156])


def hide_grain():
    v, u = np.mgrid[0:256, 0:256] / 256
    g = 1 + .035*noise(u,v,5,4) + .011*noise(u,v,33,23) + .025*rng.normal(size=u.shape)
    return texture("Saddle", g[:,:,None]*[.605,.345,.216])


def material(name, color, rough=.42, metal=0, image=None, alpha=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bs = nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (*color,1)
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metal
    if image:
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = image
        if alpha:
            links.new(tex.outputs["Alpha"], bs.inputs["Alpha"])
            mat.surface_render_method = "BLENDED"
            mat.use_backface_culling = True
        else:
            links.new(tex.outputs["Color"], bs.inputs["Base Color"])
    return mat


wood = material("Oiled black walnut", (.12,.05,.024), .44, image=walnut_grain())
leather = material("Chestnut aniline leather", (.31,.10,.043), .43, image=hide_grain())
copper = material("Brushed copper", (.75,.35,.18), .28, .85)
edge = material("Saddle welt", (.134,.041,.018), .41)
rim = material("Burnished recess", (.042,.013,.008), .32, .72)


def mesh(name, verts, faces, mat, uv, export=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(data)
    bm.free()
    data.update()
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    data.materials.append(mat)
    layer = data.uv_layers.new(name="Grain")
    for p in data.polygons:
        p.use_smooth = True
        for i in p.loop_indices:
            layer.data[i].uv = uv[data.loops[i].vertex_index]
    if export:
        parts.append(obj)
    return obj


def loft(name, rows, mat, mapper, loop=False):
    n = len(rows[0])
    verts = [pt for row in rows for pt in row]
    faces = []
    for r in range(len(rows) if loop else len(rows)-1):
        a, b = n*r, n*((r+1) % len(rows))
        for j in range(n):
            k = (j+1) % n
            faces.append((a+j, a+k, b+k, b+j))
    if not loop:
        faces.extend([tuple(reversed(range(n))), tuple(range(len(verts)-n, len(verts)))])
    coords = [mapper(*v) for v in verts]
    return mesh(name, verts, faces, mat, coords)


def expo(v, e):
    return math.copysign(abs(v)**e, v)


def angles(n):
    return [2*pi*k/n for k in range(n)]


# The backrest and through connections share a curved reference surface.
def back_y(x,z):
    return .872 + .18*(z-2.52) - .304*x*x


def backrest():
    rows = []
    for depth, inset in [(-.041,.051),(-.040,.020),(-.032,.006),(-.016,0),(.016,0),(.033,.006),(.040,.02),(.041,.051)]:
        row = []
        for a in angles(48):
            u,v = expo(cos(a),.44),expo(sin(a),.46)
            x = u*(.948-inset+.071*v)
            z = 2.533+(.347-inset)*v+(.095+.009*v)*u*u
            row.append((x, back_y(x,z)+depth, z))
        rows.append(row)
    # Interior rings preserve the curved surface rather than triangulating a flat cap.
    for scale in [.83,.64,.44,.25,.10]:
        for end,d in [(0,-.041),(-1,.041)]:
            row = []
            for a in angles(48):
                u,v = expo(cos(a),.44)*scale,expo(sin(a),.46)*scale
                x = u*(.897+.071*v)
                z = 2.533+.296*v+(.095+.009*v)*u*u
                row.append((x,back_y(x,z)+d,z))
            if end == 0:
                rows.insert(0,row)
            else:
                rows.append(row)
    loft("Steam-bent walnut back", rows, wood, lambda x,y,z:(.5+.47*x,.5+(z-2.53)*.92))


def leg(k, rear):
    rows = []
    for z, r in [(0,.028),(.003,.033),(.011,.036),(.12,.037),(.7,.049),(1.2,.063),
                 (1.37,.071),(1.46,.071),(1.495,.068),(1.507,.057)]:
        x = k*(.834-.113*z/1.5)
        y = (.825-.259*z/1.5) if rear else (-.884+.153*z/1.5)
        if z == 0:
            feet.append((x,y))
        rows.append([(x+r*expo(cos(a),.85), y+r*1.12*expo(sin(a),.85),z) for a in angles(12)])
    if rear:
        rows = rows[:8]
        for z,r in [(1.55,.069),(1.72,.062),(2.03,.055),(2.24,.058),(2.37,.062),
                    (2.415,.057),(2.442,.040),(2.456,.014)]:
            t = (z-1.46)/.92
            x = k*(.724+.013*t)
            y = .575+.193*t-.022*sin(t*pi)
            rows.append([(x+r*cos(a), y+1.07*r*sin(a), z) for a in angles(12)])
    loft("Swept rear upright" if rear else "Turned front leg", rows, wood,
         lambda x,y,z:(.015+.37*z, .23+.95*(abs(x)-.7)+.28*(rear)+.14*(k>0)+.41*(abs(y)-.63)))


def apron(side, k):
    rows=[]
    for t in [-1,-.971,-.90,-.74,-.45,0,.45,.74,.90,.971,1]:
        z = 1.462-.034*t*t
        h = .056+.046*t**6
        row=[]
        for a in angles(12):
            q = .047*expo(cos(a),.38)
            p = z+h*expo(sin(a),.38)
            row.append((k*.722+q,-.084+.662*t,p) if side else (.726*t,(-.734 if k<0 else .568)+q,p))
        rows.append(row)
    loft("Shaped apron",rows,wood,lambda x,y,z:(.51+.50*(y if side else x),.28+.32*(k>0)+.88*(z-1.39)+(.14 if side else 0)))


def pad(a,r,h):
    u,v = expo(cos(a),.54),expo(sin(a),.54)
    return (.905*r*u*(1-.062*v), -.102+.813*r*v, 1.57+h+.051*r*r*u*u-.021*r*r*v)


def seat():
    rows=[]
    for r,h in [(.69,-.098),(.88,-.096),(.958,-.079),(.992,-.058),(1,-.033),
                (.999,-.012),(.986,.015),(.955,.046),(.87,.076),(.74,.085),(.57,.083),(.37,.080),(.16,.078)]:
        rows.append([pad(a,r,h) for a in angles(48)])
    uv=lambda x,y,z:(.5+x*.48,.54+y*.51)
    loft("Sculpted leather cushion", rows, leather, uv)
    piping=[]
    for t in angles(6):
        piping.append([pad(a,1+.006*cos(t),-.032+.005*sin(t)) for a in angles(56)])
    loft("Hand-rolled leather piping",piping,edge,uv,loop=True)


def rivet(k):
    x,z = k*.737,2.369
    y = back_y(x,z)
    for name,base,r,outward,mat in [
        ("Seat of rear fastener",.162,.052,1,rim),
        ("Copper head",.169,.047,1,copper),
        ("Inset front cap",-.043,.032,-1,copper)
    ]:
        rows=[]
        for h,rad in [(-.036 if mat==rim else -.012,.84),(-.007,1),(.001,1),(.005,.91),(.006,.66)]:
            rows.append([(x+r*rad*cos(a),y+base+outward*h+.20*r*rad*sin(a)-(.45 if outward<0 else .025)*k*r*rad*cos(a),
                          z+r*rad*sin(a)) for a in angles(20)])
        loft(name,rows,mat,lambda x,y,z:(.5+.48*x,.5+.3*(z-2.3)))


backrest()
seat()
for side in [-1,1]:
    leg(side,False)
    leg(side,True)
    apron(False,side)
    apron(True,side)
    rivet(side)


def contact_shadow():
    # Keep the feet grounded even in the lightweight, on-demand WebGL viewer.
    n=192
    y,x=(np.mgrid[0:n,0:n]/(n-1)-.5)*4.6
    alpha=.84*np.exp(-1.6*((x+.10)**2+y*y))
    for a,b in feet:
        d=((x-a)**2+(y-b)**2)
        alpha += .65*np.exp(-d/.011) + .32*np.exp(-d/.075)
    mask=texture("Shadow",np.ones((n,n,3)),alpha)
    m=material("Contact shadow",(0,0,0),1,image=mask,alpha=True)
    obj=mesh("Floor occlusion",[(-2.3,-2.3,0),(2.3,-2.3,0),(2.3,2.3,0),(-2.3,2.3,0)],
             [(0,1,2,3)],m,[(0,0),(1,0),(1,1),(0,1)])
    obj.hide_render=True


contact_shadow()
bpy.ops.object.select_all(action="DESELECT")
for ob in parts:
    ob.location.z -= 1.48
    ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT/"studio-stuhl.glb"),export_format="GLB",
                          use_selection=True,export_apply=True,export_yup=True,export_materials="EXPORT")
for ob in parts:
    ob.location.z += 1.48


def micrograin(mat, strength, distance, scale):
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bs = nodes.get("Principled BSDF")
    n=nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value=scale
    n.inputs["Detail"].default_value=2.2
    b=nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value=strength
    b.inputs["Distance"].default_value=distance
    links.new(n.outputs["Fac"], b.inputs["Height"])
    links.new(b.outputs["Normal"],bs.inputs["Normal"])


micrograin(leather,.22,.006,225)
micrograin(wood,.12,.002,125)
micrograin(copper,.10,.001,75)
floor_mat=material("Walnut floor",(.04,.023,.013),.51,image=wood.node_tree.nodes.get("Image Texture").image)
micrograin(floor_mat,.18,.011,100)
floor_bs=floor_mat.node_tree.nodes.get("Principled BSDF")
floor_tex=floor_mat.node_tree.nodes.get("Image Texture")
floor_tint=floor_mat.node_tree.nodes.new("ShaderNodeMixRGB")
floor_tint.blend_type="MULTIPLY"
floor_tint.inputs[0].default_value=1
floor_tint.inputs[2].default_value=(.20,.22,.23,1)
floor_mat.node_tree.links.new(floor_tex.outputs["Color"],floor_tint.inputs[1])
floor_mat.node_tree.links.new(floor_tint.outputs[0],floor_bs.inputs["Base Color"])
wall_mat=material("Studio",(.017,.010,.007),.78)
for i in range(-9,12):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,i*.53,-.051))
    o=bpy.context.object
    o.dimensions=(20,.529,.102)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(floor_mat)
    for l in o.data.loops:
        p=o.data.vertices[l.vertex_index].co
        o.data.uv_layers[0].data[l.index].uv=(p.x*.21+.81+i*.173, .50+p.y*.55+.21*sin(i))
    bevel=o.modifiers.new("Board edge","BEVEL")
    bevel.width=.004
    bevel.segments=2
bpy.ops.mesh.primitive_cube_add(size=1, location=(0,4.7,3.98))
wall=bpy.context.object
wall.dimensions=(80,.1,8)
wall.data.materials.append(wall_mat)


def aim(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat("-Z","Y").to_euler()


def lamp(name,xyz,energy,color,width,high,target):
    bpy.ops.object.light_add(type="AREA",location=xyz)
    ob=bpy.context.object
    ob.name=name
    ob.data.energy=energy
    ob.data.color=color
    ob.data.shape="RECTANGLE"
    ob.data.size=width
    ob.data.size_y=high
    aim(ob,target)


lamp("Window key",(3.9,-1.7,4.5),230,(1,.88,.76),1.5,2.4,(0,0,1.3))
lamp("Golden rim",(1.7,3.7,3.1),135,(1,.68,.44),.85,2.3,(0,0,1.4))
lamp("Book light",(-3.2,-2.2,3.8),118,(.88,.9,1),3,3,(0,0,1.5))
lamp("Skylight",(-2.5,2.6,4.5),95,(1,.85,.67),2.4,.75,(0,0,1.65))
# Real window shadows cast across the studio rather than overlaid in post.
bpy.ops.object.light_add(type="SUN",location=(10,3.0,5.4))
sun=bpy.context.object
sun.name="Late-afternoon light"
sun.data.energy=11
sun.data.angle=.022
sun.data.color=(1,.72,.48)
aim(sun,(0,0,0))
for lower,upper in [(-20,1.83),(2.22,2.40),(2.91,3.11),(3.70,3.87),(5.16,20)]:
    bpy.ops.mesh.primitive_cube_add(size=1,location=(4.86,0,(lower+upper)/2))
    bar=bpy.context.object
    bar.dimensions=(.023,36,upper-lower)
    bar.visible_camera=False
    bar.data.materials.append(wall_mat)
lamp("Rivet glint",(1.7,-3.1,2.6),13,(1,.90,.8),.48,2.6,(-.45,-.91,2.46))
scene.world.use_nodes=True
world=scene.world.node_tree.nodes.get("Background")
world.inputs[0].default_value=(.24,.19,.16,1)
world.inputs[1].default_value=.21
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object
scene.render.engine="CYCLES"
preview="preview" in args
scene.cycles.samples=7 if preview else 36
scene.cycles.use_denoising=False
scene.cycles.max_bounces=4
scene.render.threads_mode="FIXED"
scene.render.threads=6
scene.render.resolution_x=1140
scene.render.resolution_y=795
scene.render.resolution_percentage=60 if preview else 100
scene.render.image_settings.file_format="WEBP"
scene.render.image_settings.quality=78
# Conservative edge-aware sample filtering on CPU-only render nodes.
scene.use_nodes=True
tree=scene.node_tree
tree.nodes.clear()
source=tree.nodes.new("CompositorNodeRLayers")
soft=tree.nodes.new("CompositorNodeBilateralblur")
soft.iterations=2
soft.sigma_color=.078
soft.sigma_space=1.55
composite=tree.nodes.new("CompositorNodeComposite")
tree.links.new(source.outputs["Image"],soft.inputs[0])
tree.links.new(source.outputs["Image"],soft.inputs[1])
tree.links.new(soft.outputs[0],composite.inputs[0])
scene.view_settings.view_transform="AgX"
scene.view_settings.look="AgX - Medium High Contrast"
for name,angle,xyz,target,lens,fstop in [
    ("stuhl-vorn",-.53,(0,-8.9,2.70),(0,0,1.33),55,3.5),
    ("stuhl-hinten",pi+.62,(0,-8.9,2.82),(0,0,1.33),55,3.5),
    ("stuhl-detail",pi+.47,(0,-3.27,2.74),(-.34,-1.035,2.396),94,1.1),
]:
    if len(args)>1 and not preview and name not in args: continue
    for ob in parts:
        ob.rotation_euler.z=angle
    if name == "stuhl-detail":
        lamp("Macro strip",(1.40,-2.16,2.06),39,(1,.83,.68),.58,2,(-.34,-1.035,2.396))
        lamp("Macro softbox",(-1.40,-3.10,3.5),26,(1,.81,.62),.65,.21,(-.34,-1.035,2.396))
    cam.location=xyz
    aim(cam,target)
    cam.data.lens=lens
    cam.data.dof.use_dof=True
    cam.data.dof.focus_distance=(Vector(target)-cam.location).length
    cam.data.dof.aperture_fstop=fstop
    scene.render.filepath=str((work if preview else OUT)/(name+".webp"))
    bpy.ops.render.render(write_still=True)
