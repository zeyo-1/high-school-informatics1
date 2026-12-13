// パターンを学ぶ：問題の形（作る側と、画面に出す側で共通）
// （node でも読めるように、ほかのファイルは import しない）

/** よくあるまちがい：その値を書いたときに出す一言 */
export type Trap = { v: string; msg: string };

/** 書くマス。given は最初から書いてある見本。traps はよくあるまちがいの値 */
export type Cell = { ans: string; given?: boolean; traps?: Trap[] };

/** 表（変数の値の変わり方など）。cells の null は「この行では書かない」マス */
export type TableBlock = {
  t: 'table';
  /** いちばん左の列（行の名前）の見出し */
  head: string;
  cols: string[];
  rows: { label: string; cells: (Cell | null)[]; why?: string; show?: boolean }[];
};

/** ビットの並び。given でないビットは押すと 0 と 1 が切りかわる。back: 答え合わせで、書いたビットを10進数に直して見せる */
export type BitsBlock = {
  t: 'bits';
  weights: number[] | null;
  /** traps：その並びを書いたときに出す一言（例：OR と AND の取りちがえ） */
  rows: { label: string; bits: Cell[]; dec?: string; back?: boolean; traps?: { bits: string; msg: string }[] }[];
  /** 何ビットごとに区切るか（16進数のとき 4） */
  group?: number;
  /** 答え合わせのあとに出す計算の内訳 */
  note?: string;
  /** 10進数→2進数：各ビットを決めたあとの「のこり」（答え合わせのあと、ビットの下に出す） */
  rest?: number[];
};

/** 計算の段。expr は式（例：640 × 480）、unit は答えの単位 */
export type StepsBlock = {
  t: 'steps';
  /** eq は式と答えのあいだの記号（ふだんは ＝。expr が空なら出さない） */
  steps: { label: string; expr: string; eq?: string; cell: Cell; unit?: string; why?: string; hex?: boolean }[];
};

export type Block = TableBlock | BitsBlock | StepsBlock;

export type Problem = {
  /** 問題の種類（パターンの kinds のどれか） */
  kind: string;
  /** 何をするか（1文） */
  prompt: string;
  /** 正しい考え方（答え合わせのあとに出す。1〜2文） */
  method: string;
  /** プログラム（共通テスト用プログラム表記） */
  code?: string[];
  /** 問題の条件（例：横 640 画素） */
  facts?: { label: string; value: string }[];
  blocks: Block[];
};

export type Rng = {
  int: (a: number, b: number) => number;
  pick: <T>(xs: readonly T[]) => T;
};

/** 種から決まる乱数（同じ種なら同じ問題になる。確認のスクリプトで使う） */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1));
  return { int, pick: (xs) => xs[int(0, xs.length - 1)] };
}

/** 答えをくらべるときの形（全角の数字・空白・カンマ・大文字小文字のちがいは気にしない） */
export const normalize = (s: string) =>
  s
    .replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[\s,，、]/g, '')
    .replace(/^＋|^\+/, '')
    .toUpperCase();
