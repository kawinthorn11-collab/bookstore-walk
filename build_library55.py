"""Build two reading galleries and their openings in Blender."""
import json
from math import pi, sin, cos
from pathlib import Path

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parent
PLAN = json.loads((ROOT / 'bookstore-extension55.json').read_text(encoding='utf-8'))
bpy.ops.wm.read_factory_settings(use_empty=True)
panels = {}


def material(name, color, roughness, metallic=0, glow=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Emission Color'].default_value = (*color, 1)
    shader.inputs['Emission Strength'].default_value = glow
    return mat


def sweep(mat, path):
    # Closed rectangular section, shared vertices along the curved brass and timber profiles.
    vertices, polygons = panels.setdefault(mat, ([], []))
    start = len(vertices)
    for i, section in enumerate(path):
        vertices.extend(section)
        if i:
            for k in range(4):
                a, b = start + 4*i + k, start + 4*i + (k+1)%4
                polygons.append((a-4,b-4,b,a))


def hoop(mat, x, y, z, radius, thickness, height):
    sweep(mat, [[(x+r*cos(-t*pi/32), y+r*sin(-t*pi/32), z+dz)
                 for r,dz in ((radius,-height/2),(radius,height/2),
                              (radius-thickness,height/2),(radius-thickness,-height/2))]
                for t in range(65)])


def block(mat, x, y, z, w, d, h):
    faces = ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))
    vertices, polygons = panels.setdefault(mat, ([], []))
    start = len(vertices)
    vertices.extend((x + sx*w/2, y + sy*d/2, z + sz*h/2) for sz in (-1, 1)
                    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)))
    polygons.extend(tuple(start + i for i in face) for face in faces)


white = material('Warm plaster', (0.78, 0.73, 0.65), .81)
ceramic = material('Warm porcelain', (0.76, 0.68, 0.56), .44)
bronze = material('Brushed bronze', (0.27, 0.18, 0.10), .31, .58)
lamp = material('Opal light diffuser', (1, .83, .62), .36, glow=1.8)
opal = material('Neutral opal diffuser', (1, .97, .89), .42, glow=1.45)
ink = material('Warm ivory lettering', (.92,.82,.62), .57, glow=.35)
navy = material('Navy shelf enamel', (.027,.040,.064), .49)
chalk = material('Chalk shelf enamel', (.58,.53,.41), .51)

