"""Blender 5.3, metre scale. Run in background with factory defaults."""
import bpy,math,os,urllib.request
from pathlib import Path
from math import sin,cos,pi
from mathutils import Vector
root=Path(__file__).resolve().parent
out=root/'conservatory';out.mkdir(exist_ok=True)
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
for key,h in dict(Skin='d89f7f',Lip='b96257',Hair='32211b',Brow='36241c',Eye='eee7dd',Iris='38251a',Pupil='140f10',Top='346661',Bottom='253349',Shoe='eddece',Oak='925933',Pearl='eee3cf',Indigo='14263f',Jade='12423a',Rose='dc654f',Pool='3fb8bf',Cloud='f8f4ec',Honey='edaa42',Velvet='8f4237',Leather='4a3126').items():mat(key,h)
mats['Skin'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.46
mats['Hair'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.44
mats['Top'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.72
mats['Bottom'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.74
mats['Shoe'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.54
mats['Leather'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.42
mat('Bronze','ca9759',.24,.78);mat('Floor','d5c6b4',.33);mat('Cove','ffe0ae',glow=3);mat('Sky','c5e3ff',glow=1.55)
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
 bpy.ops.export_scene.gltf(filepath=str(out/(n+'.glb')),export_format='GLB',export_apply=True,export_vertex_color='ACTIVE')
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete()
# CC0 body and eyes, MakeHuman Community. Keep only head and neck.
# Fallback to existing conservatory/guest.blend base meshes when offline.
loaded_offline=False
base_paths=[Path(os.environ['TEMP'])/'bw-public-retail'/('base.obj' if 'base' in a else 'eyes.obj') for a in ['3dobjs/base','eyes/low-poly/low-poly']]
if not all(p.exists() for p in base_paths) and (out/'guest.blend').exists():
 try:
  import shutil
  tmp_blend=Path(os.environ['TEMP'])/'bw-guest-base.blend'
  shutil.copy2(out/'guest.blend',tmp_blend)
  with bpy.data.libraries.load(str(tmp_blend),link=False) as (src,dst):
   dst.objects=[n for n in ('Portrait','Eyes','Wrist0','Wrist1') if n in src.objects]
  for obj in dst.objects:
   if obj:
    bpy.context.collection.objects.link(obj)
    obj.data.materials.clear()
    obj.data.materials.append(mats['Eye' if obj.name=='Eyes' else 'Skin'])
    for p in obj.data.polygons:p.use_smooth=True
    for ca in list(obj.data.color_attributes):obj.data.color_attributes.remove(ca)
  loaded_offline='Portrait' in bpy.data.objects and 'Eyes' in bpy.data.objects
 except Exception as err:
  print('offline blend fallback skipped:',err)
if not loaded_offline:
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
# Painted vertex attributes follow the facial landmarks when the browser morphs the face.
from math import exp
import random
rand=random.Random(580)
face=bpy.data.objects['Portrait'].data
def colorfield(obj,fn):
 c=obj.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='POINT')
 for i,p in enumerate(obj.vertices):c.data[i].color=(*fn(*p.co),1)
def shade(x,y,z):
 x=abs(x)
 def bell(q,r):return exp(-(q/r)**2)
 lip=bell(x,.023)*bell(z-1.55,.0105)*min(1,max(0,(y-.095)*120))
 cut=bell(x,.022)*bell(z-1.5507,.0016)
 cheek=bell(x-.046,.028)*bell(z-1.586,.025)
 orbit=bell(x-.034,.022)*bell(z-1.625,.014)
 brow=bell(x-.036,.026)*bell(z-1.646-.003*sin((x-.021)*122),.0038)
 under=bell(z-1.495,.030)
 shade=1-.42*cut-.28*orbit-.34*under-.92*brow-.34*bell(z-1.676,.018)*bell(x,.12)+rand.uniform(-.010,.010)
 if y<.04:shade=.90
 return (max(.05,shade*(1-.16*lip)),max(.024,shade*(1-.66*lip-.135*cheek)),max(.022,shade*(1-.42*lip-.075*cheek)))
colorfield(face,shade)
for s in [-1,1]:
 oval('Iris','Iris',s*.034,.095,1.625,.0071,.0029,.0072)
 oval('Pupil','Pupil',s*.034,.097,1.625,.0038,.0017,.0041)
 oval('Light','Eye',s*.034+.002,.099,1.628,.0012,.001,.0012,12)
# Tapering raised ribbons combed away from a side part, with wispy edges, layered over a fitted cap.
def locks(name,strands):
 v=[];f=[];tints=[]
 for path,w,h,brightness in strands:
  pts=[Vector(p) for p in path]
  for j,p in enumerate(pts):
   t=j/(len(pts)-1)
   normal=Vector((p.x,p.y+.004,(p.z-1.68)*1.14)).normalized()
   u=(pts[min(j+1,len(pts)-1)]-pts[max(0,j-1)]).normalized()
   b=normal.cross(u).normalized()
   a=len(v)
   for d in [-1,-.37,0,.37,1]:
    fac=.04+sin(pi*t)**.62
    v.append(p+b*d*w*fac+normal*h*fac*(1-d*d))
    val=brightness*(.36+.74*(1-abs(d))+.05*sin(t*22))
    tints.append((val,val,val,1.))
   if j:
    for i in range(4):
     k=a+i;f.append((k-5,k-4,k+1,k))
 o=mesh(name,'Hair',v,f)
 c=o.data.color_attributes.new(name='Lock',type='FLOAT_COLOR',domain='POINT')
 for a,tint in zip(c.data,tints):a.color=tint
for cut in range(10):
 paths=[]
 for j in range(43):
  side=-1 if j<30 else 1
  u=(j if j<30 else j-30)/(30 if j<30 else 13)
  path=[]
  for k in range(12):
   t=k/11
   a=.32+side*(.08+t*(1.46 if side<0 else 1.06))+.16*sin(t*pi+cut)*t
   z=1.674+.009*(cut%4)+(.019+.009*(cut%3))*sin(t*pi)-(.047 if cut%2 else .015)*t*t
   r=(.106+.007*sin(t*pi)+.003*sin(j))*(1-.30*u**2)
   path.append((.885*r*sin(a),r*cos(a)-.119*u+.011+(.009 if cut%3==0 else 0)*sin(pi*t),z+(.099-.037*t-.009*(cut%4))*sin(u*1.68)+.004*sin(4*t+2*j)))
  paths.append((path,.0105,.003,rand.uniform(.72,2.12)))
 locks('Sweep'+str(cut),paths)
oval('Temple','Hair',-.074,-.022,1.67,.016,.06,.072)
oval('Temple','Hair',.074,-.022,1.67,.016,.06,.072)
oval('Crown','Hair',0,-.004,1.704,.091,.115,.072,32)
oval('Nape','Hair',0,-.067,1.635,.081,.057,.111)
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
  x,y,z=vt.co;vt.co.y+=amp*sin(x*22+z*7)*sin(26*z+8*x)*(.65+.35*cos(z*16))
 return o
textile('Jersey','Top',[(.799,0,.192,.125),(.811,0,.195,.13),(.838,0,.19,.128),(.86,0,.194,.13),(.89,0,.184,.129),(.938,0,.171,.118),(.955,0,.177,.122),(.985,0,.165,.117),(1.06,0,.159,.111),(1.135,0,.165,.117),(1.20,0,.184,.13),(1.26,0,.196,.127),(1.32,0,.198,.122),(1.364,0,.202,.11),(1.386,0,.192,.106),(1.415,0,.111,.096),(1.445,0,.077,.084)],.0035)
tailor('Collar','Top',[(1.414,0,.112,.106),(1.448,0,.084,.090),(1.468,0,.079,.086),(1.474,0,.075,.083)])
# Tailored waistband & bronze belt buckle for a clean torso-to-pant transition
tailor('Belt','Leather',[(.788,0,.198,.133),(.814,0,.200,.135),(.840,0,.198,.133)])
bkl=box('Bronze',0,.137,.814,.044,.014,.034,.005);bkl.name='BeltBuckle'
# Subtle chest pocket trim
pkt=box('Top',.082,.127,1.225,.068,.012,.072,.004);pkt.name='Pocket'
for s in [-1,1]:
 pts=[(0,.109,1.396),(.071*s,.058,1.463),(.103*s,.073,1.421),(.052*s,.13,1.333)]
 back=[(x,y-.006,z) for x,y,z in pts]
 faces=[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)] if s>0 else [(3,2,1,0),(4,5,6,7),(1,5,4,0),(2,6,5,1),(3,7,6,2),(0,4,7,3)]
 mesh('Lapel','Top',pts+back,faces)
for z in [1.34,1.26,1.18,1.10,1.02,.94,.86]:
 oval('Snap','Pearl',0,.132 if z>1.16 or z<.91 else .12,z,.005,.004,.005,10)
for j,s in enumerate([-1,1]):
 textile('Pant'+str(j),'Bottom',[(.082,s*.104,.074,.078),(.105,s*.106,.072,.081),(.14,s*.105,.064,.07),(.16,s*.106,.07,.075),(.195,s*.101,.061,.072),(.28,s*.103,.069,.076),(.39,s*.1,.075,.08),(.428,s*.103,.067,.08),(.448,s*.099,.072,.089),(.468,s*.1,.075,.087),(.54,s*.098,.082,.092),(.64,s*.096,.088,.106),(.77,s*.087,.098,.12),(.88,s*.084,.096,.116)],.003)
 # Clean sneaker silhouette (all parts prefixed Sole* so leg-swing animation moves them together)
 sole_base=box('Cloud',s*.105,.043,.016,.134,.272,.024,.010);sole_base.name='SoleBase'+str(j)
 shoe=box('Shoe',s*.105,.041,.039,.130,.262,.042,.020);shoe.name='Sole'+str(j)
 o=oval('SoleUpper'+str(j),'Shoe',s*.105,.052,.068,.062,.122,.046,24);o.rotation_euler.x=-.12
 toe=oval('SoleToe'+str(j),'Cloud',s*.105,.156,.038,.056,.038,.026,18);toe.rotation_euler.x=.08
 heel=oval('SoleHeel'+str(j),'Shoe',s*.105,-.055,.076,.058,.052,.046,18)
 tongue=box('Cloud',s*.105,.052,.110,.064,.024,.052,.008);tongue.name='SoleTongue'+str(j);tongue.rotation_euler.x=.38
 for k in range(4):
  o=box('Cloud',s*.105,.046+k*.017,.108-k*.006,.066,.006,.004,.001);o.name='SoleLace'+str(k)+'_'+str(j)
 textile('Sleeve'+str(j),'Top',[(1.064,s*.229,.065,.081),(1.079,s*.229,.067,.082),(1.091,s*.227,.061,.079),(1.164,s*.222,.064,.081),(1.274,s*.209,.071,.095),(1.326,s*.202,.073,.097),(1.367,s*.189,.067,.085),(1.395,s*.164,.049,.06)],.0025)
 cuff=tailor('SleeveCuff'+str(j),'Top',[(1.055,s*.229,.068,.084),(1.072,s*.229,.069,.085),(1.084,s*.228,.066,.082)])
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.convert(target='MESH')
export('guest')
