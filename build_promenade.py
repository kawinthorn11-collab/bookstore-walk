"""Run with Blender --background --factory-startup --python build_promenade.py"""
from pathlib import Path
root=Path(__file__).resolve().parent
src=(root/'build_atrium.py').read_text('utf8')
exec(src.split('for level,z0 in enumerate')[0])
level=0
pearl=mat('Gallery porcelain',(.86,.828,.76),.33)
green=mat('Verde Alpi',(.023,.102,.078),.24)
gold=mat('Satin brass',(.77,.48,.20),.24,.64)
sky=mat('Clerestory',(.72,.88,1),.46,0,1.35)
glass=mat('Gallery glazing',(.51,.75,.77),.08)
def slab(a,b,c,d):
    box(stone,(a+b)/2,(c+d)/2,-.105,b-a,d-c,.21)
# Continuous bookstore frontage; the western escalator remains open.
slab(-36,-22,-6,0);slab(-22,-10,-1.8,0);slab(-22,-10,-6,-4.2)
slab(-10,60,-6,0);slab(-10,30,-20,-6)
for side in [-1,1]:
    y=-3+side*1.2
    box(glass,-16,y,.57,12,.045,1.1)
    box(gold,-16,y,1.12,12.06,.072,.058)
    box(dark,-16,y,.058,12.06,.103,.116)
    for i in range(11):box(brass,-22+i*1.2,y,.57,.024,.06,1.1)
for m,h,w in [(glass,1.08,.05),(brass,.065,.07)]:
    box(m,-10,-3,.54 if m==glass else 1.11,w,2.4,h)
for x in [-10,30]:
    box(oak,x,-33,2,.24,14,4)
    for k in range(42):box(brass,x+(.14 if x<0 else -.14),-26.2-k*.33,2,.04,.035,4)
# Woven walnut ceiling and long cove lights. The roof spans the new 40 x 20 m room.
box(pearl,10,-13,6.65,40,14,.22)
for x in [-10,30]:box(pearl,x,-13,5.26,.24,14,2.72)
for y,z in [(-6,5.73),(-20,5.29)]:box(pearl,10,y,z,40,.16,2*(6.75-z))
for j in range(18):
    for i in range(80):
        pts=[]
        for t in (i,i+1):
            x=-10+t*.5
            y=-13+(j-8.5)*.73+.51*sin(x*.33+j*.22)
            z=5.80+.29*sin(x*.48+j*.45)
            for dy,dz in [(-.058,0),(.058,0),(.058,.61),(-.058,.61)]:pts.append((x,y+dy,z+dz))
        quad(oak,pts,[(0,1,5,4),(1,2,6,5),(3,0,4,7)])
        if j%3==1:quad(light,[(x,y,z-.008) for x,y,z in [pts[k] for k in [0,1,5,4]]],[(0,1,2,3),(3,2,1,0)])
for x in [-5,10,25]:
    for j in range(3):
        r=2.55-j*.62;z=4.85-j*.42
        ring(gold,x,-13,z,r,.09,.20,80,1.46)
        ring(light,x,-13,z-.108,r-.012,.065,.025,80,1.46)
        for t in range(4):
            a=t*pi/2+j*.28
            box(dark,x+1.46*(r-.046)*cos(a),-13+(r-.046)*sin(a),(6.56+z)/2,.014,.014,6.56-z)
    ring(green,x,-13,.004,2.65,.13,.006,96,1.46)
    ring(gold,x,-13,.005,2.46,.023,.006,96,1.46)
for y in [-.42,-5.6,-19.63]:
    for dy,w,m in [(0,.09,green),(.09,.017,gold),(-.09,.017,gold)]:box(m,10,y+dy,.005,39.94,w,.006)
for x in [-6,2,10,18,26]:
    ring(pearl,x,-3,4.38,2.19,.36,.23,80,1.75)
    ring(gold,x,-3,4.268,2.2,.045,.07,80,1.75)
    ring(light,x,-3,4.245,2.07,.125,.038,80,1.75)
    for dx in [-2.6,2.6]:
        for dy in [-1.35,1.35]: box(brass,x+dx,-3+dy,4.6,.023,.023,.4)
for x in [-8,10,28]:
    box(green,x,-19.81,3.19,3.88,.25,.85)
    box(brass,x,-19.81,2.76,3.91,.27,.035)
    label('F O O D   H A L L',x,-19.66,3.21,.31,light)
    for dx in [-1.4,1.4]:box(brass,x+dx,-19.81,4.86,.035,.035,2.52)
