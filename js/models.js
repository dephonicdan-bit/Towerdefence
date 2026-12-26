// Every character, structure and object in the game, built from primitives.
import * as THREE from 'three';
import { TOWERS } from './data.js';
import { box, ball, cyl, cone, ring, merge, mesh, solid, glow } from './kit.js';

/* ---------- characters ---------- */

// A rig is a list of named limbs. Geometry is cached per type, so twenty goblins share one set.
const limb = (name, pivot, parts) => ({ name, pivot, parts });

function humanoid(o) {
  const { skin, top, legs, belly = 0.34, hands = skin, boots = 0x4a3526 } = o;
  const out = [
    limb('legL', [-0.17, 0.52, 0], [[cyl(0.13, 0.11, 0.46, 6), legs, [0, -0.22, 0]], [box(0.23, 0.14, 0.34), boots, [0, -0.45, 0.05]]]),
    limb('legR', [0.17, 0.52, 0], [[cyl(0.13, 0.11, 0.46, 6), legs, [0, -0.22, 0]], [box(0.23, 0.14, 0.34), boots, [0, -0.45, 0.05]]]),
    limb('body', [0, 0.5, 0], [[ball(belly, 1), top, [0, 0.32, 0], null, [1, 1.12, 0.9]], [cyl(belly * 0.98, belly * 0.95, 0.1, 9), 0x3b2a20, [0, 0.13, 0]], ...(o.bodyExtra || [])]),
    limb('armL', [-belly - 0.05, 1.02, 0], [[cyl(0.1, 0.09, 0.44, 6), o.sleeve || top, [0, -0.2, 0]], [ball(0.12, 0), hands, [0, -0.46, 0.02]], ...(o.left || [])]),
    limb('armR', [belly + 0.05, 1.02, 0], [[cyl(0.1, 0.09, 0.44, 6), o.sleeve || top, [0, -0.2, 0]], [ball(0.12, 0), hands, [0, -0.46, 0.02]], ...(o.right || [])]),
    limb('head', [0, 1.22, 0], [[ball(0.31, 1), skin, [0, 0.16, 0.02], null, o.headScale || [1, 0.95, 0.95]], ...o.face]),
  ];
  return out;
}
const eyes = (x, y, z, r = 0.055, c = 0x1c1a1a) => [[ball(r, 0), c, [-x, y, z]], [ball(r, 0), c, [x, y, z]]];
const club = (k = 1) => [[cyl(0.15 * k, 0.06, 0.85 * k, 7), 0x7a5230, [0, -0.5, 0.42 * k], [1.45, 0, 0]], [cyl(0.165 * k, 0.16 * k, 0.09, 7), 0x8d9096, [0, -0.45, 0.68 * k], [1.45, 0, 0]]];

const goblinFace = (big = 0) => [
  [cone(0.12, 0.5, 4), 0x86b04a, [-0.42, 0.22, 0], [0, 0, 1.25]], [cone(0.12, 0.5, 4), 0x86b04a, [0.42, 0.22, 0], [0, 0, -1.25]],
  [cone(0.07, 0.24, 5), 0x7ba043, [0, 0.12, 0.38], [1.5, 0, 0]], ...eyes(0.12, 0.24, 0.27, 0.06, 0xffe27a), ...eyes(0.12, 0.24, 0.32, 0.028),
  [box(0.05, 0.1, 0.04), 0xfff6dc, [-0.09, -0.02, 0.3]], [box(0.05, 0.1, 0.04), 0xfff6dc, [0.09, -0.02, 0.3]],
];
const ogreFace = [
  [box(0.42, 0.2, 0.26), 0x7f9a6a, [0, 0, 0.2]], [box(0.46, 0.09, 0.12), 0x5f7750, [0, 0.27, 0.25]],
  [cone(0.055, 0.22, 5), 0xfff3d2, [-0.15, 0.12, 0.33]], [cone(0.055, 0.22, 5), 0xfff3d2, [0.15, 0.12, 0.33]],
  [cone(0.08, 0.2, 5), 0x7f9a6a, [-0.34, 0.22, 0], [0, 0, 1.2]], [cone(0.08, 0.2, 5), 0x7f9a6a, [0.34, 0.22, 0], [0, 0, -1.2]],
  ...eyes(0.12, 0.2, 0.3, 0.05, 0xffb347),
];
const crown = (c, y) => [[cyl(0.27, 0.25, 0.14, 8), c, [0, y, 0]], ...[0, 1, 2, 3, 4].map(i => [cone(0.07, 0.2, 4), c, [Math.sin(i * 1.257) * 0.22, y + 0.15, Math.cos(i * 1.257) * 0.22]])];
const pads = c => [[ball(0.2, 0), c, [-0.42, 0.6, 0]], [ball(0.2, 0), c, [0.42, 0.6, 0]]];

