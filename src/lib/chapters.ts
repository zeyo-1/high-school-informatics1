// 章（分野）と節（細かい分野）の呼び方と、アイコン
// アイコンは 24×24 の線の絵（色は文字の色 currentColor）。外のファイルは読みこまない。

/** 分野の番号 → 「第1章」 */
export const chapterLabel = (no: number) => `第${no}章`;
/** 細かい分野の、章の中での順番（1から） → 「第1節」 */
export const sectionLabel = (sec: number) => `第${sec}節`;

const dot = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="1.15" fill="currentColor" stroke="none"/>`;

/** 章のアイコン（分野の番号ごと） */
const UNIT: Record<number, string> = {
  // 情報社会の問題解決：人と人
  1: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19.5c0-3.3 2.5-5.6 5.5-5.6s5.5 2.3 5.5 5.6"/><circle cx="16.5" cy="9" r="2.4"/><path d="M15.6 13.7c.3-.1.6-.1.9-.1 2.6 0 4.5 2 4.5 4.9"/>',
  // コミュニケーションと情報デザイン：2つの吹き出し
  2: '<path d="M4 4.5h10.5A1.5 1.5 0 0 1 16 6v6a1.5 1.5 0 0 1-1.5 1.5H9L5.5 16.5v-3H4A1.5 1.5 0 0 1 2.5 12V6A1.5 1.5 0 0 1 4 4.5z"/><path d="M19 8.5h.5A1.5 1.5 0 0 1 21 10v6a1.5 1.5 0 0 1-1.5 1.5H19v3l-3.5-3H11"/>',
  // コンピュータとプログラミング：画面とプログラム
  3: '<rect x="2.5" y="4" width="19" height="12.5" rx="1.5"/><path d="M8.5 20.5h7M12 16.5v4"/><path d="M9.5 8.3 7.3 10.3l2.2 2M14.5 8.3l2.2 2-2.2 2"/>',
  // 情報通信ネットワークとデータの活用：地球
  4: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.4 2.5 3.7 5.5 3.7 9s-1.3 6.5-3.7 9c-2.4-2.5-3.7-5.5-3.7-9S9.6 5.5 12 3z"/>',
};

/** 節のアイコン（細かい分野の slug ごと） */
const TOPIC: Record<string, string> = {
  // (1)
  'problem-solving': '<path d="M9.5 18h5M10.5 21h3"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>', // 電球
  'intellectual-property': '<circle cx="12" cy="12" r="9"/><path d="M14.9 9.4a3.6 3.6 0 1 0 0 5.2"/>', // ©
  'privacy-and-ethics': '<rect x="2.5" y="5" width="19" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="2"/><path d="M5.3 15.8c.5-1.6 1.7-2.5 3.2-2.5s2.7.9 3.2 2.5M14.5 10h4M14.5 13.5h3"/>', // 身分証
  society: '<path d="M2.5 21h19"/><path d="M5 21V9.5h6V21M11 21V4h8v17"/><path d="M7.5 12.5h1M7.5 16h1M14 7.5h2M14 11h2M14 14.5h2"/>', // 建物
  // (2)
  media: '<path d="M4 5h12.5v13a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2z"/><path d="M16.5 9H20v9a2 2 0 0 1-2 2"/><path d="M7 9h6.5M7 12.5h6.5M7 16h4"/>', // 新聞
  digitization: '<path d="M2.5 17h3.5v-5h3V6h3v9h3v-4h3v6h3"/>', // 階段の形の信号
  'images-and-compression': '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="M21 16l-5-5-9 9"/>', // 写真
  'information-design': '<circle cx="7.5" cy="7.5" r="3.5"/><rect x="13" y="4" width="7" height="7" rx="1"/><path d="M7.5 13.5l4 6.5h-8z"/><path d="M14 15h6M14 18.5h4"/>', // 形と文字の配置
  // (3)
  hardware: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5" rx=".5"/><path d="M9 2.5V6M12 2.5V6M15 2.5V6M9 18v3.5M12 18v3.5M15 18v3.5M2.5 9H6M2.5 12H6M2.5 15H6M18 9h3.5M18 12h3.5M18 15h3.5"/>', // CPU
  computation: '<path d="M7 5.5h5a6.5 6.5 0 0 1 0 13H7z"/><path d="M2.5 9H7M2.5 15H7M18.5 12h3"/>', // AND 回路
  programming: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4.5l-3 15"/>', // </>
  algorithm: '<rect x="6.5" y="2" width="11" height="4.5" rx="1"/><path d="M12 6.5V9"/><path d="M12 9l5.5 3.5L12 16l-5.5-3.5z"/><path d="M12 16v2.5"/><rect x="6.5" y="18.5" width="11" height="3.5" rx="1"/>', // 流れ図
  simulation: `<rect x="3.5" y="3.5" width="17" height="17" rx="3"/>${dot(8.3, 8.3)}${dot(15.7, 8.3)}${dot(12, 12)}${dot(8.3, 15.7)}${dot(15.7, 15.7)}`, // さいころ
  // (4)
  network: '<circle cx="12" cy="5" r="2.3"/><circle cx="5" cy="18.5" r="2.3"/><circle cx="19" cy="18.5" r="2.3"/><path d="M10.9 7 6.1 16.5M13.1 7l4.8 9.5M7.3 18.5h9.4"/>', // つながった点
  security: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><path d="M12 14.5v3"/>', // 錠
  'information-systems': `<rect x="3" y="3.5" width="18" height="7" rx="1.5"/><rect x="3" y="13.5" width="18" height="7" rx="1.5"/>${dot(7, 7)}${dot(7, 17)}<path d="M11 7h6M11 17h6"/>`, // サーバー
  database: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13"/><path d="M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/>', // 円柱
  'data-analysis': '<path d="M3.5 3v17.5H21"/><rect x="7" y="12" width="3" height="5.5" rx=".5"/><rect x="11.5" y="7" width="3" height="10.5" rx=".5"/><rect x="16" y="9.5" width="3" height="8" rx=".5"/>', // 棒グラフ
};

const svg = (inner: string) =>
  `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;

