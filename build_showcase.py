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
    arcs = [(opening, math.tau - opening)] if index else [
        (opening, math.pi / 2 - .18), (math.pi / 2 + .18, math.pi * 1.5 - .18), (math.pi * 1.5 + .18, math.tau - opening)
    ]
    for start, stop in arcs:
        curved_band('Stone lower wall', radius - 0.23, radius, z, z + 0.58, stone, start, stop, steps=36)
        curved_band('Backlit curtain wall', radius - 0.16, radius, z + 0.58, z + 4.35, daylight, start, stop, steps=36)
    curved_band('Upper bronze reveal', radius - 0.31, radius, z + 4.31, z + 4.50, metal, opening, math.tau - opening)
    if hole:
        curved_band('Layered limestone balcony', hole - 0.08, hole + 0.34, z - 0.44, z + 0.10, stone)
        curved_band('Concealed warm balcony light', hole - 0.03, hole + 0.14, z - 0.43, z - 0.37, light)
        curved_band('Clear curved balustrade', hole + 0.12, hole + 0.15, z + 0.12, z + 1.08, glass)
        curved_band('Bronze balcony cap', hole + 0.08, hole + 0.21, z + 1.07, z + 1.12, metal)
    for a in [math.tau * i / 24 for i in range(1, 24)]:
        if min(a, math.tau - a) < opening:
            continue
        if index == 0 and abs(math.cos(a)) < 0.18:
            continue
        x, y = cx + (radius - 0.28) * math.cos(a), cy + (radius - 0.28) * math.sin(a)
        tube('Curtain wall mullion', (x, y, z + 0.56), (x, y, z + 4.35), 0.038, metal)
    for angle, shop in zip(shops['angles'], shops['levels'][index]):
        # The arch is on the inside face of the circular curtain wall.
        nx, ny = math.cos(angle), math.sin(angle)
        tx, ty = -ny, nx
        x, y = cx + (radius - 0.6) * nx, cy + (radius - 0.6) * ny
        span, spring = 1.16, z + 2.63
        for side in (-1, 1):
            px, py = x + side * span * tx, y + side * span * ty
            tube('Arched gallery jamb', (px, py, z + 0.58), (px, py, spring), 0.115, plaster)
        for j in range(12):
            start, end = math.pi * j / 12, math.pi * (j + 1) / 12
            def arch_point(a):
                return x + span * math.cos(a) * tx, y + span * math.cos(a) * ty, spring + span * math.sin(a)
            tube('Arched gallery lintel', arch_point(start), arch_point(end), 0.112, plaster)
        curved_band('Green gallery apron', radius - 0.31, radius - 0.22, z + 0.08, z + 0.54,
                    olive, angle - 0.105, angle + 0.105, 8)
        _, label, kind, color, _ = shop
        def fixture(name, radial, offset, height, w, d, h, mat):
            part = block(name, cx + radial * nx + offset * tx, cy + radial * ny + offset * ty, z + height, w, d, h, mat, 0.009)
            part.rotation_euler.z = angle + math.pi / 2
        fixture('Retail backing', 12.03, 0, 1.46, 3.66, 0.17, 2.85, plaster)
        fixture('Retail timber canopy', 11.38, 0, 2.92, 3.77, 1.57, 0.17, oak)
        fixture('Retail warm recessed linear light', 10.87, 0, 2.798, 3.41, 0.055, 0.035, light)
        for side in (-1, 1):
            fixture('Retail side reveal', 11.33, side * 1.80, 1.48, 0.08, 1.49, 2.88, champagne)
        if kind == 'fashion':
            fixture('Apparel brass rail', 11.82, 0, 1.72, 3.37, 0.06, 0.06, champagne)
            for j in range(10):
                fixture('Pressed hanging garment', 11.80, (j - 4.5) * 0.30, 1.28, 0.23, 0.13, 0.65, fabric[j % len(fabric)])
                fixture('Fabric hem', 11.71, (j - 4.5) * 0.30, 1.01, 0.22, 0.02, 0.058, fabric[(j + 1) % len(fabric)])
        elif kind in ('food', 'drink'):
            fixture('Food service counter', 11.54, 0, 0.57, 3.45, 0.69, 1.14, porcelain)
            fixture('Food counter limestone top', 11.54, 0, 1.15, 3.53, 0.72, 0.10, stone)
            for j in range(9):
                fixture('Food take-away packaging', 11.58, (j - 4) * 0.31, 1.31, 0.24, 0.22, 0.24, fabric[j % len(fabric)])
        else:
            for shelf_height in (0.82, 1.32, 1.82):
                fixture('Lit timber shelf', 11.80, 0, shelf_height, 3.47, 0.43, 0.055, oak)
                fixture('Integrated shelf light', 11.58, 0, shelf_height - 0.049, 3.36, 0.034, 0.023, light)
                for j in range(10):
                    fixture('Merchandise in shelf', 11.79, (j - 4.5) * 0.31, shelf_height + 0.146,
                            0.22, 0.19, 0.24 if kind == 'books' else 0.17, fabric[(j + int(shelf_height * 10)) % len(fabric)])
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

