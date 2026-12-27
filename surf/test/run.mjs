// node surf/test/run.mjs  Plays the course and checks it can be finished and the target is fair.
import assert from 'node:assert/strict';
import { buildCourse, TIME_TO_BEAT } from '../course.js';
import { Surfer, TUNE } from '../physics.js';
import { play, DT } from './bot.mjs';
const course = buildCourse();
const report = (name, r) => console.log(`${name.padEnd(30)} ${r.time.toFixed(2)}s  falls ${r.falls}  top ${(r.top * 40).toFixed(0)}  perfect landings ${r.lands.filter(l => l.angle < TUNE.perfectAngle).length}`);

const safe = play(course, { height: 3 }), low = play(course, { height: 9 }), skilled = play(course, { height: 9, flare: 0.1 });
report('rides high and safe', safe); report('rides low', low); report('rides low, matches landings', skilled);
for (const r of [safe, low, skilled]) assert(r.done && r.falls === 0, 'a steady player finishes without falling');
assert(low.time < safe.time, 'riding low is faster');
assert(skilled.time < low.time, 'landing along the slope is faster');
assert(safe.time > TIME_TO_BEAT && skilled.time < TIME_TO_BEAT, 'target needs skill but is reachable');
for (let i = 0; i < course.ramps.length; i++) assert(play(course, { from: i }).falls === 0, `can carry on after falling on ramp ${i + 1}`);

const shaky = play(course, { height: 5, error: 0.3, seed: 7 }); report('shaky thumb', shaky); assert(shaky.done);

const idle = new Surfer(course); for (let i = 0; i < 1200; i++) idle.step(DT, 0);
assert(idle.falls > 0 && !idle.done, 'doing nothing gets you nowhere');
console.log('all checks passed');
