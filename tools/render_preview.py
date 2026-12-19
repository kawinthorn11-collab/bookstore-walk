"""Render a quick studio preview of a character GLB.
Usage: blender -b --factory-startup --python tools/render_preview.py -- <glb> <out.png> [turn_deg] [view]
"""
import bpy, sys, math, os
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
src = os.path.abspath(argv[0]); out = os.path.abspath(argv[1])
turn = math.radians(float(argv[2]) if len(argv) > 2 else 0)
view = argv[3] if len(argv) > 3 else 'full'

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)

# gather bounds
for _o in bpy.context.scene.objects:
    if _o.name.startswith('Icosphere'): _o.hide_render = True   # glTF importer bone-shape helper
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.name.startswith('Icosphere')]
mn = Vector((1e9, 1e9, 1e9)); mx = Vector((-1e9, -1e9, -1e9))
from mathutils import Vector as _V
for o in objs:
    mw = o.matrix_world
    for v in o.data.vertices:
        w = mw @ v.co
        mn = _V(map(min, mn, w)); mx = _V(map(max, mx, w))
print('BOUNDS', tuple(round(v, 3) for v in mn), tuple(round(v, 3) for v in mx))
h = mx.z - mn.z
cz = (mn.z + mx.z) / 2

# world + lights
world = bpy.data.worlds.new('W'); bpy.context.scene.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.05, 0.055, 0.065, 1); bg.inputs[1].default_value = 0.55

def area(name, loc, energy, size, color=(1, 1, 1)):
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.size = size; ld.color = color
    lo = bpy.data.objects.new(name, ld); bpy.context.collection.objects.link(lo)
    lo.location = loc
    d = Vector((0, 0, cz)) - Vector(loc)
    lo.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return lo

area('Key', (1.6, -2.6, cz + 1.2), 420, 1.6, (1.0, 0.93, 0.84))
area('Fill', (-2.2, -1.8, cz + 0.3), 160, 2.2, (0.78, 0.86, 1.0))
area('Rim', (0.6, 2.4, cz + 1.4), 380, 1.4, (1.0, 0.88, 0.74))

# seamless floor
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, mn.z))
floor = bpy.context.object
fm = bpy.data.materials.new('floor'); fm.use_nodes = True
fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.12, 0.11, 0.10, 1)
fm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.6
floor.data.materials.append(fm)

cam_d = bpy.data.cameras.new('Cam'); cam_d.lens = 62 if view == 'full' else 80
cam = bpy.data.objects.new('Cam', cam_d); bpy.context.collection.objects.link(cam)
bpy.context.scene.camera = cam
if view == 'face':
    target = Vector((0, 0, mx.z - 0.14)); dist = 0.85; elev = 0.02
else:
    target = Vector((0, 0, cz + 0.02)); dist = h * 2.25; elev = 0.10
ang = turn - math.radians(18)
cam.location = (target.x + dist * math.sin(ang), target.y - dist * math.cos(ang), target.z + elev * dist)
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()

sc = bpy.context.scene
try:
    sc.render.engine = next(e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items if 'EEVEE' in e.identifier)
except Exception:
    sc.render.engine = 'BLENDER_EEVEE_NEXT'
sc.render.resolution_x = 900 if view == 'full' else 900
sc.render.resolution_y = 1200 if view == 'full' else 900
sc.render.filepath = out
sc.render.image_settings.file_format = 'PNG'
try: sc.eevee.taa_render_samples = 32
except Exception: pass
try: sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass
bpy.ops.render.render(write_still=True)
print('WROTE', out)
