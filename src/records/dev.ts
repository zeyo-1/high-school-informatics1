// 開発中のログインと保存先（実在しないテスト用の利用者だけ。記録はこの端末のブラウザの中にだけ保存し、外には送らない）
//   保存先は、本番の SharePoint のリストと同じふるまいをまねる：
//   - 生徒は自分の項目だけを読み書きできる。全員の記録と名簿を読めるのは教員だけ
//   - 項目ごとに版（etag）があり、読んだあとにほかの端末が書いていたら、書かずに今の項目を返す
//   - 「通信できない状態にする」と、つながらないときと同じエラーになる（送れていない記録の表示を確かめる）
import { OfflineError, type Auth, type PutResult, type Store } from './ports';
import { addAttempt, addChapter, addClear, addExam, addMission, addPattern, emptyItem, isItem, type Item, type User, type ValidIds } from './core';

export const TEST_USERS: User[] = [
  { id: 'test-s1', name: 'テスト生徒1', role: 'student', grade: 1, cls: 1, num: 1 },
  { id: 'test-s2', name: 'テスト生徒2', role: 'student', grade: 1, cls: 1, num: 2 },
  { id: 'test-s3', name: 'テスト生徒3', role: 'student', grade: 1, cls: 2, num: 1 },
  // 年度替わりの処理（卒業）を試すための3年生
  { id: 'test-s4', name: 'テスト生徒4', role: 'student', grade: 3, cls: 1, num: 1 },
  { id: 'test-s5', name: 'テスト生徒5', role: 'student', grade: 3, cls: 2, num: 1 },
  { id: 'test-t1', name: 'テスト教員', role: 'teacher' },
];
const DEFAULT_ROSTER = TEST_USERS.filter((u) => u.role === 'student');

const SESSION = 'sawatte.devauth.v1';
const SERVER = 'sawatte.devserver.v1';
const OFFLINE = 'sawatte.devserver.offline';

const get = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* 保存できなくても教材は使える */
  }
};

export const devAuth: Auth = {
  kind: 'dev',
  async current() {
    const id = get(SESSION);
    return TEST_USERS.find((u) => u.id === id) ?? null;
  },
  async signIn(hint) {
    const u = TEST_USERS.find((x) => x.id === hint) ?? null;
    if (u) set(SESSION, u.id);
    return u;
  },
  async signOut() {
    set(SESSION, null);
  },
};

// ---------------- 保存先（このブラウザの中の「仮のサーバー」） ----------------
// 利用者の ID → 項目の key → 項目。名簿（roster）は、卒業や進級を試せるように、ここに持つ（なければテスト用の生徒全員）
type Server = { seq: number; items: Record<string, Record<string, Item>>; roster?: User[] };
function readServer(): Server {
  try {
    const s = JSON.parse(get(SERVER) ?? '');
    if (s && typeof s.seq === 'number' && s.items) return s;
  } catch {}
  return { seq: 0, items: {} };
}
const writeServer = (s: Server) => set(SERVER, JSON.stringify(s));

export const isOffline = () => get(OFFLINE) === '1' || (typeof navigator !== 'undefined' && navigator.onLine === false);
export const setOffline = (on: boolean) => set(OFFLINE, on ? '1' : null);
// 本物の通信のように、少し待ってから答える
const wait = () => new Promise((r) => setTimeout(r, 60));
async function reach() {
  await wait();
  if (isOffline()) throw new OfflineError('保存先につながりません');
}
const isTeacher = (u: User) => u.role === 'teacher';

export const devStore: Store = {
  async mine(user) {
    await reach();
    return Object.values(readServer().items[user.id] ?? {}).filter(isItem);
  },
  async put(user, item): Promise<PutResult> {
    await reach();
    if (item.user !== user.id) throw new Error('ほかの人の記録は書けません');
    if (!isItem(item)) throw new Error('記録の形がちがいます');
    const s = readServer();
    const mine = (s.items[user.id] ??= {});
    const cur = mine[item.key];
    if (cur && cur.etag !== item.etag) return { ok: false, current: cur };
    if (!cur && item.etag) return { ok: false, gone: true }; // 一度保存した項目が、保存先で消されている
    const etag = String(++s.seq);
    mine[item.key] = { ...structuredClone(item), etag };
    writeServer(s);
    return { ok: true, etag };
  },
  async all(user) {
    await reach();
    if (!isTeacher(user)) throw new Error('全員の記録を見られるのは教員だけです');
    return Object.values(readServer().items).flatMap((m) => Object.values(m)).filter(isItem);
  },
  async roster(user) {
    await reach();
    if (!isTeacher(user)) throw new Error('名簿を見られるのは教員だけです');
    return structuredClone(readServer().roster ?? DEFAULT_ROSTER);
  },
  async removeRecords(user, studentId) {
    await reach();
    if (!isTeacher(user)) throw new Error('記録を消せるのは管理者だけです');
    const s = readServer();
    const n = Object.keys(s.items[studentId] ?? {}).length;
    delete s.items[studentId];
    writeServer(s);
    return n;
  },
  async removeFromRoster(user, studentIds) {
    await reach();
    if (!isTeacher(user)) throw new Error('名簿を変えられるのは管理者だけです');
    const s = readServer();
    s.roster = (s.roster ?? DEFAULT_ROSTER).filter((u) => !studentIds.includes(u.id));
    writeServer(s);
  },
};