const RIGS = {
  hero: () => humanoid({
    skin: 0xf0c096, top: 0x2f7f74, legs: 0x5b4636, belly: 0.29,
    bodyExtra: [
      [cone(0.42, 0.85, 7), 0xd2553f, [0, 0.24, -0.13], [0.12, 0, 0], [1, 1, 0.55]],
      [cyl(0.1, 0.09, 0.52, 7), 0x7a4e2b, [0.12, 0.42, -0.36], [0.1, 0, -0.35]],
      ...[-0.04, 0.02, 0.07].map(x => [box(0.03, 0.2, 0.03), 0xfff3d2, [0.22 + x, 0.74, -0.38], [0, 0, -0.35]]),
    ],
    left: [
      [ring(0.46, 0.035, 12), 0x9b6233, [0, -0.46, 0.12], [0, 1.57, 0], [0.45, 1, 1]],
    ],
    face: [
      [cone(0.4, 0.56, 8), 0xd2553f, [0, 0.36, -0.06], [-0.22, 0, 0]], [ring(0.29, 0.075, 10), 0xe9b44c, [0, -0.06, 0], [1.57, 0, 0]],
      ...eyes(0.11, 0.17, 0.29, 0.04), [ball(0.05, 0), 0xe5a57c, [0, 0.1, 0.32]],
    ],
  }),
  goblin: () => humanoid({ skin: 0x8fbb4e, top: 0x9a5b34, sleeve: 0x8fbb4e, legs: 0x5d4a3a, face: goblinFace(), right: club(0.75) }),
  brute: () => humanoid({ skin: 0x7ba043, top: 0x6d7480, sleeve: 0x7ba043, legs: 0x4b3b33, belly: 0.4, bodyExtra: pads(0x9aa0aa), right: club(1.1),
    face: [...goblinFace(), [cyl(0.24, 0.33, 0.2, 8), 0x9aa0aa, [0, 0.4, 0]]] }),
  chief: () => humanoid({ skin: 0x9cc552, top: 0xa8322d, sleeve: 0x9cc552, legs: 0x4b3b33, belly: 0.46,
    bodyExtra: [...pads(0xe0b040), [cone(0.6, 1, 8), 0x5e2442, [0, 0.2, -0.2], [0.14, 0, 0], [1, 1, 0.5]]], right: club(1.35), face: [...goblinFace(), ...crown(0xf2c14e, 0.45)] }),
  ogre: () => humanoid({ skin: 0x8aa674, top: 0x6b5138, sleeve: 0x8aa674, legs: 0x4a4136, belly: 0.46, headScale: [0.95, 0.85, 0.9], right: club(1.05), face: ogreFace,
    bodyExtra: [[ball(0.33, 1), 0x9db887, [0, 0.27, 0.2]]] }),
  mauler: () => humanoid({ skin: 0x7c8fa0, top: 0x4c5663, sleeve: 0x7c8fa0, legs: 0x3d3a3a, belly: 0.48, headScale: [0.95, 0.85, 0.9], right: club(1.3), left: club(1),
    bodyExtra: [...pads(0xb8bfc7), [ball(0.33, 1), 0x8fa2b2, [0, 0.27, 0.2]]], face: [...ogreFace, [cyl(0.2, 0.32, 0.18, 7), 0xb8bfc7, [0, 0.38, 0]], [cone(0.08, 0.3, 5), 0xfff3d2, [0, 0.58, 0]]] }),
  king: () => humanoid({ skin: 0x7fa86a, top: 0x5a3560, sleeve: 0x7fa86a, legs: 0x3b3040, belly: 0.52, headScale: [1, 0.88, 0.92], right: club(1.5),
    bodyExtra: [...pads(0xe0b040), [ball(0.38, 1), 0x94bd7e, [0, 0.26, 0.22]], [cone(0.68, 1.05, 8), 0x3a1f4a, [0, 0.2, -0.22], [0.14, 0, 0], [1, 1, 0.5]]], face: [...ogreFace, ...crown(0xf2c14e, 0.42)] }),
  slime: () => [limb('body', [0, 0, 0], [[ball(0.5, 2), 0x67c96b, [0, 0.36, 0], null, [1, 0.8, 1]], [ball(0.2, 1), 0xa5eb9b, [-0.17, 0.6, 0.12]], ...eyes(0.16, 0.42, 0.44, 0.08)])],
  toad: () => [
    limb('body', [0, 0, 0], [[ball(0.46, 1), 0x9a7b3c, [0, 0.36, 0], null, [1.1, 0.72, 1.15]], [ball(0.36, 1), 0xd9c98a, [0, 0.25, 0.16], null, [1, 0.6, 1]],
      [ball(0.14, 1), 0x9a7b3c, [-0.22, 0.66, 0.25]], [ball(0.14, 1), 0x9a7b3c, [0.22, 0.66, 0.25]], ...eyes(0.23, 0.69, 0.36, 0.07, 0xffd24a),
      [ball(0.08, 0), 0xb99348, [-0.2, 0.6, -0.15]], [ball(0.1, 0), 0xb99348, [0.15, 0.62, -0.2]]]),
    limb('legL', [-0.4, 0.25, -0.1], [[ball(0.2, 0), 0x84682f, [0, -0.02, 0], null, [0.8, 0.8, 1.5]]]),
    limb('legR', [0.4, 0.25, -0.1], [[ball(0.2, 0), 0x84682f, [0, -0.02, 0], null, [0.8, 0.8, 1.5]]]),
  ],
};
const rigCache = {};
export function actor(type) {
  const rig = rigCache[type] ||= RIGS[type]().map(l => ({ ...l, geo: merge(l.parts) }));
  const g = new THREE.Group();
  g.limbs = {};
  for (const l of rig) {
    const m = new THREE.Mesh(l.geo, solid);
    m.position.set(...l.pivot); m.castShadow = true;
    g.add(m); g.limbs[l.name] = m;
  }
  return g;
}
export function animateWalk(g, phase, amount = 1) {
  const l = g.limbs, s = Math.sin(phase) * 0.75 * amount;
  if (l.head) {
    l.legL.rotation.x = s; l.legR.rotation.x = -s; l.armL.rotation.x = -s * 0.7; l.armR.rotation.x = s * 0.7;
    l.body.rotation.z = Math.sin(phase) * 0.07 * amount; l.head.rotation.z = -Math.sin(phase) * 0.06 * amount;
  } else {
    const hop = Math.abs(Math.sin(phase * 0.6)) * amount;
    l.body.position.y = hop * 0.35; l.body.scale.set(1.1 - hop * 0.2, 0.85 + hop * 0.3, 1.1 - hop * 0.2);
    if (l.legL) l.legL.position.y = l.legR.position.y = 0.2 + hop * 0.22;
  }
}

