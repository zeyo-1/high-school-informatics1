// 分野・教材・用語・クイズのデータをまとめて読み、まちがいがないか確かめる
import { getCollection, type CollectionEntry } from 'astro:content';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export type Unit = CollectionEntry<'units'>['data'];
export type UnitNo = Unit['no'];
export type Lab = CollectionEntry<'labs'>['data'] & { id: string };
export type Term = CollectionEntry<'terms'>['data']['terms'][number] & { unit: UnitNo };
export type Question = CollectionEntry<'quizzes'>['data']['questions'][number];
export type Quest = CollectionEntry<'quests'>['data'] & { id: string };

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
/** サイトの中のページへのリンク（公開場所のフォルダ名を前につける） */
export const href = (path = '') => `${BASE}/${path.replace(/^\//, '')}`;
export const labHref = (id: string) => href(`labs/${id}/`);
export const questHref = (id: string) => href(`nazo/play/${id}/`);
/** 五十音ずらしの暗号（謎解きの道具と同じ並び） */
export const KANA = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン';
export const caesarDecode = (s: string, n: number) =>
  [...s].map((c) => (KANA.includes(c) ? KANA[(KANA.indexOf(c) - n + KANA.length * 10) % KANA.length] : c)).join('');
export const termId = (term: string) => `term-${term}`;

/** 3つの学び方 */
export const MODES = [
  {
    key: 'terms',
    mark: '語',
    label: '用語を学ぶ',
    short: '用語',
    unit: '語',
    desc: '大事な用語の意味を確かめます。一覧で読むほか、単語カードで覚えられます。',
  },
  {
    key: 'quiz',
    mark: '問',
    label: 'クイズで学ぶ',
    short: 'クイズ',
    unit: '問',
    desc: '問題を解いて、理解できたかを確かめます。答えるたびに解説が出ます。',
  },
  {
    key: 'labs',
    mark: '触',
    label: 'さわって学ぶ',
    short: 'さわって',
    unit: '本',
    desc: 'しくみを自分の手で動かして確かめます。この教材集の中心です。',
  },
  {
    key: 'nazo',
    mark: '謎',
    label: '謎解きで学ぶ',
    short: '謎解き',
    unit: '本',
    desc: '物語の謎やクエストを、相談しながら解いて進めます。授業でペアで使うことを想定しています。',
  },
] as const;
export type ModeKey = (typeof MODES)[number]['key'];
export const modeOf = (key: ModeKey) => MODES.find((m) => m.key === key)!;

export const fieldAnchor = (unit: number) => `field-${unit}`;
/** 学び方のページ。分野を指定すると、その分野を開いた状態の「分野を選ぶ」ページ */
export const modeHref = (key: ModeKey, unit?: number) => href(unit ? `${key}/#${fieldAnchor(unit)}` : `${key}/`);
/** 細かい分野の学習ページ（例：/quiz/4/network/） */
export const topicHref = (key: ModeKey, unit: number, slug: string) => href(`${key}/${unit}/${slug}/`);

