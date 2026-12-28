"""The hero and every monster. Limbs pivot at the joints so the game can animate them."""
from kit import *

BROWN, DARK, STEEL, GOLDC, BONE, INK = 0x7a4a2a, 0x3a2a26, 0xb9c4d2, 0xffc23d, 0xfff1d6, 0x1b1724


def legs(m, skin, boot, h=.52, w=.18, r=.13, trousers=None):
    for name, s in (('legL', -1), ('legR', 1)):
        m.node(name, (s * w, h, 0))
        m.add(cap((s * w, h, 0), (s * w, .17, .01), r * 1.08, r * .85), trousers or skin, CLOTH if trousers else SKIN)
        m.add([ball((s * w, .1, .02), r * 1.12, (1, .85, 1)), ball((s * w, .085, .16), r * 1.02, (1.05, .72, 1.25))], boot, LEATHER, blend=.03, keep=.5)
        m.add(hoop((s * w, .2, .01), r * .98, .035, seg=18), boot, LEATHER)


def arm(m, side, x, y, skin, sleeve=None, r=.11, n=.48, cuff=None, hand=1.0):
    s = -1 if side == 'armL' else 1
    m.node(side, (s * x, y, 0))
    e, w = (s * (x + .07), y - n * .5, 0), (s * (x + .05), y - n * .92, .07)
    m.add([cap((s * x, y, 0), e, r * 1.12, r * .95), cap(e, w, r * .95, r * 1.05)], sleeve or skin, CLOTH if sleeve else SKIN, blend=.028, keep=.45)
    h = (w[0], w[1] - .1, w[2] + .03)
    m.add([ball(h, r * 1.18 * hand)] + [cap((h[0] + k * r * .55, h[1] - .02, h[2] + r * .7), (h[0] + k * r * .5, h[1] - r * .8, h[2] + r * .75), r * .4 * hand) for k in (-1, 0, 1)] + [cap(h, (h[0] - s * r * 1.1, h[1] - .03, h[2] + r * .5), r * .42 * hand)], skin, SKIN, blend=.022, keep=.4)
    if cuff:
        m.add(lathe([(r * 1.25, 0), (r * 1.42, .03), (r * 1.4, .16), (r * 1.2, .19)], 16, aim(w, e)), cuff, LEATHER if cuff in (BROWN, DARK) else METAL)
    return h


def eyes(m, x, y, z, r, iris=0xffc23d, white=0xffffff, lid=None, look=(0, 0), angry=0):
    for s in (-1, 1):
        m.add(ball((s * x, y, z), r, (1, 1.08, .75)), white, EYE)
        m.add(ball((s * x + look[0], y + look[1], z + r * .5), r * .56, (1, 1.05, .6), d=2), iris, EYE)
        m.add(ball((s * x + look[0], y + look[1], z + r * .74), r * .3, (1, 1.05, .5), d=2), INK, EYE)
        m.add(ball((s * x + r * .22, y + r * .32, z + r * .92), r * .12, d=1), 0xffffff, GLOW)
        if lid is not None:
            m.add(ball((s * x, y + r * .72, z + r * .04), r * 1.1, (1.12, .52, .95), (0, 0, -s * angry)), lid, SKIN)


def club(m, at, n=1.0, r=.17, spikes=True, wood=0x8c5a33):
    a, b = V(at) + V(0, .02, -.18), V(at) + V(0, .1, n)
    m.add(rough(cap(a, b, .06, r, 14), .03, 5), wood, WOOD, to=0x5f3a22)
    for t in (.62, .9):
        p = a.lerp(b, t); k = .06 + (r - .06) * t + .012
        m.add(lathe([(k, -.04), (k * 1.1, -.03), (k * 1.1, .03), (k, .04)], 14, aim(p, b)), STEEL, METAL)
    if spikes:
        for i in range(7):
            t, q = .7 + (i % 2) * .16, i * 2.4
            p = a.lerp(b, t); d = V(math.cos(q), math.sin(q), 0); k = .06 + (r - .06) * t
            m.add(cone(p + d * k * .8, p + d * (k + .12), .035, 0, 8), BONE, SKIN)


def cape(m, colour, w=.42, top=1.1, bottom=.16, back=-.2, flare=.28, trim=None):
    f = lambda u, v: ((u - .5) * 2 * w * (1 + v * .45), top - v * (top - bottom) - .04 * math.cos(u * math.pi * 4) * v, back - v * flare - .1 * math.cos((u - .5) * math.pi) + .06 + .05 * math.cos(u * 21) * v)
    m.add(sheet(f, 20, 9, .035), colour, CLOTH, angle=70)
    if trim:
        m.add(tube([f(u / 14, 1) for u in range(15)], .028, 6), trim, GOLD)


