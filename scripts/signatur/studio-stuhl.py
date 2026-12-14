"""Original furniture study: photometric posters and the browser-ready chair from one model."""
import bpy, math, sys
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi
out=Path(__file__).resolve().parents[2]/'assets/img/signatur'
renders=Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else Path('/tmp/bd-signatur')
renders.mkdir(parents=True,exist_ok=True)
selected=set(sys.argv[sys.argv.index('--')+2:]) if '--' in sys.argv else set()
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
s=bpy.context.scene
def material(name,col,r=.44,m=0,texture=None):
 mat=bpy.data.materials.new(name); mat.diffuse_color=(*col,1);mat.use_nodes=True
 n=mat.node_tree.nodes; l=mat.node_tree.links; p=n.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*col,1);p.inputs['Roughness'].default_value=r;p.inputs['Metallic'].default_value=m
 if texture:
  coord=n.new('ShaderNodeTexCoord');mapping=n.new('ShaderNodeVectorMath');mapping.operation='MULTIPLY'
  l.new(coord.outputs['Generated'],mapping.inputs[0]); mapping.inputs[1].default_value=texture
  noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=8;noise.inputs['Detail'].default_value=3
  l.new(mapping.outputs[0],noise.inputs['Vector']);ramp=n.new('ShaderNodeValToRGB')
  ramp.color_ramp.elements[0].position=.15;ramp.color_ramp.elements[0].color=(*[x*.43 for x in col],1)
  ramp.color_ramp.elements[1].position=.91;ramp.color_ramp.elements[1].color=(*[x*1.52 for x in col],1)
  l.new(noise.outputs['Fac'],ramp.inputs[0]);l.new(ramp.outputs[0],p.inputs['Base Color'])
  bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.22;bump.inputs['Distance'].default_value=.013
  l.new(noise.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs[0],p.inputs['Normal'])
 return mat
wood=material('Smoked walnut',(.164,.069,.032),.31,texture=(.65,26,13))
leg=material('Walnut long grain',(.115,.046,.023),.42,texture=(10,15,.55))
leather=material('Saddle leather',(.255,.108,.051),.47,texture=(40,36,19))
bronze=material('Brushed copper join',(.56,.259,.126),.26,.78)
floor=material('Dark studio floor',(.064,.046,.039),.38,texture=(2,2,.75))
wall=material('Dark plaster studio wall',(.039,.032,.028),.59,texture=(3,3,3))
parts=[]
def finish(o,name,mat,bw=.045,take=True):
 o.name=name;o.data.materials.append(mat)
 if bw:
  mod=o.modifiers.new('Soft manufactured edge','BEVEL');mod.width=bw;mod.segments=3
  o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 if take:parts.append(o)
 return o
def cube(name,xyz,size,mat,bw=.045,take=True):
 bpy.ops.mesh.primitive_cube_add(size=1,location=xyz);o=bpy.context.object
 o.dimensions=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return finish(o,name,mat,bw,take)
def beam(name,a,b,w,d,mat):
 a,b=Vector(a),Vector(b)
 ob=cube(name,(a+b)*.5,(w,d,(b-a).length),mat,.035)
 ob.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
 return ob
def mesh(name,v,f,mat,bevel=.020):
 m=bpy.data.meshes.new(name);m.from_pydata(v,[],f);m.update()
 o=bpy.data.objects.new(name,m);s.collection.objects.link(o)
 for poly in m.polygons:poly.use_smooth=True
 return finish(o,name,mat,bevel)
def upholstered(name,z,wide,long,thick,mat):
 v=[];f=[];oct=56
 for k in range(7):
  a=-pi/2+pi*k/6;rr=.83+.17*cos(a)
  for j in range(oct):
   q=2*pi*j/oct;x=cos(q);y=sin(q)
   v.append((wide*.5*rr*math.copysign(abs(x)**.48,x),-.13+long*.5*rr*math.copysign(abs(y)**.52,y),z+sin(a)*thick/2))
 f.append(tuple(range(oct-1,-1,-1)))
 for j in range(6):
  for i in range(oct):f.append((j*oct+i,j*oct+(i+1)%oct,(j+1)*oct+(i+1)%oct,(j+1)*oct+i))
 f.append(tuple(6*oct+i for i in range(oct)))
 return mesh(name,v,f,mat,0)
