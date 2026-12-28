"""Towers, items, loot and scenery."""
from kit import *
from characters import BONE, BROWN, DARK, GOLDC, INK, STEEL, belt, eyes

W1, W2, W3, STONEC, STONED = 0xb5743c, 0x8c5a33, 0xd9a05c, 0xc9cfdb, 0x8b93a8


def footing(m, r=1.0, h=.34, colour=STONEC, dark=STONED, n=11, seed=1):
    """A ring of fitted stones that every tower stands on."""
    m.add(lathe([(r * .9, 0), (r * .92, h * .9), (r * .8, h), (0, h)], 26), dark, STONE)
    rnd = random.Random(seed)
    for i in range(n):
        a = i * math.tau / n + rnd.uniform(-.04, .04); w = math.tau * r / n * .93
        m.add(rbox((w, h * rnd.uniform(.85, 1.08), .3), (math.sin(a) * r * .93, h * .47, math.cos(a) * r * .93), (0, a, 0), .92), colour if i % 3 else 0xb4bccb, STONE, bevel=.05)


def trims(m, r=.8, y=.36):
    """Extra pieces that appear at levels 2, 3 and 4."""
    m.node('lv2')
    for i in range(6):
        a = i * math.tau / 6 + .3; m.add(ball((math.sin(a) * (r + .17), y - .1, math.cos(a) * (r + .17)), .085, (1, 1, .6), (0, a, 0), 2), GOLDC, GOLD)
    m.node('lv3')
    for a in (.9, 2.24, 4.04, 5.38):
        x, z = math.sin(a) * (r + .24), math.cos(a) * (r + .24)
        m.add(cap((x, 0, z), (x, 1.25, z), .04, .035, 8), W2, WOOD); m.add(ball((x, 1.31, z), .07, d=2), GOLDC, GOLD)
        m.add(plate([(-.15, .3), (.15, .3), (.15, -.12), (0, -.24), (-.15, -.12)], .03, xf((x * 1.06, .88, z * 1.06), (0, a, 0))), 0xff4d6a, CLOTH, bevel=.01)
    m.node('lv4')
    m.add(hoop((0, y, 0), r + .16, .06, seg=24), GOLDC, GOLD)
    for i in range(8):
        a = i * math.tau / 8; p = V(math.sin(a) * (r + .16), y, math.cos(a) * (r + .16)); m.add(cone(p, p + V(math.sin(a) * .1, .3, math.cos(a) * .1), .07, .01, 8), 0x43d8ff, GEM, angle=20)


def planks(m, r0, r1, y0, y1, n=12, seed=0):
    rnd = random.Random(seed)
    m.add(lathe([(r0 * .93, y0), (r1 * .93, y1)], n * 2), 0x5f3a22, WOOD)
    for i in range(n):
        a = (i + .5) * math.tau / n; r = (r0 + r1) / 2; h = y1 - y0
        m.add(rbox((math.tau * r / n * .94, h, .1), (math.sin(a) * r * .97, (y0 + y1) / 2, math.cos(a) * r * .97), (-math.atan2(r0 - r1, h) * math.cos(0), a, 0) if False else (0, a, 0)), [W1, 0xa3662f, 0xc48448][rnd.randrange(3)], WOOD, bevel=.025)


def bowman(m, y, hood, coat, node='head'):
    """The little archer on the archer tower."""
    m.node(node, (0, y, 0))
    m.add(lathe([(.27, 0), (.28, .05), (.2, .3), (.17, .46), (.08, .52)], 18, xf((0, y, 0))), coat, CLOTH)
    m.add(ball((0, y + .68, .03), .2), 0xffcf9e, SKIN)
    m.add([ball((0, y + .72, -.05), .235), cone((0, y + .84, -.08), (0, y + 1.02, -.3), .16, .02)], hood, CLOTH, blend=.03, keep=.5)
    m.add(hoop((0, y + .7, .1), .19, .035, (1.45, 0, 0), 20), 0xffffff, CLOTH)
    for s in (-1, 1):
        m.add(ball((s * .075, y + .7, .215), .035, (1, 1.3, .6), d=2), INK, EYE)
        m.add(cap((s * .2, y + .42, .02), (s * .1 if s > 0 else -.12, y + .4, .42 if s < 0 else .2), .07, .06, 10), coat, CLOTH)
    m.add(tube([(-.12, y + .86, .36), (-.12, y + .66, .52), (-.12, y + .4, .48), (-.12, y + .14, .52), (-.12, y - .04, .36)], [.015, .032, .04, .032, .015], 8), 0xe08a2e, WOOD)
    m.add(cap((-.1, y + .4, .1), (-.12, y + .4, .78), .014, .014, 6), 0xfff1d6, WOOD); m.add(cone((-.12, y + .4, .76), (-.12, y + .4, .92), .045, 0, 8), STEEL, METAL)


def archer():
    m = Model('archer', .5).node('base'); footing(m)
    planks(m, .68, .56, .34, 1.55, 11)
    for y in (.5, 1.42):
        m.add(hoop((0, y, 0), .66 if y < 1 else .66, .045, seg=22), STEEL, METAL)
    m.add(lathe([(.62, 1.5), (.86, 1.66), (.88, 1.78), (.8, 1.8), (0, 1.8)], 24), W2, WOOD, bevel=.015)
    for i in range(10):
        a = i * math.tau / 10; m.add(rbox((.34, .4, .13), (math.sin(a) * .82, 1.95, math.cos(a) * .82), (0, a, 0)), W3 if i % 2 else W1, WOOD, bevel=.035)
    m.add(rbox((.34, .56, .08), (0, .68, .66)), 0x5f3a22, WOOD, bevel=.04); m.add(ball((.09, .66, .72), .03, d=2), GOLDC, GOLD)
    bowman(m, 1.8, 0xff4d4d, 0x18a89a); trims(m); return m


