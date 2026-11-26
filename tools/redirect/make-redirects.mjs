// 前に公開していたURL（各リポジトリの GitHub Pages）から、
// このサイトの同じ教材へ自動で移動するページを作る。
//
// 使い方: node tools/redirect/make-redirects.mjs
//   → tools/redirect/out/<前のリポジトリ名>/index.html ができる
//   それぞれを前のリポジトリの公開ファイル（index.html）と差し替える。
//   URL の後ろの ?seed=12345 などは、そのまま引き継がれる。
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SITE = 'https://zeyo-1.github.io/high-school-informatics1';
const labsDir = new URL('../../src/content/labs/', import.meta.url).pathname;
const outDir = new URL('./out/', import.meta.url).pathname;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

for (const f of readdirSync(labsDir).filter((f) => f.endsWith('.yaml'))) {
  const id = f.replace(/\.yaml$/, '');
  const yaml = readFileSync(join(labsDir, f), 'utf8');
  const oldUrl = yaml.match(/^oldUrl:\s*(\S+)/m)?.[1];
  const title = yaml.match(/^title:\s*(.+)$/m)?.[1].trim() ?? id;
  if (!oldUrl) continue;
  const repo = new URL(oldUrl).pathname.split('/').filter(Boolean)[0];
  const to = `${SITE}/labs/${id}/`;
  const html = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} は移動しました | さわってナットク！</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${to}">
<script>location.replace(${JSON.stringify(to)} + location.search + location.hash);</script>
<meta http-equiv="refresh" content="0; url=${to}">
</head>
<body style="font-family:sans-serif;line-height:1.8;padding:24px">
<p>「${esc(title)}」は「さわってナットク！ ― 高校 情報Ⅰ 動くデジタル教材」に移りました。</p>
<p><a href="${to}">新しいページを開く</a></p>
</body>
</html>
`;
  mkdirSync(join(outDir, repo), { recursive: true });
  writeFileSync(join(outDir, repo, 'index.html'), html);
  console.log(`${oldUrl} → ${to}`);
}