def crown(m, y, r, z=0, gem=0xff3d5a):
    m.add(lathe([(r, 0), (r * 1.06, .02), (r * 1.1, .13), (r * 1.02, .14), (r * .95, .02)], 24, xf((0, y, z))), GOLDC, GOLD)
    for i in range(7):
        a = i * math.tau / 7; p = V(math.sin(a) * r * 1.05, y + .1, math.cos(a) * r * 1.05 + z)
        m.add(cone(p, p + V(math.sin(a) * .05, .2, math.cos(a) * .05), .075, .012, 8), GOLDC, GOLD, bevel=.008)
        m.add(ball(p + V(math.sin(a) * .055, .22, math.cos(a) * .055), .036, d=2), gem if i % 2 else 0x43c8ff, GEM)


def shoulder(m, side, x, y, r, colour=STEEL, spike=True):
    s = -1 if side == 'armL' else 1
    m.node(side)
    m.add([lathe([(r, -.02), (r * 1.02, .03), (r * .85, r * .55), (r * .45, r * .85), (0, r * .95)], 20, xf((s * x, y, 0), (0, 0, -s * .45)))], colour, GOLD if colour == GOLDC else METAL)
    m.add(hoop((s * x, y, 0), r, .03, (0, 0, -s * .45)), GOLDC if colour != GOLDC else 0xc98a1b, GOLD)
    if spike:
        m.add(cone((s * (x + .06), y + r * .7, 0), (s * (x + .2), y + r * 1.75, 0), .07, 0, 10), BONE, SKIN)


def belt(m, y, r, z=.02, buckle=GOLDC, squash=.92):
    m.add(lathe([(r, -.06), (r * 1.05, -.045), (r * 1.05, .045), (r, .06)], 24, xf((0, y, z)), squash), BROWN, LEATHER)
    m.add(rbox((.17, .15, .06), (0, y, z + r * squash * 1.05)), buckle, GOLD, bevel=.02)


def goblin_head(m, skin, y=1.2, big=1, lid=None):
    m.node('head', (0, y, 0))
    c = y + .2
    m.add([ball((0, c + .03, 0), .34, (1.08, .95, .95)), ball((0, c - .12, .12), .23, (1.15, .7, .95)), ball((-.17, c - .04, .16), .12), ball((.17, c - .04, .16), .12), ball((0, c + .13, .2), .16, (1.7, .5, .7))], skin, SKIN, blend=.036, keep=.42)
    for s in (-1, 1):
        t = V(s * .78, c + .22, -.12)
        m.add([cone((s * .24, c + .04, -.02), t, .17, .01, 14)], skin, SKIN, to=0xd98a7a, sub=0)
        m.add(cone((s * .3, c + .055, .035), t.lerp(V(s * .3, c + .05, 0), .22) + V(0, 0, .035), .1, .005, 10), 0xe08f86, SKIN)
        m.add(hoop((s * .56, c + .06, -.06), .055, .014, (1.4, 0, .3), 18), GOLDC, GOLD)
    m.add([cap((0, c + .02, .3), (0, c - .08, .52), .085, .05), ball((0, c + .0, .33), .1)], skin, SKIN, blend=.025, keep=.6)
    eyes(m, .145, c + .06, .27, .095, 0xffb300, 0xfff6c9, lid or skin, angry=-.42)
    m.add(tube([(-.17, c - .15, .27), (0, c - .19, .34), (.17, c - .15, .27)], [.02, .028, .02], 6), 0x4a1f2a, SKIN)
    for x in (-.1, .1):
        m.add(cone((x, c - .17, .325), (x, c - .06, .345), .032, .004, 8), BONE, SKIN)