def tribesman():
    m = Model('tribesman', .5).node('base'); footing(m, 1.0, .3, 0xd8b48a, 0xa57f58, 10, 4)
    for i in range(7):      # bamboo stilts
        a = i * math.tau / 7 + .2; m.add([cap((math.sin(a) * .66, .2, math.cos(a) * .66), (math.sin(a) * .56, 1.12, math.cos(a) * .56), .075, .07, 10)], 0xb9c95a, WOOD, to=0x7f9a3a)
        m.add(hoop((math.sin(a) * .6, .72, math.cos(a) * .6), .078, .02, seg=18), 0x7f9a3a, WOOD)
    m.add(lathe([(.78, 1.08), (.82, 1.12), (.8, 1.24), (0, 1.26)], 22), W3, WOOD, bevel=.015)
    for i in range(22):     # leaf fringe
        a = i * math.tau / 22; o = [(-.09, 0), (.09, 0), (.06, -.2), (0, -.38), (-.06, -.2)]
        m.add(plate(o, .02, xf((math.sin(a) * .8, 1.2, math.cos(a) * .8), (-.35, a, 0))), 0x3fc26a if i % 2 else 0x2a9a55, LEAF)
    y = 1.25; skin = 0x9a5a34
    m.node('head', (0, y, 0))
    m.add([ball((0, y + .34, 0), .21, (1, 1.15, .9)), ball((0, y + .14, 0), .19)], skin, SKIN, blend=.03, keep=.5)
    for i in range(12):
        a = i * math.tau / 12; m.add(plate([(-.07, 0), (.07, 0), (.05, -.16), (0, -.27), (-.05, -.16)], .02, xf((math.sin(a) * .19, y + .24, math.cos(a) * .18), (-.4, a, 0))), 0x6ad84a if i % 2 else 0xffc23d, LEAF)
    m.add(ball((0, y + .76, 0), .22), skin, SKIN)
    m.add(ball((0, y + .76, .1), .21, (.95, 1.25, .75)), 0xf2dcae, WOOD)       # carved mask
    for s in (-1, 1):
        m.add(ball((s * .085, y + .83, .245), .05, (1.15, .75, .5), (0, 0, s * .3), 2), INK, EYE)
        m.add(tube([(s * .16, y + .93, .2), (s * .07, y + .95, .25), (s * .03, y + .72, .27)], .02, 6), 0xff4d4d, CLOTH)
        m.add(cap((s * .13, y + .62, .22), (s * .19, y + .74, .19), .02, .02, 6), 0x18b8c8, CLOTH)
        m.add(cap((s * .21, y + .46, .02), (s * .06, y + .6, .36), .062, .055, 10), skin, SKIN); m.add(hoop((s * .16, y + .5, .13), .066, .02, (.9, 0, s * .4), 18), GOLDC, GOLD)
    for i, c in enumerate([0xff4d4d, 0xffc23d, 0x18b8c8, 0xffc23d, 0xff4d4d]):      # feather headdress
        a = (i - 2) * .42; o = [(-.05, 0), (.05, 0), (.085, .25), (0, .5), (-.085, .25)]
        m.add(plate(o, .025, xf((math.sin(a) * .12, y + .92, -.02), (-.25, 0, -a))), c, CLOTH, bevel=.008)
    m.node('pipe', (0, y, 0)); m.add(cap((0, y + .62, .26), (0, y + .66, 1.02), .035, .045, 10), 0xe0a85a, WOOD)
    for z in (.45, .7, .95): m.add(hoop((0, y + .64, z), .045, .016, (math.pi / 2, 0, 0), 18), 0xff4d4d, CLOTH)
    m.node('brA', (0, y, 0))        # two darts: a second pipe
    for s in (-1, 1): m.add(cap((s * .09, y + .6, .26), (s * .12, y + .65, 1.0), .036, .046, 10), 0xffc23d, WOOD); m.add(hoop((s * .12, y + .65, .93), .048, .016, (math.pi / 2, 0, 0), 18), 0xff4d4d, CLOTH)
    m.node('brB', (0, y, 0))        # poison: dripping green pipe tip and pots
    m.add(ball((0, y + .66, 1.02), .085, d=2), 0x7dff3a, GLOW)
    for s in (-1, 1): m.add(lathe([(.08, 0), (.13, .06), (.13, .14), (.08, .2), (.1, .23)], 16, xf((s * .5, 1.25, -.25))), 0x6b3f7a, STONE); m.add(ball((s * .5, 1.47, -.25), .085, (1, .4, 1), d=2), 0x7dff3a, GLOW)
    trims(m); return m


def frost():
    m = Model('frost', .6).node('base'); footing(m, 1.0, .34, 0xbfd6ee, 0x7d9cc4)
    m.add(lathe([(.62, .3), (.66, .4), (.42, .55), (.34, .9), (.46, 1.05), (.5, 1.15), (0, 1.16)], 8), 0x9db9dc, STONE, bevel=.03, angle=25)
    for i in range(9):
        a = i * math.tau / 9; n = .5 + .35 * (i % 3 == 0) + .15 * (i % 2); p = V(math.sin(a) * .66, .28, math.cos(a) * .66)
        m.add(cone(p, p + V(math.sin(a) * .22, n, math.cos(a) * .22), .13, .01, 6), 0x9ff0ff, GEM, angle=20, to=0x3f9cf0)
    m.node('head', (0, 1.9, 0))
    m.add(lathe([(0, 1.3), (.3, 1.72), (.33, 1.95), (0, 2.6)], 6), 0xb8f6ff, GEM, bevel=.015, angle=20, to=0x46b4ff)
    for i in range(4):
        a = i * math.tau / 4; m.add(lathe([(0, -.17), (.08, 0), (0, .2)], 5, xf((math.sin(a) * .58, 1.85 + .1 * (i % 2), math.cos(a) * .58))), 0xe2fcff, GEM, angle=20)
    trims(m); return m


