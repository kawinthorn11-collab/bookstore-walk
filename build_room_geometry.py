"""Consolidate the original Blender mall export for browser startup.

Run with Blender from the repository root. The original room.glb stays the source.
"""
import json
from pathlib import Path

import bpy


root = Path(__file__).resolve().parent
wing = json.loads((root / 'west-wing.json').read_text(encoding='utf-8'))
bookstores = json.loads((root / 'bookstore-extension.json').read_text(encoding='utf-8'))
portal = {name.replace('.', '') for level in wing['levels'] for name in level['walls']}
book_walls = {shop['wall'].replace('.', ''): shop['wall'] for shop in bookstores['shops']}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root / 'room.glb'))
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
