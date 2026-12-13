// パターン「処理を順番に追う」：短いプログラムを毎回作り、変数の値の変わり方を表に書く。
// プログラムは小さな文の組み立て（S）で作り、ここで実行して答えを出す。画面に出すプログラムも同じ組み立てから書くので、答えとずれない。
import { makeRng, type Cell, type Problem, type Rng, type TableBlock, type Trap } from './types.ts';

// ---- 式と文 ----
type Op = '+' | '-' | '*' | '÷' | '%';
type Cmp = '>' | '<' | '>=' | '<=' | '==' | '!=';
type E =
  | { k: 'n'; v: number }
  | { k: 'v'; name: string }
  | { k: 'idx'; arr: string; i: E }
  | { k: 'len'; arr: string }
  | { k: 'op'; op: Op; l: E; r: E }
  | { k: 'cmp'; op: Cmp; l: E; r: E };
type Branch = { c: E; body: S[] };
type S =
  | { k: 'set'; name: string; e: E }
  | { k: 'arr'; name: string; vals: number[] }
  | { k: 'show'; args: E[] }
  | { k: 'if'; branches: Branch[]; els?: S[] }
  | { k: 'for'; v: string; from: E; to: E; step: number; body: S[] }
  | { k: 'while'; c: E; body: S[] };

const num = (v: number): E => ({ k: 'n', v });
const vr = (name: string): E => ({ k: 'v', name });
const ix = (arr: string, i: E): E => ({ k: 'idx', arr, i });
const len = (arr: string): E => ({ k: 'len', arr });
const op = (o: Op, l: E, r: E): E => ({ k: 'op', op: o, l, r });
const cmp = (o: Cmp, l: E, r: E): E => ({ k: 'cmp', op: o, l, r });
const set = (name: string, e: E): S => ({ k: 'set', name, e });
const show = (...names: string[]): S => ({ k: 'show', args: names.map(vr) });