def catapult():
    m = Model('catapult', .6).node('base'); footing(m, 1.02, .28)
    m.node('head', (0, .3, 0))
    for s in (-1, 1):
        m.add(rbox((.16, .2, 1.75), (s * .44, .46, 0)), W1, WOOD, bevel=.035)
        m.add(rbox((.14, 1.02, .16), (s * .44, .98, .14), (0, 0, 0)), W2, WOOD, bevel=.035); m.add(rbox((.11, .95, .13), (s * .44, .84, -.18), (.62, 0, 0)), W1, WOOD, bevel=.03)
        for z in (-.58, .6):
            m.add(lathe([(.27, -.06), (.29, -.03), (.29, .03), (.27, .06)], 22, xf((s * .62, .46, z), (0, 0, math.pi / 2))), W3, WOOD, bevel=.01)
            m.add(hoop((s * .62, .46, z), .28, .035, (0, 0, math.pi / 2), 22), STEEL, METAL); m.add(ball((s * .7, .46, z), .075, d=2), GOLDC, GOLD)
    for z in (-.72, .72): m.add(rbox((.9, .15, .16), (0, .46, z)), W2, WOOD, bevel=.03)
    m.add(cap((-.56, 1.36, .14), (.56, 1.36, .14), .075, .075, 12), STEEL, METAL)
    m.node('arm', (0, 1.36, .14))
    m.add(rbox((.14, .12, 1.7), (0, 1.36, -.48)), W3, WOOD, bevel=.03); m.add(hoop((0, 1.36, -.9), .085, .03, (math.pi / 2, 0, 0), 18), STEEL, METAL)
    m.add(lathe([(.1, 0), (.24, .06), (.32, .2), (.29, .21), (.2, .1), (0, .07)], 20, xf((0, 1.38, -1.38))), W2, WOOD)
    m.add(boulder((0, 1.62, -1.38), .23, seed=5), 0x9aa3b8, STONE, bevel=.02)
    m.add(rbox((.44, .4, .36), (0, 1.22, .52)), 0x6b7389, METAL, bevel=.06)
    m.node('brA', (0, 1.36, .14)); m.add(boulder((0, 1.74, -1.38), .36, seed=8), 0xffa13d, STONE, bevel=.03)
    m.node('brB', (0, 1.36, .14)); m.add([boulder((x, 1.68, -1.38 + z), .16, seed=i) for i, (x, z) in enumerate([(-.15, 0), (.15, .05), (0, .18), (0, -.17)])], 0x6fd3ff, STONE, bevel=.015)
    trims(m); return m


def ballista():
    m = Model('ballista', .6).node('base'); footing(m, 1.0, .34)
    m.add(lathe([(.55, .32), (.5, .5), (.3, .66), (.26, .95), (.44, 1.1), (.46, 1.2), (0, 1.22)], 20), W2, WOOD, bevel=.012); m.add(hoop((0, .66, 0), .33, .05, seg=20), GOLDC, GOLD)
    m.node('head', (0, 1.25, 0))
    m.add(rbox((.26, .2, 1.8), (0, 1.38, 0)), W1, WOOD, bevel=.045); m.add(rbox((.14, .06, 1.75), (0, 1.5, .02)), W3, WOOD, bevel=.02)
    for s in (-1, 1):
        m.add(tube([(s * .08, 1.42, .62), (s * .45, 1.42, .74), (s * .82, 1.42, .52), (s * 1.05, 1.42, .1)], [.1, .085, .065, .035], 10), 0x3f9cf0, METAL)
        m.add(ball((s * 1.05, 1.42, .08), .06, d=2), GOLDC, GOLD); m.add(cap((s * 1.04, 1.42, .08), (0, 1.54, -.42), .013, .013, 5), 0xffffff, CLOTH)
        m.add(hoop((s * .24, 1.38, -.72), .15, .035, (0, 0, math.pi / 2), 20), STEEL, METAL)
    m.add(rbox((.4, .28, .2), (0, 1.42, .62)), STEEL, METAL, bevel=.05)
    m.node('bolt', (0, 1.25, 0)); m.add(cap((0, 1.57, -.4), (0, 1.57, .95), .035, .035, 8), 0xfff1d6, WOOD); m.add(cone((0, 1.57, .9), (0, 1.57, 1.28), .11, 0, 4), STEEL, METAL, angle=20)
    m.node('brA', (0, 1.25, 0))
    for s in (-1, 1): m.add(cap((s * .1, 1.6, -.4), (s * .1, 1.6, .95), .035, .035, 8), 0xfff1d6, WOOD); m.add(cone((s * .1, 1.6, .9), (s * .1, 1.6, 1.25), .09, 0, 4), GOLDC, GOLD, angle=20)
    m.node('brB', (0, 1.25, 0)); m.add(cap((0, 1.6, -.4), (0, 1.6, .95), .06, .06, 8), 0x8c1430, WOOD); m.add(cone((0, 1.6, .85), (0, 1.6, 1.45), .2, 0, 4), 0xff4d6a, METAL, angle=20)
    trims(m); return m


