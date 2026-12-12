"""Blender 5.3, metres. The same placement schedule drives collisions and merchandising."""
from pathlib import Path
root=Path(__file__).resolve().parent
exec((root/'build_atrium.py').read_text('utf8').split('for level,z0 in enumerate')[0])
level=0
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1
plaster=mat('Bone plaster',(.84,.812,.744),.58)
black=mat('Blackened steel',(.014,.019,.022),.30,.51)
gold=mat('Brushed brass',(.74,.46,.19),.25,.61)
jade=mat('Jade lacquer',(.016,.094,.079),.32)
glass=mat('Gallery glazing',(.44,.71,.74),.08)
navy=mat('Indigo enamel',(.022,.044,.081),.34)
wine=mat('Oxblood lacquer',(.17,.019,.025),.3)
show=mat('Museum white',(.92,.90,.855),.52)
def flush(prefix):
    for m,(v,f) in batches.items():
        obj=mesh(prefix+'_'+m.name,v,f,m)
        if m in [jade,navy,wine,black]:
            b=obj.modifiers.new('Roundover','BEVEL');b.width=.012;b.segments=2;b.limit_method='ANGLE'
            obj.modifiers.new('Soft corners','WEIGHTED_NORMAL')
    batches.clear()
# Arcade at y=-3. Width 12, clear roof 7.6 m.
box(stone,0,0,-.12,25,12,.24)
for s in [-1,1]:
    for y,w,m in [(5.72,.2,navy),(5.52,.026,gold),(3.92,.022,gold)]:
        box(m,0,s*y,.002,25,w,.004)
    box(plaster,0,s*4.9,6.24,25,2.2,1.29)
    box(oak,0,s*4.82,5.57,25,2.3,.14)
    box(light,0,s*3.75,5.59,25,.055,.086)
    box(gold,0,s*3.69,5.7,25,.08,.12)
    for i in range(10):
        x=-11.25+i*2.5
        box(light,x,s*4.84,5.49,.16,.16,.022)
    box(plaster,0,s*3.98,6.96,25,.36,1.62)
box(ice,0,0,7.74,25,7.92,.065)
for j in range(10):box(black,-12.47+2.5*j,0,7.59,.065,7.9,.23)
for j in range(-2,3):box(brass,0,j*1.32,7.52,25,.048,.088)
for r,w,z,m in [(3.5,.46,6.68,plaster),(3.4,.034,6.45,gold),(3.18,.12,6.43,light),(2.85,.084,6.08,brass),(2.83,.057,6,light)]:
    ring(m,0,0,z,r,w,.4 if w>.2 else .08,64,2.4)
for s in [-1,1]:
    for t in [-1,1]:box(brass,s*4.76,2.014*t,6.87,.022,.022,1.6)
for r,w,m in [(3.54,.14,jade),(3.32,.031,gold)]:ring(m,0,0,.004,r,w,.005,64,2.4)
# Bronze-clad planters with arched leaves, under the side coves.
leaf1=mat('Calathea',(.032,.15,.063),.52)
leaf2=mat('Fern',(.09,.261,.088),.5)
for s in [-1,1]:
    x,y=8.75,4.45*s
    for r,w,z,h,m in [(.63,.62,.25,.5,oak),(.66,.067,.45,.1,brass),(.605,.604,.52,.058,black),(.61,.08,.05,.1,light)]:
        ring(m,x,y,z,r,w,h,28,1.68)
    for j in range(66):
        a=2.4*j
        b=.85*(j%7-3)/3
        h=.5+.91*((j*37%43)/43)
        d=.84-.29*h
        pts=[]
        for q in range(6):
            t=q/5
            for side in [-1,1]:
                w=.12*sin(pi*t)**.72*side
                pts.append((x+b+cos(a)*d*t-sin(a)*w,y+sin(a)*d*t+cos(a)*w,.535+h*t*(1.66-.93*t)+.045*side*t))
        faces=[(j,j+1,j+3,j+2) for j in range(0,10,2)]
        quad(leaf1 if j%3 else leaf2,pts,faces+[face[::-1] for face in faces])
flush('Walk')
# Outer bays are 25 by 21 with a 9 metre opening.
styles=[black,wine,jade,navy,brass]
def case(x,y,sgn,finish):
    box(finish,x,y-sgn*.228,1.43,8.42,.055,2.8)
    for i in range(7):box(oak,x+(i-3)*1.4,y,1.38,.046,.55,2.76)
    for i in range(7):
        box(oak,x,y,.206+.35*i,8.4,.54,.058)
        box(brass,x,y+sgn*.273,.206+.35*i,8.4,.016,.026)
    box(finish,x,y,2.716,8.49,.62,.22)
    box(light,x,y+sgn*.236,2.596,8.42,.08,.024)
    box(finish,x,y,.087,8.46,.58,.174)
