// 学習記録の画面で共通に使う、小さな道具
import type { RecCatalog } from './catalog';
import { attemptsByQuestion, examScore, quizSummary, type Item, type PatternAttempt } from './core';

export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** ページに埋めこんだ教材の一覧 */
export function readCatalog(): RecCatalog {
  return JSON.parse(document.querySelector('[data-rec-cat]')!.textContent || '{}');
}

const two = (n: number) => String(n).padStart(2, '0');
/** 12月12日 23:40 */
export function fmtTime(iso: string, withTime = true) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}月${d.getDate()}日${withTime ? ` ${d.getHours()}:${two(d.getMinutes())}` : ''}`;
}
/** 2026-12-12 23:40:05（書き出し用） */
export function fmtStamp(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}
const dayOf = (iso: string) => fmtStamp(iso).slice(0, 10);

export const pct = (r: number | null) => (r === null ? '—' : `${Math.round(r * 100)}%`);

/** 進み具合の棒（done／total） */
export function bar(done: number, total: number, label: string) {
  const w = total ? Math.round((done / total) * 100) : 0;
  return `<span class="r-bar" role="img" aria-label="${esc(label)}"><span style="width:${w}%"></span></span>`;
}

/** 分野の名前（第3章 コンピュータとプログラミング） */
export const unitName = (cat: RecCatalog, no: number) => `第${no}章 ${cat.units.find((u) => u.no === no)?.name ?? ''}`;

/** 記録のまとめ（自分の記録・教員の一覧で使う） */
export function summarize(cat: RecCatalog, items: Item[]) {
  const byQ = attemptsByQuestion(items, cat.valid);
  const quiz = quizSummary(
    byQ,
    cat.questions.map((q) => q.id),
  );
  const nazoItems = items.filter((x) => x.kind === 'nazo');
  const labItems = items.filter((x) => x.kind === 'lab');
  const chaptersOf = (id: string) => {
    const it = nazoItems.find((x) => x.ref === id);
    const n = cat.quests.find((q) => q.id === id)?.chapters.length ?? 0;
    return it && it.kind === 'nazo' ? Object.keys(it.data.ch).filter((c) => Number(c) <= n).length : 0;
  };
  const missionsOf = (id: string) => {
    const it = labItems.find((x) => x.ref === id);
    const ok = cat.labs.find((l) => l.id === id)?.missions.map((m) => m.id) ?? [];
    return it && it.kind === 'lab' ? Object.keys(it.data.m).filter((m) => ok.includes(m)).length : 0;
  };
  const nazo = { done: cat.quests.reduce((a, q) => a + chaptersOf(q.id), 0), total: cat.quests.reduce((a, q) => a + q.chapters.length, 0) };
  const lab = { done: cat.labs.reduce((a, l) => a + missionsOf(l.id), 0), total: cat.labs.reduce((a, l) => a + l.missions.length, 0) };
  const units = cat.units.map((u) => {
    const qs = cat.questions.filter((q) => q.unit === u.no);
    const quests = cat.quests.filter((q) => q.unit === u.no);
    const labs = cat.labs.filter((l) => l.unit === u.no);
    return {
      no: u.no,
      quiz: qs.length ? quizSummary(byQ, qs.map((q) => q.id)) : null,
      nazo: quests.length ? { done: quests.reduce((a, q) => a + chaptersOf(q.id), 0), total: quests.reduce((a, q) => a + q.chapters.length, 0) } : null,
      lab: labs.length ? { done: labs.reduce((a, l) => a + missionsOf(l.id), 0), total: labs.reduce((a, l) => a + l.missions.length, 0) } : null,
    };
  });
  // 共通テスト演習：大問ごとの回数・最高・最後
  const exams = cat.exams.map((e) => {
    const it = items.find((x) => x.kind === 'exam' && x.ref === e.id);
    const t = it && it.kind === 'exam' ? it.data.t : [];
    const scores = t.map(examScore);
    return {
      id: e.id,
      title: e.title,
      part: e.part,
      href: e.href,
      minutes: e.minutes,
      total: e.blanks.length,
      tries: t.length,
      best: scores.length ? Math.max(...scores) : null,
      last: t.length ? { score: scores[scores.length - 1], sec: t[t.length - 1].sec, at: t[t.length - 1].at } : null,
    };
  });
  // パターンを学ぶ：パターンごとの問題数・正解数・まちがいの多い種類
  const patterns = cat.patterns.map((p) => {
    const it = items.find((x) => x.kind === 'pattern' && x.ref === p.id);
    const list = it && it.kind === 'pattern' ? it.data.p : [];
    const byKind = new Map<string, { n: number; ok: number }>();
    for (const a of list) {
      const k = byKind.get(a.kind) ?? { n: 0, ok: 0 };
      k.n++;
      if (a.ok) k.ok++;
      byKind.set(a.kind, k);
    }
    // 2問以上解いて、まちがいがある種類のうち、正答率がいちばん低いもの（同じなら、まちがいが多いもの）
    const weak =
      [...byKind.entries()]
        .filter(([, k]) => k.n >= 2 && k.ok < k.n)
        .sort(([, a], [, b]) => a.ok / a.n - b.ok / b.n || b.n - b.ok - (a.n - a.ok))
        .map(([kind, k]) => ({ kind, ...k }))[0] ?? null;
    return { id: p.id, name: p.name, href: p.href, tries: list.length, correct: list.filter((a) => a.ok).length, sets: new Set(list.map((a) => a.set)).size, weak };
  });
  const times: string[] = items.flatMap((it) =>
    it.kind === 'quiz'
      ? Object.values(it.data.q).flatMap((l) => l.map((a) => a.at))
      : it.kind === 'nazo'
        ? Object.values(it.data.ch)
        : it.kind === 'exam'
          ? it.data.t.map((x) => x.at)
          : it.kind === 'pattern'
            ? it.data.p.map((x) => x.at)
            : Object.values(it.data.m),
  );
  const last = times.sort().at(-1) ?? null;
  return { byQ, quiz, nazo, lab, units, exams, patterns, chaptersOf, missionsOf, last };
}

/** パターンを学ぶの問題を、セットごとにまとめる（at はそのセットで最後に答え合わせをした日時） */
function bySet(list: PatternAttempt[]) {
  const m = new Map<string, { at: string; n: number; ok: number }>();
  for (const a of list) {
    const g = m.get(a.set) ?? { at: a.at, n: 0, ok: 0 };
    g.at = a.at > g.at ? a.at : g.at;
    g.n++;
    if (a.ok) g.ok++;
    m.set(a.set, g);
  }
  return [...m.values()];
}

/** 最近の学習（新しい順）。クイズは日と細かい分野ごとに、パターンはセットごとにまとめる */
export function recent(cat: RecCatalog, items: Item[], max = 10) {
  type Ev = { at: string; kind: string; title: string; href: string; what: string };
  const out: Ev[] = [];
  const groups = new Map<string, { at: string; topic: string; href: string; n: number; ok: number }>();
  for (const it of items) {
    if (it.kind === 'quiz') {
      for (const [qid, list] of Object.entries(it.data.q)) {
        const q = cat.questions.find((x) => x.id === qid);
        if (!q) continue;
        for (const a of list) {
          const k = `${dayOf(a.at)}|${q.unit}|${q.topic}`;
          const g = groups.get(k) ?? { at: a.at, topic: q.topic, href: q.href, n: 0, ok: 0 };
          g.at = a.at > g.at ? a.at : g.at;
          g.n++;
          if (a.ok) g.ok++;
          groups.set(k, g);
        }
      }
    } else if (it.kind === 'nazo') {
      const q = cat.quests.find((x) => x.id === it.ref);
      if (!q) continue;
      for (const [c, at] of Object.entries(it.data.ch)) out.push({ at, kind: '謎解き', title: q.title, href: q.href, what: `第${c}章クリア` });
      if (it.data.clear) out.push({ at: it.data.clear, kind: '謎解き', title: q.title, href: q.href, what: '最後までクリア' });
    } else if (it.kind === 'exam') {
      const e = cat.exams.find((x) => x.id === it.ref);
      if (!e) continue;
      for (const t of it.data.t) out.push({ at: t.at, kind: '共通テスト演習', title: e.title, href: e.href, what: `${examScore(t)}／${e.blanks.length} 正解` });
    } else if (it.kind === 'pattern') {
      const p = cat.patterns.find((x) => x.id === it.ref);
      if (!p) continue;
      for (const g of bySet(it.data.p)) out.push({ at: g.at, kind: 'パターン', title: p.name, href: p.href, what: `${g.n}問中 ${g.ok}問 正解` });
    } else {
      const l = cat.labs.find((x) => x.id === it.ref);
      if (!l) continue;
      const byDay = new Map<string, { at: string; n: number }>();
      for (const at of Object.values(it.data.m)) {
        const d = byDay.get(dayOf(at)) ?? { at, n: 0 };
        d.at = at > d.at ? at : d.at;
        d.n++;
        byDay.set(dayOf(at), d);
      }
      for (const d of byDay.values()) out.push({ at: d.at, kind: 'しくみを学ぶ', title: l.title, href: l.href, what: `ミッション ${d.n}つクリア` });
    }
  }
  for (const g of groups.values()) out.push({ at: g.at, kind: 'クイズ', title: g.topic, href: g.href, what: `${g.n}問 解いて ${g.ok}問 正解` });
  return out.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, max);
}

/** 分野ごとの進み具合（クイズの解いた問題と正答率・謎解きの章・しくみを学ぶのミッション）。自分の記録と教員の一覧で使う */
export function unitsHtml(cat: RecCatalog, S: ReturnType<typeof summarize>) {
  const row = (label: string, done: number, total: number, unit: string, extra = '') =>
    `<div class="u-row"><p class="u-l"><span class="u-k">${label}</span><span class="u-n">${done}／${total}${unit}${extra ? `<span class="u-x">${extra}</span>` : ''}</span></p>${bar(done, total, `${label} ${done}／${total}${unit}`)}</div>`;
  const units = S.units
    .filter((u) => u.quiz || u.nazo || u.lab)
    .map(
      (u) => `
      <li class="r-u">
        <p class="u-h">${esc(unitName(cat, u.no))}</p>
        ${u.quiz ? row('クイズ', u.quiz.answered, u.quiz.total, '問', `正答率 ${pct(u.quiz.rate)}`) : ''}
        ${u.nazo ? row('謎解き', u.nazo.done, u.nazo.total, '章') : ''}
        ${u.lab ? row('しくみを学ぶ', u.lab.done, u.lab.total, '') : ''}
      </li>`,
    )
    .join('');
  return `<ul class="r-units">${units}</ul>`;
}

/** 最近の学習の一覧（新しい順）。記録がないときは empty を出す */
/** 共通テスト演習の大問ごとの結果（解いたものがなければ空） */
export function examsHtml(S: ReturnType<typeof summarize>) {
  const done = S.exams.filter((e) => e.tries > 0);
  if (!done.length) return '';
  const mmss = (sec: number) => `${Math.floor(sec / 60)}分${String(sec % 60).padStart(2, '0')}秒`;
  return `<table class="r-exams"><thead><tr><th scope="col">大問</th><th scope="col">回数</th><th scope="col">いちばんよかった回</th><th scope="col">最後の回</th></tr></thead><tbody>${done
    .map(
      (e) =>
        `<tr><th scope="row"><span class="r-ex-part">第${e.part}問の形</span><a href="${esc(e.href)}">${esc(e.title)}</a></th><td>${e.tries}回</td><td>${e.best}／${e.total}</td><td>${e.last!.score}／${e.total}<span class="r-ex-sub">${mmss(e.last!.sec)}（目安${e.minutes}分）・${esc(fmtTime(e.last!.at, false))}</span></td></tr>`,
    )
    .join('')}</tbody></table>`;
}

/** パターンを学ぶのパターンごとの結果（解いたものがなければ空）。まちがいの多い種類は、2問以上解いてまちがいがあるものから */
export function patternsHtml(S: ReturnType<typeof summarize>) {
  const done = S.patterns.filter((p) => p.tries > 0);
  if (!done.length) return '';
  return `<table class="r-pats"><thead><tr><th scope="col">パターン</th><th scope="col">解いた問題</th><th scope="col">正解</th><th scope="col">まちがいの多い種類</th></tr></thead><tbody>${done
    .map(
      (p) =>
        `<tr><th scope="row"><a href="${esc(p.href)}">${esc(p.name)}</a></th><td>${p.tries}問<span class="r-ex-sub">${p.sets}セット</span></td><td>${p.correct}問<span class="r-ex-sub">${pct(p.correct / p.tries)}</span></td><td>${
          p.weak ? `${esc(p.weak.kind)}<span class="r-ex-sub">${p.weak.n}問中 ${p.weak.ok}問 正解</span>` : '<span class="r-none">とくになし</span>'
        }</td></tr>`,
    )
    .join('')}</tbody></table>`;
}

export function recentHtml(cat: RecCatalog, items: Item[], empty: string) {
  const ev = recent(cat, items);
  if (!ev.length) return empty;
  return `<ol class="r-recent">${ev
    .map((e) => `<li><span class="r-time">${fmtTime(e.at)}</span><span class="rk">${e.kind}</span><a href="${e.href}">${esc(e.title)}</a><span class="rw">${esc(e.what)}</span></li>`)
    .join('')}</ol>`;
}

// ================ グラフ（自分の記録と、教員の一覧の1人の記録で使う） ================
//   色：正解はサイトの紺（--c-ok）、まちがいは同じ青の明るい段（--c-ng）。色だけに頼らず、凡例・数字・表でも読めるようにする
const WD = ['日', '月', '火', '水', '木', '金', '土'];
const md = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
const swatch = (c: string) => `<i class="sw ${c}" aria-hidden="true"></i>`;
/** ツールチップの中身（ページに入れるときは textContent で入れる） */
type Tip = { v: string; l: string; rows?: [string, string][]; extra?: string[] };
const tipAttr = (t: Tip) => `data-tip="${esc(JSON.stringify(t))}"`;

/** まとめの数字（タイル）。reviewHref を渡すと「間違えた問題」から解き直しに行ける（本人の画面だけ） */
export function tilesHtml(S: ReturnType<typeof summarize>, reviewHref?: string) {
  const q = S.quiz;
  const solved = q.answered - q.pending;
  const w = (n: number, t: number) => (t ? (n / t) * 100 : 0);
  const meter = (n: number, t: number, label: string) =>
    `<span class="r-meter" role="img" aria-label="${esc(label)}"><span style="width:${w(n, t)}%"></span></span>`;
  const seg = `<span class="r-seg" role="img" aria-label="${esc(`全${q.total}問のうち、解けた ${solved}問・間違えた問題 ${q.pending}問・まだ ${q.total - q.answered}問`)}">${
    solved ? `<span class="ok" style="width:${w(solved, q.total)}%"></span>` : ''
  }${q.pending ? `<span class="ng" style="width:${w(q.pending, q.total)}%"></span>` : ''}<span class="rest"></span></span>`;
  const wrong = `<p class="t-h">間違えた問題</p><p class="t-v"><b>${q.pending}</b>問</p><p class="t-s">${
    q.pending ? (reviewHref ? '<span class="t-go">解き直す →</span>' : '2回続けて正解すると外れる') : 'ありません'
  }</p>`;
  return `
    <ul class="r-tiles">
      <li class="r-tile"><p class="t-h">クイズ</p><p class="t-v"><b>${q.answered}</b>／${q.total}問</p>${seg}<p class="t-s"><span class="nw">${swatch('ok')}解けた ${solved}</span> <span class="nw">${swatch('ng')}間違えた ${q.pending}</span></p></li>
      <li class="r-tile"><p class="t-h">正答率</p><p class="t-v"><b>${q.rate === null ? '—' : Math.round(q.rate * 100)}</b>${q.rate === null ? '' : '%'}</p>${meter(q.correct, q.tries, `正答率 ${pct(q.rate)}`)}<p class="t-s"><span class="nw">正解 ${q.correct}回</span> ／ <span class="nw">解いた ${q.tries}回</span></p></li>
      <li>${reviewHref ? `<a class="r-tile${q.pending ? ' warn' : ''}" href="${reviewHref}">${wrong}</a>` : `<div class="r-tile${q.pending ? ' warn' : ''}">${wrong}</div>`}</li>
      <li class="r-tile"><p class="t-h">謎解き</p><p class="t-v"><b>${S.nazo.done}</b>／${S.nazo.total}章</p>${meter(S.nazo.done, S.nazo.total, `クリアした章 ${S.nazo.done}／${S.nazo.total}`)}<p class="t-s">クリアした章</p></li>
      <li class="r-tile"><p class="t-h">しくみを学ぶ</p><p class="t-v"><b>${S.lab.done}</b>／${S.lab.total}</p>${meter(S.lab.done, S.lab.total, `クリアしたミッション ${S.lab.done}／${S.lab.total}`)}<p class="t-s">クリアしたミッション</p></li>
    </ul>`;
}

/** 日ごとの学習（直近 days 日。今日が最後） */
export function activity(cat: RecCatalog, items: Item[], days = 28, now = new Date()) {
  const list: { date: Date; ok: number; ng: number; other: string[] }[] = [];
  const byKey = new Map<string, (typeof list)[number]>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const x = { date: d, ok: 0, ng: 0, other: [] as string[] };
    list.push(x);
    byKey.set(dayOf(d.toISOString()), x);
  }
  for (const it of items) {
    if (it.kind === 'quiz') {
      for (const [qid, l] of Object.entries(it.data.q)) {
        if (!(qid in cat.valid.quiz)) continue;
        for (const a of l) {
          const d = byKey.get(dayOf(a.at));
          if (d) a.ok ? d.ok++ : d.ng++;
        }
      }
    } else if (it.kind === 'nazo') {
      const q = cat.quests.find((x) => x.id === it.ref);
      if (!q) continue;
      for (const [c, at] of Object.entries(it.data.ch)) byKey.get(dayOf(at))?.other.push(`謎解き「${q.title}」第${c}章クリア`);
    } else if (it.kind === 'exam') {
      const e = cat.exams.find((x) => x.id === it.ref);
      if (!e) continue;
      for (const t of it.data.t) byKey.get(dayOf(t.at))?.other.push(`共通テスト演習「${e.title}」${examScore(t)}／${e.blanks.length} 正解`);
    } else if (it.kind === 'pattern') {
      const p = cat.patterns.find((x) => x.id === it.ref);
      if (!p) continue;
      for (const g of bySet(it.data.p)) byKey.get(dayOf(g.at))?.other.push(`パターン「${p.name}」${g.n}問中 ${g.ok}問 正解`);
    } else {
      const l = cat.labs.find((x) => x.id === it.ref);
      if (!l) continue;
      const per = new Map<string, number>();
      for (const at of Object.values(it.data.m)) per.set(dayOf(at), (per.get(dayOf(at)) ?? 0) + 1);
      for (const [k, n] of per) byKey.get(k)?.other.push(`ミッション ${n}つクリア`);
    }
  }
  return list;
}

/** 日ごとの学習のグラフ：クイズを解いた数（正解とまちがいの積み上げ）。謎解き・ミッションをクリアした日には ○ */
export function activityHtml(cat: RecCatalog, items: Item[], days = 28) {
  const list = activity(cat, items, days);
  const max = Math.max(1, ...list.map((d) => d.ok + d.ng));
  const step = [1, 2, 5, 10, 20, 50, 100, 200].find((s) => max / s <= 4) ?? 500;
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const ok = list.reduce((a, d) => a + d.ok, 0);
  const all = list.reduce((a, d) => a + d.ok + d.ng, 0);
  const active = list.filter((d) => d.ok + d.ng || d.other.length).length;
  const h = (n: number) => `${(n / top) * 100}%`;
  const dayName = (d: Date) => `${d.getMonth() + 1}月${d.getDate()}日（${WD[d.getDay()]}）`;
  const slots = list
    .map((d) => {
      const tip: Tip = { v: `${d.ok + d.ng}問`, l: dayName(d.date), rows: [['ok', `正解 ${d.ok}問`], ['ng', `まちがい ${d.ng}問`]], extra: d.other };
      return `<div class="ac-slot" ${tipAttr(tip)}><div class="ac-col">${d.ng ? `<i class="ng" style="height:${h(d.ng)}"></i>` : ''}${
        d.ok ? `<i class="ok" style="height:${h(d.ok)}"></i>` : ''
      }</div>${d.other.length ? '<b class="ac-dot"></b>' : ''}</div>`;
    })
    .join('');
  const xs = list.map((d, i) => (i % 7 === 0 || i === list.length - 1 ? `<span style="left:${((i + 0.5) / list.length) * 100}%">${i === list.length - 1 ? '今日' : md(d.date)}</span>` : '')).join('');
  const rows = list
    .filter((d) => d.ok + d.ng || d.other.length)
    .reverse()
    .map((d) => `<tr><th scope="row">${dayName(d.date)}</th><td class="num">${d.ok}</td><td class="num">${d.ng}</td><td>${esc(d.other.join('、'))}</td></tr>`)
    .join('');
  return `
    <figure class="r-chart">
      <p class="r-sum">学習した日 <b>${active}</b>日　解いた <b>${all}</b>問　正答率 <b>${pct(all ? ok / all : null)}</b></p>
      <p class="r-legend">${swatch('ok')}正解　${swatch('ng')}まちがい　<i class="sw dot" aria-hidden="true"></i>クイズ以外の学習</p>
      <div class="ac" tabindex="0" role="group" aria-label="この${days / 7}週間に、クイズを解いた数（左右のキーで日を選ぶ。表で見ることもできます）">
        <div class="ac-y" aria-hidden="true">${ticks.map((v) => `<span style="bottom:${h(v)}">${v}</span>`).join('')}</div>
        <div class="ac-plot">
          ${ticks.map((v) => `<i class="ac-grid" style="bottom:${h(v)}"></i>`).join('')}
          <div class="ac-cols">${slots}</div>
        </div>
        <div class="ac-x" aria-hidden="true">${xs}</div>
      </div>
      <details class="r-table"><summary>表で見る</summary>${
        rows
          ? `<table><thead><tr><th scope="col">日</th><th scope="col">正解</th><th scope="col">まちがい</th><th scope="col">クイズ以外の学習</th></tr></thead><tbody>${rows}</tbody></table>`
          : '<p class="r-note">この期間の記録はありません。</p>'
      }</details>
    </figure>`;
}

/** 細かい分野ごとの正答率（名前・棒・数字の一覧）。点線は全体の正答率 */
export function topicRatesHtml(cat: RecCatalog, S: ReturnType<typeof summarize>) {
  const all = S.quiz.rate;
  const ref = all === null ? '' : `<i class="tr-ref" style="left:${all * 100}%"></i>`;
  const head = all === null ? '' : `<div class="tr-row tr-head" aria-hidden="true"><span></span><span class="tr-bar"><span class="tr-reflabel" style="left:${all * 100}%">全体 ${pct(all)}</span></span><span></span><span></span></div>`;
  const groups = cat.units
    .filter((u) => u.topics.length)
    .map((u) => {
      const rows = u.topics
        .map((t) => {
          const ids = cat.questions.filter((q) => q.unit === u.no && q.topic === t).map((q) => q.id);
          const s = quizSummary(S.byQ, ids);
          const tip: Tip = {
            v: s.rate === null ? 'まだ' : pct(s.rate),
            l: t,
            rows: [['', `正解 ${s.correct}回 ／ 解いた ${s.tries}回`], ['', `解いた問題 ${s.answered}／${s.total}問`], ...(s.pending ? ([['', `間違えた問題 ${s.pending}問`]] as [string, string][]) : [])],
          };
          return `<div class="tr-row${s.rate === null ? ' none' : ''}" ${tipAttr(tip)}>
            <span class="tr-name">${u.sec[t] ? `<span class="tr-sec">第${u.sec[t]}節</span> ` : ''}${esc(t)}</span>
            <span class="tr-bar"><span class="tr-track"><span style="width:${(s.rate ?? 0) * 100}%"></span></span>${ref}</span>
            <span class="tr-fig">${s.rate === null ? '—' : pct(s.rate)}</span>
            <span class="tr-n">${s.tries ? `${s.tries}回` : 'まだ'}</span>
          </div>`;
        })
        .join('');
      return `<p class="tr-unit">${esc(unitName(cat, u.no))}</p>${rows}`;
    })
    .join('');
  return `<div class="tr">${head}${groups}</div>`;
}

// ---------------- ツールチップ（マウスを乗せる・指でふれる・左右のキー） ----------------
let tipBox: HTMLDivElement | null = null;
let tipAt: HTMLElement | null = null; // 吹き出しを出している要素
function tipEl() {
  if (!tipBox) {
    tipBox = document.createElement('div');
    tipBox.className = 'r-tip';
    tipBox.setAttribute('role', 'tooltip');
    tipBox.hidden = true;
    document.body.append(tipBox);
  }
  return tipBox;
}
function showTip(el: HTMLElement) {
  let t: Tip;
  try {
    t = JSON.parse(el.dataset.tip || '');
  } catch {
    return;
  }
  const box = tipEl();
  box.replaceChildren();
  const v = document.createElement('p');
  v.className = 'tv';
  v.textContent = t.v;
  const l = document.createElement('p');
  l.className = 'tl';
  l.textContent = t.l;
  box.append(v, l);
  for (const [k, text] of t.rows ?? []) {
    const r = document.createElement('p');
    r.className = 'tr-line';
    if (k) {
      const key = document.createElement('i');
      key.className = `key ${k}`;
      r.append(key);
    }
    r.append(text);
    box.append(r);
  }
  for (const text of t.extra ?? []) {
    const r = document.createElement('p');
    r.className = 'tr-line ex';
    r.textContent = text;
    box.append(r);
  }
  box.hidden = false;
  const a = el.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  const x = Math.min(Math.max(8, a.left + a.width / 2 - b.width / 2), innerWidth - b.width - 8);
  const y = a.top - b.height - 8 < 8 ? a.bottom + 8 : a.top - b.height - 8;
  box.style.left = `${x}px`;
  box.style.top = `${y}px`;
  tipAt = el;
}
function hideTip() {
  if (tipBox) tipBox.hidden = true;
  tipAt = null;
}

/** 画面を描きなおしたあとに呼ぶ（グラフにツールチップとキー操作をつける） */
export function mountCharts(root: HTMLElement) {
  hideTip();
  root.querySelectorAll<HTMLElement>('[data-tip]').forEach((el) => {
    el.addEventListener('pointerenter', () => showTip(el));
    el.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && hideTip());
  });
  root.querySelectorAll<HTMLElement>('.ac').forEach((ac) => {
    const slots = [...ac.querySelectorAll<HTMLElement>('.ac-slot')];
    let cur = slots.length - 1;
    const mark = () => {
      slots.forEach((s, i) => s.classList.toggle('on', i === cur));
      showTip(slots[cur]);
    };
    ac.addEventListener('focus', mark);
    ac.addEventListener('blur', () => {
      slots.forEach((s) => s.classList.remove('on'));
      hideTip();
    });
    ac.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      cur = e.key === 'Home' ? 0 : e.key === 'End' ? slots.length - 1 : Math.min(slots.length - 1, Math.max(0, cur + (e.key === 'ArrowLeft' ? -1 : 1)));
      mark();
    });
  });
}
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', (e) => !(e.target as Element).closest?.('[data-tip]') && hideTip());
  // スクロールしたら閉じる。ただし、キーボードでグラフを選んでいる間は、閉じずに付いていく
  // （画面の外のグラフにキーボードで移ると、ブラウザがスクロールするので、出したばかりの吹き出しが消えてしまうため）
  addEventListener(
    'scroll',
    () => {
      const f = document.activeElement;
      if (tipAt && f instanceof HTMLElement && f.classList.contains('ac') && f.contains(tipAt)) showTip(tipAt);
      else hideTip();
    },
    { passive: true },
  );
}

// ================ 書き出し（教員の一覧と、年度替わりの処理で使う） ================
/** 記録を1行に1つの形にする（クイズは1回の解答、謎解きは1つの章、しくみを学ぶは1つのミッション） */
export function recordRows(cat: RecCatalog, items: Item[]) {
  const rows: { kind: string; unit: number | string; title: string; id: string; content: string; answer: string; result: string; at: string }[] = [];
  for (const it of items) {
    if (it.kind === 'quiz')
      for (const [qid, list] of Object.entries(it.data.q)) {
        const q = cat.questions.find((x) => x.id === qid);
        if (!q) continue;
        for (const a of list) rows.push({ kind: 'クイズ', unit: q.unit, title: q.topic, id: qid, content: q.q, answer: a.a, result: a.ok ? '正解' : '不正解', at: a.at });
      }
    else if (it.kind === 'nazo') {
      const q = cat.quests.find((x) => x.id === it.ref);
      if (!q) continue;
      for (const [c, at] of Object.entries(it.data.ch)) rows.push({ kind: '謎解き', unit: q.unit, title: q.title, id: `第${c}章`, content: q.chapters[Number(c) - 1] ?? '', answer: '', result: 'クリア', at });
      if (it.data.clear) rows.push({ kind: '謎解き', unit: q.unit, title: q.title, id: '最後まで', content: '', answer: '', result: 'クリア', at: it.data.clear });
    } else if (it.kind === 'exam') {
      const e = cat.exams.find((x) => x.id === it.ref);
      if (!e) continue;
      for (const t of it.data.t)
        for (const b of e.blanks) {
          const v = t.ans[b.mark];
          if (v) rows.push({ kind: '共通テスト演習', unit: e.unit || '分野をまたぐ', title: e.title, id: `${e.id}#${b.mark}`, content: `問${b.sec} 空欄${b.mark}（${t.sec}秒）`, answer: v.a, result: v.ok ? '正解' : '不正解', at: t.at });
        }
    } else if (it.kind === 'pattern') {
      // 1問に1行。書いた値は残していないので、答えの列は空
      const p = cat.patterns.find((x) => x.id === it.ref);
      if (!p) continue;
      for (const a of it.data.p)
        rows.push({ kind: 'パターンを学ぶ', unit: p.units.join('・'), title: p.name, id: `${p.id}#${a.lv}`, content: `${a.lv}問目 ${a.kind}（${a.r}／${a.n}か所 正解）`, answer: '', result: a.ok ? '正解' : '不正解', at: a.at });
    } else {
      const l = cat.labs.find((x) => x.id === it.ref);
      if (!l) continue;
      for (const [mid, at] of Object.entries(it.data.m))
        rows.push({ kind: 'しくみを学ぶ', unit: l.unit, title: l.title, id: mid, content: l.missions.find((m) => m.id === mid)?.text ?? '', answer: '', result: 'クリア', at });
    }
  }
  return rows.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}

