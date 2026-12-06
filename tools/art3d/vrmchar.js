// VRoid の VRM を読み込んで、ちびキャラ風にし、剣をかまえるポーズをつける
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

// 主人公のポーズ。値は [x, y, z]（見た目の向き。rot() で骨の向きに直す）
export const POSES = {
  // ふだん：剣は持たず、手を下ろして立つ
  stand: {
    sword: false, grip: 0.45, lgrip: 0.45, expr: { happy: 0.4 },
    bones: {
      leftUpperArm: [0.15, -0.12, -1.25], leftLowerArm: [0, -0.35, 0], leftHand: [0, 0, 0.1],
      rightUpperArm: [0.15, 0.12, 1.25], rightLowerArm: [0, 0.35, 0], rightHand: [0, 0, -0.1],
      leftUpperLeg: [0, 0, -0.05], rightUpperLeg: [0, 0, 0.05],
      spine: [0.02, 0.05, 0], neck: [-0.04, -0.1, 0.04],
    },
  },
  // 戦いのかまえ：右手の剣を前に
  sword: {
    sword: true, swdir: [-0.45, 1, 0.5], expr: { happy: 0.25 },
    bones: {
      leftUpperArm: [0.1, -0.15, -1.22], leftLowerArm: [0, -0.45, 0],
      rightUpperArm: [0.0, 0.55, 1.05], rightLowerArm: [0, 1.35, 0], rightHand: [0, 0, -0.15],
      leftUpperLeg: [0, 0, -0.07], rightUpperLeg: [0, 0, 0.07],
      spine: [0.03, 0.1, 0], neck: [-0.05, -0.12, 0],
    },
  },
  // 攻撃：かけこんで、剣を敵（右）へつき出す。刃の平たい面を見せる
  attack: {
    sword: true, swdir: [0.6, 0.75, 0.5], swroll: Math.PI / 2, ry: 0.8, expr: { angry: 1.0, aa: 0.5 },
    bones: {
      rightUpperArm: [0, 1.1, -0.2], rightLowerArm: [0, 0.1, 0], rightHand: [0, 0, 0],
      leftUpperArm: [0.1, 0.7, -0.9], leftLowerArm: [0, -0.5, 0],
      spine: [0.15, 0.2, 0], chest: [0.05, 0.1, 0], neck: [-0.12, -0.05, 0],
      rightUpperLeg: [-0.65, 0, 0.1], rightLowerLeg: [0.75, 0, 0],
      leftUpperLeg: [0.45, 0, -0.1], leftLowerLeg: [0.2, 0, 0],
    },
  },
  // 攻撃を受けた：のけぞって、左うでで顔をかばう
  hit: {
    sword: true, swdir: [-0.8, -0.5, -0.3], ry: 0.3, expr: { blink: 1.0, angry: 0.4, ee: 0.5 },
    bones: {
      spine: [-0.28, -0.15, 0.06], chest: [-0.1, 0, 0], neck: [-0.05, 0.2, 0.15],
      leftUpperArm: [0, -1.3, 0.35], leftLowerArm: [0, -1.4, 0.3], leftHand: [0, 0, 0.2],
      rightUpperArm: [0.2, -0.35, 0.95], rightLowerArm: [0, 0.25, 0],
      rightUpperLeg: [-0.3, 0, 0.12], rightLowerLeg: [0.45, 0, 0],
      leftUpperLeg: [0.15, 0, -0.1], leftLowerLeg: [0.1, 0, 0],
    },
  },
};

