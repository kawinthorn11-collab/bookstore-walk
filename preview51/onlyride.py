"""Blender 5.3, metre scale. Run in background with factory defaults."""
import bpy,math,os,urllib.request
from pathlib import Path
from math import sin,cos,pi
from mathutils import Vector
root=Path(__file__).resolve().parent.parent
out=root/'life57';out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system='METRIC'
bpy.context.preferences.filepaths.save_version=0
mats={}
def mat(name,h,rough=.55,metal=0,glow=0):
 m=bpy.data.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 rgb=[(v/255)**2.2 for v in bytes.fromhex(h)]+[1.]
 p.inputs['Base Color'].default_value=rgb;p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if glow:p.inputs['Emission Color'].default_value=rgb;p.inputs['Emission Strength'].default_value=glow
 mats[name]=m
for key,h in dict(Skin='d89f7f',Lip='b96257',Hair='32211b',Brow='36241c',Eye='eee7dd',Iris='38251a',Pupil='140f10',Top='346661',Bottom='253349',Shoe='eddece',Oak='925933',Pearl='eee3cf',Indigo='14263f',Jade='12423a',Rose='dc654f',Pool='3fb8bf',Cloud='f8f4ec',Honey='edaa42',Velvet='8f4237').items():mat(key,h)
mat('Bronze','ca9759',.27,.72);mat('Floor','d5c6b4',.33);mat('Cove','ffe0ae',glow=3);mat('Sky','c5e3ff',glow=1.55)
def finish(o,n,m):
 o.name=n;o.data.materials.append(mats[m]);return o
def mesh(n,m,v,f):
 d=bpy.data.meshes.new(n);d.from_pydata(v,[],f);d.update()
 o=bpy.data.objects.new(n,d);bpy.context.collection.objects.link(o)
 for p in d.polygons:p.use_smooth=True
 return finish(o,n,m)
def oval(n,m,x,y,z,a,b,c,seg=20):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=12,location=(x,y,z))
 o=bpy.context.object;o.scale=(a,b,c)
 for p in o.data.polygons:p.use_smooth=True
 return finish(o,n,m)
def box(m,x,y,z,a,b,c,r=.025):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
 o=finish(bpy.context.object,m,m);o.scale=(a,b,c)
 if r:
  bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
  mod=o.modifiers.new('Soft edge','BEVEL');mod.width=min(r,min(a,b,c)*.39);mod.segments=3
 return o
def export(n):
 bpy.ops.wm.save_as_mainfile(filepath=str(out/(n+'.blend')),compress=True)
 bpy.ops.export_scene.gltf(filepath=str(out/(n+'.glb')),export_format='GLB',export_apply=True)
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete()
# CC0 body and eyes, MakeHuman Community. Keep only head and neck.
def batch(n):
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.convert(target='MESH')
 for m in mats.values():
  obs=[o for o in bpy.context.scene.objects if o.active_material==m]
  if not obs:continue
  bpy.ops.object.select_all(action='DESELECT')
  for o in obs:o.select_set(True)
  bpy.context.view_layer.objects.active=obs[0]
  if len(obs)>1:bpy.ops.object.join()
 export(n)
# Eight-place Venetian swing with turned brass, bent ply and tailored bucket seats.
def lathe(m,profile,n=64,cx=0,cy=0,lo=0,span=2*pi):
 v=[];f=[];closed=abs(span-2*pi)<.0001
 for j in range(n if closed else n+1):
  a=lo+span*j/n
  for r,z in profile:v.append((cx+r*cos(a),cy+r*sin(a),z))
 k=len(profile)
 for j in range(n):
  for b in range(k-1):
   i=j*k+b;t=((j+1)%n if closed else j+1)*k+b
   f.append((i,t,t+1,i+1))
 return mesh('Spun',m,v,f)
def cord(m,pts,r):
 v=[];f=[];path=[Vector(q) for q in pts]
 N=7
 for i,p in enumerate(path):
  t=(path[min(len(path)-1,i+1)]-path[max(i-1,0)]).normalized()
  b=t.cross(Vector((0,0,1) if abs(t.z)<.91 else (1,0,0))).normalized()
  c=t.cross(b)
  for j in range(N):
   a=2*pi*j/N;v.append(p+r*(b*cos(a)+c*sin(a)))
   if i:
    u=i*N+j;w=i*N+(j+1)%N;f.append((u-N,w-N,w,u))
 mesh('Piping',m,v,f)
def trim(m,r,z,t=.016,n=80):
 lathe(m,[(r+t*cos(j*pi/4),z+t*sin(j*pi/4)) for j in range(9)],n)
