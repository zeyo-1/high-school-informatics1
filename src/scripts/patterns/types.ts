// パターンを学ぶ：問題の形（作る側と、画面に出す側で共通）
// （node でも読めるように、ほかのファイルは import しない）

/** よくあるまちがい：その値を書いたときに出す一言 */
export type Trap = { v: string; msg: string };

/** 書くマス。given は最初から書いてある見本。traps はよくあるまちがいの値。options があれば選ぶマス */
export type Cell = { ans: string; given?: boolean; traps?: Trap[]; options?: string[] };

/** 表（変数の値の変わり方など）。cells の null は「この行では書かない」マス */
export type TableBlock = {
  t: 'table';
  /** いちばん左の列（行の名前）の見出し */
  head: string;
  cols: string[];
  /** name：答え合わせの「最初のまちがいは〇〇」に出す短い名前（label が長い文のとき。例：①） */
  rows: { label: string; name?: string; cells: (Cell | null)[]; why?: string; show?: boolean }[];
  /** 答え合わせの「最初のまちがいは〇〇」に出す列の名前（cols が短い見出しのとき。例：[2] → Data[2]） */
  names?: string[];
  /** 見た目の種類。claims：行の名前が長い文（左寄せ・折り返す）。arr：配列の並び（マスをせまくする） */
  cls?: 'claims' | 'arr';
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

/** 図（SVG の HTML）。after は答え合わせのあとに差しかえる図（印をつけたもの） */
export type FigBlock = { t: 'fig'; html: string; after?: string };

/** プログラムの空欄（行の中の BLANKA・BLANKB… の場所に入る）。op は比べる記号、num は数、pick は選ぶ式 */
export type CodeBlank = { kind: 'op' | 'num' | 'pick'; options?: string[]; ans: string; traps?: Trap[] };
/** 確かめるときの入力（例：{ tensu: 60 }、{ Akibi: [3, 5, 4], tantou: 1 }） */
export type CodeInput = Record<string, number | number[]>;
/** 空欄をうめるプログラム。いくつかの入力で実際に動かして答え合わせをする */
export type CodeBlock = {
  t: 'code';
  /** 書きかえる前のプログラム（for を while に、のとき） */
  ref?: { title: string; lines: string[] };
  /** プログラムの行（共通テスト用プログラム表記。空欄は BLANKA・BLANKB…、文を置く場所は ［①］…） */
  lines: string[];
  blanks: CodeBlank[];
  /** プログラムの外に出す空欄（例：「goukei = 0」を置く場所） */
  outer?: { label: string; blank: number }[];
  /** 確かめる入力 */
  tests: CodeInput[];
  /** 空欄の値で、確かめる入力ごとに実行した結果（out：表示、why：途中の条件など） */
  judge: (vals: string[]) => { out: string; why: string }[];
  /** 空欄の値を入れたプログラム（確認のスクリプトで使う） */
  fill: (vals: string[]) => string[];
};

export type Block = TableBlock | BitsBlock | StepsBlock | FigBlock | CodeBlock;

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
  /** 確認のスクリプトで使う、もとのデータ（画面には出さない） */
  data?: Record<string, unknown>;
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
    .replace(/[−－‐ー]/g, '-')
    .replace(/[\s,，、]/g, '')
    .replace(/^＋|^\+/, '')
    .toUpperCase();
