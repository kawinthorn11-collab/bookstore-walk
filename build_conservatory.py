"""Bookstore Walk V58. Blender 5.3 -b --factory-startup -P build_conservatory.py
Metres, Z up. Export each bay independently so the client shares geometry.
"""
import bpy, math, random, sys, os
from pathlib import Path
from math import pi, sin, cos, sqrt, exp
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from collections import defaultdict
import numpy as np
home=Path(__file__).resolve().parent
out=home/'conservatory';out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.view_settings.view_transform='AgX'
scene.world=bpy.data.worlds.new('Morning')
scene.world.color=(.37,.54,.67)
mats={}
def material(name,color,r=.53,metal=0,glow=0):
 m=bpy.data.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF').inputs
 rgb=tuple((v/255)**2.2 for v in bytes.fromhex(color))+(1.,)
 p['Base Color'].default_value=rgb;p['Roughness'].default_value=r;p['Metallic'].default_value=metal
 if glow:p['Emission Color'].default_value=rgb;p['Emission Strength'].default_value=glow
 m.diffuse_color=rgb;mats[name]=m
for k,v in dict(Oak='936341',Floor='cdc5b3',Pearl='e2d9c5',Jade='12544d',Indigo='142a31',Velvet='964538',Cloud='fff9ef',Clay='b77255',Leather='85472b',Terra='985431',Soil='302120',Fern='294e2a',Leaf='598435',Lime='93ad4d',Stem='66522f',Ivory='f2dbac',Wine='70392e').items():material(k,v)
material('Iron','24565b',.35,.56);material('Verdigris','568d87',.42,.45)
material('Bronze','d4a268',.28,.77);material('Bright','f0c075',.24,.61)
material('Sky','d7f3ff',.2,0,1.65);material('Frost','98c4c1',.31,.18,.22)
material('Cove','ffdfa6',.37,0,3.8)
random.seed(58)
B=defaultdict(lambda:[[],[],[]])
V=Vector
def put(m,v,f,s=False):
 a,b,c=B[m];i=len(a);a.extend(v);b.extend(tuple(i+j for j in q) for q in f);c.extend([s]*len(f))
def slab(m,x,y,z,w,d,h):
 put(m,[(x+i*w/2,y+j*d/2,z+k*h/2) for k in (-1,1) for j in (-1,1) for i in (-1,1)],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(3,2,6,7),(2,0,4,6),(1,3,7,5)])
def grid(m,rows,s=True,wrap=False,reverse=False):
 n=len(rows[0]);f=[]
 for i in range(len(rows)-1):
  for j in range(n if wrap else n-1):
   k=i*n+j;l=i*n+(j+1)%n;f.append((k,l,l+n,k+n))
 put(m,[v for row in rows for v in row],[q[::-1] for q in f] if reverse else f,s)
def tube(m,path,r,n=6):
 pts=[V(p) for p in path];axis=None;rows=[]
 for i,p in enumerate(pts):
  t=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
  if axis is None:axis=V((0,0,1) if abs(t.z)<.91 else (0,1,0))
  a=t.cross(axis).normalized();axis=a.cross(t)
  R=r if isinstance(r,(int,float)) else r[i]
  rows.append([p+R*(axis*cos(j*2*pi/n)+a*sin(j*2*pi/n)) for j in range(n)])
 grid(m,rows,n>4,True)
def lathe(m,x,y,profile,n=28,scale=1):
 grid(m,[[(x+r*cos(j*2*pi/n),y+scale*r*sin(j*2*pi/n),z) for j in range(n)] for r,z in profile],True,True)
def medallion(m,x,y,z,r,n=12,h=None):
 lathe(m,x,y,[(r*sin(j*pi/6),z-(h or r)*cos(j*pi/6)) for j in range(7)],n)
def band(m,x,y,z,r,w,depth,axis=0,ratio=1,start=0,end=pi,n=32):
 def arc(R,d):
  return [(x+R*cos(a),y+d,z+R*ratio*sin(a)) if axis==0 else (x+d,y+R*cos(a),z+R*ratio*sin(a)) for a in [start+(end-start)*j/n for j in range(n+1)]]
 a,b,c,d=arc(r-w,-depth/2),arc(r,-depth/2),arc(r,depth/2),arc(r-w,depth/2)
 for i,j in [(a,b),(b,c),(c,d),(d,a)]:grid(m,[i,j],True,False,axis==0)
