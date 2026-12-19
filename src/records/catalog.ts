// 学習記録の画面で使う、教材の一覧（ビルドのときに教材のデータから作り、ページに JSON で埋めこむ）
import { getCatalog, href, fieldsHref, labHref, questHref, topicHref, examHref, patternHref } from '../lib/catalog';
import { PATTERNS } from '../lib/patterns';
import { MISSIONS } from '../scripts/codelab';
import type { ValidIds } from './core';

// ミッションのある「しくみを学ぶ」教材（教材のフォルダ名 → ミッション）
const LAB_MISSIONS: Record<string, { id: string; text: string; task: string }[]> = {
  'program-line-by-line': MISSIONS.map((m) => ({ id: m.id, text: m.text, task: `${m.step}：${m.task}` })),
};

export async function recCatalog() {
  const c = await getCatalog();
  const slugOf = (no: number, topic: string) => c.units.find((u) => u.no === no)?.topics.find((t) => t.name === topic)?.slug ?? '';
  // 細かい分野は、units.yaml の順（クイズの問題があるものだけ）
  const units = c.units.map((u) => ({
    no: u.no,
    name: u.name,
    topics: u.topics.map((t) => t.name).filter((t) => c.questionsOf(u.no).some((q) => q.topic === t)),
    sec: Object.fromEntries(u.topics.map((t, i) => [t.name, i + 1])) as Record<string, number>, // 細かい分野の名前 → 第何節か
  }));
  const questions = c.units.flatMap((u) =>
    c.questionsOf(u.no).map((q) => ({ id: q.id, unit: u.no, topic: q.topic, q: q.q, href: topicHref('quiz', u.no, slugOf(u.no, q.topic)) })),
  );
  const quests = c.quests.map((q) => ({ id: q.id, title: q.title, unit: q.unit, chapters: q.chapters.map((ch) => ch.title), href: questHref(q.id) }));
  const labs = Object.entries(LAB_MISSIONS).map(([id, missions]) => {
    const lab = c.labById(id)!;
    return { id, title: lab.title, unit: lab.unit, href: labHref(id), missions };
  });
  const exams = c.exams.map((e) => ({
    id: e.id,
    title: e.title,
    part: e.part,
    unit: e.unit ?? 0, // 0：分野をまたぐ大問
    minutes: e.minutes,
    href: examHref(e.id),
    blanks: e.sections.flatMap((s, si) => s.blanks.map((b) => ({ mark: b.mark, sec: si + 1, answer: b.answer }))),
  }));
  // パターンを学ぶ：何問目ごとの種類（「配列／実行回数」のように2種類あるものは分ける）
  const patterns = PATTERNS.map((p) => ({ id: p.id, name: p.name, units: [...p.units], href: patternHref(p.id), kinds: p.kinds.map((k) => k.split('／')) }));
  const valid: ValidIds = {
    quiz: Object.fromEntries(questions.map((q) => [q.id, q.unit])),
    nazo: Object.fromEntries(quests.map((q) => [q.id, q.chapters.length])),
    lab: Object.fromEntries(labs.map((l) => [l.id, l.missions.map((m) => m.id)])),
    exam: Object.fromEntries(exams.map((e) => [e.id, e.blanks.map((b) => b.mark)])),
    pattern: Object.fromEntries(patterns.map((p) => [p.id, p.kinds])),
  };
  // 画面の中で作るリンク（試作ページでは、ここも試作ページのファイルにおきかわる）
  const links = { me: href('records/'), review: href('records/review/'), teacher: href('records/teacher/'), yearend: href('records/yearend/'), quiz: fieldsHref(), nazo: href('nazo/'), labs: fieldsHref(), exams: href('exams/') };
  return { units, questions, quests, labs, exams, patterns, valid, links };
}
export type RecCatalog = Awaited<ReturnType<typeof recCatalog>>;

/** ページに JSON を埋めこむときの文字（</script> で切れないように） */
export const jsonForHtml = (x: unknown) => JSON.stringify(x).replace(/</g, '\\u003c');
