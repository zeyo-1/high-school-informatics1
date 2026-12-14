// パターン「アルゴリズムを手で動かす」：探索・整列・問題文で決めた手順を1つずつ進め、そのときの値を表に書く。
// 1セット5問。段ごとに1〜2種類あり、2種類の段は解くたびにどちらかが出る。
// 答えは、作ったデータで手順を実際に動かして決める。確認用に、もとのデータを data に入れておく
// （/home/claude/scripts/check_algo.py が Python で手順を動かしなおす）。
import { makeRng, type Cell, type Problem, type Rng, type TableBlock, type Trap } from './types.ts';

const esc = (s: string | number) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const shuffle = <T>(r: Rng, xs: T[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
/** lo〜hi から、ちがう値を n 個 */
const distinct = (r: Rng, n: number, lo: number, hi: number) => shuffle(r, Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)).slice(0, n);

// ---- マス ----
/** よくあるまちがい：答えと同じ値・同じ値の重なりは入れない */
const traps = (ans: string | number, list: [string | number | undefined | null, string][]): Trap[] | undefined => {
  const out: Trap[] = [];
  for (const [v, msg] of list) {
    if (v === undefined || v === null) continue;
    const s = String(v);
    if (s === String(ans) || out.some((t) => t.v === s)) continue;
    out.push({ v: s, msg });
  }
  return out.length ? out : undefined;
};
const num = (ans: number, list: [number | undefined | null, string][] = []): Cell => {
  const t = traps(ans, list);
  return { ans: String(ans), ...(t ? { traps: t } : {}) };
};
const sel = (ans: string, options: string[], list: [string | undefined | null, string][] = []): Cell => {
  const t = traps(ans, list);
  return { ans, options, ...(t ? { traps: t } : {}) };
};
const given = (ans: string | number): Cell => ({ ans: String(ans), given: true });

// ---- 図 ----
/** 手順（番号つき） */
const procHtml = (title: string, steps: string[]) =>
  `<figure class="fig"><p class="fig-title">${esc(title)}</p><ol class="proc">${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></figure>`;
/** 配列（小さい文字は添字。せまい画面では折り返す） */
const arrHtml = (title: string, name: string, v: number[]) =>
  `<figure class="fig"><p class="fig-title">${esc(title)}</p><ul class="vals">${v.map((x, i) => `<li><span class="vn">${esc(name)}[${i}]</span><span class="vv">${x}</span></li>`).join('')}</ul></figure>`;
/** 横向きの表（1行目が見出し） */
const rowTable = (title: string, head: (string | number)[], rows: (string | number)[][]) =>
  `<figure class="fig"><p class="fig-title">${esc(title)}</p><div class="fig-scroll"><table class="fig-table"><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((v, i) => (i === 0 ? `<th scope="row">${esc(v)}</th>` : `<td class="n">${esc(v)}</td>`)).join('')}</tr>`)
    .join('')}</tbody></table></div></figure>`;
const list = (a: number[]) => `[${a.join(', ')}]`;

// ===== 1. 線形探索 =====
function linear(r: Rng): Problem {
  const n = 8;
  const data = distinct(r, n, 10, 99);
  const late = r.int(5, n - 1); // 後ろのほうで見つかる値を1つは入れる
  const others = shuffle(
    r,
    [...Array(n).keys()].filter((p) => p !== late),
  ).slice(0, 2);
  let absent = 0;
  do absent = r.int(10, 99);
  while (data.includes(absent));
  const targets = shuffle(r, [...[late, ...others].map((p) => data[p]), absent]);
  const OPTS = [...data.map((_, i) => `Data[${i}]`), '見つからない'];
  const table: TableBlock = {
    t: 'table',
    head: '探す値',
    cols: ['比べた回数', '結果'],
    rows: targets.map((x, k) => {
      const p = data.indexOf(x);
      const cnt = p < 0 ? n : p + 1;
      const res = p < 0 ? '見つからない' : `Data[${p}]`;
      if (k === 0) return { label: String(x), cells: [given(cnt), given(res)], why: p < 0 ? `Data[0] から Data[${n - 1}] まで ${n} 回比べても、同じ値はない（見本）` : `Data[0] から Data[${p}] まで ${p + 1} 回比べて見つかる（見本）` };
      return {
        label: String(x),
        cells: [
          num(
            cnt,
            p < 0
              ? [[n - 1, `見つからないときは、Data[0] から Data[${n - 1}] まで全部と比べるので ${n} 回です。`]]
              : [
                  [p, `Data[0] と比べるのが1回目です。Data[${p}] で見つかるのは ${p + 1} 回目です。`],
                  [n, '同じ値が見つかったら、そこで止めます。最後まで比べるのは、見つからないときだけです。'],
                ],
          ),
          sel(res, OPTS, p < 0 ? [] : [[p + 1 < n ? `Data[${p + 1}]` : null, '添字は 0 から数えます。1番目の値は Data[0] です。']]),
        ],
        why: p < 0 ? `Data[0] から Data[${n - 1}] まで ${n} 回比べても、同じ値はない` : `Data[0] から Data[${p}] まで ${p + 1} 回比べて見つかる`,
      };
    }),
  };
  return {
    kind: '線形探索',
    prompt: '手順のとおりに線形探索をして、比べた回数と結果を書こう。1行目は見本。',
    method: '線形探索は、前から1つずつ比べ、見つかったらそこで止めます。Data[k] で見つかれば k + 1 回、見つからなければデータの数と同じ回数だけ比べます。',
    blocks: [
      { t: 'fig', html: procHtml('手順', [`i を 0 から ${n - 1} まで1ずつ増やしながら、Data[i] と探す値を比べる`, '同じなら、そこで止める（結果は Data[i]）', `Data[${n - 1}] まで比べても同じ値がなければ、結果は「見つからない」`]) },
      { t: 'fig', html: arrHtml('配列 Data（小さい文字は添字）', 'Data', data) },
      table,
    ],
    data: { kind: 'linear', data, targets },
  };
}

// ===== 1. お釣りの硬貨（問題文で決めた手順） =====
const COINS = [500, 100, 50, 10, 5, 1];
/** 大きい硬貨から使えるだけ使う。limit：その硬貨の枚数の上限 */
function payCoins(amount: number, limit: Record<number, number>) {
  let rest = amount;
  return COINS.map((c) => {
    const q = Math.min(Math.floor(rest / c), limit[c] ?? Infinity);
    const before = rest;
    rest -= c * q;
    return { c, before, q, rest };
  });
}
function change(r: Rng): Problem {
  let amount = 0;
  let lc = 0;
  let ls = 0;
  for (;;) {
    amount = r.int(120, 999);
    lc = r.pick([100, 50, 10]);
    ls = r.int(1, 2);
    const free = payCoins(amount, {});
    const row = free.find((x) => x.c === lc)!;
    // 上限が効く（使いたい枚数が上限より多い）。500円玉は使っても使わなくてもよい。1円玉まで使う額はさける
    if (row.q > ls && free.filter((x) => x.q > 0).length >= 3) break;
  }
  const limit = { [lc]: ls };
  const ok = payCoins(amount, limit);
  const wrong = payCoins(amount, {}); // 上限を見落としたとき
  const table: TableBlock = {
    t: 'table',
    head: '硬貨',
    cols: ['使う枚数', 'のこりの金額'],
    rows: ok.map((x, k) => {
      const w = wrong[k];
      const label = `${x.c}円玉`;
      const why =
        x.c === lc
          ? `${x.before} ÷ ${x.c} の商は ${Math.floor(x.before / x.c)} だが、${x.c}円玉は ${ls} 枚しかないので ${x.q} 枚。のこり ${x.before} − ${x.c} × ${x.q} ＝ ${x.rest}`
          : `${x.before} ÷ ${x.c} の商は ${x.q}。のこり ${x.before} − ${x.c} × ${x.q} ＝ ${x.rest}`;
      if (k === 0) return { label, cells: [given(x.q), given(x.rest)], why: `${why}（見本）` };
      const after = COINS.indexOf(lc) < k; // 上限の硬貨より後ろ
      const msgLimit = `${lc}円玉は ${ls} 枚しかありません。使える枚数は、のこりの金額で決まる枚数と、ある枚数の少ないほうです。`;
      const msgAfter = `${lc}円玉は ${ls} 枚しか使えないので、そのあとの のこりの金額も変わります。`;
      return {
        label,
        cells: [
          num(x.q, [[w.q !== x.q ? w.q : null, x.c === lc ? msgLimit : msgAfter]]),
          num(x.rest, [
            [w.rest !== x.rest ? w.rest : null, x.c === lc ? msgLimit : after ? msgAfter : ''],
            [x.q >= 2 ? x.before - x.c : null, `のこりの金額は「のこり − 硬貨の金額 × 使う枚数」です（${x.c} × ${x.q}）。`],
          ]),
        ],
        why,
      };
    }),
  };
  return {
    kind: 'お釣りの硬貨',
    prompt: '手順のとおりにおつりの硬貨を決めて、使う枚数と、のこりの金額を書こう。1行目は見本。',
    method: '大きい硬貨から、使えるだけ使います。使える枚数は「のこり ÷ 硬貨の金額」の商ですが、硬貨の数に限りがあるときは、少ないほうの枚数しか使えません。',
    facts: [
      { label: 'おつり', value: `${amount}円` },
      { label: `${lc}円玉`, value: `${ls}枚しかない` },
      { label: 'ほかの硬貨', value: 'たくさんある' },
    ],
    blocks: [
      { t: 'fig', html: procHtml('手順', ['大きい硬貨から順に決める（500円 → 100円 → 50円 → 10円 → 5円 → 1円）', 'その硬貨を、のこりの金額をこえない範囲で、できるだけ多く使う（ただし、ある枚数まで）', 'のこりの金額から、使った分を引く']) },
      table,
    ],
    data: { kind: 'change', amount, limit: { coin: lc, count: ls } },
  };
}

// ===== 2. 二分探索 =====
type BStep = { l: number; r: number; m: number; v: number; next: '見つかった' | '右半分へ' | '左半分へ' };
function binarySteps(data: number[], x: number) {
  let l = 0;
  let r = data.length - 1;
  const steps: BStep[] = [];
  while (l <= r) {
    const m = Math.floor((l + r) / 2);
    const v = data[m];
    if (v === x) {
      steps.push({ l, r, m, v, next: '見つかった' });
      return { steps, found: true, end: { l, r } };
    }
    const next = v < x ? '右半分へ' : '左半分へ';
    steps.push({ l, r, m, v, next });
    if (v < x) l = m + 1;
    else r = m - 1;
  }
  return { steps, found: false, end: { l, r } };
}
function binary(r: Rng): Problem {
  let data: number[] = [];
  let x = 0;
  let res = binarySteps([], 0);
  for (;;) {
    const n = r.int(9, 15);
    data = [];
    let v = r.int(3, 15);
    for (let i = 0; i < n; i++) {
      data.push(v);
      v += r.int(2, 9);
    }
    const found = r.int(0, 2) > 0;
    if (found) x = data[r.int(0, n - 1)];
    else {
      const i = r.int(0, n - 2);
      if (data[i + 1] - data[i] < 2) continue;
      x = r.int(data[i] + 1, data[i + 1] - 1);
    }
    res = binarySteps(data, x);
    if (res.steps.length >= 3) break;
  }
  const NEXT = ['見つかった', '右半分へ', '左半分へ'];
  const rows = res.steps.map((s, k) => {
    const up = Math.floor((s.l + s.r + 1) / 2);
    const prev = res.steps[k - 1];
    const msgL = '真ん中の値はもう比べたので、左端は 真ん中 + 1 にします。';
    const msgR = '真ん中の値はもう比べたので、右端は 真ん中 − 1 にします。';
    const cl: Cell = k === 0 ? given(s.l) : num(s.l, [[prev.next === '右半分へ' ? prev.m : null, msgL]]);
    const cr: Cell = k === 0 ? given(s.r) : num(s.r, [[prev.next === '左半分へ' ? prev.m : null, msgR]]);
    const why =
      `真ん中 ＝ (${s.l} ＋ ${s.r}) ÷ 2 の商 ＝ ${s.m}。Data[${s.m}] ＝ ${s.v} は ${x} ` +
      (s.next === '見つかった' ? 'と同じなので、見つかった' : s.next === '右半分へ' ? `より小さいので、左端 ＝ ${s.m} ＋ 1 ＝ ${s.m + 1}` : `より大きいので、右端 ＝ ${s.m} − 1 ＝ ${s.m - 1}`);
    return {
      label: `${k + 1}回目`,
      cells: [
        cl,
        cr,
        num(s.m, [[up, '真ん中は「(左端 ＋ 右端) ÷ 2」の商です。小数は切り捨てます。']]),
        num(s.v, [
          [s.m + 1 < data.length ? data[s.m + 1] : null, '添字は 0 から数えます。Data[0] が1番目の値です。'],
          [s.m >= 1 ? data[s.m - 1] : null, '添字は 0 から数えます。真ん中の添字の値を見ます。'],
        ]),
        sel(s.next, NEXT, [
          [s.next === '右半分へ' ? '左半分へ' : s.next === '左半分へ' ? '右半分へ' : null, s.v < x ? `Data[真ん中] が ${x} より小さいので、${x} はもっと右（大きいほう）にあります。` : `Data[真ん中] が ${x} より大きいので、${x} はもっと左（小さいほう）にあります。`],
        ]),
      ],
      why,
    };
  });
  const end = res.found ? `${res.steps.length}回目で見つかった（Data[${res.steps[res.steps.length - 1].m}]）` : `左端 ＝ ${res.end.l}、右端 ＝ ${res.end.r} で、左端が右端より大きくなったので終わる`;
  return {
    kind: '二分探索',
    prompt: `手順のとおりに二分探索で ${x} を探して、表を書こう。`,
    method: '真ん中の添字は「(左端 ＋ 右端) ÷ 2」の商です。真ん中の値はもう比べたので、次は 真ん中 + 1 か 真ん中 − 1 から探します。1回比べるたびに、探す範囲がおよそ半分になります。',
    facts: [
      { label: '探す値', value: String(x) },
      { label: 'データの数', value: `${data.length}個（小さい順）` },
    ],
    blocks: [
      {
        t: 'fig',
        html: procHtml('手順', [
          `左端 ＝ 0、右端 ＝ ${data.length - 1} とする`,
          '真ん中 ＝ (左端 ＋ 右端) ÷ 2 の商（小数は切り捨て）',
          'Data[真ん中] が探す値と同じなら、見つかったので終わる',
          'Data[真ん中] が探す値より小さければ、左端 ＝ 真ん中 ＋ 1（右半分へ）',
          'Data[真ん中] が探す値より大きければ、右端 ＝ 真ん中 − 1（左半分へ）',
          '左端が右端以下なら 2 にもどる。左端が右端より大きくなったら、見つからない',
        ]),
      },
      { t: 'fig', html: arrHtml('配列 Data（小さい文字は添字）', 'Data', data) },
      { t: 'table', head: '', cols: ['左端', '右端', '真ん中', 'その値', '次'], names: ['左端', '右端', '真ん中', 'Data[真ん中]', '次'], cls: 'arr', rows },
      { t: 'steps', steps: [{ label: '結果', expr: '', cell: sel(res.found ? '見つかった' : '見つからない', ['見つかった', '見つからない']), why: end }] },
    ],
    data: { kind: 'binary', data, x },
  };
}

// ===== 3. バブルソート・選択ソート =====
const N_SORT = 5;
const DCOLS = Array.from({ length: N_SORT }, (_, i) => `[${i}]`);
const DNAMES = Array.from({ length: N_SORT }, (_, i) => `Data[${i}]`);
/** バブルソートの1回分（左から。右端は last まで）。入れかえた組も返す */
function bubblePass(a: number[], last: number) {
  const b = [...a];
  const swaps: [number, number][] = [];
  for (let j = 0; j < last; j++)
    if (b[j] > b[j + 1]) {
      swaps.push([b[j], b[j + 1]]);
      [b[j], b[j + 1]] = [b[j + 1], b[j]];
    }
  return { b, swaps };
}
/** まちがい：右から比べる（小さい値が左に来る） */
function bubbleFromRight(a: number[], last: number) {
  const b = [...a];
  for (let j = last; j > 0; j--) if (b[j - 1] > b[j]) [b[j - 1], b[j]] = [b[j], b[j - 1]];
  return b;
}
/** まちがい：1回入れかえたら、その回を終わる */
function bubbleOnce(a: number[], last: number) {
  const b = [...a];
  for (let j = 0; j < last; j++)
    if (b[j] > b[j + 1]) {
      [b[j], b[j + 1]] = [b[j + 1], b[j]];
      break;
    }
  return b;
}
function bubble(r: Rng): Problem {
  let a0: number[] = [];
  let passes: ReturnType<typeof bubblePass>[] = [];
  for (;;) {
    a0 = distinct(r, N_SORT, 1, 9);
    passes = [];
    let a = a0;
    for (let k = 1; k < N_SORT; k++) {
      const p = bubblePass(a, N_SORT - k);
      passes.push(p);
      a = p.b;
    }
    // どの回でも入れかえが起こる（3回目まで）。1回目は2回以上
    if (passes[0].swaps.length >= 2 && passes[1].swaps.length >= 1 && passes[2].swaps.length >= 1) break;
  }
  const rows: TableBlock['rows'] = [{ label: 'はじめ', cells: [...a0.map(given), null] }];
  let prev = a0;
  passes.forEach((p, i) => {
    const k = i + 1;
    const last = N_SORT - k;
    const fr = bubbleFromRight(prev, last);
    const once = bubbleOnce(prev, last);
    const cells: (Cell | null)[] = p.b.map((v, j) =>
      j > last
        ? given(v)
        : num(v, [
            [fr[j] !== v ? fr[j] : null, '左から順に、となりどうしを比べます（右からではありません）。'],
            [once[j] !== v ? once[j] : null, '1回とおす間に、入れかえは何回でも起こります。右端まで比べ続けます。'],
          ]),
    );
    cells.push(num(p.swaps.length, [[last, `比べた回数（${last} 回）ではなく、入れかえた回数を書きます。`]]));
    const sw = p.swaps.length ? `入れかえ：${p.swaps.map(([x, y]) => `${x}と${y}`).join('、')}` : '入れかえなし';
    rows.push({ label: `${k}回目`, cells, why: `${list(prev)} → ${list(p.b)}（Data[0] から Data[${last}] まで比べる。${sw}）` });
    prev = p.b;
  });
  return {
    kind: 'バブルソート',
    prompt: '手順のとおりにバブルソートで小さい順に並べ、1回とおすごとの並びと、入れかえた回数を書こう。灰色の値は、もう動かない場所。',
    method: '1回とおすと、そのときのいちばん大きい値が右端まで運ばれます。なので、次の回は右端を1つ手前にします。入れかえは、1回とおす間に何回でも起こります。',
    blocks: [
      {
        t: 'fig',
        html: procHtml('手順', [
          '左から順に、となりどうし（Data[j] と Data[j ＋ 1]）を比べる',
          '左のほうが大きければ、2つを入れかえる',
          '右端まで比べたら「1回とおした」ことになる',
          '次は、右端を1つ手前にして、同じことをくり返す（全部で 4 回とおす）',
        ]),
      },
      { t: 'table', head: 'Data', cols: [...DCOLS, '入れかえ'], names: [...DNAMES, '入れかえた回数'], cls: 'arr', rows },
    ],
    data: { kind: 'bubble', a: a0 },
  };
}
/** 選択ソートの1回分（Data[k] から後ろの最小値を Data[k] と入れかえる） */
function selectPass(a: number[], k: number) {
  const b = [...a];
  let m = k;
  for (let j = k + 1; j < b.length; j++) if (b[j] < b[m]) m = j;
  [b[k], b[m]] = [b[m], b[k]];
  return { b, m, min: a[m] };
}
/** まちがい：入れかえずに、最小値を Data[k] に入れて間の値を1つずつ右へずらす */
function selectShift(a: number[], k: number) {
  const { m } = selectPass(a, k);
  const b = [...a];
  const [v] = b.splice(m, 1);
  b.splice(k, 0, v);
  return b;
}
function selection(r: Rng): Problem {
  let a0: number[] = [];
  let passes: ReturnType<typeof selectPass>[] = [];
  for (;;) {
    a0 = distinct(r, N_SORT, 1, 9);
    passes = [];
    let a = a0;
    for (let k = 0; k < N_SORT - 1; k++) {
      const p = selectPass(a, k);
      passes.push(p);
      a = p.b;
    }
    // 入れかえる場所が離れている回（ずらすのとちがいが出る）がある。最初は並んでいない
    let a2 = a0;
    let diff = false;
    for (let k = 0; k < N_SORT - 1; k++) {
      if (selectShift(a2, k).some((v, j) => v !== passes[k].b[j])) diff = true;
      a2 = passes[k].b;
    }
    if (diff && passes[0].m !== 0 && passes.filter((p, k) => p.m !== k).length >= 3) break;
  }
  const rows: TableBlock['rows'] = [{ label: 'はじめ', cells: [null, ...a0.map(given)] }];
  let prev = a0;
  passes.forEach((p, k) => {
    const sh = selectShift(prev, k);
    const bp = bubblePass(prev, N_SORT - 1).b;
    const cells: (Cell | null)[] = [
      num(p.min, [[k > 0 ? Math.min(...prev) : null, `もう並べ終わった Data[0]〜Data[${k - 1}] は選びません。Data[${k}] から右の中から選びます。`]]),
      ...p.b.map((v, j) =>
        j < k
          ? given(v)
          : num(v, [
              [sh[j] !== v ? sh[j] : null, `入れかえるのは、最小値と Data[${k}] の2つだけです。ほかの値は動きません。`],
              [bp[j] !== v ? bp[j] : null, 'となりどうしを入れかえるのはバブルソートです。選択ソートは、最小値を選んで入れかえます。'],
            ]),
      ),
    ];
    const why = p.m === k ? `Data[${k}]〜Data[${N_SORT - 1}] の最小値は ${p.min}（Data[${k}]）。もうその場所にあるので、入れかえない` : `Data[${k}]〜Data[${N_SORT - 1}] の最小値は ${p.min}（Data[${p.m}]）。Data[${k}] の ${prev[k]} と入れかえる → ${list(p.b)}`;
    rows.push({ label: `${k + 1}回目`, cells, why });
    prev = p.b;
  });
  return {
    kind: '選択ソート',
    prompt: '手順のとおりに選択ソートで小さい順に並べ、毎回選んだ最小値と、入れかえたあとの並びを書こう。灰色の値は、もう動かない場所。',
    method: 'まだ並べていない部分（Data[k] から右）の中で最小の値を選び、Data[k] と入れかえます。動くのはその2つだけです。最小値がもう Data[k] にあれば、入れかえません。',
    blocks: [
      {
        t: 'fig',
        html: procHtml('手順', [
          'Data[0] から Data[4] の中で最小の値を選び、Data[0] と入れかえる',
          '次は、Data[1] から Data[4] の中で最小の値を選び、Data[1] と入れかえる',
          '同じように Data[3] まで続ける（全部で 4 回）',
          '最小の値がもうその場所にあれば、入れかえない',
        ]),
      },
      { t: 'table', head: 'Data', cols: ['最小値', ...DCOLS], names: ['選んだ最小値', ...DNAMES], cls: 'arr', rows },
    ],
    data: { kind: 'selection', a: a0 },
  };
}

// ===== 4. 仕事の割り当て（問題文で決めた手順） =====
const PEOPLE = ['A', 'B', 'C'];
function assignRun(days: number[], pick: (free: number[], k: number) => number) {
  const free = [1, 1, 1];
  return days.map((d, k) => {
    const before = [...free];
    const p = pick(free, k);
    const s = free[p];
    free[p] = s + d;
    return { p, s, next: s + d, before };
  });
}
/** いちばん早く空く人（同じなら番号の小さい人） */
const earliest = (free: number[]) => free.indexOf(Math.min(...free));
/** まちがい：同じなら番号の大きい人 */
const earliestLast = (free: number[]) => free.lastIndexOf(Math.min(...free));
function assign(r: Rng): Problem {
  let days: number[] = [];
  let ok: ReturnType<typeof assignRun> = [];
  for (;;) {
    days = Array.from({ length: 6 }, () => r.int(2, 6));
    ok = assignRun(days, earliest);
    const robin = assignRun(days, (_, k) => k % 3);
    const tieLater = ok.some((x, k) => k >= 3 && x.before.filter((v) => v === Math.min(...x.before)).length >= 2);
    const robinDiff = ok.some((x, k) => robin[k].p !== x.p);
    if (tieLater && robinDiff) break;
  }
  const robin = assignRun(days, (_, k) => k % 3);
  const rows: TableBlock['rows'] = ok.map((x, k) => {
    const d = days[k];
    const st = x.before.map((v, i) => `${PEOPLE[i]} ${v}`).join('・');
    const ties = x.before.filter((v) => v === x.s).length >= 2;
    const why = `空く日：${st} → いちばん早いのは ${PEOPLE[x.p]}${ties ? '（同じ日の人がいるので A → B → C の順で先の人）' : ''}。${x.s} 日目から ${d} 日 → 次に空く日 ${x.s} ＋ ${d} ＝ ${x.next}`;
    if (k === 0) return { label: `仕事${k + 1}`, cells: [given(PEOPLE[x.p]), given(x.s), given(x.next)], why: `${why}（見本）` };
    const lt = earliestLast(x.before);
    return {
      label: `仕事${k + 1}`,
      cells: [
        sel(PEOPLE[x.p], PEOPLE, [
          [lt !== x.p ? PEOPLE[lt] : null, '空く日が同じ人が2人以上いるときは、A → B → C の順で先の人に割り当てます。'],
          [robin[k].p !== x.p ? PEOPLE[robin[k].p] : null, 'A・B・C の順番に割り当てるのではありません。そのとき、空く日がいちばん早い人に割り当てます。'],
        ]),
        num(x.s, [[x.before[robin[k].p] !== x.s ? x.before[robin[k].p] : null, '空く日がいちばん早い人が、その日に始めます。']]),
        num(x.next, [[x.next - 1, `次に空く日は「始める日 ＋ 日数」です（${x.s} ＋ ${d}）。`]]),
      ],
      why,
    };
  });
  return {
    kind: '仕事の割り当て',
    prompt: '手順のとおりに6つの仕事を割り当てて、担当・始める日・次に空く日を書こう。1行目は見本。',
    method: '割り当てるたびに、3人の「空く日」を見くらべて、いちばん早い人を選びます。同じ日なら、決めた順番（A → B → C）で先の人です。選んだ人の空く日だけが「始める日 ＋ 日数」に変わります。',
    blocks: [
      {
        t: 'fig',
        html: procHtml('手順', [
          'はじめは、A・B・C の3人とも空く日は 1 日目',
          '仕事は 1 から順に、空く日がいちばん早い人に割り当てる。同じ日の人が2人以上いれば、A → B → C の順で先の人にする',
          '割り当てられた人は、自分の空く日にその仕事を始める',
          'その人の空く日は「始める日 ＋ 日数」になる',
        ]),
      },
      { t: 'fig', html: rowTable('仕事にかかる日数', ['仕事', ...days.map((_, i) => i + 1)], [['日数', ...days]]) },
      { t: 'table', head: '仕事', cols: ['担当', '始める日', '次に空く日'], rows },
    ],
    data: { kind: 'assign', days },
  };
}

// ===== 4. 待ち行列（問題文で決めた手順） =====
function queueRun(arrive: number[], need: number[]) {
  let end = -Infinity;
  return arrive.map((a, k) => {
    const prevEnd = end;
    const s = Math.max(a, end);
    end = s + need[k];
    return { a, s, e: end, w: s - a, prevEnd };
  });
}
function queue(r: Rng): Problem {
  let arrive: number[] = [];
  let need: number[] = [];
  let ok: ReturnType<typeof queueRun> = [];
  for (;;) {
    arrive = [];
    need = [];
    let t = r.int(0, 3);
    for (let k = 0; k < 5; k++) {
      arrive.push(t);
      need.push(r.int(3, 8));
      t += r.int(1, 7);
    }
    ok = queueRun(arrive, need);
    const waits = ok.slice(1).map((x) => x.w);
    // 待つ人が2人以上、待たない人も1人以上（1人目のほか）
    if (waits.filter((w) => w > 0).length >= 2 && waits.some((w) => w === 0)) break;
  }
  const rows: TableBlock['rows'] = ok.map((x, k) => {
    const why =
      (k === 0 || x.a >= x.prevEnd ? `来た ${x.a} 分に窓口が空いているので、すぐ始める` : `来たのは ${x.a} 分だが、前の人が終わるのは ${x.prevEnd} 分なので、${x.prevEnd} 分に始める`) +
      `。終わる ${x.s} ＋ ${need[k]} ＝ ${x.e}。待ち時間 ${x.s} − ${x.a} ＝ ${x.w}`;
    if (k === 0) return { label: `${k + 1}人目`, cells: [given(x.s), given(x.e), given(x.w)], why: `${why}（見本）` };
    const busy = x.prevEnd > x.a;
    return {
      label: `${k + 1}人目`,
      cells: [
        num(x.s, [
          [busy ? x.a : null, `前の人が終わる ${x.prevEnd} 分までは始められません。`],
          [!busy ? x.prevEnd : null, '窓口が空いていれば、来たときにすぐ始めます。'],
        ]),
        num(x.e, [[busy ? x.a + need[k] : null, `前の人が終わる ${x.prevEnd} 分までは始められないので、終わる時刻もおそくなります。`]]),
        num(x.w, [
          [x.e - x.a, '待ち時間は、来てから始めるまでの時間です（始める時刻 − 来た時刻）。'],
        ]),
      ],
      why,
    };
  });
  return {
    kind: '待ち行列',
    prompt: '手順のとおりに窓口の順番を進めて、始める時刻・終わる時刻・待ち時間を書こう（時刻は、開いてから何分か）。1行目は見本。',
    method: '始める時刻は「来た時刻」と「前の人が終わる時刻」のおそいほうです。前の人が終わっていなければ、その分だけ待ちます。',
    blocks: [
      {
        t: 'fig',
        html: procHtml('手順', ['窓口は1つ。来た順に1人ずつ対応する', '前の人が終わっていれば、来た時刻にすぐ始める。終わっていなければ、前の人が終わる時刻に始める', '終わる時刻 ＝ 始める時刻 ＋ かかる時間', '待ち時間 ＝ 始める時刻 − 来た時刻']),
      },
      { t: 'fig', html: rowTable('来た時刻と、かかる時間（分）', ['', ...arrive.map((_, i) => `${i + 1}人目`)], [['来た時刻', ...arrive], ['かかる時間', ...need]]) },
      { t: 'table', head: '', cols: ['始める時刻', '終わる時刻', '待ち時間'], rows },
    ],
    data: { kind: 'queue', arrive, need },
  };
}

// ===== 5. 比べる回数 =====
/** 二分探索で、いちばん多い場合に比べる回数（のこりの数を「÷ 2 の商」にしていき、0 になるまで） */
export function binaryWorst(n: number) {
  let c = 0;
  while (n > 0) {
    n = Math.floor(n / 2);
    c++;
  }
  return c;
}
const halves = (n: number) => {
  const s = [n];
  while (n > 0) s.push((n = Math.floor(n / 2)));
  return s;
};
function counts(r: Rng): Problem {
  const a = r.int(4, 7);
  const ns = [a, a * 2, a * 4, a * 8];
  const rows: TableBlock['rows'] = ns.map((n, k) => {
    const lin = n;
    const bin = binaryWorst(n);
    const bub = (n * (n - 1)) / 2;
    const why = `線形 ${n} 回／二分 ${halves(n).join(' → ')} で ${bin} 回／バブル ${n - 1} ＋ ${n - 2} ＋ … ＋ 1 ＝ ${n} × ${n - 1} ÷ 2 ＝ ${bub} 回`;
    if (k === 0) return { label: String(n), cells: [given(lin), given(bin), given(bub)], why: `${why}（見本）` };
    return {
      label: String(n),
      cells: [
        num(lin, [[n - 1, `見つからないときは、${n} 個全部と比べます。`]]),
        num(bin, [
          [Math.floor(Math.log2(n)) !== bin ? Math.floor(Math.log2(n)) : null, '1回比べるごとに、のこりは「÷ 2 の商」個以下になります。のこりが 0 個になるまでの回数を数えます。'],
          [bin - 1, '1回比べるごとに、のこりは「÷ 2 の商」個以下になります。のこりが 0 個になるまでの回数を数えます。'],
          [n / 2, '二分探索は、半分ずつ比べるのではなく、1回ごとに探す範囲を半分にします。'],
        ]),
        num(bub, [
          [n * n, `1回目は ${n - 1} 回、2回目は ${n - 2} 回、… と比べる回数が減っていきます。合計は n × (n − 1) ÷ 2 です。`],
          [n * (n - 1), '1回目は n − 1 回、2回目は n − 2 回、… の合計は、n × (n − 1) を 2 でわった数です。'],
          [(n - 1) * (n - 1), `1回目は ${n - 1} 回、2回目は ${n - 2} 回、… と、比べる回数は1回ずつ減っていきます。`],
        ]),
      ],
      why,
    };
  });
  return {
    kind: '比べる回数',
    prompt: 'データの数を2倍にしていくと、比べる回数（いちばん多い場合）がどう変わるかを表に書こう。1行目は見本。',
    method: '線形探索はデータの数と同じだけ、二分探索はデータの数が2倍になっても1回しか増えません。バブルソートは n × (n − 1) ÷ 2 回で、データの数が2倍になるとおよそ4倍になります。',
    blocks: [
      {
        t: 'fig',
        html: procHtml('比べる回数の数え方（いちばん多い場合）', [
          '線形探索：見つからないとき。全部と比べる',
          '二分探索：1回比べると、探す範囲はのこりの「÷ 2 の商」個以下になる。範囲が 0 個になるまで比べる',
          'バブルソート：1回目は n − 1 回、2回目は n − 2 回、…、最後は 1 回比べる（途中で終わらない）',
        ]),
      },
      { t: 'table', head: 'データの数', cols: ['線形探索', '二分探索', 'バブルソート'], rows },
    ],
    data: { kind: 'counts', ns },
  };
}

// 段ごとの種類（patterns.ts の kinds と同じ順）
const LEVELS: ((r: Rng) => Problem)[][] = [[linear, change], [binary], [bubble, selection], [assign, queue], [counts]];

export const ALGO_LEVELS = LEVELS.length;
/** level は 0 から。which：2種類ある段で、0 か 1（確認用。ふつうは乱数で決める） */
export function makeAlgo(level: number, r: Rng, which?: number): Problem {
  const ms = LEVELS[level];
  const w = ms.length > 1 ? (which ?? r.int(0, ms.length - 1)) : 0;
  return ms[w](r);
}
export const makeAlgoSeeded = (level: number, seed: number, which?: number) => makeAlgo(level, makeRng(seed), which);
