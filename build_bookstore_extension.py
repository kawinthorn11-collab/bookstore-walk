"""Build two reading galleries and their openings in Blender."""
import json
from pathlib import Path

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parent
PLAN = json.loads((ROOT / 'bookstore-extension.json').read_text(encoding='utf-8'))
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
ink = material('Warm ivory lettering', (.92,.82,.62), .57, glow=.35)

for shop in PLAN['shops']:
    kino = shop['id'] == 'kino'
    x0, x1 = sorted([shop['oldX'], shop['roomX']])
    y0, y1, center = shop['y0'], shop['y1'], shop['center']
    depth, width = y1-y0, x1-x0
    mid, wall, h = (y0+y1)/2, shop['oldX'], shop['wallHeight']
    a, b = shop['door']
    oak = material('Smoked oak' if kino else 'Light oak', (.275,.155,.085) if kino else (.57,.40,.24), .52)
    tone = material('Forest green paint' if kino else 'Terracotta paint', (.055,.15,.111) if kino else (.43,.157,.104), .67)
    floor = material('Limestone terrazzo' if kino else 'Honey oak floor', (.49,.435,.36) if kino else (.53,.388,.245), .45)
    block(floor, center, mid, -.15, width, depth, .30)
    block(bronze, wall, (a+b)/2, .002, .26, b-a, .004)
    block(white, center, mid, 3.77, width, depth, .18)
    for end in (y0+.1, y1-.1):
        block(tone, center, end, 1.85, width, .20, 3.7)
    block(white, shop['roomX'], mid, 1.85, .22, depth, 3.7)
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
    sign.body = 'KINOKUNIYA  /  BOOK GALLERY' if kino else 'ASIA BOOKS  /  BOOK GALLERY'
    sign.size = .112
    sign.align_x = 'CENTER'
    sign.align_y = 'CENTER'
    sign.materials.append(ink)
    obj = bpy.data.objects.new(sign.body, sign)
    bpy.context.collection.objects.link(obj)
    obj.location = (wall + facing*.152, (a+b)/2, 3.22)
    obj.rotation_euler = Vector((facing,0,0)).to_track_quat('Z','Y').to_euler()

    for offset in (-9.5, -4.65, 0, 4.65, 9.5):
        block(oak, center+offset, mid, 3.65, .24, depth-.55, .18)
        block(lamp, center+offset, mid, 3.548, .075, depth-.80, .035)
    for side in (-1, 1):
        for j in range(10):
            block(oak, center+side*11.80, y0+1.2+j*2.6, 1.76, .12, .055, 3.45)

    case_width, d = PLAN['shelfWidth'], PLAN['shelfDepth']
    for y in shop['rows']:
        for dx in PLAN['cases']:
            x = center+dx
            block(tone,x,y,.10,case_width,d+.05,.20)
            block(oak,x,y+.23,1.44,case_width,.055,2.68)
            block(oak,x,y,2.73,case_width,d+.025,.16)
            block(bronze,x,y-.261,2.665,case_width-.04,.015,.045)
            for bay in range(PLAN['bays']+1):
                block(oak,x-case_width/2+bay*case_width/PLAN['bays'],y,1.45,.05,d,2.58)
            for level in range(PLAN['levels']):
                z = PLAN['base']+level*PLAN['pitch']
                block(ceramic,x,y,z-.021,case_width,d,.042)
                block(lamp,x,y-.220,z-.053,case_width-.07,.020,.012)

for mat, (vertices, faces) in panels.items():
    mesh = bpy.data.meshes.new(mat.name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(mat.name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(mat)
    bevel = obj.modifiers.new('Rounded joinery edges', 'BEVEL')
    bevel.width = .012
    bevel.segments = 2
    obj.modifiers.new('Weighted panel normals', 'WEIGHTED_NORMAL')

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'bookstore-extension.blend'), compress=True)
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'bookstore-extension.glb'), export_format='GLB', export_apply=True,
                          export_yup=True, export_lights=False, export_cameras=False)
