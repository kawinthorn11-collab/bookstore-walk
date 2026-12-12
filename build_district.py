"""Build metre-scale public floor plates and reading halls, Blender 5.3."""
from pathlib import Path
root=Path(__file__).resolve().parent
exec((root/'build_atrium.py').read_text('utf8').split('for level,z0 in enumerate')[0])
from math import atan2,hypot
from mathutils.geometry import tessellate_polygon
out=root/'district'
D=json.loads((out/'directory.json').read_text('utf8'))
glass=mat('Gallery glass',(.34,.61,.64),.2)
cedar=mat('Walnut oak',(.19,.066,.022),.45)
green=mat('Forest lacquer',(.012,.084,.065),.34)
cream=mat('Ivory stone',(.81,.78,.69),.32)
tile=mat('Marble tile',(.77,.71,.65),.26)
def beam(m,x,y,z,w,d,h,ang=0):
    start=len(batches.get(m,([],))[0])
    box(m,0,0,z,w,d,h)
    vs=batches[m][0]
    for i in range(start,start+8):
        a,b,c=vs[i]
        vs[i]=(x+a*cos(ang)-b*sin(ang),y+a*sin(ang)+b*cos(ang),c)
def export(name):
    for m,(v,f) in batches.items():
        o=mesh(name+' '+m.name,v,f,m)
        if m in (cedar,oak,green) and (name=='front' or name=='L6' and m in (cedar,oak)):
            mod=o.modifiers.new('Rounded edges','BEVEL');mod.width=.009;mod.segments=2
            o.modifiers.new('Cabinet normals','WEIGHTED_NORMAL')
    for ob in scene.collection.objects:ob.select_set(True)
    if name=='L6' or '--l6-only' not in sys.argv:
        bpy.ops.export_scene.gltf(use_selection=True,filepath=str(out/(name+'.glb')),export_format='GLB',export_apply=True,export_yup=True)
    batches.clear()
    group=bpy.data.collections.new(name)
    scene.collection.children.link(group)
    for o in list(scene.collection.objects):
        group.objects.link(o);scene.collection.objects.unlink(o)
    group.hide_viewport=True
    group.hide_render=True
def slab(loops,z,m):
    vs=[[Vector((x,y,z)) for x,y in ring] for ring in loops]
    faces=tessellate_polygon(vs)
    quad(m,[tuple(pt) for row in vs for pt in row],faces)
