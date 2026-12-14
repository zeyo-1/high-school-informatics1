// パターン「条件をプログラムに書く」：条件・式・繰り返しの範囲・文の場所・配列の書きかえを、プログラムの空欄に書く。
// 答え合わせは、書いたプログラムをいくつかの入力で実際に動かして行う（模範解答とちがう書き方でも、正しく動けば正解）。
// 1セット5問。段ごとに2種類あり、解くたびにどちらかが出る（共通テストの第3問で問われた書き方を、何セットか解くうちに一通り練習できる）。
import { makeRng, type CodeBlank, type CodeBlock, type CodeInput, type Problem, type Rng, type Trap } from './types.ts';
import { and, cmp, ix, len, num, op, raw, render, run, set, show, str, vr, type Cmp, type E, type S } from './prog.ts';

/** 空欄の場所の印（画面では、ここに入力の部品が入る） */
const PH = ['BLANKA', 'BLANKB', 'BLANKC', 'BLANKD'];
const OPS = ['>=', '>', '<=', '<'];
/** 記号の読み方 */
const WORD: Record<string, string> = { '>=': '以上', '>': 'より大きい', '<=': '以下', '<': '未満' };
const INCL: Record<string, boolean> = { '>=': true, '<=': true, '>': false, '<': false };

// ---- 空欄に書かれた文字を、式・代入先にする ----
const norm = (s: string) => s.trim().replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[－−ー]/g, '-').replace(/＊|×/g, '*');
/** 式：数・変数・配列の値（Data[i]）・+ − * ÷ %。空欄の印のままなら、画面に出すだけの文字 */
function val(src: string): E {
  const s = norm(src);
  if (PH.includes(s)) return raw(s);
  const toks = s.match(/\d+|[A-Za-z_]\w*|[-+*÷%[\]]/g);
  if (!toks || toks.join('') !== s.replace(/\s+/g, '')) throw new Error(`「${src}」は使えません`);
  let k = 0;
  const peek = () => toks[k];
  const factor = (): E => {
    const t = toks[k++];
    if (t === undefined) throw new Error(`「${src}」は使えません`);
    if (/^\d+$/.test(t)) return num(Number(t));
    if (/^[A-Za-z_]\w*$/.test(t)) {
      if (peek() === '[') {
        k++;
        const i = expr();
        if (toks[k++] !== ']') throw new Error(`「${src}」は使えません`);
        return ix(t, i);
      }
      return vr(t);
    }
    throw new Error(`「${src}」は使えません`);
  };
  const term = (): E => {
    let e = factor();
    while (peek() === '*' || peek() === '÷' || peek() === '%') e = op(toks[k++] as '*' | '÷' | '%', e, factor());
    return e;
  };
  const expr = (): E => {
    let e = term();
    while (peek() === '+' || peek() === '-') e = op(toks[k++] as '+' | '-', e, term());
    return e;
  };
  const e = expr();
  if (k !== toks.length) throw new Error(`「${src}」は使えません`);
  return e;
}
/** 代入：変数か配列の値（Data[i]）に入れる */
function assign(target: string, e: E): S {
  const t = norm(target);
  if (PH.includes(t)) return set(t, e);
  const m = t.match(/^([A-Za-z_]\w*)\[(.+)\]$/);
  if (m) return { k: 'setIdx', arr: m[1], i: val(m[2]), e };
  if (/^[A-Za-z_]\w*$/.test(t)) return set(t, e);
  throw new Error(`「${target}」には入れられません`);
}
const cmpOf = (o: string, l: E, r: E): E => {
  if (PH.includes(o) || OPS.includes(o) || o === '==' || o === '!=') return cmp(o as Cmp, l, r);
  throw new Error(`「${o}」は使えません`);
};
const show_s = (v: string): S => ({ k: 'show', args: [str(v)] });
const ifElse = (c: E, yes: S[], no: S[]): S => ({ k: 'if', branches: [{ c, body: yes }], els: no });
/** 文を置く場所：選んだ場所（①…）に文を入れ、ほかの場所は消す。空欄の印のままなら、すべての場所に印を出す */
const slot = (label: string, chosen: string, stmt: S): S[] => (PH.includes(chosen) ? [{ k: 'slot', label }] : chosen === label ? [stmt] : []);

type Tpl = {
  kind: string;
  prompt: string;
  method: string;
  tests: CodeInput[];
  blanks: CodeBlank[];
  build: (v: string[]) => S[];
  ref?: { title: string; lines: string[] };
  outer?: { label: string; blank: number }[];
  /** 表示をつなぐ文字（★ を並べるときは ''） */
  join?: string;
};

