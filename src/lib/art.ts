// 脱出ゲーム型の謎解きで使うドット絵（部屋の壁・部屋にあるもの・部品・組み立て台）。すべてこの教材のためのオリジナル。
// 座標は、画面全体を 160×90 マスとしたときのマス目。部屋にあるものは、ここに書いた大きさのまま置く。

export type Art = { w: number; h: number; svg: string };

const r = (x: number, y: number, w: number, h: number, c: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const art = (w: number, h: number, ...parts: string[]): Art => ({ w, h, svg: parts.join('') });
const each = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');

const C = {
  wall: '#d6dfe8',
  wallLine: '#c8d3de',
  trim: '#bccada',
  base: '#5d6b7c',
  floor: '#9a7653',
  floorLine: '#86643f',
  wood: '#a8784e',
  woodDark: '#7a5236',
  metal: '#8d99a8',
  metalDark: '#6c7888',
  metalLight: '#b9c3cf',
  silver: '#c9ced6',
  ink: '#1b2433',
  case: '#2b3443',
  case2: '#353f50',
  slate: '#3a4556',
  slate2: '#4a5566',
  pcb: '#2e6b4f',
  pcbLine: '#3f8a5f',
  pcbDark: '#1f4d38',
  gold: '#e9a23b',
  goldHi: '#ffc94d',
  green: '#7fd1a5',
  red: '#ff6b5a',
  paper: '#f7f9fb',
  blue: '#2e75b6',
  navy: '#1f4e79',
};

// ---- 部屋の壁（160×90） ----
function wall(extra: string) {
  return [
    r(0, 0, 160, 90, C.wall),
    r(0, 0, 160, 4, C.trim),
    each(4, (i) => r(32 + i * 32, 4, 1, 64, C.wallLine)),
    r(0, 68, 160, 3, C.base),
    r(0, 71, 160, 19, C.floor),
    r(0, 77, 160, 1, C.floorLine),
    r(0, 84, 160, 1, C.floorLine),
    each(5, (i) => r(14 + i * 34, 71, 1, 6, C.floorLine)),
    each(5, (i) => r(30 + i * 34, 78, 1, 6, C.floorLine)),
    extra,
  ].join('');
}

export const WALLS: Record<string, string> = {
  // 作業台の壁（窓と机）
  bench: wall(
    [
      // 夕方の窓
      r(124, 10, 28, 22, C.woodDark),
      r(126, 12, 24, 18, '#f0b36a'),
      r(126, 12, 24, 6, '#e38c5a'),
      r(126, 24, 24, 6, '#f6cf8c'),
      r(137, 12, 2, 18, C.woodDark),
      r(126, 20, 24, 1, C.woodDark),
      // 机
      r(4, 56, 152, 4, C.wood),
      r(4, 56, 152, 1, '#c08d5e'),
      r(4, 60, 152, 2, C.woodDark),
      r(8, 62, 4, 9, C.woodDark),
      r(148, 62, 4, 9, C.woodDark),
      // 机の上のケーブル
      r(78, 54, 18, 1, C.ink),
    ].join(''),
  ),
  // 棚の壁
  shelf: wall(
    [
      r(40, 12, 2, 58, C.metalDark),
      r(118, 12, 2, 58, C.metalDark),
      ...[12, 26, 46, 66].map((y) => r(40, y, 80, 2, C.metal) + r(40, y + 2, 80, 1, C.metalDark)),
      // 小さなカレンダー
      r(10, 14, 16, 18, C.paper),
      r(10, 14, 16, 4, '#c0392b'),
      each(3, (i) => r(12, 21 + i * 3, 12, 1, C.metalLight)),
    ].join(''),
  ),
  // ドアの壁
  door: wall(
    [
      r(60, 14, 40, 58, '#5a4232'),
      // 非常口の看板
      r(70, 5, 20, 7, '#1d7a4e'),
      r(72, 7, 2, 2, C.paper),
      r(72, 9, 3, 2, C.paper),
      r(76, 8, 11, 1, C.paper),
      r(76, 10, 8, 1, C.paper),
      // コート掛け
      r(14, 30, 12, 2, C.woodDark),
      r(16, 32, 2, 3, C.woodDark),
      r(22, 32, 2, 3, C.woodDark),
      r(14, 35, 12, 18, '#2e75b6'),
      r(19, 35, 2, 18, '#245e92'),
    ].join(''),
  ),
  // ホワイトボードとロッカーの壁
  board: wall(
    [
      // 額に入った賞状
      r(82, 14, 16, 12, C.woodDark),
      r(83, 15, 14, 10, '#fff7df'),
      r(85, 17, 10, 1, C.gold),
      each(3, (i) => r(85, 19 + i * 2, 10, 1, C.metalLight)),
    ].join(''),
  ),
};

// ---- 部屋にあるもの ----
export const THINGS: Record<string, Art> = {
  pegboard: art(
    52,
    34,
    r(0, 0, 52, 34, '#c9a46b'),
    r(0, 0, 52, 1, '#a8834f'),
    r(0, 33, 52, 1, '#a8834f'),
    r(0, 0, 1, 34, '#a8834f'),
    r(51, 0, 1, 34, '#a8834f'),
    each(12, (i) => each(8, (j) => r(3 + i * 4, 3 + j * 4, 1, 1, '#a8834f'))),
    // スパナ
    r(6, 7, 2, 18, C.metal),
    r(4, 4, 6, 3, C.metal),
    r(6, 4, 2, 2, '#c9a46b'),
    // ドライバー
    r(16, 4, 3, 8, '#c0392b'),
    r(17, 12, 1, 12, C.silver),
    // ペンチ
    r(25, 5, 2, 12, C.blue),
    r(29, 5, 2, 12, C.blue),
    r(26, 17, 4, 6, C.metal),
    // テープ
    r(37, 6, 9, 9, C.gold),
    r(40, 9, 3, 3, '#c9a46b'),
    // はんだごて
    r(4, 28, 12, 2, C.case),
    r(16, 28, 3, 2, C.silver),
    r(19, 29, 1, 1, C.silver),
  ),
  case: art(
    22,
    30,
    r(0, 0, 22, 29, C.case),
    r(1, 1, 20, 27, C.case2),
    r(9, 4, 11, 20, C.ink),
    r(10, 5, 9, 18, '#24303f'),
    r(3, 4, 2, 2, C.metal),
    r(3, 8, 1, 1, C.slate),
    each(4, (i) => r(2, 14 + i * 2, 5, 1, C.ink)),
    r(2, 29, 4, 1, C.ink),
    r(16, 29, 4, 1, C.ink),
  ),
  'case-on': art(
    22,
    30,
    r(0, 0, 22, 29, C.case),
    r(1, 1, 20, 27, C.case2),
    r(9, 4, 11, 20, C.ink),
    r(10, 5, 9, 18, C.navy),
    r(11, 7, 7, 7, '#9cc8f0'),
    r(13, 9, 3, 3, C.navy),
    r(11, 16, 7, 1, C.green),
    r(3, 4, 2, 2, C.green),
    r(3, 8, 1, 1, C.green),
    each(4, (i) => r(2, 14 + i * 2, 5, 1, C.ink)),
    r(2, 29, 4, 1, C.ink),
    r(16, 29, 4, 1, C.ink),
  ),
  monitor: art(
    34,
    26,
    r(0, 0, 34, 21, C.ink),
    r(2, 2, 30, 16, '#2a3446'),
    r(3, 3, 7, 1, C.slate),
    r(3, 4, 3, 1, C.slate),
    r(15, 21, 4, 3, C.case),
    r(10, 24, 14, 2, C.case),
  ),
  'monitor-on': art(
    34,
    26,
    r(0, 0, 34, 21, C.ink),
    r(2, 2, 30, 16, '#0f2f3f'),
    r(4, 4, 12, 1, C.green),
    r(4, 7, 22, 1, C.green),
    r(4, 10, 18, 1, C.green),
    r(4, 13, 6, 1, C.green),
    r(11, 13, 2, 1, C.goldHi),
    r(15, 21, 4, 3, C.case),
    r(10, 24, 14, 2, C.case),
  ),
  drawer: art(26, 7, r(0, 0, 26, 7, '#8a5a3b'), r(1, 1, 24, 5, '#9b6a46'), r(10, 3, 6, 1, '#d9c3a5')),
  'drawer-open': art(26, 9, r(0, 0, 26, 9, '#5a3c27'), r(1, 1, 24, 3, '#3a2a1e'), r(0, 4, 26, 5, '#9b6a46'), r(10, 6, 6, 1, '#d9c3a5')),
  'mb-box': art(
    22,
    12,
    r(0, 0, 22, 12, C.navy),
    r(0, 0, 22, 2, C.blue),
    r(20, 2, 2, 10, '#173b5c'),
    r(2, 4, 13, 6, C.paper),
    r(3, 5, 5, 4, C.pcb),
    r(4, 6, 2, 2, C.silver),
    r(9, 6, 5, 1, C.metal),
    r(9, 8, 4, 1, C.metal),
  ),
  pbox: art(
    20,
    12,
    r(0, 0, 20, 12, C.metal),
    r(0, 0, 20, 1, C.metalLight),
    r(0, 4, 20, 1, C.metalDark),
    r(6, 1, 8, 1, C.metalDark),
    r(2, 6, 6, 5, '#ffe27a'),
    r(3, 7, 4, 1, '#b08a2a'),
    r(3, 9, 3, 1, '#b08a2a'),
    r(10, 7, 1, 1, C.red),
    r(13, 6, 6, 5, '#2b3a52'),
    each(2, (i) => each(2, (j) => r(14 + i * 3, 7 + j * 2, 1, 1, C.silver))),
  ),
  'pbox-open': art(
    20,
    16,
    r(0, 0, 20, 3, C.metalLight),
    r(0, 3, 20, 1, C.metalDark),
    r(0, 4, 20, 12, C.metal),
    r(1, 5, 18, 3, C.slate2),
    r(10, 11, 1, 1, C.green),
    r(13, 10, 6, 5, '#2b3a52'),
    each(2, (i) => each(2, (j) => r(14 + i * 3, 11 + j * 2, 1, 1, C.silver))),
  ),
  cbox: art(
    24,
    16,
    r(0, 2, 24, 14, '#c89b62'),
    r(0, 0, 24, 3, '#d9ae74'),
    r(10, 0, 4, 3, '#e6c590'),
    r(0, 13, 24, 3, '#b5884f'),
    r(3, 6, 1, 5, '#8a5a3b'),
    r(2, 7, 3, 1, '#8a5a3b'),
    r(15, 7, 6, 4, '#e6c590'),
  ),
  'cbox-open': art(
    24,
    18,
    r(0, 0, 6, 4, '#d9ae74'),
    r(18, 0, 6, 4, '#d9ae74'),
    r(0, 4, 24, 14, '#c89b62'),
    r(2, 4, 20, 4, '#7d5a35'),
    r(0, 15, 24, 3, '#b5884f'),
  ),
  plant: art(
    16,
    30,
    r(7, 4, 2, 17, '#3f8a4f'),
    r(2, 6, 6, 3, '#5aa86a'),
    r(8, 2, 6, 3, '#5aa86a'),
    r(1, 12, 6, 3, '#3f8a4f'),
    r(9, 9, 6, 3, '#3f8a4f'),
    r(4, 16, 8, 3, '#5aa86a'),
    r(2, 20, 12, 2, '#c97a4f'),
    r(3, 22, 10, 8, '#b5653d'),
  ),
  door: art(
    32,
    54,
    r(0, 0, 32, 54, '#7b5a43'),
    r(4, 4, 24, 20, '#6b4c37'),
    r(5, 5, 22, 18, '#3a466a'),
    r(6, 6, 6, 1, '#55608a'),
    r(4, 28, 24, 22, '#6b4c37'),
    r(5, 29, 22, 20, '#7b5a43'),
    r(25, 28, 4, 2, '#d9c3a5'),
    r(25, 32, 3, 3, C.case),
  ),
  'door-open': art(32, 54, r(0, 0, 32, 54, '#f6cf8c'), r(0, 0, 32, 20, '#f0b36a'), r(0, 40, 32, 14, '#9a7653'), r(0, 0, 5, 54, '#7b5a43'), r(1, 2, 3, 50, '#6b4c37')),
  keypad: art(
    10,
    14,
    r(0, 0, 10, 14, '#2b3a52'),
    r(1, 1, 8, 3, '#0f2f3f'),
    each(3, (i) => each(3, (j) => r(1 + i * 3, 5 + j * 3, 2, 2, C.silver))),
    r(8, 1, 1, 1, C.red),
  ),
  'keypad-ok': art(
    10,
    14,
    r(0, 0, 10, 14, '#2b3a52'),
    r(1, 1, 8, 3, C.green),
    each(3, (i) => each(3, (j) => r(1 + i * 3, 5 + j * 3, 2, 2, C.silver))),
  ),
  clock: art(
    12,
    12,
    r(2, 0, 8, 12, C.case),
    r(0, 2, 12, 8, C.case),
    r(1, 1, 10, 10, C.case),
    r(2, 1, 8, 10, C.paper),
    r(1, 2, 10, 8, C.paper),
    r(6, 3, 1, 3, C.ink),
    r(6, 6, 3, 1, C.ink),
  ),
  poster: art(
    20,
    26,
    r(0, 0, 20, 26, '#fff7df'),
    r(0, 0, 20, 5, '#c0392b'),
    r(3, 2, 14, 1, '#ffffff'),
    r(3, 8, 14, 1, C.metal),
    r(3, 11, 12, 1, C.metal),
    r(3, 14, 14, 1, C.metal),
    r(3, 17, 10, 1, C.metal),
    r(14, 19, 3, 2, C.gold),
    r(13, 21, 3, 2, C.gold),
    r(0, 25, 20, 1, '#d8c9a6'),
  ),
  whiteboard: art(
    64,
    34,
    r(0, 0, 64, 32, '#9aa6b4'),
    r(1, 1, 62, 30, C.paper),
    r(4, 3, 26, 2, C.blue),
    ...[8, 12, 16, 20, 24].map((y, i) => r(5, y, 3, 3, '#c0392b') + r(10, y + 1, [14, 12, 13, 12, 14][i], 1, C.ink)),
    // 5つの装置の図
    r(36, 9, 8, 5, '#dfe7f2'),
    r(52, 9, 8, 5, '#dfe7f2'),
    r(44, 11, 8, 1, C.ink),
    r(44, 19, 8, 6, '#dfe7f2'),
    r(39, 14, 1, 8, C.ink),
    r(39, 22, 5, 1, C.ink),
    r(56, 14, 1, 8, C.ink),
    r(52, 22, 4, 1, C.ink),
    r(4, 32, 56, 2, '#9aa6b4'),
    r(8, 31, 6, 1, '#c0392b'),
    r(16, 31, 6, 1, C.blue),
  ),
  locker: art(
    26,
    52,
    r(0, 0, 26, 52, '#5f7e9e'),
    r(0, 0, 26, 1, '#7b97b5'),
    r(0, 0, 1, 52, '#4d6a88'),
    r(25, 0, 1, 52, '#4d6a88'),
    each(3, (i) => r(6, 5 + i * 2, 14, 1, '#4d6a88')),
    r(20, 26, 2, 7, '#d9c3a5'),
    r(6, 18, 12, 9, '#2b3a52'),
    r(7, 20, 4, 5, C.blue),
    r(13, 20, 4, 5, C.gold),
    r(1, 50, 24, 2, '#4d6a88'),
  ),
  'locker-open': art(
    34,
    52,
    // 開いた扉（左）
    r(0, 2, 6, 48, '#5f7e9e'),
    r(0, 2, 1, 48, '#4d6a88'),
    each(3, (i) => r(1, 7 + i * 2, 4, 1, '#4d6a88')),
    // 中
    r(8, 0, 26, 52, '#4d6a88'),
    r(9, 1, 24, 49, C.case),
    r(9, 16, 24, 1, C.metalDark),
    r(9, 30, 24, 1, C.metalDark),
    r(8, 50, 26, 2, '#4d6a88'),
  ),
  trash: art(10, 12, r(0, 1, 10, 11, C.metal), r(0, 0, 10, 2, C.metalDark), r(3, 4, 1, 6, C.metalDark), r(6, 4, 1, 6, C.metalDark), r(2, 0, 3, 1, C.paper)),
};

// ---- 部品（持ち物と、組み立て台に付けたときの絵） ----
export const PARTS: Record<string, Art> = {
  motherboard: art(
    84,
    52,
    r(0, 0, 84, 52, C.pcb),
    r(0, 0, 84, 1, C.pcbLine),
    r(0, 51, 84, 1, C.pcbDark),
    ...[
      [2, 2],
      [80, 2],
      [2, 48],
      [80, 48],
    ].map(([x, y]) => r(x, y, 2, 2, C.silver)),
    // 配線
    r(14, 30, 12, 1, C.pcbLine),
    r(18, 30, 1, 10, C.pcbLine),
    r(46, 22, 1, 20, C.pcbLine),
    r(46, 22, 8, 1, C.pcbLine),
    r(52, 40, 4, 1, C.pcbLine),
    r(76, 34, 1, 14, C.pcbLine),
    r(60, 48, 16, 1, C.pcbLine),
    // 外とつなぐ端子のカバー
    r(1, 3, 12, 24, C.slate),
    r(2, 4, 10, 22, C.slate2),
    // チップセットのヒートシンク
    r(58, 32, 14, 12, C.metal),
    each(4, (i) => r(58, 34 + i * 3, 14, 1, C.metalDark)),
    // 拡張スロット
    r(16, 42, 50, 3, C.ink),
    r(16, 42, 2, 3, C.metal),
    // コンデンサ
    ...[
      [24, 8],
      [24, 13],
      [45, 8],
      [45, 13],
      [24, 18],
    ].map(([x, y]) => r(x, y, 2, 3, C.ink) + r(x, y, 2, 1, C.metal)),
    // ボタン電池
    r(76, 22, 6, 6, C.silver),
    r(77, 23, 4, 4, C.metalLight),
  ),
  psu: art(
    28,
    16,
    r(0, 0, 28, 16, C.slate2),
    r(0, 0, 28, 1, C.metalDark),
    r(4, 3, 10, 10, C.case),
    r(3, 4, 12, 8, C.case),
    each(4, (i) => r(5, 5 + i * 2, 8, 1, C.slate2)),
    r(8, 7, 2, 2, C.metal),
    r(18, 3, 7, 6, C.goldHi),
    r(19, 5, 5, 1, '#8a6d1a'),
    r(19, 7, 3, 1, '#8a6d1a'),
    r(20, 11, 8, 3, C.ink),
  ),
  cpu: art(
    12,
    12,
    r(0, 0, 12, 12, C.pcb),
    r(1, 1, 10, 10, C.silver),
    r(1, 1, 10, 1, '#e3e7ec'),
    r(10, 1, 1, 10, '#a3abb6'),
    r(1, 10, 10, 1, '#a3abb6'),
    r(3, 4, 6, 1, '#7d8896'),
    r(3, 6, 4, 1, '#7d8896'),
    // 向きの目印（▲）
    r(1, 8, 1, 1, C.gold),
    r(1, 9, 2, 1, C.gold),
    r(1, 10, 3, 1, C.gold),
  ),
  memory: art(
    24,
    6,
    r(0, 0, 24, 4, C.pcb),
    r(0, 4, 8, 1, C.pcb),
    r(10, 4, 14, 1, C.pcb),
    each(4, (i) => r(2 + i * 5 + (i > 1 ? 1 : 0), 1, 4, 2, C.ink)),
    r(0, 5, 8, 1, C.gold),
    r(10, 5, 14, 1, C.gold),
  ),
  ssd: art(
    20,
    6,
    r(0, 0, 19, 6, '#24543d'),
    r(19, 0, 1, 2, '#24543d'),
    r(19, 4, 1, 2, '#24543d'),
    r(0, 1, 2, 4, C.gold),
    r(4, 1, 6, 4, C.ink),
    r(11, 1, 6, 4, C.ink),
    r(12, 2, 3, 2, C.paper),
  ),
  keyboard: art(
    24,
    6,
    r(0, 0, 24, 6, C.case),
    each(11, (i) => r(1 + i * 2, 1, 1, 1, C.metal)),
    each(11, (i) => r(2 + i * 2, 3, 1, 1, C.metal)),
    r(8, 4, 8, 1, C.metal),
  ),
  mouse: art(
    8,
    10,
    r(1, 0, 6, 10, '#e8edf2'),
    r(0, 2, 8, 6, '#e8edf2'),
    r(4, 0, 1, 4, '#b9c3cf'),
    r(3, 1, 2, 2, C.case),
    r(1, 8, 6, 1, '#c9d1dc'),
  ),
};

// ---- 組み立て台（パソコンのケースの中） ----
export const BOARDS: Record<string, string> = {
  pc: [
    r(0, 0, 160, 90, C.wood),
    ...[22, 45, 68].map((y) => r(0, y, 160, 1, '#966a43')),
    r(14, 2, 132, 86, C.case),
    r(18, 6, 124, 56, C.slate2),
    r(18, 62, 124, 2, C.case),
    r(18, 64, 124, 20, C.slate),
    // 後ろのファン
    r(20, 34, 16, 16, C.case),
    r(22, 36, 12, 12, C.slate),
    r(27, 41, 2, 2, C.metal),
    // 拡張スロットのふた
    each(4, (i) => r(20, 54 + i * 2, 16, 1, C.metalDark)),
    // ドライブのかご
    r(128, 10, 12, 30, C.slate),
    each(4, (i) => r(129, 13 + i * 7, 10, 1, C.case)),
    // ねじ穴
    ...[
      [42, 10],
      [122, 10],
      [42, 58],
      [122, 58],
    ].map(([x, y]) => r(x, y, 2, 2, C.metalDark)),
  ].join(''),
};

// ---- 取り付け口（組み立て台の上に描く） ----
export const SLOTS: Record<string, Art> = {
  socket: art(
    14,
    14,
    r(0, 0, 14, 14, C.metalDark),
    r(1, 1, 12, 12, C.slate),
    each(6, (i) => each(6, (j) => r(2 + i * 2, 2 + j * 2, 1, 1, '#b08a2a'))),
    r(1, 10, 1, 1, C.goldHi),
    r(1, 11, 2, 1, C.goldHi),
    r(1, 12, 3, 1, C.goldHi),
  ),
  dimm: art(26, 6, r(0, 1, 26, 4, C.ink), r(0, 0, 2, 6, C.silver), r(24, 0, 2, 6, C.silver), r(9, 2, 2, 3, C.silver)),
  m2: art(22, 6, r(0, 0, 4, 6, C.ink), r(1, 1, 2, 4, C.slate), r(4, 0, 16, 1, C.pcbLine), r(4, 5, 16, 1, C.pcbLine), r(20, 2, 2, 2, C.silver)),
  usb: art(10, 8, r(0, 0, 10, 8, C.slate), r(2, 2, 6, 4, C.silver), r(3, 3, 4, 2, C.blue)),
  'usb-plug': art(10, 8, r(0, 0, 10, 8, C.slate), r(0, 1, 7, 6, C.ink), r(7, 2, 3, 4, C.silver), r(1, 3, 5, 1, C.case)),
};

export const ARTS: Record<string, Art> = { ...THINGS, ...PARTS, ...SLOTS };

/** 絵を、ほかの SVG の中に置ける <svg> にする（x, y を書くと、その場所に置く） */
export function placeArt(a: Art, x?: number, y?: number, w = a.w, h = a.h) {
  const pos = x === undefined ? '' : ` x="${x}" y="${y}" width="${w}" height="${h}"`;
  return `<svg${pos} viewBox="0 0 ${a.w} ${a.h}" preserveAspectRatio="xMidYMid meet" shape-rendering="crispEdges" aria-hidden="true">${a.svg}</svg>`;
}
