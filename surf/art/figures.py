"""Full characters for the shop and the view from behind. y up, facing +z, feet at -.9, in a surf stance.
Every right fist is built round HOLD, the same spot models.js puts the weapon. The right hand is on -x here."""
from hands import heart, bow, folds
from kit import *

HOLD = V(-.61, .4, .36)
GRIP = V(.12, -.8, -.6).normalized()             # from the pommel's side: which way the handle runs down
INK = 0x14151f


def J(shoulder=.23, hip=.105, chest=.5):
    """Joint positions, right side first (x negative)."""
    return {s: dict(hip=V(s * hip, 0, 0), knee=V(s * .23, -.4, .17), ankle=V(s * .22, -.77, -.05), shoulder=V(s * shoulder, chest, 0),
                    elbow=V(s * (shoulder + .24), .27, -.02), wrist=(HOLD + V(.02, -.045, -.085)) if s < 0 else V(.63, .36, .22)) for s in (-1, 1)}


def limbs(j, a, b, ra, rm, rb, belly=0, back=0):
    """A limb with an optional muscle bulge. back moves the bulge along z."""
    out = []
    for s in (-1, 1):
        p, q = j[s][a], j[s][b]; mid = p.lerp(q, .42)
        out += [cap(p, mid, ra, rm, 16), cap(mid, q, rm, rb, 16)]
        if belly:
            out.append(ball(mid + V(0, 0, back), belly, (.92, 1.5, .92), tuple(aim(p, q).to_euler())))
    return out


def fists(m, j, colour, surf, k=1, glow=None):
    """Right hand closed round the weapon, left hand open for balance."""
    r = .021 * k; side = GRIP.cross(V(0, 0, 1)).normalized(); front = side.cross(GRIP).normalized()
    if front.z < 0:
        front = -front
    out = [ball(HOLD - front * .05 + V(.012, 0, 0), .05 * k, (.95, 1.05, .9)), cap(j[-1]['wrist'], HOLD - front * .045, .036 * k, .042 * k)]
    for i in range(4):
        c = HOLD + GRIP * (i - 1.5) * .031 * k
        ring = [c + (front * math.cos(t) + side * math.sin(t)) * .036 for t in np.linspace(-2.1, 2.1, 7)]
        out.append(tube(ring, r, 8))
    out.append(tube([HOLD - GRIP * .055 + (front * math.cos(t) + side * math.sin(t)) * .037 for t in np.linspace(2.4, .2, 5)], r * 1.05, 8))
    w = j[1]['wrist']; d = (w - j[1]['elbow']).normalized(); d = (d + V(0, -.25, .3)).normalized(); up = V(0, 1, 0); x = d.cross(up).normalized(); up = x.cross(d)
    p = w + d * .062
    out += [cap(w, p, .036 * k, .044 * k), ball(p, .05 * k, (1.05, .8, 1.05))]
    for i in range(4):
        a = p + x * (i - 1.5) * .026 * k + d * .03; b = a + d * [.042, .05, .047, .036][i] + x * (i - 1.5) * .008 - up * .004
        out += [cap(a, b, r, r * .95), cap(b, b + d * .034 - up * .018, r * .95, r * .75)]
    out += [cap(p - x * .035, p - x * .078 + d * .03, r * 1.1, r), cap(p - x * .078 + d * .03, p - x * .088 + d * .062, r, r * .8)]
    m.add(out, colour, surf, blend=.0085, keep=.3)


def shoes(m, j, upper, sole, accent, big=1.0, tall=.0):
    for s in (-1, 1):
        a = j[s]['ankle']; f = V(a.x, -.85, a.z)
        m.add([ball((f.x, -.82, f.z - .015), .062 * big, (1, .95, 1.05)), cap((f.x, -.835, f.z + .02), (f.x + s * .012, -.848, f.z + .135), .055 * big, .052 * big), cap((f.x, -.8, f.z), a + V(0, tall, tall * .35), .056 * big, .058 * big)], upper, LEATHER, blend=.012, keep=.4)
        m.add(rbox((.112 * big, .046, .262 * big), (f.x + s * .005, -.877, f.z + .055)), sole, LEATHER, bevel=.017, seg=3)
        m.add(tube([(f.x - .045, -.815, f.z + .09), (f.x, -.79, f.z + .09), (f.x + .045, -.815, f.z + .09)], .009, 6), accent, LEATHER)
        m.add(tube([(f.x - .045, -.8, f.z + .055), (f.x, -.772, f.z + .058), (f.x + .045, -.8, f.z + .055)], .009, 6), accent, LEATHER)
        m.add(hoop(a + V(0, tall, tall * .35), .058 * big, .011, (.35, 0, 0)), accent, CLOTH)


