// サイト全体の設定
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readdirSync } from 'node:fs';

const site = 'https://zeyo-1.github.io';
const base = '/high-school-informatics1';

// public/labs/ の教材は Astro のページではないので、サイトマップに手で足す
const labPages = readdirSync(new URL('./public/labs/', import.meta.url), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => `${site}${base}/labs/${d.name}/`);

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  integrations: [
    sitemap({
      customPages: labPages,
      // /terms/4/ /quiz/4/ /labs/4/ などは、前のURLから移動させるためだけのページなので載せない
      filter: (page) => !/\/(terms|quiz|labs)\/\d+\/$/.test(page),
    }),
  ],
});
