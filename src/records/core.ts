// 学習記録の形と、記録から分かること（進み具合・間違えた問題）を求める関数
//   画面にも保存先にも依存しない。本番でログインと保存先を Microsoft 365 に差しかえても、このファイルは変えない
//   （要件定義書「本番では、ログインと保存先だけを差しかえる。画面と記録の形は変えない」）

// ---------------- 利用者 ----------------
export type Role = 'student' | 'teacher';
export interface User {
  id: string; // 本番：学校の Microsoft アカウントの ID
  name: string; // 表示名
  role: Role;
  // 学年・組・番号（本番では、教員だけが見られる名簿のリストから取りこむ）
  grade?: number;
  cls?: number;
  num?: number;
}
export const userLabel = (u: User) => (u.grade ? `${u.grade}年${u.cls}組${u.num}番` : u.role === 'teacher' ? '教員' : '');

// ---------------- 記録 ----------------
/** 1回の解答。a は選んだ答え（選ぶ問題は選択肢の文、並べかえの問題は並べた順） */
export interface Attempt {
  at: string; // 日時（ISO 8601）
  ok: boolean;
  a: string;
}
export interface QuizData {
  q: Record<string, Attempt[]>; // 問題の ID → 解答（古い順）
}
export interface NazoData {
  ch: Record<string, string>; // クリアした章（1から）→ クリアした日時
  clear?: string; // 最後までクリアした日時（最初の1回）
}
export interface LabData {
  m: Record<string, string>; // クリアしたミッションの ID → クリアした日時
}
/** 共通テスト演習の1回分（答え合わせをしたとき） */
export interface ExamAttempt {
  at: string; // 答え合わせをした日時
  sec: number; // かかった秒数
  ans: Record<string, { ok: boolean; a: string }>; // 空欄の記号（ア・イ…）→ 正誤と選んだ答え（選ばなかったときは ''）
}
export interface ExamData {
  t: ExamAttempt[]; // 古い順
}
/** パターンを学ぶの1問（答え合わせをしたとき）。問題は解くたびに作りかえるので、問題の中身と書いた値は残さない */
export interface PatternAttempt {
  at: string; // 答え合わせをした日時
  set: string; // そのセットを始めた日時（同じセットの問題をまとめるため）
  lv: number; // 何問目か（1から。あとほど難しい）
  kind: string; // 問題の種類（例：for を while に）
  ok: boolean; // すべて合っていたか
  r: number; // 合っていたマス（空欄）の数
  n: number; // マス（空欄）の数
}
export interface PatternData {
  p: PatternAttempt[]; // 古い順
}

interface ItemBase {
  key: string; // `${kind}:${ref}`
  ref: string; // quiz：分野の番号　nazo：クエストのファイル名　lab：教材のフォルダ名　exam：大問のファイル名　pattern：パターンの ID
  user: string; // 利用者の ID
  updated: string; // 最後に書いた日時
  etag?: string; // 保存先での版。同時に書いたときに気づくために使う
}
/** 記録の1項目。生徒1人・教材1つにつき1つ（本番では SharePoint のリストの1行）。問題ごとの結果はこの中にまとめる */
export type Item =
  | (ItemBase & { kind: 'quiz'; data: QuizData })
  | (ItemBase & { kind: 'nazo'; data: NazoData })
  | (ItemBase & { kind: 'lab'; data: LabData })
  | (ItemBase & { kind: 'exam'; data: ExamData })
  | (ItemBase & { kind: 'pattern'; data: PatternData });
export type Kind = Item['kind'];
export type ItemOf<K extends Kind> = Extract<Item, { kind: K }>;

/** 1問あたり、残しておく解答の数（これより古いものは消す） */
export const MAX_ATTEMPTS = 100;
/** 間違えた問題は、この回数だけ続けて正解すると出題から外れる */
export const NEED_STREAK = 2;
/** 共通テスト演習1題あたり、残しておく回数 */
export const MAX_EXAM_TRIES = 30;
/** パターン1つあたり、残しておく問題の数（40セット分） */
export const MAX_PATTERN_TRIES = 200;

export const itemKey = (kind: Kind, ref: string) => `${kind}:${ref}`;

export function emptyItem<K extends Kind>(kind: K, ref: string, user: string): ItemOf<K> {
  const data = kind === 'quiz' ? { q: {} } : kind === 'nazo' ? { ch: {} } : kind === 'exam' ? { t: [] } : kind === 'pattern' ? { p: [] } : { m: {} };
  return { key: itemKey(kind, ref), kind, ref, user, updated: new Date(0).toISOString(), data } as ItemOf<K>;
}

