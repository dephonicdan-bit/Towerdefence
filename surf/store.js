// What the player has: coins, unlocked items, settings and best time. Kept in this browser only.
import { SHOP } from './items.js';
const KEY = 'surf-save', OLD_BEST = 'surf-blueprint-best-2';

export function cleanSave(raw) {
  const o = raw && typeof raw === 'object' ? raw : {}, set = o.settings || {};
  const num = (v, low, high, or) => Number.isFinite(v) ? Math.max(low, Math.min(high, v)) : or;
  const save = {
    coins: Math.floor(num(o.coins, 0, 1e9, 0)), best: num(o.best, 1, 9999, null), owned: {}, using: {},
    settings: {
      sensitivity: num(set.sensitivity, 0, 100, 50), behind: set.behind === true, ring: set.ring !== false, tilt: set.tilt !== false,
      music: num(set.music, 0, 100, 60), effects: num(set.effects, 0, 100, 80),
    },
  };
  for (const kind in SHOP) {
    const ids = SHOP[kind].map(i => i.id), had = Array.isArray(o.owned?.[kind]) ? o.owned[kind] : [];
    save.owned[kind] = ids.filter((id, i) => i === 0 || had.includes(id));
    save.using[kind] = save.owned[kind].includes(o.using?.[kind]) ? o.using[kind] : ids[0];
  }
  return save;
}
// Unlocks and equips an item. Returns false and changes nothing if there are not enough coins.
export function unlock(save, kind, id) {
  const item = SHOP[kind].find(i => i.id === id);
  if (!item) return false;
  if (!save.owned[kind].includes(id)) {
    if (save.coins < item.price) return false;
    save.coins -= item.price; save.owned[kind].push(id);
  }
  save.using[kind] = id;
  return true;
}
export function load() {
  try {
    const save = cleanSave(JSON.parse(localStorage.getItem(KEY) || 'null'));
    save.best ??= Number(localStorage.getItem(OLD_BEST)) || null;
    return save;
  } catch { return cleanSave(null); }
}
export function store(save) { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* storage can be off */ } }