/** 章のアイコン（SVG の文字列） */
export const unitIcon = (no: number) => svg(UNIT[no] ?? '');
/** 節のアイコン（SVG の文字列） */
export const topicIcon = (slug: string) => svg(TOPIC[slug] ?? '');
/** トップの行のアイコン（任意の範囲・パターンを学ぶ・共通テスト演習・過去問）と、外のサイトへのリンクの印 */
const GROUP: Record<string, string> = {
  range: '<rect x="3" y="4" width="5.5" height="5.5" rx="1"/><path d="M4.4 6.8l1.1 1.1 1.7-1.9M11.5 6.8H21"/><rect x="3" y="14.5" width="5.5" height="5.5" rx="1"/><path d="M4.4 17.3l1.1 1.1 1.7-1.9M11.5 17.3H21"/>', // チェックの並び
  patterns: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.2"/><path d="M17.25 13.5v7.5M13.5 17.25H21"/>', // 型のくり返し
  exams: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5"/><path d="M8.3 12.8l1.4 1.4 2.6-2.8M8.3 17.3l1.4 1.4 2.6-2.8M14.5 13h1.8M14.5 17.5h1.8"/>', // 解答用紙
  past: '<path d="M3 5.5c2.5-1 5.5-1 9 1 3.5-2 6.5-2 9-1V19c-2.5-1-5.5-1-9 1-3.5-2-6.5-2-9-1z"/><path d="M12 6.5V20"/>', // 本
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', // 外のサイト
};
/** パターンのアイコン（パターンの id ごと） */
const PATTERN: Record<string, string> = {
  trace: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9h18M3 14.5h18M10 4v16"/>', // 表
  code: '<path d="M8 6l-4.5 6L8 18M16 6l4.5 6L16 18"/><rect x="9.5" y="10" width="5" height="4" rx=".6"/>', // 空欄のあるプログラム
  algo: TOPIC.algorithm, // 流れ図
  numbers: '<path d="M5.5 8.5L8 6.5v11"/><rect x="11.5" y="6.5" width="6.5" height="11" rx="3.25"/>', // 1と0
  charts: `<path d="M3.5 3v17.5H21"/>${dot(8, 15.5)}${dot(11, 12.5)}${dot(14.5, 13)}${dot(17.5, 8.5)}<path d="M6.5 17l13-10"/>`, // 散布図と直線
  claims: '<path d="M3.5 8l2.5 2.5L10.5 6M14 5.5l5 5M19 5.5l-5 5"/><path d="M3.5 15.5h17M3.5 19h11"/>', // ○と×
};
export const groupIcon = (key: string) => svg(GROUP[key] ?? '');
export const patternIcon = (id: string) => svg(PATTERN[id] ?? '');
export const hasPatternIcon = (id: string) => id in PATTERN;

/** アイコンが用意されているか（ビルドのときに確かめる） */
export const hasTopicIcon = (slug: string) => slug in TOPIC;
export const hasUnitIcon = (no: number) => no in UNIT;
