// プログラミングの基本（順次・変数・代入・計算・文字列・表示）を、1行ずつ実行するしくみ。
// 共通テスト用プログラム表記と Python の両方の書き方を読む。しくみを学ぶ・クイズで使う。
//
//   読める行：  変数 = 式　　表示する(式, 式, …)　　print(式, 式, …)　　# から右はコメント
//   計算の記号：+ - * /（小数まで）　÷ または //（商）　%（あまり）　( )
//   値：        整数・小数・文字列（" " でかこむ。Python では ' ' も可）
//
// 数は Python と同じように「整数」と「小数」を区別する（7 / 7 は 1.0）。
// 共通テスト用の書き方では、小数でも 1.0 ではなく 1 と表示する。

export type Nt = 'jp' | 'py';
export type Val = { k: 'num'; v: number; f: boolean } | { k: 'str'; v: string };

export type Expr =
  | { t: 'num'; v: number; f: boolean; src: string }
  | { t: 'str'; v: string; q: string }
  | { t: 'var'; name: string }
  | { t: 'op'; op: string; l: Expr; r: Expr }
  | { t: 'neg'; e: Expr }
  | { t: 'paren'; e: Expr };

export type Stmt =
  | { t: 'blank' }
  | { t: 'set'; name: string; expr: Expr; rhs: string }
  | { t: 'show'; args: Expr[]; argSrc: string[] }
  | { t: 'bad'; msg: string; py: string };

export const SHOW = { jp: '表示する', py: 'print' } as const;
export const NT_KEY = 'sawatte.notation';
export const loadNt = (): Nt => {
  try {
    return localStorage.getItem(NT_KEY) === 'py' ? 'py' : 'jp';
  } catch {
    return 'jp';
  }
};
export const saveNt = (nt: Nt) => {
  try {
    localStorage.setItem(NT_KEY, nt);
  } catch {}
};

// 書きまちがい。py は、Python で同じことをしたときに出るエラーの表示（例：SyntaxError: invalid syntax）
class LangError extends Error {
  py: string;
  constructor(msg: string, py = 'SyntaxError: invalid syntax') {
    super(msg);
    this.py = py;
  }
}
const badChar = (c: string) => `SyntaxError: invalid character '${c}' (U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')})`;

// ---- 行を「文字列の部分」と「それ以外」に分ける ----
type Piece = { s: string; str: boolean };
function pieces(line: string, nt: Nt): Piece[] {
  const out: Piece[] = [];
  let i = 0;
  let buf = '';
  while (i < line.length) {
    const c = line[i];
    if (c === '"' || (c === "'" && nt === 'py')) {
      const j = line.indexOf(c, i + 1);
      if (j < 0) {
        out.push({ s: buf, str: false }, { s: line.slice(i), str: true });
        return out;
      }
      if (buf) out.push({ s: buf, str: false });
      buf = '';
      out.push({ s: line.slice(i, j + 1), str: true });
      i = j + 1;
      continue;
    }
    if (c === '#') {
      // コメント（ここから右は読まない）
      if (buf) out.push({ s: buf, str: false });
      return out;
    }
    buf += c;
    i++;
  }
  if (buf) out.push({ s: buf, str: false });
  return out;
}
/** # から右（コメント）をのぞいた部分 */
export const codePart = (line: string, nt: Nt) =>
  pieces(line, nt)
    .map((p) => p.s)
    .join('');
/** コメントの部分（なければ空） */
export function commentPart(line: string, nt: Nt) {
  const code = codePart(line, nt);
  return line.slice(code.length);
}

