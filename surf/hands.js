// First person hands and knife, seen from a camera on the chest. Looks only: nothing here touches
// the movement. Drawn as a second scene on top of the course, so hands never cut into a ramp.
import * as THREE from './vendor/three.module.min.js';
import { makeHand, makeWeapon, makeFigure, light } from './models.js';

const PI = Math.PI, lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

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

// how big each character's hands look
const ROLL = -1.05; // turns the flat of the blade towards the camera
const SIZE = { tyson: 1.12, claudia: 0.96, cynthia: 0.9 };

export function makeHands(renderer) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 30);
  const fill = light(scene, renderer);

  const right = new THREE.Group(), left = new THREE.Group(); scene.add(right, left);
  const knife = new THREE.Group(), figure = new THREE.Group(), hold = new THREE.Group();
  let rh, lh, own = 1;
  hold.add(knife); scene.add(figure); figure.visible = false; figure.rotation.y = PI - 0.4;
  let halfW = 1, halfH = 1, scale = 1;
  const D = 5;

  let trick = null, at = 0, wait = 2.5, last = -1, clock = 0, dip = 0, lean = 0, air = 0, stage = 0;
  function play(name) {
    let i = TRICKS.findIndex(t => t.name === name);
    if (i < 0) do i = Math.floor(Math.random() * TRICKS.length); while (i === last); // never the same twice running
    last = i; trick = TRICKS[i]; at = 0;
  }
  return {
    scene, camera, play, figure,
    face() { figure.rotation.y = PI - 0.4; },
    // who is playing and what they hold
    wear(character, weapon) {
      right.clear(); left.clear(); knife.clear(); figure.clear();
      rh = makeHand(character); lh = makeHand(character); own = SIZE[character] || 1;
      right.add(rh); left.add(lh); rh.add(hold); const held = makeWeapon(weapon); held.rotation.x = ROLL; knife.add(held); figure.add(makeFigure(character, weapon));
    }, tricks: TRICKS.map(t => t.name),
    get playing() { return trick?.name || null; },
    resize(aspect) {
      camera.aspect = aspect; camera.updateProjectionMatrix();
      halfH = Math.tan(camera.fov * PI / 360) * D; halfW = halfH * aspect;
      scale = Math.min(0.66, halfW * 0.5);
    },
    land(strength) { dip = Math.min(1, 0.4 + strength); },
    // stage: 0 in play, 1 lifts the hands to the middle for the menu and shop
    // s: { figure: show the whole character instead, speed 0..1, steer -1..1, side: 1 ramp on the right, -1 on the left, 0 in the air }
    update(dt, s) {
      clock += dt * (0.6 + s.speed * 0.9);
      if (trick) { at += dt / trick.time; if (at >= 1) { trick = null; wait = 2.5 + Math.random() * 4; } }
      else if (s.moving && (wait -= dt) <= 0) play();
      const t = { spin: 0, flip: 0, toss: 0, open: 0, lift: 0, wrist: 0, roll: 0, sweep: 0 };
      trick?.run(at, t);
      const ease = 1 - Math.exp(-dt * 6);
      dip *= Math.exp(-dt * 6); lean += (s.steer - lean) * ease; air += ((s.side ? 0 : 1) - air) * ease;
      const bob = Math.sin(clock * 2.1) * 0.035, sway = Math.cos(clock * 1.3) * 0.03, shake = s.side ? Math.sin(clock * 31) * 0.008 * s.speed : 0;

      stage += ((s.stage || 0) - stage) * (1 - Math.exp(-dt * 9));
      const wide = halfW > halfH, shift = wide ? -halfW * 0.42 * stage : 0; // menus sit on the right on a wide screen
      fill.intensity = s.figure ? 1.5 : 0.75; figure.visible = !!s.figure; right.visible = left.visible = !s.figure;
      if (s.figure) {
        figure.rotation.y += dt * 0.5; figure.scale.setScalar(Math.min(halfH * (wide ? 0.85 : 0.38), halfW * 0.95));
        figure.position.set(wide ? -halfW * 0.42 : 0, halfH * (wide ? 0 : 0.41) + bob, -D); return;
      }
      const size = own * scale * (1 + 0.25 * stage), spread = wide ? 1 - 0.62 * stage : 1;
      right.scale.setScalar(size); left.scale.set(-size, size, size);
      const y = halfH * lerp(-0.5, wide ? -0.15 : 0.02, stage);
      right.position.set(shift + halfW * 0.56 * spread + (sway - lean * 0.1 + t.sweep) * scale, y + (bob + shake + air * 0.18 - dip * 0.35 + t.lift - Math.max(0, lean) * 0.08) * scale, -D);
      left.position.set(shift - halfW * 0.64 * spread + (-sway - lean * 0.1) * scale, y + (-bob + shake + air * 0.3 - dip * 0.4 + Math.min(0, lean) * 0.08 - 0.1) * scale, -D);

      // knife hand: thumb side up, fingers forward, so the blade points up and ahead
      rh.rotation.set(-0.95 + t.wrist - air * 0.1, 1.3 + t.roll, 0.2 - lean * 0.12, 'ZXY');
      rh.userData.pose(lerp(0.98, 0.35, t.open), 0.12, lerp(0.95, 0.1, t.open));
      rh.userData.arm.rotation.set(-0.25 - t.wrist, 0, -0.12);
      hold.position.set(0.02, 0.86, -0.27); hold.rotation.set(0, t.spin, 0);
      if (t.toss) hold.position.x -= t.toss;
      knife.rotation.set(0, t.flip, 0);

      // free hand: open, reaching out for balance, flatter when it is over a ramp
      lh.rotation.set(-0.95 + air * 0.35 + dip * 0.3, 0.3 + Math.min(0, s.side) * 0.35 + sway, 0.3 + lean * 0.15 + air * 0.15, 'ZXY');
      const relax = 0.24 + Math.sin(clock * 0.9) * 0.05 + dip * 0.2 - air * 0.12;
      lh.userData.pose(relax, 0.35 + air * 0.4, 0.15);
      lh.userData.arm.rotation.set(-0.2, 0, -0.1);
    },
  };
}