/** 表の文字が、Excel で式として読まれないようにする（先頭が = + - @ のとき ' をつける） */
const safeCell = (v: unknown) => {
  const t = String(v ?? '');
  return /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
};
/** CSV（UTF-8・BOM つき。Excel でそのまま開ける）。1行目は見出しとして、そのまま書く */
export function toCsv(rows: unknown[][]) {
  const cell = (v: unknown) => {
    const t = String(v ?? '');
    return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return '﻿' + rows.map((r, i) => r.map((v) => cell(i ? safeCell(v) : v)).join(',')).join('\r\n') + '\r\n';
}
/** タブ区切り（コピーして Excel に貼りつける） */
export const toTsv = (rows: unknown[][]) => rows.map((r, i) => r.map((v) => String(i ? safeCell(v) : (v ?? '')).replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\r\n');

/** 文字をファイルとして保存する（その端末に保存するだけで、どこにも送らない） */
export function downloadText(name: string, text: string, type = 'text/csv') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
/** ボタンを押したときにコピーし、ボタンの文字で結果を知らせる */
export async function copyWithFeedback(btn: HTMLButtonElement, text: string, done: string) {
  const label = btn.textContent;
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = done;
  } catch {
    btn.textContent = 'コピーできませんでした';
  }
  setTimeout(() => (btn.textContent = label), 2500);
}

/** CSV を読む（Excel で保存した Shift_JIS のファイルも読める）。1行目を見出しにする */
export async function readCsvFile(file: File) {
  const buf = await file.arrayBuffer();
  let text = new TextDecoder('utf-8').decode(buf);
  if (text.includes('�')) text = new TextDecoder('shift_jis').decode(buf);
  text = text.replace(/^﻿/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const body = rows.filter((r) => r.some((c) => c.trim() !== ''));
  const head = (body.shift() ?? []).map((h) => h.trim());
  return { head, rows: body.map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()]))) };
}
