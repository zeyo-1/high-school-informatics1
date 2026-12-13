// しくみを学ぶ「プログラムを1行ずつ動かす」の画面
//   コードエディタ風の画面で、プログラムを自由に書きかえて実行してみる教材。
//   ▶ 実行：最後まで一度に実行する。　1行ずつ実行：1行ごとに止まり、その行で何が起きたかを右の解説に出す。
//   コンソールには、表示した文字と、本物と同じ形の英語のエラーを出す（日本語の説明は右の解説に出す）。
//   右の解説には、実行する前は「各行がすること」、実行したあとは「各行で起きたこと・表示したもの」を出す。
//   お題ごとのミッションは、最後まで実行した結果で自動的に判定する。
import { Program, convertLine, highlight, loadNt, parseLine, saveNt, showVal, type Expr, type Nt, type Stmt, type StepResult, type Val } from './proglang';
import { emitLearn } from './learn';

// ---------------- STEP・お題・ミッション ----------------
type Run = { out: string[]; vars: Map<string, Val>; jp: string[]; stepped: boolean };
// hint.hl：ヒントを開いたとき、エディタで目立たせる行（行の番号か、その行に合う正規表現。正規表現は共通テスト用の書き方の行に当てる）
type Hint = { text: string; hl?: number[] | RegExp };
// answer：解答のプログラム（共通テスト用の書き方）。answerNote：解答についての説明
type Mission = { id: string; text: string; check: (r: Run) => boolean | string; hint?: Hint; answer: string[]; answerNote?: string };
type Task = { id: string; title: string; lines: string[]; onlyReorder?: boolean; missions: Mission[] };
type Step = { id: string; tab: string; title: string; intro: string; tasks: Task[]; examples?: { title: string; lines: string[] }[] };

