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

export const collections = { units, labs, terms, quizzes };
