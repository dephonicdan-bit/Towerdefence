"""Modelling helpers on top of Blender's Python module (pip install bpy).

Shapes are made in game space: y is up and characters face +z. Every part goes through real Blender
modifiers (bevel, voxel remesh, subdivision, decimate), then is baked down to one compact GLB in which each
vertex carries its colour (with ambient occlusion) and its surface: roughness, metalness and glow.
"""
import json, math, random, struct
import bpy
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

# Surfaces: roughness, metalness, glow
SKIN, CLOTH, WOOD, STONE, LEAF, LEATHER = (.5, 0, 0), (.85, 0, 0), (.62, 0, 0), (.88, 0, 0), (.7, 0, 0), (.5, 0, 0)
METAL, GOLD, EYE, WET, GLOW, GEM = (.34, .85, 0), (.27, 1, 0), (.06, 0, 0), (.13, 0, 0), (.5, 0, 1), (.08, 0, .45)


def rgb(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return np.array([x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c])


def V(*a):
    return Vector(a[0]) if len(a) == 1 else Vector(a)


def xf(c=(0, 0, 0), rot=(0, 0, 0), s=(1, 1, 1)):
    if isinstance(s, (int, float)):
        s = (s, s, s)
    return Matrix.LocRotScale(Vector(c), Euler(rot), Vector(s))


def aim(a, b):
    """Matrix taking the y axis onto the line a to b."""
    a, b = V(a), V(b)
    return Matrix.Translation(a) @ Vector((0, 1, 0)).rotation_difference(b - a).to_matrix().to_4x4()


# ---------- shape makers: each returns a bmesh ----------

def ball(c=(0, 0, 0), r=1, s=(1, 1, 1), rot=(0, 0, 0), d=3):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=d, radius=r, matrix=xf(c, rot, s))
    return bm


def lathe(profile, seg=20, m=None, squash=1):
    """Spin (radius, y) points round the y axis."""
    bm, rings = bmesh.new(), []
    for r, y in profile:
        if r < 1e-4:
            rings.append([bm.verts.new((0, y, 0))])
        else:
            rings.append([bm.verts.new((r * math.sin(i * math.tau / seg), y, r * squash * math.cos(i * math.tau / seg))) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            f = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            f = list(dict.fromkeys(f))
            if len(f) > 2:
                bm.faces.new(f)
    for ring, flip in ((rings[0], True), (rings[-1], False)):
        if len(ring) > 1:
            bm.faces.new(ring[::-1] if flip else ring)
    if m is not None:
        bm.transform(m)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def cap(a, b, ra, rb=None, seg=12):
    """Rounded, tapered limb from a to b."""
    rb = ra if rb is None else rb
    n = (V(b) - V(a)).length
    p = [(ra * math.sin(t), -ra * math.cos(t)) for t in np.linspace(0, math.pi / 2, 5)]
    p += [(rb * math.cos(t), n + rb * math.sin(t)) for t in np.linspace(0, math.pi / 2, 5)]
    return lathe(p, seg, aim(a, b))


def cone(a, b, ra, rb=0.0, seg=14):
    n = (V(b) - V(a)).length
    return lathe([(ra, 0), (rb, n)], seg, aim(a, b))


def tube(pts, radii, seg=8, closed=False):
    """Sweep a circle along a smooth curve through pts."""
    pts = [V(p) for p in pts]
    n = len(pts)
    radii = radii if isinstance(radii, (list, tuple)) else [radii] * n
    path, rad, steps = [], [], 4
    for i in range(n if closed else n - 1):
        g = (lambda k: pts[k % n]) if closed else (lambda k: pts[max(0, min(n - 1, k))])
        p0, p1, p2, p3 = g(i - 1), g(i), g(i + 1), g(i + 2)
        for k in range(steps):
            t = k / steps
            path.append(.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
            rad.append(radii[i] + (radii[(i + 1) % n] - radii[i]) * t)
    if not closed:
        path.append(pts[-1]); rad.append(radii[-1])
    bm, rings = bmesh.new(), []
    up = Vector((0, 1, 0)) if abs((path[1] - path[0]).normalized().y) < .9 else Vector((1, 0, 0))
    for i, p in enumerate(path):
        t = (path[(i + 1) % len(path)] - path[i - 1]) if closed else (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)])
        t.normalize()
        side = t.cross(up).normalized()
        up = side.cross(t).normalized()
        rings.append([bm.verts.new(p + (side * math.cos(a) + up * math.sin(a)) * max(rad[i], .001)) for a in [k * math.tau / seg for k in range(seg)]])
    for a, b in zip(rings, rings[1:] + ([rings[0]] if closed else [])):
        for i in range(seg):
            bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    if not closed:
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def hoop(c, R, r, rot=(0, 0, 0), seg=20, s=(1, 1, 1)):
    bm = tube([(R * math.cos(a), 0, R * math.sin(a)) for a in [k * math.tau / 8 for k in range(8)]], r, max(6, seg // 3), True)
    bm.transform(xf(c, rot, s))
    return bm


def rbox(size, c=(0, 0, 0), rot=(0, 0, 0), taper=1):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = taper if v.co.y > 0 else 1
        v.co = Vector((v.co.x * size[0] * k, v.co.y * size[1], v.co.z * size[2] * k))
    bm.transform(xf(c, rot))
    return bm


def plate(outline, thick, m=None, puff=0):
    """Flat shape from (x, y) points, given thickness along z."""
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, y, -thick / 2)) for x, y in outline])
    e = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, 0, thick), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)])
    if m is not None:
        bm.transform(m)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def sheet(fn, nu=10, nv=10, thick=.03):
    """Cloth: fn(u, v) gives a point for u, v from 0 to 1."""
    bm = bmesh.new()
    g = [[bm.verts.new(fn(u / nu, v / nv)) for u in range(nu + 1)] for v in range(nv + 1)]
    for v in range(nv):
        for u in range(nu):
            bm.faces.new((g[v][u], g[v][u + 1], g[v + 1][u + 1], g[v + 1][u]))
    bm.normal_update()
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def rough(bm, amount, scale=1.5, seed=0):
    """Push the surface in and out with smooth noise."""
    bm.normal_update()
    off = Vector((seed * 7.3, seed * 3.1, seed * 5.7))
    for v, n in [(v, v.normal.copy()) for v in bm.verts]:
        v.co += n * noise.noise(v.co * scale + off) * amount
    return bm


