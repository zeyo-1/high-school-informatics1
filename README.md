# さわってナットク！ ― 高校 情報Ⅰ 動くデジタル教材

ふだんは見えない情報技術のしくみを、自分の手で動かして確かめる教材集です。
高校「情報Ⅰ」の学習指導要領の4つの内容にそって並べています。

**公開ページ：https://zeyo-1.github.io/high-school-informatics1/**

- ログインやインストールはいりません。パソコン・Chromebook・iPad・スマートフォンで使えます
- 入力した内容や操作の記録は、どこにも送りません
- 外部のサイトからファイルを読み込まないので、学校のネットワークで外部サイトが制限されていても動きます

授業での使い方は、サイトの「[授業で使う方へ](https://zeyo-1.github.io/high-school-informatics1/for-teachers/)」にまとめています。

---

## 教材

| 単元（学習指導要領） | 教材 | フォルダ |
|---|---|---|
| (2) コミュニケーションと情報デザイン | 音のデジタル化 | `public/labs/digitization-of-sound/` |
| (3) コンピュータとプログラミング | 論理回路 | `public/labs/logic-circuits/` |
| | きちゅう 1億分の1 | `public/labs/life-on-planet-kichu/` |
| (4) 情報通信ネットワークとデータの活用 | パケットの旅 | `public/labs/rules-for-internet-communication/` |
| | TCP と UDP | `public/labs/tcp-and-udp/` |
| | Webサイトが表示されるまで | `public/labs/the-process-of-loading-a-website/` |
| | 安全な情報通信 | `public/labs/secure-information-and-communications/` |
| | 欠陥の多いドーナツ屋さん（(1) にも関連） | `public/labs/a-donut-shop-with-many-flaws/` |
| | ドーナツ屋さんの裏側 | `public/labs/the-truth-about-donut-shops/` |

各教材は1つのフォルダにまとまっていて、`index.html` をブラウザで開くだけでも動きます。

---

## ファイル構成

```
├── .github/workflows/deploy.yml   点検 → ビルド → GitHub Pages に公開
├── public/
│   ├── labs/                      手を動かす教材の本体（そのまま公開される）
│   ├── fonts/OFL.txt              題名のフォントのライセンス
│   ├── favicon.svg / og.png       タブのアイコン / 共有したときの画像
├── src/
│   ├── content/                   ← ふだん書きかえるのはここ
│   │   ├── units.yaml             単元の名前・一言・小見出し
│   │   └── labs/*.yaml            教材の紹介（1教材1ファイル。ファイル名＝フォルダ名）
│   ├── content.config.ts          ↑の書き方のルール（まちがえると公開されない）
│   ├── pages/                     ページの型（トップ・単元・授業で使う方へ・このサイトについて）
│   ├── components/                ページの部品（教材の紹介、題名のキー）
│   ├── layouts/Base.astro         全ページ共通の枠（ヘッダー・フッター）
│   ├── lib/                       サイト名・データの読み込み
│   └── styles/global.css          共通の色・文字
└── tools/
    ├── check-site.mjs             ビルドしたサイトの点検（リンク切れ・外部読み込みなど）
    ├── kichu/                     きちゅうのバランス確認・フォント作成スクリプト
    └── redirect/                  前のURLから移動させるページを作るスクリプト
```

使っているもの：[Astro](https://astro.build/)（静的なHTMLを作るだけで、公開したページにサーバーはいりません）。

---

## 教材を足す・直すとき

### 紹介文を直す

`src/content/labs/<フォルダ名>.yaml` を書きかえます。GitHub の画面で編集して保存（commit）すれば、自動で公開し直されます。

| 項目 | 内容 | 必須 |
|---|---|---|
| `title` / `subtitle` | 教材の名前 / 副題 | title は必須 |
| `catch` | 一覧に出す一文 | 必須 |
| `unit` | 単元の番号（1〜4） | 必須 |
| `alsoUnits` | 関連する単元の番号（例：`[1]`） | |
| `topic` | 単元の中の小見出し（`units.yaml` の topics のどれか） | 必須 |
| `order` | 単元の中でのおすすめの順（小さいほど先） | 必須 |
| `learn` | この教材でわかること（箇条書き） | 必須 |
| `minutes` | 目安の時間（分） | |
| `notes` | 使う前に知っておくこと（音が出る など） | |
| `before` | 先にやっておくとよい教材（フォルダ名） | |
| `teacher.tips` / `teacher.params` | 「授業で使う方へ」に出すメモ / URLの最後につける設定 | |
| `oldUrl` | 前に公開していたURL | |

### 新しい教材を足す

1. `public/labs/<フォルダ名>/index.html` に教材を置く（フォルダ名は英小文字とハイフン）
2. `src/content/labs/<フォルダ名>.yaml` に紹介を書く（ほかのファイルをまねると早い）

どちらかが足りないと、公開前の点検で止まります。

### きちゅうの世界を変える

`public/labs/life-on-planet-kichu/data.js` の数字を変えると、きちゅうの世界が変わります。
Node.js が入っているパソコンなら、次のコマンドで結果を確かめられます。

```
node tools/kichu/balance.js 10000
```

`story.js` に新しい漢字を足したときは、`python tools/kichu/make-font.py MochiyPopOne-Regular.ttf` で見出しのフォントを作り直せます（作り直さなくても動きます）。

---

## 公開のしくみ（GitHub Actions）

`main` ブランチに push すると、`.github/workflows/deploy.yml` が動きます。

1. きちゅうのシミュレーションを2000匹分計算して、壊れていないか確認する
2. サイトをビルドする（教材データの書きまちがいがあると止まる）
3. できたサイトを点検する（リンク切れ、外部サイトからの読み込み、紹介のない教材があると止まる）
4. GitHub Pages に公開する

どこかで止まったときは公開されず、**Actions** タブに赤い×が出ます。×をクリックすると、どこがまちがっているかが日本語で出ます。

最初の1回だけ、リポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** にしておく必要があります。

## 手元で動かす（開発する人向け）

Node.js 22.23.4 以上が必要です。

```sh
npm ci            # 依存パッケージのインストール
npm run dev       # 開発用サーバー（http://localhost:4321/high-school-informatics1/）
npm test          # きちゅうのシミュレーションの確認
npm run build     # dist/ に公開用ファイルを作って点検する
```

## 前のURLについて

各教材は以前、別々のリポジトリで公開していました（例：`https://zeyo-1.github.io/TCP-and-UDP/`）。
`node tools/redirect/make-redirects.mjs` を実行すると、前のURLからこのサイトの同じ教材へ自動で移動するページが `tools/redirect/out/` にできます。
これを前の各リポジトリの公開ファイルと差し替えると、配布ずみのプリントやQRコードもそのまま使えます（`?seed=` などの設定も引き継がれます）。

---

## ライセンス

- 文章・図：[クリエイティブ・コモンズ 表示 4.0 国際（CC BY 4.0）](https://creativecommons.org/licenses/by/4.0/deed.ja)（`LICENSE-CONTENT`）
- プログラム：MIT ライセンス（`LICENSE`）
- 題名と見出しのフォント Mochiy Pop One：SIL Open Font License 1.1（`public/fonts/OFL.txt`）

出典を書けば、プリントに載せる、問題を作り変える、学校のサーバーにコピーを置く、といった使い方ができます。

出典の書き方の例：「さわってナットク！」（https://github.com/zeyo-1/high-school-informatics1）CC BY 4.0 をもとに作成

教材に出てくる惑星・国・お店・人物・ID・パスワード・数字は、すべて架空のものです。
