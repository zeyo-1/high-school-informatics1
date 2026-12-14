// 学習記録の開発版：ページで動く部分（ログイン・記録・ヘッダーのアカウント）
//   教材が出す「学習の出来事」（src/scripts/learn.ts）を聞いて、ログイン中だけ記録する。
//   ログインしていないときは、何も記録しない（今までと同じ）
import { auth, store } from './adapters';
import type { ValidIds, User } from './core';
import { pendingQuestions, userLabel } from './core';
import { Recorder } from './recorder';
import { isOffline, setOffline, TEST_USERS } from './dev';
import { carryCandidates, markNoticeSeen, markRecorded, noticeSeen, settleCarry } from './carry';
import { LEARN_EVENT, type LearnEvent } from '../scripts/learn';

export interface Session {
  user: User;
  rec: Recorder;
  valid: ValidIds;
}

function validIds(): ValidIds {
  try {
    return JSON.parse(document.querySelector('[data-rec-valid]')?.textContent || '');
  } catch {
    return { quiz: {}, nazo: {}, lab: {}, exam: {}, pattern: {} };
  }
}

let current: Promise<Session | null> | null = null;
/** 今ログインしている人の記録（ログインしていなければ null） */
export function session(): Promise<Session | null> {
  return (current ??= (async () => {
    const user = await auth.current();
    if (!user) return null;
    const valid = validIds();
    return { user, rec: new Recorder(user, store, valid), valid };
  })());
}

/** ログインの画面を開く（開発版：テスト用の利用者を選ぶ） */
export function openLogin() {
  document.querySelector<HTMLDialogElement>('[data-login]')?.showModal();
}

// ---------------- 記録する ----------------
function listen() {
  document.addEventListener(LEARN_EVENT, async (ev) => {
    const s = await session();
    if (!s) return;
    const e = (ev as CustomEvent<LearnEvent>).detail;
    const { rec } = s;
    if (e.type === 'quiz-answer') rec.quiz(e.id, e.ok, e.answer);
    else if (e.type === 'quiz-end') rec.flush();
    else if (e.type === 'nazo-chapter') {
      if (rec.nazoChapter(e.quest, e.chapter)) {
        markRecorded('nazo', e.quest, String(e.chapter));
        rec.flush();
      }
    } else if (e.type === 'nazo-clear') rec.nazoClear(e.quest) && rec.flush();
    else if (e.type === 'lab-mission') {
      if (rec.labMission(e.lab, e.mission)) {
        markRecorded('lab', e.lab, e.mission);
        rec.flush();
      }
    } else if (e.type === 'exam-end') rec.exam(e.exam, e.sec, e.answers) && rec.flush();
    else if (e.type === 'pattern-answer') rec.pattern(e.pattern, e.set, e.level, e.kind, e.ok, e.right, e.total);
    else if (e.type === 'pattern-end') rec.flush();
  });
  // ページを離れるとき・つながったときにも、送れていない記録を送る
  const flush = () => session().then((s) => s?.rec.flush());
  addEventListener('pagehide', flush);
  addEventListener('online', flush);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
}