def rider():
    m = Model('rider', .5).node('body'); j = J(); skin, dark, orange, white = 0xc98d68, 0x1c2542, 0xff7a3d, 0xe9eef8
    trunk = [ball((0, .43, 0), .19, (1.12, .92, .76)), ball((0, .2, .005), .15, (1.05, 1, .8)), cap((-.2, .5, 0), (.2, .5, 0), .085)]
    m.add(trunk + limbs(j, 'shoulder', 'elbow', .083, .078, .066) + limbs(j, 'elbow', 'wrist', .068, .062, .05), white, CLOTH, blend=.016, keep=.3)
    m.add([ball((0, .03, 0), .145, (1.05, .8, .85))] + limbs(j, 'hip', 'knee', .1, .098, .08) + limbs(j, 'knee', 'ankle', .078, .076, .06), 0x141c36, CLOTH, blend=.016, keep=.3)
    m.add(lathe([(.143, -.025), (.156, -.02), (.156, .02), (.143, .025)], 28, xf((0, .1, 0)), .82), orange, LEATHER)
    m.add(rbox((.2, .27, .07), (0, .4, -.155), (.08, 0, 0), .82), orange, CLOTH, bevel=.03, seg=3)
    m.add(rbox((.13, .16, .02), (0, .41, -.196), (.08, 0, 0), .9), dark, CLOTH, bevel=.008)
    m.add([tube([(s * .09, .54, -.1), (s * .1, .6, .02), (s * .095, .5, .135), (s * .1, .33, .13), (s * .11, .25, .02)], .016, 6) for s in (-1, 1)], dark, LEATHER)
    fists(m, j, dark, LEATHER); shoes(m, j, dark, orange, white)
    for s in (-1, 1):
        m.add(ball(j[s]['knee'] + V(0, .01, .03), .075, (1, 1.15, .75)), orange, LEATHER)
        d = (j[s]['wrist'] - j[s]['elbow']).normalized(); m.add(hoop(j[s]['wrist'] - d * .01, .052, .013, tuple(aim((0, 0, 0), d).to_euler())), orange, LEATHER)
    m.add([cap((0, .52, 0), (0, .69, .02), .062, .056)], skin, SKIN)
    head(m, skin, 0x3b2a20, 0x5b3a22, jaw=.092, brow=0x3b2a20)
    m.add([ball((0, .855, -.03), .142, (1, .9, 1.04)), ball((0, .77, -.075), .1, (1.05, .8, .8))], 0x3b2a20, (.7, 0, 0), blend=.014, keep=.35)
    dome = lathe([(.158, 0), (.156, .05), (.13, .105), (.075, .14), (0, .15)], 30, xf((0, .875, -.012), (-.1, 0, 0), (1, 1, 1.06))); m.add(dome, dark, CLOTH, sub=1, keep=.5)
    m.add(ball((0, 1.025, -.025), .015), orange, CLOTH)
    m.add(sheet(lambda u, v: (math.sin((u - .5) * 2.1) * (.15 + .035 * v), .885 - .03 * v - .03 * (u - .5) ** 2 * 4 * v, .02 + math.cos((u - .5) * 2.1) * (.135 + .13 * v)), 16, 5, .014), orange, CLOTH, angle=60)
    return m


