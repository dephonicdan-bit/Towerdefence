// A simple player. height: metres from the ridge it rides at (bigger = lower on the ramp). In the air it aims for the usual line.
// error: random steering noise, to stand in for a thumb.
import { Surfer, locate, ridgeAt, forward, right } from '../physics.js';
export const DT = 1 / 120;
export function steerFor(g, course, height, flare = 0) {
  const clamp = v => Math.max(-1, Math.min(1, v));
  if (g.on) {
    const want = height - Math.abs(g.on.d);               // + means we are too high
    return -g.on.side * clamp(0.62 - want * 0.12 - (g.v.x * g.on.up.x + g.v.y * g.on.up.y + g.v.z * g.on.up.z) * 0.08);
  }
  // a good player drifts down-slope just before touching, to match the angle of the ramp
  const landing = flare && g.air > 0.2 && g.predict();
  if (landing && landing.t < flare) return course.ramps[landing.ramp].side * -1;
  // in the air: aim for the riding line a little way onto the next ramp
  let r = course.ramps[g.ramp], h = locate(r, g.p);
  if (!h || h.s > r.length - 5) { r = course.ramps[g.ramp + 1]; h = r && locate(r, g.p); }
  if (!r) return 0;
  const e = ridgeAt(r, h ? h.s + 25 : 18), q = right(e.heading);
  const tx = e.x - q.x * r.side * r.line - g.p.x, tz = e.z - q.z * r.side * r.line - g.p.z;
  const want = Math.atan2(tx, -tz), have = Math.atan2(g.v.x, -g.v.z);
  const off = Math.atan2(Math.sin(want - have), Math.cos(want - have));
  return clamp(off * 5);
}
export function play(course, { height = 5.5, error = 0, flare = 0, seed = 1, from = 0, log } = {}) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const g = new Surfer(course); g.spawn(from);
  let noise = 0, steer = 0, n = 0; const lands = [];
  while (!g.done && g.time < 180) {
    if (n++ % 12 === 0) { noise = noise * 0.8 + rnd() * error; steer = Math.max(-1, Math.min(1, steerFor(g, course, height, flare) + noise)); }
    if (!error) steer = steerFor(g, course, height, flare);
    for (const e of g.step(DT, steer)) { if (e.type === 'land') lands.push(e); log?.(e, g); }
  }
  return { time: g.time, falls: g.falls, done: g.done, top: g.topSpeed, lands };
}