/** 空欄をうめたプログラムを、確かめる入力ごとに動かす */
function judgeOf(t: Tpl) {
  return (vals: string[]) =>
    t.tests.map((input) => {
      try {
        const prog = t.build(vals);
        const { lineOf } = render(prog);
        const evs = run(prog, lineOf, Object.entries(input), { neg: true });
        const outs = evs.filter((e) => e.t === 'show').map((e) => (e as { values: (number | string)[] }).values.join(' '));
        const conds = evs.filter((e) => e.t === 'cond').map((e) => (e as { why: string }).why);
        const out = outs.length ? outs.join(t.join ?? ' ') : '（表示なし）';
        // 途中の条件：多いときは、はじめと終わりだけ
        const cw = conds.length > 4 ? [...conds.slice(0, 2), '…', ...conds.slice(-1)] : conds;
        return { out, why: [...cw, `表示：${out}`].join(' → ') };
      } catch (e) {
        const msg = String((e as Error).message);
        return msg.includes('終わりません') ? { out: '（止まらない）', why: '繰り返しが終わりません' } : { out: '（動かない）', why: msg };
      }
    });
}

/** 比べる記号の空欄の、よくあるまちがい */
const opTraps = (ans: string, what: string, T: number | string): Trap[] =>
  OPS.filter((o) => o !== ans).map((o) => ({
    v: o,
    msg: `「${what}」は ${T} を${INCL[ans] ? 'ふくむ' : 'ふくまない'}ので「${ans}」です。「${o}」は「${T} ${WORD[o]}」という意味です。`,
  }));
/** 境目の値の、よくあるまちがい（1ずれ） */
const edgeTraps = (T: number, what: string): Trap[] =>
  [T - 1, T + 1].map((v) => ({ v: String(v), msg: `境目の値は「${what}」の ${T} です。記号が「以上・以下」か「より大きい・未満」かで、${T} をふくむかどうかが決まります。` }));
const one = (name: string, xs: number[]): CodeInput[] => xs.map((x) => ({ [name]: x }));

// ---- 段ごとの2種類（あとの段ほど難しい） ----

/** 1-a 条件の記号（以上・以下・未満・より大きい） */
const condSymbol = (r: Rng): Tpl => {
  const C = r.pick([
    { o: '>=', v: 'tensu', T: r.pick([50, 60, 70, 80]), yes: '合格', no: '不合格', what: (T: number) => `tensu が ${T} 以上` },
    { o: '>', v: 'kion', T: r.int(25, 32), yes: '暑い', no: 'ふつう', what: (T: number) => `kion が ${T} より大きい` },
    { o: '<', v: 'nenrei', T: r.pick([6, 12, 13]), yes: 'こども料金', no: 'おとな料金', what: (T: number) => `nenrei が ${T} 未満` },
    { o: '<=', v: 'nedan', T: r.pick([300, 500, 800, 1000]), yes: '買える', no: '買えない', what: (T: number) => `nedan が ${T} 以下` },
  ]);
  const what = C.what(C.T);
  return {
    kind: '条件の記号',
    prompt: `${what}なら「${C.yes}」、そうでなければ「${C.no}」と表示するように、空欄をうめよう。`,
    method: '「以上」「以下」は境目の値をふくみ（>=、<=）、「より大きい」「未満」はふくみません（>、<）。境目の値と、その前後の値を入れて確かめます。',
    tests: one(C.v, [C.T - 1, C.T, C.T + 1]),
    blanks: [
      { kind: 'op', options: OPS, ans: C.o, traps: opTraps(C.o, what, C.T) },
      { kind: 'num', ans: String(C.T), traps: edgeTraps(C.T, what) },
    ],
    build: (v) => [ifElse(cmpOf(v[0], vr(C.v), val(v[1])), [show_s(C.yes)], [show_s(C.no)])],
  };
};

