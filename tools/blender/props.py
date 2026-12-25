"""Builds the oversized household props. 1 unit is one game unit (a car is 4.4 long). blender -b -P tools/blender/props.py [-- preview]"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
reset(); random.seed(4)
C = {k: mat('p_' + k, hexc(v), .35, coat=.6) for k, v in dict(red='#e0322b', blue='#1f6fe0', yellow='#ffc414', green='#35a83e', orange='#ff7a1a', purple='#7a3fd0', pink='#ff6fae', white='#f4f1ea', black='#17181c', cream='#ecd9b0', teal='#10a7a0').items()}
WOOD = mat('wood', hexc('#c98e4e'), .6); DARK = mat('darkwood', hexc('#6b3f22'), .6); LEAF = mat('leaf', hexc('#3f8f2e'), .6); STONE = mat('stone', hexc('#8d8a84'), .85); METAL = mat('steel', (.75, .76, .78), .2, 1.); PAPER = mat('paper', hexc('#f6f0e0'), .8)
SAND = mat('sandy', hexc('#d9b071'), .95); CLAY = mat('clay', hexc('#c0643a'), .8); LEAD = mat('lead', (.03, .03, .035), .5); GOLD = mat('gold', hexc('#ffb52e'), .25, 1.); ROCK = mat('moonrock', hexc('#83838c'), .95)
GLOW = {k: mat('glow_' + k, hexc(v), .4, emit=4) for k, v in dict(pink='#ff2d95', cyan='#19e3ff', lime='#a6ff2e', amber='#ffb020').items()}
D = {}
def add(name, P): D[name] = P
T = lambda *a: Matrix.Translation(a)
def xf(objs, M):
    for o in objs: o.data.transform(M)
    return objs
Rx = lambda a: Matrix.Rotation(a, 4, 'X'); Ry = lambda a: Matrix.Rotation(a, 4, 'Y'); Rz = lambda a: Matrix.Rotation(a, 4, 'Z')

# playroom
for i, (l, c) in enumerate(zip('ABCR', ('red', 'blue', 'yellow', 'green'))):
    P = [rbox((0, 0, 7), (14, 14, 14), WOOD, .7, 3)]
    for k in range(4): P += [text(l, 9.5, .25, C[c], Rz(k * math.pi / 2) @ T(0, -7, 7) @ Rx(math.pi / 2), bevel=.05)] + [rbox((0, 0, z), (0.1, 0.1, 0.1), C[c], 0) for z in (7,)]
    P.append(text(l, 9.5, .25, C[c], T(0, 0, 14), bevel=.05)); add('block' + l, P)
def pencil(c, L=62):
    P = [lathe([(2, 0), (2, L)], C[c], 6, axis='X', smooth=10), lathe([(2, L), (.75, L + 7)], WOOD, 12, axis='X'), lathe([(.75, L + 7), (0, L + 9.5)], LEAD, 12, axis='X'), lathe([(2.1, -4), (2.1, 0)], METAL, 16, axis='X'), lathe([(0, -9), (1.6, -8.8), (2, -8), (2, -4)], C['pink'], 16, axis='X')]
    return xf(P, T(-L / 2, 0, 2))
add('pencil', pencil('yellow')); add('crayonR', xf([lathe([(3, 0), (3, 40)], C['red'], 20, axis='X'), lathe([(3.05, 4), (3.05, 34)], C['black'], 20, axis='X'), lathe([(2.6, 40), (1, 47), (0, 47.3)], C['red'], 20, axis='X')], T(-22, 0, 3)))
def book(c, w, h, t): return [rbox((0, 0, .35), (w, h, .7), C[c], .2), rbox((0, 0, t - .35), (w, h, .7), C[c], .2), rbox((-w / 2 + .4, 0, t / 2), (.8, h, t), C[c], .3), rbox((.2, 0, t / 2), (w - 1.6, h - 1.6, t - 1), PAPER, .1)]
add('books', book('blue', 34, 46, 7) + xf(book('red', 30, 42, 6), T(1, 0, 7) @ Rz(.2)) + xf(book('green', 26, 38, 5), T(-1, 1, 13) @ Rz(-.25)))
def brick(c, nx, ny): return [rbox((0, 0, 3), (nx * 5, ny * 5, 6), C[c], .25)] + [lathe([(1.5, 5.9), (1.5, 7), (1.35, 7.15)], C[c], 16, ((i - (nx - 1) / 2) * 5, (j - (ny - 1) / 2) * 5, 0)) for i in range(nx) for j in range(ny)]
add('bricks', brick('red', 4, 2) + xf(brick('yellow', 4, 2), T(0, 0, 6) @ Rz(math.pi / 2)) + xf(brick('blue', 2, 2), T(3, 2, 12)))
add('ball', [sphere((0, 0, 13), (13, 13, 13), C['white'], 32, 20)] + [xf([lathe([(13.15 * math.cos(a), 13.15 * math.sin(a)) for a in np.linspace(-.3, .3, 7)], C[c], 36, cap=False)], T(0, 0, 13) @ M)[0] for c, M in (('red', Matrix()), ('blue', Rx(math.pi / 2)))])
bot = [rbox((0, 0, 15), (15, 10, 14), C['teal'], 1.2, 3), rbox((0, 0, 28), (12, 9, 9), C['cream'], 1.4, 3), rbox((0, -5, 15), (9, .8, 7), C['black'], .3)]
bot += [sphere((x, -4.4, 29), (1.7, 1, 1.7), GLOW['cyan'], 16, 10) for x in (-2.8, 2.8)] + [lathe([(.3, 32), (.3, 37)], METAL, 8), sphere((0, 0, 38), (1.2, 1.2, 1.2), C['red'], 14, 8)]
bot += [rbox((x, 0, 4), (5, 8, 8), C['orange'], .8) for x in (-4, 4)] + [rbox((x, -1, 15), (3.6, 4, 13), C['orange'], 1, 2, (.25, 0, 0)) for x in (-10, 10)] + [lathe([(1.2, -.4), (1.2, .4)], C[c], 14, (x, -5.6, 13), 'Y') for x, c in ((-2.5, 'red'), (0, 'yellow'), (2.5, 'green'))]; add('robot', bot)
D['die'] = [rbox((0, 0, 6), (12, 12, 12), C['white'], 1.6, 4)] + [lathe([(0, .12), (1.2, .1), (1.2, -.3)], C['black'], 16, (x, y, 12), 'Z') for x, y in ((-3, -3), (3, 3), (0, 0), (-3, 3), (3, -3))] + [lathe([(0, .12), (1.2, .1), (1.2, -.3)], C['black'], 16, (x, -6, 6 + z), 'Y', scale=(1, -1, 1)) for x, z in ((-3, -3), (3, 3))] + [xf([lathe([(0, .12), (1.2, .1), (1.2, -.3)], C['black'], 16, (0, 0, 0), 'X')], T(6, y, 6 + z))[0] for y, z in ((-3, -3), (3, 3), (0, 0))]
# garden
def flower(c, h=46):
    P = [tube([(0, 0, 0), (1, 0, h * .4), (0, .8, h * .75), (0, 0, h)], .9, LEAF, 8)]
    P += [xf([sphere((0, 7.2, 0), (3.6, 6, .9), C[c], 12, 8)], T(0, 0, h) @ Rz(i * math.pi / 4.5) @ Rx(.25))[0] for i in range(9)] + [sphere((0, 0, h + .5), (3.8, 3.8, 2), C['yellow'], 18, 10)]
    return P + [xf([sphere((0, 8, 0), (3, 9, .5), LEAF, 12, 8)], T(0, 0, 6) @ Rz(a) @ Rx(.6))[0] for a in (.5, 2.8, 4.5)]
add('flowerP', flower('pink')); add('flowerW', flower('white', 36)); add('flowerV', flower('purple', 54))
add('mushroom', [lathe([(5, 0), (3.6, 5), (3.2, 13), (4, 17)], C['cream'], 24), lathe([(0, 27), (6, 26), (11, 22), (13, 16.5), (12, 15.3), (4, 16.5)], C['red'], 36)] + [sphere((r * math.cos(a), r * math.sin(a), z), (s, s, s * .5), C['white'], 12, 8) for r, a, z, s in ((0, 0, 26.8, 2), (6.5, .4, 25, 1.7), (7, 2.4, 24.8, 1.9), (6.6, 4.4, 25, 1.5), (10.6, 1.4, 21.8, 1.6), (10.7, 3.4, 21.6, 1.6), (10.6, 5.5, 21.8, 1.7))])
add('pot', [lathe([(0, 1), (9, 0), (13, 20), (15, 20), (15, 26), (13, 26), (12, 22), (0, 22)], CLAY, 40, smooth=30)] + [xf([sphere((0, 0, 9), (2.2, .7, 10), LEAF, 10, 8)], T(0, 0, 21) @ Rz(i * 1.1) @ Rx(.3 + .25 * (i % 3)))[0] for i in range(12)])
can = [lathe([(0, 0), (11, 0), (11, 20), (10, 21), (0, 21)], C['teal'], 36, smooth=30), tube([(10, 0, 5), (18, 0, 12), (25, 0, 24)], [2.4, 1.8, 1.5], C['teal'], 14), xf([lathe([(1.5, 0), (4, 3), (4, 3.6), (0, 4.2)], METAL, 20)], T(25, 0, 24) @ Ry(.55))[0], tube([(-9, 0, 19), (-18, 0, 20), (-19, 0, 9), (-10.6, 0, 4)], 1.1, C['teal'], 10), tube([(-7, 0, 20), (-4, 0, 31), (5, 0, 31), (8, 0, 20)], 1.1, C['teal'], 10)]; add('wateringcan', can)
def rock(m, r, seed, sq=.62):
    rr = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    B = [(Vector((rr.gauss(0, 1), rr.gauss(0, 1), rr.gauss(0, 1))).normalized(), rr.uniform(.62, .95)) for _ in range(16)]
    for v in bm.verts:
        for n, d in B:
            q = v.co.dot(n)
            if q > d: v.co -= n * (q - d) * .85
        v.co = Vector((v.co.x * r, v.co.y * r * .85, max(-.15, v.co.z) * r * sq * 1.4))
    me = bpy.data.meshes.new('rock'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('rock', me); bpy.context.scene.collection.objects.link(o); me.materials.append(m); shade(o, 28); return [o]
add('stone1', rock(STONE, 13, 1)); add('stone2', rock(STONE, 8, 2, .5)); add('moonrock1', rock(ROCK, 20, 5, .8)); add('moonrock2', rock(ROCK, 11, 7, .6))
def tuft(n, h, seed):
    rr = random.Random(seed); V, F = [], []
    for i in range(n):
        a, r, H, L = rr.uniform(0, 6.28), rr.uniform(0, 4), h * rr.uniform(.6, 1.1), rr.uniform(1, 5); b = rr.uniform(0, 6.28); w = .55; k = len(V)
        for t in (0, .4, .75): 
            for s in (-1, 1): V.append((r * math.cos(a) + math.cos(b) * L * t * t + s * w * (1 - t * .6) * -math.sin(b), r * math.sin(a) + math.sin(b) * L * t * t + s * w * (1 - t * .6) * math.cos(b), H * t))
        V.append((r * math.cos(a) + math.cos(b) * L, r * math.sin(a) + math.sin(b) * L, H)); F += [(k, k + 1, k + 3, k + 2), (k + 2, k + 3, k + 5, k + 4), (k + 4, k + 5, k + 6)]
    return [obj('tuft', V, F, LEAF, 180)]
add('grass', tuft(22, 13, 3))
# kitchen
mug = [lathe([(0, .8), (9, 0), (10, 1), (10, 23), (9.6, 23.6), (9, 23), (9, 19.5), (0, 19.5)], C['blue'], 40, smooth=30), tube([(9.6, 0, 19), (16, 0, 18.5), (17, 0, 11), (14, 0, 5.5), (9.4, 0, 5)], 1.3, C['blue'], 12), lathe([(0, 20), (9, 20)], DARK, 32, cap=False)]; add('mug', mug)
add('cereal', [rbox((0, 0, 24), (32, 10, 48), C['orange'], .4, 1), rbox((0, -5.05, 24), (27, .3, 41), C['yellow'], .1), text('ZOOMIES', 6.2, .25, C['red'], T(0, -5.3, 38) @ Rx(math.pi / 2)), lathe([(0, -.2), (9, 0), (9, 1)], C['white'], 32, (0, -5.2, 17), 'Y')] + [xf([lathe([(2 + .8 * math.cos(a), .8 * math.sin(a)) for a in np.linspace(0, 6.28, 9)], C[c], 16, cap=False)], T(x, -6, z) @ Rx(math.pi / 2))[0] for x, z, c in ((-3, 18, 'red'), (3, 20, 'green'), (0, 13, 'blue'), (5, 14, 'pink'), (-5, 23, 'purple'))])
add('egg', [lathe([(0, 0), (4, 0), (3, 4), (6, 9), (6.4, 10.4), (5.6, 10.2), (0, 6)], C['teal'], 32, smooth=30), lathe([(0, 5)] + [(6 * math.sin(a), 12 - 8 * math.cos(a) * (1.15 if a > 1.57 else 1)) for a in np.linspace(.3, 3.1, 16)] + [(0, 21.2)], C['cream'], 32)])
add('spoon', [sphere((0, 0, 2), (6, 9, 1.7), METAL, 24, 12), tube([(0, 7, 2.4), (0, 16, 4.5), (0, 36, 2.2), (0, 52, 1.6)], [1, 1.1, 1.3, 1.9], METAL, 10)])
def can_(c, c2): return [lathe([(0, .6), (7, 0), (8.2, 2), (8.2, 28), (7, 31), (7.1, 32), (6.6, 31.2), (0, 31.2)], METAL, 40, smooth=30), lathe([(8.3, 3), (8.3, 27)], C[c], 40, cap=False), lathe([(8.4, 11), (8.4, 19)], C[c2], 40, cap=False)] + xf([text('FIZZ', 6, .2, C[c], Rx(math.pi / 2))], T(0, -8.5, 15))
add('soda', can_('red', 'white')); add('soda2', can_('green', 'yellow'))
add('donut', [lathe([(9 + 4.6 * math.cos(a), 4.6 + 4.6 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 18)], mat('dough', hexc('#d99a4e'), .7), 36, cap=False), lathe([(9 + 4.9 * math.cos(a), 4.7 + 4.9 * math.sin(a)) for a in np.linspace(.1, math.pi - .1, 12)], C['pink'], 36, cap=False)] + [rbox((r * math.cos(a), r * math.sin(a), 9.6 - abs(r - 9) ** 2 * .11), (1.7, .45, .45), C[random.choice(['yellow', 'blue', 'white', 'green'])], .2, 1, (0, 0, random.uniform(0, 3))) for a, r in ((i * .37, 9 + 2.4 * math.sin(i * 2.3)) for i in range(34))])
add('toast', xf([rbox((0, 0, 10), (20, 4, 18), mat('crust', hexc('#a8652c'), .8), 1.4, 3), rbox((0, 0, 19), (22, 4, 8), mat('crust'), 1.9, 4), rbox((0, 0, 11), (17.5, 4.5, 19), mat('crumb', hexc('#efcf95'), .9), 1.2, 3)], T(0, 4, 0) @ Rx(-.22)))
# beach
duck = [sphere((0, 0, 11), (13, 17, 11), C['yellow'], 32, 20), sphere((0, -10, 26), (9, 9, 8.6), C['yellow'], 28, 18), sphere((0, -19, 24.5), (5, 5, 1.7), C['orange'], 18, 10), sphere((0, 16, 16), (6, 7, 4.5), C['yellow'], 18, 12)] + [o for s in (-1, 1) for o in (sphere((s * 4.2, -17, 28.5), (1.3, 1.2, 1.8), C['black'], 12, 8), sphere((s * 11.5, 2, 13), (3.4, 10, 6), C['yellow'], 18, 12))]; add('duck', duck)
add('bucket', [lathe([(0, 1), (10, 0), (14, 26), (15, 26), (15, 28), (13.4, 28), (10, 3), (0, 3)], C['red'], 40, smooth=30), lathe([(0, 26), (13, 25)], SAND, 30, cap=False), tube([(14.5, 0, 27), (13, 0, 38), (0, 0, 44), (-13, 0, 38), (-14.5, 0, 27)], .8, C['white'], 8)])
tw = lambda x, y, h, r: [lathe([(r * 1.12, 0), (r, h), (r * 1.14, h), (r * 1.14, h + 2), (0, h + 2)], SAND, 20, (x, y, 0), smooth=30)] + [rbox((x + r * math.cos(a), y + r * math.sin(a), h + 3), (2, 2, 2.6), SAND, .2, 1, (0, 0, a)) for a in np.linspace(0, 2 * math.pi, 7)[:-1]]
add('castle', [rbox((0, 0, 7), (34, 34, 14), SAND, .6, taper=(.95, .95))] + tw(-17, -17, 20, 6) + tw(17, -17, 20, 6) + tw(17, 17, 20, 6) + tw(-17, 17, 20, 6) + tw(0, 0, 30, 8) + [rbox((0, -17, 4), (8, 2, 8), DARK, .5), tube([(0, 0, 32), (0, 0, 46)], .4, WOOD, 6), rbox((3.4, 0, 43), (6.5, .3, 4.5), C['red'], .05)])
V, F = [], []
for i in range(10):
    a = math.pi * i / 5 + math.pi / 2; r = 14 if i % 2 == 0 else 5.6; V.append((r * math.cos(a), r * math.sin(a), .5))
V += [(0, 0, 4.6), (0, 0, 0)]
star = obj('star', V, [(i, (i + 1) % 10, 10) for i in range(10)] + [((i + 1) % 10, i, 11) for i in range(10)], C['orange'], 180); sb = star.modifiers.new('s', 'SUBSURF'); sb.levels = 2; bpy.context.view_layer.update(); apply(star); add('starfish', [star])
add('shell', [tube([((1 - t) ** 1.1 * 7 * math.cos(t * 26), t * 22, 6.5 + (1 - t) ** 1.1 * 5 * math.sin(t * 26) - t * 4) for t in np.linspace(0, 1, 90)], [(1 - t) * 4.4 + .3 for t in np.linspace(0, 1, 90)], C['cream'], 10)])
add('spade', [rbox((0, 0, 1.6), (13, 17, 1.6), C['blue'], .7, 3), tube([(0, 7, 2), (0, 32, 4)], 1.3, C['yellow'], 10), tube([(-4.6, 34, 4.2), (4.6, 34, 4.2)], 1.4, C['yellow'], 10)])
# arcade + moon
def cab(c, g, g2): return [rbox((0, 2, 9), (20, 18, 18), C['black'], .5), rbox((0, 5, 32), (20, 12, 30), C['black'], .5), rbox((0, 2, 46), (20, 16, 6), C[c], .5), text('MAYHEM', 4, .2, GLOW[g], T(0, -6.2, 46) @ Rx(math.pi / 2)), rbox((0, -1.1, 32), (16, .5, 14), GLOW[g2], .2, 1, (-.12, 0, 0)), rbox((0, -5, 19.5), (20, 11, 2.5), C[c], .4, 1, (.18, 0, 0)), lathe([(.5, 20), (.5, 24)], METAL, 8, (-5, -6, 0)), sphere((-5, -6, 25), (1.5, 1.5, 1.5), C['red'], 14, 8)] + [lathe([(1, 20), (1, 21.6), (0, 21.8)], GLOW[k], 14, (x, -6, 0)) for x, k in ((1.5, 'pink'), (4.5, 'cyan'), (7.5, 'lime'))] + [rbox((s * 10.2, 3, 27), (.4, .7, 44), GLOW[g], .1) for s in (-1, 1)]
add('cabinet', cab('purple', 'pink', 'cyan')); add('cabinet2', cab('blue', 'cyan', 'amber'))
add('neonring', [lathe([(20 + 1 * math.cos(a), math.sin(a)) for a in np.linspace(0, 6.284, 9)], GLOW['pink'], 48, (0, 0, 21), 'Y', cap=False), rbox((0, 0, .8), (14, 6, 1.6), C['black'], .4)])
add('neoncone', [lathe([(9, 0), (9, 1.4), (6, 2)], C['black'], 32)] + [lathe([(6.2 - i * 1.15 + .5 * math.cos(a), 4 + i * 5 + .7 * math.sin(a)) for a in np.linspace(0, 6.284, 7)], GLOW[k], 28, cap=False) for i, k in enumerate(('cyan', 'pink', 'lime', 'amber', 'cyan'))] + [lathe([(1.2, 0), (.5, 27)], C['black'], 10)])
rk = [lathe([(5, 8), (8, 14), (9.4, 28), (8, 42), (4.6, 52), (0, 58)], C['white'], 36), lathe([(8.15, 41.8), (4.75, 52), (0, 58.4)], C['red'], 36), lathe([(3, 8), (5, 4), (4, 4), (0, 8)], METAL, 24), lathe([(3.4, .5), (3.4, -.9)], METAL, 24, (0, -9, 32), 'Y'), lathe([(2.6, .1), (0, .1)], GLOW['cyan'], 20, (0, -9.6, 32), 'Y')]
for i in range(3): rk += xf([obj('fin', [(x, y, z) for x in (-.5, .5) for y, z in ((7, 24), (17, 8), (17, 0), (13, 3), (6.5, 12))], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(k, k + 5, (k + 1) % 5 + 5, (k + 1) % 5) for k in range(5)], C['red'], 20)], Rz(i * 2 * math.pi / 3 + .5))
add('rocket', rk)
add('crater', [lathe([(14, 1), (18, 5), (20, 6), (23, 4.6), (28, 1.2), (32, 0)], ROCK, 40, cap=False)])
add('trophy', [lathe([(0, 0), (6, 0), (6, 3), (3, 4), (1.4, 7), (1.6, 10), (6, 14), (8, 22), (8.4, 23), (7.6, 23), (5, 15), (0, 13)], GOLD, 36, smooth=30)] + [tube([(s * 7.6, 0, 21), (s * 12, 0, 21), (s * 12, 0, 16), (s * 6, 0, 13.6)], .8, GOLD, 10) for s in (-1, 1)])
add('coin', [lathe([(0, -.16), (1.0, -.16), (1.06, -.24), (1.25, -.24), (1.3, -.14), (1.3, .14), (1.25, .24), (1.06, .24), (1.0, .16), (0, .16)], GOLD, 24, (0, 0, 0), 'Y', smooth=30)])

# winter
SNOW = mat('snow', hexc('#eef4fb'), .75); PINE = mat('pine', hexc('#1f6b3c'), .7)
def pine(h, seed, decor):
    rr = random.Random(seed); P = [lathe([(2.4, 0), (2, h * .2)], DARK, 12)]
    for i in range(4):
        z = h * (.14 + .2 * i); r = h * (.34 - .072 * i); t = h * .3
        P += [lathe([(0, z + t), (r * .5, z + t * .42), (r, z), (r * .8, z + .4), (0, z + t * .2)], PINE, 22), lathe([(0, z + t * 1.02), (r * .5, z + t * .47), (r * .72, z + t * .27), (r * .66, z + t * .28)], SNOW, 22, cap=False)]
        if decor: P += [sphere((r * .97 * math.cos(a), r * .97 * math.sin(a), z), (1.2, 1.2, 1.2), C[rr.choice(['red', 'yellow', 'blue', 'pink'])], 12, 8) for a in np.linspace(0, 6.28, 8 - i)[:-1] + i]
    return P + ([lathe([(0, h * 1.02), (1.3, h * 1.05), (0, h * 1.12)], GLOW['amber'], 8)] if decor else [])
add('pine', pine(46, 1, False)); add('xmastree', pine(56, 2, True))
add('snowman', [sphere((0, 0, 9), (11, 11, 10), SNOW, 28, 18), sphere((0, 0, 23), (8, 8, 7.6), SNOW, 26, 16), sphere((0, 0, 33.5), (5.6, 5.6, 5.4), SNOW, 24, 14), lathe([(1, 0), (0, 7)], C['orange'], 12, (0, -5, 33.4), 'Y', scale=(1, -1, 1)), lathe([(7, 37.4), (7, 38.4), (4.6, 38.5), (4.4, 45), (0, 45)], C['black'], 28), lathe([(4.7, 38.5), (4.65, 40.4)], C['red'], 28, cap=False), lathe([(6, 28), (6.7, 29), (6, 30.2)], C['red'], 28, cap=False), rbox((3.6, -6, 25.5), (2.4, 1.2, 7), C['red'], .4, 2, (.2, .2, 0))] + [sphere((x, -5, 35.2), (.7, .5, .8), C['black'], 10, 8) for x in (-1.9, 1.9)] + [sphere((0, -7.7 - .1 * k, 20 + 3 * k), (.8, .5, .8), C['black'], 10, 8) for k in range(3)] + [tube([(s * 7, 0, 25), (s * 13, -1, 29), (s * 17, -1, 33)], [.6, .5, .35], DARK, 7) for s in (-1, 1)])
def cane(c):
    pts = [(0, 0, z) for z in np.linspace(0, 30, 13)] + [(6 - 6 * math.cos(a), 0, 30 + 6 * math.sin(a)) for a in np.linspace(.3, 3.3, 11)]
    return [tube(pts[i:i + 2], 1.7, C[c] if i % 2 else C['white'], 14) for i in range(len(pts) - 1)]
add('candycane', cane('red')); add('candycane2', cane('green'))
def gift(c, r, w, h): return [rbox((0, 0, h / 2), (w, w, h), C[c], .4), rbox((0, 0, h - 1), (w + 1, w + 1, 3), C[c], .3), rbox((0, 0, h / 2 + .3), (3, w + 1.4, h + .5), C[r], .2), rbox((0, 0, h / 2 + .3), (w + 1.4, 3, h + .5), C[r], .2)] + [tube([(0, 0, h), (s * 4, 0, h + 4.5), (s * 7, 0, h + 2.5), (s * 4, 0, h + .8), (0, 0, h + .3)], .9, C[r], 8) for s in (-1, 1)]
add('gift', gift('red', 'yellow', 20, 16)); add('gift2', gift('blue', 'white', 15, 20) + xf(gift('green', 'red', 12, 9), T(17, 3, 0) @ Rz(.5)))
# workshop
def hexa(r, h, m, z=0): return lathe([(r, z), (r, z + h)], m, 6, smooth=10)
add('bolt', [hexa(8, 6, METAL), lathe([(8.2, 6), (4, 6.2), (4, 8)], METAL, 24)] + [lathe([(4, 8 + 1.6 * i), (4.5, 8.8 + 1.6 * i), (4, 9.6 + 1.6 * i)], METAL, 20, cap=False) for i in range(16)] + [lathe([(4, 33.6), (3, 35), (0, 35)], METAL, 20)])
add('nut', xf([lathe([(5, -3.5), (9.6, -3.5), (10, -2.8), (10, 2.8), (9.6, 3.5), (5, 3.5), (5, -3.5)], GOLD, 6, axis='X', smooth=10, cap=False)], T(0, 0, 8.6) @ Rx(math.pi / 6)))
add('wrench', [rbox((0, 0, 1.6), (5.4, 40, 2.6), METAL, .8, 2), lathe([(5.2, 0), (9, 0), (9, 3.4), (5.2, 3.4), (5.2, 0)], METAL, 28, (0, 25, 0), cap=False)] + [rbox((s * 6, -25, 1.7), (4.6, 13, 3.4), METAL, 1, 2, (0, 0, s * .22)) for s in (-1, 1)] + [rbox((0, -19.5, 1.7), (13, 5, 3.4), METAL, 1)])
def paintcan(c): return [lathe([(0, .5), (11, .5), (11.4, 0), (11.4, 1), (11, 1.4), (11, 24), (11.6, 24.4), (11.6, 25.6), (10.6, 25.6), (10.4, 24.4), (0, 24.4)], METAL, 40, smooth=30), lathe([(11.1, 4), (11.1, 21)], C[c], 40, cap=False), lathe([(0, 24.6), (10.2, 24.5)], C[c], 36, cap=False), tube([(11, 0, 20), (10, -9, 14), (0, -13.5, 11), (-10, -9, 14), (-11, 0, 20)], .4, METAL, 6)] + [rbox((11.2 * math.cos(a), 11.2 * math.sin(a), 23 - l / 2), (1, 2.2, l), C[c], .45, 2, (0, 0, a)) for a, l in ((.3, 9), (.62, 5), (2.4, 7))]
add('paintcan', paintcan('orange')); add('paintcan2', paintcan('blue'))
def tyre(z, x=0, y=0): return lathe([(6, z), (10, z), (11.6, z + 1.2), (12, z + 2.4), (12, z + 4.6), (11.6, z + 5.8), (10, z + 7), (6, z + 7), (5.6, z + 3.5), (6, z)], LEAD, 32, (x, y, 0), smooth=30, cap=False)
add('tyres', [tyre(0), tyre(7.1, .8, .4), tyre(14.2, -.6, .5), tyre(21.3, .4, -.7)] + [lathe([(12.05, z + 2.9), (12.05, z + 4.1)], C['white'], 32, cap=False) for z in (0,)])
add('cone', [rbox((0, 0, .8), (18, 18, 1.6), C['orange'], .5), lathe([(7, 1.6), (1.6, 25), (1.3, 25.6), (0, 25.6)], C['orange'], 28), lathe([(5.3, 9.9), (3.95, 15.9)], C['white'], 28, cap=False), lathe([(3.1, 19.8), (2.25, 23.4)], C['white'], 28, cap=False)])
add('screwdriver', [lathe([(0, 0), (4, .5), (4.6, 3), (3.8, 9), (4.6, 18), (3.2, 24), (2, 25)], C['red'], 10, (0, 0, 4.4), 'Y', smooth=20), lathe([(1.2, 25), (1.2, 52), (1.7, 55), (.5, 59)], METAL, 14, (0, 0, 4.4), 'Y')])
add('toolbox', [rbox((0, 0, 10), (44, 20, 20), C['red'], .8), rbox((0, 0, 23), (44, 20, 5.4), C['red'], 1.6, 3), rbox((0, 0, 20.4), (44.4, 20.4, .8), C['black'], .2), tube([(-11, 0, 25), (-10, 0, 31), (10, 0, 31), (11, 0, 25)], 1.3, C['black'], 10)] + [rbox((x, -10.4, 19.5), (4, 1.4, 6), METAL, .4) for x in (-13, 13)] + [text('TOOLS', 7, .2, C['white'], T(0, -10.1, 9.5) @ Rx(math.pi / 2))])
# volcano
LAVA = mat('glow_lava', hexc('#ff4a10'), .5, emit=4); BASALT = mat('basalt', hexc('#2b2226'), .95)
def volcano(h, r, seed):
    rr = random.Random(seed); n = 26; V, F = [], []; R = [(1, 0), (.72, .3), (.5, .6), (.33, .88), (.29, 1), (.22, .97), (.17, .86)]
    J = [[1 + rr.uniform(-.09, .09) for _ in range(n)] for _ in R]
    for (q, z), j in zip(R, J): V += [(r * q * j[k] * math.cos(6.2832 * k / n), r * q * j[k] * math.sin(6.2832 * k / n), h * z * (1 + (j[k] - 1) * .4)) for k in range(n)]
    for a in range(len(R) - 1): F += [(a * n + k, a * n + (k + 1) % n, (a + 1) * n + (k + 1) % n, (a + 1) * n + k) for k in range(n)]
    P = [obj('volc', V, F, BASALT, 25), lathe([(0, h * .9), (r * .2, h * .88)], LAVA, 24, cap=False)]
    for i in range(5):
        a = i * 1.31 + rr.random(); P.append(tube([(r * q * math.cos(a + w), r * q * math.sin(a + w), h * z) for q, z, w in ((.2, .97, 0), (.33, .95, 0), (.4, .77, .05), (.53, .57, -.04), (.74, .3, .06), (.96, .05, .02))], [r * .03, r * .035, r * .03, r * .036, r * .045, r * .06], LAVA, 7))
    return P
add('volcano', volcano(44, 40, 3)); add('basalt1', rock(BASALT, 16, 11, .9)); add('basalt2', rock(BASALT, 9, 12, .7))
add('lavapool', [lathe([(0, 1), (13, 1.1), (14, 1)], LAVA, 30, cap=False), lathe([(13, .6), (15, 2.4), (18, 1.8), (21, 0)], BASALT, 22, cap=False)])
random.seed(9); add('crystal', [xf([lathe([(w, 0), (w * 1.15, l * .72), (0, l)], GLOW['amber'] if i % 3 == 0 else LAVA if i % 3 == 1 else C['purple'], 6, smooth=10)], T(4 * math.cos(i * 1.2), 4 * math.sin(i * 1.2), -1) @ Rz(i * 1.2) @ Ry(.16 + .07 * i))[0] for i, (w, l) in enumerate(((3, 26), (2.4, 20), (2.6, 23), (1.8, 14), (2, 17)))])

# one mesh per prop with vertex colours, so the game can instance each with a single draw call
def merge(name, P):
    o = join(P, name); me = o.data
    col = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER'); cols = {}
    for i, m in enumerate(me.materials):
        b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); c = b.inputs['Base Color'].default_value
        # alpha carries the surface: 1 plastic, .8 rough, .6 metal, .3 glow
        a = .3 if b.inputs['Emission Strength'].default_value > 1.5 else .6 if b.inputs['Metallic'].default_value > .5 else .8 if b.inputs['Roughness'].default_value > .5 else 1.
        cols[i] = (c[0], c[1], c[2], a)
    for p in me.polygons:
        for l in p.loop_indices: col.data[l].color = cols[p.material_index]
    return o

if '--' in sys.argv:
    x = y = 0
    for i, (k, P) in enumerate([q for q in D.items() if 'new' not in sys.argv or list(D).index(q[0]) > list(D).index('coin')]):
        o = join(P, k); o.location = ((i % 9 - 4) * 58, (i // 9) * 75, 0)
    rbox((0, 200, -1), (3000, 3000, 2), mat('gr', (.4, .42, .45), .6), 0)
    preview(os.path.join(ROOT, '.cache', 'p.png'), (0, -420, 300), (0, 130, 0), (1700, 1100), 40, 32)
else:
    one = mat('vcol', (1, 1, 1), .4); nt = one.node_tree; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); nt.links.new(vc.outputs[0], b.inputs['Base Color']); nt.links.new(vc.outputs[1], b.inputs['Alpha'])
    tot = 0
    for k, P in D.items():
        o = merge(k, P); o.data.materials.clear(); o.data.materials.append(one)
        for p in o.data.polygons: p.material_index = 0
        t = sum(len(p.vertices) - 2 for p in o.data.polygons); tot += t; print(k, t)
    print('TOTAL', tot); export(os.path.join(OUT, 'models', 'props.glb'))
