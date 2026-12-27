// Ties it together: save data, unlocks, menus, touch input and the frame loop.
import * as THREE from 'three';
import { MATERIALS, TOWERS, ITEMS, START_KIT, UNLOCKS, HERO, WORKSHOP, WORKSHOP_MAX, MONSTERS, LANDS, landFor } from './data.js';
import { clamp } from './kit.js';
import { loadModels, makeIcons } from './models.js';
import { Battle } from './battle.js';
import { sound, unlock, rest, setSound, setMusic, playMusic } from './audio.js';
import { Tutor } from './tutor.js';

const $ = id => document.getElementById(id), KEY = 'hold-the-hill-v1';
const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping;
const TOTAL = 6.02e6;       // bytes in the three model files, for the loading bar
await loadModels(n => { $('loadBar').style.width = Math.min(100, n / TOTAL * 100) + '%'; });
const icons = makeIcons(renderer, [
  ...Object.keys(MATERIALS).map(id => [id, id]), ['coin', 'coin', { turn: 0.35 }], ['arrow', 'arrow', { turn: Math.PI / 2 - 0.3, tilt: 0.7 }],
  ...Object.keys(TOWERS).map(id => [id, id]), ...Object.keys(ITEMS).map(id => [id, id]),
  ['hero', 'hero', { turn: 0.3, face: 0.72, zoom: 0.58 }], ...Object.values(LANDS).map(l => [l.boss, l.boss, { turn: 0.25, face: 0.72, zoom: 0.62 }]),
]);
renderer.setClearColor(0xbfe6ff, 1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

/* ---------- save ---------- */
// won: highest wave beaten. mats: boss materials. shop: levels of the lasting upgrades.
const fresh = () => ({ won: 0, mats: {}, shop: { arrows: 0, armour: 0, pack: 0 }, sound: true, music: true, taught: false });
let S = fresh(), tutor = null, shelved = null;      // shelved: real progress, kept aside while the tutorial is replayed
function load() {
  let d = window.claude?.hot?.data?.save;
  try { d = JSON.parse(localStorage.getItem(KEY)) || d; } catch { /* private browsing */ }
  if (d) S = { ...fresh(), ...d };
}
const save = () => { if (tutor) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* plays on without saving */ } };
load(); window.claude?.hot?.snapshot?.(() => ({ save: shelved || (tutor ? fresh() : S) })); setSound(S.sound); setMusic(S.music);

const info = id => TOWERS[id] || ITEMS[id];
const kit = () => [...START_KIT, ...UNLOCKS.slice(0, S.won)];
const has = cost => Object.entries(cost).every(([k, n]) => (S.mats[k] || 0) >= n);
const shopReady = () => Object.entries(WORKSHOP).some(([id, w]) => S.shop[id] < WORKSHOP_MAX && has(w.cost(S.shop[id])));

/* ---------- pieces of markup ---------- */
let mode = 'menu', battle = null, panel = null, speed = 1, pickWave = S.won + 1, toastTimer;
const img = (k, cls = '') => `<img class="${cls}" src="${icons[k]}" alt="">`, svg = id => `<svg><use href="#i-${id}"/></svg>`, off = bad => (bad ? 'aria-disabled="true"' : '');
const price = n => `<span class="price">${img('coin')}${n}</span>`;
const costs = c => `<span class="costs">${Object.entries(c).map(([k, n]) => `<span class="${(S.mats[k] || 0) < n ? 'short' : ''}">${img(k)}${S.mats[k] || 0}/${n}<span class="sr"> ${MATERIALS[k]}</span></span>`).join('')}</span>`;
const sheet = (title, body, icon, extra = '') => `<header>${icon ? img(icon) : ''}<div><h2>${title}</h2>${extra}</div><button class="round" data-act="close" aria-label="Close">${svg('close')}</button></header>${body}`;
const card = (act, icon, name, note, cost, ok) => `<button class="card" data-act="${act}" ${off(!ok)}>${img(icon)}<b>${name}</b><small>${note}</small>${price(cost)}</button>`;

