// パターン「具体的な数値で確かめる」：2進数・16進数、ビットごとの計算、データ量を、途中の値を書きながら求める。
import { makeRng, type Cell, type Problem, type Rng, type Trap } from './types.ts';

const W8 = [128, 64, 32, 16, 8, 4, 2, 1];
const bitsOf = (v: number, n = 8) => v.toString(2).padStart(n, '0').split('');
const cell = (v: number | string, given = false, traps: Trap[] = []): Cell => {
  const t = traps.filter((x, i) => x.v !== String(v) && traps.findIndex((y) => y.v === x.v) === i);
  return { ans: String(v), ...(given ? { given: true } : {}), ...(t.length ? { traps: t } : {}) };
};
const rev = (bits: string) => bits.split('').reverse().join('');
const MSG_BYTE = '8ビットで1バイトなので、ビット数を 8 でわるとバイト数になります。';
const hex = (v: number) => v.toString(16).toUpperCase();
const sep = (v: number) => v.toLocaleString('en-US');
/** 1になっているビットの重みの和（例：45 = 32 + 8 + 4 + 1） */
const sumWhy = (v: number) => {
  const parts = W8.filter((w) => v & w);
  return parts.length > 1 ? `${v} = ${parts.join(' + ')}` : `${v} = ${parts[0] ?? 0}`;
};

