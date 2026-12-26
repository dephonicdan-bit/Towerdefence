// One wave on one hill. update() holds all the rules and needs no rendering, so it can be fast-forwarded in tests.
import * as THREE from 'three';
import { MAPS, ENEMIES, TOWERS, TOWER_GROWTH, HERO, WAVE_SECONDS, WAVE_GROWTH } from './data.js';
import { solid, flash, clamp, lerp, Sparks } from './kit.js';
import { actor, animateWalk, tower, buildPad, arrow, rock, thing } from './models.js';
import { buildLand } from './land.js';

const v = new THREE.Vector3(), w = new THREE.Vector3();

export class Battle {
  // on: { sound(name), change(), select(what), end(result) }
  constructor({ mapId, wave, comfort = 0, plans = [], firstWin = false, practice = false }, on) {
    Object.assign(this, { mapId, wave, plans, firstWin, practice, on });
    this.map = MAPS[mapId];
    this.land = buildLand(mapId);
    this.scene = this.land.scene;
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.5, 260);
    this.orbit = 0; this.zoom = 1; this.slide = 0; this.chosen = null; this.shake = 0;
    this.time = 0; this.coins = 0; this.maxHp = this.hp = HERO.hp + comfort; this.bow = 0;
    this.phase = 'fight'; this.enemies = []; this.dying = []; this.shots = []; this.kills = 0;
    this.sparks = new Sparks(this.scene);