def egg(c, r, chin=.5, drop=1.22, wide=1.0):
    """A smooth head: round on top, narrowing to the chin, with the chin a little forward."""
    bm = ball((0, 0, 0), r, d=5)
    for v in bm.verts:
        t = max(0, -v.co.y / r); k = 1 - (1 - chin) * t ** 2.1
        v.co = Vector((c[0] + v.co.x * k * wide, c[1] + v.co.y * (drop if v.co.y < 0 else 1), c[2] + v.co.z * (1 - (1 - chin) * .8 * t ** 2.1) + .032 * t * t))
    return bm


def head(m, skin, lash, iris, jaw=.09, brow=INK, eye=.026, y=.8, wide=1.0, smile=1):
    """Head with a simple cartoon face."""
    m.add([egg((0, y + .03, 0), .145, jaw / .15, 1.2, .98 * wide), cap((0, y + .012, .138), (0, y - .016, .153), .008, .0145)]
          + [ball((s * .142 * wide, y - .002, .0), .032, (.45, 1.1, .8)) for s in (-1, 1)], skin, SKIN, blend=.0095, keep=.35)
    for s in (-1, 1):
        x = s * .054 * wide; q = (0, s * .36, 0)
        m.add(ball((x, y + .018, .119), eye, (1.05, .95, .55), q), 0xffffff, EYE)
        m.add(ball((x - s * .001, y + .017, .1285), eye * .62, (1, 1.1, .5), q), iris, EYE)
        m.add(ball((x - s * .001, y + .017, .1345), eye * .33, (1, 1.1, .5), q), INK, EYE)
        m.add(ball((x + .007, y + .027, .1415), eye * .15, d=2), 0xffffff, GLOW)
        m.add(tube([(x - s * .025, y + .036, .137), (x, y + .047, .1355), (x + s * .03, y + .033, .118)], [.004, .0055, .003], 6), lash, CLOTH)
        m.add(tube([(x - s * .028, y + .062, .137), (x + s * .005, y + .074, .134), (x + s * .036, y + .062, .114)], [.007, .009, .004], 6), brow, CLOTH)
    m.add(tube([(-.032, y - .06 + .006 * smile, .136), (0, y - .066, .1425), (.036, y - .058 + .008 * smile, .134)], [.003, .0055, .003], 6), 0x7a3230, SKIN)


