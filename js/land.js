// Builds a landscape: hill, lanes, scenery, sky and light.
import * as THREE from 'three';
import { box, ball, cyl, cone, merge, mesh, solid, seeded, smooth, lerp, clamp, sky } from './kit.js';
import { MAPS } from './data.js';

const HILL = 8.6;
const THEMES = {
  meadow: {
    grass: [0x86b44a, 0x6fa040, 0x9cc45a], track: 0xc9a06a, rock: 0x9a917f, floor: 0,
    sky: [[-1, 0xffd9a0], [-0.05, 0xffdfae], [0.08, 0xffc58a], [0.3, 0x9fcfdf], [1, 0x4d9fd0]], fog: [0xffd7a3, 58, 125],
    sun: [0xfff0cc, 3.1, [-17, 24, -12]], ambient: [0xcfe6ff, 0x8a7a4a, 1.45],
  },
  swamp: {
    grass: [0x55704a, 0x476143, 0x647a4c], track: 0x8d7350, rock: 0x5b6460, floor: -1.5,
    sky: [[-1, 0x93b39c], [0.03, 0x93b39c], [0.16, 0xd9c58f], [0.4, 0x5d8f92], [1, 0x27525f]], fog: [0x93b39c, 46, 112],
    sun: [0xffe2a8, 2.5, [15, 21, -12]], ambient: [0xa9d6cf, 0x4c5a44, 1.6],
  },
};

