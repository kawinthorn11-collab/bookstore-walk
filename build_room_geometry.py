"""Consolidate the original Blender mall export for browser startup.

Run with Blender from the repository root. The original room.glb stays the source.
"""
import json
from pathlib import Path

import bpy


root = Path(__file__).resolve().parent
layout = json.loads((root / 'layout.json').read_text(encoding='utf-8'))
wing = json.loads((root / 'west-wing.json').read_text(encoding='utf-8'))
bookstores = json.loads((root / 'bookstore-extension.json').read_text(encoding='utf-8'))
portal = {name.replace('.', '') for level in wing['levels'] for name in level['walls']}
book_walls = {shop['wall'].replace('.', ''): shop['wall'] for shop in bookstores['shops']}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root / 'room.glb'))


def material(name, color, roughness, glow=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    if glow:
        shader.inputs['Emission Color'].default_value = (*color, 1)
        shader.inputs['Emission Strength'].default_value = glow
    return mat


# The dark units in the reference are concentrated by department. Match their
# positions to the existing fixtures so book placement and aisle widths stay aligned.
navy = material('Navy shelf enamel', (.024, .035, .059), .48)
selected = {
    (round(f['x'], 3), round(f['y'], 3), round(f.get('z0', 0), 3), f['t'])
    for f in layout['fixtures']
    if f['zone'] in {'business', 'languages', 'japanese', 'gifts'}
    and f['t'] in {'gondola', 'endcap'} and f['y'] >= 0
}
matched = set()
for obj in bpy.context.scene.objects:
    if obj.type != 'MESH':
        continue
    name = obj.name.partition('.')[0]
    kind = 'endcap' if name == 'EndCap' else 'gondola' if name.startswith('G') and name[1:2].isdigit() else None
    key = (*[round(v, 3) for v in obj.matrix_world.translation], kind)
    if key not in selected:
        continue
    matched.add(key)
    for slot in obj.material_slots:
        if slot.material and slot.material.name in {'american_walnut_veneer', 'dark_wood', 'rail_grey'}:
            slot.link = 'OBJECT'
            slot.material = navy
if matched != selected:
    raise RuntimeError(f'Could not locate {len(selected - matched)} shelf fixtures')

trim = material('Cove ceiling plaster', (.65, .57, .46), .83)
light = material('Book hall cove diffuser', (1, .77, .50), .43, 2.4)
for hall in layout['halls']:
    if hall['name'] not in {'books', 'hallC'}:
        continue
    for edge, direction in ((hall['x0'], 1), (hall['x1'], -1)):
        for pos, width, drop, depth, mat in (
            (.24, .48, .22, .12, trim), (.40, .14, .157, .012, light),
        ):
            bpy.ops.mesh.primitive_cube_add(size=1, location=(
                edge + pos * direction, (hall['y0'] + hall['y1']) / 2, hall['H'] - drop))
            obj = bpy.context.object
            obj.name = 'Book hall ceiling cove'
            obj.dimensions = (width, hall['y1'] - hall['y0'] - .5, depth)
            obj.data.materials.append(mat)

groups = {}
for mesh in bpy.context.scene.objects:
    if mesh.type != 'MESH':
        continue
    name = mesh.name.replace('.', '')
    group = book_walls.get(name, 'BakedWestPortal' if name in portal else 'BakedRoom')
    groups.setdefault(group, []).append(mesh)

if set(groups) != {'BakedRoom', 'BakedWestPortal', *book_walls.values()}:
    raise RuntimeError(f'Expected the room and all portal roles, found {list(groups)}')

for group, members in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for mesh in members:
        mesh.select_set(True)
    bpy.context.view_layer.objects.active = members[0]
    if len(members) > 1:
        bpy.ops.object.join()
    bpy.context.object.name = group

bpy.ops.export_scene.gltf(filepath=str(root / 'room-baked.glb'), export_format='GLB',
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                          export_lights=False, export_cameras=False)