function dockHtml() {
  const land = LANDS[landFor(pickWave)], next = UNLOCKS[S.won], isNew = pickWave > S.won;
  return `<div class="pick"><button class="round" data-act="wave:-1" aria-label="Earlier wave" ${off(pickWave < 2)}>${svg('left')}</button>
      <div><h2>Wave ${pickWave}</h2><p>${land.name}</p></div>
      <button class="round" data-act="wave:1" aria-label="Later wave" ${off(pickWave > S.won)}>${svg('right')}</button></div>
    <button class="track" data-act="kit">${next ? `${img(next)}<span style="flex:1"><small>${isNew ? 'Win this wave to unlock' : `Win wave ${S.won + 1} to unlock`}</small><b>${info(next).name}</b><span class="dots">${UNLOCKS.map((_, i) => `<i class="${i < S.won ? 'on' : i === S.won ? 'next' : ''}"></i>`).join('')}</span></span>`
    : `${img('storm')}<span><b>Everything is unlocked</b><small>How many waves can you hold?</small></span>`}</button>
    <button class="go wide" data-act="play">${isNew ? 'Defend' : 'Replay'}</button>
    <div class="pair"><button class="go blue ${shopReady() ? 'dot' : ''}" data-act="shop">Workshop</button><button class="go plain" data-act="kit">Towers</button></div>`;
}

function towerPanel(pad) {
  const t = pad.tower, d = TOWERS[t.type], forked = t.level === 1 && d.paths.length > 1, options = forked ? d.paths : [d.paths[t.path]];
  const pips = `<div class="pips">${[1, 2, 3, 4].map(n => `<i class="${n <= t.level ? 'on' : ''}"></i>`).join('')}</div>`, name = t.level > 1 && d.paths.length > 1 ? `${d.short || d.name}: ${d.paths[t.path].name}` : d.name;
  if (t.level > 3) return sheet(name, '<p class="full">Fully upgraded.</p>', t.type, pips);
  return sheet(name, `${forked ? '<p class="note">Choose a path. It stays until the wave ends.</p>' : ''}<div class="forks ${forked ? '' : 'one'}">${options.map((p, i) => {
    const [step, ...then] = p.steps.slice(t.level - 1);
    return `<button class="fork ${forked ? (i ? 'two' : '') : 'solo'}" data-act="uptower:${forked ? i : t.path}" ${off(battle.coins < step.cost)}><h3>${step.name}</h3><p>${step.note}</p>${then.length ? `<ol>${then.map(q => `<li>${q.name}</li>`).join('')}</ol>` : ''}${price(step.cost)}</button>`;
  }).join('')}</div>`, t.type, pips);
}

function endPanel(r) {
  const boss = MONSTERS[battle.map.boss].name, u = r.unlocked && info(r.unlocked), more = UNLOCKS[S.won];
  return `<div class="end"><h2>${r.won ? 'Hill held!' : 'Overrun'}</h2><p>${r.won ? `${boss} dropped:` : r.time < 1 ? 'The boss got through. You saved a few scraps:' : 'You saved a few scraps on the way out:'}</p>
    <div class="loot">${Object.entries(r.loot).map(([k, n]) => `<figure>${img(k)}<b>${n}</b><figcaption>${MATERIALS[k]}</figcaption></figure>`).join('')}</div>
    ${u ? `<div class="reveal">${img(r.unlocked)}<div><em>New ${TOWERS[r.unlocked] ? 'tower' : 'item'} unlocked</em><h3>${u.name}</h3><p>${u.note}</p></div></div>` : ''}
    <div class="stack">${tutor ? '' : `<button class="go wide" data-act="again">${r.won ? `On to wave ${battle.wave + 1}` : 'Try again'}</button>`}<button class="go wide ${tutor ? '' : 'plain'}" data-act="home">${tutor ? 'Continue' : 'Back to menu'}</button></div>
    ${!r.won && more && !tutor ? `<p style="margin-top:12px">Winning wave ${S.won + 1} unlocks the ${info(more).name.toLowerCase()}.</p>` : ''}</div>`;
}

