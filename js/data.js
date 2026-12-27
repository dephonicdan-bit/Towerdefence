// All tunable numbers live here: landscapes, monsters, towers and their upgrade paths, items, unlocks.

export const MATERIALS = { wood: 'Wood', stone: 'Stone', coal: 'Coal', ore: 'Iron ore', mahogany: 'Mahogany', crystal: 'Ember crystal' };

/* Towers. Coins buy them during a wave and they are gone when it ends.
   `paths` holds one upgrade path, or two to choose between. Each step changes stats: a number is added,
   a string such as 'x1.5' multiplies, and anything else replaces. */
export const TOWERS = {
  archer: { name: 'Archer tower', cost: 30, damage: 7, every: 0.8, range: 10, shot: 'arrow', note: 'Quick arrows at one monster', paths: [
    { name: 'Archer', steps: [
      { name: 'Longbow', cost: 30, note: 'Hits harder and farther', damage: 'x1.6', range: 1.5 },
      { name: 'Quick hands', cost: 55, note: 'Shoots much faster', every: 'x0.6' },
      { name: 'Double shot', cost: 95, note: 'Two arrows at once', count: 1, damage: 'x1.25' }] }] },
  tribesman: { name: 'Blow dart tribesman', short: 'Tribesman', cost: 35, damage: 7, every: 0.75, range: 9, shot: 'dart', note: 'Fast darts, two ways to upgrade', paths: [
    { name: 'Two darts', steps: [
      { name: 'Two darts', cost: 40, note: 'Fires two darts at once', count: 1 },
      { name: 'Quick breath', cost: 60, note: 'Shoots nearly twice as fast', every: 'x0.55' },
      { name: 'Three darts', cost: 100, note: 'A third dart, and all hit harder', count: 1, damage: 'x1.4' }] },
    { name: 'Poison dart', steps: [
      { name: 'Poison dart', cost: 40, note: 'Poison keeps hurting for 5 seconds', poison: 11 },
      { name: 'Stronger venom', cost: 60, note: 'Poison does over twice the damage', poison: 'x2.3' },
      { name: 'Spreading venom', cost: 100, note: 'Poison jumps to others nearby', poison: 'x2', spread: true }] }] },
  frost: { name: 'Frost totem', cost: 40, damage: 3, every: 0.5, range: 5.5, slow: 0.35, aura: true, note: 'Slows everything nearby', paths: [
    { name: 'Frost', steps: [
      { name: 'Deep cold', cost: 40, note: 'Slows more and stings harder', slow: 0.12, damage: 'x2' },
      { name: 'Wide chill', cost: 60, note: 'Reaches much farther', range: 2 },
      { name: 'Flash freeze', cost: 95, note: 'Freezes monsters solid now and then', freeze: 1, damage: 'x2' }] }] },
  catapult: { name: 'Catapult', cost: 60, damage: 17, every: 2.3, range: 13, splash: 2.5, shot: 'boulder', lob: 3.5, note: 'Heavy rocks that hit groups', paths: [
    { name: 'Giant boulder', steps: [
      { name: 'Giant boulder', cost: 60, note: 'Far more damage, bigger blast', damage: 'x1.9', splash: 0.7 },
      { name: 'Stunning blow', cost: 90, note: 'Stuns everyone it hits', stun: 0.9 },
      { name: 'Mountain drop', cost: 140, note: 'Double damage again', damage: 'x2', splash: 0.6 }] },
    { name: 'Scatter shot', steps: [
      { name: 'Scatter shot', cost: 60, note: 'Throws three smaller rocks', count: 2, damage: 'x0.65' },
      { name: 'Fast reload', cost: 90, note: 'Throws far more often', every: 'x0.6' },
      { name: 'Rockslide', cost: 140, note: 'Five rocks every throw', count: 2, damage: 'x1.15' }] }] },
  brazier: { name: 'Fire brazier', cost: 50, damage: 7, every: 0.5, range: 5.2, burn: 3, aura: true, note: 'Sets everything nearby on fire', paths: [
    { name: 'Wildfire', steps: [
      { name: 'Wildfire', cost: 50, note: 'Fire reaches farther', range: 1.8 },
      { name: 'Slow burn', cost: 75, note: 'Burns twice as long', burn: 3, damage: 'x1.3' },
      { name: 'Firestorm', cost: 120, note: 'Wider still, double damage', range: 1.5, damage: 'x2' }] },
    { name: 'White heat', steps: [
      { name: 'White heat', cost: 50, note: 'Burns more than twice as hot', damage: 'x2.2' },
      { name: 'Melt armour', cost: 75, note: 'Burning monsters take 30% more damage', melt: 0.3 },
      { name: 'Heart of the sun', cost: 120, note: 'Double damage again', damage: 'x2' }] }] },
  ballista: { name: 'Ballista', cost: 70, damage: 38, every: 2.3, range: 16, pierce: 3, shot: 'arrow', big: 2.2, note: 'Long bolts that pierce three in a row', paths: [
    { name: 'Twin bolts', steps: [
      { name: 'Twin bolts', cost: 65, note: 'Fires two bolts', count: 1 },
      { name: 'Fast crank', cost: 95, note: 'Reloads much faster', every: 'x0.6' },
      { name: 'Skewer', cost: 150, note: 'Pierces six in a row', pierce: 3, damage: 'x1.3' }] },
    { name: 'Giant slayer', steps: [
      { name: 'Giant slayer', cost: 65, note: 'Massive damage to bosses', damage: 'x1.4', boss: 2.5 },
      { name: 'Heavy bolt', cost: 95, note: 'Hits much harder', damage: 'x1.8' },
      { name: 'Executioner', cost: 150, note: 'Finishes off weak monsters instantly', damage: 'x1.3', execute: 0.25 }] }] },
  drum: { name: 'War drum', cost: 45, damage: 0, every: 1.1, range: 8, boost: 0.25, aura: true, note: 'Nearby towers attack faster', paths: [
    { name: 'Drum', steps: [
      { name: 'Steady beat', cost: 50, note: 'Towers attack faster still', boost: 0.12 },
      { name: 'War song', cost: 75, note: 'Nearby towers also hit 25% harder', might: 0.25 },
      { name: 'Thunder drum', cost: 115, note: 'More speed, wider reach', boost: 0.18, range: 2 }] }] },
  storm: { name: 'Storm spire', cost: 90, damage: 22, every: 1.35, range: 9, chain: 4, note: 'Lightning that jumps between monsters', paths: [
    { name: 'Forked lightning', steps: [
      { name: 'Forked lightning', cost: 80, note: 'Jumps to seven monsters', chain: 3 },
      { name: 'Rolling thunder', cost: 120, note: 'Strikes much more often', every: 'x0.6' },
      { name: 'Tempest', cost: 175, note: 'Jumps to twelve, hits harder', chain: 5, damage: 'x1.4' }] },
    { name: 'Overload', steps: [
      { name: 'Overload', cost: 80, note: 'Huge bolts at one or two monsters', damage: 'x3.2', chain: -2 },
      { name: 'Shock', cost: 120, note: 'Stuns whatever it strikes', stun: 0.8, damage: 'x1.3' },
      { name: 'Thunder god', cost: 175, note: 'Double damage again', damage: 'x2' }] }] },
};

