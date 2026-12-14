// クイズの問題にそえる図・表（src/content/quizzes/*.yaml の fig）を、ビルドのときに HTML にする
//   table   … 表
//   box     … 箱ひげ図（横向き）。元のデータから、最小値・四分位数・中央値・最大値を求めて描く
//   scatter … 散布図。line: true で回帰直線（最小二乗法）も描く
//   bars    … たて棒グラフ（シミュレーションの結果など）
//   pixels  … 画素の並び（4ビットの濃淡。0 が黒、15 が白）。画素ごとに2進数4けたの値も書く
// 図の値はすべて元のデータから計算するので、問題文や解説の数値は、ここで計算した値と合わせる

type Axis = { name: string; min: number; max: number; step: number };
export type QuizFig =
  | { table: { title?: string; head: string[]; rows: (string | number)[][] } }
  | { box: { title?: string; axis: Axis; groups: { name: string; data: number[] }[] } }
  | { scatter: { title?: string; x: Axis; y: Axis; points: [number, number][]; line?: boolean } }
  | { bars: { title?: string; x: { name: string }; y: Axis; bars: { label: string; value: number }[]; values?: boolean } }
  | { pixels: { title?: string; cols: number; images: { name: string; cells: number[] }[] } };

const esc = (s: string | number) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const fmt = (v: number) => String(Math.round(v * 1000) / 1000);

// ---- 計算 ----
const median = (a: number[]) => {
  const n = a.length;
  const m = n >> 1;
  return n % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};
// 5数要約。四分位数は、中央値より下の半分・上の半分の、それぞれの中央値（データが奇数個のときは、中央値を半分に入れない）
export function fiveNumbers(data: number[]) {
  const a = [...data].sort((x, y) => x - y);
  const n = a.length;
  const h = n >> 1;
  return { min: a[0], q1: median(a.slice(0, h)), med: median(a), q3: median(a.slice(n % 2 ? h + 1 : h)), max: a[n - 1] };
}
// 最小二乗法の回帰直線 y = a x + b と、相関係数 r
export function regression(points: [number, number][]) {
  const n = points.length;
  const mx = points.reduce((s, p) => s + p[0], 0) / n;
  const my = points.reduce((s, p) => s + p[1], 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of points) {
    sxy += (x - mx) * (y - my);
    sxx += (x - mx) ** 2;
    syy += (y - my) ** 2;
  }
  const a = sxy / sxx;
  return { a, b: my - a * mx, r: sxy / Math.sqrt(sxx * syy) };
}

