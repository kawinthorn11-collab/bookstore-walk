"""Blender 5.3: retail fit-out, toy prototypes and catalogue renders."""
import bpy, json, sys
from math import pi, sin, cos
from mathutils import Vector
from pathlib import Path
root=Path(__file__).parent.resolve()
out=root/'atelier'
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
def mat(name, rgb, rough=.65, metal=0, glow=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    m.diffuse_color=(*rgb,1)
    b=m.node_tree.nodes['Principled BSDF']
    for k,v in [('Base Color',(*rgb,1)),('Metallic',metal),('Roughness',rough),('Emission Color',(*rgb,1)),('Emission Strength',glow)]:
        b.inputs[k].default_value=v
    return m

def mesh(name,verts,faces,m,soft=False):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.update()
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    data.materials.append(m)
    if soft:
        for face in data.polygons:face.use_smooth=True
    return obj
# Historical CentralWorld releases, 4-5 and 13-15 September 2024.
# First six are regular variants, last is the manufacturer's secret.
series=[
 ['THE MONSTERS','Have a Seat',1372,550,['Sisi','Dada','Ququ','Zizi','Baba','Hehe','Duoduo'],'CAB6E1 E697A5 8BBCAF D9CDB7 B79D81 94A8BC 5A443E'],
 ['THE MONSTERS','Exciting Macaron',675,550,['Sesame Bean','Sea Salt Coconut','Green Grape','Lychee Berry','Soymilk','Toffee','Chestnut Cocoa'],'A9999E 73AEC7 8FB97C DE92AA E1CDA6 C29163 624033'],
 ['PUCKY','Forest Party',3424,550,['Birdie Baby','Mushroom Baby','Leaf Baby','Butterfly Baby','Flower Baby','Tree Baby','Unicorn Baby'],'83ADD2 C85549 73A86A 9B81C9 ED9FA8 639B85 B88EBA'],
 ['DIMOO','My Cloud Companion',1476,590,['Green','Cyan','White','Orange','Blue','Pink','Rainy Blue'],'6FA477 7BC0C7 D4CEC0 E9995D 6E97CB DD9FAA 45618A'],
 ['INSTINCTOY','Fantasy World',1402,590,['Crystal Pink','Butterfly Purple','Misty Grey','Dream White','Pure White','Fluffy Pink','Bowknot'],'D8879C 9782CA 909EA7 BCC9CB DDD8CD E5ADBD B06379'],
 ['CRYBABY','Powerpuff Girls',1079,550,['Blossom','Bubbles','Buttercup','Bunny Blossom','Bunny Bubbles','Bunny Buttercup','Morbucks'],'DD6984 719CC9 77AE80 E990A6 87C0DB 87C1A0 994D45']]
for row in series:
    row[5]=row[5].split()
def linear(h):return tuple((int(h[i:i+2],16)/255)**2.2 for i in [0,2,4])
# Each finish is a single batched mesh per level.
brass=mat('Champagne bronze',(.62,.39,.16),.29,.68)
stone=mat('Pearl limestone',(.78,.73,.65),.29)
oak=mat('Caramel oak',(.39,.20,.092),.55)
dark=mat('Graphite metal',(.048,.055,.063),.34,.4)
rose=mat('Berry lacquer',(.46,.046,.088),.32)
mint=mat('Lagoon enamel',(.024,.246,.224),.32)
light=mat('Opal diffuser',(1,.83,.57),glow=2.3)
ice=mat('Sky diffuser',(.78,.91,1),glow=1.5)
batches={}
def quad(m,vertices,faces):
    v,f=batches.setdefault(m,([],[]))
    offset=len(v)
    v.extend(vertices)
    f.extend(tuple(offset+i for i in face) for face in faces)
def box(m,x,y,z,w,d,h):
    quad(m,[(x+i*w/2,y+j*d/2,z+k*h/2) for k in [-1,1] for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]],
         [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def ring(m,x,y,z,r,w,h,n=64,stretch=1):
    vs=[];fs=[]
    for i in range(n):
        t=2*pi*i/n
        for a,b in [(r,-h/2),(r,h/2),(r-w,h/2),(r-w,-h/2)]:
            vs.append((x+a*cos(t)*stretch,y+a*sin(t),z+b))
        for j in range(4):
            a=i*4+j;b=i*4+(j+1)%4
            fs.append((a,(a+4)%(4*n),(b+4)%(4*n),b))
    quad(m,vs,fs)
def label(text,x,y,z,size,m,front=True):
    font=bpy.data.curves.new('Lettering','FONT')
    font.body=text; font.size=size; font.extrude=0; font.resolution_u=3
    font.align_x=font.align_y='CENTER'
    font.materials.append(m)
    o=bpy.data.objects.new('L%d type'%level,font)
    scene.collection.objects.link(o)
    o.location=(x,y,z)
    o.rotation_euler=(pi/2,0,pi if front else 0)
layout=json.loads((root/'layout.json').read_text(encoding='utf8'))
plan={'tables':[], 'giants':[[3,-16.5,0],[17,-16.5,9]],'wall':[-9.11,-25.39,148,.26,.34,.36]}
for level,z0 in enumerate([0,-5.6,-11.2]):
    # Elliptical suspended ceiling rafts along the main promenade.
    for x in [-30,-18,-6,6,18,30,42,54]:
        z=z0+3.36
        ring(stone,x,-3,z,2.38,.40,.18,48,2.34)
        ring(brass,x,-3,z-.087,2.39,.046,.055,48,2.34)
        ring(light,x,-3,z-.103,2.18,.08,.04,48,2.34)
        for dx in [-3,3]:
            for dy in [-1.8,1.8]:
                box(dark,x+dx,-3+dy,z+.33,.025,.025,.56)
    for side in [-1,1]:
        box(brass,12,-3+side*2.7,z0+.005,95.6,.038,.009)
        box(stone,12,-3+side*2.81,z0+.004,95.6,.10,.006)
    # A continuous champagne reveal, lighting coves and ceiling slats in every hall.
    for hall in layout['halls']:
        if hall.get('fz',0)!=z0 or hall['name']=='blindbox':continue
        x=(hall['x0']+hall['x1'])/2;y=(hall['y0']+hall['y1'])/2
        w=hall['x1']-hall['x0'];d=hall['y1']-hall['y0']
        z=z0+hall['H']-.26
        for side in [-1,1]:
            box(brass,x+side*(w/2-.47),y,z,.16,d-.64,.14)
            box(light,x+side*(w/2-.47),y,z-.08,.077,d-.7,.033)
            box(stone,x,y+side*(d/2-.48),z,w-.8,.31,.15)
            box(ice,x,y+side*(d/2-.48),z-.09,w-.96,.095,.033)
            for j in range(4):
                box(oak,x+side*(w/2-.74-.12*j),y,z+.027,.064,d-.97,.14)
    # West wing promenade and central court fascia.
    for x in (-51,-42):
        ring(brass,x,-3,z0+3.84,3.5,.18,.16)
        ring(light,x,-3,z0+3.75,3.46,.11,.04)
    for r in (8.1,10.9):
        ring(stone,-67,-3,z0+4.04,r,.48,.14,96)
        ring(light,-67,-3,z0+3.96,r-.15,.10,.05,96)
    if level==0:
        for r,z in [(4.7,3.4),(3.9,2.8),(3.1,2.2)]:
            ring(brass,-67,-3,z,r,.12,.18,96)
            ring(ice,-67,-3,z-.1,r,.13,.065,96)
            for k in range(8):
                t=pi*k/4
                box(brass,-67+(r-.06)*cos(t),-3+(r-.06)*sin(t),(z+4.4)/2,.017,.017,4.4-z)
    if level==1:
        # Double entrance, backlit pilasters, curved feature plinths, collectible wall.
        z=z0
        box(stone,10,-16,z+.008,39.72,19.74,.016)
        for x in [2,6,16,20]:
            box(brass,x,-5.79,z+1.55,.135,.24,3.1)
            box(light,x,-5.65,z+1.55,.047,.04,3.05)
        box(mint,11,-5.70,z+3.39,18.34,.25,.72)
        label('P L U S H    /    A T E L I E R',11,-5.56,z+3.39,.53,light)
        for x in (-4,10,24):
            for y in (-12,-21):
                idx=len(plan['tables'])
                plan['tables'].append([x,y])
                accent=[rose,mint,dark][idx%3]
                ring(brass,x,y,z+3.64,1.22,.12,.19,48,2.1)
                ring(light,x,y,z+3.54,1.21,.115,.05,48,2.1)
                box(accent,x,y,z+.421,4.4,1.68,.79)
                box(brass,x,y,z+.12,4.44,1.7,.08)
                box(stone,x,y,z+.85,4.53,1.8,.112)
                for s in [-1,1]:
                    box(light,x,y+s*.847,z+.771,4.36,.03,.029)
                    label(series[idx][1].upper(),x,y+s*.853,z+.47,.179,light,s==1)
                    for t in [-1,1]:
                        for j in range(8):
                            box(brass,x+t*(1.23+j*.12),y+s*.85,z+.44,.028,.021,.50)
                for t in [-1,1]:
                    for k in range(4):
                        ring(accent,x+(k-1.5)*1.05,y+t*.425,z+.938,.36,.359,.064,28)
        for x,y,_ in plan['giants']:
            for h,r,m in [(.19,1.51,mint),(.36,1.46,brass),(.43,1.41,stone)]:
                ring(m,x,y,z+h,r,r-.001,.34 if h<.3 else .08)
            ring(light,x,y,z+3.6,1.63,.14,.1)
        box(dark,10,-25.77,z+1.65,39.48,.13,3.3)
        for k in range(7):
            box(oak,10,-25.60,z+.315+k*.36,39.35,.49,.05)
            box(light,10,-25.35,z+.308+k*.36,39.3,.014,.012)
        box(mint,10,-25.66,z+2.92,39.3,.22,.68)
        for x in [-3,10,23]:
            label('C O L L E C T O R S    /    E D I T',x,-25.53,z+2.92,.32,light)
        for x in [-9.74,29.74]:
            for j in range(74):
                box(oak,x,-25.6+j*.26,z+1.92,.15,.096,3.8)
            for j in range(9):
                box(light,x+(.09 if x<0 else -.09),-24.5+j*2.05,z+1.92,.035,.063,3.12)
    for m,(v,f) in batches.items():
        o=mesh('L%d '%level+m.name,v,f,m)
        if m in (rose,):
            bevel=o.modifiers.new('Soft eased edges','BEVEL')
            bevel.width=.013
            bevel.segments=2
            o.modifiers.new('Finish normals','WEIGHTED_NORMAL')
    batches.clear()
(out/'plan.js').write_text('export default '+json.dumps(dict(plan,series=series))+';\n')

bpy.ops.export_scene.gltf(filepath=str(out/'atrium.glb'),export_format='GLB',export_apply=True,export_yup=True)
bpy.ops.object.select_all(action='DESELECT')
exec((root/"gallery.py").read_text("utf8"))
for obj in scene.objects:obj.select_set(obj.name.startswith('Gallery'))
bpy.ops.export_scene.gltf(filepath=str(out/'gallery.glb'),export_format='GLB',use_selection=True,export_apply=True,export_yup=True)
level=1
# Outer sleeves, foil seams, numbered paper bands. Each model gets its own display card.
for i,(brand,title,sku,price,names,colors) in enumerate(series):
    for j,name in enumerate(names+['Blind Box']):
        color=colors[j] if j<7 else '1F5552'
        code=str(i*8+j)
        x,y=plan['tables'][i]
        front=1 if j<4 else -1
        x+=(j%4-1.5)*1.05
        y+=front*.425
        dye=mat('Paper '+code,linear(color),.61)
        box(dye,x,y,-4.33,.48,.36,.60)
        box(brass,x,y,-4.067,.487,.367,.018)
        box(brass,x,y,-4.592,.487,.367,.018)
        label(name,x,y+front*.184,-4.33,.044,light,front==1)
for m,(v,f) in batches.items():
    mesh('L1 '+m.name,v,f,m)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'atrium.blend'),compress=True)
