"""Blender 5.3, metre scale. Run in background with factory defaults."""
import bpy,math,os,urllib.request
from pathlib import Path
from math import sin,cos,pi
from mathutils import Vector
root=Path(__file__).resolve().parent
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
for asset in ['3dobjs/base','eyes/low-poly/low-poly']:
 path=Path(os.environ['TEMP'])/'bw-public-retail'/('base.obj' if 'base' in asset else 'eyes.obj')
 path.parent.mkdir(exist_ok=True)
 if not path.exists():urllib.request.urlretrieve('https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/'+asset+'.obj',path)
 v=[];f=[];g='body';limbs=[]
 for l in path.read_text().splitlines():
  if l.startswith('v '):
   x,y,z=map(float,l.split()[1:4]);v.append((-x*.111,(z-.53)*.111,.817+y*.111))
  if l.startswith('g '):g=l.split()[1]
  if l.startswith('f ') and g=='body':
   face=[int(a.split('/')[0])-1 for a in l.split()[1:]]
   if 'base' in asset and all(.92<v[j][2]<1.26 and abs(v[j][0])>.262 for j in face):limbs.append(face)
   if all(v[j][2]>1.419 and (abs(v[j][0])<.071 or v[j][2]>1.51) for j in face):f.append(face)
 if limbs:
  for j,s in enumerate([-1,1]):
   faces=[a for a in limbs if v[a[0]][0]*s>0]
   ids=sorted({i for a in faces for i in a});lookup={k:l for l,k in enumerate(ids)}
   points=[]
   for k in ids:
    x,y,z=v[k];dx=s*x-.196;dz=z-1.376
    points.append((s*(.20+.803*dx+.596*dz),y+.014,1.35-.596*dx+.803*dz-.112*min(1,max(0,(dx-.058)/.138))))
   mesh('Wrist'+str(j),'Skin',points,[[lookup[i] for i in a] for a in faces])
 ix=sorted({i for face in f for i in face});remap={i:j for j,i in enumerate(ix)}
 print(asset,len(ix),len(f))
 mesh('Portrait' if 'base' in asset else 'Eyes','Skin' if 'base' in asset else 'Eye',[v[i] for i in ix],[[remap[i] for i in face] for face in f])
for s in [-1,1]:
 oval('Iris','Iris',s*.034,.095,1.625,.0074,.0027,.0074)
 oval('Pupil','Pupil',s*.034,.097,1.625,.0035,.0015,.004)
 oval('Light','Eye',s*.034+.002,.0986,1.628,.0012,.001,.0012,12)
 o=oval('Brow','Brow',s*.035,.103,1.648,.023,.003,.0035);o.rotation_euler[2]=-s*.29
 oval('Temple','Hair',s*.075,-.023,1.668,.017,.052,.079)
oval('Crown','Hair',0,-.004,1.704,.091,.115,.069,32)
oval('Nape','Hair',0,-.067,1.635,.081,.057,.111)
for i in range(13):
 t=(i-6)/6
 o=oval('Fringe','Hair',.066*t,.082-.038*t*t,1.706-.032*t*t,.016,.043,.046)
 o.rotation_euler[1]=.72
oval('Bun','Hair',0,-.115,1.715,.066,.062,.068)
oval('Long','Hair',0,-.086,1.509,.11,.056,.18)
def tailor(n,m,rings):
 v=[];f=[];k=28
 for j,(z,x,w,d) in enumerate(rings):
  for i in range(k):
   a=2*pi*i/k;v.append((x+w*cos(a),d*sin(a),z))
   if j:
    u=(j-1)*k+i;t=(j-1)*k+(i+1)%k;f.append((u,t,t+k,u+k))
 f.extend([list(reversed(range(k))),list(range(len(v)-k,len(v)))])
 return mesh(n,m,v,f)
