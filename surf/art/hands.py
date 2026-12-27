"""First person hands and forearms, one per character.

Hand space, shared with hands.js: wrist at 0, fingers along +y, back of the hand towards +z, a right hand
with its thumb on -x. The arm runs down -y. JOINTS and REST must match hands.js, which bends these meshes.
"""
from kit import *

FINGERS = [(-.315, .9, .4), (-.105, .95, .45), (.105, .92, .42), (.305, .84, .34)]   # x, y of the knuckle, length
THUMB = (V(-.3, .2, -.06), (-.25, 0, .75), (-.2, .42), (-.1, .3), .17)


def rot(x=0, y=0, z=0):
    return Matrix.Rotation(x, 4, 'X') @ Matrix.Rotation(y, 4, 'Y') @ Matrix.Rotation(z, 4, 'Z')


def chain(i):
    """The four joint matrices of finger i (4 is the thumb), as posed when modelled."""
    if i < 4:
        x, y, n = FINGERS[i]
        a = Matrix.Translation((x, y, .02)) @ rot(z=-x * .6)
        return [a, a @ Matrix.Translation((0, n, 0)), a @ Matrix.Translation((0, n * 1.68, 0)), a @ Matrix.Translation((0, n * 2.14, 0))]
    p, r, u, v, end = THUMB
    a = Matrix.Translation(p) @ rot(*r)
    b = a @ Matrix.Translation((0, u[1], 0)) @ rot(z=u[0])
    c = b @ Matrix.Translation((0, v[1], 0)) @ rot(z=v[0])
    return [a, b, c, c @ Matrix.Translation((0, end, 0))]


def radii(i, k):
    r = [.118, .124, .118, .102, .15][i] * k
    return [r * 1.04, r * .93, r * .84, r * .7] if i < 4 else [r * 1.12, r * .92, r * .8, r * .62]


def digits(k, grow=0, start=0, stop=3, which=range(5)):
    """Finger segments as overlapping rounded limbs. grow adds thickness, for gloves."""
    out = []
    for i in which:
        j, r = [m.translation for m in chain(i)], radii(i, k)
        for s in range(start, stop):
            out.append(cap(j[s], j[s + 1], r[s] + grow, r[s + 1] + grow, 16))
            if s:
                out.append(ball(j[s], r[s] * 1.05 + grow))        # knuckle
    return out


def palm(w=1, d=1, grow=0):
    g = grow
    out = [cap((x * .8 * w, .16, 0), (x * w, y - .04, 0), .19 * d + g, .165 * d + g, 16) for x, y, _ in FINGERS]
    out += [ball((-.24 * w, .3, -.08), .2 * d + g, (1, 1.35, 1)), ball((.24 * w, .32, -.06), .18 * d + g, (.9, 1.5, 1)), ball((0, .06, 0), .25 * w + g, (1.12, .9, .74))]
    return out


def forearm(profile, squash=.86):
    return lathe([(0, profile[0][1])] + profile + [(0, profile[-1][1])], 28, None, squash)


def surface(parts):
    """A ray target for laying things on the skin. Leaves the parts usable."""
    vs, fs = [], []
    for bm in parts:
        bm.verts.ensure_lookup_table(); bm.verts.index_update(); o = len(vs)
        vs += [v.co.copy() for v in bm.verts]; fs += [[v.index + o for v in f.verts] for f in bm.faces]
    tree = BVHTree.FromPolygons(vs, fs)

    def on(x, y, a=0, lift=0):
        """Point on the skin at height y, seen from angle a round the arm (0 = back of the hand)."""
        d = Vector((math.sin(a), 0, math.cos(a)))
        side = Vector((math.cos(a), 0, -math.sin(a)))
        h = tree.ray_cast(side * x + Vector((0, y, 0)) + d * 3, -d)
        return (h[0] if h[0] else side * x + Vector((0, y, 0))) + d * lift
    return on