for shop in PLAN['shops']:
    kino = shop['id'] == 'kino'
    x0, x1 = sorted([shop['oldX'], shop['roomX']])
    y0, y1, center = shop['y0'], shop['y1'], shop['center']
    depth, width = y1-y0, x1-x0
    mid, wall, h = (y0+y1)/2, shop['oldX'], shop['wallHeight']
    a, b = shop['door']
    oak = material('Smoked oak' if kino else 'Light oak', (.275,.155,.085) if kino else (.44,.265,.124), .52)
    tone = material('Charcoal sign enamel' if kino else 'Wine red enamel', (.046,.040,.034) if kino else (.19,.045,.033), .67)
    floor = material('Limestone terrazzo' if kino else 'Ivory terrazzo', (.49,.435,.36) if kino else (.68,.665,.61), .45)
    block(floor, center, mid, -.15, width, depth, .30)
    block(bronze, wall, (a+b)/2, .002, .26, b-a, .004)
    H = PLAN['ceiling']
    block(white, center, mid, H+.09, width, depth, .18)
    # Continue the party wall above the old building and beyond its original footprint.
    block(tone, wall, mid, (H+h)/2, .20, depth, H-h)
    if y1 > 40:
        block(tone, wall, (40+y1)/2, h/2, .20, y1-40, h)
    for end in (y0+.1, y1-.1):
        if not kino and end<1:
            block(tone,center,end,(H+4.55)/2,width,.2,H-4.55)
            block(lamp,center,end-.17,4.61,width,.055,.055)
            for side in (-1,1):
                block(oak,center+side*16.22,end,2.28,3.55,.24,4.56)
                block(oak,center+side*9.5,end,.13,10,.29,.26)
                for j in range(6):
                    block(bronze,center+side*(4.5+j*2),end,2.32,.085,.28,4.64)
                for j in range(12):
                    block(bronze,center+side*(14.72+.276*j),end-.145,2.3,.048,.055,4.6)
            name=bpy.data.curves.new('East entrance','FONT')
            name.body='A S I A    B O O K S';name.align_x='CENTER';name.align_y='CENTER'
            name.size=.73;name.materials.append(ink)
            ob=bpy.data.objects.new('Asia Books arcade',name);bpy.context.collection.objects.link(ob)
            ob.location=(center,-.027,5.19);ob.rotation_euler=(pi/2,0,0)
        else:
            block(tone, center, end, H/2, width, .20, H)
    block(white, shop['roomX'], mid, H/2, .22, depth, H)
    # Reconstruct the old side wall around a walk-through opening.
    for start, end in ((0, a), (b, 40)):
        block(white, wall, (start+end)/2, h/2, .20, end-start, h)
        block(oak, wall, (start+end)/2, .05, .25, end-start, .10)
    block(white, wall, (a+b)/2, (h+2.93)/2, .20, b-a, h-2.93)
    for v in (a+.035,b-.035):
        block(oak, wall, v, 1.49, .39, .075, 2.98)
    block(oak, wall, (a+b)/2, 2.965, .39, b-a, .09)
    block(lamp, wall, (a+b)/2, 2.913, .23, b-a-.14, .015)
    facing = 1 if kino else -1
    block(tone, wall + facing*.12, (a+b)/2, 3.22, .055, b-a, .28)
    sign = bpy.data.curves.new('Reading gallery sign', 'FONT')
    sign.body = 'THE OAK LIBRARY' if kino else 'ATRIUM  /  BOOK GALLERY'
    sign.size = .112
    sign.align_x = 'CENTER'
    sign.align_y = 'CENTER'
    sign.materials.append(ink)
    obj = bpy.data.objects.new(sign.body, sign)
    bpy.context.collection.objects.link(obj)
    obj.location = (wall + facing*.152, (a+b)/2, 3.22)
    obj.rotation_euler = Vector((facing,0,0)).to_track_quat('Z','Y').to_euler()

    glow = lamp if kino else opal
    # Stone tile joints, inlaid brass double border and concentric central medallion.
    grout = material('Stone grout '+shop['id'], (.20,.17,.14), .75)
    for i in range(-int(width/2.4),int(width/2.4)+1):
        block(grout, center+1.2*i, mid, 0, .006, depth-.4, .002)
    for i in range(-16,17):
        block(grout, center, mid+1.2*i, .0002, width-.4, .006, .002)
    for radius in (3.28,3.38,3.69):
        hoop(bronze,center,mid,.002,radius,.026,.002)
    for n in (-1,1):
        for t in (0,.11):
            block(bronze,center+n*(9.8+t),mid,.002,.028,21.6+2*t,.003)
            block(bronze,center,mid+n*(10.8+t),.002,19.6+2*t,.028,.003)
    # Recessed luminous ceiling with transverse arched ribs and longitudinal mullions.
    for i in range(-int(width/4),int(width/4)+1):
        x = center+2*i
        block(oak,x,mid,H-.17,.19,39.6,.34)
        if abs(i)<4:
            block(opal,x,mid,H-.04,1.83,19.8,.06)
    for i in range(-9,10):
        y = mid+i*2
        block(oak,center,y,H-.18,width-.2,.22,.38)
        if i%2 == 0:
            sweep(oak, [[(center+(width/2-.19)*cos(t*pi/48), y+dy, 9.27+1.36*sin(t*pi/48)+dz)
                         for dy,dz in ((-.12,-.18),(-.12,0),(.12,0),(.12,-.18))]
                        for t in range(49)])
    for i in range(-10,11):
        for n in (-1,1):
            block(glow,center+n*(width/2-1.05),mid+i*1.9,9.68,.36,1.68,.045)
    # Graduated pendant rings, canopy and individual suspension rods.
    for i,(r,z) in enumerate([(3.8,8.25),(2.88,7.36),(1.95,6.62)] if kino else [(3.6,7.7),(2.55,8.48),(1.5,7.05)]):
        hoop(bronze,center,mid,z,r,.14,.23)
        hoop(glow,center,mid,z-.10,r+.008,.16,.089)
        for k in range(6):
            angle=(k+i*.5)*pi/3
            block(bronze,center+(r-.07)*cos(angle),mid+(r-.07)*sin(angle),(H+z)/2,.024,.024,H-z)
    # Line the high voids between the book towers with recessed timber and illuminated battens.
    for side in (-1,1):
        for j in range(-int(width-.6),int(width-.6)+1):
            u = .48*j
            if not kino and side<0:continue
            if min(abs(u-5),abs(u+5))>4.55:
                block(oak,center+u,mid+side*19.77,4.74,.44,.09,9.48)
                if j%3 == 0:
                    block(glow,center+u,mid+side*19.71,5.55,.037,.034,6.5)
        for j in range(-40,41):
            v = mid+.48*j
            if any(turn%2 and dx*side>0 and abs(v-mid-dy)<4.57 for dx,dy,turn in shop['stands']):
                continue
            z0 = 3.05 if abs(center+side*width/2-wall)<.01 and a-.25<v<b+.25 else 0
            block(oak,center+side*(width/2-.17),v,(9.48+z0)/2,.09,.44,9.48-z0)
            if j%3 == 0:
                block(glow,center+side*(width/2-.23),v,6.05,.034,.037,5.25)
        block(oak,center,mid+side*19.65,9.56,width-.3,.54,.19)
        block(oak,center+side*(width/2-.35),mid,9.56,.54,39.4,.19)
    case_width, d = PLAN['shelfWidth'], PLAN['shelfDepth']
    for idx,(dx,dy,turn) in enumerate(shop['stands']):
        x,y = center+dx,mid+dy
        c,sn = round(cos(turn*pi/2)),round(sin(turn*pi/2))
        def part(mat,u,v,z,w,depth,height):
            block(mat,x+c*u-sn*v,y+sn*u+c*v,z,depth if sn else w,w if sn else depth,height)
        case = oak if kino or idx>=8 else chalk
        back = navy if kino else tone
        tiers = PLAN['tiers'] if idx<8 else 1
        for tier in range(tiers):
            bottom = tier*PLAN['tierHeight']
            def piece(mat,u,v,z,w,d,h):
                part(mat,u,v,z+bottom,w,d,h)
            piece(back,0,0,.10,case_width,d+.05,.20)
            piece(back,0,.23,1.44,case_width,.055,2.68)
            piece(case,0,0,2.73,case_width,d+.015,.16)
            piece(back,0,-.285,2.72,case_width-.04,.018,.12)
            piece(glow,0,-.29,2.638,case_width-.06,.036,.016)
            for bay in range(PLAN['bays']+1):
                u = -case_width/2+bay*case_width/PLAN['bays']
                piece(case,u,0,1.45,.05,d,2.58)
                piece(bronze,u,-.275,1.45,.016,.012,2.58)
            for level in range(PLAN['levels']):
                z = PLAN['base']+level*PLAN['pitch']
                piece(case,0,0,z-.023,case_width,d,.046)
                piece(bronze,0,-.273,z-.038,case_width,.008,.009)
            if tiers>1:
                piece(oak,0,-.12,2.92,8.58,.78,.22)
                piece(bronze,0,-.52,2.91,8.6,.045,.065)
                piece(glow,0,-.41,2.798,8.47,.12,.03)
                piece(case,0,0,3.07,8.48,.60,.13)
        # Raised wayfinding letters sit on the enamel fascia above each accessible bay.
        label = bpy.data.curves.new('Shelf number', 'FONT')
        label.body = ('KINOKUNIYA' if kino else 'ASIA BOOKS') + '    /    %02d' % (idx+1)
        label.align_x = label.align_y = 'CENTER'
        label.resolution_u = 3
        label.size, label.extrude = .106, .002
        label.materials.append(ink)
        obj = bpy.data.objects.new(label.body, label)
        bpy.context.collection.objects.link(obj)
        obj.location = (x+sn*.30,y-c*.30,2.72)
        obj.rotation_euler = (pi/2,0,turn*pi/2)
        if tiers>1:
            for side in (-1,1):
                u=side*4.36
                part(oak,u,-.05,4.74,.26,.65,9.48)
                for j in (-1,0,1):
                    part(bronze,u+j*.073,-.39,4.74,.021,.046,9.2)
                for z in (.19,3.02,6.14,9.26):
                    part(oak,u,-.06,z,.41,.82,.27)
                    part(bronze,u,-.06,z+.135,.44,.84,.038)
            part(glow,0,0,9.39,8.35,.48,.04)
            part(bronze,0,-.63,9.23,8.89,.06,.072)
            for u in [-4.28,4.28]:
                part(bronze,u,-.38,9.23,.055,.53,.062)
        else:
            piece(oak,0,0,2.845,8.48,.55,.07)