def thread(n,m,points,r=.0018):
 data=bpy.data.curves.new(n,'CURVE');data.dimensions='3D';data.bevel_depth=r;data.bevel_resolution=1
 l=data.splines.new('POLY');l.points.add(len(points)-1)
 for p,q in zip(l.points,points):p.co=(*q,1)
 o=bpy.data.objects.new(n,data);bpy.context.collection.objects.link(o);finish(o,n,m)
def textile(n,m,rings,amp):
 o=tailor(n,m,rings)
 for vt in o.data.vertices:
  x,y,z=vt.co;vt.co.y+=amp*sin(x*36+z*10)*sin(43*z+12*x)*(.6+.4*cos(z*24))
 return o
textile('Jersey','Top',[(.799,0,.192,.125),(.811,0,.195,.13),(.838,0,.19,.128),(.86,0,.194,.13),(.89,0,.184,.129),(.938,0,.171,.118),(.955,0,.177,.122),(.985,0,.165,.117),(1.06,0,.159,.111),(1.135,0,.165,.117),(1.20,0,.184,.13),(1.26,0,.196,.127),(1.32,0,.198,.122),(1.364,0,.202,.11),(1.386,0,.192,.106),(1.415,0,.111,.096),(1.445,0,.077,.084)],.008)
tailor('Collar','Top',[(1.414,0,.11,.104),(1.448,0,.082,.088),(1.467,0,.078,.085)])
for s in [-1,1]:
 o=mesh('Lapel','Top',[(0,.109,1.396),(.071*s,.058,1.463),(.103*s,.073,1.421),(.052*s,.13,1.333)],[(0,1,2,3),(3,2,1,0)])
for z in [1.34,1.26,1.18,1.10,1.02,.94,.86]:
 oval('Snap','Pearl',0,.132 if z>1.16 or z<.91 else .12,z,.005,.004,.005,10)
for j,s in enumerate([-1,1]):
 textile('Pant'+str(j),'Bottom',[(.082,s*.104,.074,.078),(.105,s*.106,.072,.081),(.14,s*.105,.064,.07),(.16,s*.106,.07,.075),(.195,s*.101,.061,.072),(.28,s*.103,.069,.076),(.39,s*.1,.075,.08),(.428,s*.103,.067,.08),(.448,s*.099,.072,.089),(.468,s*.1,.075,.087),(.54,s*.098,.082,.092),(.64,s*.096,.088,.106),(.77,s*.087,.098,.12),(.88,s*.084,.096,.116)],.006)
 shoe=box('Shoe',s*.105,.041,.034,.132,.267,.057,.026);shoe.name='Sole'+str(j)
 o=oval('SoleUpper'+str(j),'Shoe',s*.105,.043,.066,.063,.129,.05);o.rotation_euler.x=-.14
 for k in range(4):
  o=box('Cloud',s*.105,.038+k*.015,.118-k*.004,.068,.005,.004,0);o.name='SoleLace'+str(k)+'_'+str(j)
 textile('Sleeve'+str(j),'Top',[(1.064,s*.229,.065,.081),(1.079,s*.229,.067,.082),(1.091,s*.227,.061,.079),(1.164,s*.222,.064,.081),(1.274,s*.209,.071,.095),(1.326,s*.202,.073,.097),(1.367,s*.189,.067,.085),(1.395,s*.164,.049,.06)],.004)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.convert(target='MESH')
export('guest')
if os.environ.get('BW_GUEST_ONLY'):raise SystemExit(0)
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
# 100 m repeating glass-roof concourse. Doors on the north edge.
box('Floor',50,0,-.11,100,18,.22,0)
box('Sky',50,0,8.1,100,11,.1,0)
for y in [-4.85,-3.2,-1.6,0,1.6,3.2,4.85]:box('Indigo',50,y,7.94,100,.054,.12,0)
for k in range(40):
 for side in [-1,1]:
  x=k*2.5+1.25
  for z,r,m in [(7.295,.14,'Indigo'),(7.276,.097,'Cove')]:
   bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=r,depth=.024,location=(x,side*6.28,z))
   finish(bpy.context.object,'Spot',m)
