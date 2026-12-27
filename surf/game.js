import * as THREE from './vendor/three.module.min.js';
import { Surfer, ridgeAt, forward, TUNE, UNITS } from './physics.js';
import { makeHands } from './hands.js';
import { loadModels, makeFigure, makeWeapon, light } from './models.js';
import { SHOP, RANKS, rankFor, coinsFor } from './items.js';
import { load, store, unlock } from './store.js';
import * as audio from './audio.js';
import { buildCourse } from './course.js';

const $ = id => document.getElementById(id);
const STEP = 1 / 120;
const COLOUR = { good: '#7dffb2', ok: '#ffe06b', bad: '#ff8f8f' };
const course = buildCourse(), player = new Surfer(course);
const save = load(), set = save.settings;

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

const hands = makeHands(renderer);
renderer.autoClear = false;
const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.1, 40), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, depthTest: false, transparent: true }));
ring.renderOrder = 2; ring.visible = false; scene.add(ring);
const body = new THREE.Group(); scene.add(body); light(scene, renderer);

// ---------- steering ----------
const keys = new Set();
let touch = null, steer = 0;
let reach = 72; // pixels of thumb travel for full steer, from the sensitivity setting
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
  if (Math.abs(d) > reach) { touch.x = e.clientX - Math.sign(d) * reach; d = Math.sign(d) * reach; }
  touch.v = Math.abs(d) < 4 ? 0 : d / reach;
});
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(t, e => { if (touch?.id === e.pointerId) touch = null; });
addEventListener('keydown', e => {
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyR' && state === 'run') begin();
  if (e.code === 'Escape') { if (state === 'run') pause(); else if (state === 'paused') GO.resume(); }
});
addEventListener('keyup', e => keys.delete(e.code));
view.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
function readSteer(dt) {
  const k = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const want = touch ? touch.v : k;
  steer += (want - steer) * Math.min(1, dt * (touch ? 30 : 12));
}

// ---------- game flow ----------
let state = 'menu', screen = 'menu', acc = 0, prev = { ...player.p }, yaw = 0, pitch = 0, roll = 0, msgTimer = 0;
$('progress').innerHTML = course.ramps.map(() => '<i></i>').join('');
const pips = [...$('progress').children];
const fmt = t => t.toFixed(2);

function say(text, colour = '#fff') {
  $('msg').textContent = text; $('msg').style.color = colour; $('msg').style.opacity = 1;
  clearTimeout(msgTimer); msgTimer = setTimeout(() => { $('msg').style.opacity = 0; }, 900);
}
function snap() { prev = { ...player.p }; yaw = Math.atan2(player.v.x, -player.v.z); pitch = -0.2; roll = 0; }
// id of a sheet, or null while playing
function show(id) {
  screen = id;
  for (const s of document.querySelectorAll('.sheet')) s.hidden = s.id !== id;
  $('hud').hidden = !!id;
  if (id) $(id).scrollTop = 0;
}
function begin() {
  player.reset(); snap(); acc = 0; steer = 0; touch = null; state = 'run';
  $('msg').style.opacity = 0; show(null);
}
const medal = rank => `<i class="medal ${rank ? rank.id : 'none'}" role="img" aria-label="${rank ? rank.name : 'No medal'}"></i>`;
function pause() { if (state === 'run') { state = 'paused'; show('paused'); } }
function menu() {
  if (state !== 'menu') { player.reset(); snap(); steer = 0; state = 'menu'; }
  $('menuTimes').innerHTML = save.best ? `${medal(rankFor(save.best))}Your best ${fmt(save.best)}` : 'Finish a run to earn your first medal';
  $('ranks').innerHTML = RANKS.map(r => `<li>${medal(r)}<b>${fmt(r.time)}</b><span class="coin">${r.coins}</span></li>`).join('');
  coins(); show('menu');
}
function coins() { for (const el of document.querySelectorAll('.coins')) el.textContent = save.coins; }
function finish() {
  state = 'done'; audio.play('finish');
  const t = player.time, before = save.best, record = before === null || t < before;
  const rank = rankFor(t), earned = coinsFor(t), next = RANKS[(rank ? RANKS.indexOf(rank) : RANKS.length) - 1];
  if (record) save.best = t;
  save.coins += earned; store(save); coins();
  $('headline').innerHTML = medal(rank) + `<span>${rank ? rank.name : 'No medal yet'}<small>${fmt(t)} seconds</small></span>`;
  $('verdict').textContent = (record && before ? `New best, ${fmt(before - t)} faster. ` : '') + (next ? `${fmt(t - next.time)} off ${next.name.toLowerCase()}.` : 'That is the top rank.');
  const rows = [['Your best', fmt(save.best)], ['Top speed', `${Math.round(player.topSpeed * UNITS)} u/s`], ['Falls', player.falls]];
  $('stats').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  $('earned').textContent = earned;
  setTimeout(() => { if (state === 'done') show('result'); }, 600);
}
function handle(e) {
  if (e.type === 'land') {
    hands.land(e.angle / 30);
    const units = Math.round(Math.abs(e.change) * UNITS);
    if (e.angle < TUNE.perfectAngle) { say(`Perfect landing +${units}`, COLOUR.good); audio.play('perfect'); }
    else if (e.angle < TUNE.cleanAngle) { say(`Clean landing +${units}`, COLOUR.ok); audio.play('clean'); }
    else { audio.play('hard'); if (e.angle > TUNE.hardAngle) say(`Hard landing −${units}`, COLOUR.bad); }
  } else if (e.type === 'crash') { say('Hit the edge', COLOUR.bad); audio.play('hard'); }
  else if (e.type === 'fall') { say(`Back to ramp ${player.ramp + 1}`); audio.play('fall'); snap(); }
  else if (e.type === 'finish') finish();
}

