// All tunable numbers live here: materials, recipes, structures, enemies, landscapes.

export const MATERIALS = {
  wood: 'Wood', stone: 'Stone', coal: 'Coal', ore: 'Iron ore',
  bar: 'Steel bar', screws: 'Screws', mahogany: 'Mahogany',
};

export const START_BAG = { wood: 6, stone: 4 };

// Things that stand in the home. `where` is 'in' (house floor) or 'out' (garden).
export const ITEMS = {
  smithy:  { name: 'Blacksmith table', where: 'in', comfort: 0, once: true },
  furnace: { name: 'Furnace', where: 'in', comfort: 0, once: true },
  seat:    { name: 'Wooden seat', where: 'in', comfort: 4,
             upgrade: { name: 'Mahogany seat', cost: { mahogany: 3, screws: 2 }, comfort: 10 } },
  table:   { name: 'Wooden table', where: 'in', comfort: 4,
             upgrade: { name: 'Mahogany table', cost: { mahogany: 4, screws: 2 }, comfort: 10 } },
  lantern: { name: 'Lantern', where: 'any', comfort: 3 },
  planter: { name: 'Flower planter', where: 'out', comfort: 2 },
  birch:   { name: 'Birch tree', where: 'out', comfort: 3 },
  pond:    { name: 'Garden pond', where: 'out', comfort: 5 },
};

// `at` is where it is made: 'hand', 'smithy' or 'furnace'.
export const RECIPES = [
  { id: 'smithy', at: 'hand', cost: { wood: 6, stone: 4 }, item: 'smithy', note: 'Unlocks metalwork and furniture' },
  { id: 'planter', at: 'hand', cost: { wood: 2 }, item: 'planter', note: 'For the garden' },
  { id: 'birch', at: 'hand', cost: { wood: 4 }, item: 'birch', note: 'For the garden' },
  { id: 'pond', at: 'hand', cost: { stone: 6 }, item: 'pond', note: 'For the garden' },
  { id: 'expand', at: 'hand', cost: { wood: 16, stone: 10, screws: 4 }, flag: 'expanded', name: 'Bigger house', note: 'Eight more floor tiles' },
  { id: 'furnace', at: 'smithy', cost: { stone: 10 }, item: 'furnace', note: 'Smelts ore and coal into bars' },
  { id: 'screws', at: 'smithy', cost: { bar: 1 }, gives: { screws: 4 }, note: 'Makes four' },
  { id: 'seat', at: 'smithy', cost: { wood: 4, screws: 4 }, item: 'seat', note: 'Upgrade it later with mahogany' },
  { id: 'table', at: 'smithy', cost: { wood: 5, screws: 2 }, item: 'table', note: 'Upgrade it later with mahogany' },
  { id: 'lantern', at: 'smithy', cost: { bar: 1, coal: 1 }, item: 'lantern', note: 'Goes indoors or outdoors' },
  { id: 'catapult', at: 'smithy', cost: { wood: 6, bar: 2 }, flag: 'catapult', plan: true },
  { id: 'ballista', at: 'smithy', cost: { wood: 8, bar: 2, screws: 4 }, flag: 'ballista', plan: true },
  { id: 'brazier', at: 'smithy', cost: { stone: 8, coal: 8, bar: 1 }, flag: 'brazier', plan: true },
  { id: 'drum', at: 'smithy', cost: { wood: 6, mahogany: 3, screws: 4 }, flag: 'drum', plan: true },
  { id: 'storm', at: 'smithy', cost: { bar: 4, mahogany: 4, screws: 6 }, flag: 'storm', plan: true },
  { id: 'bar', at: 'furnace', cost: { ore: 3, coal: 2 }, gives: { bar: 1 }, seconds: 6, note: 'Six seconds to smelt' },
];

