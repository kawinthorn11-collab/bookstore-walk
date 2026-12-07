"""Export the player showcase from Blender to its in-game position."""
import bpy
import json
import math
from random import Random
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parent
plan = json.loads((root / 'west-wing.json').read_text(encoding='utf-8'))
shops = json.loads((root / 'court-shops.json').read_text(encoding='utf-8'))
west, south, east, north = plan['rect']
entry_south, entry_north = plan['door']
width, depth = east - west, north - south
center_x, center_y = (east + west) / 2, (north + south) / 2
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, roughness, metallic=0, glow=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Emission Color'].default_value = (*color, 1)
    shader.inputs['Emission Strength'].default_value = glow
    return mat


oak = material('Smoked oak', (0.19, 0.079, 0.034), 0.54)
stone = material('Ivory stone', (0.66, 0.59, 0.48), 0.36)
metal = material('Brushed bronze', (0.32, 0.19, 0.08), 0.28, 0.8)
felt = material('Green wool felt', (0.034, 0.095, 0.081), 0.93)
light = material('Warm display strip', (1, 0.77, 0.47), 0.22, glow=2)
plaster = material('Warm white plaster', (0.82, 0.78, 0.70), 0.78)
terrazzo = material('Warm terrazzo', (0.57, 0.51, 0.43), 0.43)
slate = material('Taupe tile joints', (0.24, 0.21, 0.17), 0.8)
daylight = material('Skylight diffuser', (0.66, 0.82, 1.0), 0.3, glow=0.8)
green = material('Plant foliage', (0.09, 0.24, 0.11), 0.83)
olive = material('Powder coated green', (0.052, 0.17, 0.12), 0.41, 0.23)
porcelain = material('Warm porcelain counters', (0.75, 0.70, 0.62), 0.34)
champagne = material('Champagne brushed trim', (0.57, 0.40, 0.23), 0.31, 0.72)
market_colors = [material(name, rgb, 0.64) for name, rgb in [
    ('Deep jade lacquer', (0.035, 0.21, 0.17)), ('Muted terracotta', (0.39, 0.17, 0.105)),
    ('Petrol blue lacquer', (0.045, 0.17, 0.25)), ('Moss green enamel', (0.18, 0.245, 0.13))]]
fabric = [material(name, rgb, 0.84) for name, rgb in [
    ('Ecru textile', (0.68, 0.59, 0.44)), ('Graphite textile', (0.11, 0.13, 0.17)),
    ('Carmine textile', (0.43, 0.075, 0.07)), ('Denim textile', (0.065, 0.17, 0.30))]]
