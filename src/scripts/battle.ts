// 謎解き「RPG型」のしくみ（QuestPlayer.astro から使う）
//  - 勇者は作戦書（プログラム）に書かれたとおりに、上の行から1行ずつ動く
//  - 作戦書は「共通テスト用プログラム表記」と「Python」を切り替えて見られる（同じ作戦書から両方を作る）
//  - 実行する前に予想する・行を並べかえる・候補から選んで行を直す
//  - 変数：名前のついた箱。代入（=）で中身が入れかわる
//  - 戦いのほかに、ものを分ける作戦（share）もある。最後に変数の中身が expect と合えば成功
//  - 影の霧（call）：あやつられた動物は、名前を呼ぶ言葉が「表示」されると霧が晴れて、攻撃がとどくようになる
//  - 変数には、数のほかに文字列（"クロ" のように " " でかこんだ文字）も入れられる

type Cmd = 'attack' | 'charge' | 'break';
type Stmt =
  | { do: Cmd; with?: string } // わざ（with は攻撃する強さの式）
  | { say: string } // 表示する（文字だけ）
  | { show: (string | { v: string })[] } // 表示する（変数と文字をカンマで区切って並べる）
  | { set: string; to: string } // 代入
  | { bad: string; code: string }; // 書きまちがいの行（直す候補にだけ出る）
type Share = { item: string; unit: string; total: string; each: string; rest: string; to: string[] };
type Battle = {
  goal: string;
  enemy?: string;
  shadow?: number;
  share?: Share;
  expect?: Record<string, number>;
  shield: boolean;
  call?: string;
  boss?: boolean;
  program: Stmt[];
  reorder: 'none' | 'after' | 'always';
  fix?: { line: number; options: Stmt[]; when: 'after' | 'always' };
  predict?: { q: string; options: { text: string; ok: boolean }[] };
  hint?: string;
  ok: string;
};
// 絵は svg（ドット絵）か img（3D の絵）の HTML。h は 3D の絵の大きさ（舞台の高さに対する %）
export type BattleData = {
  art?: 'pixel' | '3d';
  // svg：戦いのかまえ　attack：攻撃したとき　hit：攻撃を受けたとき（なければ、かまえのまま）
  hero: { name: string; svg: string; attack?: string; hit?: string; face?: string; h?: number } | null;
  enemies: Record<string, { name: string; normal: string; dark: string; face?: string; faceDark?: string; h?: number }>;
  people: Record<string, { name: string; svg: string; h?: number }>; // ものを分ける相手
  acorn: string;
};
type Kind = '' | 'ok' | 'ng' | 'q';
export type BattleCtx = {
  root: HTMLElement;
  bg: HTMLElement;
  hud: HTMLElement; // 舞台の上の状態表示（勇者と敵のステータス、分けるものの数）
  panel: HTMLElement;
  S: { mistakes: number; hints: number };
  B: BattleData;
  sceneSvg: () => string; // いまの背景
  esc: (s: string) => string;
  rich: (s: string) => string; // ==強調== や `コード` を HTML にする（{A}{B} の置きかえもする）
  reduce: boolean;
  say: (who: string | undefined, text: string, kind?: Kind) => void;
  openPanel: (html: string, scroll?: boolean) => void;
  tapToGo: () => void;
  next: () => void; // 戦いが終わったあと、次へ進む
};

// わざ（共通テスト用・Python・意味・説明）
const CMD = {
  attack: { jp: '攻撃する', py: 'attack', mean: '攻撃する', desc: '敵のかげの力を減らす（( ) の中に数があればその分、なければ10）。影の盾や影の霧があると効かない' },
  charge: { jp: '力をためる', py: 'charge', mean: '力をためる', desc: '次の行動（攻撃するか盾をこわす）を、2倍の強さにする' },
  break: { jp: '盾をこわす', py: 'break_shield', mean: '盾をこわす', desc: '敵の影の盾をこわす' },
} as const;
// 行をドラッグするときの「つまみ」
const GRIP =
  '<span class="ln-grip" aria-hidden="true"><svg viewBox="0 0 10 16"><circle cx="2.5" cy="3" r="1.5"/><circle cx="7.5" cy="3" r="1.5"/><circle cx="2.5" cy="8" r="1.5"/><circle cx="7.5" cy="8" r="1.5"/><circle cx="2.5" cy="13" r="1.5"/><circle cx="7.5" cy="13" r="1.5"/></svg></span>';
// 計算の記号：[共通テスト用, Python, 意味, 書き方がちがうか]
const OPS: [string, string, string, boolean][] = [
  ['+', '+', 'たし算', false],
  ['-', '-', 'ひき算', false],
  ['*', '*', 'かけ算', false],
  ['/', '/', 'わり算（小数まで計算する）。例：7 / 2 は 3.5', false],
  ['÷', '//', 'わり算の答えの整数の部分（商）。例：7 ÷ 2 は 3', true],
  ['%', '%', 'わり算のあまり。例：7 % 2 は 1', false],
];
const SAY = {
  jp: '表示する',
  py: 'print',
  mean: '表示する',
  desc: '( ) の中を画面に表示する。" " でかこんだ文字列はそのまま、変数は中身を表示する。カンマで区切ると、つなげて表示する（Python では間に空白が入る）',
};

type Nt = 'jp' | 'py';
const NT_KEY = 'sawatte.notation';
const loadNt = (): Nt => {
  try {
    return localStorage.getItem(NT_KEY) === 'py' ? 'py' : 'jp';
  } catch {
    return 'jp';
  }
};

