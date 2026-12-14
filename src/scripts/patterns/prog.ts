// パターンを学ぶ：問題に使う小さなプログラム（共通テスト用プログラム表記）の組み立て・表示・実行。
// 「処理を順番に追う」と「条件をプログラムに書く」で使う。画面に出すプログラムと答えを、同じ組み立てから作るので、ずれない。
import type { Trap } from './types.ts';

// ---- 式と文 ----
export type Op = '+' | '-' | '*' | '÷' | '%';
export type Cmp = '>' | '<' | '>=' | '<=' | '==' | '!=';
export type E =
  | { k: 'n'; v: number }
  | { k: 's'; v: string }
  | { k: 'raw'; text: string }
  | { k: 'log'; op: 'and' | 'or'; l: E; r: E }
  | { k: 'v'; name: string }
  | { k: 'idx'; arr: string; i: E }
  | { k: 'len'; arr: string }
  | { k: 'op'; op: Op; l: E; r: E }
  | { k: 'cmp'; op: Cmp; l: E; r: E };
export type Branch = { c: E; body: S[] };
export type S =
  | { k: 'set'; name: string; e: E }
  | { k: 'arr'; name: string; vals: number[] }
  | { k: 'show'; args: E[] }
  | { k: 'if'; branches: Branch[]; els?: S[] }
  | { k: 'for'; v: string; from: E; to: E; step: number; stepText?: string; body: S[] }
  | { k: 'while'; c: E; body: S[] }
  /** 配列の値を書きかえる（Data[i] = …） */
  | { k: 'setIdx'; arr: string; i: E; e: E }
  /** 文を置く場所の印（［①］）。実行しても何もしない */
  | { k: 'slot'; label: string };

export const num = (v: number): E => ({ k: 'n', v });
export const vr = (name: string): E => ({ k: 'v', name });
export const ix = (arr: string, i: E): E => ({ k: 'idx', arr, i });
export const len = (arr: string): E => ({ k: 'len', arr });
export const op = (o: Op, l: E, r: E): E => ({ k: 'op', op: o, l, r });
export const cmp = (o: Cmp, l: E, r: E): E => ({ k: 'cmp', op: o, l, r });
export const set = (name: string, e: E): S => ({ k: 'set', name, e });
export const show = (...names: string[]): S => ({ k: 'show', args: names.map(vr) });

export const str = (v: string): E => ({ k: 's', v });
/** 画面に出すだけの文字（空欄の印など）。実行はできない */
export const raw = (text: string): E => ({ k: 'raw', text });
export const and = (l: E, r: E): E => ({ k: 'log', op: 'and', l, r });

const prec = (e: E) => (e.k === 'log' ? -1 : e.k === 'cmp' ? 0 : e.k === 'op' ? (e.op === '+' || e.op === '-' ? 1 : 2) : 3);
export function text(e: E): string {
  switch (e.k) {
    case 'n':
      return String(e.v);
    case 's':
      return `"${e.v}"`;
    case 'raw':
      return e.text;
    case 'log':
      return `${text(e.l)} ${e.op} ${text(e.r)}`;
    case 'v':
      return e.name;
    case 'idx':
      return `${e.arr}[${text(e.i)}]`;
    case 'len':
      return `要素数(${e.arr})`;
    default: {
      const p = prec(e);
      const l = prec(e.l) < p ? `(${text(e.l)})` : text(e.l);
      const r = prec(e.r) < p || (prec(e.r) === p && e.k === 'op' && e.op !== '+' && e.op !== '*') ? `(${text(e.r)})` : text(e.r);
      return `${l} ${e.op} ${r}`;
    }
  }
}

