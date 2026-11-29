// 謎解きで使うドット絵（キャラクターと背景）。すべてこの教材のためのオリジナル。
// キャラクターは 12×12 マスの文字の並びで描く（. は透明、ほかの文字は palette の色）

type Sprite = { rows: string[]; palette: Record<string, string> };

export const SPRITES: Record<'robot' | 'chef' | 'cook' | 'owl', Sprite> = {
  // 案内ロボ「ビット」
  robot: {
    rows: [
      '.....yy.....',
      '.....kk.....',
      '..kkkkkkkk..',
      '.kggggggggk.',
      '.kgwwggwwgk.',
      '.kgwbggwbgk.',
      '.kggggggggk.',
      '.kggrrrrggk.',
      '.kggggggggk.',
      '..kkkkkkkk..',
      '...kggggk...',
      '..kkkkkkkk..',
    ],
    palette: { k: '#1b2433', g: '#a9c1d6', w: '#ffffff', b: '#1f4e79', y: '#ffc94d', r: '#2b3a52' },
  },
  // まるた店長（コック帽とひげ）
  chef: {
    rows: [
      '...wwwwww...',
      '..wwwwwwww..',
      '..wwwwwwww..',
      '..hhhhhhhh..',
      '..ssssssss..',
      '.ssksssskss.',
      '.ssssssssss.',
      '.ssmmmmmmss.',
      '..ssssssss..',
      '...ssssss...',
      '..wwwrrwww..',
      '.wwwwrrwwww.',
    ],
    palette: { w: '#ffffff', h: '#c9d1dc', s: '#f2c9a0', k: '#1b2433', m: '#6b4226', r: '#c0392b' },
  },
  // 2号店のシェフ「ソラ」（青いバンダナ）
  cook: {
    rows: [
      '............',
      '..nnnnnnnn..',
      '.nnnnnnnnnn.',
      '.hnnnnnnnnh.',
      '.hssssssssh.',
      '.hskssssksh.',
      '.hssssssssh.',
      '..sssrrsss..',
      '...ssssss...',
      '..wwwwwwww..',
      '.wwnwwwwnww.',
      '.wwwwwwwwww.',
    ],
    palette: { n: '#2e75b6', h: '#4a3426', s: '#f2c9a0', k: '#1b2433', r: '#d9534f', w: '#ffffff' },
  },
  // のぞき見名人「ミミ」（耳の大きなミミズク）
  owl: {
    rows: [
      '.p........p.',
      '.pp......pp.',
      '.pppppppppp.',
      'pppppppppppp',
      'ppyyyppyyypp',
      'ppykyppykypp',
      'ppyyyppyyypp',
      'pppppooppppp',
      '.pllllllllp.',
      '.pllllllllp.',
      '..pllllllp..',
      '...oo..oo...',
    ],
    palette: { p: '#6b4f8a', l: '#d9cbe8', y: '#ffd84a', k: '#1b2433', o: '#f08a24' },
  },
};