def goblin(name='goblin', skin=0x7ed038):
    m = Model(name, .3); legs(m, skin, BROWN)
    m.node('body', (0, .5, 0))
    m.add([ball((0, .78, 0), .29, (1, 1.05, .9)), ball((0, .62, .05), .27, (1.05, .85, .95)), ball((0, 1.02, 0), .2)], skin, SKIN, blend=.035, keep=.4)
    m.add(lathe([(.3, .5), (.335, .56), (.33, .72), (.31, .92), (.24, 1.05), (.2, 1.06)], 22, None, .95), 0xc9622f, LEATHER, bevel=.01, to=0x8c3d22)
    m.add(lathe([(.4, .4), (.36, .5), (.3, .6)], 9, None, .95), 0x8c3d22, LEATHER, bevel=.015)
    belt(m, .62, .335)
    # A round shield on the back, because players mostly see monsters from behind
    m.add(lathe([(0, .0), (.3, .02), (.34, .05), (.34, .09), (.29, .1), (.2, .12), (0, .15)], 26, xf((0, .86, -.27), (-math.pi / 2 - .12, 0, 0))), 0x2f8fd6, WOOD, bevel=.008)
    m.add(hoop((0, .85, -.36), .32, .035, (math.pi / 2 - .12, 0, 0), 24), STEEL, METAL)
    m.add(ball((0, .87, -.4), .1, (1, 1, .6)), GOLDC, GOLD)
    arm(m, 'armL', .34, 1, skin, cuff=BROWN); h = arm(m, 'armR', .34, 1, skin, cuff=BROWN); club(m, h, .72, .14)
    goblin_head(m, skin)
    return m


def shaman():
    skin = 0x5fcf8a
    m = Model('shaman'); legs(m, skin, DARK)
    m.node('body', (0, .5, 0))
    m.add(lathe([(.46, .2), (.47, .24), (.38, .5), (.32, .75), (.27, 1), (.15, 1.1)], 24, None, .92), 0x7a3fb8, CLOTH, to=0x4b2380, bevel=.01)
    m.add(hoop((0, .24, 0), .45, .03, seg=22, s=(1, 1, .92)), GOLDC, GOLD); belt(m, .66, .35)
    cape(m, 0x3e1d70, .3, 1.08, .25, -.3, .2, GOLDC)
    for i in range(7):
        a = -1.1 + i * .37
        m.add(cone((math.sin(a) * .27, 1.03, math.cos(a) * .25), (math.sin(a) * .33, .88, math.cos(a) * .33), .035, 0, 8), BONE, SKIN)
    arm(m, 'armL', .32, 1, skin, 0x7a3fb8); h = arm(m, 'armR', .32, 1, skin, 0x7a3fb8)
    x, y, z = h
    m.add(tube([(x, y - .45, z + .03), (x, y, z + .03), (x + .03, y + .5, z + .03), (x, y + .8, z + .03)], [.035, .04, .035, .04], 8), 0x7a4a2a, WOOD)
    m.add(tube([(x, y + .75, z), (x - .17, y + .95, z), (x - .02, y + 1.2, z), (x + .16, y + 1.02, z)], [.04, .04, .03, .012], 8), 0x7a4a2a, WOOD)
    m.add(ball((x, y + .98, z + .02), .11), 0x6dffb0, GLOW)
    goblin_head(m, skin)
    m.add(lathe([(.3, 0), (.33, .04), (.28, .12), (.2, .3), (.1, .52), (0, .62)], 18, xf((0, 1.58, -.03), (-.25, 0, 0))), 0x7a3fb8, CLOTH, to=0x4b2380)
    for s in (-1, 1):
        m.add(tube([(s * .24, 1.62, 0), (s * .44, 1.76, -.02), (s * .4, 2, .02)], [.07, .05, .008], 8), BONE, SKIN)
    return m


def brute():
    skin = 0x5fb02e
    m = Model('brute', .32); legs(m, skin, DARK, w=.22, r=.17, trousers=0x5b4a63)
    m.node('body', (0, .5, 0))
    m.add([ball((0, .8, 0), .42, (1.05, 1, .9)), ball((0, 1.02, -.03), .33, (1.3, .8, .9)), ball((0, .66, .07), .37)], skin, SKIN, blend=.045, keep=.35)
    m.add(lathe([(.43, .52), (.47, .6), (.485, .8), (.47, .98), (.36, 1.16), (.25, 1.2)], 26, None, .95), STEEL, METAL, bevel=.012)
    for y in (.62, .84):
        m.add(hoop((0, y, 0), .485, .026, seg=24, s=(1, 1, .95)), GOLDC, GOLD)
    for i in range(3):
        m.add(cone((0, .72 + i * .19, -.44), (0, .82 + i * .2, -.7), .085, 0, 10), BONE, SKIN)
    belt(m, .54, .46)
    arm(m, 'armL', .5, 1.04, skin, r=.15, cuff=STEEL); h = arm(m, 'armR', .5, 1.04, skin, r=.15, cuff=STEEL)
    club(m, h, .95, .2); shoulder(m, 'armL', .52, 1.06, .24); shoulder(m, 'armR', .52, 1.06, .24)
    goblin_head(m, skin, 1.24)
    m.add(lathe([(.37, 0), (.39, .05), (.36, .2), (.24, .34), (0, .4)], 24, xf((0, 1.52, -.04), (-.12, 0, 0)), .98), STEEL, METAL)
    m.add(hoop((0, 1.55, -.04), .385, .03, (-.12, 0, 0), 24), GOLDC, GOLD)
    m.add(cone((0, 1.88, -.08), (0, 2.2, -.12), .07, 0, 10), BONE, SKIN)
    return m


