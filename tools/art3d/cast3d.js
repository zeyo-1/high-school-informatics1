// 1本目のキャラ（ビット・影の王・動物たち）。dark=true は、影の王にあやつられた姿（紫の体と赤い目）
import * as THREE from 'three';
const S = (r, w = 32, h = 24) => new THREE.SphereGeometry(r, w, h);
const CAP = (r, l) => new THREE.CapsuleGeometry(r, l, 8, 16);
const CYL = (a, b, h, s = 20) => new THREE.CylinderGeometry(a, b, h, s);
const CONE = (r, h, s = 20) => new THREE.ConeGeometry(r, h, s);
function mat(color, o = {}) {
  const base = { color, roughness: o.roughness ?? 0.62, metalness: o.metalness ?? 0, flatShading: !!o.flat, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 1, transparent: !!o.transparent, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide, depthWrite: o.depthWrite ?? true };
  if (o.fur) return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.8, sheen: 0.9, sheenRoughness: 0.45, sheenColor: new THREE.Color(o.fur) });
  if (o.gloss) return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  return new THREE.MeshStandardMaterial(base);
}
function mesh(geo, m, parent, pos = [0, 0, 0], scl = [1, 1, 1], rot = [0, 0, 0]) {
  const x = new THREE.Mesh(geo, m); x.position.set(...pos); x.scale.set(...scl); x.rotation.set(...rot); x.castShadow = true; x.receiveShadow = true; parent.add(x); return x;
}
const grp = (parent, pos = [0, 0, 0], rot = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); parent.add(g); return g; };
// 毛の色（fur は光沢の色）
const F = (c, sheen = '#ffffff') => mat(c, { fur: sheen });
// あやつられた姿の色
const DK = { main: '#5a3e86', light: '#a896d0', dark: '#2a1640', accent: '#8a68c0', nose: '#3a2258' };
const pal = (normal, dark, isDark) => (isDark ? { ...normal, ...dark } : normal);

// 顔の上の位置（だ円の頭の表面）。x,y は頭の中心からの位置
const surf = (R, sc, x, y, out = 0) => sc[2] * R * Math.sqrt(Math.max(0, 1 - (x / (R * sc[0])) ** 2 - (y / (R * sc[1])) ** 2)) + out;
// 目：ふつうは黒いつやのある目に白い光。あやつられていると、赤く光る目と、つり上がったまゆ
function eyes(head, R, sc, { gap, y, r, dark, lid = 0 }) {
  for (const s of [-1, 1]) {
    const x = s * gap, z = surf(R, sc, x, y) - r * 0.25;
    if (dark) {
      mesh(S(r), mat('#1a0610', { gloss: true }), head, [x, y, z], [1.05, 0.8, 0.5]);
      mesh(S(r * 0.62, 16, 12), mat('#ff2a2a', { emissive: '#ff1010', ei: 1.3 }), head, [x + s * r * 0.08, y - r * 0.05, z + r * 0.2], [1, 0.75, 0.6]);
      mesh(S(r * 0.18, 8, 6), mat('#ffd0d0', { emissive: '#ffb0b0', ei: 0.8 }), head, [x + s * r * 0.2, y + r * 0.12, z + r * 0.48]);
      mesh(new THREE.BoxGeometry(r * 2.6, r * 0.6, r * 0.6), mat('#22102e'), head, [x * 1.02, y + r * 1.15, z + r * 0.15], [1, 1, 1], [0, 0, s * 0.4]);
    } else {
      mesh(S(r), mat('#1b1620', { gloss: true }), head, [x, y, z], [1, 1.22, 0.55]);
      mesh(S(r * 0.34, 12, 8), mat('#ffffff', { emissive: '#ffffff', ei: 0.7 }), head, [x + r * 0.32, y + r * 0.42, z + r * 0.42]);
      mesh(S(r * 0.15, 8, 6), mat('#ffffff', { emissive: '#ffffff', ei: 0.6 }), head, [x - r * 0.25, y - r * 0.4, z + r * 0.4]);
      if (lid) mesh(S(r * 1.05, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.4), mat(lid), head, [x, y + r * 0.1, z], [1, 1.22, 0.6]);
    }
  }
}
const blush = (head, R, sc, gap, y, dark) => { if (dark) return; for (const s of [-1, 1]) mesh(S(R * 0.16, 16, 10), mat('#ff9aa8', { transparent: true, opacity: 0.55, depthWrite: false }), head, [s * gap, y, surf(R, sc, s * gap, y) - R * 0.06], [1, 0.6, 0.3]); };
// 口：ふつうはにっこり、あやつられているとへの字
const mouth = (head, z, y, w, dark) => mesh(new THREE.TorusGeometry(w, w * 0.18, 6, 16, Math.PI), mat('#3a2020'), head, [0, y, z], [1, 0.8, 1], [0, 0, dark ? 0 : Math.PI]);
// 頭のグループ（顔は +Z 向き）
function head(parent, pos, R, sc, c, rot = [0, 0, 0]) { const h = grp(parent, pos, rot); mesh(S(R, 40, 32), c, h, [0, 0, 0], sc); return h; }
// 足もとのやわらかい影は、ゲームの画面のほうでつける

