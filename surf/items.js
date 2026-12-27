// Everything the shop sells, and the coins each rank pays. Change prices, times and coins here.
//
// Each id is also the name of the model in art/: characters in hands.py and figures.py, weapons in
// weapons.py. The first item in each list is free. Keep an id once it is out: saves refer to it.
export const SHOP = {
  characters: [
    { id: 'rider', name: 'Rider', price: 0 },
    { id: 'tyson', name: 'Tyson', price: 300 },
    { id: 'claudia', name: 'Claudia', price: 450 },
    { id: 'cynthia', name: 'Cynthia', price: 600 },
  ],
  weapons: [
    { id: 'knife', name: 'Knife', price: 0 },
    { id: 'axe', name: 'Axe', price: 200 },
    { id: 'katana', name: 'Katana', price: 350 },
    { id: 'saber', name: 'Light saber', price: 500 },
  ],
};

// Best first. A time at or under `time` seconds earns the rank and its coins, every run.
export const RANKS = [
  { id: 'gold', name: 'Gold', time: 34, coins: 120 },
  { id: 'silver', name: 'Silver', time: 37, coins: 80 },
  { id: 'bronze', name: 'Bronze', time: 42, coins: 50 },
];
export const NO_RANK_COINS = 20; // for finishing slower than bronze

export const rankFor = time => RANKS.find(r => time <= r.time) || null;
export const coinsFor = time => rankFor(time)?.coins ?? NO_RANK_COINS;