def column(x,y,H,r):
 lathe('Iron',x,y,[(r*1.6,0),(r*1.6,.26),(r*1.38,.34),(r,.5),(r*.92,H-.48),(r*1.55,H-.25),(r*1.65,H),(0,H)],20)
 for h in [.08,.3,.41,H-.46,H-.28,H-.08]:
  q=r*(1.68 if h<.31 or h>H-.3 else 1.24);lathe('Bronze',x,y,[(q*.88,h-.036),(q,h-.019),(q,h+.02),(q*.83,h+.041)],20)
 for j in range(10):
  a=j*pi/5;slab('Verdigris',x+r*.952*cos(a),y+r*.952*sin(a),H/2,.019,.019,H-.9)
def fan(x,y,z,r,ratio=1):
 for radius,w,mat in [(1,.075,'Iron'),(.954,.022,'Bright'),(.78,.054,'Verdigris'),(.34,.069,'Iron'),(.28,.021,'Bronze')]:
  band(mat,x,y,z,r*radius,w,.107 if mat=='Iron' else .081,ratio=ratio)
 for j in range(17):
  a=j*pi/16
  tube('Iron',[(x+r*k*cos(a),y,z+r*k*ratio*sin(a)) for k in [.04,.99]],.024,5)
  if j%2==1:
   medallion('Bright',x+r*.78*cos(a),y-.04,z+r*.78*ratio*sin(a),.051,8)
   path=[]
   for i in range(15):
    t=i*pi/7;q=.56+.2*cos(t);b=a+.15*sin(t)
    path.append((x+r*q*cos(b),y-.02,z+r*q*ratio*sin(b)))
   tube('Bronze',path,.018,4)
 medallion('Bright',x,y-.051,z,.123)
 slab('Iron',x,y,z,2*r,.12,.095)
def foliage(x,y,z,R,h,n=54):
 for j in range(n):
  a=j*2.39996+random.uniform(-.15,.15);d=R*random.uniform(.45,1.05);H=h*random.uniform(.35,1.08)
  leaf=V((cos(a),sin(a),0));across=V((-sin(a),cos(a),0));up=V((0,0,1))
  c=V((x,y,z))+leaf*random.uniform(.04,.22)
  if j%5==0:
   tube('Stem',[c,c+leaf*d*.37+up*H*.78,c+leaf*d+up*H*.65], [.011,.007,.002],4)
   for k in range(1,9):
    t=k/9;v=c+leaf*d*t+up*H*(2*t-1.35*t*t)
    for s in [-1,1]:
     end=v+(across*s*.21+leaf*.19)*(1.1-.55*t)-up*.068*t
     put('Lime' if j%3==0 else 'Leaf',[v,v+leaf*.07,end,v+across*s*.124-up*.025],[(0,1,2,3)])
  else:
   rows=[];w=random.uniform(.06,.16)
   for k in range(6):
    t=k/5;mid=c+leaf*d*t**1.28+up*H*(t+.4*sin(t*pi)-.31*t*t)
    rows.append([mid+(across*u+up*abs(u)*.27)*w*(.01+sin(pi*t)**.8) for u in [-1,0,1]])
   grid(random.choice(['Leaf','Fern','Leaf','Lime','Fern']),rows)
def vine(x,y,z,length,scale=1):
 path=[V((x+.115*sin(j*.57),y+.08*cos(j*.63),z-j*length/16)) for j in range(17)]
 tube('Stem',path,[.013-.00065*j for j in range(17)],4)
 for i,p in enumerate(path):
  a=i*2.4;u=V((cos(a),sin(a),-.58))*scale*random.uniform(.13,.27);w=V((-sin(a),cos(a),.34))*u.length*.33
  put(random.choice(['Leaf','Fern','Lime']),[p,p+u*.29+w,p+.73*u+.65*w,p+u,p+.72*u-.69*w,p+.28*u-w,p+.48*u+V((0,0,.041))],[(6,j,(j+1)%6) for j in range(6)],True)
def export(name,lights=[]):
 for m,(v,f,smooth) in B.items():
  mesh=bpy.data.meshes.new(name+' '+m);mesh.from_pydata(v,[],f);mesh.polygons.foreach_set('use_smooth',smooth);mesh.update()
  obj=bpy.data.objects.new(name+' '+m,mesh);scene.collection.objects.link(obj);mesh.materials.append(mats[m])
 for x,y,z,w in lights:
  lamp=bpy.data.lights.new('Softbox','AREA');lamp.energy=w;lamp.shape='DISK';lamp.size=4;lamp.color=(1,.89,.71)
  o=bpy.data.objects.new('Softbox',lamp);scene.collection.objects.link(o);o.location=(x,y,z)
 bpy.ops.wm.save_as_mainfile(filepath=str(out/(name+'.blend')),compress=True)
 bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',export_lights=False)
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete()
 B.clear()

