// サイト全体の設定
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readdirSync } from 'node:fs';

const site = 'https://zeyo-1.github.io';
const base = '/high-school-informatics1';

// 学習記録の開発版（テスト用のログインつき）。node tools/records/astro.mjs で動かすときだけ 'dev' になる。
// ふだんのビルド（GitHub Pages に公開するもの）には、ログインも記録の画面も入らない
const RECORDS = process.env.SAWATTE_RECORDS === 'dev' ? 'dev' : '';

// public/labs/ の教材は Astro のページではないので、サイトマップに手で足す
const labPages = readdirSync(new URL('./public/labs/', import.meta.url), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => `${site}${base}/labs/${d.name}/`);

// 開発版だけにある画面（自分の記録・間違えた問題・教員の一覧）
const records = {
  name: 'sawatte-records',
  hooks: {
    'astro:config:setup': ({ injectRoute }) => {
      if (!RECORDS) return;
      for (const [pattern, file] of [
        ['/records', 'me'],
        ['/records/review', 'review'],
        ['/records/teacher', 'teacher'],
        ['/records/yearend', 'yearend'],
      ])
        injectRoute({ pattern, entrypoint: `./src/records/pages/${file}.astro` });
    },
  },
};

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  // 開発版は、公開用の dist/ と混ざらないように別のフォルダに作る
  outDir: RECORDS ? './dist-records' : './dist',
  vite: { define: { __RECORDS__: JSON.stringify(RECORDS) } },
  integrations: [
    records,
    sitemap({
      customPages: labPages,
      // /terms/ /quiz/ /labs/ と /terms/4/ など、/exams/3/programming/ などは、前のURLから移動させるためだけのページなので載せない
      filter: (page) => !/\/(terms|quiz|labs)\/(\d+\/)?$/.test(page) && !/\/exams\/\d+\/[^/]+\/$/.test(page),
    }),
  ],
});