/** ドット絵を SVG の文字列にする（同じ色が横に続くところは1つの長方形にまとめる） */
export function spriteSvg(name: keyof typeof SPRITES): string {
  const { rows, palette } = SPRITES[name];
  const w = rows[0].length;
  const h = rows.length;
  let rects = '';
  rows.forEach((row, y) => {
    let x = 0;
    while (x < w) {
      const c = row[x];
      let n = 1;
      while (x + n < w && row[x + n] === c) n++;
      if (c !== '.' && palette[c]) rects += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${palette[c]}"/>`;
      x += n;
    }
  });
  return `<svg viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

// ---- 背景（160×90） ----
const donut = (x: number, y: number, c: string) =>
  `<rect x="${x}" y="${y + 1}" width="8" height="4" fill="${c}"/><rect x="${x + 1}" y="${y}" width="6" height="6" fill="${c}"/><rect x="${x + 3}" y="${y + 2}" width="2" height="2" fill="#8a5a3b"/>`;

const windowsRow = (x0: number, y: number, n: number, lit: number[]) =>
  Array.from({ length: n }, (_, i) =>
    `<rect x="${x0 + i * 6}" y="${y}" width="3" height="3" fill="${lit.includes(i) ? '#ffd56b' : '#3a466a'}"/>`,
  ).join('');

export const SCENES: Record<'shop' | 'night' | 'kitchen', string> = {
  // ドーナツ屋「まるまる」の店内
  shop: [
    '<rect width="160" height="90" fill="#f6e7d0"/>',
    '<rect y="0" width="160" height="6" fill="#e2c9a4"/>',
    // 窓
    '<rect x="10" y="12" width="34" height="26" fill="#8a5a3b"/><rect x="12" y="14" width="30" height="22" fill="#a9d6f2"/><rect x="26" y="14" width="2" height="22" fill="#8a5a3b"/><rect x="12" y="24" width="30" height="2" fill="#8a5a3b"/>',
    // 看板
    '<rect x="60" y="10" width="40" height="12" fill="#c0392b"/><rect x="62" y="12" width="36" height="8" fill="#ffffff"/>',
    '<rect x="66" y="14" width="4" height="4" fill="#c0392b"/><rect x="73" y="14" width="4" height="4" fill="#c0392b"/><rect x="80" y="14" width="4" height="4" fill="#c0392b"/><rect x="87" y="14" width="4" height="4" fill="#c0392b"/>',
    // 棚とドーナツ
    '<rect x="110" y="14" width="42" height="40" fill="#b07a4f"/><rect x="112" y="16" width="38" height="36" fill="#f3dcc0"/><rect x="112" y="33" width="38" height="2" fill="#b07a4f"/>',
    donut(114, 24, '#e98aa8'), donut(124, 24, '#c98a4b'), donut(134, 24, '#f2c94c'), donut(114, 42, '#8a5a3b'), donut(124, 42, '#e98aa8'), donut(134, 42, '#ffffff'),
    // カウンターと床
    '<rect y="62" width="160" height="28" fill="#c9a27c"/><rect y="58" width="160" height="8" fill="#8a5a3b"/><rect y="66" width="160" height="2" fill="#6e4528"/>',
  ].join(''),
  // 夜の街（ミミがいるところ）
  night: [
    '<rect width="160" height="90" fill="#1b2340"/>',
    '<rect x="128" y="8" width="12" height="12" fill="#f3e7a0"/><rect x="126" y="10" width="16" height="8" fill="#f3e7a0"/><rect x="134" y="10" width="6" height="6" fill="#1b2340"/>',
    '<rect x="12" y="10" width="1" height="1" fill="#ffffff"/><rect x="40" y="6" width="1" height="1" fill="#ffffff"/><rect x="72" y="14" width="1" height="1" fill="#ffffff"/><rect x="100" y="8" width="1" height="1" fill="#ffffff"/>',
    // ビル
    '<rect x="4" y="36" width="34" height="54" fill="#2a3352"/>', windowsRow(8, 42, 5, [1, 3]), windowsRow(8, 50, 5, [0]), windowsRow(8, 58, 5, [2, 4]),
    '<rect x="44" y="26" width="28" height="64" fill="#232c49"/>', windowsRow(48, 32, 4, [0, 2]), windowsRow(48, 40, 4, [3]), windowsRow(48, 48, 4, [1]),
    '<rect x="78" y="44" width="36" height="46" fill="#2a3352"/>', windowsRow(82, 50, 6, [4]), windowsRow(82, 58, 6, [0, 5]),
    '<rect x="120" y="32" width="36" height="58" fill="#232c49"/>', windowsRow(124, 38, 6, [1]), windowsRow(124, 46, 6, [3, 4]),
    // 電線（ミミが聞き耳を立てる）
    '<rect x="0" y="30" width="160" height="1" fill="#55608a"/>',
    '<rect y="78" width="160" height="12" fill="#151b30"/>',
  ].join(''),
  // 2号店のキッチン
  kitchen: [
    '<rect width="160" height="90" fill="#e5f0f5"/>',
    ...Array.from({ length: 8 }, (_, i) => `<rect x="0" y="${8 + i * 8}" width="160" height="1" fill="#cfdfe8"/>`),
    ...Array.from({ length: 10 }, (_, i) => `<rect x="${i * 16 + 8}" y="0" width="1" height="64" fill="#cfdfe8"/>`),
    // オーブン
    '<rect x="108" y="26" width="40" height="36" fill="#9aa7b5"/><rect x="112" y="34" width="32" height="20" fill="#3a4556"/><rect x="114" y="36" width="28" height="16" fill="#f0a35a"/><rect x="112" y="28" width="4" height="4" fill="#3a4556"/><rect x="120" y="28" width="4" height="4" fill="#3a4556"/>',
    // 棚と南京錠
    '<rect x="12" y="20" width="46" height="3" fill="#8a9bb0"/>',
    '<rect x="16" y="11" width="6" height="2" fill="#7a8aa0"/><rect x="15" y="12" width="2" height="4" fill="#7a8aa0"/><rect x="21" y="12" width="2" height="4" fill="#7a8aa0"/><rect x="14" y="15" width="10" height="5" fill="#f2c94c"/>',
    '<rect x="32" y="11" width="6" height="2" fill="#7a8aa0"/><rect x="31" y="12" width="2" height="4" fill="#7a8aa0"/><rect x="37" y="12" width="2" height="4" fill="#7a8aa0"/><rect x="30" y="15" width="10" height="5" fill="#f2c94c"/>',
    // 台
    '<rect y="64" width="160" height="26" fill="#c9a27c"/><rect y="62" width="160" height="4" fill="#a37c58"/>',
  ].join(''),
};

export function sceneSvg(name: keyof typeof SCENES): string {
  return `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">${SCENES[name]}</svg>`;
}