def nails(m, k, colour, surf=EYE, long=0):
    for i in range(5):
        c, r = chain(i)[3], radii(i, k)[3]
        m.add(_nail(c, r, long), colour, surf)


def _nail(c, r, long):
    bm = ball((0, 0, 0), 1)
    bm.transform(c @ xf((0, r * (.12 + long * .5), r * .62), (-.12, 0, 0), (r * .66, r * (.95 + long), r * .42)))
    return bm


def near(P, path, reach):
    """0 to 1: how close each point is to a polyline."""
    best = np.full(len(P), 9.)
    for a, b in zip(path, path[1:]):
        a, b = np.array(a), np.array(b); ab = b - a
        t = np.clip(((P - a) @ ab) / max(ab @ ab, 1e-9), 0, 1)
        best = np.minimum(best, np.linalg.norm(P - (a + t[:, None] * ab), axis=1))
    return np.clip(1 - best / reach, 0, 1)[:, None]


def blush(colour, warm, k, amount=.45):
    """Warmer knuckles and fingertips."""
    spots = [np.array(m.translation) for i in range(5) for m in (chain(i)[1], chain(i)[3])]

    def paint(P, N, C):
        g = np.zeros(len(P))
        for s in spots:
            g = np.maximum(g, np.clip(1 - np.linalg.norm(P - s, axis=1) / .2, 0, 1))
        return C + (rgb(warm) - C) * (g * amount)[:, None]
    return paint


def folds(profile, n, deep, seed=1):
    """Sleeve cloth: a lathe with soft uneven rings."""
    rnd = random.Random(seed); out = []
    for (r0, y0), (r1, y1) in zip(profile, profile[1:]):
        for i in range(n):
            t = i / n; out.append((r0 + (r1 - r0) * t + deep * math.sin(i * 2.1 + rnd.random()) * (.5 + rnd.random() * .5), y0 + (y1 - y0) * t))
    return out + [profile[-1]]


def ring_on(m, i, joint, k, colour, surf, thick=.02, slide=0, grow=.012):
    c, r = chain(i)[joint] @ Matrix.Translation((0, slide, 0)), radii(i, k)[joint] + grow
    bm = hoop((0, 0, 0), r, thick, seg=18); bm.transform(c); m.add(bm, colour, surf)


def rider():
    m = Model('rider', 1).node('hand'); k = 1
    m.add(digits(k, 0, 1), 0xc98d68, SKIN, blend=.026, keep=.3, paint=blush(0xc98d68, 0xb8674a, k))
    nails(m, k, 0xe6b396)
    m.add(palm(1, 1, .02) + digits(k, .022, 0, 1), 0x1c2542, LEATHER, blend=.028, keep=.3)
    for i in range(5):
        ring_on(m, i, 1, k, 0xff7a3d, LEATHER, .026, -.03, .02)
    m.add(rbox((.5, .42, .1), (0, .5, .18), (-.06, 0, 0), 1.12), 0xff7a3d, LEATHER, bevel=.045, seg=3)
    for i, (x, y, n) in enumerate(FINGERS):
        m.add(ball((x, y, .13), .075, (1, 1.1, .7)), 0xff7a3d, LEATHER)
    m.add(lathe([(.33, .08), (.36, .06), (.37, -.22), (.34, -.24)], 28, None, .78), 0x0f1730, LEATHER)
    m.add(lathe([(.375, .0), (.392, -.02), (.392, -.11), (.375, -.13)], 28, None, .78), 0xff7a3d, LEATHER)
    m.add(lathe(folds([(.36, -.2), (.41, -.3), (.5, -1.6), (.66, -4.4)], 14, .016), 32, None, .86), 0xe9eef8, CLOTH, sub=1, keep=.4)
    m.add([hoop((0, y, 0), r, .035, s=(1, 1, .86)) for y, r in ((-.24, .375), (-.34, .39))], 0xdde5f4, CLOTH)
    return m