export type Env = Map<string, number | number[]>;
const numOf = (env: Env, name: string) => {
  const x = env.get(name);
  if (typeof x !== 'number') throw new Error(`変数 ${name} に数が入っていません`);
  return x;
};
/** 負の数を許すか（「条件をプログラムに書く」で、まちがえた式の結果をそのまま見せるため。run の opts.neg で切りかえる） */
let NEG = false;
export function ev(e: E, env: Env): number {
  switch (e.k) {
    case 'n':
      return e.v;
    case 's':
    case 'raw':
      throw new Error(`${text(e)} は数ではありません`);
    case 'log': {
      const l = ev(e.l, env) === 1;
      const r = ev(e.r, env) === 1;
      return (e.op === 'and' ? l && r : l || r) ? 1 : 0;
    }
    case 'v':
      return numOf(env, e.name);
    case 'idx': {
      const a = env.get(e.arr);
      const i = ev(e.i, env);
      if (!Array.isArray(a) || i < 0 || i >= a.length) throw new Error(`${e.arr}[${i}] がありません`);
      return a[i];
    }
    case 'len': {
      const a = env.get(e.arr);
      if (!Array.isArray(a)) throw new Error(`${e.arr} は配列ではありません`);
      return a.length;
    }
    case 'op': {
      const l = ev(e.l, env);
      const r = ev(e.r, env);
      if (!NEG && (l < 0 || r < 0)) throw new Error('負の数は使いません');
      if ((e.op === '÷' || e.op === '%') && r === 0) throw new Error('0 でわっています');
      return e.op === '+' ? l + r : e.op === '-' ? l - r : e.op === '*' ? l * r : e.op === '÷' ? Math.floor(l / r) : l % r;
    }
    case 'cmp': {
      const l = ev(e.l, env);
      const r = ev(e.r, env);
      const ok = e.op === '>' ? l > r : e.op === '<' ? l < r : e.op === '>=' ? l >= r : e.op === '<=' ? l <= r : e.op === '==' ? l === r : l !== r;
      return ok ? 1 : 0;
    }
  }
}
/** 変数に値を入れた式（例：goukei + i * 2 → 6 + 3 * 2） */
export function sub(e: E, env: Env): string {
  switch (e.k) {
    case 'n':
      return String(e.v);
    case 's':
    case 'raw':
      return text(e);
    case 'log':
      return `${sub(e.l, env)} ${e.op} ${sub(e.r, env)}`;
    case 'v':
    case 'idx':
    case 'len':
      return String(ev(e, env));
    default: {
      const p = prec(e);
      const l = prec(e.l) < p ? `(${sub(e.l, env)})` : sub(e.l, env);
      const r = prec(e.r) < p || (prec(e.r) === p && e.k === 'op' && e.op !== '+' && e.op !== '*') ? `(${sub(e.r, env)})` : sub(e.r, env);
      return `${l} ${e.op} ${r}`;
    }
  }
}

// ---- プログラムの行に書く（ブロックの印 ｜ ⎿ は、クイズ・演習と同じ書き方） ----
type L = { marks: string[]; text: string; ref?: object };
export function render(prog: S[]) {
  const indent = (ls: L[]) => ls.map((l, i) => ({ ...l, marks: [i === ls.length - 1 ? '⎿' : '｜', ...l.marks] }));
  const block = (body: S[]): L[] => body.flatMap(stmt);
  function stmt(s: S): L[] {
    switch (s.k) {
      case 'set':
        return [{ marks: [], text: `${s.name} = ${text(s.e)}`, ref: s }];
      case 'setIdx':
        return [{ marks: [], text: `${s.arr}[${text(s.i)}] = ${text(s.e)}`, ref: s }];
      case 'slot':
        return [{ marks: [], text: `［${s.label}］`, ref: s }];
      case 'arr':
        return [{ marks: [], text: `${s.name} = [${s.vals.join(', ')}]`, ref: s }];
      case 'show':
        return [{ marks: [], text: `表示する(${s.args.map(text).join(', ')})`, ref: s }];
      case 'if': {
        const out: L[] = [];
        s.branches.forEach((b, i) => {
          out.push({ marks: [], text: `${i ? 'そうでなくもし' : 'もし'} ${text(b.c)} ならば:`, ref: b });
          out.push(...indent(block(b.body)));
        });
        if (s.els) out.push({ marks: [], text: 'そうでなければ:' }, ...indent(block(s.els)));
        return out;
      }
      case 'for':
        return [{ marks: [], text: `${s.v} を ${text(s.from)} から ${text(s.to)} まで ${s.stepText ?? s.step} ずつ増やしながら繰り返す:`, ref: s }, ...indent(block(s.body))];
      case 'while':
        return [{ marks: [], text: `${text(s.c)} の間繰り返す:`, ref: s }, ...indent(block(s.body))];
    }
  }
  const ls = block(prog);
  const lineOf = new Map<object, number>();
  ls.forEach((l, i) => l.ref && lineOf.set(l.ref, i + 1));
  return { lines: ls.map((l) => (l.marks.length ? `${l.marks.join(' ')} ${l.text}` : l.text)), lineOf };
}

