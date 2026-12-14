"""Bräuer.Digital / Raum für Wirkung. Original meshes, light and camera in Blender 4.3."""
import bpy, math, sys, os, json
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi
ROOT=Path(__file__).resolve().parents[2]; OUT=ROOT/'assets/img/atelier'; WORK=Path(os.environ.get("ATELIER_WORK","/tmp/bd-atelier")); WORK.mkdir(exist_ok=True)
OUT.mkdir(parents=True,exist_ok=True)
sc=bpy.context.scene
def material(n, rgb, metal=0, rough=.42, t=0):
 m=bpy.data.materials.new(n); m.diffuse_color=(*rgb,1); m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*rgb,1); p.inputs['Metallic'].default_value=metal; p.inputs['Roughness'].default_value=rough; p.inputs['Transmission Weight'].default_value=t; p.inputs['IOR'].default_value=1.48
 return m
def stone(n,col):
 m=material(n,col,0,.62); nt=m.node_tree; p=nt.nodes.get("Principled BSDF")
 tex=nt.nodes.new("ShaderNodeTexNoise");tex.inputs["Scale"].default_value=7; tex.inputs["Detail"].default_value=5; tex.inputs["Roughness"].default_value=.72
 r=nt.nodes.new("ShaderNodeValToRGB");r.color_ramp.elements[0].position=.15;r.color_ramp.elements[0].color=(*[x*.38 for x in col],1);r.color_ramp.elements[1].position=.8;r.color_ramp.elements[1].color=(*[x*1.25 for x in col],1)
 nt.links.new(tex.outputs["Fac"],r.inputs[0]);nt.links.new(r.outputs[0],p.inputs["Base Color"]);b=nt.nodes.new("ShaderNodeBump");b.inputs["Strength"].default_value=.15;b.inputs["Distance"].default_value=.08;nt.links.new(tex.outputs["Fac"],b.inputs["Height"]);nt.links.new(b.outputs[0],p.inputs["Normal"]);return m
def mesh(n,v,f,m):
 d=bpy.data.meshes.new(n); d.from_pydata(v,[],f);d.update(); ob=bpy.data.objects.new(n,d);sc.collection.objects.link(ob);ob.data.materials.append(m);return ob
def apply(ob,mod):
 bpy.context.view_layer.objects.active=ob;bpy.ops.object.modifier_apply(modifier=mod.name)
def solid(ob,t):
 mod=ob.modifiers.new("Physical thickness","SOLIDIFY");mod.thickness=t;return mod
def bevel(ob,w):
 mod=ob.modifiers.new("Machined edges","BEVEL");mod.width=w;mod.segments=4;return mod
def box(n,pos,dims,mat,w=.02,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=pos);o=bpy.context.object;o.name=n;o.dimensions=dims;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.rotation_euler=rot;o.data.materials.append(mat)
 if w:
  bevel(o,w);o.modifiers.new("Weighted highlights","WEIGHTED_NORMAL")
 return o
def ribbon(n,mat,scale=1,phase=0,pos=(0,0,1.8),width=.38):
 nsegments=164
 def center(t):
  return Vector((1.29*cos(t)+.23*sin(2*t+.45)+.13*cos(3*t),.41*sin(2*t+.6)+.19*cos(t-.65),1.07*sin(t)+.16*cos(3*t-.1)))
 vertices=[];faces=[]
 for i in range(nsegments+1):
  u=i/nsegments; t=phase-1.10+5.88*u
  c=center(t)
  along=(center(t+.002)-center(t-.002)).normalized()
  sideways=along.cross(Vector((0,1,0))).normalized()
  depth=along.cross(sideways).normalized()
  torsion=1.28*t+.38*cos(t+.9)
  side=cos(torsion)*sideways+sin(torsion)*depth
  sweep=width*(.13+.87*sin(pi*u)**.58)*(.92+.17*sin(2*t))
  for j in range(13):
   v=(j/12-.5)*2
   p=c+sweep*v*side + .053*v*v*depth
   vertices.append(tuple(p*scale+Vector(pos)))
 for i in range(nsegments):
  for j in range(12):
   k=i*13+j;faces.append((k,k+13,k+14,k+1))
 o=mesh(n,vertices,faces,mat);solid(o,.035*scale);bevel(o,.016*scale)
 for p in o.data.polygons:p.use_smooth=True
 return o