def chief():
    skin = 0x9ad63c
    m = Model('chief'); legs(m, skin, DARK, w=.22, r=.17, trousers=0x7a2140)
    m.node('body', (0, .5, 0))
    m.add([ball((0, .78, .04), .46, (1.05, 1, .95)), ball((0, 1.04, -.02), .33, (1.3, .8, .9))], skin, SKIN, blend=.045, keep=.35)
    m.add(lathe([(.45, .5), (.5, .6), (.5, .78), (.45, .98), (.33, 1.16), (.24, 1.2)], 26, xf((0, 0, .02)), .96), 0xe03a3a, LEATHER, bevel=.012, to=0x8c1430)
    m.add(tube([(-.36, 1.12, .2), (-.1, .92, .47), (.2, .68, .5), (.42, .6, .28)], .045, 8), GOLDC, GOLD)
    belt(m, .56, .5); cape(m, 0xb01f4a, .5, 1.2, .1, -.42, .3, GOLDC)
    m.add([ball((math.sin(a) * .4, 1.16, math.cos(a) * .33 - .02), .13, d=2) for a in [i * .7 for i in range(9)]], 0xfff4e2, CLOTH, blend=.04, keep=.5)
    arm(m, 'armL', .52, 1.06, skin, r=.15, cuff=GOLDC); h = arm(m, 'armR', .52, 1.06, skin, r=.15, cuff=GOLDC)
    club(m, h, 1.1, .24); shoulder(m, 'armL', .54, 1.1, .25, GOLDC); shoulder(m, 'armR', .54, 1.1, .25, GOLDC)
    goblin_head(m, skin, 1.26); crown(m, 1.7, .3, -.02)
    return m


def ogre_head(m, skin, y, lid=None, tusk=1.0):
    m.node('head', (0, y, 0)); c = y + .16
    m.add([ball((0, c + .06, 0), .3, (1, .95, .95)), ball((0, c - .1, .13), .27, (1.15, .72, .95)), ball((0, c + .13, .19), .13, (2, .55, .8)), ball((0, c, .3), .1, (1.25, .85, .9))] +
          [cone((s * .24, c + .08, -.02), (s * .5, c + .2, -.06), .11, .03) for s in (-1, 1)], skin, SKIN, blend=.034, keep=.42)
    eyes(m, .125, c + .07, .24, .07, 0xff7a1a, 0xfff3c4, lid or skin, angry=-.35)
    m.add(tube([(-.2, c - .13, .27), (0, c - .1, .385), (.2, c - .13, .27)], [.018, .024, .018], 6), 0x3a1a24, SKIN)
    for s in (-1, 1):
        m.add(tube([(s * .16, c - .15, .31), (s * .2, c - .04, .37), (s * .18, c + .08 * tusk, .37)], [.05, .04, .008], 8), BONE, SKIN)


