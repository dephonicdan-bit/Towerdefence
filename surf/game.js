import * as THREE from './vendor/three.module.min.js';
import { Surfer, ridgeAt, forward, TUNE, UNITS } from './physics.js';
import { makeHands } from './hands.js';
import { buildCourse, TIME_TO_BEAT } from './course.js';

const $ = id => document.getElementById(id);
// The 2 marks times set with the current movement; older ones were on slower rules.
const STEP = 1 / 120, BEST = 'surf-blueprint-best-2';
const COLOUR = { good: '#7dffb2', ok: '#ffe06b', bad: '#ff8f8f' };
const course = buildCourse(), player = new Surfer(course);
let best = null;
try { best = Number(localStorage.getItem(BEST)) || null; } catch { /* storage can be off */ }

// ---------- scene ----------
const SKY = 0x164ba6;
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 120, 620);
const camera = new THREE.PerspectiveCamera(80, 1, 0.1, 900);

function gridTexture(back, line, minor) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = back; g.fillRect(0, 0, 256, 256);
  g.fillStyle = minor; for (let i = 64; i < 256; i += 64) { g.fillRect(i - 1, 0, 2, 256); g.fillRect(0, i - 1, 256, 2); }
  g.fillStyle = line; g.fillRect(0, 0, 256, 4); g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
const faces = [
  new THREE.MeshBasicMaterial({ map: gridTexture('#3f86ea', '#ffffff', '#6ba4f2'), side: THREE.DoubleSide }),
  new THREE.MeshBasicMaterial({ map: gridTexture('#2a69cc', '#dbe8ff', '#4a84dd'), side: THREE.DoubleSide }),
];
const capMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
const ridgeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

function addRamp(r) {
  const n = Math.ceil(r.length / 3), slant = r.half * Math.hypot(1, r.steep), spine = [];
  for (const side of [-1, 1]) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const s = r.length * i / n, c = ridgeAt(r, s), qx = Math.cos(c.heading) * side, qz = Math.sin(c.heading) * side;
      if (side < 0) spine.push(new THREE.Vector3(c.x, c.y, c.z));
      pos.push(c.x, c.y, c.z, c.x + qx * r.half, c.y - r.half * r.steep, c.z + qz * r.half);
      uv.push(s / 10, 0, s / 10, slant / 10);
      if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); scene.add(new THREE.Mesh(g, faces[side < 0 ? 0 : 1]));
  }
  const curve = new THREE.CatmullRomCurve3(spine);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, n, 0.22, 6), ridgeMat));
  // white outline on the front edge, so the next ramp stands out from the air
  const c = ridgeAt(r, 0), q = { x: Math.cos(c.heading), z: Math.sin(c.heading) }, h = r.half, y = c.y - h * r.steep;
  const corner = [new THREE.Vector3(c.x - q.x * h, y, c.z - q.z * h), new THREE.Vector3(c.x, c.y, c.z), new THREE.Vector3(c.x + q.x * h, y, c.z + q.z * h)];
  for (const [a, b] of [[0, 1], [1, 2]]) scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(corner[a], corner[b]), 1, 0.3, 6), capMat));
}
course.ramps.forEach(addRamp);

const F = course.finish, finishMat = new THREE.MeshBasicMaterial({ color: 0xff7a3d });
const arch = new THREE.Mesh(new THREE.TorusGeometry(F.radius, 1.1, 10, 72), finishMat);
arch.position.set(F.x, F.y, F.z); arch.rotation.y = -F.heading; scene.add(arch);

// far floor and drawn towers give a sense of speed and height
const lowest = Math.min(...course.floorAfter) - 40;
const floorMat = new THREE.MeshBasicMaterial({ map: gridTexture('#164ba6', '#5f92e6', '#2359b8') });
floorMat.map.repeat.set(75, 75);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), floorMat);
floor.rotation.x = -Math.PI / 2; scene.add(floor);
{
  const box = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), src = box.attributes.position, pts = [];
  course.ramps.forEach((r, i) => [-1, 1].forEach((side, k) => {
    const c = ridgeAt(r, r.length * (k ? 0.75 : 0.25)), off = side * (55 + (i * 37 + k * 23) % 45), w = 10 + (i * 13) % 14;
    const top = c.y - 25 + (i * 29 + k * 17) % 50, x = c.x + Math.cos(c.heading) * off, z = c.z + Math.sin(c.heading) * off;
    for (let j = 0; j < src.count; j++) pts.push(x + src.getX(j) * w, src.getY(j) > 0 ? top : lowest, z + src.getZ(j) * w);
  }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x9cc0ff })));
}

const hands = makeHands();
renderer.autoClear = false;
const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.1, 40), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, depthTest: false, transparent: true }));
ring.renderOrder = 2; ring.visible = false; scene.add(ring);
const body = new THREE.Group();
{
  const suit = new THREE.MeshBasicMaterial({ color: 0xff7a3d }), dark = new THREE.MeshBasicMaterial({ color: 0x0b2f78 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.8, 6, 14), suit); torso.position.y = 0.05;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), dark); head.position.y = 1.05;
  body.add(torso, head); scene.add(body);
}

