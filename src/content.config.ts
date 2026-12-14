// 教材のデータの「書き方のルール」
// ここに合わない書き方（必要な項目がない、単元の番号がちがう など）があると、
// ビルドが止まって公開されません。GitHub の Actions タブに赤い×が出ます。
import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

// 学習指導要領「情報Ⅰ」の内容 (1)〜(4)。サイトでは「分野」と呼ぶ
const unitNo = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);

// 分野（src/content/units.yaml）
const units = defineCollection({
  loader: file('src/content/units.yaml'),
  schema: z.object({
    no: unitNo,
    name: z.string(), // 学習指導要領での名前
    plain: z.string(), // ふつうの言葉での一言
    // 分野の中の「細かい分野」（並べる順）。name は用語・教材の topic に書く名前、slug は URL に使う名前
    topics: z
      .array(
        z.object({
          name: z.string(),
          slug: z.string().regex(/^[a-z0-9-]+$/, 'slug は英小文字・数字・ハイフンだけで書いてください'),
        }),
      )
      .default([]),
  }),
});

// しくみを学ぶ教材（src/content/labs/*.yaml。ファイル名がそのまま URL になる）
//   例：tcp-and-udp.yaml → /labs/tcp-and-udp/（中身は public/labs/tcp-and-udp/）
const labs = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/labs' }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    catch: z.string(), // 一覧に出す一文
    unit: unitNo,
    alsoUnits: z.array(unitNo).default([]), // 関連する分野
    topic: z.string(), // units.yaml の topics の name のどれか
    order: z.number(), // 分野の中でのおすすめの順
    learn: z.array(z.string()).min(1), // この教材でわかること
    minutes: z.number().optional(), // 目安の時間（分）
    notes: z.array(z.string()).default([]), // 使う前に知っておくこと（音が出る など）
    before: z.string().optional(), // 先にやっておくとよい教材（ファイル名）
    teacher: z
      .object({
        tips: z.array(z.string()).default([]),
        params: z.array(z.object({ key: z.string(), desc: z.string() })).default([]),
      })
      .default({ tips: [], params: [] }),
    oldUrl: z.url().optional(), // 前に公開していた URL
  }),
});

// 用語（src/content/terms/<分野の番号>.yaml。1分野1ファイル）
const terms = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/terms' }),
  schema: z.object({
    unit: unitNo,
    terms: z
      .array(
        z.object({
          term: z.string(),
          reading: z.string().optional(),
          en: z.string().optional(),
          topic: z.string(),
          desc: z.string(),
          labs: z.array(z.string()).default([]),
        }),
      )
      .min(1),
  }),
});

// クイズの問題にそえる図・表（データの分析など）。図は、ビルドのときに元のデータから計算して描く（src/lib/quizfig.ts）
//   table：表（head が見出しの行、rows が1行ずつ。各行の最初のマスは行の見出し）
//   box：箱ひげ図（groups ごとの元のデータ data から、最小値・四分位数・中央値・最大値を求める）
//   scatter：散布図（points は [横の値, 縦の値]。line: true で回帰直線も描く）
//   軸（axis・x・y）：name が軸の名前、min〜max の範囲に step ごとに目盛り
const figAxis = z.object({ name: z.string(), min: z.number(), max: z.number(), step: z.number().positive() }).strict();
const quizFig = z.union([
  z.object({ table: z.object({ title: z.string().optional(), head: z.array(z.string()).min(2), rows: z.array(z.array(z.union([z.string(), z.number()]))).min(1) }).strict() }).strict(),
  z
    .object({
      box: z
        .object({ title: z.string().optional(), axis: figAxis, groups: z.array(z.object({ name: z.string(), data: z.array(z.number()).min(4) }).strict()).min(1).max(4) })
        .strict(),
    })
    .strict(),
  z
    .object({
      scatter: z
        .object({ title: z.string().optional(), x: figAxis, y: figAxis, points: z.array(z.tuple([z.number(), z.number()])).min(3), line: z.boolean().default(false) })
        .strict(),
    })
    .strict(),
  // 棒グラフ（たて棒）。x は項目の名前、y は値の軸
  z
    .object({
      bars: z
        .object({
          title: z.string().optional(),
          x: z.object({ name: z.string() }).strict(),
          y: figAxis,
          bars: z.array(z.object({ label: z.string(), value: z.number() }).strict()).min(2).max(12),
          values: z.boolean().default(false), // 棒の上に値を書く（差が小さく、目盛りでは読みとりにくいとき）
        })
        .strict(),
    })
    .strict(),
  // 画素の並び（4ビットの濃淡。0 が黒、15 が白）。画像ごとに、画素の値を左上から横に並べて書く
  z
    .object({
      pixels: z
        .object({
          title: z.string().optional(),
          cols: z.number().int().min(1).max(8),
          images: z.array(z.object({ name: z.string(), cells: z.array(z.number().int().min(0).max(15)).min(1) }).strict()).min(1).max(4),
        })
        .strict(),
    })
    .strict(),
]);