export function buildLand(id) {
  const map = MAPS[id], th = THEMES[id], rnd = seeded(id.length * 991), scene = new THREE.Scene();
  const lanes = map.lanes.map(pts => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    return { pts: curve.getSpacedPoints(240), length: curve.getLength() };
  });
  const laneDistance = (x, z) => {
    let best = 1e9;
    for (const l of lanes) for (let i = 0; i < l.pts.length; i += 2) { const p = l.pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) best = d; }
    return Math.sqrt(best);
  };
  const hill = (x, z) => HILL * smooth(27, 3, Math.hypot(x * 1.15, z));
  const height = (x, z) => {
    const h = hill(x, z), track = smooth(3.4, 1.3, laneDistance(x, z));
    const far = smooth(16, 34, Math.abs(x)) * 5 + smooth(5, 30, z) * -5;
    const bumps = (Math.sin(x * 0.55 + 1) * Math.cos(z * 0.47) + Math.sin(x * 0.21 - z * 0.33)) * 0.42;
    const flat = smooth(2.5, 6, Math.hypot(x, z));
    const sunk = th.floor * smooth(3.4, 0.6, h);          // swamp ground drops below the water
    return h + lerp((bumps + sunk) * flat, id === 'swamp' ? 0.12 : -0.1, track) + far;
  };

  // Ground, coloured by lane, slope and noise
  const g0 = new THREE.PlaneGeometry(100, 110, 120, 130); g0.rotateX(-Math.PI / 2); g0.translate(0, 0, -5);
  const p0 = g0.attributes.position;
  for (let i = 0; i < p0.count; i++) p0.setY(i, height(p0.getX(i), p0.getZ(i)));
  const g = g0.toNonIndexed(); g.computeVertexNormals();
  const pos = g.attributes.position, nor = g.attributes.normal, col = new Float32Array(pos.count * 3), c = new THREE.Color(), t = new THREE.Color();
  const grass = th.grass.map(h => new THREE.Color(h));
  for (let i = 0; i < pos.count; i += 3) {
    const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    c.copy(grass[0]).lerp(grass[Math.sin(x * 0.7) + Math.cos(z * 0.6 + x * 0.2) > 0 ? 1 : 2], 0.5 + rnd() * 0.4);
    if (nor.getY(i) < 0.8) c.lerp(t.set(th.rock), 0.6);
    const d = laneDistance(x, z);
    if (d < 1.55) c.lerp(t.set(th.track), 1 - smooth(1.1, 1.6, d) * 0.7);
    if (Math.hypot(x, z) < 2.4) c.lerp(t.set(th.track), 0.75);
    c.multiplyScalar(0.95 + rnd() * 0.1);
    for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const ground = new THREE.Mesh(g, solid); ground.receiveShadow = true; scene.add(ground);

  // Scenery, merged into one mesh
  const parts = [], at = (x, z, list, s = 1, turn = 0) => {
    const y = height(x, z);
    for (const [geo, colr, p = [0, 0, 0], r = [0, 0, 0], sc = [1, 1, 1]] of list) {
      const cx = Math.cos(turn), sx = Math.sin(turn), [px, py, pz] = p || [0, 0, 0];
      parts.push([geo, colr, [x + (px * cx + pz * sx) * s, y + py * s, z + (pz * cx - px * sx) * s], r, (sc || [1, 1, 1]).map(v => v * s)]);
    }
  };
  const free = (x, z, r) => laneDistance(x, z) > r && Math.hypot(x, z) > 5 && map.pads.every(p => Math.hypot(p[0] - x, p[1] - z) > r);
  const scatter = (n, r, make) => { for (let i = 0, k = 0; i < n && k < n * 12; k++) { const x = (rnd() - 0.5) * 62, z = 36 - rnd() * 78; if (free(x, z, r) && !(z > -14 && z < 4 && Math.abs(x) < 9 && r > 2) && !(z < -24 && Math.abs(x) < 13 && r > 2)) { make(x, z); i++; } } };

  if (id === 'meadow') {
    const greens = [0x6f9f3c, 0x5c8d3a, 0x86b548, 0xd9963a, 0xe3b04b];
    scatter(96, 2.6, (x, z) => {
      const s = 0.9 + rnd() * 0.9, col = greens[Math.floor(rnd() * 5)];
      rnd() < 0.4
        ? at(x, z, [[cyl(0.15, 0.22, 1, 6), 0x7a5230, [0, 0.4, 0]], [cone(1.15, 1.6, 7), 0x4c7f45, [0, 1.5, 0]], [cone(0.9, 1.4, 7), 0x5a9150, [0, 2.4, 0]], [cone(0.6, 1.1, 7), 0x6aa35a, [0, 3.2, 0]]], s)
        : at(x, z, [[cyl(0.16, 0.24, 1.4, 6), 0x7a5230, [0, 0.6, 0]], [ball(1.05, 1), col, [0, 2, 0]], [ball(0.72, 1), col, [0.65, 1.65, 0.3]], [ball(0.66, 1), col, [-0.6, 1.75, -0.2]]], s);
    });
    scatter(150, 1.7, (x, z) => { const c1 = [0xffffff, 0xf7d154, 0xe86a7a, 0xb08be0][Math.floor(rnd() * 4)]; at(x, z, [0, 1, 2].flatMap(() => { const a = (rnd() - 0.5) * 0.9, b = (rnd() - 0.5) * 0.9; return [[cyl(0.02, 0.02, 0.3, 3), 0x5c8d3a, [a, 0.13, b]], [ball(0.1, 0), c1, [a, 0.32, b]]]; })); });
    // A windmill and a goblin camp in the distance
    at(-9, 17, [[cyl(1.1, 1.7, 4.4, 8), 0xf0e2c4, [0, 2.2, 0]], [cone(1.5, 1.4, 8), 0xb8503a, [0, 5.1, 0]], [box(0.7, 1.2, 0.2), 0x7a4e2b, [0, 0.8, 1.6]]], 1.1);
    for (const [x, z] of [[-12, -30], [12.5, -33], [0.5, -37]]) at(x, z, [[cone(1.4, 2.1, 6), 0xa8322d, [0, 1, 0]], [cyl(0.05, 0.05, 1, 4), 0x5d4a3a, [0, 2.4, 0]], [box(0.6, 0.35, 0.04), 0xf2c14e, [0.3, 2.7, 0]]], 1.2);
  } else {
    scatter(72, 2.4, (x, z) => {
      const s = 0.9 + rnd() * 0.8, b = rnd() * 6, moss = rnd() < 0.5 ? 0x5f7f4a : 0x6d8a45;
      const trunk = [[cyl(0.14, 0.36, 2.8, 6), 0x5a4a42, [0, 1.2, 0], [0, 0, 0.1]], [cyl(0.06, 0.13, 1.5, 5), 0x5a4a42, [0.4, 2.7, 0], [0.2, 0, -0.8]], [cyl(0.05, 0.11, 1.3, 5), 0x5a4a42, [-0.55, 2.6, 0.1], [0, 0, 0.9]]];
      at(x, z, rnd() < 0.45 ? trunk : [...trunk, [ball(1, 1), moss, [0.1, 3.3, 0], null, [1.5, 0.5, 1.5]], [ball(0.6, 1), moss, [0.9, 2.9, 0.3], null, [1.3, 0.5, 1.2]], ...[-0.7, 0.2, 1.1].map(v => [cone(0.13, 1.1, 4), moss, [v, 2.6, 0.7], [Math.PI, 0, 0]])], s, b);
    });
    scatter(80, 1.8, (x, z) => at(x, z, [0, 1, 2, 3].map(() => [cyl(0.02, 0.035, 1.5, 3), 0x8a9a4e, [(rnd() - 0.5) * 0.7, 0.75, (rnd() - 0.5) * 0.7], [(rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3]])));
    // Ogre huts on the far bank
    for (const [x, z] of [[-11.5, -31], [12, -25], [-9, 14]]) at(x, z, [[cyl(1.3, 1.5, 1.6, 7), 0x6b5138, [0, 1.6, 0]], [cone(2, 1.7, 7), 0x8a7a45, [0, 3.2, 0]], [box(0.7, 1, 0.2), 0x2b2018, [0, 1.4, 1.4]]], 1.1);
  }
  scatter(34, 1.9, (x, z) => at(x, z, [[ball(0.5, 0), th.rock, [0, 0.12, 0], [rnd() * 3, rnd() * 3, 0], [1.2, 0.8, 1]]], 0.5 + rnd()));
  for (const [x, z, s] of [[-3.4, 3.4, 0.9], [3.7, 3, 1.1], [-2.6, 5.2, 0.7], [2.4, 5.6, 0.8], [0.3, 6.3, 0.6]]) at(x, z, [[ball(0.6, 1), th.grass[1], [0, 0.25, 0], null, [1.3, 0.8, 1]], [ball(0.4, 1), th.grass[2], [0.5, 0.2, 0.2]], ...[0, 1, 2].map(i => [ball(0.09, 0), id === 'meadow' ? 0xf4e4ff : 0xffb86b, [i * 0.35 - 0.3, 0.68 - i * 0.08, 0.25]])], s);
  // Standing stones mark the player's hilltop
  for (const a of [0.9, 1.7, 2.5, 3.8, 4.6, 5.4]) at(Math.sin(a) * 2.6, Math.cos(a) * 2.6, [[box(0.5, 1, 0.35), 0xb9b2a3, [0, 0.35, 0], [0, a, 0.06]]], 0.75);
  const props = mesh(parts); scene.add(props);

  const glows = [];
  let water = null;
  if (id === 'swamp') {
    water = new THREE.Mesh(new THREE.PlaneGeometry(110, 120), new THREE.MeshLambertMaterial({ color: 0x4f8f86, transparent: true, opacity: 0.86 }));
    water.rotation.x = -Math.PI / 2; water.position.set(0, -0.32, -5); water.receiveShadow = true; scene.add(water);
    const shrooms = [];
    scatter(38, 1.8, (x, z) => { const y = Math.max(height(x, z), -0.3), s = 0.5 + rnd() * 0.8; shrooms.push([cyl(0.05 * s, 0.07 * s, 0.4 * s, 5), 0xe8f7d8, [x, y + 0.2 * s, z]], [cone(0.26 * s, 0.24 * s, 7), rnd() < 0.5 ? 0x7dffd0 : 0xffb86b, [x, y + 0.48 * s, z]]); });
    glows.push(mesh(shrooms, { lit: false }));
  }
  const clouds = [];
  for (let i = 0; i < 9; i++) { const x = -76 + i * 19 + rnd() * 6, y = 27 + (i % 3) * 7 + rnd() * 3, s = 1.6 + rnd() * 1.6; for (let k = -1; k < 2; k++) clouds.push([ball(s * (k ? 0.75 : 1), 1), id === 'meadow' ? 0xfff3e0 : 0xb9cdb2, [x + k * s * 1.2, y, 88], null, [1.3, 0.55, 0.7]]); }
  const cloudMesh = mesh(clouds, { lit: false, jitter: 0.02 }); cloudMesh.material = cloudMesh.material.clone(); cloudMesh.material.fog = false; glows.push(cloudMesh);
  scene.add(...glows, sky(th.sky));

  scene.fog = new THREE.Fog(...th.fog);
  scene.add(new THREE.HemisphereLight(...th.ambient));
  const sun = new THREE.DirectionalLight(th.sun[0], th.sun[1]);
  sun.position.set(...th.sun[2]).add(new THREE.Vector3(0, 0, -14)); sun.target.position.set(0, 0, -14);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 24, bottom: -24, near: 1, far: 80 });
  scene.add(sun, sun.target);

  // Drifting motes: pollen in the meadow, fireflies in the swamp
  const n = 60, mp = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) mp.set([(rnd() - 0.5) * 26, 1 + rnd() * 10, 6 - rnd() * 36], i * 3);
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(mp, 3)),
    new THREE.PointsMaterial({ color: id === 'swamp' ? 0xe6ff8a : 0xfff6d8, size: id === 'swamp' ? 0.17 : 0.1, transparent: true, opacity: 0.85 }));
  scene.add(motes);

  return {
    scene, lanes, height, pads: map.pads, laneDistance,
    animate(time) { motes.position.set(Math.sin(time * 0.3) * 0.8, Math.sin(time * 0.5) * 0.5, 0); cloudMesh.position.x = Math.sin(time * 0.02) * 12; if (water) water.position.y = -0.32 + Math.sin(time * 0.8) * 0.04; },
    dispose() { scene.traverse(o => { if (o.isMesh && o.geometry !== undefined && (o === ground || o === props || glows.includes(o))) o.geometry.dispose(); }); sun.shadow.map?.dispose(); },
  };
}