// ---- 実行して、起きたことを順に残す ----
export type Ev =
  | { t: 'set'; line: number; name: string; value: number; why: string; traps: Trap[] }
  | { t: 'cond'; why: string }
  | { t: 'loop' }
  | { t: 'iter'; loop: S; vals: Map<string, number | number[]> }
  | { t: 'show'; line: number; values: (number | string)[]; names: string[] };

/** 式の中の変数の名前 */
export function varsIn(e: E, out: string[] = []): string[] {
  if (e.k === 'v' && !out.includes(e.name)) out.push(e.name);
  if (e.k === 'idx') varsIn(e.i, out);
  if (e.k === 'op' || e.k === 'cmp' || e.k === 'log') {
    varsIn(e.l, out);
    varsIn(e.r, out);
  }
  return out;
}
/** 値を入れる文で、よくあるまちがいの値（÷ と %、前の値の使い忘れ） */
function setTraps(s: Extract<S, { k: 'set' }>, env: Env, first: Map<string, number>, value: number): Trap[] {
  const out: Trap[] = [];
  const e = s.e;
  if (e.k === 'op' && (e.op === '÷' || e.op === '%')) {
    const l = ev(e.l, env);
    const r = ev(e.r, env);
    const q = Math.floor(l / r);
    const rem = l % r;
    if (e.op === '÷') {
      if (rem) out.push({ v: String(Math.round((l / r) * 1000) / 1000), msg: `「÷」は商（わり算の答えの整数の部分）です。${l} ÷ ${r} は ${q} あまり ${rem} なので ${q}。` });
      if (rem) out.push({ v: String(rem), msg: `「÷」は商、「%」はあまりです。${l} ÷ ${r} は ${q} あまり ${rem} なので、ここは ${q}。` });
    } else {
      out.push({ v: String(q), msg: `「%」はあまり、「÷」は商です。${l} を ${r} でわると ${q} あまり ${rem} なので、ここは ${rem}。` });
    }
  }
  // 前の行で変わった値を使わず、最初の値のまま計算した
  const changed = varsIn(e).filter((n) => first.has(n) && env.get(n) !== first.get(n));
  if (changed.length) {
    const stale = new Map(env);
    for (const [k, v] of first) stale.set(k, v);
    try {
      const alt = ev(e, stale);
      if (alt >= 0 && Number.isInteger(alt))
        out.push({ v: String(alt), msg: `右の式の ${changed.join('・')} には、最初の値ではなく、その時点の値（${changed.map((n) => `${n} は ${env.get(n)}`).join('、')}）を入れます。` });
    } catch {
      // 計算できないときは、出さない
    }
  }
  return out.filter((t, i) => t.v !== String(value) && out.findIndex((x) => x.v === t.v) === i);
}