for t in range(10):
 for side in [-1,1]:
  x=t*10+5
  for y in [-1,1]:box('Bronze',x+y*1.52,side*8.74,5.78,.026,.03,2.42,0)
  box('Bronze',x,side*8.73,6.91,3.09,.04,.025,0)

for s in [-1,1]:
 box('Oak',50,s*7.24,7.56,100,3.55,.48)
 box('Cove',50,s*5.5,7.34,100,.11,.13)
 for off in [5.3,5.49,8.4]:box('Bronze',50,s*off,.004,100,.045,.008,0)
 for j in range(10):
  x=5+10*j
  box('Jade',x,s*8.92,6.12,10,.16,3.25)
  box('Bronze',x,s*8.78,4.55,10,.12,.12)
  box('Cove',x,s*8.7,4.49,10,.04,.05)
  for k in [-1,1]:
   box('Pearl',x+k*3.56,s*8.92,2.25,2.9,.16,4.5)
   box('Oak',x+k*2.12,s*8.79,2.25,.21,.21,4.5)
   box('Cove',x+k*2.4,s*8.77,2.25,.035,.06,4.33)
  if s<0:
   box('Bronze',x,s*8.88,2.25,.06,.09,4.5,0)
   box('Bronze',x,s*8.88,3.6,4.21,.09,.07,0)
# Brushed reveals around street-level display niches.
for j in range(10):
 for side in [-1,1]:
  x=5+j*10+side*3.46
  box('Oak',x,8.78,2.14,1.94,.125,3.89,0)
  box('Bronze',x,8.69,2.15,1.76,.06,3.59,0)
  box('Indigo' if j%2 else 'Jade',x,8.65,2.15,1.716,.04,3.545,0)
  for z in [.48,3.82]:box('Cove',x,8.621,z,1.50,.016,.016,0)
  for offset in [-.87,.87]:box('Bronze',x+offset,8.61,2.16,.025,.07,3.57,0)
  box('Bronze',x,8.58,.14,2.35,.21,.16,0)
for j in range(25):box('Bronze',2+4*j,0,7.95,.11,11,.21)
for j in range(10):
 for k in range(2):
  bpy.ops.mesh.primitive_torus_add(major_radius=2.35-k*.5,minor_radius=.064,location=(5+10*j,0,6.7-k*.51),major_segments=48,minor_segments=8)
  finish(bpy.context.object,'Halo','Cove')
 for s in [-1,1]:box('Bronze',5+10*j,s*2,7.27,.029,.029,1.47)
# Built-in timber benches, indoor gardens and inset floor medallions.
mat('Fern','235b39');mat('Leaf','508951')
def planter(x,y):
 for z,a,b,h,m in [(.18,.47,.56,.36,'Jade'),(.4,.58,.58,.09,'Bronze'),(.24,.68,.68,.03,'Indigo')]:
  bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=a,radius2=b,depth=h,location=(x,y,z if h>.05 else .017))
  finish(bpy.context.object,'Pot',m)
 for j in range(27):
  a=j*2.399;r=.25+j*.024;h=1.58-.041*j
  pts=[];faces=[]
  for k in range(10):
   t=k/9;d=.054+r*t**1.3
   w=.094*(sin(pi*t)**.63)+.001
   for q in [-1,0,1]:
    z=.42+h*t+.29*sin(t*pi)+abs(q)*(.03+.014*sin(k*2+j))*sin(pi*t)
    pts.append((x+cos(a)*d-sin(a)*q*w,y+sin(a)*d+cos(a)*q*w,z))
   if k:
    for l in [0,1]:
     u=k*3+l;faces.append((u-3,u-2,u+1,u))
  mesh('Frond','Fern' if j%3 else 'Leaf',pts,faces)
