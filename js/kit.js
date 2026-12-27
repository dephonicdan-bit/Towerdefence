// Shared helpers: maths, sky, soft particles, glowing rings and floating numbers.
import * as THREE from 'three';

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const turnTo = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
export function seeded(seed) {          // same landscape every visit
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function skyDome(top, middle, low, sunDir, sunColour) {
  const c = h => ({ value: new THREE.Color(h) });
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: c(top), b: c(middle), d: c(low), sunDir: { value: sunDir.clone().normalize() }, sun: c(sunColour) },
    vertexShader: 'varying vec3 v; void main() { v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 v; uniform vec3 a, b, d, sun, sunDir;
      void main() { vec3 n = normalize(v); vec3 c = mix(b, a, smoothstep(0.02, 0.6, n.y)); c = mix(c, d, smoothstep(0.02, -0.5, n.y));
        float s = max(dot(n, sunDir), 0.0); c += sun * (pow(s, 6.0) * 0.18 + pow(s, 220.0) * 0.9); gl_FragColor = vec4(c, 1.0);\n #include <colorspace_fragment>\n }` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(170, 32, 24), m); dome.renderOrder = -5; dome.frustumCulled = false;
  return dome;
}

// Soft round particles in a single draw call. glow 1 adds light (fire, magic); glow 0 is solid (dust, smoke).
export class Sparks {
  constructor(scene, count = 420) {
    this.n = count; this.next = 0; this.list = Array.from({ length: count }, () => ({ life: 0, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0 }));
    const g = this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array(count * 3); this.col = new Float32Array(count * 4); this.dat = new Float32Array(count * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('tone', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('dat', new THREE.BufferAttribute(this.dat, 2));
    this.scale = { value: 800 };
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { scale: this.scale },
      vertexShader: 'attribute vec4 tone; attribute vec2 dat; varying vec4 c; varying float glow; uniform float scale; void main() { c = tone; glow = dat.y; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_PointSize = dat.x * scale / -p.z; gl_Position = projectionMatrix * p; }',
      fragmentShader: `varying vec4 c; varying float glow; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = mix(smoothstep(1.0, 0.72, d), pow(max(0.0, 1.0 - d), 1.6), glow) * c.a; if (a < 0.004) discard;
        gl_FragColor = vec4(mix(c.rgb, c.rgb + pow(max(0.0, 1.0 - d * 1.7), 2.0), glow), 1.0);\n #include <colorspace_fragment>\n gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - glow * 0.85)); }` });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 6; scene.add(this.points); this.c = new THREE.Color(); this.update(0);
  }
  add(x, y, z, vx, vy, vz, colour, size = 0.3, life = 0.6, o) {
    const s = this.list[this.next]; this.next = (this.next + 1) % this.n;
    this.c.set(colour); Object.assign(s, { x, y, z, vx, vy, vz, r: this.c.r, g: this.c.g, b: this.c.b, size, life, max: life, gravity: 9, glow: 0, grow: 0, drag: 0, home: null, alpha: 1 }, o);
  }
  burst(x, y, z, colour, n = 8, speed = 3, size = 0.3, life = 0.6, o) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random(), r = Math.sqrt(1 - u * u) * speed * (0.5 + Math.random() * 0.7); this.add(x, y, z, Math.cos(a) * r, u * speed * 1.2, Math.sin(a) * r, Array.isArray(colour) ? colour[i % colour.length] : colour, size * (0.6 + Math.random() * 0.7), life * (0.7 + Math.random() * 0.5), o); }
  }
  update(dt) {
    this.list.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        if (s.home && s.life < s.max * 0.62) { const k = 1 - Math.exp(-10 * dt); s.x += (s.home.x - s.x) * k; s.y += (s.home.y - s.y) * k; s.z += (s.home.z - s.z) * k; }
        else { const k = 1 - Math.min(1, s.drag * dt); s.vx *= k; s.vz *= k; s.vy = s.vy * k - s.gravity * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; }
      }
      const t = s.life > 0 ? s.life / s.max : 0;
      this.pos[i * 3] = s.x; this.pos[i * 3 + 1] = t ? s.y : -99; this.pos[i * 3 + 2] = s.z;
      this.dat[i * 2] = t ? s.size * (1 + s.grow * (1 - t)) * (s.grow ? 1 : Math.min(1, t * 2.2)) : 0; this.dat[i * 2 + 1] = s.glow || 0;
      this.col.set([s.r || 0, s.g || 0, s.b || 0, t ? Math.min(1, t * (s.grow ? 1.4 : 4)) * s.alpha : 0], i * 4);
    });
    for (const k of ['position', 'tone', 'dat']) this.geo.attributes[k].needsUpdate = true;
  }
}