// ---- 描く ----
const C = { mark: '#1f4e79', fill: '#eaf1f7', line: '#0f1a2a', grid: '#e9edf1', axis: '#8a94a3', text: '#2e3a4b', muted: '#5b6677' };
const ticks = (ax: Axis) => {
  const out: number[] = [];
  for (let v = ax.min; v <= ax.max + 1e-9; v += ax.step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
};
function checkAxis(ax: Axis, where: string, values: number[]) {
  if (!(ax.max > ax.min)) throw new Error(`${where}：軸「${ax.name}」の max は min より大きくしてください`);
  if ((ax.max - ax.min) / ax.step > 20) throw new Error(`${where}：軸「${ax.name}」の目盛りが多すぎます（step を大きくしてください）`);
  const out = values.find((v) => v < ax.min || v > ax.max);
  if (out !== undefined) throw new Error(`${where}：値 ${out} が軸「${ax.name}」の範囲（${ax.min}〜${ax.max}）の外にあります`);
}
const svgOpen = (w: number, h: number, label: string) =>
  `<svg class="fig-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" xmlns="http://www.w3.org/2000/svg" font-family="inherit">`;
const caption = (title?: string) => (title ? `<p class="fig-title">${esc(title)}</p>` : '');

function table(t: Extract<QuizFig, { table: unknown }>['table'], where: string) {
  t.rows.forEach((r, i) => {
    if (r.length !== t.head.length) throw new Error(`${where}：表の ${i + 1} 行目のマスの数が、見出し（${t.head.length}つ）と合いません`);
  });
  const num = (v: string | number) => typeof v === 'number';
  return `<figure class="fig">${caption(t.title)}<div class="fig-scroll"><table class="fig-table">
    <thead><tr>${t.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${t.rows.map((r) => `<tr>${r.map((v, i) => (i === 0 ? `<th scope="row">${esc(v)}</th>` : `<td${num(v) ? ' class="n"' : ''}>${esc(v)}</td>`)).join('')}</tr>`).join('')}</tbody>
  </table></div></figure>`;
}

function box(b: Extract<QuizFig, { box: unknown }>['box'], where: string) {
  const ax = b.axis;
  checkAxis(ax, where, b.groups.flatMap((g) => g.data));
  // 左の見出しの幅は、いちばん長いグループ名に合わせる（全角1文字およそ16）
  const W = 480, R = 20, T = 12, ROW = 58;
  const L = Math.max(64, 16 * Math.max(...b.groups.map((g) => [...g.name].length)) + 20);
  const H = T + ROW * b.groups.length + 52;
  const sx = (v: number) => L + ((v - ax.min) / (ax.max - ax.min)) * (W - L - R);
  const bottom = T + ROW * b.groups.length;
  const stats = b.groups.map((g) => ({ name: g.name, ...fiveNumbers(g.data) }));
  const label =
    `${b.title ?? '箱ひげ図'}。` +
    stats.map((s) => `${s.name}：最小値 ${fmt(s.min)}、第1四分位数 ${fmt(s.q1)}、中央値 ${fmt(s.med)}、第3四分位数 ${fmt(s.q3)}、最大値 ${fmt(s.max)}`).join('。');
  let g = '';
  for (const v of ticks(ax)) {
    g += `<line x1="${sx(v)}" y1="${T}" x2="${sx(v)}" y2="${bottom}" stroke="${C.grid}" stroke-width="1"/>`;
    g += `<text x="${sx(v)}" y="${bottom + 20}" text-anchor="middle" font-size="15" fill="${C.muted}">${v}</text>`;
  }
  g += `<line x1="${L}" y1="${bottom}" x2="${W - R}" y2="${bottom}" stroke="${C.axis}" stroke-width="1"/>`;
  g += `<text x="${(L + W - R) / 2}" y="${bottom + 44}" text-anchor="middle" font-size="15" fill="${C.text}">${esc(ax.name)}</text>`;
  stats.forEach((s, i) => {
    const cy = T + ROW * i + ROW / 2;
    const bh = 26;
    g += `<text x="${L - 12}" y="${cy + 5}" text-anchor="end" font-size="15" font-weight="700" fill="${C.text}">${esc(s.name)}</text>`;
    g += `<line x1="${sx(s.min)}" y1="${cy}" x2="${sx(s.q1)}" y2="${cy}" stroke="${C.mark}" stroke-width="2"/>`;
    g += `<line x1="${sx(s.q3)}" y1="${cy}" x2="${sx(s.max)}" y2="${cy}" stroke="${C.mark}" stroke-width="2"/>`;
    g += `<line x1="${sx(s.min)}" y1="${cy - 9}" x2="${sx(s.min)}" y2="${cy + 9}" stroke="${C.mark}" stroke-width="2"/>`;
    g += `<line x1="${sx(s.max)}" y1="${cy - 9}" x2="${sx(s.max)}" y2="${cy + 9}" stroke="${C.mark}" stroke-width="2"/>`;
    g += `<rect x="${sx(s.q1)}" y="${cy - bh / 2}" width="${sx(s.q3) - sx(s.q1)}" height="${bh}" rx="2" fill="${C.fill}" stroke="${C.mark}" stroke-width="2"/>`;
    g += `<line x1="${sx(s.med)}" y1="${cy - bh / 2}" x2="${sx(s.med)}" y2="${cy + bh / 2}" stroke="${C.mark}" stroke-width="3"/>`;
  });
  return `<figure class="fig">${caption(b.title)}${svgOpen(W, H, label)}${g}</svg></figure>`;
}

function scatter(s: Extract<QuizFig, { scatter: unknown }>['scatter'], where: string) {
  checkAxis(s.x, where, s.points.map((p) => p[0]));
  checkAxis(s.y, where, s.points.map((p) => p[1]));
  const W = 480, L = 52, R = 20, T = 34, B = 56, H = 340;
  const sx = (v: number) => L + ((v - s.x.min) / (s.x.max - s.x.min)) * (W - L - R);
  const sy = (v: number) => H - B - ((v - s.y.min) / (s.y.max - s.y.min)) * (H - B - T);
  let g = '';
  for (const v of ticks(s.x)) {
    g += `<line x1="${sx(v)}" y1="${T}" x2="${sx(v)}" y2="${H - B}" stroke="${C.grid}" stroke-width="1"/>`;
    g += `<text x="${sx(v)}" y="${H - B + 20}" text-anchor="middle" font-size="15" fill="${C.muted}">${v}</text>`;
  }
  for (const v of ticks(s.y)) {
    g += `<line x1="${L}" y1="${sy(v)}" x2="${W - R}" y2="${sy(v)}" stroke="${C.grid}" stroke-width="1"/>`;
    g += `<text x="${L - 8}" y="${sy(v) + 5}" text-anchor="end" font-size="15" fill="${C.muted}">${v}</text>`;
  }
  g += `<line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="${C.axis}" stroke-width="1"/>`;
  g += `<line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="${C.axis}" stroke-width="1"/>`;
  g += `<text x="${(L + W - R) / 2}" y="${H - 12}" text-anchor="middle" font-size="15" fill="${C.text}">${esc(s.x.name)}</text>`;
  g += `<text x="${L - 8}" y="${T - 16}" text-anchor="start" font-size="15" fill="${C.text}">${esc(s.y.name)}</text>`;
  let label = `${s.title ?? '散布図'}。横軸は${s.x.name}、縦軸は${s.y.name}。点の数は${s.points.length}個`;
  if (s.line) {
    const { a, b } = regression(s.points);
    // 軸の範囲の中で直線を描く（上下にはみ出す分は切る）
    let x1 = s.x.min, x2 = s.x.max;
    const yAt = (x: number) => a * x + b;
    const xAt = (y: number) => (y - b) / a;
    const clip = (x: number) => {
      const y = yAt(x);
      if (y < s.y.min) return xAt(s.y.min);
      if (y > s.y.max) return xAt(s.y.max);
      return x;
    };
    x1 = clip(x1);
    x2 = clip(x2);
    if (x1 > x2) [x1, x2] = [x2, x1];
    g += `<line x1="${sx(x1)}" y1="${sy(yAt(x1))}" x2="${sx(x2)}" y2="${sy(yAt(x2))}" stroke="${C.line}" stroke-width="2"/>`;
    // 凡例：点が来ない上の角（右上がりなら左上、右下がりなら右上）に置く
    const ly = T + 16;
    const lx = a >= 0 ? L + 14 : W - R - 100;
    g += `<line x1="${lx}" y1="${ly}" x2="${lx + 24}" y2="${ly}" stroke="${C.line}" stroke-width="2"/>`;
    g += `<text x="${lx + 32}" y="${ly + 5}" font-size="14" fill="${C.text}">回帰直線</text>`;
    label += '。回帰直線つき';
  }
  for (const [x, y] of s.points) g += `<circle cx="${sx(x)}" cy="${sy(y)}" r="4.5" fill="${C.mark}" stroke="#fff" stroke-width="1.5"/>`;
  return `<figure class="fig">${caption(s.title)}${svgOpen(W, H, label)}${g}</svg></figure>`;
}

function bars(b: Extract<QuizFig, { bars: unknown }>['bars'], where: string) {
  checkAxis(b.y, where, b.bars.map((x) => x.value));
  const W = 480, L = 64, R = 16, T = 34, B = 56, H = 320;
  const sy = (v: number) => H - B - ((v - b.y.min) / (b.y.max - b.y.min)) * (H - B - T);
  const slot = (W - L - R) / b.bars.length;
  const base = sy(Math.max(b.y.min, Math.min(0, b.y.max)));
  let g = '';
  for (const v of ticks(b.y)) {
    g += `<line x1="${L}" y1="${sy(v)}" x2="${W - R}" y2="${sy(v)}" stroke="${C.grid}" stroke-width="1"/>`;
    g += `<text x="${L - 8}" y="${sy(v) + 5}" text-anchor="end" font-size="15" fill="${C.muted}">${v}</text>`;
  }
  b.bars.forEach((x, i) => {
    const cx = L + slot * (i + 0.5);
    const w = Math.min(36, slot * 0.6);
    const top = Math.min(sy(x.value), base);
    const h = Math.abs(sy(x.value) - base);
    g += `<rect x="${cx - w / 2}" y="${top}" width="${w}" height="${Math.max(h, 1)}" rx="2" fill="${C.mark}"/>`;
    if (b.values) g += `<text x="${cx}" y="${top - 6}" text-anchor="middle" font-size="13" fill="${C.text}">${esc(fmt(x.value))}</text>`;
    g += `<text x="${cx}" y="${H - B + 20}" text-anchor="middle" font-size="15" fill="${C.muted}">${esc(x.label)}</text>`;
  });
  g += `<line x1="${L}" y1="${base}" x2="${W - R}" y2="${base}" stroke="${C.axis}" stroke-width="1"/>`;
  g += `<text x="${(L + W - R) / 2}" y="${H - 12}" text-anchor="middle" font-size="15" fill="${C.text}">${esc(b.x.name)}</text>`;
  g += `<text x="${L - 8}" y="${T - 16}" text-anchor="start" font-size="15" fill="${C.text}">${esc(b.y.name)}</text>`;
  const label = `${b.title ?? '棒グラフ'}。横軸は${b.x.name}、縦軸は${b.y.name}。` + b.bars.map((x) => `${x.label}：${fmt(x.value)}`).join('、');
  return `<figure class="fig">${caption(b.title)}${svgOpen(W, H, label)}${g}</svg></figure>`;
}

// 画素の並び。HTML で描く（せまい画面では、画像が下に折り返す）
function pixels(p: Extract<QuizFig, { pixels: unknown }>['pixels'], where: string) {
  for (const im of p.images)
    if (im.cells.length % p.cols) throw new Error(`${where}：画像「${im.name}」の画素の数（${im.cells.length}）が、横の数（${p.cols}）でわり切れません`);
  const bin = (v: number) => v.toString(2).padStart(4, '0');
  const gray = (v: number) => Math.round((v / 15) * 255);
  const one = (im: { name: string; cells: number[] }) => {
    const rows = im.cells.length / p.cols;
    const label = `${im.name}（横${p.cols}・たて${rows}画素）。` + Array.from({ length: rows }, (_, r) => `${r + 1}行目：${im.cells.slice(r * p.cols, (r + 1) * p.cols).map(bin).join('、')}`).join('。');
    const cells = im.cells
      .map((v) => `<span class="px-c${v < 8 ? ' dk' : ''}" style="background:rgb(${gray(v)},${gray(v)},${gray(v)})">${bin(v)}</span>`)
      .join('');
    return `<div class="px-img"><p class="px-name">${esc(im.name)}</p><div class="px-grid" role="img" aria-label="${esc(label)}" style="grid-template-columns:repeat(${p.cols},auto)">${cells}</div></div>`;
  };
  return `<figure class="fig">${caption(p.title)}<div class="px-row">${p.images.map(one).join('')}</div></figure>`;
}

export function figHtml(fig: QuizFig | undefined, where: string): string | null {
  if (!fig) return null;
  if ('table' in fig) return table(fig.table, where);
  if ('box' in fig) return box(fig.box, where);
  if ('bars' in fig) return bars(fig.bars, where);
  if ('pixels' in fig) return pixels(fig.pixels, where);
  return scatter(fig.scatter, where);
}
