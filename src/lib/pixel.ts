// 謎解きで使うドット絵（キャラクターと背景）。すべてこの教材のためのオリジナル。
// キャラクターは 12×12 マス（戦う画面の全身の絵は 16×16 マス）の文字の並びで描く（. は透明、ほかの文字は palette の色）
// dark は、影の王にあやつられているときの色（RPG型の敵の動物）

type Sprite = { rows: string[]; palette: Record<string, string>; dark?: Record<string, string> };

export type SpriteName = 'robot' | 'chef' | 'cook' | 'owl' | 'engineer' | 'hero' | 'hero-battle' | 'shadow' | 'rabbit' | 'boar' | 'turtle' | 'fox' | 'tanuki' | 'bear' | 'wolf' | 'deer' | 'squirrel' | 'crow' | 'goat' | 'eagle' | 'acorn';

export const SPRITES: Record<SpriteName, Sprite> = {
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
  // パソコン工房の「ハンダ親方」（帽子とゴーグル、白いひげ）
  engineer: {
    rows: [
      '...oooooo...',
      '..oooooooo..',
      '.oooooooooo.',
      '.hhhhhhhhhh.',
      '.hbbhhhhbbh.',
      '.ssssssssss.',
      '.ssksssskss.',
      '.ssssssssss.',
      '.swwwwwwwws.',
      '..swwwwwws..',
      '..nnnyynnn..',
      '.nnnnnnnnnn.',
    ],
    palette: { o: '#e07b2a', h: '#3a4556', b: '#9cc8f0', s: '#f2c9a0', k: '#1b2433', w: '#f2f4f7', n: '#2e5e8a', y: '#ffc94d' },
  },
  // 勇者ユウ（顔）
  hero: {
    rows: [
      '...hhhhhh...',
      '..hhhhhhhh..',
      '.hhhhhhhhhh.',
      '.hrrrrrrrrh.',
      '.hssssssssh.',
      '.ssksssskss.',
      '.ssssssssss.',
      '..sssmmsss..',
      '...ssssss...',
      '..bbbwwbbb..',
      '.bbbbyybbbb.',
      'bbbbbbbbbbbb',
    ],
    palette: { h: '#6b3f22', r: '#c0392b', s: '#f2c9a0', k: '#1b2433', m: '#c96a5a', b: '#2e75b6', w: '#f2f4f7', y: '#e9a23b' },
  },
  // 勇者ユウ（戦う画面の全身。右を向いて光の剣をかまえる）
  'hero-battle': {
    rows: [
      '......hhhh......',
      '.....hhhhhh.....',
      '.....rrrrrr.....',
      '.....ssssss.....',
      '.....sssksk.....',
      '.....ssssss.....',
      '......ssss....l.',
      '....bbbwbb...l..',
      '...bbbbbbbb.l...',
      '..sbbbbbbbby....',
      '...bbyyyybb.....',
      '...bbbbbbbb.....',
      '...nnnn.nnnn....',
      '...nnn...nnn....',
      '...ddd...ddd....',
      '..dddd...dddd...',
    ],
    palette: { h: '#6b3f22', r: '#c0392b', s: '#f2c9a0', k: '#1b2433', b: '#2e75b6', w: '#f2f4f7', y: '#e9a23b', l: '#fff3a8', n: '#3a4556', d: '#5a3c27' },
  },
  // 影の王（悪の親玉）
  shadow: {
    rows: [
      '...y.yy.y...',
      '...yyyyyy...',
      '..pppppppp..',
      '.pppppppppp.',
      '.ppkkkkkkpp.',
      '.pkrkkkkrkp.',
      '.pkkkkkkkkp.',
      '.pkkkwwkkkp.',
      '.ppkkkkkkpp.',
      'pppppppppppp',
      'ppqppppppqpp',
      'pppppppppppp',
    ],
    palette: { y: '#ffc94d', p: '#3b1f5c', k: '#120b1c', r: '#ff3b3b', w: '#e8e8f0', q: '#5a3486' },
  },
  // ウサギ（左を向いている）
  rabbit: {
    rows: [
      '...ww.ww........',
      '...wp.wp........',
      '...wp.wp........',
      '...ww.ww........',
      '..wwwwwww.......',
      '.wwkwwwwww......',
      '.wwwwwwwww......',
      'pwwwwwwwwww.....',
      '..wwwwwwwwwww...',
      '..wwwwwwwwwwww..',
      '..wwwwwwwwwwwwg.',
      '...wwwwwwwwwwgg.',
      '....gggggggggg..',
      '....gg....gg....',
      '...ggg...ggg....',
      '................',
    ],
    palette: { w: '#f4f6f9', p: '#e98aa8', k: '#1b2433', g: '#c9d1dc' },
    dark: { w: '#6a4c8c', p: '#3b1f5c', k: '#ff3b3b', g: '#4b3366' },
  },
  // イノシシ
  boar: {
    rows: [
      '................',
      '................',
      '......bbbbbb....',
      '....bbbbbbbbbb..',
      '..rrrrrrrrrrrrb.',
      '.rrkrrrrrrrrrrr.',
      'nrrrrrrrrrrrrrr.',
      'nwrrrrrrrrrrrrrb',
      '.wrrrrrrrrrrrrrb',
      '..rrrrrrrrrrrrr.',
      '..rrrrrrrrrrrrr.',
      '...rrrrrrrrrrr..',
      '...dd.dd...dd.dd',
      '...dd.dd...dd.dd',
      '...dd.dd...dd.dd',
      '................',
    ],
    palette: { r: '#8a5a3b', b: '#5a3c27', k: '#1b2433', n: '#d9a07a', w: '#f2f4f7', d: '#4a3020' },
    dark: { r: '#5b3f7a', b: '#3b1f5c', k: '#ff3b3b', n: '#7d5a9e', d: '#2e1a45' },
  },
  // カメ
  turtle: {
    rows: [
      '................',
      '................',
      '................',
      '.......gggggg...',
      '.....gghhgghhg..',
      '....ggggggggggg.',
      '...gghhgghhgghg.',
      '.ss.gggggggggggg',
      'sksyyyyyyyyyyyy.',
      'sss.yyyyyyyyyyy.',
      '....ss....ss....',
      '....ss....ss....',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { g: '#3f8a4f', h: '#2e6b3c', s: '#9bc46a', k: '#1b2433', y: '#e6d79a' },
    dark: { g: '#4b3366', h: '#3b1f5c', s: '#7d5a9e', k: '#ff3b3b', y: '#9a86b8' },
  },
  // キツネ（左を向いて、しっぽを立てている）
  fox: {
    rows: [
      '...o..o.........',
      '...oo.oo........',
      '...oooooo.......',
      '..oeooooo.......',
      'koooooooo.......',
      '.wwwoooo........',
      '...wwoooo.....oo',
      '...wwwooooo..ooo',
      '...wwwoooooooooo',
      '...wwoooooooooow',
      '...oooooooooo.ww',
      '...oooooooooo...',
      '...oo.oo..oo.oo.',
      '...kk.kk..kk.kk.',
      '................',
      '................',
    ],
    palette: { o: '#e07b2a', w: '#f4f6f9', e: '#1b2433', k: '#3a2416' },
    dark: { o: '#6a4c8c', w: '#9a86b8', e: '#ff3b3b', k: '#2e1a45' },
  },
  // タヌキ（正面）
  tanuki: {
    rows: [
      '................',
      '..bb......bb....',
      '..bbbbbbbbbb....',
      '.bbbbbbbbbbbb...',
      '.bmmmbbbbmmmb...',
      '.bmemmbbmmemb...',
      '.bbmmbwwbmmbb...',
      '..bbbwkkwbbb....',
      '...bbwwwwbb.....',
      '..bbbbbbbbbb....',
      '.bbbyyyyyybbb...',
      '.bbyyyyyyyybb.tt',
      '.bbyyyyyyyybbttt',
      '..bbbbbbbbbb.ttt',
      '..kkk....kkk....',
      '................',
    ],
    palette: { b: '#8a6a4a', m: '#3a2a1e', e: '#f4f6f9', w: '#e8dcc8', k: '#2b1d12', y: '#d9c3a5', t: '#5a4030' },
    dark: { b: '#5b3f7a', m: '#2e1a45', e: '#ff3b3b', w: '#9a86b8', k: '#1b0f2a', y: '#7d5a9e', t: '#3b1f5c' },
  },
  // クマ（正面）
  bear: {
    rows: [
      '..bbb......bbb..',
      '..bibbbbbbbbib..',
      '.bbbbbbbbbbbbbb.',
      '.bbkbbbbbbbbkbb.',
      '.bbbbbwwwwbbbbb.',
      '.bbbbwwnnwwbbbb.',
      '..bbbwwwwwwbbb..',
      '...bbbbbbbbbb...',
      '..bbbbbbbbbbbb..',
      '.bbbbbyyyybbbbb.',
      'bbbbbyyyyyybbbbb',
      'bbbbbyyyyyybbbbb',
      '.bbbbbyyyybbbbb.',
      '.bbbbbbbbbbbbbb.',
      '.ddd........ddd.',
      '................',
    ],
    palette: { b: '#7a4a2a', i: '#c98a6a', k: '#1b2433', w: '#d9b48a', n: '#2b1d12', y: '#a8754a', d: '#4a2c18' },
    dark: { b: '#4b3366', i: '#7d5a9e', k: '#ff3b3b', w: '#7d5a9e', n: '#1b0f2a', y: '#5b3f7a', d: '#2e1a45' },
  },
  // オオカミ（左を向いている）
  wolf: {
    rows: [
      '................',
      '...g.g..........',
      '...ggg..........',
      '..ggggg.........',
      '.ggeggg.........',
      'kgggggg.......g.',
      '.wwgggggggggggg.',
      '..wggggggggggg..',
      '...ggggggggggg..',
      '...gwwwwwwwggg..',
      '...gggggggggg...',
      '...gg.gg..gg.gg.',
      '...gg.gg..gg.gg.',
      '...kk.kk..kk.kk.',
      '................',
      '................',
    ],
    palette: { g: '#8d99a8', w: '#e8edf2', e: '#1b2433', k: '#3a4556' },
    dark: { g: '#5b3f7a', w: '#9a86b8', e: '#ff3b3b', k: '#2e1a45' },
  },
  // シカ
  deer: {
    rows: [
      '..a.a...........',
      '..aaa...........',
      '...a............',
      '..ddd...........',
      '.ddedd..........',
      'kdddd...........',
      '..ddd...........',
      '..dddddddddddd..',
      '..dwdddddwdddd..',
      '..ddddddddddddw.',
      '..dddwdddddddd..',
      '...dd.......dd..',
      '...dd.......dd..',
      '...dd.......dd..',
      '...kk.......kk..',
      '................',
    ],
    palette: { a: '#c4a06a', d: '#b07a4a', e: '#1b2433', k: '#3a2416', w: '#f4ead8' },
    dark: { a: '#7d5a9e', d: '#5b3f7a', e: '#ff3b3b', k: '#2e1a45', w: '#9a86b8' },
  },
  // カラス
  crow: {
    rows: [
      '................',
      '................',
      '....kkkk........',
      '...kkkkkk.......',
      '..kkekkkkk......',
      'ykkkkkkkkk......',
      '.yykkkkkkkk.....',
      '...kkkkkgkkkk...',
      '...kkkkkkgkkkkk.',
      '....kkkkkkggkkkk',
      '.....kkkkkkkkkk.',
      '......kkkkkkk...',
      '.......y..y.....',
      '.......y..y.....',
      '......yy.yy.....',
      '................',
    ],
    palette: { k: '#2b3140', g: '#56627a', e: '#f4f6f9', y: '#6b7385' },
    dark: { k: '#3b1f5c', g: '#6a4c8c', e: '#ff3b3b', y: '#2e1a45' },
  },
  // ヤギ
  goat: {
    rows: [
      '................',
      '..h..h..........',
      '..hh.hh.........',
      '...wwww.........',
      '..wwwwww........',
      '.wewwwww........',
      'wwwwwwww........',
      '.bwww.www.......',
      '.bb...wwwwwwwwww',
      '......wwwwwwwwww',
      '......wwwwwwwwww',
      '......wwwwwwwww.',
      '.......w.w..w.w.',
      '.......w.w..w.w.',
      '.......k.k..k.k.',
      '................',
    ],
    palette: { h: '#a89a7a', w: '#f2efe6', e: '#1b2433', b: '#cfc6b2', k: '#5a4a3a' },
    dark: { h: '#3b1f5c', w: '#7d5a9e', e: '#ff3b3b', b: '#5b3f7a', k: '#2e1a45' },
  },
  // オオワシ（ボス。24×24 で、ほかの動物より大きい）
  eagle: {
    rows: [
      '........................',
      '..............dd........',
      '............ddbbd.......',
      '...........dbbbbbd......',
      '....wwww...dbbbbbbd.....',
      '...wwwwwww.dbbfbbbbd....',
      '..ywewwwww.dbbbfbbbbd...',
      '.yyywwwwwwbbbbbbfbbbbd..',
      'yyy.wwwwwbbbbbbbbfbbbbd.',
      'y....wwwbbbbbbbbbbfbbbd.',
      '......wbbbbbbbbbbbbffbbd',
      '......bbbbbbbbbbbbbbbfbd',
      '......bbbbbbbbbbbbbbbbfd',
      '.......bbbbbbbbbbbbbbbbd',
      '........bbbbbbbbbbbbbbd.',
      '.........bbbbbbbbbbbbwww',
      '..........bbbbbbbbbbwwww',
      '...........bbbbbbbb.www.',
      '............t...t.......',
      '............t...t.......',
      '...........tt..tt.......',
      '..........t.t.t.t.......',
      '........................',
      '........................',
    ],
    palette: { w: '#f4f6f9', y: '#f2b134', e: '#1b2433', b: '#6b4226', d: '#4a2c18', f: '#9a6a44', t: '#f2b134' },
    dark: { w: '#9a86b8', y: '#5b3f7a', e: '#ff3b3b', b: '#4b3366', d: '#2e1a45', f: '#6a4c8c', t: '#5b3f7a' },
  },
  // リス
  squirrel: {
    rows: [
      '..........tt....',
      '.........tttt...',
      '...o.o..tttttt..',
      '...ooo..tttttt..',
      '..ooooo..ttttt..',
      '.ooeooo...tttt..',
      'koooooo...tttt..',
      '..wwooo..ttttt..',
      '..wwoooootttt...',
      '..wwwoooottt....',
      '..wwwoooooo.....',
      '..wwwoooooo.....',
      '...oo..oo.......',
      '...kk..kk.......',
      '................',
      '................',
    ],
    palette: { o: '#c9783e', t: '#a8602e', w: '#f4ead8', e: '#1b2433', k: '#5a3c27' },
  },
  // どんぐり（8×8）
  acorn: {
    rows: ['..cccc..', '.cccccc.', 'cccccccc', '.nnnnnn.', '.nnnnnn.', '.nnnnnn.', '..nnnn..', '...nn...'],
    palette: { c: '#7a5236', n: '#c98a4b' },
  },
};

/** ドット絵を SVG の文字列にする（同じ色が横に続くところは1つの長方形にまとめる） */
export function spriteSvg(name: keyof typeof SPRITES, dark = false): string {
  const sp = SPRITES[name];
  const rows = sp.rows;
  const palette = dark && sp.dark ? { ...sp.palette, ...sp.dark } : sp.palette;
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

const tree = (x: number, y: number) =>
  `<rect x="${x + 4}" y="${y + 12}" width="4" height="10" fill="#7a5236"/><rect x="${x}" y="${y + 2}" width="12" height="11" fill="#3f8a4f"/><rect x="${x + 2}" y="${y}" width="8" height="15" fill="#3f8a4f"/><rect x="${x + 2}" y="${y + 2}" width="4" height="3" fill="#5aa86a"/>`;

// 段々に積んだ山（ドット絵ふう）
const mount = (cx: number, top: number, base: number, c: string, snow?: string) => {
  let out = '';
  for (let y = top, w = 4; y < base; y += 3, w += 6) out += `<rect x="${cx - w / 2}" y="${y}" width="${w}" height="3" fill="${c}"/>`;
  if (snow) out += `<rect x="${cx - 2}" y="${top}" width="4" height="3" fill="${snow}"/><rect x="${cx - 5}" y="${top + 3}" width="10" height="2" fill="${snow}"/>`;
  return out;
};

export const SCENES: Record<'shop' | 'night' | 'kitchen' | 'field' | 'forest' | 'bigtree' | 'peak', string> = {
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
  // 草原（遠くの山の上に、影の王の城と黒い雲）
  field: [
    '<rect width="160" height="90" fill="#a8d8f0"/>',
    '<rect y="26" width="160" height="14" fill="#c3e4f3"/>',
    // 遠くの山と城
    '<rect x="96" y="22" width="40" height="22" fill="#8c9cc4"/><rect x="104" y="16" width="24" height="8" fill="#8c9cc4"/><rect x="112" y="12" width="8" height="6" fill="#8c9cc4"/>',
    '<rect x="112" y="6" width="9" height="7" fill="#3b1f5c"/><rect x="111" y="4" width="2" height="3" fill="#3b1f5c"/><rect x="115" y="3" width="2" height="4" fill="#3b1f5c"/><rect x="119" y="4" width="2" height="3" fill="#3b1f5c"/><rect x="115" y="9" width="2" height="2" fill="#ff3b3b"/>',
    '<rect x="102" y="2" width="30" height="3" fill="#5a3486" opacity="0.55"/><rect x="98" y="5" width="12" height="2" fill="#5a3486" opacity="0.45"/><rect x="124" y="6" width="14" height="2" fill="#5a3486" opacity="0.45"/>',
    '<rect x="0" y="30" width="44" height="14" fill="#9aaad0"/><rect x="10" y="24" width="22" height="8" fill="#9aaad0"/>',
    // 丘と草原
    '<rect y="42" width="160" height="14" fill="#7bbf6a"/><rect x="20" y="40" width="50" height="4" fill="#7bbf6a"/><rect x="120" y="39" width="30" height="5" fill="#7bbf6a"/>',
    '<rect y="54" width="160" height="36" fill="#5aa86a"/>',
    // 道
    '<rect y="70" width="160" height="10" fill="#d9c08a"/><rect y="70" width="160" height="1" fill="#c4a873"/><rect y="79" width="160" height="1" fill="#c4a873"/>',
    // 草
    ...[[8, 60], [30, 64], [58, 58], [92, 62], [134, 60], [150, 84], [18, 85], [74, 86], [112, 85]].map(([x, y]) => `<rect x="${x}" y="${y}" width="1" height="3" fill="#3f8a4f"/><rect x="${x + 2}" y="${y - 1}" width="1" height="4" fill="#3f8a4f"/>`),
    tree(2, 34),
    tree(146, 32),
    // 影の霧
    '<rect x="128" y="56" width="32" height="10" fill="#5a3486" opacity="0.18"/><rect x="138" y="50" width="22" height="6" fill="#5a3486" opacity="0.14"/>',
  ].join(''),
  // 森の中（木もれ日と、影の霧）
  forest: [
    '<rect width="160" height="90" fill="#9ccf8a"/>',
    '<rect y="0" width="160" height="20" fill="#3f8a4f"/>',
    ...[0, 22, 46, 70, 96, 122, 146].map((x, i) => `<rect x="${x}" y="0" width="${i % 2 ? 18 : 22}" height="${i % 2 ? 26 : 30}" fill="${i % 2 ? '#357a44' : '#2f6b3c'}"/>`),
    // 奥の木
    ...[12, 40, 64, 88, 112, 136].map((x, i) => `<rect x="${x}" y="18" width="${i % 2 ? 5 : 7}" height="44" fill="#7a5a3e"/>`),
    // 木もれ日
    '<rect x="30" y="18" width="6" height="44" fill="#f4f9d6" opacity="0.35"/><rect x="100" y="18" width="5" height="44" fill="#f4f9d6" opacity="0.3"/>',
    // 手前の太い木
    '<rect x="0" y="0" width="12" height="70" fill="#5a3c27"/><rect x="2" y="10" width="3" height="40" fill="#6e4b32"/>',
    '<rect x="148" y="0" width="12" height="70" fill="#5a3c27"/><rect x="151" y="16" width="3" height="40" fill="#6e4b32"/>',
    // 地面と道
    '<rect y="58" width="160" height="32" fill="#4f8a4a"/>',
    '<rect y="70" width="160" height="10" fill="#c9a86a"/><rect y="70" width="160" height="1" fill="#b3925a"/><rect y="79" width="160" height="1" fill="#b3925a"/>',
    // しげみ
    ...[[14, 60], [50, 62], [118, 60], [134, 63]].map(([x, y]) => `<rect x="${x}" y="${y}" width="12" height="6" fill="#3f8a4f"/><rect x="${x + 2}" y="${y - 2}" width="8" height="3" fill="#3f8a4f"/>`),
    ...[[24, 84], [70, 86], [108, 84], [150, 86]].map(([x, y]) => `<rect x="${x}" y="${y}" width="1" height="3" fill="#2f6b3c"/><rect x="${x + 2}" y="${y - 1}" width="1" height="4" fill="#2f6b3c"/>`),
    // 影の霧
    '<rect x="96" y="52" width="64" height="18" fill="#5a3486" opacity="0.16"/><rect x="110" y="44" width="50" height="10" fill="#5a3486" opacity="0.12"/>',
  ].join(''),
  // リスの村（大きな木の広場）
  bigtree: [
    '<rect width="160" height="90" fill="#bfe3f5"/>',
    '<rect y="40" width="160" height="22" fill="#9ccf8a"/>',
    // 大きな木
    '<rect x="20" y="0" width="120" height="30" fill="#3f8a4f"/><rect x="10" y="6" width="140" height="18" fill="#3f8a4f"/>',
    '<rect x="34" y="4" width="18" height="8" fill="#5aa86a"/><rect x="96" y="10" width="22" height="8" fill="#5aa86a"/><rect x="64" y="2" width="14" height="6" fill="#5aa86a"/>',
    '<rect x="66" y="24" width="28" height="48" fill="#7a5236"/><rect x="60" y="66" width="40" height="6" fill="#7a5236"/><rect x="70" y="30" width="4" height="30" fill="#8e6342"/>',
    // 木の家（とびらと窓）
    '<rect x="76" y="56" width="8" height="14" fill="#4a2c18"/><rect x="77" y="54" width="6" height="2" fill="#4a2c18"/><rect x="82" y="62" width="1" height="1" fill="#e9a23b"/>',
    '<rect x="70" y="38" width="5" height="5" fill="#3a2214"/><rect x="85" y="44" width="5" height="5" fill="#3a2214"/><rect x="71" y="39" width="3" height="1" fill="#ffd56b"/>',
    // 地面と道
    '<rect y="62" width="160" height="28" fill="#7bbf6a"/>',
    '<rect y="74" width="160" height="9" fill="#d9c08a"/><rect y="74" width="160" height="1" fill="#c4a873"/><rect y="82" width="160" height="1" fill="#c4a873"/>',
    // きのこと草
    ...[[18, 66], [130, 67], [146, 64]].map(([x, y]) => `<rect x="${x}" y="${y}" width="6" height="3" fill="#c0392b"/><rect x="${x + 1}" y="${y}" width="1" height="1" fill="#ffffff"/><rect x="${x + 2}" y="${y + 3}" width="2" height="3" fill="#f4ead8"/>`),
    ...[[8, 86], [48, 87], [110, 86], [150, 87]].map(([x, y]) => `<rect x="${x}" y="${y}" width="1" height="3" fill="#3f8a4f"/><rect x="${x + 2}" y="${y - 1}" width="1" height="4" fill="#3f8a4f"/>`),
  ].join(''),
  // 山の頂上（岩場と、遠くに影の王の城）
  peak: [
    '<rect width="160" height="90" fill="#a9cbe4"/>',
    '<rect width="160" height="14" fill="#93b8d6"/><rect y="14" width="160" height="6" fill="#9ec2dd"/>',
    // 雲
    '<rect x="14" y="10" width="26" height="4" fill="#eef5fb"/><rect x="20" y="7" width="12" height="3" fill="#eef5fb"/><rect x="58" y="16" width="20" height="3" fill="#eef5fb"/>',
    // 遠くの雪山と、影の王の城
    mount(108, 14, 50, '#8c9cc4', '#f4f6f9'),
    mount(150, 24, 50, '#9aaad0', '#f4f6f9'),
    mount(40, 26, 50, '#9aaad0'),
    '<rect x="104" y="6" width="9" height="7" fill="#3b1f5c"/><rect x="103" y="4" width="2" height="3" fill="#3b1f5c"/><rect x="107" y="3" width="2" height="4" fill="#3b1f5c"/><rect x="111" y="4" width="2" height="3" fill="#3b1f5c"/><rect x="107" y="9" width="2" height="2" fill="#ff3b3b"/>',
    '<rect x="94" y="1" width="30" height="3" fill="#5a3486" opacity="0.55"/><rect x="90" y="4" width="12" height="2" fill="#5a3486" opacity="0.45"/><rect x="116" y="5" width="14" height="2" fill="#5a3486" opacity="0.45"/>',
    // 岩場
    '<rect y="48" width="160" height="42" fill="#8d8f96"/><rect y="48" width="160" height="2" fill="#a3a6ad"/>',
    '<rect x="0" y="34" width="22" height="16" fill="#7a7d86"/><rect x="4" y="30" width="12" height="5" fill="#7a7d86"/><rect x="2" y="34" width="6" height="2" fill="#9a9da5"/>',
    '<rect x="140" y="36" width="20" height="14" fill="#7a7d86"/><rect x="146" y="32" width="10" height="5" fill="#7a7d86"/><rect x="148" y="32" width="5" height="2" fill="#9a9da5"/>',
    ...[[30, 56], [70, 60], [118, 55], [12, 66], [150, 64]].map(([x, y]) => `<rect x="${x}" y="${y}" width="8" height="3" fill="#74777f"/><rect x="${x + 1}" y="${y - 1}" width="5" height="1" fill="#9a9da5"/>`),
    // 山道
    '<rect y="72" width="160" height="9" fill="#c8b48e"/><rect y="72" width="160" height="1" fill="#b09c76"/><rect y="80" width="160" height="1" fill="#b09c76"/>',
    // 残った雪と、影の霧
    '<rect x="44" y="50" width="10" height="2" fill="#f4f6f9"/><rect x="96" y="52" width="8" height="2" fill="#f4f6f9"/><rect x="132" y="86" width="12" height="2" fill="#f4f6f9"/>',
    '<rect x="100" y="58" width="60" height="10" fill="#5a3486" opacity="0.16"/><rect x="116" y="50" width="44" height="8" fill="#5a3486" opacity="0.12"/>',
  ].join(''),
};

export function sceneSvg(name: keyof typeof SCENES): string {
  return `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">${SCENES[name]}</svg>`;
}
