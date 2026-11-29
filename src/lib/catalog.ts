// 分野・教材・用語・クイズのデータをまとめて読み、まちがいがないか確かめる
import { getCollection, type CollectionEntry } from 'astro:content';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export type Unit = CollectionEntry<'units'>['data'];
export type UnitNo = Unit['no'];
export type Lab = CollectionEntry<'labs'>['data'] & { id: string };
export type Term = CollectionEntry<'terms'>['data']['terms'][number] & { unit: UnitNo };
export type Question = CollectionEntry<'quizzes'>['data']['questions'][number];

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
/** サイトの中のページへのリンク（公開場所のフォルダ名を前につける） */
export const href = (path = '') => `${BASE}/${path.replace(/^\//, '')}`;
export const labHref = (id: string) => href(`labs/${id}/`);
export const termId = (term: string) => `term-${term}`;
/** 用語を学ぶ：細かい分野のページ（例：/terms/4/network/） */
export const topicHref = (unit: number, slug: string) => href(`terms/${unit}/${slug}/`);
/** 用語を学ぶ：分野を選ぶページで、その分野を開いた状態 */
export const termsFieldHref = (unit: number) => href(`terms/#${fieldAnchor(unit)}`);
export const fieldAnchor = (unit: number) => `field-${unit}`;

/** 3つの学び方 */
export const MODES = [
  {
    key: 'terms',
    mark: '語',
    label: '用語を学ぶ',
    short: '用語',
    desc: '大事な用語の意味を確かめます。一覧で読むほか、単語カードで覚えられます。',
  },
  {
    key: 'quiz',
    mark: '問',
    label: 'クイズで学ぶ',
    short: 'クイズ',
    desc: '問題を解いて、理解できたかを確かめます。答えるたびに解説が出ます。',
  },
  {
    key: 'labs',
    mark: '触',
    label: 'さわって学ぶ',
    short: 'さわって',
    desc: 'しくみを自分の手で動かして確かめます。この教材集の中心です。',
  },
] as const;
export type ModeKey = (typeof MODES)[number]['key'];
export const modeOf = (key: ModeKey) => MODES.find((m) => m.key === key)!;
/** 学び方のページ。分野を指定すると、その分野の学習ページ（用語を学ぶは、その分野を開いた選択ページ） */
export const modeHref = (key: ModeKey, unit?: number) =>
  !unit ? href(`${key}/`) : key === 'terms' ? termsFieldHref(unit) : href(`${key}/${unit}/`);

