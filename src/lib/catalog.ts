// 分野・教材・用語・クイズのデータをまとめて読み、まちがいがないか確かめる
import { hasPatternIcon, hasTopicIcon, hasUnitIcon } from './chapters';
import { richProblem } from './rich';
import { getCollection, type CollectionEntry } from 'astro:content';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ARTS, WALLS, BOARDS, SLOTS } from './art';
import { SPRITES, type SpriteName } from './pixel';
import { checkExpr } from '../scripts/battle';
import { art3dExists, lookOf } from './art3d';
import { PATTERNS, patternOf } from './patterns';

export type Unit = CollectionEntry<'units'>['data'];
export type UnitNo = Unit['no'];
export type Lab = CollectionEntry<'labs'>['data'] & { id: string };
export type Term = CollectionEntry<'terms'>['data']['terms'][number] & { unit: UnitNo };
export type Question = CollectionEntry<'quizzes'>['data']['questions'][number] & { unit: UnitNo };
export type Quest = CollectionEntry<'quests'>['data'] & { id: string };
export type Exam = CollectionEntry<'exams'>['data'] & { id: string };

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
/** サイトの中のページへのリンク（公開場所のフォルダ名を前につける） */
export const href = (path = '') => `${BASE}/${path.replace(/^\//, '')}`;
export const labHref = (id: string) => href(`labs/${id}/`);
export const questHref = (id: string) => href(`nazo/play/${id}/`);
export const examHref = (id: string) => href(`exams/play/${id}/`);
export const patternHref = (id: string) => href(`patterns/${id}/`);
/** 共通テスト演習の空欄の、記録用の ID（例：ranking-program#ア） */
export const blankId = (examId: string, mark: string) => `${examId}#${mark}`;
/** 五十音ずらしの暗号（謎解きの道具と同じ並び） */
export const KANA = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン';
export const caesarDecode = (s: string, n: number) =>
  [...s].map((c) => (KANA.includes(c) ? KANA[(KANA.indexOf(c) - n + KANA.length * 10) % KANA.length] : c)).join('');
export const termId = (term: string) => `term-${term}`;

/** 謎解きのゲームの型の名前 */
export const QUEST_TYPES = { novel: 'ノベル型', escape: '脱出ゲーム型', rpg: 'RPG型' } as const;

/**
 * 学び方。並びはメニューの順。
 *  - menu: false はメニューに出さない（謎解きは授業で使う教材として、先生向けのページから案内する）
 *  - byTopic: 分野・細かい分野ごとに並べる学び方（パターンは分野をまたぐので false）
 */
export const ALL_MODES = [
  {
    key: 'terms',
    mark: '語',
    label: '用語を学ぶ',
    short: '用語',
    unit: '語',
    desc: '大事な用語の意味を確かめます。一覧で読むほか、単語カードで覚えられます。',
    menu: true,
    byTopic: true,
  },
  {
    key: 'labs',
    mark: '触',
    label: 'しくみを学ぶ',
    short: 'しくみ',
    unit: '本',
    desc: 'しくみを自分の手で動かして確かめます。この教材集の中心です。',
    menu: true,
    byTopic: true,
  },
  {
    key: 'quiz',
    mark: '問',
    label: 'クイズで学ぶ',
    short: 'クイズ',
    unit: '問',
    desc: '問題を解いて、理解できたかを確かめます。答えるたびに解説が出ます。',
    menu: true,
    byTopic: true,
  },
  {
    key: 'patterns',
    mark: '型',
    label: 'パターンを学ぶ',
    short: 'パターン',
    unit: 'パターン',
    desc: '共通テストでよく使う考え方を、途中の値を書いたり、文を一つずつ確かめたりしながら練習します。問題は解くたびに変わります。',
    menu: true,
    byTopic: false,
  },
  {
    key: 'exams',
    mark: '試',
    label: '共通テスト演習',
    short: '演習',
    unit: '題',
    desc: '共通テストと同じ形の大問を、時間を意識して解きます。最後にまとめて答え合わせをします。',
    menu: true,
    byTopic: true,
  },
  {
    key: 'nazo',
    mark: '謎',
    label: '謎解きで学ぶ',
    short: '謎解き',
    unit: '本',
    desc: '物語の謎やクエストを、相談しながら解いて進めます。授業でペアで使うことを想定しています。',
    menu: false,
    byTopic: true,
  },
] as const;
type ModeInfo = (typeof ALL_MODES)[number];
export type ModeKey = ModeInfo['key'];
/** 分野・細かい分野ごとに並べる学び方 */
export type TopicModeKey = Extract<ModeInfo, { byTopic: true }>['key'];
export const modeOf = <K extends ModeKey>(key: K) => ALL_MODES.find((m) => m.key === key)! as Extract<ModeInfo, { key: K }>;
/**
 * 節のページ（学習ページ）のタブに並べる学び方：用語・しくみ・クイズ
 * （共通テスト演習は「共通テスト」の側から開く。謎解きはメニューに出さない）
 */