def bake_sun():
 # Orthographic sun visibility through the real roof trusses and planting, blurred by the angular disc.
 v=[];f=[]
 for mat,(points,faces,_) in B.items():
  if mat in ['Frost','Sky','Cove','Floor']:continue
  base=len(v);v.extend(points)
  for face in faces:
   if min(points[j][2] for j in face)>.08:f.append(tuple(base+j for j in face))
 tree=BVHTree.FromPolygons(v,f)
 N=768;direction=V((.41,-.35,1)).normalized()
 result=np.ones((N,N),dtype=np.float32)
 for j in range(N):
  y=(j+.5)*18/N-9
  for i in range(N):
   x=(i+.5)*20/N
   dist=tree.ray_cast((x,y,.02),direction,18)[3]
   if x>14:dist=dist or tree.ray_cast((x-20,y,.02),direction,18)[3]
   if dist:result[j,i]=.035
 for _ in range(3):
  for d in [0,1]:result=(2*result+np.roll(result,1,d)+np.roll(result,-1,d))*.25
 rgba=np.ones((N,N,4),np.float32);rgba[:,:,:3]=result[:,:,None]
 tex=bpy.data.images.new('Window shadow',N,N,alpha=False);tex.colorspace_settings.name='Non-Color'
 tex.pixels.foreach_set(rgba.ravel());tex.filepath_raw=str(out/'morning.png');tex.file_format='PNG';tex.save()
