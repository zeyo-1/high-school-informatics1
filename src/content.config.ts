// 教材のデータの「書き方のルール」
// ここに合わない書き方（必要な項目がない、単元の番号がちがう など）があると、
// ビルドが止まって公開されません。GitHub の Actions タブに赤い×が出ます。
import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

// 学習指導要領「情報Ⅰ」の内容 (1)〜(4)
const unitNo = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);

// 単元（src/content/units.yaml）
const units = defineCollection({
  loader: file('src/content/units.yaml'),
  schema: z.object({
    no: unitNo,
    name: z.string(), // 学習指導要領での名前
    plain: z.string(), // ふつうの言葉での一言
    topics: z.array(z.string()).default([]), // 単元の中の小見出し（並べる順）
  }),
});

// 手を動かす教材（src/content/labs/*.yaml。ファイル名がそのまま URL になる）
//   例：tcp-and-udp.yaml → /labs/tcp-and-udp/（中身は public/labs/tcp-and-udp/）
const labs = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/labs' }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    catch: z.string(), // 一覧に出す一文
    unit: unitNo,
    alsoUnits: z.array(unitNo).default([]), // 関連する単元
    topic: z.string(), // units.yaml の topics のどれか
    order: z.number(), // 単元の中でのおすすめの順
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

// 読んで学ぶ教材・クイズは、ステップ3・4でここに足す
export const collections = { units, labs };
