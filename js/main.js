// Ties it together: save data, crafting rules, touch input, panels and the frame loop.
import * as THREE from 'three';
import { MATERIALS, START_BAG, ITEMS, RECIPES, TOWERS, HERO, MAPS, ENEMIES, WAVE_SECONDS } from './data.js';
import { clamp } from './kit.js';
import { makeIcons } from './models.js';
import { Battle } from './battle.js';
import { Home } from './home.js';
import { sound, unlock, rest, setSound, setMusic, playMusic } from './audio.js';
import { Tutor } from './tutor.js';

const $ = id => document.getElementById(id), KEY = 'hearth-and-hill-v1';
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const icons = makeIcons(renderer);
renderer.setClearColor(0x8fb0a0, 1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

/* ---------- save ---------- */
const fresh = () => ({ bag: { ...START_BAG }, placed: [], expanded: false, catapult: false, best: { meadow: 0, swamp: 0 }, smelt: null, sound: true, music: true, taught: false });
let S = fresh(), tutor = null, shelved = null;      // shelved: real progress, kept aside while the tutorial runs
function load() {
  let d = window.claude?.hot?.data?.save;
  try { d = JSON.parse(localStorage.getItem(KEY)) || d; } catch { /* private browsing */ }
  if (d) S = { ...fresh(), ...d };
}
const save = () => { if (tutor) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* plays on without saving */ } };
load(); window.claude?.hot?.snapshot?.(() => ({ save: shelved || (tutor ? fresh() : S) })); setSound(S.sound); setMusic(S.music);

/* ---------- rules ---------- */
const has = cost => Object.entries(cost).every(([k, n]) => (S.bag[k] || 0) >= n);
const pay = cost => { for (const [k, n] of Object.entries(cost)) S.bag[k] -= n; };
const give = got => { for (const [k, n] of Object.entries(got)) S.bag[k] = (S.bag[k] || 0) + n; };
const owns = id => S.placed.some(p => p.id === id);
const plans = () => Object.keys(TOWERS).filter(id => S[id]);
const comfort = () => S.placed.reduce((s, p) => s + (p.level > 1 ? ITEMS[p.id].upgrade.comfort : ITEMS[p.id].comfort), 0);

const scene = () => (mode === 'home' ? home : battle);
let mode = 'home', battle = null, panel = null, speed = 1, toastTimer;
const home = new Home(S, {
  item(p) { sound('tap'); panel = p ? { type: 'item', p } : null; drawPanel(); },
  place(item, x, z) { Object.assign(item, { x, z }); if (!S.placed.includes(item)) { pay(item.cost); delete item.cost; S.placed.push(item); } home.stopPlacing(); home.refresh(); home.cheer(x, z); sound('build'); save(); panel = null; draw(); },
});

function craft(r) {
  if (!has(r.cost)) { sound('no'); return; }
  if (r.item) {                                    // furniture is paid for when it is put down
    const item = { id: r.item, turn: 0, level: 1, cost: r.cost };
    if (!home.open(ITEMS[r.item].where).length) { toast('No free tiles for that. Move something or build a bigger house.'); return; }
    panel = null; home.startPlacing(item); draw(); return;
  }
  if (r.seconds) { if (S.smelt) return; pay(r.cost); S.smelt = { id: r.id, left: r.seconds }; sound('smelt'); }
  else if (r.flag) { pay(r.cost); S[r.flag] = true; if (r.flag === 'expanded') home.build(); sound('win'); toast(r.flag === 'expanded' ? 'Your house just grew.' : `You can now build the ${TOWERS[r.flag].name.toLowerCase()} in battle.`); }
  else { pay(r.cost); give(r.gives); sound('hammer'); }
  save(); draw();
}

