// 1本目の背景（草原・森・リスの村・山の頂上）。どれも、戦闘画面と同じカメラ・同じ仕上げで描く
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const P = new URLSearchParams(location.search);
const NAME = P.get('scene') || 'field';
const W = 960, H = 540;
document.getElementById('c').style.cssText = `width:${W}px;height:${H}px`;
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H); r.setPixelRatio(2);
r.shadowMap.enabled = true; r.shadowMap.type = THREE.VSMShadowMap;
r.toneMapping = THREE.NeutralToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 260);
cam.position.set(0.2, 4.0, 17.5); cam.lookAt(0.2, 2.5, 0);
const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.22;

// ---- 道具 ----
let seed = 7; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function mat(color, o = {}) {
  const base = { color, roughness: o.roughness ?? 0.7, metalness: o.metalness ?? 0, flatShading: !!o.flat, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 1, transparent: !!o.transparent, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide, vertexColors: !!o.vc, depthWrite: o.depthWrite ?? true };
  if (o.cloth) return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.8, sheen: 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color(o.cloth) });
  if (o.gloss) return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  return new THREE.MeshStandardMaterial(base);
}
function mesh(geo, m, parent = scene, pos = [0, 0, 0], scl = [1, 1, 1], rot = [0, 0, 0], shadow = true) {
  const x = new THREE.Mesh(geo, m); x.position.set(...pos); x.scale.set(...scl); x.rotation.set(...rot); x.castShadow = shadow; x.receiveShadow = true; parent.add(x); return x;
}
const S = (r, w = 24, h = 16) => new THREE.SphereGeometry(r, w, h);
function glow(color, size, op = 0.7, add = true) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: op, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
  sp.scale.set(size, size, 1); scene.add(sp); return sp;
}
function sky(stops) {
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 512; const g = cv.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 512);
  for (const [t, c] of stops) gr.addColorStop(t, c); g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
}
function lights({ hemi = ['#e2d8ff', '#7a5c66', 1.15], sun = ['#ffd9b8', 2.5, [-7, 9, 8]], rim = ['#ffa07a', 2.2, [6, 5, -9]] }) {
  scene.add(new THREE.HemisphereLight(...hemi));
  const s = new THREE.DirectionalLight(sun[0], sun[1]); s.position.set(...sun[2]); s.castShadow = true;
  s.shadow.mapSize.set(2048, 2048); Object.assign(s.shadow.camera, { left: -16, right: 16, top: 14, bottom: -8, near: 1, far: 60 });
  s.shadow.radius = 14; s.shadow.blurSamples = 24; s.shadow.bias = -0.0008; s.shadow.intensity = 0.5; scene.add(s);
  if (rim) { const x = new THREE.DirectionalLight(rim[0], rim[1]); x.position.set(...rim[2]); scene.add(x); }
}
// 地面：色むらつき。道のまわりは平らに
function ground(cols, { bump = 0.08, rise = 0.05, size = [90, 46] } = {}) {
  const geo = new THREE.PlaneGeometry(size[0], size[1], 120, 60); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position; const cs = []; const [cA, cB, cC] = cols.map((c) => new THREE.Color(c));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const nearPath = Math.max(0, 1 - Math.max(0, Math.abs(z - 4 - 1.4) - 1.2) / 1.2);
    const h = Math.sin(x * 0.7) * bump + Math.cos(z * 1.3 + x) * bump + R() * bump;
    p.setY(i, h * (1 - nearPath) - 0.06 * nearPath + (z < -12 ? (-z - 12) * rise : 0));
    const n = 0.5 + 0.5 * Math.sin(x * 0.35 + Math.cos(z * 0.5) * 2) * Math.cos(z * 0.42 - x * 0.12);
    const c = cA.clone().lerp(n > 0.5 ? cB : cC, Math.abs(n - 0.5) * 1.4 + R() * 0.12); cs.push(c.r, c.g, c.b);
  }
  geo.computeVertexNormals(); geo.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
  mesh(geo, mat('#ffffff', { flat: true, vc: true, roughness: 0.95 }), scene, [0, 0, -4], [1, 1, 1], [0, 0, 0], false);
}
function path(cols, width = 2.0) {
  const g = new THREE.PlaneGeometry(90, width, 180, 2); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; const cs = []; const [a, b, c] = cols.map((x) => new THREE.Color(x));
  for (let i = 0; i < p.count; i++) { p.setY(i, 0.1); const x = p.getX(i); const n = Math.sin(x * 0.9) * 0.5 + Math.sin(x * 2.3 + 1) * 0.3 + (R() - 0.5) * 0.4; const k = a.clone().lerp(n > 0 ? c : b, Math.min(1, Math.abs(n))); cs.push(k.r, k.g, k.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.computeVertexNormals();
  mesh(g, mat('#ffffff', { flat: true, vc: true, roughness: 0.9 }), scene, [0, 0, 1.4], [1, 1, 1], [0, 0, 0], false);
}
function mountain(x, z, h, rad, col, snowCol) {
  const geo = new THREE.ConeGeometry(rad, h, 7, 3); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < h / 2 - 0.01) { p.setX(i, p.getX(i) * (0.85 + R() * 0.3)); p.setZ(i, p.getZ(i) * (0.85 + R() * 0.3)); }
  geo.computeVertexNormals();
  mesh(geo, mat(col, { flat: true }), scene, [x, h / 2 - 0.3, z], [1, 1, 1], [0, R() * 3, 0], false);
  if (snowCol) mesh(new THREE.ConeGeometry(rad * 0.34, h * 0.34, 7, 1), mat(snowCol, { flat: true }), scene, [x, h - h * 0.17 - 0.29, z], [1.02, 1, 1.02], [0, R() * 3, 0], false);
}
function castle(x, y, z, s, cloud = '#3b1f5c') {
  const cg = new THREE.Group(); cg.position.set(x, y, z); cg.scale.setScalar(s); scene.add(cg);
  const cm = mat('#2a1540'), red = mat('#ff4a4a', { emissive: '#ff2a2a', ei: 3 }); cm.fog = false; red.fog = false;
  mesh(new THREE.BoxGeometry(2.2, 1.6, 1.4), cm, cg, [0, 0.4, 0], [1, 1, 1], [0, 0, 0], false);
  for (const [cx, h] of [[-1.1, 2.6], [0, 3.4], [1.1, 2.6]]) { mesh(new THREE.CylinderGeometry(0.32, 0.36, h, 8), cm, cg, [cx, h / 2 - 0.4, 0], [1, 1, 1], [0, 0, 0], false); mesh(new THREE.ConeGeometry(0.45, 0.9, 8), cm, cg, [cx, h, 0], [1, 1, 1], [0, 0, 0], false); }
  mesh(new THREE.BoxGeometry(0.25, 0.35, 0.1), red, cg, [0, 1.6, 0.72], [1, 1, 1], [0, 0, 0], false);
  const gl = glow('rgba(150,70,220,0.9)', 9 * s, 0.55); gl.position.set(x, y + 1.5 * s, z - 0.5);
  // 城のまわりの黒い雲
  const dm = mat(cloud, { roughness: 1, emissive: '#2a1540', ei: 0.4 }); dm.fog = false;
  for (const [dx, dy, rr] of [[-2.2, 3.6, 1.3], [-0.6, 4.2, 1.6], [1.2, 3.9, 1.4], [2.6, 3.3, 1.1], [0.2, 3.2, 1.2]]) mesh(S(rr, 16, 12), dm, cg, [dx, dy, -0.6], [1.3, 0.6, 0.8], [0, 0, 0], false);
}
function cloud(x, y, z, s, col = '#ffffff', emi = '#dfe9ff', ei = 0.3) {
  const cl = new THREE.Group(); cl.position.set(x, y, z); scene.add(cl);
  const cm = mat(col, { roughness: 0.9, emissive: emi, ei });
  for (const [dx, dy, rr] of [[0, 0, 1], [1.1, 0.3, 1.2], [2.3, 0, 0.9], [-1.0, -0.1, 0.8], [1.2, -0.3, 1]]) mesh(S(rr * s, 20, 14), cm, cl, [dx * s, dy * s, 0], [1, 0.7, 0.8], [0, 0, 0], false);
}
// 木（幹と、まるい葉のかたまり）
function tree(x, z, s = 1, { leaf = ['#5fa04a', '#4d8a3c', '#78b85a'], trunk = '#7a5236', tall = 1 } = {}) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = R() * 6; scene.add(g);
  mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.2 * tall, 8), mat(trunk, { flat: true }), g, [0, 1.1 * tall, 0]);
  for (let k = 0; k < 4; k++) mesh(new THREE.IcosahedronGeometry(0.9 + R() * 0.5, 1), mat(leaf[k % leaf.length], { flat: true }), g, [(R() - 0.5) * 1.2, 2.4 * tall + R() * 0.9, (R() - 0.5) * 1.0]);
  return g;
}
function bush(x, z, s = 1, cols = ['#5a9a46', '#6aaa52']) { for (let k = 0; k < 3; k++) mesh(new THREE.IcosahedronGeometry(0.45 * s, 1), mat(cols[k % 2], { flat: true }), scene, [x + (k - 1) * 0.45 * s, 0.3 * s, z + (R() - 0.5) * 0.3]); }
function tuft(x, z, cols = ['#7fa08e', '#93ad8a'], h = 0.32) {
  const t = new THREE.Group(); t.position.set(x, 0.1, z); scene.add(t); const gm = mat(cols[R() < 0.5 ? 0 : 1], { flat: true, roughness: 0.9 });
  for (let k = 0; k < 5; k++) mesh(new THREE.ConeGeometry(0.06, h + R() * 0.2, 4), gm, t, [(R() - 0.5) * 0.3, 0.15, (R() - 0.5) * 0.3], [1, 1, 1], [(R() - 0.5) * 0.5, 0, (R() - 0.5) * 0.5], false);
}
function flower(x, z, col) {
  mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 5), mat('#5a9a46'), scene, [x, 0.25, z], [1, 1, 1], [0, 0, 0], false);
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; mesh(S(0.06, 8, 6), mat(col, { roughness: 0.5 }), scene, [x + Math.cos(a) * 0.07, 0.42, z + Math.sin(a) * 0.07], [1, 0.5, 1], [0, 0, 0], false); }
  mesh(S(0.045, 8, 6), mat('#ffd24a', { roughness: 0.5 }), scene, [x, 0.44, z], [1, 0.7, 1], [0, 0, 0], false);
}
function rock(x, z, s, cols = ['#9592a6', '#77758e']) { return mesh(new THREE.DodecahedronGeometry(s, 0), mat(cols[R() < 0.5 ? 0 : 1], { flat: true, roughness: 0.85 }), scene, [x, s * 0.5, z], [1, 0.75 + R() * 0.4, 1], [R(), R(), R()]); }
// キャラの立つ所（道のまわり、x は -7〜7）をさける
const clear = (x, z, m = 1.5) => Math.abs(z - 1.4) < m && Math.abs(x) < 8;
function motes(n, col, area = [-13, 13, 0.6, 7, -9, -3], size = [0.07, 0.17], op = 0.55) {
  for (let i = 0; i < n; i++) { const d = glow(col, size[0] + R() * (size[1] - size[0]), op); d.position.set(area[0] + R() * (area[1] - area[0]), area[2] + R() * (area[3] - area[2]), area[4] + R() * (area[5] - area[4])); }
}

