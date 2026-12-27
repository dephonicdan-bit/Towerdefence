// The course, as a list of ramps. Each one is placed from the end of the last, along the line a
// typical run flies, so you can change one ramp without having to move the rest by hand.
//   side    1 = ridge on your right (hold right), -1 = ridge on your left (hold left)
//   length  metres along the ramp       turn    degrees it bends, + is right
//   slope   [start, end], - is downhill gap     metres of air before it
//   shift   metres sideways from the previous line, + is right
import { TUNE, ridgeAt, forward, right } from './physics.js';

export const TIME_TO_BEAT = 42;

const LIST = [
  { side: 1, length: 95, slope: [-0.32, 0.02] },
  { side: -1, length: 95, slope: [-0.32, 0.06], gap: 20 },
  { side: 1, length: 110, slope: [-0.32, 0.08], gap: 22, turn: -25 },
  { side: -1, length: 110, slope: [-0.32, 0.1], gap: 25, turn: 35 },
  { side: -1, length: 100, slope: [-0.32, 0.1], gap: 28, shift: 7 },
  { side: 1, length: 130, slope: [-0.32, 0.14], gap: 28, turn: -50 },
  { side: 1, length: 100, slope: [-0.32, 0.14], gap: 30, shift: -7 },
  { side: -1, length: 140, slope: [-0.32, 0.18], gap: 32, turn: 55 },
  { side: 1, length: 110, slope: [-0.34, 0.16], gap: 34, shift: 4 },
  { side: -1, length: 110, slope: [-0.34, 0.18], gap: 36, shift: -4 },
  { side: 1, length: 150, slope: [-0.34, 0.2], gap: 38, turn: -45 },
  { side: -1, length: 120, slope: [-0.4, 0.12], gap: 40 },
];

const CLEARANCE = 6; // metres you drop onto the next ramp; more is easier to reach, harder to land well
const HALF = 13, STEEP = 4 / 3, LINE = 6; // 53 degrees; anything under 45.6 could be stood on

export function buildCourse() {
  const ramps = [], start = 20;
  let at = { x: 0, y: 0, z: 0 }, heading = 0, energy = start * start, exit = 0;
  const drag = metres => { energy *= Math.exp(-2 * TUNE.drag * metres); };
  for (const o of LIST) {
    const { side, length, slope: [slope0, slope1], gap = 0, shift = 0, turn = 0 } = o;
    const speed = Math.sqrt(energy) * 0.92; // leave room for runs slower than the ideal one
    if (ramps.length) {
      const f = forward(heading), q = right(heading), t = gap / speed;
      const drop = exit * gap - TUNE.gravity * t * t / 2 - CLEARANCE;
      at = { x: at.x + f.x * gap + q.x * shift, y: at.y + drop, z: at.z + f.z * gap + q.z * shift };
      energy -= 2 * TUNE.gravity * drop; drag(gap);
    }
    const q = right(heading);
    const r = {
      side, length, slope0, slope1, heading, curve: turn * Math.PI / 180 / length,
      half: HALF, steep: STEEP, line: LINE, spawnSpeed: Math.max(start, Math.sqrt(energy) * 0.9),
      x: at.x + q.x * side * LINE, y: at.y + LINE * STEEP, z: at.z + q.z * side * LINE,
    };
    ramps.push(r);
    const end = ridgeAt(r, length), e = right(end.heading);
    energy -= 2 * TUNE.gravity * (end.y - r.y); drag(length);
    heading = end.heading; exit = slope1;
    at = { x: end.x - e.x * side * LINE, y: end.y - LINE * STEEP, z: end.z - e.z * side * LINE };
  }
  const f = forward(heading), low = r => Math.min(...[0, 0.25, 0.5, 0.75, 1].map(k => ridgeAt(r, r.length * k).y)) - HALF * STEEP;
  return {
    ramps,
    finish: { x: at.x + f.x * 40, y: at.y, z: at.z + f.z * 40, heading, radius: 32 },
    floorAfter: ramps.map((r, i) => Math.min(low(r), low(ramps[i + 1] || r)) - 12),
  };
}