function nextGoal() {
  const b = S.bag;
  if (!owns('smithy')) return ['Build a blacksmith table', 'build'];
  if (!owns('furnace')) return b.stone >= 10 ? ['Make a furnace at the blacksmith table', 'smithy'] : ['Defend the hill to win stone for a furnace', 'maps'];
  if (!owns('seat')) return b.screws >= 4 ? (b.wood >= 4 ? ['Craft a wooden seat', 'smithy'] : ['Defend the hill to win wood for a seat', 'maps']) : b.bar ? ['Turn a steel bar into screws', 'smithy'] : b.ore >= 3 && b.coal >= 2 ? ['Smelt a steel bar', 'furnace'] : ['Win iron ore and coal for a steel bar', 'maps'];
  if (!S.placed.some(p => p.level > 1)) return b.mahogany >= 3 ? ['Tap your seat to upgrade it', null] : ['Beat the Ogre King for mahogany', 'maps'];
  if (plans().length < Object.values(TOWERS).filter(t => t.locked).length) return ['Craft plans for a new tower', 'smithy:plans'];
  return S.expanded ? ['Make the place your own', 'build'] : ['Save up for a bigger house', 'build'];
}

/* ---------- panels ---------- */
const img = (k, cls = '') => `<img class="${cls}" src="${icons[k]}" alt="">`;
const costs = c => `<span class="costs">${Object.entries(c).map(([k, n]) => `<span class="cost ${(S.bag[k] || 0) < n ? 'short' : ''}">${img(k)}${S.bag[k] || 0}/${n}<span class="sr"> ${MATERIALS[k]}</span></span>`).join('')}</span>`;
const row = (icon, name, note, extra, act, label, ok) => `<li>${img(icon, 'big')}<div><b>${name}</b><small>${note}</small>${extra}</div><button data-act="${act}" ${ok ? '' : 'aria-disabled="true"'}>${label}</button></li>`;
const coinTag = n => `<span class="coin">${img('coin')}${n}</span>`;
const sheet = (title, body) => `<header><h2>${title}</h2><button class="x" data-act="close" aria-label="Close">✕</button></header>${body}`;

const tabs = () => `<div class="tabs">${[['make', 'Metal and furniture'], ['plans', 'Tower plans']].map(([id, name]) => `<button data-act="tab:${id}" aria-pressed="${(panel.tab || 'make') === id}">${name}</button>`).join('')}</div>`;
function recipeList(at) {
  const wantPlans = panel.tab === 'plans', made = RECIPES.filter(r => r.at === at && (at !== 'smithy' || !!r.plan === wantPlans));
  if (at === 'smithy' && wantPlans && made.every(r => S[r.flag])) return tabs() + '<p>You have every tower plan.</p>';
  return `${at === 'smithy' ? tabs() : ''}<ul class="rows">${made.filter(r => !(r.item && ITEMS[r.item].once && owns(r.item)) && !(r.flag && S[r.flag])).map(r =>
    row(r.item || (r.flag === 'expanded' ? 'house' : r.flag) || r.id, r.name || (r.plan ? TOWERS[r.flag].name : r.item ? ITEMS[r.item].name : MATERIALS[r.id]), r.note || TOWERS[r.flag].note, costs(r.cost), 'craft:' + r.id, r.seconds && S.smelt ? `${Math.ceil(S.smelt.left)}s` : r.item ? 'Place' : r.seconds ? 'Smelt' : r.plan ? 'Craft' : 'Make', has(r.cost) && !(r.seconds && S.smelt))).join('')}</ul>`;
}

