// 用語の説明などで使う、かんたんな書き方
//   **ここ** … 太字（大事なところ）
// ブラウザ側の部品でも使うので、ほかのファイルを読みこまない。

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ESC[c]);

/** **…** を <strong> にした HTML（ほかの文字はエスケープする） */
export const richHtml = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

/** **…** の印を消した文 */
export const plainText = (s: string) => s.replace(/\*\*/g, '');

/** 書き方のまちがい（** の数が合わない・中が空）を返す。なければ null */
export function richProblem(s: string): string | null {
  const n = (s.match(/\*\*/g) ?? []).length;
  if (n % 2) return '「**」の数が合いません（太字は **ここ** のように前後をかこみます）';
  if (/\*\*\*\*/.test(s)) return '中が空の「****」があります';
  return null;
}