def garden(walkway=False):
 slab('Floor',10,0,-.08,20,18,.16)
 # Curved translucent roof over a double row of ribs.
 for j in range(9):
  x=.04+2.5*j
  if j==8:break
  band('Iron',x,0,5.4,8.64,.132,.102,1,.69,n=48)
  if j%2:continue
  band('Bronze',x,0,5.4,8.49,.043,.13,1,.69,n=48)
  band('Iron',x,0,5.4,8.13,.09,.11,1,.69,n=48)
  for k in range(30):
   a=pi*k/30;b=pi*(k+1)/30
   tube('Verdigris',[(x,r*cos(t),5.4+.69*r*sin(t)) for r,t in [(8.12,a),(8.52,(a+b)/2),(8.12,b)]],.029,4)
  for s in [-1,1]:
   if s>0 and j%4:continue
   column(x,s*8.42,5.62,.19)
   for k in range(1,6):
    tube('Bronze',[(x,s*(8.4-(.6+k*.24)*t),5.17+1.5*sin(t*pi/2)) for t in [i/12 for i in range(13)]],.033)
   for k in range(9):vine(x+random.uniform(-.48,.48),s*(8.1-.26*k),6.18+.24*k,random.uniform(1.1,2.7))
 grid('Sky',[[(x,8.7*cos(a*pi/48),5.4+6.03*sin(a*pi/48)) for a in range(49)] for x in [0,20]],reverse=False)
 for i in range(23):
  a=i*pi/22
  y=8.59*cos(a);z=5.4+5.921*sin(a)
  slab('Iron',10,y,z,20,.067,.092)
  if i%4==3:slab('Bright',10,y,z-.05,20,.033,.028)
 for s in [-1,1]:
  slab('Iron',10,s*8.79,6.47,20,.32,1.97)
  for y,z,w,m in [(8.55,5.98,.17,'Verdigris'),(8.53,6.08,.042,'Bright'),(8.5,6.18,.05,'Cove'),(8.66,4.69,.12,'Bronze'),(8.58,4.55,.044,'Cove')]:slab(m,10,s*y,z,20,.18,w)
  for y,w,m in [(8.09,.03,'Bright'),(5.57,.19,'Jade'),(5.41,.021,'Bronze'),(3.38,.033,'Bronze'),(3.29,.052,'Iron')]:
   slab(m,10,s*y,.004,20,w,.008)
 for x in [5,15]:
  if walkway:
   for s in [-1,1]:
    u=x+s*2.5
    for face in [-1,1]:
     for t in [-1,1]:slab('Iron',u+t*2.46,face*8.92,2.67,.095,.14,5.32)
     for t in [-1,0,1]:slab('Verdigris',u+t*1.216,face*8.92,1.75,.062,.08,3.5)
     fan(u,face*8.89,3.48,2.464,.82)
     for z,m,h in [(.35,'Jade',.7),(.72,'Bronze',.051),(1.18,'Iron',.047),(5.63,'Jade',.34)]:slab(m,u,face*8.91,z,5,.14,h)
     for d in [-1,1]:slab('Bronze',u+d*1.22,face*8.834,1.78,.028,.02,3.49)
    for offset in [-2,2]:vine(u+offset,8.36,5.34,1.42)
  else:
   # Shop side. The other wall opens to the city panorama, with arch-headed glazing.
   slab('Jade',x,8.91,5.34,10,.23,1.51)
   slab('Iron',x,8.87,3.91,4.25,.16,1.3)
   slab('Frost',x,8.75,3.89,4.04,.036,1.17)
   fan(x,8.67,3.29,2.09,.612)
   for s in [-1,1]:
    u=x+s*3.47
    slab('Pearl',u,8.94,2.26,3.01,.12,4.52)
    slab('Oak',u,8.775,2.25,2.38,.16,4.48)
    slab('Indigo',u,8.663,2.19,1.79,.08,3.64)
    for d in [-1,1]:
     for r,m in [(.91,'Bronze'),(1.02,'Iron'),(1.14,'Bronze')]:slab(m,u+d*r,8.594,2.205,.046,.054,3.69)
     slab('Cove',u+d*.845,8.612,2.234,.021,.03,3.48)
    for h in [.39,4.047]:
     slab('Bronze',u,8.617,h,2.29,.151,.064)
    slab('Jade',u,8.664,.177,2.53,.375,.34)
    for j in range(3):vine(u+random.uniform(-.98,.98),8.35,5.3,random.uniform(.96,1.47))
    column(x+s*2.14,8.63,4.61,.102)
    # Mid-height transoms with repeated arched frames, handrail and brass base.
    u=x+s*2.5
    for t in [-1,1]:slab('Iron',u+t*2.46,-8.92,2.67,.095,.14,5.32)
    for t in [-1,0,1]:slab('Verdigris',u+t*1.216,-8.92,1.75,.062,.08,3.5)
    fan(u,-8.89,3.48,2.464,.82)
    for z,m,h in [(.35,'Jade',.7),(.72,'Bronze',.051),(1.18,'Iron',.047),(5.63,'Jade',.34)]:slab(m,u,-8.91,z,5,.14,h)
    for d in [-1,1]:slab('Bronze',u+d*1.22,-8.834,1.78,.028,.02,3.49)
  # Brass pendant luminaires with stepped shades.
  for s in [-1,1]:
   for d in [-1,1]:
    u=x+2.29*d;y=s*5.3
    tube('Bronze',[(u,y,4.94),(u,y,10.16)],.018)
    lathe('Iron',u,y,[(.51,4.71),(.51,4.76),(.31,4.86),(.16,5.13),(.085,5.16),(.06,5.31)],20)
    lathe('Bronze',u,y,[(.43,4.677),(.529,4.692),(.526,4.757),(.49,4.765)],20)
    medallion('Cove',u,y,4.695,.295,16,.145)
 # Branching trees above bronze terrazzo planters. Slats are spaced above a recessed base.
 for s in [-1,1]:
  x=8.2;y=4.38*s
  for r,h,m in [(.695,.042,'Iron'),(.611,.10,'Bronze'),(.594,.46,'Terra'),(.574,.495,'Bright')]:
   lathe(m,x,y,[(r-.055,h-.08),(r,h-.04),(r,h),(r-.05,h+.018)],32)
  lathe('Terra',x,y,[(.507,.051),(.602,.425),(.566,.487),(.002,.46)])
  tube('Stem',[(x,y,.4),(x+.12,y,1.23),(x-.065,y+.12,2.34),(x+.11,y,3.83)],[.112,.097,.064,.018],9)
  for k in range(9):
   a=k*2.4;u=x+cos(a)*(.61+.19*cos(3*k));v=y+.63*sin(a);h=2.58+.16*k
   tube('Stem',[(x,y,h-1.24),((x+u)/2,(y+v)/2,h-.65),(u,v,h)],[.054,.037,.014],6)
   foliage(u,v,h,.61,.68,18)
  foliage(x,y,.45,.59,.73,62)
  for u in [9.27,10.34,11.39]:
   slab('Iron',u,y,.216,.131,.75,.38)
   slab('Bronze',u,y,.051,.31,.83,.088)
  for j in range(9):
   slab('Oak',10.33,y+.105*(j-4),.449,2.86,.096,.081)
  for j in [-1,1]:
   slab('Bronze',10.33,y+j*.44,.391,2.86,.033,.039)
   slab('Cove',10.33,y+j*.422,.35,2.76,.018,.017)
 # Openwork vault at each garden crossing.
 for r,m in [(2.95,'Jade'),(2.81,'Bronze'),(2.22,'Iron')]:
  lathe(m,10,0,[(r,.007),(r-.047,.007)],86)
 for j in range(12):
  a=pi*j/6
  path=[(10+2.485*cos(a)+.281*cos(t),2.485*sin(a)+.281*sin(t),.009) for t in [k*pi/10 for k in range(21)]]
  tube('Bronze',path,.008,4)
 if not walkway:bake_sun()
 export('skywalk' if walkway else 'garden',[(4,0,8,1360),(13,0,8,1300),(10,7,4,530)])