# Physical repeats in metres. Match the scanned grain to each panel's long axis.
scans = {'Smoked oak': ('american_walnut_veneer', 1.7, False),
         'Light oak': ('oak_veneer_01', 1.7, True),
         'Limestone terrazzo': ('marble_01', 3.6, False),
         'Ivory terrazzo': ('marble_01', 3.6, False)}


def unwrap(mesh, mat):
    _, scale, vertical = scans[mat.name]
    uv = mesh.uv_layers.new(name='Panel grain')
    for face in mesh.polygons:
        axes = sorted(range(3), key=lambda i: abs(face.normal[i]))[:2]
        if 'oak' in mat.name:
            axes.sort(key=lambda i: max(mesh.vertices[k].co[i] for k in face.vertices) -
                      min(mesh.vertices[k].co[i] for k in face.vertices), reverse=not vertical)
        for j in face.loop_indices:
            co = mesh.vertices[mesh.loops[j].vertex_index].co
            uv.data[j].uv = tuple(co[i]/scale for i in axes)


for mat, (vertices, faces) in panels.items():
    mesh = bpy.data.meshes.new(mat.name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(mat.name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(mat)
    if mat.name in scans: unwrap(mesh, mat)
    if mat in (bronze, lamp, opal, white, chalk) or 'grout' in mat.name: continue
    bevel = obj.modifiers.new('Rounded joinery edges', 'BEVEL')
    bevel.width = .012
    bevel.segments = 1
    obj.modifiers.new('Weighted panel normals', 'WEIGHTED_NORMAL')

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'bookstore-extension55.glb'), export_format='GLB', export_apply=True,
                          export_yup=True, export_lights=False, export_cameras=False)