// クイズ（src/content/quizzes/<分野の番号>.yaml。1分野1ファイル）
const quizzes = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/quizzes' }),
  schema: z.object({
    unit: unitNo,
    questions: z
      .array(
        z
          .object({
            // 問題の ID（学習記録で使う）。問題文や選択肢を直しても変えない。サイト全体で重ならないようにする（例：q3-05）
            id: z.string().regex(/^[a-z0-9-]+$/, 'クイズの id は英小文字・数字・ハイフンだけで書いてください（例：q3-05）'),
            q: z.string(),
            topic: z.string(), // units.yaml の topics の name のどれか（細かい分野）
            // choice：選択肢から選ぶ（ふつう）　order：プログラムの行を並べかえる
            type: z.enum(['choice', 'order']).default('choice'),
            // 問題にそえるプログラム（共通テスト用プログラム表記で書く。Python の書き方は自動で作る）
            code: z.array(z.string()).optional(),
            codeChoices: z.boolean().default(false), // 選択肢もプログラムとして見せる（書き方の切りかえで変わる）
            fig: quizFig.optional(), // 問題にそえる図・表（上の quizFig）
            choices: z.array(z.string()).min(2).max(6).optional(),
            answer: z.string().optional(),
            // 並べかえ（type: order）：正しい順のプログラム。並べた順に実行して、表示が expect（省略すると lines の順で実行した表示）と同じなら正解
            lines: z.array(z.string()).min(2).optional(),
            expect: z.array(z.string()).optional(),
            explain: z.string(),
            terms: z.array(z.string()).default([]),
            lab: z.string().optional(),
          })
          .superRefine((x, ctx) => {
            if (x.type === 'choice') {
              if (!x.choices || x.answer === undefined) ctx.addIssue({ code: 'custom', message: '選ぶ問題には choices（選択肢）と answer（正解）を書いてください' });
              else if (!x.choices.includes(x.answer)) ctx.addIssue({ code: 'custom', message: 'answer（正解）が choices（選択肢）の中にありません。同じ文字で書いてください' });
            } else if (!x.lines) ctx.addIssue({ code: 'custom', message: '並べかえの問題（type: order）には lines（正しい順のプログラム）を書いてください' });
          }),
      )
      .min(1),
  }),
});

// 謎解き（src/content/quests/*.yaml。ファイル名がそのまま URL になる：/nazo/play/<ファイル名>/）
//   1つのクエストは、いくつかの「章」でできていて、章が変わるときにアイキャッチ（小休憩）の画面が出る。
//   章の中の steps は、上から順に1つずつ進む。
//   書き方は quests/recipe-and-three-keys.yaml（ノベル型）と quests/build-and-escape.yaml（脱出ゲーム型）を参照

// 仕分けパズル（カードを2〜4つのグループに分ける）。in はグループの番号（1から数える）
const sortSpec = z.object({
  q: z.string(),
  groups: z.array(z.string()).min(2).max(4),
  cards: z.array(z.object({ text: z.string(), in: z.number().int().min(1).max(4) })).min(2),
  hint: z.string().optional(),
});