// ---------------- 正しい記録か（おかしな記録を入れない） ----------------
/** 記録してよいもの。ビルドしたときの教材のデータから作る（src/records/catalog.ts） */
export interface ValidIds {
  quiz: Record<string, number>; // 問題の ID → 分野の番号
  nazo: Record<string, number>; // クエストのファイル名 → 章の数
  lab: Record<string, string[]>; // 教材のフォルダ名 → ミッションの ID
  exam: Record<string, string[]>; // 共通テスト演習の大問のファイル名 → 空欄の記号
  pattern: Record<string, string[][]>; // パターンの ID → 何問目ごとの、問題の種類
}
const isDate = (s: unknown) => typeof s === 'string' && !Number.isNaN(Date.parse(s));

/** 保存先から読んだ項目が、記録の形に合っているか（合わないものは使わない） */
export function isItem(x: any): x is Item {
  if (!x || typeof x !== 'object' || typeof x.ref !== 'string' || typeof x.user !== 'string' || !x.data || typeof x.data !== 'object') return false;
  if (x.key !== itemKey(x.kind, x.ref)) return false;
  if (x.kind === 'quiz')
    return Object.values(x.data.q ?? {}).every(
      (l) => Array.isArray(l) && l.every((a: any) => a && isDate(a.at) && typeof a.ok === 'boolean' && typeof a.a === 'string' && a.a.length <= 500),
    );
  if (x.kind === 'nazo') return Object.entries(x.data.ch ?? {}).every(([k, v]) => /^\d+$/.test(k) && isDate(v));
  if (x.kind === 'lab') return Object.values(x.data.m ?? {}).every(isDate);
  if (x.kind === 'exam')
    return (
      Array.isArray(x.data.t) &&
      x.data.t.every(
        (t: any) =>
          t &&
          isDate(t.at) &&
          typeof t.sec === 'number' &&
          t.sec >= 0 &&
          t.ans &&
          typeof t.ans === 'object' &&
          Object.values(t.ans).every((v: any) => v && typeof v.ok === 'boolean' && typeof v.a === 'string' && v.a.length <= 500),
      )
    );
  if (x.kind === 'pattern')
    return (
      Array.isArray(x.data.p) &&
      x.data.p.every(
        (a: any) =>
          a &&
          isDate(a.at) &&
          isDate(a.set) &&
          Number.isInteger(a.lv) &&
          a.lv >= 1 &&
          a.lv <= 20 &&
          typeof a.kind === 'string' &&
          a.kind.length <= 60 &&
          typeof a.ok === 'boolean' &&
          Number.isInteger(a.r) &&
          Number.isInteger(a.n) &&
          a.r >= 0 &&
          a.r <= a.n &&
          a.n <= 200,
      )
    );
  return false;
}

// ---------------- 記録を足す ----------------
export function addAttempt(item: ItemOf<'quiz'>, qid: string, a: Attempt) {
  const list = (item.data.q[qid] ??= []);
  list.push(a);
  if (list.length > MAX_ATTEMPTS) list.splice(0, list.length - MAX_ATTEMPTS);
  item.updated = a.at;
}
export function addChapter(item: ItemOf<'nazo'>, chapter: number, at: string) {
  item.data.ch[String(chapter)] ??= at;
  item.updated = at;
}
export function addClear(item: ItemOf<'nazo'>, at: string) {
  item.data.clear ??= at;
  item.updated = at;
}
export function addMission(item: ItemOf<'lab'>, mission: string, at: string) {
  item.data.m[mission] ??= at;
  item.updated = at;
}
export function addExam(item: ItemOf<'exam'>, t: ExamAttempt) {
  item.data.t.push(t);
  if (item.data.t.length > MAX_EXAM_TRIES) item.data.t.splice(0, item.data.t.length - MAX_EXAM_TRIES);
  item.updated = t.at;
}
export function addPattern(item: ItemOf<'pattern'>, a: PatternAttempt) {
  item.data.p.push(a);
  if (item.data.p.length > MAX_PATTERN_TRIES) item.data.p.splice(0, item.data.p.length - MAX_PATTERN_TRIES);
  item.updated = a.at;
}
/** 共通テスト演習の1回分の正解数 */
export const examScore = (t: ExamAttempt) => Object.values(t.ans).filter((v) => v.ok).length;

// ---------------- 2つの端末から書いたときに合わせる ----------------
const earlier = (a?: string, b?: string) => (!a ? b : !b ? a : a < b ? a : b);
const later = (a: string, b: string) => (a > b ? a : b);
function mergeDates(a: Record<string, string>, b: Record<string, string>) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = earlier(out[k], v)!;
  return out;
}