export async function getCatalog() {
  const units = (await getCollection('units')).map((u) => u.data).sort((a, b) => a.no - b.no);
  const labs: Lab[] = (await getCollection('labs'))
    .map((l) => ({ ...l.data, id: l.id }))
    .sort((a, b) => a.unit - b.unit || a.order - b.order);
  const termFiles = (await getCollection('terms')).map((t) => t.data);
  const quizFiles = (await getCollection('quizzes')).map((q) => q.data);

  // 書きまちがいを見つけたら、ビルドを止めて知らせる
  const problems: string[] = [];
  const labIds = new Set(labs.map((l) => l.id));
  const unitOf = (no: number) => units.find((u) => u.no === no);
  const topicNames = (no: number) => unitOf(no)?.topics.map((t) => t.name) ?? [];
  for (const u of units) {
    const slugs = u.topics.map((t) => t.slug);
    if (new Set(slugs).size !== slugs.length) problems.push(`units.yaml: 分野 ${u.no} の topics に同じ slug が2つ以上あります`);
  }

  for (const lab of labs) {
    const unit = unitOf(lab.unit);
    if (!unit) problems.push(`labs/${lab.id}.yaml: 分野 ${lab.unit} が units.yaml にありません`);
    else if (!topicNames(lab.unit).includes(lab.topic))
      problems.push(`labs/${lab.id}.yaml: topic「${lab.topic}」が units.yaml の分野 ${lab.unit} の topics にありません`);
    if (lab.before && !labIds.has(lab.before))
      problems.push(`labs/${lab.id}.yaml: before に書いた「${lab.before}」という教材がありません`);
    if (!existsSync(join(process.cwd(), 'public', 'labs', lab.id, 'index.html')))
      problems.push(`labs/${lab.id}.yaml: 教材の本体 public/labs/${lab.id}/index.html がありません`);
  }

  const terms: Term[] = [];
  for (const f of termFiles) {
    if (termFiles.filter((g) => g.unit === f.unit).length > 1)
      problems.push(`terms/: 分野 ${f.unit} の用語のファイルが2つ以上あります（1分野1ファイルにしてください）`);
    const unit = unitOf(f.unit);
    const seen = new Set<string>();
    for (const t of f.terms) {
      if (seen.has(t.term)) problems.push(`terms/${f.unit}.yaml: 用語「${t.term}」が2回出てきます`);
      seen.add(t.term);
      if (unit && !topicNames(f.unit).includes(t.topic))
        problems.push(`terms/${f.unit}.yaml:「${t.term}」の topic「${t.topic}」が units.yaml の分野 ${f.unit} の topics にありません`);
      for (const id of t.labs)
        if (!labIds.has(id)) problems.push(`terms/${f.unit}.yaml:「${t.term}」の labs に書いた「${id}」という教材がありません`);
      terms.push({ ...t, unit: f.unit });
    }
  }

  for (const f of quizFiles) {
    if (quizFiles.filter((g) => g.unit === f.unit).length > 1)
      problems.push(`quizzes/: 分野 ${f.unit} のクイズのファイルが2つ以上あります（1分野1ファイルにしてください）`);
    f.questions.forEach((q, i) => {
      for (const t of q.terms)
        if (!terms.some((x) => x.unit === f.unit && x.term === t))
          problems.push(`quizzes/${f.unit}.yaml: ${i + 1}問目の terms に書いた「${t}」が terms/${f.unit}.yaml にありません`);
      if (q.lab && !labIds.has(q.lab))
        problems.push(`quizzes/${f.unit}.yaml: ${i + 1}問目の lab に書いた「${q.lab}」という教材がありません`);
    });
  }

  if (problems.length) throw new Error('教材のデータにまちがいがあります:\n- ' + problems.join('\n- '));

  const labsOf = (no: number) => labs.filter((l) => l.unit === no);
  const termsOf = (no: number) => terms.filter((t) => t.unit === no);
  const questionsOf = (no: number) => quizFiles.find((f) => f.unit === no)?.questions ?? [];
  const relatedLabsOf = (no: number) => labs.filter((l) => l.alsoUnits.includes(no as UnitNo));
  /** 分野の「細かい分野」と、そこに入る用語 */
  const topicsOf = (no: number) =>
    (unitOf(no)?.topics ?? []).map((t) => ({ ...t, terms: termsOf(no).filter((x) => x.topic === t.name) }));
  /** 用語のページ内の場所へのリンク（例：/terms/4/network/#term-TCP） */
  const termHrefOf = (no: number, term: string) => {
    const t = termsOf(no).find((x) => x.term === term);
    const slug = unitOf(no)?.topics.find((x) => x.name === t?.topic)?.slug;
    return slug ? topicHref(no, slug) + '#' + encodeURIComponent(termId(term)) : termsFieldHref(no);
  };

  /** 分野ごと・学び方ごとの数（0 なら「準備中」） */
  const countOf = (mode: ModeKey, no: number) =>
    mode === 'terms' ? termsOf(no).length : mode === 'quiz' ? questionsOf(no).length : labsOf(no).length;
  const unitLabel = (mode: ModeKey) => (mode === 'terms' ? '語' : mode === 'quiz' ? '問' : '本');

  return {
    units,
    labs,
    terms,
    labById: (id: string) => labs.find((l) => l.id === id),
    labsOf,
    termsOf,
    questionsOf,
    relatedLabsOf,
    topicsOf,
    termHrefOf,
    countOf,
    /** その分野・学び方のページがあるか（さわって学ぶは、ほかの分野の関連教材だけでもページを作る） */
    hasPage: (mode: ModeKey, no: number) =>
      countOf(mode, no) > 0 || (mode === 'labs' && relatedLabsOf(no).length > 0),
    countText: (mode: ModeKey, no: number) => {
      const n = countOf(mode, no);
      if (n > 0) return `${n}${unitLabel(mode)}`;
      if (mode === 'labs' && relatedLabsOf(no).length > 0) return `関連 ${relatedLabsOf(no).length}本`;
      return '準備中';
    },
    totalText: (mode: ModeKey) => {
      const n = units.reduce((sum, u) => sum + countOf(mode, u.no), 0);
      return `全${n}${unitLabel(mode)}`;
    },
  };
}
