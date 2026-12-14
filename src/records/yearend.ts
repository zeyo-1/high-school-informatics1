// 年度替わりの処理（要件 T5）：卒業生の記録を、名前のわからない形（仮名加工）にして書き出す
//   - 名前・アカウント・学年・組・番号は書き出さず、規則性のない仮の ID に置きかえる
//   - 仮の ID と生徒の対応表は作らない（書き出したあとは、だれの記録かわからない）
//   - 共通テストの結果を合わせるときは、ここで（仮名加工する前に）合わせる。本人がわかる列は書き出さない
//   - ファイルの読み書きは、このブラウザの中だけで行い、どこにも送らない
import type { RecCatalog } from './catalog';
import type { Item, User } from './core';
import { fmtStamp, recordRows, summarize } from './view';

/** 今の年度（4月はじまり） */
export const schoolYear = (d = new Date()) => (d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1);

/** 規則性のない仮の ID（P と英数字10文字）。紛らわしい文字（0・O・1・I・L）は使わない */
export function pseudoId(used: Set<string>) {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  for (;;) {
    let id = 'P';
    while (id.length < 11) {
      const b = crypto.getRandomValues(new Uint8Array(16));
      for (const x of b) if (x < 248 && id.length < 11) id += A[x % A.length]; // 248 = 31 × 8（かたよりをなくす）
    }
    if (!used.has(id)) {
      used.add(id);
      return id;
    }
  }
}

// ---------------- 共通テストの結果を合わせる ----------------
/** 本人がわかる列（名前・ふりがな・学年・組・番号・アカウント・メールなど）。書き出さない */
const IDENT = /名前|氏名|なまえ|ふりがな|フリガナ|カナ|かな|学年|組|番号|出席|学籍|生徒ID|アカウント|メール|mail|account|name|^id$/i;
const num = (s: string) => Number(String(s ?? '').normalize('NFKC').replace(/[^\d]/g, '')) || NaN;

export interface TestMatch {
  missingKeys: boolean; // 「学年」「組」「番号」の列がない
  byStudent: Map<string, Record<string, string>>; // 生徒の ID → その行
  unmatched: number; // 名簿のどの生徒にも合わなかった行
  keep: string[]; // 書き出す列
  dropped: string[]; // 本人がわかるので書き出さない列
}

/** 共通テストの結果の表（1行目に「学年」「組」「番号」）を、卒業する生徒に合わせる */
export function matchTests(students: User[], t: { head: string[]; rows: Record<string, string>[] }): TestMatch {
  const missingKeys = !['学年', '組', '番号'].every((k) => t.head.includes(k));
  const dropped = t.head.filter((h) => IDENT.test(h));
  const keep = t.head.filter((h) => h && !IDENT.test(h));
  const byStudent = new Map<string, Record<string, string>>();
  let unmatched = 0;
  if (!missingKeys)
    for (const r of t.rows) {
      const u = students.find((s) => s.grade === num(r['学年']) && s.cls === num(r['組']) && s.num === num(r['番号']));
      if (u) byStudent.set(u.id, r);
      else unmatched++;
    }
  return { missingKeys, byStudent, unmatched, keep, dropped };
}

// ---------------- 書き出す ----------------
const rate = (r: number | null) => (r === null ? '' : Math.round(r * 1000) / 1000);
const day = (iso: string | null) => (iso ? fmtStamp(iso).slice(0, 10) : '');

/** 仮名加工した2つの表（生徒ごとの表・記録の表）を作る */
export function buildExport(cat: RecCatalog, year: number, students: User[], items: Item[], tests?: TestMatch) {
  const used = new Set<string>();
  const units = cat.units.filter((u) => u.topics.length);
  const keep = tests && !tests.missingKeys ? tests.keep : [];
  const studentHead = [
    '仮ID',
    '卒業年度',
    'クイズ_解いた問題',
    'クイズ_全問',
    'クイズ_解いた回数',
    'クイズ_正解した回数',
    'クイズ_正答率',
    '間違えた問題_残り',
    ...units.flatMap((u) => [`分野${u.no}_解いた問題`, `分野${u.no}_正答率`]),
    '謎解き_クリアした章',
    '謎解き_全章',
    'しくみを学ぶ_ミッション',
    'しくみを学ぶ_全ミッション',
    '共通テスト演習_解いた大問',
    '共通テスト演習_回数',
    'パターンを学ぶ_解いた問題',
    'パターンを学ぶ_正解した問題',
    '最初の学習日',
    '最後の学習日',
    ...keep.map((k) => `共通テスト_${k}`),
  ];
  const recordHead = ['仮ID', '卒業年度', '種類', '分野', '教材', '項目ID', '内容', '答え', '正誤', '日時'];
  const studentRows: unknown[][] = [];
  const records: unknown[][] = [];
  for (const u of students) {
    const pid = pseudoId(used);
    const mine = items.filter((x) => x.user === u.id);
    const S = summarize(cat, mine);
    const rows = recordRows(cat, mine);
    const t = tests?.byStudent.get(u.id);
    studentRows.push([
      pid,
      year,
      S.quiz.answered,
      S.quiz.total,
      S.quiz.tries,
      S.quiz.correct,
      rate(S.quiz.rate),
      S.quiz.pending,
      ...units.flatMap((un) => {
        const x = S.units.find((y) => y.no === un.no)?.quiz;
        return [x?.answered ?? 0, rate(x?.rate ?? null)];
      }),
      S.nazo.done,
      S.nazo.total,
      S.lab.done,
      S.lab.total,
      S.exams.filter((e) => e.tries > 0).length,
      S.exams.reduce((a, e) => a + e.tries, 0),
      S.patterns.reduce((a, p) => a + p.tries, 0),
      S.patterns.reduce((a, p) => a + p.correct, 0),
      day(rows[0]?.at ?? null),
      day(S.last),
      ...keep.map((k) => t?.[k] ?? ''),
    ]);
    for (const r of rows) records.push([pid, year, r.kind, r.unit, r.title, r.id, r.content, r.answer, r.result, fmtStamp(r.at)]);
  }
  // 並びからも、だれかがわからないように、仮の ID の順に並べる
  const byPid = (a: unknown[], b: unknown[]) => (String(a[0]) < String(b[0]) ? -1 : String(a[0]) > String(b[0]) ? 1 : 0);
  studentRows.sort(byPid);
  records.sort((a, b) => byPid(a, b) || (String(a[9]) < String(b[9]) ? -1 : 1));
  return { students: [studentHead, ...studentRows], records: [recordHead, ...records] };
}
