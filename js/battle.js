// One wave on one hill. update() holds all the rules and needs no rendering, so tests can fast-forward it.
import * as THREE from 'three';
import { LANDS, MONSTERS, TOWERS, ITEMS, HERO, landFor, waveSeconds, waveHealth } from './data.js';
import { clamp, lerp, turnTo, Sparks, Rings, Numbers } from './kit.js';
import { make, has, toyMaterial, toy } from './models.js';
import { buildLand } from './land.js';

const v = new THREE.Vector3(), FIRE = [0xff6a14, 0xffb01f, 0xffe27a], ICE = [0xe8fdff, 0x8fe6ff, 0x4ab8ff];

// A tower's numbers after the upgrade steps it has taken.
export function statsOf(type, path, level) {
  const d = TOWERS[type], s = { count: 1, ...d };
  for (const step of level > 1 ? d.paths[path].steps.slice(0, level - 1) : []) for (const [k, x] of Object.entries(step)) {
    if (k === 'name' || k === 'cost' || k === 'note') continue;
    if (typeof x === 'string') s[k] = (s[k] || 0) * +x.slice(1); else if (typeof x === 'number') s[k] = (s[k] || 0) + x; else s[k] = x;
  }
  return s;
}

const paints = [];      // one material per monster on screen, reused, so each can flash or change colour alone
const takePaint = () => paints.pop() || toyMaterial();
const givePaint = m => { m.userData.hit.value = 0; m.userData.tint.value.w = 0; paints.push(m); };