def tyson():
    m = Model('tyson', .5).node('body'); tan, red = 0xb06a3c, 0xd42a35
    j = J(.3, .115, .5)
    body = [ball((0, .47, -.01), .2, (1.35, .8, .8)), ball((0, .26, .0), .15, (1.12, 1.15, .82)), cap((-.26, .53, -.01), (.26, .53, -.01), .1)]
    for s in (-1, 1):
        body += [ball((s * .105, .455, .115), .108, (1.12, .82, .62), (0, s * .25, -s * .12)), ball((s * .2, .37, -.055), .115, (.75, 1.5, .85), (0, 0, -s * .22)), cap((s * .05, .66, -.03), (s * .25, .56, -.02), .06, .075),
                 ball((s * .315, .52, 0), .118, (1, 1.05, 1)), ball((s * .09, .5, -.12), .085, (1.1, 1.3, .55))]
        body += [ball((s * .043, .33 - i * .072, .112), .04, (1.05, .82, .6)) for i in range(3)]
    arms = limbs(j, 'shoulder', 'elbow', .1, .1, .07) + limbs(j, 'elbow', 'wrist', .078, .084, .046, .082)
    for s in (-1, 1):
        p, q = j[s]['shoulder'], j[s]['elbow']; e = tuple(aim(p, q).to_euler())
        arms += [ball(p.lerp(q, .55) + V(0, .015, .045), .082, (.85, 1.35, .85), e), ball(p.lerp(q, .5) + V(0, -.01, -.05), .078, (.85, 1.4, .8), e)]
    neck = [cap((0, .55, -.01), (0, .7, .015), .098, .088)]

    def shade(P, N, C):
        return C + (rgb(0x97492c) - C) * np.clip(1 - np.abs(P[:, 1:2] - .42) * 9, 0, .25)
    m.add(body + arms + neck, tan, SKIN, blend=.011, keep=.24, paint=shade)
    for s in (-1, 1):                              # veins on forearm and biceps
        p, q, w = j[s]['shoulder'], j[s]['elbow'], j[s]['wrist']
        v1 = [p.lerp(q, t) + V(s * .012 * math.sin(t * 9), .02, .118 - abs(t - .55) * .06) for t in np.linspace(.25, .92, 6)]
        up = V(0, .086, .012); v2 = [q.lerp(w, t) + up * (1 - max(0, t - .45) * .75) + V(.014 * math.sin(t * 11), 0, 0) for t in np.linspace(.12, .95, 7)]
        v3 = [q.lerp(w, t) + V(s * .05, .068, 0) * (1 - max(0, t - .45) * .8) + V(.01 * math.sin(t * 13), 0, 0) for t in np.linspace(.2, .85, 6)]
        m.add([tube(v1, [.004, .0075, .008, .008, .006, .004], 6), tube(v2, .0072, 6), tube(v3, .006, 6)], 0x955a3a, SKIN)
    shorts = [ball((0, .02, 0), .165, (1.08, .75, .9))] + [cap(j[s]['hip'], j[s]['hip'].lerp(j[s]['knee'], .72), .125, .13, 18) for s in (-1, 1)]
    m.add(shorts, INK, CLOTH, blend=.014, keep=.3)
    for s in (-1, 1):
        a, b = j[s]['hip'], j[s]['knee']; m.add(tube([a + V(s * .115, -.02, .0), a.lerp(b, .4) + V(s * .128, 0, 0), a.lerp(b, .74) + V(s * .128, 0, 0)], .015, 6), red, CLOTH)
    m.add(lathe([(.15, -.055), (.176, -.045), (.172, .045), (.15, .055)], 32, xf((0, .13, 0)), .87), 0x6b3f22, LEATHER)
    m.add(rbox((.085, .085, .02), (0, .13, .155)), 0xf2bd4b, GOLD, bevel=.012)
    legs = limbs(j, 'hip', 'knee', .12, .125, .085) + limbs(j, 'knee', 'ankle', .083, .085, .055, .075, -.03)
    m.add(legs, tan, SKIN, blend=.012, keep=.25)
    fists(m, j, tan, SKIN, 1.32); shoes(m, j, 0xf4f4f6, INK, red, 1.12)
    for s in (-1, 1):
        m.add(lathe([(.058, 0), (.066, .008), (.066, .05), (.058, .058)], 20, aim(j[s]['wrist'].lerp(j[s]['elbow'], .16), j[s]['elbow'])), INK, CLOTH)
    head(m, tan, 0x20150f, 0x4a2c18, jaw=.106, brow=0x20150f, eye=.022, y=.815, wide=1.04)
    m.add([ball((0, .868, -.012), .1455, (1.01, .94, 1.0)), ball((0, .81, -.06), .11, (1.12, .8, .85))], 0x20150f, (.9, 0, 0), blend=.012, keep=.3)      # close crop
    beard = [tube([(-.137, .79, .02), (-.118, .735, .062), (-.062, .698, .104), (0, .688, .116), (.062, .698, .104), (.118, .735, .062), (.137, .79, .02)], [.014, .022, .026, .03, .026, .022, .014], 8), tube([(-.045, .775, .134), (0, .782, .147), (.045, .775, .134)], .0085, 6)]
    m.add(beard, 0x20150f, (.9, 0, 0))
    m.add(lathe([(.148, -.02), (.157, -.013), (.157, .013), (.148, .02)], 30, xf((0, .9, -.006), (-.12, 0, 0)), 1.0), red, CLOTH)
    return m


def lock(pts, r, flat=.55):
    """One lock of hair: fat in the middle, pointed at the end."""
    n = len(pts); return tube(pts, [r * (.55 + .45 * math.sin(math.pi * min(1, i / (n - 1) * 1.25 + .1))) if i < n - 1 else r * .08 for i in range(n)], 9)