for k in [-1,1]:
 beam('Front leg',(.89*k,-.87,.06),(.76*k,-.78,1.58),.16,.19,leg)
 beam('Rear leg',(.93*k,.89,.06),(.75*k,.63,1.52),.17,.20,leg)
 beam('Back support',(.75*k,.62,1.40),(.67*k,.99,2.50),.15,.18,leg)
 beam('Side frame',(.76*k,-.84,1.51),(.77*k,.77,1.48),.17,.20,wood)
 beam('Side stretcher',(.84*k,-.79,.73),(.86*k,.78,.70),.09,.115,leg)
 for x,z in [(.71*k,2.37),(.71*k,2.23)]:
  bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=.037,depth=.014,location=(x,1.035,z),rotation=(pi/2,0,0))
  finish(bpy.context.object,'Copper pin, rear view',bronze,.007)
 cube('Copper splice',(.71*k,.999,2.30),(.140,.042,.32),bronze,.035)
beam('Front apron',(-.79,-.79,1.50),(.79,-.79,1.50),.18,.19,wood)
beam('Rear apron',(-.79,.66,1.47),(.79,.66,1.47),.17,.18,wood)
upholstered('Walnut underframe',1.62,1.84,1.78,.11,wood)
upholstered('Leather seat',1.71,1.84,1.77,.23,leather)
verts=[]; faces=[];nx=34;nz=12
for i in range(nx+1):
 x=2*i/nx-1
 for j in range(nz+1):
  t=j/nz;z=2.16+t*.57+.12*(1-x*x)
  verts.append((.96*x,.93-.22*x*x+.13*t,z))
for i in range(nx):
 for j in range(nz):
  k=i*(nz+1)+j;faces.append((k,k+1,k+nz+2,k+nz+1))
back=mesh('Bentwood backrest',verts,faces,wood,0)
solid=back.modifiers.new('Bentwood thickness','SOLIDIFY');solid.thickness=.092
edge=back.modifiers.new('Touch edge','BEVEL');edge.width=.024;edge.segments=3
bpy.ops.object.select_all(action='DESELECT')
for ob in parts:ob.location.z-=1.4;ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'studio-stuhl.glb'),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_materials='EXPORT')
for ob in parts:ob.location.z+=1.4
cube('Floor',(0,0,-.08),(200,200,.15),floor,0,False)
cube('Back wall',(0,8.5,5),(100,.16,10),wall,0,False)
def aim(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def lamp(name,xyz,energy,color,width,high,target):
 bpy.ops.object.light_add(type='AREA',location=xyz);o=bpy.context.object; o.name=name
 o.data.energy=energy;o.data.color=color;o.data.shape='RECTANGLE';o.data.size=width;o.data.size_y=high;aim(o,target)
lamp('Window key',(3.7,-2.8,5.7),580,(1,.84,.69),3.7,2.8,(0,0,1.3))
lamp('Copper edge',(-.2,3.8,4.8),460,(1,.72,.51),2.6,1.7,(0,0,1.4))
lamp('Fill',(-4.3,-1.7,2.7),80,(.78,.83,1),3,3,(0,0,1.4))
s.world.use_nodes=True
w=s.world.node_tree.nodes.get('Background');w.inputs[0].default_value=(.24,.19,.16,1);w.inputs[1].default_value=.26
bpy.ops.object.camera_add();s.camera=bpy.context.object
s.render.engine='CYCLES';s.cycles.samples=32;s.cycles.use_denoising=False
s.cycles.max_bounces=5;s.render.threads_mode='FIXED';s.render.threads=5
s.render.resolution_x=1140;s.render.resolution_y=795;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
for name,xyz,target,lens in [
 ('stuhl-vorn',(4.55,-6.8,3.30),(0,0,1.30),60),
 ('stuhl-hinten',(-4.8,6.45,3.00),(0,0,1.37),61),
 ('stuhl-detail',(2.30,3.65,2.96),(.54,.91,2.35),113),
]:
 if selected and name not in selected: continue
 s.camera.location=xyz;aim(s.camera,target);s.camera.data.lens=lens
 s.render.filepath=str(renders/(name+'.png'));bpy.ops.render.render(write_still=True)
