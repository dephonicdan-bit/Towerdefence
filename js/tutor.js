// The opening tutorial: a list of steps, each pointing at one thing and waiting for the player to do it.
const $ = id => document.getElementById(id);
const act = a => `[data-act="${a}"]`;

export class Tutor {
  // game: { battle(), panel(), mode(), closePanel(), practise(), draw(), finish() }
  constructor(game) { this.game = game; this.i = -1; this.steps = this.script(); this.next(); }

  script() {
    const { battle, panel, mode, practise, closePanel, draw, finish } = this.game, coins = n => { battle().coins = Math.max(n, battle().coins); draw(); };
    const pad = () => { const p = battle().pads[1]; return [p.x, p.y + 0.6, p.z]; }, hero = () => [0, battle().hero.position.y + 1.6, 0];
    const crowd = () => { const b = battle(), e = b.enemies[0]; return e ? [e.x, e.y + 0.8, e.z] : [0, b.land.height(0, -20), -20]; };
    return [
      { text: 'Monsters want this hill, and you’re all that stands in their way. Here’s a quick practice round.', button: 'Show me', leave: practise },
      { text: 'That’s you, at the top. Monsters climb from the bottom and you shoot them on your own.', world: hero, freeze: true, button: 'Got it' },
      { text: 'Your bow is weak, so you need towers. Each plus sign is a building spot. Tap this one.', world: pad, freeze: true, done: () => panel()?.type === 'pad' },
      { text: 'Here are 30 coins. Buy an archer tower.', at: act('tower:archer'), freeze: true, enter: () => coins(30), done: () => battle().pads[1].tower },
      { text: 'Now watch. Each monster you beat drops coins.', free: true, done: () => battle().kills >= 3 && battle().coins >= 18 },
      { text: 'Enough for an upgrade. Tap your tower.', world: pad, freeze: true, enter: () => { closePanel(); coins(30); }, done: () => panel()?.type === 'pad' },
      { text: 'Upgrade it. Some towers let you choose between two paths here.', at: act('uptower:0'), freeze: true, done: () => battle().pads[1].tower.level > 1 },
      { text: 'Items help in a pinch and recharge on their own. Tap Arrow rain.', at: act('item:volley'), freeze: true, enter: () => { closePanel(); for (let i = 0; i < 5; i++) battle().spawn({ type: 'goblin', hp: 0.8, along: 24 - i * 1.3, lane: battle().land.lanes[0] }); battle().items[0].wait = 0; }, done: () => battle().aiming },
      { text: 'Now tap the monsters to drop it on them.', world: crowd, freeze: true, big: true, done: () => battle().items[0].wait > 0 },
      { text: 'Lovely shot!', free: true, done: () => battle().items[0].full - battle().items[0].wait > 2.6 },
      { text: 'Every wave ends with a boss. Beat it and it drops three random materials.', freeze: true, button: 'Bring it on', leave: () => battle().spawn({ type: battle().map.boss, hp: 0.25, along: 22 }) },
      { text: 'Tap a monster if you want to aim at it.', free: true, done: () => panel()?.type === 'end' },
      { text: 'Coins are gone when a wave ends, but materials are yours to keep.', at: act('home'), done: () => mode() === 'menu' },
      { text: 'Spend them in the workshop on upgrades that last. Take a look.', at: act('shop'), done: () => panel()?.type === 'shop' },
      { text: 'Make your arrows sharper.', at: act('make:arrows'), done: () => this.game.shop().arrows > 0 },
      { text: 'Winning a wave unlocks a new tower or item, and this shows what’s next. First up, a tribesman with a blow dart.', at: '.track', look: true, button: 'Start my journey', enter: closePanel, leave: finish },
    ];
  }

  get step() { return this.steps[this.i]; }
  get frozen() { return !!this.step?.freeze; }
  next() {
    this.step?.leave?.();
    this.i++; const s = this.step, card = $('coach');
    if (!s) { this.over = true; card.hidden = $('spot').hidden = $('dim').hidden = true; return; }
    s.enter?.();
    $('coachText').textContent = s.text; $('coachCount').textContent = `${this.i + 1} of ${this.steps.length}`;
    $('coachBtn').hidden = !s.button; $('coachBtn').textContent = s.button || ''; card.hidden = false; this.scrolled = false;
  }
  allowsButton(b) { const s = this.step; return b.id === 'coachBtn' || (s.at && !s.look && b.matches(s.at)) || (s.free && b.matches('#speed')); }
  allowsTap(x, y) { const s = this.step; if (s.free) return true; if (!s.world || s.button) return false; const p = this.point(s); return Math.hypot(p.x - x, p.y - y) < (s.big ? 110 : 80); }
  point(s) { const p = this.game.battle().screen(...s.world()); return { x: p.x * innerWidth, y: p.y * innerHeight }; }

  // Called every frame: moves the spotlight and checks whether the step is done.
  update() {
    if (this.over) return;
    if (this.step.done?.()) { this.next(); if (this.over) return; }
    const s = this.step, spot = $('spot'), el = s.at && document.querySelector(s.at); let r = null;
    if (el && el.offsetParent !== null) {
      if (!this.scrolled) { const p = $('panel'); if (p.contains(el)) p.scrollTop = Math.max(0, el.getBoundingClientRect().bottom - p.getBoundingClientRect().bottom + p.scrollTop + 20); this.scrolled = true; }
      const b = el.getBoundingClientRect(); r = { x: b.x - 6, y: b.y - 6, w: b.width + 12, h: b.height + 12 };
    } else if (s.world) { const p = this.point(s), d = s.big ? 76 : 48; r = { x: p.x - d, y: p.y - d, w: d * 2, h: d * 2 }; }
    spot.hidden = !r; if (r) spot.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;border-radius:${s.world || el?.matches('.item') ? '50%' : '24px'}`;
    $('dim').hidden = !!r || !!s.free;
    // Keep the card on the opposite half of the screen from what it points at
    $('coach').classList.toggle('low', !!(r && !el && r.y + r.h / 2 < innerHeight * 0.5) || (!!s.free && this.game.mode() === 'battle'));
  }
}