export async function getCatalog() {
  const units = (await getCollection('units')).map((u) => u.data).sort((a, b) => a.no - b.no);
  const labs: Lab[] = (await getCollection('labs'))
    .map((l) => ({ ...l.data, id: l.id }))
    .sort((a, b) => a.unit - b.unit || a.order - b.order);
  const termFiles = (await getCollection('terms')).map((t) => t.data);
  const quizFiles = (await getCollection('quizzes')).map((q) => q.data);
  const quests: Quest[] = (await getCollection('quests'))
    .map((q) => ({ ...q.data, id: q.id }))
    .sort((a, b) => a.unit - b.unit || a.order - b.order);

  // 書きまちがいを見つけたら、ビルドを止めて知らせる
  const problems: string[] = [];
  const labIds = new Set(labs.map((l) => l.id));
  const unitOf = (no: number) => units.find((u) => u.no === no);
  const topicNames = (no: number) => unitOf(no)?.topics.map((t) => t.name) ?? [];
  const badTopic = (no: number, topic: string) =>
    `topic「${topic}」が units.yaml の分野 ${no} の topics にありません（${topicNames(no).join('・') || 'まだありません'}）`;
  for (const u of units) {
    const slugs = u.topics.map((t) => t.slug);
    if (new Set(slugs).size !== slugs.length) problems.push(`units.yaml: 分野 ${u.no} の topics に同じ slug が2つ以上あります`);
  }

  for (const lab of labs) {
    const unit = unitOf(lab.unit);
    if (!unit) problems.push(`labs/${lab.id}.yaml: 分野 ${lab.unit} が units.yaml にありません`);
    else if (!topicNames(lab.unit).includes(lab.topic)) problems.push(`labs/${lab.id}.yaml: ${badTopic(lab.unit, lab.topic)}`);
    if (lab.before && !labIds.has(lab.before))
      problems.push(`labs/${lab.id}.yaml: before に書いた「${lab.before}」という教材がありません`);
    if (!existsSync(join(process.cwd(), 'public', 'labs', lab.id, 'index.html')))
      problems.push(`labs/${lab.id}.yaml: 教材の本体 public/labs/${lab.id}/index.html がありません`);
  }

  const terms: Term[] = [];
  for (const f of termFiles) {
    if (termFiles.filter((g) => g.unit === f.unit).length > 1)
      problems.push(`terms/: 分野 ${f.unit} の用語のファイルが2つ以上あります（1分野1ファイルにしてください）`);
    const seen = new Set<string>();
    for (const t of f.terms) {
      if (seen.has(t.term)) problems.push(`terms/${f.unit}.yaml: 用語「${t.term}」が2回出てきます`);
      seen.add(t.term);
      if (!topicNames(f.unit).includes(t.topic)) problems.push(`terms/${f.unit}.yaml:「${t.term}」の ${badTopic(f.unit, t.topic)}`);
      for (const id of t.labs)
        if (!labIds.has(id)) problems.push(`terms/${f.unit}.yaml:「${t.term}」の labs に書いた「${id}」という教材がありません`);
      terms.push({ ...t, unit: f.unit });
    }
  }

  for (const f of quizFiles) {
    if (quizFiles.filter((g) => g.unit === f.unit).length > 1)
      problems.push(`quizzes/: 分野 ${f.unit} のクイズのファイルが2つ以上あります（1分野1ファイルにしてください）`);
    f.questions.forEach((q, i) => {
      if (!topicNames(f.unit).includes(q.topic)) problems.push(`quizzes/${f.unit}.yaml: ${i + 1}問目の ${badTopic(f.unit, q.topic)}`);
      for (const t of q.terms)
        if (!terms.some((x) => x.unit === f.unit && x.term === t))
          problems.push(`quizzes/${f.unit}.yaml: ${i + 1}問目の terms に書いた「${t}」が terms/${f.unit}.yaml にありません`);
      if (q.lab && !labIds.has(q.lab))
        problems.push(`quizzes/${f.unit}.yaml: ${i + 1}問目の lab に書いた「${q.lab}」という教材がありません`);
    });
  }

  const SCENES = ['shop', 'night', 'kitchen'];
  for (const qs of quests) {
    const where = `quests/${qs.id}.yaml`;
    if (!topicNames(qs.unit).includes(qs.topic)) problems.push(`${where}: ${badTopic(qs.unit, qs.topic)}`);
    for (const id of qs.labs) if (!labIds.has(id)) problems.push(`${where}: labs に書いた「${id}」という教材がありません`);
    qs.chapters.forEach((ch, c) =>
      ch.steps.forEach((st, i) => {
        const at = `${where}: ${c + 1}章の${i + 1}番目`;
        if ('who' in st && st.who && !qs.cast[st.who]) problems.push(`${at}: who「${st.who}」が cast にありません`);
        if ('show' in st) for (const w of st.show) if (!qs.cast[w]) problems.push(`${at}: show の「${w}」が cast にありません`);
        if ('scene' in st && !SCENES.includes(st.scene))
          problems.push(`${at}: scene「${st.scene}」はありません（${SCENES.join('・')} から選んでください）`);
        if ('term' in st && !terms.some((t) => t.unit === qs.unit && t.term === st.term))
          problems.push(`${at}: term「${st.term}」が terms/${qs.unit}.yaml にありません`);
        if ('caesar' in st) {
          const got = caesarDecode(st.caesar.cipher, st.caesar.shift);
          if (got !== st.caesar.plain)
            problems.push(`${at}: 暗号文「${st.caesar.cipher}」を ${st.caesar.shift} 戻すと「${got}」になり、plain「${st.caesar.plain}」と合いません`);
        }
      }),
    );
  }

  if (problems.length) throw new Error('教材のデータにまちがいがあります:\n- ' + problems.join('\n- '));

  const labsOf = (no: number) => labs.filter((l) => l.unit === no);
  const termsOf = (no: number) => terms.filter((t) => t.unit === no);
  const questionsOf = (no: number) => quizFiles.find((f) => f.unit === no)?.questions ?? [];
  const relatedLabsOf = (no: number) => labs.filter((l) => l.alsoUnits.includes(no as UnitNo));
  const questsOf = (no: number) => quests.filter((q) => q.unit === no);

  /** 分野の「細かい分野」と、そこに入る用語・クイズ・教材 */
  const topicsOf = (no: number) =>
    (unitOf(no)?.topics ?? []).map((t) => ({
      ...t,
      terms: termsOf(no).filter((x) => x.topic === t.name),
      questions: questionsOf(no).filter((x) => x.topic === t.name),
      labs: labsOf(no).filter((x) => x.topic === t.name),
      quests: questsOf(no).filter((x) => x.topic === t.name),
    }));
  type Topic = ReturnType<typeof topicsOf>[number];
  const itemsOf = (mode: ModeKey, t: Topic) =>
    mode === 'terms' ? t.terms : mode === 'quiz' ? t.questions : mode === 'labs' ? t.labs : t.quests;
  /** 細かい分野の、学び方ごとの数 */
  const topicCount = (mode: ModeKey, t: Topic) => itemsOf(mode, t).length;

  /** 用語のページ内の場所へのリンク（例：/terms/4/network/#term-TCP） */
  const termHrefOf = (no: number, term: string) => {
    const t = termsOf(no).find((x) => x.term === term);
    const slug = unitOf(no)?.topics.find((x) => x.name === t?.topic)?.slug;
    return slug ? topicHref('terms', no, slug) + '#' + encodeURIComponent(termId(term)) : modeHref('terms', no);
  };

  /** 分野ごと・学び方ごとの数（0 なら「準備中」） */
  const countOf = (mode: ModeKey, no: number) =>
    mode === 'terms'
      ? termsOf(no).length
      : mode === 'quiz'
        ? questionsOf(no).length
        : mode === 'labs'
          ? labsOf(no).length
          : questsOf(no).length;
  const unitLabel = (mode: ModeKey) => modeOf(mode).unit;

  /** 学び方ごとに、中身のある細かい分野を順番に並べたもの（前後のページへのリンクに使う） */
  const topicSequence = (mode: ModeKey) =>
    units.flatMap((u) => topicsOf(u.no).filter((t) => topicCount(mode, t) > 0).map((t) => ({ ...t, no: u.no })));

  return {
    units,
    labs,
    terms,
    quests,
    labById: (id: string) => labs.find((l) => l.id === id),
    questsOf,
    labsOf,
    termsOf,
    questionsOf,
    relatedLabsOf,
    topicsOf,
    topicCount,
    topicSequence,
    termHrefOf,
    countOf,
    /** その分野を、その学び方で開けるか（さわって学ぶは、ほかの分野の関連教材だけでも開ける） */
    hasPage: (mode: ModeKey, no: number) =>
      countOf(mode, no) > 0 || (mode === 'labs' && relatedLabsOf(no).length > 0),
    countText: (mode: ModeKey, no: number) => {
      const n = countOf(mode, no);
      if (n > 0) return `${n}${unitLabel(mode)}`;
      if (mode === 'labs' && relatedLabsOf(no).length > 0) return `関連 ${relatedLabsOf(no).length}本`;
      return '準備中';
    },
    topicCountText: (mode: ModeKey, t: Topic) => {
      const n = topicCount(mode, t);
      return n > 0 ? `${n}${unitLabel(mode)}` : '準備中';
    },
    totalText: (mode: ModeKey) => {
      const n = units.reduce((sum, u) => sum + countOf(mode, u.no), 0);
      return `全${n}${unitLabel(mode)}`;
    },
  };
}
