// キャラを1体ずつ、同じ光・同じカメラで描いて、背景の透けた PNG にする
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAST } from './cast3d.js';
import { loadChibi } from './vrmchar.js';
const P = new URLSearchParams(location.search);
const list = (P.get('list') || 'rabbit').split(',');
const W = 800, H = 800;
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true, alpha: true });
r.setSize(W, H); r.setPixelRatio(2); r.setClearColor(0x000000, 0);
r.toneMapping = THREE.NeutralToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
r.shadowMap.enabled = true; r.shadowMap.type = THREE.VSMShadowMap;
const pm = new THREE.PMREMGenerator(r); const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
window.out = {};
for (const item of list) {
  const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.25;
  scene.add(new THREE.HemisphereLight('#eef0ff', '#8a7a78', 1.2));
  const key = new THREE.DirectionalLight('#fff2e4', 2.4); key.position.set(-5, 8, 7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -2, near: 1, far: 30 }); key.shadow.radius = 8; key.shadow.blurSamples = 16; key.shadow.intensity = 0.45; key.shadow.bias = -0.0008; scene.add(key);
  const rim = new THREE.DirectionalLight('#ffe0c8', 1.5); rim.position.set(6, 5, -8); scene.add(rim);
  let m;
  const [name, variant] = item.split(':');
  if (name === 'yuu' || name === 'yui') {
    m = await loadChibi(`./models/${name}.vrm`, { swordScale: 0.62, expr: { happy: 0.25 } });
    m.traverse((o) => { if (o.isMesh) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const mm of ms) if (mm.isMToonMaterial) { mm.color.multiplyScalar(0.85); if (mm.shadeColorFactor) mm.shadeColorFactor.multiplyScalar(0.85); } } });
    m.rotation.y = name === 'yuu' ? 0.42 : 0.42;
  } else {
    const opt = { riko: { scarf: '#e0483a' }, rita: { flower: '#ffb0d0', scarf: '#f2b63c' }, rio: { scarf: '#3a8ae0' } }[variant] || {};
    m = CAST[name](variant === 'dark', opt); m.rotation.y = m.userData.ry ?? 0;
  }
  scene.add(m);
  m.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m); const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const cam = new THREE.PerspectiveCamera(20, 1, 0.05, 200);
  const span = Math.max(sz.y, sz.x, sz.z * 0.8) * 1.12;
  const dist = span / 2 / Math.tan(10 * Math.PI / 180);
  cam.position.set(c.x, c.y + dist * 0.12, c.z + dist); cam.lookAt(c.x, c.y, c.z);
  r.render(scene, cam);
  // 余白を切りとる
  const src = r.domElement; const tmp = document.createElement('canvas'); tmp.width = src.width; tmp.height = src.height; const g = tmp.getContext('2d'); g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, tmp.width, tmp.height).data; let x0 = tmp.width, y0 = tmp.height, x1 = 0, y1 = 0;
  for (let y = 0; y < tmp.height; y++) for (let x = 0; x < tmp.width; x++) if (d[(y * tmp.width + x) * 4 + 3] > 6) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const pad = 6; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(tmp.width - 1, x1 + pad); y1 = Math.min(tmp.height - 1, y1 + pad);
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(tmp, -x0, -y0);
  window.out[item] = o.toDataURL('image/png');
  scene.traverse((x) => { if (x.geometry) x.geometry.dispose(); });
}
window.done = true;
