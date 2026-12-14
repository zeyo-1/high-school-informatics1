// パターン「図をつなげて読む」：同じデータのヒストグラム・箱ひげ図・散布図を結びつけて読む。
// データは解くたびに作り、図の値（四分位数・相関係数・回帰直線）はすべてそのデータから計算する（src/lib/quizfig.ts と同じ求め方）。
import { makeRng, type Cell, type Problem, type Rng, type Trap } from './types.ts';
import { fiveNumbers, regression } from '../../lib/quizfig.ts';
import { boxes, histogram, scatter } from './draw.ts';

const cell = (ans: string | number, o: { given?: boolean; traps?: Trap[]; options?: string[] } = {}): Cell => {
  const a = String(ans);
  const traps = (o.traps ?? []).filter((t, i, all) => t.v !== a && all.findIndex((x) => x.v === t.v) === i);
  return { ans: a, ...(o.given ? { given: true } : {}), ...(traps.length ? { traps } : {}), ...(o.options ? { options: o.options } : {}) };
};
const shuffle = <T>(r: Rng, xs: T[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const cumsum = (xs: number[]) => xs.reduce<number[]>((out, x) => [...out, (out.at(-1) ?? 0) + x], []);
/** 0 から 1 の乱数と、標準正規分布の乱数 */
const rand = (r: Rng) => r.int(0, 999999) / 1e6;
const normal = (r: Rng) => Math.sqrt(-2 * Math.log(1 - rand(r) * 0.999999)) * Math.cos(2 * Math.PI * rand(r));
/** 度数：山がひとつの形で、合計 n */
function hump(r: Rng, k: number, n: number) {
  const peak = r.int(0, k - 1);
  const w = Array.from({ length: k }, (_, i) => Math.max(0.15, 1 - Math.abs(i - peak) * r.pick([0.25, 0.35, 0.45])) * (0.7 + rand(r) * 0.6));
  const sum = w.reduce((a, b) => a + b, 0);
  const c = w.map((x) => Math.floor((x / sum) * n));
  while (c.reduce((a, b) => a + b, 0) < n) c[r.int(0, k - 1)]++;
  return c;
}
const firstAtLeast = (cum: number[], pos: number) => cum.findIndex((c) => c >= pos);
const sig = (v: number) => (v < 0 ? `−${Math.abs(v)}` : String(v));
const r2 = (v: number) => Math.round(v * 100) / 100;

const LEVELS: ((r: Rng) => Problem)[] = [
  // 1. ヒストグラムと中央値（累積度数）
  (r) => {
    const C = r.pick([
      { name: '通学時間（分）', what: '通学時間', w: 10 },
      { name: 'スマートフォンの利用時間（分）', what: 'スマートフォンの利用時間', w: 30 },
    ]);
    const k = 6;
    const n = 21;
    const want = r.int(0, 2) > 0; // 3回に2回は、最頻値の階級と中央値の階級をちがうものにする
    let counts: number[];
    let med: number;
    let mode: number;
    for (;;) {
      counts = hump(r, k, n);
      const cum = cumsum(counts);
      med = firstAtLeast(cum, 11);
      const mx = Math.max(...counts);
      mode = counts.indexOf(mx);
      if (counts.filter((c) => c === mx).length > 1 || counts.filter((c) => c > 0).length < 4) continue;
      if (want ? mode !== med : true) break;
    }
    const cum = cumsum(counts);
    const edges = Array.from({ length: k + 1 }, (_, i) => i * C.w);
    const lab = (i: number) => `${edges[i]}〜${edges[i + 1]}`;
    const labels = counts.map((_, i) => lab(i));
    return {
      kind: 'ヒストグラムと中央値',
      data: { counts, w: C.w },
      prompt: `${n}人の${C.what}のヒストグラムです。累積度数を書いて、中央値が入る階級を求めよう（階級は「以上〜未満」）。`,
      method: 'データを小さい順に並べたときの真ん中の値が、中央値です。小さい階級から度数を足していき（累積度数）、真ん中の番目を初めてこえる階級を探します。いちばん高い棒（最頻値の階級）とは、同じとはかぎりません。',
      blocks: [
        { t: 'fig', html: histogram({ name: C.name, edges, counts }), after: histogram({ name: C.name, edges, counts, hi: [med], hiText: '中央値（11番目）の階級' }) },
        {
          t: 'table',
          head: '階級',
          cols: ['度数', '累積度数'],
          rows: counts.map((c, i) => ({
            label: lab(i),
            cells: [cell(c, { given: true }), cell(cum[i], { given: i === 0, traps: [{ v: String(c), msg: '累積度数は、いちばん小さい階級から、その階級までの度数を足した数です。' }] })],
            why: i === 0 ? `最初の階級は、度数がそのまま累積度数（${c}）` : `${cum[i - 1]} + ${c} = ${cum[i]}`,
          })),
        },
        {
          t: 'steps',
          steps: [
            {
              label: '中央値は、小さいほうから何番目？',
              expr: '',
              cell: cell(11, { traps: ['10', '10.5', '12'].map((v) => ({ v, msg: '21人の真ん中は、前に10人・後ろに10人いる11番目です（(21 + 1) ÷ 2 = 11）。' })) }),
              unit: '番目',
              why: '21人なら (21 + 1) ÷ 2 = 11番目',
            },
            {
              label: '中央値が入る階級',
              expr: '',
              cell: cell(lab(med), { options: labels, traps: [{ v: lab(mode), msg: 'いちばん高い棒（最頻値の階級）と、中央値の階級は同じとはかぎりません。累積度数が初めて 11 以上になる階級です。' }] }),
              why: `累積度数が初めて 11 以上になるのは ${lab(med)}（${med ? `${cum[med - 1]}人まで → ` : ''}${cum[med]}人）`,
            },
          ],
        },
      ],
    };
  },
  // 2. ヒストグラムと箱ひげ図（四分位数の階級から、合う箱ひげ図を選ぶ）
  (r) => {
    const k = 5;
    const w = 20;
    const n = 20;
    let counts: number[];
    let cum: number[];
    for (;;) {
      counts = hump(r, k, n);
      cum = cumsum(counts);
      // 5・6番目、10・11番目、15・16番目が、それぞれ同じ階級に入るように（境目が 5・10・15 にこない）
      if ([5, 10, 15].some((p) => cum.includes(p))) continue;
      const c = [6, 11, 16].map((p) => firstAtLeast(cum, p));
      if (c[0] === c[2] || counts.filter((x) => x > 0).length < 4) continue;
      break;
    }
    const values = counts.flatMap((c, i) => Array.from({ length: c }, () => i * w + r.int(1, w - 2))).sort((a, b) => a - b);
    const f = fiveNumbers(values);
    const edges = Array.from({ length: k + 1 }, (_, i) => i * w);
    const lab = (i: number) => `${edges[i]}〜${edges[i + 1]}`;
    const labels = counts.map((_, i) => lab(i));
    const cls = (v: number) => Math.min(k - 1, Math.floor(v / w));
    const right = [cls(f.q1), cls(f.med), cls(f.q3)];
    const mode = counts.indexOf(Math.max(...counts));
    // まちがいの箱ひげ図：四分位数の階級を1つだけ、となりの階級にずらす
    const lo = cls(f.min);
    const hi = cls(f.max);
    const cands: { tuple: number[]; which: number }[] = [];
    for (let j = 0; j < 3; j++)
      for (const d of [-1, 1]) {
        const t = [...right];
        t[j] += d;
        if (t[0] < lo || t[2] > hi || t[0] > t[1] || t[1] > t[2]) continue;
        cands.push({ tuple: t, which: j });
      }
    if (cands.length < 2) return LEVELS[1](r); // まちがいの箱ひげ図が2つ作れないときは、作りなおす
    const wrongs = shuffle(r, cands).filter((c, i, a) => a.findIndex((x) => x.which === c.which) === i).slice(0, 2);
    while (wrongs.length < 2) wrongs.push(shuffle(r, cands).find((c) => !wrongs.includes(c))!);
    const fakeFive = (t: number[]) => {
      // その階級の中の値にする（同じ階級なら、順番が入れかわらないように）
      const v = t.map((c) => c * w + 4 + r.int(0, w - 8));
      v.sort((a, b) => a - b);
      return { min: Math.min(f.min, v[0]), q1: v[0], med: v[1], q3: v[2], max: Math.max(f.max, v[2]) };
    };
    const NAMES = ['第1四分位数', '中央値', '第3四分位数'];
    const rows = shuffle(r, [{ s: f, ok: true, which: -1 }, ...wrongs.map((x) => ({ s: fakeFive(x.tuple), ok: false, which: x.which }))]).map((x, i) => ({ ...x, name: 'ABC'[i] }));
    const ans = rows.find((x) => x.ok)!.name;
    const pos = (p: number) => `${p}・${p + 1}番目`;
    const cumText = `度数を小さい階級から足すと ${cum.join('、')} 人なので`;
    const swapMsg = '第1四分位数は小さいほう（5・6番目）、第3四分位数は大きいほう（15・16番目）です。';
    const modeMsg = 'いちばん高い棒（最頻値の階級）と、中央値の階級は同じとはかぎりません。10・11番目が入る階級です。';
    return {
      kind: 'ヒストグラムと箱ひげ図',
      data: { values, rows: rows.map((x) => ({ name: x.name, ok: x.ok, s: x.s })) },
      prompt: '20人のテストの点数です。ヒストグラムから四分位数が入る階級を調べて、合う箱ひげ図を選ぼう（階級は「以上〜未満」）。',
      method: '20人なら、第1四分位数は小さいほうから5番目と6番目、中央値は10番目と11番目、第3四分位数は15番目と16番目の平均です。度数を小さい階級から足していき、その番目がどの階級に入るかを調べます。そのあと、箱の左はし・中の線・右はしが、その階級にある箱ひげ図を選びます。',
      blocks: [
        { t: 'fig', html: histogram({ name: '点数（点）', edges, counts }) },
        {
          t: 'fig',
          html: boxes({ axis: { name: '点数（点）', min: 0, max: 100, step: 20 }, rows: rows.map((x) => ({ name: x.name, s: x.s })) }),
          after: boxes({ axis: { name: '点数（点）', min: 0, max: 100, step: 20 }, rows: rows.map((x) => ({ name: x.name, s: x.s })), hi: rows.findIndex((x) => x.ok) }),
        },
        {
          t: 'steps',
          steps: [
            { label: '第1四分位数が入る階級', expr: '', cell: cell(lab(right[0]), { options: labels, traps: [{ v: lab(right[2]), msg: swapMsg }] }), why: `${pos(5)}の平均。${cumText}、${lab(right[0])}` },
            { label: '中央値が入る階級', expr: '', cell: cell(lab(right[1]), { options: labels, traps: [{ v: lab(mode), msg: modeMsg }] }), why: `${pos(10)}の平均。${cumText}、${lab(right[1])}` },
            { label: '第3四分位数が入る階級', expr: '', cell: cell(lab(right[2]), { options: labels, traps: [{ v: lab(right[0]), msg: swapMsg }] }), why: `${pos(15)}の平均。${cumText}、${lab(right[2])}` },
            {
              label: 'このヒストグラムに合う箱ひげ図',
              expr: '',
              cell: cell(ans, {
                options: ['A', 'B', 'C'],
                traps: rows.filter((x) => !x.ok).map((x) => ({ v: x.name, msg: `${x.name} は、${NAMES[x.which]}（箱の${['左はし', '中の線', '右はし'][x.which]}）が ${lab(cls([x.s.q1, x.s.med, x.s.q3][x.which]))} の階級にあります。` })),
              }),
              why: `箱の左はしが ${lab(right[0])}、中の線が ${lab(right[1])}、右はしが ${lab(right[2])} にあるのは ${ans}`,
            },
          ],
        },
      ],
    };
  },
  // 3. 箱ひげ図と散布図（第3四分位数を散布図に移して数える）
  (r) => {
    const n = 20;
    const Q3 = r.pick([60, 80]);
    const d = r.int(4, 8);
    let xs: number[];
    let ys: number[];
    let Y: number;
    for (;;) {
      const big = new Set<number>();
      while (big.size < 4) big.add(r.int(Q3 + d + 1, 118));
      const small = new Set<number>();
      while (small.size < 14) small.add(r.int(2, Q3 - d - 1));
      xs = [...small, Q3 - d, Q3 + d, ...big];
      const f = fiveNumbers(xs);
      if (f.q3 !== Q3) continue;
      ys = xs.map((x) => Math.round(Math.min(97, Math.max(3, 25 + 0.5 * x + normal(r) * 12))));
      Y = r.pick([60, 80]);
      const upper = xs.map((x, i) => i).filter((i) => xs[i] > Q3);
      const cnt = upper.filter((i) => ys[i] >= Y).length;
      // 目印の値のすぐそばに点がない（読みとりで迷わない）、数える答えが 1〜4
      if (ys.some((y) => Math.abs(y - Y) <= 3) || cnt < 1 || cnt > 4) continue;
      break;
    }
    const order = shuffle(r, xs.map((_, i) => i));
    const pts = order.map((i) => [xs[i], ys[i]] as [number, number]);
    const f = fiveNumbers(xs);
    const upper = pts.map((_, i) => i).filter((i) => pts[i][0] > Q3);
    const hit = upper.filter((i) => pts[i][1] >= Y);
    const allY = pts.filter((p) => p[1] >= Y).length;
    const ax = { name: '勉強時間（分）', min: 0, max: 120, step: 20 };
    const ay = { name: '点数（点）', min: 0, max: 100, step: 20 };
    const readTraps: Trap[] = [
      { v: String(f.med), msg: '箱の中の線は中央値です。第3四分位数は箱の右はしです。' },
      { v: String(f.q1), msg: '箱の左はしは第1四分位数です。第3四分位数は箱の右はしです。' },
      { v: String(f.max), msg: 'ひげの右はしは最大値です。第3四分位数は箱の右はしです。' },
    ].filter((t) => Number.isInteger(Number(t.v)));
    return {
      kind: '散布図と箱ひげ図',
      data: { points: pts, Q3, Y },
      prompt: `20人の勉強時間と点数です。勉強時間の箱ひげ図と散布図をつなげて読もう。`,
      method: '箱ひげ図の箱の右はしが第3四分位数です。その値を散布図の横軸に移すと、そこより右にある点が「大きいほうの4分の1」（20人なら5人）です。そのうえで、縦軸の条件に合う点を数えます。',
      blocks: [
        { t: 'fig', html: boxes({ axis: ax, rows: [{ name: '勉強時間', s: f }] }), after: boxes({ axis: ax, rows: [{ name: '勉強時間', s: f }], marks: [{ v: Q3, text: `第3四分位数 ${Q3}` }] }) },
        {
          t: 'fig',
          html: scatter({ x: ax, y: ay, points: pts }),
          after: scatter({ x: ax, y: ay, points: pts, vline: { v: Q3, text: `第3四分位数 ${Q3}` }, hline: { v: Y, text: `${Y}点` }, region: { x0: Q3, y0: Y }, hi: hit }),
        },
        {
          t: 'steps',
          steps: [
            { label: '箱ひげ図から読んだ、勉強時間の第3四分位数', expr: '', cell: cell(Q3, { traps: readTraps }), unit: '分', why: `箱の右はしは ${Q3} 分` },
            {
              label: '勉強時間が第3四分位数より長い人数',
              expr: '',
              cell: cell(upper.length, { traps: [{ v: String(n - upper.length), msg: '第3四分位数より長いのは、大きいほうの4分の1です（20人なら5人）。散布図では、横軸が第3四分位数より右にある点です。' }] }),
              unit: '人',
              why: `散布図で、横軸が ${Q3} より右にある点は ${upper.length} 個（20人の4分の1）`,
            },
            {
              label: `そのうち、点数が ${Y} 点以上の人数`,
              expr: '',
              cell: cell(hit.length, { traps: [{ v: String(allY), msg: `数えるのは、勉強時間が第3四分位数より長い${upper.length}人の中だけです。` }] }),
              unit: '人',
              why: `横軸が ${Q3} より右で、縦軸が ${Y} 以上の点は ${hit.length} 個`,
            },
          ],
        },
      ],
    };
  },
  // 4. 散布図と相関係数（3つの散布図に、相関のようすと相関係数を合わせる）
  (r) => {
    const SET = shuffle(r, [0.9, 0.45, 0, -0.45, -0.9]); // 見た目で区別できるように、はなれた値にする
    // 正・負の両方が入るように選ぶ
    let targets = SET.slice(0, 3);
    if (!targets.some((t) => t > 0.3) || !targets.some((t) => t < -0.3)) targets = [SET.find((t) => t > 0.3)!, SET.find((t) => t < -0.3)!, SET.find((t) => Math.abs(t) < 0.3)!];
    const ax = { name: 'x', min: 0, max: 100, step: 20 };
    const plots = targets.map((rho) => {
      for (;;) {
        const xs = Array.from({ length: 25 }, () => r.int(8, 92));
        const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
        const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mx) ** 2, 0) / xs.length);
        const pts = xs.map((x) => [x, Math.round(Math.min(97, Math.max(3, 50 + 18 * (rho * ((x - mx) / sd) + Math.sqrt(1 - rho * rho) * normal(r)))))] as [number, number]);
        const reg = regression(pts);
        if (Math.abs(reg.r - rho) <= 0.04) return { pts, reg, rv: r2(reg.r) };
      }
    });
    const dirOf = (v: number) => (v >= 0.3 ? '右上がり（正の相関）' : v <= -0.3 ? '右下がり（負の相関）' : 'ほとんど相関がない');
    const DIRS = ['右上がり（正の相関）', '右下がり（負の相関）', 'ほとんど相関がない'];
    const rOpts = shuffle(r, plots.map((p) => sig(p.rv)));
    const shape = (v: number) => (Math.abs(v) >= 0.7 ? '点が直線のまわりに細くまとまっている' : Math.abs(v) >= 0.3 ? '帯の形に並んでいるが、ばらつきが大きい' : '点が全体に散らばっている');
    const draw = (line: boolean) =>
      `<div class="figs3">${plots.map((p, i) => scatter({ x: ax, y: { name: 'y', min: 0, max: 100, step: 20 }, points: p.pts, small: true, title: 'ABC'[i], ...(line ? { line: { a: p.reg.a, b: p.reg.b } } : {}) })).join('')}</div>`;
    return {
      kind: '散布図と相関係数',
      data: { plots: plots.map((p) => ({ points: p.pts, rv: p.rv })) },
      prompt: '3つの散布図 A・B・C の、相関のようすと相関係数を選ぼう。',
      method: '右上がりは正の相関（相関係数がプラス）、右下がりは負の相関（マイナス）です。点が直線のまわりに細くまとまっているほど、相関係数は 1 や −1 に近く、全体に散らばっているほど 0 に近くなります。',
      blocks: [
        { t: 'fig', html: draw(false), after: draw(true) },
        {
          t: 'table',
          head: '散布図',
          cols: ['相関のようす', '相関係数'],
          rows: plots.map((p, i) => ({
            label: 'ABC'[i],
            cells: [
              cell(dirOf(p.rv), {
                options: DIRS,
                traps: DIRS.filter((d) => d !== dirOf(p.rv)).map((d) => ({
                  v: d,
                  msg: d === 'ほとんど相関がない' ? '点が帯の形に並んでいるので、相関があります。右上がりか右下がりかを見ます。' : p.rv > -0.3 && p.rv < 0.3 ? '点が全体に散らばっていて、右上がりとも右下がりとも言えません。' : 'x が大きいほど y も大きいのが右上がり（正の相関）、x が大きいほど y が小さいのが右下がり（負の相関）です。',
                })),
              }),
              cell(sig(p.rv), {
                options: rOpts,
                traps: rOpts
                  .filter((o) => o !== sig(p.rv))
                  .map((o) => ({ v: o, msg: (o.startsWith('−') ? -1 : 1) * p.rv < 0 && Math.abs(p.rv) >= 0.3 ? '右上がりなら相関係数はプラス、右下がりならマイナスです。' : '点が直線のまわりに細くまとまっているほど、相関係数は 1 や −1 に近くなります。' })),
              }),
            ],
            why: `${p.rv >= 0.3 ? '右上がり（正の相関）で' : p.rv <= -0.3 ? '右下がり（負の相関）で' : '右上がりとも右下がりとも言えず'}、${shape(p.rv)}ので ${sig(p.rv)}`,
          })),
        },
      ],
    };
  },
  // 5. 回帰直線と予測（予測値と残差）
  (r) => {
    let pts: [number, number][];
    let A: number, B: number, P: number;
    for (;;) {
      const a = r.pick([3, 4, 5]);
      const b = r.pick([-20, 0, 20, 40]);
      const xPset = r.pick([20, 30]);
      const xs = new Set<number>([xPset]);
      while (xs.size < 15) xs.add(r.int(12, 34));
      const list = [...xs];
      pts = list.map((x) => [x, Math.round(a * x + b + normal(r) * 8)] as [number, number]);
      P = 0; // 最初の点（x が 20 か 30）を P にする。直線から少しはなす
      pts[P][1] = Math.round(a * xPset + b + r.pick([-1, 1]) * r.int(15, 25));
      const reg = regression(pts);
      A = Math.round(reg.a * 10) / 10;
      B = Math.round(reg.b);
      const predP = A * pts[P][0] + B;
      if (pts.some((p) => p[1] < 4 || p[1] > 196) || Math.abs(pts[P][1] - predP) < 10 || A <= 0) continue;
      break;
    }
    const order = shuffle(r, pts.map((_, i) => i));
    pts = order.map((i) => pts[i]);
    P = order.indexOf(0);
    const [xP, yP] = pts[P];
    const X0 = xP === 20 ? 30 : 20;
    const round1 = (v: number) => Math.round(v * 10) / 10;
    const pred0 = round1(A * X0 + B);
    const predP = round1(A * xP + B);
    const res = round1(yP - predP);
    const eq = `y = ${A}x ${B < 0 ? '−' : '+'} ${Math.abs(B)}`;
    const ax = { name: '最高気温（℃）', min: 10, max: 35, step: 5 };
    // 縦軸は、点がおさまる高さに合わせる
    const ay = { name: '売り上げ（個）', min: 0, max: Math.max(120, Math.ceil((Math.max(...pts.map((p) => p[1])) + 10) / 40) * 40), step: 40 };
    const opts = { x: ax, y: ay, points: pts, line: { a: A, b: B, text: eq }, tag: { i: P, text: 'P' } };
    const up = res > 0 ? '上' : '下';
    return {
      kind: '回帰直線と予測',
      data: { points: pts, A, B, P, X0 },
      prompt: '最高気温とアイスの売り上げの散布図と、回帰直線です。予測値と残差を求めよう。',
      method: '回帰直線の式 y = ax + b の x に値を入れると、予測値が求まります。残差は「実際の値 − 予測値」で、点と直線の縦のずれです。点が直線より上なら残差はプラス、下ならマイナスです。',
      facts: [
        { label: '回帰直線', value: eq },
        { label: '点 P', value: `${xP} ℃、${yP} 個` },
      ],
      blocks: [
        { t: 'fig', html: scatter(opts), after: scatter({ ...opts, resid: P, hi: [P] }) },
        {
          t: 'steps',
          steps: [
            {
              label: `最高気温が ${X0} ℃ の日の、売り上げの予測値`,
              expr: '',
              cell: cell(pred0, { traps: [{ v: String(round1(A * X0)), msg: `切片の ${B} も${B < 0 ? 'ひきます' : '足します'}（y = ax + b）。` }] }),
              unit: '個',
              why: `${A} × ${X0} ${B < 0 ? '−' : '+'} ${Math.abs(B)} = ${pred0}`,
            },
            {
              label: `点 P（${xP} ℃）の予測値`,
              expr: '',
              cell: cell(predP, { traps: [{ v: String(yP), msg: '予測値は、直線の式で求める値です。実際の売り上げ（点 P の縦の値）ではありません。' }] }),
              unit: '個',
              why: `${A} × ${xP} ${B < 0 ? '−' : '+'} ${Math.abs(B)} = ${predP}`,
            },
            {
              label: '点 P の残差（実際の値 − 予測値）',
              expr: '',
              cell: cell(res, { traps: [{ v: String(round1(-res)), msg: '残差は「実際の値 − 予測値」です。点が直線より上ならプラス、下ならマイナスになります。' }] }),
              unit: '個',
              why: `${yP} − ${predP} = ${sig(res)}`,
            },
            {
              label: '点 P は回帰直線より',
              expr: '',
              cell: cell(up, { options: ['上', '下'], traps: [{ v: up === '上' ? '下' : '上', msg: `残差が${res > 0 ? 'プラス' : 'マイナス'}なので、点は直線より${up}にあります。` }] }),
              why: `残差 ${sig(res)} が${res > 0 ? 'プラス' : 'マイナス'}なので${up}`,
            },
          ],
        },
      ],
    };
  },
];

export const makeCharts = (level: number, r: Rng): Problem => LEVELS[level](r);
export const makeChartsSeeded = (level: number, seed: number) => makeCharts(level, makeRng(seed));