const flat = (s: string) => s.replace(/\s/g, '');
const outIs = (r: Run, want: string[]) => r.out.length === want.length && r.out.every((o, i) => flat(o) === flat(want[i]));
const norm = (l: string) => l.replace(/#.*/, '').replace(/\s+/g, ' ').trim();
const sameBag = (a: string[], b: string[]) => {
  const x = a.map(norm).filter(Boolean).sort().join('\n');
  const y = b.map(norm).filter(Boolean).sort().join('\n');
  return x === y;
};

const STEPS: Step[] = [
  {
    id: 's1',
    tab: '上から順に',
    title: 'STEP 1　上から順に実行される（順次構造）',
    intro: 'プログラムは、上の行から1行ずつ、書かれた順に実行される。行の順番を入れかえると、結果がどう変わるか確かめよう。',
    tasks: [
      {
        id: 't1a',
        title: '表示の順番',
        lines: ['表示する("3")', '表示する("出発！")', '表示する("1")', '表示する("2")'],
        onlyReorder: true,
        missions: [
          {
            id: 'm1a',
            text: '行を並べかえて、「1」「2」「3」「出発！」の順に表示させよう',
            check: (r) => outIs(r, ['1', '2', '3', '出発！']),
            hint: { text: '表示は、上の行から順に出る。いちばん上に来るのは「1」を表示する行。行の左の ⠿ をつまんで動かすか、行の右の ▲ ▼ を押そう。', hl: /^表示する\("1"\)$/ },
            answer: ['表示する("1")', '表示する("2")', '表示する("3")', '表示する("出発！")'],
          },
        ],
      },
      {
        id: 't1b',
        title: '同じ行でも、順番で変わる',
        lines: ['x = 3', '表示する(x)', 'x = x + 1', 'x = x * 2'],
        onlyReorder: true,
        missions: [
          {
            id: 'm1b',
            text: '行を並べかえて、表示が 8 になるようにしよう',
            check: (r) => outIs(r, ['8']),
            hint: { text: '表示する(x) の行は、計算がすべて終わってから実行したい。3 に 1 をたしてから 2 倍すると 8 になる。', hl: /^表示する\(x\)$/ },
            answer: ['x = 3', 'x = x + 1', 'x = x * 2', '表示する(x)'],
          },
          {
            id: 'm1c',
            text: '行を並べかえて、表示が 7 になるようにしよう',
            check: (r) => outIs(r, ['7']),
            hint: { text: '3 を 2 倍してから 1 をたすと 7 になる。目立たせた2行の順番を入れかえよう。', hl: /^x = x [*+] [12]$/ },
            answer: ['x = 3', 'x = x * 2', 'x = x + 1', '表示する(x)'],
          },
        ],
      },
    ],
  },
  {
    id: 's2',
    tab: '変数と代入',
    title: 'STEP 2　変数と代入',
    intro: '変数は、名前のついた箱。「=」は、右側を計算して、左側の箱に入れる命令（代入）。箱に新しく入れると、前の中身は上書きされて消える。',
    tasks: [
      {
        id: 't2a',
        title: '箱の中身を確かめる',
        lines: ['a = 5', 'b = a', 'a = 8', '表示する(a, b)'],
        missions: [
          {
            id: 'm2s',
            text: '「1行ずつ実行」を4回押して、1行ごとに a と b の中身がどう変わるか確かめよう',
            check: (r) => r.stepped,
            hint: { text: '「1行ずつ実行」を押すたびに、1行だけ実行される。右の「変数の中身」を見よう。目立たせた3行目を実行したあと、b の中身は変わる？', hl: /^a = 8$/ },
            answer: ['a = 5', 'b = a', 'a = 8', '表示する(a, b)'],
            answerNote: 'プログラムはそのままで「1行ずつ実行」を4回押す。2行目で b に入るのは、そのときの a の中身 5 のコピー。3行目で a に 8 を入れても、b の中身は 5 のまま変わらない。',
          },
          {
            id: 'm2t',
            text: '行を並べかえて（行の中身は書きかえずに）、「88」と表示させよう',
            check: (r) => (outIs(r, ['88']) ? sameBag(r.jp, ['a = 5', 'b = a', 'a = 8', '表示する(a, b)']) || '行の中身は書きかえずに、順番だけを入れかえよう。' : false),
            hint: { text: 'b に 8 を入れたい。a が 8 になったあとで b = a を実行すれば、b にも 8 が入る。目立たせた行を動かそう。', hl: /^b = a$/ },
            answer: ['a = 5', 'a = 8', 'b = a', '表示する(a, b)'],
          },
        ],
      },
      {
        id: 't2b',
        title: 'HP を回復する',
        lines: ['hp = 45', 'hp = 30', '表示する(hp)'],
        missions: [
          {
            id: 'm2b',
            text: '2行目の右側を書きかえて、hp が 30 ふえるようにしよう（表示が 75 になる）',
            check: (r) => {
              if (!outIs(r, ['75'])) return false;
              const code = r.jp.map(norm).filter(Boolean);
              if (code[0] !== 'hp = 45') return '1行目の hp = 45 は、そのままにしておこう。';
              if (code.some((l) => /75/.test(l))) return '75 と直接書かずに、今の hp の中身をもとに計算しよう。';
              return true;
            },
            hint: { text: '「hp = 30」は、hp の中身を 30 に上書きする。右側に hp と書くと、今の hp の中身（45）が使われる。', hl: [1] },
            answer: ['hp = 45', 'hp = hp + 30', '表示する(hp)'],
          },
        ],
      },
      {
        id: 't2c',
        title: 'チャレンジ：中身を入れかえる',
        lines: ['a = 5', 'b = 8', '# この下に行を書き加えて、a と b の中身を入れかえよう', '表示する(a, b)'],
        missions: [
          {
            id: 'm2c',
            text: '3行目（コメント）の下に行を書き加えて、a と b の中身を入れかえ、「85」と表示させよう（5 や 8 などの数は新しく書かない）',
            check: (r) => {
              if (!outIs(r, ['85'])) return false;
              const code = r.jp.map(norm).filter(Boolean);
              if (code[0] !== 'a = 5' || code[1] !== 'b = 8') return '1行目と2行目は、そのままにしておこう。';
              if (code.slice(2).some((l) => /\d/.test(l.replace(/"[^"]*"/g, '')))) return '3行目からは、数を書かずに入れかえよう。';
              return true;
            },
            hint: { text: 'a = b と書くと、a の中身 5 は上書きされて消えてしまう。消える前に、別の箱（たとえば tmp）にうつしておこう。', hl: [2] },
            answer: ['a = 5', 'b = 8', '# この下に行を書き加えて、a と b の中身を入れかえよう', 'tmp = a', 'a = b', 'b = tmp', '表示する(a, b)'],
            answerNote: 'tmp = a で 5 を別の箱にうつしてから、a = b で a に 8 を入れ、b = tmp で b に 5 を入れる。',
          },
        ],
      },
    ],
  },
  {
    id: 's3',
    tab: '計算の記号',
    title: 'STEP 3　計算の記号と計算の順番',
    intro: 'かけ算・わり算は、たし算・ひき算より先に計算される。わり算には3つの記号がある（ページの下の「書き方の一覧」を見よう）。「1行ずつ実行」を押すと、計算の順番を右の解説で確かめられる。',
    tasks: [
      {
        id: 't3a',
        title: '計算の順番',
        lines: ['kougeki = 12 + 5 * 2', '表示する(kougeki)'],
        missions: [
          {
            id: 'm3a',
            text: '1行目にかっこ ( ) を書き加えて、表示が 34 になるようにしよう',
            check: (r) => {
              if (!outIs(r, ['34'])) return false;
              return flat(norm(r.jp[0] ?? '')).replace(/[()]/g, '') === 'kougeki=12+5*2' || '1行目の数と記号はそのままで、かっこだけを書き加えよう。';
            },
            hint: { text: 'かっこの中は、先に計算される。先に計算したいのは「12 + 5」。', hl: [0] },
            answer: ['kougeki = (12 + 5) * 2', '表示する(kougeki)'],
          },
        ],
      },
      {
        id: 't3b',
        title: 'どんぐりを分ける',
        lines: ['donguri = 100', 'hitori = donguri / 3', 'amari = donguri % 3', '表示する(hitori, "こずつ、あまり", amari, "こ")'],
        missions: [
          {
            id: 'm3b',
            text: '2行目のわり算の記号「/」を書きかえて、「33こずつ、あまり1こ」と表示させよう',
            check: (r) => outIs(r, ['33こずつ、あまり1こ']),
            hint: { text: '「/」は、小数まで計算するわり算。わり算の答えの整数の部分（商）を求める記号に書きかえよう。記号は、ページの下の「書き方の一覧」にある。', hl: [1] },
            answer: ['donguri = 100', 'hitori = donguri ÷ 3', 'amari = donguri % 3', '表示する(hitori, "こずつ、あまり", amari, "こ")'],
          },
          {
            id: 'm3d',
            text: '1行目の 100 を 200 に書きかえて実行し、1人分とあまりがどう変わるか確かめよう',
            check: (r) => outIs(r, ['66こずつ、あまり2こ']),
            hint: { text: '目立たせた1行目の数を書きかえて、「▶ 実行」を押そう（2行目は、ミッション1で書きかえたままにしておく）。', hl: [0] },
            answer: ['donguri = 200', 'hitori = donguri ÷ 3', 'amari = donguri % 3', '表示する(hitori, "こずつ、あまり", amari, "こ")'],
          },
        ],
      },
    ],
  },
  {
    id: 's4',
    tab: '文字列',
    title: 'STEP 4　文字列と変数',
    intro: '「"」でかこんだ文字の並びを文字列という。かこむと、その文字がそのまま使われる。かこまないと、変数の名前として読まれる。',
    tasks: [
      {
        id: 't4a',
        title: '名前をよぶ',
        lines: ['namae = ソラ', '表示する("namae", "、目をさまして！")'],
        missions: [
          {
            id: 'm4a',
            text: '1行目と2行目の「"」を、書き加えたり消したりして、「ソラ、目をさまして！」と表示させよう',
            check: (r) => outIs(r, ['ソラ、目をさまして！']),
            hint: { text: '文字そのものを使いたいときは「"」でかこむ。変数の中身を使いたいときは、かこまずに変数の名前を書く。1行目のソラは文字そのもの、2行目の namae は変数として使いたい。', hl: [0, 1] },
            answer: ['namae = "ソラ"', '表示する(namae, "、目をさまして！")'],
          },
        ],
      },
      {
        id: 't4b',
        title: '文字列の "3" と、数の 3',
        lines: ['kosu = "3"', 'kosu = kosu + 1', '表示する(kosu, "こ")'],
        missions: [
          {
            id: 'm4b',
            text: '1行目の "3" を書きかえて、「4こ」と表示させよう',
            check: (r) => outIs(r, ['4こ']),
            hint: { text: '"3" は「"」でかこまれているので、文字列。文字列と数は、たし算できない。', hl: [0] },
            answer: ['kosu = 3', 'kosu = kosu + 1', '表示する(kosu, "こ")'],
          },
        ],
      },
    ],
  },
  {
    id: 's5',
    tab: '自由に書く',
    title: 'STEP 5　自由に書いて動かす',
    intro: '自由にプログラムを書いて動かそう。「例を読みこむ」から、謎解き『作戦書の読み方』に出てきた作戦書も試せる。',
    tasks: [
      {
        id: 't5',
        title: '自由に書く',
        lines: ['# 自由に書いて、▶ 実行 を押そう', 'namae = "ユウ"', '表示する("こんにちは、", namae, "さん")'],
        missions: [],
      },
    ],
    examples: [
      { title: '力をためる（第2章）', lines: ['chikara = 10', 'chikara = chikara + 5', 'chikara = chikara + 10', '表示する(chikara, "のダメージ")'] },
      { title: '上書きに注意（第2章）', lines: ['chikara = 20', 'chikara = 10', '表示する(chikara)', 'chikara = chikara + 10', '表示する(chikara)'] },
      { title: 'ダメージの計算（第3章）', lines: ['chikara = 12', 'dmg = (chikara + 5) * 2', '表示する(dmg, "のダメージ")'] },
      { title: 'どんぐりを分ける（第3章）', lines: ['donguri = 100', 'hitori = donguri ÷ 3', 'amari = donguri % 3', '表示する(hitori, "こずつ、あまり", amari, "こ")'] },
      { title: '名前をよぶ声（第4章）', lines: ['namae = "ユキ"', '表示する("目をさまして、", namae)'] },
    ],
  },
];

/** すべてのミッション（学習記録で、進み具合を出すのに使う） */
export const MISSIONS = STEPS.flatMap((s) => s.tasks.flatMap((t) => t.missions.map((m) => ({ id: m.id, text: m.text, step: s.tab, task: t.title }))));

// ---------------- 保存（この端末のブラウザの中だけ） ----------------
const LAB_ID = 'program-line-by-line';
const KEY = `sawatte.lab.${LAB_ID}`;
const THEME_KEY = 'sawatte.editor.theme';
export const THEMES: [string, string][] = [
  ['dark', 'ダーク'],
  ['light', 'ライト'],
  ['navy', '夜空'],
  ['cream', 'クリーム'],
  ['neon', 'ネオン'],
  ['hc', 'ハイコントラスト'],
];
type Saved = { done: string[]; code: Record<string, { nt: Nt; lines: string[] }>; step: number; task: Record<string, number> };
const load = (): Saved => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { done: s.done ?? [], code: s.code ?? {}, step: s.step ?? 0, task: s.task ?? {} };
  } catch {
    return { done: [], code: {}, step: 0, task: {} };
  }
};
const store = (s: Saved) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
};
const loadTheme = () => {
  try {
    const t = localStorage.getItem(THEME_KEY) ?? '';
    return THEMES.some(([k]) => k === t) ? t : 'dark';
  } catch {
    return 'dark';
  }
};

// 式の中に出てくる変数
function varsIn(e: Expr, out = new Set<string>()): Set<string> {
  if (e.t === 'var') out.add(e.name);
  else if (e.t === 'op') varsIn(e.r, varsIn(e.l, out));
  else if (e.t === 'neg' || e.t === 'paren') varsIn(e.e, out);
  return out;
}
// エラーの種類（"TypeError: …" → "TypeError"）
const errName = (py?: string) => (py ?? '').split(':')[0] || 'Error';

// ---------------- 画面 ----------------
type ConLine = { k: 'cmd' | 'out' | 'err' | 'code' | 'done'; t: string };

export function startCodeLab(root: HTMLElement) {
  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const saved = load();
  let nt: Nt = loadNt();
  let si = Math.min(saved.step, STEPS.length - 1);
  let lines: string[] = [];
  let mode: 'edit' | 'step' = 'edit'; // step：1行ずつ実行している途中（プログラムは書きかえられない）
  let prog: Program | null = null;
  let res: StepResult[] = []; // 実行した行の結果（解説に出す）
  let ran: '' | 'all' | 'step' = ''; // 解説に出している実行。'' は、まだ実行していないか、そのあと書きかえた
  let note = ''; // ミッションについての知らせ
  let newly: string[] = []; // いまクリアしたミッション
  let hint = false; // ヒントを開いているか
  let about = false;
  let open = new Set<number>(); // 解説を開いている行
  let auto = -1; // 実行で自動的に開いた行（1行ずつ実行で次へ進むと閉じる）
  let ansMi = 0; // 解答で見ているミッション
  let cur = -1; // カーソルのある行
  let col = 1; // カーソルのある列（ステータスバーに出す）
  let con: ConLine[] = [];
  const win = $('[data-ws]'); // エディタの窓（テーマはここだけ）

  const step = () => STEPS[si];
  const ti = () => Math.min(saved.task[step().id] ?? 0, step().tasks.length - 1);
  const task = () => step().tasks[ti()];
  const fileName = () => (nt === 'py' ? 'main.py' : 'プログラム');
  const ALL = STEPS.flatMap((s, i) => s.tasks.map((_, k) => [i, k] as const));
  const pos = () => ALL.findIndex(([i, k]) => i === si && k === ti());
  const cleared = (t: Task) => t.missions.length > 0 && t.missions.every((m) => saved.done.includes(m.id));
  const finished = () => !!prog && prog.next() < 0;

  function loadTask() {
    const t = task();
    const c = saved.code[t.id];
    const src = c ? c : { nt: 'jp' as Nt, lines: t.lines };
    lines = src.lines.map((l) => convertLine(l, src.nt, nt));
    toEdit();
    con = [];
    hint = false;
    note = '';
    cur = -1;
    open = new Set();
    auto = -1;
  }
  function goTask(i: number, k: number) {
    si = i;
    saved.step = i;
    saved.task[STEPS[i].id] = k;
    store(saved);
    about = false;
    loadTask();
    draw();
    $('[data-task-title]').scrollIntoView({ block: 'nearest' });
  }
  function saveCode() {
    saved.code[task().id] = { nt, lines: [...lines] };
    store(saved);
  }
  function toEdit() {
    mode = 'edit';
    prog = null;
    res = [];
    ran = '';
    newly = [];
  }

  // ---- テーマ ----
  function setTheme(t: string) {
    win.dataset.theme = t;
    $<HTMLSelectElement>('[data-theme-pick]').value = t;
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {}
  }

  // ---- STEP とお題の一覧・お題とミッション ----
  function drawCourse() {
    $('[data-course]').innerHTML = STEPS.map((s, i) => {
      const tasks = s.tasks
        .map((t, k) => {
          const on = i === si && k === ti();
          const ok = cleared(t);
          return `<button type="button" class="ct${on ? ' on' : ''}${ok ? ' ok' : ''}" data-go="${i}-${k}" title="${esc(t.title)}" aria-label="${i + 1}-${k + 1} ${esc(t.title)}${ok ? '（クリア）' : ''}"${on ? ' aria-current="step"' : ''}>${i + 1}-${k + 1}</button>`;
        })
        .join('');
      return `<li class="cs${i === si ? ' on' : ''}"><button type="button" class="cs-h" data-go="${i}-0"><span class="cs-n">STEP ${i + 1}</span>${esc(s.tab)}</button><div class="cs-t">${tasks}</div></li>`;
    }).join('');
    root.querySelector<HTMLElement>('.cs.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function drawTask() {
    const s = step();
    const t = task();
    $('[data-task-n]').textContent = `${si + 1}-${ti() + 1}`;
    $('[data-task-title]').textContent = t.title;
    const p = pos();
    $<HTMLButtonElement>('[data-prev]').disabled = p <= 0;
    $<HTMLButtonElement>('[data-next]').disabled = p >= ALL.length - 1;
    $('[data-missions]').innerHTML = t.missions
      .map((m) => {
        const ok = saved.done.includes(m.id);
        return `<li class="ms${ok ? ' ok' : ''}${newly.includes(m.id) ? ' new' : ''}"><span class="ms-c" aria-hidden="true">${ok ? '✓' : ''}</span><span>${esc(m.text)}</span>${ok ? '<span class="sr-only">（クリア）</span>' : ''}</li>`;
      })
      .join('');
    $('[data-missions-box]').hidden = !t.missions.length;
    const hm = hintMission();
    if (!hm) hint = false;
    const h = $('[data-hint]');
    h.hidden = !hm;
    h.setAttribute('aria-expanded', String(hint));
    $('[data-hint-t]').textContent = hint ? 'ヒントを閉じる' : 'ヒントを見る';
    const ht = $('[data-hint-text]');
    ht.hidden = !hint || !hm;
    if (hm) {
      const n = t.missions.indexOf(hm) + 1;
      ht.innerHTML = `${t.missions.length > 1 ? `<span class="hint-n">ミッション${n}のヒント</span>` : ''}${esc(hm.hint!.text)}`;
    }
    $('[data-ans]').hidden = !t.missions.length;
    $('[data-about]').setAttribute('aria-expanded', String(about));
    $('[data-step-intro]').hidden = !about;
    $('[data-step-intro]').textContent = s.intro;
    const ex = $('[data-examples]');
    ex.hidden = !s.examples;
    if (s.examples) {
      $<HTMLSelectElement>('[data-example]').innerHTML =
        '<option value="">例を読みこむ…</option>' + s.examples.map((e, i) => `<option value="${i}">${esc(e.title)}</option>`).join('');
    }
  }

  // ---- ヒント ----
  // まだクリアしていない最初のミッションのヒント
  const hintMission = () => task().missions.find((m) => m.hint && !saved.done.includes(m.id)) ?? null;
  function hintLines(): Set<number> {
    const hl = hint ? hintMission()?.hint?.hl : undefined;
    if (!hl) return new Set();
    if (Array.isArray(hl)) return new Set(hl.filter((i) => i < lines.length));
    return new Set(lines.flatMap((l, i) => (hl.test(norm(convertLine(l, nt, 'jp'))) ? [i] : [])));
  }

  // ---- エディタ ----
  const GRIP = '<span class="ln-grip" aria-hidden="true"><svg viewBox="0 0 10 16"><circle cx="2.5" cy="3" r="1.5"/><circle cx="7.5" cy="3" r="1.5"/><circle cx="2.5" cy="8" r="1.5"/><circle cx="7.5" cy="8" r="1.5"/><circle cx="2.5" cy="13" r="1.5"/><circle cx="7.5" cy="13" r="1.5"/></svg></span>';
  const badOf = (l: string) => {
    const st = parseLine(l, nt);
    return st.t === 'bad' ? st : null;
  };
  let hintSet = new Set<number>();
  function lineHtml(l: string, i: number) {
    const reorder = !!task().onlyReorder;
    const stepping = mode === 'step';
    const nx = stepping ? prog?.next() ?? -1 : -1;
    const err = ran ? prog?.error?.line ?? -1 : -1;
    const last = res[res.length - 1];
    const bad = !stepping && i !== err ? badOf(l) : null;
    const hl = hintSet.has(i);
    const cls = [
      'ln',
      i === cur && !stepping ? 'cur' : '',
      i === err ? 'err' : '',
      stepping && last && i === last.line && last.kind !== 'error' ? 'now' : '',
      i === nx ? 'next' : '',
      bad ? 'bad' : '',
      hl ? 'hint' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const mark = i === err ? '✕' : i === nx ? '▶' : bad ? '●' : '';
    return `<li class="${cls}" data-ln="${i}"${bad ? ` title="${esc(bad.msg)}"` : ''}>
      <span class="gut"><span class="gut-m" aria-hidden="true">${mark}</span><span class="gut-n">${i + 1}</span></span>
      ${GRIP}
      <span class="ln-box"><code class="ln-hl" aria-hidden="true">${highlight(l, nt, esc)}</code><input class="ln-in" data-in="${i}" value="${esc(l)}" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="${i + 1}行目"${reorder || stepping ? ' readonly' : ''}></span>
      <span class="ln-btns">
        <button type="button" class="lb" data-up="${i}" aria-label="${i + 1}行目を上へ"${i === 0 || stepping ? ' disabled' : ''}>▲</button>
        <button type="button" class="lb" data-down="${i}" aria-label="${i + 1}行目を下へ"${i === lines.length - 1 || stepping ? ' disabled' : ''}>▼</button>
        ${reorder ? '' : `<button type="button" class="lb del" data-del="${i}" aria-label="${i + 1}行目を消す"${stepping ? ' disabled' : ''}>×</button>`}
      </span>
    </li>`;
  }
  function drawCode(focus?: { i: number; at?: number }) {
    const box = $('[data-code]');
    const ed = $('[data-ed]');
    ed.classList.toggle('reorder', !!task().onlyReorder);
    ed.classList.toggle('running', mode === 'step');
    hintSet = hintLines();
    box.innerHTML = lines.map(lineHtml).join('');
    fitWidth();
    if (focus) {
      const el = box.querySelector<HTMLInputElement>(`[data-in="${focus.i}"]`);
      if (el) {
        el.focus();
        const at = focus.at ?? el.value.length;
        el.setSelectionRange(at, at);
      }
    }
    $('[data-add]').hidden = mode !== 'edit' || !!task().onlyReorder;
    $('[data-file]').textContent = fileName();
    $('[data-reorder-note]').hidden = !task().onlyReorder || mode !== 'edit';
    drawStatus();
  }
  // 1行だけ、色分けと書きまちがいの印を更新する（入力のたび）
  function refreshLine(i: number) {
    const li = root.querySelector<HTMLElement>(`[data-ln="${i}"]`);
    if (!li) return;
    li.querySelector('.ln-hl')!.innerHTML = highlight(lines[i], nt, esc);
    const bad = badOf(lines[i]);
    li.classList.toggle('bad', !!bad);
    if (bad) li.title = bad.msg;
    else li.removeAttribute('title');
    li.querySelector('.gut-m')!.textContent = bad ? '●' : '';
    fitWidth();
    syncScroll(li.querySelector<HTMLInputElement>('.ln-in')!);
    drawStatus();
    drawSide();
  }
  // 横に長い行：いちばん長い行に合わせて、どの行の入力欄も同じはばにする（エディタ全体が横にスクロールする）
  function fitWidth() {
    const box = $('[data-code]');
    const r = document.createRange();
    let w = 0;
    box.querySelectorAll<HTMLElement>('.ln-hl').forEach((h) => {
      r.selectNodeContents(h);
      w = Math.max(w, r.getBoundingClientRect().width);
    });
    box.style.setProperty('--hl-w', `${Math.ceil(w) + 24}px`);
  }
  // 入力欄の中がスクロールしたとき、色分けの文字を合わせる
  function syncScroll(el: HTMLInputElement) {
    const hl = el.previousElementSibling as HTMLElement | null;
    if (hl) hl.style.transform = `translateX(${-el.scrollLeft}px)`;
  }
  const IC_ERR = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8" stroke="currentColor" stroke-width="1.5"/></svg>';
  const IC_WARN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8L15 14H1z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 6v4M8 11.4v1.2" stroke="currentColor" stroke-width="1.4"/></svg>';
  function drawStatus() {
    const probs = lines.filter((l) => badOf(l)).length;
    const ln = cur >= 0 ? cur + 1 : 1;
    win.classList.toggle('debugging', mode === 'step');
    $('[data-status]').innerHTML = `
      <span class="sb-i" title="問題">${IC_ERR}${probs}<span class="sb-gap"></span>${IC_WARN}0</span>
      <span class="sb-sp"></span>
      <span class="sb-i">行 ${ln}、列 ${cur >= 0 ? col : 1}</span>
      <span class="sb-i sb-x">スペース: 4</span>
      <span class="sb-i sb-x">UTF-8</span>
      <span class="sb-i sb-x">LF</span>
      <span class="sb-i">${nt === 'py' ? 'Python' : '共通テスト用'}</span>
`;
  }
  // カーソルの位置（行・列）をステータスバーに出す
  function trackCaret(el: HTMLInputElement) {
    const c = (el.selectionStart ?? 0) + 1;
    if (c === col && cur === Number(el.dataset.in)) return;
    col = c;
    drawStatus();
  }

  // ---- コンソール（英語の、本物と同じ形のエラー） ----
  function pushError(line: number, e: { py?: string }) {
    const code = lines[line]?.trim() ?? '';
    const py = e.py || 'Error';
    const file = `  File "${fileName()}", line ${line + 1}`;
    if (/^(SyntaxError|IndentationError)/.test(py)) con.push({ k: 'err', t: file }, { k: 'code', t: `    ${code}` }, { k: 'err', t: py });
    else con.push({ k: 'err', t: 'Traceback (most recent call last):' }, { k: 'err', t: `${file}, in <module>` }, { k: 'code', t: `    ${code}` }, { k: 'err', t: py });
  }
  function drawConsole() {
    const body = $('[data-console]');
    body.innerHTML = con.length
      ? con.map((c) => `<div class="cl ${c.k}">${esc(c.t) || '&nbsp;'}</div>`).join('')
      : '';
    body.scrollTop = body.scrollHeight;
  }

  // ---- 右側：各行の解説（行番号だけをエディタの行と同じ高さにならべ、押すと開く）と、変数の中身 ----
  const narrow = matchMedia('(max-width: 760px)');
  const alignedNow = () => !narrow.matches;
  const traceHtml = (tr: string[]) =>
    `<p class="xi-tr"><span class="xi-tl">計算の順番</span>${tr.map((t, k) => `<span class="tr${k === tr.length - 1 ? ' end' : ''}">${esc(t)}</span>`).join('<span class="tr-a" aria-hidden="true">→</span>')}</p>`;
  const errHtml = (py: string | undefined, msg: string) => `<p class="xi-err">${esc(errName(py))}</p><p class="xi-t">${esc(msg)}</p>`;
  // 1行分の解説：見出しの札（閉じていても見える）と、開くと見える説明
  // 1行分の解説：状態（行番号の色）と、開くと見える説明
  type Row = { st: '' | 'ng' | 'now' | 'dim' | 'next' | 'done'; body: string };
  function rowOf(i: number, stmts: Stmt[], byLine: Map<number, StepResult>): Row | null {
    const raw = lines[i].trim();
    if (!raw) return null;
    const st = stmts[i];
    const what = () => describe(st, i, stmts);
    if (st.t === 'blank') return { st: 'dim', body: '<p class="xi-t">メモ（コメント）。# から右は実行されない。</p>' };
    if (!ran) {
      if (st.t === 'bad') return { st: 'ng', body: `<p class="xi-t ng">${esc(st.msg)}</p>` };
      return { st: '', body: `<p class="xi-t">${what()}</p>` };
    }
    const r = byLine.get(i);
    if (r?.kind === 'error') return { st: 'ng', body: errHtml(r.py, r.msg) };
    if (r) {
      const tr = r.trace && r.trace.length > 1 ? r.trace : null;
      let body = `<p class="xi-t">${esc(tr ? r.plain ?? r.msg : r.msg)}</p>`;
      if (tr) body += traceHtml(tr);
      if (r.kind === 'show') body += `<p class="xi-out"><span class="xi-out-v">${esc(r.output ?? '') || '&nbsp;'}</span></p>`;
      return { st: mode === 'step' && res[res.length - 1] === r ? 'now' : 'done', body };
    }
    if (!res.length && prog?.error?.line === i) return { st: 'ng', body: errHtml(prog.error.py, prog.error.msg) + '<p class="xi-sub">書きまちがいがあると、プログラムは1行も実行されない。</p>' };
    if (mode === 'step' && prog?.next() === i) return { st: 'next', body: `<p class="xi-t">${what()}</p>` };
    return { st: 'dim', body: `<p class="xi-sub">${mode === 'step' ? 'まだ実行していない。' : '実行されなかった。'}</p><p class="xi-t">${st.t === 'bad' ? esc(st.msg) : what()}</p>` };
  }
  function drawSide() {
    const stmts = lines.map((l) => parseLine(l, nt));
    const byLine = new Map(res.map((r) => [r.line, r]));
    const rows = lines
      .map((_, i) => {
        const r = rowOf(i, stmts, byLine);
        if (!r) return `<li class="xr blank" aria-hidden="true"></li>`;
        const o = open.has(i);
        const c = ['xr', o ? 'open' : '', r.st ? `s-${r.st}` : '', i === cur && mode === 'edit' && !ran ? 'cur' : ''].filter(Boolean).join(' ');
        return `<li class="${c}" data-xr="${i}">
          <button type="button" class="xr-h" data-xt="${i}" aria-expanded="${o}" aria-controls="xr-b-${i}" aria-label="${i + 1}行目の解説">
            <span class="xr-n">${i + 1}</span><code class="xr-code">${esc(lines[i].trim())}</code>
          </button>
          <div class="xr-b" id="xr-b-${i}"${o ? '' : ' hidden'}>${r.body}</div>
        </li>`;
      })
      .join('');
    const box = $('[data-xrows]');
    box.innerHTML = rows;
    const ids = lines.flatMap((_, i) => (rowOf(i, stmts, byLine) ? [i] : []));
    const all = ids.length > 0 && ids.every((i) => open.has(i));
    const xa = $<HTMLButtonElement>('[data-xall]');
    xa.hidden = !ids.length;
    xa.setAttribute('aria-pressed', String(all));
    xa.title = all ? 'すべて閉じる' : 'すべて開く';
    xa.setAttribute('aria-label', xa.title);

    // 解説の下：ミッションをクリアしたときの知らせ
    let foot = '';
    if (ran && mode !== 'step') {
      const ms = task().missions;
      if (newly.length) {
        const p = pos();
        foot += `<div class="x-clear"><p class="x-clear-t">ミッションクリア！</p><ul>${newly.map((id) => `<li>${esc(ms.find((m) => m.id === id)?.text ?? '')}</li>`).join('')}</ul>${
          cleared(task()) && p < ALL.length - 1 ? '<button type="button" class="btn x-next-b" data-next>次のお題へ</button>' : ''
        }</div>`;
      } else if (note) foot += `<p class="x-note">${esc(note)}</p>`;
    }
    $('[data-ex-foot]').innerHTML = foot;

    // 変数の中身
    const vs = $('[data-vars]');
    const vars = ran ? prog?.vars : null;
    const last = res[res.length - 1];
    $('[data-vbox]').hidden = !vars?.size;
    vs.innerHTML = !vars
      ? ''
      : vars.size
        ? [...vars]
            .map(([k, v]) => {
              const ch = ran === 'step' && last?.kind === 'set' && last.name === k;
              return `<li class="var${ch ? ' changed' : ''}"><span class="var-n">${esc(k)}</span><span class="var-v${v.k === 'str' ? ' str' : ''}">${ch && last?.old ? `<s class="var-old">${esc(showVal(last.old, nt))}</s>` : ''}${esc(showVal(v, nt))}</span></li>`;
            })
            .join('')
        : '<li class="var-none">変数はない</li>';
    // 画面読み上げ用：いま起きたこと
    $('[data-ex-live]').textContent = ran ? (last ? `${last.line + 1}行目：${last.msg}` : prog?.error ? `${prog.error.line + 1}行目：${prog.error.msg}` : '') : '';
    align();
  }
  // 解説のはじめの位置を、エディタの1行目とそろえる（開いた解説の分だけ、下の解説はずれる。エディタは動かさない）
  function align() {
    const box = $('[data-xrows]');
    box.style.paddingTop = '';
    const first = root.querySelector<HTMLElement>('[data-code] > .ln');
    if (!alignedNow() || !first) return;
    const d = first.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (d > 0) box.style.paddingTop = `${d}px`;
  }
  // 実行する前：その行がすること
  function describe(st: Stmt, i: number, stmts: Stmt[]): string {
    if (st.t === 'set') {
      const again = stmts.slice(0, i).some((x) => x.t === 'set' && x.name === st.name);
      const n = `<b>${esc(st.name)}</b>`;
      const e = st.expr;
      const put = again ? 'に入れ直す（前の中身は上書きされて消える）' : 'に入れる';
      if (e.t === 'num' || (e.t === 'neg' && e.e.t === 'num')) return again ? `${n} に ${esc(st.rhs)} を入れ直す（前の中身は上書きされて消える）` : `${n} という箱（変数）をつくって、${esc(st.rhs)} を入れる`;
      if (e.t === 'str') return again ? `${n} に文字列 ${esc(st.rhs)} を入れ直す（前の中身は上書きされて消える）` : `${n} という箱（変数）をつくって、文字列 ${esc(st.rhs)} を入れる`;
      if (e.t === 'var') return `<b>${esc(e.name)}</b> の中身を、${n} ${put}`;
      if (varsIn(e).has(st.name)) return `今の ${n} の中身を使って <code>${esc(st.rhs)}</code> を計算し、答えを ${n} に入れ直す`;
      return `<code>${esc(st.rhs)}</code> を計算して、答えを ${n} ${put}`;
    }
    if (st.t === 'show') {
      const parts = st.args.map((a, k) => (a.t === 'str' ? `文字列 ${esc(st.argSrc[k])}` : a.t === 'var' ? `<b>${esc(a.name)}</b> の中身` : `<code>${esc(st.argSrc[k])}</code> の答え`));
      if (parts.length === 1) return `${parts[0]} を、コンソールに表示する`;
      return `${parts.join('、')} を、${nt === 'py' ? '間に空白を1つずつ入れて' : 'つなげて'}コンソールに表示する`;
    }
    return '';
  }
  function drawButtons() {
    $<HTMLButtonElement>('[data-reset-code]').disabled = mode === 'edit' && !ran && !con.length && !saved.code[task().id];
    root.querySelectorAll<HTMLButtonElement>('[data-nt]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.nt === nt)));
  }
  function draw(focus?: { i: number; at?: number }) {
    drawCourse();
    drawTask();
    drawCode(focus);
    drawSide();
    drawConsole();
    drawButtons();
  }

  // ---- 解答（画面の手前に、左に解答・右に自分のプログラム） ----
  const dlg = $<HTMLDialogElement>('[data-ans-dlg]');
  function drawAnswer() {
    const ms = task().missions;
    const m = ms[ansMi];
    if (!m) return;
    const a = m.answer.map((l) => convertLine(l, 'jp', nt));
    const me = lines;
    const same = (x?: string, y?: string) => x !== undefined && y !== undefined && norm(x) === norm(y);
    const code = (ls: string[], other: string[]) =>
      ls.map((l, i) => `<li class="al${same(l, other[i]) ? '' : ' diff'}"><span class="al-n">${i + 1}</span><code class="al-c">${highlight(l, nt, esc) || '&nbsp;'}</code></li>`).join('');
    $('[data-ans-tabs]').innerHTML =
      ms.length > 1 ? ms.map((x, k) => `<button type="button" class="at${k === ansMi ? ' on' : ''}" data-ans-tab="${k}" aria-pressed="${k === ansMi}">ミッション${k + 1}</button>`).join('') : '';
    $('[data-ans-mission]').textContent = m.text;
    $('[data-ans-note]').textContent = m.answerNote ?? '';
    $('[data-ans-note]').hidden = !m.answerNote;
    $('[data-ans-a]').innerHTML = code(a, me);
    $('[data-ans-me]').innerHTML = code(me, a);
    const diff = a.length !== me.length || a.some((l, i) => !same(l, me[i]));
    $('[data-ans-legend]').textContent = diff ? '色のついた行は、解答とちがう行。' : '自分のプログラムは、解答と同じ。';
    $('[data-ans-file]').textContent = fileName();
  }
  function openAnswer() {
    const ms = task().missions;
    if (!ms.length) return;
    const k = ms.findIndex((m) => !saved.done.includes(m.id));
    ansMi = k < 0 ? 0 : k;
    dlg.dataset.theme = win.dataset.theme;
    drawAnswer();
    dlg.showModal();
  }
  const rdlg = $<HTMLDialogElement>('[data-reset-dlg]');
  for (const d of [dlg, rdlg])
    d.addEventListener('click', (e) => {
      if (e.target === d) d.close(); // 外側（暗いところ）を押したら閉じる
    });

  // ---- 実行 ----
  function start(how: 'all' | 'step'): boolean {
    prog = new Program(lines, nt);
    mode = 'edit';
    ran = how;
    res = [];
    newly = [];
    note = '';
    cur = -1;
    con = [];
    if (auto >= 0) open.delete(auto);
    auto = -1;
    const bad = prog.problems();
    if (bad.length) {
      prog.error = bad[0];
      pushError(bad[0].line, bad[0]);
      if (!open.has(bad[0].line)) {
        open.add(bad[0].line);
        auto = bad[0].line;
      }
      return false;
    }
    return true;
  }
  function take(r: StepResult) {
    res.push(r);
    // 実行した行の解説を開く（1行ずつ実行では、前に自動で開いた行は閉じる）
    if (r.kind === 'error' || ran === 'step') {
      if (auto >= 0 && auto !== r.line) open.delete(auto);
      if (!open.has(r.line)) {
        open.add(r.line);
        auto = r.line;
      }
    }
    if (r.kind === 'show') con.push({ k: 'out', t: r.output ?? '' });
    if (r.kind === 'error') pushError(r.line, r);
  }
  function end() {
    mode = 'edit';
    if (prog && !prog.error) judge();
  }
  // ▶ 実行：最後まで一度に実行する
  function runAll() {
    if (start('all')) {
      for (const r of prog!.runAll()) take(r);
      end();
    }
    draw();
  }
  // 1行ずつ実行：1行実行して止まる（終わっていたら、1行目からやり直す）
  function runStep() {
    if (mode !== 'step') {
      if (!start('step')) return draw();
      mode = 'step';
    }
    const r = prog!.step();
    if (r) take(r);
    if (finished()) end();
    draw();
  }
  // リセット：プログラム・コンソール・解説を、すべてお題の最初の状態に戻す（確認してから）
  function resetAll() {
    delete saved.code[task().id];
    store(saved);
    loadTask();
    draw();
  }
  // 最後まで実行できたら、ミッションを判定する
  function judge() {
    const t = task();
    const jp = lines.map((l) => convertLine(l, nt, 'jp'));
    const r: Run = { out: prog!.out, vars: prog!.vars, jp, stepped: ran === 'step' };
    newly = [];
    note = '';
    if (t.onlyReorder && !sameBag(jp, t.lines)) {
      note = 'このお題は、行の並べかえだけで解こう。「プログラムを最初にもどす」で、はじめの行にもどせる。';
      return;
    }
    const msgs: string[] = [];
    for (const m of t.missions) {
      if (saved.done.includes(m.id)) continue;
      const c = m.check(r);
      if (c === true) {
        saved.done.push(m.id);
        newly.push(m.id);
        emitLearn({ type: 'lab-mission', lab: LAB_ID, mission: m.id });
      } else if (typeof c === 'string') msgs.push(c);
    }
    if (msgs.length) note = msgs[0];
    store(saved);
  }

  // ---- 行の編集 ----
  // 書きかえたら、前に実行した結果は古くなるので、解説は「各行がすること」にもどす（コンソールはそのまま）
  function edited() {
    if (mode === 'step' || ran) {
      toEdit();
      return true;
    }
    return false;
  }
  function setLines(next: string[], focus?: { i: number; at?: number }) {
    lines = next;
    edited();
    open = new Set();
    auto = -1;
    note = '';
    saveCode();
    if (focus) cur = focus.i;
    drawCode(focus);
    drawSide();
    drawButtons();
  }
  function move(i: number, d: number) {
    const j = i + d;
    if (j < 0 || j >= lines.length) return;
    const next = [...lines];
    [next[i], next[j]] = [next[j], next[i]];
    cur = j;
    setLines(next);
    root.querySelector<HTMLElement>(`[data-${d < 0 ? 'up' : 'down'}="${j}"]:not(:disabled)`)?.focus();
  }
  function editAt(i: number) {
    toEdit();
    cur = i;
    drawCode({ i });
    drawSide();
    drawButtons();
  }

  root.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset.in === undefined) return;
    const i = Number(el.dataset.in);
    lines[i] = el.value;
    note = '';
    saveCode();
    if (edited()) {
      root.querySelectorAll('.ln.err').forEach((x) => {
        x.classList.remove('err');
        x.querySelector('.gut-m')!.textContent = '';
      });
      drawButtons();
    }
    refreshLine(i);
  });
  for (const ev of ['keyup', 'click', 'select']) {
    root.addEventListener(ev, (e) => {
      const el = e.target as HTMLInputElement;
      if (el.dataset?.in !== undefined && mode === 'edit') trackCaret(el);
    });
  }
  root.addEventListener('scroll', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset?.in !== undefined) syncScroll(el);
  }, true);
  root.addEventListener('focusin', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset.in === undefined) return;
    const i = Number(el.dataset.in);
    if (mode === 'step') return editAt(i);
    if (cur === i) return;
    cur = i;
    col = (el.selectionStart ?? 0) + 1;
    root.querySelector('.ln.cur')?.classList.remove('cur');
    el.closest('.ln')?.classList.add('cur');
    drawStatus();
    if (!ran) {
      root.querySelector('.xr.cur')?.classList.remove('cur');
      root.querySelector(`[data-xr="${i}"]`)?.classList.add('cur');
    }
  });
  // ほかの行と同じように、複数の行を貼りつけられるようにする
  root.addEventListener('paste', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset.in === undefined || mode !== 'edit' || task().onlyReorder) return;
    const text = e.clipboardData?.getData('text') ?? '';
    if (!/\r?\n/.test(text)) return;
    e.preventDefault();
    const i = Number(el.dataset.in);
    const a = el.value.slice(0, el.selectionStart ?? 0);
    const b = el.value.slice(el.selectionEnd ?? el.value.length);
    const parts = text.replace(/\r/g, '').split('\n');
    parts[0] = a + parts[0];
    const lastLen = parts[parts.length - 1].length;
    parts[parts.length - 1] += b;
    const next = [...lines];
    next.splice(i, 1, ...parts);
    setLines(next, { i: i + parts.length - 1, at: lastLen });
  });
  root.addEventListener('keydown', (e) => {
    const el = e.target as HTMLInputElement;
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      return e.shiftKey ? runStep() : runAll(); // Ctrl + Enter（Mac は ⌘ + Enter）で実行、Shift もいっしょに押すと1行ずつ実行
    }
    if (el.dataset.in === undefined) return;
    const i = Number(el.dataset.in);
    const ro = !!task().onlyReorder;
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      return move(i, e.key === 'ArrowUp' ? -1 : 1);
    }
    if (e.key === 'ArrowUp' && i > 0) {
      e.preventDefault();
      root.querySelector<HTMLInputElement>(`[data-in="${i - 1}"]`)?.focus();
    } else if (e.key === 'ArrowDown' && i < lines.length - 1) {
      e.preventDefault();
      root.querySelector<HTMLInputElement>(`[data-in="${i + 1}"]`)?.focus();
    } else if (e.key === 'Enter' && !e.isComposing && !ro) {
      e.preventDefault();
      const at = el.selectionStart ?? el.value.length;
      const next = [...lines];
      next.splice(i, 1, el.value.slice(0, at), el.value.slice(at));
      setLines(next, { i: i + 1, at: 0 });
    } else if (e.key === 'Backspace' && !ro && el.selectionStart === 0 && el.selectionEnd === 0 && i > 0) {
      e.preventDefault();
      const prev = lines[i - 1];
      const next = [...lines];
      next.splice(i - 1, 2, prev + el.value);
      setLines(next, { i: i - 1, at: prev.length });
    } else if (e.key === 'Delete' && !ro && el.selectionStart === el.value.length && el.selectionEnd === el.value.length && i < lines.length - 1) {
      e.preventDefault();
      const next = [...lines];
      next.splice(i, 2, el.value + lines[i + 1]);
      setLines(next, { i, at: el.value.length });
    }
  });
  root.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    // 1行ずつ実行の途中で行を押したら、書きかえにもどる
    const li = el.closest<HTMLElement>('[data-ln]');
    if (li && mode === 'step' && !el.closest('button')) return editAt(Number(li.dataset.ln));
    const b = el.closest<HTMLElement>('button');
    if (!b) return;
    const d = b.dataset;
    if (d.xt !== undefined) {
      const i = Number(d.xt);
      if (open.has(i)) open.delete(i);
      else open.add(i);
      if (auto === i) auto = -1;
      drawSide();
      root.querySelector<HTMLElement>(`[data-xt="${i}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (d.xall !== undefined) {
      const stmts = lines.map((l) => parseLine(l, nt));
      const byLine = new Map(res.map((r) => [r.line, r]));
      const ids = lines.flatMap((_, i) => (rowOf(i, stmts, byLine) ? [i] : []));
      open = ids.every((i) => open.has(i)) ? new Set() : new Set(ids);
      auto = -1;
      return drawSide();
    }
    if (d.go !== undefined) {
      const [i, k] = d.go.split('-').map(Number);
      return goTask(i, k);
    }
    if (d.prev !== undefined || d.next !== undefined) {
      const p = pos() + (d.prev !== undefined ? -1 : 1);
      if (p < 0 || p >= ALL.length) return;
      return goTask(ALL[p][0], ALL[p][1]);
    }
    if (d.up !== undefined) return move(Number(d.up), -1);
    if (d.down !== undefined) return move(Number(d.down), 1);
    if (d.del !== undefined) {
      const i = Number(d.del);
      const next = lines.filter((_, k) => k !== i);
      return setLines(next.length ? next : [''], { i: Math.max(0, i - 1) });
    }
    if (d.add !== undefined) return setLines([...lines, ''], { i: lines.length });
    if (d.run !== undefined) return runAll();
    if (d.stepRun !== undefined) return runStep();
    if (d.resetCode !== undefined) return rdlg.showModal();
    if (d.resetOk !== undefined) {
      rdlg.close();
      return resetAll();
    }
    if (d.resetNo !== undefined) return rdlg.close();
    if (d.ans !== undefined) return openAnswer();
    if (d.ansTab !== undefined) {
      ansMi = Number(d.ansTab);
      return drawAnswer();
    }
    if (d.ansClose !== undefined) return dlg.close();
    if (d.about !== undefined) {
      about = !about;
      return drawTask();
    }
    if (d.hint !== undefined) {
      hint = !hint;
      drawTask();
      return drawCode();
    }
    if (d.conClear !== undefined) {
      con = [];
      drawConsole();
      return drawButtons();
    }
    if (d.nt !== undefined) {
      const to = d.nt as Nt;
      if (to === nt) return;
      lines = lines.map((l) => convertLine(l, nt, to));
      nt = to;
      saveNt(nt);
      saveCode();
      toEdit();
      con = [];
      return draw();
    }
  });
  root.addEventListener('mouseover', (e) => {
    const x = (e.target as HTMLElement).closest<HTMLElement>('[data-xr]');
    const i = x?.dataset.xr;
    root.querySelectorAll('.ln.peek').forEach((l) => (l as HTMLElement).dataset.ln !== i && l.classList.remove('peek'));
    if (i !== undefined) root.querySelector(`[data-ln="${i}"]`)?.classList.add('peek');
  });
  root.addEventListener('mouseleave', () => root.querySelectorAll('.ln.peek').forEach((l) => l.classList.remove('peek')));
  root.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement | HTMLSelectElement;
    if (el.matches('[data-theme-pick]')) return setTheme(el.value);
    if (el.matches('[data-example]')) {
      const ex = step().examples?.[Number(el.value)];
      if (!ex) return;
      (el as HTMLSelectElement).value = '';
      setLines(ex.lines.map((l) => convertLine(l, 'jp', nt)));
    }
  });

  // ---- 行をドラッグして並べかえる（つまみ ⠿ から） ----
  let drag: { li: HTMLElement; id: number; y0: number; moved: boolean } | null = null;
  root.addEventListener('pointerdown', (e) => {
    const el = e.target as HTMLElement;
    if (mode !== 'edit' || e.button !== 0 || !el.closest('.ln-grip')) return;
    const li = el.closest<HTMLElement>('[data-ln]');
    if (!li) return;
    e.preventDefault();
    drag = { li, id: e.pointerId, y0: e.clientY, moved: false };
    try {
      li.setPointerCapture(e.pointerId);
    } catch {}
  });
  root.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const li = drag.li;
    let dy = e.clientY - drag.y0;
    if (!drag.moved) {
      if (Math.abs(dy) < 4) return;
      drag.moved = true;
      li.classList.add('dragging');
    }
    // ドラッグしている行の端が、となりの行の真ん中を 3px こえたら入れかえる（1回の動きでは同じ向きにだけ）
    const up = dy < 0;
    for (;;) {
      const sib = (up ? li.previousElementSibling : li.nextElementSibling) as HTMLElement | null;
      if (!sib) break;
      const mid = sib.offsetTop + sib.offsetHeight / 2;
      if (up ? li.offsetTop + dy > mid - 3 : li.offsetTop + li.offsetHeight + dy < mid + 3) break;
      const me = li.offsetTop;
      if (up) sib.before(li);
      else sib.after(li);
      drag.y0 += li.offsetTop - me;
      dy = e.clientY - drag.y0;
    }
    li.style.transform = `translateY(${dy}px)`;
  });
  const endDrag = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { li, moved } = drag;
    drag = null;
    if (!moved) return;
    li.style.transform = '';
    const order = [...(li.parentElement?.children ?? [])].map((c) => Number((c as HTMLElement).dataset.ln));
    cur = order.indexOf(Number(li.dataset.ln));
    setLines(order.map((k) => lines[k]));
  };
  root.addEventListener('pointerup', endDrag);
  root.addEventListener('pointercancel', endDrag);

  // 画面のはばが変わったら、解説の高さをそろえ直す
  let lastW = 0;
  new ResizeObserver((es) => {
    const w = Math.round(es[0].contentRect.width);
    if (w === lastW) return;
    lastW = w;
    drawCode();
    drawSide();
  }).observe($('.work'));
  document.fonts?.ready.then(() => align());

  $<HTMLSelectElement>('[data-theme-pick]').innerHTML = THEMES.map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  setTheme(loadTheme());
  loadTask();
  draw();
  root.classList.add('ready');
  align();
}
