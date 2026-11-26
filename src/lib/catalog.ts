// 単元と教材のデータをまとめて読み、まちがいがないか確かめる
import { getCollection, type CollectionEntry } from 'astro:content';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export type Unit = CollectionEntry<'units'>['data'];
export type Lab = CollectionEntry<'labs'>['data'] & { id: string };

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
/** サイトの中のページへのリンク（公開場所のフォルダ名を前につける） */
export const href = (path = '') => `${BASE}/${path.replace(/^\//, '')}`;
export const labHref = (id: string) => href(`labs/${id}/`);
export const unitHref = (no: number) => href(`units/${no}/`);

export async function getCatalog() {
  const units = (await getCollection('units')).map((u) => u.data).sort((a, b) => a.no - b.no);
  const labs: Lab[] = (await getCollection('labs'))
    .map((l) => ({ ...l.data, id: l.id }))
    .sort((a, b) => a.unit - b.unit || a.order - b.order);

  // 書きまちがいを見つけたら、ビルドを止めて知らせる
  const problems: string[] = [];
  const ids = new Set(labs.map((l) => l.id));
  for (const lab of labs) {
    const unit = units.find((u) => u.no === lab.unit);
    if (!unit) problems.push(`${lab.id}.yaml: 単元 ${lab.unit} が units.yaml にありません`);
    else if (!unit.topics.includes(lab.topic))
      problems.push(`${lab.id}.yaml: topic「${lab.topic}」が units.yaml の単元 ${lab.unit} の topics にありません`);
    if (lab.before && !ids.has(lab.before))
      problems.push(`${lab.id}.yaml: before に書いた「${lab.before}」という教材がありません`);
    if (!existsSync(join(process.cwd(), 'public', 'labs', lab.id, 'index.html')))
      problems.push(`${lab.id}.yaml: 教材の本体 public/labs/${lab.id}/index.html がありません`);
  }
  if (problems.length) throw new Error('教材のデータにまちがいがあります:\n- ' + problems.join('\n- '));

  return {
    units,
    labs,
    labById: (id: string) => labs.find((l) => l.id === id),
    labsOf: (no: number) => labs.filter((l) => l.unit === no),
    relatedOf: (no: number) => labs.filter((l) => l.alsoUnits.includes(no as Unit['no'])),
  };
}
