// パターン「言える・言えないを分ける」：データや図から「必ず言えること」と「このデータだけでは言えないこと」を見分ける。
// データは解くたびに作り、文ごとの「言える・言えない」は、そのデータから計算して決める。
// 確認用に、文の種類（id）と、もとのデータを data に入れておく（/home/claude/scripts/check_claims.py で計算しなおす）。
import { makeRng, type Problem, type Rng, type TableBlock } from './types.ts';
import { fiveNumbers, regression } from '../../lib/quizfig.ts';
import { boxes, scatter } from './draw.ts';

const YES = '言える';
const NO = '言えない';
const MARK = '①②③④';
/** 文：yes は「言える」か。why は答え合わせのあとに出す理由。miss は逆を選んだときの一言 */
type St = { id: string; text: string; yes: boolean; why: string; miss: string; args?: Record<string, unknown> };

const esc = (s: string | number) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const shuffle = <T>(r: Rng, xs: T[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
/** 4つ選ぶ。「言える」「言えない」の両方が入るように */
function pick4(r: Rng, pool: St[]): St[] {
  for (let k = 0; k < 50; k++) {
    const s = shuffle(r, pool).slice(0, 4);
    if (s.some((x) => x.yes) && s.some((x) => !x.yes)) return s;
  }
  throw new Error('文を選べません');
}
const claimsTable = (sts: St[]): TableBlock => ({
  t: 'table',
  head: '文',
  cols: ['判断'],
  cls: 'claims',
  rows: sts.map((s, i) => ({
    label: `${MARK[i]} ${s.text}`,
    name: MARK[i],
    cells: [{ ans: s.yes ? YES : NO, options: [YES, NO], traps: [{ v: s.yes ? NO : YES, msg: s.miss }] }],
    why: s.why,
  })),
});
const htmlTable = (title: string, head: string[], rows: (string | number)[][]) =>
  `<figure class="fig"><p class="fig-title">${esc(title)}</p><div class="fig-scroll"><table class="fig-table"><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((v, i) => (i === 0 ? `<th scope="row">${esc(v)}</th>` : `<td class="n">${esc(v)}</td>`)).join('')}</tr>`)
    .join('')}</tbody></table></div></figure>`;
/** 20人の5数要約から考えられる、合計のいちばん小さい値と大きい値（四分位数は前半・後半の中央値） */
export const sumBounds = (f: { min: number; q1: number; med: number; q3: number; max: number }) => ({
  lo: 4 * f.min + 5 * f.q1 + 5 * f.med + 5 * f.q3 + f.max,
  hi: f.min + 5 * f.q1 + 5 * f.med + 5 * f.q3 + 4 * f.max,
});
/** 名前つきの値の並び（せまい画面では折り返す） */
const valList = (title: string, names: string, v: number[]) =>
  `<figure class="fig"><p class="fig-title">${esc(title)}</p><ul class="vals">${v.map((x, i) => `<li><span class="vn">${esc(names[i])}</span><span class="vv">${x}</span></li>`).join('')}</ul></figure>`;
const PROMPT = '図や表から、①〜④の文が「言える」か「言えない」かを選ぼう。「言える」は、このデータから必ずそうだと言えるときだけ。';
const pct = (a: number, n: number) => Math.round((100 * a) / n);

const LEVELS: ((r: Rng) => Problem)[] = [
  // 1. 割合と人数
  (r) => {
    const T = r.pick([
      { what: '1日に3時間以上スマートフォンを使う', short: '3時間以上使う人' },
      { what: '朝ごはんを毎日食べる', short: '毎日食べる人' },
      { what: '週に1冊以上本を読む', short: '週に1冊以上読む人' },
    ]);
    const g1 = r.pick(['1年2組', '1年4組', '2年1組']);
    const g2 = r.pick(['3年全体', '2年全体']);
    let n1 = 0, n2 = 0, a1 = 0, a2 = 0;
    for (;;) {
      n1 = r.int(30, 40);
      n2 = r.int(12, 20) * 10;
      a1 = Math.round(n1 * r.int(20, 75) / 100);
      a2 = Math.round(n2 * r.int(20, 75) / 100);
      const p1 = (100 * a1) / n1, p2 = (100 * a2) / n2;
      const all = pct(a1 + a2, n1 + n2), avg = Math.round((p1 + p2) / 2);
      // 割合の差がはっきりしていて、合わせた割合と割合の平均がちがう。人数は2年全体のほうが多くなりやすい
      if (Math.abs(p1 - p2) >= 5 && Math.abs(all - avg) >= 3 && a1 !== a2 && Math.abs(2 * a1 - n1) >= 2) break;
    }
    const all = pct(a1 + a2, n1 + n2);
    const avg = Math.round(((100 * a1) / n1 + (100 * a2) / n2) / 2);
    const useAll = r.int(0, 1) === 0;
    const x = useAll ? all : avg;
    // 人数の文は「割合が大きいほう」、割合の文は「人数が多いほう」について言う（人数と割合の取りちがえ）
    const gr = a1 / n1 > a2 / n2 ? g1 : g2;
    const gc = a1 > a2 ? g1 : g2;
    const cr = gr === g1 ? a1 : a2, co = gr === g1 ? a2 : a1;
    const pool: St[] = [
      {
        id: 'count',
        text: `${T.short}の人数は、${gr}のほうが多い`,
        yes: cr > co,
        why: `${T.short}は ${g1} が ${a1}人、${g2} が ${a2}人`,
        miss: cr > co ? `人数そのものを比べます。${gr} は ${cr}人で、もう一方の ${co}人より多いので言えます。` : `${gr} は割合は大きいですが、人数そのものは ${cr}人で、もう一方の ${co}人より少ないので言えません。`,
        args: { g: gr === g1 ? 1 : 2 },
      },
      {
        id: 'ratio',
        text: `${T.short}の割合は、${gc}のほうが大きい`,
        yes: gc === g1 ? a1 / n1 > a2 / n2 : a2 / n2 > a1 / n1,
        args: { g: gc === g1 ? 1 : 2 },
        why: `割合は ${g1} が ${a1} ÷ ${n1} ≒ ${pct(a1, n1)}%、${g2} が ${a2} ÷ ${n2} ≒ ${pct(a2, n2)}%`,
        miss: '割合は、人数をそれぞれの回答した人数で割ってから比べます。回答した人数がちがうので、人数の大小と割合の大小は同じになるとはかぎりません。',
      },
      {
        id: 'all',
        text: `2つを合わせると、${T.short}の割合はおよそ ${x}% である`,
        yes: x === all,
        why: `合わせた割合は (${a1} + ${a2}) ÷ (${n1} + ${n2}) ≒ ${all}%。2つの割合の平均は ${avg}%`,
        miss: x === all ? `人数を合わせてから割ると (${a1} + ${a2}) ÷ (${n1} + ${n2}) ≒ ${all}% なので、言えます。` : `${x}% は2つの割合の平均です。回答した人数がちがうので、人数を合わせてから割ります（${all}%）。`,
        args: { x },
      },
      {
        id: 'class',
        text: `${g2}のどのクラスでも、${T.short}の割合は${g1}より${a2 / n2 > a1 / n1 ? '大きい' : '小さい'}`,
        yes: false,
        why: `表は${g2}をまとめた人数だけで、クラスごとの人数は分からない`,
        miss: `${g2}をまとめた割合がそうでも、クラスごとに見ると逆のクラスがあるかもしれません。クラスごとの人数は表にないので、言えません。`,
      },
      {
        id: 'half',
        text: `${g1}では、回答した人の半数以上が${T.short}である`,
        yes: 2 * a1 >= n1,
        why: `${g1} は ${n1}人中 ${a1}人（半数は ${n1 / 2}人）`,
        miss: `${n1}人の半数は ${n1 / 2}人です。${a1}人と比べます。`,
      },
    ];
    const sts = pick4(r, pool);
    return {
      kind: '割合と人数',
      prompt: PROMPT,
      method: '人数をくらべるのか、割合をくらべるのかを分けます。回答した人数がちがう集団の割合は、それぞれ割ってから比べ、合わせた割合は人数を足してから割ります。数を数えただけのデータからは、まとめる前の内訳（クラスごとなど）は分かりません。',
      blocks: [{ t: 'fig', html: htmlTable(`「${T.what}」と答えた人の数`, ['', '回答した人数', T.short], [[g1, n1, a1], [g2, n2, a2]]) }, claimsTable(sts)],
      data: { kind: 'ratio', n1, n2, a1, a2, sts: sts.map((s) => ({ id: s.id, yes: s.yes, args: s.args ?? {} })) },
    };
  },
  // 2. 平均値と中央値
  (r) => {
    const T = r.pick([
      { what: '1週間の読書時間（分）', name: '読書時間' },
      { what: '1か月に使ったおこづかい（百円）', name: '使った金額' },
      { what: '1日の歩数（百歩）', name: '歩数' },
    ]);
    const n = 9;
    const high = r.int(0, 2) > 0;
    let v: number[] = [];
    for (;;) {
      // ふだんの値8人と、とても大きい（小さい）値1人（外れ値）
      v = Array.from({ length: n - 1 }, () => (high ? r.int(10, 40) : r.int(40, 70)));
      v.push(high ? r.int(90, 150) : r.int(0, 6));
      v = shuffle(r, v);
      const s = [...v].sort((a, b) => a - b);
      const med = s[4];
      const mean = v.reduce((a, b) => a + b, 0) / n;
      const counts = new Map<number, number>();
      for (const x of v) counts.set(x, (counts.get(x) ?? 0) + 1);
      const mx = Math.max(...counts.values());
      // 最頻値が1つにきまり（2人以上）、平均値は整数でなく中央値とはっきりちがう
      if (mx >= 2 && [...counts.values()].filter((c) => c === mx).length === 1 && Math.abs(mean - med) >= 3 && !Number.isInteger(mean)) break;
    }
    const s = [...v].sort((a, b) => a - b);
    const med = s[4];
    const sum = v.reduce((a, b) => a + b, 0);
    const mean = sum / n;
    const above = v.filter((x) => x > mean).length;
    const counts = new Map<number, number>();
    for (const x of v) counts.set(x, (counts.get(x) ?? 0) + 1);
    const mx = Math.max(...counts.values());
    const mode = [...counts.entries()].find(([, c]) => c === mx)![0];
    const k = r.pick([med, s[5]]); // 「k 以上の人が半数以上」：中央値なら言える、ひとつ上の値なら言えない（同じ値がなければ）
    const halfYes = v.filter((x) => x >= k).length >= 5;
    const medClaim = r.pick([med, Math.round(mean)]);
    const m1 = Math.round(mean * 10) / 10;
    const label = 'ABCDEFGHI';
    const pool: St[] = [
      {
        id: 'median',
        text: `中央値は ${medClaim} である`,
        yes: medClaim === med,
        why: `小さい順に並べると ${s.join('・')}。5番目の ${med} が中央値`,
        miss: medClaim === med ? `9人を小さい順に並べた5番目は ${med} なので、言えます。` : `${medClaim} は平均値（${m1}）に近い値です。中央値は、小さい順に並べた5番目の ${med} です。`,
        args: { c: medClaim },
      },
      {
        id: 'meanVsMedian',
        text: '平均値は中央値より大きい',
        yes: mean > med,
        why: `平均値は ${sum} ÷ 9 ≒ ${m1}、中央値は ${med}`,
        miss: `平均値（${m1}）と中央値（${med}）を計算して比べます。とても大きい値や小さい値が1つあると、平均値はそれに引っぱられます。`,
      },
      {
        id: 'aboveMean',
        text: '平均値より大きい値の人が、半数以上いる',
        yes: above >= 5,
        why: `平均値 ${m1} より大きいのは ${above}人（9人の半数以上は5人以上）`,
        miss: `平均値は、とても大きい値や小さい値に引っぱられるので、平均値より大きい人が半数とはかぎりません。平均値 ${m1} より大きいのは ${above}人です。`,
      },
      {
        id: 'half',
        text: `${T.name}が ${k} 以上の人は、半数以上いる`,
        yes: halfYes,
        why: `${k} 以上は ${v.filter((x) => x >= k).length}人（9人の半数以上は5人以上）`,
        miss: `${k} 以上の人を数えます。中央値（${med}）以上なら、必ず5人以上います。`,
        args: { k },
      },
      {
        id: 'mode',
        text: `最も多くの人が同じだった値は ${mode} である`,
        yes: true,
        why: `${mode} が ${mx}人で、いちばん多い（最頻値）`,
        miss: `同じ値の人を数えると、${mode} が ${mx}人でいちばん多いので、言えます。`,
      },
    ];
    const sts = pick4(r, pool);
    return {
      kind: '平均値と中央値',
      prompt: PROMPT,
      method: '中央値は小さい順に並べた真ん中の値で、半数がそれ以上・半数がそれ以下です。平均値は、とても大きい値や小さい値（外れ値）に引っぱられるので、平均値より大きい人が半数とはかぎりません。',
      blocks: [{ t: 'fig', html: valList(`9人（A〜I）の${T.what}`, label, v) }, claimsTable(sts)],
      data: { kind: 'center', v, sts: sts.map((s) => ({ id: s.id, yes: s.yes, args: s.args ?? {} })) },
    };
  },
  // 3. 箱ひげ図から言えること
  (r) => {
    const T = r.pick([
      { what: '通学時間（分）', short: '通学時間', A: '電車', B: '自転車', max: 80, step: 10 },
      { what: '数学の小テストの点数', short: '点数', A: '1組', B: '2組', max: 100, step: 10 },
      { what: '1日の勉強時間（分）', short: '勉強時間', A: '運動部', B: '文化部', max: 160, step: 20 },
    ]);
    const n = 20;
    let A: number[] = [], B: number[] = [];
    for (;;) {
      const gen = (c: number, w: number) =>
        Array.from({ length: n }, () => Math.max(0, Math.min(T.max, Math.round(c + (r.int(0, 1000) / 1000 - 0.5) * w + (r.int(0, 1000) / 1000 - 0.5) * w))));
      const ca = r.int(Math.round(T.max * 0.35), Math.round(T.max * 0.65));
      const cb = r.int(Math.round(T.max * 0.35), Math.round(T.max * 0.65));
      A = gen(ca, T.max * r.pick([0.4, 0.6, 0.8]));
      B = gen(cb, T.max * r.pick([0.4, 0.6, 0.8]));
      const a = fiveNumbers(A), b = fiveNumbers(B);
      // 範囲が重なる（平均値の大小が図から決まらない）。中央値・範囲・四分位数がはっきりちがう
      if (a.min > b.max || b.min > a.max) continue;
      // 5数から平均値の大小が決まってしまうときは使わない（「平均値は〜のほうが大きい」が言えてしまう）
      const ba = sumBounds(a), bb = sumBounds(b);
      if (ba.lo > bb.hi || bb.lo > ba.hi) continue;
      if (a.med === b.med || a.max - a.min === b.max - b.min || a.med === b.q3) continue;
      break;
    }
    const a = fiveNumbers(A), b = fiveNumbers(B);
    const QS = [
      { k: 'q1', name: '第1四分位数', v: b.q1 },
      { k: 'med', name: '中央値', v: b.med },
      { k: 'q3', name: '第3四分位数', v: b.q3 },
    ].filter((q) => q.v !== a.med);
    const { k: qk, name: qn, v: qx } = r.pick(QS);
    const pool: St[] = [
      {
        id: 'median',
        text: `中央値は、${T.A}のほうが大きい`,
        yes: a.med > b.med,
        why: `中央値は ${T.A} が ${a.med}、${T.B} が ${b.med}`,
        miss: '箱の中の線が中央値です。2つの線の位置を比べます。',
      },
      {
        id: 'mean',
        text: `平均値は、${T.A}のほうが大きい`,
        yes: false,
        why: '箱ひげ図に平均値は表れない',
        miss: '箱ひげ図には、最小値・四分位数・中央値・最大値しか表れません。平均値はほかの値にも左右されるので、この図だけでは比べられません。',
      },
      {
        id: 'halfAbove',
        text: `${T.A}の半数以上が、${T.B}の${qn}より大きい`,
        yes: a.med > qx,
        why: `${T.A} の中央値は ${a.med}、${T.B} の${qn}は ${qx}`,
        miss: a.med > qx ? `${T.A} の中央値（${a.med}）が ${T.B} の${qn}（${qx}）より大きいので、${T.A} の半数以上がそれより大きいと言えます。` : `${T.A} の中央値（${a.med}）が ${T.B} の${qn}（${qx}）以下なので、半数以上が大きいとは言えません。`,
        args: { q: qk },
      },
      {
        id: 'range',
        text: `範囲（最大値 − 最小値）は、${T.B}のほうが大きい`,
        yes: b.max - b.min > a.max - a.min,
        why: `範囲は ${T.A} が ${a.max} − ${a.min} ＝ ${a.max - a.min}、${T.B} が ${b.max} − ${b.min} ＝ ${b.max - b.min}`,
        miss: '範囲は、ひげの右はし（最大値）から左はし（最小値）を引いた長さです。箱の長さ（四分位範囲）とはちがいます。',
      },
      {
        id: 'quarter',
        text: `${T.A}で、${T.short}が第1四分位数以下の人は、5人以上いる`,
        yes: true,
        why: '20人の第1四分位数は、小さい順に5番目と6番目の値の平均。5番目までの5人は必ずそれ以下',
        miss: '20人を小さい順に並べると、第1四分位数は5番目と6番目の値の平均です。5番目までの5人は必ずそれ以下なので、ひげや箱の長さに関係なく言えます。',
      },
      {
        id: 'maxOne',
        text: `${T.B}で最大値をとった人は、1人だけである`,
        yes: false,
        why: '同じ値の人が何人いるかは、箱ひげ図には表れない',
        miss: '箱ひげ図からは、最大値と同じ値の人が何人いるかは分かりません。',
      },
    ];
    const sts = pick4(r, pool);
    const ax = { name: T.what, min: 0, max: T.max, step: T.step };
    return {
      kind: '箱ひげ図から言えること',
      prompt: PROMPT,
      method: '箱ひげ図に表れるのは、最小値・第1四分位数・中央値・第3四分位数・最大値だけです。中央値より上に半数、箱の中におよそ半数がいます。平均値や、同じ値の人数は図からは分かりません。',
      blocks: [{ t: 'fig', html: boxes({ axis: ax, rows: [{ name: T.A, s: a }, { name: T.B, s: b }], title: `${T.A}と${T.B}の${T.what}（各20人）` }) }, claimsTable(sts)],
      data: { kind: 'box', A, B, sts: sts.map((s) => ({ id: s.id, yes: s.yes, args: s.args ?? {} })) },
    };
  },
  // 4. 相関と因果
  (r) => {
    const T = r.pick([
      { x: '1日の勉強時間（分）', y: 'テストの点数', xs: '勉強時間', ys: 'テストの点数', xr: [0, 120], yr: [20, 100], xst: 20, yst: 10, up: '長くすれば', yUp: '上がる', yDown: '下がる', hi: '高い', lo: '低い', xu: '分', yu: '点' },
      { x: '1日の睡眠時間（時間）', y: '授業中の集中度（点）', xs: '睡眠時間', ys: '集中度', xr: [4, 9], yr: [0, 100], xst: 1, yst: 20, up: '長くすれば', yUp: '高くなる', yDown: '低くなる', hi: '高い', lo: '低い', xu: '時間', yu: '点' },
      { x: '1日のゲームの時間（分）', y: '1か月の読書の冊数', xs: 'ゲームの時間', ys: '読書の冊数', xr: [0, 180], yr: [0, 12], xst: 30, yst: 2, up: '長くすれば', yUp: '増える', yDown: '減る', hi: '多い', lo: '少ない', xu: '分', yu: '冊' },
    ]);
    const n = 20;
    const sign = r.pick([1, -1]);
    let pts: [number, number][] = [];
    let rr = 0;
    const [x0, x1] = T.xr, [y0, y1] = T.yr;
    const step = (x1 - x0) / 20;
    for (;;) {
      const noise = r.pick([0.2, 0.3]);
      pts = Array.from({ length: n }, () => {
        const t = r.int(0, 1000) / 1000;
        const x = Math.round((x0 + t * (x1 - x0)) / step) * step;
        const base = sign > 0 ? t : 1 - t;
        const yv = base + (r.int(0, 1000) / 1000 - 0.5) * 2 * noise;
        const y = Math.max(y0, Math.min(y1, Math.round(y0 + (0.15 + 0.7 * yv) * (y1 - y0))));
        return [Math.round(x * 10) / 10, y] as [number, number];
      });
      rr = regression(pts).r;
      const xsVals = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      // 相関がはっきりしていて（|r| ≥ 0.6）、x がいちばん大きい人が1人に決まる
      if (!(Math.abs(rr) >= 0.6 && xsVals.filter((v) => v === Math.max(...xsVals)).length === 1 && new Set(ys).size > 5)) continue;
      // 図で読み分けられるように：いちばん右の人の y は、いちばん上（下）の点と同じか、目盛り半分以上はなれている
      const yi = pts[xsVals.indexOf(Math.max(...xsVals))][1];
      const edge = sign > 0 ? Math.max(...ys) : Math.min(...ys);
      if (yi !== edge && Math.abs(yi - edge) < T.yst / 2) continue;
      if (ys.filter((v) => v === edge).length > 1) continue;
      break;
    }
    const xsVals = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const iMax = xsVals.indexOf(Math.max(...xsVals));
    const topY = pts[iMax][1] === Math.max(...ys);
    const lowY = pts[iMax][1] === Math.min(...ys);
    const pos = rr > 0;
    // 「x が長い人ほど、必ず y が大きい（小さい）」：x が長いのに y が大きくない（小さくない）2人がいれば言えない
    // （理由には、逆になっている差がいちばん大きい2人を出す）
    const revs = pts.flatMap((p) => pts.filter((q) => q[0] > p[0] && (pos ? q[1] <= p[1] : q[1] >= p[1])).map((q) => [p, q] as const));
    const rev = revs.length ? revs.reduce((m, c) => (Math.abs(c[0][1] - c[1][1]) > Math.abs(m[0][1] - m[1][1]) ? c : m)) : undefined;
    // 「x が tx 以上の人は、全員 y が ty 以上（以下）」：目盛りの線で読めるように、線の近くに点がないときだけ使う
    let th: St | undefined;
    const ticks = (lo: number, hi: number, st: number) => Array.from({ length: Math.round((hi - lo) / st) - 1 }, (_, i) => lo + st * (i + 1));
    for (const tx of shuffle(r, ticks(x0, x1, T.xst))) {
      const k = xsVals.filter((x) => x >= tx).length;
      if (k < 3 || k > 8 || xsVals.some((x) => Math.abs(x - tx) < T.xst / 5)) continue;
      const grp = pts.filter((p) => p[0] >= tx).map((p) => p[1]);
      const ext = pos ? Math.min(...grp) : Math.max(...grp);
      const safe = ticks(y0, y1, T.yst).filter((ty) => grp.every((y) => Math.abs(y - ty) >= T.yst / 5));
      const yesT = safe.filter((ty) => (pos ? ext > ty : ext < ty));
      const noT = safe.filter((ty) => (pos ? ext < ty : ext > ty));
      // 言える文なら、いちばん近い目盛り。言えない文なら、1人だけが線の外に出るいちばん近い目盛り
      const opts = [
        ...(yesT.length ? [pos ? Math.max(...yesT) : Math.min(...yesT)] : []),
        ...(noT.length ? [pos ? Math.min(...noT) : Math.max(...noT)] : []),
      ];
      if (!opts.length) continue;
      const ty = r.pick(opts);
      const yes = pos ? ext > ty : ext < ty;
      th = {
        id: 'th',
        text: `${T.xs}が ${tx}${T.xu}以上の人は、全員${T.ys}が ${ty}${T.yu}${pos ? '以上' : '以下'}である`,
        yes,
        why: `${T.xs} ${tx}${T.xu}以上は ${k}人。その中で${T.ys}がいちばん${pos ? T.lo : T.hi}人は ${ext}${T.yu}`,
        miss: `${T.xs}が ${tx}${T.xu}より右にある点が、すべて${T.ys} ${ty}${T.yu}より${pos ? '上' : '下'}にあるかを確かめます。`,
        args: { tx, ty },
      };
      break;
    }
    const pool: St[] = [
      {
        id: 'corr',
        text: `${T.xs}と${T.ys}には、${pos ? '正' : '負'}の相関がある`,
        yes: true,
        why: `点は${pos ? '右上がり' : '右下がり'}にならび、相関係数は ${Math.round(rr * 100) / 100}`,
        miss: `点が${pos ? '右上がり' : '右下がり'}にならんでいるので、${pos ? '正' : '負'}の相関があると言えます。`,
      },
      {
        id: 'corrWrong',
        text: `${T.xs}と${T.ys}には、${pos ? '負' : '正'}の相関がある`,
        yes: false,
        why: `点は${pos ? '右上がり' : '右下がり'}なので、${pos ? '正' : '負'}の相関`,
        miss: `${pos ? '右上がり' : '右下がり'}は${pos ? '正' : '負'}の相関です。`,
      },
      {
        id: 'cause',
        text: `${T.xs}を${T.up}、${T.ys}は${pos ? T.yUp : T.yDown}`,
        yes: false,
        why: '相関があっても、一方がもう一方の原因とはかぎらない',
        miss: '相関は「いっしょに変わる傾向」があるということで、一方を変えればもう一方が変わる（因果関係）とは言えません。ほかの原因が両方に効いているかもしれません。',
      },
      {
        id: 'topSame',
        text: `${T.xs}がいちばん長い人は、${T.ys}がいちばん${pos ? T.hi : T.lo}`,
        yes: pos ? topY : lowY,
        why: `いちばん右の点は ${pts[iMax][1]}${T.yu}。いちばん${pos ? '上' : '下'}の点は ${pos ? Math.max(...ys) : Math.min(...ys)}${T.yu}`,
        miss: `相関があっても、一人一人が傾向どおりとはかぎりません。いちばん右の点が、いちばん${pos ? '上' : '下'}にあるかを確かめます。`,
      },
      {
        id: 'always',
        text: `${T.xs}が長い人ほど、必ず${T.ys}が${pos ? T.hi : T.lo}`,
        yes: !rev,
        why: rev ? `たとえば ${T.xs} ${rev[0][0]}${T.xu}の人は ${rev[0][1]}${T.yu}、${rev[1][0]}${T.xu}の人は ${rev[1][1]}${T.yu}` : 'どの2人を比べても傾向どおり',
        miss: '相関は「全体としての傾向」です。傾向と逆になっている2人の点がないかを探します。',
      },
      ...(th ? [th] : []),
    ];
    // 正しい向きの相関の文か、逆の向きの文か、どちらか1つだけを入れる
    // （正しい向きの文をはずすと「言える」が残らないときは、逆の向きの文をはずす）
    const others = pool.filter((p) => !p.id.startsWith('corr'));
    const drop = r.int(0, 1) === 0 && others.some((p) => p.yes) ? 'corr' : 'corrWrong';
    const sts = pick4(r, pool.filter((s) => s.id !== drop));
    const xAx = { name: T.x, min: x0, max: x1, step: T.xst };
    const yAx = { name: T.y, min: y0, max: y1, step: T.yst };
    return {
      kind: '相関と因果',
      prompt: PROMPT,
      method: '散布図から言えるのは、2つの量がいっしょに変わる傾向（相関）までです。一方を変えるともう一方が変わる（因果）とは言えません。また、相関があっても、一人一人が傾向どおりとはかぎらないので、点を確かめます。',
      blocks: [{ t: 'fig', html: scatter({ x: xAx, y: yAx, points: pts, title: `${T.xs}と${T.ys}（20人）` }) }, claimsTable(sts)],
      data: { kind: 'scatter', pts, sign, sts: sts.map((s) => ({ id: s.id, yes: s.yes, args: s.args ?? {} })) },
    };
  },
  // 5. データの集め方
  (r) => {
    const v = r.int(0, 2);
    let scene = '';
    let pool: St[] = [];
    if (v === 0) {
      const n = r.int(30, 60);
      const c = r.int(Math.ceil(n * 0.55), Math.floor(n * 0.85));
      const p = Math.round((100 * c) / n);
      scene = `図書委員が、昼休みに図書室に来ていた生徒 ${n}人にアンケートをとったところ、${c}人（約${p}%）が「本を読むのが好き」と答えた。全校生徒は 720人である。`;
      pool = [
        { id: 'sample', text: `答えた ${n}人の中では、「本を読むのが好き」と答えた人が半数をこえる`, yes: 2 * c > n, why: `${n}人中 ${c}人`, miss: `答えた ${n}人については、${c}人なので半数をこえると言えます。` },
        { id: 'all', text: `全校生徒の、およそ ${p}% が本を読むのが好きである`, yes: false, why: '図書室に来ていた生徒だけに聞いているので、全校を代表していない', miss: '図書室に来ている生徒は、本が好きな人が多いと考えられます。かたよった集め方なので、全校のことは言えません。' },
        { id: 'cause', text: '図書室に来ると、本を読むのが好きになる', yes: false, why: '好きだから来るのかもしれない（原因と結果の向きが分からない）', miss: '本が好きな人が図書室に来ているのかもしれません。どちらが原因かは、このデータからは分かりません。' },
        { id: 'count', text: `全校生徒の中で、本を読むのが好きな生徒は ${c}人以上いる`, yes: true, why: `答えた人の中だけでも ${c}人いる`, miss: `答えた人の中だけでも ${c}人いるので、全校で少なくともそれだけいると言えます。` },
        { id: 'none', text: '図書室に来なかった生徒は、本を読むのが好きではない', yes: false, why: '来なかった生徒には聞いていない', miss: '図書室に来なかった生徒には聞いていないので、何も言えません。' },
      ];
    } else if (v === 1) {
      const n = r.int(5, 8);
      const before = r.int(55, 65);
      const after = before + r.int(4, 12);
      scene = `ある勉強法を試した生徒 ${n}人の、小テストの平均点を比べた。勉強法を始める前の小テストは ${before}点、始めた後の小テストは ${after}点だった。2回の小テストは別の問題である。`;
      pool = [
        { id: 'up', text: `${n}人の平均点は、始めた後のほうが高い`, yes: true, why: `${before}点 → ${after}点`, miss: `平均点は ${before}点から ${after}点に上がったので、言えます。` },
        { id: 'effect', text: 'この勉強法には、点数を上げる効果がある', yes: false, why: '試さなかった人と比べていない。2回のテストの難しさもちがうかもしれない', miss: 'この勉強法をしなかった人と比べていませんし、2回のテストは問題がちがうので、やさしかっただけかもしれません。効果があったとは言えません。' },
        { id: 'everyone', text: `${n}人全員の点数が上がった`, yes: false, why: '平均点しか分からない', miss: '平均点が上がっても、一人一人が上がったかは分かりません。' },
        { id: 'diff', text: `${n}人の合計点は、始めた後のほうが ${(after - before) * n}点高い`, yes: true, why: `平均点の差 ${after - before}点 × ${n}人`, miss: `合計点は平均点 × 人数なので、差は (${after} − ${before}) × ${n} ＝ ${(after - before) * n}点です。` },
      ];
    } else {
      const ka = r.int(3, 9);
      const kb = r.int(300, 900);
      const sa = r.pick([4.6, 4.7, 4.8]);
      const sb = r.pick([4.1, 4.2, 4.3]);
      scene = `通販サイトで、同じ種類のイヤホン A と B の評価（5点満点）を見た。A は ${ka}件の評価の平均が ${sa}点、B は ${kb}件の評価の平均が ${sb}点だった。`;
      pool = [
        { id: 'mean', text: '評価の平均点は、A のほうが高い', yes: true, why: `A が ${sa}点、B が ${sb}点`, miss: `平均点は A が ${sa}点、B が ${sb}点なので、言えます。` },
        { id: 'better', text: 'A のほうが、多くの人にとってよいイヤホンである', yes: false, why: `A は ${ka}件しか評価がなく、たまたまかもしれない`, miss: `A は評価が ${ka}件しかないので、たまたま高い点の人が集まっただけかもしれません。多くの人にとってよいとは言えません。` },
        { id: 'count', text: '評価の件数は、B のほうが多い', yes: true, why: `A が ${ka}件、B が ${kb}件`, miss: `件数は A が ${ka}件、B が ${kb}件なので、言えます。` },
        { id: 'allHigh', text: 'A を評価した人は、全員が4点以上をつけた', yes: false, why: '平均点しか分からない', miss: `平均が ${sa}点でも、低い点をつけた人がいるかもしれません。一人一人の点は分かりません。` },
      ];
    }
    const sts = pick4(r, pool);
    return {
      kind: 'データの集め方',
      prompt: PROMPT,
      method: 'どんな人から、どうやって集めたデータかを確かめます。かたよった集め方や、少ない件数からは、全体のことは言えません。比べる相手がいなければ、効果があったとも言えません。言えるのは、集めたデータそのものについてのことです。',
      blocks: [{ t: 'fig', html: `<figure class="fig"><p class="fig-title">調べたこと</p><p class="scn">${esc(scene)}</p></figure>` }, claimsTable(sts)],
      data: { kind: 'survey', v, scene, sts: sts.map((s) => ({ id: s.id, yes: s.yes, args: s.args ?? {} })) },
    };
  },
];

export const CLAIMS_LEVELS = LEVELS.length;
/** level は 0 から（あとほど、考えることが多い） */
// （選んだ文に「言える」「言えない」の両方がそろわないデータのときは、同じ乱数の続きで作りなおす）
export function makeClaims(level: number, r: Rng): Problem {
  for (let i = 0; ; i++) {
    try {
      return LEVELS[level](r);
    } catch (e) {
      if (i >= 30) throw e;
    }
  }
}
export const makeClaimsSeeded = (level: number, seed: number) => makeClaims(level, makeRng(seed));