lathe('Oak',[(.01,.04),(1.9,.04),(1.95,.08),(1.95,.22),(1.91,.266),(1.86,.277),(.01,.277)],96)
for r in [.73,1.036,1.74,1.84]:trim('Bronze',r,.276,.009)
for z,m in [(.071,'Bronze'),(.109,'Cove'),(.203,'Bronze'),(.237,'Honey')]:trim(m,1.951,z,.013)
lathe('Jade',[(.51,.28),(.53,.35),(.47,.43),(.36,.54),(.346,.71),(.346,2.56),(.4,2.66),(.59,2.8),(.61,3.09)])
for z,r in [(.33,.525),(.425,.47),(.56,.36),(.7,.355),(2.5,.348),(2.61,.403),(2.75,.556)]:trim('Bronze',r,z,.027)
for j in range(16):
 a=j*pi/8
 cord('Bronze',[(.352*cos(a),.352*sin(a),z) for z in [.7,2.52]],.021)
 lathe('Velvet' if j%2 else 'Pearl',[(2,3.12),(1.97,3.16),(1.47,3.26),(.88,3.46),(.28,3.81),(.01,3.89)],8,0,0,a,pi/8)
 cord('Bronze',[(r*cos(a),r*sin(a),z) for (r,z) in [(2,3.12),(1.97,3.16),(1.47,3.26),(.88,3.46),(.28,3.81)]],.016)
 cord('Oak',[(r*cos(a),r*sin(a),z) for (r,z) in [(.48,2.82),(.79,2.998),(1.97,3.006)]],.045)
 pts=[]
 for k in range(17):
  b=a+k*pi/128
  pts.append((2.01*cos(b),2.01*sin(b),2.875-.103*sin(k*pi/16)))
 cord('Bronze',pts,.025)
 v=pts+[(x,y,3.108) for x,y,z in pts]
 mesh('Valance','Jade',v,[(k,k+1,k+18,k+17) for k in range(16)])
 for k in [2,6,10,14]:
  x,y,z=pts[k];oval('Bulb','Cove',x*1.006,y*1.006,z+.077,.026,.026,.026,8)
lathe('Pearl',[(.01,3.039),(2,3.039),(2,3.091),(.01,3.091)],96)
for r,z,m in [(2,3.12,'Bronze'),(2.015,3.06,'Cove'),(1.95,2.999,'Bronze'),(1.74,3.026,'Cove'),(.84,3.026,'Cove')]:trim(m,r,z)
lathe('Bronze',[(.22,3.82),(.2,3.91),(.082,4),(.064,4.13),(.01,4.21)])
for j in range(8):
 a=j*pi/4
 def point(x,y,z):return ((1.26+x)*cos(a)-y*sin(a),(1.26+x)*sin(a)+y*cos(a),z)
 x,y,_=point(.442,.11,0)
 lathe('Bronze',[(.092,.27),(.092,.316),(.056,.35),(.046,.52),(.025,.58),(.025,2.58),(.045,2.64),(.05,2.92),(.1,3.04)],16,x,y)
 for u in [0,pi]:cord('Honey',[(x+.027*cos(u+t*.52),y+.027*sin(u+t*.52),.59+t*.024) for t in range(83)],.005)
 x,y,_=point(0,0,0)
 lathe('Bronze',[(.245,.277),(.245,.314),(.19,.342),(.101,.42),(.083,.61),(.174,.684),(.299,.69)],32,x,y)
 lathe('Oak',[(.01,.666),(.335,.676),(.348,.698),(.347,.746),(.01,.757)],36,x,y)
 lathe('Velvet',[(.01,.737),(.312,.737),(.337,.753),(.341,.807),(.322,.851),(.18,.867),(.003,.861)],40,x,y)
 angles=[-pi/2+t*1.71/20 for t in range(-20,21)]
 def shell(u,r,z):return point(r*cos(u),r*sin(u),z)
 def top(u):return 1.066+.49*max(0,-sin(u))**2
 v=[]
 for u in angles:
  h=top(u)
  for r,z in [(.345,.692),(.366,.712),(.378,h-.05),(.367,h),(.324,h),(.29,h-.05),(.285,.817),(.315,.698)]:
   v.append(shell(u,r,z))
 for material,cols in [('Oak',[0,1,2,6]),('Bronze',[3]),('Velvet',[4,5])]:
  mesh('Wing',material,v,[(i*8+k,i*8+k+8,i*8+k+9,i*8+k+1) for i in range(40) for k in cols])
 for side in [-1,1]:
  u=angles[0 if side==-1 else -1]
  cord('Bronze',[shell(u,.35,z) for z in [.71,.88,1.06]],.027)
  cord('Bronze',[point(side*.339,-.07,1.04),point(side*.342,.16,1.063),point(side*.323,.254,1.016),point(side*.314,.28,.787)],.022)
  cord('Bronze',[point(side*.197,.18,.68),point(side*.197,.42,.435)],.018)
 o=box('Oak',*point(0,.46,.418),.49,.218,.041,.012);o.rotation_euler.z=a
 for r,h in [(.38,-.061),(.365,.001),(.312,-.016)]:cord('Honey',[shell(u,r,top(u)+h) for u in angles],.009)
 cord('Honey',[shell(i*pi/20,.338,.812) for i in range(41)],.007)
 for k in range(-3,4):
  u=-pi/2+.291*k
  cord('Bronze',[shell(u,.378,z) for z in [.751,top(u)-.063]],.009)
  oval('Rivet','Honey',*shell(u,.387,top(u)-.104),.021,.021,.021,8)
batch('ride')