# The web build streams the same scans separately. The artist file is self-contained.
images = {}
for name, (asset, _, _) in scans.items():
    mat = bpy.data.materials[name]
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    bsdf = nodes.get('Principled BSDF')
    for i, (suffix, socket) in enumerate([('Diffuse', 'Base Color'), ('Rough', 'Roughness'), ('nor_gl', 'Normal')]):
        file = asset+'_'+suffix+'.jpg'
        if file not in images:
            image = bpy.data.images.load(str(ROOT / 'gallery-materials' / file))
            if i: image.colorspace_settings.name = 'Non-Color'
            image.pack()
            images[file] = image
        tex = nodes.new('ShaderNodeTexImage')
        tex.image, tex.location = images[file], (-1030,400-i*310)
        output = tex.outputs[0]
        if i == 2:
            normal = nodes.new('ShaderNodeNormalMap')
            normal.location = (-630,-220)
            normal.inputs['Strength'].default_value = 1.55
            link(output, normal.inputs['Color'])
            output = normal.outputs[0]
        elif i == 1:
            factor = nodes.new('ShaderNodeMath')
            factor.operation, factor.location = 'MULTIPLY', (-630,80)
            factor.inputs[1].default_value = .64 if 'terrazzo' in name else .88
            link(output, factor.inputs[0])
            output = factor.outputs[0]
        else:
            tint = nodes.new('ShaderNodeMixRGB')
            tint.blend_type, tint.location = 'MULTIPLY', (-630,380)
            tint.inputs[0].default_value = 1
            tint.inputs[2].default_value = {'Smoked oak':(1,.61,.36,1),'Ivory terrazzo':(.95,1.12,1.36,1)}.get(name,(1,1,1,1))
            link(output,tint.inputs[1])
            output = tint.outputs[0]
        link(output, bsdf.inputs[socket])

