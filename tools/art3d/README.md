# 3D の絵を作る道具（謎解き『作戦士と影の王』）

謎解きの RPG型で使う 3D の絵（背景・キャラ・サムネイル）を作ります。サイトのビルドとは別で、絵を作り直すときだけ使います。
できた絵は `public/art3d/` に WebP で置き、クエストに `art: 3d` と書くと、ドット絵のかわりに使われます。

## 中身

| ファイル | 役目 |
| --- | --- |
| `stage.js` / `stage.html` | 背景（草原・森・リスの村・山の頂上）。戦闘画面と同じカメラで描く |
| `cast3d.js` | 動物・ビット・影の王・リス・どんぐりの 3D モデル。`dark` はあやつられた姿 |
| `vrmchar.js` | VRoid の VRM を読みこみ、ちびキャラ（頭を大きく、手足を短く）にしてポーズをつける（`POSES`） |
| `herobake.js` / `herobake.html` | 主人公を4つのポーズで、同じカメラで描く |
| `castbake.js` / `castbake.html` | キャラを1体ずつ描いて、背景の透けた PNG にする |
| `bake.py` | 上のページをブラウザで開いて絵を作り、WebP に書き出す |

## 使い方

```sh
cd tools/art3d
npm install                       # three と @pixiv/three-vrm
# models/yuu.vrm と models/yui.vrm を置く（下の注意を読んでください）
python3 bake.py all               # 描いて（out/）、public/art3d/ に書き出す
python3 bake.py export            # 書き出しだけやり直す
```

Python の `playwright` と `Pillow`、Google Chrome が必要です（Chrome の場所は環境変数 `CHROME` で変えられます）。
GPU のない環境でも、ソフトウェアで描くので動きます（数分かかります）。

## 注意：VRoid のモデル

主人公（ユウ・ゆい）は、作者が VRoid Studio で作ったモデルです。ライセンスは「作者本人のみ利用可・再配布禁止」なので、
**VRM ファイルはリポジトリにもサイトにも置きません**（`.gitignore` で除いています）。サイトに置くのは、描いた絵だけです。

## 主人公のポーズ

主人公は、`vrmchar.js` の `POSES` にある4つのポーズで描きます。

| ポーズ | 書き出す名前 | 使う場面 |
| --- | --- | --- |
| `stand` | `yuu.webp` | ふだん（会話・タイトル・主人公を選ぶ画面）。剣は持たない |
| `sword` | `yuu-battle.webp` | 戦いのかまえ |
| `attack` | `yuu-attack.webp` | 攻撃・盾をこわすとき |
| `hit` | `yuu-hit.webp` | 攻撃を受けたとき（作戦が失敗したときの反撃など） |

戦いの3枚は、ポーズを切りかえても体の位置と大きさが変わらないように、足の裏をそろえて同じ四角で切りとります。
`bake.py export` が表示する「戦いの絵の高さは、ふだんの ○ 倍」に 45 をかけた数を、`src/lib/art3d.ts` の `SIZE` の `yuu-battle`（`yui-battle`）に書いてください。

## 大きさと立つ位置

背景とキャラは同じカメラ（`cam.position (0.2, 4.0, 17.5)`、画角 30°）で描いています。
ゲームの画面では、キャラの大きさを `src/lib/art3d.ts` の `SIZE`（舞台の高さに対する %）で決めています。
新しいキャラを足したら、ここにも大きさを書いてください。