def tyson():
    """Bare, tanned and very strong. The veins are raised in the mesh and tinted."""
    m = Model('tyson', 1).node('hand'); k, tan = 1.2, 0xb06a3c
    arm = [(.2, .2), (.29, .1), (.335, -.02), (.345, -.25), (.42, -.55), (.56, -1.0), (.68, -1.55), (.73, -2.1), (.69, -2.7), (.6, -3.3), (.64, -3.9), (.75, -4.5)]
    muscle = [cap((-.2, -.5, .06), (-.42, -2.3, .12), .1, .36), cap((.2, -.55, .02), (.4, -2.2, .0), .1, .34), cap((0, -.8, .16), (-.04, -2.1, .3), .11, .28)]
    skin = palm(1.06, 1.16) + digits(k) + [forearm(arm), ball((0, .04, 0), .36, (1.12, 1, .84))] + muscle
    skin += [cap((x * .5, .2, .1), (x, y - .05, .13), .035, .05, 10) for x, y, _ in FINGERS]      # tendons
    on = surface(skin)
    routes = [
        [(-.02, .92, 0), (.02, .72, 0), (-.05, .5, 0), (-.14, .28, 0), (-.18, 0, 0), (-.2, -.35, 0), (-.12, -.8, 0), (-.2, -1.3, 0), (-.1, -1.9, 0), (-.2, -2.6, 0), (-.12, -3.4, 0)],
        [(.2, .86, 0), (.2, .66, 0), (.1, .48, 0), (.12, .25, 0), (.08, -.02, 0), (.14, -.4, 0), (.22, -.85, 0), (.14, -1.35, 0), (.26, -1.9, 0), (.2, -2.7, 0)],
        [(-.21, .84, 0), (-.19, .66, 0), (-.05, .5, 0)], [(.1, .48, 0), (.02, .72, 0)], [(-.18, 0, 0), (-.02, -.2, 0), (.14, -.4, 0)],
        [(-.12, -.8, 0), (.02, -1.05, 0), (.14, -1.35, 0)], [(-.2, -1.3, 0), (-.38, -1.65, 0), (-.42, -2.3, 0)], [(.26, -1.9, 0), (.06, -2.25, 0), (-.2, -2.6, 0)],
        [(-.1, -.5, -1.1), (.06, -1.0, -1.1), (-.05, -1.6, -1.1), (.08, -2.4, -1.1)], [(.05, -.5, 1.1), (-.06, -1.1, 1.1), (.08, -1.8, 1.1), (0, -2.6, 1.1)],
    ]
    paths, veins = [], []
    for r in routes:
        fine = [V(*r[0])]
        for a, b in zip(r, r[1:]):
            n = max(1, int((V(*b) - V(*a)).length / .16)); fine += [V(*a).lerp(V(*b), (i + 1) / n) for i in range(n)]
        fine = [V(p.x + .016 * math.sin(i * 2.3), p.y, p.z) for i, p in enumerate(fine)]
        pts = [on(p.x, p.y, p.z, .004) for p in fine]
        size = [.036 + .012 * min(1, max(0, -p.y)) for p in pts]; size[-1] = .012
        paths.append(pts); veins.append(tube(pts, size, 8))
    warm = blush(tan, 0x97492c, k, .5)

    def paint(P, N, C):
        C = warm(P, N, C)
        for p in paths:
            C = C + (rgb(0x86583f) - C) * near(P, p, .062) * .6
        return C
    m.add(skin + veins, tan, SKIN, blend=.021, keep=.17, paint=paint)
    nails(m, k, 0xdd9f78)
    m.add(tube([(-.2, .5, -.2), (0, .44, -.24), (.24, .5, -.2)], .012, 6), 0x8a4c2c, SKIN)
    return m