const prec = (e: E) => (e.k === 'cmp' ? 0 : e.k === 'op' ? (e.op === '+' || e.op === '-' ? 1 : 2) : 3);
function text(e: E): string {
  switch (e.k) {
    case 'n':
      return String(e.v);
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

type Env = Map<string, number | number[]>;
const numOf = (env: Env, name: string) => {
  const x = env.get(name);
  if (typeof x !== 'number') throw new Error(`変数 ${name} に数が入っていません`);
  return x;
};
function ev(e: E, env: Env): number {
  switch (e.k) {
    case 'n':
      return e.v;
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
      if (l < 0 || r < 0) throw new Error('負の数は使いません');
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
function sub(e: E, env: Env): string {
  switch (e.k) {
    case 'n':
      return String(e.v);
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
function render(prog: S[]) {
  const indent = (ls: L[]) => ls.map((l, i) => ({ ...l, marks: [i === ls.length - 1 ? '⎿' : '｜', ...l.marks] }));
  const block = (body: S[]): L[] => body.flatMap(stmt);
  function stmt(s: S): L[] {
    switch (s.k) {
      case 'set':
        return [{ marks: [], text: `${s.name} = ${text(s.e)}`, ref: s }];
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
        return [{ marks: [], text: `${s.v} を ${text(s.from)} から ${text(s.to)} まで ${s.step} ずつ増やしながら繰り返す:`, ref: s }, ...indent(block(s.body))];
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
type Ev =
  | { t: 'set'; line: number; name: string; value: number; why: string; traps: Trap[] }
  | { t: 'cond'; why: string }
  | { t: 'loop' }
  | { t: 'iter'; loop: S; vals: Map<string, number | number[]> }
  | { t: 'show'; line: number; values: number[]; names: string[] };

/** 式の中の変数の名前 */
function varsIn(e: E, out: string[] = []): string[] {
  if (e.k === 'v' && !out.includes(e.name)) out.push(e.name);
  if (e.k === 'idx') varsIn(e.i, out);
  if (e.k === 'op' || e.k === 'cmp') {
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

function run(prog: S[], lineOf: Map<object, number>) {
  const env: Env = new Map();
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
          if (value < 0 || !Number.isInteger(value)) throw new Error('値は0以上の整数にします');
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
        case 'show':
          evs.push({ t: 'show', line: lineOf.get(s)!, values: s.args.map((a) => ev(a, env)), names: s.args.map(text) });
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

// ---- 表を作る ----
const cell = (v: number | string, given = false, traps: Trap[] = []): Cell => {
  const t = traps.filter((x, i) => x.v !== String(v) && traps.findIndex((y) => y.v === x.v) === i);
  return { ans: String(v), ...(given ? { given: true } : {}), ...(t.length && !given ? { traps: t } : {}) };
};

/** 1行ずつの表（変わった変数だけを書く）。lineCol: 実行した行の番号も書く（条件分岐） */
function byLine(evs: Ev[], o: { lineCol: boolean; given: number }): TableBlock {
  const names: string[] = [];
  for (const e of evs) if (e.t === 'set' && !names.includes(e.name)) names.push(e.name);
  const cols = [...(o.lineCol ? ['行'] : []), ...names];
  const rows: TableBlock['rows'] = [];
  let pending: string[] = [];
  for (const e of evs) {
    if (e.t === 'cond') pending.push(e.why);
    if (e.t === 'set') {
      const k = rows.length;
      const g = k < o.given;
      rows.push({
        label: o.lineCol ? String(k + 1) : String(e.line).padStart(2, '0'),
        cells: [...(o.lineCol ? [cell(e.line, g)] : []), ...names.map((n) => (n === e.name ? cell(e.value, g, e.traps) : null))],
        why: [...pending, e.why].join(' → '),
      });
      pending = [];
    }
    if (e.t === 'show') rows.push(showRow(e, cols, o.lineCol ? 1 : 0, pending));
  }
  return { t: 'table', head: o.lineCol ? '順番' : '行', cols, rows };
}
function showRow(e: Extract<Ev, { t: 'show' }>, cols: string[], skip: number, pending: string[]) {
  return {
    label: '表示',
    show: true,
    cells: cols.map((c, j) => {
      if (j < skip) return null;
      const k = e.names.indexOf(c);
      return k >= 0 ? cell(e.values[k]) : null;
    }),
    why: [...pending, `表示する(${e.names.join(', ')}) → ${e.values.join(' ')}`].join(' → '),
  };
}

/** 繰り返しの1回ごとの表。cols は列の見出しと、その列に書く式 */
function byIter(evs: Ev[], cols: { head: string; e: E }[], given: number): TableBlock {
  const rows: TableBlock['rows'] = [];
  let why: string[] = [];
  let sets = new Map<string, Trap[]>();
  for (const e of evs) {
    if (e.t === 'loop') why = [];
    if (e.t === 'cond') why.push(e.why);
    if (e.t === 'set') {
      why.push(e.why);
      sets.set(e.name, e.traps);
    }
    if (e.t === 'iter') {
      const k = rows.length;
      const vals = e.vals as Env;
      const loop = e.loop;
      rows.push({
        label: `${k + 1}回目`,
        cells: cols.map((c) => {
          const traps: Trap[] = [];
          if (c.e.k === 'v') traps.push(...(sets.get(c.e.name) ?? []));
          // 添字は 0 から（となりの値を書いた）
          if (c.e.k === 'idx') {
            const a = vals.get(c.e.arr) as number[];
            const i = ev(c.e.i, vals);
            const msg = `${text(c.e)} は「${text(c.e.i)} 番」の値です。番号は 0 から数えるので、${i === 0 ? `最初の値が ${c.e.arr}[0]（${a[0]}）です。` : `${c.e.arr}[0] が ${a[0]}、${c.e.arr}[${i}] が ${a[i]} です。`}`;
            for (const j of [i + 1, i - 1]) if (j >= 0 && j < a.length) traps.push({ v: String(a[j]), msg });
          }
          // 繰り返しの変数の増え方・始まり
          if (c.e.k === 'v' && loop.k === 'for' && loop.v === c.e.name) {
            const from = ev(loop.from, vals);
            if (loop.step !== 1) traps.push({ v: String(from + k), msg: `「${loop.step} ずつ増やしながら」なので、${loop.v} は ${from}、${from + loop.step}、${from + 2 * loop.step}…と変わります。` });
            else if (from === 1) traps.push({ v: String(k), msg: `${loop.v} は ${from} から始まります（「${loop.v} を ${from} から」）。` });
            else if (from === 0) traps.push({ v: String(k + 1), msg: `${loop.v} は ${from} から始まります（「${loop.v} を ${from} から」）。` });
          }
          return cell(ev(c.e, vals), k < given, traps);
        }),
        why: why.join('、'),
      });
      why = [];
      sets = new Map();
    }
    if (e.t === 'show') {
      rows.push(showRow(e, cols.map((c) => c.head), 0, why));
      why = [];
    }
  }
  return { t: 'table', head: '', cols: cols.map((c) => c.head), rows };
}

// ---- 問題の型（あとほど難しい） ----
type Made = { kind: string; prompt: string; prog: S[]; table: (evs: Ev[]) => TableBlock };

/** 種類ごとの正しい考え方（答え合わせのあとに出す） */
const METHOD: Record<string, string> = {
  順番に実行: '上から1行ずつ実行します。「=」の右の式を先に計算して、左の変数に入れます。右の式には、その時点の値（前の行で変わっていれば、変わったあとの値）を使います。',
  条件分岐: '条件の式に、その時点の値を入れて確かめます。成り立てば「ならば」の下を、成り立たなければ次の「そうでなくもし」や「そうでなければ」の下を実行します。',
  回数を決めた繰り返し: '変数に最初の値を入れてブロックを実行し、決めた数ずつ増やしてまた実行します。変数が終わりの値をこえたら、繰り返しを終えます。',
  条件で続ける繰り返し: '毎回、ブロックの前にまず条件を確かめます。成り立てばブロックを実行して、また条件にもどります。成り立たなくなったところで終わります。',
  配列: '「Data[i]」は、配列 Data の「i 番」の値です。番号は 0 から数えます。i が変わるごとに、どの値を見ているかを書いて追います。',
};

/** 比べる記号の読みとり（以上・より大きい など） */
const CMP_MSG: Partial<Record<Cmp, string>> = {
  '>=': '「>=」は「以上」なので、同じ値のときも成り立ちます。',
  '>': '「>」は「より大きい」なので、同じ値のときは成り立ちません。',
  '<=': '「<=」は「以下」なので、同じ値のときも成り立ちます。',
  '<': '「<」は「より小さい（未満）」なので、同じ値のときは成り立ちません。',
};
const FLIP: Partial<Record<Cmp, Cmp>> = { '>=': '>', '>': '>=', '<=': '<', '<': '<=' };
/** 比べる記号の「同じ値を含むか」を入れかえたプログラム（よくあるまちがいの答えを作るため） */
function flipCmp(prog: S[], used: Set<Cmp>): S[] {
  const fe = (e: E): E => {
    if (e.k === 'cmp') {
      if (FLIP[e.op]) used.add(e.op);
      return { ...e, op: FLIP[e.op] ?? e.op, l: fe(e.l), r: fe(e.r) };
    }
    if (e.k === 'op') return { ...e, l: fe(e.l), r: fe(e.r) };
    return e;
  };
  const fs = (s: S): S => {
    if (s.k === 'if') return { ...s, branches: s.branches.map((b) => ({ c: fe(b.c), body: b.body.map(fs) })), els: s.els?.map(fs) };
    if (s.k === 'for') return { ...s, body: s.body.map(fs) };
    if (s.k === 'while') return { ...s, c: fe(s.c), body: s.body.map(fs) };
    return s;
  };
  return prog.map(fs);
}
const P_LINE = '1行ずつ実行して、変わった変数の値を書こう。最後に表示されるものも書こう。';
const P_BRANCH = '実行される行の番号と、そのときに変わる変数の値を、実行する順に書こう。';
const P_ITER = '繰り返しの1回ごとに、その回が終わったときの値を書こう。';

const distinct = (r: Rng, n: number, lo: number, hi: number) => {
  const out: number[] = [];
  while (out.length < n) {
    const x = r.int(lo, hi);
    if (!out.includes(x)) out.push(x);
  }
  return out;
};

const LEVELS: ((r: Rng) => Made)[] = [
  // 1. 順番に実行
  (r) => {
    const kind = '順番に実行';
    const v = r.int(0, 2);
    if (v === 0) {
      const [a, b] = distinct(r, 2, 2, 20);
      return {
        kind,
        prompt: P_LINE,
        prog: [set('a', num(a)), set('b', num(b)), set('a', op('+', vr('a'), vr('b'))), set('b', op('-', vr('a'), vr('b'))), set('a', op('-', vr('a'), vr('b'))), show('a', 'b')],
        table: (evs) => byLine(evs, { lineCol: false, given: 1 }),
      };
    }
    if (v === 1) {
      const x = r.int(3, 9);
      const k = r.int(2, 4);
      return {
        kind,
        prompt: P_LINE,
        prog: [set('x', num(x)), set('y', op('*', vr('x'), num(k))), set('x', op('-', vr('y'), vr('x'))), set('y', op('+', vr('y'), vr('x'))), show('x', 'y')],
        table: (evs) => byLine(evs, { lineCol: false, given: 1 }),
      };
    }
    const n = r.int(1, 9) * 10 + r.int(1, 9);
    return {
      kind,
      prompt: P_LINE,
      prog: [set('n', num(n)), set('ichi', op('%', vr('n'), num(10))), set('juu', op('÷', vr('n'), num(10))), set('wa', op('+', vr('ichi'), vr('juu'))), show('wa')],
      table: (evs) => byLine(evs, { lineCol: false, given: 1 }),
    };
  },
  // 2. 条件分岐（実行される行を書く）
  (r) => {
    const kind = '条件分岐';
    const v = r.int(0, 2);
    if (v === 0) {
      const [x, y] = distinct(r, 2, 1, 30);
      return {
        kind,
        prompt: P_BRANCH,
        prog: [
          set('x', num(x)),
          set('y', num(y)),
          { k: 'if', branches: [{ c: cmp('>', vr('x'), vr('y')), body: [set('sa', op('-', vr('x'), vr('y')))] }], els: [set('sa', op('-', vr('y'), vr('x')))] },
          show('sa'),
        ],
        table: (evs) => byLine(evs, { lineCol: true, given: 1 }),
      };
    }
    if (v === 1) {
      // 境目のすぐそば（以上・未満の読みちがいに気づけるように）
      const goal = r.pick([58, 59, 60, 61, 78, 79, 80, 81]);
      const k = r.int(3, 9);
      return {
        kind,
        prompt: P_BRANCH,
        prog: [
          set('tensu', num(goal - k)),
          set('tensu', op('+', vr('tensu'), num(k))),
          {
            k: 'if',
            branches: [
              { c: cmp('>=', vr('tensu'), num(80)), body: [set('hyoka', num(3))] },
              { c: cmp('>=', vr('tensu'), num(60)), body: [set('hyoka', num(2))] },
            ],
            els: [set('hyoka', num(1))],
          },
          show('hyoka'),
        ],
        table: (evs) => byLine(evs, { lineCol: true, given: 1 }),
      };
    }
    const n = r.int(10, 40);
    const step = (): S => ({
      k: 'if',
      branches: [{ c: cmp('==', op('%', vr('n'), num(2)), num(0)), body: [set('n', op('÷', vr('n'), num(2)))] }],
      els: [set('n', op('+', op('*', vr('n'), num(3)), num(1)))],
    });
    return { kind, prompt: P_BRANCH, prog: [set('n', num(n)), step(), step(), show('n')], table: (evs) => byLine(evs, { lineCol: true, given: 1 }) };
  },
  // 3. 回数を決めた繰り返し
  (r) => {
    const kind = '回数を決めた繰り返し';
    const v = r.int(0, 2);
    if (v === 0) {
      const n = r.int(3, 5);
      const k = r.int(1, 3);
      const body = k === 1 ? op('+', vr('goukei'), vr('i')) : op('+', vr('goukei'), op('*', vr('i'), num(k)));
      const loop: S = { k: 'for', v: 'i', from: num(1), to: num(n), step: 1, body: [set('goukei', body)] };
      return { kind, prompt: P_ITER, prog: [set('goukei', num(0)), loop, show('goukei')], table: (evs) => byIter(evs, [{ head: 'i', e: vr('i') }, { head: 'goukei', e: vr('goukei') }], 1) };
    }
    if (v === 1) {
      const n = r.int(3, 5);
      const loop: S = { k: 'for', v: 'i', from: num(1), to: num(n), step: 1, body: [set('kotae', op('*', vr('kotae'), vr('i')))] };
      return { kind, prompt: P_ITER, prog: [set('kotae', num(1)), loop, show('kotae')], table: (evs) => byIter(evs, [{ head: 'i', e: vr('i') }, { head: 'kotae', e: vr('kotae') }], 1) };
    }
    const s = r.int(1, 3);
    const e = s + r.pick([6, 7, 8]);
    const loop: S = { k: 'for', v: 'i', from: num(s), to: num(e), step: 2, body: [set('goukei', op('+', vr('goukei'), vr('i')))] };
    return { kind, prompt: P_ITER, prog: [set('goukei', num(0)), loop, show('goukei')], table: (evs) => byIter(evs, [{ head: 'i', e: vr('i') }, { head: 'goukei', e: vr('goukei') }], 1) };
  },
  // 4. 条件で続ける繰り返し
  (r) => {
    const kind = '条件で続ける繰り返し';
    const v = r.int(0, 2);
    if (v === 0) {
      const n = r.int(20, 90);
      const loop: S = { k: 'while', c: cmp('>', vr('n'), num(1)), body: [set('n', op('÷', vr('n'), num(2))), set('kaisu', op('+', vr('kaisu'), num(1)))] };
      return {
        kind,
        prompt: P_ITER,
        prog: [set('n', num(n)), set('kaisu', num(0)), loop, show('kaisu')],
        table: (evs) => byIter(evs, [{ head: 'n', e: vr('n') }, { head: 'kaisu', e: vr('kaisu') }], 0),
      };
    }
    if (v === 1) {
      const k = r.int(4, 9);
      const x = k * r.int(3, 5) + r.int(1, k - 1);
      const loop: S = { k: 'while', c: cmp('>=', vr('x'), num(k)), body: [set('x', op('-', vr('x'), num(k))), set('kaisu', op('+', vr('kaisu'), num(1)))] };
      return {
        kind,
        prompt: P_ITER,
        prog: [set('x', num(x)), set('kaisu', num(0)), loop, show('kaisu', 'x')],
        table: (evs) => byIter(evs, [{ head: 'x', e: vr('x') }, { head: 'kaisu', e: vr('kaisu') }], 0),
      };
    }
    const lim = r.int(10, 20);
    const loop: S = { k: 'while', c: cmp('<', vr('goukei'), num(lim)), body: [set('goukei', op('+', vr('goukei'), vr('i'))), set('i', op('+', vr('i'), num(1)))] };
    return {
      kind,
      prompt: P_ITER,
      prog: [set('goukei', num(0)), set('i', num(1)), loop, show('i')],
      table: (evs) => byIter(evs, [{ head: 'goukei', e: vr('goukei') }, { head: 'i', e: vr('i') }], 0),
    };
  },
  // 5. 配列
  (r) => {
    const kind = '配列';
    const v = r.int(0, 2);
    const iCol = { head: 'i', e: vr('i') };
    const dCol = { head: 'Data[i]', e: ix('Data', vr('i')) };
    if (v === 0) {
      const data = distinct(r, 5, 1, 20);
      const loop: S = {
        k: 'for',
        v: 'i',
        from: num(1),
        to: op('-', len('Data'), num(1)),
        step: 1,
        body: [{ k: 'if', branches: [{ c: cmp('>', ix('Data', vr('i')), vr('saidai')), body: [set('saidai', ix('Data', vr('i')))] }] }],
      };
      return {
        kind,
        prompt: P_ITER,
        prog: [{ k: 'arr', name: 'Data', vals: data }, set('saidai', ix('Data', num(0))), loop, show('saidai')],
        table: (evs) => byIter(evs, [iCol, dCol, { head: 'saidai', e: vr('saidai') }], 0),
      };
    }
    if (v === 1) {
      const k = r.int(5, 12);
      // 境目と同じ値を1つ入れる（>= の読みとり）
      const data = [k, ...Array.from({ length: 4 }, () => r.int(1, 20))];
      for (let i = data.length - 1; i > 0; i--) {
        const j = r.int(0, i);
        [data[i], data[j]] = [data[j], data[i]];
      }
      const loop: S = {
        k: 'for',
        v: 'i',
        from: num(0),
        to: op('-', len('Data'), num(1)),
        step: 1,
        body: [{ k: 'if', branches: [{ c: cmp('>=', ix('Data', vr('i')), num(k)), body: [set('kazu', op('+', vr('kazu'), num(1)))] }] }],
      };
      return {
        kind,
        prompt: P_ITER,
        prog: [{ k: 'arr', name: 'Data', vals: data }, set('kazu', num(0)), loop, show('kazu')],
        table: (evs) => byIter(evs, [iCol, dCol, { head: 'kazu', e: vr('kazu') }], 0),
      };
    }
    const data = Array.from({ length: r.pick([5, 6]) }, () => r.int(1, 15));
    const loop: S = {
      k: 'for',
      v: 'i',
      from: num(0),
      to: op('-', len('Data'), num(1)),
      step: 2,
      body: [set('goukei', op('+', vr('goukei'), ix('Data', vr('i'))))],
    };
    return {
      kind,
      prompt: P_ITER,
      prog: [{ k: 'arr', name: 'Data', vals: data }, set('goukei', num(0)), loop, show('goukei')],
      table: (evs) => byIter(evs, [iCol, dCol, { head: 'goukei', e: vr('goukei') }], 0),
    };
  },
];

export const TRACE_LEVELS = LEVELS.length;

/** level は 0 から（あとほど難しい） */
export function makeTrace(level: number, r: Rng): Problem {
  const m = LEVELS[level](r);
  const { lines, lineOf } = render(m.prog);
  const table = m.table(run(m.prog, lineOf));
  // 以上と「より大きい」などを取りちがえたときの答え（行の数が同じときだけ、マスごとにくらべる）
  const used = new Set<Cmp>();
  const flipped = flipCmp(m.prog, used);
  if (used.size) {
    try {
      const fr = render(flipped);
      const ft = m.table(run(flipped, fr.lineOf));
      const same = ft.rows.length === table.rows.length && ft.rows.every((row, i) => row.cells.every((c, j) => (c === null) === (table.rows[i].cells[j] === null)));
      if (same) {
        const msg = [...used].map((o) => CMP_MSG[o]).join('');
        table.rows.forEach((row, i) =>
          row.cells.forEach((c, j) => {
            const f = ft.rows[i].cells[j];
            if (c && f && !c.given && f.ans !== c.ans) c.traps = [{ v: f.ans, msg }, ...(c.traps ?? []).filter((t) => t.v !== f.ans)];
          }),
        );
      }
    } catch {
      // 入れかえると止まらないなど：出さない
    }
  }
  return { kind: m.kind, prompt: m.prompt, method: METHOD[m.kind], code: lines, blocks: [table] };
}

/** 確認用：種を決めて作る */
export const makeTraceSeeded = (level: number, seed: number) => makeTrace(level, makeRng(seed));
