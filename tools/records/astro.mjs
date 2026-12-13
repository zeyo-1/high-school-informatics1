// 学習記録の開発版（テスト用のログインつき）を動かす・作る
//
//   npm run dev:records     … 開発用サーバー（http://localhost:4321/high-school-informatics1/）
//   npm run build:records   … dist-records/ に作って点検する（公開用の dist/ とは別）
//   npm run preview:records … dist-records/ を開いて見る
//
// ふだんの npm run dev / npm run build には、ログインも記録の画面も入らない。
// Windows でも動くように、環境変数はこのスクリプトの中でつける
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.env.SAWATTE_RECORDS = 'dev';
const cmd = process.argv[2];
const port = Number(process.argv[3]) || 4321;
const astro = await import('astro');

if (cmd === 'dev') await astro.dev({ server: { port } });
else if (cmd === 'preview') await astro.preview({ server: { port } });
else if (cmd === 'build') {
  await astro.build({});
  const check = fileURLToPath(new URL('../check-site.mjs', import.meta.url));
  const r = spawnSync(process.execPath, [check, '--records'], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
} else {
  console.error('使い方：node tools/records/astro.mjs dev | build | preview');
  process.exit(1);
}