// ---------------- ヘッダーのアカウント ----------------
function account(root: HTMLElement) {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const loginBtn = $<HTMLButtonElement>('[data-acct-login]');
  const me = $('[data-acct-me]');
  const toggle = $<HTMLButtonElement>('[data-acct-toggle]');
  const menu = $('[data-acct-menu]');
  const dlg = $<HTMLDialogElement>('[data-login]');

  loginBtn.addEventListener('click', openLogin);
  dlg.addEventListener('close', async () => {
    const id = dlg.returnValue;
    if (!id || !TEST_USERS.some((u) => u.id === id)) return;
    await auth.signIn(id);
    location.reload();
  });
  // 外側を押したら閉じる
  dlg.addEventListener('click', (e) => e.target === dlg && dlg.close(''));

  const open = (on: boolean) => {
    menu.hidden = !on;
    toggle.setAttribute('aria-expanded', String(on));
    if (!on) warn(false);
  };
  toggle.addEventListener('click', () => open(!!menu.hidden));
  document.addEventListener('click', (e) => !root.contains(e.target as Node) && open(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      open(false);
      toggle.focus();
    }
  });

  const logout = $<HTMLButtonElement>('[data-acct-logout]');
  const warnEl = $('[data-acct-warn]');
  let armed = false;
  const warn = (on: boolean) => {
    armed = on;
    warnEl.hidden = !on;
    logout.textContent = on ? 'それでもログアウトする' : 'ログアウト';
  };

  const offline = $<HTMLInputElement>('[data-acct-offline]');
  offline.checked = isOffline();

  session().then((s) => {
    if (!s) {
      loginBtn.hidden = false;
      return;
    }
    const { user, rec, valid } = s;
    me.hidden = false;
    $('[data-acct-name]').textContent = user.name;
    $('[data-acct-who]').textContent = user.name;
    $('[data-acct-sub]').textContent = userLabel(user);
    root.querySelectorAll<HTMLElement>('[data-teacher-only]').forEach((x) => (x.hidden = user.role !== 'teacher'));
    const draw = () => {
      // 送ろうとして送れなかったときだけ出す（クイズの途中など、まとめて送る前の記録は出さない）
      const n = rec.pending();
      const pend = $('[data-acct-pend]');
      pend.hidden = n === 0 || !rec.lastError;
      pend.textContent = `未送信 ${n}`;
      pend.title = `送れていない記録があります（${rec.lastError ?? ''}）。つながったら送ります。`;
      const w = pendingQuestions(rec.items(), valid).length;
      const c = $('[data-acct-review]');
      c.textContent = w ? String(w) : '';
      c.hidden = !w;
    };
    rec.onChange(draw);
    draw();

    logout.addEventListener('click', async () => {
      // 送れていない記録は、送ってみる。それでも残るときは、消えることを知らせてから
      if (!armed) await rec.flush();
      if (rec.pending() > 0 && !armed) {
        warnEl.textContent = `送れていない記録が ${rec.pending()} 件あります。ログアウトすると、この端末から消えます。`;
        warn(true);
        return;
      }
      rec.clearLocal();
      await auth.signOut();
      location.reload();
    });
    offline.addEventListener('change', () => {
      setOffline(offline.checked);
      if (!offline.checked) rec.flush();
    });

    // ---- 記録の扱い（初めてログインしたとき・メニューから）と、端末の進み具合の取り込み ----
    const notice = $<HTMLDialogElement>('[data-notice]');
    $('[data-acct-notice]').addEventListener('click', () => {
      open(false);
      $('[data-notice-first]').hidden = true;
      notice.showModal();
    });
    if (user.role === 'student')
      welcome(s).catch(() => {
        /* 案内が出せなくても、教材と記録は使える */
      });
  });

  /** 初めてログインした生徒に、記録の扱いを見せる。そのあと、この端末の進み具合があれば、取り込むかをたずねる */
  async function welcome({ user, rec, valid }: Session) {
    const notice = $<HTMLDialogElement>('[data-notice]');
    if (!noticeSeen(user.id)) {
      $('[data-notice-first]').hidden = false;
      notice.showModal();
      await new Promise((r) => notice.addEventListener('close', r, { once: true }));
      markNoticeSeen(user.id);
    }
    await rec.ready;
    const carries = carryCandidates(rec, valid);
    if (!carries.length) return;
    const names = JSON.parse(root.querySelector('[data-rec-names]')?.textContent || '{"lab":{},"nazo":{}}');
    const list = $('[data-carry-list]');
    list.replaceChildren(
      ...carries.map((c) => {
        const li = document.createElement('li');
        const k = document.createElement('span');
        k.className = 'c-k';
        k.textContent = c.kind === 'lab' ? 'しくみを学ぶ' : '謎解き';
        const t = document.createElement('span');
        t.className = 'c-t';
        t.textContent = names[c.kind]?.[c.ref] ?? c.ref;
        const n = document.createElement('span');
        n.className = 'c-n';
        n.textContent = c.kind === 'lab' ? `ミッション ${c.ids.length}つ` : `第${c.ids[c.ids.length - 1]}章までクリア`;
        li.append(k, t, n);
        return li;
      }),
    );
    const dlg = $<HTMLDialogElement>('[data-carry]');
    dlg.returnValue = '';
    dlg.showModal();
    await new Promise((r) => dlg.addEventListener('close', r, { once: true }));
    // 「入れる」「入れない」のどちらでもないとき（Esc で閉じたとき）は、次にまたたずねる
    if (dlg.returnValue === 'yes' || dlg.returnValue === 'no') await settleCarry(rec, carries, dlg.returnValue === 'yes');
  }
}

/** 開発版のページで、はじめに1回だけ呼ぶ */
export function initRecords() {
  listen();
  const root = document.querySelector<HTMLElement>('[data-acct]');
  if (root) account(root);
}
