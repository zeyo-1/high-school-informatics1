// 教材のデータの「書き方のルール」
// ここに合わない書き方（必要な項目がない、単元の番号がちがう など）があると、
// ビルドが止まって公開されません。GitHub の Actions タブに赤い×が出ます。
import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

// 学習指導要領「情報Ⅰ」の内容 (1)〜(4)。サイトでは「分野」と呼ぶ
const unitNo = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);

// 分野（src/content/units.yaml）
const units = defineCollection({
  loader: file('src/content/units.yaml'),
  schema: z.object({
    no: unitNo,
    name: z.string(), // 学習指導要領での名前
    plain: z.string(), // ふつうの言葉での一言
    // 分野の中の「細かい分野」（並べる順）。name は用語・教材の topic に書く名前、slug は URL に使う名前
    topics: z
      .array(
        z.object({
          name: z.string(),
          slug: z.string().regex(/^[a-z0-9-]+$/, 'slug は英小文字・数字・ハイフンだけで書いてください'),
        }),
      )
      .default([]),
  }),
});

// さわって学ぶ教材（src/content/labs/*.yaml。ファイル名がそのまま URL になる）
//   例：tcp-and-udp.yaml → /labs/tcp-and-udp/（中身は public/labs/tcp-and-udp/）
const labs = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/labs' }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    catch: z.string(), // 一覧に出す一文
    unit: unitNo,
    alsoUnits: z.array(unitNo).default([]), // 関連する分野
    topic: z.string(), // units.yaml の topics の name のどれか
    order: z.number(), // 分野の中でのおすすめの順
    learn: z.array(z.string()).min(1), // この教材でわかること
    minutes: z.number().optional(), // 目安の時間（分）
    notes: z.array(z.string()).default([]), // 使う前に知っておくこと（音が出る など）
    before: z.string().optional(), // 先にやっておくとよい教材（ファイル名）
    teacher: z
      .object({
        tips: z.array(z.string()).default([]),
        params: z.array(z.object({ key: z.string(), desc: z.string() })).default([]),
      })
      .default({ tips: [], params: [] }),
    oldUrl: z.url().optional(), // 前に公開していた URL
  }),
});

// 用語（src/content/terms/<分野の番号>.yaml。1分野1ファイル）
const terms = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/terms' }),
  schema: z.object({
    unit: unitNo,
    terms: z
      .array(
        z.object({
          term: z.string(),
          reading: z.string().optional(),
          en: z.string().optional(),
          topic: z.string(),
          desc: z.string(),
          labs: z.array(z.string()).default([]),
        }),
      )
      .min(1),
  }),
});

// クイズ（src/content/quizzes/<分野の番号>.yaml。1分野1ファイル）
const quizzes = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/quizzes' }),
  schema: z.object({
    unit: unitNo,
    questions: z
      .array(
        z
          .object({
            q: z.string(),
            topic: z.string(), // units.yaml の topics の name のどれか（細かい分野）
            choices: z.array(z.string()).min(2).max(6),
            answer: z.string(),
            explain: z.string(),
            terms: z.array(z.string()).default([]),
            lab: z.string().optional(),
          })
          .refine((x) => x.choices.includes(x.answer), {
            message: 'answer（正解）が choices（選択肢）の中にありません。同じ文字で書いてください',
          }),
      )
      .min(1),
  }),
});

// 謎解き（src/content/quests/*.yaml。ファイル名がそのまま URL になる：/nazo/play/<ファイル名>/）
//   1つのクエストは、いくつかの「章」でできていて、章が変わるときにアイキャッチ（小休憩）の画面が出る。
//   章の中の steps は、上から順に1つずつ進む。書き方は quests/recipe-and-three-keys.yaml を参照
const step = z.union([
  // セリフ（who を書かないとナレーション）
  z.object({ who: z.string().optional(), text: z.string() }).strict(),
  // 背景を変える
  z.object({ scene: z.string() }).strict(),
  // 画面に出すキャラ（cast の名前。左から順に、2人まで）
  z.object({ show: z.array(z.string()).max(2) }).strict(),
  // 選択問題。正解の選択肢に ok: true。reply は選んだときの返事
  z
    .object({
      choice: z.object({
        q: z.string(),
        hint: z.string().optional(),
        options: z.array(z.object({ text: z.string(), ok: z.boolean().default(false), reply: z.string() })).min(2),
      }),
    })
    .strict()
    .refine((x) => x.choice.options.some((o) => o.ok), { message: 'choice の options に、ok: true の正解が1つもありません' }),
  // 五十音ずらしの暗号を、ずらす数を変えながら読む道具
  z
    .object({
      caesar: z.object({
        q: z.string(),
        cipher: z.string(), // 暗号文（カタカナ）
        shift: z.number().int().min(0).max(10), // 正しいずらす数（鍵）
        plain: z.string(), // 正しく読んだときの文（ビルドのときに合っているか確かめる）
        hint: z.string().optional(),
        ok: z.string(), // 正しく読めたときの返事
      }),
    })
    .strict(),
  // 1つずつ確かめるボタン（電子署名の確認など）。全部確かめると先に進める
  z
    .object({
      check: z.object({
        q: z.string(),
        button: z.string(),
        items: z.array(z.object({ label: z.string(), body: z.string(), result: z.string(), ok: z.boolean() })).min(1),
      }),
    })
    .strict(),
  // 相談タイム（ペアで話し合う）。seconds はタイマーの秒数（書かないと45秒）。時間の前でも先に進める
  z.object({ talk: z.string(), seconds: z.number().int().min(10).max(180).optional() }).strict(),
  // 用語カード（同じ分野の用語集から説明を出す）
  z.object({ term: z.string() }).strict(),
]);

const quests = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/quests' }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    type: z.literal('novel'), // ゲームの型（いまはノベル型だけ）
    unit: unitNo,
    topic: z.string(), // units.yaml の topics の name のどれか
    order: z.number().default(1),
    minutes: z.number(), // 目安の時間（分）
    summary: z.string(), // 一覧に出す紹介
    learn: z.array(z.string()).min(1), // このクエストでわかること
    password: z.string(), // クリアの合言葉（先生が確かめる）
    labs: z.array(z.string()).default([]), // 関係する「さわって学ぶ」教材
    cast: z.record(
      z.string(),
      z.object({
        name: z.string(),
        sprite: z.enum(['robot', 'chef', 'cook', 'owl']), // ドット絵（部品に入っているもの）
      }),
    ),
    chapters: z.array(z.object({ title: z.string(), steps: z.array(step).min(1) })).min(1),
  }),
});

export const collections = { units, labs, terms, quizzes, quests };