const audioButtons = () => `<div class="pair"><button class="go ${S.music ? 'blue' : 'plain'}" data-act="music" aria-pressed="${S.music}">Music ${S.music ? 'on' : 'off'}</button><button class="go ${S.sound ? 'blue' : 'plain'}" data-act="sound" aria-pressed="${S.sound}">Effects ${S.sound ? 'on' : 'off'}</button></div>`;
const PANELS = {
  pad: ({ pad }) => (pad.tower ? towerPanel(pad) : sheet('Build a tower', `<div class="shelf">${battle.towers.map(id => card('tower:' + id, id, TOWERS[id].short || TOWERS[id].name, TOWERS[id].note, TOWERS[id].cost, battle.coins >= TOWERS[id].cost)).join('')}</div>`)),
  hero() {
    const c = HERO.bow[battle.bow], pips = `<div class="pips">${HERO.bow.map((_, i) => `<i class="${i < battle.bow ? 'on' : ''}"></i>`).join('')}</div>`;
    return sheet('You', `<div class="forks">${c ? `<button class="fork" data-act="bow" ${off(battle.coins < c)}><h3>Stronger bow</h3><p>${Math.round((HERO.bowGrowth - 1) * 100)}% more damage</p>${price(c)}</button>` : '<div class="fork"><h3>Best bow</h3><p>Fully upgraded</p></div>'}
      <button class="fork two" data-act="heal" ${off(battle.coins < HERO.healCost || battle.hp >= battle.maxHp)}><h3>Patch up</h3><p>${battle.hp >= battle.maxHp ? 'You’re at full health' : `Restores ${HERO.heal} health`}</p>${price(HERO.healCost)}</button></div>`, 'hero', pips);
  },
  shop: () => sheet('Workshop', `<div class="rows">${Object.entries(WORKSHOP).map(([id, w]) => { const n = S.shop[id], full = n >= WORKSHOP_MAX, c = w.cost(n); return `<div class="row">${img(w.icon)}<div><b>${w.name}${n ? ` ${n}` : ''}</b><small>${w.note}</small>${full ? '' : costs(c)}</div>${full ? '<b>Max</b>' : `<button class="go" data-act="make:${id}" ${off(!has(c))}>Make</button>`}</div>`; }).join('')}</div><p class="note" style="margin:12px 0 0">These last forever. Bosses drop the materials.</p>`),
  kit() {
    const mine = kit(), all = [...START_KIT, ...UNLOCKS];
    return sheet('Towers and items', `<div class="grid">${all.map(id => { const n = UNLOCKS.indexOf(id) + 1, d = info(id), got = mine.includes(id), next = n === S.won + 1; return `<div class="cell ${got ? '' : next ? 'next' : 'locked'}">${img(id)}<b>${got || next ? d.short || d.name : '???'}</b><small>${got ? (d.paths?.length > 1 ? `${d.paths[0].name} or ${d.paths[1].name.toLowerCase()}` : d.note) : `Win wave ${n}`}</small></div>`; }).join('')}</div>`);
  },
  pause: () => sheet('Paused', `<div class="stack"><button class="go wide" data-act="close">Keep defending</button>${audioButtons()}<button class="go plain wide" data-act="home">Leave this wave</button></div>`),
  settings: () => sheet('Settings', `<div class="stack">${audioButtons()}<button class="go plain wide" data-act="learn">Play the tutorial again</button></div>`),
  end: ({ result }) => endPanel(result),
};

