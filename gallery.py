"""Grand gallery. Executed by build_atrium.py with shared finish batches."""
stores=json.loads((root/'court-shops.json').read_text('utf8'))['levels']
glass=mat('Balustrade glass',(.33,.64,.71),.13)
green=mat('Garden',(.04,.21,.076))
sky=mat('Clerestory',(.51,.78,1),glow=1.25)
extra=[['PISEN LAB','TECH GALLERY'],['GINGER FARM KITCHEN','CHIN BO DANG'],['BOOKS KINOKUNIYA','ASIA BOOKS'],['NARA THAI CUISINE','foodwOrld']]
solids=[[] for _ in range(7)]
def wall(m,x,y,z,w,d,h):
    box(m,x,y,z,w,d,h)
    solids[level].append([x-w/2,y-d/2,x+w/2,y+d/2])
def flush():
    for m,(v,f) in batches.items():
        o=mesh('Gallery '+m.name,v,f,m)
        if m in (oak,mint,rose) or m.name.startswith('Facade '):
            mod=o.modifiers.new('Eased edges','BEVEL');mod.width=.012;mod.segments=2
            o.modifiers.new('Smooth normals','WEIGHTED_NORMAL')
    batches.clear()
def sign(t,x,y,z,size,front=True):
    label(t,x,y,z,size,ice,front)
    o=scene.objects[-1]
    o.name='Gallery letters'
    o.data.extrude=.012
# Mall-scale planting, softly lit ribbon fascia and retail joinery.
leaf=mat('Palm olive',(.107,.244,.058),.58)
chalk=mat('Ivory satin',(.86,.81,.72),.33)
def garden(x,y,z):
    ring(stone,x,y,z+.275,.57,.56,.55,24)
    ring(brass,x,y,z+.53,.58,.05,.048,24)
    ring(light,x,y,z+.06,.574,.04,.025,24)
    ring(dark,x,y,z+.556,.515,.51,.02,24)
    solids[level].append([x-.55,y-.55,x+.55,y+.55])
    for j in range(23):
        a=j*2.4
        v=[];f=[]
        for k in range(6):
            u=k/5;r=(.26+.5*(.5+.5*cos(j*1.75)))*u
            for side in [-1,0,1]:
                d=.077*side*sin(pi*u)
                v.append((x+r*cos(a)-d*sin(a),y+r*sin(a)+d*cos(a),z+.55+(1.45*u-.84*u*u)*(1.22+.66*sin(j))-.03*abs(side)))
            if k:
                for b in [0,1]:
                    m=3*(k-1)+b
                    f.extend([(m,m+1,m+4,m+3),(m+3,m+4,m+1,m)])
        quad(green if j%3 else leaf,v,f)
def reading_stack(x,y,z,vertical,base):
    # Dual-face book bays, centres shared with the browsing system.
    def member(m,u,v,h,w,d,t):
        if vertical:box(m,x+v,y+u,z+h,d,w,t)
        else:box(m,x+u,y+v,z+h,w,d,t)
    w,d=(.575,4.25) if vertical else (4.25,.575)
    solids[level].append([x-w,y-d,x+w,y+d])
    member(base,0,0,1.4,8.5,.055,2.8)
    member(brass,0,0,2.81,8.57,1.18,.085)
    for j in range(7):
        member(oak,j*1.4-4.2,0,1.4,.041,1.16,2.8)
        member(oak,0,0,.212+j*.35,8.48,1.16,.048)
        for a in (-1,1):member(light,0,.548*a,.183+j*.35,8.45,.04,.012)
def reading_ceiling(x,y,z,w,d):
    box(stone,x,y,z-.12,w,d,.24)
    box(chalk,x,y,z+5.1,w,d,.2)
    for i in range(-4,5):
        box(oak,x+w*i/10,y,z+4.92,.16,d,.16)
        box(light,x+w*i/10,y,z+4.81,.048,d,.045)
    for j in (0,1):
        ring(brass,x,y,z+4.08-j*.24,2.02-j*.45,.14,.145,48)
        ring(light,x,y,z+4-j*.24,2.01-j*.45,.111,.03,48)
        for a in (-1,1):box(brass,x+a*(1.94-j*.45),y,z+4.51-.12*j,.026,.026,.92+j*.24)
