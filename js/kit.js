// Small helpers for building low-poly models out of coloured primitives.
import * as THREE from 'three';

export const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
export const flash = new THREE.MeshBasicMaterial({ color: 0xffffff });

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const ball = (r, detail = 1) => new THREE.IcosahedronGeometry(r, detail);
export const cyl = (top, bottom, h, sides = 8) => new THREE.CylinderGeometry(top, bottom, h, sides);
export const cone = (r, h, sides = 7) => new THREE.ConeGeometry(r, h, sides);
export const ring = (r, tube, sides = 14) => new THREE.TorusGeometry(r, tube, 5, sides);

// Seeded random, so a landscape looks the same every visit.
export function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eul = new THREE.Euler();
const V = (a, d) => (a ? new THREE.Vector3(...a) : new THREE.Vector3(d, d, d));

// parts: [geometry, colour, position, rotation, scale]. Returns one faceted geometry.
export function merge(parts, jitter = 0.05) {
  const pos = [], nor = [], col = [], rnd = seeded(parts.length * 77 + 5), c = new THREE.Color();
  for (const [geo, colour, p, r, s] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m4.compose(V(p, 0), q.setFromEuler(eul.set(...(r || [0, 0, 0]))), V(s, 1)));
    g.computeVertexNormals();
    const a = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < a.length; i += 9) {
      c.set(colour).multiplyScalar(1 + (rnd() - 0.5) * 2 * jitter);
      for (let k = 0; k < 9; k++) { pos.push(a[i + k]); nor.push(n[i + k]); }
      for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

export function mesh(parts, { lit = true, shadow = true, jitter } = {}) {
  const m = new THREE.Mesh(merge(parts, jitter), lit ? solid : glow);
  m.castShadow = lit && shadow;
  m.receiveShadow = lit;
  return m;
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Sky dome with a vertical gradient. stops: [height from -1 to 1, colour]
export function sky(stops) {
  const g = new THREE.SphereGeometry(150, 20, 24), a = g.attributes.position, col = [], c = new THREE.Color(), d = new THREE.Color();
  for (let i = 0; i < a.count; i++) {
    const h = a.getY(i) / 150;
    let k = 0;
    while (k < stops.length - 2 && h > stops[k + 1][0]) k++;
    c.set(stops[k][1]).lerp(d.set(stops[k + 1][1]), clamp((h - stops[k][0]) / (stops[k + 1][0] - stops[k][0]), 0, 1));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }));
}

// A pool of little cubes for hits, dust, coins and sparkles, drawn in one call.
export class Sparks {
  constructor(scene, count = 220) {
    this.mesh = new THREE.InstancedMesh(box(1, 1, 1), new THREE.MeshBasicMaterial(), count);
    this.mesh.frustumCulled = false;
    this.list = Array.from({ length: count }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
    this.next = 0;
    this.o = new THREE.Object3D();
    this.c = new THREE.Color();
    for (let i = 0; i < count; i++) this.mesh.setColorAt(i, this.c.set(0xffffff));
    scene.add(this.mesh);
    this.update(0);
  }
  add(p, v, colour, size = 0.12, life = 0.6, extra = {}) {
    const i = this.next; this.next = (i + 1) % this.list.length;
    const s = this.list[i];
    s.p.copy(p); s.v.copy(v);
    Object.assign(s, { size, life, max: life, gravity: 9, home: null }, extra);
    this.mesh.setColorAt(i, this.c.set(colour));
    this.mesh.instanceColor.needsUpdate = true;
  }
  burst(p, colour, n = 8, speed = 3, size = 0.12, life = 0.6) {
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) this.add(p, v.set(Math.random() - 0.5, Math.random() * 0.9 + 0.1, Math.random() - 0.5).multiplyScalar(speed * 2), colour, size, life);
  }
  update(dt) {
    this.list.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        if (s.home && s.life < s.max * 0.6) s.p.lerp(s.home, 1 - Math.exp(-9 * dt));
        else { s.v.y -= s.gravity * dt; s.p.addScaledVector(s.v, dt); }
      }
      const k = s.life > 0 ? s.size * Math.min(1, (s.life / s.max) * 2.5) : 0;
      this.o.position.copy(s.p); this.o.rotation.set(s.life * 7, s.life * 9, 0); this.o.scale.setScalar(k);
      this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