# Generate only the through-gallery without touching the published retail assets.
if '--skywalk' in sys.argv:
 garden(True)
 sys.exit(0)
garden()

# Individually shaped cushions with piping. Coordinates are local to each interior.
def cushion(mat,x,y,z,w,d,h,tall=False):
 def curve(u):return math.copysign(abs(u)**.38,u)
 def point(a,b):
  r=curve(cos(b));u=r*curve(cos(a));v=r*curve(sin(a));q=curve(sin(b))
  q+=.04*sin(17*u+2*sin(3*v))*v**6+.025*sin(14*v)*u**4
  return (x+u*w*.5,y+(q*h*.5+.11*v if tall else d*v*.5),z+(-d*v*.5 if tall else h*q*.5))
 grid(mat,[[point(i*pi/15,j*pi/10) for i in range(30)] for j in range(-5,6)],True,True)
 tube('Ivory' if mat!='Cloud' else 'Pearl',[point(i*pi/20,0) for i in range(41)],.004,4)
def room(wall):
 slab('Oak',0,6.5,-.06,10,13,.12)
 slab('Pearl',0,6.5,4.61,10,13,.18)
 for s in [-1,1]:
  slab(wall,s*4.94,6.5,2.25,.12,13,4.5)
  for z,d,m in [(.12,.24,'Oak'),(.26,.025,'Bronze'),(4.13,.21,'Iron'),(4.28,.074,'Cove'),(4.41,.12,'Oak')]:
   slab(m,s*4.788,6.5,z,.22,13,d)
  for k in range(6):
   y=1.1+2.1*k
   slab('Bronze',s*4.849,y,2.16,.051,.04,3.87)
   lathe('Indigo',s*2.72,y,[(.142,4.372),(.152,4.42),(.15,4.52)],14)
   lathe('Cove',s*2.72,y,[(.001,4.368),(.106,4.368),(.106,4.394)],14)
 for k in range(7):
  y=1+1.84*k
  slab('Oak',0,y,4.472,9.42,.16,.095)
  slab('Bronze',0,y-.072,4.427,9.42,.02,.024)
def shade(x,y,z):
 tube('Bronze',[(x,y,z+.26),(x,y,4.49)],.014)
 lathe('Cove',x,y,[(.038,z-.21),(.22,z-.19),(.184,z+.14),(.072,z+.26)],24)
 for i in range(12):
  a=i*pi/6
  tube('Bronze',[(x+r*cos(a),y+r*sin(a),z+b) for r,b in [(.042,-.237),(.23,-.196),(.192,.156),(.076,.265)]],.01,4)
 lathe('Iron',x,y,[(.03,z+.25),(.085,z+.25),(.081,z+.31),(.029,z+.354)],16)