interiors={}
for level in range(-4,3):
    rows=stores[level] if level>=0 else []
    z=-level*5.6
    for side in [-1,1]:
        box(stone,120,-3+side*16,z-.24,44,22,.48)
        box(stone,120+side*16,-3,z-.24,12,10,.48)
        box(brass,120,-3+side*9,z+.006,44,.046,.01)
        for j in range(22):
            box(light,99+j*2,-3+side*8.7,z+4.99,.26,.26,.055)
        box(dark,120,-3+side*16,z+5.06,44,22,.12)
        for j in range(10):
            box(oak,120,-3+side*(5.3+j*.29),z+4.96,44,.15,.17)
        box(light,120,-3+side*5.12,z+4.93,44,.09,.1)
        box(stone,120+side*16,-3,z+5.06,12,10,.12)
        for j in range(5):
            box(light,120+side*16,-7+2*j,z+4.99,11.8,.065,.05)
        for j in range(9):
            if level==-3 and side==-1 and abs(abs(-20+5*j)-18.7)<3.3:continue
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
    for direction in [-1,1]:
        for x in (106,134):
            garden(x,-3+direction*5.91,z)
        for j in range(3):
            box(chalk,120,-3+direction*(5.025+j*.035),z-.13-j*.12,20,.13,.11)
        box(light,120,-3+direction*5.01,z-.22,20,.038,.029)
        box(brass,120,-3+direction*5.08,z+1.135,20.1,.13,.043)
        for x in (102.2,137.8):
            for dz,r,material in [(4.82,1.7,chalk),(4.746,1.62,brass),(4.72,1.56,light)]:
                ring(material,x,-3+direction*7.5,z+dz,r,.095,.055,40,1.3)
    # Lift lobby and east portal
    for s in [-1,1]:
        if s==1 and level>=0:
            box(stone,146,-3,z-.24,8,5.7,.48)
            box(dark,146,-3,z+4.42,8,5.7,.22)
            for sy in [-1,1]:
                box(glass,146,-3+sy*2.82,z+2.15,8,.1,4.3)
                for m,h in [(light,4.2),(brass,.16)]:box(m,146,-3+sy*2.7,z+h,8,.08,.09)
            for j in range(7):box(light,142.7+j,-3,z+4.28,.1,5,.035)
            sign('EAST   /   %dF'%(3-level),141.85,-3,z+4.72,.42)
            scene.objects[-1].rotation_euler.z=-pi/2
            continue
        x=120+s*20.9
        wall(dark,x,-3,z+2.5,2,6,5)
        for j in [-1,1]:
            box(brass,x-s*1.04,-3+j*.7,z+1.65,.12,1.36,3.3)
            box(light,x-s*1.12,-3+j*1.52,z+1.7,.06,.06,3.4)
        sign('LIFT    /    %dF'%(3-level),x-s*1.12,-3,z+3.89,.52)
        scene.objects[-1].rotation_euler.z=-s*pi/2
    flush()
    shell=set(scene.objects)
    for i,(id,title,kind,col,_) in enumerate(rows):
        s=1 if i<4 else -1
        x=103.5+11*(i%4)
        def Y(t):return -3+s*t
        brand=mat('Facade '+str(id),linear(col[1:]),.34)
        if id in (101,102):
            reading_ceiling(x,31.8,z,11,16.8)
            for a in (-1,1):
                wall(brand,x+4.13*a,Y(26.6),z+2.5,2.74,.32,5)
                wall(brand,x+5.39*a,31.8,z+2.5,.22,16.8,5)
                reading_stack(x+2.79*a,32,z,True,brand)
                garden(x+a*4.3,38.6,z)
                box(light,x+2.74*a,Y(26.4),z+1.92,.06,.06,3.84)
            box(brand,x,Y(26.6),z+4.42,5.6,.32,1.16)
            sign('BOOKS   /   READING ROOM',x,Y(26.38),z+4.36,.36,False)
            wall(brand,x,40.09,z+2.5,11,.22,5)
            wall(oak,x,38.4,z+.24,4.7,1,.48)
            for j in range(19):box(oak,x+(j-9)*.43,39.88,z+2.45,.14,.2,4.9)
        else:wall(brand,x,Y(26.6),z+2.5,11,.32,5)
        for a in [-1,1]:
            wall(stone,x+a*5.4,Y(18.8),z+2.5,.2,15.6,5)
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
            solids[level].append([x+a*4.86-.4,Y(15.85)-2.45,x+a*4.86+.4,Y(15.85)+2.45])
        # Continuous slot lights and warm ribbed backing, different spacing by tenant.
        for a in [-1,1]:
            for r in range(8):
                box(dark,x+a*3.89,Y(13.4+1.56*r),z+4.79,.23,.34,.21)
                box(light,x+a*3.89,Y(13.4+1.56*r),z+4.68,.14,.22,.018)
            box(brass,x+a*4.3,Y(18.4),z+.008,.029,14.7,.01)
            for r in range(9+id%4):
                box(oak if kind in ('food','drink','books') else brass,x+a*(3.3+r*.155),Y(26.33),z+2.4,.061,.14,4.8)
            if id in (101,102):
                wall(oak,x+a*5.18,Y(21.04),z+1.27,.19,4.4,2.54)
                for k in range(6):
                    box(oak,x+a*4.97,Y(21.04),z+.275+.42*k,.53,4.42,.041)
                    box(light,x+a*4.72,Y(21.04),z+.244+.42*k,.028,4.42,.013)
                solids[level].append([x+a*4.97-.28,Y(21.04)-2.22,x+a*4.97+.28,Y(21.04)+2.22])
            if kind in ('drink','food'):
                for d in (16.4,20.6):
                    for h,r in ((2.6,.27),(2.66,.23),(2.72,.18)):
                        ring(brass,x+2.69*a,Y(d),z+h,r,.042,.071,24)
                    ring(light,x+2.69*a,Y(d),z+2.58,.19,.18,.025,24)
                    box(dark,x+2.69*a,Y(d),z+3.85,.025,.025,2.23)
            if kind=='sport':
                for r in range(5):
                    box(brand,x+a*(2.14+.28*r),Y(22.25),z+.012,.15,1.16,.01)
        box(chalk,x,Y(11.2),z+4.96,10.72,1.44,.08)
        box(brand,x,Y(11),z+4.18,10.7,.46,1.55)
        box(light,x,Y(10.74),z+3.44,10.72,.06,.046)
        sign(title,x,Y(10.74),z+4.18,min(.84,13/len(title)),s<0)
        for a in (-1,1):
            xx=x+2.69*a
            if kind in ('drink','food'):
                for row in (16.4,20.6):
                    wall(oak,xx,Y(row),z+.4,1.55,1.25,.8)
                    for t in [-1,1]:wall(brand,xx,Y(row+t*1.12),z+.26,1.3,.51,.52)
            elif kind in ('fashion','sport'):
                row=19+a*(.55+.22*(id%5))
                for k in range(13):
                    box(brass if kind=='fashion' else dark,xx-.88+k*.145,Y(row),z+.32,.035,2.67,.58)
                if kind=='sport':
                    for k in range(3):
                        ring(brand,xx,Y(row+(k-1)*.82),z+.76,.35,.345,.12+.08*k,24)
                        ring(light,xx,Y(row+(k-1)*.82),z+.81+.04*k,.35,.022,.024,24)
                wall(brand,xx,Y(row),z+.32,1.83,2.65,.64)
                box(stone,xx,Y(row),z+.67,1.91,2.73,.07)
                for h in [.22,.52]:box(light,xx,Y(row),z+h,1.85,2.67,.021)
                if kind=='fashion':
                    for t in [-1,1]:box(brass,xx,Y(row+t),z+1.43,.05,.05,1.65)
                    box(brass,xx,Y(row),z+2.25,.05,2.08,.05)
            else:
                wall(oak,xx,Y(19),z+.55,1.3,3,1.1)
                for j in range(4):box(stone,xx,Y(19),z+.25+.32*j,1.52,3.13,.05)
            for j in range(3):
                box(light,xx,Y(14+j*4),z+4.89,2.09,.17,.06)
        wall(oak,x,Y(23.8),z+.52,4.7,1.1,1.04)
        box(stone,x,Y(23.8),z+1.07,4.82,1.22,.09)
        box(light,x,Y(23.8),z+.93,4.73,1.14,.045)
        box(dark,x+.84,Y(23.8),z+1.36,.61,.18,.54)
        for dx in [-3,0,3]:
            box(brass,x+dx,Y(15),z+4.41,.035,.035,1.2)
            ring(light,x+dx,Y(15),z+3.8,.63,.13,.19,24)
        sign(title,x,Y(26.39),z+2.48,min(1,13/len(title)),s<0)
    if level==-3:
        for s,title in zip([1,-1],extra[2]):
            def Y(d):return -3+s*d
            base=oak if s==1 else mint
            for xx in (102,138):garden(xx,Y(13.9),z)
            # Cross-lit central aisle, paired bronze reveals and suspended ovals.
            for a in (-1,1):
                for off in (1.92,2.04):box(brass,120+a*off,Y(17.9),z+.005,.026,13.6,.009)
                for j in range(5):
                    box(oak,120+a*(1.9+j*.11),Y(17.8),z+4.88,.068,13.2,.23)
            for d in (13.55,17.5,21.45):
                for h,r,m in [(4.55,1.51,brass),(4.49,1.48,light),(4.44,1.31,brass)]:
                    ring(m,120,Y(d),z+h,r,.055,.064,48,.69)
                for a in (-1,1):box(brass,120,Y(d+a*1.45),z+4.79,.024,.024,.49)
            wall(base,120,Y(26.7),z+2.5,44,.36,5)
            wall(stone,141.8,Y(18.7),z+2.5,.3,16.5,5)
            for edge in (13,24.4):wall(stone,98.2,Y(edge),z+2.5,.3,5.1,5)
            reading_ceiling(88,Y(18.7),z,20,16.5)
            wall(base,78.14,Y(18.7),z+2.5,.28,16.5,5)
            for a in (-1,1):
                wall(base,88,Y(18.7+8.11*a),z+2.5,20,.28,5)
                reading_stack(88,Y(18.7+3.5*a),z,False,base)
                garden(80,Y(18.7+6.2*a),z)
                box(brass,98.2,Y(18.7+3.15*a),z+2.5,.55,.15,5)
                box(light,98.52,Y(18.7+3.15*a),z+2.5,.04,.07,5)
            wall(oak,79.7,Y(18.7),z+.25,1.18,5.8,.5)
            box(base,98.2,Y(18.7),z+4.51,.4,6.3,.98)
            sign('READING ROOM',98.45,Y(18.7),z+4.44,.44)
            scene.objects[-1].rotation_euler.z=pi/2
            for side in (-1,1):
                wall(glass,120+side*13,Y(11),z+1.7,17.8,.1,3.4)
                x=120+side*6.8
                for row in [13.55,17.5,21.45]:
                    y=Y(row)
                    box(base,x,y,z+1.45,8.5,.08,2.9)
                    solids[level].append([x-4.3,y-.57,x+4.3,y+.57])
                    box(brass,x,y,z+2.92,8.61,1.2,.056)
                    for face in [-1,1]:
                        for k in range(7):
                            box(oak,x,y+face*.315,z+.218+.35*k,8.46,.54,.04)
                            box(light,x,y+face*.553,z+.185+.35*k,8.46,.02,.012)
                    for k in range(7):box(base,x-4.2+k*1.4,y,z+1.45,.042,1.16,2.9)
                    for dx in [-3,0,3]:
                        ring(brass,x+dx,y,z+4.41,1.35,.089,.13,40)
                        ring(light,x+dx,y,z+4.34,1.34,.081,.045,40)
                    for dx in [-3.5,3.5]:box(brass,x+dx,y,z+3.58,.04,.04,1.39)
                for j in range(25):box(oak,x-4.5+j*.375,Y(17.5),z+4.93,.14,13,.15)
            box(base,120,Y(11),z+4.2,44,.4,1.6)
            sign(title+'    /    06',120,Y(10.73),z+4.15,.92,s<0)
            wall(base,120,Y(25.99),z+2.27,21,.38,4.54)
            for i in range(5):
                x=112+i*4
                for j in (1,3,6,9):
                    h=z+.25+j*.393
                    box(oak,x,Y(25.68),h,3.99,.46,.045)
                    box(brass,x,Y(25.445),h,3.95,.028,.035)
                    box(light,x,Y(25.47),h-.036,3.9,.055,.017)
                    for col in range(6):
                        xx=x+(col-2.5)*.58
                        box(dark,xx,Y(25.62),h+.18,.17,.08,.315)
                        box(brass,xx,Y(25.48),h+.037,.24,.016,.028)
                box(base,x,Y(25.65),z+.31,3.95,.29,.59)
                box(brass,x-2,Y(25.7),z+2.1,.05,.48,4.23)
            box(brass,120,Y(25.34),z+4.25,20.8,.065,.06)
            for x in [104,136]:
                wall(base,x,Y(22),z+.45,5.2,1.02,.9)
                box(stone,x,Y(22),z+.93,5.32,1.15,.09)
                box(dark,x,Y(22),z+1.24,.58,.2,.52)
                sign('CHECKOUT',x,Y(21.4),z+.63,.27,s<0)
                for j in range(16):box(oak,x-2.3+j*.31,Y(26.45),z+2.4,.15,.21,4.8)
            for x in range(100,142,2):box(light,x,Y(24.4),z+4.84,1.81,.08,.09)
    elif level<0:
        for s,title in zip([1,-1],extra[-level-1]):
            def Y(d):return -3+s*d
            for xx in (101,110,130,139):
                garden(xx,Y(20),z)
                for k in range(7):
                    box(oak,xx+(k-3)*.32,Y(18.8),z+4.81,.13,14,.29)
                box(light,xx,Y(18.8),z+4.64,.062,14,.028)
            brand=([dark,mint,rose,oak] if s==1 else [mint,rose,oak,dark])[-level-1]
            wall(brand,120,Y(26.6),z+2.5,44,.32,5)
            for x in [98.2,141.8]:wall(stone,x,Y(18.8),z+2.5,.25,15.6,5)
            box(brand,120,Y(11),z+4.2,44,.42,1.6)
            box(light,120,Y(11),z+3.4,44,.46,.06)
            sign(title,120,Y(10.75),z+4.19,1.04,s<0)
            for x in [104,112,128,136]:
                wall(oak,x,Y(11),z+1.72,.62,.66,3.44)
                for dx in [-2,2]:
                    wall(stone,x+dx,Y(14.7),z+.42,2.1,1.1,.84)
                    for j in [-1,1]:
                        box(dark,x+dx+j*.54,Y(14.7),z+.89,.48,.36,.08)
                        if level==-1:
                            box(glass,x+dx,Y(14.7+j*.52),z+1.15,2.1,.03,.62)
                            box(light,x+dx,Y(14.7+j*.52),z+1.46,2.1,.04,.04)
                        else:
                            for a in [-1,1]:
                                wall(brand,x+dx+j*.54,Y(14.7+a),z+.23,.48,.46,.46)
                                box(oak,x+dx+j*.54,Y(14.7+a*1.21),z+.66,.48,.065,.48)
                    if level==-1:box(glass,x+dx,Y(14.7),z+1.47,2.1,1.1,.03)
                ring(light,x,Y(15),z+3.3,1.47,.15,.17)
                for j in range(17):
                    box(oak,x-3+j*.375,Y(26.34),z+2.5,.15,.25,5)
            wall(brand,120,Y(16),z+.54,5,1.4,1.08)
            box(light,120,Y(16),z+1.09,5.06,1.43,.04)
            sign(title,120,Y(26.37),z+2.45,.65,s<0)
    flush()
    interiors[3-level]=set(scene.objects)-shell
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
# West clerestory stops at the sixth-floor reading room portals.
box(sky,97.9,-3,2.8,.15,54,28)
box(sky,97.9,-3,25.2,.15,54,5.6)
for lo,hi in [(-27,-21.85),(-15.55,15.55),(21.85,27)]:
    box(sky,97.9,-3+(lo+hi)/2,19.6,.15,hi-lo,5.6)
for sy in [-1,1]:box(sky,142.1,-3+sy*15,8.4,.15,24,39.2)
box(sky,142.1,-3,16.8,.15,6,22.4)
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