/* ---------- drawing the interface ---------- */
const put = (el, html) => { if (el.dataset.html === html) return false; el.dataset.html = html; el.innerHTML = html; return true; };    // rebuilding only on change keeps taps reliable
function draw() {
  document.body.dataset.mode = mode;
  const el = $('panel'), html = panel ? PANELS[panel.type](panel) : '', top = el.scrollTop, side = el.querySelector('.shelf')?.scrollLeft || 0;
  if (put(el, html)) { el.scrollTop = panel?.type === el.dataset.type ? top : 0; const s = el.querySelector('.shelf'); if (s) s.scrollLeft = side; el.dataset.type = panel?.type || ''; }
  el.hidden = !html; document.body.classList.toggle('open', !!html);
  if (mode === 'menu') {
    put($('bag'), Object.keys(MATERIALS).filter(k => S.mats[k]).map(k => `<span title="${MATERIALS[k]}">${img(k)}${S.mats[k]}<span class="sr"> ${MATERIALS[k]}</span></span>`).join(''));
    put($('dock'), dockHtml()); playMusic('menu');
  } else {
    $('coins').textContent = battle.coins; const hp = battle.hp / battle.maxHp, me = $('me'); me.style.setProperty('--hp', hp); me.style.setProperty('--hpc', hp > 0.5 ? '#22b573' : hp > 0.25 ? '#ff9f1c' : '#ff3b3b'); $('meHp').textContent = Math.ceil(battle.hp);
    put($('speed'), speed + '×'); $('speed').classList.toggle('on', speed > 1);
    put($('items'), battle.items.map(it => `<button class="item" data-act="item:${it.id}" aria-label="${ITEMS[it.id].name}">${img(it.id)}<span></span></button>`).join(''));
    playMusic(battle.phase === 'fight' ? battle.landId : null, !!battle.boss && battle.phase === 'fight');
  }
}
let coinsShown = -1;
const text = (el, t) => { if (el.textContent !== t) el.textContent = t; };
function drawBattle() {       // every frame, cheap
  const b = battle.boss, k = b ? clamp(b.hp / b.max, 0, 1) : clamp(battle.time / (battle.length + 3), 0, 1);
  $('waveBar').style.width = k * 100 + '%'; $('wave').classList.toggle('boss', !!b);
  text($('waveText'), b ? b.d.name : battle.practice ? 'Practice' : `Wave ${battle.wave}`); text($('waveSub'), b ? '' : battle.practice ? '' : `Boss ${Math.max(0, Math.ceil(battle.length + 3 - battle.time))}s`);
  battle.items.forEach((it, i) => { const el = $('items').children[i]; if (!el) return; el.style.setProperty('--w', it.wait / it.full); el.classList.toggle('wait', it.wait > 0); el.classList.toggle('aim', battle.aiming === it.id); text(el.lastChild, it.wait > 0 ? String(Math.ceil(it.wait)) : ''); });
  if (battle.coins !== coinsShown) { if (battle.coins > coinsShown) { const p = $('purse'); p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop'); } coinsShown = battle.coins; draw(); }
  const tip = tutor || panel || battle.phase !== 'fight' ? '' : battle.aiming ? `Tap the hill to use ${ITEMS[battle.aiming].name.toLowerCase()}` : battle.coins >= 30 && !battle.pads.some(p => p.tower) ? 'You can afford a tower. Tap a plus sign.' : '';
  $('tip').hidden = !tip; text($('tip'), tip);
}
function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => ($('toast').hidden = true), 3000); }