/** 名簿の生徒を1学年上げる（開発用：進級しても前の学年の記録が見られることを確かめる） */
export function devPromote() {
  const s = readServer();
  s.roster = (s.roster ?? DEFAULT_ROSTER).map((u) => ({ ...u, grade: (u.grade ?? 0) + 1 }));
  writeServer(s);
}

// ---------------- 開発用の道具（教員の一覧の画面から使う） ----------------
/** このブラウザの仮のサーバーと、端末に残した記録を、すべて消す（記録の扱いを見せたか・取り込んだかの印も消す） */
export function devResetAll() {
  set(SERVER, null);
  set('sawatte.carry.v1', null);
  set('sawatte.notice.v2', null);
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('sawatte.rec.')) localStorage.removeItem(k);
  } catch {}
}

/** 見本の記録を入れる（テスト生徒2〜5に、ここ数週間の記録をつくる。テスト生徒1は自分で試す用に空けておく） */
export function devSeed(valid: ValidIds) {
  let x = 7;
  const rnd = () => (x = (x * 9301 + 49297) % 233280) / 233280;
  const s = readServer();
  const now = Date.now();
  const qids = Object.keys(valid.quiz);
  // [利用者, はじめの正答率, 終わりの正答率, 何日前から, 学習する日の割合]
  for (const [uid, from, to, days, often] of [
    ['test-s2', 0.6, 0.9, 25, 0.6],
    ['test-s3', 0.4, 0.6, 18, 0.35],
    ['test-s4', 0.7, 0.85, 27, 0.5],
    ['test-s5', 0.5, 0.7, 20, 0.4],
  ] as const) {
    const mine: Record<string, Item> = {};
    const item = <K extends Item['kind']>(kind: K, ref: string) => (mine[`${kind}:${ref}`] ??= emptyItem(kind, ref, uid)) as Extract<Item, { kind: K }>;
    const studyDays: number[] = [];
    for (let d = days; d >= 0; d--) if (rnd() < often) studyDays.push(d);
    for (const d of studyDays) {
      // 夕方（16時〜19時ごろ）に、3〜10問を解く（日がたつほど正答率が上がる）
      const day = new Date(now - d * 86400000);
      day.setHours(16, 0, 0, 0);
      let t = Math.min(now - 15 * 60000, day.getTime() + rnd() * 3 * 3600000);
      const skill = from + (to - from) * (1 - d / days);
      const n = 3 + Math.floor(rnd() * 8);
      for (let k = 0; k < n; k++) {
        const id = qids[Math.floor(rnd() * qids.length)];
        addAttempt(item('quiz', String(valid.quiz[id])), id, { at: new Date(Math.min(now - 1000, (t += 40000 + rnd() * 60000))).toISOString(), ok: rnd() < skill, a: '（見本）' });
      }
    }
    const at = (i: number) => {
      const day = new Date(now - studyDays[Math.min(i, studyDays.length - 1)] * 86400000);
      day.setHours(20, 0, 0, 0);
      return new Date(Math.min(now - 1000, day.getTime())).toISOString();
    };
    const quests = Object.entries(valid.nazo);
    if (quests.length && studyDays.length) {
      const [qid, chapters] = quests[0];
      const done = uid === 'test-s2' || uid === 'test-s4' ? chapters : 1;
      for (let c = 1; c <= done; c++) addChapter(item('nazo', qid), c, at(c * 2));
      if (done === chapters) addClear(item('nazo', qid), at(done * 2));
    }
    for (const [lab, ms] of Object.entries(valid.lab))
      ms.slice(0, uid === 'test-s2' || uid === 'test-s4' ? ms.length - 2 : 3).forEach((m, i) => addMission(item('lab', lab), m, at(3 + Math.floor(i / 4))));
    // 共通テスト演習：大問ごとに1〜2回（2回目のほうが少しよい）
    for (const [exam, marks] of Object.entries(valid.exam ?? {})) {
      const n = uid === 'test-s3' ? 1 : 2;
      for (let k = 0; k < n; k++) {
        const ans: Record<string, { ok: boolean; a: string }> = {};
        for (const m of marks) ans[m] = { ok: rnd() < from + (to - from) * (k / 2) + 0.05, a: '（見本）' };
        addExam(item('exam', exam), { at: at(5 + k * 4), sec: Math.round(600 + rnd() * 600 - k * 120), ans });
      }
    }
    // パターンを学ぶ：パターンごとに1〜3セット（あとの問題ほど、まちがえやすい）
    for (const [pid, levels] of Object.entries(valid.pattern ?? {})) {
      const sets = uid === 'test-s3' ? 1 : 2 + Math.floor(rnd() * 2);
      for (let k = 0; k < sets; k++) {
        const set = at(4 + k * 3);
        levels.forEach((kinds, lv) => {
          const n = 3 + Math.floor(rnd() * 6);
          const ok = rnd() < from + (to - from) * (k / 3) - lv * 0.08 + 0.1;
          const t = new Date(Math.min(now - 1000, Date.parse(set) + (lv + 1) * 90000)).toISOString();
          addPattern(item('pattern', pid), { at: t, set, lv: lv + 1, kind: kinds[Math.floor(rnd() * kinds.length)], ok, r: ok ? n : Math.floor(rnd() * n), n });
        });
      }
    }
    for (const it of Object.values(mine)) it.etag = String(++s.seq);
    s.items[uid] = mine;
  }
  writeServer(s);
}
