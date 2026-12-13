// ログインと保存先の「形」（差しかえるときは、この形のまま中身を作る。選ぶのは ./adapters.ts）
import type { Item, User } from './core';

export interface Auth {
  /** dev：テスト用のログイン（画面で利用者を選ぶ）　microsoft：学校の Microsoft アカウント */
  readonly kind: 'dev' | 'microsoft';
  /** 今ログインしている人（いなければ null） */
  current(): Promise<User | null>;
  /** ログインする。dev では選んだテスト用の利用者の ID を渡す（本番では使わない） */
  signIn(hint?: string): Promise<User | null>;
  signOut(): Promise<void>;
}

/** 書いた結果。保存先の版が変わっていたら（ほかの端末が先に書いていたら）、保存先の項目を返す。
 *  保存先で消されていたら（卒業・申し出による削除）gone を返す。そのときは書き直さない */
export type PutResult = { ok: true; etag: string } | { ok: false; current: Item } | { ok: false; gone: true };

export interface Store {
  /** 自分の記録をすべて読む */
  mine(user: User): Promise<Item[]>;
  /** 自分の記録の1項目を書く（item.etag が保存先の版と同じときだけ書ける。新しい項目は etag なし） */
  put(user: User, item: Item): Promise<PutResult>;
  /** 教員：全員の記録 */
  all(user: User): Promise<Item[]>;
  /** 教員：名簿（学年・組・番号） */
  roster(user: User): Promise<User[]>;
  /** 管理者：その生徒の記録をすべて消す（卒業したとき、本人や保護者から申し出があったとき）。消した項目の数を返す */
  removeRecords(user: User, studentId: string): Promise<number>;
  /** 管理者：名簿から外す（卒業したとき） */
  removeFromRoster(user: User, studentIds: string[]): Promise<void>;
}

/** 保存先につながらないとき（記録は端末に残して、あとで送る） */
export class OfflineError extends Error {}