def boulder(c, r, s=(1, 1, 1), seed=0, cuts=11):
    """A chiselled rock: a cube of stone with planes sliced off."""
    rnd = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.25)
    for _ in range(cuts):
        n = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
        d = rnd.uniform(.72, .95)
        r_ = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * d, plane_no=n, clear_outer=True)
        edges = [e for e in r_['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        if edges:
            bmesh.ops.edgeloop_fill(bm, edges=edges)
    bmesh.ops.dissolve_limit(bm, angle_limit=.32, verts=bm.verts[:], edges=bm.edges[:])
    bm.transform(xf(c, (0, rnd.random() * 6, 0), [r * k for k in s]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


# ---------- building and baking ----------

class Model:
    """Named nodes (limbs), each a list of finished triangles."""

    def __init__(self, name, lod=.42):
        self.lod = lod          # share of triangles kept on dense parts
        self.name, self.nodes, self.pivots, self.cur = name, {}, {}, None

    def node(self, name, pivot=(0, 0, 0)):
        self.cur = name
        self.nodes.setdefault(name, [])
        self.pivots.setdefault(name, pivot)
        return self

    def add(self, shape, colour, surf=CLOTH, bevel=0, blend=0, sub=0, keep=1, angle=38, to=None, mirror=False, seg=2, paint=None):
        """shape: a bmesh, or a list to join. blend: voxel size to melt them into one skin.
        keep: fraction of triangles to keep. to: second colour, faded in towards the bottom.
        paint: function of points, normals and colours that returns new colours."""
        bm = bmesh.new()
        for part in shape if isinstance(shape, list) else [shape]:
            tmp = bpy.data.meshes.new('t'); part.to_mesh(tmp); bm.from_mesh(tmp); bpy.data.meshes.remove(tmp); part.free()
        if mirror:
            tmp = bpy.data.meshes.new('t'); bm.to_mesh(tmp); tmp.transform(Matrix.Scale(-1, 4, (1, 0, 0))); tmp.flip_normals(); bm.from_mesh(tmp); bpy.data.meshes.remove(tmp)
        me = bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o)
        if bevel:
            q = o.modifiers.new('b', 'BEVEL'); q.width = bevel; q.segments = seg; q.limit_method = 'ANGLE'; q.angle_limit = .6
        if blend:
            q = o.modifiers.new('r', 'REMESH'); q.mode = 'VOXEL'; q.voxel_size = blend
            q = o.modifiers.new('s', 'SMOOTH'); q.factor = .5; q.iterations = 7
        if sub:
            q = o.modifiers.new('u', 'SUBSURF'); q.levels = sub
        if self.lod < 1:
            keep *= self.lod if keep == 1 else self.lod ** .6
        if keep < 1 and (len(me.polygons) > 90 or blend):
            q = o.modifiers.new('d', 'DECIMATE'); q.ratio = keep
        out = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        out.polygons.foreach_set('use_smooth', [True] * len(out.polygons))
        out.set_sharp_from_angle(angle=math.radians(angle))
        out.calc_loop_triangles()
        nv, nl, nt = len(out.vertices), len(out.loops), len(out.loop_triangles)
        co = np.empty(nv * 3); out.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
        li = np.empty(nl, int); out.loops.foreach_get('vertex_index', li)
        no = np.empty(nl * 3); out.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3)
        tl = np.empty(nt * 3, int); out.loop_triangles.foreach_get('loops', tl)
        P, N = co[li[tl]], no[tl]
        C = np.repeat(rgb(colour)[None], len(P), 0)
        if to is not None and len(co):
            lo, hi = co[:, 1].min(), co[:, 1].max()
            k = np.clip(1 - (P[:, 1:2] - lo) / max(hi - lo, 1e-6), 0, 1) ** 1.3
            C = C * (1 - k) + rgb(to)[None] * k
        if paint:
            C = paint(P, N, C)
        self.nodes[self.cur].append((P, N, C, np.repeat(np.array(surf, float)[None], len(P), 0)))
        bpy.data.objects.remove(o); bpy.data.meshes.remove(out); bpy.data.meshes.remove(me)
        return self

    def bake(self, rays=22, reach=None, ground=True, strength=.62):
        """Ambient occlusion by casting rays from every vertex against the whole model."""
        out, allp = {}, np.concatenate([x[0] for n in self.nodes.values() for x in n])
        reach = reach or max(.35, .4 * float(np.ptp(allp, 0).max()))
        tris = np.arange(len(allp)).reshape(-1, 3)
        tree = BVHTree.FromPolygons([tuple(p) for p in allp], [tuple(map(int, t)) for t in tris])
        low, gold = allp[:, 1].min(), math.pi * (3 - math.sqrt(5))
        dirs = [Vector((math.cos(i * gold) * math.sqrt(1 - y * y), y, math.sin(i * gold) * math.sqrt(1 - y * y))) for i in range(rays * 2) for y in [1 - (i + .5) / rays]]
        for name, chunks in self.nodes.items():
            P, N, C, S = (np.concatenate([c[k] for c in chunks]) for k in range(4))
            key = np.concatenate([np.round(P, 4), np.round(N, 2), np.round(C, 3), S], 1)
            _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
            P, N, C, S = P[first], N[first], C[first].copy(), S[first]
            for i in range(len(P)):
                if S[i][2] > .9:
                    continue
                p, n = Vector(P[i]), Vector(N[i]).normalized()
                o, hit, tot = p + n * .012, 0., 0
                for d in dirs:
                    w = d.dot(n)
                    if w <= .08:
                        continue
                    tot += w
                    h = tree.ray_cast(o, d, reach)
                    if h[0] is not None:
                        hit += w * (1 - h[3] / reach)
                    elif ground and d.y < 0 and (o.y - low) / -d.y < reach:
                        hit += w * .6 * (1 - (o.y - low) / -d.y / reach)
                C[i] *= 1 - strength * min(1, hit / max(tot, 1e-6) * 1.35)
            out[name] = (P - np.array(self.pivots[name]), N, C, S, inv.reshape(-1))
        self.baked = out
        return self


def write_glb(models, path):
    """One GLB: a node per model, with a child node per limb."""
    blob, views, acc, meshes, nodes, roots = bytearray(), [], [], [], [], []

    def put(arr, comp, kind, target, norm=False, bounds=False):
        while len(blob) % 4:
            blob.append(0)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': arr.nbytes, 'target': target})
        blob.extend(arr.tobytes())
        a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(arr), 'type': kind}
        if norm: a['normalized'] = True
        if bounds: a['min'], a['max'] = arr.min(0).tolist(), arr.max(0).tolist()
        acc.append(a)
        return len(acc) - 1
    total = 0
    for m in models:
        kids = []
        for name, (P, N, C, S, I) in m.baked.items():
            n4 = np.zeros((len(P), 4), np.int8); n4[:, :3] = np.clip(np.round(N * 127), -127, 127)
            c4 = np.full((len(P), 4), 65535, np.uint16); c4[:, :3] = np.clip(C * 65535, 0, 65535)
            s4 = np.zeros((len(P), 4), np.uint8); s4[:, :3] = np.round(S * 255)
            attrs = {'POSITION': put(P.astype(np.float32), 5126, 'VEC3', 34962, bounds=True), 'NORMAL': put(n4, 5120, 'VEC4', 34962, True),
                     'COLOR_0': put(c4, 5123, 'VEC4', 34962, True), '_SURF': put(s4, 5121, 'VEC4', 34962, True)}
            acc[attrs['NORMAL']]['type'] = 'VEC3'; views[acc[attrs['NORMAL']]['bufferView']]['byteStride'] = 4
            idx = I.astype(np.uint16 if len(P) < 65535 else np.uint32)
            meshes.append({'name': name, 'primitives': [{'attributes': attrs, 'indices': put(idx.reshape(-1, 1), 5123 if idx.dtype == np.uint16 else 5125, 'SCALAR', 34963), 'material': 0}]})
            nodes.append({'name': f'{m.name}.{name}', 'mesh': len(meshes) - 1, 'translation': [float(x) for x in m.pivots[name]]})
            kids.append(len(nodes) - 1); total += len(I) // 3
        nodes.append({'name': m.name, 'children': kids}); roots.append(len(nodes) - 1)
    g = {'asset': {'version': '2.0', 'generator': 'surf/art/build.py with Blender ' + bpy.app.version_string}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
         'scene': 0, 'scenes': [{'nodes': roots}], 'nodes': nodes, 'meshes': meshes, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
         'materials': [{'name': 'toy', 'pbrMetallicRoughness': {'roughnessFactor': .6, 'metallicFactor': 0}}]}
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); blob += b'\0' * (-len(blob) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
    return total, 28 + len(js) + len(blob)