// ---- 式（たし算・ひき算・かけ算・わり算とかっこ） ----
type Val = number | string; // 変数の中身（数か文字列）
type Tok = { t: 'num' | 'id' | 'op' | 'str'; v: string };
function tokens(src: string): Tok[] {
  const out: Tok[] = [];
  const re = /\s*("[^"]*"|\d+|[A-Za-z_][A-Za-z0-9_]*|[-+*/()%÷])/y;
  let i = 0;
  while (i < src.length) {
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m) {
      if (/^\s*$/.test(src.slice(i))) break;
      throw new Error(`式「${src}」が読めません`);
    }
    const v = m[1];
    if (v.startsWith('"')) out.push({ t: 'str', v: v.slice(1, -1) });
    else out.push({ t: /^\d/.test(v) ? 'num' : /^[A-Za-z_]/.test(v) ? 'id' : 'op', v });
    i = re.lastIndex;
  }
  return out;
}
class Undef extends Error {
  constructor(public name: string) {
    super(name);
  }
}
// 文字列で計算しようとしたとき
class StrCalc extends Error {}
const num = (v: Val): number => {
  if (typeof v === 'string') throw new StrCalc('文字列');
  return v;
};
function evaluate(src: string, vars: Map<string, Val>): Val {
  const ts = tokens(src);
  let k = 0;
  const peek = () => ts[k];
  const expr = (): Val => {
    let v = term();
    while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) v = ts[k++].v === '+' ? num(v) + num(term()) : num(v) - num(term());
    return v;
  };
  const term = (): Val => {
    let v = factor();
    while (peek()?.t === 'op' && '*/%÷'.includes(peek().v)) {
      const op = ts[k++].v;
      const l = num(v);
      const r = num(factor());
      v = op === '*' ? l * r : op === '/' ? l / r : op === '%' ? l % r : Math.floor(l / r);
    }
    return v;
  };
  const factor = (): Val => {
    const x = ts[k++];
    if (!x) throw new Error('式がとちゅうで終わっています');
    if (x.t === 'num') return Number(x.v);
    if (x.t === 'str') return x.v;
    if (x.t === 'id') {
      if (!vars.has(x.v)) throw new Undef(x.v);
      return vars.get(x.v)!;
    }
    if (x.v === '(') {
      const v = expr();
      k++;
      return v;
    }
    if (x.v === '-') return -num(factor());
    throw new Error(`式「${src}」が読めません`);
  };
  return expr();
}
// 式を、文字列の部分（偶数番目でない所）と、それ以外に分ける
const splitStr = (src: string) => src.split(/("[^"]*")/);
const noStr = (src: string) => splitStr(src).filter((_, k) => k % 2 === 0).join('');
/** 式の中の変数を、いまの中身に置きかえて見せる（chikara + 5 → 10 + 5） */
const withValues = (src: string, vars: Map<string, Val>) =>
  splitStr(src)
    .map((part, k) =>
      k % 2 ? part : part.replace(/[A-Za-z_][A-Za-z0-9_]*/g, (n) => (vars.has(n) ? (typeof vars.get(n) === 'string' ? `"${vars.get(n)}"` : String(vars.get(n))) : n)),
    )
    .join('');
const usesVar = (src: string) => /[A-Za-z_]/.test(noStr(src));
// 文字列だけの式か（"クロ" など）
const isStrLit = (src: string) => /^\s*"[^"]*"\s*$/.test(src);

