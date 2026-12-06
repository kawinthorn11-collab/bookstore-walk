"""Export the player showcase from Blender to its in-game position."""
import bpy
import math
from random import Random
from pathlib import Path

root = Path(__file__).resolve().parent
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


def surface_pattern(mat, name, color, grain=False):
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
            tone = 1 + detail + rng.uniform(-0.055, 0.055)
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


def block(name, x, y, z, w, d, h, mat, bevel=0.012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x - 4, y - 7.3, z))
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = (w, d, h)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    chamfer = obj.modifiers.new('Machined edges', 'BEVEL')
    chamfer.width = bevel
    chamfer.segments = 3
    obj.modifiers.new('Flat panel normals', 'WEIGHTED_NORMAL')


block('Recessed kickplate', 0, 0, 0.05, 2.54, 0.61, 0.1, metal)
block('Oak cabinet', 0, 0, 0.41, 2.69, 0.71, 0.64, oak)
block('Stone top', 0, 0, 0.77, 2.77, 0.76, 0.075, stone)
block('Felt backing', 0, -0.34, 1.27, 2.68, 0.045, 0.95, felt)
block('Canopy', 0, -0.16, 1.76, 2.77, 0.46, 0.08, oak)
block('LED diffuser', 0, 0.025, 1.708, 2.57, 0.022, 0.012, light, 0.005)
for x in (-1.355, 1.355):
    block('Bronze post', x, -0.20, 1.25, 0.025, 0.025, 0.94, metal, 0.005)
for x in (-0.9, 0, 0.9):
    block('Raised display pad', x, 0.025, 0.826, 0.67, 0.5, 0.035, felt)
    for i in range(7):
        block('Fluted drawer', x + (i - 3) * 0.12, 0.354, 0.43, 0.075, 0.019, 0.53, oak, 0.008)

bpy.ops.wm.save_as_mainfile(filepath=str(root / 'showcase.blend'))
bpy.ops.export_scene.gltf(filepath=str(root / 'showcase.glb'), export_format='GLB')