/** 実行して、起きたことを順に返す。init は最初から入っている変数（例：tensu = 60） */
export function run(prog: S[], lineOf: Map<object, number>, init: [string, number | number[]][] = [], opts: { neg?: boolean } = {}) {
  NEG = !!opts.neg;
  try {
    return runIn(prog, lineOf, init);
  } finally {
    NEG = false;
  }
}
function runIn(prog: S[], lineOf: Map<object, number>, init: [string, number | number[]][]) {
  const env: Env = new Map(init.map(([k, v]) => [k, Array.isArray(v) ? [...v] : v]));
  const first = new Map<string, number>();
  const evs: Ev[] = [];
  let steps = 0;
  const tick = () => {
    if (++steps > 400) throw new Error('繰り返しが終わりません');
  };
  const condWhy = (c: E, ok: boolean) => `${text(c)} は ${sub(c, env)} で${ok ? '成り立つ' : '成り立たない'}`;
  function exec(body: S[]) {
    for (const s of body) {
      tick();
      switch (s.k) {
        case 'set': {
          const value = ev(s.e, env);
          if ((!NEG && value < 0) || !Number.isInteger(value)) throw new Error('値は0以上の整数にします');
          const t = text(s.e);
          const sb = sub(s.e, env);
          const why = [s.name, ...(t === String(value) ? [] : [t]), ...(sb === t || sb === String(value) ? [] : [sb]), String(value)].join(' = ');
          const traps = setTraps(s, env, first, value);
          env.set(s.name, value);
          if (!first.has(s.name)) first.set(s.name, value);
          evs.push({ t: 'set', line: lineOf.get(s)!, name: s.name, value, why, traps });
          break;
        }
        case 'arr':
          env.set(s.name, [...s.vals]);
          break;
        case 'setIdx': {
          const a = env.get(s.arr);
          const i = ev(s.i, env);
          if (!Array.isArray(a)) throw new Error(`${s.arr} は配列ではありません`);
          if (i < 0 || i >= a.length) throw new Error(`${s.arr}[${i}] がありません`);
          const value = ev(s.e, env);
          const sb = sub(s.e, env);
          a[i] = value;
          evs.push({ t: 'set', line: lineOf.get(s)!, name: `${s.arr}[${i}]`, value, why: `${s.arr}[${i}] = ${sb === String(value) ? '' : `${sb} = `}${value}`, traps: [] });
          break;
        }
        case 'slot':
          break;
        case 'show':
          evs.push({
            t: 'show',
            line: lineOf.get(s)!,
            // 配列は [1, 2, 3] の形で表示する（Python の print と同じ）
            values: s.args.map((a) => (a.k === 's' ? a.v : a.k === 'v' && Array.isArray(env.get(a.name)) ? `[${(env.get(a.name) as number[]).join(', ')}]` : ev(a, env))),
            names: s.args.map(text),
          });
          break;
        case 'if': {
          let done = false;
          for (const b of s.branches) {
            const ok = ev(b.c, env) === 1;
            evs.push({ t: 'cond', why: condWhy(b.c, ok) });
            if (ok) {
              exec(b.body);
              done = true;
              break;
            }
          }
          if (!done && s.els) exec(s.els);
          break;
        }
        case 'for': {
          evs.push({ t: 'loop' });
          let i = ev(s.from, env);
          const to = ev(s.to, env);
          for (; i <= to; i += s.step) {
            tick();
            env.set(s.v, i);
            exec(s.body);
            evs.push({ t: 'iter', loop: s, vals: new Map(env) });
          }
          break;
        }
        case 'while': {
          evs.push({ t: 'loop' });
          for (;;) {
            tick();
            const ok = ev(s.c, env) === 1;
            evs.push({ t: 'cond', why: condWhy(s.c, ok) });
            if (!ok) break;
            exec(s.body);
            evs.push({ t: 'iter', loop: s, vals: new Map(env) });
          }
          break;
        }
      }
    }
  }
  exec(prog);
  return evs;
}

