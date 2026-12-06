// 主人公を4つのポーズで、同じカメラ・同じ光で描く（ポーズを切りかえても、大きさと足の位置がそろうように）
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadChibi } from './vrmchar.js';
const P = new URLSearchParams(location.search);
const name = P.get('hero') || 'yuu';
// vars：試し描き用。[[ポーズ, 骨の上書き, 表情の上書き, 向き], …]
const VARS = P.get('vars') ? JSON.parse(P.get('vars')) : null;
const poses = VARS ? VARS.map((v, k) => `v${k}`) : (P.get('poses') || 'stand,sword,attack,hit').split(',');
const W = 1100, H = 1100;
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true, alpha: true });
r.setSize(W, H); r.setPixelRatio(2); r.setClearColor(0x000000, 0);
r.toneMapping = THREE.NeutralToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
r.shadowMap.enabled = true; r.shadowMap.type = THREE.VSMShadowMap;
const pm = new THREE.PMREMGenerator(r); const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
import { POSES } from './vrmchar.js';
window.out = {};
let cam = null;
for (const [k, id] of poses.entries()) {
  const V = VARS?.[k];
  const pose = V ? V[0] : id;
  const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.25;
  scene.add(new THREE.HemisphereLight('#eef0ff', '#8a7a78', 1.2));
  const key = new THREE.DirectionalLight('#fff2e4', 2.4); key.position.set(-5, 8, 7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -2, near: 1, far: 30 }); key.shadow.radius = 8; key.shadow.blurSamples = 16; key.shadow.intensity = 0.45; key.shadow.bias = -0.0008; scene.add(key);
  const rim = new THREE.DirectionalLight('#ffe0c8', 1.5); rim.position.set(6, 5, -8); scene.add(rim);
  const m = await loadChibi(`./models/${name}.vrm`, { pose, swordScale: 0.62, bones: V?.[1], ...(V?.[2] ? { expr: V[2] } : {}), ...(V?.[4] ? { swdir: V[4] } : {}), ...(V?.[5] != null ? { swroll: V[5] } : {}) });
  m.traverse((o) => { if (o.isMesh) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const mm of ms) if (mm.isMToonMaterial) { mm.color.multiplyScalar(0.85); if (mm.shadeColorFactor) mm.shadeColorFactor.multiplyScalar(0.85); } } });
  m.rotation.y = V?.[3] ?? POSES[pose]?.ry ?? 0.42; // 敵は右にいる
  scene.add(m);
  m.updateMatrixWorld(true);
  if (!cam) {
    // 最初のポーズの背の高さで、カメラを決める（ほかのポーズも同じカメラ）
    const h = m.userData.height;
    cam = new THREE.PerspectiveCamera(20, 1, 0.05, 200);
    const span = h * 1.75;
    const dist = span / 2 / Math.tan(10 * Math.PI / 180);
    const cy = h * 0.5;
    cam.position.set(0, cy + dist * 0.12, dist); cam.lookAt(0, cy, 0);
  }
  r.render(scene, cam);
  window.out[id] = r.domElement.toDataURL('image/png');
  scene.traverse((x) => { if (x.geometry) x.geometry.dispose(); });
}
window.done = true;