def ogre():
    skin = 0x3fb8a0
    m = Model('ogre', .32); legs(m, skin, BROWN, w=.23, r=.18)
    m.node('body', (0, .5, 0))
    m.add([ball((0, .8, .08), .47, (1.05, .98, 1)), ball((0, 1.08, -.05), .36, (1.35, .8, .95)), ball((0, .62, 0), .4)], skin, SKIN, blend=.045, keep=.35)
    m.add(ball((0, .78, .2), .37, (1, 1, 1)), 0x9fe8c8, SKIN)
    m.add(lathe([(.5, .32), (.53, .4), (.49, .56), (.45, .62)], 12, xf((0, 0, .04)), .98), 0x8a5a34, LEATHER, bevel=.02, to=0x5b3820)
    m.add(tube([(-.36, 1.3, .1), (-.05, 1.02, .5), (.34, .7, .44), (.5, .6, 0), (.2, .85, -.42), (-.25, 1.2, -.34)], .05, 8, True), BROWN, LEATHER)
    m.add(rough(ball((0, 1.02, -.36), .3, (1.25, .95, .7)), .04, 6), 0xa86a3a, CLOTH, to=0x6e3f22)     # fur bundle
    for i in (-1, 0, 1):
        m.add(cone((i * .18, 1.2, -.36), (i * .26, 1.46, -.52), .06, 0, 9), BONE, SKIN)
    arm(m, 'armL', .56, 1.12, skin, r=.17, n=.56, cuff=BROWN); h = arm(m, 'armR', .56, 1.12, skin, r=.17, n=.56, cuff=BROWN); club(m, h, .98, .21)
    ogre_head(m, skin, 1.3)
    m.add([ball((0, 1.8, -.03), .09), cone((0, 1.8, -.03), (.02, 2.08, -.16), .08, .02)], 0x2b2233, CLOTH, blend=.03, keep=.6)
    return m


def mauler():
    skin = 0x5f86d8
    m = Model('mauler', .32); legs(m, skin, DARK, w=.24, r=.19, trousers=0x3f3a52)
    m.node('body', (0, .5, 0))
    m.add([ball((0, .8, .06), .48, (1.05, .98, 1)), ball((0, 1.1, -.05), .38, (1.4, .8, .95))], skin, SKIN, blend=.045, keep=.35)
    m.add(lathe([(.48, .5), (.53, .6), (.54, .8), (.5, 1.02), (.38, 1.22), (.26, 1.26)], 26, xf((0, 0, .02)), .97), 0x8d9ab0, METAL, bevel=.012)
    for a in range(8):
        q = a * math.tau / 8 + .4
        m.add(cone((math.sin(q) * .5, .8, math.cos(q) * .49 + .02), (math.sin(q) * .68, .84, math.cos(q) * .66 + .02), .07, 0, 9), BONE, SKIN)
    belt(m, .56, .53)
    for side in ('armL', 'armR'):
        h = arm(m, side, .6, 1.14, skin, r=.18, n=.56, cuff=STEEL); club(m, h, .95, .2); shoulder(m, side, .6, 1.18, .27)
    ogre_head(m, skin, 1.32, tusk=1.6)
    m.add(lathe([(.33, 0), (.36, .05), (.33, .18), (.2, .3), (0, .34)], 24, xf((0, 1.62, -.03), (-.1, 0, 0))), 0x8d9ab0, METAL)
    for s in (-1, 1):
        m.add(tube([(s * .28, 1.74, -.02), (s * .52, 1.84, 0), (s * .56, 2.12, .06)], [.09, .07, .01], 9), BONE, SKIN)
    return m


def king():
    skin = 0x45c26a
    m = Model('king'); legs(m, skin, DARK, w=.25, r=.2, trousers=0x4b2a6e)
    m.node('body', (0, .5, 0))
    m.add([ball((0, .8, .1), .54, (1.05, 1, 1)), ball((0, 1.12, -.04), .4, (1.4, .8, .95))], skin, SKIN, blend=.05, keep=.35)
    m.add(ball((0, .78, .23), .44), 0xb7f0a8, SKIN)
    m.add(lathe([(.56, .3), (.6, .42), (.56, .58), (.52, .64)], 14, xf((0, 0, .05)), .98), 0x7a3fb8, CLOTH, bevel=.02, to=0x4b2380)
    belt(m, .6, .57, .06); cape(m, 0x7a3fb8, .56, 1.3, .06, -.45, .36, GOLDC)
    m.add([ball((math.sin(a) * .46, 1.25, math.cos(a) * .36 - .02), .15, d=2) for a in [i * .7 for i in range(9)]], 0xfff4e2, CLOTH, blend=.045, keep=.5)
    for side in ('armL', 'armR'):
        h = arm(m, side, .64, 1.16, skin, r=.19, n=.58, cuff=GOLDC); shoulder(m, side, .64, 1.22, .28, GOLDC)
        if side == 'armR':      # stone maul
            x, y, z = h
            m.add(cap((x, y, z - .25), (x, y + .12, z + 1.05), .055, .06), 0x7a4a2a, WOOD)
            m.add(rbox((.44, .44, .62), (x, y + .13, z + 1.05), (-.1, 0, 0)), 0x8b93a8, STONE, bevel=.07)
            for q in (-.2, .2):
                m.add(rbox((.48, .48, .08), (x, y + .13 - q * .1, z + 1.05 + q), (-.1, 0, 0)), GOLDC, GOLD, bevel=.02)
    ogre_head(m, skin, 1.36, tusk=1.8); crown(m, 1.76, .27, -.02, 0x9a4dff)
    return m