def brazier():
    m = Model('brazier', .55).node('base'); footing(m, 1.0, .34, 0x8a7f96, 0x5a5068)
    m.add(lathe([(.5, .3), (.52, .4), (.24, .6), (.2, .95), (.3, 1.08)], 18), 0x4a4358, METAL, bevel=.012)
    m.add(lathe([(.22, 1.0), (.5, 1.1), (.72, 1.36), (.76, 1.5), (.7, 1.52), (.6, 1.4), (0, 1.38)], 26), 0x5f5672, METAL, bevel=.01); m.add(hoop((0, 1.49, 0), .74, .05, seg=26), GOLDC, GOLD)
    for i in range(4):
        a = i * math.tau / 4 + .78; m.add(tube([(math.sin(a) * .7, 1.42, math.cos(a) * .7), (math.sin(a) * 1.0, 1.5, math.cos(a) * 1.0), (math.sin(a) * .98, 1.86, math.cos(a) * .98)], [.09, .07, .01], 8), GOLDC, GOLD)
    for i in range(11):
        a = i * 2.4; r = .12 * math.sqrt(i) * 1.35; m.add(boulder((math.sin(a) * r, 1.46, math.cos(a) * r), .13, seed=i), 0x3a2a3a if i % 2 else 0xff7a1a, STONE if i % 2 else GLOW, bevel=.01)
    m.node('head', (0, 1.45, 0))
    for i, (x, z, h, r, c) in enumerate([(0, 0, 1.15, .36, 0xff6a14), (.27, .1, .75, .22, 0xff8f1f), (-.25, .16, .7, .22, 0xff8f1f), (.02, -.28, .8, .22, 0xff8f1f), (0, .2, .7, .2, 0xffd23d), (0, 0, 1.0, .2, 0xffe88a)]):
        m.add(lathe([(0, 0), (r * .8, h * .12), (r, h * .3), (r * .62, h * .58), (r * .22, h * .85), (0, h)], 14, xf((x, 1.45, z), (0, 0, x * -.35))), c, GLOW)
    trims(m); return m


def drum():
    m = Model('drum', .55).node('base'); footing(m)
    for s in (-1, 1):
        m.add(rbox((.17, 2.0, .2), (s * .88, 1.25, 0), (0, 0, s * -.05)), 0xd63a4a, WOOD, bevel=.045); m.add(rbox((.3, .2, .8), (s * .9, .4, 0)), 0x8c1430, WOOD, bevel=.05); m.add(ball((s * .84, 2.3, 0), .11, d=2), GOLDC, GOLD)
    m.add(tube([(-1.2, 2.3, 0), (-.7, 2.1, 0), (0, 2.05, 0), (.7, 2.1, 0), (1.2, 2.3, 0)], [.07, .11, .12, .11, .07], 10), 0xd63a4a, WOOD)
    m.node('head', (0, 1.15, 0))
    tilt = xf((0, 1.18, 0), (math.pi / 2 - .35, 0, 0))
    m.add(lathe([(.52, -.42), (.66, -.2), (.7, 0), (.66, .2), (.52, .42)], 28, tilt), 0xb5743c, WOOD, to=0x8c4a22)
    for s in (-1, 1):
        m.add(lathe([(.55, s * .4), (.56, s * .46), (0, s * .48)] if s > 0 else [(0, -.48), (.56, -.46), (.55, -.4)], 28, tilt), 0xfff1d6, LEATHER)
        m.add(hoop((0, 0, 0), .56, .05, seg=26), GOLDC, GOLD); q = m.nodes['head'].pop(); mt = np.array(tilt @ xf((0, s * .4, 0))); m.nodes['head'].append((q[0] @ mt[:3, :3].T + mt[:3, 3], q[1] @ mt[:3, :3].T, q[2], q[3]))
    m.add(plate([(.2 * math.sin(a) * (1 if i % 2 else .45), .2 * math.cos(a) * (1 if i % 2 else .45)) for i in range(10) for a in [i * math.tau / 10]], .03, tilt @ xf((0, .49, 0), (-math.pi / 2, 0, 0))), 0xff4d6a, CLOTH)
    trims(m); return m


def storm():
    m = Model('storm', .55).node('base'); footing(m, 1.0, .34, 0xa79ad6, 0x6a5aa8)
    m.add(lathe([(.6, .3), (.56, .5), (.3, .8), (.22, 1.4), (.18, 2.1), (.26, 2.2), (0, 2.22)], 8), 0x6f5fc0, STONE, bevel=.02, angle=25, to=0x43367f)
    pts = [(math.sin(i * .8) * (.52 - i * .021), .55 + i * .115, math.cos(i * .8) * (.52 - i * .021)) for i in range(15)]
    m.add(tube(pts, .05, 8), 0xffa04a, METAL)
    for i in range(3):
        a = i * math.tau / 3; m.add(tube([(math.sin(a) * .2, 2.1, math.cos(a) * .2), (math.sin(a) * .48, 2.3, math.cos(a) * .48), (math.sin(a) * .44, 2.72, math.cos(a) * .44), (math.sin(a) * .24, 2.95, math.cos(a) * .24)], [.07, .065, .05, .012], 8), GOLDC, GOLD)
    m.node('head', (0, 2.55, 0)); m.add(ball((0, 2.55, 0), .26), 0xbdf3ff, GLOW)
    m.add(hoop((0, 2.55, 0), .4, .025, (.5, 0, .3), 24), 0x6fe8ff, GLOW)
    trims(m, .8); return m


TOWERS = [archer, tribesman, frost, catapult, ballista, brazier, drum, storm]

# ---------- shots, items, loot ----------

