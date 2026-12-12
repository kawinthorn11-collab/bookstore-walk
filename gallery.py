"""Grand gallery. Executed by build_atrium.py with shared finish batches."""
stores=json.loads((root/'court-shops.json').read_text('utf8'))['levels']
glass=mat('Balustrade glass',(.33,.64,.71),.13)
green=mat('Garden',(.04,.21,.076))
sky=mat('Clerestory',(.51,.78,1),glow=1.25)
extra=[['PISEN LAB','TECH GALLERY'],['GINGER FARM KITCHEN','CHIN BO DANG'],['SOMBOON SEAFOOD',"ROS'NIYOM"],['NARA THAI CUISINE','foodwOrld']]
solids=[[] for _ in range(7)]
def wall(m,x,y,z,w,d,h):
    box(m,x,y,z,w,d,h)
    solids[level].append([x-w/2,y-d/2,x+w/2,y+d/2])
def flush():
    for m,(v,f) in batches.items():mesh('Gallery '+m.name,v,f,m)
    batches.clear()
def sign(t,x,y,z,size,front=True):
    label(t,x,y,z,size,ice,front)
    o=scene.objects[-1]
    o.name='Gallery letters'
    o.data.extrude=.012
for level in range(-4,3):
    rows=stores[level] if level>=0 else []
    z=-level*5.6
    for side in [-1,1]:
        box(stone,120,-3+side*12,z-.24,44,14,.48)
        box(stone,120+side*16,-3,z-.24,12,10,.48)
        box(brass,120,-3+side*9,z+.006,44,.046,.01)
        for j in range(22):
            box(light,99+j*2,-3+side*8.7,z+4.99,.26,.26,.055)
        box(dark,120,-3+side*12,z+5.06,44,14,.12)
        for j in range(10):
            box(oak,120,-3+side*(5.3+j*.29),z+4.96,44,.15,.17)
        box(light,120,-3+side*5.12,z+4.93,44,.09,.1)
        box(stone,120+side*16,-3,z+5.06,12,10,.12)
        for j in range(5):
            box(light,120+side*16,-7+2*j,z+4.99,11.8,.065,.05)
        for j in range(9):
            box(brass,120+side*21.94,-23+5*j,z+2.8,.18,.18,5.6)
        if level<2:
            for x,y,w,d in [(120,-3+side*5.08,20,.11),(120+side*10.08,-3,.11,6.22)]:
                box(glass,x,y,z+.56,w,d,1.12)
                for h in [.04,1.12,-.38]:box(brass,x,y,z+h,w+.04,d+.04,.075)
                box(light,x,y,z-.25,w+.033,d+.033,.054)
                for j in range(-4,5):box(dark,x+j*w/9,y+j*d/9,z+.56,.032,.032,1.12)
        for x in (100,140):
            y=-3+side*7
            wall(stone,x,y,z+2.54,.84,.84,5.08)
            for h in [.2,4.75]:ring(brass,x,y,z+h,.63,.15,.13,16)
    if level<2:solids[level].append([109.86,-8.14,130.14,2.14])
    else:
        box(stone,120,-3,z-.24,20,10,.48)
        for r in [2.1,3.9,4.1]:ring(brass,120,-3,z+.007,r,.055,.012,72,1.9)
        for x in [112,128]:
            wall(oak,x,-3,z+.33,1.55,1.55,.66)
            for j in range(75):
                t=j*2.4
                length=.61+.57*(.5+.5*cos(j*2.1))
                height=.53+.69*(.5+.5*sin(j*1.7))
                v=[];faces=[]
                for k in range(8):
                    u=k/7
                    r=length*u
                    for side in [-1,0,1]:
                        d=.089*side*sin(pi*u)
                        v.append((x+r*cos(t)-d*sin(t),-3+r*sin(t)+d*cos(t),z+.61+height*(1.65*u-u*u)-.028*abs(side)))
                    if k:
                        for l in [0,1]:
                            a=(k-1)*3+l
                            faces.extend([(a,a+1,a+4,a+3),(a+3,a+4,a+1,a)])
                quad(green if j%3 else mint,v,faces)
    # Lift lobby and east portal
    for s in [-1,1]:
        x=120+s*20.9
        wall(dark,x,-3,z+2.5,2,6,5)
        for j in [-1,1]:
            box(brass,x-s*1.04,-3+j*.7,z+1.65,.12,1.36,3.3)
            box(light,x-s*1.12,-3+j*1.52,z+1.7,.06,.06,3.4)
        sign('LIFT    /    %dF'%(3-level),x-s*1.12,-3,z+3.89,.52)
        scene.objects[-1].rotation_euler.z=-s*pi/2
    for i,(id,title,kind,col,_) in enumerate(rows):
        s=1 if i<4 else -1
        x=103.5+11*(i%4)
        def Y(t):return -3+s*t
        brand=mat('Facade '+str(id),linear(col[1:]),.34)
        wall(brand,x,Y(18.8),z+2.5,11,.32,5)
        for a in [-1,1]:
            wall(stone,x+a*5.4,Y(15),z+2.5,.2,8,5)
            wall(glass,x+a*3.72,Y(11),z+1.72,3.32,.08,3.44)
            box(brass,x+a*2.07,Y(11),z+1.72,.09,.16,3.44)
            wall(oak,x+a*3.72,Y(12.18),z+.36,2.55,1.18,.72)
            box(light,x+a*3.72,Y(12.18),z+.74,2.6,1.22,.055)
            for j in range(6):
                box(oak,x+a*(4.64+j*.126),Y(10.93),z+2.45,.068,.21,4.9)
            for j in range(4):
                h=z+.5+.69*j
                box(oak,x+a*4.86,Y(15.85),h,.73,4.84,.088)
                box(light,x+a*4.51,Y(15.85),h-.05,.045,4.8,.03)
                for k in range(9):
                    box([stone,brand,rose,dark,mint,brass][(j*2+k+i)%6],x+a*4.82,Y(13.8+k*.51),h+.25,.48,.37,.41)
            solids[level].append([x+a*4.86-.4,Y(15.85)-2.45,x+a*4.86+.4,Y(15.85)+2.45])
        box(brand,x,Y(11),z+4.18,10.7,.46,1.55)
        box(light,x,Y(10.74),z+3.44,10.72,.06,.046)
        sign(title,x,Y(10.74),z+4.18,min(.84,13/len(title)),s<0)
        wall(oak,x,Y(16.5),z+.52,4.7,1.1,1.04)
        box(stone,x,Y(16.5),z+1.07,4.82,1.22,.09)
        box(light,x,Y(16.5),z+.93,4.73,1.14,.045)
        box(dark,x+.84,Y(16.5),z+1.36,.61,.18,.54)
        for dx in [-3,0,3]:
            box(brass,x+dx,Y(15),z+4.41,.035,.035,1.2)
            ring(light,x+dx,Y(15),z+3.8,.63,.13,.19,24)
        sign(title,x,Y(18.59),z+2.48,min(1,13/len(title)),s<0)
    if level<0:
        for s,title in zip([1,-1],extra[-level-1]):
            def Y(d):return -3+s*d
            brand=[dark,mint,rose,oak][-level-1]
            wall(brand,120,Y(18.8),z+2.5,44,.32,5)
            for x in [98.2,141.8]:wall(stone,x,Y(15),z+2.5,.25,8,5)
            box(brand,120,Y(11),z+4.2,44,.42,1.6)
            box(light,120,Y(11),z+3.4,44,.46,.06)
            sign(title,120,Y(10.75),z+4.19,1.04,s<0)
            for x in [104,112,128,136]:
                wall(oak,x,Y(11),z+1.72,.62,.66,3.44)
                for dx in [-2,2]:
                    wall(stone,x+dx,Y(14.7),z+.42,2.1,1.1,.84)
                    for j in [-1,1]:
                        box(dark,x+dx+j*.54,Y(14.7),z+.89,.48,.36,.08)
                        for a in [-1,1]:
                            box(brand,x+dx+j*.54,Y(14.7+a),z+.23,.48,.46,.46)
                ring(light,x,Y(15),z+3.3,1.47,.15,.17)
                for j in range(17):
                    box(oak,x-3+j*.375,Y(18.54),z+2.5,.15,.25,5)
            wall(brand,120,Y(16),z+.54,5,1.4,1.08)
            box(light,120,Y(16),z+1.09,5.06,1.43,.04)
            sign(title,120,Y(18.57),z+2.45,.65,s<0)
    if level==-4:
        for y in [-7.05,1.05]:
            box(glass,130,y,z+.56,.1,2,1.12)
            box(brass,130,y,z+1.12,.12,2,.08)
    # Paired 30-degree escalators, with level landings on both ends.
    if level<2:
        for signY in [-1,1]:
            y=-3+signY*4.05
            for segment in [-1,1]:
                box(dark,120+segment*7.5,y,z-2.8-segment*2.8-.14,5.12,1.82,.28)
            for j in range(32):
                x=115+(j+.5)*10/32
                h=z-(j+.5)*5.6/32
                box(dark,x,y,h-.24,.315,1.46,.48)
                box(brass,x+.147,y,h+.003,.018,1.43,.007)
            for side in [-1,1]:
                yy=y+side*.8
                for m,dz,height in [(brass,-.24,.59),(glass,.46,.92),(dark,.98,.109),(light,.87,.05)]:
                    for x1,x2,h1,h2 in [(110,115,z,z),(115,125,z,z-5.6),(125,130,z-5.6,z-5.6)]:
                        v=[(xx,yy+i*.06,hh+dz+j*height/2) for j in [-1,1] for xx,i,hh in [(x1,-1,h1),(x2,-1,h2),(x2,1,h2),(x1,1,h1)]]
                        quad(m,v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    flush()
level=0
for s in [-1,1]:box(sky,120+s*22.1,-3,8.4,.15,38,39.2)
# Long glazed barrel vault
for j in range(17):
    a=pi*j/17;b=pi*(j+1)/17
    def edge(x,t):return (x,-3+5.1*cos(t),27.4+3.8*sin(t))
    quad(sky,[edge(110,a),edge(110,b),edge(130,b),edge(130,a)],[(0,1,2,3),(3,2,1,0)])
    box(brass,120,-3+4.93*cos(a),4.95+3.72*sin(a)+22.4,20,.092,.15)
    for k in range(11):
        x=110+k*2
        quad(dark,[(xx,yy,zz-.08) for xx,yy,zz in [edge(x,a),edge(x,b),edge(x+.1,b),edge(x+.1,a)]],[(0,1,2,3),(3,2,1,0)])
for x in [110,130]:box(sky,x,-3,29.5,.08,10.2,4.2)
for j in range(10):
    r=3.6-.23*j
    ring(light,120,-3,26.4-j*2.58,r,.087,.13,64,1.56)
    ring(brass,120,-3,26.5-j*2.58,r+.024,.136,.08,64,1.56)
    for a in range(3):
        t=a*2*pi/3
        box(brass,120+r*1.56*cos(t),-3+r*sin(t),26.95-j*1.29,.021,.021,1.1+j*2.58)
flush()
(out/'walls.js').write_text('export default '+json.dumps(dict(walls=solids,extra=extra))+';\n')
