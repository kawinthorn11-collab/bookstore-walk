"""Run with Blender --background --factory-startup --python build_arcade54.py"""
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
# Shallow back-lit coffers between the walnut ribs.
for i in range(6):
    xx=-6.7+i*6.67
    box(sky,xx,-13,6.515,6.41,5.74,.033)
    for j in range(4):box(brass,xx-2.4+j*1.6,-13,6.475,.05,5.78,.058)
for j in range(18):
    for i in range(50):
        pts=[]
        for t in (i,i+1):
            x=-10+t*.8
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

# Continuous quarter-round mouldings for the counters, coping and light baffles.
def pill(m,x,y,z,w,d,h,r=.15,n=6):
    r=min(w/2,d/2,r)
    path=[]
    for i in range(4):
        u,v=[(1,1),(-1,1),(-1,-1),(1,-1)][i]
        for j in range(n+1):
            a=(i+j/n)*pi/2
            path.append((x+u*(w/2-r)+r*cos(a),y+v*(d/2-r)+r*sin(a)))
    l=len(path)
    quad(m,[(a,b,z+h*s*.5) for s in (-1,1) for a,b in path],
         [tuple(reversed(range(l))),tuple(range(l,2*l))]+[(i,(i+1)%l,(i+1)%l+l,i+l) for i in range(l)])
