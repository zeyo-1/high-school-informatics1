// 記録を端末に保存し、区切りごとに保存先へまとめて送る
//  - 答えるたびに、まず端末（localStorage）に保存する。つながらなくても消えない
//  - クイズを解き終えたとき・章やミッションをクリアしたとき・ページを離れるときに、まとめて送る（1問ごとには送らない）
//  - 送れなかった記録は端末に残して、次の機会に送る。画面には「送れていない記録」の数を出す
//  - ほかの端末が先に書いていたら、両方の記録を合わせてから書き直す（どちらの記録も消さない）
//  - ログアウトすると、この端末に残した記録を消す（共用の端末で、次の人に見えないように）
import { addAttempt, addChapter, addClear, addExam, addMission, addPattern, emptyItem, isItem, itemKey, mergeItems, type Item, type ItemOf, type Kind, type User, type ValidIds } from './core';
import { OfflineError, type Store } from './ports';

const LOCAL_PREFIX = 'sawatte.rec.v1.';
type Local = { items: Record<string, Item>; dirty: string[] };

export class Recorder {
  /** はじめに保存先から読み終わったら解決する（つながらないときも、端末の記録で解決する） */
  readonly ready: Promise<void>;
  /** 最後に送れなかった理由（送れたら null） */
  lastError: string | null = null;
  private flushing: Promise<boolean> | null = null;
  private listeners = new Set<() => void>();

  constructor(
    readonly user: User,
    private store: Store,
    private valid: ValidIds,
  ) {
    this.ready = this.pull().then(
      () => undefined,
      () => undefined,
    );
    // ほかのタブで記録が変わったら、画面を合わせる
    addEventListener('storage', (e) => e.key === this.key && this.changed());
  }

  // ---------------- 端末の中の記録 ----------------
  private get key() {
    return LOCAL_PREFIX + this.user.id;
  }
  private read(): Local {
    try {
      const L = JSON.parse(localStorage.getItem(this.key) ?? '');
      if (L && L.items && Array.isArray(L.dirty)) {
        for (const [k, v] of Object.entries(L.items)) if (!isItem(v) || (v as Item).user !== this.user.id) delete L.items[k];
        return L;
      }
    } catch {}
    return { items: {}, dirty: [] };
  }
  private write(L: Local) {
    try {
      localStorage.setItem(this.key, JSON.stringify(L));
    } catch {
      /* いっぱいで保存できなくても、教材は使える */
    }
    this.changed();
  }
  onChange(cb: () => void) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
  private changed() {
    for (const cb of this.listeners) cb();
  }

  /** この端末にある自分の記録 */
  items(): Item[] {
    return Object.values(this.read().items);
  }
  /** まだ保存先に送れていない項目の数 */
  pending(): number {
    return this.read().dirty.length;
  }
  /** この端末に残した記録を消す（ログアウトのとき） */
  clearLocal() {
    try {
      localStorage.removeItem(this.key);
    } catch {}
    this.changed();
  }

  // ---------------- 記録する（記録してよいものかを確かめてから） ----------------
  private mutate<K extends Kind>(kind: K, ref: string, fn: (it: ItemOf<K>) => void) {
    const L = this.read();
    const key = itemKey(kind, ref);
    const it = (L.items[key] ?? emptyItem(kind, ref, this.user.id)) as ItemOf<K>;
    fn(it);
    L.items[key] = it;
    if (!L.dirty.includes(key)) L.dirty.push(key);
    this.write(L);
  }
  /** クイズの1回の解答 */
  quiz(qid: string, ok: boolean, answer: string) {
    const unit = this.valid.quiz[qid];
    if (unit === undefined) return false;
    this.mutate('quiz', String(unit), (it) => addAttempt(it, qid, { at: new Date().toISOString(), ok: !!ok, a: String(answer).slice(0, 500) }));
    return true;
  }
  /** 謎解きの章をクリアした（1から数える） */
  nazoChapter(quest: string, chapter: number) {
    const n = this.valid.nazo[quest];
    if (!n || !Number.isInteger(chapter) || chapter < 1 || chapter > n) return false;
    this.mutate('nazo', quest, (it) => addChapter(it, chapter, new Date().toISOString()));
    return true;
  }
  nazoClear(quest: string) {
    if (!this.valid.nazo[quest]) return false;
    this.mutate('nazo', quest, (it) => addClear(it, new Date().toISOString()));
    return true;
  }
  /** しくみを学ぶのミッションをクリアした */
  labMission(lab: string, mission: string) {
    if (!this.valid.lab[lab]?.includes(mission)) return false;
    this.mutate('lab', lab, (it) => addMission(it, mission, new Date().toISOString()));
    return true;
  }
  /** 共通テスト演習の大問を答え合わせした（空欄の ID は「大問#ア」） */
  exam(exam: string, sec: number, answers: { id: string; ok: boolean; answer: string }[]) {
    const marks = this.valid.exam?.[exam];
    if (!marks || !Number.isFinite(sec) || sec < 0) return false;
    const ans: Record<string, { ok: boolean; a: string }> = {};
    for (const x of answers) {
      const m = x.id.startsWith(`${exam}#`) ? x.id.slice(exam.length + 1) : '';
      if (!marks.includes(m) || typeof x.ok !== 'boolean' || typeof x.answer !== 'string') return false;
      ans[m] = { ok: x.ok, a: x.answer.slice(0, 500) };
    }
    if (Object.keys(ans).length !== marks.length) return false;
    this.mutate('exam', exam, (it) => addExam(it, { at: new Date().toISOString(), sec: Math.round(sec), ans }));
    return true;
  }
  /** パターンを学ぶの1問を答え合わせした（level は1から。種類は、そのパターンのその問題に出るものだけ） */
  pattern(pattern: string, set: string, level: number, kind: string, ok: boolean, right: number, total: number) {
    const kinds = this.valid.pattern?.[pattern]?.[level - 1];
    if (!kinds?.includes(kind) || Number.isNaN(Date.parse(set)) || typeof ok !== 'boolean') return false;
    if (!Number.isInteger(right) || !Number.isInteger(total) || right < 0 || right > total || total > 200) return false;
    this.mutate('pattern', pattern, (it) => addPattern(it, { at: new Date().toISOString(), set, lv: level, kind, ok, r: right, n: total }));
    return true;
  }