def claudia():
    """Cybernetic hand: dark plates over steel joints, with lit seams and a neon jacket cuff."""
    m = Model('claudia', 1).node('hand'); k = .92
    dark, steel, pink, cyan = 0x20222e, 0x8f9ab3, 0xff2fa0, 0x27e6ff
    m.add(digits(k, -.022), steel, METAL, keep=.8)
    for i in range(5):
        c, r = chain(i), radii(i, k)
        for s in range(3):
            n = (c[s + 1].translation - c[s].translation).length
            shell = lathe([(r[s] * .8, n * .16), (r[s] * 1.06, n * .2), (r[s] * 1.1, n * .5), (r[s + 1] * 1.08, n * .84), (r[s + 1] * .8, n * .88)], 16)
            shell.transform(c[s]); m.add(shell, dark if s < 2 else 0xe8ecf6, (.32, .25, 0))
            if s < 2:
                strip = rbox((.026, n * .5, .03), (0, n * .52, r[s] * 1.08)); strip.transform(c[s]); m.add(strip, cyan, GLOW)
        tip = _nail(c[3], r[3], .55); m.add(tip, pink, (.2, 0, .55))
    m.add(palm(.9, .92), dark, (.42, .15, 0), blend=.03, keep=.3)
    m.add(plate([(-.27, .3), (-.33, .62), (-.2, .84), (.2, .82), (.3, .6), (.22, .28), (0, .2)], .08, xf((0, 0, .175), (-.05, 0, 0))), 0xe8ecf6, (.3, .2, 0), bevel=.025)
    m.add(plate([(-.13, .46), (0, .36), (.13, .46), (.13, .6), (0, .7), (-.13, .6)], .05, xf((0, 0, .215), (-.05, 0, 0))), pink, GLOW, bevel=.01)
    m.add(tube([(-.36, .3, .06), (-.37, .55, .07), (-.36, .78, .07)], .016, 6), cyan, GLOW)
    for i, (x, y, _) in enumerate(FINGERS):
        m.add(ball((x * .98, y, .06), .118 * k, (1, 1, .95)), steel, METAL)
    m.add(lathe([(.26, .1), (.29, .06), (.29, -.02), (.27, -.05), (.27, -.1), (.3, -.13), (.3, -.2), (.26, -.24)], 28, None, .82), steel, METAL)
    m.add(hoop((0, -.075, 0), .275, .018, s=(1, 1, .82)), cyan, GLOW)
    m.add(lathe([(.25, -.2), (.31, -.24), (.35, -.7), (.42, -1.2), (.42, -1.5)], 30, None, .86), dark, (.36, .2, 0))
    m.add(plate([(-.17, -.32), (.17, -.32), (.24, -.9), (.13, -1.16), (-.13, -1.16), (-.24, -.9)], .1, xf((0, 0, .3), (.085, 0, 0))), 0xe8ecf6, (.3, .2, 0), bevel=.03)
    m.add(rbox((.17, .34, .05), (0, -.66, .385), (.085, 0, 0)), 0x0a0c14, (.08, 0, 0), bevel=.015)
    for j, w in enumerate((.11, .07, .12, .05)):
        m.add(rbox((w, .026, .02), (-.065 + w / 2, -.55 - j * .07, .414 - j * .007), (.085, 0, 0)), cyan if j != 2 else pink, GLOW)
    for s in (-1, 1):
        m.add(tube([(s * .315, -.3, .04), (s * .36, -.75, .05), (s * .33, -.86, .17), (s * .37, -1.2, .19)], .018, 6), pink if s < 0 else cyan, GLOW)
    m.add(lathe(folds([(.44, -1.24), (.52, -1.4), (.6, -2.4), (.72, -4.5)], 12, .022, 5), 32, None, .88), 0xffd22e, (.45, 0, 0), sub=1, keep=.4)
    m.add(lathe([(.42, -1.14), (.5, -1.12), (.53, -1.2), (.53, -1.4), (.5, -1.46)], 32, None, .88), 0x14151d, LEATHER)
    m.add(hoop((0, -1.3, 0), .535, .02, s=(1, 1, .88)), pink, GLOW)
    return m