def disk(m,x,y,z,r,h,n=16):
    vertices=[(x+r*cos(i*2*pi/n),y+r*sin(i*2*pi/n),z+a*h*.5) for a in [-1,1] for i in range(n)]
    quad(m,vertices,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
def bulb(m,x,y,z,r):
    verts=[];faces=[]
    for i in range(9):
        a=pi*(i/8-.5)
        for k in range(16):
            b=k*pi/8
            verts.append((x+r*cos(a)*cos(b),y+r*cos(a)*sin(b),z+r*sin(a)))
            if i:
                a1=i*16+k;a2=i*16+(k+1)%16
                faces.append((a1-16,a2-16,a2,a1))
    quad(m,verts,faces)
terracotta=mat('Burnished copper',(.45,.117,.052),.33,.34)
mulberry=mat('Merlot lacquer',(.18,.019,.026),.24)
teal=mat('Jade ceramic',(.015,.166,.135),.24)
bone=mat('Ivory stone',(.78,.71,.56),.32)
onyx=mat('Blackened steel',(.014,.018,.021),.27,.54)
stem=mat('Palm bronze',(.21,.11,.061),.56)
# Tall lanterns flanking the main spine
for x in [-8.7,28.7]:
    for j in range(11):
        y=-13+sin(j*2.4)*1.03
        xx=x+.64*cos(j*2.4)
        z=2.72+j*.216
        box(brass,xx,y,(z+6.56)*.5,.016,.016,6.56-z)
        bulb(light,xx,y,z,.095+j%3*.028)
        ring(gold,xx,y,z,.102+j%3*.028,.012,.021,20)
# Double-sided retail concessions; the smaller plinths and counter samples leave clear sight lines.
names=['Apple','STARBUCKS','bonchon','ROS NIYOM','S&P','GINGER FARM','SEE FAH','NARA','ROS PROD','HUA SENG HONG','ROS NIYOM','ROS NIYOM']
for j in range(12):
    x=[-6.7,-.05,6.6,13.4,20.05,26.7][j%6]
    y=-8.65 if j<6 else -17.35
    pods.append([x,y])
    accent=[onyx,green,mulberry,terracotta,mulberry,green,teal,dark,terracotta,mulberry,teal,green][j]
    top=[oak,stone,dark,bone][j%4]
    pill(dark,x,y,.073,4.08,1.03,.146,.29)
    pill(light,x,y,.15,4.105,1.045,.027,.28)
    pill(accent,x,y,.527,4.31,1.14,.72,.35)
    pill(gold,x,y,.89,4.32,1.15,.027,.35)
    pill(top,x,y,.965,4.38,1.19,.129,.35)
    pill(gold,x,y,1.029,4.34,1.18,.012,.35)
    if j%3!=2:
        for i in range(38):
            for side in [-1,1]:
                box(oak if j%3 else gold,x+(i-18.5)*.094,y+side*.572,.524,.041 if j%3 else .014,.022,.681)
    else:
        for h in [.25,.32,.67,.74]:pill(gold,x,y,h,4.325,1.16,.015,.35)
    # backlit panels and menu track
    pill(onyx,x,y,1.712,4.0,.13,.886,.063)
    for dx in [-1.99,-.98,0,.98,1.99]:box(brass,x+dx,y,1.724,.03,.183,.91)
    pill(accent,x,y,2.195,4.05,.26,.096,.11)
    for i in [-1.88,-.94,0,.94,1.88]:box(brass,x+i,y,1.15,.035,.053,.26)
    for s in [-1,1]:
        box(light,x,y+s*.115,2.14,3.98,.026,.018)
        for i in range(4):
            xx=x+s*(i-1.5)*.98
            yy=y+s*.36
            if j==0:
                if i==3:
                    pill(brass,xx,yy,1.05,.35,.21,.016,.02)
                    box(onyx,xx,yy-s*.099,1.16,.35,.018,.22)
                    box(sky,xx,yy-s*.087,1.16,.326,.006,.2)
                else:
                    pill(pearl,xx,yy,1.072,.195,.133,.072,.035)
                    box(onyx,xx,yy,1.206,.108,.018,.202)
                    box([teal,sky,ice][i],xx,yy+s*.011,1.206,.10,.006,.187)
            elif j==1:
                for t in [-.088,.088]:
                    disk(pearl,xx+t,yy,1.129,.07,.18)
                    disk(mint,xx+t,yy,1.132,.071,.071)
                    disk(dark,xx+t,yy,1.22,.078,.017)
            elif j in [2,4]:
                pill(pearl,xx,yy,1.119,.305,.226,.158,.024)
                pill(accent,xx,yy,1.202,.324,.24,.042,.024)
                box(brass,xx,yy,1.128,.033,.243,.194)
            else:
                # ceramic bowls with fluted rims and flat bamboo lids
                for r,h,m in [(.112,.055,dark),(.135,.086,pearl),(.151,.121,pearl),(.158,.156,accent),(.163,.19,oak)]:
                    disk(m,xx,yy,1.032+h,r,.035,16)
                disk(gold,xx,yy,1.256,.028,.032,12)
    for dx in [-2.04,2.04]:
        box(brass,x+dx,y,1.96,.046,.062,1.94)
        bulb(light,x+dx,y,2.326,.091)
    z=2.89+.082*(j%3)
    if j%3==0:
        pill(accent,x,y,z,4.39,.55,.58,.25)
        pill(gold,x,y,z-.298,4.36,.52,.024,.245)
    elif j%3==1:
        pill(accent,x,y,z,4.28,1.05,.53,.45)
        for k in range(23):
            box(oak,x+(k-11)*.181,y,z+.348,.087,1.26,.15)
    else:
        pill(accent,x,y,z,4.31,.72,.6,.32)
        for k in range(20):
            box(accent if k%2 else pearl,x+(k-9.5)*.208,y,z+.395,.208,1.22,.18)
    for s in [-1,1]:
        w=[.28,.53,.365][j%3]
        label(names[j],x,y+s*w,z,.34 if len(names[j])<7 else .294,light,s==1)
        box(light,x,y+s*.22,z-.317,3.81,.033,.026)
    for dx in [-1.66,1.66]:
        box(brass,x+dx,y,(6.48+z)*.5,.021,.021,6.48-z)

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
steel=mat('Brushed steel',(.42,.44,.45),.32,.56)
for j in range(8):
    x=-6.9+j*4.8
    box(oak,x,-37.17,3.4,4.6,.125,.59)
    box(light,x,-37.086,3.09,4.6,.035,.028)
    box(gold,x,-37.08,3.68,4.6,.034,.033)
    for t in [-1,1]:
        for i in range(3):box(gold,x+t*(2.1+.075*i),-37.09,1.54,.024,.032,3.07)
    # Pass window, oak slats, warmer and glazed prep counter.
    ink=[green,mulberry,onyx,teal][j%4]
    box(ink,x,-37.145,.54,4.49,.094,.99)
    box(brass,x,-37.083,.1,4.49,.056,.13)
    box(brass,x,-37.071,1.012,4.54,.081,.064)
    box(light,x,-37.058,.938,4.42,.022,.023)
    for i in range(26):
        box(oak if j%2 else brass,x+(i-12.5)*.166,-37.088,.535,.084 if j%2 else .016,.038,.71)
    box(steel,x,-39.29,.59,4.3,.68,1.18)
    box(onyx,x,-39.275,1.195,4.3,.71,.045)
    box(oak,x,-39.46,1.73,4.3,.42,.068)
    box(light,x,-39.27,1.68,4.21,.044,.022)
    for i in range(14):
        xx=x+(i-6.5)*.265
        disk([green,pearl,terracotta,brass][(i+j)%4],xx,-39.42,1.88,.079,.216,10)
        disk(dark,xx,-39.42,2,.086,.034,10)
    for t in [-1,1]:
        xx=x+t*1.45
        box(brass,xx,-37.7,2.65,.016,.016,.88)
        disk(ink,xx,-37.7,2.18,.153,.143)
        disk(light,xx,-37.7,2.098,.135,.025)
        box(brass,xx,-37.31,1.325,.027,.039,.54)
    box(glass,x,-37.31,1.329,2.89,.019,.506)
    box(gold,x,-37.49,1.588,2.968,.42,.036)
    box(light,x,-37.38,1.56,2.84,.027,.016)
    for t in [-1,0,1]:
        disk(steel,x+t*.72,-38.86,1.36,.24,.31,18)
        disk(dark,x+t*.72,-38.86,1.528,.255,.037,18)
        disk(gold,x+t*.72,-38.86,1.58,.049,.066,10)
    box(dark,x+1.78,-37.55,1.135,.275,.23,.164)
    box(onyx,x+1.78,-37.53,1.34,.372,.046,.244)
    box(teal,x+1.78,-37.5,1.34,.344,.018,.211)
# Backlit sunburst screens and ribbed oak end walls.
for x,side in [(-10,1),(30,-1)]:
    box(green,x+side*.12,-13,2.75,.064,13.74,5.52)
    for i in range(89):
        y=-13+.151*(i-44)
        if abs(y+13)>1.89:
            box(oak,x+side*.194,y,2.76,.085,.09,5.47)
            if i%7==0:box(light,x+side*.241,y,2.75,.014,.018,5.23)
    for i in range(60):
        a=i*2*pi/60
        r=1.68+.12*sin(6*a)
        path=[(.77,a-.017),(r,a-.006),(r,a+.006),(.77,a+.017)]
        quad(gold if i%3 else light,[(x+side*.18,-13+b*cos(t),2.4+b*sin(t)) for b,t in path],[(0,1,2,3),(3,2,1,0)])
    for dz in [.15,5.46]:box(gold,x+.25*side,-13,dz,.04,13.66,.085)
for m,(v,f) in batches.items():
    o=mesh('L0 '+m.name,v,f,m)
    if m in (green,teal,mulberry,terracotta):
        b=o.modifiers.new('Rounded edge','BEVEL');b.width=.014;b.segments=2;b.limit_method='ANGLE'
        o.modifiers.new('Smooth highlights','WEIGHTED_NORMAL')
(out/'islands.js').write_text('export default '+json.dumps(pods)+';\n')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'promenade54.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'promenade54.glb'),export_format='GLB',export_apply=True,export_yup=True)