/* ---------- battle structures ---------- */

const ICE = 0x9fe6ff, ROOFS = [0xc4543a, 0x3f7fb0, 0x7b4fa3, 0xe0a52e];
export function tower(type, level = 1) {
  const g = new THREE.Group(), head = new THREE.Group();
  g.head = head;
  if (type === 'archer') {
    const h = 1.35 + level * 0.25;
    const posts = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    g.add(mesh([
      [cyl(0.78, 0.92, 0.5, 8), 0x9a978f, [0, 0.25, 0]], [cyl(0.6, 0.7, h, 8), level > 2 ? 0xa9a59b : 0x9b6d42, [0, h / 2 + 0.3, 0]],
      [cyl(0.85, 0.68, 0.18, 8), 0x7a5230, [0, h + 0.4, 0]],
      ...posts.map(([x, z]) => [box(0.1, 0.85, 0.1), 0x6b4527, [x * 0.5, h + 0.85, z * 0.5]]),
      [cone(1.02, 0.85, 8), ROOFS[level - 1], [0, h + 1.65, 0]], [box(0.3, 0.42, 0.06), 0x3b2a20, [0, 0.75, 0.68]],
      ...(level > 1 ? [[cyl(0.03, 0.03, 0.7, 4), 0x6b4527, [0, h + 2.3, 0]], [box(0.42, 0.24, 0.03), 0xf2c14e, [0.22, h + 2.5, 0]]] : []),
      ...(level > 3 ? posts.map(([x, z]) => [ball(0.13, 0), 0xf2c14e, [x * 0.62, h + 0.55, z * 0.62]]) : []),
    ]));
    head.position.y = h + 0.85;
    head.add(mesh([[box(0.12, 0.12, 0.8), 0x5a3a20, [0, 0, 0.1]], [box(0.95, 0.08, 0.1), 0x8d9096, [0, 0, 0.4]], [box(0.04, 0.04, 0.7), 0xfff3d2, [0, 0.09, 0.25]]]));
    g.muzzle = h + 0.9;
  } else if (type === 'catapult') {
    const w = 1 + level * 0.06, wood = level > 2 ? 0x7a3f2a : 0x9b6d42;
    g.add(mesh([[cyl(0.95, 1.05, 0.3, 8), 0x9a978f, [0, 0.15, 0]]]));
    head.position.y = 0.3;
    head.add(mesh([
      [box(0.14, 0.18, 1.6 * w), wood, [-0.42, 0.25, 0]], [box(0.14, 0.18, 1.6 * w), wood, [0.42, 0.25, 0]], [box(1, 0.12, 0.14), wood, [0, 0.25, -0.55]],
      [box(0.12, 0.9, 0.12), wood, [-0.42, 0.7, 0.15]], [box(0.12, 0.9, 0.12), wood, [0.42, 0.7, 0.15]], [cyl(0.07, 0.07, 1, 6), 0x8d9096, [0, 1.05, 0.15], [0, 0, 1.57]],
      ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => [cyl(0.24, 0.24, 0.12, 10), level > 1 ? 0x8d9096 : 0x6b4527, [x * 0.55, 0.22, z * 0.55], [0, 0, 1.57]]),
    ]));
    const arm = g.arm = mesh([[box(0.12, 0.1, 1.5), wood, [0, 0, -0.55]], [cyl(0.24, 0.14, 0.18, 8), 0x5a3a20, [0, 0.08, -1.25]], [ball(0.2 + level * 0.02, 0), 0x86888c, [0, 0.24, -1.25]], [box(0.34, 0.34, 0.3), 0x6d7076, [0, -0.08, 0.28]]]);
    arm.position.set(0, 1.05, 0.15); arm.rotation.x = -0.45; head.add(arm);
    g.muzzle = 1.9;
  } else if (type === 'ballista') {
    const wood = level > 2 ? 0x7a3f2a : 0x9b6d42, k = 1 + level * 0.08;
    g.add(mesh([[cyl(0.85, 1, 0.5, 6), 0x9a978f, [0, 0.25, 0]], [cyl(0.3, 0.45, 0.8, 6), wood, [0, 0.85, 0]], [cyl(0.5, 0.36, 0.14, 8), 0x4e545c, [0, 1.28, 0]]]));
    head.position.y = 1.5;
    head.add(mesh([
      [box(0.26, 0.2, 1.7 * k), wood, [0, 0, 0]], [box(0.95 * k, 0.12, 0.16), 0x4e545c, [-0.42 * k, 0.04, 0.52], [0, 0.45, 0]], [box(0.95 * k, 0.12, 0.16), 0x4e545c, [0.42 * k, 0.04, 0.52], [0, -0.45, 0]],
      [box(0.03, 0.03, 0.95), 0xfff0c9, [-0.42 * k, 0.1, 0.02], [0, 1.05, 0]], [box(0.03, 0.03, 0.95), 0xfff0c9, [0.42 * k, 0.1, 0.02], [0, -1.05, 0]],
      [box(0.09, 0.09, 1.7), 0xe3c08f, [0, 0.16, 0.2]], [cone(0.14, 0.36, 4), 0xdfe5ea, [0, 0.16, 1.2], [1.57, 0, 0]], [cyl(0.14, 0.14, 0.5, 8), 0x8d9096, [0, 0, -0.75], [0, 0, 1.57]],
      ...(level > 1 ? [[ball(0.12, 0), 0xf2c14e, [-0.82 * k, 0.08, 0.32]], [ball(0.12, 0), 0xf2c14e, [0.82 * k, 0.08, 0.32]]] : []),
    ]));
    g.muzzle = 1.7;
  } else if (type === 'brazier') {
    const h = 0.8 + level * 0.12;
    g.add(mesh([[cyl(0.75, 0.95, 0.35, 7), 0x7d7671, [0, 0.17, 0]], [cyl(0.24, 0.4, h, 6), 0x5e5a5c, [0, h / 2 + 0.3, 0]], [cyl(0.72, 0.34, 0.45, 8), level > 2 ? 0xc99a3a : 0x3f4248, [0, h + 0.5, 0]], [cyl(0.76, 0.76, 0.08, 8), level > 1 ? 0xf2c14e : 0x5e6066, [0, h + 0.73, 0]]]));
    head.position.y = h + 0.75;
    head.add(mesh([[cone(0.52, 0.95 + level * 0.12, 6), 0xff7a24, [0, 0.42, 0]], [cone(0.3, 0.6, 5), 0xffb63a, [0.3, 0.26, 0.12]], [cone(0.28, 0.55, 5), 0xffb63a, [-0.26, 0.25, 0.2]], [cone(0.26, 0.6, 5), 0xffe27a, [0, 0.28, 0.32]], [cone(0.26, 0.6, 5), 0xffe27a, [0, 0.28, -0.32]]], { lit: false }));
    g.muzzle = h + 1.3;
  } else if (type === 'drum') {
    const r = 0.62 + level * 0.05;
    g.add(mesh([[cyl(0.9, 1, 0.25, 8), 0x9b6d42, [0, 0.12, 0]], ...[-1, 1].flatMap(s => [[box(0.14, 1.9, 0.14), 0x6b2415, [s * 0.85, 1.1, 0]], [ball(0.15, 0), 0xf2c14e, [s * 0.85, 2.1, 0]]]), [box(2, 0.14, 0.16), 0x6b2415, [0, 1.95, 0]], [box(0.5, 0.75, 0.04), ROOFS[level - 1], [0, 1.5, -0.1]]]));
    head.position.y = g.baseY = 0.75;
    head.add(mesh([[cyl(r, r * 0.8, 0.8, 10), 0xa8322d, [0, 0, 0]], [cyl(r * 0.96, r * 0.96, 0.06, 10), 0xf3e2bd, [0, 0.42, 0]], [cyl(r * 1.05, r * 1.05, 0.1, 10), 0xf2c14e, [0, 0.34, 0]], [cyl(r * 0.88, r * 0.88, 0.1, 10), 0xf2c14e, [0, -0.34, 0]]]));
    g.muzzle = 1.4;
  } else if (type === 'storm') {
    const h = 2 + level * 0.25;
    g.add(mesh([[cyl(0.8, 0.98, 0.35, 6), 0x55506e, [0, 0.17, 0]], [cyl(0.2, 0.5, h, 6), 0x6d668c, [0, h / 2 + 0.3, 0]], ...Array.from({ length: 2 + level }, (_, i) => [ring(0.5 - i * 0.06, 0.055, 10), 0xe0a052, [0, 0.8 + i * 0.42, 0], [1.57, 0, 0]]), ...[0, 1, 2].map(i => [cone(0.09, 0.8, 4), 0xe0a052, [Math.sin(i * 2.09) * 0.36, h + 0.55, Math.cos(i * 2.09) * 0.36], [Math.cos(i * 2.09) * 0.35, 0, -Math.sin(i * 2.09) * 0.35]])]));
    head.position.y = h + 0.85;
    head.add(mesh([[ball(0.3 + level * 0.04, 1), 0xbfe9ff]], { lit: false, jitter: 0.2 }));
    g.muzzle = h + 0.85;
  } else {
    const h = 0.9 + level * 0.18;
    g.add(mesh([
      [cyl(0.8, 0.95, 0.3, 7), 0x7d8794, [0, 0.15, 0]], [cyl(0.3, 0.46, h, 6), 0x8f9bab, [0, h / 2 + 0.25, 0]],
      ...Array.from({ length: 3 + level }, (_, i) => { const a = i * 6.283 / (3 + level); return [cone(0.12, 0.5 + (i % 2) * 0.25, 5), 0xbdeeff, [Math.sin(a) * 0.62, 0.45, Math.cos(a) * 0.62], [Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4]]; }),
    ]));
    head.position.y = h + 0.85;
    head.add(mesh([[new THREE.OctahedronGeometry(0.32 + level * 0.06), ICE, null, null, [0.8, 1.4, 0.8]]], { lit: false, jitter: 0.18 }));
    g.muzzle = h + 0.8; g.spin = true;
  }
  g.add(head);
  return g;
}
export const buildPad = () => mesh([
  [cyl(1.02, 1.1, 0.16, 12), 0xb9b2a3, [0, 0.06, 0]], [cyl(0.8, 0.8, 0.06, 12), 0x8c7a5c, [0, 0.14, 0]],
  ...[0, 1, 2, 3, 4, 5].map(i => [box(0.3, 0.2, 0.22), 0xcfc8b8, [Math.sin(i * 1.047) * 0.96, 0.18, Math.cos(i * 1.047) * 0.96], [0, i * 1.047, 0]]),
]);
export const arrow = () => mesh([[box(0.05, 0.05, 0.75), 0xfff0c9], [cone(0.08, 0.2, 4), 0xdfe5ea, [0, 0, 0.45], [1.57, 0, 0]], [box(0.18, 0.02, 0.16), 0xd2553f, [0, 0, -0.33]]], { shadow: false });
export const rock = () => mesh([[ball(0.28, 0), 0x86888c]]);

