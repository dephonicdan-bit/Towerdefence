// The opening tutorial: a list of steps, each pointing at one thing and waiting for the player to do it.
// It runs on a separate practice save, so replaying it never touches real progress.
import { MAPS } from './data.js';

const $ = id => document.getElementById(id);
const act = a => `[data-act="${a}"]`;

export class Tutor {
  // game: { S(), home, battle(), panel(), mode(), scene(), finish() }
  constructor(game) { this.game = game; this.i = -1; this.steps = this.script(); this.next(); }

  script() {
    const { S, home, battle, panel, mode, finish } = this.game, owns = id => S().placed.some(p => p.id === id);
    const item = id => { const p = S().placed.find(q => q.id === id); return [p.x, 0.5, p.z]; };
    const pad = () => { const p = battle().pads[1]; return [p.x, p.y + 0.6, p.z]; };
    const hero = () => [0, battle().hero.position.y + 1.4, 0];
    return [
      { text: 'Welcome home! This little house is yours to fill. Let’s have a quick practice before your journey starts.', button: 'Show me' },
      { text: 'First, build something. Tap Build.', at: '#buildBtn', done: () => panel()?.type === 'build' },
      { text: 'A blacksmith table is where everything gets crafted. You have just enough wood and stone. Tap Place.', at: act('craft:smithy'), done: () => home.placing },
      { text: 'Tap any glowing tile to put it down.', free: true, done: () => owns('smithy') },
      { text: 'Lovely. To make more you need materials, and monsters carry them. Tap Defend the hill.', at: '#defendBtn', done: () => panel()?.type === 'maps' },
      { text: 'Each landscape has its own monsters and materials. Try a short practice wave here.', at: act('fight:meadow'), done: () => mode() === 'battle' },
      { text: 'That’s you, at the top of the hill. Monsters climb up from the bottom, and you shoot them on your own.', world: hero, freeze: true, button: 'Got it' },
      { text: 'Your bow is weak, so you need towers. Every plus sign is a building spot. Tap this one.', world: pad, freeze: true, done: () => panel()?.type === 'pad' },
      { text: 'Here are 30 coins for practice. Buy an archer tower.', at: act('tower:archer'), freeze: true, enter: () => { battle().coins = Math.max(30, battle().coins); this.game.draw(); }, done: () => battle().pads[1].tower },
      { text: 'Now watch. Each monster you beat drops coins.', free: true, done: () => battle().coins >= 35 },
      { text: 'That’s enough for an upgrade. Tap your tower.', world: pad, freeze: true, done: () => panel()?.type === 'pad' },
      { text: 'Upgrade it to level 2.', at: act('uptower'), freeze: true, done: () => battle().pads[1].tower.level > 1 },
      { text: 'Every wave ends with a boss. Beat it and it drops three random materials.', freeze: true, button: 'Bring it on', enter: () => this.game.closePanel(), leave: () => battle().spawn({ type: MAPS.meadow.boss, hp: 0.25, along: 24 }) },
      { text: 'Tap a monster if you want to aim at it.', free: true, done: () => panel()?.type === 'end' },
      { text: 'Coins stay behind when a wave ends, but materials come home with you.', at: act('gohome'), done: () => mode() === 'home' },
      { text: 'Time to use them. Tap your blacksmith table.', world: () => item('smithy'), done: () => panel()?.type === 'item' },
      { text: 'Make a furnace. Tap Place.', at: act('craft:furnace'), done: () => home.placing },
      { text: 'Pick a glowing tile for it.', free: true, done: () => owns('furnace') },
      { text: 'Your furnace turns iron ore and coal into steel bars. Bars make screws, furniture and plans for new towers. This line always shows what to do next.', at: '#goal', look: true, button: 'Start my journey', leave: finish },
    ];
  }

  get step() { return this.steps[this.i]; }
  get frozen() { return !!this.step?.freeze; }
  next() {
    this.step?.leave?.();
    this.i++; const s = this.step, card = $('coach');
    if (!s) { this.over = true; card.hidden = $('spot').hidden = true; return; }
    s.enter?.();
    $('coachText').textContent = s.text; $('coachCount').textContent = `${this.i + 1} of ${this.steps.length}`;
    $('coachBtn').hidden = !s.button; $('coachBtn').textContent = s.button || ''; card.hidden = false;
    this.scrolled = false;
  }
  allowsButton(b) { const s = this.step; return b.id === 'coachBtn' || (s.at && !s.look && b.matches(s.at)) || (s.free && b.matches('#speed')); }
  allowsTap(x, y) { const s = this.step; if (s.free) return true; if (!s.world || s.button) return false; const p = this.point(s); return Math.hypot(p.x - x, p.y - y) < 80; }
  point(s) { const p = this.game.scene().screen(...s.world()); return { x: p.x * innerWidth, y: p.y * innerHeight }; }

  // Called every frame: moves the spotlight and checks whether the step is done.
  update() {
    if (this.over) return;
    if (this.step.done?.()) { this.next(); if (this.over) return; }
    const s = this.step, spot = $('spot'), el = s.at && document.querySelector(s.at); let r = null;
    if (el && el.offsetParent !== null) {
      if (!this.scrolled) { const p = $('panel'); if (p.contains(el)) p.scrollTop = Math.max(0, el.getBoundingClientRect().bottom - p.getBoundingClientRect().bottom + p.scrollTop + 20); this.scrolled = true; }
      const b = el.getBoundingClientRect(); r = { x: b.x - 7, y: b.y - 7, w: b.width + 14, h: b.height + 14 };
    } else if (s.world) { const p = this.point(s); r = { x: p.x - 48, y: p.y - 48, w: 96, h: 96 }; }
    spot.hidden = !r; if (r) { spot.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;border-radius:${s.world ? '50%' : '18px'}`; }
    const dim = $('dim'); dim.hidden = !!r || !!s.free;
    // Keep the card on the opposite half of the screen from what it points at
    $('coach').classList.toggle('low', !!(!!r && !el?.closest('#panel') && r.y + r.h / 2 < innerHeight * 0.5 || (s.free && this.game.mode() === 'battle')));
  }
}
