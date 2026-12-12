from pathlib import Path
root=Path(__file__).resolve().parent
exec((root/'build_atrium.py').read_text('utf8').split('for level,z0 in enumerate')[0])
exec((root/'gallery.py').read_text('utf8').replace('walls.js','walls55.js'))
def export(name,objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',export_apply=True,export_yup=True,use_selection=True)
export('gallery-55',set(scene.objects)-set.union(*interiors.values()))
for n in (3,6):export('gallery-'+str(n)+'-55',interiors[n])
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'west55.blend'),compress=True)