// ---- 書き方の変換（共通テスト用 ⇔ Python） ----
// 条件分岐・繰り返し・配列の関数は、見せるための変換だけ（実行はしない。クイズでプログラムを見せるときに使う）
//   もし 条件 ならば:            ⇔ if 条件:
//   そうでなくもし 条件 ならば:  ⇔ elif 条件:
//   そうでなければ:              ⇔ else:
//   条件 の間繰り返す:           ⇔ while 条件:
//   i を a から b まで 1 ずつ増やしながら繰り返す:  ⇔ for i in range(a, b + 1):
//   要素数(Data) ⇔ len(Data)　　整数(x) ⇔ int(x)　　最大値( ⇔ max(　　最小値( ⇔ min(
//   行の頭の ｜ と ⎿（ブロックの印）は、Python では字下げ（4文字）にする
const BLOCK_MARK = /[｜│⎿└]/g;
const FN_JP_PY: [string, string][] = [
  ['要素数', 'len'],
  ['整数', 'int'],
  ['最大値', 'max'],
  ['最小値', 'min'],
];
const plusOne = (e: string) => (/^-?\d+$/.test(e) ? String(Number(e) + 1) : /^(.+?)\s*-\s*1$/.exec(e)?.[1] ?? `${e} + 1`);
const minusOne = (e: string) => (/^-?\d+$/.test(e) ? String(Number(e) - 1) : /^(.+?)\s*\+\s*1$/.exec(e)?.[1] ?? `${e} - 1`);
function controlJpToPy(body: string): string {
  let m: RegExpExecArray | null;
  if ((m = /^そうでなくもし\s*(.+?)\s*ならば\s*[:：]\s*$/.exec(body))) return `elif ${m[1]}:`;
  if ((m = /^もし\s*(.+?)\s*ならば\s*[:：]\s*$/.exec(body))) return `if ${m[1]}:`;
  if (/^そうでなければ\s*[:：]\s*$/.test(body)) return 'else:';
  if ((m = /^([A-Za-z_]\w*)\s*を\s*(.+?)\s*から\s*(.+?)\s*まで\s*(.+?)\s*ずつ(増やし|減らし)ながら繰り返す\s*[:：]\s*$/.exec(body))) {
    const [, v, a, b, step, dir] = m;
    if (dir === '増やし') return `for ${v} in range(${a}, ${plusOne(b)}${step === '1' ? '' : `, ${step}`}):`;
    return `for ${v} in range(${a}, ${minusOne(b)}, -${step}):`;
  }
  if ((m = /^(.+?)\s*の間繰り返す\s*[:：]\s*$/.exec(body))) return `while ${m[1]}:`;
  return body;
}
function controlPyToJp(body: string): string {
  let m: RegExpExecArray | null;
  if ((m = /^elif\s+(.+?)\s*:\s*$/.exec(body))) return `そうでなくもし ${m[1]} ならば:`;
  if ((m = /^if\s+(.+?)\s*:\s*$/.exec(body))) return `もし ${m[1]} ならば:`;
  if (/^else\s*:\s*$/.test(body)) return 'そうでなければ:';
  if ((m = /^while\s+(.+?)\s*:\s*$/.exec(body))) return `${m[1]} の間繰り返す:`;
  if ((m = /^for\s+([A-Za-z_]\w*)\s+in\s+range\((.+?),\s*(.+?)(?:,\s*(-?\d+))?\)\s*:\s*$/.exec(body))) {
    const [, v, a, b, st] = m;
    const step = Number(st ?? 1);
    return step > 0 ? `${v} を ${a} から ${minusOne(b)} まで ${step} ずつ増やしながら繰り返す:` : `${v} を ${a} から ${plusOne(b)} まで ${-step} ずつ減らしながら繰り返す:`;
  }
  return body;
}
export function convertLine(line: string, from: Nt, to: Nt): string {
  if (from === to) return line;
  // 行の頭のブロックの印・字下げ
  if (from === 'jp') {
    const m = /^((?:[｜│⎿└][ \t　]*)*)(.*)$/.exec(line)!;
    const depth = (m[1].match(BLOCK_MARK) || []).length;
    if (depth || /^(もし|そうでなく|そうでなければ)|(の間|ながら)繰り返す\s*[:：]\s*$/.test(m[2])) line = '    '.repeat(depth) + controlJpToPy(m[2]);
  } else {
    const m = /^( *)(.*)$/.exec(line)!;
    const depth = Math.floor(m[1].length / 4);
    const body = controlPyToJp(m[2]);
    if (depth || body !== m[2]) line = '｜'.repeat(depth) + body;
  }
  const code = codePart(line, from);
  const rest = line.slice(code.length);
  const conv = pieces(code, from)
    .map((p) => {
      if (p.str) return to === 'jp' && p.s.startsWith("'") && !p.s.includes('"') ? `"${p.s.slice(1, -1)}"` : p.s;
      if (to === 'py') {
        let t = p.s.replace(/表示する/g, 'print').replace(/÷/g, '//');
        for (const [jp, py] of FN_JP_PY) t = t.split(`${jp}(`).join(`${py}(`);
        return t;
      }
      let t = p.s.replace(/\bprint\b/g, '表示する').replace(/\/\//g, '÷');
      for (const [jp, py] of FN_JP_PY) t = t.replace(new RegExp(`\\b${py}\\(`, 'g'), `${jp}(`);
      return t;
    })
    .join('');
  return conv + rest;
}

// ---- 式を読む ----
type Tok = { t: 'num' | 'id' | 'op' | 'str'; v: string };
function tokens(src: string, nt: Nt): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t') {
      i++;
      continue;
    }
    if (c === '"' || (c === "'" && nt === 'py')) {
      const j = src.indexOf(c, i + 1);
      if (j < 0) throw new LangError(`文字列の「${c}」が閉じていない。文字列は ${c}〜${c} のように、両はしをかこもう。`, 'SyntaxError: unterminated string literal');
      out.push({ t: 'str', v: src.slice(i, j + 1) });
      i = j + 1;
      continue;
    }
    if (c === "'") throw new LangError('共通テスト用の書き方では、文字列は「"」でかこもう。');
    const num = /^\d+(\.\d+)?/.exec(src.slice(i));
    if (num) {
      if (/^[A-Za-z_]/.test(src.slice(i + num[0].length))) throw new LangError(`「${num[0]}${/^[A-Za-z_]\w*/.exec(src.slice(i + num[0].length))![0]}」が読めない。変数の名前は、数字から始められない。`, 'SyntaxError: invalid decimal literal');
      out.push({ t: 'num', v: num[0] });
      i += num[0].length;
      continue;
    }
    const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));
    if (id) {
      out.push({ t: 'id', v: id[0] });
      i += id[0].length;
      continue;
    }
    if (src.startsWith('//', i)) {
      if (nt === 'jp') throw new LangError('共通テスト用の書き方では、商（わり算の答えの整数の部分）は「÷」で書く。「//」は Python の書き方。');
      out.push({ t: 'op', v: '//' });
      i += 2;
      continue;
    }
    if (c === '÷') {
      if (nt === 'py') throw new LangError('Python では「÷」は使えない。商（わり算の答えの整数の部分）は「//」で書く。', badChar('÷'));
      out.push({ t: 'op', v: '÷' });
      i++;
      continue;
    }
    if ('+-*/%()'.includes(c)) {
      out.push({ t: 'op', v: c });
      i++;
      continue;
    }
    if (c === '=') throw new LangError('1つの行に「=」は1つだけ。代入は「変数 = 式」の形で書こう。');
    if (c === ',') throw new LangError('「,」（カンマ）は、表示する( ) の中で区切るときだけ使える。');
    if (/[！-～　]/.test(c)) throw new LangError(`全角の「${c}」が入っている。プログラムは、文字列の中のほかは半角で書こう。`, badChar(c));
    if (/[぀-ヿ一-鿿]/.test(c)) {
      const w = /^[぀-ヿ一-鿿]+/.exec(src.slice(i))![0];
      throw new LangError(`「${w}」が読めない。文字をそのまま使うときは、"${w}" のように「"」でかこんで文字列にしよう。`, `NameError: name '${w}' is not defined`);
    }
    throw new LangError(`「${c}」が読めない。`, badChar(c));
  }
  return out;
}
function parseExpr(src: string, nt: Nt): Expr {
  const ts = tokens(src, nt);
  if (!ts.length) throw new LangError('式が書かれていない。');
  let k = 0;
  const peek = () => ts[k];
  const expr = (): Expr => {
    let l = term();
    while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = ts[k++].v;
      l = { t: 'op', op, l, r: term() };
    }
    return l;
  };
  const term = (): Expr => {
    let l = unary();
    while (peek()?.t === 'op' && ['*', '/', '//', '÷', '%'].includes(peek().v)) {
      const op = ts[k++].v;
      l = { t: 'op', op, l, r: unary() };
    }
    return l;
  };
  const unary = (): Expr => {
    if (peek()?.t === 'op' && peek().v === '-') {
      k++;
      return { t: 'neg', e: unary() };
    }
    return primary();
  };
  const primary = (): Expr => {
    const x = ts[k++];
    if (!x) throw new LangError('式がとちゅうで終わっている。記号のあとに、数や変数を書こう。');
    if (x.t === 'num') return { t: 'num', v: Number(x.v), f: x.v.includes('.'), src: x.v };
    if (x.t === 'str') return { t: 'str', v: x.v.slice(1, -1), q: x.v[0] };
    if (x.t === 'id') {
      if (peek()?.t === 'op' && peek().v === '(') throw new LangError(`「${x.v}( )」という関数は、ここでは使えない。使えるのは ${SHOW[nt]}( ) だけ。`, `NameError: name '${x.v}' is not defined`);
      return { t: 'var', name: x.v };
    }
    if (x.v === '(') {
      const e = expr();
      if (ts[k]?.v !== ')') throw new LangError('「(」に対応する「)」がない。かっこは、ひらいたら閉じよう。', "SyntaxError: '(' was never closed");
      k++;
      return { t: 'paren', e };
    }
    if (x.v === ')') throw new LangError('「)」が多い。かっこの数をたしかめよう。', "SyntaxError: unmatched ')'");
    throw new LangError(`「${x.v}」の前に、数か変数が必要。`);
  };
  const e = expr();
  if (k < ts.length) {
    const x = ts[k];
    if (x.v === ')') throw new LangError('「)」が多い。かっこの数をたしかめよう。', "SyntaxError: unmatched ')'");
    throw new LangError(`「${x.v}」の前に、計算の記号（+ - * / など）がない。`);
  }
  return e;
}