def slime(name='slime', c=0x46d86a, deep=0x139a5a):
    m = Model(name).node('body')
    m.add(lathe([(0, 0), (.4, .0), (.54, .06), (.58, .2), (.53, .42), (.4, .64), (.22, .78), (.07, .86), (0, .87)], 28), c, WET, sub=1, to=deep, angle=80)
    m.add([ball((-.22, .62, .2), .1, (1.2, .8, .6), (0, 0, .5), d=2)], 0xe9ffe9, GLOW)
    eyes(m, .17, .42, .47, .115, 0x1b1724, 0xffffff)
    m.add(tube([(-.09, .27, .56), (0, .22, .585), (.09, .27, .56)], [.02, .03, .02], 6), 0x0b5a3a, SKIN)
    for x, z in ((-.36, -.25), (.34, -.3), (.05, -.46)):
        m.add(ball((x, .52, z), .06, d=2), 0xc6ffd0, WET)
    return m


def toad():
    c, b = 0xd99a2b, 0xffe9a8
    m = Model('toad').node('body')
    m.add([ball((0, .36, 0), .46, (1.12, .78, 1.12)), ball((0, .44, .3), .32, (1.25, .7, .8)), ball((-.23, .66, .3), .16), ball((.23, .66, .3), .16)], c, WET, blend=.04, keep=.4)
    m.add(ball((0, .26, .16), .42, (1.05, .62, 1.05)), b, WET)
    eyes(m, .235, .69, .37, .115, 0xff5a3c, 0xfff6c9)
    m.add(tube([(-.36, .42, .42), (0, .36, .62), (.36, .42, .42)], [.015, .024, .015], 6), 0x6b3210, SKIN)
    for i, (x, y, z, r) in enumerate([(-.2, .66, -.12, .1), (.16, .68, -.2, .12), (.02, .58, -.4, .1), (-.32, .5, -.28, .08), (.36, .5, -.1, .08), (0, .72, .05, .07)]):
        m.add(ball((x, y, z), r, d=2), 0xb7e04a if i % 2 else 0x9a5f14, WET)
    for name, s in (('legL', -1), ('legR', 1)):
        m.node(name, (s * .4, .25, -.1))
        m.add([ball((s * .46, .24, -.14), .2, (.75, .95, 1.3)), cap((s * .5, .08, -.2), (s * .56, .05, .16), .08, .07)], c, WET, blend=.032, keep=.45)
        m.add([cap((s * .54, .045, .12), (s * .54 + k * .09, .035, .3), .04, .035) for k in (-1, 0, 1)], b, WET)
    return m


def imp():
    c = 0xff5a2e
    m = Model('imp'); legs(m, c, 0x5a1420, w=.14, r=.1)
    m.node('body', (0, .5, 0))
    m.add([ball((0, .72, 0), .25, (1, 1.1, .9)), ball((0, .95, 0), .18)], c, SKIN, blend=.032, keep=.4, to=0xb01f2e)
    m.add(ball((0, .72, .09), .19, (1, 1.2, .9)), 0xffc46b, SKIN)
    m.add(tube([(0, .6, -.2), (.05, .5, -.45), (0, .72, -.66), (-.05, .95, -.62)], [.06, .045, .035, .02], 8), c, SKIN)
    m.add(ball((-.05, 1, -.62), .1, (1, 1.4, 1)), 0xffd45a, GLOW)
    for s in (-1, 1):       # bat wings
        o = [(0, 0), (.2, .32), (.62, .42), (.52, .2), (.56, -.02), (.36, .04), (.28, -.16), (.14, -.02)]
        m.add(plate([(s * x, y) for x, y in o], .035, xf((s * .1, .9, -.2), (0, s * .35, 0))), 0xa3182e, LEATHER, bevel=.012)
    arm(m, 'armL', .25, .94, c, r=.075, n=.38); arm(m, 'armR', .25, .94, c, r=.075, n=.38)
    m.node('head', (0, 1.08, 0))
    m.add([ball((0, 1.28, 0), .28, (1.08, .92, .95)), ball((0, 1.18, .1), .19, (1.1, .7, .9))] + [cone((s * .2, 1.28, -.02), (s * .5, 1.4, -.1), .1, .01) for s in (-1, 1)], c, SKIN, blend=.032, keep=.42)
    for s in (-1, 1):
        m.add(tube([(s * .13, 1.48, .02), (s * .22, 1.66, 0), (s * .16, 1.84, .08)], [.065, .05, .008], 8), 0x42202e, SKIN)
    eyes(m, .115, 1.31, .22, .085, 0xffd400, 0xfff6c9, c, angry=-.45)
    m.add(tube([(-.12, 1.15, .255), (0, 1.11, .29), (.13, 1.17, .25)], [.015, .026, .015], 6), 0x4a0f1c, SKIN)
    return m