def claudia():
    m = Model('claudia', .5).node('body'); skin, dark, pink, cyan, yellow, steel, white = 0xe6b494, 0x1b1d29, 0xff2fa0, 0x27e6ff, 0xffd22e, 0x8f9ab3, 0xe8ecf6
    j = J(.185, .1, .5)
    top = [ball((0, .43, .012), .15, (1.05, .9, .82)), ball((0, .24, 0), .115, (1.02, 1.3, .8)), ball((0, .1, 0), .12, (1.08, .75, .88))]
    m.add(top, dark, (.5, .05, 0), blend=.012, keep=.3)
    m.add(tube([(0, .52, .13), (0, .4, .145), (0, .28, .1), (0, .14, .115)], .007, 6), cyan, GLOW)
    # cropped jacket, open at the front
    f = lambda grow: lambda u, v: ((.165 + .03 * v + grow) * math.sin((u - .5) * 5.1) * (1.13 - .1 * (1 - v)), .575 - .27 * v, -(.13 + .03 * v + grow) * math.cos((u - .5) * 5.1) - .004)
    m.add(sheet(f(.012), 40, 10, .022), yellow, (.42, 0, 0), angle=60)
    m.add(tube([f(.012)(i / 24, 1) for i in range(25)], .017, 8), INK, LEATHER); m.add(tube([f(.028)(i / 24, .86) for i in range(25)], .006, 6), pink, GLOW)
    m.add(limbs(j, 'shoulder', 'elbow', .088, .083, .073) + [cap(j[s]['elbow'], j[s]['elbow'].lerp(j[s]['wrist'], .3), .073, .07) for s in (-1, 1)], yellow, (.42, 0, 0), blend=.013, keep=.3)
    collar = sheet(lambda u, v: ((.088 + .03 * v) * math.sin((u - .5) * 5), .57 + .1 * v, -(.08 + .03 * v) * math.cos((u - .5) * 5) + .01), 30, 5, .018); m.add(collar, INK, LEATHER, angle=60)
    m.add(tube([((.118) * math.sin((u - .5) * 5), .672, -.11 * math.cos((u - .5) * 5) + .01) for u in np.linspace(0, 1, 16)], .006, 6), pink, GLOW)
    m.add(plate([(-.05, -.05), (0, -.085), (.05, -.05), (.05, .05), (0, .085), (-.05, .05)], .014, xf((0, .44, -.178), (.1, math.pi, 0))), INK, LEATHER, bevel=.004)
    m.add(plate([(-.028, -.03), (0, -.05), (.028, -.03), (.028, .03), (0, .05), (-.028, .03)], .016, xf((0, .44, -.184), (.1, math.pi, 0))), pink, GLOW)
    for s in (-1, 1):                              # steel forearms with lit seams
        e, w = j[s]['elbow'], j[s]['wrist']; a = e.lerp(w, .3)
        m.add(lathe([(.076, 0), (.08, .01), (.08, .025), (.07, .032)], 20, aim(a, w)), INK, LEATHER)
        m.add(cap(a, w, .055, .042, 18), dark, (.32, .3, 0)); n = (w - a).length
        shell = lathe([(.05, .05), (.062, .06), (.056, n * .8), (.045, n * .85)], 20, aim(a, w)); m.add(shell, white, (.3, .2, 0))
        m.add([hoop(a.lerp(w, t), .054, .005, tuple(aim((0, 0, 0), w - a).to_euler())) for t in (.93,)], cyan, GLOW)
        m.add(tube([a.lerp(w, t) + V(0, .058, 0) for t in (.3, .5, .75)], .005, 6), pink, GLOW)
    m.add([ball((0, .035, 0), .143, (1.06, .8, .88))] + limbs(j, 'hip', 'knee', .098, .092, .068) + limbs(j, 'knee', 'ankle', .067, .066, .05), 0x262a3a, CLOTH, blend=.013, keep=.3)
    for s in (-1, 1):
        a, b, c = j[s]['hip'], j[s]['knee'], j[s]['ankle']
        m.add(tube([a + V(s * .096, -.03, 0), a.lerp(b, .5) + V(s * .094, 0, 0), b + V(s * .069, 0, 0), b.lerp(c, .5) + V(s * .064, 0, 0)], .006, 6), cyan if s > 0 else pink, GLOW)
        m.add(ball(b + V(0, .005, .025), .062, (1, 1.2, .8)), white, (.3, .2, 0))
    m.add(rbox((.075, .12, .05), a.lerp(b, .5) + V(.1, .02, 0), (0, 0, .12)), INK, LEATHER, bevel=.012)
    m.add(lathe([(.142, -.022), (.158, -.018), (.158, .018), (.142, .022)], 28, xf((0, .11, 0), (0, 0, .07)), .85), INK, LEATHER); m.add(rbox((.06, .045, .02), (0, .11, .137)), cyan, GLOW, bevel=.008)
    fists(m, j, dark, (.32, .35, 0), .92); shoes(m, j, INK, white, pink, 1.02, .07)
    m.add(cap((0, .5, 0), (0, .69, .02), .05, .047), skin, SKIN)
    head(m, skin, INK, cyan, jaw=.083, brow=0x5a1a4c, eye=.029, wide=.96)
    m.add(tube([(.098, .835, .098), (.108, .79, .085), (.09, .75, .09)], .0035, 5), cyan, GLOW); m.add(tube([(-.025, .741, .1355), (0, .7445, .1425), (.025, .741, .1355)], .0055, 6), 0xe0337a, EYE)
    # asymmetric bob: dark roots, hot pink sweep, shaved side with a lit implant
    m.add([ball((0, .865, -.022), .15, (1, .92, 1.03)), ball((0, .79, -.072), .118, (1.08, 1, .8))], 0x2a1230, (.45, 0, 0), blend=.012, keep=.3)
    swoop = [lock([(-.03 + i * .018, .995 - i * .004, .03 - i * .018), (.07 + i * .012, .985 - i * .01, .085 - i * .03), (.142 + i * .004, .9, .09 - i * .036), (.158, .8, .075 - i * .036), (.146 - i * .003, .69 + i * .004, .07 - i * .034)], .046) for i in range(6)]
    fringe = [lock([(-.02, .995, .04), (.03 + i * .02, .975, .125), (.075 + i * .02, .92, .148 - i * .012), (.115 + i * .012, .865, .128 - i * .01)], .034) for i in range(3)]
    back = [lock([(x * .5, .985, -.07), (x * .95, .92, -.15), (x * 1.08, .8, -.168), (x, .68 + abs(x) * .1, -.135)], .05) for x in np.linspace(-.11, .13, 6)]
    m.add(swoop + fringe + back, pink, (.36, 0, 0), blend=.0085, keep=.3, to=0x8b35ff)
    m.add(rbox((.014, .05, .075), (-.146, .885, .0), (0, 0, -.14)), steel, METAL, bevel=.006); m.add([rbox((.01, .008, .05), (-.155, .875 + i * .016, 0), (0, 0, -.14)) for i in range(2)], cyan, GLOW)
    for s in (-1, 1):
        m.add(hoop((s * .143, .752, .005), .02, .0045, (math.pi / 2, .3, 0)), cyan, GLOW)
    return m