for j in range(5):
 x=10+j*20
 for side in [-1,1]:
  y=side*4.38
  planter(x-1.8,y)
  box('Jade',x+.3,y,.21,2.78,.89,.42,.13)
  box('Bronze',x+.3,y,.4,2.83,.91,.05)
  for k in range(5):box('Oak',x+.3,y+(k-2)*.195,.476,2.94,.179,.094)
  box('Bronze',x,side*8.72,2.24,.83,.32,4.48,.06)
  for k in range(-2,3):box('Oak',x+k*.16,side*8.54,2.24,.087,.08,4.48,0)
  box('Cove',x,side*8.45,2.25,.11,.11,2.1)
  for h in [1.15,3.35]:oval('Light','Cove',x,side*8.45,h,.155,.15,.155,10)
 for radius,m in [(3.05,'Jade'),(2.83,'Bronze')]:
  bpy.ops.mesh.primitive_torus_add(major_radius=radius,minor_radius=.06,major_segments=64,minor_segments=6,location=(x,0,.007))
  o=finish(bpy.context.object,'Inlay',m);o.scale[2]=.08
batch('arcade')
# Recessed suites, 10 x 13 metres. Front door at origin.
def room(wall):
 box('Oak',0,6.5,-.095,10,13,.19,0);box('Pearl',0,6.5,4.52,10,13,.14)
 for s in [-1,1]:
  box(wall,s*4.94,6.5,2.25,.12,13,4.5)
  box('Cove',s*4.68,6.5,4.34,.08,12.95,.09)
  for i in range(11):box('Bronze',s*4.83,.4+i*1.2,2.23,.05,.044,4.46)
room('Jade')
box('Pearl',0,12.9,.3,10,.15,.6)
for i in range(-3,4):box('Indigo',1.55*i,12.89,2.24,.063,.11,4.48)
for s in [-1,1]:
 for i in range(10):box('Oak',s*(3.7+i*.125),12.6,2.26,.11,.37,4.52)
box('Velvet',-4.65,7,1,.38,5.4,2,.17)
box('Bronze',-4.4,7,1.93,.12,5.41,.034)
box('Oak',-2.9,7,.24,3.2,3.95,.48,.12)
box('Cloud',-2.9,7,.61,3.18,3.92,.37,.17)
box('Pearl',-2.55,7,.805,2.63,3.97,.19,.09)
box('Jade',-1.75,7,.91,.77,3.99,.075)
for s in [-1,1]:
 box('Cloud',-3.97,7+s*.94,1,.84,1.61,.38,.18)
 box('Oak',-4,7+s*2.56,.36,1,.91,.72,.09)
 box('Bronze',-4,7+s*2.56,2.74,.045,.045,3.4)
 oval('Glow','Cove',-4,7+s*2.56,1.36,.28,.28,.27)
box('Indigo',4.78,7,1.85,.18,3.8,2.14);box('Oak',4.4,7,.39,.93,4.83,.78)
box('Oak',2.8,10.9,.17,3.11,1.36,.25,.07)
for j in range(3):
 box('Velvet',1.79+j*1.01,10.88,.445,1,1.21,.31,.08)
 o=box('Velvet',1.79+j*1.01,10.43,.73,1,.28,.89,.074);o.rotation_euler.x=.16
for side in [-1,1]:box('Velvet',2.8+side*1.52,10.9,.535,.18,1.3,.68,.044)
planter(-4,11.32)
box('Jade',-1.85,7,.018,4.94,6,.036,0)
box('Pearl',-1.85,7,.04,4.77,5.81,.015,0)
for k in range(10):box('Bronze',-4.4,4.55+k*.544,1,.033,.014,1.83,0)
for s in [-1,1]:
 o=box('Velvet',-3.6,7+s*.77,1.12,.42,1.13,.58,.2);o.rotation_euler[1]=-.23
