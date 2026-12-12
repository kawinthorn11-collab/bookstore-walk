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
# Passenger carousel centred on local origin
for z,r,m in [(.12,1.92,'Bronze'),(.21,1.88,'Pool'),(1.64,.16,'Bronze'),(3.15,1.98,'Rose'),(3.27,1.78,'Honey')]:
 bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=2.83 if r<1 else .14,location=(0,0,z))
 finish(bpy.context.object,'Deck',m)
for j in range(8):
 a=j*pi/4;x=1.46*cos(a);y=1.46*sin(a)
 box('Bronze',x,y,1.63,.05,.05,2.86)
 for z,w,d,h,m,off in [(.53,.56,.48,.53,'Bronze',0),(.829,.65,.57,.106,'Velvet',0),(1.162,.63,.085,.66,'Oak',-.269)]:
  o=box(m,x-off*sin(a),y+off*cos(a),z,w,d,h,.043);o.rotation_euler[2]=a
 oval('Lamp','Cove',x,y,2.85,.144,.144,.144,12)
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
