// パターン「処理を順番に追う」：短いプログラムを毎回作り、変数の値の変わり方を表に書く。
// プログラムは小さな文の組み立て（prog.ts の S）で作り、そこで実行して答えを出す。画面に出すプログラムも同じ組み立てから書くので、答えとずれない。
import { makeRng, type Cell, type Problem, type Rng, type TableBlock, type Trap } from './types.ts';
import { cmp, ev, ix, len, num, op, render, run, set, show, text, vr, type Cmp, type E, type Env, type Ev, type S } from './prog.ts';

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
            const msg = `${text(c.e)} は「${text(c.e.i)} 番」の値です。このプログラムでは番号が 0 から始まるので、${i === 0 ? `最初の値が ${c.e.arr}[0]（${a[0]}）です。` : `${c.e.arr}[0] が ${a[0]}、${c.e.arr}[${i}] が ${a[i]} です。`}`;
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
type Made = { kind: string; prompt: string; prog: S[]; table: (evs: Ev[]) => TableBlock; data?: Record<string, unknown> };

/** 種類ごとの正しい考え方（答え合わせのあとに出す） */
const METHOD: Record<string, string> = {
  順番に実行: '上から1行ずつ実行します。「=」の右の式を先に計算して、左の変数に入れます。右の式には、その時点の値（前の行で変わっていれば、変わったあとの値）を使います。',
  条件分岐: '条件の式に、その時点の値を入れて確かめます。成り立てば「ならば」の下を、成り立たなければ次の「そうでなくもし」や「そうでなければ」の下を実行します。',
  回数を決めた繰り返し: '変数に最初の値を入れてブロックを実行し、決めた数ずつ増やしてまた実行します。変数が終わりの値をこえたら、繰り返しを終えます。',
  条件で続ける繰り返し: '毎回、ブロックの前にまず条件を確かめます。成り立てばブロックを実行して、また条件にもどります。成り立たなくなったところで終わります。',
  配列: '「Data[i]」は、配列 Data の「i 番」の値です。番号が 0 から始まるか 1 から始まるかは問題で決まり（このプログラムは 0 から）、2026年の共通テストでは 1 から始まる配列も出ました。i が変わるごとに、どの値を見ているかを書いて追います。',
  実行回数: '繰り返しの中の行は、外側の1回ごとに、内側が何回まわるかを数えて足します。「j を a から b まで」は b − a + 1 回で、a が b より大きければ1回もまわりません。「もし」の行は、条件が成り立つかどうかに関係なく、来るたびに実行されます。数が大きいときは、小さい数で数えて決まりを見つけます。',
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

/** 5-b 実行回数：二重の繰り返しの中の「もし」の行が何回実行されるか（共通テストでは「〇行目は何回実行されるか」の形で出る） */
const countKind = (r: Rng): Made => {
  const n = r.int(4, 5);
  const v = r.int(0, 2); // 0：j は 0 から（n 回ずつ）、1：j は i + 1 から、2：j は i − 1 まで
  const N = r.pick([10, 20, 40]);
  let data: number[];
  if (v === 0) data = Array.from({ length: n }, () => r.pick([60, 65, 70, 75, 80, 85, 90]));
  else if (v === 1) {
    // 同じ値が少なくとも1組ある
    data = Array.from({ length: n }, () => r.int(1, 5));
    if (new Set(data).size === n) data[n - 1] = data[r.int(0, n - 2)];
  } else data = Array.from({ length: n }, () => r.int(1, 9));
  const last = op('-', len('Data'), num(1));
  const from = v === 1 ? op('+', vr('i'), num(1)) : num(0);
  const to = v === 2 ? op('-', vr('i'), num(1)) : last;
  const name = v === 0 ? 'jun' : v === 1 ? 'onaji' : 'kazu';
  const c = v === 0 ? cmp('>', ix('Data', vr('j')), ix('Data', vr('i'))) : v === 1 ? cmp('==', ix('Data', vr('i')), ix('Data', vr('j'))) : cmp('<', ix('Data', vr('j')), ix('Data', vr('i')));
  const iff: S = { k: 'if', branches: [{ c, body: [set(name, op('+', vr(name), num(1)))] }] };
  const inner: S = { k: 'for', v: 'j', from, to, step: 1, body: [iff] };
  const prog: S[] =
    v === 0
      ? [{ k: 'arr', name: 'Data', vals: data }, { k: 'for', v: 'i', from: num(0), to: last, step: 1, body: [set('jun', num(1)), inner, show('jun')] }]
      : [{ k: 'arr', name: 'Data', vals: data }, set(name, num(0)), { k: 'for', v: 'i', from: num(0), to: last, step: 1, body: [inner] }, show(name)];
  const L = String(render(prog).lineOf.get((iff as Extract<S, { k: 'if' }>).branches[0])!).padStart(2, '0');
  const onlyTrue = `${L}行目の「もし」は、条件が成り立つかどうかに関係なく、j が変わるたびに実行されます。条件が成り立ったときだけ実行されるのは、その下の行です。`;
  // j の始まり・終わりは、i で変わるときだけ列にする（変わらない列は書く手間になるだけなので）
  const showS = v === 1;
  const showE = v === 2;
  const pad = [...(showS ? [null] : []), ...(showE ? [null] : [])];
  const table = (): TableBlock => {
    const rows: TableBlock['rows'] = [];
    const counts: number[] = [];
    let trues = 0;
    for (let i = 0; i < n; i++) {
      const env: Env = new Map<string, number | number[]>([['Data', data], ['i', i]]);
      const s = ev(from, env);
      const e = ev(to, env);
      const k = Math.max(0, e - s + 1);
      let t = 0;
      for (let j = s; j <= e; j++) {
        env.set('j', j);
        if (ev(c, env) === 1) t++;
      }
      counts.push(k);
      trues += t;
      const g = i === 0;
      const sTraps: Trap[] = v === 1 ? [{ v: String(i), msg: `j の始まりは i + 1 なので、i = ${i} のときは ${i + 1} です。` }] : [];
      const eTraps: Trap[] = v === 2 ? [{ v: String(i), msg: `j の終わりは i − 1 なので、i = ${i} のときは ${i - 1} です。` }] : [];
      // 終わりを1つ先まで数えた（要素数(Data) − 1 を 要素数(Data) と読んだ、i − 1 を i と読んだ）
      const over: Trap = {
        v: String(k + 1),
        msg: v === 2 ? `j は 0 から i − 1 までなので、i = ${i} のときは ${k} 回です。` : `j の終わりは 要素数(Data) − 1 = ${n - 1} です（番号は 0 から ${n - 1} まで）。`,
      };
      const kTraps: Trap[] = k
        ? [{ v: String(e - s), msg: `j は ${Array.from({ length: k }, (_, x) => s + x).join('、')} の ${k} 通りなので、${k} 回です（${e} − ${s} + 1）。` }, { v: String(t), msg: onlyTrue }, over]
        : [{ v: '1', msg: `j の始まり（${s}）が終わり（${e}）より大きいので、1回も実行しません。` }];
      rows.push({
        label: `i = ${i}`,
        cells: [...(showS ? [cell(s, g, sTraps)] : []), ...(showE ? [cell(e, g, eTraps)] : []), cell(k, g, kTraps)],
        why: k ? `j は ${s} から ${e} まで → ${e} − ${s} + 1 = ${k} 回（そのうち条件が成り立ったのは ${t} 回）` : `j は ${s} から ${e} まで → 始まりが終わりより大きいので 0 回`,
      });
    }
    const total = counts.reduce((a, b) => a + b, 0);
    rows.push({ label: '合計', cells: [...pad, cell(total, false, [{ v: String(trues), msg: onlyTrue }])], why: `${counts.join(' + ')} = ${total}` });
    // 要素数を大きくしたとき（小さい数で見つけた決まりを使う）
    const big = v === 0 ? N * N : (N * (N - 1)) / 2;
    const bigTraps: Trap[] =
      v === 0
        ? [
            { v: String(N), msg: `${N} 回は外側（i）の回数です。i の1回ごとに、内側の j も ${N} 回まわります。` },
            { v: String(2 * N), msg: `i の1回ごとに j が ${N} 回まわるので、足すのではなく、かけます（${N} × ${N}）。` },
          ]
        : [
            { v: String(N * N), msg: v === 1 ? 'j は i + 1 から始まるので、i が大きくなるほど回数が減ります。毎回 要素数 回ではありません。' : 'j は i − 1 までなので、i が小さいほど回数が少なくなります。毎回 要素数 回ではありません。' },
            { v: String(N * (N - 1)), msg: `${N} × ${N - 1} を 2 でわるのを忘れています（${v === 1 ? `${N - 1} + ${N - 2} + … + 1 + 0` : `0 + 1 + … + ${N - 1}`} は ${N} × ${N - 1} ÷ 2）。` },
            { v: String((N * (N + 1)) / 2), msg: v === 1 ? `いちばん多いのは i = 0 のときの ${N - 1} 回です（${N} 回ではありません）。` : `i のときは i 回です（j は 0 から i − 1 まで。i + 1 回ではありません）。` },
          ];
    rows.push({
      label: `要素数が ${N} なら`,
      cells: [...pad, cell(big, false, bigTraps)],
      why:
        v === 0
          ? `i の ${N} 回それぞれで j が ${N} 回まわるので、${N} × ${N} = ${big}`
          : // 前と後ろを組にする（9 + 0、8 + 1、…）。公式を知らなくても求められる
            `i ごとに ${v === 1 ? `${N - 1}、${N - 2}、…、1、0` : `0、1、…、${N - 1}`} 回。前と後ろを組にすると（${N - 1} + 0、${N - 2} + 1、…）どの組も ${N - 1} で、${N} ÷ 2 = ${N / 2} 組なので、${N - 1} × ${N / 2} = ${big}`,
    });
    return { t: 'table', head: '', cols: [...(showS ? ['j の始まり'] : []), ...(showE ? ['j の終わり'] : []), `${L}行目の回数`], rows };
  };
  return { kind: '実行回数', prompt: `${L}行目は何回実行されるか。i の値ごとに数えて合計し、要素数が ${N} のときの回数も求めよう。`, prog, table, data: { v, n, N, line: Number(L), data } };
};

/** 段ごとのもう1つの種類（解くたびに、どちらかが出る） */
const ALT: Partial<Record<number, (r: Rng) => Made>> = { 4: countKind };

export const TRACE_LEVELS = LEVELS.length;

/** level は 0 から（あとほど難しい）。which：もう1つの種類がある段で、0＝もとの種類、1＝もう1つ（確認用。ふつうは乱数で決める） */
export function makeTrace(level: number, r: Rng, which?: number): Problem {
  const alt = ALT[level];
  const m = alt && (which ?? r.int(0, 1)) === 1 ? alt(r) : LEVELS[level](r);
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
  return { kind: m.kind, prompt: m.prompt, method: METHOD[m.kind], code: lines, blocks: [table], ...(m.data ? { data: m.data } : {}) };
}

/** 確認用：種を決めて作る */
export const makeTraceSeeded = (level: number, seed: number, which?: number) => makeTrace(level, makeRng(seed), which);