function panelHtml() {
  if (!panel) return '';
  if (panel.type === 'build') return sheet('Build by hand', recipeList('hand'));
  if (panel.type === 'smithy' || panel.type === 'furnace') return sheet(ITEMS[panel.type].name, recipeList(panel.type) + (panel.p ? tools() : ''));
  if (panel.type === 'item') {
    const { p } = panel; if (p.id === 'smithy' || p.id === 'furnace') return sheet(ITEMS[p.id].name, recipeList(p.id) + tools());
    const d = ITEMS[p.id], u = d.upgrade, up = p.level > 1;
    return sheet(up ? u.name : d.name, `<p>Comfort gives you +${up ? u.comfort : d.comfort} health in battle.</p>${u && !up ? `<ul class="rows">${row(p.id + '2', u.name, `+${u.comfort} health instead of +${d.comfort}`, costs(u.cost), 'better', 'Upgrade', has(u.cost))}</ul>` : ''}${tools()}`);
  }
  if (panel.type === 'maps') return sheet('Choose a hill to defend', `<div class="maps">${Object.entries(MAPS).map(([id, m]) => {
    const locked = id === 'swamp' && !S.best.meadow, max = S.best[id] + 1, n = panel[id] ||= max;
    return `<section class="map ${id}">${img(m.cast[1].type, 'mob')}${img(m.boss, 'mob')}<div><b>${m.name}</b><small>${locked ? 'Beat the Goblin Chief once to open the swamp.' : m.blurb}</small><span class="drops">${Object.keys(m.loot).map(k => img(k)).join('')}</span></div>
      ${locked ? '' : `<nav><button data-act="wave:${id}:-1" aria-label="Easier wave" ${n > 1 ? '' : 'aria-disabled="true"'}>−</button><span>Wave ${n}</span><button data-act="wave:${id}:1" aria-label="Harder wave" ${n < max ? '' : 'aria-disabled="true"'}>+</button><button class="go" data-act="fight:${id}">Defend</button></nav>`}</section>`; }).join('')}</div><p>The boss drops three random materials from the ones shown.</p>`);
  if (panel.type === 'pad') {
    const { pad } = panel, t = pad.tower;
    if (!t) return sheet('Build here', `<ul class="rows">${Object.entries(TOWERS).filter(([id, d]) => !d.locked || S[id]).map(([id, d]) => row(id, d.name, d.note, '', 'tower:' + id, coinTag(d.cost), battle.coins >= d.cost)).join('')}</ul>${lockedNote()}`);
    const d = TOWERS[t.type], cost = d.up[t.level - 1], a = battle.towerStats(t.type, t.level), b = battle.towerStats(t.type, t.level + 1), per = s => Math.round(s.damage * (t.type === 'frost' || t.type === 'brazier' ? 1 : 1 / s.every) * 10) / 10, pct = n => Math.round(n * 100) + '%';
    return sheet(`${d.name}, level ${t.level}`, cost ? `<ul class="rows">${row(t.type, `Level ${t.level + 1}`, t.type === 'drum' ? `Nearby towers attack ${pct(a.boost)} to ${pct(b.boost)} faster` : `Damage per second ${per(a)} to ${per(b)}${a.slow ? `, slow ${pct(a.slow)} to ${pct(b.slow)}` : a.chain ? `, hits ${a.chain} to ${b.chain} enemies` : ''}`, '', 'uptower', coinTag(cost), battle.coins >= cost)}</ul>` : '<p>This one is fully upgraded.</p>');
  }
  if (panel.type === 'hero') {
    const c = HERO.bowCosts[battle.bow], a = battle.heroDamage();
    return sheet('You', `<ul class="rows">${c ? row('bow', `Stronger bow, level ${battle.bow + 2}`, `Damage per arrow ${a.toFixed(1)} to ${(a * HERO.bowGrowth).toFixed(1)}`, '', 'bow', coinTag(c), battle.coins >= c) : ''}${row('heart', 'Patch up', `Restores ${HERO.heal} health`, '', 'heal', coinTag(HERO.healCost), battle.coins >= HERO.healCost && battle.hp < battle.maxHp)}</ul>`);
  }
  if (panel.type === 'end') {
    const r = panel.result;
    return `<div class="end"><h2>${r.won ? `${ENEMIES[MAPS[battle.mapId].boss].name} defeated` : 'The hill was overrun'}</h2>${r.won ? '<p>You carry home:</p>' : '<p>Your home is safe. You saved a little on the way out:</p>'}
      <div class="loot">${Object.entries(r.loot).map(([k, n]) => `<figure>${img(k)}<b>${n}</b><figcaption>${MATERIALS[k]}</figcaption></figure>`).join('')}</div>
      <button class="go wide" data-act="gohome">Take it home</button><button class="wide" data-act="again">${r.won ? 'Defend the next wave' : 'Try this wave again'}</button></div>`;
  }
  if (panel.type === 'pause') return sheet('Paused', `<button class="go wide" data-act="close">Keep defending</button>${audioButtons()}<button class="wide" data-act="quit">Leave this wave</button>`);
  if (panel.type === 'menu') return sheet('Menu', `${audioButtons()}<button class="wide" data-act="learn">Play the tutorial again</button><p>Your home is saved while you replay it.</p>`);
  return '';
}
const audioButtons = () => `<div class="tools"><button data-act="music" aria-pressed="${S.music}">Music ${S.music ? 'on' : 'off'}</button><button data-act="sound" aria-pressed="${S.sound}">Effects ${S.sound ? 'on' : 'off'}</button></div>`;
function lockedNote() {
  const left = Object.entries(TOWERS).filter(([id, d]) => d.locked && !S[id]); if (!left.length) return '';
  return `<div class="locked"><span>${left.map(([id]) => img(id)).join('')}</span><small>${left.length} more to unlock with plans from your blacksmith table.</small></div>`;
}
const tools = () => '<div class="tools"><button data-act="move">Move</button><button data-act="turn">Turn</button></div>';