def suite():
 room('Jade')
 for k in range(-3,4):slab('Iron',1.45*k,12.91,2.25,.07,.12,4.5)
 for s in [-1,1]:
  grid('Pearl',[[(s*(3.51+i*.025+.11*sin(z*.72)),12.43+.129*sin(i*.624+z*.11)+.029*sin(i*1.85),z) for i in range(56)] for z in [4.47,3.46,2.61,1.52,.3,.032]],reverse=s<0)
  for j in range(10):slab('Oak',s*(1.39+.124*j),6.46,4.372,.058,12.9,.11)
 slab('Oak',-2.91,7,.244,3.28,4.04,.426)
 for i in range(21):
  y=4.47+i*.253
  slab('Leather',-4.694,y,1.26,.298,.239,2.39)
  slab('Bronze',-4.77,y+.124,1.26,.18,.02,2.39)
 for z,m in [(2.48,'Cove'),(2.526,'Bright'),(2.61,'Oak')]:slab(m,-4.66,7,z,.31,5.56,.039)
 cushion('Cloud',-2.9,7,.636,3.24,3.97,.44)
 for s in [-1,1]:
  cushion('Cloud',-4.027,7+s*.905,.989,.921,1.73,.38)
  cushion('Jade',-3.714,7+s*.82,1.12,.491,1.34,.48)
  y=7+s*2.55
  lathe('Oak',-4,y,[(.335,.011),(.36,.08),(.323,.18),(.302,.54),(.42,.585),(.42,.664),(.01,.664)])
  lathe('Bronze',-4,y,[(.412,.576),(.427,.61),(.426,.632)])
  shade(-4,y,1.55)
 for z,mat,x,w in [(.893,'Cloud',-2.42,2.48),(.923,'Terra',-1.754,.768)]:
  grid(mat,[[(x+w*(i/38-.5),7+u,z+.016*sin((x+w*(i/38-.5))*9+u*6)+.021*sin((x+w*(i/38-.5))*19-u*10)*abs(u*.449)**4-1.59*max(abs(u)-1.906,0)**1.28) for i in range(39)] for u in [(j-35)*.062 for j in range(71)]])
 slab('Velvet',-1.89,7,.017,4.85,6.3,.034)
 for k in range(36):slab('Ivory',-.81+k*.034,7,.037,.008,6.26,.006)
 slab('Oak',4.39,7,.42,.92,4.85,.8)
 for j in range(63):slab('Jade',3.92,4.64+.076*j,.45,.041,.05,.66)
 slab('Floor',4.33,7,.864,1.02,4.88,.101)
 for y in [5.64,8.36]:
  lathe('Terra',4.33,y,[(.19,.92),(.22,1.041),(.17,1.25),(.12,1.29)])
  foliage(4.33,y,1.28,.245,.48,19)
 slab('Indigo',4.78,7,2.41,.127,3.65,2.09)
 for z in [1.34,3.47]:slab('Bronze',4.69,7,z,.059,3.72,.047)
 slab('Oak',2.76,10.94,.215,3.12,1.24,.24)
 for j in range(3):
  cushion('Leather',1.76+j,10.91,.44,1.012,1.13,.32)
  cushion('Leather',1.76+j,11.36,.794,1.01,.98,.31,True)
 for s in [-1,1]:cushion('Leather',2.76+s*1.53,10.96,.583,.21,1.21,.671)
 export('suite',[(0,7,4,540),(-4,4.45,1.55,110),(-4,9.55,1.55,110)])
