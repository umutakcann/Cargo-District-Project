import bpy, sys
src, out = sys.argv[sys.argv.index('--')+1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
keep = lambda n: (n.startswith('Garage_Menu_FL') or n.startswith('Garage_Doors_FL') or (n.startswith('Garage_Window_Vent') and 'Rotor' not in n))
drop=[o for o in bpy.data.objects if o.type=='MESH' and not keep(o.name)]
print('DROP', len(drop), 'KEEP', sum(1 for o in bpy.data.objects if o.type=='MESH')-len(drop))
for o in drop: bpy.data.objects.remove(o, do_unlink=True)
# dokusuz malzemelere görünür renk: kapılar/pencere çerçeveleri açık gri, metal koyu gri (FAB dönüşümü dokuları düşürmüş)
for m in bpy.data.materials:
    if not m.use_nodes: continue
    b=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
    if b is None or b.inputs['Base Color'].is_linked: continue
    c=tuple(b.inputs['Base Color'].default_value)
    if m.name=='Garage_Metal': b.inputs['Base Color'].default_value=(0.80,0.80,0.78,1)
    if m.name in ('Garage_Ceiling','Garage_Glow'): b.inputs['Base Color'].default_value=(0.10,0.11,0.12,1)
    if m.name=='Garage_Wall': b.inputs['Base Color'].default_value=(0.62,0.17,0.12,1)
    if m.name=='Buildings_1': b.inputs['Base Color'].default_value=(0.82,0.83,0.84,1)
    if m.name=='Garage_Wall_2': b.inputs['Base Color'].default_value=(0.86,0.83,0.76,1)
    if m.name in ('Garage_Concrete','Garage_Floor'): b.inputs['Base Color'].default_value=(0.70,0.70,0.68,1)
    print('MAT', m.name, [round(x,2) for x in b.inputs['Base Color'].default_value])
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB')