function drawPanel() {
  const html = panelHtml(), el = $('panel');
  if (el.dataset.html === html) return;            // rebuilding only on change keeps taps reliable
  const top = el.scrollTop; el.dataset.html = html; el.innerHTML = html; el.scrollTop = top; el.hidden = !html;
  document.body.classList.toggle('open', !!html); document.body.classList.toggle('ended', panel?.type === 'end');
}

function draw() {
  document.body.dataset.mode = mode; drawPanel(); score();
  if (mode === 'home') {
    $('bag').innerHTML = Object.keys(MATERIALS).filter(k => S.bag[k] || k === 'wood' || k === 'stone').map(k => `<span title="${MATERIALS[k]}">${img(k)}${S.bag[k] || 0}<span class="sr"> ${MATERIALS[k]}</span></span>`).join('');
    $('goal').textContent = home.placing ? `Tap a glowing tile to place the ${(ITEMS[home.placing.id].name).toLowerCase()}` : nextGoal()[0];
    $('goal').dataset.act = home.placing ? 'none' : 'goal';
    $('cancel').hidden = !home.placing; $('buildBtn').hidden = $('defendBtn').hidden = !!home.placing;
  } else if (battle) {
    $('coins').textContent = battle.coins;
    $('hp').style.width = battle.hp / battle.maxHp * 100 + '%'; $('hpText').textContent = `${Math.ceil(battle.hp)} / ${battle.maxHp}`;
    $('speed').textContent = speed + '×';
  }
}
let coinsShown = -1;
function score() { mode === 'home' ? playMusic('home') : playMusic(battle.phase === 'fight' ? battle.mapId : null, !!battle.boss && battle.phase === 'fight'); }
function drawWave() {       // every frame, cheap
  const b = battle.boss, k = b ? clamp(b.hp / b.max, 0, 1) : clamp(battle.time / (WAVE_SECONDS + 5), 0, 1);
  $('waveBar').style.width = k * 100 + '%'; $('wave').classList.toggle('boss', !!b);
  const label = b ? b.d.name : `${MAPS[battle.mapId].name}, wave ${battle.wave}`; if ($('waveText').textContent !== label) $('waveText').textContent = label;
  if (battle.coins !== coinsShown) { coinsShown = battle.coins; draw(); }
  $('tip').hidden = !!tutor || !!panel || battle.phase !== 'fight' || battle.pads.some(p => p.tower) || battle.coins < 30;
}
function toast(text) { $('toast').textContent = text; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => ($('toast').hidden = true), 3200); }