// Battle structures. Bought with coins, gone when the wave ends. `locked` ones need plans crafted at the blacksmith table.
export const TOWERS = {
  archer:   { name: 'Archer tower', cost: 30, up: [35, 60, 95], damage: 7, every: 0.85, range: 10, note: 'Quick shots at one enemy' },
  frost:    { name: 'Frost totem', cost: 40, up: [40, 60, 90], damage: 3, every: 0.5, range: 6, slow: 0.4, note: 'Slows everything nearby' },
  catapult: { name: 'Catapult', cost: 60, up: [55, 85, 130], damage: 16, every: 2.3, range: 13, splash: 2.6, note: 'Heavy rocks that hit groups', locked: true },
  ballista: { name: 'Ballista', cost: 70, up: [60, 95, 140], damage: 40, every: 2.4, range: 16, pierce: 3, note: 'Long-range bolts that pierce three in a row', locked: true },
  brazier:  { name: 'Fire brazier', cost: 50, up: [45, 70, 110], damage: 7, every: 0.5, range: 5.5, burn: 3, note: 'Sets everything nearby on fire', locked: true },
  drum:     { name: 'War drum', cost: 45, up: [50, 80, 120], damage: 0, every: 1.2, range: 8.5, boost: 0.25, note: 'Makes nearby towers attack faster', locked: true },
  storm:    { name: 'Storm spire', cost: 90, up: [80, 120, 170], damage: 22, every: 1.4, range: 9, chain: 4, note: 'Lightning that jumps between four enemies', locked: true },
};
export const TOWER_GROWTH = 1.6;   // damage multiplier per level

export const HERO = { hp: 100, damage: 5, every: 0.8, range: 23, bowCosts: [20, 35, 60, 95, 140], bowGrowth: 1.4, healCost: 30, heal: 35 };

export const ENEMIES = {
  slime:  { name: 'Slime', hp: 10, speed: 2.3, hit: 3, coins: 8, size: 0.8 },
  goblin: { name: 'Goblin', hp: 22, speed: 2.0, hit: 5, coins: 9, size: 0.85 },
  brute:  { name: 'Goblin brute', hp: 70, speed: 1.35, hit: 9, coins: 15, size: 1.15 },
  chief:  { name: 'Goblin Chief', hp: 640, speed: 0.95, hit: 16, coins: 0, size: 2, boss: true },
  toad:   { name: 'Bog toad', hp: 14, speed: 2.6, hit: 4, coins: 8, size: 0.8 },
  ogre:   { name: 'Ogre', hp: 52, speed: 1.45, hit: 9, coins: 14, size: 1.25 },
  mauler: { name: 'Ogre mauler', hp: 130, speed: 1.15, hit: 14, coins: 24, size: 1.5 },
  king:   { name: 'Ogre King', hp: 1000, speed: 0.85, hit: 22, coins: 0, size: 2.4, boss: true },
};

// Lanes run from the far edge of the map up to the hilltop, as [x, z]. The player stands at 0, 0.
export const MAPS = {
  meadow: {
    name: 'Goblin Meadow', blurb: 'Slimes and goblins charge up two tracks.',
    lanes: [
      [[-9, -48], [-5, -38], [-8, -28], [-3.6, -20], [-4.4, -11.5], [-1.2, -2.1]],
      [[9, -48], [6, -38], [8, -28], [3.6, -20], [4.4, -11.5], [1.2, -2.1]],
    ],
    pads: [[0, -7.6], [0, -13.6], [0, -21], [-5, -6.4], [5, -6.4], [-7.4, -16.5], [7.4, -16.5]],
    // `from` is how far through the wave (0 to 1) a monster starts to appear.
    cast: [{ type: 'slime', from: 0, weight: 5 }, { type: 'goblin', from: 0.18, weight: 5 }, { type: 'brute', from: 0.55, weight: 2 }],
    boss: 'chief', start: 7,   // start: how far along the lane monsters appear
    loot: { wood: [5, 8, 5], stone: [4, 8, 5], ore: [3, 6, 4], coal: [3, 5, 4] },   // [min, max, weight]
  },
  swamp: {
    name: 'Ogre Swamp', blurb: 'Ogres wade up one long, winding causeway.',
    lanes: [[[0, -50], [-8, -40], [7, -31], [-6, -21.5], [5.2, -13.5], [-3.4, -7], [0, -2.1]]],
    pads: [[1.6, -21.2], [5.6, -19.4], [-5, -14], [4.4, -7], [-5, -3.2], [-4.4, -27]],
    cast: [{ type: 'toad', from: 0, weight: 5 }, { type: 'ogre', from: 0.15, weight: 5 }, { type: 'mauler', from: 0.6, weight: 2 }],
    boss: 'king', start: 16,
    loot: { mahogany: [2, 4, 6], ore: [4, 7, 4], coal: [3, 6, 4], wood: [4, 7, 2], stone: [4, 7, 2] },
  },
};
export const WAVE_SECONDS = 85;    // time before the boss arrives
export const WAVE_GROWTH = 0.18;    // extra monster health per wave number