/** 1-b 式を組み立てる（1のずれ・引き算の順番） */
const buildExpr = (r: Rng): Tpl => {
  const method = '式は、具体的な数を入れて確かめます。「3日目から4日間」なら 3・4・5・6日目なので、最後の日は 3 + 4 − 1 です。時刻の差は、あとに起こるほうから、先に起こるほうを引きます。';
  if (r.int(0, 1) === 0) {
    const opts = ['hajime + nissu', 'hajime + nissu - 1', 'hajime + nissu + 1'];
    const msg = '初日も1日目に数えるので、最後の日は hajime + nissu − 1 です（3日目から4日間なら、3・4・5・6日目）。';
    return {
      kind: '式を組み立てる',
      prompt: 'hajime 日目から nissu 日間作業します。作業の最後の日が何日目かを表示するように、空欄をうめよう。',
      method,
      tests: [
        { hajime: r.int(2, 5), nissu: r.int(3, 6) },
        { hajime: 1, nissu: 1 },
        { hajime: r.int(8, 12), nissu: r.int(2, 9) },
      ],
      blanks: [{ kind: 'pick', options: opts, ans: opts[1], traps: [{ v: opts[0], msg }, { v: opts[2], msg }] }],
      build: (v) => [set('owari', val(v[0])), show('owari')],
    };
  }
  const opts = ['kaishi - touchaku', 'touchaku - kaishi', 'kaishi + touchaku'];
  return {
    kind: '式を組み立てる',
    prompt: '来た時刻が touchaku 分、ゲームを始めた時刻が kaishi 分です。待った時間（分）を表示するように、空欄をうめよう。',
    method,
    tests: [
      { touchaku: 3, kaishi: r.int(6, 9) },
      { touchaku: 5, kaishi: 5 },
      { touchaku: r.int(10, 14), kaishi: r.int(18, 25) },
    ],
    blanks: [
      {
        kind: 'pick',
        options: opts,
        ans: opts[0],
        traps: [
          { v: opts[1], msg: '待った時間は、あとに起こる「始めた時刻」から、先に起こる「来た時刻」を引きます（kaishi − touchaku）。' },
          { v: opts[2], msg: '待った時間は2つの時刻の差なので、引き算です。' },
        ],
      },
    ],
    build: (v) => [set('matsu', val(v[0])), show('matsu')],
  };
};

/** 2-a 範囲の条件（A 以上 B 未満／以下） */
const rangeCond = (r: Rng): Tpl => {
  const A = r.pick([12, 13, 15]);
  const B = A + r.pick([3, 5, 6]);
  const up = r.pick(['<', '<=']);
  const what = `nenrei が ${A} 以上 ${B} ${WORD[up]}`;
  return {
    kind: '範囲の条件',
    prompt: `${what}なら「学生料金」、そうでなければ「ふつう料金」と表示するように、空欄をうめよう。`,
    method: '「A 以上 B 未満」は、「A 以上」と「B 未満」の両方が成り立つときなので、2つの条件を and でつなぎます。両はしの境目の値で確かめます。',
    tests: one('nenrei', [A - 1, A, B - 1, B, B + 1]),
    blanks: [
      { kind: 'num', ans: String(A), traps: edgeTraps(A, `${A} 以上`) },
      { kind: 'op', options: OPS, ans: up, traps: opTraps(up, `${B} ${WORD[up]}`, B) },
      { kind: 'num', ans: String(B), traps: edgeTraps(B, `${B} ${WORD[up]}`) },
    ],
    build: (v) => [ifElse(and(cmp('>=', vr('nenrei'), val(v[0])), cmpOf(v[1], vr('nenrei'), val(v[2]))), [show_s('学生料金')], [show_s('ふつう料金')])],
  };
};