nodes, link = bronze.node_tree.nodes, bronze.node_tree.links.new
coord = nodes.new('ShaderNodeTexCoord')
stretch = nodes.new('ShaderNodeVectorMath')
stretch.operation = 'MULTIPLY'
stretch.inputs[1].default_value = (8,8,410)
noise = nodes.new('ShaderNodeTexNoise')
bump = nodes.new('ShaderNodeBump')
bump.inputs['Distance'].default_value = .00014
bump.inputs['Strength'].default_value = .28
for i,node in enumerate([coord,stretch,noise,bump]): node.location=(-1300+i*260,0)
link(coord.outputs['Object'],stretch.inputs[0])
link(stretch.outputs[0],noise.inputs['Vector'])
link(noise.outputs[0],bump.inputs['Height'])
link(bump.outputs[0],nodes.get('Principled BSDF').inputs['Normal'])

# Lightweight linked preview bays for Blender. In the game the catalogue supplies individual items.
from random import Random
rng = Random(46)
jackets = [material('Cloth binding '+str(i),col,.71) for i,col in enumerate([
    (.075,.12,.16),(.28,.035,.024),(.42,.30,.14),(.04,.12,.08),(.68,.58,.39),
    (.14,.046,.03),(.055,.046,.041),(.18,.19,.22),(.56,.15,.06)])]
bays=[]
for n in range(5):
    panels.clear()
    for j in range(PLAN['levels']):
        base = PLAN['base']+j*PLAN['pitch']
        x = -.65
        while x<.60:
            w = rng.uniform(.022,.054)
            z = rng.uniform(.192,.285)
            y = rng.uniform(-.215,-.17)
            block(rng.choice(jackets),x+w/2,y+.08,base+z/2,w,.16,z)
            if rng.random()<.6:
                block(ink,x+w/2,y-.0005,base+z*.75,w*.83,.0015,.004)
            x += w+.002
    mesh = bpy.data.meshes.new('Bound volumes '+str(n))
    verts,faces,ids=[],[],[]
    for idx,(mat,(vs,fs)) in enumerate(panels.items()):
        mesh.materials.append(mat)
        faces.extend(tuple(i+len(verts) for i in f) for f in fs)
        verts.extend(vs)
        ids.extend([idx]*len(fs))
    mesh.from_pydata(verts,[],faces)
    mesh.polygons.foreach_set('material_index',ids)
    mesh.update()
    bays.append(mesh)

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.cycles.use_denoising = True
scene.world = bpy.data.worlds.new('Soft daylight')
scene.world.color = (.38,.46,.62)
for shop in PLAN['shops']:
    mid = (shop['y0']+shop['y1'])/2
    center = shop['center']
    collection = bpy.data.collections.new(shop['id']+' | preview stock')
    scene.collection.children.link(collection)
    for idx,(dx,dy,turn) in enumerate(shop['stands']):
        angle = turn*pi/2
        for tier in range(PLAN['tiers'] if idx<8 else 1):
            for j in range(PLAN['bays']):
                u = (j+.5)*PLAN['shelfWidth']/PLAN['bays']-PLAN['shelfWidth']/2
                ob = bpy.data.objects.new('Books',rng.choice(bays))
                ob.location = (center+dx+u*cos(angle),mid+dy+u*sin(angle),tier*PLAN['tierHeight'])
                ob.rotation_euler.z = angle
                collection.objects.link(ob)
    for x,y in [(0,0),(-7,-7),(-7,7),(7,7),(7,-7)]:
        area = bpy.data.lights.new('Roof wash','AREA')
        area.energy,area.size = (3100,7) if x==0 else (850,4)
        area.color = (1,.89,.72) if x else (.86,.94,1)
        lamp_obj = bpy.data.objects.new(area.name,area)
        lamp_obj.location = (center+x,mid+y,10.25)
        scene.collection.objects.link(lamp_obj)
    camera = bpy.data.objects.new(shop['id']+' gallery',bpy.data.cameras.new(shop['id']))
    camera.data.lens = 19
    camera.location = (center+7,mid-2,1.6)
    camera.rotation_euler = Vector((-9,3.7,3.3)).to_track_quat('-Z','Y').to_euler()
    scene.collection.objects.link(camera)
    if shop['id']=='kino': scene.camera = camera

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'bookstore-extension55.blend'), compress=True)