// ---------- shop ----------
let tab = 'characters', picked = null, thumbs = null;
const itemOf = (kind, id) => SHOP[kind].find(i => i.id === id);
// Shows an item on the player without unlocking it.
function preview(kind, id) {
  const on = { ...save.using, [kind]: id };
  hands.wear(on.characters, on.weapons); body.clear(); body.add(makeFigure(on.characters, on.weapons));
}
function equipSaved() { preview('characters', save.using.characters); }
// One small picture per item, drawn from the real models the first time the shop opens.
function drawThumbs() {
  thumbs = {};
  try {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
    r.setSize(200, 200, false);
    for (const kind in SHOP) for (const item of SHOP[kind]) {
      const s = new THREE.Scene(); light(s, r, kind === 'characters' ? 1.5 : 0.8);
      if (kind === 'characters') {
        const f = makeFigure(item.id); f.rotation.y = PI_FRONT; s.add(f); cam.position.set(0, 0.76, 1.55); cam.lookAt(0, 0.74, 0);
      } else {
        const w = makeWeapon(item.id), box = new THREE.Box3(), size = new THREE.Vector3(); w.rotation.set(0.35, 0, -0.85); s.add(w);
        box.setFromObject(w).getSize(size); box.getCenter(w.position).negate(); cam.position.set(0, 0, Math.max(size.x, size.y) * 1.95); cam.lookAt(0, 0, 0);
      }
      r.render(s, cam); thumbs[item.id] = r.domElement.toDataURL('image/png');
    }
    r.dispose(); r.forceContextLoss();
  } catch { /* the cards still work without pictures */ }
}
const PI_FRONT = Math.PI - 0.5;
function openShop() {
  if (!thumbs) drawThumbs();
  show('shop'); pickTab(tab); coins();
}
function pickTab(kind) {
  tab = kind; equipSaved(); picked = save.using[kind];
  for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.tab === kind);
  $('items').innerHTML = SHOP[kind].map(i => `<button class="item" data-id="${i.id}"><img alt="" src="${thumbs[i.id] || 'data:,'}"><b>${i.name}</b><span></span></button>`).join('');
  drawShop(); hands.face();
  $('items').querySelector('[aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'center' });
}
function drawShop() {
  const item = itemOf(tab, picked), owned = save.owned[tab].includes(picked), using = save.using[tab] === picked, short = item.price - save.coins;
  for (const b of $('items').children) {
    const i = itemOf(tab, b.dataset.id), label = b.querySelector('span');
    b.setAttribute('aria-pressed', i.id === picked);
    const has = save.owned[tab].includes(i.id);
    label.textContent = save.using[tab] === i.id ? 'In use' : has ? 'Unlocked' : i.price; label.className = has ? '' : 'coin';
  }
  $('itemName').textContent = item.name;
  const buy = $('buy');
  buy.disabled = using || (!owned && short > 0);
  buy.textContent = using ? 'In use' : owned ? `Use ${item.name}` : short > 0 ? `${short} more coins needed` : `Unlock for ${item.price} coins`;
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) pickTab(b.dataset.tab); };
$('items').onclick = e => { const b = e.target.closest('button'); if (b) { picked = b.dataset.id; preview(tab, picked); hands.face(); b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); drawShop(); } };
$('buy').onclick = () => {
  const isNew = !save.owned[tab].includes(picked);
  if (!unlock(save, tab, picked)) return audio.play('no');
  store(save); coins(); drawShop(); if (isNew) audio.play('unlock');
  if (tab === 'weapons') hands.play();
};