/** 2-b 比べて選ぶ（2つのうち大きいほう／配列でいちばん小さいものの番号） */
const compareSelect = (r: Rng): Tpl => {
  const method = '2つを比べて、条件が成り立つほうの値（番号）を入れます。比べる記号の向きと、入れる変数が合っているかを、具体的な数で確かめます。同じ値のときにどちらにするかも、問題の決まりに合わせます。';
  if (r.int(0, 1) === 0) {
    return {
      kind: '比べて選ぶ',
      prompt: 'ゲームを始める時刻 kaishi は、自分が来た時刻 touchaku と、前の人が終わる時刻 mae の、おそいほう（大きいほう）です。kaishi を表示するように、空欄をうめよう。',
      method,
      tests: [
        { touchaku: r.int(6, 9), mae: r.int(2, 5) },
        { touchaku: r.int(2, 4), mae: r.int(6, 9) },
        { touchaku: 7, mae: 7 },
      ],
      blanks: [
        { kind: 'op', options: OPS, ans: '>', traps: ['<', '<='].map((v) => ({ v, msg: 'おそいほう（大きいほう）を選ぶので、touchaku が mae より大きいときに touchaku にします。「<」の向きだと、早いほうを選んでしまいます。' })) },
        { kind: 'pick', options: ['touchaku', 'mae'], ans: 'touchaku', traps: [{ v: 'mae', msg: '条件「touchaku > mae」が成り立つのは、touchaku のほうがおそいときです。そのときに入れるのは touchaku です。' }] },
      ],
      build: (v) => [ifElse(cmpOf(v[0], vr('touchaku'), vr('mae')), [assign('kaishi', val(v[1]))], [set('kaishi', vr('mae'))]), show('kaishi')],
    };
  }
  // 配列でいちばん早く空く部員（同じ日なら番号の小さい部員）。確かめる入力：
  //  1つ目：いちばん早い部員が 0 番以外（番号と、空く日を取りちがえると分かるように、空く日は番号と別の値）
  //  2つ目：いちばん早い日が2人（同じ日なら番号の小さい部員）  3つ目：0 番がいちばん早い
  const withMinAt = (len: number, at: number, ties: number[] = []) => {
    for (;;) {
      const m = r.int(2, 4);
      const a = Array.from({ length: len }, () => r.int(m + 1, 9));
      a[at] = m;
      for (const t of ties) a[t] = m;
      if (a.every((x, i) => x !== i)) return a;
    }
  };
  const L1 = r.int(4, 5);
  return {
    kind: '比べて選ぶ',
    prompt: 'Akibi[i] は部員 i が次に空く日です。いちばん早く空く部員の番号 tantou を表示するように、空欄をうめよう（同じ日なら、番号の小さい部員にする）。',
    method,
    tests: [{ Akibi: withMinAt(L1, r.int(2, L1 - 1)) }, { Akibi: withMinAt(4, 1, [3]) }, { Akibi: [r.int(1, 3), 8, 9] }],
    blanks: [
      {
        kind: 'op',
        options: OPS,
        ans: '<',
        traps: [
          { v: '<=', msg: '同じ日のときは、番号の小さい部員（先に見た部員）のままにするので「<」です。「<=」だと、あとの部員に変わってしまいます。' },
          { v: '>', msg: 'いちばん早く空く（日が小さい）部員を選ぶので「<」です。「>」だと、いちばんおそく空く部員を選んでしまいます。' },
          { v: '>=', msg: 'いちばん早く空く（日が小さい）部員を選ぶので「<」です。「>=」だと、おそく空く部員を選んでしまいます。' },
        ],
      },
      {
        kind: 'pick',
        options: ['i', 'Akibi[i]', 'tantou'],
        ans: 'i',
        traps: [
          { v: 'Akibi[i]', msg: 'tantou に入れるのは部員の番号（i）です。Akibi[i] は、その部員が空く日です。' },
          { v: 'tantou', msg: 'tantou = tantou では何も変わりません。見つけた部員の番号 i を入れます。' },
        ],
      },
    ],
    build: (v) => [
      set('tantou', num(0)),
      { k: 'for', v: 'i', from: num(1), to: op('-', len('Akibi'), num(1)), step: 1, body: [{ k: 'if', branches: [{ c: cmpOf(v[0], ix('Akibi', vr('i')), ix('Akibi', vr('tantou'))), body: [assign('tantou', val(v[1]))] }] }] },
      show('tantou'),
    ],
  };
};

/** 3-a 回数を決めた繰り返し（始まりと終わり） */
const countLoop = (r: Rng): Tpl => {
  const kind = '回数を決めた繰り返し';
  const method = '「i を a から b まで」は、b もふくみます（a から b まで、b − a + 1 回）。0 から数えて n 回くり返すなら、終わりは n − 1 です。';
  const pick = ['n - 1', 'n', 'n + 1'];
  const v = r.int(0, 2);
  if (v === 0) {
    return {
      kind,
      prompt: '1 から n までの整数の合計を表示するように、空欄をうめよう。',
      method,
      tests: one('n', [3, 4, 5]),
      blanks: [
        { kind: 'num', ans: '1', traps: [{ v: '2', msg: '1 から足すので、i は 1 から始めます。' }] },
        {
          kind: 'pick',
          options: pick,
          ans: 'n',
          traps: [
            { v: 'n - 1', msg: '「a から b まで」は b もふくみます。n まで足すなら、終わりは n です。' },
            { v: 'n + 1', msg: 'n + 1 までにすると、n + 1 も足してしまいます。終わりは n です。' },
          ],
        },
      ],
      build: (v) => [set('goukei', num(0)), { k: 'for', v: 'i', from: val(v[0]), to: val(v[1]), step: 1, body: [set('goukei', op('+', vr('goukei'), vr('i')))] }, show('goukei')],
    };
  }
  if (v === 1) {
    return {
      kind,
      prompt: '「★」をちょうど n 回表示するように、空欄をうめよう。',
      method,
      tests: one('n', [2, 3, 4]),
      blanks: [
        {
          kind: 'pick',
          options: pick,
          ans: 'n - 1',
          traps: [
            { v: 'n', msg: 'i は 0 から始まるので、0 から n までだと n + 1 回になります。0 から数えて n 回なら、終わりは n − 1 です。' },
            { v: 'n + 1', msg: '0 から n + 1 までだと n + 2 回です。0 から数えて n 回なら、終わりは n − 1 です。' },
          ],
        },
      ],
      build: (v) => [{ k: 'for', v: 'i', from: num(0), to: val(v[0]), step: 1, body: [show_s('★')] }],
      join: '',
    };
  }
  return {
    kind,
    prompt: '1 から n までの奇数（1, 3, 5, …）の合計を表示するように、空欄をうめよう。',
    method,
    tests: one('n', [5, 6, 7]),
    blanks: [{ kind: 'num', ans: '2', traps: [{ v: '1', msg: '1 ずつ増やすと、偶数も足してしまいます。奇数だけなら 1, 3, 5, … と 2 ずつ増やします。' }] }],
    build: (v) => {
      const e = val(v[0]);
      if (e.k !== 'raw' && !(e.k === 'n' && e.v > 0)) throw new Error('増やす数は 1 以上の整数にします');
      const loop: S = { k: 'for', v: 'i', from: num(1), to: vr('n'), step: e.k === 'n' ? e.v : 1, ...(e.k === 'raw' ? { stepText: v[0] } : {}), body: [set('goukei', op('+', vr('goukei'), vr('i')))] };
      return [set('goukei', num(0)), loop, show('goukei')];
    },
  };
};