// ================= 場面 =================
const SCENES = {};
// 第1章：草原（晴れた昼。遠くの山の上に、影の王の城と黒い雲）
SCENES.field = () => {
  sky([[0, '#2f6cc4'], [0.4, '#5d9bdc'], [0.75, '#a9d3f0'], [1, '#eaf6ff']]);
  scene.fog = new THREE.Fog('#cfe4f2', 40, 140);
  lights({ hemi: ['#e6f2ff', '#6a8a50', 1.2], sun: ['#fff0d8', 2.6, [-7, 10, 8]], rim: ['#fff2d0', 1.1, [6, 5, -9]] });
  ground(['#7cb85a', '#68a64a', '#98c870'], { rise: 0.03 });
  path(['#e6c896', '#d8b682', '#f0d6a8']);
  // 遠くの丘
  for (const [x, z, sx, sy, c] of [[-26, -40, 22, 5, '#79b05a'], [0, -48, 30, 6, '#6aa650'], [28, -42, 24, 5.5, '#84b862'], [-10, -30, 16, 3.2, '#8cc068'], [16, -32, 14, 3, '#7cb45c']]) mesh(S(1, 32, 16), mat(c, { flat: true, roughness: 0.95 }), scene, [x, -1, z], [sx, sy, sx * 0.5], [0, 0, 0], false);
  mountain(-30, -80, 11, 12, '#7e93c6', '#f4f8ff'); mountain(-8, -92, 16, 15, '#6e84bc', '#f4f8ff'); mountain(14, -86, 12, 13, '#8296c8', '#f4f8ff'); mountain(36, -78, 9, 11, '#8aa0cc', '#f4f8ff');
  castle(-8, 14.4, -92, 1.7);
  for (const [x, y, z, s] of [[-26, 17, -50, 2.4], [22, 19, -60, 2.8], [6, 14, -46, 1.6], [-12, 12, -38, 1.2]]) cloud(x, y, z, s);
  // 木と、しげみ
  for (const [x, z, s] of [[-13, -3, 1.5], [-10.5, -6.5, 1.2], [12.5, -4, 1.6], [10, -7.5, 1.1], [-16, 1.5, 1.3], [16, 1, 1.4], [-4, -12, 0.9], [5, -14, 0.9], [-20, -10, 1.3], [21, -9, 1.2]]) tree(x, z, s);
  for (const [x, z, s] of [[-8, -2.5, 1], [8.5, -2, 1.1], [-12, 4, 0.9], [11.5, 4.5, 0.9], [2.5, -5.5, 0.8], [-3.5, -6, 0.7]]) bush(x, z, s);
  const fc = ['#ffffff', '#ffd24a', '#ff8fb0', '#b8a0ff'];
  for (let i = 0; i < 70; i++) { const x = -16 + R() * 32, z = -8 + R() * 14; if (!clear(x, z)) flower(x, z, fc[Math.floor(R() * 4)]); }
  for (let i = 0; i < 60; i++) { const x = -16 + R() * 32, z = -8 + R() * 14; if (!clear(x, z, 1.3)) tuft(x, z, ['#5f9a44', '#79b25a']); }
  for (const [x, z, s] of [[-6, 4.6, 0.4], [6.5, 4.2, 0.35], [-1, -4.5, 0.45]]) rock(x, z, s, ['#a8a4b4', '#8e8aa0']);
  motes(30, 'rgba(255,250,220,1)');
};
// 第2章：森（木もれ日と、奥にただよう影の霧）
SCENES.forest = () => {
  sky([[0, '#2c5a48'], [0.5, '#4f8a64'], [1, '#a8d4a0']]);
  scene.fog = new THREE.Fog('#5d8a6c', 18, 70);
  lights({ hemi: ['#e4ffe0', '#33442c', 1.0], sun: ['#fff0c0', 2.6, [-6, 12, 5]], rim: ['#c8ffb0', 1.0, [6, 6, -9]] });
  ground(['#5a8a3e', '#4a7a34', '#6e9a48'], { rise: 0.02 });
  path(['#a8885e', '#987852', '#b89a6c'], 2.2);
  // 太い幹（手前は大きく、奥は霧にかすむ）
  const bark = ['#6a4a32', '#5a3e2a', '#7a5638'];
  const trunk = (x, z, rad) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    mesh(new THREE.CylinderGeometry(rad * 0.85, rad * 1.1, 26, 10), mat(bark[Math.floor(R() * 3)], { flat: true }), g, [0, 13, 0]);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + R(); mesh(new THREE.ConeGeometry(rad * 0.45, rad * 1.6, 5), mat(bark[k % 3], { flat: true }), g, [Math.cos(a) * rad * 0.95, rad * 0.5, Math.sin(a) * rad * 0.95], [1, 1, 1], [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9]); }
    // 葉のかたまり（上のほう）
    for (let k = 0; k < 4; k++) mesh(new THREE.IcosahedronGeometry(3 + R() * 2, 1), mat(['#3f7a3a', '#4f8a42', '#356a32'][k % 3], { flat: true }), scene, [x + (R() - 0.5) * 5, 15 + R() * 4, z + (R() - 0.5) * 3]);
  };
  for (const [x, z, rr] of [[-12, -1, 1.3], [-8.5, -6, 1.0], [11.5, -2, 1.4], [8, -7, 0.9], [-3, -12, 0.9], [3.5, -15, 1.0], [-14, -14, 1.1], [15, -13, 1.2], [-17, 3, 1.6], [17.5, 3.5, 1.7], [0, -22, 1.2], [-8, -24, 1.0], [9, -26, 1.1], [-20, -24, 1.3], [21, -22, 1.2]]) trunk(x, z, rr);
  // シダ、きのこ、切り株、たおれた木
  const fern = (x, z, s) => { for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; mesh(new THREE.ConeGeometry(0.16 * s, 1.0 * s, 3), mat(k % 2 ? '#5aa04a' : '#4a8a3c', { flat: true }), scene, [x + Math.cos(a) * 0.35 * s, 0.35 * s, z + Math.sin(a) * 0.35 * s], [1, 1, 0.3], [Math.sin(a) * 1.1, -a, -Math.cos(a) * 1.1], false); } };
  for (let i = 0; i < 26; i++) { const x = -16 + R() * 32, z = -9 + R() * 14; if (!clear(x, z, 1.6)) fern(x, z, 0.8 + R() * 0.6); }
  const shroom = (x, z, s) => { mesh(new THREE.CylinderGeometry(0.08 * s, 0.1 * s, 0.3 * s, 10), mat('#f6ecd8'), scene, [x, 0.15 * s + 0.05, z]); mesh(new THREE.SphereGeometry(0.24 * s, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#d8403a', { gloss: true }), scene, [x, 0.3 * s + 0.05, z], [1, 0.7, 1]); for (let k = 0; k < 4; k++) mesh(S(0.035 * s, 8, 6), mat('#ffffff'), scene, [x + Math.cos(k * 1.7) * 0.13 * s, 0.4 * s + 0.05, z + Math.sin(k * 1.7) * 0.13 * s], [1, 0.5, 1], [0, 0, 0], false); };
  for (const [x, z, s] of [[-6.5, 3.4, 1.2], [-6, 3.9, 0.8], [7.2, 4.1, 1.0], [-9.5, -1, 1.3], [10, -0.5, 1.1], [4, -4.5, 0.9], [-2.5, -5, 1.0]]) shroom(x, z, s);
  mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.6, 10), mat('#7a5638', { flat: true }), scene, [-10, 0.3, 4.5]); mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.02, 16), mat('#e0c08a'), scene, [-10, 0.61, 4.5], [1, 1, 1], [0, 0, 0], false);
  mesh(new THREE.CylinderGeometry(0.45, 0.5, 6, 10), mat('#6a4a32', { flat: true }), scene, [6, 0.45, -5.5], [1, 1, 1], [0, 0.4, Math.PI / 2]);
  for (let i = 0; i < 40; i++) { const x = -16 + R() * 32, z = -8 + R() * 14; if (!clear(x, z, 1.3)) tuft(x, z, ['#4f8a3c', '#68a04a']); }
  // 木もれ日（ななめの光の帯）
  const beamTex = (() => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const g = cv.getContext('2d'); const gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(255,250,200,0)'); gr.addColorStop(0.5, 'rgba(255,250,200,1)'); gr.addColorStop(1, 'rgba(255,250,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 256); const vg = g.createLinearGradient(0, 0, 0, 256); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.3, 'rgba(0,0,0,1)'); vg.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = vg; g.fillRect(0, 0, 64, 256); return new THREE.CanvasTexture(cv); })();
  for (const [x, z, w, op] of [[-5, -6, 2.2, 0.28], [-1, -9, 1.6, 0.22], [3.5, -4, 2.6, 0.24], [7, -10, 1.8, 0.2], [-9, -12, 2, 0.18]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, 22), new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); b.position.set(x, 8, z); b.rotation.set(0, 0, -0.42); scene.add(b); const pool = glow('rgba(255,245,190,1)', w * 2.4, 0.35); pool.position.set(x + 4, 0.2, z + 1); }
  // 影の霧（右の奥）
  for (let i = 0; i < 22; i++) { const m = glow('rgba(60,20,100,1)', 3 + R() * 5, 0.5, false); m.position.set(5 + R() * 13, 0.4 + R() * 4, -5 - R() * 12); }
  motes(16, 'rgba(190,140,255,1)', [5, 16, 0.6, 5, -10, -3], [0.08, 0.16], 0.7);
  motes(26, 'rgba(255,250,190,1)', [-14, 10, 0.6, 7, -9, -2], [0.06, 0.13], 0.7);
};
// 第3章：リスの村（大きな木の広場。窓に明かりがともる）
SCENES.bigtree = () => {
  sky([[0, '#3d7ccc'], [0.45, '#7cb4e4'], [0.8, '#ffd6a8'], [1, '#fff0d4']]);
  scene.fog = new THREE.Fog('#f2d8c0', 40, 130);
  lights({ hemi: ['#fff0e0', '#7a6a48', 1.15], sun: ['#ffe2b0', 2.7, [-8, 9, 8]], rim: ['#ffc890', 1.6, [7, 5, -9]] });
  ground(['#86b85e', '#74a650', '#9cc672'], { rise: 0.03, bump: 0.025 });
  // 広場（土のまるい広場）
  { const g = new THREE.CircleGeometry(9, 48); g.rotateX(-Math.PI / 2); const p = g.attributes.position; const cs = []; const a = new THREE.Color('#ead6ae'), b = new THREE.Color('#dcc298');
    for (let i = 0; i < p.count; i++) { p.setY(i, 0.13); const c = a.clone().lerp(b, R() * 0.6); cs.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
    mesh(g, mat('#ffffff', { vc: true, roughness: 0.95 }), scene, [0, 0, -0.5], [1.15, 1, 0.65], [0, 0, 0], false);
    for (let k = 0; k < 30; k++) { const an = (k / 30) * Math.PI * 2; const x = Math.cos(an) * 9 * 1.15, z = Math.sin(an) * 9 * 0.65 - 0.5; if (z > 2.5) continue; rock(x, z, 0.28 + R() * 0.12, ['#c8c0b4', '#aaa29a']); } }
  // 大きな木（葉まで画面に入る高さ）
  const T = new THREE.Group(); T.position.set(0.5, 0, -13); scene.add(T);
  const barkM = mat('#8a5a38', { flat: true }), barkD = mat('#6e4628', { flat: true });
  mesh(new THREE.CylinderGeometry(2.0, 2.9, 10, 14), barkM, T, [0, 5, 0]);
  for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2 + 0.3; mesh(S(1.0, 12, 8), k % 2 ? barkM : barkD, T, [Math.cos(a) * 2.8, 0.35, Math.sin(a) * 2.8], [1.6, 0.6, 0.9], [0, -a, 0]); }
  // 太い枝
  for (const [x, y, rz] of [[-3.2, 9.2, 0.9], [3.4, 9.4, -0.9], [0, 10.5, 0]]) mesh(new THREE.CylinderGeometry(0.5, 0.8, 4.5, 8), barkM, T, [x, y, 0], [1, 1, 1], [0, 0, rz]);
  for (let k = 0; k < 13; k++) mesh(new THREE.IcosahedronGeometry(2.6 + R() * 1.8, 1), mat(['#5a9a46', '#4a8a3c', '#6aaa52'][k % 3], { flat: true }), T, [(R() - 0.5) * 16, 11.5 + R() * 4, (R() - 0.5) * 5 - 1]);
  // 入り口（丸いドア）と窓（明かり）
  const warm = mat('#ffd27a', { emissive: '#ffb04a', ei: 1.6 });
  const rad = (y) => 2.9 - (y / 10) * 0.9;
  const door = (y, ang, s) => { const rr = rad(y) - 0.05; const d = new THREE.Group(); d.position.set(Math.sin(ang) * rr, y, Math.cos(ang) * rr); d.rotation.y = ang; T.add(d);
    mesh(new THREE.CylinderGeometry(0.75 * s, 0.75 * s, 0.2, 24, 1, false, 0, Math.PI), mat('#5a3420'), d, [0, 0.9 * s, 0.05], [1, 1, 1], [Math.PI / 2, Math.PI / 2, 0]); mesh(new THREE.BoxGeometry(1.5 * s, 0.9 * s, 0.2), mat('#5a3420'), d, [0, 0.45 * s, 0.05]);
    mesh(new THREE.BoxGeometry(1.25 * s, 1.5 * s, 0.1), mat('#c07a3e', { flat: true }), d, [0, 0.72 * s, 0.14]); mesh(S(0.07 * s, 10, 8), mat('#f2b63c', { metalness: 0.8, roughness: 0.3 }), d, [0.38 * s, 0.7 * s, 0.22]); };
  const win = (y, ang, s) => { const rr = rad(y) - 0.05; const w = new THREE.Group(); w.position.set(Math.sin(ang) * rr, y, Math.cos(ang) * rr); w.rotation.y = ang; T.add(w);
    mesh(new THREE.TorusGeometry(0.42 * s, 0.09, 8, 20), mat('#5a3420'), w, [0, 0, 0.05]); mesh(new THREE.CircleGeometry(0.4 * s, 20), warm, w, [0, 0, 0.04], [1, 1, 1], [0, 0, 0], false); mesh(new THREE.BoxGeometry(0.06, 0.8 * s, 0.06), mat('#5a3420'), w, [0, 0, 0.09]); };
  door(0.15, 0.05, 1.2); win(3.6, -0.55, 1.0); win(5.0, 0.5, 0.9); win(7.3, -0.1, 1.0);
  // バルコニーとはしご
  const deck = (y, ang) => { const rr = rad(y); const d = new THREE.Group(); d.position.set(Math.sin(ang) * rr, y, Math.cos(ang) * rr); d.rotation.y = ang; T.add(d); mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.18, 20, 1, false, -Math.PI / 2, Math.PI), mat('#a8784a', { flat: true }), d, [0, 0, 0]); for (let k = 0; k <= 6; k++) { const a = -Math.PI / 2 + (k / 6) * Math.PI; mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6), mat('#8a5a38'), d, [Math.sin(a) * 1.2, 0.35, Math.cos(a) * 1.2]); } mesh(new THREE.TorusGeometry(1.2, 0.05, 6, 24, Math.PI), mat('#8a5a38'), d, [0, 0.65, 0], [1, 1, 1], [Math.PI / 2, 0, -Math.PI]); };
  deck(2.6, 0.9); deck(6.0, -0.85);
  { const L = new THREE.Group(); L.position.set(3.0, 0, -10.3); L.rotation.set(-0.12, 0, -0.06); scene.add(L); for (const sx of [-0.32, 0.32]) mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 6), mat('#9a6a40'), L, [sx, 1.4, 0]); for (let k = 0; k < 6; k++) mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.64, 6), mat('#b8844a'), L, [0, 0.3 + k * 0.42, 0], [1, 1, 1], [0, 0, Math.PI / 2]); }
  // 枝からつり下げたランタン
  const lantern = (x, y, z) => { mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.0, 4), mat('#4a3020'), scene, [x, y + 0.5, z], [1, 1, 1], [0, 0, 0], false); mesh(S(0.22, 16, 12), warm, scene, [x, y, z], [1, 1.2, 1]); mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.1, 10), mat('#5a3420'), scene, [x, y + 0.27, z]); const g = glow('rgba(255,190,90,1)', 1.6, 0.6); g.position.set(x, y, z); };
  for (const [x, y, z] of [[-4.6, 7.6, -11.5], [5.8, 7.8, -11.5], [-7.2, 8.4, -12], [8.4, 8.6, -12]]) lantern(x, y, z);
  tree(-15, -9, 1.7, { tall: 1.2 }); tree(16, -10, 1.8, { tall: 1.2 }); tree(-19, -2, 1.4); tree(20, -1, 1.5);
  // つり橋（となりの木へ）
  { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(-13.6, 5.2, -9.4), new THREE.Vector3(-8, 4.0, -11), new THREE.Vector3(-2.2, 5.6, -12.2)]); for (const dy of [0, 0.5]) mesh(new THREE.TubeGeometry(c, 40, 0.04, 6), mat('#c8a070'), scene, [0, dy, 0], [1, 1, 1], [0, 0, 0], false); for (let k = 1; k < 12; k++) { const p = c.getPoint(k / 12); mesh(new THREE.BoxGeometry(0.22, 0.05, 0.6), mat('#a8784a'), scene, [p.x, p.y - 0.06, p.z], [1, 1, 1], [0, -0.25, 0]); } }
  // どんぐりのかご、たる、きのこのいす、旗
  const basket = (x, z) => { mesh(new THREE.CylinderGeometry(0.5, 0.38, 0.45, 16, 1, true), mat('#c8945a', { side: THREE.DoubleSide, flat: true }), scene, [x, 0.3, z]); for (let k = 0; k < 7; k++) { const ax = x + (R() - 0.5) * 0.55, az = z + (R() - 0.5) * 0.55; mesh(S(0.11, 12, 10), mat('#c98a4a', { gloss: true }), scene, [ax, 0.52, az], [1, 1.2, 1]); mesh(new THREE.SphereGeometry(0.115, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#7a5232'), scene, [ax, 0.6, az]); } };
  basket(-7.5, -1.5); basket(8, -1);
  for (const [x, z] of [[-9.2, -3.5], [9.5, -3.8]]) { mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 14), mat('#a8784a', { flat: true }), scene, [x, 0.45, z]); for (const y of [0.15, 0.75]) mesh(new THREE.TorusGeometry(0.43, 0.04, 6, 20), mat('#5a4a3a'), scene, [x, y, z], [1, 1, 1], [Math.PI / 2, 0, 0]); }
  for (const [x, z] of [[-5.5, 4.2], [6, 4.4], [-11, 2.5]]) { mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.45, 10), mat('#f6ecd8'), scene, [x, 0.22, z]); mesh(new THREE.SphereGeometry(0.42, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(R() < 0.5 ? '#e07a3a' : '#d8503a', { gloss: true }), scene, [x, 0.42, z], [1, 0.6, 1]); }
  // 小さな旗の飾り（ガーランド）
  { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(-7.5, 3.6, -8.5), new THREE.Vector3(-4, 2.8, -9.2), new THREE.Vector3(-1.2, 3.4, -10.4)]); mesh(new THREE.TubeGeometry(c, 30, 0.02, 4), mat('#8a6a4a'), scene, [0, 0, 0], [1, 1, 1], [0, 0, 0], false); const fc = ['#e8503a', '#f2b63c', '#4aa0d8', '#6ab85a']; for (let k = 1; k < 12; k++) { const p = c.getPoint(k / 12); const tri = new THREE.Shape(); tri.moveTo(-0.16, 0); tri.lineTo(0.16, 0); tri.lineTo(0, -0.36); mesh(new THREE.ShapeGeometry(tri), mat(fc[k % 4], { side: THREE.DoubleSide }), scene, [p.x, p.y, p.z], [1, 1, 1], [0, 0.2, 0], false); } }
  for (const [x, z, s] of [[-12, 3.6, 1], [12.5, 3.8, 1], [-3, -4.4, 0.6], [4.6, -4.6, 0.6]]) bush(x, z, s);
  const fc = ['#ffffff', '#ffd24a', '#ff8fb0'];
  for (let i = 0; i < 40; i++) { const x = -16 + R() * 32, z = -6 + R() * 12; if (!clear(x, z, 2) && (x * x / 120 + (z + 0.5) * (z + 0.5) / 34 > 1)) flower(x, z, fc[Math.floor(R() * 3)]); }
  for (let i = 0; i < 40; i++) { const x = -16 + R() * 32, z = -6 + R() * 12; if (!clear(x, z, 1.5) && (x * x / 110 + (z + 0.5) * (z + 0.5) / 30 > 1)) tuft(x, z, ['#5f9a44', '#79b25a']); }
  for (const [x, y, z, s] of [[-24, 16, -50, 2.2], [24, 18, -58, 2.6], [-8, 20, -60, 1.8]]) cloud(x, y, z, s, '#fff4ea', '#ffd8b0', 0.35);
  motes(30, 'rgba(255,230,170,1)');
};
// 第4章：山の頂上（夕方。岩場と、遠くに影の王の城）
SCENES.peak = () => {
  seed = 7;
  sky([[0, '#2b2a63'], [0.35, '#6a3f86'], [0.6, '#c45f7e'], [0.8, '#f59a6a'], [1, '#ffd9a8']]);
  scene.fog = new THREE.Fog('#b58aa8', 28, 110);
  lights({});
  ground(['#9c8f9e', '#857f9e', '#b09a92']);
  path(['#e9b693', '#d9a283', '#f0c4a0']);
  for (const [x, z, s] of [[-11, -2, 2.0], [-8.5, -5, 1.3], [10.5, -2.5, 2.2], [8.2, -5.5, 1.2], [-6.5, 4.2, 0.5], [5.2, 4.6, 0.45], [0.8, -5.2, 0.7], [-3.2, -4.2, 0.5], [13, 1.8, 1.3], [-13, 2.2, 1.4], [-16, -6, 2.6], [16, -7, 2.8]]) {
    rock(x, z, s); if (s > 0.9) mesh(new THREE.DodecahedronGeometry(s * 0.55, 0), mat('#fff6f2', { flat: true, roughness: 0.5 }), scene, [x - s * 0.1, s * 1.1, z], [1, 0.35, 1], [R(), R(), R()], false);
  }
  for (let i = 0; i < 14; i++) { const x = -14 + R() * 28, z = -6 + R() * 11; if (Math.abs(z - 1.4) < 1.3) continue; mesh(new THREE.CircleGeometry(0.3 + R() * 0.5, 7), mat('#e6dbe3', { flat: true, roughness: 0.9 }), scene, [x, 0.16, z], [1, 0.5 + R() * 0.4, 1], [-Math.PI / 2, 0, R() * 3], false); }
  for (let i = 0; i < 26; i++) { const x = -15 + R() * 30, z = -7 + R() * 13; if (!clear(x, z, 1.3)) tuft(x, z); }
  mountain(-22, -62, 9, 10, '#6f6aa6', '#ffe8de'); mountain(-6, -75, 13, 13, '#5f5a98', '#ffe1d6'); mountain(14, -70, 10, 11, '#7a6a9e', '#ffe8de'); mountain(34, -64, 8, 10, '#86769f', '#ffeadf'); mountain(-38, -58, 7, 9, '#8a7aa2', '#ffeadf'); mountain(5, -52, 5, 8, '#8f7fa6', '#ffeadf');
  castle(-6, 12.6, -75, 1.6);
  for (const [x, y, z, s] of [[-24, 14, -46, 2.2], [20, 16, -52, 2.6], [6, 11.5, -40, 1.5], [-11, 9.5, -34, 1.1]]) cloud(x, y, z, s, '#ffe2d2', '#ffb59a', 0.35);
  { const s = glow('rgba(255,226,170,1)', 34, 0.95); s.position.set(22, 5, -80); }
  motes(46, 'rgba(255,225,190,1)');
};

