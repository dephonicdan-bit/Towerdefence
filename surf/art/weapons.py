"""Things to hold. Each lies along x: business end towards -x, cutting edge towards +y, grip centred on 0."""
from kit import *
STEEL, INK, GOLDC = 0xc9d3e2, 0x171a26, 0xf2bd4b
ALONG = xf(rot=(0, 0, math.pi / 2))     # turns a lathe so its +y points at -x


def loft(rings):
    """Skin over a run of matching outlines."""
    bm = bmesh.new(); R = [[bm.verts.new(p) for p in r] for r in rings]; n = len(R[0])
    for a, b in zip(R, R[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(R[0][::-1]); bm.faces.new(R[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def grip(profile, colour, surf, squash=.82, m=None):
    m.add(lathe(profile, 24, ALONG, squash), colour, surf)


def knife():
    m = Model('knife', 1).node('all')
    cut = [(-.56, -.15, .15, .05), (-.74, -.155, .2, .05), (-1.2, -.16, .22, .05), (-1.6, -.14, .2, .046), (-1.9, -.07, .14, .036), (-2.1, .02, .06, .02), (-2.18, .045, .05, .004)]
    m.add(loft([[(x, s, t), (x, s + (e - s) * .5, t), (x, e, .002), (x, e, -.002), (x, s + (e - s) * .5, -t), (x, s, -t)] for x, s, e, t in cut]), STEEL, (.32, .25, 0), angle=16)
    m.add(tube([(-.75, -.06, .052), (-1.2, -.065, .054), (-1.6, -.045, .05)], .014, 6), 0x7f8ba0, METAL)
    m.add(rbox((.11, .54, .2), (-.52, .02, 0)), 0xff7a3d, METAL, bevel=.04, seg=3)
    grip([(0, -.62), (.12, -.6), (.15, -.45), (.125, -.2), (.145, .05), (.125, .3), (.14, .5), (0, .5)], INK, LEATHER, m=m)
    for x in (-.3, -.14, .02, .18, .34):
        m.add(hoop((x, 0, 0), .138, .018, (0, 0, math.pi / 2), s=(.82, 1, 1)), 0x2c3350, LEATHER)
    m.add(hoop((.72, 0, 0), .12, .042, (math.pi / 2, 0, 0)), 0xff7a3d, METAL)
    return m


def katana():
    m = Model('katana', 1).node('all'); n = 26
    bend = lambda t: -.3 * t * t                      # the tip curves back, away from the edge
    x = lambda t: -.72 - 2.75 * t

    def ring(t, lo, hi, thick):
        w = .125 * (1 - .22 * t); c = bend(t)
        if t > .93:                                    # angled point
            q = (t - .93) / .07; hi -= (hi - lo) * .97 * q ** 1.3
        s, e = c - w + 2 * w * lo, c - w + 2 * w * hi
        return s, e, thick * (1 - .3 * t)
    body, edge = [], []
    for i in range(n + 1):
        t = i / n; s, e, k = ring(t, 0, .68, .04)
        mid = s + (e - s) * .55
        body.append([(x(t), s, k * .35), (x(t), s + .02, k), (x(t), mid, k), (x(t), e, k * .72), (x(t), e, -k * .72), (x(t), mid, -k), (x(t), s + .02, -k), (x(t), s, -k * .35)])
        s2, e2, _ = ring(t, .62, 1, .04); wave = .014 * math.sin(i * 1.9)
        edge.append([(x(t), s2 + wave, k * .74), (x(t), e2, .002), (x(t), e2, -.002), (x(t), s2 + wave, -k * .74)])
    m.add(loft(body), 0xc4cfe0, (.3, .25, 0), angle=20)
    m.add(loft(edge), 0xf4f8ff, (.24, .6, 0), angle=30)
    m.add(rbox((.16, .29, .115), (-.68, 0, 0)), GOLDC, GOLD, bevel=.02)
    m.add(lathe([(0, -.03), (.3, -.03), (.33, -.015), (.33, .015), (.3, .03), (0, .03)], 32, xf((-.6, 0, 0)) @ ALONG), INK, METAL)
    m.add(hoop((-.6, 0, 0), .325, .024, (0, 0, math.pi / 2), 30), GOLDC, GOLD)
    for i in range(4):
        a = i * math.pi / 2 + math.pi / 4; m.add(ball((-.637, math.sin(a) * .22, math.cos(a) * .22), .035, (.4, 1, 1)), GOLDC, GOLD)
    m.add(lathe([(0, -.62), (.115, -.62), (.125, -.3), (.115, .3), (.12, .92), (0, .92)], 24, ALONG @ xf((0, 0, 0)) @ xf(rot=(0, 0, math.pi)), .78), 0xf1ead8, (.8, 0, 0))
    for s in (1, -1):                                  # crossed silk wrap
        m.add(tube([(-.56 + i * .037, .128 * math.sin(s * i * math.pi / 4), .102 * math.cos(s * i * math.pi / 4)) for i in range(40)], .034, 6), 0xb3202c, CLOTH)
    m.add(lathe([(.1, -.01), (.142, .0), (.142, .1), (.1, .14), (0, .15)], 24, xf((.88, 0, 0)) @ xf(rot=(0, 0, -math.pi / 2)), .82), GOLDC, GOLD)
    m.add(lathe([(.13, -.05), (.142, -.04), (.142, .04), (.13, .05)], 24, xf((-.53, 0, 0)) @ ALONG, .82), GOLDC, GOLD)
    return m


def saber():
    """An original laser sword hilt. hands.js adds the soft halo round the blade."""
    m = Model('saber', 1).node('all')
    grip([(0, -.78), (.1, -.78), (.14, -.74), (.14, -.6), (.115, -.57), (.115, .42), (.15, .46), (.15, .6), (.1, .66), (.1, .72), (.165, .76), (.165, .84), (.12, .86)], STEEL, METAL, 1, m)
    for i in range(6):
        a = i * math.tau / 6; m.add(rbox((.72, .045, .05), (.12, math.sin(a) * .125, math.cos(a) * .125), (math.pi / 2 - a, 0, 0) if False else (-a, 0, 0)), INK, LEATHER, bevel=.012)
    m.add([hoop((x0, 0, 0), .148, .016, (0, 0, math.pi / 2)) for x0 in (-.33, .54)], GOLDC, GOLD)
    m.add(rbox((.2, .07, .09), (-.5, -.0, .15)), INK, LEATHER, bevel=.02); m.add(ball((-.5, 0, .2), .032), 0xff4040, GLOW)
    m.add(hoop((.84, 0, 0), .06, .02, (math.pi / 2, 0, 0)), STEEL, METAL)
    for i in range(3):
        a = i * math.tau / 3; m.add(rbox((.2, .05, .04), (-.9, math.sin(a) * .13, math.cos(a) * .13), (-a, 0, 0)), STEEL, METAL, bevel=.012)
    m.node('blade'); m.add(lathe([(0, .84), (.075, .84), (.075, 3.2), (.055, 3.32), (.03, 3.38), (0, 3.4)], 20, ALONG), 0xf2fffb, GLOW)
    return m


def axe():
    m = Model('axe', 1).node('all')
    path = [(-1.75, -.02, 0), (-1.2, .0, 0), (-.6, .03, 0), (0, .0, 0), (.5, -.05, 0), (.95, .06, 0)]
    m.add(tube(path, [.1, .1, .105, .115, .12, .14], 14), 0x9a6034, WOOD, sub=1)
    m.add(ball((.98, .07, 0), .15, (.8, 1.1, 1)), 0x7a4726, WOOD)
    for i in range(9):
        m.add(hoop((-.34 + i * .085, .018 - max(0, i - 4) * .008, 0), .122, .032, (0, 0, math.pi / 2 + .18)), 0x4a2a20, LEATHER)
    # one side of the head, from back spike to edge: (y, half height along x, thickness)
    prof = [(-.62, .02, .015), (-.42, .09, .05), (-.2, .15, .13), (.0, .17, .15), (.16, .15, .13), (.36, .2, .085), (.54, .34, .055), (.68, .48, .036)]
    m.add(loft([[(-1.5 - h, y - (.0 if i < 6 else .05 * (i - 5)), t * .7), (-1.5, y, t), (-1.5 + h * 1.12, y - (.0 if i < 6 else .06 * (i - 5)), t * .7), (-1.5 + h * 1.12, y - (.0 if i < 6 else .06 * (i - 5)), -t * .7), (-1.5, y, -t), (-1.5 - h, y - (.0 if i < 6 else .05 * (i - 5)), -t * .7)] for i, (y, h, t) in enumerate(prof)]), 0x8b97ae, (.38, .25, 0), bevel=.012, angle=24)
    arc = [(-1.5 + s * .6 * (1.12 if s > 0 else 1), .74 + .13 * (1 - s * s) - .1 * s * s) for s in np.linspace(-1, 1, 15)]
    m.add(loft([[(px, py - .16, .036), (px * 1.0, py, .002), (px, py, -.002), (px, py - .16, -.036)] for px, py in arc]), 0xeaf1fb, (.22, .8, 0), angle=30)
    for s in (-1, 1):
        m.add(ball((-1.5, 0, s * .14), .075, (1, 1, .6)), GOLDC, GOLD)
        m.add(tube([(-1.62, .28, s * .1), (-1.5, .42, s * .098), (-1.38, .28, s * .1)], .016, 6), GOLDC, GOLD)
    m.add(lathe([(.11, -.05), (.14, -.03), (.14, .03), (.11, .05)], 20, xf((-1.27, 0, 0)) @ ALONG), GOLDC, GOLD)
    return m


ALL = [knife, katana, saber, axe]