// ---------- settings and audio ----------
function applySettings() {
  reach = 128 - set.sensitivity * 1.12; // 50 gives 72 pixels
  audio.setVolume(set.music, set.effects);
}
for (const el of document.querySelectorAll('[data-set]')) {
  const key = el.dataset.set, number = el.type === 'range', out = number && el.parentElement.querySelector('output');
  const paint = () => { if (out) { out.textContent = el.value; el.style.setProperty('--fill', el.value + '%'); } };
  if (number) el.value = set[key]; else el.checked = set[key];
  paint();
  el.addEventListener(number ? 'input' : 'change', () => { set[key] = number ? +el.value : el.checked; paint(); applySettings(); store(save); });
  if (key === 'effects') el.addEventListener('change', () => audio.play('perfect')); // so you can hear the level
}

const GO = { play: begin, menu, shop: openShop, settings: () => show('settings'), audio: () => show('audio'), pause, resume: () => { state = 'run'; touch = null; show(null); } };
document.addEventListener('click', e => {
  audio.wake();
  const b = e.target.closest('button'); if (!b) return;
  if (b.id !== 'buy') audio.play('tap');
  if (b.dataset.go) { if (screen === 'shop') equipSaved(); GO[b.dataset.go](); }
});
document.addEventListener('touchend', () => audio.wake(), { passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { keys.clear(); pause(); audio.sleep(); } else audio.wake();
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
  const tilt = set.tilt ? 1 : 0;
  roll += (((player.on ? -player.on.side * 0.07 : 0) - steer * 0.05) * tilt - roll) * ease;
  const chase = set.behind && (state === 'run' || state === 'done' || state === 'paused');
  body.visible = chase; body.position.set(x, y, z); body.rotation.set(0, -yaw, -steer * 0.25 + (player.on ? -player.on.side * 0.2 : 0));
  camera.rotation.set(pitch, -yaw, roll, 'YXZ');
  camera.position.set(x, y + 0.45, z); // chest height
  if (chase) {
    const f = forward(yaw); camera.position.x -= f.x * 5.4; camera.position.z -= f.z * 5.4; camera.position.y += 1.7;
    if (player.on) { camera.position.x += player.on.n.x * 1.6; camera.position.z += player.on.n.z * 1.6; }
  }
  // the floor follows in whole grid squares, so it looks endless and still
  floor.position.set(Math.round(x / 40) * 40, lowest, Math.round(z / 40) * 40);

  const hit = set.ring && state === 'run' && player.air > 0.12 ? player.predict() : null;
  ring.visible = !!hit;
  if (hit) {
    N.set(hit.n.x, hit.n.y, hit.n.z); ring.position.set(hit.x, hit.y, hit.z).addScaledVector(N, 0.3);
    ring.quaternion.setFromUnitVectors(Z, N);
    ring.scale.setScalar(Math.max(1, V.set(hit.x - x, hit.y - y, hit.z - z).length() / 22));
    ring.material.color.set(hit.angle < TUNE.perfectAngle ? COLOUR.good : hit.angle < TUNE.cleanAngle ? COLOUR.ok : COLOUR.bad);
  }
  renderer.clear(); renderer.render(scene, camera);
  if (chase) return;
  hands.update(dt, { moving: state === 'run' || screen === 'menu' || screen === 'shop', speed: Math.min(1, player.speed / 60), steer, side: player.on ? -player.on.side : 0,
    stage: screen === 'menu' || screen === 'shop' ? 1 : 0, figure: screen === 'shop' && tab === 'characters' });
  renderer.clearDepth(); renderer.render(hands.scene, hands.camera);
}
function hud() {
  $('time').textContent = fmt(player.time);
  $('units').textContent = Math.round(player.speed * UNITS);
  $('knob').style.transform = `translateX(${steer * 80}px)`;
  pips.forEach((el, i) => el.classList.toggle('on', i <= player.ramp));
  const chase = RANKS.find(r => player.time <= r.time); // best rank still in reach
  const goal = chase ? `${chase.name} ${fmt(chase.time)}` : 'Keep going'; if ($('target').textContent !== goal) $('target').textContent = goal;
  let tip = '';
  if (!save.best && player.ramp < 3) {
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
  if (window.surf.quiet) return; // tests skip the drawing they will not look at
  draw(dt, state === 'run' ? acc / STEP : 1); hud();
}
let last = performance.now(), running = true;
function frame(now) {
  if (!running) return;
  const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now;
  advance(dt); audio.setWind(state === 'run' ? Math.min(1, player.speed / 60) : 0, !!player.on); requestAnimationFrame(frame);
}
// lets the browser test drive the game frame by frame
window.surf = { ready: false, equip: equipSaved, save, set, hands, player, course, advance, stop: () => { running = false; }, setSteer: v => { touch = { id: -1, x: 0, v }; }, get state() { return state; } };

applySettings(); snap();
try {
  await loadModels(k => { $('loadbar').style.width = k * 100 + '%'; });
  equipSaved(); menu(); window.surf.ready = true; requestAnimationFrame(t => { last = t; frame(t); });
} catch (e) {
  $('loadtext').textContent = 'The game could not load. Check your connection and reopen it.'; throw e;
}