SCENES[NAME]();
// ---- 仕上げ：光のにじみ → 奥のかすかなぼかし → 色の仕上げ → ふちのギザギザ取り ----
const rt = new THREE.WebGLRenderTarget(W * 2, H * 2, { samples: 4, type: THREE.HalfFloatType });
const comp = new EffectComposer(r, rt); comp.setPixelRatio(2); comp.setSize(W, H);
comp.addPass(new RenderPass(scene, cam));
comp.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.42, 0.55, 0.86));
comp.addPass(new BokehPass(scene, cam, { focus: 16.8, aperture: 0.00035, maxblur: 0.0045 }));
comp.addPass(new OutputPass());
const tint = { field: [0.03, 0.035, 0.05], forest: [0.02, 0.04, 0.03], bigtree: [0.05, 0.04, 0.03], peak: [0.045, 0.03, 0.06] }[NAME];
comp.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null }, tint: { value: new THREE.Vector3(...tint) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 tint; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); c.rgb = c.rgb * 0.94 + tint;
      float l = dot(c.rgb, vec3(0.299,0.587,0.114)); c.rgb = mix(vec3(l), c.rgb, 1.08);
      vec2 d = vUv - 0.5; float v = smoothstep(0.85, 0.35, length(d * vec2(1.15, 1.0))); c.rgb *= mix(0.88, 1.0, v);
      gl_FragColor = c; }`,
}));
comp.addPass(new SMAAPass(W * 2, H * 2));
comp.render();
window.done = true;