  // ---------------- 保存先とやりとりする ----------------
  /** 保存先から自分の記録を読み、端末の記録と合わせる（送れていない記録は、合わせたうえで送る予定に残す） */
  async pull() {
    try {
      const remote = await this.store.mine(this.user);
      const L = this.read();
      const keys = new Set(remote.map((r) => r.key));
      for (const r of remote) {
        if (r.user !== this.user.id) continue;
        const local = L.items[r.key];
        L.items[r.key] = local && L.dirty.includes(r.key) ? mergeItems(local, r) : r;
      }
      // 保存先で消された項目（卒業・申し出による削除）は、端末からも消す。
      // 一度送った項目（版がある）だけが対象で、まだ一度も送っていない新しい項目は残して送る
      for (const [k, it] of Object.entries(L.items))
        if (!keys.has(k) && (it.etag || !L.dirty.includes(k))) {
          delete L.items[k];
          L.dirty = L.dirty.filter((d) => d !== k);
        }
      this.write(L);
      this.lastError = null;
    } catch (e) {
      this.lastError = e instanceof OfflineError ? '保存先につながりません' : String((e as Error).message ?? e);
      this.changed();
      throw e;
    }
    await this.flush();
  }

  /** 送れていない記録を、まとめて送る。全部送れたら true */
  flush(): Promise<boolean> {
    return (this.flushing ??= this.doFlush().finally(() => (this.flushing = null)));
  }
  private async doFlush(): Promise<boolean> {
    // 送っているあいだに記録が増えたら、もう一度送る（何度もくり返さないように、5回まで）
    for (let round = 0; round < 5 && this.read().dirty.length; round++)
      if (!(await this.flushOnce())) return false;
    this.lastError = null;
    this.changed();
    return true;
  }
  private async flushOnce(): Promise<boolean> {
    for (const key of [...this.read().dirty]) {
      for (let tries = 0; ; tries++) {
        const sent = this.read().items[key];
        if (!sent) break;
        const snap = JSON.stringify(sent);
        let res;
        try {
          res = await this.store.put(this.user, sent);
        } catch (e) {
          this.lastError = e instanceof OfflineError ? '保存先につながりません' : String((e as Error).message ?? e);
          this.changed();
          return false;
        }
        const L = this.read();
        const now = L.items[key];
        if (res.ok) {
          // 送っているあいだに記録が増えていたら、送る予定に残す（版は新しくする）
          if (now) now.etag = res.etag;
          if (!now || JSON.stringify({ ...now, etag: sent.etag }) === snap) L.dirty = L.dirty.filter((k) => k !== key);
          this.write(L);
          break;
        }
        // 保存先で消されていた：端末からも消す（消した記録を送り直して、よみがえらせない）
        if ('gone' in res) {
          delete L.items[key];
          L.dirty = L.dirty.filter((k) => k !== key);
          this.write(L);
          break;
        }
        // ほかの端末が先に書いていた：合わせて、保存先の版で書き直す
        if (tries >= 3) {
          this.lastError = '記録を合わせられませんでした';
          this.changed();
          return false;
        }
        L.items[key] = mergeItems(now ?? sent, res.current);
        this.write(L);
      }
    }
    return true;
  }
}