# Framed artwork, desk, door casings, layered downlights.
for s in [-1,1]:
 for y in [2.1,5.1,8.1,11.1]:
  box('Indigo',s*2.41,y,4.43,.24,.24,.055,0)
  box('Cove',s*2.41,y,4.391,.15,.15,.031,0)
 for y in [6.1,7.9]:
  box('Bronze',-4.82,y,2.86,.08,1.59,1.51,0)
  box('Pearl',-4.747,y,2.86,.078,1.54,1.46,0)
  box('Jade',-4.699,y,2.86,.049,1.26,1.18,0)
  for i in range(18):
   t=i*.068-.61
   box('Bronze',-4.668,y+t,2.86+.18*cos(i*.31),.02,.031,.44+.31*sin(i*.36),0)
for k in range(8):
 box('Bronze',4.64,4.75+.64*k,3.46,.035,.041,1.44,0)
for k in range(5):box('Bronze',3.92,4.64+1.18*k,.44,.02,.014,.58,0)
box('Bronze',3.921,7,.718,.018,4.8,.024,0)
box('Cove',3.946,7,.146,.016,4.81,.017,0)
for i in range(19):
 box('Jade',-.15-i*.027,7,.052,.013,5.73,.01,0)
batch('suite')
room('Indigo')
box('Indigo',0,12.93,2.2,10,.14,4.4)
box('Cove',0,12.78,2.51,6,.07,3.21)
box('Jade',0,12.71,2.51,5.84,.12,3.05)
for s in [-1,1]:
 for j in range(3):
  box('Oak',s*3.81,3.4+j*2.8,.24,1.86,2.46,.42,.045)
  for l in [-1,1]:
   box('Velvet',s*3.81,3.4+j*2.8+l*.62,.553,1.83,1.22,.194,.057)
   box('Velvet',s*4.48,3.4+j*2.8+l*.62,.957,.32,1.22,.72,.057)
  box('Cove',s*4.58,3.4+j*2.8,2.35,.085,.17,1.48)
for j in range(8):box('Pool' if j%2 else 'Rose',0,5+j*.68,.07,3,.61,.14,.06)
batch('play')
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


room('Pearl')
for s in [-1,1]:
 box('Indigo',s*2.8,6.5,4.33,.105,12.7,.18,0)
 for j in range(8):
  y=1.25+j*1.5
  box('Bronze',s*2.8,y,4.148,.061,.061,.25,0)
  box('Indigo',s*2.8,y,3.94,.22,.24,.24,.02)
  box('Cove',s*2.8,y,3.811,.19,.205,.02,0)
 for j in range(13):box('Oak',s*(1.97+.21*j),12.74,2.15,.087,.082,4.22,0)
 for j in range(3):
  for k in range(4):
   box('Indigo',s*3.84,3+j*3.35,.445+k*.68,.057,3.01,.072,0)
   for b in range(5):box('Pearl',s*3.807,3+j*3.35+(b-2)*.56,.45+k*.68,.013,.14,.044,0)
box('Bronze',0,10.315,1.055,3.81,.03,.025,0)
for i in range(30):box('Oak',-1.76+i*.12,10.317,.55,.053,.043,.94,0)
box('Indigo',1.2,10.89,1.233,.31,.32,.055)
box('Bronze',1.2,10.89,1.407,.07,.09,.34)
box('Indigo',1.2,10.89,1.59,.62,.05,.39)

box('Jade',0,12.88,2.21,10,.18,4.42)
for s in [-1,1]:
 for j in range(3):
  box('Oak',s*4.53,3+j*3.35,1.54,.68,3,3.08)
  for k in range(4):
   box('Bronze',s*4.11,3+j*3.35,.45+k*.68,.51,3,.045)
   box('Cove',s*4.095,3+j*3.35,.414+k*.68,.49,2.95,.02)
box('Jade',0,10.95,.56,4,1.25,1.12,.14)
box('Floor',0,10.95,1.15,4.06,1.31,.1)
batch('shop')