planted_soil = material('Planting bed', (0.073, 0.046, 0.029), 0.88)
glass = material('Court glass', (0.40, 0.67, 0.70), 0.08)
glass_shader = next(n for n in glass.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
glass_shader.inputs['Alpha'].default_value = 0.26
glass_shader.inputs['Transmission Weight'].default_value = 0.38


def surface_pattern(mat, name, color, grain=False, flecks=False):
    size = 256
    rng = Random(53)
    pixels = []
    for y in range(size):
        for x in range(size):
            if grain:
                bend = 3 * math.sin(y / 41) + 2 * math.cos(y / 21)
                detail = 0.09 * math.sin(x / 2.8 + bend) + 0.06 * math.sin(x / 9 + 2 * bend)
            else:
                detail = 0.07 * math.sin((x + y) / 15 + 2 * math.sin(y / 46))
            if flecks:
                detail = 0
            chip = rng.choice((-0.19, -0.13, 0.12)) if flecks and rng.random() < 0.13 else 0
            tone = 1 + detail + chip + rng.uniform(-0.055, 0.055)
            pixels.extend((*(max(0, min(1, v * tone)) for v in color), 1))
    image = bpy.data.images.new(name, width=size, height=size, alpha=False)
    image.pixels.foreach_set(pixels)
    image.pack()
    nodes = mat.node_tree.nodes
    shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = image
    mat.node_tree.links.new(tex.outputs['Color'], shader.inputs['Base Color'])


surface_pattern(oak, 'Oak grain', (0.45, 0.29, 0.19), grain=True)
surface_pattern(stone, 'Limestone grain', (0.82, 0.78, 0.70))
surface_pattern(terrazzo, 'Terrazzo grain', (0.70, 0.66, 0.59), flecks=True)


def block(name, x, y, z, w, d, h, mat, bevel=0.012):
    vertices = [(sx * w / 2, sy * d / 2, sz * h / 2) for sz in (-1, 1)
                for sx, sy in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], [(3, 2, 1, 0), (4, 5, 6, 7),
                                   (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    mesh.update()
    uvs = mesh.uv_layers.new().data
    for poly in mesh.polygons:
        for j, i in enumerate(poly.loop_indices):
            v = mesh.vertices[mesh.loops[i].vertex_index].co
            uvs[i].uv = (v.x / 2, v.y / 2) if name == 'Structural floor' else ((0, 0), (1, 0), (1, 1), (0, 1))[j]
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = (x, y, z)
    obj.data.materials.append(mat)
    if bevel > 0:
        chamfer = obj.modifiers.new('Machined edges', 'BEVEL')
        chamfer.width = bevel
        chamfer.segments = 3
        obj.modifiers.new('Flat panel normals', 'WEIGHTED_NORMAL')
    return obj


def tube(name, start, end, radius, mat, tip=None):
    a, b = Vector(start), Vector(end)
    direction = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=radius, radius2=tip or radius,
                                   depth=direction.length, location=(a + b) / 2)
    part = bpy.context.object
    part.name = name
    part.rotation_euler = direction.to_track_quat('Z', 'Y').to_euler()
    part.data.materials.append(mat)
    return part


def curved_band(name, inner, outer, z0, z1, mat, start=0, stop=math.tau, steps=72):
    cx, cy = plan['court']['center']
    verts, faces = [], []
    for i in range(steps + 1):
        a = start + (stop - start) * i / steps
        for radius, z in [(inner, z0), (outer, z0), (outer, z1), (inner, z1)]:
            verts.append((cx + radius * math.cos(a), cy + radius * math.sin(a), z))
    for i in range(steps):
        for j in range(4):
            a, b = 4 * i + j, 4 * i + ((j + 1) % 4)
            faces.append((b, a, a + 4, b + 4))
    faces.extend([(0, 1, 2, 3), (len(verts)-1, len(verts)-2, len(verts)-3, len(verts)-4)])
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    uv = mesh.uv_layers.new()
    for loop in mesh.loops:
        p = mesh.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (p.x / 2.4, p.y / 2.4)
    mesh.materials.append(mat)
    part = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(part)
    return part


def planting(x, y, z, seed):
    rng = Random(seed)
    block('Limestone planter', x, y, z + 0.39, 1.45, 0.72, 0.78, stone, 0.09)
    block('Soil inset', x, y, z + 0.79, 1.27, 0.56, 0.032, planted_soil, 0.02)
    for i in range(15):
        px, py = x + rng.uniform(-0.56, 0.56), y + rng.uniform(-0.22, 0.22)
        h = rng.uniform(0.25, 0.69)
        a = rng.uniform(0, math.tau)
        tip = (px + 0.22 * math.cos(a), py + 0.22 * math.sin(a), z + 0.8 + h)
        tube('Foliage stem', (px, py, z + 0.79), tip, 0.014, olive)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1, location=tip)
        leaf = bpy.context.object
        leaf.name = 'Planter leaves'
        leaf.scale = (0.16, 0.065, 0.16)
        leaf.rotation_euler = (0, math.radians(40), a)
        leaf.data.materials.append(green if i % 3 else olive)


for index, level in enumerate(plan['levels']):
    z = level['z']
    block('Structural floor', center_x, center_y, z - 0.16, width, depth, 0.32, terrazzo)
    for x in range(math.ceil(west + 1), math.ceil(east - 1), 2):
        block('Tile joint', x, center_y, z + 0.003, 0.012, depth - 0.3, 0.006, slate, 0)
    for y in range(math.ceil(south + 1), math.ceil(north), 2):
        block('Tile joint', center_x, y, z + 0.004, width - 0.3, 0.012, 0.006, slate, 0)
    for y in (south + 0.10, north - 0.10):
        block('Gallery wall', center_x, y, z + 2.15, width, 0.2, 4.3, plaster)
        block('Stone skirting', center_x, y, z + 0.12, width, 0.24, 0.24, stone)
    for y0, y1 in [(south, entry_south), (entry_north, north)]:
        block('Portal return', east - 0.24, (y0 + y1) / 2, z + 2.15, 0.22, y1 - y0, 4.3, plaster)
    block('Window header', west + 0.10, center_y, z + 4.05, 0.22, depth - 0.2, 0.5, stone)
    _, link_south, _, link_north = plan['court']['connector']
    for y0, y1 in [(south, link_south), (link_north, north)]:
        y = (y0 + y1) / 2
        block('Stone gateway wall', west + 0.10, y, z + 2.15, 0.22, y1 - y0, 4.3, plaster)
        block('Gateway fluted trim', west + 0.20, y, z + 2.15, 0.06, y1 - y0 - 0.12, 4.25, olive)
    for y, raft_depth in [(-8.8, 4.4), (-3, 5.1), (2.8, 4.4)]:
        block('Ceiling raft', center_x, y, z + 4.34, width, raft_depth, 0.18, plaster)
    block('Ceiling pocket backing', center_x, center_y, z + 4.58, width, depth, 0.12, plaster)
    block('Stone portal lintel', east - 0.22, (entry_south + entry_north) / 2, z + 4.24, 0.26, entry_north - entry_south + 0.2, 0.45, stone)
    for y in (-6.15, 0.15):
        block('Continuous ceiling lighting', center_x, y, z + 4.23, width - 0.4, 0.28, 0.06, daylight)
    for x in (-51.5, -47.5, -43.5, -39.5):
        for y in (-8, 2):
            block('Lighting trim', x, y, z + 4.22, 0.62, 0.40, 0.09, metal)
            block('Recessed luminaire', x, y, z + 4.16, 0.48, 0.31, 0.04, light)
    for x in (-51.7, -40.3):
        for side in (-1, 1):
            start = (x, center_y + side * 3.3, z + 0.1)
            knee = (x, center_y + side * 3.3, z + 2.9)
            tube('Concourse branching pier', start, knee, 0.115, plaster, 0.085)
            tube('Concourse branch to canopy', knee, (x, center_y + side * 1.65, z + 4.18), 0.085, plaster, 0.05)
            tube('Concourse branch toward shops', knee, (x, center_y + side * 4.3, z + 4.12), 0.075, plaster, 0.05)
    if index:
        for y in (-8.6, 2.7):
            for x in (-50.3, -43.7):
                block('Gallery platform', x, y, z + 0.22, 4.65, 1.46, 0.44, stone)
                block('Oak inset', x, y, z + 0.45, 4.33, 1.25, 0.08, oak)
                if index == 1:
                    for dx in (-1.55, 0, 1.55):
                        block('Display pedestal', x + dx, y, z + 0.76, 0.80, 0.80, 0.55, felt)
                else:
                    block('Upholstered bench seat', x, y, z + 0.53, 4.20, 0.89, 0.20, felt)
    for y in (-5.25, -0.6):
        block('Planter', -53.4, y, z + 0.28, 1.60, 0.57, 0.56, stone)
        for dx, h in [(-0.47, 0.74), (0, 1.0), (0.47, 0.81)]:
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.32, location=(-53.4 + dx, y, z + h))
            plant = bpy.context.object
            plant.name = 'Planter foliage'
            plant.scale = (0.75, 0.70, 1.5)
            plant.data.materials.append(green)