before_annex = set(bpy.context.scene.objects)
book_plan = plan['bookPlan']
for annex in plan['bookAnnexes']:
    side = annex['side']
    near, far, half = book_plan['near'], book_plan['far'], book_plan['halfWidth']
    middle = cy + side * (near + far) / 2
    accent = market_colors[3] if side > 0 else market_colors[1]
    block('Book annex floor', cx, middle, -0.14, 2 * half, far - near, 0.28, terrazzo)
    block('Book annex bridge', cx, cy + side * (near - 0.77), -0.13, 2 * book_plan['doorHalf'], 1.7, 0.26, terrazzo)
    block('Book annex ceiling', cx, middle, 4.20, 2 * half, far - near, 0.17, plaster)
    block('Book annex feature wall', cx, cy + side * far, 2.10, 2 * half, 0.22, 4.2, accent)
    for dx in (-half, half):
        block('Book annex side wall', cx + dx, middle, 2.10, 0.22, far - near, 4.2, porcelain)
    for dx in (-7, 7):
        block('Book annex entrance return', cx + dx, cy + side * near, 2.10, 10, 0.20, 4.2, accent)
    block('Book annex entrance lintel', cx, cy + side * near, 3.55, 4.5, 0.34, 0.39, oak)
    for dx in (-9.4, -4.6, 0, 4.6, 9.4):
        block('Book annex long ceiling light', cx + dx, middle, 4.07, 0.13, far - near - 1.1, 0.068, light)
    for distance in book_plan['rows']:
        y = cy + side * (near + distance)
        for dx in book_plan['cases']:
            x = cx + dx
            block('Bookcase recessed plinth', x, y, 0.105, book_plan['shelfWidth'], 0.62, 0.21, accent)
            block('Bookcase backboard', x, y + side * 0.23, 1.52, book_plan['shelfWidth'], 0.05, 2.73, oak)
            for div in range(7):
                block('Bookcase timber upright', x - book_plan['shelfWidth'] / 2 + div * 1.4, y, 1.52, 0.045, 0.56, 2.73, oak)
            for shelf in range(7):
                height = 0.24 + shelf * 0.36
                block('Bookcase lit shelf', x, y, height, book_plan['shelfWidth'], 0.55, 0.038, porcelain)
                block('Bookcase warm LED channel', x, y - side * 0.238, height - 0.029,
                      book_plan['shelfWidth'] - 0.05, 0.025, 0.015, light)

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
    zone = 'Wing' if obj in wing_objects else 'Court' if obj in before_annex else 'Annex' if obj in set_before_cabin else 'CourtCabin'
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
bpy.ops.wm.save_as_mainfile(filepath=str(root / 'showcase.blend'))
bpy.ops.export_scene.gltf(filepath=str(root / 'showcase.glb'), export_format='GLB',
                         export_draco_mesh_compression_enable=True,
                         export_draco_mesh_compression_level=6)