suite()
def theatre(studio):
 room('Wine' if studio else 'Indigo')
 slab('Indigo',0,12.92,2.24,10,.14,4.51)
 for k in range(56):slab('Oak',.176*k-4.84,12.8,2.2,.102,.099,4.4)
 for m,y,w,h in [('Bronze',12.752,6.39,3.56),('Cove',12.699,6.231,3.45),('Indigo',12.662,6.14,3.35)]:slab(m,0,y,2.341,w,.048,h)
 for s in [-1,1]:
  for j in range(3):
   y=3.4+j*2.8
   slab('Oak',s*3.81,y,.221,1.856,2.53,.36)
   slab('Cove',s*2.877,y,.19,.019,2.46,.037)
   for k in [-1,1]:
    cushion('Jade' if studio else 'Velvet',s*3.81,y+k*.623,.492,1.814,1.219,.301)
    for l in range(5):cushion('Leather',s*4.468,y+k*.623+(l-2)*.247,1.018,.39,.246,1.164)
   shade(s*3.67,y,2.47)
   for z in [1.7,3.21]:
    slab('Bronze',s*4.733,y,z,.084,2.655,.064)
   for k in range(7):slab('Oak',s*4.784,y+(k-3)*.321,2.44,.123,.052,1.466)
 for r,m in [(2.502,'Bronze'),(2.432,'Indigo'),(2.335,'Ivory')]:lathe(m,0,7,[(r,.012),(r-.046,.012)],60)
 if studio:
  for r in [2.66,2.29,1.74]:
   lathe('Bronze',0,7,[(r,3.89),(r,4.06),(r-.035,4.06)],64)
   lathe('Cove',0,7,[(r,3.89),(r-.041,3.89),(r-.041,3.99)],64)
  for s in [-1,1]:
   for k in range(3):
    x=s*(3.45+k*.424)
    slab('Iron',x,12.482,2.05,.402,.42,3.37)
    for j in range(4):
     tube('Bright',[(x+.161*cos(a*pi/10),12.245,.894+j*.725+.161*sin(a*pi/10)) for a in range(21)],.014)
 else:
  # Playroom ceiling halo rings, showcase prize pedestals & lounge coffee tables
  for r in [2.42,1.68]:
   lathe('Bronze',0,7,[(r,3.92),(r,4.07),(r-.032,4.07)],56)
   lathe('Cove',0,7,[(r,3.92),(r-.038,3.92),(r-.038,4.01)],56)
  for s in [-1,1]:
   # Sculpted prize display pedestals flanking the main screen
   px,py=s*3.92,12.05
   lathe('Oak',px,py,[(.44,0),(.44,.08),(.38,.12),(.36,.94),(.42,.98),(.42,1.04),(0,1.04)],28)
   lathe('Bronze',px,py,[(.445,.08),(.445,.11),(.385,.11)],28)
   lathe('Bronze',px,py,[(.425,.98),(.425,1.03),(.39,1.03)],28)
   lathe('Cove',px,py,[(.30,1.042),(.30,1.055),(0,1.055)],24)
   lathe('Frost',px,py,[(.34,1.04),(.34,1.52),(.30,1.66),(.18,1.76),(0,1.79)],24)
   medallion('Bright',px,py,1.32,.14,16,.18)
   # Lounge side tables with stacked game boxes beside seating bays
   for ty in [4.8,7.6]:
    lathe('Oak',s*2.32,ty,[(.36,.44),(.36,.49),(0,.49)],24)
    lathe('Bronze',s*2.32,ty,[(.24,0),(.24,.035),(.045,.06),(.04,.44)],20)
    slab('Jade',s*2.30,ty-.04,.525,.24,.17,.06)
    slab('Velvet',s*2.34,ty+.02,.575,.20,.15,.045)
    medallion('Bright',s*2.24,ty+.09,.535,.045,12,.08)
 export('studio' if studio else 'play',[(0,3,4,680),(0,11,4,680)])
theatre(False);theatre(True)

def boutique(style):
 room('Pearl' if style==0 else 'Jade' if style==1 else 'Wine')
 wall=('Jade','Iron','Wine')[style]
 slab(wall,0,12.92,2.24,10,.151,4.49)
 for s in [-1,1]:
  for k in range(19):slab('Oak',s*(1.99+k*.149),12.76,2.19,.063,.1,4.36)
  shade(s*1.82,10.74,2.175)
  slab('Iron',s*2.27,6.5,4.23,.06,12.96,.121)
  for k in range(7):
   y=1.3+1.57*k
   lathe('Bronze',s*2.27,y,[(.124,3.87),(.127,4.01),(.036,4.09),(.034,4.23)],16)
   lathe('Cove',s*2.27,y,[(.01,3.859),(.11,3.859),(.119,3.878)],16)
  for j in range(3):
   y=3+j*3.35
   slab('Oak',s*4.52,y,1.71,.671,3.15,3.42)
   slab(wall,s*4.172,y,1.689,.04,3.012,3.36)
   for k in range(5):
    z=.45+k*.68
    slab('Oak',s*4.076,y,z,.541,3.022,.046)
    slab('Bronze',s*3.79,y,z,.038,3.042,.042)
    slab('Cove',s*3.87,y,z-.029,.068,2.954,.012)
   for t in [-1,1]:
    slab('Bronze',s*3.888,y+t*1.495,1.68,.046,.042,3.34)
    slab('Oak',s*4.08,y+t*1.576,1.68,.487,.08,3.33)
    vine(s*3.926,y+t*1.357,4.16,.78,.66)
   for w,m in [(1.573,'Iron'),(1.447,'Bronze')]:
    band(m,s*3.919,y,3.22,w,.065,.15,1,.553)
   if style==0:
    for k in range(7):
     t=pi*(k+1)/8
     tube('Bronze',[(s*3.914,y,3.21),(s*3.914,y+1.396*cos(t),3.24+.763*sin(t))],.018,4)
   elif style==1:
    for k in range(11):slab('Oak',s*4.13,y+.254*(k-5),3.65,.07,.122,.83)
   else:
    for k in range(5):medallion('Cove',s*4.06,y+(k-2)*.412,3.615,.066,8)
  # Pair of low freestanding fitting benches, different arrangements for each collection.
  y=4.75+s*style*1.27
  for d in [-1,1]:
   lathe('Bronze',s*1.68,y+d*.551,[(.198,.012),(.216,.042),(.113,.083),(.104,.319),(.211,.362)],16)
  cushion('Leather' if style!=2 else 'Velvet',s*1.68,y,.428,.783,1.932,.207)
  for dx in [-1,1]:slab('Bronze',s*1.68+dx*.326,y,.347,.031,1.74,.039)
  lathe('Terra',s*3.22,11.59,[(.297,.02),(.33,.12),(.44,.65),(.381,.819),(.013,.792)])
  foliage(s*3.22,11.59,.79,.738,1.46)
 for z,w,d,h,m in [(.074,3.96,1.14,.148,'Iron'),(.54,3.92,1.17,.93,wall),(1.043,3.97,1.22,.116,'Bronze'),(1.152,4.05,1.32,.105,'Floor')]:slab(m,0,10.95,z,w,d,h)
 for j in range(41):slab('Oak',-1.863+j*.093,10.343,.54,.046,.041,.828)
 slab('Cove',0,10.317,1.013,3.806,.02,.018)
 slab('Iron',1.19,10.917,1.241,.319,.34,.053)
 slab('Bronze',1.19,10.93,1.37,.08,.065,.239)
 slab('Indigo',1.19,10.93,1.555,.55,.057,.356)
 for j in range(2):slab('Bronze',0,12.722,2.087+j*1.185,5.95,.049,.036)
 export('boutique'+str(style),[(0,5,4,770),(0,10.9,4,650)])
