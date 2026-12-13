// ログインと保存先の「差しかえ口」
//   開発中：テスト用の利用者を選ぶだけのログインと、この端末のブラウザの中だけの保存先（./dev.ts）
//   本番　：学校の Microsoft アカウントのログインと、学校の Microsoft 365 の SharePoint のリスト
//   本番に切りかえるときは、./ports.ts の Auth と Store の形のまま中身を作り、このファイルの最後の2行だけを差しかえる
import type { Auth, Store } from './ports';
import { devAuth, devStore } from './dev';

export const auth: Auth = devAuth;
export const store: Store = devStore;