/** 同じ項目の2つの版を合わせる（どちらの記録も消さない）。etag は b（保存先から読んだほう）のものを使う */
export function mergeItems<T extends Item>(a: T, b: T): T {
  const out = structuredClone(b);
  out.updated = later(a.updated, b.updated);
  if (out.kind === 'quiz' && a.kind === 'quiz') {
    for (const [qid, list] of Object.entries(a.data.q)) {
      const seen = new Set((out.data.q[qid] ?? []).map((x) => `${x.at}|${x.ok}|${x.a}`));
      const merged = [...(out.data.q[qid] ?? []), ...list.filter((x) => !seen.has(`${x.at}|${x.ok}|${x.a}`))];
      merged.sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
      out.data.q[qid] = merged.slice(-MAX_ATTEMPTS);
    }
  } else if (out.kind === 'nazo' && a.kind === 'nazo') {
    out.data.ch = mergeDates(a.data.ch, out.data.ch);
    const c = earlier(a.data.clear, out.data.clear);
    if (c) out.data.clear = c;
  } else if (out.kind === 'lab' && a.kind === 'lab') {
    out.data.m = mergeDates(a.data.m, out.data.m);
  } else if (out.kind === 'exam' && a.kind === 'exam') {
    const seen = new Set(out.data.t.map((x) => x.at));
    const merged = [...out.data.t, ...a.data.t.filter((x) => !seen.has(x.at))];
    merged.sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
    out.data.t = merged.slice(-MAX_EXAM_TRIES);
  } else if (out.kind === 'pattern' && a.kind === 'pattern') {
    const k = (x: PatternAttempt) => `${x.at}|${x.lv}`;
    const seen = new Set(out.data.p.map(k));
    const merged = [...out.data.p, ...a.data.p.filter((x) => !seen.has(k(x)))];
    merged.sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
    out.data.p = merged.slice(-MAX_PATTERN_TRIES);
  }
  return out;
}

// ---------------- 記録から分かること ----------------
export interface QuestionState {
  tries: number; // 解いた回数
  correct: number; // 正解した回数
  first?: boolean; // はじめて解いたときに正解したか
  last?: Attempt;
  pending: boolean; // 間違えた問題として出題に残っているか
  streak: number; // 間違えたあと、続けて正解した回数
}

/** 1問の解答の記録から、今の状態を求める。間違えると出題に残り、NEED_STREAK 回続けて正解すると外れる */
export function questionState(list: Attempt[] = []): QuestionState {
  let pending = false;
  let streak = 0;
  for (const x of list) {
    if (!x.ok) {
      pending = true;
      streak = 0;
    } else if (pending && ++streak >= NEED_STREAK) {
      pending = false;
      streak = 0;
    }
  }
  return { tries: list.length, correct: list.filter((x) => x.ok).length, first: list[0]?.ok, last: list[list.length - 1], pending, streak };
}

/** 項目の一覧から、問題ごとの解答（古い順）を集める（教材のデータにない問題は除く） */
export function attemptsByQuestion(items: Item[], valid?: ValidIds) {
  const out = new Map<string, Attempt[]>();
  for (const it of items) {
    if (it.kind !== 'quiz') continue;
    for (const [qid, list] of Object.entries(it.data.q)) {
      if (valid && !(qid in valid.quiz)) continue;
      out.set(qid, [...(out.get(qid) ?? []), ...list].sort((x, y) => (x.at < y.at ? -1 : 1)));
    }
  }
  return out;
}

/** 間違えた問題（出題に残っているもの）。問題の ID と、続けて正解した回数 */
export function pendingQuestions(items: Item[], valid?: ValidIds) {
  const out: { id: string; streak: number; last: string }[] = [];
  for (const [id, list] of attemptsByQuestion(items, valid)) {
    const s = questionState(list);
    if (s.pending) out.push({ id, streak: s.streak, last: s.last!.at });
  }
  return out;
}

/** クイズ全体のまとめ */
export function quizSummary(byQ: Map<string, Attempt[]>, ids: string[]) {
  let answered = 0;
  let tries = 0;
  let correct = 0;
  let pending = 0;
  for (const id of ids) {
    const s = questionState(byQ.get(id));
    if (s.tries) answered++;
    tries += s.tries;
    correct += s.correct;
    if (s.pending) pending++;
  }
  return { total: ids.length, answered, tries, correct, pending, rate: tries ? correct / tries : null };
}
