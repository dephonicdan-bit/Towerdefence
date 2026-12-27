// Loads the Blender models (made by art/) and turns them into things the game can use.
// Colour, roughness, metalness and glow are stored per vertex, so everything shares one material.
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const library = {}; // model name -> { part name -> geometry }
const PI = Math.PI, lerp = (a, b, k) => a + (b - a) * k;

const surface = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide, envMapIntensity: 0.55 });
surface.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _surf; varying vec3 vSurf;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = _surf.xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSurf;')
    .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 glowColour = diffuseColor.rgb; diffuseColor.rgb *= 1.0 - vSurf.z * 0.75;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(vSurf.x, 0.05);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += glowColour * vSurf.z;');
};

export async function loadModels(progress) {
  const names = ['hands', 'weapons', 'figures'], loader = new GLTFLoader(); let done = 0;
  await Promise.all(names.map(async name => {
    const res = await fetch(new URL(`./models/${name}.json`, import.meta.url));
    if (!res.ok) throw new Error(`models/${name}.json did not load (${res.status})`);
    const raw = atob((await res.json()).glb), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const g = await loader.parseAsync(bytes.buffer, '');
    for (const model of g.scene.children) {
      const kind = library[name] ||= {}, parts = kind[model.name] = {};
      for (const c of model.children) parts[c.name.split('.').pop().replace(model.name, '') || c.name] = c.geometry;
    }
    progress?.(++done / names.length);
  }));
}

// ---------- hands ----------
// Hand space: wrist at 0, fingers along +y, back of the hand towards +z, a right hand with its thumb on -x.
// These joints and the rest pose must match art/hands.py.
const FINGERS = [[-0.315, 0.9, 0.4], [-0.105, 0.95, 0.45], [0.105, 0.92, 0.42], [0.305, 0.84, 0.34]];

function skeleton() {
  const bone = (parent, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); parent?.add(b); return b; };
  const palm = bone(null, 0, 0, 0), arm = bone(palm, 0, -0.16, 0);
  const fingers = FINGERS.map(([x, y, n]) => { const a = bone(palm, x, y, 0.02), b = bone(a, 0, n, 0), c = bone(b, 0, n * 0.68, 0); a.rotation.z = -x * 0.6; return [a, b, c]; });
  const t = bone(palm, -0.3, 0.2, -0.06), u = bone(t, 0, 0.42, 0), v = bone(u, 0, 0.3, 0);
  t.rotation.set(-0.25, 0, 0.75); u.rotation.z = -0.2; v.rotation.z = -0.1;
  palm.updateMatrixWorld(true);
  return { palm, arm, fingers, thumb: [t, u, v], bones: [palm, arm, ...fingers.flat(), t, u, v] };
}

// Gives every vertex its nearest bones. A finger's vertices only ever follow that finger and the palm.
function skin(geometry) {
  if (geometry.attributes.skinIndex) return geometry;
  const rig = skeleton(), at = b => b.getWorldPosition(new THREE.Vector3()), segs = [];
  for (const [x, y] of FINGERS) segs.push({ bone: 0, chain: -1, a: new THREE.Vector3(x * 0.7, 0.1, 0), b: new THREE.Vector3(x, y - 0.08, 0), r: 0.2 });
  segs.push({ bone: 1, chain: -1, a: new THREE.Vector3(0, -0.24, 0), b: new THREE.Vector3(0, -4.6, 0), r: 0.36 });
  [...rig.fingers, rig.thumb].forEach((f, i) => {
    const pts = f.map(at), last = f[2].localToWorld(new THREE.Vector3(0, i < 4 ? FINGERS[i][2] * 0.46 : 0.17, 0));
    pts.push(last); for (let j = 0; j < 3; j++) segs.push({ bone: 2 + i * 3 + j, chain: i, a: pts[j], b: pts[j + 1], r: i < 4 ? 0.12 : 0.15 });
  });
  const P = geometry.attributes.position, n = P.count, index = new Uint8Array(n * 4), weight = new Float32Array(n * 4);
  const p = new THREE.Vector3(), line = new THREE.Line3(), q = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(P, i);
    const near = segs.map(s => { line.set(s.a, s.b).closestPointToPoint(p, true, q); return { s, d: q.distanceTo(p) / s.r }; }).sort((a, b) => a.d - b.d);
    const chain = near.find(e => e.s.chain >= 0).s.chain, best = new Map();
    for (const { s, d } of near) if ((s.chain < 0 || s.chain === chain) && !best.has(s.bone)) best.set(s.bone, (1 / (d * d + 0.05)) ** 5);
    const top = [...best].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((t, e) => t + e[1], 0);
    top.forEach(([b, w], k) => { index[i * 4 + k] = b; weight[i * 4 + k] = w / sum; });
  }
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  return geometry;
}