for s in range(3):boutique(s)
# Self-contained architectural grafts for existing multi-storey rooms.
def arcade():
 for s in [-1,1]:
  slab('Iron',0,s*3.67,5.422,25,.151,.19)
  slab('Bronze',0,s*3.595,5.379,25,.023,.061)
  slab('Cove',0,s*3.563,5.417,25,.022,.033)
  for k in range(6):
   x=k*4.167-10.419
   vine(x,s*3.69,5.42,1.836)
   vine(x+.155,s*3.643,5.43,1.223)
   vine(x-.19,s*3.63,5.42,.895)
   tube('Bronze',[(x,s*3.66,5.471),(x,s*3.66,7.442)],.046)
 for x in [-10.4,-6.25,-2.083,2.083,6.25,10.4]:
  for r,m in [(3.761,'Iron'),(3.586,'Bronze')]:band(m,x,0,5.337,r,.091,.114,1,.193)
  for j in range(18):
   a=pi*j/18;b=pi*(j+1)/18
   tube('Verdigris',[(x,r*cos(t),5.337+.193*r*sin(t)) for r,t in [(3.51,a),(3.704,(a+b)/2),(3.51,b)]],.021,4)
 export('bays')
arcade()
def lintel():
 # Wall-mounted ornamental glass over the opening. Bottom edge at 3.15 m.
 for s in [-1,1]:
  for k in range(6):
   vine(s*(3.99+k*.151),-.263,3.72,.34+.194*k,.72)
 for r,m in [(4.64,'Iron'),(4.42,'Bronze')]:band(m,0,-.142,3.071,r,.136,.14,ratio=.141)
 for j in range(21):
  x=(j-10)*.43
  slab('Bronze',x,-.142,3.66,.027,.061,max(.076,1.17*(1-sqrt(1-(x/4.64)**2))))
 export('lintel')
lintel()
def balcony():
 for s in [-1,1]:
  for k in range(8):
   x=k*5.44-19.04
   for d in [-1,1]:vine(x+d*.119,s*10.433,4.91,1.26 if d==1 else 1.85,.85)
   band('Iron',x,s*10.611,4.29,2.72,.126,.091,ratio=.233)
   band('Bronze',x,s*10.61,4.29,2.48,.095,.09,ratio=.22)
  slab('Iron',0,s*10.692,4.99,43.59,.303,.142)
  slab('Bronze',0,s*10.506,4.96,43.64,.037,.046)
  slab('Cove',0,s*10.589,4.894,43.42,.046,.032)
 export('balcony')
balcony()
