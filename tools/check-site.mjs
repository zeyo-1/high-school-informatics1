// ビルドしたあとのサイト（dist/）を点検する
//  - サイトの中のリンク先が、ちゃんとあるか（リンク切れ）
//  - 外部のサイトからファイルを読み込んでいないか（学校のネットワークでも動くように）
//  - public/labs/ の教材すべてに、紹介の YAML があるか
// 問題があれば一覧を出して止まる（GitHub Actions では赤い×になり、公開されない）
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const BASE = '/high-school-informatics1/';
const dist = new URL('../dist/', import.meta.url).pathname;
const root = new URL('../', import.meta.url).pathname;
const problems = [];

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)],
  );
}

function exists(urlPath) {
  const p = decodeURIComponent(urlPath.slice(BASE.length));
  const file = join(dist, p);
  if (p === '' || p.endsWith('/')) return existsSync(join(file, 'index.html'));
  return existsSync(file) && statSync(file).isFile();
}

const htmlFiles = walk(dist).filter((f) => f.endsWith('.html'));
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const where = relative(dist, file);
  // 前から公開していた教材（public/labs/ にそのまま置いたもの）の中のリンクは、教材の中で完結しているので点検しない
  const isLab = where.startsWith('labs/') && existsSync(join(root, 'public', where));

  // 外部から読み込むもの（<script src>、<link href>（stylesheet など）、<img src>、CSS の url()）
  const external = [
    ...html.matchAll(/<(?:script|img|iframe|audio|video|source)\b[^>]*\bsrc\s*=\s*["'](https?:)?\/\/[^"']+/gi),
    ...html.matchAll(/<link\b(?=[^>]*\brel\s*=\s*["'](?:stylesheet|preload|modulepreload|icon)["'])[^>]*\bhref\s*=\s*["'](https?:)?\/\/[^"']+/gi),
    ...html.matchAll(/url\(\s*["']?https?:\/\/[^)]+\)/gi),
    ...html.matchAll(/@import\s+["']https?:\/\/[^"']+/gi),
  ];
  for (const m of external) problems.push(`${where}: 外部のサイトから読み込んでいます → ${m[0].slice(0, 120)}`);

  // 教材本体のリンクは、教材の中で完結しているので点検しない
  if (isLab) continue;
  for (const m of html.matchAll(/\b(?:href|src)\s*=\s*["']([^"'#?]+)[^"']*["']/g)) {
    const url = m[1];
    if (!url.startsWith('/')) continue; // 外部リンク・相対リンクは対象外
    if (!url.startsWith(BASE)) {
      problems.push(`${where}: 公開フォルダ ${BASE} の外を指しています → ${url}`);
      continue;
    }
    if (!exists(url)) problems.push(`${where}: リンク先がありません → ${url}`);
  }
}

// public/labs/ の教材フォルダと、src/content/labs/*.yaml が1対1か
const labDirs = readdirSync(join(root, 'public/labs'), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);
const yamls = readdirSync(join(root, 'src/content/labs'))
  .filter((f) => f.endsWith('.yaml'))
  .map((f) => f.replace(/\.yaml$/, ''));
for (const d of labDirs)
  if (!yamls.includes(d)) problems.push(`public/labs/${d}/ に対応する src/content/labs/${d}.yaml がありません`);

if (problems.length) {
  console.error(`\nサイトの点検で ${problems.length} 件の問題が見つかりました:\n- ` + problems.join('\n- '));
  process.exit(1);
}
console.log(`サイトの点検 OK（${htmlFiles.length} ページ、教材 ${yamls.length} 本）`);