// RPG型の作戦書の1行
//   do：わざ（attack：攻撃する、charge：力をためる、break：盾をこわす）。with は攻撃の強さの式（例：chikara）
//   say：表示する　set と to：代入（set が変数の名前、to が右側の式）
//   bad と code：書きまちがいの行（fix の候補にだけ使う。code が見た目、bad がまちがいの説明）
const varName = z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/, '変数の名前は、英字・数字・_ で書いてください');
const stmt = z.union([
  z.object({ do: z.enum(['attack', 'charge', 'break']), with: z.string().optional() }).strict(),
  z.object({ say: z.string() }).strict(),
  // 表示する(hitori, "こずつ") のように、変数と文字を並べる（変数は { v: 名前 }、文字はそのまま）
  z.object({ show: z.array(z.union([z.string(), z.object({ v: varName }).strict()])).min(1) }).strict(),
  z.object({ set: varName, to: z.string() }).strict(),
  z.object({ bad: z.string(), code: z.string() }).strict(),
]);
const battleSpec = z
  .object({
    goal: z.string(), // 目標（画面の右に出る）
    enemy: z.string().optional(), // 敵の動物（cast の名前。あやつられたときの色があるドット絵）
    shadow: z.number().int().min(1).optional(), // かげの力
    // 戦いではなく、ものを分ける作戦（enemy のかわりに書く）。最後に変数の中身が expect と合えば成功
    share: z
      .object({
        item: z.string(), // 分けるもの（例：どんぐり）
        unit: z.string(), // 数え方（例：こ）
        total: varName, // 全部の数が入る変数
        each: varName, // 1人分が入る変数
        rest: varName, // あまりが入る変数
        to: z.array(z.string()).min(1), // 分ける相手（cast の名前）
      })
      .optional(),
    expect: z.record(z.string(), z.number()).optional(),
    shield: z.boolean().default(false), // 影の盾（あるあいだは攻撃が効かない）
    // 影の霧：この言葉が画面に表示されると晴れる（あやつられた動物は、名前を呼ばれると目をさます）。霧があるあいだは攻撃がとどかない
    call: z.string().optional(),
    boss: z.boolean().default(false), // ボス（大きく出す）
    program: z.array(stmt).min(1), // 作戦書（はじめの並び）
    // 行の並べかえ：none できない / after 1回実行したあとでできる / always はじめからできる
    reorder: z.enum(['none', 'after', 'always']).default('none'),
    // 候補から選んで行を直す（line は何行目か。when：after 1回実行したあと / always はじめから）
    fix: z.object({ line: z.number().int().min(1), options: z.array(stmt).min(2), when: z.enum(['after', 'always']).default('after') }).optional(),
    // 実行する前の予想（書くと、答えてからでないと実行できない）
    predict: z
      .object({ q: z.string(), options: z.array(z.object({ text: z.string(), ok: z.boolean().default(false) })).min(2) })
      .refine((x) => x.options.some((o) => o.ok), { message: 'predict の options に、ok: true が1つもありません' })
      .optional(),
    hint: z.string().optional(), // 失敗したあとに見られるヒント
    ok: z.string(), // 作戦が成功したときの文
  })
  .strict()
  .refine((b) => (b.share ? !!b.expect && !b.enemy : !!b.enemy && !!b.shadow), {
    message: 'battle には「enemy と shadow」か「share と expect」のどちらかを書いてください',
  });