export function createBattle(ctx: BattleCtx) {
  const { root, bg, hud, panel, S, B, esc, rich } = ctx;
  let nt: Nt = loadNt();
  let st: Battle | null = null;
  let prog: Stmt[] = [];
  let pc = 0; // 次に実行する行
  let ran = 0; // 最後まで実行した回数
  let running = false;
  let auto: number | undefined;
  let done = false; // 作戦成功
  let predicted: number | null = null;
  let hintOpen = false;
  let hintUsed = false; // この戦いでヒントを見たか（見た回数に1回だけ数える）
  let hintJust = false; // いまヒントを開いたところ（欄の中で見えるようにする）
  let fixOpen = false;
  let errLine = -1; // 止まった行
  // 戦いの状態
  let shadow = 0;
  let shield = false;
  let mist = false; // 影の霧
  let charged = false;
  let freed = false;
  const vars = new Map<string, Val>();
  let changed = ''; // いま中身が変わった変数
  const lineState: ('' | 'done' | 'now')[] = [];

  const heroName = () => B.hero?.name ?? '勇者';
  const enemy = () => B.enemies[st!.enemy!];
  // 行番号：共通テスト用は ( 1) (10) のように幅をそろえる（大学入試センターの例示と同じ）
  // 共通テスト用は (1) の形。10行以上あるときは、数字の幅をそろえて ( ) の中央に置く
  const lineNo = (i: number) => (nt === 'jp' ? `(<span class="ln-d${prog.length >= 10 ? ' w2' : ''}">${i + 1}</span>)` : String(i + 1));
  // 文の中で行をさすとき：共通テスト用は「(2) の行」、Python は「2行目」
  const lineRef = (i: number) => (nt === 'jp' ? `(${i + 1}) の行` : `${i + 1}行目`);
  // 整数の商：共通テスト用は ÷、Python は //
  const op = (src: string) => (nt === 'py' ? src.replace(/÷/g, '//') : src);
  const fmt = (v: Val) => String(v);
  // 文の中で値を見せるとき：文字列は " " をつけてコードの字で
  const showVal = (v: Val) => (typeof v === 'string' ? `\`"${v}"\`` : String(v));
  const hasVars = () => prog.some((s) => 'set' in s || ('do' in s && !!s.with)) || (st?.fix?.options.some((s) => 'set' in s) ?? false);

  // 1行を、いまの書き方の文字にする（Python では、わざの意味をコメントで添える）
  const vcode = (src: string) =>
    splitStr(src)
      .map((part, k) => (k % 2 ? `<span class="c-str">${esc(part)}</span>` : esc(op(part)).replace(/[A-Za-z_][A-Za-z0-9_]*/g, (n) => `<span class="c-var">${n}</span>`)))
      .join('');
  function codeHtml(s: Stmt, withNote = true) {
    if ('bad' in s) {
      let code = s.code;
      if (nt === 'py') for (const c of [SAY, ...Object.values(CMD)]) code = code.split(`${c.jp}(`).join(`${c.py}(`);
      return vcode(code);
    }
    if ('set' in s) return `${vcode(s.set)} = ${vcode(s.to)}`;
    const note = (mean: string) => (withNote && nt === 'py' ? `<span class="c-note">  # ${esc(mean)}</span>` : '');
    if ('say' in s) {
      const f = nt === 'jp' ? SAY.jp : SAY.py;
      return `<span class="c-fn">${f}</span>(<span class="c-str">"${esc(s.say)}"</span>)${note(SAY.mean)}`;
    }
    if ('show' in s) {
      const f = nt === 'jp' ? SAY.jp : SAY.py;
      const args = s.show.map((a) => (typeof a === 'string' ? `<span class="c-str">"${esc(a)}"</span>` : vcode(a.v))).join(', ');
      return `<span class="c-fn">${f}</span>(${args})${note(SAY.mean)}`;
    }
    const c = CMD[s.do];
    return `<span class="c-fn">${esc(c[nt])}</span>(${s.with ? vcode(s.with) : ''})${note(c.mean)}`;
  }

  // ---- 舞台（戦う画面） ----
  function drawShare() {
    const sh = st!.share!;
    const n = sh.to.length;
    bg.innerHTML = `
      <div class="view battle share" data-view>
        ${ctx.sceneSvg()}
        ${sh.to
          .map(
            (id, k) => `<div class="s-who" style="left:${B.art === '3d' ? (n > 1 ? 34 + k * (48 / (n - 1)) : 58) : n > 1 ? 12 + k * (60 / (n - 1)) : 42}%;--h:${B.people[id]?.h ?? 21}">
              <span class="s-got" data-s-got="${k}">？</span>
              <div class="s-sprite">${B.people[id]?.svg ?? ''}</div>
              <span class="s-name">${esc(B.people[id]?.name ?? '')}</span>
            </div>`,
          )
          .join('')}
        <div class="b-fx" data-b-fx aria-hidden="true"></div>
      </div>`;
    hud.innerHTML = `<div class="s-pile"><span class="s-icon">${B.acorn}</span><span class="s-l">${esc(sh.item)}</span><b data-s-total>？</b>
      <span class="s-rest">あまり <b data-s-rest>？</b></span></div>`;
    updateShare();
  }
  function updateShare() {
    const sh = st!.share!;
    const each = vars.get(sh.each);
    const rest = vars.get(sh.rest);
    const total = vars.get(sh.total);
    const t = $b('[data-s-total]');
    if (t) t.textContent = total === undefined ? '？' : `${fmt(total)}${sh.unit}`;
    const bad = each !== undefined && !Number.isInteger(each);
    bg.querySelectorAll<HTMLElement>('[data-s-got]').forEach((el) => {
      el.textContent = each === undefined ? '？' : bad ? `${fmt(each).slice(0, 6)}…${sh.unit}？` : `${fmt(each)}${sh.unit}`;
      el.classList.toggle('bad', bad);
      el.classList.toggle('ok', each !== undefined && !bad);
      el.parentElement!.classList.toggle('confused', bad);
    });
    const r = $b('[data-s-rest]');
    if (r) r.textContent = rest === undefined ? '？' : `${fmt(rest)}${sh.unit}`;
  }
  const expectOk = () => Object.entries(st!.expect ?? {}).every(([n, v]) => vars.get(n) === v);

  function drawField() {
    if (st!.share) return drawShare();
    const e = enemy();
    const pct = Math.round((shadow / st!.shadow!) * 100);
    bg.innerHTML = `
      <div class="view battle" data-view>
        ${ctx.sceneSvg()}
        <div class="b-hero${charged ? ' charged' : ''}${B.hero?.attack ? ' poses' : ''}" data-b-hero data-pose="idle" style="--h:${B.hero?.h ?? 45}">
          ${heroArt()}
          <span class="b-bubble" data-b-bubble hidden></span>
        </div>
        <div class="b-enemy${freed ? ' freed' : ''}${shield ? ' shielded' : ''}${mist ? ' misted' : ''}${st!.boss ? ' boss' : ''}" data-b-enemy style="--h:${e.h ?? 30}">
          <div class="b-body">
            <div class="b-sprite" data-b-sprite>${freed ? e.normal : e.dark}</div>
            <div class="b-shield" data-b-shield aria-hidden="true"></div>
            <div class="b-mist" aria-hidden="true"></div>
          </div>
        </div>
        <div class="b-fx" data-b-fx aria-hidden="true"></div>
      </div>`;
    const chips = [st!.call ? '<span class="hud-chip" data-hud-mist>影の霧</span>' : '', st!.shield ? '<span class="hud-chip" data-hud-shield>影の盾</span>' : ''].join('');
    hud.innerHTML = `
      <div class="hud hud-hero" data-hud-hero>
        <span class="hud-av">${B.hero?.face ?? B.hero?.svg ?? ''}</span>
        <div class="hud-b">
          <p class="hud-nm">${esc(heroName())}</p>
          <p class="hud-row" data-hud-atk><span class="hud-k">攻撃力<span class="hud-by" data-hud-by></span></span><b data-hud-av>10</b></p>
          <p class="hud-row" data-hud-power><span class="hud-k">倍率</span><b class="hud-x" data-hud-x>×1</b></p>
        </div>
      </div>
      <div class="hud hud-enemy" data-hud-enemy>
        <span class="hud-av" data-hud-face>${freed ? e.face ?? e.normal : e.faceDark ?? e.dark}</span>
        <div class="hud-b">
          <p class="hud-nm">${esc(e.name)}</p>
          <p class="hud-row hud-sh"><span class="hud-k">かげの力</span><span class="hud-bar"><i data-b-fill style="width:${pct}%"></i></span><b data-b-num>${shadow}/${st!.shadow}</b></p>
          ${chips ? `<p class="hud-chips">${chips}</p>` : ''}
          <p class="hud-free">元にもどった！</p>
        </div>
      </div>`;
    hudState = '';
    updateHud();
  }
  // 勇者の絵。ポーズの絵があれば重ねておき、data-pose で切りかえる
  function heroArt() {
    const h = B.hero;
    if (!h) return '';
    const tag = (html: string | undefined, p: string) => (html ? html.replace('<img ', `<img data-p="${p}" `) : '');
    return h.attack ? tag(h.svg, 'idle') + tag(h.attack, 'attack') + tag(h.hit, 'hit') : h.svg;
  }
  let poseT: number | undefined;
  function pose(p: 'idle' | 'attack' | 'hit', ms = 0) {
    const el = $b<HTMLElement>('[data-b-hero]');
    if (!el) return;
    clearTimeout(poseT);
    el.dataset.pose = p;
    if (ms) poseT = window.setTimeout(() => pose('idle'), ms);
  }
  // 作戦が失敗したら、敵が反撃してくる（勇者は攻撃を受けたポーズ）
  let counterT: number | undefined;
  function counter() {
    clearTimeout(counterT);
    if (!st?.enemy || freed) return;
    counterT = window.setTimeout(() => {
      if (!st?.enemy || freed) return;
      anim('[data-b-enemy] [data-b-sprite]', 'strike', 500);
      window.setTimeout(() => {
        pose('hit', 1100);
        anim('[data-b-hero]', 'hurt', 500);
        fx('<span class="b-word">ドカッ！</span>', 'hero');
      }, ctx.reduce ? 0 : 220);
    }, 550);
  }
  // 勇者の攻撃力：次に実行する「攻撃する」の行（なければ最後の行）の ( ) の中身。書いていなければ 10。まだ決まらなければ null
  function attackPower(): { v: number | null; by: string } | null {
    const at = prog.flatMap((x, k) => ('do' in x && x.do === 'attack' ? [k] : []));
    if (!at.length) return null;
    const s = prog[at.find((k) => k >= pc) ?? at[at.length - 1]] as { with?: string };
    if (!s.with) return { v: 10, by: '' };
    const by = /^[A-Za-z_]\w*$/.test(s.with.trim()) ? s.with.trim() : '';
    try {
      const v = evaluate(s.with, vars);
      return { v: typeof v === 'number' ? v : null, by };
    } catch {
      return { v: null, by };
    }
  }
  // 状態表示を、いまの値にする。変わったところは光らせる
  let hudState = '';
  function updateHud() {
    const hh = hud.querySelector<HTMLElement>('[data-hud-hero]');
    const he = hud.querySelector<HTMLElement>('[data-hud-enemy]');
    if (!hh || !he) return;
    const flash = (el: Element | null) => {
      if (!el) return;
      el.classList.remove('flash');
      void (el as HTMLElement).offsetWidth;
      el.classList.add('flash');
    };
    const x = hud.querySelector<HTMLElement>('[data-hud-x]')!;
    const atk = attackPower();
    const ar = hud.querySelector<HTMLElement>('[data-hud-atk]')!;
    ar.hidden = !atk;
    if (atk) {
      hud.querySelector('[data-hud-av]')!.textContent = atk.v === null ? '？' : String(atk.v);
      hud.querySelector('[data-hud-by]')!.textContent = atk.by ? `（${atk.by}）` : '';
    }
    const was = hudState.split('|');
    x.innerHTML = charged ? '×2<small> 力をためた</small>' : '×1';
    hh.classList.toggle('charged', charged);
    he.classList.toggle('freed', freed);
    hud.querySelector('[data-hud-shield]')?.classList.toggle('off', !shield);
    hud.querySelector('[data-hud-mist]')?.classList.toggle('off', !mist);
    const now = [charged, atk?.v ?? '', shadow, shield, mist, freed].join('|');
    if (hudState) {
      const n = now.split('|');
      if (n[0] !== was[0]) flash(hud.querySelector('[data-hud-power]'));
      if (n[1] !== was[1]) flash(ar);
      if (n[2] !== was[2]) flash(hud.querySelector('.hud-sh'));
      if (n[3] !== was[3]) flash(hud.querySelector('[data-hud-shield]'));
      if (n[4] !== was[4]) flash(hud.querySelector('[data-hud-mist]'));
    }
    hudState = now;
  }
  const $b = <T extends HTMLElement>(sel: string) => bg.querySelector<T>(sel) ?? hud.querySelector<T>(sel);
  function updateField() {
    if (st!.share) return updateShare();
    const h = $b('[data-b-hero]');
    const en = $b('[data-b-enemy]');
    if (!h || !en) return drawField();
    h.classList.toggle('charged', charged);
    en.classList.toggle('shielded', shield);
    en.classList.toggle('misted', mist);
    const pct = Math.round((shadow / st!.shadow!) * 100);
    $b('[data-b-fill]')!.style.width = `${pct}%`;
    $b('[data-b-num]')!.textContent = `${shadow}/${st!.shadow}`;
    updateHud();
    if (freed && !en.classList.contains('freed')) {
      en.classList.add('freed');
      $b('[data-b-sprite]')!.innerHTML = enemy().normal;
      const f = hud.querySelector('[data-hud-face]');
      if (f) f.innerHTML = enemy().face ?? enemy().normal;
      fx('<span class="b-heart">♥</span><span class="b-heart h2">♥</span><span class="b-heart h3">♥</span>', 'enemy', 1600);
    }
    if (!freed && en.classList.contains('freed')) {
      en.classList.remove('freed');
      $b('[data-b-sprite]')!.innerHTML = enemy().dark;
      const f = hud.querySelector('[data-hud-face]');
      if (f) f.innerHTML = enemy().faceDark ?? enemy().dark;
    }
  }
  // 動きの演出（動きを減らす設定のときは、CSS で「動かずに光る」だけにしている）
  function anim(sel: string, cls: string, ms: number) {
    const el = $b(sel);
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms);
  }
  function fx(html: string, at: 'enemy' | 'hero', ms = 900) {
    const box = $b('[data-b-fx]');
    if (!box) return;
    const el = document.createElement('div');
    el.className = `b-pop at-${at}`;
    el.innerHTML = html;
    box.appendChild(el);
    setTimeout(() => el.remove(), ms);
  }
  function bubble(text: string) {
    const b = $b<HTMLElement>('[data-b-bubble]');
    if (!b) return;
    b.textContent = text;
    b.hidden = false;
    clearTimeout((b as any)._t);
    (b as any)._t = setTimeout(() => (b.hidden = true), 1600);
  }

  // ---- 1行の実行（うまくいかないときは、理由の文を返す） ----
  const undefMsg = (name: string) => `${name} という箱（変数）は、まだつくられていない。==使う前に、代入で中身を入れておこう==。`;
  const strCalcMsg = '文字列は、たし算やかけ算などの計算には使えない。';
  // 画面に表示する。影の霧があるときは、表示された言葉が呼びかけになる（空白のちがいは気にしない）
  const flat = (t: string) => t.replace(/[ \u3000]/g, '');
  function display(out: string) {
    bubble(out);
    ctx.say('画面に表示', out);
    if (!mist || !st!.call) return;
    if (flat(out) === flat(st!.call)) {
      mist = false;
      fx('<span class="b-word">霧が晴れた！</span>', 'enemy', 1400);
      updateField();
    } else fx('<span class="b-word">？</span>', 'enemy');
  }
  function exec(s: Stmt): string | void {
    const H = heroName();
    const E = st!.enemy ? enemy().name : '';
    changed = '';
    if ('bad' in s) return s.bad;
    if ('say' in s) return display(s.say);
    if ('show' in s) {
      const out: string[] = [];
      for (const a of s.show) {
        if (typeof a === 'string') out.push(a);
        else if (!vars.has(a.v)) return undefMsg(a.v);
        else out.push(fmt(vars.get(a.v)!));
      }
      // Python の print は、カンマで区切ったものの間に空白を入れて表示する
      return display(out.join(nt === 'py' ? ' ' : ''));
    }
    if ('set' in s) {
      let v: Val;
      try {
        v = evaluate(s.to, vars);
      } catch (e) {
        if (e instanceof Undef) return undefMsg(e.name);
        if (e instanceof StrCalc) return strCalcMsg;
        throw e;
      }
      const had = vars.has(s.set);
      const old = vars.get(s.set);
      const calc = usesVar(s.to) || /[-+*/%÷]/.test(noStr(s.to)) ? `右側を計算すると ${op(withValues(s.to, vars))} = ${showVal(v)}。` : '';
      const what = typeof v === 'string' && isStrLit(s.to) ? `文字列 ${showVal(v)}` : showVal(v);
      vars.set(s.set, v);
      changed = s.set;
      if (st!.share) updateShare();
      if (!had) ctx.say('代入', `${calc}箱（変数）${s.set} をつくって、${what} を入れた。`);
      else ctx.say('代入', `${calc}${s.set} の箱に ${what} を入れた。==前の中身 ${showVal(old!)} は上書きされて消えた==。`);
      return;
    }
    if (s.do === 'charge') {
      const again = charged;
      charged = true;
      updateField();
      anim('[data-b-hero]', 'pulse', 600);
      ctx.say(undefined, again ? `${H}はさらに力をためた……でも、これ以上はたまらない。` : `${H}は力をためた！ 次の行動（攻撃や盾こわし）が、2倍の強さになる。`);
      return;
    }
    if (s.do === 'break') {
      const was = charged;
      charged = false;
      anim('[data-b-hero]', 'lunge', 450);
      pose('attack', 650);
      if (mist) {
        fx('<span class="b-word">スカッ</span>', 'enemy');
        updateField();
        ctx.say(undefined, `${H}は盾をこわそうとした。……でも、影の霧にさえぎられて、とどかない。${was ? 'ためた力も、むだになった。' : ''}`);
        return;
      }
      if (!shield) {
        updateField();
        ctx.say(undefined, `${H}は盾をこわそうとした。……でも、こわす盾がない。${was ? 'ためた力も、むだになった。' : ''}`);
        return;
      }
      shield = false;
      fx('<span class="b-word">パリーン！</span>', 'enemy');
      updateField();
      ctx.say(undefined, was ? `${H}は力をこめて、影の盾をこわした！ ためた力は、ここで使いきった。` : `${H}は、影の盾をこわした！`);
      return;
    }
    // 攻撃
    let base = 10;
    if (s.with) {
      try {
        const v = evaluate(s.with, vars);
        if (typeof v === 'string') return `${CMD.attack[nt]}( ) の中には、数を書こう。いまは文字列 ${showVal(v)} になっている。`;
        base = v;
      } catch (e) {
        if (e instanceof Undef) return undefMsg(e.name);
        if (e instanceof StrCalc) return strCalcMsg;
        throw e;
      }
    }
    anim('[data-b-hero]', 'lunge', 450);
    pose('attack', 650);
    if (freed) {
      charged = false;
      updateField();
      ctx.say(undefined, `${H}は剣をふった。……でも、もう影はいない。`);
      return;
    }
    if (mist) {
      const was = charged;
      charged = false;
      fx('<span class="b-word">スカッ</span>', 'enemy');
      updateField();
      ctx.say(undefined, `${H}の攻撃！ ……影の霧にさえぎられて、${E}にとどかない。${was ? 'ためた力も、むだになった。' : ''}`);
      return;
    }
    if (shield) {
      const was = charged;
      charged = false;
      fx('<span class="b-word">カキン！</span>', 'enemy');
      window.setTimeout(() => pose('hit', 500), 450); // はじかれて、のけぞる
      updateField();
      ctx.say(undefined, `${H}の攻撃！ ……影の盾にはじかれて、効かない。${was ? 'ためた力も、むだになった。' : ''}`);
      return;
    }
    const dmg = Math.max(0, charged ? base * 2 : base);
    const strong = charged;
    charged = false;
    shadow = Math.max(0, shadow - dmg);
    if (shadow === 0) freed = true;
    anim('[data-b-enemy] [data-b-sprite]', 'hit', 400);
    fx(`<span class="b-num${strong ? ' big' : ''}">−${dmg}</span>`, 'enemy');
    updateField();
    const from = s.with && usesVar(s.with) ? `${s.with} の中身は ${base}。` : '';
    const msg = `${from}${H}の${strong ? '力をこめた' : ''}攻撃！ かげの力を${dmg}減らした。`;
    ctx.say(undefined, freed ? `${msg} ${E}から影が消えた！` : msg);
  }

  // ---- 実行のしかた ----
  function resetBattle() {
    clearTimeout(counterT);
    clearTimeout(poseT);
    shadow = st!.shadow ?? 0;
    shield = st!.shield;
    mist = !!st!.call;
    charged = false;
    freed = false;
    pc = 0;
    errLine = -1;
    vars.clear();
    changed = '';
    lineState.length = 0;
    drawField();
  }
  const editable = (when: 'none' | 'after' | 'always' | undefined) => !running && !done && (when === 'always' || (when === 'after' && ran > 0));
  const canReorder = () => editable(st!.reorder);
  const canFix = () => !!st!.fix && editable(st!.fix.when);
  const needPredict = () => !!st!.predict && predicted === null;

  function stepOnce() {
    if (done || needPredict()) return;
    if (pc === 0) {
      resetBattle();
      // 書きまちがいの行があると、実行する前に止まる（Python では SyntaxError）
      const bad = prog.findIndex((s) => 'bad' in s);
      if (bad >= 0) return failRun(bad, (prog[bad] as { bad: string }).bad, true);
    }
    lineState.fill('done');
    lineState[pc] = 'now';
    const err = exec(prog[pc]);
    if (err) return failRun(pc, err, false);
    pc++;
    if (!st!.share) updateHud();
    if (pc >= prog.length) return finishRun();
    drawCode();
    drawVars();
  }
  function runAll() {
    if (running) return stop();
    if (done || needPredict()) return;
    running = true;
    fixOpen = false;
    if (pc === 0) resetBattle();
    renderPanel();
    const tick = () => {
      stepOnce();
      if (!running) return;
      auto = window.setTimeout(tick, ctx.reduce ? 500 : 1100);
    };
    tick();
  }
  function stop() {
    running = false;
    clearTimeout(auto);
    renderPanel();
  }
  // 自分で直せるときの失敗だけを「まちがい」に数える（最初に渡された作戦書の失敗は数えない）
  const counted = () => st!.reorder === 'always' || (st!.reorder === 'after' && ran > 0) || (!!st!.fix && (st!.fix.when === 'always' || ran > 0));
  const preText = () => {
    if (!st!.predict || predicted === null || ran !== 1) return '';
    return st!.predict.options[predicted].ok ? '予想どおり！ ' : '予想とちがった！ ';
  };
  function failRun(line: number, why: string, syntax: boolean) {
    running = false;
    clearTimeout(auto);
    const c = counted();
    ran++;
    pc = 0;
    errLine = line;
    if (c) S.mistakes++;
    renderPanel();
    if (!syntax) counter();
    const where = lineRef(line);
    ctx.say(
      syntax ? '書きまちがい' : 'エラー',
      syntax
        ? `作戦書に書きまちがいがあって、${heroName()}は読めなかった。${where}：${why}${nt === 'py' ? '（Python では SyntaxError というエラーになる）' : ''}`
        : `${where}で止まった。${why}`,
      'ng',
    );
  }
  function finishRun() {
    running = false;
    clearTimeout(auto);
    const c = counted();
    ran++;
    pc = 0;
    const pre = preText();
    if (st!.share ? expectOk() : freed) {
      done = true;
      fixOpen = false;
      renderPanel();
      if (st!.share) bg.querySelectorAll('.s-who').forEach((el) => el.classList.add('happy'));
      ctx.say('作戦成功！', pre + st!.ok, 'ok');
      ctx.tapToGo();
      // 「画面を押すと次へ」は下の帯に出しているので、パネルの下に足されたものは消す
      panel.querySelectorAll(':scope > .p-tap').forEach((el) => el.remove());
      panel.querySelector<HTMLElement>('[data-next]')?.focus({ preventScroll: true });
      return;
    }
    if (c) S.mistakes++;
    renderPanel();
    if (!st!.share) counter();
    let left = '';
    if (st!.share) {
      const [n] = Object.entries(st!.expect ?? {}).find(([k, v]) => vars.get(k) !== v) ?? [''];
      const got = vars.get(n);
      left = `作戦書の最後まで実行した。でも、${n} の中身が ${got === undefined ? 'からっぽ' : fmt(got)} になって、${st!.share.item}をうまく分けられない……。`;
    } else if (mist) left = `作戦書の最後まで実行した。でも、${enemy().name}のまわりの影の霧が晴れていない……。`;
    else left = `作戦書の最後まで実行した。でも、${enemy().name}のかげの力は${shadow}残っている……。`;
    const next = st!.fix ? ' おかしい行を直して、もう一度実行しよう。' : st!.reorder !== 'none' ? ' 行の順番を入れかえて、もう一度実行しよう。' : '';
    ctx.say('作戦失敗', pre + left + next, 'ng');
  }

  // ---- 作戦書の欄 ----
  function lineHtml(s: Stmt, i: number) {
    const state = lineState[i] ?? '';
    const next = !running && !done && pc === i && (pc > 0 || lineState.length === 0);
    const mv = canReorder()
      ? `<span class="ln-mv">${GRIP}<button type="button" class="ln-b" data-up="${i}" aria-label="${lineRef(i)}を上へ"${i === 0 ? ' disabled' : ''}>▲</button><button type="button" class="ln-b" data-down="${i}" aria-label="${lineRef(i)}を下へ"${i === prog.length - 1 ? ' disabled' : ''}>▼</button></span>`
      : '';
    const fixMe = canFix() && st!.fix!.line - 1 === i ? `<button type="button" class="ln-fix" data-fix aria-expanded="${fixOpen}">直す</button>` : '';
    return `<li class="ln ${state}${next ? ' next' : ''}${errLine === i ? ' err' : ''}${mv ? ' mv' : ''}" data-ln="${i}"><span class="ln-no">${lineNo(i)}</span><code class="ln-c">${codeHtml(s)}</code>${mv}${fixMe}</li>`;
  }
  function drawCode() {
    const ol = panel.querySelector('[data-code]');
    if (ol) ol.innerHTML = prog.map(lineHtml).join('');
  }
  function varsHtml() {
    const items = [...vars.entries()]
      .map(
        ([n, v]) =>
          `<li class="var${n === changed ? ' flash' : ''}"><span class="var-n">${esc(n)}</span><span class="var-v${typeof v === 'string' ? ' str' : ''}">${esc(typeof v === 'string' ? `"${v}"` : String(v))}</span></li>`,
      )
      .join('');
    return items || '<li class="var-none">まだ変数はありません</li>';
  }
  function drawVars() {
    const ul = panel.querySelector('[data-vars]');
    if (ul) ul.innerHTML = varsHtml();
  }
  function renderPanel(first = false) {
    const p = st!.predict;
    const used = new Set<string>(prog.filter((s) => 'do' in s || 'say' in s || 'show' in s).map((s) => ('do' in s ? s.do : 'say')));
    const refs = [...used]
      .map((k) => (k === 'say' ? SAY : CMD[k as Cmd]))
      .map((c) => `<dt><code>${esc(c[nt])}()</code></dt><dd>${nt === 'py' ? `<b>${esc(c.mean)}</b>。` : ''}${esc(c.desc)}</dd>`)
      .join('');
    // 作戦書と直す候補に出てくる計算の記号だけを、一覧にする
    const exprs = [...prog, ...(st!.fix?.options ?? [])]
      .map((s) => ('set' in s ? s.to : 'do' in s ? s.with ?? '' : 'bad' in s ? s.code : ''))
      .join(' ');
    const opsUsed = OPS.filter(([o]) => exprs.includes(o));
    const opRefs = opsUsed
      .map(([o, py, desc, other]) => `<dt><code>${esc(nt === 'py' ? py : o)}</code></dt><dd>${esc(op(desc))}${other ? (nt === 'py' ? `（共通テスト用では ${esc(o)}）` : `（Python では ${esc(py)}）`) : ''}</dd>`)
      .join('');
    const opsOpen = opsUsed.some(([o]) => o === '÷' || o === '%');
    const lock = needPredict();
    const predictHtml = p
      ? `<div class="bt-pre">
          <p class="bt-h">実行する前に予想しよう</p>
          <p class="bt-q">${rich(p.q)}</p>
          <div class="bt-opts">${p.options
            .map((o, k) => `<button type="button" class="g-btn sub bt-opt${predicted === k ? ' on' : ''}" data-pre="${k}"${predicted !== null ? ' disabled' : ''} aria-pressed="${predicted === k}">${rich(o.text)}</button>`)
            .join('')}</div>
          ${predicted !== null ? `<p class="bt-mine">2人の予想：<b>${rich(p.options[predicted].text)}</b>　実行して確かめよう。</p>` : ''}
        </div>`
      : '';
    const editNote = canReorder()
      ? `<p class="bt-note">${GRIP}をつまんでドラッグするか、▲ ▼ を押して、行の順番を入れかえられます。</p>`
      : canFix()
        ? `<p class="bt-note">${lineRef(st!.fix!.line - 1)}の「直す」で、書きかえる候補を選べます。</p>`
        : '';
    const fixHtml =
      canFix() && fixOpen
        ? `<div class="bt-fix" role="group" aria-label="${lineRef(st!.fix!.line - 1)}を書きかえる候補">
            <p class="bt-h">${lineRef(st!.fix!.line - 1)}を、どれに書きかえる？</p>
            ${st!.fix!.options.map((o, k) => `<button type="button" class="bt-cand" data-cand="${k}"><code>${codeHtml(o, false)}</code></button>`).join('')}
            <button type="button" class="g-btn sub" data-fix-close>やめる</button>
          </div>`
        : '';
    // ヒント：目標のすぐ下のボタンで、開いたり閉じたりする
    const hintHtml = st!.hint
      ? `<div class="bt-tip">
          <button type="button" class="bt-tip-b" data-hint aria-expanded="${hintOpen}"><span class="bt-tip-i" aria-hidden="true">?</span>${hintOpen ? 'ヒントを閉じる' : 'ヒント'}</button>
          ${hintOpen ? `<p class="hint-text bt-tip-t" data-hint-box>${rich(st!.hint)}</p>` : ''}
        </div>`
      : '';
    const showVars = hasVars() || !!st!.share;
    const pyNote = nt === 'py' ? '<p class="bt-note"><code class="c-note-k">#</code> から右は「コメント」。人が読むためのメモで、実行はされません。</p>' : '';
    // 下の帯の、いまの状態のひとこと
    const status = done
      ? '<p class="bt-status ok">作戦成功！ 画面か「次へ進む」を押してね。</p>'
      : lock
        ? '<p class="bt-status warn">先に、作戦書の下の「予想」に答えよう。</p>'
        : '';
    const runBtns = done
      ? '<button type="button" class="g-btn primary bt-next" data-next>次へ進む ▶</button>'
      : `<button type="button" class="g-btn primary" data-step${lock || running ? ' disabled' : ''}><span aria-hidden="true">▶&nbsp;</span>1行ずつ実行</button>
         <button type="button" class="g-btn sub" data-all${lock ? ' disabled' : ''}>${running ? '止める' : '最後まで実行'}</button>
         <button type="button" class="g-btn sub" data-reset${running ? ' disabled' : ''}>はじめから</button>`;
    // 上：作戦書（ここだけスクロールする）　下：変数と実行ボタン（いつも同じ場所）
    const html = `
      <div class="bt">
        <div class="bt-main" data-bt-main>
          <p class="hud-goal"><span class="hud-h">目標</span><span>${rich(st!.goal)}</span></p>
          ${hintHtml}
          <div class="bt-head">
            <p class="bt-title">作戦書</p>
            <div class="nt" role="group" aria-label="作戦書の書き方">
              <button type="button" class="nt-b" data-nt="jp" aria-pressed="${nt === 'jp'}">共通テスト用</button>
              <button type="button" class="nt-b" data-nt="py" aria-pressed="${nt === 'py'}">Python</button>
            </div>
          </div>
          <ol class="code${nt === 'py' ? ' py' : ''}" data-code aria-label="作戦書">${prog.map(lineHtml).join('')}</ol>
          ${pyNote}
          ${editNote}
          ${fixHtml}
          ${predictHtml}
          ${refs ? `<details class="bt-ref"${nt === 'py' ? ' open' : ''}><summary>使える関数（わざ）の一覧</summary><dl>${refs}</dl></details>` : ''}
          ${opRefs ? `<details class="bt-ref bt-ops"${opsOpen ? ' open' : ''}><summary>計算の記号の一覧</summary><dl>${opRefs}</dl></details>` : ''}
        </div>
        <div class="bt-bar${done ? ' is-done' : ''}">
          ${showVars ? `<div class="bt-vrow"><p class="bt-vl">変数</p><ul class="vars" data-vars aria-live="polite" aria-label="変数（名前のついた箱）">${varsHtml()}</ul></div>` : ''}
          <div class="bt-srow">${status}</div>
          <div class="bt-run${done ? ' one' : ''}">${runBtns}</div>
        </div>
      </div>`;
    if (first) ctx.openPanel(html, false);
    else {
      const top = panel.querySelector('[data-bt-main]')?.scrollTop ?? 0;
      panel.innerHTML = html;
      const m = panel.querySelector('[data-bt-main]');
      if (m) m.scrollTop = top;
    }
    // 実行中の行・開いた候補・ヒントが、作戦書の欄の中で見えるようにする（ページは動かさない）
    const main = panel.querySelector<HTMLElement>('[data-bt-main]');
    const show = (el: Element | null, keep?: Element | null) => {
      if (!main || !el) return;
      const r = el.getBoundingClientRect();
      const mr = main.getBoundingClientRect();
      if (r.top < mr.top) {
        main.scrollTop -= mr.top - r.top + 8;
        return;
      }
      if (r.bottom <= mr.bottom) return;
      const now = main.scrollTop;
      let most = now + r.top - mr.top - 8; // これより下げると、見せたいものの上が切れる
      // keep（作戦書）の上の端は、見えたままにする
      if (keep) most = Math.min(most, now + keep.getBoundingClientRect().top - mr.top - 12);
      const want = Math.min(now + r.bottom - mr.bottom + 8, most);
      // 区切りの位置（欄の中の各ブロックの上端）のうち、want 以上で most 以下の最小のものにそろえる
      const snaps = [...main.children].map((c) => now + (c as HTMLElement).getBoundingClientRect().top - mr.top - 12);
      const snap = snaps.filter((y) => y >= want && y <= most).sort((a, b) => a - b)[0];
      main.scrollTop = Math.max(0, Math.min(snap ?? want, most));
    };
    const justHint = hintJust;
    hintJust = false;
    if (fixOpen) show(panel.querySelector('.bt-fix'));
    else if (justHint) show(panel.querySelector('[data-hint-box]'));
    else if (needPredict()) show(panel.querySelector('.bt-pre'), panel.querySelector('.bt-head'));
    else show(panel.querySelector('.ln.now, .ln.err') ?? panel.querySelector('.ln.next'));
  }

  // ---- 行をドラッグして並べかえる（マウスは行のどこからでも、指はつまみから） ----
  let drag: { li: HTMLElement; id: number; y0: number; moved: boolean } | null = null;
  let justDragged = false;
  // 入れかわった行を、元の位置からすべらせる
  function slide(el: HTMLElement, from: number) {
    if (ctx.reduce || !from) return;
    el.style.transition = 'none';
    el.style.transform = `translateY(${from}px)`;
    requestAnimationFrame(() => {
      el.style.transition = 'transform 0.15s ease-out';
      el.style.transform = '';
    });
  }
  panel.addEventListener('pointerdown', (e) => {
    if (!st || !canReorder() || e.button !== 0) return;
    const el = e.target as HTMLElement;
    const li = el.closest<HTMLElement>('[data-ln]');
    if (!li || el.closest('button')) return;
    if (e.pointerType !== 'mouse' && !el.closest('.ln-grip')) return;
    e.preventDefault();
    drag = { li, id: e.pointerId, y0: e.clientY, moved: false };
    try {
      li.setPointerCapture(e.pointerId);
    } catch {}
  });
  panel.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const li = drag.li;
    let dy = e.clientY - drag.y0;
    if (!drag.moved) {
      if (Math.abs(dy) < 4) return;
      drag.moved = true;
      li.classList.add('dragging');
      li.parentElement?.classList.add('sorting');
    }
    // ドラッグしている行の上の端（上へ動かすとき）・下の端（下へ動かすとき）が、
    // となりの行の真ん中をこえたら入れかえる。上へも下へも、となりの行の半分動かせば入れかわる
    // （1回の動きでは同じ向きにだけ入れかえ、真ん中より 3px こえたら入れかえる。境目で行ったり来たりしないように）
    const up = dy < 0;
    for (;;) {
      const sib = (up ? li.previousElementSibling : li.nextElementSibling) as HTMLElement | null;
      if (!sib) break;
      const mid = sib.offsetTop + sib.offsetHeight / 2;
      if (up ? li.offsetTop + dy > mid - 3 : li.offsetTop + li.offsetHeight + dy < mid + 3) break;
      const me = li.offsetTop;
      const it = sib.offsetTop;
      if (dy < 0) sib.before(li);
      else sib.after(li);
      drag.y0 += li.offsetTop - me;
      slide(sib, it - sib.offsetTop);
      dy = e.clientY - drag.y0;
    }
    li.style.transform = `translateY(${dy}px)`;
  });
  const endDrag = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { li, moved } = drag;
    drag = null;
    if (!moved) return;
    justDragged = true;
    setTimeout(() => (justDragged = false), 0);
    const order = [...(li.parentElement?.children ?? [])].map((c) => Number((c as HTMLElement).dataset.ln));
    if (order.some((v, k) => v !== k)) {
      prog = order.map((k) => prog[k]);
      resetBattle();
    }
    renderPanel();
  };
  panel.addEventListener('pointerup', endDrag);
  panel.addEventListener('pointercancel', endDrag);

  panel.addEventListener('click', (e) => {
    if (!st || justDragged) return;
    const el = e.target as HTMLElement;
    const n = el.closest<HTMLElement>('[data-nt]');
    if (n) {
      nt = n.dataset.nt as Nt;
      try {
        localStorage.setItem(NT_KEY, nt);
      } catch {}
      renderPanel();
      panel.querySelector<HTMLElement>(`[data-nt="${nt}"]`)?.focus({ preventScroll: true });
      return;
    }
    const pre = el.closest<HTMLElement>('[data-pre]');
    if (pre && predicted === null) {
      predicted = Number(pre.dataset.pre);
      renderPanel();
      panel.querySelector<HTMLElement>('[data-step]')?.focus({ preventScroll: true });
      return;
    }
    const up = el.closest<HTMLElement>('[data-up]');
    const down = el.closest<HTMLElement>('[data-down]');
    if ((up || down) && canReorder()) {
      const i = Number((up ?? down)!.dataset.up ?? (up ?? down)!.dataset.down);
      const j = up ? i - 1 : i + 1;
      if (j < 0 || j >= prog.length) return;
      [prog[i], prog[j]] = [prog[j], prog[i]];
      resetBattle();
      renderPanel();
      panel.querySelector<HTMLElement>(`[data-${up ? 'up' : 'down'}="${j}"]:not(:disabled)`)?.focus({ preventScroll: true }) ??
        panel.querySelector<HTMLElement>(`[data-ln="${j}"] .ln-b:not(:disabled)`)?.focus({ preventScroll: true });
      return;
    }
    if (el.closest('[data-fix]') && canFix()) {
      fixOpen = !fixOpen;
      renderPanel();
      panel.querySelector<HTMLElement>(fixOpen ? '[data-cand]' : '[data-fix]')?.focus({ preventScroll: true });
      return;
    }
    if (el.closest('[data-fix-close]')) {
      fixOpen = false;
      renderPanel();
      panel.querySelector<HTMLElement>('[data-fix]')?.focus({ preventScroll: true });
      return;
    }
    const cand = el.closest<HTMLElement>('[data-cand]');
    if (cand && canFix()) {
      const i = st.fix!.line - 1;
      prog[i] = { ...st.fix!.options[Number(cand.dataset.cand)] };
      fixOpen = false;
      resetBattle();
      renderPanel();
      ctx.say(undefined, `${lineRef(i)}を書きかえた。もう一度実行して確かめよう。`);
      panel.querySelector<HTMLElement>('[data-step]')?.focus({ preventScroll: true });
      return;
    }
    if (el.closest('[data-step]')) {
      stepOnce();
      if (!done) renderPanel();
      panel.querySelector<HTMLElement>('[data-step]:not(:disabled)')?.focus({ preventScroll: true });
      return;
    }
    if (el.closest('[data-all]')) return runAll();
    if (el.closest('[data-next]')) return ctx.next();
    if (el.closest('[data-reset]')) {
      resetBattle();
      renderPanel();
      ctx.say(undefined, '作戦書をはじめから実行できるようにした。');
      return;
    }
    if (el.closest('[data-hint]')) {
      hintOpen = !hintOpen;
      if (hintOpen && !hintUsed) {
        hintUsed = true;
        S.hints++;
      }
      hintJust = hintOpen;
      renderPanel();
      panel.querySelector<HTMLElement>('[data-hint]')?.focus({ preventScroll: true });
    }
  });

  /** 戦いのステップをはじめる */
  function start(step: Battle) {
    st = step;
    prog = step.program.map((s) => ({ ...s }));
    ran = 0;
    done = false;
    running = false;
    predicted = null;
    hintOpen = false;
    hintUsed = false;
    fixOpen = false;
    root.classList.add('fp', 'in-battle');
    resetBattle();
    const first = step.predict
      ? 'まず作戦書を読んで、結果を予想しよう。'
      : step.reorder === 'always'
        ? '作戦書の行を、正しい順番に並べかえてから実行しよう。'
        : step.fix?.when === 'always'
          ? `作戦書の${lineRef(step.fix.line - 1)}を直してから、実行しよう。`
          : '「1行ずつ実行」を押して、作戦書を動かしてみよう。';
    ctx.say('作戦', first, 'q');
    renderPanel(true);
    requestAnimationFrame(() => root.scrollIntoView({ block: 'start', behavior: ctx.reduce ? 'auto' : 'smooth' }));
  }
  /** 戦いのステップを終えるとき */
  function leave() {
    if (!st) return;
    running = false;
    clearTimeout(auto);
    st = null;
    clearTimeout(counterT);
    clearTimeout(poseT);
    hud.innerHTML = '';
    root.classList.remove('fp', 'in-battle');
  }
  return { start, leave, active: () => !!st };
}

/** ビルドのときに、作戦書の式が読めるか確かめる（読めないときは理由を返す） */
export function checkExpr(src: string): string | null {
  try {
    tokens(src);
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}