export function makeHand(character) {
  const hand = new THREE.Group(), rig = skeleton();
  const mesh = new THREE.SkinnedMesh(skin(library.hands[character].hand), surface);
  mesh.frustumCulled = false; mesh.add(rig.palm); mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(rig.bones)); hand.add(mesh);
  const [t, u, v] = rig.thumb;
  hand.userData = {
    arm: rig.arm,
    // curl: 0 is a flat hand, 1 is a closed fist
    pose(curl, spread = 0.12, thumb = curl) {
      rig.fingers.forEach(([a, b, c], i) => {
        const k = Math.max(0, Math.min(1.05, curl * (1 + (i - 1.5) * 0.03)));
        a.rotation.set(-1.38 * k, 0, -FINGERS[i][0] * spread * 3 * (1 - k)); b.rotation.x = -1.72 * k; c.rotation.x = -1.05 * k;
      });
      t.rotation.set(lerp(-0.25, -0.75, thumb), lerp(0, 0.5, thumb), lerp(0.75, 0.12, thumb));
      u.rotation.set(-0.35 * thumb, 0, lerp(-0.2, -0.95, thumb)); v.rotation.set(0, 0, lerp(-0.1, -0.6, thumb));
    },
  };
  return hand;
}

// ---------- weapons ----------
const HALO = 0x35e0a0;
// Lies along x with the business end towards -x, turning about the middle of the grip.
export function makeWeapon(id) {
  const g = new THREE.Group();
  for (const part of Object.values(library.weapons[id])) g.add(new THREE.Mesh(part, surface));
  if (library.weapons[id].blade) { // light saber: soft coloured layers round the white core
    for (let i = 0; i < 7; i++) {
      const r = 0.09 + i * 0.026, o = 0.3 * (1 - i / 7.5) ** 1.6;
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, 2.45, 8, 18), new THREE.MeshBasicMaterial({ color: HALO, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.rotation.z = PI / 2; m.position.x = -2.11; g.add(m);
    }
  }
  return g;
}

// ---------- full figures ----------
// Looks towards -z. Feet at -0.9, top of the head near 1. The fist in art/figures.py is built round HOLD.
const HOLD = { x: 0.61, y: 0.4, z: -0.36, size: 0.21 };
export function makeFigure(character, weapon) {
  const g = new THREE.Group(), body = new THREE.Group(); body.rotation.y = PI; g.add(body);
  for (const part of Object.values(library.figures[character])) body.add(new THREE.Mesh(part, surface));
  if (weapon) {
    const w = makeWeapon(weapon), hold = new THREE.Group(); w.rotation.x = 1.2; hold.add(w); g.add(hold);
    hold.position.set(HOLD.x, HOLD.y, HOLD.z); hold.scale.setScalar(HOLD.size);
    // blade up and ahead, edge forward
    const up = new THREE.Vector3(-0.12, -0.8, 0.6).normalize(), edge = new THREE.Vector3(0, -0.6, -0.8);
    const side = new THREE.Vector3().crossVectors(up, edge).normalize(); edge.crossVectors(side, up);
    hold.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up, edge, side));
  }
  return g;
}

const rooms = new WeakMap(); // one lighting room per renderer
// Lights a scene. fill is a soft light from the camera, for faces.
export function light(scene, renderer, fill = 0) {
  if (!rooms.has(renderer)) { const maker = new THREE.PMREMGenerator(renderer); rooms.set(renderer, maker.fromScene(new RoomEnvironment(), 0.04).texture); maker.dispose(); }
  scene.environment = rooms.get(renderer);
  const sun = new THREE.DirectionalLight(0xfff6e6, 1.7); sun.position.set(-3, 6, 4);
  const rim = new THREE.DirectionalLight(0x8fb8ff, 1.2); rim.position.set(4, 2, -4);
  const front = new THREE.DirectionalLight(0xffffff, fill); front.position.set(0.5, -1.2, 6);
  scene.add(sun, rim, front, new THREE.HemisphereLight(0xe6efff, 0x3a62b8, 0.55));
  return front;
}