def fluted(n,pos,w,h,m):
 x,y,z=pos
 v=[]; f=[]; k=240
 for i in range(k+1):
  u=i/k; d=.019*cos(u*2*pi*30)+.012*cos(u*4*pi*30); v.extend([(x+w*(u-.5),y+d,z-h/2),(x+w*(u-.5),y+d,z+h/2)])
 for i in range(k):f.append((i*2,i*2+2,i*2+3,i*2+1))
 o=mesh(n,v,f,m); solid(o,.055);bevel(o,.006)
 for p in o.data.polygons:p.use_smooth=True
 return o
def cyclorama(mat):
 # One smooth continuous floor and back wall: no artificial horizon line.
 profile=[(-55,0),(6,0)]
 for i in range(1,33):
  a=pi*.5*i/32
  profile.append((6+5*sin(a),5*(1-cos(a))))
 profile.append((11,50))
 v=[(x,y,z) for y,z in profile for x in (-65,65)]
 faces=[(j,j+1,j+3,j+2) for j in range(0,(len(profile)-1)*2,2)]
 o=mesh("Nahtlose Studiowand",v,faces,mat)
 for surface in o.data.polygons:surface.use_smooth=True
 return o
def copper_back(tex):
 # The printed side of the curved sheet is not visible in mirror on its reverse.
 nt=tex.node_tree
 out=nt.nodes.get("Material Output"); front=nt.nodes.get("Principled BSDF")
 back=nt.nodes.new("ShaderNodeBsdfPrincipled")
 back.inputs["Base Color"].default_value=(.53,.39,.27,1);back.inputs["Roughness"].default_value=.43
 side=nt.nodes.new("ShaderNodeNewGeometry")
 mix=nt.nodes.new("ShaderNodeMixShader")
 nt.links.new(side.outputs["Backfacing"],mix.inputs[0]);nt.links.new(front.outputs[0],mix.inputs[1]);nt.links.new(back.outputs[0],mix.inputs[2]);nt.links.new(mix.outputs[0],out.inputs["Surface"])
 return tex
def mtex(name):
 m=material(name,(.1,.1,.1),.05,.26); n=m.node_tree; s=n.nodes.get("Principled BSDF")
 t=n.nodes.new("ShaderNodeTexImage"); t.image=bpy.data.images.load(str(WORK/(name+".png")),check_existing=True)
 n.links.new(t.outputs['Color'],s.inputs['Base Color']);n.links.new(t.outputs['Color'],s.inputs['Emission Color']);s.inputs['Emission Strength'].default_value=.43
 return m