/* ---------- moving between home and battle ---------- */
function fight(mapId, wave) {
  battle?.dispose(); panel = null; mode = 'battle'; coinsShown = -1;
  battle = new Battle({ mapId, wave, comfort: comfort(), plans: plans(), firstWin: !S.best[mapId] && !owns('furnace'), practice: !!tutor }, {
    sound, change(what) { if (what === 'hurt') { $('hurt').classList.remove('on'); void $('hurt').offsetWidth; $('hurt').classList.add('on'); } if (what === 'boss') toast(`${ENEMIES[MAPS[mapId].boss].name} is coming!`); draw(); },
    select(hit) { panel = battle.phase !== 'fight' ? panel : hit?.pad ? { type: 'pad', pad: hit.pad } : hit?.hero ? { type: 'hero' } : null; if (panel) sound('tap'); draw(); },
    end(result) {
      if (!result.won) result.loot = { wood: 1 + Math.floor(battle.time / 30) }; else S.best[mapId] = Math.max(S.best[mapId], wave);
      give(result.loot); save(); panel = { type: 'end', result }; draw();
    },
  });
  draw(); if (!tutor) toast('Tap a plus sign to build. Tap a monster to aim at it.');
}
function goHome() { $('toast').hidden = true; battle?.dispose(); battle = null; mode = 'home'; panel = null; draw(); }

/* ---------- tutorial ---------- */
function useSave(s) { S = s; home.save = s; home.stopPlacing(); home.build(); home.refresh(); }
function learn() {
  if (S.taught || S.placed.length || S.best.meadow) shelved = S;       // someone replaying gets their own home back afterwards
  const { sound: a, music: b } = S; tutor = {}; useSave({ ...fresh(), sound: a, music: b }); goHome();
  tutor = new Tutor({ S: () => S, home, battle: () => battle, panel: () => panel, mode: () => mode, scene, draw, closePanel() { ACTS.close(); draw(); }, finish() {
    if (shelved) { const { sound: x, music: y } = S; useSave(shelved); Object.assign(S, { sound: x, music: y }); shelved = null; }
    S.taught = true; tutor = null; save(); panel = null; draw();
  } });
}

const ACTS = {
  none() { sound('no'); }, close() { panel = null; battle?.select(null); },
  build() { panel = { type: 'build' }; }, maps() { panel = { type: 'maps' }; },
  goal() { const a = nextGoal()[1]; if (a) { const [type, tab] = a.split(':'); panel = { type, tab }; } },
  tab(id) { panel.tab = id; }, menu() { panel = { type: 'menu' }; }, learn, coach() { tutor.next(); },
  craft(id) { craft(RECIPES.find(r => r.id === id)); },
  cancel() { home.stopPlacing(); },
  better() { const { p } = panel, u = ITEMS[p.id].upgrade; if (!has(u.cost)) return sound('no'); pay(u.cost); p.level = 2; home.refresh(); home.cheer(p.x, p.z); sound('win'); save(); },
  move() { const { p } = panel; panel = null; home.startPlacing(p); },
  turn() { const { p } = panel; p.turn = (p.turn + 1) % 4; home.refresh(); save(); },
  wave(id, d) { panel[id] = clamp(panel[id] + +d, 1, S.best[id] + 1); },
  fight(id) { fight(id, panel[id]); }, gohome: goHome, quit: goHome,
  again() { const won = panel.result.won; fight(battle.mapId, battle.wave + (won ? 1 : 0)); },
  tower(type) { if (battle.build(panel.pad, type)) ACTS.close(); }, uptower() { if (battle.upgrade(panel.pad)) battle.select({ pad: panel.pad }); },
  bow() { battle.upgradeBow(); }, heal() { battle.heal(); },
  speed() { speed = speed === 1 ? 2 : 1; }, pause() { panel = { type: 'pause' }; },
  sound() { S.sound = !S.sound; setSound(S.sound); save(); }, music() { S.music = !S.music; setMusic(S.music); save(); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  unlock(); if (tutor && !tutor.allowsButton(b)) return;
  if (b.getAttribute('aria-disabled')) { sound('no'); return; }
  const [act, ...args] = b.dataset.act.split(':'); if (!['craft', 'tower', 'none'].includes(act)) sound('tap');
  ACTS[act](...args); draw();
});