# Two back-to-back displays in each island, with a Continuous 5 m centre aisle.
pods=[]
for j in range(12):
    x=[-6.7,-.05,6.6,13.4,20.05,26.7][j%6]
    y=-8.65 if j<6 else -17.35
    pods.append([x,y])
    accent=[green,dark,oak][j%3]
    for m,w,d,h,z in [(dark,4.12,1,.14,.07),(gold,4.29,1.13,.055,.165),(oak,4.3,1.14,.31,.345),(accent,4.2,.16,1.83,1.32),(accent,4.38,1.19,.115,2.19)]:
        box(m,x,y,z,w,d,h)
    for dx in [-2.11,2.11]:
        box(gold,x+dx,y,1.32,.055,1.1,1.68)
        box(oak,x+dx,y,1.32,.074,.86,1.68)
    for i in range(4):
        box(oak,x,y,.5+i*.55,4.3,1.12,.055)
        for side in [-1,1]:
            box(gold,x,y+side*.56,.5+i*.55,4.31,.02,.036)
            box(light,x,y+side*.485,.466+i*.55,4.2,.026,.018)
    for dx in [-1.6,1.6]:box(gold,x+dx,y,2.49,.023,.023,.55)
    box(accent,x,y,2.91,3.72,.105,.42)
    title=['ATELIER','TAILORING','STYLE','ACCESSORIES','STUDIO','OBJECTS','PORCELAIN','TABLEWARE','DESIGN','DECOR','LIFESTYLE','TASTE'][j]
    for s in [-1,1]:label('  '.join(title),x,y+s*.062,2.91,.19,light,s==1)
# Reeded bronze end panels and planted islands at the outer edges.
for x,y in pods:
    for sign in (-1,1):
        for j in range(11):
            box(gold,x+sign*2.152,y+(j-5)*.089,1.3,.016,.018,1.53)
        box(light,x+sign*2.16,y,2.12,.018,.95,.019)
leaf=[mat('Leaf '+str(i),c,.53) for i,c in enumerate([(.043,.143,.065),(.122,.254,.072),(.021,.092,.042)])]
import random
rng=random.Random(928)
for x in [-9.22,29.22]:
    for y in [-10.8,-15.2]:
        for z,r,h,m in [(.085,.42,.17,dark),(.38,.51,.52,pearl),(.65,.515,.047,gold),(.668,.48,.017,dark)]:
            ring(m,x,y,z,r,r-.002,h,32)
        for i in range(66):
            a=2.39996*i
            height=rng.uniform(.67,1.68)
            radius=rng.uniform(.35,.96)
            w=rng.uniform(.045,.103)
            verts=[];faces=[]
            for k in range(9):
                t=k/8;spread=radius*(.15+.93*t*t)
                for edge in [-1,0,1]:
                    v=w*edge*sin(pi*t)**.7
                    verts.append((x+spread*cos(a)+v*sin(a),y+spread*sin(a)-v*cos(a),.66+height*sin(t*1.99)-abs(v)*.55))
                if k:
                    for j in [0,1]:
                        n=k*3+j
                        faces.extend([(n-3,n-2,n+1,n),(n,n+1,n-2,n-3)])
            quad(leaf[i%3],verts,faces)
for j in range(8):
    x=-6.9+j*4.8
    box(oak,x,-37.17,3.4,4.6,.125,.59)
    box(light,x,-37.086,3.09,4.6,.035,.028)
    box(gold,x,-37.08,3.68,4.6,.034,.033)
    for t in [-1,1]:
        for i in range(3):box(gold,x+t*(2.1+.075*i),-37.09,1.54,.024,.032,3.07)
for m,(v,f) in batches.items():
    o=mesh('L0 '+m.name,v,f,m)
    if m in (green,dark,pearl):
        b=o.modifiers.new('Rounded edge','BEVEL');b.width=.014;b.segments=3;b.limit_method='ANGLE'
        o.modifiers.new('Smooth highlights','WEIGHTED_NORMAL')
(out/'islands.js').write_text('export default '+json.dumps(pods)+';\n')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'promenade.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'promenade.glb'),export_format='GLB',export_apply=True,export_yup=True)
# Re-export existing ceiling details for the older sections only.
src=src.split("(out/'plan.js')")[0].replace('z=z0+3.36','if not level and -10<x<30:continue\n        z=z0+3.36').replace("x=(hall['x0']", "if hall['name']=='food':hall['y0']-=14;hall['y1']-=14\n        x=(hall['x0']")
exec(src)
bpy.ops.export_scene.gltf(filepath=str(out/'atrium53.glb'),export_format='GLB',export_apply=True,export_yup=True)