    this.hero = actor('hero'); this.hero.scale.setScalar(1.6);
    this.hero.position.set(0, this.land.height(0, 0), 0); this.hero.rotation.y = Math.PI; this.heroCool = 0; this.scene.add(this.hero);
    this.pads = this.map.pads.map(([x, z], i) => {
      const m = buildPad(); m.position.set(x, this.land.height(x, z) + 0.05, z); this.scene.add(m);
      return { i, x, z, y: m.position.y + 0.12, mesh: m, tower: null };
    });
    // A bobbing plus over each empty ring, so building spots stand out
    this.plusMat = new THREE.MeshBasicMaterial({ color: 0xffc83a, fog: false, toneMapped: false, transparent: true });
    for (const p of this.pads) { const g = p.plus = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.3, 0.3), this.plusMat), new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.05, 0.3), this.plusMat)); this.scene.add(g); }
    this.bolts = [];
    this.ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.8, depthTest: false }));
    this.ringMesh.visible = false; this.scene.add(this.ringMesh);
    this.aim = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd35c, depthTest: false, transparent: true }));
    this.aim.visible = false; this.scene.add(this.aim);
    this.schedule = this.plan();
  }

  // Monsters come faster and tougher as the wave goes on, then the boss walks out.
  plan() {
    if (this.practice) return [0.5, 2.5, 4.5, 6.5, 8.5, 10.5].map(t => ({ t, type: 'slime', hp: 1, along: 20 + t }));
    const list = [], cast = this.map.cast;
    for (let t = 1.5; t < WAVE_SECONDS;) {
      const k = t / WAVE_SECONDS, open = cast.filter(c => c.from <= k);
      let r = Math.random() * open.reduce((s, c) => s + c.weight, 0), pick = open[0];
      for (const c of open) { r -= c.weight; if (r <= 0) { pick = c; break; } }
      list.push({ t, type: pick.type, hp: (1 + k * 1.4) * (1 + (this.wave - 1) * WAVE_GROWTH * (0.2 + k)) });
      t += lerp(2.9, 1.15, k) * (0.8 + Math.random() * 0.4);
    }
    list.push({ t: WAVE_SECONDS + 5, type: this.map.boss, hp: 1 + (this.wave - 1) * WAVE_GROWTH });
    for (let i = 0; i < 8; i++) list.push({ t: WAVE_SECONDS + 10 + i * 3.5, type: cast[0].type, hp: 2 });
    return list;
  }

  spawn({ type, hp, along = this.map.start }) {
    const d = ENEMIES[type], g = actor(type), lanes = this.land.lanes, lane = lanes[Math.floor(Math.random() * lanes.length)];
    g.scale.setScalar(d.size); this.scene.add(g);
    const e = { type, d, g, lane, along, hp: d.hp * hp, max: d.hp * hp, side: d.boss ? 0 : (Math.random() - 0.5) * 1.3, slow: 0, cool: 0.6, phase: Math.random() * 6, flash: 0, y: 0 };
    if (!d.boss) {
      const mk = (c, o) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: c, depthTest: false, fog: false })); s.center.set(0, 0.5); s.visible = false; s.renderOrder = o; this.scene.add(s); return s; };
      e.bars = [mk(0x2b2018, 8), mk(0xff6f59, 9)];
    } else { this.boss = e; this.on.sound('boss'); this.on.change('boss'); }
    this.enemies.push(e); this.place(e);
  }

  place(e) {
    const n = e.lane.pts.length - 1, f = clamp(e.along / e.lane.length, 0, 1) * n, i = Math.min(n - 1, Math.floor(f));
    const a = e.lane.pts[i], b = e.lane.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    e.x = lerp(a.x, b.x, f - i) - (dz / l) * e.side; e.z = lerp(a.z, b.z, f - i) + (dx / l) * e.side;
    e.y = this.land.height(e.x, e.z);
    e.g.position.set(e.x, e.y, e.z);
    e.face = Math.atan2(dx, dz);
    e.g.rotation.y += Math.atan2(Math.sin(e.face - e.g.rotation.y), Math.cos(e.face - e.g.rotation.y)) * 0.15;
  }

  heroDamage() { return HERO.damage * HERO.bowGrowth ** this.bow; }
  towerStats(type, level) { const d = TOWERS[type]; return { damage: d.damage * TOWER_GROWTH ** (level - 1), range: d.range + (level - 1) * 0.6, every: d.every, pierce: d.pierce, burn: d.burn, chain: d.chain && d.chain + level - 1, boost: d.boost ? d.boost + (level - 1) * 0.1 : 0, slow: d.slow ? d.slow + (level - 1) * 0.07 : 0, splash: d.splash }; }

  spend(n) { if (this.coins < n || this.phase !== 'fight') { this.on.sound('no'); return false; } this.coins -= n; this.on.sound('build'); return true; }
  build(pad, type) {
    if (pad.tower || (TOWERS[type].locked && !this.plans.includes(type)) || !this.spend(TOWERS[type].cost)) return false;
    pad.tower = { type, level: 1, cool: 0.3, g: null }; this.showTower(pad); this.on.change(); return true;
  }
  upgrade(pad) {
    const t = pad.tower, cost = t && TOWERS[t.type].up[t.level - 1];
    if (!cost || !this.spend(cost)) return false;
    t.level++; this.showTower(pad); this.on.change(); return true;
  }
  showTower(pad) {
    const t = pad.tower, turn = t.g ? t.g.head.rotation.y : Math.PI;
    if (t.g) this.scene.remove(t.g);
    t.g = tower(t.type, t.level); t.g.position.set(pad.x, pad.y, pad.z); t.g.head.rotation.y = turn; t.pop = 0; this.scene.add(t.g);
    this.sparks.burst(v.set(pad.x, pad.y + 0.6, pad.z), 0xffe08a, 14, 2.6, 0.13);
  }
  upgradeBow() { const c = HERO.bowCosts[this.bow]; if (!c || !this.spend(c)) return false; this.bow++; this.sparks.burst(v.copy(this.hero.position).add(w.set(0, 1.5, 0)), 0xffe08a, 14, 2.4); this.on.change(); return true; }
  heal() { if (this.hp >= this.maxHp || !this.spend(HERO.healCost)) return false; this.hp = Math.min(this.maxHp, this.hp + HERO.heal); this.sparks.burst(v.copy(this.hero.position).add(w.set(0, 1.5, 0)), 0xff8a8a, 12, 2); this.on.change(); return true; }

  target(x, z, range) {   // whoever is furthest along the lane, within range
    let best = null, left = 1e9;
    for (const e of this.enemies) { const r = e.lane.length - e.along; if (r < left && (e.x - x) ** 2 + (e.z - z) ** 2 < range * range) { best = e; left = r; } }
    return best;
  }
  shoot(kind, from, e, damage, extra = {}) {
    const m = kind === 'rock' ? rock() : arrow(); if (kind === 'bolt') m.scale.setScalar(2.1); if (kind === 'arrow') m.scale.setScalar(1.4); m.position.copy(from); this.scene.add(m);
    const aimAt = new THREE.Vector3(e.x, e.y + 0.7 * e.d.size, e.z), flight = Math.max(0.12, from.distanceTo(aimAt) / (kind === 'rock' ? 15 : 26));
    this.shots.push({ kind, m, from: from.clone(), e, to: aimAt, t: 0, flight, damage, ...extra });
  }
  hurt(e, n, quiet) {
    if (e.hp <= 0) return;
    e.hp -= n;
    if (!quiet) { e.flash = 0.07; }
    if (e.hp > 0) return;
    this.kills++; this.coins += e.d.coins;
    this.enemies.splice(this.enemies.indexOf(e), 1); this.dying.push(e); e.dead = 0;
    if (this.focus === e) this.focus = null;
    e.bars?.forEach(b => this.scene.remove(b));
    v.set(e.x, e.y + e.d.size, e.z);
    for (let i = 0; i < Math.min(6, Math.ceil(e.d.coins / 3)); i++) this.sparks.add(v, w.set((Math.random() - 0.5) * 3, 4 + Math.random() * 2, (Math.random() - 0.5) * 3), 0xffd035, 0.2, 1.1, { home: this.hero.position.clone().add(new THREE.Vector3(0, 1.2, 0)) });
    this.sparks.burst(v, 0xfff3d2, 7, 2, 0.14, 0.5);
    this.on.sound(e.d.boss ? 'win' : 'coin'); this.on.change();
    if (e.d.boss) this.win(e);
  }

  win(boss) {
    this.phase = 'won'; this.shake = 0.6; this.endIn = 3.4;
    this.loot = this.rollLoot(); this.drops = [];
    for (const [id, n] of Object.entries(this.loot)) for (let i = 0; i < Math.min(n, 4); i++) {
      const m = thing(id), a = Math.random() * 6.283, r = 1 + Math.random() * 2.2; m.scale.setScalar(0.01); this.scene.add(m);
      this.drops.push({ m, x: boss.x, z: boss.z, vx: Math.cos(a) * r, vz: Math.sin(a) * r, y: boss.y + 2, vy: 6 + Math.random() * 3 });
    }
    for (const e of [...this.enemies]) this.hurt(e, 1e9);
  }
  rollLoot() {
    if (this.practice) return { stone: 10, ore: 3, coal: 2 };
    const table = Object.entries(this.map.loot), out = {};
    for (let k = 0; k < 3; k++) {
      let r = Math.random() * table.reduce((s, [, l]) => s + l[2], 0), i = 0;
      while (i < table.length - 1 && (r -= table[i][1][2]) > 0) i++;
      const [[id, [lo, hi]]] = table.splice(i, 1);
      out[id] = Math.round((lo + Math.random() * (hi - lo)) * (1 + (this.wave - 1) * 0.2));
    }
    if (this.firstWin && this.mapId === 'meadow') { out.stone = Math.max(out.stone || 0, 10); out.ore = Math.max(out.ore || 0, 3); out.coal = Math.max(out.coal || 0, 2); }
    return out;
  }
  lose() { this.phase = 'lost'; this.endIn = 1.8; this.hero.rotation.x = -1.3; this.on.sound('lose'); }

  update(dt) {
    this.time += dt;
    this.land.animate(this.time);
    if (this.phase === 'fight') {
      while (this.schedule.length && this.schedule[0].t <= this.time) this.spawn(this.schedule.shift());
      this.updateTowers(dt); this.updateHero(dt);
    } else {
      this.endIn -= dt;
      if (this.endIn <= 0 && !this.ended) { this.ended = true; this.on.end({ won: this.phase === 'won', loot: this.loot || {}, kills: this.kills }); }
    }
    this.updateEnemies(dt); this.updateShots(dt); this.updateMarkers(dt); this.sparks.update(dt);
    this.shake = Math.max(0, this.shake - dt);
    this.drops?.forEach(d => {
      const floor = this.land.height(d.x, d.z) + 0.1; d.vy -= 16 * dt; d.y += d.vy * dt;
      if (d.y < floor) { d.y = floor; d.vy *= -0.35; d.vx *= 0.4; d.vz *= 0.4; }
      d.x += d.vx * dt; d.z += d.vz * dt; d.m.position.set(d.x, d.y, d.z); d.m.rotation.y += dt * 2; d.m.scale.setScalar(Math.min(0.95, d.m.scale.x + dt * 3));
    });
  }

  updateHero(dt) {
    this.heroCool -= dt;
    let e = this.focus && this.enemies.includes(this.focus) ? this.focus : null;
    if (!e || Math.hypot(e.x, e.z) > HERO.range + 6) e = this.target(0, 0, HERO.range);
    this.aim.visible = !!this.focus;
    if (this.focus) { this.aim.position.set(this.focus.x, this.focus.y + 0.15, this.focus.z); this.aim.scale.setScalar(this.focus.d.size * (1 + Math.sin(this.time * 8) * 0.08)); }
    const l = this.hero.limbs; animateWalk(this.hero, this.time * 2, 0.08);
    if (e) {
      const a = Math.atan2(e.x, e.z), r = this.hero.rotation; r.y += Math.atan2(Math.sin(a - r.y), Math.cos(a - r.y)) * Math.min(1, dt * 10);
      l.armL.rotation.x = -1.5; l.armR.rotation.x = -1.5 + clamp(this.heroCool, 0, 0.3) * 1.5;
      if (this.heroCool <= 0) { this.heroCool = HERO.every; this.shoot('arrow', v.copy(this.hero.position).add(w.set(Math.sin(a) * 0.6, 1.25, Math.cos(a) * 0.6)), e, this.heroDamage()); this.on.sound('shoot'); }
    }
  }

  updateTowers(dt) {
    for (const p of this.pads) {
      const t = p.tower; if (!t) continue;
      const s = this.towerStats(t.type, t.level); t.cool -= dt * (1 + this.boostAt(p));
      t.pop = Math.min(1, t.pop + dt * 4); t.g.scale.setScalar(1 + Math.sin(t.pop * Math.PI) * 0.18);
      if (t.type === 'frost') {
        t.g.head.rotation.y += dt * 1.6; t.g.head.position.y += Math.sin(this.time * 2.4) * 0.0025;
        const near = this.enemies.filter(e => Math.hypot(e.x - p.x, e.z - p.z) < s.range);
        near.forEach(e => { e.slow = Math.max(e.slow, s.slow); e.slowFor = 0.25; });
        if (near.length && t.cool <= 0) { t.cool = s.every; near.forEach(e => { this.hurt(e, s.damage * s.every, true); this.sparks.add(v.set(e.x, e.y + e.d.size, e.z), w.set((Math.random() - 0.5) * 2, 1, (Math.random() - 0.5) * 2), 0xc9f3ff, 0.11, 0.6, { gravity: 1 }); }); }
        continue;
      }
      if (t.type === 'brazier') {
        if (Math.random() < dt * 14) this.sparks.add(v.set(p.x + (Math.random() - 0.5) * 0.6, p.y + t.g.muzzle, p.z + (Math.random() - 0.5) * 0.6), w.set(0, 1.6, 0), Math.random() < 0.5 ? 0xff8a2b : 0xffd35c, 0.2, 0.7, { gravity: -1 });
        if (t.cool <= 0) { t.cool = s.every; for (const e of this.enemies) if (Math.hypot(e.x - p.x, e.z - p.z) < s.range) { e.burnFor = s.burn; e.burn = Math.max(e.burn || 0, s.damage); } }
        continue;
      }
      if (t.type === 'drum') {
        if (t.cool <= 0) { t.cool = s.every; t.beat = 1; }
        t.beat = Math.max(0, (t.beat || 0) - dt * 3); t.g.head.position.y = t.g.baseY - t.beat * 0.16; continue;
      }
      if (t.g.arm) t.g.arm.rotation.x += (-0.45 - t.g.arm.rotation.x) * Math.min(1, dt * 2.5);
      const e = this.target(p.x, p.z, s.range); if (!e) continue;
      const a = Math.atan2(e.x - p.x, e.z - p.z), h = t.g.head.rotation; h.y += Math.atan2(Math.sin(a - h.y), Math.cos(a - h.y)) * Math.min(1, dt * 9);
      if (t.cool <= 0) {
        t.cool = s.every; v.set(p.x, p.y + t.g.muzzle, p.z);
        if (t.type === 'archer') this.shoot('arrow', v, e, s.damage);
        else if (t.type === 'ballista') { this.shoot('bolt', v, e, s.damage, { pierce: s.pierce, lob: 0.4 }); this.on.sound('throw'); }
        else if (t.type === 'storm') this.zap(v.clone(), e, s);
        else { t.g.arm.rotation.x = 0.9; this.shoot('rock', v, e, s.damage, { splash: s.splash, lob: 3 }); this.on.sound('throw'); }
      }
    }
  }

  boostAt(p) {
    let best = 0;
    for (const q of this.pads) if (q !== p && q.tower?.type === 'drum') { const s = this.towerStats('drum', q.tower.level); if (Math.hypot(q.x - p.x, q.z - p.z) < s.range) best = Math.max(best, s.boost); }
    return best;
  }
  zap(from, first, s) {        // lightning: hits, then jumps to the nearest enemy not yet struck
    const struck = new Set(); let e = first, at = from;
    for (let i = 0; e && i < s.chain; i++) {
      const to = new THREE.Vector3(e.x, e.y + 0.7 * e.d.size, e.z), pts = [];
      for (let k = 0; k <= 5; k++) pts.push(at.clone().lerp(to, k / 5).add(w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(k % 5 ? 0.7 : 0)));
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.01), 10, 0.07, 3), this.boltMat ||= new THREE.MeshBasicMaterial({ color: 0xd6f3ff, fog: false }));
      this.scene.add(m); this.bolts.push({ m, life: 0.16 }); struck.add(e); at = to;
      const hit = e; e = null; let near = 5;
      for (const o of this.enemies) if (!struck.has(o)) { const d = Math.hypot(o.x - hit.x, o.z - hit.z); if (d < near) { near = d; e = o; } }
      this.hurt(hit, s.damage * 0.85 ** i);
    }
    this.on.sound('zap');
  }
  updateMarkers(dt) {
    const rich = this.coins >= 30 && this.phase === 'fight';
    this.plusMat.opacity = rich ? 1 : 0.5;
    for (const p of this.pads) { p.plus.visible = !p.tower && this.phase === 'fight'; p.plus.position.set(p.x, p.y + 1.1 + (rich ? Math.sin(this.time * 4 + p.i) * 0.18 : 0), p.z); p.plus.quaternion.copy(this.camera.quaternion); }
    for (const b of [...this.bolts]) if ((b.life -= dt) <= 0) { this.scene.remove(b.m); b.m.geometry.dispose(); this.bolts.splice(this.bolts.indexOf(b), 1); }
  }

  updateEnemies(dt) {
    for (const e of [...this.enemies]) {
      if (e.burnFor > 0) {
        e.burnFor -= dt; this.hurt(e, e.burn * dt, true); if (e.hp <= 0) continue;
        if (Math.random() < dt * 9) this.sparks.add(v.set(e.x + (Math.random() - 0.5) * 0.5, e.y + e.d.size * 0.9, e.z), w.set(0, 1.5, 0), 0xff8a2b, 0.17, 0.5, { gravity: -1 });
        if (e.burnFor <= 0) e.burn = 0;
      }
      if ((e.slowFor = (e.slowFor || 0) - dt) <= 0) e.slow = 0;
      const speed = e.d.speed * (1 - Math.min(0.75, e.slow) * (e.d.boss ? 0.5 : 1)), stop = e.lane.length - (e.d.boss ? 0.6 : 0);
      if (e.along < stop) { e.along = Math.min(stop, e.along + speed * dt); e.phase += dt * speed * 3.6 / e.d.size; animateWalk(e.g, e.phase); this.place(e); }
      else if (this.phase === 'fight') {
        e.cool -= dt; const l = e.g.limbs;
        if (l.armR) l.armR.rotation.x = -2.2 + clamp(1.1 - e.cool, 0, 1) * 1.6; else e.g.position.y = e.y + Math.max(0, Math.sin(e.cool * 6)) * 0.4;
        if (e.cool <= 0) { e.cool = 1.2; this.hp -= e.d.hit * (1 + (this.wave - 1) * 0.12); this.shake = Math.max(this.shake, e.d.boss ? 0.4 : 0.16); this.on.sound('hit'); this.sparks.burst(v.copy(this.hero.position).add(w.set(0, 1.2, 0)), 0xff6f59, 6, 2); if (this.practice) this.hp = Math.max(20, this.hp); if (this.hp <= 0) { this.hp = 0; this.lose(); } this.on.change('hurt'); }
      }
      e.flash -= dt; const mt = e.flash > 0 ? flash : solid;
      for (const k in e.g.limbs) e.g.limbs[k].material = mt;
      if (e.bars) {
        const show = e.hp < e.max; e.bars.forEach(b => (b.visible = show));
        if (show) { v.set(1, 0, 0).applyQuaternion(this.camera.quaternion); const y = e.y + 2.05 * e.d.size, W = 0.5 + e.d.size * 0.5; e.bars.forEach((b, i) => { b.position.set(e.x - v.x * W / 2, y, e.z - v.z * W / 2); b.scale.set(i ? W * Math.max(0.01, e.hp / e.max) : W, 0.13, 1); }); }
      }
    }
    for (const e of [...this.dying]) {
      e.dead += dt; e.g.rotation.x = -Math.min(1.5, e.dead * 5); e.g.position.y = e.y - Math.max(0, e.dead - 0.5) * 2; for (const k in e.g.limbs) e.g.limbs[k].material = solid;
      if (e.dead > (e.d.boss ? 2 : 1.1)) { this.scene.remove(e.g); this.dying.splice(this.dying.indexOf(e), 1); }
    }
  }

  updateShots(dt) {
    for (const s of [...this.shots]) {
      s.t += dt / s.flight;
      if (s.e.hp > 0) s.to.set(s.e.x, s.e.y + 0.7 * s.e.d.size, s.e.z);
      const k = Math.min(1, s.t), lob = s.lob ?? s.flight * 1.2;
      v.lerpVectors(s.from, s.to, k); v.y += Math.sin(k * Math.PI) * lob;
      if (s.kind !== 'rock') { if (s.m.position.distanceToSquared(v) > 1e-6) s.m.lookAt(v); } else s.m.rotation.x += dt * 8;
      s.m.position.copy(v);
      if (s.t < 1) continue;
      this.scene.remove(s.m); s.m.geometry.dispose(); this.shots.splice(this.shots.indexOf(s), 1);
      if (s.pierce) {
        this.sparks.burst(v, 0xffffff, 6, 2.4, 0.12, 0.35); this.on.sound('thud');
        const row = this.enemies.filter(e => e === s.e || (e.lane === s.e.lane && Math.abs(e.along - s.e.along) < 6 && s.e.hp > 0)).sort((a, b) => (b === s.e) - (a === s.e) || Math.abs(a.along - s.e.along) - Math.abs(b.along - s.e.along));
        for (const e of row.slice(0, s.pierce)) this.hurt(e, s.damage);
      } else if (s.splash) { this.sparks.burst(v, 0xa5988a, 14, 3.4, 0.17); this.shake = Math.max(this.shake, 0.08); this.on.sound('thud'); for (const e of [...this.enemies]) if (Math.hypot(e.x - v.x, e.z - v.z) < s.splash) this.hurt(e, s.damage); }
      else { this.sparks.burst(v, 0xffffff, 3, 1.5, 0.08, 0.3); this.hurt(s.e, s.damage); }
    }
  }

  // The camera stands at the foot of the hill looking up it: monsters enter at the bottom, the player is at the top.
  // `cover` is how much of the screen height a panel hides, so the chosen spot can slide clear of it.
  view(aspect, cover = 0) {
    const c = this.camera, tall = clamp((1 - aspect) / 0.54, 0, 1), j = this.shake * 0.35;
    c.aspect = aspect; c.fov = lerp(40, 52, tall); c.clearViewOffset(); c.updateProjectionMatrix();
    const s = Math.sin(this.orbit), k = Math.cos(this.orbit), back = lerp(30, 32, tall) * this.zoom, up = lerp(25, 30, tall) * this.zoom;
    c.position.set(-s * back + (Math.random() - 0.5) * j, 4 + up + (Math.random() - 0.5) * j, -k * back - 13);
    c.lookAt(0, 4, lerp(-8, -8.5, tall)); c.updateMatrixWorld();
    let want = 0;
    if (cover && this.chosen) { v.copy(this.chosen).project(c); want = Math.max(0, (1 - v.y) / 2 - (1 - cover) * 0.66); }
    this.slide += (want - this.slide) * 0.18;
    if (this.slide > 0.002) c.setViewOffset(1000 * aspect, 1000, 0, 1000 * this.slide, 1000 * aspect, 1000);
  }
  drag(dx) { this.orbit = clamp(this.orbit - dx * 0.005, -0.75, 0.75); }
  pinch(f) { this.zoom = clamp(this.zoom / f, 0.55, 1.25); }
  screen(x, y, z) { v.set(x, y, z).project(this.camera); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 }; }

  // Finds the nearest tappable thing on screen; generous targets suit thumbs.
  tap(x, y, width, height) {
    const near = (px, py, pz, reach) => { v.set(px, py, pz).project(this.camera); if (v.z > 1) return 1e9; const d = Math.hypot((v.x + 1) / 2 * width - x, (1 - v.y) / 2 * height - y); return d < reach ? d : 1e9; };
    let best = 1e9, hit = null;
    const test = (d, h) => { if (d < best) { best = d; hit = h; } };
    for (const p of this.pads) { test(near(p.x, p.y + 0.2, p.z, 58), { pad: p }); test(near(p.x, p.y + 1.3, p.z, 58), { pad: p }); }
    for (const e of this.enemies) test(near(e.x, e.y + 0.8 * e.d.size, e.z, 40) + 16, { enemy: e });
    test(near(0, this.hero.position.y + 1, 0, 52), { hero: true });
    if (hit?.enemy) { this.focus = hit.enemy; hit = null; }
    this.select(hit); this.on.select(hit);
  }
  select(hit) {
    this.chosen = hit?.pad ? new THREE.Vector3(hit.pad.x, hit.pad.y + 0.8, hit.pad.z) : hit?.hero ? this.hero.position.clone() : null;
    this.ringMesh.visible = !!hit;
    if (hit?.pad) { const p = hit.pad, r = p.tower ? this.towerStats(p.tower.type, p.tower.level).range : 1.3; this.ringMesh.position.set(p.x, p.y + 0.15, p.z); this.ringMesh.scale.setScalar(r); }
    else if (hit?.hero) { this.ringMesh.position.copy(this.hero.position).y += 0.1; this.ringMesh.scale.setScalar(1.3); }
  }
  dispose() { this.land.dispose(); }
}