def cynthia():
    m = Model('cynthia', .5).node('body'); skin, white, pink, rose, lilac, hair = 0xffdcc8, 0xfff7fb, 0xff9cc8, 0xff5fa2, 0xc9b6ff, 0xffb0d4
    j = J(.175, .095, .49)
    m.add([ball((0, .41, .005), .148, (1.08, .95, .86)), ball((0, .22, 0), .13, (1.02, 1.05, .86))], lilac, CLOTH, blend=.013, keep=.3)
    puffs = [ball(j[s]['shoulder'] + V(s * .035, -.01, 0), .098, (1.05, .95, 1)) for s in (-1, 1)] + [cap(j[s]['shoulder'], j[s]['shoulder'].lerp(j[s]['elbow'], .55), .09, .085) for s in (-1, 1)]
    m.add(puffs, lilac, CLOTH, blend=.012, keep=.35)
    m.add(limbs(j, 'shoulder', 'elbow', .05, .05, .045) + limbs(j, 'elbow', 'wrist', .046, .045, .036), skin, SKIN, blend=.011, keep=.3)
    for s in (-1, 1):
        a, e, w = j[s]['shoulder'], j[s]['elbow'], j[s]['wrist']
        m.add(hoop(a.lerp(e, .62), .074, .014, tuple(aim(a, e).to_euler())), white, CLOTH)
        c = w.lerp(e, .42); m.add(cap(c, w, .052, .042), white, (.55, 0, 0))
        fr = sheet(lambda u, v: ((.048 + .035 * v) * math.cos(u * math.tau), .055 * v + .008 * v * math.cos(u * math.tau * 9), (.048 + .035 * v) * math.sin(u * math.tau)), 60, 3, .008); fr.transform(aim(c, e)); m.add(fr, white, CLOTH, angle=70)
        m.add(hoop(c, .054, .009, tuple(aim(w, e).to_euler())), rose, CLOTH)
    # sailor collar, scarf bow and pleated skirt over leggings
    m.add(sheet(lambda u, v: ((.075 + .095 * v) * math.sin((u - .5) * 5.6), .575 - .06 * v - .05 * v * v, -(.07 + .085 * v) * math.cos((u - .5) * 5.6) - .012), 36, 6, .014), white, CLOTH, angle=60)
    m.add(tube([(.163 * math.sin((u - .5) * 5.6), .482, -.153 * math.cos((u - .5) * 5.6) - .012) for u in np.linspace(0, 1, 26)], .006, 6), rose, CLOTH)
    cloth, knot = bow((0, .47, .15), .23); m.add(cloth, rose, (.4, 0, 0), blend=.0065, keep=.35); m.add(knot, 0xff3d8e, (.3, 0, 0))
    pleat = lambda u, v: ((.128 + .15 * v) * math.cos(u * math.tau) * (1 + .055 * v * math.sin(u * math.tau * 16)), .155 - .25 * v, .88 * (.128 + .15 * v) * math.sin(u * math.tau) * (1 + .055 * v * math.sin(u * math.tau * 16)))
    m.add(sheet(pleat, 96, 4, .01), pink, CLOTH, angle=50); m.add(tube([pleat(i / 64, .9) for i in range(65)], .0065, 4), white, CLOTH)
    m.add(lathe([(.122, -.022), (.137, -.018), (.137, .018), (.122, .022)], 28, xf((0, .155, 0)), .88), white, CLOTH)
    cloth, knot = bow((0, .15, -.15), .3, math.pi); [b.transform(Matrix.Translation((0, .3, 0)) @ Matrix.Scale(-1, 4, (0, 1, 0))) for b in cloth + [knot]]
    m.add(cloth, rose, (.4, 0, 0), blend=.008, keep=.35); m.add(knot, 0xff3d8e, (.3, 0, 0))
    m.add([ball((0, .02, 0), .135, (1.05, .8, .88))] + limbs(j, 'hip', 'knee', .09, .086, .064) + limbs(j, 'knee', 'ankle', .062, .062, .045), 0x5b4a8c, CLOTH, blend=.013, keep=.3)
    for s in (-1, 1):                              # leg warmers
        a, b = j[s]['ankle'], j[s]['knee']; n = (b - a).length
        m.add(lathe(folds([(.062, .0), (.084, .02), (.078, n * .5), (.07, n * .55)], 6, .004), 24, aim(a, b)), white, CLOTH, sub=1); m.add(hoop(a.lerp(b, .54), .072, .009, tuple(aim(a, b).to_euler())), pink, CLOTH)
    fists(m, j, white, (.55, 0, 0), .88); shoes(m, j, pink, white, rose, 1.0)
    # head: large eyes, blush, long twin tails, cat-ear band
    m.add(cap((0, .5, 0), (0, .67, .015), .043, .042), skin, SKIN); y = .81
    m.add([egg((0, y + .04, 0), .165, .46, 1.0, 1.0), ball((0, y - .03, .164), .0085)], skin, SKIN, blend=.0095, keep=.35)
    for s in (-1, 1):
        x, q = s * .066, (-.05, s * .4, 0)
        m.add(ball((x, y + .012, .138), .038, (.95, 1.18, .42), q), 0xffffff, EYE)
        m.add(ball((x - s * .002, y + .009, .1455), .0295, (.9, 1.25, .42), q), 0x5b3fd0, EYE, to=0x7fe0ff); m.add(ball((x - s * .002, y + .012, .1535), .0135, (.9, 1.35, .42), q), 0x1c1440, EYE)
        m.add(ball((x + .009, y + .029, .157), .0085, (1, 1.1, .5), q), 0xffffff, GLOW); m.add(ball((x - .009, y - .009, .1585), .0045, d=2), 0xffffff, GLOW)
        m.add(tube([(x - s * .034, y + .04, .152), (x, y + .062, .153), (x + s * .03, y + .046, .135), (x + s * .048, y + .034, .115)], [.004, .0085, .008, .002], 6), 0x4a2450, CLOTH)
        m.add(tube([(x - s * .022, y + .084, .152), (x + s * .004, y + .092, .148), (x + s * .028, y + .084, .132)], [.003, .005, .003], 6), 0xd977a8, CLOTH)
        m.add(ball((s * .092, y - .034, .13), .021, (1.1, .6, .4), (0, s * .62, 0)), 0xff9aa8, SKIN)
    m.add(tube([(-.024, y - .06, .157), (-.012, y - .067, .159), (0, y - .06, .161), (.012, y - .067, .159), (.024, y - .06, .157)], .0036, 6), 0xb8405e, SKIN)   # little cat smile
    m.add([ball((0, y + .062, -.022), .174, (1.01, .95, 1)), ball((0, y - .01, -.07), .14, (1.1, 1, .8))], hair, (.42, 0, 0), blend=.012, keep=.3)
    bangs = [lock([(x * .3, y + .225, .06), (x * .75, y + .185, .148 - abs(x) * .25), (x * 1.02, y + .12, .176 - abs(x) * .42), (x * 1.08, y + .075 - abs(x) * .05, .17 - abs(x) * .45)], .037) for x in np.linspace(-.13, .13, 7)]
    sides = [lock([(s * .125, y + .15, .075), (s * .165, y + .06, .085), (s * .162, y - .05, .085), (s * .14, y - .14, .1)], .031) for s in (-1, 1)]
    m.add(bangs + sides, hair, (.4, 0, 0), blend=.0085, keep=.33, to=0xff86bd)
    m.add(tube([(0, y + .222, -.06), (0, y + .165, -.148), (0, y + .06, -.193), (0, y - .06, -.205), (0, y - .135, -.165)], .006, 6), 0xe07fb0, CLOTH)
    for s in (-1, 1):
        r0 = V(s * .16, y + .12, -.07)
        tails = [lock([r0, r0 + V(s * (.1 + .02 * i), .02 - .01 * i, -.03 - .03 * i), r0 + V(s * (.17 + .025 * i), -.14, -.07 - .035 * i), r0 + V(s * (.16 + .03 * i), -.34, -.1 - .03 * i), r0 + V(s * (.2 - .03 * i), -.5 - .04 * i, -.06 - .05 * i), r0 + V(s * (.26 - .06 * i), -.6 - .05 * i, -.08 - .05 * i)], .062 - .006 * i) for i in range(3)]
        m.add(tails, hair, (.4, 0, 0), blend=.0105, keep=.33, to=0xb48cff)
        cloth, knot = bow(r0 + V(s * .035, .02, .035), .22, 0, .6); m.add(cloth, rose, (.4, 0, 0), blend=.0065, keep=.35); m.add(knot, 0xff3d8e, (.3, 0, 0))
        ear = V(s * .1, y + .2, -.005); m.add([lathe([(.056, 0), (.046, .035), (.026, .075), (.006, .1), (0, .102)], 20, xf(ear, (0, 0, -s * .38)), .5)], white, CLOTH, sub=1)
        m.add([lathe([(.036, 0), (.03, .03), (.016, .06), (0, .076)], 16, xf(ear + V(0, .006, .014), (0, 0, -s * .38)), .5)], pink, CLOTH)
    m.add(tube([(.178 * math.sin(a), y + .055 + .178 * math.cos(a), -.005) for a in np.linspace(-1.45, 1.45, 14)], .011, 8), white, CLOTH)
    return m


ALL = [rider, tyson, claudia, cynthia]