export const TOPIC_MODES = ALL_MODES.filter(
  (m): m is Extract<ModeInfo, { key: 'terms' | 'labs' | 'quiz' }> => m.key === 'terms' || m.key === 'labs' || m.key === 'quiz',
);
export type SectionModeKey = (typeof TOPIC_MODES)[number]['key'];

export const fieldAnchor = (unit: number) => `field-${unit}`;
/** 学び方のページ（パターン・共通テスト演習・謎解き）。分野を指定すると、その分野の所 */
export const modeHref = (key: ModeKey, unit?: number) => href(unit ? `${key}/#${fieldAnchor(unit)}` : `${key}/`);
/** トップの「情報Ⅰ」。分野（章）を指定すると、その章を開いた状態 */
export const fieldsHref = (unit?: number) => href(unit ? `#${fieldAnchor(unit)}` : '#joho1');
/** トップの「共通テスト」 */
export const examPrepHref = () => href('#kyotsu');
/** 任意の範囲（トップのポップアップで章・節を選び、/range/?s=… の学習ページへ） */
export const RANGE = {
  key: 'range',
  mark: '範',
  label: '任意の範囲',
  desc: '章・節を自由に選んで、その範囲の用語・しくみ・クイズをまとめて学びます。テスト前の復習に。',
} as const;
export const rangeHref = () => href('range/');
/** 大学入試センターの「過去３年分の試験問題」（リンクだけ。問題はこのサイトに載せない） */
export const PAST_EXAMS_URL = 'https://www.dnc.ac.jp/kyotsu/kakomondai/index.html';
/**
 * サイトのメニュー。トップの2つの分け方と同じ。
 *  - 情報Ⅰ：任意の範囲・第1章〜第4章 → 節（学習ページで用語・しくみ・クイズを切りかえる）
 *  - 共通テスト：パターンを学ぶ・共通テスト演習・過去問（大学入試センターへのリンク）
 */