// ================= キャラ =================
const B = {};
// ウサギ（すわって、正面）
B.rabbit = (dk) => {
  const p = pal({ main: '#f8f5f2', light: '#ffffff', accent: '#ffb3c6', nose: '#ff8fa8' }, { main: '#6a4c9c', light: '#9a86c8', accent: '#b48ae0', nose: '#3a2563' }, dk);
  const g = new THREE.Group(); const M = F(p.main, dk ? '#c8b0ff' : '#ffffff'), L = F(p.light);
  mesh(S(0.55), M, g, [0, 0.55, 0], [1, 0.95, 0.9]); mesh(S(0.4), L, g, [0, 0.5, 0.26], [0.9, 1, 0.5]);
  for (const s of [-1, 1]) { mesh(S(0.2), M, g, [s * 0.24, 0.1, 0.22], [0.85, 0.5, 1.5]); mesh(S(0.11), M, g, [s * 0.17, 0.38, 0.44]); }
  mesh(S(0.16), L, g, [0, 0.32, -0.5]);
  const R = 0.5, sc = [1.06, 0.96, 0.95]; const h = head(g, [0, 1.25, 0.04], R, sc, M);
  for (const s of [-1, 1]) { const e = grp(h, [s * 0.17, 0.42, -0.06], [0.1, 0, s * -0.18]); mesh(CAP(0.11, 0.56), M, e, [0, 0.3, 0]); mesh(CAP(0.055, 0.42), mat(p.accent), e, [0, 0.3, 0.07], [1, 1, 0.4]); }
  for (const s of [-1, 1]) mesh(S(0.16), L, h, [s * 0.15, -0.17, surf(R, sc, s * 0.15, -0.17) - 0.12], [1, 0.8, 0.7]);
  mesh(S(0.05), mat(p.nose, { gloss: true }), h, [0, -0.06, surf(R, sc, 0, -0.06) - 0.01], [1.2, 0.8, 0.7]);
  eyes(h, R, sc, { gap: 0.2, y: 0.06, r: 0.085, dark: dk }); blush(h, R, sc, 0.3, -0.12, dk);
  g.userData.ry = -0.4; return g;
};
// イノシシ（4本足。左向き）
B.boar = (dk) => {
  const p = pal({ main: '#8a5a3a', light: '#b07a54', dark: '#4a2c1c', nose: '#d0928a', tusk: '#fff6e8' }, { main: '#5a3d7a', light: '#8a6aa8', dark: '#2e1a45', nose: '#9a7ac0', tusk: '#d8c8f0' }, dk);
  const g = new THREE.Group(); const M = F(p.main, dk ? '#b090e0' : '#e0b090'), D = F(p.dark);
  mesh(S(0.72), M, g, [0.2, 0.78, 0], [1.25, 0.88, 0.88]);
  for (let k = 0; k < 7; k++) mesh(CONE(0.1, 0.32, 6), D, g, [-0.55 + k * 0.2, 1.46 - Math.abs(k - 3) * 0.03, 0], [1, 1, 1], [0, 0, -0.5]);
  for (const [x, z] of [[-0.35, 0.32], [-0.35, -0.32], [0.65, 0.32], [0.65, -0.32]]) { mesh(CYL(0.15, 0.13, 0.42), M, g, [x, 0.25, z]); mesh(CYL(0.15, 0.16, 0.1), D, g, [x, 0.05, z]); }
  mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 12, Math.PI * 1.5), D, g, [1.08, 0.95, 0], [1, 1, 1], [0, 0, 0.5]);
  const R = 0.5, sc = [1, 0.95, 1]; const h = head(g, [-0.78, 0.92, 0], R, sc, M, [0, -Math.PI / 2, 0]);
  mesh(CYL(0.2, 0.24, 0.34), F(p.light), h, [0, -0.12, 0.48], [1, 1, 0.9], [Math.PI / 2, 0, 0]);
  mesh(S(0.2), mat(p.nose, { gloss: true }), h, [0, -0.12, 0.66], [1.05, 0.85, 0.3]);
  for (const s of [-1, 1]) { mesh(S(0.035), mat('#3a2020'), h, [s * 0.075, -0.12, 0.72]); mesh(CONE(0.045, 0.22, 10), mat(p.tusk, { gloss: true }), h, [s * 0.2, -0.22, 0.52], [1, 1, 1], [-0.5, 0, s * -0.25]); mesh(CONE(0.13, 0.26, 4), M, h, [s * 0.32, 0.4, -0.08], [1, 1, 0.6], [0, 0, s * -0.55]); }
  eyes(h, R, sc, { gap: 0.2, y: 0.14, r: 0.075, dark: dk }); blush(h, R, sc, 0.3, -0.05, dk);
  g.userData.ry = 0.5; return g;
};
// カメ（4本足。左向き）
B.turtle = (dk) => {
  const p = pal({ shell: '#3f8f4a', patch: '#2e6e38', rim: '#ecdca4', skin: '#a6d27a' }, { shell: '#4b3366', patch: '#33224a', rim: '#9a86b8', skin: '#8a72b0' }, dk);
  const g = new THREE.Group(); const SK = F(p.skin, dk ? '#c8b0ff' : '#e8ffd0');
  const sh = grp(g, [0.1, 0.35, 0]);
  mesh(new THREE.SphereGeometry(0.78, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2), mat(p.shell, { gloss: true }), sh, [0, 0, 0], [1.15, 0.85, 1]);
  mesh(CYL(0.88, 0.84, 0.14, 40), mat(p.rim, { gloss: true }), sh, [0, 0, 0], [1.15, 1, 1]);
  const pm = mat(p.patch, { gloss: true });
  for (const [th, ph] of [[0.75, 0], [0.75, 1.25], [0.75, 2.5], [0.75, 3.75], [0.75, 5.0], [1.25, 0.6], [1.25, 1.85], [1.25, 3.1], [1.25, 4.35], [1.25, 5.6]]) {
    const n = new THREE.Vector3(Math.sin(th) * Math.cos(ph) * 1.15, Math.cos(th) * 0.85, Math.sin(th) * Math.sin(ph)).normalize();
    const pos = new THREE.Vector3(Math.sin(th) * Math.cos(ph) * 0.78 * 1.15, Math.cos(th) * 0.78 * 0.85, Math.sin(th) * Math.sin(ph) * 0.78);
    const m = mesh(new THREE.CircleGeometry(th ? 0.2 : 0.24, 6), pm, sh, [pos.x, pos.y, pos.z]); m.position.addScaledVector(n, 0.006); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
  }
  for (const [x, z] of [[-0.55, 0.48], [-0.55, -0.48], [0.62, 0.48], [0.62, -0.48]]) mesh(CAP(0.14, 0.16), SK, g, [x, 0.2, z]);
  mesh(CONE(0.08, 0.26, 10), SK, g, [1.05, 0.32, 0], [1, 1, 1], [0, 0, -1.4]);
  mesh(CAP(0.15, 0.25), SK, g, [-0.82, 0.5, 0], [1, 1, 1], [0, 0, 1.0]);
  const R = 0.36, sc = [1, 0.92, 1.12]; const h = head(g, [-1.02, 0.72, 0], R, sc, SK, [0, -Math.PI / 2, 0]);
  eyes(h, R, sc, { gap: 0.14, y: 0.08, r: 0.065, dark: dk }); mouth(h, surf(R, sc, 0, -0.12) - 0.02, -0.12, 0.07, dk); blush(h, R, sc, 0.2, -0.06, dk);
  g.userData.ry = 0.5; return g;
};
// 4本足のけもの（キツネ・オオカミ・ヤギ・シカで使う）
function quad(g, M, { len = 1.3, bodyY = 0.75, bodyR = 0.55, legLen = 0.38, legR = 0.09, paw, legX = 0.42, legZ = 0.2 }) {
  mesh(S(bodyR), M, g, [0.15, bodyY, 0], [len, 0.85, 0.8]);
  for (const [x, z] of [[-legX, legZ], [-legX, -legZ], [legX + 0.1, legZ], [legX + 0.1, -legZ]]) { mesh(CAP(legR, legLen), M, g, [x, legR + legLen / 2 + 0.05, z]); if (paw) mesh(S(legR * 1.2, 16, 10), paw, g, [x, legR * 0.9, z + 0.02], [1, 0.7, 1.2]); }
}
const tailChain = (g, pts, m, tip, tipM, rf = (t) => 0.08 + Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.24) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))); for (let k = 0; k <= 40; k++) { const t = k / 40; const q = c.getPoint(t); const r = rf(t); mesh(S(r, 16, 12), t > tip ? tipM : m, g, [q.x, q.y, q.z]); } };
// キツネ
B.fox = (dk) => {
  const p = pal({ main: '#ee7a2a', light: '#fff6ee', dark: '#2a1c18', inner: '#ffd0b0' }, { main: '#5a3e86', light: '#a896d0', dark: '#2a1640', inner: '#8a68c0' }, dk);
  const g = new THREE.Group(); const M = F(p.main, dk ? '#c0a0ff' : '#ffc080'), L = F(p.light), D = F(p.dark);
  quad(g, M, { paw: D });
  mesh(S(0.36), L, g, [-0.35, 0.78, 0], [0.75, 1, 0.85]);
  tailChain(g, [[0.75, 0.8, 0], [1.05, 1.0, 0], [1.2, 1.4, 0], [1.12, 1.78, 0]], M, 0.8, L, (t) => 0.09 + 0.24 * Math.sin(Math.PI * (0.15 + 0.75 * t)) * (t > 0.92 ? Math.sqrt(1 - (t - 0.92) / 0.08 * 0.9) : 1));
  const R = 0.44, sc = [1.08, 0.95, 1]; const h = head(g, [-0.62, 1.28, 0], R, sc, M, [0, -Math.PI / 2, 0]);
  mesh(S(0.22), L, h, [0, -0.14, 0.36], [0.95, 0.72, 1.25]); mesh(S(0.055), mat('#1b1620', { gloss: true }), h, [0, -0.1, 0.63], [1.2, 0.9, 0.9]);
  for (const s of [-1, 1]) { mesh(S(0.2), L, h, [s * 0.27, -0.18, 0.16], [1, 0.8, 1]); const e = grp(h, [s * 0.25, 0.36, -0.02], [0, 0, s * -0.3]); mesh(CONE(0.17, 0.42, 4), M, e, [0, 0.18, 0], [1, 1, 0.55], [0, Math.PI / 4, 0]); mesh(CONE(0.09, 0.26, 4), mat(p.inner), e, [0, 0.14, 0.06], [1, 1, 0.3], [0, Math.PI / 4, 0]); mesh(CONE(0.07, 0.14, 4), D, e, [0, 0.34, 0], [1, 1, 0.55], [0, Math.PI / 4, 0]); }
  eyes(h, R, sc, { gap: 0.18, y: 0.07, r: 0.072, dark: dk }); blush(h, R, sc, 0.29, -0.06, dk);
  g.userData.ry = 0.5; return g;
};
// タヌキ（すわって、正面）
B.tanuki = (dk) => {
  const p = pal({ main: '#8a6a4a', light: '#ecd8b4', dark: '#3a2a20' }, { main: '#5a3e86', light: '#a896d0', dark: '#2a1640' }, dk);
  const g = new THREE.Group(); const M = F(p.main, dk ? '#c0a0ff' : '#e0c0a0'), L = F(p.light), D = F(p.dark);
  mesh(S(0.62), M, g, [0, 0.65, 0], [1, 1, 0.9]); mesh(S(0.45), L, g, [0, 0.6, 0.27], [0.92, 1, 0.55]);
  for (const s of [-1, 1]) { mesh(S(0.17), D, g, [s * 0.26, 0.1, 0.26], [1, 0.6, 1.3]); mesh(CAP(0.12, 0.16), D, g, [s * 0.4, 0.72, 0.38], [1, 1, 1], [0.9, 0, s * 0.6]); }
  tailChain(g, [[0.4, 0.25, -0.45], [0.75, 0.35, -0.55], [0.95, 0.6, -0.45], [1.0, 0.82, -0.3]], M, 0.78, D, (t) => 0.12 + 0.17 * Math.sin(Math.PI * (0.25 + 0.6 * t)) * (t > 0.9 ? Math.sqrt(1 - (t - 0.9) / 0.1 * 0.85) : 1));
  const R = 0.52, sc = [1.12, 0.95, 0.95]; const h = head(g, [0, 1.45, 0.04], R, sc, M);
  for (const s of [-1, 1]) { mesh(S(0.19), D, h, [s * 0.21, 0.0, surf(R, sc, s * 0.21, 0.0) - 0.05], [1.45, 1.05, 0.4], [0, 0, s * -0.35]); mesh(S(0.14), D, h, [s * 0.36, 0.38, -0.02], [1, 1, 0.6]); mesh(S(0.08), L, h, [s * 0.36, 0.38, 0.04], [1, 1, 0.4]); }
  mesh(S(0.2), L, h, [0, -0.15, surf(R, sc, 0, -0.15) - 0.12], [1, 0.8, 0.7]); mesh(S(0.06), mat('#1b1620', { gloss: true }), h, [0, -0.08, surf(R, sc, 0, -0.08) + 0.01], [1.3, 0.9, 0.8]);
  mesh(S(0.16), L, h, [0, 0.28, surf(R, sc, 0, 0.28) - 0.12], [1.4, 0.6, 0.5]);
  eyes(h, R, sc, { gap: 0.2, y: 0.04, r: 0.075, dark: dk }); blush(h, R, sc, 0.33, -0.12, dk);
  g.userData.ry = -0.4; return g;
};
// クマ（すわって、正面）
B.bear = (dk) => {
  const p = pal({ main: '#8a5232', light: '#d8a676', dark: '#3a2216' }, { main: '#5a3e86', light: '#a896d0', dark: '#2a1640' }, dk);
  const g = new THREE.Group(); const M = F(p.main, dk ? '#c0a0ff' : '#e8b088'), L = F(p.light);
  mesh(S(0.72), M, g, [0, 0.75, 0], [1, 1, 0.9]); mesh(S(0.48), L, g, [0, 0.7, 0.33], [0.9, 1, 0.5]);
  for (const s of [-1, 1]) { mesh(S(0.25), M, g, [s * 0.33, 0.18, 0.3], [1, 0.75, 1.2]); mesh(S(0.14), L, g, [s * 0.33, 0.18, 0.56], [1, 1, 0.3]); mesh(CAP(0.16, 0.3), M, g, [s * 0.64, 0.86, 0.16], [1, 1, 1], [0.3, 0, s * 0.35]); }
  const R = 0.6, sc = [1.05, 0.95, 0.95]; const h = head(g, [0, 1.68, 0.04], R, sc, M);
  for (const s of [-1, 1]) { mesh(S(0.19), M, h, [s * 0.42, 0.42, -0.06], [1, 1, 0.7]); mesh(S(0.11), L, h, [s * 0.42, 0.42, 0.04], [1, 1, 0.4]); }
  mesh(S(0.25), L, h, [0, -0.17, surf(R, sc, 0, -0.17) - 0.15], [1, 0.75, 0.75]); mesh(S(0.08), mat('#1b1620', { gloss: true }), h, [0, -0.08, surf(R, sc, 0, -0.08) + 0.02], [1.35, 0.9, 0.8]);
  mouth(h, surf(R, sc, 0, -0.27) + 0.02, -0.26, 0.06, dk);
  eyes(h, R, sc, { gap: 0.22, y: 0.08, r: 0.08, dark: dk }); blush(h, R, sc, 0.36, -0.1, dk);
  g.userData.ry = -0.4; return g;
};
// オオカミ
B.wolf = (dk) => {
  const p = pal({ main: '#8c96a6', light: '#eef0f4', dark: '#3a404c', inner: '#d8b8c0' }, { main: '#5a3e86', light: '#a896d0', dark: '#2a1640', inner: '#8a68c0' }, dk);
  const g = new THREE.Group(); const M = F(p.main, dk ? '#c0a0ff' : '#e0e8ff'), L = F(p.light), D = F(p.dark);
  quad(g, M, { len: 1.45, bodyR: 0.58, legLen: 0.45, legR: 0.1, paw: D });
  mesh(S(0.38), L, g, [-0.4, 0.82, 0], [0.75, 1, 0.85]);
  tailChain(g, [[0.85, 0.85, 0], [1.2, 0.95, 0], [1.4, 1.2, 0], [1.47, 1.5, 0]], M, 0.84, L, (t) => 0.09 + 0.2 * Math.sin(Math.PI * (0.15 + 0.75 * t)) * (t > 0.92 ? Math.sqrt(1 - (t - 0.92) / 0.08 * 0.9) : 1));
  const R = 0.46, sc = [1.05, 0.95, 1.05]; const h = head(g, [-0.7, 1.36, 0], R, sc, M, [0, -Math.PI / 2, 0]);
  mesh(S(0.24), L, h, [0, -0.15, 0.38], [0.85, 0.7, 1.35]); mesh(S(0.065), mat('#1b1620', { gloss: true }), h, [0, -0.1, 0.7], [1.2, 0.9, 0.9]);
  for (const s of [-1, 1]) { mesh(S(0.2), L, h, [s * 0.28, -0.2, 0.12], [1, 0.8, 1]); const e = grp(h, [s * 0.24, 0.36, -0.08], [0, 0, s * -0.2]); mesh(CONE(0.15, 0.4, 4), M, e, [0, 0.17, 0], [1, 1, 0.55], [0, Math.PI / 4, 0]); mesh(CONE(0.08, 0.24, 4), mat(p.inner), e, [0, 0.13, 0.05], [1, 1, 0.3], [0, Math.PI / 4, 0]); }
  eyes(h, R, sc, { gap: 0.18, y: 0.08, r: 0.07, dark: dk });
  g.userData.ry = 0.5; return g;
};
// シカ（足が長い。小さな角）
B.deer = (dk) => {
  const p = pal({ main: '#c08a50', light: '#fff4e4', dark: '#3a2416', antler: '#ecd8b4' }, { main: '#5a3e86', light: '#a896d0', dark: '#2a1640', antler: '#8a68c0' }, dk);
  const g = new THREE.Group(); const M = F(p.main, dk ? '#c0a0ff' : '#ffd0a0'), L = F(p.light), D = mat(p.dark, { gloss: true });
  mesh(S(0.5), M, g, [0.1, 1.08, 0], [1.3, 0.85, 0.75]);
  for (const [x, z] of [[-0.4, 0.17], [-0.4, -0.17], [0.55, 0.17], [0.55, -0.17]]) { mesh(CYL(0.075, 0.055, 0.82), M, g, [x, 0.5, z]); mesh(CYL(0.065, 0.07, 0.1), D, g, [x, 0.06, z]); }
  for (const [x, z] of [[-0.05, 0.25], [0.25, 0.3], [0.45, 0.2], [0.1, 0.36], [0.4, -0.05], [-0.2, 0.32]]) mesh(S(0.05, 10, 8), L, g, [x, 1.28 + (z > 0.3 ? -0.08 : 0), z]);
  mesh(S(0.1), L, g, [0.72, 1.2, 0]);
  mesh(CAP(0.13, 0.35), M, g, [-0.45, 1.42, 0], [1, 1, 1], [0, 0, 0.6]);
  const R = 0.36, sc = [0.95, 1, 1.12]; const h = head(g, [-0.66, 1.78, 0], R, sc, M, [0, -Math.PI / 2, 0]);
  mesh(S(0.17), L, h, [0, -0.15, 0.3], [0.95, 0.8, 1.1]); mesh(S(0.05), D, h, [0, -0.1, 0.48], [1.2, 0.9, 0.9]);
  for (const s of [-1, 1]) { mesh(S(0.12), M, h, [s * 0.34, 0.18, -0.08], [1.5, 0.6, 0.9], [0, 0, s * 0.35]); const a = grp(h, [s * 0.15, 0.32, -0.05], [0, 0, s * -0.3]); const am = mat(p.antler, { gloss: true }); mesh(CYL(0.025, 0.035, 0.36, 8), am, a, [0, 0.18, 0]); mesh(CYL(0.02, 0.028, 0.18, 8), am, a, [s * 0.07, 0.26, 0], [1, 1, 1], [0, 0, s * -0.8]); mesh(CYL(0.02, 0.028, 0.16, 8), am, a, [s * -0.05, 0.36, 0], [1, 1, 1], [0, 0, s * 0.7]); }
  eyes(h, R, sc, { gap: 0.14, y: 0.07, r: 0.065, dark: dk }); blush(h, R, sc, 0.2, -0.05, dk);
  g.userData.ry = 0.5; return g;
};
// リス（すわって、大きなしっぽ。scarf でえりまきの色をかえる）
B.squirrel = (dk, opt = {}) => {
  const p = { main: '#c8743a', light: '#f8e6cc', dark: '#3a2216', tail: '#b8642a' };
  const g = new THREE.Group(); const M = F(p.main, '#ffc080'), L = F(p.light);
  mesh(S(0.42), M, g, [0, 0.55, 0], [0.95, 1.1, 0.9]); mesh(S(0.3), L, g, [0, 0.5, 0.2], [0.9, 1.05, 0.5]);
  for (const s of [-1, 1]) { mesh(S(0.14), M, g, [s * 0.2, 0.09, 0.16], [0.9, 0.55, 1.4]); mesh(CAP(0.07, 0.14), M, g, [s * 0.18, 0.62, 0.32], [1, 1, 1], [1.0, 0, s * 0.3]); }
  tailChain(g, [[0, 0.3, -0.35], [0, 0.65, -0.62], [0, 1.1, -0.68], [0, 1.45, -0.45], [0, 1.55, -0.15]], F(p.tail, '#ffb070'), 2, null);
  if (opt.acorn !== false) acorn(g, [0, 0.66, 0.42], 0.7);
  const R = 0.42, sc = [1.06, 0.98, 0.95]; const h = head(g, [0, 1.17, 0.04], R, sc, M);
  mesh(S(0.17), L, h, [0, -0.14, surf(R, sc, 0, -0.14) - 0.1], [1.1, 0.8, 0.7]); mesh(S(0.045), mat('#1b1620', { gloss: true }), h, [0, -0.07, surf(R, sc, 0, -0.07) + 0.01], [1.3, 0.9, 0.8]);
  for (const s of [-1, 1]) { const e = grp(h, [s * 0.24, 0.32, -0.04], [0, 0, s * -0.25]); mesh(CONE(0.1, 0.24, 10), M, e, [0, 0.1, 0], [1, 1, 0.6]); mesh(CONE(0.04, 0.12, 8), F(p.tail), e, [0, 0.26, 0]); }
  eyes(h, R, sc, { gap: 0.16, y: 0.05, r: 0.075, dark: false }); blush(h, R, sc, 0.26, -0.1, false);
  if (opt.scarf) { const sm = mat(opt.scarf, { fur: '#ffffff' }); mesh(new THREE.TorusGeometry(0.27, 0.07, 10, 28), sm, g, [0, 0.93, 0.02], [1, 1, 0.85], [Math.PI / 2 + 0.15, 0, 0]); mesh(CAP(0.06, 0.18), sm, g, [0.14, 0.78, 0.28], [1, 1, 0.6], [0.3, 0, 0.3]); }
  if (opt.flower) { const fg = grp(h, [-0.3, 0.32, 0.12], [0.3, 0, 0.4]); for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; mesh(S(0.06, 10, 8), mat(opt.flower), fg, [Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0], [1, 1, 0.5]); } mesh(S(0.04, 10, 8), mat('#ffd24a'), fg, [0, 0, 0.02]); }
  g.userData.ry = -0.35; return g;
};
// カラス（左向きで立つ鳥）
B.crow = (dk) => {
  const p = pal({ main: '#2e3548', light: '#5a6680', beak: '#7a8296' }, { main: '#3b1f5c', light: '#6a4c8c', beak: '#2e1a45' }, dk);
  const g = new THREE.Group(); const M = mat(p.main, { fur: dk ? '#a080e0' : '#8aa0d8' }), Lm = mat(p.light, { fur: '#c0d0ff' }), Bk = mat(p.beak, { gloss: true });
  mesh(S(0.5), M, g, [0, 0.78, 0], [0.9, 1.0, 1.1], [0.25, 0, 0]);
  for (const s of [-1, 1]) mesh(S(0.4), Lm, g, [s * 0.4, 0.82, -0.08], [0.3, 0.75, 1.05], [0.3, 0, 0]);
  for (let k = -1; k <= 1; k++) mesh(new THREE.BoxGeometry(0.16, 0.04, 0.6), M, g, [k * 0.12, 0.55, -0.62], [1, 1, 1], [-0.45, k * 0.2, 0]);
  for (const s of [-1, 1]) { mesh(CYL(0.03, 0.03, 0.34, 8), Bk, g, [s * 0.15, 0.2, 0.05]); for (const a of [-0.5, 0, 0.5]) mesh(CAP(0.025, 0.14), Bk, g, [s * 0.15 + Math.sin(a) * 0.08, 0.04, 0.12 + Math.cos(a) * 0.08], [1, 1, 1], [Math.PI / 2, 0, -a]); }
  const R = 0.38, sc = [1, 0.98, 1.02]; const h = head(g, [0, 1.36, 0.16], R, sc, M);
  mesh(CONE(0.11, 0.4, 16), Bk, h, [0, -0.06, surf(R, sc, 0, -0.06) + 0.12], [1, 1, 0.8], [Math.PI / 2, 0, 0]);
  eyes(h, R, sc, { gap: 0.17, y: 0.08, r: 0.07, dark: dk });
  g.userData.ry = -0.6; return g;
};
// ヤギ
B.goat = (dk) => {
  const p = pal({ main: '#f4f1e8', light: '#ffffff', horn: '#b0a07e', hoof: '#5a4a3a', inner: '#f2c8c0' }, { main: '#7a5a9e', light: '#a896d0', horn: '#3b1f5c', hoof: '#2a1640', inner: '#8a68c0' }, dk);
  const g = new THREE.Group(); const M = F(p.main, dk ? '#c8b0ff' : '#ffffff');
  quad(g, M, { len: 1.3, bodyR: 0.55, legLen: 0.42, legR: 0.09, paw: mat(p.hoof, { gloss: true }) });
  mesh(S(0.14), M, g, [0.95, 1.0, 0], [1, 1.3, 0.8]);
  const R = 0.4, sc = [0.98, 1, 1.12]; const h = head(g, [-0.64, 1.3, 0], R, sc, M, [0, -Math.PI / 2, 0]);
  mesh(S(0.18), M, h, [0, -0.17, 0.32], [0.9, 0.8, 1.05]); mesh(S(0.04), mat('#5a4a4a'), h, [0, -0.13, 0.5], [1.5, 0.8, 0.8]);
  mesh(CONE(0.08, 0.32, 10), M, h, [0, -0.42, 0.28], [1, 1, 0.8], [Math.PI, 0, 0]);
  for (const s of [-1, 1]) { mesh(new THREE.TorusGeometry(0.16, 0.05, 10, 20, Math.PI * 1.1), mat(p.horn, { gloss: true }), h, [s * 0.15, 0.36, -0.12], [1, 1, 1], [0, Math.PI / 2, s * 0.3 + Math.PI * 0.15]); mesh(S(0.13), M, h, [s * 0.4, 0.1, -0.04], [1.6, 0.55, 0.9], [0, 0, s * 0.35]); mesh(S(0.07), mat(p.inner), h, [s * 0.42, 0.1, 0.03], [1.6, 0.55, 0.4], [0, 0, s * 0.35]); }
  eyes(h, R, sc, { gap: 0.16, y: 0.08, r: 0.068, dark: dk }); blush(h, R, sc, 0.24, -0.06, dk);
  g.userData.ry = 0.5; return g;
};
// オオワシ（ボス）
B.eagle = (dk) => {
  const g = new THREE.Group();
  const C = dk ? { body: '#4a3270', wing: '#3a2563', wing2: '#5a3f8a', tip: '#8a68c0', head: '#c3b3e3', beak: '#7a58a8', foot: '#8a68b8' }
               : { body: '#6e3f22', wing: '#5c351d', wing2: '#8a5a34', tip: '#c09060', head: '#f6f7fa', beak: '#f2b134', foot: '#f2b134' };
  const body = mat(C.body, { fur: '#b28ae8' }), tip = mat(C.tip, { fur: '#ffffff' }), headM = mat(C.head, { fur: '#ffffff' }), beak = mat(C.beak, { gloss: true }), foot = mat(C.foot, { gloss: true });
  const sh = new THREE.Shape(); sh.moveTo(0, 0.35); sh.bezierCurveTo(1.0, 1.5, 2.3, 2.0, 3.5, 1.9);
  for (const [x, y] of [[3.05, 1.35], [3.3, 1.05], [2.75, 0.85], [2.9, 0.45], [2.3, 0.4], [2.35, 0.0], [1.75, 0.05], [1.75, -0.35], [1.15, -0.2], [1.05, -0.6], [0.45, -0.3], [0, -0.2]]) sh.lineTo(x, y);
  const wg = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 20 });
  const sh2 = new THREE.Shape(); sh2.moveTo(0, 0.3); sh2.bezierCurveTo(0.7, 1.1, 1.5, 1.4, 2.3, 1.35);
  for (const [x, y] of [[1.95, 0.85], [2.05, 0.55], [1.55, 0.5], [1.55, 0.15], [1.0, 0.2], [0.95, -0.15], [0.4, 0.0], [0, 0.05]]) sh2.lineTo(x, y);
  const wg2 = new THREE.ExtrudeGeometry(sh2, { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 16 });
  for (const s of [1, -1]) { const w = grp(g, [s * 0.55, 2.05, -0.15], [0, s * 0.35, s * 0.42]); w.scale.set(s, 1, 1); mesh(wg, mat(C.wing, { flat: true, side: THREE.DoubleSide }), w, [0, 0, -0.05]); mesh(wg2, mat(C.wing2, { flat: true, side: THREE.DoubleSide }), w, [0.05, 0.12, 0.12]); }
  for (let i = -2; i <= 2; i++) mesh(new THREE.BoxGeometry(0.3, 1.1, 0.08), mat(C.wing, { flat: true }), g, [i * 0.2, 0.75, -0.55], [1, 1, 1], [0.5, 0, i * 0.22]);
  mesh(S(1, 40, 32), body, g, [0, 1.6, 0], [0.95, 1.1, 0.85]); mesh(S(0.72, 32, 24), tip, g, [0, 1.75, 0.5], [0.72, 0.8, 0.42]);
  const R = 0.72, sc = [1, 0.95, 0.95]; const hd = head(g, [0, 2.85, 0.25], R, sc, headM);
  const bk = grp(hd, [0, -0.12, 0.62]); mesh(S(0.26, 24, 18), beak, bk, [0, 0.05, 0], [1, 0.8, 1.1]); mesh(CONE(0.2, 0.5, 18), beak, bk, [0, -0.12, 0.22], [1, 1, 0.8], [Math.PI * 0.82, 0, 0]);
  eyes(hd, R, sc, { gap: 0.27, y: 0.1, r: 0.12, dark: dk });
  for (const x of [-0.35, 0.35]) { mesh(CAP(0.11, 0.4), foot, g, [x, 0.5, 0.15]); for (const a of [-0.6, 0, 0.6]) mesh(CONE(0.07, 0.34, 8), foot, g, [x + 0.18 * Math.sin(a), 0.12, 0.15 + 0.18 * Math.cos(a)], [1, 1, 1], [Math.PI / 2 - 0.25, a, 0]); }
  g.userData.ry = -0.45; return g;
};
// どんぐり
function acorn(parent, pos, s = 1) { const a = grp(parent, pos); a.scale.setScalar(s); mesh(S(0.16, 20, 16), mat('#c98a4a', { gloss: true }), a, [0, 0, 0], [1, 1.25, 1]); mesh(new THREE.SphereGeometry(0.17, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#7a5232', { flat: true }), a, [0, 0.06, 0], [1, 0.8, 1]); mesh(CYL(0.02, 0.03, 0.1, 6), mat('#5a3a22'), a, [0, 0.2, 0]); return a; }
B.acorn = () => { const g = new THREE.Group(); acorn(g, [0, 0.2, 0], 1.3); g.userData.ry = -0.3; return g; };
// 案内ロボ「ビット」（うかぶロボット）
B.bit = () => {
  const g = new THREE.Group();
  const body = mat('#b8cfe4', { gloss: true }), dark = mat('#5a7ea0', { gloss: true }), white = mat('#eef4fa', { gloss: true }), cyan = mat('#7ff0ff', { emissive: '#3ae0ff', ei: 2.2 });
  const RB = (w, h, d, r) => new THREE.BoxGeometry(w, h, d, 6, 6, 6);
  const round = (geo, r) => { const p = geo.attributes.position; const v = new THREE.Vector3(); const hw = geo.parameters.width / 2 - r, hh = geo.parameters.height / 2 - r, hd = geo.parameters.depth / 2 - r; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const c = new THREE.Vector3(Math.max(-hw, Math.min(hw, v.x)), Math.max(-hh, Math.min(hh, v.y)), Math.max(-hd, Math.min(hd, v.z))); const d = v.clone().sub(c); if (d.length() > 0) d.setLength(r); p.setXYZ(i, c.x + d.x, c.y + d.y, c.z + d.z); } geo.computeVertexNormals(); return geo; };
  // 頭
  const hd = grp(g, [0, 1.25, 0]);
  mesh(round(RB(1.05, 0.85, 0.8), 0.22), body, hd);
  mesh(round(RB(0.8, 0.55, 0.06), 0.12), mat('#14233a', { gloss: true }), hd, [0, -0.02, 0.4]);
  for (const s of [-1, 1]) mesh(CAP(0.07, 0.1), cyan, hd, [s * 0.18, 0.03, 0.44], [1, 1, 0.4]);
  mesh(new THREE.TorusGeometry(0.1, 0.022, 6, 16, Math.PI), cyan, hd, [0, -0.13, 0.44], [1, 0.8, 1], [0, 0, Math.PI]);
  for (const s of [-1, 1]) { mesh(CYL(0.16, 0.16, 0.1, 24), dark, hd, [s * 0.55, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]); mesh(CYL(0.08, 0.08, 0.12, 16), cyan, hd, [s * 0.58, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]); }
  mesh(CYL(0.025, 0.025, 0.3, 8), dark, hd, [0, 0.55, 0]); mesh(S(0.08), mat('#ffd24a', { emissive: '#ffb020', ei: 1.6 }), hd, [0, 0.74, 0]);
  // 体（小さく、うかぶ）
  mesh(round(RB(0.6, 0.48, 0.48), 0.16), white, g, [0, 0.55, 0]);
  mesh(CYL(0.09, 0.09, 0.02, 20), cyan, g, [0, 0.6, 0.25], [1, 1, 1], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) { mesh(CAP(0.07, 0.16), dark, g, [s * 0.38, 0.55, 0.05], [1, 1, 1], [0.2, 0, s * 0.5]); mesh(S(0.08), white, g, [s * 0.46, 0.42, 0.1]); }
  mesh(new THREE.TorusGeometry(0.26, 0.035, 10, 32), cyan, g, [0, 0.2, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  mesh(CONE(0.18, 0.2, 24), dark, g, [0, 0.26, 0], [1, 1, 1], [Math.PI, 0, 0]);
  g.userData.ry = -0.35; return g;
};
// 影の王（フードとかんむり。顔は暗く、目だけが赤く光る）
B.kage = () => {
  const g = new THREE.Group();
  const cloak = mat('#2c1648', { fur: '#8a5ad0' }), cloak2 = mat('#3e2266', { fur: '#a070e0' }), gold = mat('#f2b63c', { metalness: 0.85, roughness: 0.3 }), red = new THREE.MeshBasicMaterial({ color: '#ff2a1a', toneMapped: false });
  // すそがギザギザのマント
  const prof = [[0.95, 0.0], [0.9, 0.35], [0.72, 0.9], [0.58, 1.4], [0.5, 1.75], [0.3, 1.95], [0, 2.0]].map(([x, y]) => new THREE.Vector2(x, y));
  const cg = new THREE.LatheGeometry(prof, 48); const p = cg.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0.05) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, y + (Math.sin(a * 8) > 0 ? 0.28 : 0) + 0.05); } }
  cg.computeVertexNormals(); mesh(cg, cloak, g, [0, 0.1, 0]);
  mesh(new THREE.TorusGeometry(0.5, 0.08, 10, 32), cloak2, g, [0, 1.8, 0], [1, 1, 0.9], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) { mesh(CONE(0.22, 0.5, 5), cloak2, g, [s * 0.55, 1.85, 0], [1, 1, 1], [0, 0, s * -1.0]); mesh(CAP(0.12, 0.5), cloak, g, [s * 0.66, 1.25, 0.18], [1, 1, 1], [0.5, 0, s * 0.35]); mesh(S(0.11), mat('#3a2258', { gloss: true }), g, [s * 0.72, 0.95, 0.42]); for (const d of [-1, 0, 1]) mesh(CONE(0.025, 0.12, 6), mat('#1a0c28'), g, [s * 0.72 + d * 0.05, 0.85, 0.48], [1, 1, 1], [0.3, 0, Math.PI]); }
  // つえ（紫の玉）
  mesh(CYL(0.04, 0.04, 2.2, 10), mat('#3a2a20', { gloss: true }), g, [0.85, 1.0, 0.45]);
  mesh(S(0.17), mat('#b070ff', { emissive: '#9a4aff', ei: 2.0, gloss: true }), g, [0.85, 2.18, 0.45]);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; mesh(CONE(0.04, 0.22, 6), gold, g, [0.85 + Math.cos(a) * 0.14, 2.05, 0.45 + Math.sin(a) * 0.14], [1, 1, 1], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]); }
  // フードと、暗い顔
  const hd = grp(g, [0, 2.3, 0.05]);
  mesh(S(0.62, 40, 32), cloak2, hd, [0, 0.05, -0.08], [1, 1.05, 1]);
  mesh(S(0.48, 32, 24), mat('#0a0510'), hd, [0, -0.05, 0.2], [1, 1, 0.75]);
  mesh(CONE(0.3, 0.55, 20), cloak2, hd, [0, 0.5, -0.32], [1, 1, 1], [-0.9, 0, 0]);
  for (const s of [-1, 1]) { mesh(S(0.08), red, hd, [s * 0.17, 0.0, 0.53], [1.5, 0.55, 0.5], [0, 0, s * -0.3]); mesh(S(0.025, 8, 6), mat('#ffd0d0', { emissive: '#ffc0c0', ei: 0.8 }), hd, [s * 0.15, 0.02, 0.57]); }
  // むなもとの金具と、すそからたちのぼる影
  mesh(S(0.1, 16, 12), gold, g, [0, 1.72, 0.5], [1, 1, 0.5]); mesh(S(0.05, 10, 8), red, g, [0, 1.72, 0.55]);
  // かんむり
  const cr = grp(hd, [0, 0.55, 0.0]);
  mesh(CYL(0.36, 0.38, 0.14, 32, 1, true), gold, cr, [0, 0, 0]);
  for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; mesh(CONE(0.07, 0.24, 6), gold, cr, [Math.cos(a) * 0.36, 0.18, Math.sin(a) * 0.36]); mesh(S(0.04, 8, 6), red, cr, [Math.cos(a) * 0.37, 0.0, Math.sin(a) * 0.37]); }
  g.userData.ry = -0.3; return g;
};
export const CAST = B;
