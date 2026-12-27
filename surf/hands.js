// First person hands and knife, seen from a camera on the chest. Looks only: nothing here touches
// the movement. Drawn as a second scene on top of the course, so hands never cut into a ramp.
//
// Hand space: wrist at 0, fingers along +y, back of the hand towards +z. This is a right hand,
// so the thumb is on -x. The left hand is the same thing mirrored.
import * as THREE from './vendor/three.module.min.js';

const PI = Math.PI, lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

const mat = (color, shininess = 12, specular = 0x222222) => new THREE.MeshPhongMaterial({ color, shininess, specular });
const M = {
  glove: mat(0x1c2542, 18, 0x3a4a78), trim: mat(0xff7a3d, 30, 0x553322), skin: mat(0xc98d68, 16, 0x3a2418),
  sleeve: mat(0xe9eef8, 6, 0x111111), cuff: mat(0x0f1730, 20, 0x33406a),
  steel: new THREE.MeshPhongMaterial({ color: 0xaebccf, shininess: 90, specular: 0xffffff, flatShading: true }),
  grip: mat(0x14192a, 40, 0x55607a),
};

// A rounded, tapered tube from y=0 to y=length: used for fingers and arms.
function limb(length, r0, r1, material) {
  const pts = [], n = 7;
  for (let i = 0; i <= n; i++) { const a = -PI / 2 + PI / 2 * i / n; pts.push(new THREE.Vector2(Math.cos(a) * r0, Math.sin(a) * r0)); }
  for (let i = 0; i <= n; i++) { const a = PI / 2 * i / n; pts.push(new THREE.Vector2(Math.cos(a) * r1, length + Math.sin(a) * r1)); }
  return new THREE.Mesh(new THREE.LatheGeometry(pts, 20), material);
}
// A box with very round corners, narrower at the bottom: the palm, and the pad on its back.
function pad(w, h, d, taper, material, power = 0.55) {
  const g = new THREE.SphereGeometry(1, 32, 24), p = g.attributes.position;
  const f = v => Math.sign(v) * Math.abs(v) ** power;
  for (let i = 0; i < p.count; i++) {
    const y = f(p.getY(i)), k = lerp(taper, 1, (y + 1) / 2);
    p.setXYZ(i, f(p.getX(i)) * w / 2 * k, y * h / 2, f(p.getZ(i)) * d / 2 * lerp(1, 0.86, (y + 1) / 2));
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

function makeHand() {
  const hand = new THREE.Group(), fingers = [];
  const palm = pad(0.86, 1.0, 0.36, 0.76, M.glove); palm.position.y = 0.46; hand.add(palm);
  const back = pad(0.56, 0.5, 0.1, 0.8, M.trim); back.position.set(0, 0.5, 0.17); hand.add(back);
  const sizes = [[-0.315, 0.9, 0.4, 0.118], [-0.105, 0.95, 0.45, 0.122], [0.105, 0.92, 0.42, 0.116], [0.305, 0.84, 0.34, 0.102]];
  for (const [x, y, len, r] of sizes) {
    const a = new THREE.Group(), b = new THREE.Group(), c = new THREE.Group();
    a.position.set(x, y, 0.02); b.position.y = len; c.position.y = len * 0.68;
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(r * 1.12, 18, 14), M.glove);
    const hem = new THREE.Mesh(new THREE.TorusGeometry(r * 0.94, r * 0.17, 8, 20), M.trim); hem.rotation.x = PI / 2; hem.position.y = len * 0.93;
    a.add(knuckle, limb(len, r, r * 0.95, M.glove), hem, b);
    b.add(limb(len * 0.68, r * 0.88, r * 0.82, M.skin), c); c.add(limb(len * 0.46, r * 0.82, r * 0.66, M.skin));
    hand.add(a); fingers.push({ a, b, c, spread: x });
  }
  const t = new THREE.Group(), u = new THREE.Group(), v = new THREE.Group();
  t.position.set(-0.3, 0.2, -0.06); u.position.y = 0.42; v.position.y = 0.3;
  t.add(limb(0.42, 0.175, 0.135, M.glove), u); u.add(limb(0.3, 0.128, 0.112, M.skin), v); v.add(limb(0.17, 0.112, 0.09, M.skin)); hand.add(t);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.37, 0.3, 28), M.cuff); cuff.scale.z = 0.72; cuff.position.y = -0.1;
  const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.352, 0.366, 0.1, 28), M.trim); strap.scale.z = 0.73; strap.position.y = -0.08;
  hand.add(cuff, strap);
  // The arm hangs from the wrist and is turned separately, so a flick bends the wrist.
  const arm = new THREE.Group(), sleeve = limb(4.2, 0.35, 0.62, M.sleeve); sleeve.scale.z = 0.85; arm.add(sleeve);
  for (const [y, r] of [[0.12, 0.35], [0.24, 0.365]]) {
    const hem = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 32), M.sleeve); hem.rotation.x = PI / 2; hem.position.y = y; hem.scale.y = 0.85; arm.add(hem);
  }
  arm.position.y = -0.16; hand.add(arm);
  // curl: 0 is a flat hand, 1 is a closed fist
  hand.userData.pose = (curl, spread = 0.12, thumb = curl) => {
    fingers.forEach((f, i) => {
      const k = Math.max(0, Math.min(1.05, curl * (1 + (i - 1.5) * 0.03)));
      f.a.rotation.set(-1.38 * k, 0, -f.spread * spread * 3 * (1 - k)); f.b.rotation.x = -1.72 * k; f.c.rotation.x = -1.05 * k;
    });
    t.rotation.set(lerp(-0.25, -0.75, thumb), lerp(0, 0.5, thumb), lerp(0.75, 0.12, thumb));
    u.rotation.set(-0.35 * thumb, 0, lerp(-0.2, -0.95, thumb)); v.rotation.set(0, 0, lerp(-0.1, -0.6, thumb));
  };
  hand.userData.arm = arm;
  return hand;
}

