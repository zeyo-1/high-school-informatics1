// 3D の絵（tools/art3d で作って、public/art3d/ に置いた WebP）。クエストに art: 3d と書くと、ドット絵のかわりに使う
//  - 背景：bg-<場面>.webp（1920×1080。戦闘画面と同じカメラで描いてある）
//  - キャラ：<名前>.webp（背景の透けた全身の絵）。あやつられた姿は <名前>-dark.webp
//  - 大きさは、舞台の高さに対する % （h）。宙にうかぶキャラは lift（% ）だけ上げる
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
export const art3dSrc = (name: string) => `${BASE}/art3d/${name}.webp`;
export const art3dExists = (name: string) => existsSync(join(process.cwd(), 'public', 'art3d', `${name}.webp`));

// ドット絵の名前から、3D の絵の名前へ（同じ名前のものは書かない）
const FROM_SPRITE: Record<string, string> = { robot: 'bit', shadow: 'kage', hero: 'yuu' };
export const lookOf = (sprite: string, look?: string) => look ?? FROM_SPRITE[sprite] ?? sprite;

// 舞台の高さに対する大きさ（%）。同じカメラで描いた背景に、だいたい合う大きさ
const SIZE: Record<string, { h: number; lift?: number }> = {
  yuu: { h: 45 }, yui: { h: 45 }, bit: { h: 21, lift: 17 },
  // 主人公の戦いの絵（-battle・-attack・-hit の3枚は同じ大きさ）。tools/art3d/bake.py が出す倍率 × 45
  'yuu-battle': { h: 47.3 }, 'yui-battle': { h: 47.6 }, kage: { h: 52 },
  rabbit: { h: 29 }, boar: { h: 26 }, turtle: { h: 18 }, fox: { h: 30 }, tanuki: { h: 32 }, bear: { h: 40 },
  wolf: { h: 33 }, deer: { h: 40 }, crow: { h: 26 }, goat: { h: 31 }, eagle: { h: 63 }, squirrel: { h: 21 }, acorn: { h: 6 },
};
export const sizeOf = (look: string) => SIZE[look] ?? SIZE[look.split('-')[0]] ?? { h: 30 };
// 主人公の戦いの絵（かまえ・攻撃・受けた）。なければ、ふだんの絵だけで戦う
export const heroPoses = (look: string) =>
  art3dExists(`${look}-battle`)
    ? { svg: `${look}-battle`, attack: `${look}-attack`, hit: `${look}-hit`, ...sizeOf(`${look}-battle`) }
    : { svg: look, ...sizeOf(look) };