const LEVELS: ((r: Rng) => Problem)[] = [
  // 1. 10進数 → 2進数
  (r) => {
    let v = r.int(20, 250);
    while (bitsOf(v).filter((b) => b === '1').length < 3) v = r.int(20, 250);
    let left = v;
    const rest = W8.map((w) => (left >= w ? (left -= w) : left));
    const b = bitsOf(v).join('');
    return {
      kind: '2進数',
      prompt: `10進数の ${v} を、8ビットの2進数で表そう。1にするビットを押そう。`,
      method: `${v} から始めて、左の 128 から順に、のこりから引けるなら 1 にして引き、引けなければ 0 にします。のこりが 0 になったら、あとはすべて 0 です。`,
      blocks: [
        {
          t: 'bits',
          weights: W8,
          rows: [{ label: '2進数', bits: bitsOf(v).map((x) => cell(x)), back: true, traps: rev(b) !== b ? [{ bits: rev(b), msg: '左と右が逆になっています。左はしが 128 の位、右はしが 1 の位です。' }] : [] }],
          note: sumWhy(v),
          rest,
        },
      ],
    };
  },
  // 2. 2進数 → 16進数（4ビットずつ）
  (r) => {
    const v = r.int(26, 250);
    const hi = v >> 4;
    const lo = v & 15;
    const nib = (x: number) => bitsOf(x, 4).join('');
    const revTrap = (x: number): Trap[] => [{ v: String(parseInt(rev(nib(x)), 2)), msg: '4ビットの重みは、左から 8・4・2・1 です。' }];
    const hexTraps: Trap[] = [
      ...(hi > 9 || lo > 9 ? [{ v: `${hi}${lo}`, msg: `10〜15 は A〜F の1文字で書きます（10 は A、11 は B、…、15 は F）。${hi} は ${hex(hi)}、${lo} は ${hex(lo)}。` }] : []),
      { v: hex(lo) + hex(hi), msg: '左の4ビットが上のけた（16 の位）、右の4ビットが下のけたです。' },
    ];
    return {
      kind: '16進数',
      prompt: '8ビットの2進数を、16進数で表そう。4ビットずつに分けて考えよう。',
      method: '16進数の1けたは、2進数の4ビットにあたります。8ビットを4ビットずつに分け、それぞれを 8・4・2・1 の重みで10進数にします。10〜15 は A〜F にして、左の4ビットを上のけたに書きます。',
      blocks: [
        { t: 'bits', weights: [8, 4, 2, 1, 8, 4, 2, 1], group: 4, rows: [{ label: '2進数', bits: bitsOf(v).map((b) => cell(b, true)) }] },
        {
          t: 'steps',
          steps: [
            { label: '左の4ビットを10進数に', expr: bitsOf(hi, 4).join(''), eq: '→', cell: cell(hi, false, revTrap(hi)), why: `${bitsOf(hi, 4).join('')} → ${[8, 4, 2, 1].filter((w) => hi & w).join(' + ') || '0'} = ${hi}` },
            { label: '右の4ビットを10進数に', expr: bitsOf(lo, 4).join(''), eq: '→', cell: cell(lo, false, revTrap(lo)), why: `${bitsOf(lo, 4).join('')} → ${[8, 4, 2, 1].filter((w) => lo & w).join(' + ') || '0'} = ${lo}` },
            { label: '16進数で（2けた）', expr: '', cell: cell(hex(hi) + hex(lo), false, hexTraps), hex: true, why: `${hi} は ${hex(hi)}、${lo} は ${hex(lo)}（10〜15 は A〜F）` },
          ],
        },
      ],
    };
  },
  // 3. ビットごとの OR・AND
  (r) => {
    const isOr = r.int(0, 1) === 0;
    let a = r.int(16, 250);
    let b = r.int(16, 250);
    // 0 と 1 の組み合わせが、どれも1つ以上あるようにする
    const mixed = (x: number, y: number) => [0, 1, 2, 3].every((k) => W8.some((w) => ((x & w ? 2 : 0) | (y & w ? 1 : 0)) === k));
    while (!mixed(a, b)) {
      a = r.int(16, 250);
      b = r.int(16, 250);
    }
    const c = isOr ? a | b : a & b;
    const other = isOr ? a & b : a | b;
    const name = isOr ? 'OR' : 'AND';
    const swapMsg = isOr ? 'それは AND の結果です。OR は、どちらかが 1 なら 1 です。' : 'それは OR の結果です。AND は、どちらも 1 のときだけ 1 です。';
    return {
      kind: 'ビットごとの計算',
      prompt: `A と B の、ビットごとの ${name}（${isOr ? 'どちらかが1なら1' : 'どちらも1なら1'}）を求めよう。`,
      method: `同じ位置（同じ重み）のビットどうしを、1組ずつ見ます。${isOr ? 'OR は、どちらかが 1 なら 1、どちらも 0 のときだけ 0' : 'AND は、どちらも 1 のときだけ 1、どちらかが 0 なら 0'}です。最後に、1 のビットの重みを足して10進数にします。`,
      blocks: [
        {
          t: 'bits',
          weights: W8,
          rows: [
            { label: 'A', bits: bitsOf(a).map((x) => cell(x, true)), dec: String(a) },
            { label: 'B', bits: bitsOf(b).map((x) => cell(x, true)), dec: String(b) },
            { label: `A ${name} B`, bits: bitsOf(c).map((x) => cell(x)), back: true, traps: [{ bits: bitsOf(other).join(''), msg: swapMsg }] },
          ],
        },
        { t: 'steps', steps: [{ label: `A ${name} B を10進数に`, expr: '', cell: cell(c, false, [{ v: String(other), msg: swapMsg }]), why: sumWhy(c) }] },
      ],
    };
  },
  // 4. 画像のデータ量
  (r) => {
    const w = r.pick([40, 64, 80, 100, 120, 160, 200, 320]);
    const h = r.pick([30, 48, 60, 90, 120, 240]);
    const b = r.pick([1, 8, 24]);
    const px = w * h;
    const bits = px * b;
    const bitTraps: Trap[] = [
      { v: String(px), msg: `1画素ごとに ${b} ビット使うので、画素の数に ${b} をかけます。` },
      ...(b === 24 ? [{ v: String(px * 3), msg: '24ビットは 3バイトですが、ここはビット数なので × 24 です。バイトには次の段で直します。' }] : []),
    ];
    return {
      kind: '画像のデータ量',
      prompt: '圧縮しない画像のデータ量を、順に求めよう。',
      method: '画素の数（横 × 縦）に、1画素あたりのビット数をかけると、全体のビット数になります。8ビットで1バイトなので、最後に 8 でわってバイト数にします。',
      facts: [
        { label: '横', value: `${w} 画素` },
        { label: '縦', value: `${h} 画素` },
        { label: '1画素', value: `${b} ビット${b === 1 ? '（白と黒）' : b === 8 ? '（256色）' : '（フルカラー）'}` },
      ],
      blocks: [
        {
          t: 'steps',
          steps: [
            { label: '画素の数', expr: `${w} × ${h}`, cell: cell(px), unit: '画素', why: `${w} × ${h} = ${sep(px)}` },
            { label: 'ビット数', expr: `画素の数 × ${b}`, cell: cell(bits, false, bitTraps), unit: 'ビット', why: `${sep(px)} × ${b} = ${sep(bits)}` },
            { label: 'バイト数', expr: 'ビット数 ÷ 8', cell: cell(bits / 8, false, [{ v: String(bits), msg: MSG_BYTE }, { v: String(bits * 8), msg: MSG_BYTE }]), unit: 'バイト', why: `${sep(bits)} ÷ 8 = ${sep(bits / 8)}（8ビット ＝ 1バイト）` },
          ],
        },
      ],
    };
  },
  // 5. 音声のデータ量
  (r) => {
    const f = r.pick([8000, 16000, 44100]);
    const q = r.pick([8, 16]);
    const ch = r.pick([1, 2]);
    const sec = r.pick([2, 3, 5, 10]);
    const perSec = f * q * ch;
    const all = perSec * sec;
    const perTraps: Trap[] = [
      ...(ch === 2 ? [{ v: String(f * q), msg: 'ステレオは左右2チャンネル分を記録するので、× 2 します。' }] : []),
      { v: String(f * ch), msg: `1回の標本化で ${q} ビット使うので、量子化ビット数の ${q} をかけます。` },
    ];
    return {
      kind: '音声のデータ量',
      prompt: '圧縮しない音声のデータ量を、順に求めよう。',
      method: '1秒間に「標本化周波数」の回数だけ、量子化ビット数ずつ記録し、それをチャンネルの数だけ行います。それに秒数をかけて、最後に 8 でわってバイト数にします。',
      facts: [
        { label: '標本化周波数', value: `${sep(f)} Hz` },
        { label: '量子化ビット数', value: `${q} ビット` },
        { label: 'チャンネル', value: ch === 1 ? '1（モノラル）' : '2（ステレオ）' },
        { label: '長さ', value: `${sec} 秒` },
      ],
      blocks: [
        {
          t: 'steps',
          steps: [
            { label: '1秒のビット数', expr: `${sep(f)} × ${q} × ${ch}`, cell: cell(perSec, false, perTraps), unit: 'ビット', why: `1秒に ${sep(f)} 回、${q} ビットずつ、${ch} チャンネル：${sep(f)} × ${q} × ${ch} = ${sep(perSec)}` },
            { label: '全体のビット数', expr: `1秒のビット数 × ${sec}`, cell: cell(all, false, [{ v: String(perSec), msg: `1秒分のビット数に、長さの ${sec} 秒をかけます。` }]), unit: 'ビット', why: `${sep(perSec)} × ${sec} = ${sep(all)}` },
            { label: 'バイト数', expr: '全体のビット数 ÷ 8', cell: cell(all / 8, false, [{ v: String(all), msg: MSG_BYTE }, { v: String(all * 8), msg: MSG_BYTE }]), unit: 'バイト', why: `${sep(all)} ÷ 8 = ${sep(all / 8)}` },
          ],
        },
      ],
    };
  },
];

export const NUMBER_LEVELS = LEVELS.length;
/** level は 0 から（あとほど手順が多い） */
export const makeNumbers = (level: number, r: Rng): Problem => LEVELS[level](r);
export const makeNumbersSeeded = (level: number, seed: number) => makeNumbers(level, makeRng(seed));