export class Battle {
  // on: { sound(name), change(what), select(what), end(result) }
  constructor({ wave, towers, items, perks = {}, practice = false, show = false }, on, renderer) {
    Object.assign(this, { wave, towers, practice, on, show });
    this.landId = landFor(Math.max(1, wave)); this.map = LANDS[this.landId]; this.land = buildLand(this.landId, renderer); this.scene = this.land.scene;
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.5, 400); this.orbit = 0; this.zoom = 1; this.slide = 0; this.chosen = null; this.shake = 0;
    this.perks = { arrows: 0, armour: 0, pack: 0, ...perks };
    this.time = 0; this.coins = 0; this.kills = 0; this.bow = 0; this.maxHp = this.hp = HERO.hp + this.perks.armour * 15; this.phase = show ? 'show' : 'fight'; this.length = practice ? 60 : waveSeconds(wave);
    this.enemies = []; this.dying = []; this.shots = []; this.traps = []; this.bolts = []; this.later = [];
    this.items = items.map(id => ({ id, wait: 0, full: ITEMS[id].wait * 0.94 ** this.perks.pack })); this.aiming = null;
    this.sparks = new Sparks(this.scene); this.rings = new Rings(this.scene); this.numbers = new Numbers(this.scene);
    this.hero = make('hero'); this.hero.scale.setScalar(1.75); this.hero.position.set(0, this.land.height(0, 0) + 0.24, 0); this.hero.rotation.y = Math.PI; this.heroCool = 0; this.scene.add(this.hero);
    this.pads = this.map.pads.map(([x, z], i) => { const m = make('pad'); m.position.set(x, this.land.height(x, z) + 0.06, z); m.visible = !show; this.scene.add(m); return { i, x, z, y: m.position.y + 0.04, tower: null }; });
    this.plusMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, fog: false, toneMapped: false });
    for (const p of this.pads) { const g = p.plus = new THREE.Group(), arm = (w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.plusMat); g.add(arm(0.95, 0.26), arm(0.26, 0.95)); g.renderOrder = 3; g.visible = false; this.scene.add(g); }
    const flat = (r0, colour, op) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: op, depthTest: false, toneMapped: false, fog: false })); m.visible = false; m.renderOrder = 3; this.scene.add(m); return m; };
    this.reach = flat(0.975, 0xffffff, 0.9); this.reachFill = flat(0, 0xffffff, 0.12); this.mark = flat(0.8, 0xff4d6a, 1);
    if (show) this.stage(); else this.schedule = this.plan();
  }

  stage() {     // the menu backdrop: you, your newest tower and this land's boss
    const put = (g, x, z, turn, size) => { g.position.set(x, this.land.height(x, z) - 0.05, z); g.rotation.y = turn; g.scale.setScalar(size); this.scene.add(g); return g; };
    this.guest = put(make(this.map.boss), 3.3, 4.6, Math.PI - 0.3, MONSTERS[this.map.boss].size * 1.1);
    put(this.model(this.towers.filter(id => TOWERS[id]).at(-1), 0, 1), -2.25, -2.6, Math.PI + 0.35, 1.05);
  }

  // Monsters come thicker and tougher as the wave goes on, then the boss walks out.
  plan() {
    if (this.practice) return [0.4, 1.6, 2.8, 4, 5.2, 6.4].map(t => ({ t, type: 'slime', hp: 0.7, along: 22, plain: true }));
    const list = [], T = this.length, grow = waveHealth(this.wave), early = this.wave < 4 ? 1.15 : 1;
    for (let t = 0.8; t < T;) {
      const k = t / T, open = this.map.cast.filter(c => c[1] <= k); let r = Math.random() * open.reduce((s, c) => s + c[2], 0), pick = open[0];
      for (const c of open) { r -= c[2]; if (r <= 0) { pick = c; break; } }
      const pack = ['slime', 'toad', 'imp'].includes(pick[0]) && k > 0.2 && Math.random() < 0.4 ? 3 : 1;      // small ones sometimes rush in a pack
      for (let i = 0; i < pack; i++) list.push({ t: t + i * 0.35, type: pick[0], hp: (1 + k * 1.3) * (1 + (grow - 1) * (0.25 + k)) });
      t += lerp(2.9, 1, Math.min(1, k * 1.15)) * early * (0.75 + Math.random() * 0.5) * (pack > 1 ? 1.7 : 1);
    }
    list.push({ t: T + 3, type: this.map.boss, hp: grow * (this.wave === 1 ? 0.8 : 1) });
    for (let i = 0; i < 9; i++) list.push({ t: T + 7 + i * 3, type: this.map.cast[0][0], hp: 1.8 * grow });
    return list.sort((a, b) => a.t - b.t);
  }

  spawn({ type, hp, along = this.map.start, lane, plain }) {
    const d = MONSTERS[type], g = make(d.model || type, takePaint()); g.scale.setScalar(d.size); this.scene.add(g); lane ||= this.land.lanes[Math.floor(Math.random() * this.land.lanes.length)];
    const e = { type, d, g, paint: g.children[0].material, lane, along, hp: d.hp * hp, max: d.hp * hp, grow: hp, side: d.boss ? 0 : (Math.random() - 0.5) * 1.5, slow: 0, slowFor: 0, stun: 0, burn: 0, burnFor: 0, poison: 0, poisonFor: 0, melt: 0, cool: 0.6, power: 5, phase: Math.random() * 6, flash: 0, squash: 0, plain };
    if (!d.boss) {
      const bar = (c, o) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: c, depthTest: false, fog: false, toneMapped: false })); s.center.set(0, 0.5); s.visible = false; s.renderOrder = o; this.scene.add(s); return s; };
      e.bars = [bar(0x1d2440, 7), bar(0xff4d5e, 8)];
    } else { this.boss = e; this.shake = 0.5; this.on.sound('boss'); this.on.change('boss'); }
    this.enemies.push(e); this.place(e, 1);
    if (along === this.map.start) this.sparks.burst(e.x, e.y + 1, e.z, [0xc77aff, 0xff9df5], d.boss ? 26 : 7, 3, 0.5, 0.6, { glow: 1, gravity: 0 });
    return e;
  }

  place(e, k = 0.14) {
    const n = e.lane.pts.length - 1, f = clamp(e.along / e.lane.length, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), a = e.lane.pts[i], b = e.lane.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    e.x = lerp(a.x, b.x, f - i) - (dz / l) * e.side; e.z = lerp(a.z, b.z, f - i) + (dx / l) * e.side; e.y = this.land.height(e.x, e.z); e.g.position.set(e.x, e.y, e.z); e.g.rotation.y = turnTo(e.g.rotation.y, Math.atan2(dx, dz), k);
  }

  /* ---------- building ---------- */
  spend(n) { if (this.coins < n || this.phase !== 'fight') { this.on.sound('no'); return false; } this.coins -= n; this.on.sound('build'); return true; }
  model(type, path, level) {
    const g = make(type), L = g.limbs, two = TOWERS[type].paths.length > 1;
    L.lv2.visible = level > 1; L.lv3.visible = level > 2; L.lv4.visible = level > 3;
    if (L.brA) { L.brA.visible = two && level > 1 && path === 0; L.brB.visible = two && level > 1 && path === 1; if (L.pipe) L.pipe.visible = !L.brA.visible; if (L.bolt) L.bolt.visible = level < 2; }
    // Turning parts share one pivot
    const h = g.head = new THREE.Group(); if (L.head) { h.position.copy(L.head.position); const lift = L.head.position; for (const k of ['head', 'arm', 'pipe', 'bolt', 'brA', 'brB']) if (L[k]) { L[k].position.sub(lift); h.add(L[k]); } g.add(h); }
    if (L.arm) { g.arm = new THREE.Group(); g.arm.position.copy(L.arm.position); for (const k of ['arm', 'brA', 'brB']) { L[k].position.set(0, 0, 0); g.arm.add(L[k]); } h.add(g.arm); }
    g.top = { archer: 2.3, tribesman: 1.95, catapult: 2.4, ballista: 1.6, brazier: 2, frost: 2, drum: 1.6, storm: 2.6 }[type];
    return g;
  }
  build(pad, type) {
    if (pad.tower || !this.towers.includes(type) || !this.spend(TOWERS[type].cost)) return false;
    pad.tower = { type, path: 0, level: 1, cool: 0.2, stun: 0 }; this.raise(pad); this.on.change('built'); return true;
  }
  upgrade(pad, path = pad.tower?.path) {
    const t = pad.tower, step = t && TOWERS[t.type].paths[t.level > 1 ? t.path : path]?.steps[t.level - 1];
    if (!step || !this.spend(step.cost)) return false;
    if (t.level === 1) t.path = path; t.level++; this.raise(pad); this.on.change('built'); return true;
  }
  raise(pad) {
    const t = pad.tower, turn = t.g ? t.g.head.rotation.y : Math.PI; if (t.g) this.scene.remove(t.g);
    t.s = statsOf(t.type, t.path, t.level); t.g = this.model(t.type, t.path, t.level); t.g.position.set(pad.x, pad.y, pad.z); t.g.head.rotation.y = turn; t.pop = 0; this.scene.add(t.g);
    this.rings.add(pad.x, pad.y, pad.z, 2.6, 0xffe27a, 0.6); this.sparks.burst(pad.x, pad.y + 0.5, pad.z, [0xffffff, 0xffe27a], 16, 4, 0.34, 0.7, { glow: 0.6 }); this.sparks.burst(pad.x, pad.y + 0.1, pad.z, 0xf3ead8, 9, 3, 0.8, 0.7, { gravity: 0, grow: 1, alpha: 0.6, drag: 3 });
  }
  upgradeBow() { const c = HERO.bow[this.bow]; if (!c || !this.spend(c)) return false; this.bow++; this.cheer(0xffe27a); return true; }
  heal() { if (this.hp >= this.maxHp || !this.spend(HERO.healCost)) return false; this.hp = Math.min(this.maxHp, this.hp + HERO.heal); this.cheer(0x7dff9a); return true; }
  cheer(c) { const p = this.hero.position; this.rings.add(0, p.y, 0, 2.4, c, 0.6); this.sparks.burst(0, p.y + 1, 0, [c, 0xffffff], 16, 3.5, 0.34, 0.7, { glow: 1 }); this.on.change(); }

  /* ---------- hurting things ---------- */
  target(x, z, range) { let best = null, left = 1e9; for (const e of this.enemies) { const r = e.lane.length - e.along; if (r < left && (e.x - x) ** 2 + (e.z - z) ** 2 < range * range) { best = e; left = r; } } return best; }
  near(x, z, r) { return this.enemies.filter(e => Math.hypot(e.x - x, e.z - z) < r + (e.d.boss ? 0.8 : 0)); }
  hurt(e, n, o = {}) {
    if (e.hp <= 0) return;
    if (!o.dot && e.d.armour) n = Math.max(n * 0.25, n - e.d.armour); if (e.melt && e.burnFor > 0) n *= 1 + e.melt; if (o.boss && e.d.boss) n *= o.boss;
    e.hp -= n; if (o.execute && !e.d.boss && e.hp < e.max * o.execute) e.hp = 0;
    if (!o.dot) { e.flash = 0.09; e.squash = 1; if (n >= 1) this.numbers.add(e.x, e.y + 2.1 * e.d.size, e.z, String(Math.round(n)), n > 40 ? '#ffd23d' : '#ffffff', n > 40 ? 0.95 : 0.62); }
    if (o.stun) e.stun = Math.max(e.stun, o.stun * (e.d.boss ? 0.35 : 1)); if (o.poison) { e.poison = Math.max(e.poison, o.poison); e.poisonFor = 5; e.spread = o.spread; }
    if (e.hp > 0) return;
    this.enemies.splice(this.enemies.indexOf(e), 1); this.dying.push(e); e.dead = 0; e.bars?.forEach(b => this.scene.remove(b)); if (this.focus === e) this.focus = null;
    this.kills++; this.coins += e.d.coins; const top = e.y + e.d.size;
    if (e.d.coins) { this.numbers.add(e.x, top + 1.4, e.z, '+' + e.d.coins, '#ffd23d', 0.85); const home = { x: 0, y: this.hero.position.y + 1.6, z: 0 }; for (let i = 0; i < Math.min(7, 2 + e.d.coins / 4); i++) this.sparks.add(e.x, top, e.z, (Math.random() - 0.5) * 5, 5 + Math.random() * 3, (Math.random() - 0.5) * 5, 0xffc23d, 0.42, 1, { home, gravity: 12 }); }
    this.sparks.burst(e.x, top, e.z, { slime: 0x6bf08a, slimelet: 0x6bf08a, imp: FIRE, golem: 0x9a8fa8 }[e.type] || [0xffffff, 0xe9dcff], 9, 3.4, 0.5, 0.55, { grow: 0.6, gravity: 3, drag: 2, alpha: 0.9 });
    if (e.poisonFor > 0 && e.spread) for (const q of this.near(e.x, e.z, 3)) { q.poison = Math.max(q.poison, e.poison); q.poisonFor = 5; q.spread = true; }
    if (e.d.split && !e.plain) for (const s of [-1, 1]) { const q = this.spawn({ type: e.d.split, hp: e.grow, along: Math.max(0.1, e.along - 0.3), lane: e.lane }); q.side = clamp(e.side + s * 0.6, -1, 1); }
    this.on.sound(e.d.boss ? 'win' : 'coin'); this.on.change(); if (e.d.boss) this.win(e);
  }

  win(boss) {
    this.phase = 'won'; this.shake = 0.9; this.endIn = 3.2; this.loot = this.rollLoot(); this.drops = [];
    this.rings.add(boss.x, boss.y, boss.z, 9, 0xffe27a, 0.9); this.sparks.burst(boss.x, boss.y + 2, boss.z, [0xffe27a, 0xffffff, 0xff9d3a], 46, 8, 0.6, 1.2, { glow: 1 });
    for (const [id, n] of Object.entries(this.loot)) for (let i = 0; i < Math.min(n, 4); i++) { const m = make(id), a = Math.random() * 6.283, r = 1 + Math.random() * 2.6; m.scale.setScalar(0.01); this.scene.add(m); this.drops.push({ m, x: boss.x, z: boss.z, vx: Math.cos(a) * r, vz: Math.sin(a) * r, y: boss.y + 2, vy: 8 + Math.random() * 4 }); }
    for (const e of [...this.enemies]) { e.plain = true; this.hurt(e, 1e9, { dot: true }); }
  }
  rollLoot() {
    const table = Object.entries(this.map.loot), out = {}; if (this.practice) return { wood: 5, stone: 4 };
    for (let k = 0; k < 3; k++) { let r = Math.random() * table.reduce((s, [, l]) => s + l[2], 0), i = 0; while (i < table.length - 1 && (r -= table[i][1][2]) > 0) i++; const [[id, [lo, hi]]] = table.splice(i, 1); out[id] = Math.round((lo + Math.random() * (hi - lo)) * (1 + (this.wave - 1) * 0.08)); }
    return out;
  }
  lose() { this.phase = 'lost'; this.endIn = 2; this.on.sound('lose'); }

  /* ---------- items ---------- */
  useItem(id, x, z) {
    const it = this.items.find(q => q.id === id), d = ITEMS[id]; if (!it || it.wait > 0 || this.phase !== 'fight') return false;
    if (id === 'trap') { let best = null, dist = 1e9; for (const l of this.land.lanes) for (const p of l.pts) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < dist && Math.hypot(p.x, p.z) > 3.5) { dist = q; best = p; } } x = best.x; z = best.z; }
    it.wait = it.full; this.aiming = null; const y = this.land.height(x, z), power = 1 + (this.wave - 1) * 0.16;
    if (id === 'volley') {
      this.rings.add(x, y, z, d.radius, 0xffe27a, 1, 1); this.on.sound('volley');
      for (let i = 0; i < 26; i++) this.later.push({ in: 0.25 + i * 0.045, go: () => { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * d.radius, tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r, m = make('arrow'); m.scale.setScalar(1.9); m.rotation.x = Math.PI / 2; this.scene.add(m); const ty = this.land.height(tx, tz); m.position.set(tx, ty + 12, tz); this.falling ||= []; this.falling.push({ m, ty, x: tx, z: tz }); } });
      for (let i = 0; i < 3; i++) this.later.push({ in: 0.65 + i * 0.42, go: () => this.near(x, z, d.radius).forEach(e => this.hurt(e, d.damage * power)) });
    } else if (id === 'flask') {
      this.on.sound('freeze'); this.rings.add(x, y, z, d.radius, 0x8fe6ff, 0.8); this.sparks.burst(x, y + 0.5, z, ICE, 40, 6, 0.55, 0.9, { glow: 0.7, drag: 2 }); this.near(x, z, d.radius).forEach(e => { e.stun = Math.max(e.stun, d.freeze * (e.d.boss ? 0.5 : 1)); e.iced = e.stun; });
    } else if (id === 'trap') { const m = make('trap'); m.position.set(x, y + 0.02, z); m.scale.setScalar(1.35); this.scene.add(m); this.traps.push({ m, x, z, y, left: d.uses, hit: new Set(), damage: d.damage * power }); this.on.sound('build'); this.rings.add(x, y, z, 2, 0xffffff);
    } else if (id === 'bomb') { const m = make('bomb'); this.scene.add(m); this.bombs ||= []; this.bombs.push({ m, x, y, z, t: 0, damage: d.damage * power, r: d.radius }); this.on.sound('throw'); }
    this.on.change('item'); return true;
  }
  blast(x, y, z, r, damage, o) {
    this.rings.add(x, y, z, r, 0xffd08a, 0.5); this.sparks.burst(x, y + 0.4, z, FIRE, 12 + r * 3, 3 + r, 0.7, 0.5, { glow: 1, drag: 2 }); this.sparks.burst(x, y + 0.3, z, [0xd9cfc4, 0xb5a99c], 7 + r * 2, 2 + r * 0.7, 1, 0.8, { gravity: -0.6, grow: 1.4, alpha: 0.55, drag: 3 });
    for (const e of this.near(x, z, r)) this.hurt(e, damage, o);
  }

  /* ---------- every frame ---------- */
  update(dt) {
    this.time += dt; this.land.animate(this.time); const h = this.hero, l = h.limbs;
    if (this.phase === 'fight') {
      while (this.schedule.length && this.schedule[0].t <= this.time) this.spawn(this.schedule.shift());
      for (const it of this.items) if (it.wait > 0 && (it.wait -= dt) <= 0) { it.wait = 0; this.on.change('ready'); }
      this.updateTowers(dt); this.updateHero(dt);
    } else if (this.phase === 'show') { this.breathe(h, this.time); if (this.guest) { this.breathe(this.guest, this.time + 1); if (this.guest.limbs.armR) this.guest.limbs.armR.rotation.x = -0.5 - Math.sin(this.time * 1.4) * 0.35; } }
    else {
      this.endIn -= dt; if (this.endIn <= 0 && !this.ended) { this.ended = true; this.on.end({ won: this.phase === 'won', loot: this.loot || {}, kills: this.kills }); }
      if (this.phase === 'won') { h.position.y = this.land.height(0, 0) + 0.24 + Math.abs(Math.sin(this.time * 7)) * 0.5; l.armL.rotation.x = l.armR.rotation.x = -2.7; h.rotation.y = turnTo(h.rotation.y, Math.PI, 0.1); } else { h.rotation.x = lerp(h.rotation.x, -1.45, 0.12); }
    }
    for (const q of [...this.later]) if ((q.in -= dt) <= 0) { this.later.splice(this.later.indexOf(q), 1); q.go(); }
    this.updateEnemies(dt); this.updateShots(dt); this.updateProps(dt); this.sparks.update(dt); this.rings.update(dt); this.numbers.update(dt); this.shake = Math.max(0, this.shake - dt);
  }
  breathe(g, t) { const l = g.limbs, s = Math.sin(t * 2.2); if (l.head) { l.head.rotation.z = Math.sin(t * 1.1) * 0.05; l.head.position.y = l.head.userData.y ??= l.head.position.y; l.head.position.y += s * 0.012; l.armL.rotation.z = -0.06 - s * 0.03; l.armR.rotation.z = 0.06 + s * 0.03; } l.body.scale.set(1 - s * 0.008, 1 + s * 0.014, 1 - s * 0.008); }

  updateHero(dt) {
    this.heroCool -= dt; let e = this.focus; if (!e || Math.hypot(e.x, e.z) > HERO.range + 6) e = this.target(0, 0, HERO.range); const h = this.hero, l = h.limbs; this.breathe(h, this.time);
    if (!e) { l.armL.rotation.x *= 0.9; l.armR.rotation.x *= 0.9; return; }
    const a = Math.atan2(e.x, e.z); h.rotation.y = turnTo(h.rotation.y, a, Math.min(1, dt * 12)); const draw = clamp(this.heroCool / HERO.every, 0, 1); l.armL.rotation.x = -1.45; l.armR.rotation.x = -1.45 + draw * 0.7; l.body.rotation.x = draw * 0.08;
    if (this.heroCool <= 0) { this.heroCool = HERO.every; const p = h.position; this.shoot({ shot: 'arrow', big: 1.5 }, { x: Math.sin(a) * 1.1, y: p.y + 1.9, z: Math.cos(a) * 1.1 }, e, HERO.damage * HERO.bowGrowth ** this.bow * (1 + this.perks.arrows * 0.15)); this.on.sound('shoot'); }
  }
  help(p) { let boost = 0, might = 0; for (const q of this.pads) if (q !== p && q.tower?.type === 'drum' && Math.hypot(q.x - p.x, q.z - p.z) < q.tower.s.range) { boost = Math.max(boost, q.tower.s.boost); might = Math.max(might, q.tower.s.might || 0); } return { boost, might }; }

  updateTowers(dt) {
    for (const p of this.pads) {
      const t = p.tower; if (!t) continue; const { s, g } = t, top = p.y + g.top;
      t.pop = Math.min(1, t.pop + dt * 3.2); const pop = 1 + Math.sin(t.pop * Math.PI) * 0.16 * (1 - t.pop * 0.3); g.scale.set(2 - pop, pop, 2 - pop).multiplyScalar(1 + (t.level - 1) * 0.05);
      if (t.stun > 0) { t.stun -= dt; if (Math.random() < dt * 9) this.sparks.add(p.x + (Math.random() - 0.5), top + 0.6, p.z, 0, 0.6, 0, 0xffe27a, 0.35, 0.5, { gravity: 0, glow: 0.6 }); continue; }
      const { boost, might } = this.help(p), power = 1 + might; t.cool -= dt * (1 + boost); t.kick = Math.max(0, (t.kick || 0) - dt * 5);
      if (s.aura) {
        if (t.type === 'frost') { g.head.rotation.y += dt * 1.2; g.head.position.y = 1.9 + Math.sin(this.time * 2) * 0.1; }
        if (t.type === 'brazier') { g.head.scale.set(1 + Math.sin(this.time * 13) * 0.05, 1 + Math.sin(this.time * 9) * 0.12, 1 + Math.cos(this.time * 11) * 0.05); if (Math.random() < dt * 16) this.sparks.add(p.x + (Math.random() - 0.5) * 0.8, top, p.z + (Math.random() - 0.5) * 0.8, 0, 2, 0, FIRE[Math.floor(Math.random() * 3)], 0.4, 0.8, { gravity: -1, glow: 1 }); }
        if (t.type === 'drum') g.head.scale.setScalar(1 + t.kick * 0.12);
        if (t.cool > 0) continue; t.cool = s.every; const near = t.type === 'drum' ? [] : this.near(p.x, p.z, s.range);
        if (t.type === 'drum') { t.kick = 1; this.rings.add(p.x, p.y, p.z, s.range, 0xff8fb0, 0.8, 0); }
        else if (t.type === 'brazier') { if (near.length) this.rings.add(p.x, p.y, p.z, s.range, 0xff8a2b, 0.7, 0.3); for (const e of near) { e.burn = Math.max(e.burnFor > 0 ? e.burn : 0, s.damage * power); e.burnFor = s.burn; if (s.melt) e.melt = s.melt; } }
        else if (near.length) {
          t.n = (t.n || 0) + 1; this.rings.add(p.x, p.y, p.z, s.range, 0x8fe6ff, 0.8, 0.25); const solid = s.freeze && t.n % 7 === 0; if (solid) { this.on.sound('freeze'); this.sparks.burst(p.x, top, p.z, ICE, 24, 6, 0.5, 0.7, { glow: 0.7 }); }
          for (const e of near) { e.slow = Math.max(e.slow, s.slow); e.slowFor = s.every + 0.15; this.hurt(e, s.damage * s.every * power, { dot: true }); if (solid) { e.stun = Math.max(e.stun, e.d.boss ? 0.5 : s.freeze); e.iced = e.stun; } }
        }
        continue;
      }
      if (g.arm) g.arm.rotation.x = lerp(g.arm.rotation.x, 0.5, Math.min(1, dt * 3)); if (t.type === 'storm') { const k = 1 + Math.sin(this.time * 6) * 0.07 + t.kick * 0.4; g.head.scale.setScalar(k); if (Math.random() < dt * 5) this.sparks.add(p.x, top, p.z, (Math.random() - 0.5) * 3, 1, (Math.random() - 0.5) * 3, 0xaef4ff, 0.3, 0.35, { glow: 1, gravity: 0 }); }
      const e = this.target(p.x, p.z, s.range); if (!e) continue; const a = Math.atan2(e.x - p.x, e.z - p.z);
      if (t.type !== 'storm') { g.head.rotation.y = turnTo(g.head.rotation.y, a, Math.min(1, dt * 10)); if (!g.arm) { g.head.position.x = -Math.sin(a) * t.kick * 0.12; g.head.position.z = -Math.cos(a) * t.kick * 0.12; } }
      if (t.cool > 0) continue; t.cool = s.every; t.kick = 1; const from = { x: p.x + Math.sin(a) * 0.8, y: top, z: p.z + Math.cos(a) * 0.8 };
      if (t.type === 'storm') { this.zap(p, top, e, s, power); continue; }
      if (g.arm) g.arm.rotation.x = -0.95; this.on.sound(t.type === 'tribesman' ? 'puff' : s.lob || s.big ? 'throw' : 'shoot'); if (t.type === 'tribesman') this.sparks.burst(from.x, from.y, from.z, s.poison ? 0x9dff5a : 0xffffff, 4, 1.2, 0.3, 0.3, { gravity: 0, grow: 1, alpha: 0.6 });
      const many = s.count > 1 ? this.enemies.filter(q => q !== e && Math.hypot(q.x - p.x, q.z - p.z) < s.range).sort((m, n) => n.along - m.along) : [];
      for (let i = 0; i < s.count; i++) { const go = () => this.shoot(s, from, i && many[i - 1]?.hp > 0 ? many[i - 1] : e, s.damage * power, s.lob && i ? { off: [(Math.random() - 0.5) * 3.4, (Math.random() - 0.5) * 3.4] } : {}); i ? this.later.push({ in: i * 0.09, go }) : go(); }
    }
  }
  shoot(s, from, e, damage, o = {}) {
    if (!e || (e.hp <= 0 && !s.lob)) return; const m = make(s.shot, toy); m.position.set(from.x, from.y, from.z); m.scale.setScalar(s.big || (s.shot === 'dart' ? 1.7 : s.shot === 'boulder' ? (s.count > 1 ? 0.75 : 1) * (s.splash > 3 ? 1.6 : 1.15) : 1.5)); this.scene.add(m);
    const to = new THREE.Vector3(e.x + (o.off?.[0] || 0), e.y + (s.lob ? 0.2 : 0.9 * e.d.size), e.z + (o.off?.[1] || 0)), dist = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    this.shots.push({ s, m, from: { ...from }, e, to, off: o.off, t: 0, flight: Math.max(0.1, dist / (s.lob ? 15 : 30)), damage });
  }
  zap(p, top, first, s, power) {
    const struck = new Set(); let e = first, at = new THREE.Vector3(p.x, top, p.z); this.on.sound('zap');
    for (let i = 0; e && i < s.chain; i++) {
      const to = new THREE.Vector3(e.x, e.y + 0.9 * e.d.size, e.z), pts = []; for (let k = 0; k <= 6; k++) pts.push(at.clone().lerp(to, k / 6).add(v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(k % 6 ? 0.8 : 0)));
      for (const [r, c, op] of [[s.stun || s.chain < 3 ? 0.13 : 0.07, 0xffffff, 1], [0.24, 0x6fd8ff, 0.4]]) { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.01), 12, r, 4), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, fog: false, toneMapped: false, depthWrite: false })); this.scene.add(m); this.bolts.push({ m, life: 0.18, op }); }
      this.sparks.burst(to.x, to.y, to.z, [0xffffff, 0x8fe6ff], 7, 4, 0.4, 0.3, { glow: 1 }); struck.add(e); at = to; const hit = e; e = null; let near = 5.5;
      for (const q of this.enemies) if (!struck.has(q)) { const d = Math.hypot(q.x - hit.x, q.z - hit.z); if (d < near) { near = d; e = q; } }
      this.hurt(hit, s.damage * power * 0.88 ** i, { stun: s.stun });
    }
  }

  stomp(e) {
    this.shake = 0.6; this.on.sound('thud'); this.rings.add(e.x, e.y, e.z, 8, 0xffffff, 0.8); this.sparks.burst(e.x, e.y + 0.2, e.z, 0xe8ddd0, 26, 7, 1.1, 0.9, { gravity: 0, grow: 1, alpha: 0.6, drag: 3 });
    for (const p of this.pads) if (p.tower && Math.hypot(p.x - e.x, p.z - e.z) < 8) p.tower.stun = 2.4;
  }
  updateEnemies(dt) {
    const cam = v.set(1, 0, 0).applyQuaternion(this.camera.quaternion), cx = cam.x, cz = cam.z;
    for (const e of [...this.enemies]) {
      if (e.burnFor > 0) { e.burnFor -= dt; this.hurt(e, e.burn * dt, { dot: true }); if (Math.random() < dt * 9) this.sparks.add(e.x + (Math.random() - 0.5) * 0.7, e.y + e.d.size, e.z + (Math.random() - 0.5) * 0.5, 0, 2, 0, FIRE[Math.floor(Math.random() * 3)], 0.5, 0.5, { gravity: -1, glow: 1 }); }
      if (e.hp > 0 && e.poisonFor > 0) { e.poisonFor -= dt; this.hurt(e, e.poison * dt, { dot: true }); if (Math.random() < dt * 6) this.sparks.add(e.x + (Math.random() - 0.5) * 0.7, e.y + e.d.size * 1.4, e.z, 0, 0.9, 0, 0x8dff4a, 0.32, 0.7, { gravity: -0.4 }); }
      if (e.hp <= 0) continue;
      if ((e.slowFor -= dt) <= 0) e.slow = 0; e.stun = Math.max(0, e.stun - dt); if (e.iced) e.iced = Math.max(0, e.iced - dt);
      const d = e.d, l = e.g.limbs, tint = e.paint.userData.tint.value, stop = e.lane.length - (d.boss ? 0.4 : 0), speed = e.stun > 0 ? 0 : d.speed * (1 - Math.min(0.75, e.slow) * (d.boss ? 0.5 : 1));
      if (e.iced > 0) tint.set(0.55, 0.88, 1, 0.75); else if (e.poisonFor > 0) tint.set(0.35, 0.95, 0.15, 0.45); else if (e.slow) tint.set(0.45, 0.75, 1, 0.4); else tint.w = Math.max(0, tint.w - dt * 4);
      if (d.boss && this.phase === 'fight' && e.stun <= 0 && !this.practice && (e.power -= dt) <= 0) {
        e.power = 9; const both = d.power === 'both'; e.turn = !e.turn; if (d.power === 'stomp' || (both && e.turn)) { e.leap = 1; this.later.push({ in: 0.42, go: () => e.hp > 0 && this.stomp(e) }); }
        else { this.on.sound('horn'); this.rings.add(e.x, e.y, e.z, 4, 0xc77aff, 0.8); for (let i = 0; i < 3; i++) this.later.push({ in: 0.3 + i * 0.3, go: () => e.hp > 0 && this.spawn({ type: d.calls, hp: e.grow * 1.2, along: Math.max(this.map.start, e.along - 1 - i), lane: e.lane }) }); }
      }
      if (d.heals && e.stun <= 0 && (e.power -= dt) <= 0) { e.power = 3; const hurt = this.near(e.x, e.z, 5).filter(q => q.hp < q.max); if (hurt.length) { this.rings.add(e.x, e.y, e.z, 5, 0x6dffb0, 0.7, 0.3); hurt.forEach(q => { q.hp = Math.min(q.max, q.hp + q.max * d.heals * (q.d.boss ? 0.2 : 1)); this.sparks.burst(q.x, q.y + q.d.size, q.z, 0x7dffb8, 5, 1.6, 0.35, 0.6, { glow: 1, gravity: -1 }); }); } }
      if (e.along < stop) { e.along = Math.min(stop, e.along + speed * dt); e.phase += dt * speed * 3.1 / d.size ** 0.7; this.walk(e.g, e.phase, d.size); this.place(e); e.g.position.y += e.bob || 0; }
      else if (this.phase === 'fight' && e.stun <= 0) {
        e.cool -= dt; if (l.armR) { const k = clamp(1.15 - e.cool, 0, 1); l.armR.rotation.x = -2.4 * Math.sin(k * Math.PI * 0.55) + (k > 0.9 ? 1.4 : 0); } else l.body.position.z = Math.max(0, Math.sin(e.cool * 5)) * 0.4;
        if (e.cool <= 0) { e.cool = 1.15; this.hp -= d.hit * (1 + (this.wave - 1) * 0.07); if (this.practice) this.hp = Math.max(20, this.hp); this.shake = Math.max(this.shake, d.boss ? 0.5 : 0.2); this.on.sound('hit'); this.sparks.burst(0, this.hero.position.y + 1.2, 0, 0xff4d5e, 8, 3, 0.35, 0.4); if (this.hp <= 0) { this.hp = 0; this.lose(); } this.on.change('hurt'); }
      }
      if (e.leap > 0) { e.leap = Math.max(0, e.leap - dt * 2.2); e.g.position.y += Math.sin(e.leap * Math.PI) * 1.6; }
      e.flash -= dt; e.paint.userData.hit.value = e.flash > 0 ? 0.85 : 0; e.squash = Math.max(0, e.squash - dt * 7); const q = Math.sin(e.squash * Math.PI) * (d.boss ? 0.04 : 0.13); e.g.scale.set(d.size * (1 + q), d.size * (1 - q), d.size * (1 + q));
      if (e.bars) { const show = e.hp < e.max, W = 0.7 + d.size * 0.6, y = e.y + 2.25 * d.size + 0.2; e.bars.forEach((b, i) => { b.visible = show; if (show) { b.position.set(e.x - cx * W / 2 + (i ? cx * 0.04 : 0), y, e.z - cz * W / 2 + (i ? cz * 0.04 : 0)); b.scale.set(i ? (W - 0.08) * Math.max(0.01, e.hp / e.max) : W, i ? 0.12 : 0.2, 1); } }); }
    }
    for (const e of [...this.dying]) {
      e.dead += dt; const k = clamp(e.dead / (e.d.boss ? 1.4 : 0.42), 0, 1), s = e.d.size * (e.d.boss ? 1 - k ** 4 : 1 + 0.25 * Math.sin(k * 3) - k ** 3); e.paint.userData.hit.value = e.d.boss ? 0.4 + 0.4 * Math.sin(e.dead * 30) : 0.5 * (1 - k);
      e.g.scale.setScalar(Math.max(0.01, s)); e.g.rotation.y += dt * (e.d.boss ? 3 : 9); e.g.position.y = e.y + Math.sin(k * 2.6) * (e.d.boss ? 1.6 : 0.8); if (k >= 1) { this.scene.remove(e.g); givePaint(e.paint); this.dying.splice(this.dying.indexOf(e), 1); }
    }
  }
  walk(g, t, size) {
    const l = g.limbs, s = Math.sin(t); if (l.head) { l.legL.rotation.x = s * 0.8; l.legR.rotation.x = -s * 0.8; l.armL.rotation.x = -s * 0.6; l.armR.rotation.x = s * 0.45 - 0.15; const up = Math.abs(Math.cos(t)) * 0.06; for (const k of ['body', 'head', 'armL', 'armR']) { l[k].userData.y ??= l[k].position.y; l[k].position.y = l[k].userData.y + up; } l.body.rotation.set(0.1, s * 0.1, -s * 0.05); l.head.rotation.set(0.05, -s * 0.08, s * 0.07); l.armL.rotation.z = -0.12; l.armR.rotation.z = 0.12; }
    else { const h = Math.abs(Math.sin(t * 0.62)), sq = (1 - h) ** 3; l.body.position.y = (l.body.userData.y ??= l.body.position.y) + h * 0.55; l.body.scale.set(1 + sq * 0.22 - h * 0.07, 1 - sq * 0.3 + h * 0.12, 1 + sq * 0.22 - h * 0.07); if (l.legL) for (const k of ['legL', 'legR']) { l[k].userData.y ??= l[k].position.y; l[k].position.y = l[k].userData.y + h * 0.45; l[k].rotation.x = h * 0.9; } }
  }

  updateShots(dt) {
    for (const q of [...this.shots]) {
      const { s, e, m } = q; q.t += dt / q.flight; if (e.hp > 0) q.to.set(e.x + (q.off?.[0] || 0), e.y + (s.lob ? 0.2 : 0.9 * e.d.size), e.z + (q.off?.[1] || 0)); const k = Math.min(1, q.t), lob = s.lob || q.flight * 1.1;
      v.set(lerp(q.from.x, q.to.x, k), lerp(q.from.y, q.to.y, k) + Math.sin(k * Math.PI) * lob, lerp(q.from.z, q.to.z, k));
      if (s.lob) { m.rotation.x += dt * 8; if (Math.random() < dt * 30) this.sparks.add(v.x, v.y, v.z, 0, 0, 0, 0xe8ddd0, 0.45, 0.35, { gravity: 0, alpha: 0.5 }); } else { if (m.position.distanceToSquared(v) > 1e-6) m.lookAt(v); if (s.poison || s.big > 2 || Math.random() < 0.4) this.sparks.add(v.x, v.y, v.z, 0, 0, 0, s.poison ? 0x8dff4a : 0xffffff, s.big > 2 ? 0.4 : 0.22, 0.2, { gravity: 0, glow: s.poison ? 0.3 : 0.8, alpha: 0.6 }); }
      m.position.copy(v); if (q.t < 1) continue; this.scene.remove(m); this.shots.splice(this.shots.indexOf(q), 1); const o = { stun: s.stun, poison: s.poison && s.poison, spread: s.spread, boss: s.boss, execute: s.execute };
      if (s.splash) { this.shake = Math.max(this.shake, 0.1); this.on.sound('thud'); this.blast(v.x, v.y, v.z, s.splash, q.damage, o); }
      else if (s.pierce) { this.on.sound('thud'); this.sparks.burst(v.x, v.y, v.z, 0xffffff, 8, 4, 0.35, 0.35, { glow: 0.8 }); this.enemies.filter(n => n === e || (n.lane === e.lane && e.hp > 0 && Math.abs(n.along - e.along) < 7)).sort((a, b) => (b === e) - (a === e) || Math.abs(a.along - e.along) - Math.abs(b.along - e.along)).slice(0, s.pierce).forEach(n => this.hurt(n, q.damage, o)); }
      else { this.sparks.burst(v.x, v.y, v.z, s.poison ? 0x8dff4a : 0xfff3c4, 4, 2.4, 0.26, 0.25, { glow: 0.7 }); this.hurt(e, q.damage, o); }
    }
  }
  updateProps(dt) {
    for (const f of [...(this.falling || [])]) { f.m.position.y -= dt * 34; if (f.m.position.y <= f.ty + 0.5) { f.m.position.y = f.ty + 0.5; if (!f.stuck) { f.stuck = 0.8; this.sparks.burst(f.x, f.ty + 0.2, f.z, 0xfff3c4, 3, 2.5, 0.3, 0.3, { glow: 0.6 }); } f.stuck -= dt; if (f.stuck <= 0) { this.scene.remove(f.m); this.falling.splice(this.falling.indexOf(f), 1); } } }
    for (const t of [...this.traps]) { t.up = Math.max(0, (t.up || 0) - dt * 3); t.m.position.y = t.y + 0.02 + Math.sin(t.up * Math.PI) * 0.35; for (const e of this.near(t.x, t.z, 1.1)) if (!t.hit.has(e) && t.left > 0) { t.hit.add(e); t.left--; t.up = 1; this.hurt(e, t.damage, { stun: 0.4 }); this.on.sound('hit'); this.sparks.burst(e.x, e.y + 0.4, e.z, 0xffffff, 6, 3, 0.3, 0.3); } if (t.left <= 0 && t.up <= 0) { this.scene.remove(t.m); this.traps.splice(this.traps.indexOf(t), 1); this.sparks.burst(t.x, t.y, t.z, 0xb9c4d2, 8, 3, 0.4, 0.5); } }
    for (const b of [...(this.bombs || [])]) { b.t += dt * 1.5; const k = Math.min(1, b.t), hy = this.hero.position.y + 1.5; b.m.position.set(b.x * k, lerp(hy, b.y, k) + Math.sin(k * Math.PI) * 5, b.z * k); b.m.rotation.x += dt * 7; b.m.scale.setScalar(1.5); this.sparks.add(b.m.position.x, b.m.position.y + 0.9, b.m.position.z, 0, 1, 0, 0xffb01f, 0.45, 0.3, { glow: 1 }); if (k >= 1) { this.scene.remove(b.m); this.bombs.splice(this.bombs.indexOf(b), 1); this.shake = 0.8; this.on.sound('bang'); this.blast(b.x, b.y, b.z, b.r, b.damage, { stun: 0.6 }); this.rings.add(b.x, b.y, b.z, b.r * 1.5, 0xffffff, 0.4, 1); } }
    for (const b of [...this.bolts]) { b.life -= dt; b.m.material.opacity = b.op * clamp(b.life / 0.12, 0, 1); if (b.life <= 0) { this.scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); this.bolts.splice(this.bolts.indexOf(b), 1); } }
    this.drops?.forEach(d => { const floor = this.land.height(d.x, d.z) + 0.1; d.vy -= 18 * dt; d.y += d.vy * dt; if (d.y < floor) { d.y = floor; d.vy *= -0.4; d.vx *= 0.5; d.vz *= 0.5; } d.x += d.vx * dt; d.z += d.vz * dt; d.m.position.set(d.x, d.y, d.z); d.m.rotation.y += dt * 2; d.m.scale.setScalar(Math.min(1.35, d.m.scale.x + dt * 4)); if (Math.random() < dt * 3) this.sparks.add(d.x, d.y + 0.8, d.z, 0, 1, 0, 0xffe27a, 0.4, 0.5, { glow: 1, gravity: 0 }); });
    const cheapest = Math.min(...this.towers.filter(t => TOWERS[t]).map(t => TOWERS[t].cost)), rich = this.coins >= cheapest;
    this.plusMat.opacity = rich ? 1 : 0.55; this.plusMat.color.set(rich ? 0xffd23d : 0xffffff);
    for (const p of this.pads) { p.plus.visible = !p.tower && this.phase === 'fight'; if (p.plus.visible) { p.plus.position.set(p.x, p.y + 0.95 + (rich ? Math.sin(this.time * 4 + p.i) * 0.16 : 0), p.z); p.plus.quaternion.copy(this.camera.quaternion); } }
    this.mark.visible = !!this.focus && this.phase === 'fight'; if (this.focus) { this.mark.position.set(this.focus.x, this.focus.y + 0.12, this.focus.z); this.mark.scale.setScalar(this.focus.d.size * (1.1 + Math.sin(this.time * 8) * 0.1)); }
  }

  /* ---------- camera and touch ---------- */
  // The camera stands at the foot of the hill looking up. `cover` is the share of the screen a tray hides, so the chosen spot slides clear of it.
  view(aspect, cover = 0) {
    const c = this.camera, tall = clamp((1 - aspect) / 0.54, 0, 1), j = this.shake * 0.45; c.aspect = aspect; c.clearViewOffset();
    if (this.show) { const a = Math.sin(this.time * 0.16) * 0.22 + this.orbit, y = this.land.height(0, 0), r = lerp(12.5, 15.5, tall); c.fov = lerp(40, 46, tall); c.updateProjectionMatrix(); c.position.set(-Math.sin(a) * r, y + 2.6, -Math.cos(a) * r - 2); c.lookAt(0, y + lerp(1.4, -0.6, tall), 0); return; }
    c.fov = lerp(40, 52, tall); c.updateProjectionMatrix(); const s = Math.sin(this.orbit), k = Math.cos(this.orbit), back = lerp(29, 31, tall) * this.zoom, up = lerp(23, 28, tall) * this.zoom;
    c.position.set(-s * back + (Math.random() - 0.5) * j, 4.5 + up + (Math.random() - 0.5) * j, -k * back - 13); c.lookAt(0, 4, lerp(-8.5, -9, tall)); c.updateMatrixWorld();
    let want = 0; if (cover && this.chosen) { v.copy(this.chosen).project(c); want = Math.max(0, (1 - v.y) / 2 - (1 - cover) * 0.72); } this.slide += (want - this.slide) * 0.18; if (this.slide > 0.002) c.setViewOffset(1000 * aspect, 1000, 0, 1000 * this.slide, 1000 * aspect, 1000);
  }
  drag(dx) { this.orbit = clamp(this.orbit - dx * 0.005, -0.75, 0.75); }
  pinch(f) { this.zoom = clamp(this.zoom / f, 0.55, 1.2); }
  screen(x, y, z) { v.set(x, y, z).project(this.camera); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 }; }
  ground(x, y) {        // where a tap lands on the hill
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.camera); const { origin: o, direction: d } = ray.ray;
    for (let t = 5; t < 120; t += 0.2) { const px = o.x + d.x * t, py = o.y + d.y * t, pz = o.z + d.z * t; if (py <= this.land.height(px, pz)) return this.land.edge(px, pz) < 1 ? { x: px, z: pz } : null; } return null;
  }
  tap(x, y, W, H) {
    if (this.aiming) { const p = this.ground(x / W, y / H); if (p) this.useItem(this.aiming, p.x, p.z); this.on.change('item'); return; }
    const near = (px, py, pz, reach) => { const s = this.screen(px, py, pz), d = Math.hypot(s.x * W - x, s.y * H - y); return d < reach ? d : 1e9; }; let best = 1e9, hit = null; const test = (d, h) => { if (d < best) { best = d; hit = h; } };
    for (const p of this.pads) { test(near(p.x, p.y + 0.2, p.z, 58), { pad: p }); test(near(p.x, p.y + 1.3, p.z, 58), { pad: p }); } for (const e of this.enemies) test(near(e.x, e.y + 0.9 * e.d.size, e.z, 40) + 16, { enemy: e }); test(near(0, this.hero.position.y + 1.4, 0, 52), { hero: true });
    if (hit?.enemy) { this.focus = hit.enemy; hit = null; } this.select(hit); this.on.select(hit);
  }
  select(hit) {
    const p = hit?.pad; this.chosen = p ? new THREE.Vector3(p.x, p.y + 0.8, p.z) : hit?.hero ? this.hero.position.clone() : null; this.reach.visible = this.reachFill.visible = !!hit; if (!hit) return;
    const r = p?.tower ? p.tower.s.range : 1.5, at = p || { x: 0, y: this.hero.position.y, z: 0 }; for (const m of [this.reach, this.reachFill]) { m.position.set(at.x, at.y + 0.18, at.z); m.scale.setScalar(r); }
  }
  dispose() { this.land.dispose(); for (const e of [...this.enemies, ...this.dying]) givePaint(e.paint); }
}