// ---------- steering ----------
const keys = new Set();
let touch = null, steer = 0;
const REACH = 72; // pixels of thumb travel for full steer
const view = $('view');
view.addEventListener('pointerdown', e => {
  if (touch && e.pointerType === 'touch' && touch.id !== e.pointerId) return; // first thumb wins
  touch = { id: e.pointerId, x: e.clientX, v: 0 };
  try { view.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
});
view.addEventListener('pointermove', e => {
  if (touch?.id !== e.pointerId) return;
  let d = e.clientX - touch.x;
  // drag the centre along, so turning back responds straight away
  if (Math.abs(d) > REACH) { touch.x = e.clientX - Math.sign(d) * REACH; d = Math.sign(d) * REACH; }
  touch.v = Math.abs(d) < 4 ? 0 : d / REACH;
});
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(t, e => { if (touch?.id === e.pointerId) touch = null; });
addEventListener('keydown', e => {
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyR' && state === 'run') begin();
});
addEventListener('keyup', e => keys.delete(e.code));
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
function readSteer(dt) {
  const k = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const want = touch ? touch.v : k;
  steer += (want - steer) * Math.min(1, dt * (touch ? 30 : 12));
}

// ---------- wind sound ----------
let audio = null;
function startSound() {
  try {
    if (audio) return void audio.ctx.resume();
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = buf; src.loop = true; filter.type = 'bandpass'; filter.Q.value = 0.7; gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(ctx.destination); src.start();
    audio = { ctx, filter, gain };
  } catch { audio = null; }
}
function sound() {
  if (!audio) return;
  const k = state === 'run' ? Math.min(1, player.speed / 60) : 0, t = audio.ctx.currentTime;
  audio.gain.gain.setTargetAtTime(k * k * (player.on ? 0.22 : 0.13), t, 0.08);
  audio.filter.frequency.setTargetAtTime((player.on ? 500 : 250) + k * 900, t, 0.08);
}

// ---------- game flow ----------
let state = 'menu', chase = false, acc = 0, prev = { ...player.p }, yaw = 0, pitch = 0, roll = 0, msgTimer = 0;
$('progress').innerHTML = course.ramps.map(() => '<i></i>').join('');
const pips = [...$('progress').children];
const fmt = t => t.toFixed(2);

function say(text, colour = '#fff') {
  $('msg').textContent = text; $('msg').style.color = colour; $('msg').style.opacity = 1;
  clearTimeout(msgTimer); msgTimer = setTimeout(() => { $('msg').style.opacity = 0; }, 900);
}
function snap() { prev = { ...player.p }; yaw = Math.atan2(player.v.x, -player.v.z); pitch = -0.2; roll = 0; }
function show(id) { for (const s of ['menu', 'result', 'paused']) $(s).hidden = s !== id; $('hud').hidden = !!id; }
function targetText() { return `Beat ${fmt(TIME_TO_BEAT)}` + (best ? ` · Your best ${fmt(best)}` : ''); }
function begin() {
  player.reset(); snap(); acc = 0; steer = 0; touch = null; state = 'run';
  $('target').textContent = targetText(); $('msg').style.opacity = 0; show(null); startSound();
}
function finish() {
  state = 'done';
  const t = player.time, first = best === null, record = first || t < best, before = best;
  if (record) { best = t; try { localStorage.setItem(BEST, t); } catch { /* storage can be off */ } }
  $('headline').textContent = fmt(t) + ' seconds';
  $('verdict').textContent = t < TIME_TO_BEAT
    ? `You beat the target by ${fmt(TIME_TO_BEAT - t)}.` + (record && !first ? ` New best, ${fmt(before - t)} faster.` : '')
    : `${fmt(t - TIME_TO_BEAT)} off the target.` + (record && !first ? ` New best, ${fmt(before - t)} faster.` : '');
  const rows = [['Time to beat', fmt(TIME_TO_BEAT)], ['Your best', fmt(best)], ['Top speed', `${Math.round(player.topSpeed * UNITS)} u/s`], ['Falls', player.falls]];
  $('stats').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  setTimeout(() => { if (state === 'done') show('result'); }, 600);
}
function handle(e) {
  if (e.type === 'land') {
    hands.land(e.angle / 30);
    const units = Math.round(Math.abs(e.change) * UNITS);
    if (e.angle < TUNE.perfectAngle) say(`Perfect landing +${units}`, COLOUR.good);
    else if (e.angle < TUNE.cleanAngle) say(`Clean landing +${units}`, COLOUR.ok);
    else if (e.angle > TUNE.hardAngle) say(`Hard landing −${units}`, COLOUR.bad);
  } else if (e.type === 'crash') say('Hit the edge', COLOUR.bad);
  else if (e.type === 'fall') { say(`Back to ramp ${player.ramp + 1}`); snap(); }
  else if (e.type === 'finish') finish();
}
$('start').onclick = $('again').onclick = $('restart').onclick = begin;
$('camera').onclick = () => { chase = !chase; };
$('resume').onclick = () => { state = 'run'; touch = null; show(null); startSound(); };
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  keys.clear();
  if (state === 'run') { state = 'paused'; show('paused'); }
  audio?.ctx.suspend();
});
addEventListener('blur', () => keys.clear());