const step = z.union([
  // セリフ（who を書かないとナレーション）。learn に用語を書くと、このセリフのあとから、その用語の意味を見るボタンが出る
  z.object({ who: z.string().optional(), text: z.string(), learn: z.string().optional() }).strict(),
  // 背景を変える（脱出ゲーム型では、部屋の名前と壁の番号 wall（0から）、または組み立て台 board も選べる）
  z.object({ scene: z.string(), wall: z.number().int().min(0).optional() }).strict(),
  // 画面に出すキャラ（cast の名前。左から順に、2人まで）
  z.object({ show: z.array(z.string()).max(2) }).strict(),
  // 選択問題。正解の選択肢に ok: true。reply は選んだときの返事
  z
    .object({
      choice: z.object({
        q: z.string(),
        hint: z.string().optional(),
        options: z.array(z.object({ text: z.string(), ok: z.boolean().default(false), reply: z.string() })).min(2),
      }),
    })
    .strict()
    .refine((x) => x.choice.options.some((o) => o.ok), { message: 'choice の options に、ok: true の正解が1つもありません' }),
  // 五十音ずらしの暗号を、ずらす数を変えながら読む道具
  z
    .object({
      caesar: z.object({
        q: z.string(),
        cipher: z.string(), // 暗号文（カタカナ）
        shift: z.number().int().min(0).max(10), // 正しいずらす数（鍵）
        plain: z.string(), // 正しく読んだときの文（ビルドのときに合っているか確かめる）
        hint: z.string().optional(),
        ok: z.string(), // 正しく読めたときの返事
      }),
    })
    .strict(),
  // 1つずつ確かめるボタン（電子署名の確認など）。全部確かめると先に進める
  z
    .object({
      check: z.object({
        q: z.string(),
        button: z.string(),
        items: z.array(z.object({ label: z.string(), body: z.string(), result: z.string(), ok: z.boolean() })).min(1),
      }),
    })
    .strict(),
  // 相談タイム（ペアで話し合う）。seconds はタイマーの秒数（書かないと45秒）。時間の前でも先に進める
  z.object({ talk: z.string(), seconds: z.number().int().min(10).max(180).optional() }).strict(),
  // 用語カード（同じ分野の用語集から説明を出す）
  z.object({ term: z.string() }).strict(),
  // 仕分けパズル（正解すると先に進める）
  z.object({ sort: sortSpec.extend({ ok: z.string() }) }).strict(),
  // ---- 脱出ゲーム型 ----
  // しるし（フラグ）をつける。部屋のものが使えるようになる・絵が変わる など
  z.object({ set: z.string() }).strict(),
  // 部屋を見回して調べる。until のしるしが全部そろうと先に進める（「got:部品の名前」は、その部品を拾ったしるし）
  z.object({ room: z.string(), goal: z.string(), until: z.array(z.string()).min(1), wall: z.number().int().min(0).optional() }).strict(),
  // 組み立て台（board）に部品を取り付ける。slots に書いた取り付け口が全部うまると先に進める
  z.object({ build: z.object({ goal: z.string(), slots: z.array(z.string()).min(1) }) }).strict(),
  // ---- RPG型 ----
  // 作戦書（プログラム）どおりに勇者が戦う。敵の動物のかげの力を0にすると、影が消えて正気に戻る
  z.object({ battle: battleSpec }).strict(),
]);

// 部屋にあるもの（押すと調べられる）
const thing = z
  .object({
    id: z.string(),
    name: z.string(), // 読み上げ用の名前（例：パソコンのケース）
    art: z.string(), // 絵（src/lib/art.ts の THINGS・PARTS）
    at: z.tuple([z.number(), z.number()]), // 置く場所（画面を 160×90 マスとしたときの左上）
    look: z.string().optional(), // 調べたときの文
    if: z.string().optional(), // このしるしがあるときだけ見える
    unless: z.string().optional(), // このしるしがあると見えない
    need: z.string().optional(), // 使うのに必要なしるし（ないときは wait の文）
    wait: z.string().optional(),
    take: z.string().optional(), // 拾える部品（items の名前）。拾うと見えなくなる
    got: z.string().optional(), // 拾ったときの文
    open: z.string().optional(), // 押すと、このしるしがつく（引き出しを開ける など）
    card: z.object({ title: z.string(), lines: z.array(z.string()).min(1) }).optional(), // 書いてあることを大きく見る
    lock: z
      .object({
        q: z.string(),
        code: z.string().regex(/^\d{1,6}$/).optional(), // 数字の鍵
        sort: sortSpec.omit({ q: true }).optional(), // 仕分けの鍵
        hint: z.string().optional(),
        ok: z.string(),
        open: z.string(), // 開いたときにつくしるし
      })
      .refine((x) => (x.code ? 1 : 0) + (x.sort ? 1 : 0) === 1, { message: 'lock には code か sort のどちらか1つを書いてください' })
      .optional(),
  })
  .strict();

