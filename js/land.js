// Builds a landscape: a floating island with a hill, tracks, scenery, sky and light.
import * as THREE from 'three';
import { seeded, smooth, lerp, clamp, skyDome } from './kit.js';
import { LANDS } from './data.js';
import { make, geometry, toy, toyMaterial, shared } from './models.js';

const HILL = 8.6, MID = -16, RX = 19.5, RZ = 31;
const THEMES = {
  meadow: {
    grass: [0x7ddb4f, 0x52c04a], track: [0xf2cf8d, 0xdcae66], cliff: [0xb58a6a, 0x7c5470], lip: 0x3f9f45, floor: 0,
    sky: [0x2f9bf0, 0xa6e4ff, 0xe9f8ff], fog: [0xbfeaff, 70, 190], sun: [0xfff1d0, 3.1, [-13, 24, -19]], fill: [0xbfe4ff, 0x9fd08a, 1.15], rim: [0xfff6d8, 0.42], env: 0.55,
    tufts: [0xa8ef6a, 0x46ad45], motes: 0xffffff,
    props: [['oak', 15, 2.7, 1], ['blossom', 9, 2.7, 1], ['pine', 14, 2.7, 1.15], ['bush', 24, 2, 1], ['rock', 14, 2, 0.9], ['daisy', 46, 1.8, 1.2], ['poppy', 34, 1.8, 1.2], ['bluebell', 30, 1.8, 1.2]],
    marks: [['tent', -12.4, -33, 1.35, 0.5], ['tent', 12.6, -31, 1.2, -0.5], ['tent', 0.3, -38, 1.1, 0]],
  },
  swamp: {
    grass: [0x4fae83, 0x2f8a78], track: [0xd3b184, 0xa98662], cliff: [0x6e6a96, 0x40386e], lip: 0x2a7a6e, floor: -1.7, pool: 'water', poolColour: [0x2fc8bd, 0x146a86],
    sky: [0x3a3f9e, 0xc78ad0, 0xffc6a8], fog: [0xb48fcb, 52, 150], sun: [0xffd0a0, 2.7, [13, 21, -19]], fill: [0xb9a6ff, 0x3f8f86, 1.25], rim: [0xffb8e0, 0.6], env: 0.5,
    tufts: [0x74d8a0, 0x2d8472], motes: 0xd8ff7a,
    props: [['swamptree', 22, 2.7, 1], ['deadtree', 9, 2.4, 1], ['shroom', 34, 1.9, 1], ['redshroom', 16, 1.9, 0.8], ['reed', 40, 1.8, 1], ['lily', 26, 1.9, 1, true], ['rock', 12, 2, 0.8], ['bush', 10, 2, 0.8]],
    marks: [['hut', -11.6, -31, 1.4, 0.5], ['hut', 12.4, -24, 1.3, -0.6], ['bones', 9, -36, 1.6, 0.7]],
  },
  canyon: {
    grass: [0xc9694f, 0xa04a4e], track: [0xf0b283, 0xcf8560], cliff: [0x8a4a58, 0x4a2748], lip: 0x7a3345, floor: -1.5, pool: 'lava', poolColour: [0xffa51f, 0xe8320c],
    sky: [0x4a2a78, 0xff8a5c, 0xffd27a], fog: [0xff9a70, 60, 170], sun: [0xffdcae, 2.9, [-13, 22, -18]], fill: [0xffb0a0, 0x8a3a4a, 1.15], rim: [0xffb060, 0.7], env: 0.5,
    tufts: [0xffb14a, 0xc85a3a], motes: 0xffb03a,
    props: [['spire', 26, 2.8, 1], ['deadtree', 14, 2.4, 0.9], ['autumn', 7, 2.7, 0.9], ['rock', 26, 1.9, 1], ['crystal', 20, 1.9, 0.9], ['bones', 7, 2.4, 1]],
    marks: [['spire', -13, -30, 1.9, 0], ['spire', 13.2, -33, 2, 1], ['bones', 11.5, -22, 1.7, 0.6]],
  },
};
const NOISE = `float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

export function buildLand(id, renderer) {
  const map = LANDS[id], th = THEMES[id], rnd = seeded(id.length * 991 + 7), scene = new THREE.Scene(), col = h => ({ value: new THREE.Color(h) });
  const trash = [], keep = o => (trash.push(o), o);
  shared.rim.value.set(th.rim[0]); shared.rimPower.value = th.rim[1];

  const lanes = map.lanes.map(pts => { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); return { pts: c.getSpacedPoints(240), length: c.getLength() }; });
  const laneDistance = (x, z) => { let best = 1e9; for (const l of lanes) for (let i = 0; i < l.pts.length; i += 2) { const p = l.pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) best = d; } return Math.sqrt(best); };
  const edge = (x, z) => (Math.abs(x / RX) ** 2.7 + Math.abs((z - MID) / RZ) ** 2.7) ** (1 / 2.7);      // 1 at the rim of the island
  const height = (x, z) => {
    const h = HILL * smooth(27, 3.4, Math.hypot(x * 1.12, z)), track = smooth(3.4, 1.3, laneDistance(x, z)), t = edge(x, z);
    const bumps = (Math.sin(x * 0.5 + 1) * Math.cos(z * 0.41) + Math.sin(x * 0.19 - z * 0.3)) * 0.4, flat = smooth(3, 7, Math.hypot(x, z));
    const sunk = th.floor * smooth(3.6, 0.5, h) * smooth(0.97, 0.88, t), rim = th.pool ? smooth(0.86, 0.96, t) * 0.55 * smooth(3, 0, h) : 0;
    return h + lerp((bumps + sunk) * flat, th.pool ? 0.18 : -0.05, track) + rim - smooth(0.95, 1.02, t) * 0.25;
  };

  // Distance to the track and ground height, as a texture the ground and water shaders read, so edges stay crisp up close
  const TW = 160, TH = 256, tex = new Uint8Array(TW * TH * 4), X0 = -22, XS = 44, Z0 = -50, ZS = 70;
  for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) { const x = X0 + (i + 0.5) / TW * XS, z = Z0 + (j + 0.5) / TH * ZS, k = (j * TW + i) * 4; tex[k] = clamp(laneDistance(x, z) / 6, 0, 1) * 255; tex[k + 1] = clamp((height(x, z) + 3) / 6, 0, 1) * 255; tex[k + 3] = 255; }
  const field = keep(new THREE.DataTexture(tex, TW, TH)); field.magFilter = field.minFilter = THREE.LinearFilter; field.needsUpdate = true;
  const place = `vec2 fuv = vec2((wp.x - ${X0.toFixed(1)}) / ${XS.toFixed(1)}, (wp.z - ${Z0.toFixed(1)}) / ${ZS.toFixed(1)});`;

  // The island: rings of points spreading from the middle, then folding down into a cliff
  const SEG = 150, TOP = 62, SIDE = 15, pos = [], idx = [];
  for (let j = 0; j <= TOP + SIDE; j++) for (let i = 0; i < SEG; i++) {
    const a = i / SEG * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), k = 1 / (Math.abs(ca) ** 2.7 + Math.abs(sa) ** 2.7) ** (1 / 2.7), t = Math.min(1, j / TOP);
    let x = ca * k * t * RX, z = MID + sa * k * t * RZ, y = height(x, z);
    if (j > TOP) { const d = (j - TOP) / SIDE, w = Math.sin(a * 9) * 0.05 + Math.sin(a * 23 + d * 6) * 0.03, r = (1 - d * d * 0.85) * (1 + w * Math.sin(d * 3)) + Math.sin(d * 14 + a * 3) * 0.02 * (1 - d); x = x * r; z = MID + (z - MID) * r; y -= d * 15 * (0.75 + 0.25 * Math.sin(a * 5 + 1)) + 0.1; }
    pos.push(x, y, z);
  }
  for (let j = 0; j < TOP + SIDE; j++) for (let i = 0; i < SEG; i++) { const a = j * SEG + i, b = j * SEG + (i + 1) % SEG, c = a + SEG, d = b + SEG; idx.push(a, b, c, b, d, c); }
  const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const gm = keep(new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 }));
  gm.onBeforeCompile = s => {
    Object.assign(s.uniforms, { field: { value: field }, ga: col(th.grass[0]), gb: col(th.grass[1]), ta: col(th.track[0]), tb: col(th.track[1]), ca: col(th.cliff[0]), cb: col(th.cliff[1]), lip: col(th.lip) });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp; varying float up;').replace('#include <begin_vertex>', '#include <begin_vertex>\n wp = position; up = normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wp; varying float up; uniform sampler2D field; uniform vec3 ga, gb, ta, tb, ca, cb, lip; ${NOISE}`).replace('#include <color_fragment>', `
      ${place} float d = texture2D(field, fuv).r * 6.0, n = noise(wp.xz * 0.45), f = noise(wp.xz * 2.6), wob = (noise(wp.xz * 1.7) - 0.5) * 0.45;
      vec3 c = mix(ga, gb, smoothstep(0.3, 0.7, n + (f - 0.5) * 0.25)); c *= 0.95 + 0.1 * noise(wp.xz * 7.0);
      float e = d + wob; c = mix(c, gb * 0.72, smoothstep(2.15, 1.55, e) * 0.75);
      vec3 path = mix(tb, ta, smoothstep(1.5, 0.35, e)); path = mix(path, ta * 1.08, smoothstep(0.62, 0.7, noise(wp.xz * 3.1)) * 0.6); path = mix(path, tb * 0.86, smoothstep(0.74, 0.8, noise(wp.xz * 5.3 + 9.0)) * 0.7);
      c = mix(c, path, smoothstep(1.52, 1.44, e)); c = mix(c, tb * 0.8, smoothstep(1.3, 1.46, e) * smoothstep(1.56, 1.46, e) * 0.8);
      float steep = smoothstep(0.62, 0.42, up + (f - 0.5) * 0.15); vec3 rock = mix(cb, ca, smoothstep(-13.0, 1.5, wp.y)); rock *= 0.86 + 0.22 * smoothstep(0.35, 0.65, noise(vec2(wp.y * 1.5 + n, (wp.x + wp.z) * 0.12)));
      c = mix(c, lip, smoothstep(0.85, 0.66, up) * (1.0 - steep) * 0.7); c = mix(c, rock, steep); diffuseColor.rgb = c;`);
  };
  gm.customProgramCacheKey = () => 'ground';
  const ground = new THREE.Mesh(g, gm); ground.receiveShadow = true; scene.add(ground);

  if (th.pool) {      // water or lava
    const lava = th.pool === 'lava', pts = []; for (let i = 0; i < 80; i++) { const a = i / 80 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 0.945 / (Math.abs(c) ** 2.7 + Math.abs(s) ** 2.7) ** (1 / 2.7); pts.push(new THREE.Vector2(c * k * RX, -(MID + s * k * RZ))); }
    const pg = keep(new THREE.ShapeGeometry(new THREE.Shape(pts))); pg.rotateX(-Math.PI / 2);
    const pm = keep(new THREE.MeshStandardMaterial({ roughness: lava ? 0.8 : 0.12, metalness: 0, transparent: !lava, opacity: 0.9 }));
    pm.onBeforeCompile = s => {
      Object.assign(s.uniforms, { field: { value: field }, pa: col(th.poolColour[0]), pb: col(th.poolColour[1]), time: shared.time });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n wp = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wp; uniform sampler2D field; uniform vec3 pa, pb; uniform float time; ${NOISE}`).replace('#include <color_fragment>', `
        ${place} float deep = -0.35 - (texture2D(field, fuv).g * 6.0 - 3.0), a = noise(wp.xz * 0.55 + vec2(time * 0.12, time * 0.07)), b = noise(wp.xz * 1.3 - vec2(time * 0.16, 0.0));
        float web = smoothstep(0.09, 0.0, abs(a + b * 0.5 - 0.75)); float shore = smoothstep(0.34 + 0.08 * sin(time * 1.6 + a * 9.0), 0.1, deep);
        ${lava ? 'vec3 c = mix(pb, pa, smoothstep(0.35, 0.8, a * 0.6 + b * 0.5)); c = mix(c, vec3(0.16, 0.03, 0.05), smoothstep(0.56, 0.7, noise(wp.xz * 0.8 + time * 0.05)) * 0.85); c = mix(c, pa * 1.2, shore);' : 'vec3 c = mix(pa, pb, smoothstep(0.0, 1.3, deep)); c = mix(c, vec3(0.85, 1.0, 0.97), web * 0.35 + shore * 0.85);'} diffuseColor.rgb = c;`)
        .replace('#include <emissivemap_fragment>', lava ? 'totalEmissiveRadiance += diffuseColor.rgb * 0.45;' : '');
    };
    pm.customProgramCacheKey = () => 'pool' + lava;
    const pool = new THREE.Mesh(pg, pm); pool.position.y = -0.35; pool.receiveShadow = !lava; scene.add(pool);
  }

  // Scenery, one draw call per kind
  const o = new THREE.Object3D(), solids = [];
  const free = (x, z, r) => laneDistance(x, z) > r && Math.hypot(x, z) > 4.6 && map.pads.every(p => Math.hypot(p[0] - x, p[1] - z) > r * 0.95) && edge(x, z) < 0.93;
  const plant = (kind, list) => { const m = new THREE.InstancedMesh(geometry(kind), toy, list.length); list.forEach(([x, y, z, s, turn], i) => { o.position.set(x, y, z); o.rotation.set(0, turn, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = !['daisy', 'poppy', 'bluebell', 'lily', 'reed'].includes(kind); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); };
  const tall = ['oak', 'blossom', 'pine', 'autumn', 'swamptree', 'deadtree', 'spire'];
  for (const [kind, n, r, s, onWater] of th.props) {
    const list = [];
    for (let tries = 0; list.length < n && tries < n * 40; tries++) {
      const x = (rnd() - 0.5) * RX * 2, z = MID + (rnd() - 0.5) * RZ * 2, y = height(x, z), wet = th.pool && y < -0.3;
      if (!free(x, z, r) || !!onWater !== !!wet || (tall.includes(kind) && ((z < -21 && Math.abs(x) < 13.5) || (Math.abs(x) < 9 && z < 5) || solids.some(q => Math.hypot(q[0] - x, q[1] - z) < 1.9)))) continue;
      if (tall.includes(kind)) solids.push([x, z]); list.push([x, onWater ? -0.33 : y - 0.05, z, s * (0.8 + rnd() * 0.5), rnd() * 6.28]);
    }
    if (list.length) plant(kind, list);
  }
  for (const [kind, x, z, s, turn] of th.marks) { const m = make(kind); m.position.set(x, height(x, z) - 0.1, z); m.scale.setScalar(s); m.rotation.y = turn; scene.add(m); }

  // Grass blades that sway
  const blade = [], bcol = [], bsurf = [], bn = [], ca = new THREE.Color(th.tufts[0]), cb = new THREE.Color(th.tufts[1]);
  for (let i = 0; i < 4; i++) { const a = i * 1.7, x = Math.sin(a) * 0.09, z = Math.cos(a) * 0.09, h = 0.34 + (i % 3) * 0.1, dx = Math.cos(a) * 0.045, dz = -Math.sin(a) * 0.045, lx = Math.sin(a) * 0.12, lz = Math.cos(a) * 0.12;
    for (const [px, py, pz, c] of [[x - dx, 0, z - dz, cb], [x + dx, 0, z + dz, cb], [x + lx, h, z + lz, ca]]) { blade.push(px, py, pz); bcol.push(c.r, c.g, c.b, 1); bsurf.push(0.8, 0, 0, 0); bn.push(0, 1, 0); } }
  const tg = keep(new THREE.BufferGeometry()); tg.setAttribute('position', new THREE.Float32BufferAttribute(blade, 3)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(bcol, 4)); tg.setAttribute('_surf', new THREE.Float32BufferAttribute(bsurf, 4));
  const tm = keep(toyMaterial({ side: THREE.DoubleSide }, function sway(s) { s.vertexShader = s.vertexShader.replace('vSurf = _surf.xyz;', 'vSurf = _surf.xyz; float sw = sin(time * 1.8 + instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5) * position.y * 0.28; transformed.x += sw; transformed.z += sw * 0.5;'); }));
  const spots = []; for (let i = 0; i < 9000 && spots.length < 1700; i++) { const x = (rnd() - 0.5) * RX * 2, z = MID + (rnd() - 0.5) * RZ * 2; if (free(x, z, 1.75) && height(x, z) > -0.25 && Math.sin(x * 0.9) + Math.cos(z * 0.8 + x * 0.3) > -0.5) spots.push([x, z]); }
  const tufts = new THREE.InstancedMesh(tg, tm, spots.length); spots.forEach(([x, z], i) => { o.position.set(x, height(x, z) - 0.02, z); o.rotation.set(0, rnd() * 6, 0); o.scale.setScalar(0.8 + rnd() * 0.8); o.updateMatrix(); tufts.setMatrixAt(i, o.matrix); }); tufts.frustumCulled = false; tufts.receiveShadow = true; scene.add(tufts);

  // What you defend, and where monsters come from
  const camp = make('camp'); camp.position.set(0, height(0, 0) + 0.05, 0); scene.add(camp);
  const swirl = keep(new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { time: shared.time }, vertexShader: 'varying vec2 u; void main() { u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 u; uniform float time; void main() { float d = length(u), a = atan(u.y, u.x), s = sin(a * 3.0 + d * 9.0 - time * 4.0) * 0.5 + 0.5; vec3 c = mix(vec3(0.25, 0.05, 0.6), vec3(0.95, 0.45, 1.0), s * (1.0 - d * 0.5)); c += pow(max(0.0, 1.0 - d), 3.0); gl_FragColor = vec4(c, smoothstep(1.0, 0.86, d) * 0.95);\n #include <colorspace_fragment>\n }' }));
  const gates = lanes.map(l => { const i = Math.round(map.start / l.length * 240), a = l.pts[i], b = l.pts[i + 3], gate = make('portal'), disc = new THREE.Mesh(keep(new THREE.CircleGeometry(1.35, 32)), swirl); disc.position.y = 1.3; gate.add(disc); gate.position.set(a.x, height(a.x, a.z), a.z); gate.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); scene.add(gate); return gate; });

  // Sky, distant islands, clouds
  const sunAt = new THREE.Vector3(...th.sun[2]); scene.add(skyDome(...th.sky, new THREE.Vector3(-0.35, 0.28, 0.9), th.sun[0]));
  const far = [], cm = keep(toyMaterial({ fog: true, transparent: true, opacity: 0.94 }));
  for (const [x, y, z, s] of [[-26, 3, 46, 2.6], [30, 9, 58, 3.4], [6, 13, 80, 3], [-52, 14, 74, 4], [-34, -9, -8, 2.2], [36, -8, 4, 2.4]]) { const m = make('isle', toy, false); m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.y = x; scene.add(m); far.push([m, y, 0.5, x]); }
  for (const [x, y, z, s] of [[-20, 6, 40, 3.4], [16, 4, 44, 4], [40, 16, 80, 6], [-38, 20, 84, 7], [2, 22, 95, 7], [-27, -12, -20, 4], [28, -13, -26, 5], [-10, -17, -58, 6], [14, -15, -56, 5], [25, -6, 16, 4], [-26, -8, 18, 4.5]]) { const m = make('cloud', cm, false); m.position.set(x, y, z); m.scale.set(s * 1.2, s * 0.8, s); scene.add(m); far.push([m, y, 0.3, x, x]); }
  scene.fog = new THREE.Fog(...th.fog); scene.add(new THREE.HemisphereLight(...th.fill));
  const sun = new THREE.DirectionalLight(th.sun[0], th.sun[1]); sun.position.copy(sunAt); sun.target.position.set(0, 0, -15); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 23, bottom: -23, near: 1, far: 75 }); scene.add(sun, sun.target);

  // Reflections come from a tiny copy of this sky
  const es = new THREE.Scene(); es.add(skyDome(...th.sky, sunAt, th.sun[0])); const lamp = new THREE.Mesh(new THREE.SphereGeometry(14, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(th.sun[0]).multiplyScalar(9) })); lamp.position.copy(sunAt).normalize().multiplyScalar(110); es.add(lamp);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(es, 0.02, 1, 300); pm.dispose(); scene.environment = env.texture; scene.environmentIntensity = th.env;

  const mp = new Float32Array(70 * 3); for (let i = 0; i < 70; i++) mp.set([(rnd() - 0.5) * 24, 1 + rnd() * 10, 6 - rnd() * 40], i * 3);
  const dot = document.createElement('canvas'); dot.width = dot.height = 32; const dg = dot.getContext('2d'), gr = dg.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(0.4, '#fffc'); gr.addColorStop(1, '#fff0'); dg.fillStyle = gr; dg.fillRect(0, 0, 32, 32);
  const motes = new THREE.Points(keep(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(mp, 3))), keep(new THREE.PointsMaterial({ map: keep(new THREE.CanvasTexture(dot)), color: th.motes, size: id === 'meadow' ? 0.16 : 0.26, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }))); scene.add(motes);

  return {
    scene, lanes, height, laneDistance, edge, gates,
    animate(time) { shared.time.value = time; motes.position.set(Math.sin(time * 0.3) * 0.8, id === 'canyon' ? (time * 0.7) % 3 : Math.sin(time * 0.5) * 0.5, 0); for (const [m, y, k, ph, x] of far) { m.position.y = y + Math.sin(time * 0.5 + ph) * k; if (x !== undefined) m.position.x = x + Math.sin(time * 0.05 + ph) * 3; } },
    dispose() { trash.forEach(t => t.dispose()); env.dispose(); sun.shadow.map?.dispose(); scene.traverse(q => q.isInstancedMesh && q.dispose()); },
  };
}