def bookshop(u,style):
    base=cedar if style=='kino' else green
    u['center']=[90,199.8] if style=='kino' else [-17.46,63.89]
    offset=6.7 if style=='kino' else 5.88
    X,Y=u['center']
    # Brass-edged lending island, two rows of face-out hardbacks
    x,y=(X,Y+8.35) if style=='ab' else (X,Y+8.66)
    u['classics']=[x,y]
    box(base,x,y,1.12,3.42,.22,2.24)
    for dz in [.86,1.37,1.88]:
        box(oak,x,y-.18,dz,3.44,.56,.05)
        box(brass,x,y-.46,dz,3.44,.018,.052)
        box(light,x,y-.395,dz-.03,3.34,.027,.013)
    for side in [-1,1]:
        box(brass,x+side*1.71,y-.16,1.12,.042,.58,2.24)
        for j in range(14):box(oak,x+side*(1.46-j*.1),y-.12,.417,.043,.035,.81)
    ring(light,x,y,3.56,2,.075,.085,64)
    u['benches']=[]
    seats=[(X+5,Y+9),(X-4,Y+10.5)] if style=='ab' else [(68,200),(68,207),(75,200),(75,207),(106,194),(106,200)]
    for a,b in seats:
        u['benches'].append([a,b])
        box(cedar,a,b,.28,3.6,1.2,.42)
        box(brass,a,b,.11,3.64,1.24,.053)
        for k in [-1,0,1]:
            box(green,a+1.2*k,b,.52,1.18,1.23,.18)
            box(green,a+1.2*k,b,.81,1.18,.29,.51)
            box(oak,a+1.2*k,b,1.086,1.19,.3,.05)
        ring(brass,a,b,3.6,1.56,.06,.14,48)
        ring(light,a,b,3.53,1.55,.047,.045,48)
    u['racks']=[]
    for row in [-1,0,1]:
        for side in [-1,1]:
            x=X+side*offset;y=Y+row*5.2
            u['racks'].append([round(x,2),round(y,2)])
            box(base,x,y,1.405,8.52,.08,2.81)
            box(brass,x,y,.092,8.5,1.14,.16)
            for k in range(7):
                h=.217+k*.35
                box(oak,x,y,h,8.47,1.13,.042)
                for t in [-1,1]:box(light,x,y+t*.55,h-.024,8.36,.012,.012)
                box(base,x-4.2+k*1.4,y,1.46,.047,1.14,2.67)
            box(base,x,y,2.8,8.62,1.19,.21)
            box(brass,x,y,2.91,8.64,1.21,.035)
            for t in [-1,1]:
                box(cedar,x+t*3.21,y,3.68,.045,.045,1.52)
                box(light,x,y+t*.86,3.17,8.15,.082,.083)
            for dx in [-3,0,3]:
                ring(brass,x+dx,y,4.28,1.33,.125,.15,40)
                ring(light,x+dx,y,4.2,1.30,.08,.044,40)
    for k in range(39):
        box(oak,X-9.5+k*.5,Y,4.8,.104,15.8,.26)
    for dy in [-7.65,-2.6,2.6,7.65]:
        box(light,X,Y+dy,4.61,19.65,.054,.033)
    for sign in [-1,1]:
        for d in [1.1,1.17]:
            box(brass,X+sign*d,Y,.011,.025,15,.009)
    for dx in [-offset,offset]:
        x=X+dx;y=Y-8.29
        box(base,x,y,.48,4.4,1.05,.96)
        box(cream,x,y,.98,4.48,1.12,.09)
        box(light,x,y,.84,4.43,1.08,.026)
        box(dark,x,y,1.27,.57,.14,.49)
        u.setdefault('desks',[]).append([round(x,2),round(y,2)])
level=0
# Replace the seasonal panels outside the original halls with glass shop windows.
for a,b,h in [(-36,-20.9,3.8),(-17.6,-12,3.8),(-12,-3.2,4.6),(3.2,12,4.6),(12,19.5,3.6),(22.5,30,3.6),(32,44,5.8),(48,60,5.8)]:
    x=(a+b)/2;w=b-a
    box(glass,x,0,h/2,w,.068,h)
    for i in range(1+round(w/2)):
        box(brass,a+w*i/round(w/2),0,h/2,.055,.19,h)
    box(cedar,x,0,h-.49,w,.27,.98)
    box(light,x,-.15,h-1,w,.045,.056)
    box(brass,x,0,.1,w,.19,.20)
    for c in [a+.2,b-.2]:
        for j in [-1,0,1]:box(oak,c+j*.117,-.13,h/2,.08,.19,h)
for x,h in [(0,4.6),(46,5.8),(-19.25,3.8),(21,3.6)]:
    for j in range(6):
        ring(oak,x,j*3.9+2.3,h-.52,1.48,.14,.17,52)
        ring(light,x,j*3.9+2.3,h-.61,1.43,.072,.027,52)
        for a in [-1,1]:box(brass,x+a*1.4,j*3.9+2.3,h-.23,.028,.028,.57)