/* ---------- touch: tap to act, drag to look around, pinch to zoom ---------- */
const touches = new Map(); let moved = 0, spread = 0;
canvas.addEventListener('pointerdown', e => { unlock(); canvas.setPointerCapture?.(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 1) moved = 0; else moved = 99; spread = 0; });
canvas.addEventListener('pointermove', e => {
  const t = touches.get(e.pointerId); if (!t) return;
  const dx = e.clientX - t.x; moved += Math.abs(dx) + Math.abs(e.clientY - t.y); t.x = e.clientX; t.y = e.clientY;
  if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (spread) scene().pinch(d / spread); spread = d; }
  else if (moved > 10) scene().drag(dx);
});
const lift = e => { const t = touches.get(e.pointerId); touches.delete(e.pointerId); spread = 0; if (t && e.type === 'pointerup' && moved <= 10) { const r = canvas.getBoundingClientRect(); if (!tutor || tutor.allowsTap(e.clientX, e.clientY)) scene().tap(e.clientX - r.left, e.clientY - r.top, r.width, r.height); draw(); } };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', e => { e.preventDefault(); scene().pinch(e.deltaY < 0 ? 1.06 : 0.94); }, { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());

/* ---------- frame loop ---------- */
let width = 0, height = 0, sharp = 2, slowFrames = 0;
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (w === width && h === height) return;
  width = w; height = h; renderer.setPixelRatio(Math.min(devicePixelRatio, sharp)); renderer.setSize(w, h, false);
}
function step(dt) {
  if (S.smelt) { S.smelt.left -= dt; if (S.smelt.left <= 0) { const r = RECIPES.find(q => q.id === S.smelt.id); give(r.gives); S.smelt = null; sound('win'); toast('A steel bar is ready.'); save(); if (mode === 'home') draw(); } else if (mode === 'home') drawPanel(); }
  if (mode === 'home') home.update(dt, !!S.smelt);
  else if (panel?.type !== 'pause') {
    const slow = panel && battle.phase === 'fight' ? 0.2 : 1;       // time crawls while you choose what to build
    if (!tutor?.frozen) for (let i = 0; i < speed; i++) battle.update(dt * slow);
    drawWave();
  }
}
// On a phone that can't keep up, draw fewer pixels
function watchSpeed(ms) { slowFrames = ms > 26 && ms < 200 ? slowFrames + 1 : Math.max(0, slowFrames - 1); if (slowFrames > 60 && sharp > 1) { sharp -= 0.5; slowFrames = 0; width = 0; } }
document.addEventListener('visibilitychange', () => { if (document.hidden) rest(); else unlock(); if (document.hidden && !tutor && battle?.phase === 'fight') { panel = { type: 'pause' }; draw(); } });
function cover() { const p = $('panel'); return p.hidden || p.offsetWidth < width * 0.8 ? 0 : p.offsetHeight / height; }
function render() { resize(); const s = scene(); s.view(width / height, cover()); renderer.render(s.scene, s.camera); if (tutor) tutor.update(); }
let before = performance.now();
function frame(now) { requestAnimationFrame(frame); if (window.game.hold) return; const dt = Math.min(0.05, (now - before) / 1000); watchSpeed(now - before); before = now; step(dt); render(); }
window.game = { hold: false, step, render, fight, get S() { return S; }, get battle() { return battle; }, get tutor() { return tutor; }, learn, home, draw, open(p) { panel = p; draw(); }, renderer };
if (S.taught) draw(); else learn();
$('coachFace').src = icons.hero; $('loading').remove(); requestAnimationFrame(frame);