export const MENU = [
  { key: 'joho', label: '情報Ⅰ', short: '情報Ⅰ', href: fieldsHref() },
  { key: 'kyotsu', label: '共通テスト', short: '共通テスト', href: examPrepHref() },
] as const;
export type MenuKey = (typeof MENU)[number]['key'];
/** 細かい分野の学習ページ（例：/quiz/4/network/） */
export const topicHref = (key: TopicModeKey, unit: number, slug: string) => href(`${key}/${unit}/${slug}/`);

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
  const exams: Exam[] = (await getCollection('exams'))
    .map((e) => ({ ...e.data, id: e.id }))
    .sort((a, b) => a.part - b.part || a.id.localeCompare(b.id));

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
    if (!hasUnitIcon(u.no)) problems.push(`src/lib/chapters.ts: 第${u.no}章のアイコンがありません`);
    for (const sl of slugs) if (!hasTopicIcon(sl)) problems.push(`src/lib/chapters.ts: 細かい分野「${sl}」（節）のアイコンがありません`);
  }
  for (const p of PATTERNS) if (!hasPatternIcon(p.id)) problems.push(`src/lib/chapters.ts: パターン「${p.id}」のアイコンがありません`);

  for (const lab of labs) {
    const unit = unitOf(lab.unit);
    if (!unit) problems.push(`labs/${lab.id}.yaml: 分野 ${lab.unit} が units.yaml にありません`);
    else if (!topicNames(lab.unit).includes(lab.topic)) problems.push(`labs/${lab.id}.yaml: ${badTopic(lab.unit, lab.topic)}`);
    if (lab.before && !labIds.has(lab.before))
      problems.push(`labs/${lab.id}.yaml: before に書いた「${lab.before}」という教材がありません`);
    // 本体は、public/labs/<id>/index.html（前から公開していた教材）か、src/pages/labs/<id>/index.astro（このサイトで作った教材）
    if (!existsSync(join(process.cwd(), 'public', 'labs', lab.id, 'index.html')) && !existsSync(join(process.cwd(), 'src', 'pages', 'labs', lab.id, 'index.astro')))
      problems.push(`labs/${lab.id}.yaml: 教材の本体（public/labs/${lab.id}/index.html か src/pages/labs/${lab.id}/index.astro）がありません`);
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
      const rp = richProblem(t.desc);
      if (rp) problems.push(`terms/${f.unit}.yaml:「${t.term}」の desc：${rp}`);
      // 読み方：漢字や英字をふくむ用語には reading（ふりがな）を書く。カタカナだけの用語は reading を書かず、en（英語）を書く
      if (/[\p{Script=Han}A-Za-z]/u.test(t.term)) {
        if (!t.reading) problems.push(`terms/${f.unit}.yaml:「${t.term}」に reading（読み方）を書いてください`);
      } else {
        if (t.reading) problems.push(`terms/${f.unit}.yaml:「${t.term}」はカタカナだけなので、reading は書かずに en（英語）を書いてください`);
        if (!t.en) problems.push(`terms/${f.unit}.yaml:「${t.term}」に en（英語）を書いてください`);
      }
      for (const id of t.labs)
        if (!labIds.has(id)) problems.push(`terms/${f.unit}.yaml:「${t.term}」の labs に書いた「${id}」という教材がありません`);
      terms.push({ ...t, unit: f.unit });
    }
  }

  const questionIds = new Map<string, string>();
  for (const f of quizFiles) {
    if (quizFiles.filter((g) => g.unit === f.unit).length > 1)
      problems.push(`quizzes/: 分野 ${f.unit} のクイズのファイルが2つ以上あります（1分野1ファイルにしてください）`);
    f.questions.forEach((q, i) => {
      // 学習記録は問題の id で残すので、ほかの問題と同じ id は使えない
      const dup = questionIds.get(q.id);
      if (dup) problems.push(`quizzes/${f.unit}.yaml: ${i + 1}問目の id「${q.id}」は、${dup} と同じです（ほかの問題と重ならない id にしてください）`);
      else questionIds.set(q.id, `quizzes/${f.unit}.yaml の ${i + 1}問目`);
      if (!topicNames(f.unit).includes(q.topic)) problems.push(`quizzes/${f.unit}.yaml: ${i + 1}問目の ${badTopic(f.unit, q.topic)}`);
      for (const t of q.terms)
        if (!terms.some((x) => x.unit === f.unit && x.term === t))
          problems.push(`quizzes/${f.unit}.yaml: ${i + 1}問目の terms に書いた「${t}」が terms/${f.unit}.yaml にありません`);
      if (q.lab && !labIds.has(q.lab))
        problems.push(`quizzes/${f.unit}.yaml: ${i + 1}問目の lab に書いた「${q.lab}」という教材がありません`);
    });
  }

  const SCENES = ['shop', 'night', 'kitchen', 'field', 'forest', 'bigtree', 'peak'];
  for (const qs of quests) {
    const where = `quests/${qs.id}.yaml`;
    if (!topicNames(qs.unit).includes(qs.topic)) problems.push(`${where}: ${badTopic(qs.unit, qs.topic)}`);
    for (const id of qs.labs) if (!labIds.has(id)) problems.push(`${where}: labs に書いた「${id}」という教材がありません`);

    // 脱出ゲーム型：部屋・部品・組み立て台
    const rooms = qs.rooms;
    const items = qs.items;
    const slots = qs.board?.slots ?? [];
    const slotIds = new Set(slots.map((x) => x.id));
    // ゲームの中でつくしるし（これ以外を until や need に書くと、いつまでも進めなくなる）
    const flags = new Set<string>();
    for (const id of Object.keys(items)) flags.add(`got:${id}`);
    for (const ch of qs.chapters) for (const st of ch.steps) if ('set' in st) flags.add(st.set);
    for (const [rid, room] of Object.entries(rooms))
      for (const [w, wall] of room.walls.entries()) {
        const at = `${where}: rooms の ${rid} の ${w + 1}番目の壁`;
        if (!WALLS[wall.bg]) problems.push(`${at}: bg「${wall.bg}」という壁の絵はありません（${Object.keys(WALLS).join('・')}）`);
        for (const t of wall.things) {
          if (!ARTS[t.art]) problems.push(`${at}: ${t.id} の art「${t.art}」という絵はありません`);
          if (t.take && !items[t.take]) problems.push(`${at}: ${t.id} の take「${t.take}」が items にありません`);
          if (t.open) flags.add(t.open);
          if (t.lock) flags.add(t.lock.open);
          if (t.lock?.sort) t.lock.sort.cards.forEach((c, k) => c.in > t.lock!.sort!.groups.length && problems.push(`${at}: ${t.id} の鍵の ${k + 1}枚目のカードの in が、グループの数より大きいです`));
        }
      }
    for (const [id, it] of Object.entries(items)) if (!ARTS[it.art]) problems.push(`${where}: items の ${id} の art「${it.art}」という絵はありません`);
    if (qs.board) {
      if (!BOARDS[qs.board.bg]) problems.push(`${where}: board の bg「${qs.board.bg}」という絵はありません（${Object.keys(BOARDS).join('・')}）`);
      for (const sl of slots) {
        for (const it of [sl.item].flat()) if (!items[it]) problems.push(`${where}: board の ${sl.id} の item「${it}」が items にありません`);
        if (sl.art && !SLOTS[sl.art]) problems.push(`${where}: board の ${sl.id} の art「${sl.art}」という絵はありません`);
        if (sl.done && !ARTS[sl.done]) problems.push(`${where}: board の ${sl.id} の done「${sl.done}」という絵はありません`);
        if (!sl.art && !sl.size) problems.push(`${where}: board の ${sl.id} には art か size を書いてください`);
        if (sl.need && !slotIds.has(sl.need)) problems.push(`${where}: board の ${sl.id} の need「${sl.need}」という取り付け口はありません`);
      }
    }
    for (const [rid, room] of Object.entries(rooms))
      for (const [w, wall] of room.walls.entries())
        for (const t of wall.things)
          for (const f of [t.if, t.unless, t.need]) if (f && !flags.has(f)) problems.push(`${where}: rooms の ${rid} の ${w + 1}番目の壁の ${t.id} に書いたしるし「${f}」は、どこでもつきません`);
    // 3D の絵：使う絵がそろっているか
    if (qs.art === '3d') {
      const need = new Set<string>();
      for (const c of Object.values(qs.cast)) need.add(lookOf(c.sprite, c.look));
      for (const h of qs.heroes ?? []) {
        need.add(h.look);
        need.add(`face-${h.look}`);
        // 戦いの絵（かまえ・攻撃・受けた）は、そろえて置く
        if (art3dExists(`${h.look}-battle`)) for (const p of ['attack', 'hit']) need.add(`${h.look}-${p}`);
      }
      for (const ch of qs.chapters)
        for (const st of ch.steps) {
          if ('scene' in st) need.add(`bg-${st.scene}`);
          if ('battle' in st && st.battle.enemy && qs.cast[st.battle.enemy]) {
            const look = lookOf(qs.cast[st.battle.enemy].sprite, qs.cast[st.battle.enemy].look);
            for (const n of [`${look}-dark`, `face-${look}`, `face-${look}-dark`]) need.add(n);
          }
          if ('battle' in st && st.battle.share) need.add('acorn');
        }
      need.add(`thumb-${qs.id}`);
      for (const n of need) if (!art3dExists(n)) problems.push(`${where}: 3D の絵 public/art3d/${n}.webp がありません（tools/art3d/bake.py で作れます）`);
    }
    if (qs.heroes) {
      if (!qs.hero || !qs.cast[qs.hero]) problems.push(`${where}: heroes を使うときは、hero（cast にいる主人公）も書いてください`);
      else if (qs.heroes[0].name !== qs.cast[qs.hero].name) problems.push(`${where}: heroes の最初の人の名前「${qs.heroes[0].name}」は、cast の ${qs.hero} の名前「${qs.cast[qs.hero].name}」と同じにしてください（お話の文のこの名前を、選んだ人の名前におきかえます）`);
    }
    const thumbScene = qs.thumb?.scene;
    if (thumbScene && !SCENES.includes(thumbScene) && !rooms[thumbScene]) problems.push(`${where}: thumb の scene「${thumbScene}」はありません`);

    qs.chapters.forEach((ch, c) =>
      ch.steps.forEach((st, i) => {
        const at = `${where}: ${c + 1}章の${i + 1}番目`;
        if ('who' in st && st.who && !qs.cast[st.who]) problems.push(`${at}: who「${st.who}」が cast にありません`);
        if ('show' in st) for (const w of st.show) if (!qs.cast[w]) problems.push(`${at}: show の「${w}」が cast にありません`);
        if ('scene' in st) {
          const ok = SCENES.includes(st.scene) || !!rooms[st.scene] || (st.scene === 'board' && !!qs.board);
          if (!ok) problems.push(`${at}: scene「${st.scene}」はありません（${[...SCENES, ...Object.keys(rooms), ...(qs.board ? ['board'] : [])].join('・')} から選んでください）`);
          if (st.wall !== undefined && rooms[st.scene] && st.wall >= rooms[st.scene].walls.length) problems.push(`${at}: wall ${st.wall} の壁はありません`);
        }
        if ('term' in st && !terms.some((t) => t.unit === qs.unit && t.term === st.term))
          problems.push(`${at}: term「${st.term}」が terms/${qs.unit}.yaml にありません`);
        if ('learn' in st && st.learn && !terms.some((t) => t.unit === qs.unit && t.term === st.learn))
          problems.push(`${at}: learn「${st.learn}」が terms/${qs.unit}.yaml にありません`);
        if ('caesar' in st) {
          const got = caesarDecode(st.caesar.cipher, st.caesar.shift);
          if (got !== st.caesar.plain)
            problems.push(`${at}: 暗号文「${st.caesar.cipher}」を ${st.caesar.shift} 戻すと「${got}」になり、plain「${st.caesar.plain}」と合いません`);
        }
        if ('sort' in st) st.sort.cards.forEach((x, k) => x.in > st.sort.groups.length && problems.push(`${at}: 仕分けの ${k + 1}枚目のカードの in が、グループの数より大きいです`));
        if ('room' in st) {
          if (!rooms[st.room]) problems.push(`${at}: room「${st.room}」が rooms にありません`);
          for (const f of st.until) if (!flags.has(f)) problems.push(`${at}: until に書いたしるし「${f}」は、どこでもつきません`);
        }
        if ('build' in st) for (const id of st.build.slots) if (!slotIds.has(id)) problems.push(`${at}: build の「${id}」という取り付け口が board にありません`);
        if ('battle' in st) {
          const b = st.battle;
          if (!qs.hero || !qs.cast[qs.hero]) problems.push(`${at}: battle には、クエストの hero（cast にいる勇者）が必要です`);
          const en = b.enemy ? qs.cast[b.enemy] : undefined;
          if (b.enemy && !en) problems.push(`${at}: battle の enemy「${b.enemy}」が cast にありません`);
          for (const id of b.share?.to ?? []) if (!qs.cast[id]) problems.push(`${at}: share の to「${id}」が cast にありません`);
          if (!en) {
            /* ものを分ける作戦 */
          } else if (!SPRITES[en.sprite as SpriteName]?.dark) problems.push(`${at}: battle の enemy「${b.enemy}」のドット絵（${en.sprite}）には、あやつられたときの色（dark）がありません`);
          const lines = [...b.program, ...(b.fix?.options ?? [])];
          if (b.program.some((x) => 'bad' in x)) problems.push(`${at}: battle の program に bad（書きまちがいの行）は書けません。fix の候補にだけ使えます`);
          for (const x of lines) {
            const ex = 'set' in x ? x.to : 'do' in x ? x.with : undefined;
            const why = ex !== undefined ? checkExpr(ex) : null;
            if (why) problems.push(`${at}: 作戦書の式：${why}`);
          }
          if (b.fix && b.fix.line > b.program.length) problems.push(`${at}: fix の line（${b.fix.line}）が、作戦書の行の数より大きいです`);
        }
      }),
    );
  }

  // 共通テスト演習
  const termNamesOf = (no: number) => new Set(termFiles.filter((f) => f.unit === no).flatMap((f) => f.terms.map((t) => t.term)));
  for (const e of exams) {
    const where = `exams/${e.id}.yaml`;
    if (e.unit !== undefined && !topicNames(e.unit).includes(e.topic!)) problems.push(`${where}: ${badTopic(e.unit, e.topic!)}`);
    e.sections.forEach((sec, i) =>
      sec.blanks.forEach((b) => {
        // 用語の分野：大問の分野（分野をまたぐ大問は、空欄の unit）
        const tu = e.unit ?? b.unit;
        if (b.terms.length && tu === undefined) problems.push(`${where}: 問${i + 1} の【${b.mark}】：分野をまたぐ大問で terms を書くときは、空欄に unit を書いてください`);
        if (e.unit !== undefined && b.unit !== undefined) problems.push(`${where}: 問${i + 1} の【${b.mark}】：空欄の unit は、分野をまたぐ大問だけに書きます`);
        const names = tu === undefined ? new Set<string>() : termNamesOf(tu);
        for (const t of b.terms) if (tu !== undefined && !names.has(t)) problems.push(`${where}: 問${i + 1} の【${b.mark}】の terms「${t}」が、分野 ${tu} の用語にありません`);
        if (new Set(b.choices).size !== b.choices.length) problems.push(`${where}: 問${i + 1} の【${b.mark}】の解答群に、同じ選択肢が2つ以上あります`);
        if (b.pattern && !patternOf(b.pattern)) problems.push(`${where}: 問${i + 1} の【${b.mark}】の pattern「${b.pattern}」がありません（${PATTERNS.map((p) => p.id).join('・')}）`);
      }),
    );
  }

  if (problems.length) throw new Error('教材のデータにまちがいがあります:\n- ' + problems.join('\n- '));

  const labsOf = (no: number) => labs.filter((l) => l.unit === no);
  const termsOf = (no: number) => terms.filter((t) => t.unit === no);
  const questionsOf = (no: number): Question[] => {
    const f = quizFiles.find((x) => x.unit === no);
    return f ? f.questions.map((q) => ({ ...q, unit: f.unit })) : [];
  };
  const relatedLabsOf = (no: number) => labs.filter((l) => l.alsoUnits.includes(no as UnitNo));
  const questsOf = (no: number) => quests.filter((q) => q.unit === no);
  const examsOf = (no: number) => exams.filter((e) => e.unit === no);
  /** 分野をまたぐ大問（第1問の形など）。演習の一覧の最初に出す */
  const mixedExams = exams.filter((e) => e.unit === undefined);

  /** 分野の「細かい分野」と、そこに入る用語・クイズ・教材 */
  const topicsOf = (no: number) =>
    (unitOf(no)?.topics ?? []).map((t, i) => ({
      ...t,
      sec: i + 1, // 章の中での節の番号（第1節…）
      terms: termsOf(no).filter((x) => x.topic === t.name),
      questions: questionsOf(no).filter((x) => x.topic === t.name),
      labs: labsOf(no).filter((x) => x.topic === t.name),
      quests: questsOf(no).filter((x) => x.topic === t.name),
      exams: examsOf(no).filter((x) => x.topic === t.name),
    }));
  type Topic = ReturnType<typeof topicsOf>[number];
  const itemsOf = (mode: TopicModeKey, t: Topic) =>
    mode === 'terms' ? t.terms : mode === 'quiz' ? t.questions : mode === 'labs' ? t.labs : mode === 'nazo' ? t.quests : t.exams;
  /** 細かい分野の、学び方ごとの数 */
  const topicCount = (mode: TopicModeKey, t: Topic) => itemsOf(mode, t).length;

  /** 分野の中の用語（名前から） */
  const termOf = (no: number, term: string) => termsOf(no).find((x) => x.term === term);
  /** 用語のページ内の場所へのリンク（例：/terms/4/network/#term-TCP） */
  const termHrefOf = (no: number, term: string) => {
    const t = termsOf(no).find((x) => x.term === term);
    const slug = unitOf(no)?.topics.find((x) => x.name === t?.topic)?.slug;
    return slug ? topicHref('terms', no, slug) + '#' + encodeURIComponent(termId(term)) : modeHref('terms', no);
  };

  /** 分野ごと・学び方ごとの数（0 なら「準備中」） */
  const countOf = (mode: TopicModeKey, no: number) =>
    mode === 'terms'
      ? termsOf(no).length
      : mode === 'quiz'
        ? questionsOf(no).length
        : mode === 'labs'
          ? labsOf(no).length
          : mode === 'nazo'
            ? questsOf(no).length
            : examsOf(no).length;
  const unitLabel = (mode: ModeKey) => modeOf(mode).unit;

  /** 学び方ごとに、中身のある細かい分野を順番に並べたもの（前後のページへのリンクに使う） */
  const topicSequence = (mode: TopicModeKey) =>
    units.flatMap((u) => topicsOf(u.no).filter((t) => topicCount(mode, t) > 0).map((t) => ({ ...t, no: u.no })));

  return {
    units,
    labs,
    terms,
    quests,
    labById: (id: string) => labs.find((l) => l.id === id),
    questsOf,
    exams,
    examsOf,
    mixedExams,
    labsOf,
    termsOf,
    questionsOf,
    relatedLabsOf,
    topicsOf,
    topicCount,
    topicSequence,
    termOf,
    termHrefOf,
    countOf,
    /** その分野を、その学び方で開けるか（しくみを学ぶは、ほかの分野の関連教材だけでも開ける） */
    hasPage: (mode: TopicModeKey, no: number) =>
      countOf(mode, no) > 0 || (mode === 'labs' && relatedLabsOf(no).length > 0),
    countText: (mode: TopicModeKey, no: number) => {
      const n = countOf(mode, no);
      if (n > 0) return `${n}${unitLabel(mode)}`;
      if (mode === 'labs' && relatedLabsOf(no).length > 0) return `関連 ${relatedLabsOf(no).length}本`;
      return '準備中';
    },
    topicCountText: (mode: TopicModeKey, t: Topic) => {
      const n = topicCount(mode, t);
      return n > 0 ? `${n}${unitLabel(mode)}` : '準備中';
    },
    totalText: (mode: ModeKey) => {
      const n = mode === 'patterns' ? PATTERNS.length : units.reduce((sum, u) => sum + countOf(mode, u.no), 0);
      return `全${n}${unitLabel(mode)}`;
    },
  };
}