// ---------- drawing ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  // hold the sideways view steady: tall phones get a taller view, up to a limit
  const across = THREE.MathUtils.degToRad(w > h ? 100 : 64);
  camera.fov = Math.min(w > h ? 75 : 96, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(across / 2) / camera.aspect)));
  camera.updateProjectionMatrix(); hands.resize(camera.aspect);
}
addEventListener('resize', resize); resize();

const V = new THREE.Vector3(), N = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
function draw(dt, blend) {
  const p = player.p, x = prev.x + (p.x - prev.x) * blend, y = prev.y + (p.y - prev.y) * blend, z = prev.z + (p.z - prev.z) * blend;
  const v = player.v, flat = Math.hypot(v.x, v.z), ease = 1 - Math.exp(-dt * 7);
  if (flat > 6 && !player.blocked) {
    const want = Math.atan2(v.x, -v.z);
    yaw += Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * ease;
    const look = player.on ? Math.atan2(v.y, flat) * 0.8 - 0.1 : Math.max(-0.5, Math.atan2(v.y, flat) * 0.6 - 0.16);
    pitch += (look - pitch) * ease * 0.6;
  }
  roll += ((player.on ? -player.on.side * 0.07 : 0) - steer * 0.05 - roll) * ease;
  body.visible = chase; body.position.set(x, y, z); body.rotation.set(0, -yaw, roll * 3);
  camera.rotation.set(pitch, -yaw, roll, 'YXZ');
  camera.position.set(x, y + 0.45, z); // chest height
  if (chase) {
    const f = forward(yaw); camera.position.x -= f.x * 9; camera.position.z -= f.z * 9; camera.position.y += 3.4;
    if (player.on) { camera.position.x += player.on.n.x * 2.5; camera.position.z += player.on.n.z * 2.5; }
  }
  // the floor follows in whole grid squares, so it looks endless and still
  floor.position.set(Math.round(x / 40) * 40, lowest, Math.round(z / 40) * 40);

  const hit = state === 'run' && player.air > 0.12 ? player.predict() : null;
  ring.visible = !!hit;
  if (hit) {
    N.set(hit.n.x, hit.n.y, hit.n.z); ring.position.set(hit.x, hit.y, hit.z).addScaledVector(N, 0.3);
    ring.quaternion.setFromUnitVectors(Z, N);
    ring.scale.setScalar(Math.max(1, V.set(hit.x - x, hit.y - y, hit.z - z).length() / 22));
    ring.material.color.set(hit.angle < TUNE.perfectAngle ? COLOUR.good : hit.angle < TUNE.cleanAngle ? COLOUR.ok : COLOUR.bad);
  }
  renderer.clear(); renderer.render(scene, camera);
  if (chase) return;
  hands.update(dt, { moving: state === 'run', speed: Math.min(1, player.speed / 60), steer, side: player.on ? -player.on.side : 0 });
  renderer.clearDepth(); renderer.render(hands.scene, hands.camera);
}
function hud() {
  $('time').textContent = fmt(player.time);
  $('units').textContent = Math.round(player.speed * UNITS);
  $('knob').style.transform = `translateX(${steer * 80}px)`;
  pips.forEach((el, i) => el.classList.toggle('on', i <= player.ramp));
  let tip = '';
  if (!best && player.ramp < 3) {
    if (player.on) tip = player.on.side < 0 ? 'Hold right. Ease off to go faster' : 'Hold left. Ease off to go faster';
    else tip = 'Line up with the next ramp';
  }
  if ($('tip').textContent !== tip) $('tip').textContent = tip;
}
function advance(dt) {
  if (state === 'run') {
    readSteer(dt); acc += dt;
    while (acc >= STEP && state === 'run') {
      prev = { ...player.p };
      for (const e of player.step(STEP, steer)) handle(e);
      acc -= STEP;
    }
  } else if (state === 'done') { // glide on past the line
    for (const k of ['x', 'y', 'z']) { player.p[k] += player.v[k] * dt * 0.5; player.v[k] *= 1 - dt; }
    prev = { ...player.p };
  }
  draw(dt, state === 'run' ? acc / STEP : 1); hud();
}
let last = performance.now(), running = true;
function frame(now) {
  if (!running) return;
  const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now;
  advance(dt); sound(); requestAnimationFrame(frame);
}
$('menuTimes').textContent = `Time to beat: ${fmt(TIME_TO_BEAT)} seconds` + (best ? `. Your best: ${fmt(best)}` : '');
snap(); requestAnimationFrame(frame);

// lets the browser test drive the game frame by frame
window.surf = { hands, player, course, advance, stop: () => { running = false; }, setSteer: v => { touch = { id: -1, x: 0, v }; }, get state() { return state; } };
