import bpy, sys, os, glob
src, out = sys.argv[sys.argv.index('--')+1:][:2]
tex = os.path.join(src, 'Texture', 'Color.png')
keep = ['Classic Car_9','Hatchback Car_15','N Van_10','N_Muscle Car_10','Pick Up_11','Police Car N_4','Sport Car_39']
for name in keep:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(src, name + '.fbx'))
    img = bpy.data.images.load(tex, check_existing=True)
    for m in bpy.data.materials:
        m.use_nodes = True
        nt = m.node_tree
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if bsdf is None: continue
        texs=[n for n in nt.nodes if n.type=='TEX_IMAGE']
        for t in texs: t.image = img
        if not texs:
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
            nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
        print('MAT', m.name, len(texs), bsdf.inputs['Base Color'].is_linked)
    objs=[o for o in bpy.data.objects if o.type=='MESH']
    import mathutils
    lo=[1e9]*3; hi=[-1e9]*3
    for o in objs:
        for v in o.bound_box:
            w=o.matrix_world @ mathutils.Vector(v)
            for k in range(3): lo[k]=min(lo[k],w[k]); hi[k]=max(hi[k],w[k])
    print('BOUNDS', name, [round(x,3) for x in lo], [round(x,3) for x in hi], 'meshes', len(objs), 'tris', sum(len(o.data.polygons) for o in objs))
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, name.replace(' ','_') + '.glb'), export_format='GLB')