for k, bay in enumerate(plan['bays']):
    x, y, face = bay['x'], bay['y'], bay['face']
    accent = market_colors[k]
    block('Market lacquer back wall', x, y - face * 0.95, 1.62, 5.52, 0.16, 3.24, accent)
    block('Market floating canopy', x, y - face * 0.15, 3.24, 5.55, 2.16, 0.19, porcelain)
    block('Market champagne fascia', x, y + face * 0.94, 3.18, 5.55, 0.08, 0.14, champagne)
    block('Market LED', x, y + face * 0.69, 3.116, 5.0, 0.09, 0.06, light)
    for dx in (-2.68, 2.68):
        block('Market display jamb', x + dx, y + face * 0.85, 1.61, 0.14, 0.16, 3.22, champagne)
    for dx in (-1.65, 0, 1.65):
        block('Market recessed plinth', x + dx, y, 0.075, 1.30, 0.75, 0.15, champagne)
        block('Market porcelain island', x + dx, y, 0.48, 1.40, 0.84, 0.73, porcelain)
        block('Market bevelled limestone top', x + dx, y, 0.85, 1.49, 0.93, 0.09, stone, 0.025)
        block('Market textile mat', x + dx, y, 0.91, 1.12, 0.63, 0.035, accent)
        for j in range(13):
            block('Market reed oak front', x + dx + (j - 6) * 0.10, y + face * 0.425, 0.47, 0.056, 0.018, 0.66, oak)

