// node surf/test/run.mjs  Plays the course and checks it can be finished and the target is fair.
import assert from 'node:assert/strict';
import { buildCourse } from '../course.js';
import { SHOP, RANKS, rankFor, coinsFor, NO_RANK_COINS } from '../items.js';
import { Surfer, TUNE } from '../physics.js';
import { play, DT } from './bot.mjs';
const course = buildCourse();
const report = (name, r) => console.log(`${name.padEnd(30)} ${r.time.toFixed(2)}s  falls ${r.falls}  top ${(r.top * 40).toFixed(0)}  perfect landings ${r.lands.filter(l => l.angle < TUNE.perfectAngle).length}`);

const safe = play(course, { height: 3 }), low = play(course, { height: 9 }), skilled = play(course, { height: 9, flare: 0.1 });
report('rides high and safe', safe); report('rides low', low); report('rides low, matches landings', skilled);
for (const r of [safe, low, skilled]) assert(r.done && r.falls === 0, 'a steady player finishes without falling');
assert(low.time < safe.time, 'riding low is faster');
assert(skilled.time < low.time, 'landing along the slope is faster');
assert(rankFor(safe.time)?.id !== 'gold' && rankFor(safe.time), 'a safe run earns a medal, but not gold');
assert.equal(rankFor(skilled.time)?.id, 'gold', 'gold is reachable');
for (let i = 0; i < course.ramps.length; i++) assert(play(course, { from: i }).falls === 0, `can carry on after falling on ramp ${i + 1}`);

const shaky = play(course, { height: 5, error: 0.3, seed: 7 }); report('shaky thumb', shaky); assert(shaky.done);

const idle = new Surfer(course); for (let i = 0; i < 1200; i++) idle.step(DT, 0);
assert(idle.falls > 0 && !idle.done, 'doing nothing gets you nowhere');
// shop and saves
const { cleanSave, unlock } = await import('../store.js');
const save = cleanSave({ coins: 250, owned: { characters: ['gone'] }, using: { weapons: 'axe' }, settings: { music: 'loud' } });
assert.deepEqual(save.owned, { characters: ['rider'], weapons: ['knife'] }, 'unknown items are dropped');
assert.equal(save.using.weapons, 'knife', 'cannot use what you do not own'); assert.equal(save.settings.music, 60);
assert(unlock(save, 'weapons', 'axe') && save.coins === 50 && save.using.weapons === 'axe');
assert(!unlock(save, 'weapons', 'katana') && save.coins === 50 && save.using.weapons === 'axe', 'too few coins changes nothing');
assert(unlock(save, 'weapons', 'knife') && unlock(save, 'weapons', 'axe') && save.coins === 50, 'never charged twice');
for (const kind in SHOP) { assert.equal(SHOP[kind][0].price, 0); assert.equal(new Set(SHOP[kind].map(i => i.id)).size, SHOP[kind].length); }
for (const r of RANKS) { assert.equal(rankFor(r.time), r); assert(coinsFor(r.time) > coinsFor(r.time + 0.01), r.name + ' pays more than the rank below'); }
assert.equal(coinsFor(999), NO_RANK_COINS);
console.log('all checks passed');