def one(name, build, lod=.5):
    def f():
        m = Model(name, lod).node('all'); build(m); return m
    return f


def b_arrow(m):
    m.add(cap((0, 0, -.42), (0, 0, .34), .022, .022, 6), 0xfff1d6, WOOD); m.add(cone((0, 0, .32), (0, 0, .56), .07, 0, 6), STEEL, METAL)
    for i in range(3): m.add(rbox((.012, .16, .22), (math.sin(i * 2.09) * .06, math.cos(i * 2.09) * .06, -.34), (0, 0, -i * 2.09)), 0xff4d4d, CLOTH)
def b_dart(m):
    m.add(cone((0, 0, -.1), (0, 0, .34), .045, 0, 8), 0xe0a85a, WOOD); m.add(ball((0, 0, -.16), .09, (1, 1, 1.3), d=2), 0xff4d4d, CLOTH)
def b_boulder(m): m.add(boulder((0, 0, 0), .34, seed=5), 0x9aa3b8, STONE, bevel=.025)
def b_trap(m):
    m.add(lathe([(.62, 0), (.66, .05), (.6, .1), (0, .11)], 24), 0x5b6478, METAL)
    for r, n in ((.48, 10), (.22, 5)):
        for i in range(n): a = i * math.tau / n; m.add(cone((math.sin(a) * r, .08, math.cos(a) * r), (math.sin(a) * r * 1.05, .52, math.cos(a) * r * 1.05), .075, 0, 8), STEEL, METAL)
    m.add(hoop((0, .08, 0), .63, .05, seg=24), 0xff4d4d, METAL)
def b_bomb(m):
    m.add(lathe([(.3, 0), (.38, .12), (.42, .4), (.38, .68), (.3, .8), (0, .8)], 22), 0xd63a4a, WOOD, to=0x8c1430)
    for y in (.16, .64): m.add(hoop((0, y, 0), .395, .035, seg=22), STEEL, METAL)
    m.add(plate([(-.05, .13), (.05, .13), (.12, 0), (.05, -.13), (-.05, -.13), (-.12, 0)], .04, xf((0, .4, .42))), 0xffe88a, GLOW)
    m.add(tube([(0, .78, 0), (.05, .92, 0), (.14, .98, .04)], .025, 6), 0xfff1d6, CLOTH); m.add(ball((.16, 1.0, .05), .07, d=2), 0xffb01f, GLOW)
def b_flask(m):
    m.add(lathe([(0, 0), (.3, .02), (.42, .22), (.38, .42), (.16, .6), (.13, .78), (.18, .8), (.18, .86), (0, .86)], 24), 0x6fdcff, GEM, to=0x2f8ff0); m.add(cap((0, .84, 0), (0, .98, 0), .11, .1, 12), W1, WOOD)
    for x, y, z in ((-.12, .3, .36), (.12, .2, .38), (.05, .42, .33)): m.add(ball((x, y, z), .05, d=2), 0xffffff, GLOW)
def b_volley(m):
    for i in (-1, 0, 1):
        k = xf((i * .24, .1 + (i == 0) * .15, 0), (0, 0, -i * .28)); m.add(cap(k @ V(0, 0, 0), k @ V(0, .8, 0), .035, .035, 8), 0xfff1d6, WOOD); m.add(cone(k @ V(0, 0, 0), k @ V(0, -.3, 0), .12, 0, 4), STEEL, METAL, angle=20)
        for s in (-1, 1): m.add(rbox((.12, .24, .02), k @ V(s * .06, .72, 0), (0, 0, s * .5 - i * .28)), 0xff4d4d, CLOTH, bevel=.008)


def logs(c, end):
    def f(m):
        for x, y in ((-.21, .2), (.21, .2), (0, .55)):
            m.add(cap((x, y, -.42), (x, y, .42), .19, .19, 14) if False else lathe([(.18, 0), (.2, .03), (.2, .87), (.18, .9)], 16, aim((x, y, -.45), (x, y, .45))), c, WOOD)
            for z, q in ((.456, 0), (-.456, 0)):
                for r, cc in ((.17, end), (.11, c), (.07, end)): m.add(lathe([(r, 0), (r, .012 + (.17 - r) * .08), (0, .012 + (.17 - r) * .08)], 16, aim((x, y, z), (x, y, z * 1.2))), cc, WOOD)
    return f
def rocks(c, spot=None, surf=STONE):
    def f(m):
        for i, (x, y, z, r) in enumerate([(-.16, .3, 0, .34), (.3, .2, .12, .24), (.05, .16, .36, .19)]): m.add(boulder((x, y, z), r, seed=11 + i), c, surf, bevel=.025)
        if spot:
            for i, p in enumerate([(-.3, .42, .24), (-.05, .34, .31), (-.14, .6, .1), (.36, .28, .3), (.12, .24, .5)]): m.add(boulder(p, .085, seed=i), spot, GOLD if spot != 0xff7a1a else GLOW, bevel=.01)
    return f
def b_crystal(m):
    for i, (x, z, h, r) in enumerate([(0, 0, 1, .2), (.24, .08, .66, .14), (-.24, .05, .72, .15), (.05, .25, .5, .12)]): m.add(lathe([(r * .7, 0), (r, h * .3), (r * .9, h * .7), (0, h)], 6, xf((x, 0, z), (z * .8, 0, -x * 1.1))), 0xff7ae0, GEM, bevel=.01, angle=20, to=0xa03aff)