wing_objects = set(bpy.context.scene.objects)
cx, cy = plan['court']['center']
radius = plan['court']['outer']
lx, ly = plan['court']['lift']
link_w, link_s, link_e, link_n = plan['court']['connector']
opening = math.asin((link_n - cy) / radius) + 0.015


def shop_width(slot):
    # The two bays nearest the bridge narrow on the concourse side.
    if slot == 0:
        return -0.40, 2.60
    if slot == 7:
        return -2.60, 0.40
    return -2.58, 2.58


def radial_point(angle, r, t, z):
    n, s = math.cos(angle), math.sin(angle)
    return cx + r * n - t * s, cy + r * s + t * n, z


def retail_block(angle, name, r, t, z, width, depth, height, mat, bevel=0.012):
    x, y, z = radial_point(angle, r, t, z)
    part = block(name, x, y, z, width, depth, height, mat, bevel)
    part.rotation_euler.z = angle + math.pi / 2
    return part


def storefront_spans():
    west_edge = opening
    for slot, angle in enumerate(shops['angles']):
        t0, t1 = shop_width(slot)
        yield west_edge, angle + math.atan2(t0, radius)
        west_edge = angle + math.atan2(t1, radius)
    yield west_edge, math.tau - opening


def facade(angle, slot, z, accent):
    t0, t1 = shop_width(slot)
    center = (t0 + t1) / 2
    front = 12.04
    lo, hi = center - 0.98, center + 0.98
    for a, b in ((t0, lo), (hi, t1)):
        middle, width = (a + b) / 2, b - a
        retail_block(angle, 'Stone shop window plinth', front, middle, z + .21, width, .28, .42, stone)
        retail_block(angle, 'Shopfront glass', front, middle, z + 1.49, width, .04, 2.13, glass, 0.003)
    for t in (t0, lo, hi, t1):
        retail_block(angle, 'Bronze storefront mullion', front - .015, t, z + 1.41, .07, .24, 2.82, champagne)
    retail_block(angle, 'Storefront fascia', front, center, z + 3.18, t1 - t0 + .09, .31, .75, accent, .045)
    retail_block(angle, 'Lighting below fascia', front - .18, center, z + 2.803, t1 - t0 - .02, .04, .032, light)
    retail_block(angle, 'Shopfront upper plaster band', front + .02, center, z + 3.95, t1 - t0, .24, .77, plaster)


def srgb_color(value):
    def linear(channel):
        v = channel / 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    value = value.lstrip('#')
    return tuple(linear(int(value[i:i + 2], 16)) for i in (0, 2, 4))


retail_palettes = {
    'books': (oak, felt, stone),
    'fashion': (plaster, champagne, porcelain),
    'sport': (slate, metal, felt),
    'food': (porcelain, oak, terrazzo),
    'drink': (oak, champagne, stone),
    'home': (plaster, oak, stone),
}
retail_accents = {
    shop[0]: material(f'{shop[1]} enamel', srgb_color(shop[3]), .42, glow=.18)
    for level in shops['levels'] for shop in level
}