// The knife lies along x with its blade towards -x, turning about the middle of the handle.
function makeKnife() {
  const knife = new THREE.Group();
  // [distance from guard, spine height, edge height, thickness]
  const cut = [[0, 0.15, -0.15, 0.05], [0.18, 0.155, -0.2, 0.05], [0.6, 0.16, -0.22, 0.05], [1.0, 0.15, -0.2, 0.046], [1.3, 0.1, -0.14, 0.036], [1.52, 0.02, -0.05, 0.02], [1.62, -0.03, -0.035, 0.002]];
  const pos = [], ringOf = ([l, s, e, t]) => { const m = lerp(e, s, 0.52); return [[-l, s, t], [-l, m, t], [-l, e, 0], [-l, m, -t], [-l, s, -t]]; };
  for (let i = 0; i < cut.length - 1; i++) {
    const a = ringOf(cut[i]), b = ringOf(cut[i + 1]);
    for (let j = 0; j < 5; j++) { const n = (j + 1) % 5; pos.push(...a[j], ...b[j], ...a[n], ...a[n], ...b[j], ...b[n]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  M.steel.side = THREE.DoubleSide;
  const blade = new THREE.Mesh(g, M.steel); blade.position.x = -0.56; knife.add(blade);
  const guard = pad(0.12, 0.5, 0.2, 1, M.trim); guard.position.x = -0.54; knife.add(guard);
  const handle = limb(0.98, 0.125, 0.14, M.grip); handle.rotation.z = -PI / 2; handle.position.x = -0.48; handle.scale.z = 0.8; knife.add(handle);
  const butt = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.045, 10, 26), M.trim); butt.position.x = 0.68; knife.add(butt);
  return knife;
}

const TRICKS = [
  // spins round the open fingers twice, then snaps back into the fist
  { name: 'spin', time: 0.95, run(k, s) { const e = smooth(k); s.spin = e * PI * 4; s.open = Math.sin(PI * Math.min(1, k * 1.05)) * 0.75; s.lift = Math.sin(PI * k) * 0.12; s.wrist = -Math.sin(PI * k) * 0.25; } },
  // thrown up, turns over twice, caught
  { name: 'toss', time: 1.15, run(k, s) {
    const air = Math.max(0, Math.min(1, (k - 0.16) / 0.66));
    s.toss = 4 * air * (1 - air) * 1.5; s.flip = air * PI * 4;
    s.open = k < 0.16 ? smooth(k / 0.16) * 0.8 : k > 0.8 ? 0.8 * (1 - smooth((k - 0.8) / 0.1)) : 0.8;
    s.lift = k < 0.16 ? -0.15 * smooth(k / 0.16) : 0.12 * Math.sin(PI * air) - 0.14 * Math.max(0, 1 - Math.abs(k - 0.86) / 0.12);
  } },
  // rolls the wrist to look at both sides of the blade
  { name: 'look', time: 1.9, run(k, s) { const e = smooth(k / 0.25) * (1 - smooth((k - 0.75) / 0.25)); s.roll = e * (-0.55 + Math.sin(k * PI * 4) * 0.45); s.lift = e * 0.3; s.wrist = e * 0.35; } },
  // a quick slash across the view
  { name: 'slash', time: 0.6, run(k, s) { const e = Math.sin(PI * k); s.sweep = k < 0.3 ? 0.35 * smooth(k / 0.3) : lerp(0.35, -0.6, smooth((k - 0.3) / 0.3)) * (1 - smooth((k - 0.6) / 0.4)); s.roll = e * 0.5; s.lift = e * 0.2; } },
];

export function makeHands() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 30);
  scene.add(new THREE.HemisphereLight(0xdce9ff, 0x2a56b0, 2.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(-3, 6, 3); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x8fb8ff, 1.2); rim.position.set(4, 1, -4); scene.add(rim);

  const right = new THREE.Group(), left = new THREE.Group(); scene.add(right, left);
  const rh = makeHand(), lh = makeHand(), knife = makeKnife(), hold = new THREE.Group();
  right.add(rh); left.add(lh); left.scale.x = -1;
  hold.position.set(0.02, 0.86, -0.27); hold.add(knife); rh.add(hold);
  let halfW = 1, halfH = 1, scale = 1;
  const D = 5;

  let trick = null, at = 0, wait = 2.5, last = -1, clock = 0, dip = 0, lean = 0, air = 0;
  function play(name) {
    let i = TRICKS.findIndex(t => t.name === name);
    if (i < 0) do i = Math.floor(Math.random() * TRICKS.length); while (i === last); // never the same twice running
    last = i; trick = TRICKS[i]; at = 0;
  }
  return {
    scene, camera, play, tricks: TRICKS.map(t => t.name),
    get playing() { return trick?.name || null; },
    resize(aspect) {
      camera.aspect = aspect; camera.updateProjectionMatrix();
      halfH = Math.tan(camera.fov * PI / 360) * D; halfW = halfH * aspect;
      scale = Math.min(0.66, halfW * 0.5);
    },
    land(strength) { dip = Math.min(1, 0.4 + strength); },
    // s: { speed 0..1, steer -1..1, side: 1 ramp on the right, -1 on the left, 0 in the air }
    update(dt, s) {
      clock += dt * (0.6 + s.speed * 0.9);
      if (trick) { at += dt / trick.time; if (at >= 1) { trick = null; wait = 2.5 + Math.random() * 4; } }
      else if (s.moving && (wait -= dt) <= 0) play();
      const t = { spin: 0, flip: 0, toss: 0, open: 0, lift: 0, wrist: 0, roll: 0, sweep: 0 };
      trick?.run(at, t);
      const ease = 1 - Math.exp(-dt * 6);
      dip *= Math.exp(-dt * 6); lean += (s.steer - lean) * ease; air += ((s.side ? 0 : 1) - air) * ease;
      const bob = Math.sin(clock * 2.1) * 0.035, sway = Math.cos(clock * 1.3) * 0.03, shake = s.side ? Math.sin(clock * 31) * 0.008 * s.speed : 0;

      right.scale.setScalar(scale); left.scale.set(-scale, scale, scale);
      const y = -halfH * 0.5;
      right.position.set(halfW * 0.56 + (sway - lean * 0.1 + t.sweep) * scale, y + (bob + shake + air * 0.18 - dip * 0.35 + t.lift - Math.max(0, lean) * 0.08) * scale, -D);
      left.position.set(-halfW * 0.64 + (-sway - lean * 0.1) * scale, y + (-bob + shake + air * 0.3 - dip * 0.4 + Math.min(0, lean) * 0.08 - 0.1) * scale, -D);

      // knife hand: thumb side up, fingers forward, so the blade points up and ahead
      rh.rotation.set(-0.95 + t.wrist - air * 0.1, 1.3 + t.roll, 0.2 - lean * 0.12, 'ZXY');
      rh.userData.pose(lerp(0.98, 0.35, t.open), 0.12, lerp(0.95, 0.1, t.open));
      rh.userData.arm.rotation.set(PI - 0.25 - t.wrist, 0, 0.12);
      hold.position.set(0.02, 0.86, -0.27); hold.rotation.set(0, t.spin, 0);
      if (t.toss) hold.position.x -= t.toss;
      knife.rotation.set(0, t.flip, 0);

      // free hand: open, reaching out for balance, flatter when it is over a ramp
      lh.rotation.set(-0.95 + air * 0.35 + dip * 0.3, 0.3 + Math.min(0, s.side) * 0.35 + sway, 0.3 + lean * 0.15 + air * 0.15, 'ZXY');
      const relax = 0.24 + Math.sin(clock * 0.9) * 0.05 + dip * 0.2 - air * 0.12;
      lh.userData.pose(relax, 0.35 + air * 0.4, 0.15);
      lh.userData.arm.rotation.set(PI - 0.2, 0, 0.1);
    },
  };
}
