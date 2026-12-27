// Surf movement. No rendering in here, so test/run.mjs can play the course in Node.
// Units are metres and seconds. The HUD multiplies speed by 40 to show Counter-Strike units.
//
// The rules, following Source engine surfing:
//  - Ramps are too steep to stand on and have no friction. Gravity turns height into speed.
//  - Touching a ramp removes only the part of your velocity that points into it, so landing
//    along the slope keeps your speed and slamming into it does not.
//  - Steering turns you without costing speed. Steering into a ramp holds you up on it.
// Ours, not Source's: the landing bonus, a little air resistance so speed settles, and help for
// thumbs. Any touch towards a ramp keeps you on it, and in the air you drift towards the next one.
// Let go, or steer away, and you still fall.
export const TUNE = {
  gravity: 20,
  steerAccel: 46,     // sideways push on a ramp at full steer
  airAccel: 30,       // sideways push in the air at full steer
  climbDamping: 2.5,  // higher = steadier height while steering into a ramp
  lightHold: 0.45,    // hold you get from the lightest touch towards a ramp: a slow slide down it
  edgeMargin: 5,      // while you hold at all, how far above the bottom edge you are kept
  airAssist: 0.7,     // how strongly you drift towards the next ramp; your own steering wins
  edgeForgive: 5,     // metres below the front edge of a ramp that still count as landing on it
  ridgeMargin: 4,     // how far below the ridge full steer settles
  drag: 0.001,       // air resistance, times speed squared; keeps late ramps readable
  radius: 0.9,
  maxSpeed: 87.5,     // 3500 units, Counter-Strike's usual limit
  minAirTime: 0.3,    // shorter hops do not count as landings
  perfectAngle: 9, perfectBonus: 4,
  cleanAngle: 14, cleanBonus: 2,
  hardAngle: 20,
};
export const UNITS = 40;

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = a => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
export const forward = h => ({ x: Math.sin(h), y: 0, z: -Math.cos(h) });
export const right = h => ({ x: Math.cos(h), y: 0, z: Math.sin(h) });

// A point on the ridge of a ramp, s metres along it.
export function ridgeAt(r, s) {
  const h = r.heading + r.curve * s;
  let x, z;
  if (Math.abs(r.curve) < 1e-6) {
    const f = forward(r.heading); x = r.x + f.x * s; z = r.z + f.z * s;
  } else {
    const a = right(r.heading), b = right(h);
    x = r.x + (a.x - b.x) / r.curve; z = r.z + (a.z - b.z) / r.curve;
  }
  return { x, z, y: r.y + r.slope0 * s + (r.slope1 - r.slope0) * s * s / (2 * r.length), heading: h };
}

// Where p sits relative to a ramp: s along it, d to the right of the ridge, and the surface there.
export function locate(r, p) {
  let s, d;
  if (Math.abs(r.curve) < 1e-6) {
    const f = forward(r.heading), q = right(r.heading), dx = p.x - r.x, dz = p.z - r.z;
    s = dx * f.x + dz * f.z; d = dx * q.x + dz * q.z;
  } else {
    const R = 1 / r.curve, q = right(r.heading);
    const wx = p.x - r.x - q.x * R, wz = p.z - r.z - q.z * R, k = -Math.sign(R);
    const len = Math.hypot(wx, wz);
    let turn = Math.atan2(k * wz, k * wx) - r.heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    s = turn * R; d = R + k * len;
  }
  if (s < 0 || s > r.length || Math.abs(d) > r.half) return null;
  const c = ridgeAt(r, s), side = d < 0 ? -1 : 1;
  const pitch = r.slope0 + (r.slope1 - r.slope0) * s / r.length;
  const f = forward(c.heading), q = right(c.heading);
  const n = norm({ x: -f.x * pitch + q.x * side * r.steep, y: 1, z: -f.z * pitch + q.z * side * r.steep });
  const along = norm({ x: f.x, y: pitch, z: f.z });
  let up = cross(n, along); if (up.y < 0) up = { x: -up.x, y: -up.y, z: -up.z };
  return { s, d, side, n, up, height: c.y - Math.abs(d) * r.steep, base: c.y - r.half * r.steep };
}

export class Surfer {
  constructor(course) { this.course = course; this.reset(); }

  reset() { this.time = 0; this.falls = 0; this.topSpeed = 0; this.done = false; this.spawn(0); }

  // Every ramp you touch becomes the place you restart from after a fall.
  spawn(i) {
    const r = this.course.ramps[i], c = ridgeAt(r, 3), q = right(c.heading), f = forward(c.heading);
    const d = -r.side * r.line, v = r.spawnSpeed;
    this.ramp = i; this.on = null; this.air = 0; this.blocked = false;
    this.p = { x: c.x + q.x * d, y: c.y - r.line * r.steep + 3, z: c.z + q.z * d };
    this.v = { x: f.x * v, y: r.slope0 * v, z: f.z * v };
  }

  get speed() { return Math.hypot(this.v.x, this.v.y, this.v.z); }

  setSpeed(to) { const k = to / (this.speed || 1); this.v.x *= k; this.v.y *= k; this.v.z *= k; }