for index, level in enumerate(plan['levels']):
    z = level['z']
    hole = plan['court']['voids'][index]
    curved_band('Circular terrazzo slab', hole or 0.4, radius, z - 0.25, z, terrazzo)
    block('Bridge at west portal', (link_w + link_e) / 2, cy, z - 0.125,
          link_e - link_w, link_n - link_s, 0.25, terrazzo)
    for side_y in (link_s, link_n):
        block('Stone bridge reveal', (link_w + link_e) / 2, side_y, z + 1.8,
              link_e - link_w, 0.13, 3.6, plaster)
        block('Bridge lighting', (link_w + link_e) / 2, side_y, z + 3.62,
              link_e - link_w, 0.20, 0.06, light)
    wall_segments = 36 if index else 96
    for start, stop in storefront_spans():
        steps = max(3, round(wall_segments * (stop - start) / math.tau))
        curved_band('Stone lower wall', radius - 0.23, radius, z, z + 0.58, stone, start, stop, steps)
        curved_band('Backlit curtain wall', radius - 0.16, radius, z + 0.58, z + 4.35, daylight, start, stop, steps)
        curved_band('Upper bronze reveal', radius - 0.31, radius, z + 4.31, z + 4.50, metal, start, stop, steps)
    if hole:
        curved_band('Layered limestone balcony', hole - 0.08, hole + 0.34, z - 0.44, z + 0.10, stone)
        curved_band('Concealed warm balcony light', hole - 0.03, hole + 0.14, z - 0.43, z - 0.37, light)
        curved_band('Clear curved balustrade', hole + 0.12, hole + 0.15, z + 0.12, z + 1.08, glass)
        curved_band('Bronze balcony cap', hole + 0.08, hole + 0.21, z + 1.07, z + 1.12, metal)
    for a in [math.tau * i / 24 for i in range(1, 24)]:
        if not any(start < a < stop for start, stop in storefront_spans()):
            continue
        x, y = cx + (radius - 0.28) * math.cos(a), cy + (radius - 0.28) * math.sin(a)
        tube('Curtain wall mullion', (x, y, z + 0.56), (x, y, z + 4.35), 0.038, metal)
    for slot, (angle, shop) in enumerate(zip(shops['angles'], shops['levels'][index])):
        facade(angle, slot, z, retail_accents[shop[0]])
    for a in (math.pi / 2, math.pi * 1.5):
        if index == 0:
            continue
        x, y = cx, cy + math.sin(a) * 11.3
        planting(x, y, z, index + int(a * 100))
        start, knee = (x + 1.45, y, z + 0.62), (x + 1.45, y, z + 2.88)
        tube('Court tree column', start, knee, 0.21, plaster, 0.14)
        for dx in (-1.25, 1.25):
            tube('Court canopy branch', knee, (x + 1.45 + dx, y - math.sin(a) * 1.3, z + 4.44),
                 0.12, plaster, 0.052)
    block('Lift glass back', lx - 1.0, ly, z + 2.35, 0.05, 1.9, 4.7, glass)
    for y in (ly - 0.96, ly + 0.96):
        block('Lift glass side', lx, y, z + 2.35, 2.0, 0.055, 4.7, glass)
        for x in (lx - 1.0, lx + 1.0):
            tube('Lift bronze rail', (x, y, z + 0.05), (x, y, z + 4.72), 0.053, metal)
    block('Lift header', lx + 1.02, ly, z + 2.69, 0.11, 1.99, 0.34, olive)
    block('Lift panel trim', lx + 1.08, ly - 1.08, z + 1.20, 0.14, 0.18, 0.35, metal)
    block('Lift call light', lx + 1.157, ly - 1.08, z + 1.22, 0.025, 0.065, 0.105, light)

z = plan['levels'][-1]['z']
curved_band('Event dais', 0.01, 3.25, z - 0.02, z + 0.27, oak, steps=64)
curved_band('Stage perimeter lighting', 3.21, 3.26, z + 0.06, z + 0.10, light, steps=64)
block('Event wall', cx - 2.02, cy, z + 1.55, 0.18, 4.4, 2.56, felt)
for y in (cy - 2.13, cy + 2.13):
    tube('Event banner light', (cx - 1.92, y, z + 0.4), (cx - 1.92, y, z + 2.74), 0.027, light)
curved_band('Skylight perimeter', 8.2, radius, 4.48, 4.72, plaster)
curved_band('Daylight glazing', 0.01, 8.19, 4.54, 4.62, daylight)
for a in [math.tau * i / 12 for i in range(12)]:
    tube('Radial skylight rafter', (cx, cy, 4.49), (cx + 8.2 * math.cos(a), cy + 8.2 * math.sin(a), 4.49), 0.055, metal)

