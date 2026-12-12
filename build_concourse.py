from pathlib import Path
root=Path(__file__).resolve().parent
exec((root/'build_atrium.py').read_text('utf8').split('for level,z0 in enumerate')[0])
exec((root/'gallery.py').read_text('utf8'))
def export(name,objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',export_apply=True,export_yup=True,use_selection=True)
export('gallery',set(scene.objects)-set.union(*interiors.values()))
for n,objects in interiors.items():export('gallery-'+str(n),objects)
bpy.ops.object.select_all(action='DESELECT')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'concourse.blend'),compress=True)
