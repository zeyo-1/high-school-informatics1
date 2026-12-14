// 教材から出す「学習の出来事」（クイズに答えた・章をクリアした・ミッションをクリアした）
//   学習記録の機能（src/records/）がこれを聞いて記録する。
//   公開中のふつうのページには聞く人がいないので、出しても何も起きない（どこにも送らない）
export type LearnEvent =
  | { type: 'quiz-answer'; id: string; ok: boolean; answer: string } // 問題の ID・正誤・選んだ答え
  | { type: 'quiz-end' } // クイズを最後まで解いた（区切り）
  | { type: 'nazo-chapter'; quest: string; chapter: number } // 謎解きの章をクリアした（1から数える）
  | { type: 'nazo-clear'; quest: string } // 謎解きを最後までクリアした
  | { type: 'lab-mission'; lab: string; mission: string } // しくみを学ぶのミッションをクリアした
  // 共通テスト演習の大問を答え合わせした（かかった秒数と、空欄ごとの正誤・選んだ答え。空欄の ID は「大問#ア」）
  | { type: 'exam-end'; exam: string; sec: number; answers: { id: string; ok: boolean; answer: string }[] }
  // パターンを学ぶの1問を答え合わせした（セットを始めた日時・何問目か・種類・正誤・合っていたマスの数／マスの数。書いた値は出さない）
  | { type: 'pattern-answer'; pattern: string; set: string; level: number; kind: string; ok: boolean; right: number; total: number }
  | { type: 'pattern-end' }; // パターンの1セットを最後まで解いた（区切り）

export const LEARN_EVENT = 'sawatte:learn';

export function emitLearn(e: LearnEvent) {
  document.dispatchEvent(new CustomEvent<LearnEvent>(LEARN_EVENT, { detail: e }));
}
