// パターンを学ぶ：共通テストでくり返し使う考え方（パターン）の一覧。
// 問題は src/scripts/patterns/ で、解くたびに作る。ここには名前と説明だけを書く。
// （このファイルは何も import しない。node でも読めるようにするため）

export const PATTERNS = [
  {
    id: 'trace',
    name: '処理を順番に追う',
    lead: 'プログラムを1行ずつ実行したつもりで、変数の値の変わり方を表に書きます。',
    units: [3],
    kinds: ['順番に実行', '条件分岐', '回数を決めた繰り返し', '条件で続ける繰り返し', '配列'],
  },
  {
    id: 'numbers',
    name: '具体的な数値で確かめる',
    lead: '2進数・16進数、ビットごとの計算、データ量を、途中の値を書きながら求めます。',
    units: [2, 3],
    kinds: ['2進数', '16進数', 'ビットごとの計算', '画像のデータ量', '音声のデータ量'],
  },
] as const;

export type PatternId = (typeof PATTERNS)[number]['id'];
/** 1セットの問題の数 */
export const SET_SIZE = 5;
export const patternOf = (id: string) => PATTERNS.find((p) => p.id === id);
