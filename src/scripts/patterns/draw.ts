// パターン「図をつなげて読む」の図（SVG）。クイズの図（src/lib/quizfig.ts）と同じ見た目にする。
// ブラウザの中で問題を作るたびに描く。答え合わせのあとは、注目する所に印（オレンジ）をつけた図に差しかえる。
// 印は色だけにたよらず、ぬり・太い線・文字もつける。

export type Axis = { name: string; min: number; max: number; step: number };
export type Five = { min: number; q1: number; med: number; q3: number; max: number };

const C = { mark: '#1f4e79', fill: '#eaf1f7', line: '#0f1a2a', grid: '#e9edf1', axis: '#8a94a3', text: '#2e3a4b', muted: '#5b6677', hi: '#b45309', hiFill: '#fdf0dc' };
const esc = (s: string | number) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const fmt = (v: number) => String(Math.round(v * 100) / 100);
const ticks = (ax: Axis) => {
  const out: number[] = [];
  for (let v = ax.min; v <= ax.max + 1e-9; v += ax.step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
};
const svg = (w: number, h: number, label: string, body: string, cls = '') =>
  `<svg class="fig-svg${cls}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" xmlns="http://www.w3.org/2000/svg" font-family="inherit">${body}</svg>`;
const fig = (inner: string, title?: string) => `<figure class="fig">${title ? `<p class="fig-title">${esc(title)}</p>` : ''}${inner}</figure>`;

/** ヒストグラム。棒の上に度数を書く。hi の階級に印 */
export function histogram(o: { name: string; edges: number[]; counts: number[]; title?: string; hi?: number[]; hiText?: string }) {
  const W = 480, L = 44, R = 16, T = 24, B = 52, H = 280;
  const k = o.counts.length;
  const maxC = Math.max(...o.counts);
  const top = Math.max(4, Math.ceil((maxC + 1) / 2) * 2);
  const bw = (W - L - R) / k;
  const sy = (v: number) => H - B - (v / top) * (H - B - T);
  let g = '';
  for (let v = 0; v <= top; v += top > 10 ? 2 : 1) {
    if (v % (top > 10 ? 4 : 2)) continue;
    g += `<line x1="${L}" y1="${sy(v)}" x2="${W - R}" y2="${sy(v)}" stroke="${C.grid}" stroke-width="1"/>`;
    g += `<text x="${L - 8}" y="${sy(v) + 5}" text-anchor="end" font-size="14" fill="${C.muted}">${v}</text>`;
  }
  o.counts.forEach((c, i) => {
    const x = L + bw * i;
    const hi = o.hi?.includes(i);
    g += `<rect x="${x + 1}" y="${sy(c)}" width="${bw - 2}" height="${sy(0) - sy(c)}" fill="${hi ? C.hiFill : C.fill}" stroke="${hi ? C.hi : C.mark}" stroke-width="${hi ? 3 : 2}"/>`;
    g += `<text x="${x + bw / 2}" y="${sy(c) - 6}" text-anchor="middle" font-size="15" font-weight="700" fill="${hi ? C.hi : C.text}">${c}</text>`;
  });
  o.edges.forEach((e, i) => (g += `<text x="${L + bw * i}" y="${H - B + 20}" text-anchor="middle" font-size="14" fill="${C.muted}">${e}</text>`));
  g += `<line x1="${L}" y1="${sy(0)}" x2="${W - R}" y2="${sy(0)}" stroke="${C.axis}" stroke-width="1"/>`;
  g += `<text x="${(L + W - R) / 2}" y="${H - 10}" text-anchor="middle" font-size="15" fill="${C.text}">${esc(o.name)}</text>`;
  g += `<text x="${L - 8}" y="${T - 10}" text-anchor="start" font-size="14" fill="${C.text}">（人）</text>`;
  if (o.hiText && o.hi?.length) g += `<text x="${W - R}" y="${T - 8}" text-anchor="end" font-size="14" font-weight="700" fill="${C.hi}">${esc(o.hiText)}</text>`;
  const label = `ヒストグラム。${o.name}。` + o.counts.map((c, i) => `${o.edges[i]}以上${o.edges[i + 1]}未満が${c}人`).join('、');
  return fig(svg(W, H, label, g), o.title);
}

/** 箱ひげ図（横向き）。rows は5数要約。hi の行に印 */
export function boxes(o: { axis: Axis; rows: { name: string; s: Five }[]; title?: string; hi?: number; marks?: { v: number; text: string }[] }) {
  const ax = o.axis;
  const W = 480, R = 20, T = o.marks?.length ? 28 : 12, ROW = 56;
  const L = Math.max(52, 16 * Math.max(...o.rows.map((r) => [...r.name].length)) + 24);
  const H = T + ROW * o.rows.length + 52;
  const sx = (v: number) => L + ((v - ax.min) / (ax.max - ax.min)) * (W - L - R);
  const bottom = T + ROW * o.rows.length;
  let g = '';
  for (const v of ticks(ax)) {
    g += `<line x1="${sx(v)}" y1="${T}" x2="${sx(v)}" y2="${bottom}" stroke="${C.grid}" stroke-width="1"/>`;
    g += `<text x="${sx(v)}" y="${bottom + 20}" text-anchor="middle" font-size="14" fill="${C.muted}">${v}</text>`;
  }
  g += `<line x1="${L}" y1="${bottom}" x2="${W - R}" y2="${bottom}" stroke="${C.axis}" stroke-width="1"/>`;
  g += `<text x="${(L + W - R) / 2}" y="${bottom + 44}" text-anchor="middle" font-size="15" fill="${C.text}">${esc(ax.name)}</text>`;
  o.rows.forEach((r, i) => {
    const s = r.s;
    const cy = T + ROW * i + ROW / 2;
    const bh = 26;
    const hi = o.hi === i;
    const col = hi ? C.hi : C.mark;
    if (hi) g += `<rect x="4" y="${cy - ROW / 2 + 3}" width="${W - 8}" height="${ROW - 6}" rx="6" fill="none" stroke="${C.hi}" stroke-width="2" stroke-dasharray="6 4"/>`;
    g += `<text x="${L - 12}" y="${cy + 5}" text-anchor="end" font-size="16" font-weight="700" fill="${hi ? C.hi : C.text}">${esc(r.name)}</text>`;
    g += `<line x1="${sx(s.min)}" y1="${cy}" x2="${sx(s.q1)}" y2="${cy}" stroke="${col}" stroke-width="2"/>`;
    g += `<line x1="${sx(s.q3)}" y1="${cy}" x2="${sx(s.max)}" y2="${cy}" stroke="${col}" stroke-width="2"/>`;
    g += `<line x1="${sx(s.min)}" y1="${cy - 9}" x2="${sx(s.min)}" y2="${cy + 9}" stroke="${col}" stroke-width="2"/>`;
    g += `<line x1="${sx(s.max)}" y1="${cy - 9}" x2="${sx(s.max)}" y2="${cy + 9}" stroke="${col}" stroke-width="2"/>`;
    g += `<rect x="${sx(s.q1)}" y="${cy - bh / 2}" width="${Math.max(1, sx(s.q3) - sx(s.q1))}" height="${bh}" rx="2" fill="${hi ? C.hiFill : C.fill}" stroke="${col}" stroke-width="2"/>`;
    g += `<line x1="${sx(s.med)}" y1="${cy - bh / 2}" x2="${sx(s.med)}" y2="${cy + bh / 2}" stroke="${col}" stroke-width="3"/>`;
  });
  for (const m of o.marks ?? []) {
    g += `<line x1="${sx(m.v)}" y1="${T - 4}" x2="${sx(m.v)}" y2="${bottom}" stroke="${C.hi}" stroke-width="2" stroke-dasharray="5 4"/>`;
    g += `<text x="${sx(m.v)}" y="${T - 10}" text-anchor="middle" font-size="14" font-weight="700" fill="${C.hi}">${esc(m.text)}</text>`;
  }
  const label = `箱ひげ図。${ax.name}。` + o.rows.map((r) => `${r.name}：最小値 ${fmt(r.s.min)}、第1四分位数 ${fmt(r.s.q1)}、中央値 ${fmt(r.s.med)}、第3四分位数 ${fmt(r.s.q3)}、最大値 ${fmt(r.s.max)}`).join('。');
  return fig(svg(W, H, label, g), o.title);
}

/** 散布図。line：直線 y = a x + b。vline・hline：縦・横の目印の線。region：ぬる範囲。hi：印をつける点。tag：名前をつける点 */
export function scatter(o: {
  x: Axis;
  y: Axis;
  points: [number, number][];
  title?: string;
  small?: boolean;
  line?: { a: number; b: number; text?: string };
  vline?: { v: number; text: string };
  hline?: { v: number; text: string };
  region?: { x0?: number; y0?: number };
  hi?: number[];
  tag?: { i: number; text: string };
  resid?: number;
}) {
  const S = o.small;
  const W = S ? 300 : 480, L = S ? 40 : 52, R = S ? 12 : 20, T = S ? 18 : 34, B = S ? 42 : 56, H = S ? 260 : 340;
  const fs = S ? 13 : 15;
  const sx = (v: number) => L + ((v - o.x.min) / (o.x.max - o.x.min)) * (W - L - R);
  const sy = (v: number) => H - B - ((v - o.y.min) / (o.y.max - o.y.min)) * (H - B - T);
  let g = '';
  if (o.region) {
    const x0 = o.region.x0 ?? o.x.min;
    const y0 = o.region.y0 ?? o.y.min;
    g += `<rect x="${sx(x0)}" y="${sy(o.y.max)}" width="${sx(o.x.max) - sx(x0)}" height="${sy(y0) - sy(o.y.max)}" fill="${C.hiFill}"/>`;
  }
  for (const v of ticks(o.x)) {
    g += `<line x1="${sx(v)}" y1="${T}" x2="${sx(v)}" y2="${H - B}" stroke="${C.grid}" stroke-width="1"/>`;
    g += `<text x="${sx(v)}" y="${H - B + 18}" text-anchor="middle" font-size="${fs - 1}" fill="${C.muted}">${v}</text>`;
  }
  for (const v of ticks(o.y)) {
    g += `<line x1="${L}" y1="${sy(v)}" x2="${W - R}" y2="${sy(v)}" stroke="${C.grid}" stroke-width="1"/>`;
    g += `<text x="${L - 6}" y="${sy(v) + 5}" text-anchor="end" font-size="${fs - 1}" fill="${C.muted}">${v}</text>`;
  }
  g += `<line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="${C.axis}" stroke-width="1"/>`;
  g += `<line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="${C.axis}" stroke-width="1"/>`;
  g += `<text x="${(L + W - R) / 2}" y="${H - 10}" text-anchor="middle" font-size="${fs}" fill="${C.text}">${esc(o.x.name)}</text>`;
  if (!S) g += `<text x="${L - 8}" y="${T - 16}" text-anchor="start" font-size="${fs}" fill="${C.text}">${esc(o.y.name)}</text>`;
  if (o.line) {
    const { a, b } = o.line;
    const yAt = (x: number) => a * x + b;
    const xAt = (y: number) => (y - b) / a;
    const clip = (x: number) => (yAt(x) < o.y.min ? xAt(o.y.min) : yAt(x) > o.y.max ? xAt(o.y.max) : x);
    let x1 = clip(o.x.min), x2 = clip(o.x.max);
    if (x1 > x2) [x1, x2] = [x2, x1];
    g += `<line x1="${sx(x1)}" y1="${sy(yAt(x1))}" x2="${sx(x2)}" y2="${sy(yAt(x2))}" stroke="${C.line}" stroke-width="2"/>`;
    if (o.line.text) {
      const lx = a >= 0 ? L + 12 : W - R - 150;
      g += `<text x="${lx}" y="${T + 16}" font-size="${fs - 1}" fill="${C.text}">${esc(o.line.text)}</text>`;
    }
  }
  if (o.vline) {
    g += `<line x1="${sx(o.vline.v)}" y1="${T}" x2="${sx(o.vline.v)}" y2="${H - B}" stroke="${C.hi}" stroke-width="2" stroke-dasharray="6 4"/>`;
    g += `<text x="${sx(o.vline.v) + 6}" y="${T + 14}" font-size="${fs - 1}" font-weight="700" fill="${C.hi}">${esc(o.vline.text)}</text>`;
  }
  if (o.hline) {
    g += `<line x1="${L}" y1="${sy(o.hline.v)}" x2="${W - R}" y2="${sy(o.hline.v)}" stroke="${C.hi}" stroke-width="2" stroke-dasharray="6 4"/>`;
    g += `<text x="${L + 6}" y="${sy(o.hline.v) - 6}" font-size="${fs - 1}" font-weight="700" fill="${C.hi}">${esc(o.hline.text)}</text>`;
  }
  if (o.resid !== undefined && o.line) {
    const [px, py] = o.points[o.resid];
    g += `<line x1="${sx(px)}" y1="${sy(py)}" x2="${sx(px)}" y2="${sy(o.line.a * px + o.line.b)}" stroke="${C.hi}" stroke-width="3"/>`;
    g += `<circle cx="${sx(px)}" cy="${sy(o.line.a * px + o.line.b)}" r="4" fill="#fff" stroke="${C.hi}" stroke-width="2"/>`;
  }
  o.points.forEach(([x, y], i) => {
    const hi = o.hi?.includes(i);
    g += hi
      ? `<circle cx="${sx(x)}" cy="${sy(y)}" r="${S ? 5 : 6}" fill="${C.hi}" stroke="#fff" stroke-width="1.5"/>`
      : `<circle cx="${sx(x)}" cy="${sy(y)}" r="${S ? 3.5 : 4.5}" fill="${C.mark}" stroke="#fff" stroke-width="1.5"/>`;
  });
  if (o.tag) {
    const [x, y] = o.points[o.tag.i];
    g += `<circle cx="${sx(x)}" cy="${sy(y)}" r="9" fill="none" stroke="${C.line}" stroke-width="2"/>`;
    g += `<text x="${sx(x) + 12}" y="${sy(y) - 8}" font-size="${fs + 1}" font-weight="700" fill="${C.line}">${esc(o.tag.text)}</text>`;
  }
  const label = `散布図。横軸は${o.x.name}、縦軸は${o.y.name}。点の数は${o.points.length}個${o.line ? '。直線つき' : ''}`;
  return fig(svg(W, H, label, g, S ? ' small' : ''), o.title);
}