// カンマで区切る（文字列・かっこの中のカンマは区切らない）
function splitArgs(src: string, nt: Nt): string[] {
  const out: string[] = [];
  let depth = 0;
  let buf = '';
  for (const p of pieces(src, nt)) {
    if (p.str) {
      buf += p.s;
      continue;
    }
    for (const c of p.s) {
      if (c === '(') depth++;
      if (c === ')') depth--;
      if (c === ',' && depth === 0) {
        out.push(buf);
        buf = '';
      } else buf += c;
    }
  }
  out.push(buf);
  return out;
}

const RESERVED = new Set(['print', 'if', 'else', 'for', 'while', 'def', 'return', 'and', 'or', 'not', 'in', 'True', 'False', 'None', 'import']);

/** 1行を読む */
export function parseLine(line: string, nt: Nt): Stmt {
  try {
    const code = codePart(line, nt).trim();
    if (!code) return { t: 'blank' };
    // Python では、行の先頭の空白（字下げ）に意味がある。if や for の中でないのに字下げすると、エラーになる
    if (nt === 'py' && /^[ \t]/.test(line)) throw new LangError('Python では、行の先頭に空白を入れるとエラーになる（字下げは、if や for などの中でだけ使う）。先頭の空白を消そう。', 'IndentationError: unexpected indent');
    for (const p of pieces(code, nt)) {
      const w = !p.str && /[\uFF01-\uFF5E\u3000]/.exec(p.s);
      if (w) throw new LangError(`全角の「${w[0] === '\u3000' ? '空白' : w[0]}」が入っている。プログラムは、文字列の中のほかは半角で書こう。`, badChar(w[0]));
    }
    const other = nt === 'jp' ? SHOW.py : SHOW.jp;
    const call = /^(表示する|print)\s*\(([\s\S]*)\)\s*$/.exec(code);
    if (call) {
      if (call[1] === other) throw new LangError(`${nt === 'jp' ? '共通テスト用の書き方' : 'Python'}では、表示は「${SHOW[nt]}( )」と書く。「${other}」は${nt === 'jp' ? ' Python ' : '共通テスト用'}の書き方。`, nt === 'py' ? `NameError: name '${call[1]}' is not defined` : undefined);
      const inner = call[2].trim();
      const argSrc = inner ? splitArgs(inner, nt).map((s) => s.trim()) : [];
      if (argSrc.some((s) => !s)) throw new LangError('カンマ（,）の前かうしろが空っぽ。');
      return { t: 'show', args: argSrc.map((s) => parseExpr(s, nt)), argSrc };
    }
    if (/^(表示する|print)\b/.test(code) || /^(表示する|print)\s*\(/.test(code)) throw new LangError(`${SHOW[nt]} のうしろは「( )」でかこもう。例：${SHOW[nt]}("こんにちは")`, "SyntaxError: Missing parentheses in call to 'print'. Did you mean print(...)?");
    // 代入（文字列の外の、最初の「=」）
    let at = -1;
    let pos = 0;
    for (const p of pieces(code, nt)) {
      if (!p.str && at < 0) {
        const j = p.s.indexOf('=');
        if (j >= 0) at = pos + j;
      }
      pos += p.s.length;
    }
    if (at >= 0) {
      const left = code.slice(0, at).trim();
      const rhs = code.slice(at + 1).trim();
      if (!left) throw new LangError('「=」の左側に、変数の名前を書こう。');
      if (/^\d/.test(left)) throw new LangError(`「=」の左側には、変数の名前しか書けない。右側を計算して、左側の箱に入れる命令だからね。（変数の名前は数字から始められない）`, "SyntaxError: cannot assign to literal here. Maybe you meant '==' instead of '='?");
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(left)) {
        if (/[぀-ヿ一-鿿]/.test(left)) throw new LangError('変数の名前は、半角の英字・数字・「_」で書こう（例：namae、hp、kosu）。');
        throw new LangError('「=」の左側には、変数の名前しか書けない。右側を計算して、左側の箱に入れる命令だからね。', "SyntaxError: cannot assign to expression here. Maybe you meant '==' instead of '='?");
      }
      if (RESERVED.has(left)) throw new LangError(`「${left}」は、Python で特別な意味をもつことばなので、変数の名前には使えない。`);
      if (!rhs) throw new LangError('「=」の右側に、入れる値や式を書こう。');
      return { t: 'set', name: left, expr: parseExpr(rhs, nt), rhs };
    }
    const fn = /^([A-Za-z_][A-Za-z0-9_]*|[぀-ヿ一-鿿]+)\s*\(/.exec(code);
    if (fn) throw new LangError(`「${fn[1]}( )」という関数は、ここでは使えない。使えるのは ${SHOW[nt]}( ) だけ。`, `NameError: name '${fn[1]}' is not defined`);
    throw new LangError(`この行は読めない。「変数 = 式」の代入か、${SHOW[nt]}( ) で書こう。`);
  } catch (e) {
    if (e instanceof LangError) return { t: 'bad', msg: e.message, py: e.py };
    throw e;
  }
}

// ---- 値と計算 ----
export function fmtNum(v: number, f: boolean, nt: Nt) {
  if (!Number.isFinite(v)) return String(v);
  if (f && nt === 'py' && Number.isInteger(v)) return v.toFixed(1);
  return String(v);
}
/** 表示するときの形（文字列はそのまま） */
export const fmt = (x: Val, nt: Nt) => (x.k === 'str' ? x.v : fmtNum(x.v, x.f, nt));
/** 箱の中身や説明で見せる形（文字列は " " つき） */
export const showVal = (x: Val, nt: Nt) => (x.k === 'str' ? `"${x.v}"` : fmtNum(x.v, x.f, nt));

class RunError extends Error {
  py: string;
  constructor(msg: string, py = '') {
    super(msg);
    this.py = py;
  }
}
const typeName = (v: Val) => (v.k === 'str' ? 'str' : v.f ? 'float' : 'int');
const OPNAME: Record<string, string> = { '+': 'たし算', '-': 'ひき算', '*': 'かけ算', '/': 'わり算', '//': 'わり算', '÷': 'わり算', '%': 'あまりの計算' };
function calc(op: string, a: Val, b: Val, nt: Nt): Val {
  if (a.k === 'str' || b.k === 'str') {
    if (op === '+' && a.k === 'str' && b.k === 'str') return { k: 'str', v: a.v + b.v };
    if (op === '*' && ((a.k === 'str' && b.k === 'num' && !b.f) || (b.k === 'str' && a.k === 'num' && !a.f))) {
      const s = a.k === 'str' ? a.v : (b as { v: string }).v;
      const n = a.k === 'num' ? a.v : (b as { v: number }).v;
      return { k: 'str', v: n > 0 ? s.repeat(Math.min(n, 200)) : '' };
    }
    if (op === '+')
      throw new RunError(
        `文字列と数は、たし算できない${nt === 'py' ? '（Python では TypeError というエラー）' : ''}。文字列と数をつなげて表示したいときは、${SHOW[nt]}( ) の中でカンマ（,）で区切ろう。`,
        a.k === 'str' ? `TypeError: can only concatenate str (not "${typeName(b)}") to str` : `TypeError: unsupported operand type(s) for +: '${typeName(a)}' and '${typeName(b)}'`,
      );
    if (op === '*' && (a.k === 'num' || b.k === 'num')) throw new RunError('文字列は、整数の回数だけくり返すことしかできない。', "TypeError: can't multiply sequence by non-int of type 'float'");
    throw new RunError(`文字列は、${OPNAME[op]}には使えない。`, `TypeError: unsupported operand type(s) for ${op}: '${typeName(a)}' and '${typeName(b)}'`);
  }
  const f = a.f || b.f;
  if ((op === '/' || op === '//' || op === '÷' || op === '%') && b.v === 0)
    throw new RunError(`0 でわることはできない${nt === 'py' ? '（Python では ZeroDivisionError というエラー）' : ''}。`, op === '/' ? 'ZeroDivisionError: division by zero' : 'ZeroDivisionError: integer division or modulo by zero');
  switch (op) {
    case '+':
      return { k: 'num', v: a.v + b.v, f };
    case '-':
      return { k: 'num', v: a.v - b.v, f };
    case '*':
      return { k: 'num', v: a.v * b.v, f };
    case '/':
      return { k: 'num', v: a.v / b.v, f: true };
    case '//':
    case '÷':
      return { k: 'num', v: Math.floor(a.v / b.v), f };
    default:
      return { k: 'num', v: a.v - Math.floor(a.v / b.v) * b.v, f };
  }
}
export class Undef extends RunError {
  name: string;
  constructor(name: string) {
    super(`${name} という箱（変数）は、まだつくられていない。使う前に、代入で中身を入れておこう。`, `NameError: name '${name}' is not defined`);
    this.name = name;
  }
}
type Vars = Map<string, Val>;
function evalExpr(e: Expr, vars: Vars, nt: Nt): Val {
  switch (e.t) {
    case 'num':
      return { k: 'num', v: e.v, f: e.f };
    case 'str':
      return { k: 'str', v: e.v };
    case 'var':
      if (!vars.has(e.name)) throw new Undef(e.name);
      return vars.get(e.name)!;
    case 'paren':
      return evalExpr(e.e, vars, nt);
    case 'neg': {
      const v = evalExpr(e.e, vars, nt);
      if (v.k === 'str') throw new RunError('文字列に「-」はつけられない。', "TypeError: bad operand type for unary -: 'str'");
      return { k: 'num', v: -v.v, f: v.f };
    }
    case 'op':
      return calc(e.op, evalExpr(e.l, vars, nt), evalExpr(e.r, vars, nt), nt);
  }
}

// ---- 計算の途中経過（例：chikara + 5 * 2 → 10 + 5 * 2 → 10 + 10 → 20） ----
type Lit = { t: 'lit'; v: Val };
type TExpr = Lit | { t: 'op'; op: string; l: TExpr; r: TExpr } | { t: 'neg'; e: TExpr } | { t: 'paren'; e: TExpr };
function toT(e: Expr, vars: Vars): TExpr {
  switch (e.t) {
    case 'num':
      return { t: 'lit', v: { k: 'num', v: e.v, f: e.f } };
    case 'str':
      return { t: 'lit', v: { k: 'str', v: e.v } };
    case 'var':
      if (!vars.has(e.name)) throw new Undef(e.name);
      return { t: 'lit', v: vars.get(e.name)! };
    case 'paren':
      return { t: 'paren', e: toT(e.e, vars) };
    case 'neg':
      return { t: 'neg', e: toT(e.e, vars) };
    case 'op':
      return { t: 'op', op: e.op, l: toT(e.l, vars), r: toT(e.r, vars) };
  }
}
function render(e: TExpr | Expr, nt: Nt): string {
  switch (e.t) {
    case 'lit':
      return showVal(e.v, nt);
    case 'num':
      return e.src;
    case 'str':
      return `${e.q}${e.v}${e.q}`;
    case 'var':
      return e.name;
    case 'paren':
      return `(${render(e.e, nt)})`;
    case 'neg':
      return `-${render(e.e, nt)}`;
    case 'op':
      return `${render(e.l, nt)} ${e.op} ${render(e.r, nt)}`;
  }
}
function reduce1(e: TExpr, nt: Nt): TExpr {
  if (e.t === 'lit') return e;
  if (e.t === 'paren') {
    if (e.e.t === 'lit') return e.e;
    const r = reduce1(e.e, nt);
    return r.t === 'lit' ? r : { t: 'paren', e: r }; // かっこの中が計算できたら、かっこもはずす
  }
  if (e.t === 'neg') {
    if (e.e.t === 'lit') {
      if (e.e.v.k === 'str') throw new RunError('文字列に「-」はつけられない。', "TypeError: bad operand type for unary -: 'str'");
      return { t: 'lit', v: { k: 'num', v: -e.e.v.v, f: e.e.v.f } };
    }
    return { t: 'neg', e: reduce1(e.e, nt) };
  }
  if (e.l.t !== 'lit') return { ...e, l: reduce1(e.l, nt) };
  if (e.r.t !== 'lit') return { ...e, r: reduce1(e.r, nt) };
  return { t: 'lit', v: calc(e.op, e.l.v, e.r.v, nt) };
}
/** 式の計算の順番。最初は書いたままの式、次に変数を中身に置きかえた式、そのあと1回ずつ計算した式 */
export function traceExpr(e: Expr, vars: Vars, nt: Nt): string[] {
  const out = [render(e, nt)];
  let t = toT(e, vars);
  const push = (s: string) => {
    if (out[out.length - 1] !== s) out.push(s);
  };
  push(render(t, nt));
  for (let n = 0; n < 50 && t.t !== 'lit'; n++) {
    t = reduce1(t, nt);
    push(render(t, nt));
  }
  return out;
}
const hasCalc = (e: Expr): boolean => e.t === 'op' || e.t === 'neg' || (e.t === 'paren' && hasCalc(e.e));
const hasVar = (e: Expr): boolean => e.t === 'var' || (e.t === 'op' ? hasVar(e.l) || hasVar(e.r) : e.t === 'neg' || e.t === 'paren' ? hasVar(e.e) : false);

// ---- プログラムを1行ずつ実行する ----
export type StepResult = {
  line: number; // 実行した行（0から）
  kind: 'set' | 'show' | 'error';
  name?: string; // 代入した変数
  value?: Val; // 代入した値
  old?: Val; // 前の中身（あったとき）
  output?: string; // 表示した文字
  trace?: string[]; // 計算の順番
  msg: string; // 説明（日本語）
  plain?: string; // 計算の順番をのぞいた説明（計算の順番は trace で別に見せるとき）
  py?: string; // エラーのとき、Python で出るエラーの表示
};
export type Problem = { line: number; msg: string; py?: string };

export class Program {
  lines: string[];
  nt: Nt;
  stmts: Stmt[];
  vars: Vars = new Map();
  out: string[] = [];
  pc = 0; // 次に実行する行
  done = false;
  error: Problem | null = null;
  constructor(lines: string[], nt: Nt) {
    this.lines = lines;
    this.nt = nt;
    this.stmts = lines.map((l) => parseLine(l, nt));
    this.skip();
  }
  /** 書きまちがいの行（実行する前に見つかるもの）。Python では SyntaxError */
  problems(): Problem[] {
    return this.stmts.flatMap((s, line) => (s.t === 'bad' ? [{ line, msg: s.msg, py: s.py }] : []));
  }
  private skip() {
    while (this.pc < this.stmts.length && this.stmts[this.pc].t === 'blank') this.pc++;
    if (this.pc >= this.stmts.length) this.done = true;
  }
  /** 次に実行する行（なければ -1） */
  next() {
    return this.done || this.error ? -1 : this.pc;
  }
  step(): StepResult | null {
    if (this.done || this.error) return null;
    const line = this.pc;
    const s = this.stmts[line];
    const nt = this.nt;
    try {
      if (s.t === 'bad') throw new RunError(s.msg, s.py);
      if (s.t === 'set') {
        const trace = hasCalc(s.expr) || hasVar(s.expr) ? traceExpr(s.expr, this.vars, nt) : undefined;
        const value = evalExpr(s.expr, this.vars, nt);
        const old = this.vars.get(s.name);
        this.vars.set(s.name, value);
        const calcText = trace && trace.length > 1 ? `右側を計算すると ${trace.join(' → ')}。` : '';
        const what = value.k === 'str' ? `文字列 ${showVal(value, nt)}` : showVal(value, nt);
        const plain = old
          ? `${s.name} の箱に ${what} を入れた。前の中身 ${showVal(old, nt)} は上書きされて消えた。`
          : `箱（変数）${s.name} をつくって、${what} を入れた。`;
        const msg = calcText + plain;
        this.pc++;
        this.skip();
        return { line, kind: 'set', name: s.name, value, old, trace, msg, plain: calcText ? `右側を計算して、${plain}` : plain };
      }
      if (s.t === 'show') {
        const vals = s.args.map((a) => {
          try {
            return evalExpr(a, this.vars, nt);
          } catch (e) {
            // 文字をそのまま表示したくて、「"」でかこみ忘れたのかもしれない
            if (e instanceof Undef && a.t === 'var' && !this.stmts.some((x) => x.t === 'set' && x.name === a.name))
              throw new RunError(`${e.message}（文字をそのまま表示したいなら、"${a.name}" のように「"」でかこもう）`, e.py);
            throw e;
          }
        });
        const output = vals.map((v) => fmt(v, nt)).join(nt === 'py' ? ' ' : '');
        this.out.push(output);
        const parts = s.args.flatMap((a, i) => {
          if (a.t === 'str') return [];
          return [`${render(a, nt)} は ${showVal(vals[i], nt)}`];
        });
        const msg = `画面（コンソール）に「${output}」と表示した。${parts.length ? `（${parts.join('、')}）` : ''}${nt === 'py' && s.args.length > 1 ? 'Python の print は、カンマで区切ったものの間に空白を1つ入れる。' : ''}`;
        this.pc++;
        this.skip();
        return { line, kind: 'show', output, msg };
      }
      this.pc++;
      this.skip();
      return null;
    } catch (e) {
      if (!(e instanceof RunError)) throw e;
      let msg = e.message;
      // まだつくられていない変数：あとの行で代入しているなら、順番のまちがい
      if (e instanceof Undef) {
        const later = this.stmts.findIndex((x, k) => k > line && x.t === 'set' && x.name === e.name);
        if (later >= 0) msg = `${e.name} という箱（変数）は、まだつくられていない。${e.name} に代入しているのは ${later + 1} 行目で、この行より後。変数は、使う行より前の行で代入しておこう。`;
      }
      this.error = { line, msg, py: e.py };
      return { line, kind: 'error', msg, py: e.py };
    }
  }
  /** 最後まで実行（無限に続くことはないが、念のため回数を区切る） */
  runAll() {
    const res: StepResult[] = [];
    for (let n = 0; n < 500; n++) {
      const r = this.step();
      if (!r) break;
      res.push(r);
      if (r.kind === 'error') break;
    }
    return res;
  }
}

/** プログラム全体を実行して、表示された文字と変数の中身を返す（クイズの答え合わせ・ミッションの判定用） */
export function runProgram(lines: string[], nt: Nt) {
  const p = new Program(lines, nt);
  const bad = p.problems();
  if (bad.length) return { ok: false as const, error: bad[0], out: [] as string[], vars: p.vars };
  p.runAll();
  return p.error ? { ok: false as const, error: p.error, out: p.out, vars: p.vars } : { ok: true as const, out: p.out, vars: p.vars };
}

/** 行の中の、どこが文字列・数・関数・記号か（色分けして見せる用）。HTML で返す */
export function highlight(line: string, nt: Nt, esc: (s: string) => string): string {
  const code = codePart(line, nt);
  const comment = line.slice(code.length);
  const span = (cls: string, t: string) => `<span class="${cls}">${esc(t)}</span>`;
  let html = '';
  for (const p of pieces(code, nt)) {
    if (p.str) {
      html += span('c-str', p.s);
      continue;
    }
    const s = p.s;
    let i = 0;
    while (i < s.length) {
      const rest = s.slice(i);
      // 条件分岐・繰り返しのことば、ブロックの印
      const kw = /^(そうでなくもし|そうでなければ|もし|ならば|の間繰り返す|ずつ増やしながら繰り返す|ずつ減らしながら繰り返す|から|まで)/.exec(rest);
      if (kw) {
        html += span('c-kw', kw[0]);
        i += kw[0].length;
        continue;
      }
      const blk = /^[｜│⎿└]/.exec(rest);
      if (blk) {
        html += span('c-blk', blk[0]);
        i += 1;
        continue;
      }
      const word = /^(表示する|要素数|整数|最大値|最小値|[A-Za-z_][A-Za-z0-9_]*)/.exec(rest);
      if (word && /^(if|elif|else|while|for|in|and|or|not)$/.test(word[0])) {
        html += span('c-kw', word[0]);
        i += word[0].length;
        continue;
      }
      if (word) {
        const isFn = /^\s*\(/.test(rest.slice(word[0].length));
        html += span(isFn ? 'c-fn' : 'c-var', word[0]);
        i += word[0].length;
        continue;
      }
      const n = /^\d+(\.\d+)?/.exec(rest);
      if (n) {
        html += span('c-num', n[0]);
        i += n[0].length;
        continue;
      }
      const op = /^(\/\/|÷|[-+*\/%])/.exec(rest);
      if (op) {
        html += span('c-op', op[0]);
        i += op[0].length;
        continue;
      }
      html += esc(s[i]);
      i++;
    }
  }
  return html + (comment ? span('c-cmt', comment) : '');
}