/* ---------- moving between menu and battle ---------- */
function showMenu() {
  $('toast').hidden = true; battle?.dispose(); mode = 'menu'; panel = null; pickWave = clamp(pickWave, 1, S.won + 1);
  battle = new Battle({ wave: pickWave, towers: kit().filter(id => TOWERS[id]), items: [], show: true }, { sound() {}, change() {}, select() {}, end() {} }, renderer); draw();
}
function fight(wave, practice = false) {
  battle?.dispose(); panel = null; mode = 'battle'; coinsShown = -1; pickWave = practice ? pickWave : wave; const mine = practice ? START_KIT : kit(), bossId = LANDS[landFor(wave)].boss;
  battle = new Battle({ wave, towers: mine.filter(id => TOWERS[id]), items: mine.filter(id => ITEMS[id]), perks: practice ? {} : S.shop, practice }, {
    sound, change(what) { if (what === 'hurt') { $('hurt').classList.remove('on'); void $('hurt').offsetWidth; $('hurt').classList.add('on'); } if (what === 'boss') toast(`${MONSTERS[bossId].name} is coming!`); draw(); },
    select(hit) { if (battle.phase !== 'fight') return; panel = hit?.pad ? { type: 'pad', pad: hit.pad } : hit?.hero ? { type: 'hero' } : null; if (panel) sound('tap'); draw(); },
    end(r) {
      if (!r.won) r.loot = { wood: 1 + Math.floor(battle.time / 30), stone: 1 + Math.floor(battle.time / 45) };
      for (const [k, n] of Object.entries(r.loot)) S.mats[k] = (S.mats[k] || 0) + n;
      if (r.won && !practice && wave > S.won) { r.unlocked = UNLOCKS[S.won]; S.won = wave; if (r.unlocked) sound('unlock'); }
      battle.select(null); save(); panel = { type: 'end', result: r }; draw();
    },
  }, renderer);
  $('waveBoss').src = icons[bossId]; draw(); if (!tutor && wave === 1) toast('Tap a plus sign to build. Tap a monster to aim at it.');
}

function learn() {
  if (S.taught) shelved = S;       // someone replaying gets their own progress back afterwards
  S = { ...fresh(), sound: S.sound, music: S.music }; tutor = {}; pickWave = 1; showMenu();
  tutor = new Tutor({ battle: () => battle, panel: () => panel, mode: () => mode, shop: () => S.shop, draw, closePanel() { ACTS.close(); draw(); }, practise: () => fight(1, true), finish() {
    if (shelved) { S = { ...shelved, sound: S.sound, music: S.music }; shelved = null; pickWave = S.won + 1; }
    S.taught = true; tutor = null; save(); showMenu();
  } });
}

const ACTS = {
  close() { panel = null; if (mode === 'battle') battle.select(null); }, coach() { tutor.next(); }, learn,
  wave(d) { const was = landFor(pickWave); pickWave = clamp(pickWave + +d, 1, S.won + 1); if (landFor(pickWave) !== was) showMenu(); },
  play() { fight(pickWave); }, home() { pickWave = S.won + 1; showMenu(); }, again() { fight(battle.wave + (panel.result.won ? 1 : 0)); },
  shop() { panel = { type: 'shop' }; }, kit() { panel = { type: 'kit' }; }, settings() { panel = { type: 'settings' }; },
  make(id) { const c = WORKSHOP[id].cost(S.shop[id]); for (const [k, n] of Object.entries(c)) S.mats[k] -= n; S.shop[id]++; sound('build'); save(); },
  hero() { if (battle.phase === 'fight') { battle.select({ hero: true }); panel = { type: 'hero' }; } },
  tower(type) { if (battle.build(panel.pad, type)) ACTS.close(); }, uptower(path) { if (battle.upgrade(panel.pad, +path)) battle.select({ pad: panel.pad }); },
  bow() { battle.upgradeBow(); }, heal() { battle.heal(); },
  item(id) { const it = battle.items.find(q => q.id === id); if (it.wait > 0) return sound('no'); battle.aiming = battle.aiming === id ? null : id; },
  speed() { speed = speed === 1 ? 2 : 1; }, pause() { if (battle.phase === 'fight') panel = { type: 'pause' }; },
  sound() { S.sound = !S.sound; setSound(S.sound); save(); }, music() { S.music = !S.music; setMusic(S.music); save(); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  unlock(); if (tutor && !tutor.allowsButton(b)) return;
  if (b.getAttribute('aria-disabled')) { sound('no'); return; }
  const [act, ...args] = b.dataset.act.split(':'); if (!['tower', 'uptower', 'make', 'item'].includes(act)) sound('tap');
  ACTS[act](...args); draw();
});