/* ---------- home objects ---------- */

const flower = (x, z, c, y = 0.5) => [[cyl(0.015, 0.02, 0.3, 4), 0x4d8a3d, [x, y, z]], [ball(0.085, 0), c, [x, y + 0.17, z]]];
const OBJECTS = {
  smithy: () => [mesh([
    [box(0.92, 0.1, 0.62), 0x8a5c35, [0, 0.52, 0]], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => [box(0.1, 0.5, 0.1), 0x6b4527, [x * 0.38, 0.25, z * 0.23]]),
    [box(0.8, 0.06, 0.48), 0x6b4527, [0, 0.16, 0]], [box(0.18, 0.12, 0.18), 0x4e545c, [-0.12, 0.63, 0]], [box(0.42, 0.13, 0.2), 0x6d757f, [-0.12, 0.75, 0]], [cone(0.09, 0.24, 6), 0x6d757f, [-0.43, 0.75, 0], [0, 0, 1.57]],
    [cyl(0.025, 0.025, 0.36, 5), 0xb07a45, [0.27, 0.6, 0.08], [1.57, 0, 0.5]], [box(0.17, 0.09, 0.1), 0x8d9096, [0.2, 0.61, 0.23], [0, 0.5, 0]], [box(0.2, 0.12, 0.14), 0xa9b4bf, [0.2, 0.25, 0]],
  ])],
  furnace: () => [mesh([
    [cyl(0.4, 0.47, 0.72, 9), 0x9c6a55, [0, 0.36, 0]], [cyl(0.17, 0.4, 0.3, 9), 0x8a5a47, [0, 0.87, 0]], [cyl(0.15, 0.17, 0.75, 8), 0x7d7f85, [0, 1.35, 0]], [cyl(0.2, 0.2, 0.1, 8), 0x5e6066, [0, 1.72, 0]],
    [cyl(0.5, 0.52, 0.1, 9), 0x7d7f85, [0, 0.05, 0]], [box(0.44, 0.44, 0.12), 0x5e6066, [0, 0.36, 0.42]],
  ]), mesh([[box(0.3, 0.28, 0.04), 0xff8a2b, [0, 0.35, 0.485]], [box(0.18, 0.14, 0.05), 0xffd76a, [0, 0.29, 0.49]]], { lit: false })],
  seat: lvl => {
    const w = lvl > 1 ? 0x8a3420 : 0xb98550, d = lvl > 1 ? 0x6b2415 : 0x94673a;
    return [mesh([
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => [box(0.08, 0.34, 0.08), d, [x * 0.24, 0.17, z * 0.22]]), [box(0.6, 0.08, 0.56), w, [0, 0.37, 0]],
      [box(0.08, 0.6, 0.08), d, [-0.25, 0.68, -0.24]], [box(0.08, 0.6, 0.08), d, [0.25, 0.68, -0.24]], [box(0.44, 0.13, 0.05), w, [0, 0.88, -0.24]], [box(0.44, 0.1, 0.05), w, [0, 0.66, -0.24]],
      ...(lvl > 1 ? [[box(0.5, 0.11, 0.46), 0x2f7f74, [0, 0.46, 0.02]], [box(0.08, 0.06, 0.5), w, [-0.29, 0.62, 0]], [box(0.08, 0.06, 0.5), w, [0.29, 0.62, 0]], [box(0.06, 0.2, 0.06), d, [-0.29, 0.5, 0.2]], [box(0.06, 0.2, 0.06), d, [0.29, 0.5, 0.2]],
        [ball(0.07, 0), 0xf2c14e, [-0.25, 1.02, -0.24]], [ball(0.07, 0), 0xf2c14e, [0.25, 1.02, -0.24]]] : []),
    ])];
  },
  table: lvl => {
    const w = lvl > 1 ? 0x8a3420 : 0xb98550, d = lvl > 1 ? 0x6b2415 : 0x94673a;
    return [mesh([
      [cyl(0.46, 0.46, 0.08, 10), w, [0, 0.52, 0]], [cyl(0.08, 0.1, 0.48, 6), d, [0, 0.26, 0]], [cyl(0.24, 0.28, 0.07, 8), d, [0, 0.04, 0]],
      [cyl(0.09, 0.07, 0.13, 7), 0xf3ead2, [0.17, 0.62, 0.08]], [cyl(0.15, 0.1, 0.07, 8), 0x3f7fb0, [-0.12, 0.6, -0.08]], [ball(0.07, 0), 0xd2553f, [-0.14, 0.66, -0.06]], [ball(0.07, 0), 0xe9b44c, [-0.06, 0.66, -0.1]],
      ...(lvl > 1 ? [[cyl(0.49, 0.49, 0.03, 10), 0xf2c14e, [0, 0.47, 0]]] : []),
    ])];
  },
  lantern: () => [mesh([[cyl(0.13, 0.17, 0.08, 7), 0x4e545c, [0, 0.04, 0]], [cyl(0.03, 0.04, 1, 5), 0x4e545c, [0, 0.52, 0]], [box(0.26, 0.04, 0.26), 0x4e545c, [0, 1.02, 0]], [cone(0.22, 0.17, 4), 0x4e545c, [0, 1.37, 0], [0, 0.785, 0]]]),
    mesh([[box(0.18, 0.25, 0.18), 0xffd98a, [0, 1.17, 0]]], { lit: false })],
  planter: () => [mesh([[box(0.86, 0.26, 0.4), 0xa87443, [0, 0.13, 0]], [box(0.76, 0.04, 0.3), 0x4a3526, [0, 0.26, 0]],
    ...[[-0.3, 0.05, 0xe85d75], [-0.12, -0.07, 0xffd35c], [0.06, 0.06, 0xf4f0ff], [0.2, -0.06, 0xe85d75], [0.33, 0.05, 0x8f6bd1]].flatMap(([x, z, c]) => flower(x, z, c, 0.38))])],
  birch: () => [mesh([[cyl(0.06, 0.09, 1.1, 6), 0xf1ebdc, [0, 0.55, 0]], [box(0.13, 0.05, 0.1), 0x4b443c, [0, 0.4, 0.03]], [box(0.11, 0.05, 0.1), 0x4b443c, [0.01, 0.72, 0.03]],
    [ball(0.46, 1), 0x8fc255, [0, 1.35, 0]], [ball(0.33, 1), 0xa8d367, [0.23, 1.65, 0.06]], [ball(0.3, 1), 0x7db04a, [-0.27, 1.55, 0]]])],
  pond: () => [mesh([...Array.from({ length: 11 }, (_, i) => [ball(0.13, 0), i % 2 ? 0xa7a49b : 0x8d8b85, [Math.sin(i * 0.571) * 0.42, 0.05, Math.cos(i * 0.571) * 0.36]]), [cyl(0.4, 0.4, 0.04, 12), 0x4aa3b5, [0, 0.04, 0], null, [1, 1, 0.86]],
    [cyl(0.1, 0.1, 0.02, 7), 0x5da04a, [0.12, 0.075, 0.08]], [ball(0.05, 0), 0xf7a8c4, [0.12, 0.11, 0.08]], [cyl(0.08, 0.08, 0.02, 7), 0x5da04a, [-0.14, 0.075, -0.08]]])],
};
export function object(id, level = 1) {
  const g = new THREE.Group();
  g.add(...OBJECTS[id](level));
  return g;
}

