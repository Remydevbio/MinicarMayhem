"""Builds the things that reach onto the road. blender -b -P tools/blender/live.py [-- preview]"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
reset(); random.seed(7)
C = {k: mat('p_' + k, hexc(v), .35, coat=.6) for k, v in dict(red='#e0322b', orange='#f08a2c', dorange='#c9601a', cream='#fff0d8', pink='#ff8fae', black='#17181c', white='#f4f1ea', teal='#2fb7b0', crab='#ff4a2e', shell='#c92a18').items()}
FUR = mat('fur', hexc('#f29a3c'), .8); FUR2 = mat('fur2', hexc('#c9661c'), .8); BELLY = mat('belly', hexc('#fff0d8'), .8); STEEL = mat('steel', (.75, .76, .78), .2, 1.); SNOW = mat('snow', hexc('#eef4fb'), .75); LEAD = mat('lead', (.03, .03, .035), .6); ROCK = mat('rock', hexc('#4a3a3a'), .95); MOON = mat('moonrock', hexc('#83838c'), .95)
GLOW = {k: mat('glow_' + k, hexc(v), .4, emit=4) for k, v in dict(pink='#ff2d95', cyan='#19e3ff', lime='#a6ff2e', lava='#ff5a14', eye='#d8ff5a').items()}
D = {}; T = lambda *a: Matrix.Translation(a)
Rx = lambda a: Matrix.Rotation(a, 4, 'X'); Ry = lambda a: Matrix.Rotation(a, 4, 'Y'); Rz = lambda a: Matrix.Rotation(a, 4, 'Z')
def xf(objs, M):
    for o in objs: o.data.transform(M)
    return objs
# The cat sits facing -Y (its face looks at the road). Head and arm are separate so that they can move; the arm is a unit reach along -Y.
def stripe(cz, rx, ry, a0, a1, z, r=.5): return tube([(rx * math.sin(a), -ry * math.cos(a), cz + z * math.cos(a * 2)) for a in np.linspace(a0, a1, 9)], [r * (.35 + .65 * math.sin(math.pi * i / 8)) for i in range(9)], FUR2, 8)
D['catbody'] = [sphere((0, 1, 9.5), (8, 7.6, 10.5), FUR, 36, 24), sphere((0, 0, 17), (6.2, 5.6, 7), FUR, 32, 20), sphere((0, -3.6, 12), (4.4, 4.4, 8), BELLY, 28, 18), sphere((-6, -1, 4), (4, 6.4, 4), FUR, 24, 16), sphere((6, -1, 4), (4, 6.4, 4), FUR, 24, 16), sphere((-5.4, -7, 1.7), (2.4, 3.3, 1.8), BELLY, 20, 14), sphere((5.4, -7, 1.7), (2.4, 3.3, 1.8), BELLY, 20, 14), sphere((3.8, -5.6, 9), (2.1, 2.3, 8), FUR, 20, 14), sphere((3.8, -6.8, 1.6), (2.4, 2.9, 1.7), BELLY, 20, 14)]
D['catbody'] += [tube([(3, 7, 2), (9, 9, 2), (13.5, 5, 2.4), (14, -1, 4), (12.6, -3.6, 7)], [1.7, 1.7, 1.6, 1.5, 1.1], FUR, 14), sphere((12.4, -3.9, 7.6), (1.5, 1.5, 1.8), BELLY, 16, 12)] + [stripe(z, 8.15 - i * .3, 7.7 - i * .3, a, a + 1.0, 0, .55) for i, z in enumerate((8, 11.4, 14.6)) for a in (1.25, -2.25)]
D['cathead'] = [sphere((0, 0, 0), (7.4, 6.4, 6), FUR, 40, 26), sphere((-2, -5.3, -2), (2.7, 1.9, 2), BELLY, 22, 14), sphere((2, -5.3, -2), (2.7, 1.9, 2), BELLY, 22, 14), sphere((0, -5, -3.6), (1.8, 1.4, 1.2), BELLY, 18, 12), sphere((0, -7, -1.0), (.95, .6, .65), C['pink'], 16, 10)]
for s in (-1, 1):
    D['cathead'] += [xf([lathe([(2.9, 0), (1.7, 2.6), (.25, 5.2), (0, 5.3)], FUR, 18, scale=(1, .55, 1))], T(s * 4.4, -.2, 4.1) @ Ry(s * .34))[0], xf([lathe([(1.9, 0), (1.1, 2.1), (0, 4)], C['pink'], 16, scale=(1, .4, 1))], T(s * 4.45, -.95, 4.4) @ Ry(s * .34))[0]]
    D['cathead'] += [sphere((s * 2.9, -5.1, 1.0), (1.75, 1.0, 1.9), GLOW['eye'], 24, 16), sphere((s * 2.85, -5.95, 1.0), (.6, .35, 1.5), C['black'], 16, 12), sphere((s * 2.4, -6.2, 1.9), (.32, .2, .4), C['white'], 10, 8)]
    D['cathead'] += [tube([(s * 3, -6.4, -1.8 + .5 * k), (s * 6.5, -7, -1.6 + 1.0 * k), (s * 9.6, -6.4, -2.0 + 1.5 * k)], [.13, .11, .04], C['white'], 6) for k in (-1, 0, 1)]
D['cathead'] += [tube([(x, -4.6 - .0 * x, 4.5), (x * 1.05, -2.4, 5.7), (x * 1.1, 0, 6.1)], [.25, .5, .25], FUR2, 8) for x in (-1.5, 0, 1.5)]
arm = [lathe([(1.0, 0), (1.35, .1), (1.3, .5), (1.2, .85), (0, .95)], FUR, 24, (0, 0, 0), 'Y', scale=(1, -1, 1), smooth=180)] + [lathe([(r + .03, y - .035), (r + .1, y), (r + .03, y + .035)], FUR2, 24, (0, 0, 0), 'Y', scale=(1, -1, 1), cap=False) for y, r in ((.25, 1.34), (.42, 1.31), (.59, 1.27))]
D['catarm'] = arm
D['catpaw'] = [sphere((0, 0, 0), (2.5, 2.7, 1.7), BELLY, 28, 18)] + [sphere((x, -2.0 + abs(x) * .22, -.1), (.95, 1.25, 1.0), BELLY, 18, 12) for x in (-1.75, -.6, .6, 1.75)] + [sphere((0, -.1, -1.35), (1.1, .9, .5), C['pink'], 18, 10)] + [sphere((x, -2.0 + abs(x) * .22, -.95), (.42, .5, .25), C['pink'], 12, 8) for x in (-1.75, -.6, .6, 1.75)]
# toaster
D['toaster'] = [rbox((0, 0, 8.4), (20, 12, 14), C['teal'], 3, 6), rbox((0, 0, 1), (18.6, 11, 2), C['black'], .6), rbox((0, 0, 2.4), (20.2, 12.2, .8), STEEL, .3), rbox((0, 0, 15.3), (15, 8.6, .5), STEEL, .2)] + [rbox((0, y, 15.5), (13, 2, .4), C['black'], .1) for y in (-2.1, 2.1)] + [rbox((10.2, 0, 8), (.5, 1, 8), C['black'], .2), rbox((11.2, 0, 11), (2.4, 3.6, 1.3), C['cream'], .5, 3), lathe([(0, .9), (1.6, .8), (1.8, 0)], C['cream'], 22, (-5, -6, 5.5), 'Y', scale=(1, -1, 1))] + [sphere((x, -6, 9.8), (1.5, .8, 1.7), C['white'], 18, 12) for x in (-2.6, 2.6)] + [sphere((x, -6.6, 9.8), (.7, .4, .9), C['black'], 14, 10) for x in (-2.4, 2.4)] + [tube([(2.4 * math.sin(a), -6.1, 6.9 - 1.3 * math.cos(a)) for a in np.linspace(-1.1, 1.1, 9)], .3, C['black'], 8)]
bread = lambda m, k: [rbox((0, 0, .5), (3.9 * k, 3.5 * k, .7 + .12 * (k < 1)), m, .3, 3)] + [lathe([(0, .5 - .35 - .06 * (k < 1)), (1.15 * k, .5 - .35 - .06 * (k < 1)), (1.15 * k, .85 + .06 * (k < 1)), (0, .85 + .06 * (k < 1))], m, 22, (s * .95 * k, -1.6 * k, 0)) for s in (-1, 1)] + [rbox((0, -1.9 * k, .5), (2.2 * k, 1.4 * k, .7 + .12 * (k < 1)), m, .1, 2)]
D['slice'] = bread(mat('crust', hexc('#8a4b1d'), .8), 1) + bread(mat('crumb', hexc('#e3ab63'), .85), .86) + [rbox((.2, .2, .98), (1.4, 1.2, .3), mat('butter', hexc('#ffe27a'), .3, coat=1), .12, 3, (0, 0, .3))]
# rollers, radius 1
def lump(r, m, seed, amp=.09):
    o = sphere((0, 0, 0), (r, r, r), m, 30, 20); rr = random.Random(seed); K = [(Vector((rr.uniform(-1, 1), rr.uniform(-1, 1), rr.uniform(-1, 1))).normalized(), rr.uniform(-amp, amp), rr.uniform(3, 9)) for _ in range(16)]
    for v in o.data.vertices: n = v.co.normalized(); v.co *= 1 + sum(a * math.exp(-f * (1 - n.dot(d)) * 2) for d, a, f in K)
    shade(o, 50); return o
D['snowball'] = [lump(1, SNOW, 3, .06)]
D['beachball'] = [sphere((0, 0, 0), (1, 1, 1), C['white'], 36, 24)] + [obj('g', [Vector((math.cos(a) * math.sin(b), math.sin(a) * math.sin(b), math.cos(b))) * 1.006 for b in np.linspace(.12, math.pi - .12, 14) for a in np.linspace(k * math.pi / 3, k * math.pi / 3 + math.pi / 6 * 1.0, 6)], [(j * 6 + i, j * 6 + i + 1, j * 6 + i + 7, j * 6 + i + 6) for j in range(13) for i in range(5)], m, 180) for k, m in enumerate((C['red'], C['teal'], C['orange'], C['red'], C['teal'], C['orange']))]
D['tyre'] = [lathe([(.52, -.3), (.8, -.33), (.95, -.24), (1, -.12), (1, .12), (.95, .24), (.8, .33), (.52, .3), (.48, 0), (.52, -.3)], LEAD, 40, axis='X', smooth=30, cap=False), lathe([(.8, -.335), (.86, -.31)], C['white'], 40, axis='X', cap=False), lathe([(.86, .31), (.8, .335)], C['white'], 40, axis='X', cap=False)] + [rbox((0, math.cos(a) * .99, math.sin(a) * .99), (.44, .07, .05), LEAD, .015, 1, (a, 0, 0)) for a in np.linspace(0, 2 * math.pi, 22, endpoint=False)]
D['fireball'] = [lump(.94, GLOW['lava'], 5, .05)] + [xf([sphere((0, 0, .86), (rr, rr * .8, .2), ROCK, 12, 8)], Rz(a) @ Rx(b))[0] for a, b, rr in ((0, .3, .4), (1, 1.2, .36), (2.2, 1.0, .42), (3.4, 1.4, .38), (4.6, .9, .4), (5.6, 1.7, .36), (.5, 2.2, .4), (2.6, 2.3, .38), (4.1, 2.5, .42))]
D['meteor'] = [lump(1, MOON, 9, .16)] + [xf([sphere((0, 0, .93), (.16, .16, .1), GLOW['cyan'], 10, 8)], Rz(a) @ Rx(b))[0] for a, b in ((0, .5), (1.4, 1.3), (2.9, .9), (4.2, 1.6), (5.3, 2.3))]
# crab, about 5 wide, facing -Y
D['crab'] = [sphere((0, 0, 1.5), (1.9, 1.35, .95), C['crab'], 28, 18), sphere((0, -.2, 1.15), (1.6, 1.2, .6), C['cream'], 24, 14)] + [sphere((x, y, 2.3), (.2, .2, .1), C['shell'], 10, 8) for x, y in ((-.7, .3), (.6, .4), (0, -.1))]
for s in (-1, 1):
    D['crab'] += [tube([(s * .55, -.95, 1.9), (s * .6, -1.1, 2.7)], .11, C['crab'], 8), sphere((s * .6, -1.12, 2.85), (.3, .3, .3), C['white'], 14, 10), sphere((s * .6, -1.36, 2.88), (.14, .1, .16), C['black'], 10, 8)]
    D['crab'] += [tube([(s * 1.4, .5 - .5 * k, 1.3), (s * 2.35, .7 - .6 * k, 1.75), (s * 2.9, .8 - .7 * k, .05)], [.2, .16, .07], C['shell'], 8) for k in range(3)]
    D['crab'] += [tube([(s * 1.5, -.7, 1.4), (s * 2.3, -1.4, 1.5), (s * 2.2, -1.9, 1.9)], [.24, .2, .24], C['crab'], 10), sphere((s * 2.15, -2.3, 2.3), (.62, .42, .72), C['crab'], 18, 12), rbox((s * 1.98, -2.62, 2.86), (.2, .3, .7), C['crab'], .08, 2, (.2, s * .3, 0)), rbox((s * 2.42, -2.6, 2.8), (.24, .3, .6), C['crab'], .08, 2, (.2, s * -.3, 0))]
# invader, voxels
px = ['..x.....x..', '...x...x...', '..xxxxxxx..', '.xx.xxx.xx.', 'xxxxxxxxxxx', 'x.xxxxxxx.x', 'x.x.....x.x', '...xx.xx...']
D['invader'] = [rbox(((i - 5) * .5, 0, 4.2 - j * .5), (.48, .9, .48), GLOW['lime'] if j < 6 else GLOW['cyan'], .03, 1) for j, r in enumerate(px) for i, q in enumerate(r) if q == 'x'] + [rbox((s * .75 * 1.0, 0, 2.7), (.48, .7, .48), C['black'], .03, 1) for s in (-1.33, 1.33)]

def merge(name, P):
    o = join(P, name); me = o.data; col = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER'); cols = {}
    for i, m in enumerate(me.materials):
        b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); c = b.inputs['Base Color'].default_value
        cols[i] = (c[0], c[1], c[2], .3 if b.inputs['Emission Strength'].default_value > 1.5 else .6 if b.inputs['Metallic'].default_value > .5 else .8 if b.inputs['Roughness'].default_value > .5 else 1.)
    for p in me.polygons:
        for l in p.loop_indices: col.data[l].color = cols[p.material_index]
    return o
if '--' in sys.argv:
    at = dict(catbody=(-14, 0, 0, 1), cathead=(-14, -1.5, 27, 1), catarm=(-20, -8, 14, 1), catpaw=(-19, -20, 12, 1), toaster=(14, 4, 0, 1), slice=(30, -14, 0, 2), snowball=(6, -18, 3, 3), beachball=(14, -18, 3, 3), tyre=(22, -18, 3, 3), fireball=(-2, -18, 3, 3), meteor=(30, 0, 3, 3), crab=(-6, -26, 0, 1.6), invader=(6, -28, 0, 1.6))
    for k, P in D.items(): o = join(P, k); x, y, z, s = at[k]; o.matrix_world = T(x, y, z) @ Matrix.Diagonal((s, (12 if k == 'catarm' else s), s, 1))
    rbox((0, 200, -1), (3000, 3000, 2), mat('gr', (.4, .42, .45), .6), 0); preview(os.path.join(ROOT, '.cache', 'live.png'), (6, -88, 40), (4, 0, 11), (1700, 1000), 52, 32)
else:
    one = mat('vcol', (1, 1, 1), .4); nt = one.node_tree; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); nt.links.new(vc.outputs[0], b.inputs['Base Color']); nt.links.new(vc.outputs[1], b.inputs['Alpha'])
    for k, P in D.items():
        o = merge(k, P); o.data.materials.clear(); o.data.materials.append(one)
        for p in o.data.polygons: p.material_index = 0
        print(k, sum(len(p.vertices) - 2 for p in o.data.polygons))
    export(os.path.join(OUT, 'models', 'live.glb'))
