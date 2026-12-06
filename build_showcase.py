"""Export the player showcase from Blender to its in-game position."""
import bpy
import json
import math
from random import Random
from pathlib import Path

root = Path(__file__).resolve().parent
plan = json.loads((root / 'west-wing.json').read_text(encoding='utf-8'))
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
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = (w, d, h)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if name == 'Structural floor':
        uvs = obj.data.uv_layers.active.data
        for loop in obj.data.loops:
            p = obj.data.vertices[loop.vertex_index].co
            uvs[loop.index].uv = (p.x / 2, p.y / 2)
    obj.data.materials.append(mat)
    chamfer = obj.modifiers.new('Machined edges', 'BEVEL')
    chamfer.width = bevel
    chamfer.segments = 3
    obj.modifiers.new('Flat panel normals', 'WEIGHTED_NORMAL')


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
    block('Window base', west + 0.10, center_y, z + 0.50, 0.22, depth - 0.2, 1, stone)
    block('Window header', west + 0.10, center_y, z + 4.05, 0.22, depth - 0.2, 0.5, stone)
    pane = (depth - 0.2) / 5
    for i in range(5):
        y = south + 0.1 + pane * (i + 0.5)
        block('Backlit facade panel', west + 0.05, y, z + 2.38, 0.13, pane - 0.06, 2.9, daylight)
        block('Facade mullion', west + 0.20, y + pane / 2, z + 2.38, 0.13, 0.06, 2.98, metal)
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

for bay in plan['bays']:
    x, y, face = bay['x'], bay['y'], bay['face']
    block('Stall back wall', x, y - face * 0.95, 1.62, 5.52, 0.16, 3.24, felt)
    block('Stall canopy', x, y - face * 0.15, 3.24, 5.55, 2.16, 0.19, oak)
    block('Stall LED', x, y + face * 0.69, 3.116, 5.0, 0.09, 0.06, light)
    for dx in (-2.68, 2.68):
        block('Stall pier', x + dx, y + face * 0.85, 1.61, 0.14, 0.16, 3.22, metal)
    for dx in (-1.65, 0, 1.65):
        block('Display island base', x + dx, y, 0.41, 1.40, 0.84, 0.82, oak)
        block('Display island top', x + dx, y, 0.85, 1.49, 0.93, 0.08, stone)
        block('Display mat', x + dx, y, 0.91, 1.12, 0.63, 0.04, felt)

# Keep geometry grouped by elevation and material to keep draw calls low.
depsgraph = bpy.context.evaluated_depsgraph_get()
groups = {}
for obj in list(bpy.context.scene.objects):
    material_name = obj.data.materials[0].name
    floor = min(plan['levels'], key=lambda level: abs(obj.location.z - level['z'] - 1.8))['name']
    baked = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph), depsgraph=depsgraph)
    baked.transform(obj.matrix_world)
    part = bpy.data.objects.new(material_name, baked)
    bpy.context.collection.objects.link(part)
    groups.setdefault((floor, material_name), []).append(part)
    bpy.data.objects.remove(obj, do_unlink=True)
for (floor, material_name), parts in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    parts[0].name = f'{floor} - {material_name}'

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root / 'showcase.blend'))
bpy.ops.export_scene.gltf(filepath=str(root / 'showcase.glb'), export_format='GLB')
