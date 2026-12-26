// The cozy side: a cutaway house and garden you furnish. Holds the 3D scene only; crafting rules are in main.js.
import * as THREE from 'three';
import { box, ball, cyl, cone, mesh, seeded, clamp, lerp, sky, Sparks } from './kit.js';
import { ITEMS } from './data.js';
import { actor, animateWalk, object } from './models.js';

const v = new THREE.Vector3(), w = new THREE.Vector3();

export class Home {
  // save: { placed: [{ id, x, z, turn, level }], expanded }
  constructor(save, on) {
    Object.assign(this, { save, on });
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(30, 1, 1, 260);
    this.orbit = 0.32; this.zoom = 1; this.time = 0; this.placing = null;
    this.scene.background = null;
    this.scene.add(sky([[-1, 0x7fae63], [-0.3, 0x8dba6b], [0.05, 0xffd9a8], [0.4, 0x9fd0df], [1, 0x5aa6cf]]));
    this.scene.fog = new THREE.Fog(0xb9c98a, 46, 95);
    this.scene.add(new THREE.HemisphereLight(0xfff1dc, 0x8f7a55, 1.5));
    const sun = new THREE.DirectionalLight(0xffe3b0, 2.9); sun.position.set(-9, 13, 10); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 }); this.scene.add(sun);
    this.fire = new THREE.PointLight(0xff8a3a, 0, 5, 1.6); this.scene.add(this.fire);
    this.hero = actor('hero'); this.hero.scale.setScalar(0.72); this.hero.position.set(0, 0, 1); this.scene.add(this.hero); this.goal = null;
    this.items = new THREE.Group(); this.scene.add(this.items);
    this.tiles = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.88, 0.88).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.55, depthWrite: false }), 80);
    this.tiles.count = 0; this.tiles.frustumCulled = false; this.scene.add(this.tiles);
    this.sparks = new Sparks(this.scene, 90);
    this.build(); this.refresh();
  }

  get half() { return this.save.expanded ? 3 : 2; }    // house reaches from -half to +half tiles

  build() {
    if (this.shell) { this.scene.remove(this.shell); this.shell.geometry.dispose(); }
    const rnd = seeded(42), W = this.half + 0.5, parts = [], oak = [0xb98a58, 0xad7d4d, 0xc49766], wall = 0xf0dfba, beam = 0x7a4e2b, H = 2.3;
    // Lawn
    parts.push([cyl(46, 46, 0.4, 40), 0x86b34d, [0, -0.32, 0]], [cyl(6.9, 7.1, 0.16, 26), 0x93c057, [0, -0.13, 0.4]]);
    // Floorboards and walls; the front is cut low so you can see in
    for (let x = -W; x < W - 0.01; x += 0.5) for (let i = 0; i < 2; i++) parts.push([box(0.48, 0.1, 1.98), oak[Math.floor(rnd() * 3)], [x + 0.25, -0.05, -3.5 + i * 2]]);
    parts.push(
      [box(W * 2 + 0.5, 0.24, 4.5), 0x8d8b85, [0, -0.2, -2.5]],
      [box(W * 2 + 0.4, H, 0.2), wall, [0, H / 2, -4.6]], [box(W * 2 + 0.56, 0.18, 0.32), beam, [0, H, -4.6]], [box(W * 2 + 0.4, 0.2, 0.26), beam, [0, 0.1, -4.58]],
      ...[-1, 1].flatMap(s => [
        [box(0.2, H, 4.2), wall, [s * (W + 0.1), H / 2, -2.5]], [box(0.32, 0.18, 4.4), beam, [s * (W + 0.1), H, -2.5]], [box(0.26, H + 0.1, 0.26), beam, [s * (W + 0.1), H / 2, -0.42]], [box(0.26, H + 0.1, 0.26), beam, [s * (W + 0.1), H / 2, -4.6]],
        [box(W - 0.55, 0.42, 0.16), 0xa9a59b, [s * (W + 0.55) / 2, 0.18, -0.42]], [box(W - 0.55, 0.08, 0.24), beam, [s * (W + 0.55) / 2, 0.42, -0.42]],
        // Shuttered windows on the back wall
        [box(0.8, 0.8, 0.06), beam, [s * 1.35, 1.35, -4.49]], [box(0.64, 0.64, 0.08), 0xbfe6ee, [s * 1.35, 1.35, -4.48]], [box(0.05, 0.64, 0.1), beam, [s * 1.35, 1.35, -4.47]], [box(0.64, 0.05, 0.1), beam, [s * 1.35, 1.35, -4.47]],
        [box(0.26, 0.8, 0.06), 0x2f7f74, [s * 1.35 - 0.54, 1.35, -4.46]], [box(0.26, 0.8, 0.06), 0x2f7f74, [s * 1.35 + 0.54, 1.35, -4.46]],
      ]),
    );
    // A strip of roof along the back wall
    for (let x = -W - 0.2; x < W + 0.2; x += 0.45) for (let i = 0; i < 3; i++) parts.push([box(0.43, 0.09, 0.5), [0xc4543a, 0xb54a33, 0xd0634a][Math.floor(rnd() * 3)], [x + 0.22, H + 0.2 + i * 0.24, -4.3 - i * 0.38], [0.56, 0, 0]]);
    // Path, fence, trees around the garden
    for (let i = 0; i < 9; i++) parts.push([cyl(0.36, 0.38, 0.06, 7), i % 2 ? 0xc9bfa9 : 0xb9ae97, [(i % 2 ? 0.16 : -0.14), -0.03, 0.15 + i * 0.68], [0, i, 0]]);
    for (let x = -4; x <= 4; x++) if (x) parts.push([box(0.12, 0.62, 0.12), 0xe7d7b4, [x, 0.25, 4.9]]);
    for (const s of [-1, 1]) {
      parts.push([box(3.4, 0.08, 0.06), 0xe7d7b4, [s * 2.5, 0.4, 4.9]], [box(3.4, 0.08, 0.06), 0xe7d7b4, [s * 2.5, 0.18, 4.9]], [box(0.06, 0.08, 4.6), 0xe7d7b4, [s * 4.1, 0.4, 2.6]], [box(0.06, 0.08, 4.6), 0xe7d7b4, [s * 4.1, 0.18, 2.6]]);
      for (let z = 0.4; z < 4.9; z += 1.1) parts.push([box(0.12, 0.62, 0.12), 0xe7d7b4, [s * 4.1, 0.25, z]]);
    }
    for (let i = 0; i < 46; i++) {
      const a = i * 0.137 * 6.283 + rnd(), r = 8.6 + rnd() * 14, x = Math.sin(a) * r, z = Math.cos(a) * r - 1, s = 0.9 + rnd() * 0.7;
      if (z > 3 && r < 26) continue;
      const g = [0x5a9150, 0x6f9f3c, 0x86b548, 0xdc9c40][Math.floor(rnd() * 4)];
      rnd() < 0.5 ? parts.push([cyl(0.14 * s, 0.2 * s, s, 6), beam, [x, 0.4 * s, z]], [cone(1.1 * s, 1.6 * s, 7), g, [x, 1.5 * s, z]], [cone(0.8 * s, 1.4 * s, 7), g, [x, 2.4 * s, z]])
        : parts.push([cyl(0.15 * s, 0.22 * s, 1.3 * s, 6), beam, [x, 0.6 * s, z]], [ball(1.05 * s, 1), g, [x, 1.9 * s, z]], [ball(0.7 * s, 1), g, [x + 0.7 * s, 1.6 * s, z + 0.2]]);
    }
    for (let i = 0; i < 70; i++) { const x = (rnd() - 0.5) * 16, z = rnd() * 13 - 3; if (Math.abs(x) < 4.4 && z < 5.2) continue; const c = [0xffffff, 0xf7d154, 0xe86a7a][i % 3]; parts.push([ball(0.09, 0), c, [x, 0.1, z]], [cone(0.12, 0.2, 4), 0x6fa040, [x + 0.15, 0, z]]); }
    // Softer lawn patches and bushes by the walls and fence
    for (let i = 0; i < 34; i++) { const a = rnd() * 6.283, r = 7.5 + rnd() * 16; parts.push([cyl(1, 1, 0.05, 8), i % 2 ? 0x7da845 : 0x94bb58, [Math.sin(a) * r, -0.12, Math.cos(a) * r], [0, a, 0], [1 + rnd() * 1.6, 1, 0.8 + rnd()]]); }
    for (const [x, z, s] of [[-W - 0.75, -1.2, 1], [-W - 0.7, -3, 0.8], [W + 0.75, -1.6, 0.9], [W + 0.8, -3.6, 1.1], [-4.7, 3.6, 0.8], [4.75, 4.4, 1], [-3, 5.6, 0.9], [3.2, 5.7, 0.7]]) parts.push([ball(0.48 * s, 1), 0x6fa040, [x, 0.2, z]], [ball(0.34 * s, 1), 0x86b548, [x + 0.36 * s, 0.14, z + 0.2]], ...[0, 1, 2].map(i => [ball(0.07, 0), [0xf7a8c4, 0xffffff, 0xf7d154][i], [x - 0.15 + i * 0.2, 0.5 * s + 0.12, z + 0.2 + i * 0.06]]));
    this.shell = mesh(parts); this.scene.add(this.shell);
  }

  refresh() {
    this.items.clear(); this.fire.intensity = 0; this.fires = [];
    for (const p of this.save.placed) {
      const g = object(p.id, p.level); g.position.set(p.x, 0, p.z); g.rotation.y = p.turn * Math.PI / 2; g.item = p; this.items.add(g);
      if (p.id === 'furnace') { this.fire.position.set(p.x + Math.sin(g.rotation.y) * 0.8, 0.5, p.z + Math.cos(g.rotation.y) * 0.8); this.fire.intensity = 5; this.fires.push(p); }
    }
  }

  open(where) {     // free tiles for an item
    const out = [], h = this.half, taken = new Set(this.save.placed.map(p => p.x + ',' + p.z));
    if (where !== 'out') for (let x = -h; x <= h; x++) for (let z = -4; z <= -1; z++) if (!(x === 0 && z === -1)) out.push([x, z]);   // keep the doorway clear
    if (where !== 'in') for (let x = -3; x <= 3; x++) for (let z = 1; z <= 4; z++) if (x) out.push([x, z]);
    return out.filter(t => !taken.has(t.join()));
  }
  startPlacing(item) {
    this.placing = item; this.free = this.open(ITEMS[item.id].where);
    const o = new THREE.Object3D(); this.free.forEach(([x, z], i) => { o.position.set(x, 0.03, z); o.updateMatrix(); this.tiles.setMatrixAt(i, o.matrix); });
    this.tiles.count = this.free.length; this.tiles.instanceMatrix.needsUpdate = true;
  }
  stopPlacing() { this.placing = null; this.tiles.count = 0; }

  tap(x, y, W, H) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, 1 - y / H * 2), this.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v);
    if (this.placing) {
      if (!hit) return;
      let best = null, d = 0.95; for (const t of this.free) { const k = Math.hypot(t[0] - hit.x, t[1] - hit.z); if (k < d) { d = k; best = t; } }
      if (best) this.on.place(this.placing, best[0], best[1]);
      return;
    }
    let item = null, near = 44;
    for (const g of this.items.children) { w.copy(g.position).setY(0.5).project(this.camera); const d = Math.hypot((w.x + 1) / 2 * W - x, (1 - w.y) / 2 * H - y); if (d < near) { near = d; item = g.item; } }
    if (item) { this.goal = { x: item.x, z: item.z + 0.8 }; this.on.item(item); }
    else { if (hit && Math.abs(hit.x) < 4 && hit.z > -4.2 && hit.z < 4.7) this.goal = { x: hit.x, z: hit.z }; this.on.item(null); }
  }

  cheer(x, z) { this.sparks.burst(v.set(x, 0.5, z), 0xffe08a, 16, 1.7, 0.09); }

  update(dt, smelting) {
    this.time += dt; const h = this.hero;
    if (this.goal) {
      // Go through the doorway when crossing between house and garden
      const inside = h.position.z < -0.42, toIn = this.goal.z < -0.42, via = inside !== toIn && Math.abs(h.position.x) > 0.3 ? { x: 0, z: inside ? -1 : 0.2 } : inside !== toIn ? { x: 0, z: toIn ? -1 : 0.2 } : this.goal;
      const dx = via.x - h.position.x, dz = via.z - h.position.z, l = Math.hypot(dx, dz);
      if (l < 0.08) { if (via === this.goal) this.goal = null; else h.position.z += Math.sign(dz || (toIn ? -1 : 1)) * 0.02; }
      else { h.position.x += dx / l * Math.min(l, dt * 2.4); h.position.z += dz / l * Math.min(l, dt * 2.4); const a = Math.atan2(dx, dz); h.rotation.y += Math.atan2(Math.sin(a - h.rotation.y), Math.cos(a - h.rotation.y)) * Math.min(1, dt * 10); }
      animateWalk(h, this.time * 11);
    } else { animateWalk(h, this.time * 2, 0.07); }
    for (const p of this.fires) {
      this.fire.intensity = (smelting ? 11 : 4) + Math.sin(this.time * 9) + Math.sin(this.time * 23) * 0.6;
      if (Math.random() < dt * (smelting ? 9 : 2)) this.sparks.add(v.set(p.x, 1.8, p.z), w.set((Math.random() - 0.5) * 0.3, 0.7, 0), smelting ? 0xffb35c : 0xd8d2c8, 0.13, 1.6, { gravity: -0.3 });
    }
    this.tiles.material.opacity = 0.45 + Math.sin(this.time * 4) * 0.15;
    this.sparks.update(dt);
  }

  view(aspect) {
    const c = this.camera; c.aspect = aspect; c.updateProjectionMatrix();
    const wide = this.save.expanded ? 11 : 8.8, d = Math.max(20, wide / (2 * Math.tan(Math.PI / 12) * Math.min(aspect, 1.1))) * this.zoom, up = 0.72;
    c.position.set(Math.sin(this.orbit) * Math.cos(up) * d, Math.sin(up) * d, Math.cos(this.orbit) * Math.cos(up) * d + 0.2);
    c.lookAt(0, lerp(0.2, 0, clamp(aspect, 0, 1)), 0);
    this.scene.fog.near = d + 16; this.scene.fog.far = d + 60;
  }
  screen(x, y, z) { w.set(x, y, z).project(this.camera); return { x: (w.x + 1) / 2, y: (1 - w.y) / 2 }; }
  drag(dx) { this.orbit = clamp(this.orbit - dx * 0.006, -0.85, 0.85); }
  pinch(f) { this.zoom = clamp(this.zoom / f, 0.5, 1.2); }
}
