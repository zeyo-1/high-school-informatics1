// 謎解きのサムネイル（160×90 のドット絵）。クエストの最初の背景とキャラクターから作る
import { SCENES, SPRITES, spriteSvg } from './pixel';
import { WALLS, ARTS, placeArt } from './art';
import type { Quest } from './catalog';
import { art3dSrc } from './art3d';

/** サムネイルに使う背景とキャラ（thumb を書いていなければ、1章の最初の背景とキャラ） */
function pick(q: Quest) {
  if (q.thumb) return { scene: q.thumb.scene, wall: q.thumb.wall ?? 0, show: q.thumb.show };
  let scene = '';
  let wall = 0;
  let show: string[] = [];
  for (const st of q.chapters[0].steps) {
    if ('scene' in st && !scene) {
      scene = st.scene;
      wall = st.wall ?? 0;
    }
    if ('show' in st && !show.length) show = st.show;
    if (scene && show.length) break;
  }
  return { scene, wall, show };
}

/** 部屋の壁（最初の状態で見えるものだけ）を 160×90 の絵にする */
export function wallSvgInner(q: Quest, room: string, wall: number) {
  const w = q.rooms[room]?.walls[wall];
  if (!w) return '';
  const things = w.things
    .filter((t) => !t.if)
    .map((t) => {
      const a = ARTS[t.art];
      return a ? placeArt(a, t.at[0], t.at[1]) : '';
    })
    .join('');
  return (WALLS[w.bg] ?? '') + things;
}

export function questThumb(q: Quest): string {
  // 3D の絵のクエストは、tools/art3d で作ったサムネイル（public/art3d/thumb-<id>.webp）
  if (q.art === '3d') return `<img src="${art3dSrc(`thumb-${q.id}`)}" alt="" loading="lazy" decoding="async">`;
  const { scene, wall, show } = pick(q);
  const bg = q.rooms[scene] ? wallSvgInner(q, scene, wall) : (SCENES as Record<string, string>)[scene] ?? '';
  // キャラは、遊ぶ画面と同じく、下の方に枠つきで並べる
  const ids = show.filter((id) => q.cast[id]);
  const fw = 30;
  const gap = 12;
  const x0 = (160 - (ids.length * fw + (ids.length - 1) * gap)) / 2;
  const chars = ids
    .map((id, i) => {
      const x = x0 + i * (fw + gap);
      const y = 54;
      const sprite = spriteSvg(q.cast[id].sprite as keyof typeof SPRITES).replace('<svg ', `<svg x="${x + 3}" y="${y + 3}" width="${fw - 6}" height="${fw - 6}" `);
      return `<rect x="${x}" y="${y}" width="${fw}" height="${fw}" rx="1.5" fill="#1b2740" stroke="#fff" stroke-width="1.5"/>${sprite}`;
    })
    .join('');
  return `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${bg}${chars}</svg>`;
}
