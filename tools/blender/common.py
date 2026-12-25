"""Shared helpers for the asset scripts. Forward is -Y in Blender, which becomes +Z in glTF."""
import bpy, bmesh, math, os
import numpy as np
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets')

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, color=(.8, .8, .8), rough=.4, metal=0., emit=0., coat=0.):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = (*color, 1); b.inputs['Emission Strength'].default_value = emit
    m.diffuse_color = (*color, 1)
    return m

def hexc(h):
    h = h.lstrip('#'); f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))

def obj(name, verts, faces, material, smooth=40):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in verts], [], faces); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(material); fix(o, smooth); return o

def fix(o, smooth=40):
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data); bm.free(); shade(o, smooth)

def shade(o, angle=40):
    me = o.data
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if angle < 180: me.set_sharp_from_angle(angle=math.radians(angle))
    me.update()

def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data = me; me.transform(o.matrix_world); o.matrix_world = Matrix(); return o

def rbox(c, s, m, r=.04, seg=2, rot=(0, 0, 0), name='box', taper=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
        if taper and v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
    r = min(r, min(s) * .49)
    if r > 0: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=r, segments=seg, profile=.5, affect='EDGES')
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    me.transform(Matrix.Translation(c) @ (Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')))
    shade(o, 35); return o

def lathe(profile, m, seg=32, c=(0, 0, 0), axis='Z', name='lathe', smooth=40, scale=(1, 1, 1), cap=True):
    """profile: [(radius, height)...], revolved around `axis`."""
    V, F = [], []; n = len(profile)
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for r, h in profile: V.append((r * math.cos(a), r * math.sin(a), h))
    for i in range(seg):
        for j in range(n - 1):
            a, b = i * n + j, ((i + 1) % seg) * n + j
            F.append((a, b, b + 1, a + 1))
    if cap and profile[0][0] > 1e-6: F.append(tuple(i * n for i in range(seg))[::-1])
    if cap and profile[-1][0] > 1e-6: F.append(tuple(i * n + n - 1 for i in range(seg)))
    R = {'Z': Matrix(), 'X': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'Y': Matrix.Rotation(-math.pi / 2, 4, 'X')}[axis]
    M = Matrix.Translation(c) @ Matrix.Diagonal((*scale, 1)) @ R
    return obj(name, [M @ Vector(v) for v in V], F, m, smooth)

def tube(points, r, m, seg=10, closed=False, name='tube'):
    P = [Vector(p) for p in points]; n = len(P); V, F = [], []
    rr = r if hasattr(r, '__len__') else [r] * n
    up = Vector((0, 0, 1))
    for i, p in enumerate(P):
        t = ((P[(i + 1) % n] - P[i - 1]) if closed else (P[min(i + 1, n - 1)] - P[max(i - 1, 0)])).normalized()
        s = t.cross(up); s = s.normalized() if s.length > 1e-3 else Vector((1, 0, 0)); u = s.cross(t)
        for k in range(seg): a = 2 * math.pi * k / seg; V.append(p + (s * math.cos(a) + u * math.sin(a)) * rr[i])
    for i in range(n if closed else n - 1):
        for k in range(seg): a, b = i * seg, ((i + 1) % n) * seg; F.append((a + k, a + (k + 1) % seg, b + (k + 1) % seg, b + k))
    if not closed: F += [tuple(range(seg))[::-1], tuple(range((n - 1) * seg, n * seg))]
    return obj(name, V, F, m, 50)

def sphere(c, s, m, seg=20, ring=12, name='sph'):
    return lathe([(math.sin(math.pi * i / ring), -math.cos(math.pi * i / ring)) for i in range(ring + 1)], m, seg, c, 'Z', name, 180, s)

def text(s, size, depth, m, M, name='text', bevel=0):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth; cu.bevel_depth = bevel; cu.resolution_u = 3
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o); o.matrix_world = M; bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(M)
    bpy.data.objects.remove(o); me.materials.clear(); me.materials.append(m)
    q = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(q); return q

def cut(o, cutter):
    b = o.modifiers.new('b', 'BOOLEAN'); b.object = cutter; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'
    bpy.context.view_layer.update(); apply(o); bpy.data.objects.remove(cutter); return o

def join(objs, name):
    """Joins objects into one mesh object, keeping material slots merged by name."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name; return o

def by_material(objs, prefix, parent=None):
    g = {}
    for o in objs: g.setdefault(o.data.materials[0].name, []).append(o)
    out = []
    for k, v in g.items():
        o = join(v, f'{prefix}{k}'); o.parent = parent; out.append(o)
    return out

def empty(name):
    o = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(o); return o

def export(path, roots=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if roots:
        bpy.ops.object.select_all(action='DESELECT')
        for r in roots:
            for o in (r, *r.children_recursive): o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, use_selection=bool(roots), export_format='GLB', export_yup=True, export_apply=True, export_texcoords=False, export_animations=False)
    print('EXPORT', path, os.path.getsize(path) // 1024, 'KB')

def preview(path, cam, target, size=(1200, 700), lens=50, samples=48):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'CUDA'; p.get_devices()
        for d in p.devices: d.use = True
        sc.cycles.device = 'GPU'
    except Exception as e: print(e)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    nt = w.node_tree; e = nt.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(os.path.join(OUT, 'hdri', 'playroom.hdr'))
    bg = next(n for n in nt.nodes if n.type == 'BACKGROUND'); nt.links.new(e.outputs[0], bg.inputs[0])
    c = bpy.data.cameras.new('c'); c.lens = lens; co = bpy.data.objects.new('c', c); sc.collection.objects.link(co)
    co.location = cam; co.rotation_euler = (Vector(target) - Vector(cam)).to_track_quat('-Z', 'Y').to_euler(); sc.camera = co
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 2.5; l.angle = .1; lo = bpy.data.objects.new('s', l); lo.rotation_euler = (.6, .4, 0); sc.collection.objects.link(lo)
    sc.render.resolution_x, sc.render.resolution_y = size; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