/** 3-b 添字が1から始まる配列（2026年の共通テストでは、1から始まる配列が出た） */
const oneBased = (r: Rng): Tpl => {
  const sum = r.int(0, 1) === 0;
  // Ten[0] には人数 n が入っている（点数ではない）。最後の人は 60 点未満にして、n − 1 までだと結果が変わるようにする
  const scores = (n: number) => [n, ...Array.from({ length: n - 1 }, () => r.pick([40, 55, 60, 65, 70, 80, 85, 90])), r.pick([35, 45, 50, 55])];
  return {
    kind: '添字が1から始まる配列',
    prompt: `Ten[1] が1人目、Ten[n] が n 人目の点数です（Ten[0] には人数 n が入っていて、点数ではありません）。${sum ? '全員の点数の合計' : '60 点未満の人数'}を表示するように、空欄をうめよう。`,
    method: '配列の番号が 1 から始まるときは、1人目が Data[1]、n 人目が Data[n] なので、繰り返しも 1 から n までにします（0 から始まるときは 0 から n − 1 まで）。どちらなのかは、問題文で確かめます。',
    tests: [3, 4, 1].map((n) => ({ n, Ten: scores(n) })),
    blanks: [
      { kind: 'num', ans: '1', traps: [{ v: '0', msg: 'Ten[0] は人数で、点数ではありません。1人目は Ten[1] なので、i は 1 から始めます。' }] },
      {
        kind: 'pick',
        options: ['n - 1', 'n', 'n + 1'],
        ans: 'n',
        traps: [
          { v: 'n - 1', msg: 'n 人目は Ten[n] です。番号が 1 から始まるので、n までくり返します。' },
          { v: 'n + 1', msg: 'Ten[n + 1] はありません（n 人目までです）。' },
        ],
      },
    ],
    build: (v) => {
      const body: S[] = sum ? [set('kotae', op('+', vr('kotae'), ix('Ten', vr('i'))))] : [{ k: 'if', branches: [{ c: cmp('<', ix('Ten', vr('i')), num(60)), body: [set('kotae', op('+', vr('kotae'), num(1)))] }] }];
      return [set('kotae', num(0)), { k: 'for', v: 'i', from: val(v[0]), to: val(v[1]), step: 1, body }, show('kotae')];
    },
  };
};