def surface(n,points,w,mat,t=.006):
 N=len(points);v=[];f=[]
 for i,(y,z) in enumerate(points):
  v.extend([(-w/2,y,z),(w/2,y,z)])
 for i in range(N-1):f.append((i*2,i*2+1,i*2+3,i*2+2))
 o=mesh(n,v,f,mat);uv=o.data.uv_layers.new(name="Artwork")
 for p in o.data.polygons:
  for i in p.loop_indices:
   ix=o.data.loops[i].vertex_index;uv.data[i].uv=(ix%2,(ix//2)/(N-1));p.use_smooth=N>4
 solid(o,t)
 return o
def device(n,w,h,body,texture,y=0,z=1.3,x=0,rot=0,t=.07):
 face=box(n+' Housing',(0,0,0),(w,t,h),body,.042)
 panel=surface(n+' Display',[(0,-h/2+.065),(0,h/2-.065)],w-.105,texture,.001)
 for o in (face,panel):
  o.rotation_euler.z=rot;o.location=(x+(sin(rot)*t*.52 if o==panel else 0),y-(cos(rot)*t*.52 if o==panel else 0),z)
 return face
def area(n,pos,power,shape,size,color,target=(0,0,1),height=1):
 bpy.ops.object.light_add(type='AREA',location=pos);o=bpy.context.object;o.name=n;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
 o.data.energy=power;o.data.color=color;o.data.shape=shape;o.data.size=size
 if shape=='RECTANGLE':o.data.size_y=height
def camera(pos,target,lens):
 bpy.ops.object.camera_add(location=pos); c=bpy.context.object;c.rotation_euler=(Vector(target)-c.location).to_track_quat("-Z","Y").to_euler();c.data.lens=lens;sc.camera=c
def reset(light):
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 sc.world.use_nodes=True;sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.24,.19,.16,1);sc.world.node_tree.nodes.get('Background').inputs[1].default_value=.28 if not light else .46
 sc.render.engine='CYCLES';sc.cycles.samples=int(os.environ.get('ATELIER_SAMPLES','24'));sc.cycles.use_denoising=False
 sc.cycles.max_bounces=8;sc.cycles.transmission_bounces=5
 sc.render.threads_mode='FIXED';sc.render.threads=int(os.environ.get('ATELIER_THREADS','5'))
 sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
 sc.render.resolution_x=1140;sc.render.resolution_y=795;sc.render.resolution_percentage=int(os.environ.get('ATELIER_SCALE','100'))
 sc.render.image_settings.file_format='PNG'
 warm=(1,.81,.65); neutral=(1,.96,.90)
 area('Gallery softbox',(-4.2,-4.8,5.6),740 if not light else 1100,'RECTANGLE',4.6,neutral,height=3.1)
 area('Thin warm rim',(3,3.8,4.2),1250,'RECTANGLE',3.3,warm,height=1.2)
 area('Pale vertical reflection',(3,-3.3,2.4),225,'RECTANGLE',.85,neutral,target=(.3,0,1.4),height=4.2)
 area('Ceiling bounce',(-.4,.65,6.6),390,'DISK',4.1,warm)
def render(n):
 sc.render.filepath=str(WORK/(n+'.png'));bpy.ops.render.render(write_still=True)
def brand(copper):
 data=bpy.data.curves.new('Original Bräuer.Digital Kontur','CURVE');data.dimensions='2D';data.fill_mode='BOTH';data.extrude=.058;data.bevel_depth=.006;data.bevel_resolution=4
 for pts in json.loads((WORK/'mark.json').read_text()):
  sp=data.splines.new('POLY');sp.points.add(len(pts)-1)
  for p,(x,y) in zip(sp.points,pts):p.co=(x,y,0,1)
  sp.use_cyclic_u=True
 o=bpy.data.objects.new('B mit Stern, Originalkontur',data);sc.collection.objects.link(o);o.rotation_euler.x=pi/2;o.location=(0,0,1.27);data.materials.append(copper)
for name in sys.argv[sys.argv.index('--')+1:]:
 light=name in ('kompakt','praesenz')
 reset(light)
 copper=material('Warmer Kupferguss',(.59,.245,.138),.95,.25); gold=material('Helle Kupferkante',(.67,.35,.21),.89,.23); dark=material('Anthrazit eloxiert',(.058,.051,.045),.76,.29)
 glass=material('Geriffeltes Rauchglas',(.61,.49,.40),.04,.19,.93)
 matte=stone('Kalkstein' if light else 'Dunkler Kalkstein',(.5,.41,.32) if light else (.062,.044,.033))
 floor=material('Galerieboden',(.35,.29,.23) if light else (.028,.023,.021),.06,.53)
 cyclorama(floor)
 if name=='hero':
  box('Sculpture plinth',(0,0,.160),(4.1,2.22,.32),matte,.055)
  fluted('Rauchglaswand', (1.03,1.02,1.87),1.72,3.10,glass)
  box('Copper trim', (1.92,1.025,1.87),(.031,.083,3.10),gold,.004)
  ribbon('Raumlinie primär',copper,1.40,.1,(.02,-.04,1.96),.44)
  ribbon('Innenlinie',gold,.82,1.5,(.08,.30,1.93),.28)
  camera((4.25,-8.70,3.55),(0,0,1.86),50)
 elif name=='mark':
  box('Sockel', (0,0,.21),(2.65,1.65,.42),matte,.03)
  brand(copper)
  fluted('Glas',(-.45,1.06,1.18),1.65,2.35,glass)
  camera((3.00,-6.8,2.67),(0,0,1.21),54)
 elif name=='erlebnis':
  # Same sculptural product in the cinematic poster and the draggable WebGL model.
  box('Drehsockel',(0,0,.30),(3.36,2.46,.60),matte,.10)
  r1=ribbon('Rückgrat',copper,1.05,.59,(-.30,-.30,1.76),.44)
  r2=ribbon('Innere Falte',gold,.69,1.99,(-.16,.13,1.68),.30)
  g1=fluted('Rauchglasflügel',(.60,.50,1.51),1.49,1.82,glass)
  g2=box('Kupferprofil', (1.362,.51,1.51),(.04,.085,1.84),gold,.007)
  base=box('Bühnenplatte',(0,0,.65),(3.18,2.27,.10),dark,.07)
  for o in [r1,r2,g1,g2,base]:o.select_set(True)
  for o in list(bpy.context.selected_objects):
   if o not in [r1,r2,g1,g2,base]:o.select_set(False)
  # Recenter what guests manipulate; the stone gallery is not part of product geometry.
  for o in [r1,r2,g1,g2,base]:o.location.z-=1.62
  bpy.ops.export_scene.gltf(filepath=str(OUT/'raumlinie.glb'),export_format='GLB',use_selection=True,export_apply=True,export_materials='EXPORT',export_yup=True)
  for o in [r1,r2,g1,g2,base]:o.location.z+=1.62
  camera((4.65,-8.45,3.9),(0,0,1.34),53)
 elif name=='kompakt':
  box('Kalksteinbühne',(0,0,.22),(4.5,2.85,.44),matte,.075)
  silver=material('Laptop Aluminium',(.39,.34,.29),.80,.26);black=material('Tastatur',(.044,.036,.03),.4,.35)
  box('Laptop Gehäuse',(0,-.01,.50),(2.68,1.75,.115),silver,.063)
  box('Glas Trackpad',(0,-.63,.559),(.94,.40,.013),silver,.025)
  for ix in range(13):
   for j in range(4):box('Taste',((ix-6)*.164,-.075+j*.154,.562),(.144,.133,.023),black,.015)
  mount=box('Notebook Display',(0,.87,1.34),(2.68,.084,1.66),silver,.058,rot=(-.17,0,0))
  points=[]
  for i in range(114):
   u=i/113
   if u<.42:
    t=u/.42;a=-1.52+t*1.52; y=-1.24+.56*sin(a);z=.70+.56*(1-cos(a))
   else:
    t=(u-.42)/.58; y=-1.24+2.10*t;z=.70+1.43*(t*t*(3-2*t))
   points.append((y,z))
  surface('Kontinuierliche Website-Bahn',points,2.43,copper_back(mtex('onepage')),.022)
  camera((4.3,-7.75,4.55),(0,.03,1.05),56)
 elif name=='praesenz':
  base=box('Kalksteinblock',(0,0,.19),(5.15,2.72,.38),matte,.055)
  silver=material('Champagner Aluminium',(.34,.28,.22),.78,.26)
  device('Monitor',2.52,1.54,silver,mtex('screen0'),y=.04,z=1.52,x=-.30,rot=.065)
  box('Monitor Fuss',(-.3,.16,.44),(.94,.60,.115),silver,.045)
  box('Monitor Steg',(-.3,.22,.78),(.21,.15,.61),silver,.029)
  device('Mobilansicht',.63,1.11,dark,mtex('phone'),y=-.64,z=.98,x=1.26,rot=-.23)
  device('Detailseite Material',1.25,.84,silver,mtex('screen2'),y=.63,z=2.28,x=1.48,rot=-.30,t=.028)
  device('Detailseite Projekte',1.10,.77,silver,mtex('screen1'),y=.82,z=1.82,x=-1.96,rot=.42,t=.027)
  device('Detailseite Kontakt',.91,.63,silver,mtex('screen3'),y=.57,z=2.63,x=-1.26,rot=.25,t=.025)
  camera((3.40,-9.40,4.12),(0,0,1.43),53)
 elif name.startswith('dynamik'):
  i=int(name[-1])-1
  box('Sockel',(0,0,.19),(4.3,2.3,.38),matte,.065)
  angles=(.065,-.14,.20)
  device('Website-Bühne',2.85,1.75,dark,mtex('screen'+str(i)),y=.16,z=1.56,x=0,rot=angles[i])
  fluted('Geriffeltes Glas',(-1.28+(i*.41),.70,1.56),1.32,2.68,glass)
  box('Glaskante',(-1.95+(i*.41),.72,1.55),(.035,.075,2.67),copper,.008)
  ribbon('Fließender Übergang',copper,.64,1.4,(1.02,-.32+(.36*i),1.26),.23)
  camera(((3.40,2.75,4.15)[i],-8.55,(3.36,3.85,3.26)[i]),(0,0,1.35),54)
 render(name)