/* ---------- materials (loot and icons) ---------- */

const log = (c, end, x, y, z = 0) => [[cyl(0.17, 0.17, 0.95, 8), c, [x, y, z], [1.57, 0, 0]], [cyl(0.13, 0.13, 0.97, 8), end, [x, y, z], [1.57, 0, 0]]];
const chunk = (c, spot) => [[ball(0.36, 0), c, [-0.1, 0.3, 0], [0.4, 0.3, 0]], [ball(0.24, 0), c, [0.28, 0.2, 0.18], [1, 0.2, 0]], ...(spot ? [[-0.2, 0.5, 0.24], [0.05, 0.36, 0.34], [-0.32, 0.25, 0.26], [0.32, 0.32, 0.36], [0.02, 0.6, 0.1]].map(p => [ball(0.08, 0), spot, p]) : [])];
const screw = (x, z, r) => [[cyl(0.13, 0.13, 0.08, 6), 0xc3ccd4, [x, 0.62, z], [r, 0, r]], [cyl(0.05, 0.025, 0.5, 6), 0x98a3ad, [x + r * 0.28, 0.34, z - r * 0.28], [r, 0, r]]];
const THINGS = {
  wood: () => [...log(0x8a5c35, 0xd9b380, -0.18, 0.17), ...log(0x8a5c35, 0xd9b380, 0.18, 0.17), ...log(0x9b6a3f, 0xe3c08f, 0, 0.47)],
  mahogany: () => [...log(0x6b2415, 0xc05a36, -0.18, 0.17), ...log(0x6b2415, 0xc05a36, 0.18, 0.17), ...log(0x7a2d1b, 0xcf6a42, 0, 0.47)],
  stone: () => chunk(0xa5a6a8),
  coal: () => chunk(0x34343c, 0x5a5b68),
  ore: () => chunk(0x8b857f, 0xe08a55),
  bar: () => [[box(0.34, 0.2, 0.85), 0xaebbc7, [-0.2, 0.1, 0]], [box(0.34, 0.2, 0.85), 0xaebbc7, [0.2, 0.1, 0]], [box(0.34, 0.2, 0.85), 0xcdd8e2, [0, 0.31, 0]]],
  screws: () => [...screw(-0.2, 0.05, 0.25), ...screw(0.2, 0, -0.3), ...screw(0, 0.28, 0.05)],
  coin: () => [[cyl(0.42, 0.42, 0.12, 14), 0xf6c343, [0, 0.42, 0], [1.4, 0, 0.2]], [cyl(0.28, 0.28, 0.15, 14), 0xffe08a, [0, 0.42, 0], [1.4, 0, 0.2]]],
  bow: () => [[ring(0.55, 0.05, 14), 0xb07a45, [0.15, 0.5, 0], [0, 0, 0], [0.55, 1, 1]], [box(0.03, 0.03, 1), 0xfff0c9, [0.1, 0.5, 0], [0, 1.57, 0]], [cone(0.09, 0.22, 4), 0xdfe5ea, [-0.45, 0.5, 0], [0, 0, 1.57]]],
  heart: () => [[ball(0.24, 1), 0xe85d5d, [-0.17, 0.56, 0]], [ball(0.24, 1), 0xe85d5d, [0.17, 0.56, 0]], [cone(0.38, 0.5, 8), 0xe85d5d, [0, 0.22, 0], [Math.PI, 0, 0], [1, 1, 0.6]]],
  house: () => [[box(0.8, 0.5, 0.6), 0xf0dfba, [0, 0.25, 0]], [cyl(0.02, 0.6, 0.45, 4), 0xc4543a, [0, 0.72, 0], [0, 0.785, 0]], [box(0.18, 0.32, 0.05), 0x7a4e2b, [0, 0.16, 0.3]]],
};
export const thing = id => { const g = new THREE.Group(); g.add(mesh(THINGS[id]())); return g; };