layouts=[]
for k in range(6):
    books=k>=4
    finish=[black,wine,jade,navy,jade,wine][k]
    wood=oak if k%2==0 else stone
    box(wood,0,10.5,-.09,25,21,.18)
    box(plaster,0,10.5,5.68,25,21,.24)
    box(plaster,0,20.91,2.78,25,.18,5.56)
    box(finish,0,20.71,3.74,24.89,.16,1.34)
    box(gold,0,20.59,3.11,24.9,.115,.045)
    box(light,0,20.55,4.39,24.92,.17,.044)
    for j in range(73):box(oak,(j-36)*.338,20.71,4.99,.16,.19,1.08)
    box(finish,0,0,4.68,24.97,.36,1.78)
    box(brass,0,-.194,3.825,24.9,.07,.072)
    box(light,0,-.13,3.765,24.92,.055,.042)
    for s in [-1,1]:
        if not books:box(plaster,s*12.44,10.5,2.8,.12,21,5.6)
        box(glass,s*8.36,.04,1.9,7.72,.05,3.8)
        for dx in [4.57,8.59,12.27]:box(brass,s*dx,.021,1.88,.082,.16,3.76)
        box(black,s*8.4,.04,.098,7.8,.18,.196)
        for j in range(5):
            box(oak,s*(11.65+j*.171),-.13,2.74,.105,.34,5.48)
        box(light,s*11.53,-.145,2.74,.044,.16,5.45)
        # illuminated ceiling coves
        for j in range(4):
            x=s*(2.5+j*2.8)
            box(oak,x,10.5,5.4,.15,20.64,.28)
            box(light,x,10.5,5.24,.04,20.3,.04)
        if not books:
            for j in range(31):box(oak,s*12.25,1+j*.625,2.66,.18,.15,5.3)
        else:
            for j in range(6):box(oak,s*(.3+j*.13),20.75,2.72,.064,.14,5.44)
    for i in range(3):
        r=1.85-.4*i
        ring(gold,0,10.4,4.62-.31*i,r,.105,.16,44,1.42)
        ring(light,0,10.4,4.534-.31*i,r,.067,.025,44,1.42)
        for s in [-1,1]:box(brass,s*(r-.06)*1.42,10.4,5.1-.15*i,.017,.017,.96+.32*i)
    for m,z,w,d,h in [(finish,.52,3.25,.91,.98),(gold,.93,3.27,.925,.04),(stone,1.025,3.32,.98,.12),(light,.12,3.27,.92,.03)]:
        box(m,7,4,z,w,d,h)
    box(black,7.8,4,1.24,.45,.12,.31)
    box(ice,7.8,3.934,1.24,.395,.012,.234)
    boxes=[[7,4,3.34,1.01]]
    sites=[]
    if books:
        for s in [-1,1]:
            for y in [6.8,15.4]:
                x=s*11.72
                for m,z,r,h in [(finish,2.74,.46,5.48),(brass,.25,.5,.5),(brass,4.7,.51,.12),(light,4.79,.54,.06),(oak,5.12,.81,.58)]:
                    ring(m,x,y,z,r,r-.015,h,24)
                for j in range(18):
                    a=pi*j/9
                    box(oak,x+.467*cos(a),y+.467*sin(a),2.57,.056,.056,4.12)
                boxes.append([x,y,1,1])
        for x in [-5.25,5.25]:
            case(x,20.46,-1,navy if k==4 else wine)
            boxes.append([x,20.46,8.5,.62])
        for sign in [-1,1]:case(0,10.5+sign*.28,sign,navy if k==4 else wine)
        boxes.append([0,10.5,8.5,1.2])
        # Low reading benches by the glazing.
        for x in [-7.7,7.7]:
            box(oak,x,1.32,.17,4.1,.92,.34)
            box(finish,x,1.32,.398,4.16,.94,.13)
            boxes.append([x,1.32,4.18,.95])
    else:
        # Each fixture is described in its local frame. a = 0 faces the entrance.
        def rail(x,y,a,n,levels=4):
            c,s=round(cos(a*pi/2)),round(sin(a*pi/2))
            def part(m,u,v,z,w,d,h):
                box(m,x+c*u-s*v,y+s*u+c*v,z,w if c else d,d if c else w,h)
            w=.82*n+.25
            boxes.append([x,y,w if c else .86,.86 if c else w])
            part(finish,0,.29,1.47,w,.116,2.92)
            for side in [-1,1]:part(gold,side*(w/2-.024),0,1.47,.048,.82,2.94)
            part(oak,0,0,.12,w,.79,.24)
            for i in range(levels+1):
                part(oak if k%2==0 else show,0,0,.283+.644*i,w,.79,.062)
                part(light,0,-.33,.244+.644*i,w-.05,.026,.017)
            sites.append([x,y,a,n,levels])
        for s in [-1,1]:
            rail(5.92*s,20.28,0,12)
            rail(11.74*s,12.75,-s,11)
        for i,(x,y) in enumerate([[(-5,6),(4.8,10.5),(-5,14.8)],[(-6,5),(-4.7,12),(5.3,12)],[(4.3,7.5),(-6.3,13.9),(6.3,13.9)],[(-6,6),(5,9),(-4,13)]][k]):
            boxes.append([x,y,3.84,1.4])
            for m,z,w,d,h in [(finish,.43,3.74,1.33,.78),(gold,.8,3.81,1.38,.038),(stone,.862,3.84,1.4,.082),(light,.087,3.75,1.34,.04)]:
                box(m,x,y,z,w,d,h)
            sites.append([x,y,0,4,1])
    layouts.append(dict(boxes=boxes,sites=sites))
    flush('Unit'+str(k))
(out/'units55.json').write_text(json.dumps(layouts))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'avenue55.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'avenue55.glb'),export_format='GLB',export_apply=True,export_yup=True)