// Items recharge during a wave. The player taps one, then taps the hill.
export const ITEMS = {
  volley: { name: 'Arrow rain', wait: 22, radius: 3, damage: 16, note: 'Arrows pour down on one spot' },
  flask:  { name: 'Frost flask', wait: 28, radius: 4.2, freeze: 3.5, note: 'Freezes monsters solid for a few seconds' },
  trap:   { name: 'Spike trap', wait: 20, radius: 1.5, damage: 24, uses: 6, note: 'Set it on the track to spike six monsters' },
  bomb:   { name: 'Powder keg', wait: 38, radius: 4.2, damage: 95, note: 'One enormous explosion' },
};

// Winning wave n for the first time unlocks UNLOCKS[n - 1].
export const START_KIT = ['archer', 'volley'];
export const UNLOCKS = ['tribesman', 'flask', 'catapult', 'frost', 'trap', 'brazier', 'ballista', 'drum', 'bomb', 'storm'];

export const HERO = { hp: 120, damage: 7, every: 0.75, range: 23, bow: [20, 35, 60, 95, 140], bowGrowth: 1.45, healCost: 30, heal: 35 };

// Lasting upgrades, bought with the materials bosses drop.
export const WORKSHOP = {
  arrows: { name: 'Sharper arrows', note: 'Your bow does 15% more damage', icon: 'arrow', cost: n => ({ wood: 3 + n * 2, stone: 2 + n * 2, ...(n > 2 ? { crystal: n - 1 } : {}) }) },
  armour: { name: 'Sturdy armour', note: '+15 health in battle', icon: 'hero', cost: n => ({ ore: 3 + n * 2, coal: 2 + n, ...(n > 2 ? { mahogany: n - 1 } : {}) }) },
  pack:   { name: 'Bigger pack', note: 'Items recharge 6% sooner', icon: 'volley', cost: n => ({ wood: 3 + n * 2, coal: 2 + n * 2, ...(n > 1 ? { mahogany: n } : {}) }) },
};
export const WORKSHOP_MAX = 8;