/** 4-a for を while に書きかえる（増やす場所と、初期値・条件） */
const forToWhile = (r: Rng): Tpl => {
  const after = r.int(0, 1) === 0; // i を増やすのが、ブロックの終わり（after）か、はじめか
  // 終わりで増やすときは積（初期値を 0 にすると答えが変わる）、はじめで増やすときは和
  const name = after ? 'kotae' : 'goukei';
  const k = r.pick([1, 2, 3]);
  const body = (): S => (after ? set('kotae', op('*', vr('kotae'), vr('i'))) : set('goukei', op('+', vr('goukei'), k === 1 ? vr('i') : op('*', vr('i'), num(k)))));
  const start = set(name, num(after ? 1 : 0));
  const forProg: S[] = [start, { k: 'for', v: 'i', from: num(1), to: vr('n'), step: 1, body: [body()] }, show(name)];
  const inc = set('i', op('+', vr('i'), num(1)));
  return {
    kind: 'for を while に',
    prompt: `もとのプログラムと同じ値を表示するように、条件で続ける繰り返しに書きかえよう。${after ? '' : 'ここでは、i を増やす行がブロックのはじめにあります。'}`,
    method: '「i を 1 から n まで 1 ずつ増やしながら」は、「i = 1 から始めて、i <= n の間、ブロックの終わりで i を 1 増やす」と同じです。i を増やす行がブロックのはじめにあるときは、1 つ前の 0 から始めて、i < n の間にします。',
    tests: one('n', [3, 4, 5]),
    ref: { title: 'もとのプログラム', lines: render(forProg).lines },
    blanks: after
      ? [
          { kind: 'num', ans: '1', traps: [{ v: '0', msg: 'もとのプログラムは i = 1 から始まります。i = 0 から始めると、最初に 0 をかけてしまいます。' }] },
          { kind: 'op', options: OPS, ans: '<=', traps: [{ v: '<', msg: '「n まで」は n もふくむので、i <= n の間くり返します。i < n だと、n をかける前に終わります。' }] },
        ]
      : [
          { kind: 'num', ans: '0', traps: [{ v: '1', msg: 'ブロックのはじめで i を増やすので、i = 1 から始めると、最初に足すのが 2 になります。1 つ前の 0 から始めます。' }] },
          { kind: 'op', options: OPS, ans: '<', traps: [{ v: '<=', msg: 'ブロックのはじめで i を増やすので、i <= n の間にすると、i が n + 1 になってから足してしまいます。i < n の間にします。' }] },
        ],
    build: (v) => [start, set('i', val(v[0])), { k: 'while', c: cmpOf(v[1], vr('i'), vr('n')), body: after ? [body(), inc] : [inc, body()] }, show(name)],
  };
};

/** 4-b 文を置く場所（繰り返しの前か、中か、「もし」の中か） */
const placeStmt = (r: Rng): Tpl => {
  const method = '文をどこに置くかで、何回実行されるかが変わります。最初に1回だけでよいもの（合計を 0 にする など）は繰り返しの前に、毎回行うものは繰り返しの中に、条件に合うときだけ行うものは「もし」の中に置きます。';
  if (r.int(0, 1) === 0) {
    const stmt = set('goukei', num(0));
    return {
      kind: '文を置く場所',
      prompt: '1 から n までの合計を表示します。「goukei = 0」を置く場所を、①〜③から選ぼう。',
      method,
      tests: one('n', [3, 4, 5]),
      blanks: [
        {
          kind: 'pick',
          options: ['①', '②', '③'],
          ans: '①',
          traps: [
            { v: '②', msg: '繰り返しの中に置くと、毎回 goukei が 0 にもどってしまいます。最初に1回だけでよいので、繰り返しの前に置きます。' },
            { v: '③', msg: '繰り返しのあとに置くと、足し始めるときに goukei に値が入っていません。繰り返しの前に置きます。' },
          ],
        },
      ],
      outer: [{ label: '「goukei = 0」を置く場所', blank: 0 }],
      build: (v) => [
        ...slot('①', v[0], stmt),
        { k: 'for', v: 'i', from: num(1), to: vr('n'), step: 1, body: [...slot('②', v[0], stmt), set('goukei', op('+', vr('goukei'), vr('i')))] },
        ...slot('③', v[0], stmt),
        show('goukei'),
      ],
    };
  }
  const T = r.pick([60, 70, 80]);
  const stmt = set('kazu', op('+', vr('kazu'), num(1)));
  const data = () => Array.from({ length: r.int(4, 6) }, () => r.pick([T - 10, T - 5, T, T + 5, T + 15, T + 20]));
  return {
    kind: '文を置く場所',
    prompt: `Ten の中で ${T} 点以上の人数を表示します。「kazu = kazu + 1」を置く場所を、①〜③から選ぼう。`,
    method,
    tests: [{ Ten: [...data(), T - 10, T, T + 5] }, { Ten: data() }, { Ten: [T - 20, T + 10, T + 5] }],
    blanks: [
      {
        kind: 'pick',
        options: ['①', '②', '③'],
        ans: '①',
        traps: [
          { v: '②', msg: '「もし」の外（繰り返しの中）に置くと、点数に関係なく全員を数えてしまいます。条件に合うときだけ数えるので、「もし」の中に置きます。' },
          { v: '③', msg: '繰り返しのあとに置くと、1回しか足されません。条件に合うたびに数えるので、「もし」の中に置きます。' },
        ],
      },
    ],
    outer: [{ label: '「kazu = kazu + 1」を置く場所', blank: 0 }],
    build: (v) => [
      set('kazu', num(0)),
      {
        k: 'for',
        v: 'i',
        from: num(0),
        to: op('-', len('Ten'), num(1)),
        step: 1,
        body: [{ k: 'if', branches: [{ c: cmp('>=', ix('Ten', vr('i')), num(T)), body: slot('①', v[0], stmt) }] }, ...slot('②', v[0], stmt)],
      },
      ...slot('③', v[0], stmt),
      show('kazu'),
    ],
  };
};