def b_coin(m):
    k = xf((0, .42, 0), (math.pi / 2, 0, 0)); m.add(lathe([(.36, -.06), (.42, -.045), (.42, .045), (.36, .06), (.33, .035), (0, .035)], 30, k), GOLDC, GOLD)
    m.add(plate([(.2 * math.sin(a) * (1 if i % 2 == 0 else .45), .2 * math.cos(a) * (1 if i % 2 == 0 else .45)) for i in range(10) for a in [i * math.tau / 10]], .09, xf((0, .42, .02))), 0xffe88a, GOLD, bevel=.012)

# ---------- scenery ----------

def crown_of_leaves(m, c, light, puffs, seed=0):
    for i, (x, y, z, r) in enumerate(puffs): m.add(rough(ball((x, y, z), r, (1, .88, 1)), r * .22, 2.6 / r, seed + i), light if i % 2 else c, LEAF, to=c, angle=180, keep=.9)
def tree(c, light, seed):
    def f(m):
        m.add(tube([(0, -.1, 0), (.05, .5, 0), (-.03, 1.1, .03), (0, 1.6, 0)], [.26, .17, .15, .12], 10), 0x9a6038, WOOD, to=0x6b3f26)
        m.add(tube([(0, .95, 0), (.3, 1.35, .05), (.5, 1.6, .1)], [.1, .08, .05], 8), 0x9a6038, WOOD)
        crown_of_leaves(m, c, light, [(0, 2.05, 0, .85), (.62, 1.85, .15, .52), (-.6, 1.8, .1, .56), (.1, 1.75, .62, .5), (-.05, 1.8, -.6, .52), (.1, 2.6, .05, .52)], seed)
    return f
def b_pine(m):
    m.add(cap((0, -.1, 0), (0, .8, 0), .2, .15, 10), 0x8c5a33, WOOD)
    for i, (y, r, h) in enumerate([(.55, 1.05, 1.1), (1.2, .84, 1.0), (1.8, .62, .9), (2.35, .4, .8)]):
        n = 11; pts = [(r * (1 if k % 2 else .8), 0) for k in range(n)]
        m.add(lathe([(r * .3, .1), (r, 0), (r * .96, .1), (r * .45, h * .55), (0.02, h)], 18, xf((0, y, 0))), 0x2fae6a if i % 2 else 0x249a62, LEAF, to=0x0f6e52, angle=60)
def b_bush(m): crown_of_leaves(m, 0x3fae4a, 0x6bd05a, [(0, .3, 0, .42), (.4, .22, .1, .3), (-.38, .22, .06, .32), (.05, .2, .35, .28)], 4); [m.add(ball(p, .05, d=1), 0xff5a7a, WET) for p in ((.1, .62, .22), (-.3, .46, .26), (.42, .44, .26), (-.1, .4, .42), (.2, .36, .48))]
def b_rock(m): m.add(boulder((0, .22, 0), .5, (1.15, .8, 1), 31), 0xb4bccb, STONE, bevel=.04, to=0x7d879c); m.add(boulder((.5, .12, .2), .24, seed=33), 0xc9cfdb, STONE, bevel=.025)
def b_flower(c):
    def f(m):
        for x, z, h in ((0, 0, .42), (.2, .12, .32), (-.16, .16, .3)):
            m.add(tube([(x, 0, z), (x * 1.15, h * .5, z), (x * 1.3, h, z)], [.018, .015, .013], 5), 0x3fae4a, LEAF)
            for i in range(6): a = i * math.tau / 6; m.add(ball((x * 1.3 + math.sin(a) * .06, h, z + math.cos(a) * .06), .045, (1, .5, 1), d=1), c, CLOTH)
            m.add(ball((x * 1.3, h + .015, z), .035, d=1), 0xffc23d, CLOTH)
    return f
def b_grass(m):
    for i in range(7):
        a = i * 2.4; r = .05 + .02 * i; x, z = math.sin(a) * r, math.cos(a) * r; h = .3 + .12 * (i % 3) / 2
        o = [(-.03, 0), (.03, 0), (.022, h * .5), (0, h), (-.022, h * .5)]
        m.add(plate(o, .001, xf((x, 0, z), (.28, a, 0))), 0x9be05a, LEAF, to=0x4fae3e)
def b_shroom(c, cap_glow):
    def f(m):
        for x, z, k in ((0, 0, 1), (.32, .12, .6), (-.24, .2, .45)):
            m.add(lathe([(.11, 0), (.08, .2), (.09, .45)], 12, xf((x, 0, z), s=k)), 0xf6ecd8, SKIN)
            m.add(lathe([(.1, .42), (.36, .38), (.4, .44), (.3, .64), (.12, .74), (0, .76)], 20, xf((x, 0, z), s=k)), c, (.3, 0, .55) if cap_glow else WET)
            for i in range(5): a = i * 1.3; m.add(ball((x + math.sin(a) * .23 * k, .62 * k, z + math.cos(a) * .23 * k), .045 * k, (1, .6, 1), d=1), 0xffffff, GLOW)
    return f
def b_swamptree(m):
    m.add([tube([(0, -.2, 0), (.1, .7, 0), (-.08, 1.6, .05), (.12, 2.5, 0)], [.36, .22, .19, .13], 10)] + [tube([(0, .5, 0), (math.sin(a) * .5, .1, math.cos(a) * .5), (math.sin(a) * .8, -.25, math.cos(a) * .8)], [.15, .12, .05], 8) for a in (.5, 2, 3.4, 5)] + [tube([(0, 1.7, 0), (s * .5, 2.2, .1), (s * 1.0, 2.4, 0)], [.13, .1, .04], 8) for s in (-1, 1)], 0x7a6a72, WOOD, blend=.05, keep=.5, to=0x4a3f50)
    crown_of_leaves(m, 0x2f8f7a, 0x55b88a, [(.15, 2.8, 0, .72), (.95, 2.5, .05, .5), (-.95, 2.5, .05, .52), (0, 2.6, .55, .45)], 9)
    for i in range(9):
        a = i * .7; m.add(tube([(math.sin(a) * .85, 2.4, math.cos(a) * .5), (math.sin(a) * .9, 2.0, math.cos(a) * .55), (math.sin(a) * .87, 1.55 - .2 * (i % 2), math.cos(a) * .52)], [.05, .035, .008], 6), 0x55b88a, LEAF)