set_before_cabin = set(bpy.context.scene.objects)
block('Cabin floor', lx, ly, z + 0.13, 1.74, 1.68, 0.15, stone)
block('Cabin illuminated ceiling', lx, ly, z + 2.34, 1.74, 1.68, 0.12, light)
block('Cabin rear glass', lx - 0.838, ly, z + 1.25, 0.028, 1.59, 2.1, glass)
for y in (ly - 0.82, ly + 0.82):
    block('Cabin side glass', lx, y, z + 1.25, 1.71, 0.028, 2.1, glass)
    for x in (lx - 0.85, lx + 0.85):
        tube('Cabin champagne rail', (x, y, z + 0.19), (x, y, z + 2.29), 0.032, metal)

# Keep geometry grouped by elevation and material to keep draw calls low.
depsgraph = bpy.context.evaluated_depsgraph_get()
groups = {}
for obj in list(bpy.context.scene.objects):
    material_name = obj.data.materials[0].name
    zone = 'Wing' if obj in wing_objects else 'Court' if obj in set_before_cabin else 'CourtCabin'
    center_z = sum((obj.matrix_world @ Vector(v)).z for v in obj.bound_box) / 8
    floor = min(plan['levels'], key=lambda level: abs(center_z - level['z'] - 1.8))['name']
    baked = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph), depsgraph=depsgraph)
    baked.transform(obj.matrix_world)
    part = bpy.data.objects.new(material_name, baked)
    bpy.context.collection.objects.link(part)
    groups.setdefault((zone, floor, material_name), []).append(part)
    bpy.data.objects.remove(obj, do_unlink=True)
for (zone, floor, material_name), parts in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    parts[0].name = f'{zone} - {floor} - {material_name}'

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.export_scene.gltf(filepath=str(root / 'showcase.glb'), export_format='GLB',
                         export_draco_mesh_compression_enable=False)


def round_values(values):
    return [round(value, 4) for value in values]