/* ---------- icons: each model photographed once at start-up ---------- */

export function makeIcons(renderer) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50), icons = {};
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb59a86, 2.6));
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.6); sun.position.set(-2, 4, 3); scene.add(sun);
  const all = {
    ...Object.fromEntries(Object.keys(THINGS).map(k => [k, () => thing(k)])),
    ...Object.fromEntries(Object.keys(OBJECTS).map(k => [k, () => object(k)])),
    seat2: () => object('seat', 2), table2: () => object('table', 2),
    ...Object.fromEntries(Object.keys(TOWERS).map(k => [k, () => tower(k)])),
    ...Object.fromEntries(['hero', 'slime', 'goblin', 'chief', 'ogre', 'toad', 'king'].map(k => [k, () => actor(k)])),
  };
  renderer.setPixelRatio(1); renderer.setSize(112, 112, false); renderer.setClearColor(0, 0);
  const b = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3();
  for (const [k, make] of Object.entries(all)) {
    const o = make(); scene.add(o);
    b.setFromObject(o).getCenter(c); b.getSize(s);
    const d = s.length() * 1.75;
    cam.position.set(c.x + d * 0.42, c.y + d * 0.42, c.z + d * 0.8); cam.lookAt(c);
    renderer.render(scene, cam);
    icons[k] = renderer.domElement.toDataURL('image/png');
    scene.remove(o);
  }
  return icons;
}
