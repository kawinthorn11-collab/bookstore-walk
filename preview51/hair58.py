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
 cut=bell(x,.023)*bell(z-1.5507,.0014)
 cheek=bell(x-.047,.027)*bell(z-1.586,.024)
 orbit=bell(x-.034,.022)*bell(z-1.625,.014)
 brow=bell(x-.036,.026)*bell(z-1.646-.003*sin((x-.021)*122),.0038)
 under=bell(z-1.495,.032)
 shade=1-.46*cut-.34*orbit-.42*under-.94*brow-.39*bell(z-1.676,.018)*bell(x,.12)+rand.uniform(-.017,.017)
 if y<.04:shade=.88
 return (max(.04,shade*(1-.18*lip)),max(.018,shade*(1-.73*lip-.145*cheek)),max(.016,shade*(1-.47*lip-.08*cheek)))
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
 for j in range(76):
  side=-1 if j<54 else 1
  u=(j if j<54 else j-54)/(54 if j<54 else 22)
  path=[]
  for k in range(12):
   t=k/11
   a=.32+side*(.08+t*(1.46 if side<0 else 1.06))+.16*sin(t*pi+cut)*t
   z=1.674+.009*(cut%4)+(.019+.009*(cut%3))*sin(t*pi)-(.047 if cut%2 else .015)*t*t
   r=.106+.007*sin(t*pi)+.003*sin(j)
   path.append((.885*r*sin(a),r*cos(a)-.119*u+.011+(.009 if cut%3==0 else 0)*sin(pi*t),z+(.098-.026*t)*sin(u*1.68)+.004*sin(4*t+2*j)))
  paths.append((path,.0075,.003,rand.uniform(.72,2.12)))
 locks('Sweep'+str(cut),paths)
oval('Temple','Hair',-.074,-.022,1.67,.016,.06,.072)
oval('Temple','Hair',.074,-.022,1.67,.016,.06,.072)
oval('Crown','Hair',0,-.004,1.704,.091,.115,.072,32)
oval('Nape','Hair',0,-.067,1.635,.081,.057,.111)
oval('Bun','Hair',0,-.115,1.715,.066,.062,.068)
oval('Long','Hair',0,-.086,1.509,.11,.056,.18)