  // steer: -1 (left) to 1 (right). Returns what happened: land, fall or finish.
  step(dt, steer) {
    const { p, v } = this, T = TUNE, events = [];
    if (this.done) return events;
    this.time += dt;
    const was = { ...p };
    v.y -= T.gravity * dt;

    const on = this.on;
    // d < 0 means the ridge is on the right, so steering right is steering into the ramp.
    let into = on ? -on.side * steer : 0;
    if (into > 0.05) into = T.lightHold + (1 - T.lightHold) * into;
    if (on && into > 0) {
      const before = this.speed, u = dot(v, on.up);
      let next = u + into * T.steerAccel * on.n.y * dt;
      next -= next * T.climbDamping * into * dt;
      const slant = Math.abs(on.d) * Math.hypot(1, on.steep) - T.ridgeMargin;
      next = Math.min(next, 2.5 * slant);
      const room = (on.half - Math.abs(on.d)) * Math.hypot(1, on.steep) - T.edgeMargin;
      next = Math.max(next, Math.min(3, -2.5 * room));
      v.x += on.up.x * (next - u); v.y += on.up.y * (next - u); v.z += on.up.z * (next - u);
      this.setSpeed(before); // steering changes direction, never speed
    } else {
      const turn = on ? steer : Math.max(-1, Math.min(1, steer + this.assist() * (1 - 0.7 * Math.abs(steer))));
      const h = Math.hypot(v.x, v.z);
      if (h > 0.5) {
        const a = Math.max(-0.1, Math.min(turn * (on ? T.steerAccel : T.airAccel) * dt / h, 0.1));
        const c = Math.cos(a), s = Math.sin(a), x = v.x;
        v.x = x * c - v.z * s; v.z = x * s + v.z * c;
      }
    }
    this.setSpeed(this.speed * (1 - T.drag * this.speed * dt));
    if (this.speed > T.maxSpeed) this.setSpeed(T.maxSpeed);
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;

    this.on = null;
    for (let i = 0; i < this.course.ramps.length && !this.blocked; i++) {
      const r = this.course.ramps[i], hit = locate(r, p);
      if (!hit || p.y < hit.base) continue;
      const gap = (p.y - hit.height) * hit.n.y - T.radius;
      if (gap > 0) continue;
      if (gap < (hit.s < 12 ? -T.edgeForgive : -2.5)) { // ran into the end of a ramp instead of landing on it
        this.blocked = true; v.x *= -0.1; v.z *= -0.1; events.push({ type: 'crash' }); break;
      }
      p.x -= hit.n.x * gap; p.y -= hit.n.y * gap; p.z -= hit.n.z * gap;
      const push = dot(v, hit.n);
      if (push < 0) {
        const before = this.speed, angle = Math.asin(Math.min(1, -push / (before || 1))) * 180 / Math.PI;
        v.x -= hit.n.x * push; v.y -= hit.n.y * push; v.z -= hit.n.z * push;
        if (this.air > T.minAirTime) {
          const bonus = angle < T.perfectAngle ? T.perfectBonus : angle < T.cleanAngle ? T.cleanBonus : 0;
          if (bonus) this.setSpeed(Math.min(T.maxSpeed, before + bonus)); // before: a good landing loses nothing
          events.push({ type: 'land', ramp: i, angle, change: this.speed - before });
        }
      }
      this.on = { ...hit, steep: r.steep, half: r.half, ramp: i };
      this.ramp = Math.max(this.ramp, i); this.air = 0;
      break;
    }
    if (!this.on) this.air += dt;
    this.topSpeed = Math.max(this.topSpeed, this.speed);

    const F = this.course.finish, f = forward(F.heading);
    const a = (was.x - F.x) * f.x + (was.z - F.z) * f.z, b = (p.x - F.x) * f.x + (p.z - F.z) * f.z;
    if (a < 0 && b >= 0 && Math.hypot(p.x - F.x, p.y - F.y, p.z - F.z) < F.radius) {
      this.time -= dt * b / (b - a); // exact crossing time, not the end of the step
      this.done = true; events.push({ type: 'finish', time: this.time }); return events;
    }
    if (p.y < this.course.floorAfter[this.ramp]) {
      this.falls++; this.spawn(this.ramp); events.push({ type: 'fall' });
    }
    return events;
  }

  // Steering that would line you up with the next ramp, scaled to a gentle nudge.
  assist() {
    let r = this.course.ramps[this.ramp], h = r && locate(r, this.p);
    if (!h || h.s > r.length - 5) { r = this.course.ramps[this.ramp + 1]; h = r && locate(r, this.p); }
    if (!r || this.blocked) return 0;
    const e = ridgeAt(r, h ? h.s + 25 : 18), q = right(e.heading);
    const want = Math.atan2(e.x - q.x * r.side * r.line - this.p.x, this.p.z - e.z + q.z * r.side * r.line);
    const off = want - Math.atan2(this.v.x, -this.v.z);
    return Math.max(-1, Math.min(1, Math.atan2(Math.sin(off), Math.cos(off)) * 5)) * TUNE.airAssist;
  }

  // Where you would land with no more steering, and at what angle.
  predict() {
    if (this.on || this.blocked) return null;
    const p = { ...this.p }, v = { ...this.v }, dt = 1 / 60;
    for (let t = 0; t < 3; t += dt) {
      v.y -= TUNE.gravity * dt; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
      for (let i = 0; i < this.course.ramps.length; i++) {
        const hit = locate(this.course.ramps[i], p);
        if (!hit || p.y < hit.base) continue;
        const gap = (p.y - hit.height) * hit.n.y - TUNE.radius;
        if (gap > 0) continue;
        if (gap < -2.5) return null;
        const angle = Math.asin(Math.max(0, Math.min(1, -dot(v, hit.n) / Math.hypot(v.x, v.y, v.z)))) * 180 / Math.PI;
        return { ramp: i, x: p.x, y: hit.height, z: p.z, n: hit.n, angle, t };
      }
    }
    return null;
  }
}