/** 5-a 条件で続ける繰り返し（「〜になったら止める」を「〜でない間」に） */
const whileCond = (r: Rng): Tpl => {
  const kind = '条件で続ける繰り返し';
  const method = '「〜になったら止める」は、「〜になっていない間、続ける」と書きます（「10 以上になったら止める」なら「< 10 の間」）。ちょうど境目の値になるときで確かめます。';
  const v = r.int(0, 2);
  if (v === 0) {
    const tri = r.pick([10, 15, 21]);
    return {
      kind,
      prompt: '1, 2, 3, … と順に足していき、合計が mokuhyo 以上になったら止めて、足した個数を表示するように、空欄をうめよう。',
      method,
      tests: one('mokuhyo', [tri - 1, tri, tri + 2]),
      blanks: [
        {
          kind: 'op',
          options: OPS,
          ans: '<',
          traps: [
            { v: '<=', msg: '「mokuhyo 以上になったら止める」ので、goukei が mokuhyo と同じになったときも止めます。続けるのは goukei < mokuhyo の間です。' },
            { v: '>=', msg: '書くのは「続ける条件」です。合計がまだ mokuhyo に届いていない間（goukei < mokuhyo）続けます。' },
          ],
        },
      ],
      build: (v) => [
        set('goukei', num(0)),
        set('kazu', num(0)),
        { k: 'while', c: cmpOf(v[0], vr('goukei'), vr('mokuhyo')), body: [set('kazu', op('+', vr('kazu'), num(1))), set('goukei', op('+', vr('goukei'), vr('kazu')))] },
        show('kazu'),
      ],
    };
  }
  if (v === 1) {
    return {
      kind,
      prompt: 'n を 2 でわった商にすることをくり返し、n が 1 になったら止めて、くり返した回数を表示するように、空欄をうめよう。',
      method,
      tests: one('n', [1, 8, 9]),
      blanks: [
        {
          kind: 'op',
          options: OPS,
          ans: '>',
          traps: [
            { v: '>=', msg: '「1 になったら止める」ので、n が 1 のときは続けません。続けるのは n > 1 の間です。' },
            { v: '<', msg: '書くのは「続ける条件」です。n がまだ 1 より大きい間（n > 1）続けます。' },
          ],
        },
      ],
      build: (v) => [set('kaisu', num(0)), { k: 'while', c: cmpOf(v[0], vr('n'), num(1)), body: [set('n', op('÷', vr('n'), num(2))), set('kaisu', op('+', vr('kaisu'), num(1)))] }, show('kaisu')],
    };
  }
  const price = r.pick([100, 120, 150]);
  return {
    kind,
    prompt: `okane 円から ${price} 円ずつ、払えるだけ払います。払えた回数を表示するように、空欄をうめよう。`,
    method,
    tests: one('okane', [price * 2 - 1, price * 3, price * 3 + 10]),
    blanks: [
      {
        kind: 'op',
        options: OPS,
        ans: '>=',
        traps: [
          { v: '>', msg: `okane がちょうど ${price} 円のときも払えます。続けるのは okane >= ${price} の間です。` },
          { v: '<', msg: `書くのは「続ける条件」です。まだ払える間（okane >= ${price}）続けます。` },
        ],
      },
    ],
    build: (v) => [
      set('kaisu', num(0)),
      { k: 'while', c: cmpOf(v[0], vr('okane'), num(price)), body: [set('okane', op('-', vr('okane'), num(price))), set('kaisu', op('+', vr('kaisu'), num(1)))] },
      show('kaisu'),
    ],
  };
};