def rocky(name, stone, dark, lava, s=1, boss=False):
    m = Model(name)
    for n, k in (('legL', -1), ('legR', 1)):
        m.node(n, (k * .26, .52, 0)); m.add(boulder((k * .27, .22, .03), .23, (1, 1.05, 1.15), 3 + k), dark, STONE, bevel=.02)
        m.add(ball((k * .26, .46, 0), .12, d=2), lava, GLOW)
    m.node('body', (0, .5, 0))
    m.add(boulder((0, .92, 0), .56, (1.12, .92, .9), 21, 14), stone, STONE, bevel=.03, to=dark)
    m.add(ball((0, .86, 0), .47, (1.08, .88, .92)), lava, GLOW)
    for i, (x, y, z, r) in enumerate([(-.3, 1.25, -.2, .26), (.32, 1.22, -.16, .28), (0, 1.12, -.42, .3), (.28, .78, -.36, .2), (-.3, .8, -.34, .22), (0, .72, .42, .2)]):
        m.add(boulder((x, y, z), r, (1, .9, 1), 40 + i), stone if i % 2 else dark, STONE, bevel=.02)
    for i, (x, z) in enumerate([(-.2, -.35), (.22, -.4), (0, -.5)] if not boss else [(-.34, -.3), (.34, -.3), (-.14, -.5), (.16, -.52), (0, -.3)]):
        n = .42 + (i % 2) * .16
        m.add(cone((x, 1.18, z), (x * 1.5, 1.18 + n, z - .22), .11, .015, 6), lava if boss else 0xffa12b, GEM, angle=20)
    for side, k in (('armL', -1), ('armR', 1)):
        m.node(side, (k * .62, 1.16, 0))
        m.add(boulder((k * .7, 1.08, 0), .25, (1, 1, 1), 60 + k), stone, STONE, bevel=.02); m.add(ball((k * .74, .86, .03), .13, d=2), lava, GLOW)
        m.add(boulder((k * .78, .58, .08), .32, (.95, 1.1, 1), 70 + k), dark, STONE, bevel=.03)
        for f in (-1, 0, 1):
            m.add(boulder((k * .78 + f * .15, .32, .2), .1, (1, 1.2, 1), 80 + f), stone, STONE, bevel=.012)
    m.node('head', (0, 1.36, .1))
    m.add(boulder((0, 1.5, .16), .28, (1.1, .85, 1), 91), stone, STONE, bevel=.02)
    m.add(rbox((.5, .1, .16), (0, 1.6, .34)), dark, STONE, bevel=.03)
    for k in (-1, 1):
        m.add(ball((k * .12, 1.5, .4), .055, (1.3, .8, .6), (0, 0, k * -.3), d=2), 0xfff0a0, GLOW)
    m.add(rbox((.26, .05, .05), (0, 1.36, .4)), lava, GLOW, bevel=.015)
    if boss:
        for k in (-1, 1):
            m.add(tube([(k * .24, 1.64, .1), (k * .54, 1.74, .1), (k * .6, 2.1, .2)], [.12, .1, .012], 8), 0x2a1d2b, STONE)
        crown(m, 1.72, .24, .1, 0xff5a1a)
    return m


