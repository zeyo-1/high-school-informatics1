// 端末の記録の引き継ぎ（要件 S5）と、記録の扱いを初めに見せたか（要件 S6）
//   ログインする前にこの端末で進めた分（しくみを学ぶのミッション、途中まで進めた謎解きの章）を、本人に確かめてから自分の記録に取り込む。
//   共用の端末で、ほかの人の進み具合を取り込まないように、取り込む前に一覧を見せて選んでもらう。
//   一度取り込んだ・断った分は、この端末では二度と出さない（次にログインした別の人にも出さない）
import type { Recorder } from './recorder';
import type { ValidIds } from './core';

export interface Carry {
  kind: 'lab' | 'nazo';
  ref: string; // 教材のフォルダ名・クエストのファイル名
  ids: string[]; // ミッションの ID・クリアした章（1から）
}

const HANDLED = 'sawatte.carry.v1'; // この端末で、もう取り込んだ・断った分（"lab:教材:ミッション" "nazo:クエスト:章"）
const NOTICE = 'sawatte.notice.v3'; // 記録の扱いを見せた人（ID をそのまま残さないように、短い値にして残す）

const read = (k: string) => {
  try {
    return JSON.parse(localStorage.getItem(k) ?? 'null');
  } catch {
    return null;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};
const token = (c: Carry, id: string) => `${c.kind}:${c.ref}:${id}`;

/** この端末に残っている進み具合（ログインしていないときに保存されたもの） */
export function deviceProgress(valid: ValidIds): Carry[] {
  const out: Carry[] = [];
  for (const [lab, missions] of Object.entries(valid.lab)) {
    const done: unknown = read(`sawatte.lab.${lab}`)?.done;
    const ids = Array.isArray(done) ? missions.filter((m) => done.includes(m)) : [];
    if (ids.length) out.push({ kind: 'lab', ref: lab, ids });
  }
  for (const [quest, chapters] of Object.entries(valid.nazo)) {
    // 謎解きは、次に始める章（0から）を残している。それより前の章はクリアしている
    const ch = Number(read(`sawatte.nazo.${quest}`)?.ch);
    if (Number.isInteger(ch) && ch >= 1 && ch < chapters) out.push({ kind: 'nazo', ref: quest, ids: Array.from({ length: ch }, (_, i) => String(i + 1)) });
  }
  return out;
}

/** 取り込める分：この端末の進み具合のうち、まだ取り込んでも断ってもいなくて、自分の記録にもないもの */
export function carryCandidates(rec: Recorder, valid: ValidIds): Carry[] {
  const handled = new Set<string>(read(HANDLED) ?? []);
  const items = rec.items();
  const has = (c: Carry, id: string) =>
    items.some((it) => it.ref === c.ref && ((it.kind === 'lab' && c.kind === 'lab' && id in it.data.m) || (it.kind === 'nazo' && c.kind === 'nazo' && id in it.data.ch)));
  return deviceProgress(valid)
    .map((c) => ({ ...c, ids: c.ids.filter((id) => !handled.has(token(c, id)) && !has(c, id)) }))
    .filter((c) => c.ids.length);
}

/** ログイン中に記録した分は、この端末で「取り込み済み」にする（あとで別の人がログインしても、たずねない） */
export function markRecorded(kind: Carry['kind'], ref: string, id: string) {
  const handled = new Set<string>(read(HANDLED) ?? []);
  handled.add(token({ kind, ref, ids: [] }, id));
  write(HANDLED, [...handled]);
}

/** 取り込む（take が false なら、断ったことだけを残す） */
export async function settleCarry(rec: Recorder, carries: Carry[], take: boolean) {
  const handled = new Set<string>(read(HANDLED) ?? []);
  for (const c of carries)
    for (const id of c.ids) {
      if (take) c.kind === 'lab' ? rec.labMission(c.ref, id) : rec.nazoChapter(c.ref, Number(id));
      handled.add(token(c, id));
    }
  write(HANDLED, [...handled]);
  if (take) await rec.flush();
}

// ---------------- 記録の扱いを見せたか ----------------
function short(id: string) {
  let h = 0x811c9dc5;
  for (const ch of id) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193) >>> 0;
  return h.toString(36);
}
export const noticeSeen = (userId: string) => ((read(NOTICE) ?? []) as string[]).includes(short(userId));
export function markNoticeSeen(userId: string) {
  const list: string[] = read(NOTICE) ?? [];
  if (!list.includes(short(userId))) write(NOTICE, [...list, short(userId)]);
}