export('front')
for f,data in D['levels'].items():
    for outline in data['outline']:
        slab(outline,0,tile)
        slab(outline,5.05,cream)
        for loop in outline:
            for a,b in zip(loop,loop[1:]+loop[:1]):
                x,y=a;dx=b[0]-x;dy=b[1]-y
                beam(cream,x+dx/2,y+dy/2,2.5,hypot(dx,dy),.15,5,atan2(dy,dx))
    for idx,u in enumerate(data['units']):
        name,kind=D['shops'][u['ids'][0]]
        style='kino' if name=='BOOKS KINOKUNIYA' else 'ab' if name=='ASIA BOOKS' else ''
        u['style']=style
        m=[green,cedar,dark,rose,mint,oak][idx%6]
        ringpts=u['ring'];x,y=u['door'];ang=u['angle']+pi/2
        kiosk=u['radius']<1.72 or u['area']<17
        u['open']=kiosk
        u['walls']=[]
        if not kiosk:
            slab([ringpts],.012,cream)
            for a,b in zip(ringpts,ringpts[1:]+ringpts[:1]):
                dx=b[0]-a[0];dy=b[1]-a[1];d=hypot(dx,dy)
                if d<.05:continue
                angle=atan2(dy,dx)
                r=((x-a[0])*dx+(y-a[1])*dy)/d
                gap=3.75 if style else 1.88
                intervals=[(0,d)]
                if abs((x-a[0])*dy-(y-a[1])*dx)<.025*d and -.03<r<d+.03:
                    intervals=[(0,r-gap),(r+gap,d)]
                for left,right in intervals:
                    if right-left<.04:continue
                    p,q=[[a[0]+dx*t/d,a[1]+dy*t/d] for t in (left,right)]
                    u['walls'].append([round(c,3) for c in p+q])
                    xx=(p[0]+q[0])/2;yy=(p[1]+q[1])/2;w=right-left
                    near=hypot(xx-x,yy-y)<12 or abs(r-d*.5)<d*.5 and len(intervals)>1
                    beam(glass if near else cream,xx,yy,1.82,w,.11,3.64,angle)
                    beam(m,xx,yy,4.31,w,.16,1.38,angle)
                    beam(brass,xx,yy,.07,w,.16,.14,angle)
                    if near:
                        beam(light,xx,yy,3.59,w,.21,.04,angle)
                        for j in range(int(w/2.4)):
                            offset=(j+.5)*2.4-w/2
                            box(brass,xx+cos(angle)*offset,yy+sin(angle)*offset,1.8,.055,.055,3.6)
        if style:bookshop(u,style)
        else:
            X,Y=u['center'];w=min(3.2,u['radius']*1.2)
            beam(m,X,Y,.49,w,min(.84,w*.5),.98,ang)
            beam(cream,X,Y,1,w+.04,min(.9,w*.54),.07,ang)
            for j in ([] if kind==7 else [-1,0,1]):
                xx=X+cos(ang)*j*w*.29;yy=Y+sin(ang)*j*w*.29
                beam([oak,dark,brass][j],xx,yy,1.21,min(.36,w*.18),.2,.36,ang)
            if u['radius']>3:
                for side in [-1,1]:
                    xx=X+cos(ang)*u['radius']*.78*side;yy=Y+sin(ang)*u['radius']*.78*side
                    beam(m,xx,yy,1.17,.36,3.25,2.34,ang)
                    for k in range(4):
                        beam(oak,xx,yy,.38+k*.52,.74,3.3,.07,ang)
                        for j in range(6):
                            a1=(j-2.5)*.49
                            beam([brass,green,cream,rose][(j+k+idx)%4],xx+sin(ang)*a1,yy-cos(ang)*a1,.57+k*.52,.57,.29,.31,ang)
                    u.setdefault('display',[]).append([round(xx,2),round(yy,2)])
        beam(m,x,y,3.98,8 if style else min(6,max(u['width'],2.3)),.39,1.03,ang)
        beam(light,x,y,3.47,8 if style else min(6,max(u['width'],2.3)),.42,.047,ang)
    for x,y,es,_ in data['links']:
        ring(brass,x,y,.026,.88,.076,.042,16)
        ring(light,x,y,3.23,.68,.078,.067,16)
    export(f)
    for obj in bpy.data.collections[f].objects:obj.select_set(False)
(out/'world.json').write_text(json.dumps(D,ensure_ascii=False,separators=(',',':')),'utf8')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'district.blend'),compress=True)