// Flat rings that spread out and fade: impacts, spells, footstomps.
export class Rings {
  constructor(scene) {
    this.pool = Array.from({ length: 14 }, () => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, depthTest: false, uniforms: { c: { value: new THREE.Color() }, k: { value: 0 }, fill: { value: 0 } },
        vertexShader: 'varying vec2 u; void main() { u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float k, fill; void main() { float d = length(u), w = 0.22 * (1.0 - k) + 0.03; float a = smoothstep(1.0, 0.96, d) * smoothstep(1.0 - w - 0.12, 1.0 - w * 0.5, d) + fill * 0.35 * smoothstep(1.0, 0.9, d); gl_FragColor = vec4(c, a * (1.0 - k));\n #include <colorspace_fragment>\n }' }));
      m.visible = false; m.renderOrder = 4; scene.add(m); return { m, t: 1, life: 1, size: 1 };
    });
    this.i = 0;
  }
  add(x, y, z, size, colour, life = 0.45, fill = 1) { const r = this.pool[this.i++ % this.pool.length]; r.t = 0; r.life = life; r.size = size; r.m.position.set(x, y + 0.15, z); r.m.material.uniforms.c.value.set(colour); r.m.material.uniforms.fill.value = fill; r.m.visible = true; }
  update(dt) { for (const r of this.pool) if (r.m.visible) { r.t += dt / r.life; if (r.t >= 1) { r.m.visible = false; continue; } const k = 1 - (1 - r.t) ** 3; r.m.scale.setScalar(r.size * (0.25 + 0.75 * k)); r.m.material.uniforms.k.value = r.t; } }
}

// Numbers that pop up over monsters.
export class Numbers {
  constructor(scene) {
    this.pool = Array.from({ length: 26 }, () => {
      const c = document.createElement('canvas'); c.width = 160; c.height = 72; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, fog: false, toneMapped: false })); s.visible = false; s.renderOrder = 9; scene.add(s); return { s, c, t, life: 0, vx: 0 };
    });
    this.i = 0;
  }
  add(x, y, z, text, colour, size = 1) {
    const n = this.pool[this.i++ % this.pool.length], g = n.c.getContext('2d'); g.clearRect(0, 0, 160, 72); g.font = '54px "Lilita One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 11; g.strokeStyle = '#1d2440'; g.strokeText(text, 80, 38); g.fillStyle = colour; g.fillText(text, 80, 38); n.t.needsUpdate = true;
    n.s.position.set(x + (Math.random() - 0.5) * 0.7, y, z); n.size = size; n.life = 0.75; n.vx = (Math.random() - 0.5) * 1.2; n.s.visible = true;
  }
  update(dt) { for (const n of this.pool) if (n.s.visible) { n.life -= dt; if (n.life <= 0) { n.s.visible = false; continue; } const k = 1 - n.life / 0.75; n.s.position.y += dt * 2.6 * (1 - k); n.s.position.x += n.vx * dt; const q = n.size * (k < 0.18 ? 0.5 + k * 4 : 1.2 - k * 0.2); n.s.scale.set(2.2 * q, q, 1); n.s.material.opacity = Math.min(1, n.life * 4); } }
}