/* ---------- touch: tap to act, drag to look around, pinch to zoom ---------- */
const touches = new Map(); let moved = 0, spread = 0;
canvas.addEventListener('pointerdown', e => { unlock(); canvas.setPointerCapture?.(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 1) moved = 0; else moved = 99; spread = 0; });
canvas.addEventListener('pointermove', e => {
  const t = touches.get(e.pointerId); if (!t) return;
  const dx = e.clientX - t.x; moved += Math.abs(dx) + Math.abs(e.clientY - t.y); t.x = e.clientX; t.y = e.clientY;
  if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (spread) battle.pinch(d / spread); spread = d; }
  else if (moved > 10) battle.drag(dx);
});
const lift = e => {
  const t = touches.get(e.pointerId); touches.delete(e.pointerId); spread = 0;
  if (!t || e.type !== 'pointerup' || moved > 10) return;
  if (mode === 'menu') { if (panel && !tutor) { panel = null; draw(); } return; }
  const r = canvas.getBoundingClientRect(); if (battle.phase === 'fight' && panel?.type !== 'pause' && (!tutor || tutor.allowsTap(e.clientX, e.clientY))) battle.tap(e.clientX - r.left, e.clientY - r.top, r.width, r.height); draw();
};
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', e => { e.preventDefault(); battle.pinch(e.deltaY < 0 ? 1.06 : 0.94); }, { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());

/* ---------- frame loop ---------- */
let width = 0, height = 0, sharp = 2, slowFrames = 0;
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (w === width && h === height) return;
  width = w; height = h; renderer.setPixelRatio(Math.min(devicePixelRatio, sharp)); renderer.setSize(w, h, false);
}
function step(dt) {
  if (mode === 'menu') return battle.update(dt);
  if (panel?.type !== 'pause' && !tutor?.frozen) { const slow = panel && battle.phase === 'fight' ? 0.2 : 1; for (let i = 0; i < speed; i++) battle.update(dt * slow); }     // time crawls while you choose what to build
  drawBattle();
}
// On a phone that can't keep up, draw fewer pixels
function watchSpeed(ms) { slowFrames = ms > 26 && ms < 200 ? slowFrames + 1 : Math.max(0, slowFrames - 1); if (slowFrames > 60 && sharp > 1) { sharp -= 0.5; slowFrames = 0; width = 0; } }
document.addEventListener('visibilitychange', () => { if (document.hidden) rest(); else unlock(); if (document.hidden && !tutor && mode === 'battle' && battle.phase === 'fight') { panel = { type: 'pause' }; draw(); } });
function cover() { const p = $('panel'); return mode === 'menu' || p.hidden || p.offsetWidth < width * 0.8 ? 0 : p.offsetHeight / height; }
function render() {
  resize(); battle.view(width / height, cover()); battle.sparks.scale.value = height * renderer.getPixelRatio() / (2 * Math.tan(battle.camera.fov * Math.PI / 360));
  renderer.render(battle.scene, battle.camera); tutor?.update?.();
}
let before = performance.now();
function frame(now) { requestAnimationFrame(frame); if (window.game.hold) return; const dt = Math.min(0.05, (now - before) / 1000); watchSpeed(now - before); before = now; step(dt); render(); }
window.game = { hold: false, step, render, fight, learn, draw, showMenu, renderer, icons, get S() { return S; }, set S(v) { S = v; }, get battle() { return battle; }, get tutor() { return tutor; }, open(p) { panel = p; draw(); } };
for (const [id, k] of [['meFace', 'hero'], ['coachFace', 'hero'], ['coinIcon', 'coin']]) $(id).src = icons[k];
if (S.taught) showMenu(); else learn();
$('loading').remove(); requestAnimationFrame(frame);