def b_deadtree(m):
    m.add([tube([(0, -.2, 0), (.06, .8, 0), (-.05, 1.7, 0), (.2, 2.6, .1)], [.3, .19, .14, .03], 9), tube([(0, 1.1, 0), (.5, 1.6, .1), (.6, 2.2, 0)], [.12, .08, .015], 8), tube([(0, 1.5, 0), (-.45, 1.9, -.1), (-.75, 2.4, 0)], [.1, .07, .015], 8)], 0x4a3a4a, WOOD, blend=.045, keep=.5)
def b_lily(m):
    for x, z, r in ((0, 0, .36), (.5, .25, .25)): m.add(lathe([(r, 0), (r * 1.03, .02), (0, .03)], 18, xf((x, 0, z))), 0x5fd07a, LEAF)
    for i in range(10): a = i * math.tau / 5 + (i // 5) * .6; m.add(ball((math.sin(a) * .09, .1 + .05 * (i // 5), math.cos(a) * .09), .075, (.6, 1.1, .6), (math.cos(a) * .5, 0, -math.sin(a) * .5), 1), 0xff9ad0, CLOTH)
def b_reed(m):
    for i in range(6): a = i * 2.4; x, z, h = math.sin(a) * .18, math.cos(a) * .18, .9 + .25 * (i % 3); m.add(tube([(x, 0, z), (x * 1.2, h * .6, z), (x * 1.5, h, z)], [.02, .017, .012], 5), 0x6fb05a, LEAF); i % 2 or m.add(cap((x * 1.35, h * .82, z), (x * 1.5, h * 1.02, z), .045, .045, 8), 0x8c5a33, CLOTH)
def b_tent(m):
    m.add(lathe([(1.15, 0), (1.1, .1), (.55, 1.1), (.12, 1.9), (0, 1.92)], 7), 0xd63a4a, CLOTH, bevel=.04, angle=30, to=0x8c1430); m.add(plate([(-.32, 0), (.32, 0), (0, .95)], .1, xf((0, 0, .93), (-.45, 0, 0))), 0x3a1a24, CLOTH)
    m.add(tube([(-.1, 1.7, 0), (.12, 2.3, 0)], [.045, .035], 6), W2, WOOD); m.add(plate([(0, 0), (.6, -.12), (0, -.32)], .03, xf((.1, 2.28, 0))), GOLDC, CLOTH)
def b_hut(m):
    planks(m, .95, .95, 0, 1.1, 13, 3); m.add(rough(lathe([(1.45, .95), (1.4, 1.1), (.8, 1.75), (.15, 2.35), (0, 2.38)], 22), .06, 5), 0xd9b04a, CLOTH, to=0x9a7430); m.add(rbox((.5, .8, .12), (0, .4, .95)), 0x3a2a26, WOOD, bevel=.05)
    for s in (-1, 1): m.add(tube([(s * .1, 2.3, 0), (s * .4, 2.6, 0), (s * .3, 2.95, 0)], [.08, .06, .01], 8), BONE, SKIN)
def b_spire(m):
    for i, (x, z, h, r) in enumerate([(0, 0, 2.6, .55), (.6, .25, 1.6, .4), (-.55, .2, 1.2, .38)]): m.add(rough(lathe([(r, -.2), (r * .8, h * .3), (r * .5, h * .7), (0.03, h)], 7, xf((x, 0, z), (0, i, x * .1))), .08, 2, i), 0x4a3a55, STONE, bevel=.03, angle=25, to=0x2a1d32); m.add(ball((x, .12, z), r * .98, (1, .3, 1), d=2), 0xff6a14, GLOW)
def b_bones(m):
    for i in range(4):
        z = i * .38 - .5; h = .9 - abs(i - 1.5) * .16
        for s in (-1, 1): m.add(tube([(0, .05, z), (s * .5 * h, .35 * h, z), (s * .48 * h, .85 * h, z + .05), (s * .16, 1.05 * h, z + .1)], [.07, .065, .05, .015], 7), BONE, SKIN)
    m.add(cap((0, .06, -.8), (0, .06, .85), .07, .07, 8), BONE, SKIN)
def b_portal(m):
    for i in range(15):
        a = (i - 7) * .262; m.add(rbox((.4, .42, .5), (math.sin(a) * 1.45, 1.25 + math.cos(a) * 1.45, 0), (0, 0, -a)), 0x8f86a8 if i % 2 else 0x6f6690, STONE, bevel=.06)
    for s in (-1, 1): m.add(rbox((.72, .5, .8), (s * 1.5, .2, 0)), 0x5a5078, STONE, bevel=.08); m.add(cone((s * 1.5, .45, .2), (s * 1.62, 1.1, .3), .13, .01, 6), 0xc77aff, GEM, angle=20)
    m.add(plate([(-.16, .2), (.16, .2), (.12, -.14), (0, -.3), (-.12, -.14)], .12, xf((0, 2.75, .26))), 0xffc23d, GOLD, bevel=.02)
def b_camp(m):
    """The stone platform you defend, with a banner and a gate behind."""
    m.add(lathe([(2.35, -.5), (2.4, .0), (2.25, .16), (0, .18)], 34), 0x9aa3b8, STONE, bevel=.03)
    for i in range(18):
        a = i * math.tau / 18; m.add(rbox((.74, .24, .5), (math.sin(a) * 2.1, .1, math.cos(a) * 2.1), (0, a, 0)), 0xd9deea if i % 2 else 0xc2c9d8, STONE, bevel=.05)
    for r, n, c in ((1.45, 12, 0xc9cfdb), (.75, 7, 0xd9deea)):
        for i in range(n): a = (i + .5) * math.tau / n; m.add(rbox((math.tau * r / n * .92, .1, .6), (math.sin(a) * r, .16, math.cos(a) * r), (0, a, 0), .96), c if i % 2 else 0xb4bccb, STONE, bevel=.035)
    for s in (-1, 1):
        x, z = s * 1.55, 1.75
        m.add(lathe([(.42, 0), (.38, .2), (.32, .3), (.3, 1.9), (.4, 2.05), (.42, 2.25), (0, 2.26)], 10, xf((x, 0, z))), 0xc9cfdb, STONE, bevel=.025, angle=25, to=0x8b93a8)
        for i in range(5): a = i * math.tau / 5; m.add(rbox((.2, .22, .14), (x + math.sin(a) * .33, 2.34, z + math.cos(a) * .33), (0, a, 0)), 0xd9deea, STONE, bevel=.03)
        m.add(cone((x, 2.25, z), (x, 2.7, z), .16, 0, 10), 0xffb01f, GLOW); m.add(ball((x, 2.36, z), .17, d=2), 0xff7a1a, GLOW)
        f = lambda u, v, x=x: ((u - .5) * .5 + x, 1.8 - v * 1.15 - (.13 * (1 - abs(u - .5) * 2) if v == 1 else 0), z - .36 - .04 * math.sin(v * 5)); m.add(sheet(f, 6, 8, .03), 0x2f8ff0, CLOTH, to=0x1c5fc0, angle=70); m.add(cap((x - .3, 1.82, z - .36), (x + .3, 1.82, z - .36), .03, .03, 8), GOLDC, GOLD)
        m.add(ball((x, 1.3, z - .4), .12, (1, 1, .3), d=2), GOLDC, GOLD)
def b_pad(m):
    m.add(lathe([(1.0, -.3), (1.04, .02), (.98, .08), (.78, .09), (.76, .04), (0, .04)], 32), 0xb98a5a, STONE)
    for i in range(12): a = i * math.tau / 12; m.add(rbox((.48, .2, .26), (math.sin(a) * .93, .05, math.cos(a) * .93), (0, a, 0), .94), 0xe2e6f0 if i % 2 else 0xc9cfdb, STONE, bevel=.05)
def b_isle(m):
    m.add(rough(lathe([(0, -3.2), (.7, -2.3), (1.6, -1.1), (2.5, -.3), (2.6, 0), (2.4, .12), (0, .3)], 22), .28, 1.2), 0x9a7f96, STONE, to=0x5a4a78); m.add(rough(lathe([(2.62, -.12), (2.72, .04), (2.4, .24), (0, .42)], 26), .1, 1.5), 0x7ed957, LEAF)
    for x, z, s in ((-.9, .2, .75), (.7, -.4, .95), (.3, .9, .5)):
        m.add(cap((x, .3, z), (x, .3 + s * .8, z), .1 * s, .08 * s, 8), 0x8c5a33, WOOD); m.add(rough(ball((x, .3 + s * 1.4, z), .7 * s), .12, 3), 0x3fae4a, LEAF)
def b_cloud(m): m.add([ball((x, y, z), r) for x, y, z, r in ((0, 0, 0, 1), (1.1, -.15, .1, .75), (-1.15, -.12, 0, .8), (.45, .45, -.1, .7), (-.5, .4, .1, .6), (1.9, -.3, 0, .45), (-1.95, -.28, .1, .5))], 0xffffff, CLOTH, blend=.13, keep=.5, to=0xcfe6ff)


WORLD = [one('arrow', b_arrow), one('dart', b_dart), one('boulder', b_boulder), one('trap', b_trap), one('bomb', b_bomb), one('flask', b_flask), one('volley', b_volley),
         one('wood', logs(0x9a6038, 0xf2cf9a)), one('mahogany', logs(0x7a2c22, 0xe08a5a)), one('stone', rocks(0xb4bccb)), one('coal', rocks(0x3d3a4c, surf=WET)), one('ore', rocks(0x9a8a86, 0xffa04a)), one('crystal', b_crystal), one('coin', b_coin, .8),
         one('oak', tree(0x3fae3a, 0x86d84a, 1), .7), one('blossom', tree(0xff8ab8, 0xffc2dc, 7), .7), one('autumn', tree(0xf08a24, 0xffc23d, 12), .7), one('pine', b_pine), one('bush', b_bush, .7), one('rock', b_rock),
         one('daisy', b_flower(0xffffff), .7), one('poppy', b_flower(0xff5a7a), .7), one('bluebell', b_flower(0x7a8cff), .7), one('grass', b_grass, 1),
         one('shroom', b_shroom(0x4ae8d8, True)), one('redshroom', b_shroom(0xff4d6a, False)), one('swamptree', b_swamptree), one('deadtree', b_deadtree), one('lily', b_lily, .7), one('reed', b_reed, .7),
         one('tent', b_tent), one('hut', b_hut), one('spire', b_spire), one('bones', b_bones), one('portal', b_portal), one('camp', b_camp), one('pad', b_pad), one('isle', b_isle), one('cloud', b_cloud)]
