# さわってナットク！ ― 高校 情報Ⅰ 動くデジタル教材

ふだんは見えない情報技術のしくみを、**用語・クイズ・動く教材・謎解き**の4つの方法で学べる教材集です。
高校「情報Ⅰ」の学習指導要領の4つの内容（サイトでは「分野」と呼びます）にそって並べています。

**公開ページ：https://zeyo-1.github.io/high-school-informatics1/**

- ログインやインストールはいりません。パソコン・Chromebook・iPad・スマートフォンで使えます
- 入力した内容や、クイズの結果などの操作の記録は、どこにも送りません
- 外部のサイトからファイルを読み込まないので、学校のネットワークで外部サイトが制限されていても動きます

授業での使い方は、サイトの「[授業で使う方へ](https://zeyo-1.github.io/high-school-informatics1/for-teachers/)」にまとめています。

---

## サイトの構造

トップで学び方を選ぶ → 分野を選ぶ → 細かい分野を選ぶ → 学習ページ、の順に進みます。
分野を押すとその場で開いて「細かい分野」と中身の一部（主な用語・出てくる用語・教材名）が出て、細かい分野を選ぶと学習ページへ進みます。

| 学び方 | 分野を選ぶページ | 学習ページ（例） | 中身のファイル |
|---|---|---|---|
| 用語を学ぶ（用語集＋単語カード） | `/terms/` | `/terms/4/network/` | `src/content/terms/<分野の番号>.yaml` |
| クイズで学ぶ（1問ずつ解説つき） | `/quiz/` | `/quiz/4/network/` | `src/content/quizzes/<分野の番号>.yaml` |
| さわって学ぶ（動く教材の一覧） | `/labs/` | `/labs/4/network/` | `src/content/labs/*.yaml`（紹介）と `public/labs/*/`（教材本体） |
| 謎解きで学ぶ（ペアで解くゲーム） | `/nazo/` | `/nazo/4/security/`（遊ぶページ：`/nazo/play/<ファイル名>/`） | `src/content/quests/*.yaml` |

- 分野を開いた状態のページは `/terms/#field-4` のように書けます（`/quiz/` `/labs/` も同じ）。
- 学習ページの上のボタンで、同じ細かい分野のほかの学び方や、同じ分野のほかの細かい分野に移れます。
- 中身のない分野・細かい分野は「準備中」と表示され、学習ページは作られません。ファイルを足すと、自動で出てきます。
- 以前の `/terms/4/` `/quiz/4/` `/labs/4/` は、その分野を開いた「分野を選ぶ」ページへ移動します。

### さわって学ぶ：教材

| 分野（学習指導要領） | 教材 | フォルダ |
|---|---|---|
| (2) コミュニケーションと情報デザイン | 音のデジタル化 | `public/labs/digitization-of-sound/` |
| (3) コンピュータとプログラミング | 論理回路 | `public/labs/logic-circuits/` |
| | プログラムを1行ずつ動かす | `src/pages/labs/program-line-by-line/`（このサイトで作った教材） |
| | きちゅう 1億分の1 | `public/labs/life-on-planet-kichu/` |
| (4) 情報通信ネットワークとデータの活用 | パケットの旅 | `public/labs/rules-for-internet-communication/` |
| | TCP と UDP | `public/labs/tcp-and-udp/` |
| | Webサイトが表示されるまで | `public/labs/the-process-of-loading-a-website/` |
| | 安全な情報通信 | `public/labs/secure-information-and-communications/` |
| | 欠陥の多いドーナツ屋さん（(1) にも関連） | `public/labs/a-donut-shop-with-many-flaws/` |
| | ドーナツ屋さんの裏側 | `public/labs/the-truth-about-donut-shops/` |

各教材は1つのフォルダにまとまっていて、`index.html` をブラウザで開くだけでも動きます。教材のURLは `/labs/<フォルダ名>/` です。

「プログラムを1行ずつ動かす」のような、コードエディタを使う教材を作るときの決まり：

- エディタとコンソールは、本物のエディタに忠実にする（コンソールには出力と英語のエラーだけ、ステータスバーは本物と同じ項目）。説明は、エディタの外（右の解説など）に出す
- 行の並べかえ：「プログラムの基本」では、各行の ⠿・▲・▼・× と「＋ 行を足す」を使う。次の内容からは、PC では行番号をドラッグして並べかえ、スマホでは今と同じ部品を使う

---

## ファイル構成

```
├── .github/workflows/deploy.yml   点検 → ビルド → GitHub Pages に公開
├── public/
│   ├── labs/                      さわって学ぶ教材の本体（そのまま公開される）
│   ├── favicon.svg / og.png       タブのアイコン / 共有したときの画像
├── src/
│   ├── content/                   ← ふだん書きかえるのはここ
│   │   ├── units.yaml             分野の名前・一言・細かい分野
│   │   ├── terms/<番号>.yaml       用語（1分野1ファイル）
│   │   ├── quizzes/<番号>.yaml     クイズ（1分野1ファイル）
│   │   ├── labs/*.yaml            さわって学ぶ教材の紹介（1教材1ファイル。ファイル名＝フォルダ名）
│   │   └── quests/*.yaml          謎解き（1クエスト1ファイル）
│   ├── content.config.ts          ↑の書き方のルール（まちがえると公開されない）
│   ├── pages/                     ページの型（トップ・学び方ごと・授業で使う方へ・このサイトについて）
│   ├── components/                ページの部品（用語集とカード、クイズ、教材の紹介など）
│   ├── layouts/Base.astro         全ページ共通の枠（ヘッダー・フッター）
│   ├── lib/                       サイト名・データの読み込みとチェック・ドット絵・サムネイル
│   ├── scripts/                   謎解き（escape.ts・battle.ts）と、プログラムを動かすしくみ（proglang.ts・codelab.ts）
│   └── styles/global.css          共通の色・文字
└── tools/
    ├── check-site.mjs             ビルドしたサイトの点検（リンク切れ・外部読み込みなど）
    ├── kichu/                     きちゅうのバランス確認・フォント作成スクリプト
    ├── preview/make_preview.py    試作ページ（Claude のアーティファクトで見せるプレビュー）を dist から作る
    └── redirect/                  前のURLから移動させるページを作るスクリプト
```

使っているもの：[Astro](https://astro.build/)（静的なHTMLを作るだけで、公開したページにサーバーはいりません）。

---

## 中身を足す・直すとき

GitHub の画面でファイルを編集して保存（commit）すれば、自動で公開し直されます。書きまちがいがあると公開されず、Actions タブに赤い×が出ます（×をクリックすると、どのファイルの何がまちがっているかが日本語で出ます）。

### 用語

`src/content/terms/<分野の番号>.yaml` に足します。ない分野は、ほかのファイルをコピーして `unit:` の番号を変えます。

```yaml
unit: 4
terms:
  - term: パケット            # 用語（必須）
    reading: ぱけっと         # 読み方（なくてもよい）
    en: packet               # 英語（なくてもよい）
    topic: ネットワークのしくみ # units.yaml の topics の name のどれか（必須）
    desc: 送るデータを小さく分け、あて先や順番などの情報をつけたもの。  # 説明（必須）
    labs: [rules-for-internet-communication]  # 関係する教材のフォルダ名（なくてもよい）
```

用語は、ファイルに書いた順に並びます。細かい分野ごとに**上から4つ**が、分野を選ぶページの「主な用語」に出ます。

### 細かい分野

`src/content/units.yaml` の各分野の `topics` に書きます。`name` は用語・クイズ・教材の `topic` に書く名前、`slug` は URL に使う名前です。

```yaml
  topics:
    - name: ネットワークのしくみ
      slug: network        # → /terms/4/network/ /quiz/4/network/ /labs/4/network/（英小文字・数字・ハイフン）
```

### クイズ

`src/content/quizzes/<分野の番号>.yaml` に足します。

```yaml
unit: 4
questions:
  - q: データを小さく分けて、あて先や順番などの情報をつけたものを何という？
    topic: ネットワークのしくみ                          # 細かい分野（units.yaml の topics の name のどれか）
    choices: [プロトコル, ルータ, パケット, ドメイン名]   # この順に ア・イ・ウ・エ と表示
    answer: パケット                                    # choices の中の1つと同じ文字で書く
    explain: データはパケットに分けて送られます。…       # 答えたあとに出る解説
    terms: [パケット]                                   # 関係する用語（同じ分野の terms にあるもの）
    lab: rules-for-internet-communication               # 関係する教材（なくてもよい）
```

プログラミングの問題では、プログラムをそえたり、行を並べかえる問題にしたりできます。プログラムは共通テスト用プログラム表記で書くと、画面の「Python」で Python の書き方に切りかわります（`表示する` ↔ `print`、`÷` ↔ `//`）。

```yaml
  - q: 次のプログラムを実行すると、表示される数はどれ？
    topic: プログラミングの基本
    code: [x = 4, x = x + 2, 表示する(x)]   # 問題にそえるプログラム（1行ずつ）
    choices: ['6', '4', '2']
    answer: '6'
    explain: …
  - q: 表示が 14 になるように、プログラムの行を並べかえよう
    topic: プログラミングの基本
    type: order                               # 行を並べかえる問題（choices・answer はいらない）
    lines: [x = 4, x = x * 3, x = x + 2, 表示する(x)]   # 正しい順の行。はじめはまぜて出す
    explain: …
```

並べかえの問題は、並べた順にプログラムを実行して、表示が `lines` の順で実行したとき（または `expect` に書いた表示）と同じなら正解にします。答えが1つに決まらない並べ方（入れかえても同じ結果になる行）も正解になります。選択肢もプログラムとして見せたいときは `codeChoices: true` を書きます。

### 謎解き（クエスト）

`src/content/quests/<ファイル名>.yaml` に書きます。ファイル名が遊ぶページの URL になります。
ゲームの型は3つあります。書き方は、それぞれのファイルの先頭にまとめています。

- ノベル型（`type: novel`）：会話と問題で進む。例：`recipe-and-three-keys.yaml`
- 脱出ゲーム型（`type: escape`）：ノベル型のしくみに加えて、部屋の4つの壁を見回して調べる（`room`）、部品を拾う、数字や仕分けの鍵を開ける、組み立て台に部品を取り付ける（`build`。向き合わせのパズルつき）、仕分けパズル（`sort`）が使える。例：`build-and-escape.yaml`
- RPG型（`type: rpg`）：ノベル型のしくみに加えて、勇者が作戦書（プログラム）どおりに戦う `battle` が使える。作戦書は共通テスト用プログラム表記と Python を切り替えて見られる。実行前の予想（`predict`）、行の並べかえ（`reorder`。ドラッグでもできる）、候補から選んで直す（`fix`）、影の盾（`shield`）、名前を呼ぶ言葉を表示すると晴れる影の霧（`call`）、ボス（`boss`）、ものを分ける作戦（`share`）。戦いのヒント（`hint`）は目標の下のボタンで開く。変数には数と文字列（`"クロ"`）が入る。例：`sakusenshi-1.yaml`（作戦士と影の王（1）、全4章）
- 絵（`art`）：ふだんはドット絵（`pixel`）。`art: 3d` と書くと、`public/art3d/` の 3D の絵を使う（作り方は `tools/art3d/README.md`）。キャラの絵の名前は `cast` の `look` で変えられる
- 主人公を選ぶ（`heroes`）：タイトル画面で主人公を選べる。最初の人の名前（`cast` の勇者の名前）が、お話の文の中で選んだ人の名前におきかわる。選んだ主人公は、続きからでも同じ（端末の中だけに保存）。3D の絵に `<look>-battle`・`-attack`・`-hit` があれば、戦いでポーズを切りかえる
- ゲーム中のデバッグ：URL に `?debug` をつけると、タイトル画面で章を選んで始められる（`?chapter=3` で第3章から始めることもできる）


- 2人で1台を想定しています。はじめに2人のニックネームを入れると、文の中の `{A}` `{B}` が名前に置きかわります
- クエストは「章」に分かれ、章が変わるときにアイキャッチ（小休憩）の画面が出ます
- 章の中の `steps` は上から順に進みます。使えるのは、セリフ・背景・キャラ・選択問題（`choice`）・五十音ずらしの暗号（`caesar`）・確かめるボタン（`check`）・相談タイム（`talk`。`seconds` でタイマーの秒数、ふだんは45秒）・用語カード（`term`）・仕分けパズル（`sort`）。脱出ゲーム型では、さらに部屋（`room`）・組み立て（`build`）・しるし（`set`）
- ゲーム中はいつでも「会話ログ」を開けます
- セリフに `learn: 用語名` を書くと、そのセリフの下に「用語「〇〇」の意味を見る」ボタンが出ます。出てきた用語は、上のバーの「用語」と、PC では右の列からいつでも見られます（`term` の用語カードで出した用語も入ります）
- 最後に `password`（クリアの合言葉）と、かかった時間・ヒント・まちがいの回数が出て、出てきた用語をすべて復習できます
- 一覧には、クエストの最初の背景とキャラからサムネイルを作って出します（`thumb` で変えられます）
- キャラのドット絵と背景は `src/lib/pixel.ts`、脱出ゲーム型の部屋・部品・組み立て台の絵は `src/lib/art.ts` にあります
- ゲームの部品は `src/components/QuestPlayer.astro`、脱出ゲーム型のしくみは `src/scripts/escape.ts` にあります
- 書きまちがい（cast にないキャラ、用語集にない用語、暗号文と答えが合わない、どこでもつかない「しるし」を待っている など）があると、公開前の点検で止まります

### さわって学ぶ教材

紹介文は `src/content/labs/<フォルダ名>.yaml` を書きかえます。

| 項目 | 内容 | 必須 |
|---|---|---|
| `title` / `subtitle` | 教材の名前 / 副題 | title は必須 |
| `catch` | 一覧に出す一文 | 必須 |
| `unit` | 分野の番号（1〜4） | 必須 |
| `alsoUnits` | 関連する分野の番号（例：`[1]`） | |
| `topic` | 細かい分野（`units.yaml` の topics の name のどれか） | 必須 |
| `order` | 分野の中でのおすすめの順（小さいほど先） | 必須 |
| `learn` | この教材でわかること（箇条書き） | 必須 |
| `minutes` | 目安の時間（分） | |
| `notes` | 使う前に知っておくこと（音が出る など） | |
| `before` | 先にやっておくとよい教材（フォルダ名） | |
| `teacher.tips` / `teacher.params` | 「授業で使う方へ」に出すメモ / URLの最後につける設定 | |
| `oldUrl` | 前に公開していたURL | |

新しい教材を足すときは、`public/labs/<フォルダ名>/index.html` に教材を置き、`src/content/labs/<フォルダ名>.yaml` に紹介を書きます（フォルダ名は英小文字とハイフン）。どちらかが足りないと、公開前の点検で止まります。
このサイトの部品を使って作る教材は、`public/labs/` のかわりに `src/pages/labs/<フォルダ名>/index.astro` に置きます（例：プログラムを1行ずつ動かす）。

「プログラムを1行ずつ動かす」のプログラムを読んで動かすしくみは `src/scripts/proglang.ts` にあり、クイズのプログラムの問題でも使っています。
代入・表示する（print）・計算（+ - * / ÷ // % とかっこ）・文字列を、共通テスト用プログラム表記と Python の両方の書き方で読みます。エラーには、Python で同じことをしたときのエラー表示（`NameError: name 'x' is not defined` など）もつけていて、教材のコンソールに Traceback の形で出します。STEP とミッションは `src/scripts/codelab.ts` の `STEPS` に書いてあります。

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
2. サイトをビルドする（用語・クイズ・教材のデータに書きまちがいがあると止まる）
3. できたサイトを点検する（リンク切れ、外部サイトからの読み込み、紹介のない教材があると止まる）
4. GitHub Pages に公開する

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
- 「きちゅう 1億分の1」の見出しのフォント Mochiy Pop One：SIL Open Font License 1.1（`public/labs/life-on-planet-kichu/fonts/OFL.txt`）

出典を書けば、プリントに載せる、問題を作り変える、学校のサーバーにコピーを置く、といった使い方ができます。

出典の書き方の例：「さわってナットク！」（https://github.com/zeyo-1/high-school-informatics1）CC BY 4.0 をもとに作成

教材に出てくる惑星・国・お店・人物・ID・パスワード・数字は、すべて架空のものです。