/** 5-b 配列の値を書きかえる（番号と、その番号の値を区別する） */
const updateArray = (r: Rng): Tpl => {
  const method = '配列の i 番の値を書きかえるときは「Data[i] = …」と書きます。番号（i）と、その番号の値（Data[i]）を区別します。右の式には、書きかえる前の値が入ります。';
  if (r.int(0, 1) === 0) {
    const ak = () => Array.from({ length: 3 }, () => r.int(1, 9));
    return {
      kind: '配列の値を書きかえる',
      prompt: 'Akibi[tantou] は部員 tantou が次に空く日です。部員 tantou に nissu 日かかる仕事をたのんだので、その部員が次に空く日を nissu 日あとにします。空欄をうめよう。',
      method,
      tests: [
        { Akibi: ak(), tantou: 1, nissu: r.int(2, 4) },
        { Akibi: ak(), tantou: 0, nissu: r.int(5, 7) },
        { Akibi: ak(), tantou: 2, nissu: r.int(1, 3) },
      ],
      blanks: [
        {
          kind: 'pick',
          options: ['Akibi[tantou]', 'tantou', 'Akibi[nissu]'],
          ans: 'Akibi[tantou]',
          traps: [
            { v: 'tantou', msg: '書きかえるのは、部員 tantou が空く日（配列の値 Akibi[tantou]）です。番号の tantou を変えるのではありません。' },
            { v: 'Akibi[nissu]', msg: 'nissu は日数で、部員の番号ではありません。書きかえるのは Akibi[tantou] です。' },
          ],
        },
        {
          kind: 'pick',
          options: ['Akibi[tantou]', 'tantou', 'Akibi[nissu]'],
          ans: 'Akibi[tantou]',
          traps: [
            { v: 'tantou', msg: '右の式には、もとの空く日 Akibi[tantou] を入れて、nissu を足します。tantou は部員の番号です。' },
            { v: 'Akibi[nissu]', msg: '右の式には、その部員のもとの空く日 Akibi[tantou] を入れます。' },
          ],
        },
      ],
      build: (v) => [assign(v[0], op('+', val(v[1]), vr('nissu'))), show('Akibi')],
    };
  }
  const data = () => Array.from({ length: r.int(3, 4) }, () => r.int(1, 9));
  return {
    kind: '配列の値を書きかえる',
    prompt: '配列 Data の値を、すべて 2 倍に書きかえます。空欄をうめよう。',
    method,
    tests: [{ Data: data() }, { Data: data() }, { Data: [r.int(1, 9)] }],
    blanks: [
      {
        kind: 'pick',
        options: ['Data[i]', 'i', 'Data[0]'],
        ans: 'Data[i]',
        traps: [
          { v: 'i', msg: 'i は番号です。書きかえるのは、i 番の値 Data[i] です。' },
          { v: 'Data[0]', msg: 'Data[0] に入れると、最初の値だけが書きかわります。i 番の値 Data[i] に入れます。' },
        ],
      },
      {
        kind: 'pick',
        options: ['Data[i]', 'i', 'Data[0]'],
        ans: 'Data[i]',
        traps: [
          { v: 'i', msg: '2 倍にするのは、i 番の値 Data[i] です。i は番号です。' },
          { v: 'Data[0]', msg: '毎回 Data[0] を使うと、全部が最初の値の 2 倍になります。i 番の値 Data[i] を使います。' },
        ],
      },
    ],
    build: (v) => [{ k: 'for', v: 'i', from: num(0), to: op('-', len('Data'), num(1)), step: 1, body: [assign(v[0], op('*', val(v[1]), num(2)))] }, show('Data')],
  };
};

/** 段ごとの2種類 */
const LEVELS: ((r: Rng) => Tpl)[][] = [
  [condSymbol, buildExpr],
  [rangeCond, compareSelect],
  [countLoop, oneBased],
  [forToWhile, placeStmt],
  [whileCond, updateArray],
];

/** level は 0 から。which で種類を決める（確認用。ふつうは乱数で決める） */
export function makeCode(level: number, r: Rng, which?: number): Problem {
  const t = LEVELS[level][which ?? r.int(0, 1)](r);
  const lines = render(t.build(PH.slice(0, t.blanks.length))).lines;
  const block: CodeBlock = {
    t: 'code',
    ...(t.ref ? { ref: t.ref } : {}),
    lines,
    blanks: t.blanks,
    ...(t.outer ? { outer: t.outer } : {}),
    tests: t.tests,
    judge: judgeOf(t),
    fill: (vals) => render(t.build(vals)).lines,
  };
  return { kind: t.kind, prompt: t.prompt, method: t.method, blocks: [block] };
}
export const makeCodeSeeded = (level: number, seed: number, which?: number) => makeCode(level, makeRng(seed), which);