// hit: damage to the player. armour: taken off every hit.
export const MONSTERS = {
  slime:    { name: 'Slime', hp: 13, speed: 2.3, hit: 3, coins: 6, size: 1, split: 'slimelet' },
  slimelet: { name: 'Little slime', model: 'slime', hp: 5, speed: 2.8, hit: 2, coins: 2, size: 0.6 },
  goblin:   { name: 'Goblin', hp: 23, speed: 2.1, hit: 5, coins: 8, size: 0.95 },
  shaman:   { name: 'Goblin shaman', hp: 34, speed: 1.7, hit: 5, coins: 14, size: 1, heals: 0.09 },
  brute:    { name: 'Goblin brute', hp: 78, speed: 1.4, hit: 9, coins: 15, size: 1.1 },
  chief:    { name: 'Goblin Chief', hp: 560, speed: 1, hit: 16, coins: 0, size: 1.9, boss: true, power: 'summon', calls: 'goblin' },
  toad:     { name: 'Bog toad', hp: 15, speed: 2.5, hit: 3, coins: 8, size: 1 },
  ogre:     { name: 'Ogre', hp: 46, speed: 1.55, hit: 8, coins: 13, size: 1.15 },
  mauler:   { name: 'Ogre mauler', hp: 140, speed: 1.2, hit: 14, coins: 22, size: 1.35 },
  king:     { name: 'Ogre King', hp: 880, speed: 0.9, hit: 22, coins: 0, size: 2.1, boss: true, power: 'stomp' },
  imp:      { name: 'Fire imp', hp: 20, speed: 2.5, hit: 4, coins: 9, size: 0.95 },
  golem:    { name: 'Rock golem', hp: 90, speed: 1.1, hit: 11, coins: 20, size: 1.05, armour: 3 },
  titan:    { name: 'Magma Titan', hp: 960, speed: 0.85, hit: 26, coins: 0, size: 1.9, boss: true, armour: 4, power: 'both', calls: 'imp' },
};

// Lanes run from the foot of the hill up to the player at 0, 0, as [x, z]. cast: [monster, how far into the wave it first appears, weight].
export const LANDS = {
  meadow: {
    name: 'Goblin Meadow', start: 9,
    lanes: [[[-9, -48], [-5, -38], [-8, -28], [-3.6, -20], [-4.4, -11.5], [-1.4, -2.6]], [[9, -48], [6, -38], [8, -28], [3.6, -20], [4.4, -11.5], [1.4, -2.6]]],
    pads: [[0, -7.6], [0, -13.6], [0, -21], [-5.4, -6.4], [5.4, -6.4], [-7.5, -16.5], [7.5, -16.5]],
    cast: [['slime', 0, 5], ['goblin', 0.12, 6], ['shaman', 0.4, 1.4], ['brute', 0.5, 2.4]], boss: 'chief',
    loot: { wood: [5, 8, 5], stone: [4, 8, 5], ore: [3, 6, 4], coal: [3, 5, 4] },
  },
  swamp: {
    name: 'Ogre Swamp', start: 15,
    lanes: [[[0, -50], [-8, -40], [7, -31], [-6, -21.5], [5.2, -13.5], [-3.4, -7.4], [0, -2.7]]],
    pads: [[1.6, -21.2], [5.8, -19.4], [-5, -14], [4.6, -7], [-6.4, -3.8], [-4.4, -27]],
    cast: [['toad', 0, 5], ['ogre', 0.12, 5], ['mauler', 0.55, 2]], boss: 'king',
    loot: { mahogany: [2, 4, 6], ore: [4, 7, 4], coal: [3, 6, 4], wood: [4, 7, 2], stone: [4, 7, 2] },
  },
  canyon: {
    name: 'Ember Canyon', start: 10,
    lanes: [[[-10, -47], [-7, -36], [2, -29], [7, -21], [3.4, -13], [1.4, -2.6]], [[7, -49], [7.5, -37], [-1, -31], [-7, -23], [-4, -13], [-1.4, -2.6]]],
    pads: [[0, -8], [0, -15], [0, -22.6], [5.8, -7.2], [-5.8, -7.2], [7.8, -14], [-8, -15.4]],
    cast: [['imp', 0, 6], ['golem', 0.25, 1.9], ['mauler', 0.7, 0.8]], boss: 'titan',
    loot: { crystal: [2, 4, 6], coal: [5, 8, 4], ore: [4, 8, 4], stone: [4, 8, 3], mahogany: [1, 3, 2] },
  },
};
const ORDER = ['meadow', 'swamp', 'canyon'];
export const landFor = wave => (wave <= 9 ? ORDER[Math.floor((wave - 1) / 3)] : ORDER[(wave - 1) % 3]);
export const waveSeconds = wave => 52 + Math.min(wave, 9) * 4;      // time before the boss arrives
export const waveHealth = wave => 1 + (wave - 1) * 0.09 + Math.max(0, wave - 6) ** 1.4 * 0.05;