export async function loadChibi(url, opt = {}) {
  const loader = new GLTFLoader();
  loader.register((p) => new VRMLoaderPlugin(p));
  const gltf = await loader.loadAsync(url);
  const vrm = gltf.userData.vrm;
  VRMUtils.rotateVRM0(vrm); // VRM0 は -Z 向きなので、+Z 向きにそろえる
  const root = new THREE.Group(); root.add(vrm.scene);
  vrm.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  const H = vrm.humanoid;
  const N = (b) => H.getNormalizedBoneNode(b);
  const raw = (b) => H.getRawBoneNode(b);
  const chibi = opt.chibi ?? true;
  // ---- ポーズ（正規化された骨は、Tポーズのとき回転なし。腕は ±X 方向） ----
  // stand：ふだん（剣なし）　sword：戦いのかまえ　attack：攻撃　hit：攻撃を受けた
  const pose = opt.pose ?? 'sword';
  // VRM0 の正規化された骨は、モデルの元の向き（-Z 向き）の座標で回す。X と Z の回転は、見た目と逆向きになる
  const rot = (b, x, y, z) => { const n = N(b); if (n) n.rotation.set(-x, y, -z); };
  const P = POSES[pose];
  if (P) {
    for (const f of ['Index', 'Middle', 'Ring', 'Little']) for (const j of ['Proximal', 'Intermediate', 'Distal']) { rot(`right${f}${j}`, 0, 0, P.grip ?? 1.3); rot(`left${f}${j}`, 0, 0, -(P.lgrip ?? 0.5)); }
    if (P.sword) { rot('rightThumbProximal', 0, -0.6, 0); rot('rightThumbIntermediate', 0, -0.5, 0); }
    for (const [b, v] of Object.entries(P.bones)) rot(b, ...v);
    for (const [b, v] of Object.entries(opt.bones ?? {})) rot(b, ...v);
  }
  H.update();
  // ---- ちびキャラ：頭を大きく、手足を短く ----
  if (chibi) {
    const k = opt.k ?? {};
    raw('head').scale.setScalar(k.head ?? 2.45);
    raw('neck').scale.setScalar(k.neck ?? 0.72);
    for (const s of ['left', 'right']) {
      raw(`${s}UpperLeg`).scale.set(1.1, k.leg ?? 0.52, 1.1);
      raw(`${s}UpperArm`).scale.setScalar(k.arm ?? 0.78);
    }
    raw('spine').scale.setScalar(k.spine ?? 0.86);
  }
  // ---- 光の剣（右手に持たせる） ----
  if (P?.sword) {
    const sw = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({ color: '#f2b63c', metalness: 0.85, roughness: 0.28 });
    const grip = new THREE.MeshStandardMaterial({ color: '#4a2e22', roughness: 0.6 });
    const blade = new THREE.MeshStandardMaterial({ color: '#fffbe0', emissive: '#ffe58a', emissiveIntensity: 1.8, roughness: 0.2 });
    const m = (g, mt, p, r = [0, 0, 0]) => { const x = new THREE.Mesh(g, mt); x.position.set(...p); x.rotation.set(...r); x.castShadow = true; sw.add(x); return x; };
    m(new THREE.CylinderGeometry(0.014, 0.016, 0.11, 12), grip, [0, 0, 0]);
    m(new THREE.BoxGeometry(0.13, 0.022, 0.026), gold, [0, 0.06, 0]);
    m(new THREE.SphereGeometry(0.016, 12, 8), gold, [0, -0.06, 0]);
    m(new THREE.BoxGeometry(0.05, opt.blade ?? 0.5, 0.014), blade, [0, 0.07 + (opt.blade ?? 0.5) / 2, 0]);
    sw.userData.sword = true;
    // 刃の向きを、モデルの座標で直接きめる（上・少し外がわ・少し手前）。にぎる位置は、手のひら（中指のつけ根）
    vrm.scene.updateMatrixWorld(true);
    const hand = raw('rightHand');
    const palm = new THREE.Vector3(); raw('rightMiddleProximal').getWorldPosition(palm);
    const wrist = new THREE.Vector3(); hand.getWorldPosition(wrist);
    palm.lerp(wrist, 0.25);
    const dir = new THREE.Vector3(...(opt.swdir ?? P.swdir ?? [-0.45, 1, 0.5])).normalize();
    const want = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const hq = new THREE.Quaternion(); hand.getWorldQuaternion(hq);
    const hs = new THREE.Vector3(); hand.getWorldScale(hs);
    hand.add(sw);
    sw.position.copy(hand.worldToLocal(palm.clone()));
    sw.quaternion.copy(hq.invert().multiply(want));
    if (opt.swroll ?? P.swroll) sw.rotateY(opt.swroll ?? P.swroll); // 刃の平たい面を見せる
    sw.scale.set(1 / hs.x, 1 / hs.y, 1 / hs.z).multiplyScalar(opt.swordScale ?? 1);
    root.userData.sword = sw;
  }
  // 表情
  if (vrm.expressionManager) { const e = opt.expr ?? P?.expr ?? { happy: 0.25 }; for (const [k2, v] of Object.entries(e)) vrm.expressionManager.setValue(k2, v); vrm.expressionManager.update(); }
  root.userData.vrm = vrm;
  vrm.scene.updateMatrixWorld(true);
  // 骨を動かしたあとの形で、大きさをはかる（剣はのぞく）。足の裏が y=0 になるように下げる
  vrm.scene.traverse((o) => { if (o.isSkinnedMesh) { o.skeleton.update(); o.boundingBox = null; o.computeBoundingBox(); } });
  const box = new THREE.Box3();
  vrm.scene.traverse((o) => { if (o.isSkinnedMesh) { const b = o.boundingBox.clone().applyMatrix4(o.matrixWorld); box.union(b); } });
  vrm.scene.position.y -= box.min.y;
  root.userData.height = box.max.y - box.min.y;
  return root;
}