const quests = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/quests' }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    type: z.enum(['novel', 'escape', 'rpg']), // ゲームの型（novel：ノベル型、escape：脱出ゲーム型、rpg：RPG型）
    unit: unitNo,
    topic: z.string(), // units.yaml の topics の name のどれか
    order: z.number().default(1),
    minutes: z.number(), // 目安の時間（分）
    summary: z.string(), // 一覧に出す紹介
    learn: z.array(z.string()).min(1), // このクエストでわかること
    password: z.string(), // クリアの合言葉（先生が確かめる）
    labs: z.array(z.string()).default([]), // 関係する「しくみを学ぶ」教材
    cast: z.record(
      z.string(),
      z.object({
        name: z.string(),
        sprite: z.enum(['robot', 'chef', 'cook', 'owl', 'engineer', 'hero', 'shadow', 'rabbit', 'boar', 'turtle', 'fox', 'tanuki', 'bear', 'wolf', 'deer', 'squirrel', 'crow', 'goat', 'eagle']), // ドット絵（src/lib/pixel.ts）
        look: z.string().optional(), // art: 3d のときの絵の名前（public/art3d/<look>.webp）。書かないと sprite から決める
      }),
    ),
    hero: z.string().optional(), // RPG型：作戦書どおりに戦う勇者（cast の名前）
    // 絵：pixel（ドット絵。src/lib/pixel.ts）か 3d（3D の絵。public/art3d/、作り方は tools/art3d/）
    art: z.enum(['pixel', '3d']).default('pixel'),
    // 主人公を選べるようにする（最初の人が、cast の hero の名前と同じ）。お話の文の名前も、選んだ人の名前にかわる
    heroes: z.array(z.object({ name: z.string(), look: z.string(), note: z.string().optional() })).min(2).optional(),
    // サムネイル（書かないと、1章の最初の背景とキャラ）
    thumb: z.object({ scene: z.string(), wall: z.number().int().min(0).optional(), show: z.array(z.string()).max(2).default([]) }).optional(),
    // ---- 脱出ゲーム型だけで使う ----
    items: z.record(z.string(), z.object({ name: z.string(), art: z.string(), desc: z.string() })).default({}), // 拾える部品
    rooms: z
      .record(
        z.string(),
        z.object({
          walls: z.array(z.object({ name: z.string(), bg: z.string(), things: z.array(thing) })).min(1), // 見回せる壁（左から右へ）
        }),
      )
      .default({}),
    board: z
      .object({
        bg: z.string(), // 組み立て台の絵（src/lib/art.ts の BOARDS）
        slots: z.array(
          z
            .object({
              id: z.string(),
              name: z.string(), // 取り付け口の名前（画面に出る）
              item: z.union([z.string(), z.array(z.string())]), // 取り付けられる部品
              at: z.tuple([z.number(), z.number()]),
              art: z.string().optional(), // 空いているときの絵（src/lib/art.ts の SLOTS）
              size: z.tuple([z.number(), z.number()]).optional(), // 絵がないときの大きさ
              done: z.string().optional(), // 取り付けたあとの絵（書かないと部品の絵）
              need: z.string().optional(), // 先に取り付けておく取り付け口
              turn: z.union([z.literal(2), z.literal(4)]).optional(), // 向き合わせ（2：半回転、4：4分の1回転ずつ）
              place: z.union([z.string(), z.record(z.string(), z.string())]), // 取り付けたときの説明（部品ごとに変えるときは「部品の名前: 説明」）
            })
            .strict(),
        ),
      })
      .optional(),
    chapters: z.array(z.object({ title: z.string(), steps: z.array(step).min(1) })).min(1),
  }),
});