def hero():
    skin, green, red = 0xffcf9e, 0x18a89a, 0xff4d4d
    m = Model('hero'); legs(m, skin, 0x8a4b22, trousers=0x3b4a7a, w=.15, r=.12)
    m.node('body', (0, .5, 0))
    m.add(lathe([(.33, .4), (.35, .46), (.27, .64), (.26, .82), (.25, .98), (.14, 1.08)], 24, None, .85), green, CLOTH, bevel=.012, to=0x0d7373)
    m.add(hoop((0, .45, 0), .34, .024, seg=24, s=(1, 1, .85)), GOLDC, GOLD); belt(m, .66, .275, .0, squash=.87)
    cape(m, red, .28, 1.1, .2, -.16, .3, GOLDC)
    m.add(tube([(-.2, 1.08, .06), (0, 1.02, .2), (.2, 1.08, .06), (0, 1.12, -.16)], .075, 10, True), red, CLOTH)
    m.add(ball((0, 1, .225), .055, d=2), GOLDC, GOLD)
    m.add(cap((.22, .72, -.3), (-.06, 1.12, -.36), .1, .11), 0x8a4b22, LEATHER)      # quiver
    for i in range(4):
        p = V(-.05 + (i % 2) * .07 - .03, 1.17, -.4 + (i // 2) * .07); q = p + V(-.12, .24, -.02)
        m.add(cap(p, q, .012, .012, 6), 0xe8c48a, WOOD); m.add(rbox((.012, .13, .08), q, (0, .8, .4)), 0xffffff, CLOTH)
    h = arm(m, 'armL', .3, .98, skin, green, r=.085, n=.46, cuff=0x8a4b22); x, y, z = h
    m.add(tube([(x, y + .62, z - .14), (x, y + .5, z + .1), (x, y + .24, z + .16), (x, y, z + .1), (x, y - .24, z + .16), (x, y - .5, z + .1), (x, y - .62, z - .14)], [.02, .035, .045, .05, .045, .035, .02], 9), 0xc77a2e, WOOD)
    m.add([cap((x, y + .6, z - .13), (x, y - .6, z - .13), .008, .008, 5)], 0xffffff, CLOTH)
    for k in (-1, 1):
        m.add(ball((x, y + k * .63, z - .15), .035, d=2), GOLDC, GOLD)
    arm(m, 'armR', .3, .98, skin, green, r=.085, n=.46, cuff=0x8a4b22)
    m.node('head', (0, 1.1, 0))
    m.add([ball((0, 1.38, .01), .3, (1.03, .98, .97)), ball((0, 1.27, .1), .2, (1.1, .8, .9))], skin, SKIN, blend=.035, keep=.4)
    m.add(ball((0, 1.345, .315), .042, d=2), 0xf5a878, SKIN)
    for s in (-1, 1):
        m.add(ball((s * .115, 1.4, .27), .062, (.85, 1.25, .5)), 0x2a1a30, EYE); m.add(ball((s * .115 + .02, 1.43, .302), .02, d=1), 0xffffff, GLOW)
        m.add(cap((s * .06, 1.51, .285), (s * .17, 1.515, .255), .02, .015, 8), 0x8a4522, CLOTH)
        m.add(ball((s * .19, 1.31, .235), .05, (1, .6, .4), d=2), 0xff9d86, SKIN)
    m.add(tube([(-.07, 1.27, .295), (0, 1.245, .31), (.07, 1.27, .295)], [.01, .016, .01], 6), 0xb0483a, SKIN)
    m.add([ball((-.14, 1.56, .2), .1), ball((.02, 1.6, .22), .12), ball((.17, 1.55, .18), .09), ball((-.25, 1.42, .1), .09), ball((.26, 1.42, .1), .08)], 0xc9682a, CLOTH, blend=.03, keep=.5)
    # Hood with a long, drooping tip
    m.add([ball((0, 1.43, -.07), .35, (1.02, 1.0, .95)), cone((0, 1.62, -.12), (0, 1.86, -.42), .25, .1), cap((0, 1.84, -.4), (.05, 1.74, -.66), .1, .04), ball((0, 1.2, -.12), .25, (1.1, .7, .9))], red, CLOTH, blend=.036, keep=.42)
    m.add(tube([(-.27, 1.2, .08), (-.325, 1.42, .1), (-.2, 1.66, .13), (0, 1.735, .14), (.2, 1.66, .13), (.325, 1.42, .1), (.27, 1.2, .08)], [.045, .05, .055, .055, .055, .05, .045], 8), 0xffffff, CLOTH)
    m.add(ball((.05, 1.73, -.69), .07, d=2), GOLDC, GOLD)
    return m


ALL = [hero, goblin, shaman, brute, chief, ogre, mauler, king, slime, toad, imp, lambda: rocky('golem', 0x8a7f96, 0x5a5068, 0xff7a1a), lambda: rocky('titan', 0x5a4760, 0x38293f, 0xff4d1a, boss=True)]