def merge_current_floor(floor_number, objects):
    """Bake modifiers and collapse a floor to one mesh per material."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    groups = {}
    collection = bpy.data.collections.new(f'Walk-in interiors - floor {floor_number}')
    bpy.context.scene.collection.children.link(collection)
    for obj in objects:
        if obj.type != 'MESH':
            continue
        material_name = obj.data.materials[0].name
        baked = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph), depsgraph=depsgraph)
        baked.transform(obj.matrix_world)
        part = bpy.data.objects.new(material_name, baked)
        collection.objects.link(part)
        groups.setdefault(material_name, []).append(part)
        bpy.data.objects.remove(obj, do_unlink=True)
    for material_name, parts in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for part in parts:
            part.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        if len(parts) > 1:
            bpy.ops.object.join()
        parts[0].name = f'Court floor {floor_number} - {material_name}'
    return collection


def build_shop_interior(angle, slot, shop, z):
    """Build a deep, open-threshold shop and return its collision/anchor contract."""
    shop_id, label, kind, _color = shop[:4]
    accent = retail_accents[shop_id]
    primary, secondary, surface = retail_palettes.get(kind, (plaster, oak, stone))
    t0, t1 = shop_width(slot)
    center = (t0 + t1) / 2
    width = t1 - t0
    door_half = min(.96, width * .28)
    door0, door1 = center - door_half, center + door_half
    front, back = 11.72, 18.05
    room_mid, room_depth = (front + back) / 2, back - front

    # Architectural shell: stone threshold, warm floor, rear feature wall and framed ceiling.
    retail_block(angle, 'Retail threshold', 11.90, center, z + .055, width - .06, .43, .11, stone, .018)
    retail_block(angle, 'Retail floor', room_mid, center, z + .075, width - .10, room_depth, .15, surface, .025)
    retail_block(angle, 'Retail ceiling', room_mid + .07, center, z + 4.19,
                 width - .12, room_depth - .07, .22, plaster, .024)
    for radial in (13.38, 15.10, 16.82):
        retail_block(angle, 'Ceiling bronze lighting track', radial, center, z + 4.04,
                     width - .62, .13, .09, champagne, .025)
        retail_block(angle, 'Ceiling lighting diffuser', radial, center, z + 3.98,
                     width * .58, .053, .035, light, .009)
    retail_block(angle, 'Retail rear wall', back - .06, center, z + 2.16, width, .16, 4.32, primary, .025)
    retail_block(angle, 'Retail rear feature', back - .19, center, z + 2.08, width - .50, .06, 3.58, accent, .055)
    for side in (t0, t1):
        retail_block(angle, 'Retail side wall', room_mid + .12, side, z + 2.13,
                     .14, room_depth - .20, 4.26, primary, .018)
        retail_block(angle, 'Retail side ceiling cove', room_mid + .15, side - math.copysign(.15, side - center),
                     z + 4.05, .18, room_depth - .42, .15, champagne, .025)
        retail_block(angle, 'Retail side light', room_mid + .15, side - math.copysign(.25, side - center),
                     z + 3.94, .045, room_depth - .70, .045, light, .008)
    retail_block(angle, 'Retail rear crown', back - .30, center, z + 4.05, width - .30, .24, .18, champagne, .03)
    retail_block(angle, 'Retail rear crown light', back - .43, center, z + 3.91, width - .56, .04, .045, light, .008)

    # A procession of inlaid floor strips makes the small rooms read as real interiors.
    for offset in (-1.20, 0.0, 1.20):
        if t0 + .18 < center + offset < t1 - .18:
            retail_block(angle, 'Retail floor inlay', room_mid, center + offset, z + .157,
                         .035, room_depth - .55, .018, champagne, 0)

    anchors = []

    # Twelve rear-wall products: six bays across two illuminated shelves.
    rear_margin = .43
    rear_span = max(.6, width - rear_margin * 2)
    rear_step = rear_span / 6
    for row, anchor_z in enumerate((z + 1.20, z + 2.16)):
        shelf_z = anchor_z - .42
        retail_block(angle, 'Rear merchandising shelf', back - .45, center, shelf_z,
                     width - .48, .48, .09, secondary, .018)
        retail_block(angle, 'Rear shelf light', back - .71, center, shelf_z + .055,
                     width - .66, .025, .026, light, 0)
        for col in range(6):
            t = t0 + rear_margin + rear_step * (col + .5)
            x, y, az = radial_point(angle, back - .602, t, anchor_z)
            retail_block(angle, 'Rear product plinth', back - .52, t, anchor_z,
                         min(.46, rear_step * .64), .09, .62, porcelain, 0)
            anchors.append({
                'position': round_values([x, y, az]),
                'angle': round(angle - math.pi / 2, 5),
                'width': round(min(.46, rear_step * .64), 4),
                'height': .62,
            })

    # Twelve side products: three radial bays, two tiers, on both walls.
    side_rs = (13.45, 15.15, 16.85)
    for side, yaw in ((t0 + .23, angle + math.pi), (t1 - .23, angle)):
        for row, anchor_z in enumerate((z + 1.20, z + 2.16)):
            for r in side_rs:
                inset = .065 if side < center else -.065
                x, y, az = radial_point(angle, r, side + inset, anchor_z)
                retail_block(angle, 'Side product plinth', r, side, anchor_z,
                             .09, .54, .62, porcelain, 0)
                anchors.append({
                    'position': round_values([x, y, az]),
                    'angle': round(yaw, 5),
                    'width': .46,
                    'height': .62,
                })
        for shelf_z in (z + .78, z + 1.74):
            retail_block(angle, 'Side merchandising shelf', 15.15, side, shelf_z,
                         .42, 4.70, .085, secondary, .015)
            retail_block(angle, 'Side shelf light', 15.15, side - math.copysign(.25, side - center), shelf_z + .05,
                         .025, 4.36, .025, light, 0)

    # Service counter is offset so the entrance and central aisle remain fully walkable.
    counter_offset = min(1.45, width / 2 - .72)
    counter_side = center + counter_offset if slot % 2 == 0 else center - counter_offset
    counter_sign = math.copysign(1, counter_side - center)
    counter_inner = counter_side - counter_sign * .90
    retail_block(angle, 'Retail service counter', 13.95, counter_side, z + .52,
                 .96, 1.10, .92, secondary, .065)
    retail_block(angle, 'Retail counter stone top', 13.95, counter_side, z + 1.005,
                 1.06, 1.20, .07, surface, .025)
    retail_block(angle, 'Retail counter accent', 13.37, counter_side, z + .55,
                 .78, .055, .52, accent, .025)
    # Freestanding central table gives depth without blocking the main doorway axis.
    island_t = center - math.copysign(.68, counter_side - center)
    retail_block(angle, 'Retail centre table', 15.38, island_t, z + .48,
                 .92, 1.30, .78, secondary, .055)
    retail_block(angle, 'Retail centre table top', 15.38, island_t, z + .90,
                 1.02, 1.40, .08, surface, .025)
    seat = None
    if shop_id in (104, 105, 106, 107, 108, 208, 308):
        seat_r = 16.49
        retail_block(angle, 'Dining stool base', seat_r, island_t, z + .06,
                     .42, .42, .10, champagne, .04)
        retail_block(angle, 'Dining stool support', seat_r, island_t, z + .24,
                     .13, .13, .37, champagne, .02)
        retail_block(angle, 'Dining stool upholstery', seat_r, island_t, z + .47,
                     .45, .43, .13, secondary, .05)
        sx, sy, _ = radial_point(angle, seat_r, island_t, z)
        seat = round_values([sx, sy, angle + math.pi, z])

    entry_x, entry_y, _ = radial_point(angle, 12.64, center, z)
    counter_x, counter_y, _ = radial_point(angle, 13.02, counter_inner, z)
    sign_x, sign_y, sign_z = radial_point(angle, 11.86, center, z + 3.18)

    solids = [
        [front, t0, 12.30, door0],
        [front, door1, 12.30, t1],
        [front, t0, back, t0 + .16],
        [front, t1 - .16, back, t1],
        [back - .34, t0, back, t1],
        [13.36, counter_side - .55, 14.54, counter_side + .55],
        [14.65, island_t - .51, 16.12, island_t + .51],
    ]
    if seat:
        solids.append([16.28, island_t - .22, 16.70, island_t + .22])
    # Keep rectangles ordered even for the alternating left-hand counter.
    solids = [[round(min(a, c), 4), round(min(b, d), 4),
               round(max(a, c), 4), round(max(b, d), 4)] for a, b, c, d in solids]

    return {
        'id': shop_id,
        'angle': round(angle, 6),
        'bounds': round_values([front, t0, back, t1]),
        'entry': round_values([entry_x, entry_y]),
        'door': round_values([front - .15, door0, 12.34, door1]),
        'counter': round_values([counter_x, counter_y]),
        **({'seat': seat} if seat else {}),
        'solids': solids,
        'anchors': anchors,
        'sign': {'position': round_values([sign_x, sign_y, sign_z]), 'width': round(width - .20, 4)},
    }


# Lazy-loaded walk-in interiors.  Keep these ordinary GLBs (no Draco) so every browser can load them.
interior_manifest = {'floors': []}
for level_index, (level, floor_shops) in enumerate(zip(plan['levels'], shops['levels'])):
    floor_number = 3 - level_index
    previous_objects = set(bpy.context.scene.objects)
    floor_contract = {'model': f'court-floor-{floor_number}.glb', 'shops': []}
    for slot, (angle, shop) in enumerate(zip(shops['angles'], floor_shops)):
        floor_contract['shops'].append(build_shop_interior(angle, slot, shop, level['z']))
    collection = merge_current_floor(floor_number, [obj for obj in bpy.context.scene.objects if obj not in previous_objects])
    bpy.ops.object.select_all(action='DESELECT')
    for obj in collection.objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(root / floor_contract['model']),
        export_format='GLB',
        use_selection=True,
        export_draco_mesh_compression_enable=False,
    )
    interior_manifest['floors'].append(floor_contract)

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(root / 'showcase.blend'))

(root / 'court-interiors.json').write_text(
    json.dumps(interior_manifest, ensure_ascii=False, indent=2), encoding='utf-8'
)