// 共通テスト演習（src/content/exams/*.yaml。ファイル名がそのまま URL になる：/exams/play/<ファイル名>/）
//   1ファイルが1つの大問。lead（場面の説明）のあとに、問1・問2…（sections）が続く
//   文やプログラムの中の空欄は【ア】のように書き、その問の blanks に、空欄ごとの解答群・正解・解説を書く
//   空欄の記録用の ID は「ファイル名#ア」。空欄の記号は、あとから付けかえない
//   書き方は exams/ranking-program.yaml（第3問の形）と exams/sleep-and-smartphone.yaml（第4問の形）を参照
//   第1問の形（小問集合）のように分野をまたぐ大問は、unit と topic を書かない。演習の一覧の最初「分野をまたぐ問題」に出る。
//   そのときは、空欄の terms がどの分野の用語かを、空欄の unit に書く
const MARKS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ';
const exams = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/exams' }),
  schema: z
    .object({
      title: z.string(),
      part: z.number().int().min(1).max(4), // 共通テストの第何問の形か
      unit: z.number().int().min(1).max(4).optional(), // 分野をまたぐ大問は書かない
      topic: z.string().optional(), // units.yaml の細かい分野の名前（分野をまたぐ大問は書かない）
      minutes: z.number().int().positive(), // 目安の時間
      summary: z.string(),
      learn: z.array(z.string()).min(1),
      lead: z.array(z.string()).min(1), // 場面の説明（段落ごと）
      sections: z
        .array(
          z
            .object({
              text: z.array(z.string()).min(1), // 問の本文（段落ごと）。空欄は【ア】
              code: z.array(z.string()).optional(), // プログラム（共通テスト用プログラム表記。行番号つきで出す）
              fig: quizFig.optional(),
              note: z.string().optional(), // 図やプログラムのあとの補足
              blanks: z
                .array(
                  z
                    .object({
                      mark: z.string().regex(new RegExp(`^[${MARKS}]$`)),
                      choices: z.array(z.string()).min(2).max(8), // 解答群（⓪①②…の順に表示）
                      answer: z.string(),
                      explain: z.string(),
                      terms: z.array(z.string()).default([]),
                      unit: z.number().int().min(1).max(4).optional(), // 分野をまたぐ大問で、terms がどの分野の用語か
                      codeChoices: z.boolean().default(false), // 解答群をプログラムとして見せる（書き方の切りかえで変わる）
                      pattern: z.string().optional(), // この空欄で使うパターン（src/lib/patterns.ts の id）。まちがえたとき「このパターンを練習する」を出す
                    })
                    .strict()
                    .refine((b) => b.choices.includes(b.answer), { message: 'answer が choices の中にありません' }),
                )
                .min(1),
            })
            .strict(),
        )
        .min(1),
    })
    .strict()
    .superRefine((e, ctx) => {
      if ((e.unit === undefined) !== (e.topic === undefined)) ctx.addIssue({ code: 'custom', message: 'unit と topic は、両方書くか、両方書かない（分野をまたぐ大問）かにしてください' });
      const marks = e.sections.flatMap((s) => s.blanks.map((b) => b.mark));
      // 空欄の記号は、ア・イ・ウ…の順に、重ならずに使う
      marks.forEach((m, i) => {
        if (m !== MARKS[i]) ctx.addIssue({ code: 'custom', message: `空欄の記号は ア から順に使ってください（${i + 1}つ目が「${m}」）` });
      });
      // 文・プログラムの中の【ア】と、blanks の記号が合っているか（前の問の空欄を、本文で引き合いに出すのはよい）
      e.sections.forEach((s, i) => {
        const inText = [...[...s.text, ...(s.code ?? [])].join('\n').matchAll(/【(.)】/g)].map((m) => m[1]);
        const want = s.blanks.map((b) => b.mark);
        const before = new Set(e.sections.slice(0, i).flatMap((x) => x.blanks.map((b) => b.mark)));
        const missing = want.filter((m) => !inText.includes(m));
        const extra = inText.filter((m) => !want.includes(m) && !before.has(m));
        if (missing.length || extra.length)
          ctx.addIssue({ code: 'custom', message: `問${i + 1}：本文の空欄と blanks が合いません（本文にない：${missing.join('・') || 'なし'}、blanks にない：${extra.join('・') || 'なし'}）` });
      });
    }),
});

export const collections = { units, labs, terms, quizzes, quests, exams };