def heart(size, depth, mat):
    pts = []
    for i in range(36):
        t = i * math.tau / 36
        pts.append((size * .062 * 16 * math.sin(t) ** 3, size * .062 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))))
    return plate(pts[::-1], depth, mat)


def bow(at, s, rx=0, n=1):
    """Two soft loops, two tails and a knot. Returns (cloth, knot) shapes."""
    M, cloth = xf(at, (rx, 0, 0), s), []
    for side in (-1, 1):
        cloth.append(ball((side * .3, .05, 0), .25, (1.15, .78, .5), (0, 0, side * .35)))
        cloth.append(cap((0, 0, 0), (side * .2, .03, 0), .07, .14))
        cloth.append(cap((side * .03, -.05, 0), (side * .24, -.48 * n, .02), .05, .1))
    for bm in cloth:
        bm.transform(M)
    knot = ball((0, .01, .05), .115, (1, 1, .9)); knot.transform(M)
    return cloth, knot


def cynthia():
    """Slim hands in white gloves with a frilled cuff, a heart and a bow, then a puffy sleeve."""
    m = Model('cynthia', 1).node('hand'); k = .84
    white, pink, rose = 0xfff7fb, 0xff9cc8, 0xff5fa2
    m.add(palm(.86, .84) + digits(k, .012), white, (.55, 0, 0), blend=.025, keep=.3, paint=blush(white, 0xffc4de, k, .75))
    m.add(heart(.19, .06, xf((0, .56, .175), (-.06, 0, 0))), rose, (.25, 0, 0), bevel=.024, seg=3)
    for x, y, _ in FINGERS[1:3] + FINGERS[:1] + FINGERS[3:]:
        m.add(tube([(x * .72, .42 + abs(x) * .3, .15), (x * .88, .8, .155)], .008, 5), pink, CLOTH)
    m.add(lathe([(.2, .14), (.265, .08), (.25, -.05), (.24, -.2), (.27, -.34)], 28, None, .84), white, (.55, 0, 0), sub=1)

    def frill(y, r, out, waves=11, drop=.2):
        return sheet(lambda u, v: ((r + out * v) * math.cos(u * math.tau) * (1 + .09 * v * math.sin(u * math.tau * waves)), y - drop * v + .035 * v * math.cos(u * math.tau * waves),
                                   .86 * (r + out * v) * math.sin(u * math.tau) * (1 + .09 * v * math.sin(u * math.tau * waves))), 110, 5, .02)
    m.add(frill(-.26, .26, .2), white, CLOTH, angle=70); m.add(frill(-.2, .255, .13, 9, .14), pink, CLOTH, angle=70)
    m.add(lathe([(.25, -.13), (.278, -.15), (.278, -.22), (.25, -.24)], 28, None, .86), rose, (.3, 0, 0))
    cloth, knot = bow((0, -.2, .27), .62)
    m.add(cloth, rose, (.4, 0, 0), blend=.016, keep=.3); m.add(knot, 0xff3d8e, (.3, 0, 0))
    m.add(lathe([(.2, -.2), (.255, -.35), (.31, -.9), (.36, -1.5), (.36, -1.9)], 28, None, .9), 0xffd9c4, SKIN, sub=1)
    puff = lathe([(.37, -1.42), (.45, -1.42), (.62, -1.6), (.72, -1.95), (.74, -2.6), (.76, -4.5)], 40, None, .92)
    for v in puff.verts:
        a = math.atan2(v.co.x, v.co.z); f = 1 + .035 * math.sin(a * 12) * min(1, max(0, (-1.42 - v.co.y) * 3)); v.co.x *= f; v.co.z *= f
    m.add(puff, 0xc9b6ff, (.6, 0, 0), sub=1, keep=.6)
    m.add(hoop((0, -1.44, 0), .41, .05, s=(1, 1, .92), seg=24), white, CLOTH)
    return m


ALL = [rider, tyson, claudia, cynthia]
