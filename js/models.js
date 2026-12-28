// Loads the Blender-made models (see art/) and gives them their finish.
// Each file in models/ is a .glb wrapped in JSON, because the page host does not serve .glb files to every visitor.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const library = {};

// Every model shares one material. Colour, roughness, metalness and glow are stored per vertex, so a whole
// character needs only one draw call per limb.
export const shared = { rim: { value: new THREE.Color(0xffffff) }, rimPower: { value: 0.35 }, time: { value: 0 } };
export function toyMaterial(opts = {}, extra) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, ...opts });
  m.userData = { hit: { value: 0 }, tint: { value: new THREE.Vector4(0, 0, 0, 0) } };
  m.onBeforeCompile = s => {
    s.uniforms.rimColour = shared.rim; s.uniforms.rimPower = shared.rimPower; s.uniforms.time = shared.time; s.uniforms.hit = m.userData.hit;
    s.uniforms.tint = m.userData.tint;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _surf; varying vec3 vSurf; uniform float time;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSurf = _surf.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSurf; uniform vec3 rimColour; uniform float rimPower, hit; uniform vec4 tint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, tint.rgb, tint.a * (1.0 - vSurf.z)); vec3 glowColour = diffuseColor.rgb; diffuseColor.rgb *= 1.0 - vSurf.z * 0.75;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(vSurf.x, 0.05);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float edge = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
        totalEmissiveRadiance += glowColour * vSurf.z + rimColour * edge * rimPower * (1.0 - vSurf.z) * (0.35 + diffuseColor.rgb) + vec3(hit);`);
    extra?.(s);
  };
  m.customProgramCacheKey = () => 'toy' + (extra ? extra.name : '');
  return m;
}
export const toy = toyMaterial();

export async function loadModels(progress) {
  const names = ['characters', 'towers', 'world'], got = {}, loader = new GLTFLoader();
  await Promise.all(names.map(async n => {
    const res = await fetch(new URL(`../models/${n}.json`, import.meta.url)); if (!res.ok) throw new Error(`models/${n}.json did not load (${res.status})`);
    const reader = res.body.getReader(), text = new TextDecoder(); let body = '';
    for (let part; !(part = await reader.read()).done;) { body += text.decode(part.value, { stream: true }); got[n] = body.length; progress?.(Object.values(got).reduce((a, b) => a + b, 0)); }
    const raw = atob(JSON.parse(body).glb), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const g = await loader.parseAsync(bytes.buffer, '');
    for (const model of g.scene.children) library[model.name] = model.children.map(c => ({ name: c.name.split('.').pop().replace(model.name, '') || c.name, geo: c.geometry, at: c.position.clone() }));
  }));
}
export const has = id => id in library;
export const geometry = (id, part) => (part ? library[id].find(l => l.name === part) : library[id][0]).geo;

// A fresh copy of a model. `limbs` holds its named parts; geometry is shared between copies.
export function make(id, material = toy, shadow = true) {
  const g = new THREE.Group(); g.limbs = {};
  for (const l of library[id]) { const m = new THREE.Mesh(l.geo, material); m.position.copy(l.at); m.castShadow = shadow; m.receiveShadow = true; g.add(m); g.limbs[l.name] = m; }
  return g;
}

// Renders each model once to a small picture, so menus show the same art as the game.
export function makeIcons(renderer, wanted, size = 192) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100), out = {}, box = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3(), ratio = renderer.getPixelRatio();
  const maker = new THREE.PMREMGenerator(renderer), room = maker.fromScene(new RoomEnvironment(), 0.04); scene.environment = room.texture; scene.environmentIntensity = 0.9;
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.2), back = new THREE.DirectionalLight(0x9fd0ff, 1.2); sun.position.set(3, 6, 6); back.position.set(-5, 3, -4); scene.add(sun, back, new THREE.HemisphereLight(0xffffff, 0xb9c4e8, 1));
  renderer.setPixelRatio(1); renderer.setSize(size, size, false); renderer.setClearColor(0, 0);
  for (const [name, id, o = {}] of wanted) {
    const g = make(id, toy, false); for (const k of ['lv2', 'lv3', 'lv4', 'brA', 'brB']) if (g.limbs[k]) g.limbs[k].visible = false;
    g.rotation.y = o.turn ?? 0.5; if (o.tilt) g.rotation.z = o.tilt; scene.add(g); g.updateMatrixWorld(true); box.makeEmpty();
    for (const m of g.children) if (m.visible) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); }
    box.getCenter(c); box.getSize(s); let r = Math.max(s.y, Math.hypot(s.x, s.z) * 0.82, s.x) * 0.53; if (o.face) { c.y = box.min.y + s.y * o.face; c.x = c.z = 0; r *= o.zoom || 0.52; }
    const d = r / Math.tan(12 * Math.PI / 180); cam.position.set(c.x, c.y + d * 0.24, c.z + d * 0.98); cam.lookAt(c); renderer.render(scene, cam); out[name] = renderer.domElement.toDataURL(); scene.remove(g);
  }
  room.dispose(); maker.dispose(); renderer.setPixelRatio(ratio); return out;
}
