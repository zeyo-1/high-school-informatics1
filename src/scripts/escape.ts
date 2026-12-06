// 謎解き「脱出ゲーム型」のしくみ（QuestPlayer.astro から使う）
//  - 部屋：4つの壁を ◀ ▶ で見回し、ものを押して調べる・部品を拾う・鍵を開ける
//  - 組み立て台：部品を選んで、取り付け口に付ける（向き合わせのパズルつき）
//  - 仕分け：カードをグループに分ける（鍵としても、1つのステップとしても使う）
// ゲームの進み具合は「しるし（flags）」だけで表す。got:cpu（CPUを拾った）、in:cpu:cpu（CPUソケットにCPUを付けた）など。

type Art = { w: number; h: number; svg: string };
type Sort = { q?: string; groups: string[]; cards: { text: string; in: number }[]; hint?: string };
type Thing = {
  id: string;
  name: string;
  art: string;
  at: [number, number];
  look?: string;
  if?: string;
  unless?: string;
  need?: string;
  wait?: string;
  take?: string;
  got?: string;
  open?: string;
  card?: { title: string; lines: string[] };
  lock?: { q: string; code?: string; sort?: Sort; hint?: string; ok: string; open: string };
};
type Slot = {
  id: string;
  name: string;
  item: string | string[];
  at: [number, number];
  art?: string;
  size?: [number, number];
  done?: string;
  need?: string;
  turn?: 2 | 4;
  place: string | Record<string, string>;
};
export type EscapeData = {
  arts: Record<string, Art>;
  walls: Record<string, string>;
  boards: Record<string, string>;
  items: Record<string, { name: string; art: string; desc: string }>;
  rooms: Record<string, { walls: { name: string; bg: string; things: Thing[] }[] }>;
  board?: { bg: string; slots: Slot[] };
};
type Kind = '' | 'ok' | 'ng' | 'q';
export type Ctx = {
  root: HTMLElement;
  bg: HTMLElement;
  panel: HTMLElement;
  S: { flags: Set<string>; mistakes: number; hints: number; room: string; wall: number };
  X: EscapeData;
  esc: (s: string) => string;
  fill: (s: string) => string;
  reduce: boolean;
  say: (who: string | undefined, text: string, kind?: Kind) => void;
  openPanel: (html: string, scroll?: boolean) => void;
  tapToGo: () => void;
};

const pct = (n: number, of: number) => `${((n / of) * 100).toFixed(3)}%`;
const box = (x: number, y: number, w: number, h: number) =>
  `left:${pct(x, 160)};top:${pct(y, 90)};width:${pct(w, 160)};height:${pct(h, 90)}`;

export function createEscape(ctx: Ctx) {
  const { root, bg, panel, S, X, esc, fill, say } = ctx;
  const has = (f: string) => S.flags.has(f);
  const add = (f: string) => S.flags.add(f);

  // いまの状態
  let mode: 'none' | 'room' | 'build' | 'lock' = 'none';
  let view: 'none' | 'room' | 'board' = 'none';
  let step: any = null; // いま遊んでいる room / build のステップ
  let finished = false;
  let sel: string | null = null; // 組み立てで選んでいる部品
  const spins: Record<string, number> = {}; // 部品を回した回数（向きは、回した回数を turn で割った余り）
  const rotOf = (item: string, turn: number) => (spins[item] ?? 0) % turn;

  // ---- 絵 ----
  const artEl = (name: string, style = '') => {
    const a = X.arts[name];
    if (!a) return '';
    return `<svg viewBox="0 0 ${a.w} ${a.h}" preserveAspectRatio="xMidYMid meet" shape-rendering="crispEdges" aria-hidden="true"${style ? ` style="${style}"` : ''}>${a.svg}</svg>`;
  };
  const artAt = (name: string, x: number, y: number) => {
    const a = X.arts[name];
    return a ? `<svg x="${x}" y="${y}" width="${a.w}" height="${a.h}" viewBox="0 0 ${a.w} ${a.h}">${a.svg}</svg>` : '';
  };
  const visible = (t: Thing) => (!t.if || has(t.if)) && (!t.unless || !has(t.unless)) && !(t.take && has(`got:${t.take}`));
  const wallOf = () => X.rooms[S.room]?.walls[S.wall];
  const items = (sl: Slot) => [sl.item].flat();
  const slotSize = (sl: Slot) => (sl.art ? [X.arts[sl.art].w, X.arts[sl.art].h] : sl.size ?? [10, 10]);
  const filled = (sl: Slot) => [...S.flags].find((f) => f.startsWith(`in:${sl.id}:`))?.split(':')[2];
  const slotVisible = (sl: Slot) => !sl.need || !!filled(X.board!.slots.find((x) => x.id === sl.need)!);
  const placedItems = () => new Set([...S.flags].filter((f) => f.startsWith('in:')).map((f) => f.split(':')[2]));
  const inventory = () => {
    const placed = placedItems();
    return Object.keys(X.items).filter((id) => has(`got:${id}`) && !placed.has(id));
  };
  // 取り付けた部品の絵（部品の大きさのまま、取り付け口のまん中に置く）
  const placedArt = (sl: Slot) => {
    const it = filled(sl)!;
    const name = sl.done ?? X.items[it].art;
    const a = X.arts[name];
    const [w, h] = slotSize(sl);
    return { name, x: sl.at[0] + (w - a.w) / 2, y: sl.at[1] + (h - a.h) / 2, a };
  };

  /** アイキャッチなどに使う、止まった絵（160×90） */
  function sceneArt(name: string, wall?: number): string | null {
    let inner = '';
    if (name === 'board' && X.board) {
      inner = X.boards[X.board.bg] ?? '';
      for (const sl of X.board.slots) {
        if (!slotVisible(sl)) continue;
        if (filled(sl)) {
          const p = placedArt(sl);
          inner += artAt(p.name, p.x, p.y);
        } else if (sl.art) inner += artAt(sl.art, sl.at[0], sl.at[1]);
      }
    } else if (X.rooms[name]) {
      const w = X.rooms[name].walls[wall ?? 0];
      inner = (X.walls[w.bg] ?? '') + w.things.filter(visible).map((t) => artAt(t.art, t.at[0], t.at[1])).join('');
    } else return null;
    return `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">${inner}</svg>`;
  }

  // ---- 画面（舞台）に描く ----
  function draw(turned = 0) {
    if (view === 'room') drawRoom(turned);
    else if (view === 'board') drawBoard();
  }

  function drawRoom(turned: number) {
    hideTip();
    const room = X.rooms[S.room];
    const w = wallOf();
    if (!room || !w) return;
    const live = mode === 'room';
    const things = w.things
      .filter(visible)
      .map((t) => {
        const a = X.arts[t.art];
        const st = box(t.at[0], t.at[1], a.w, a.h);
        return live
          ? `<button type="button" class="thing" data-thing="${t.id}" style="${st}" aria-label="${esc(t.name)}">${artEl(t.art)}</button>`
          : `<span class="thing" style="${st}">${artEl(t.art)}</span>`;
      })
      .join('');
    const n = room.walls.length;
    const name = (k: number) => room.walls[(k + n) % n].name;
    const anim = turned && !ctx.reduce ? (turned > 0 ? ' from-r' : ' from-l') : '';
    bg.innerHTML =
      `<div class="view${anim}" data-view><svg class="view-bg" viewBox="0 0 160 90" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">${X.walls[w.bg] ?? ''}</svg>${things}</div>` +
      (live && n > 1
        ? `<button type="button" class="turn l" data-turn="-1" aria-label="左を向く（${esc(name(S.wall - 1))}）"><span aria-hidden="true">◀</span></button>` +
          `<button type="button" class="turn r" data-turn="1" aria-label="右を向く（${esc(name(S.wall + 1))}）"><span aria-hidden="true">▶</span></button>` +
          `<p class="wall-name"><span>${esc(w.name)}</span><span class="wall-dots" aria-hidden="true">${room.walls.map((_, k) => `<i class="${k === S.wall ? 'on' : ''}"></i>`).join('')}</span></p>`
        : '');
  }

  function drawBoard() {
    hideTip();
    const b = X.board;
    if (!b) return;
    const live = mode === 'build';
    const parts: string[] = [];
    for (const sl of b.slots) {
      if (!slotVisible(sl)) continue;
      const [w, h] = slotSize(sl);
      if (filled(sl)) {
        const p = placedArt(sl);
        parts.push(`<span class="part" style="${box(p.x, p.y, p.a.w, p.a.h)}">${artEl(p.name)}</span>`);
        continue;
      }
      const big = w * h > 600 ? ' big' : '';
      const inner = `${sl.art ? artEl(sl.art) : ''}<span class="slot-l">${esc(sl.name)}</span>`;
      parts.push(
        live
          ? `<button type="button" class="slot${big}" data-slot="${sl.id}" style="${box(sl.at[0], sl.at[1], w, h)}" aria-label="${esc(sl.name)}（空いている）">${inner}</button>`
          : `<span class="slot${big}" style="${box(sl.at[0], sl.at[1], w, h)}">${inner}</span>`,
      );
    }
    bg.innerHTML = `<div class="view board${live && sel ? ' picking' : ''}" data-view><svg class="view-bg" viewBox="0 0 160 90" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">${X.boards[b.bg] ?? ''}</svg>${parts.join('')}</div>`;
  }

  /** 背景を部屋や組み立て台にする（ほかの背景なら false） */
  function show(name: string, wall?: number) {
    if (name === 'board' && X.board) view = 'board';
    else if (X.rooms[name]) {
      view = 'room';
      if (S.room !== name) S.wall = 0;
      S.room = name;
    } else {
      view = 'none';
      return false;
    }
    if (wall !== undefined) S.wall = wall;
    draw();
    return true;
  }

  function turn(d: number) {
    const n = X.rooms[S.room].walls.length;
    S.wall = (S.wall + d + n) % n;
    drawRoom(d);
    bg.querySelector<HTMLElement>(`[data-turn="${d}"]`)?.focus({ preventScroll: true });
  }

  // ---- 部屋の下の欄（目標と持ち物） ----
  const tapHint = () => (finished ? '<p class="p-tap"><span class="p-tap-m" aria-hidden="true">▼</span>画面を押すと、次へ進みます</p>' : '');
  const invList = (pick: boolean) => {
    const inv = inventory();
    if (!inv.length) return '<p class="inv-none">まだ何も持っていない</p>';
    return `<ul class="inv">${inv
      .map((id) => {
        const it = X.items[id];
        const on = pick && sel === id;
        return `<li><button type="button" class="inv-i${on ? ' on' : ''}" data-item="${id}"${pick ? ` aria-pressed="${on}"` : ''}><span class="inv-a">${artEl(it.art)}</span><span class="inv-n">${esc(it.name)}</span></button></li>`;
      })
      .join('')}</ul>`;
  };
  function roomHud(scroll = false) {
    hideTip();
    ctx.openPanel(
      `<div class="hud">
        <p class="hud-goal"><span class="hud-h">目標</span><span>${esc(fill(step.goal))}</span></p>
        <div class="hud-row"><span class="hud-h">持ち物</span>${invList(false)}</div>
        <div class="hud-tools"><button type="button" class="g-btn sub sm" data-glow>調べられる所を光らせる</button><span class="hud-tip">◀ ▶ で向きを変える。気になるものにマウスを重ねると説明が出て、押すと調べられる。</span></div>
        ${tapHint()}
      </div>`,
      false,
    );
    root.classList.add('big');
    if (scroll) requestAnimationFrame(() => root.scrollIntoView({ block: 'start', behavior: ctx.reduce ? 'auto' : 'smooth' }));
  }

  // ---- 部屋のステップ ----
  function room(st: any) {
    step = st;
    finished = false;
    mode = 'room';
    root.classList.add('fp');
    view = 'room';
    if (S.room !== st.room) S.wall = 0;
    S.room = st.room;
    if (st.wall !== undefined) S.wall = st.wall;
    say('探索', st.goal, 'q');
    roomHud(true);
    drawRoom(0);
    checkRoom();
  }
  function checkRoom() {
    if (mode !== 'room' || finished) return;
    if (step.until.every(has)) {
      finished = true;
      ctx.tapToGo();
    }
  }

  function act(id: string) {
    const t = wallOf()?.things.find((x) => x.id === id);
    if (!t) return;
    if (t.need && !has(t.need)) return say(undefined, t.wait ?? t.look ?? '今は、ほかにやることがありそうだ。');
    if (t.take) {
      add(`got:${t.take}`);
      const it = X.items[t.take];
      say('手に入れた！', t.got ?? `「${it.name}」を手に入れた！`, 'ok');
      roomHud();
      drawRoom(0);
      return checkRoom();
    }
    if (t.lock) return openLock(t);
    if (t.card) return openCard(t);
    if (t.open) {
      add(t.open);
      say(undefined, t.look ?? `${t.name}を開けた。`);
      drawRoom(0);
      return checkRoom();
    }
    say(undefined, t.look ?? `${t.name}がある。`);
  }

  // 鍵やカードを開いているあいだは、部屋の絵は押せない
  function leaveRoomFor(html: string) {
    mode = 'lock';
    root.classList.remove('big');
    drawRoom(0);
    ctx.openPanel(html);
  }
  function backToRoom(focusId?: string) {
    mode = 'room';
    roomHud();
    drawRoom(0);
    if (focusId) bg.querySelector<HTMLElement>(`[data-thing="${focusId}"]`)?.focus({ preventScroll: true });
    requestAnimationFrame(() => root.scrollIntoView({ block: 'start', behavior: ctx.reduce ? 'auto' : 'smooth' }));
    checkRoom();
  }
  const backBtn = '<div class="p-actions"><button type="button" class="g-btn sub" data-back>部屋にもどる</button></div>';
  function hintHtml(hint?: string) {
    return hint
      ? `<div class="p-hint"><button type="button" class="g-btn sub" data-hint>ヒントを見る</button><p class="hint-text" data-hint-text hidden>${esc(fill(hint))}</p></div>`
      : '';
  }
  function wireHint(el: HTMLElement) {
    const b = el.querySelector<HTMLButtonElement>('[data-hint]');
    b?.addEventListener('click', () => {
      el.querySelector<HTMLElement>('[data-hint-text]')!.hidden = false;
      b.disabled = true;
      S.hints++;
    });
  }

  function openCard(t: Thing) {
    const c = t.card!;
    leaveRoomFor(
      `<div class="cardp"><p class="cardp-t">${esc(c.title)}</p><ul>${c.lines.map((l) => `<li>${esc(fill(l))}</li>`).join('')}</ul></div>
      <div class="p-actions"><button type="button" class="g-btn primary" data-back>閉じる</button></div>`,
    );
    if (t.look) say(undefined, t.look);
    const b = panel.querySelector<HTMLButtonElement>('[data-back]')!;
    b.addEventListener('click', () => backToRoom(t.id));
    b.focus({ preventScroll: true });
  }

  function openLock(t: Thing) {
    const L = t.lock!;
    if (L.code) {
      const len = L.code.length;
      leaveRoomFor(`
        <div class="lockp">
          <p class="lock-h">${esc(t.name)}</p>
          <p class="lock-q">${esc(fill(L.q))}</p>
          <p class="pin" data-pin aria-live="polite" aria-label="入れた番号">${'<span></span>'.repeat(len)}</p>
          <div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok']
            .map((k) =>
              k === 'del'
                ? '<button type="button" class="key sub" data-key="del">消す</button>'
                : k === 'ok'
                  ? '<button type="button" class="key go" data-key="ok">決定</button>'
                  : `<button type="button" class="key" data-key="${k}">${k}</button>`,
            )
            .join('')}</div>
          ${hintHtml(L.hint)}
        </div>
        ${backBtn}`);
      say(t.name, `${len}けたの番号を入れて、「決定」を押そう。`, 'q');
      let v = '';
      const pin = panel.querySelector<HTMLElement>('[data-pin]')!;
      const drawPin = () =>
        (pin.innerHTML = Array.from({ length: len }, (_, k) => `<span class="${k < v.length ? 'f' : ''}">${v[k] ?? ''}</span>`).join(''));
      const press = (k: string) => {
        if (k === 'del') v = v.slice(0, -1);
        else if (k === 'ok') return decide();
        else if (v.length < len) v += k;
        drawPin();
      };
      const decide = () => {
        if (v.length < len) return say(undefined, `番号は${len}けただ。`, '');
        if (v === L.code) {
          add(L.open);
          say('正解！', L.ok, 'ok');
          document.removeEventListener('keydown', onKey);
          return backToRoom(t.id);
        }
        S.mistakes++;
        say('ざんねん', `「${v}」……番号がちがうみたい。`, 'ng');
        pin.classList.remove('shake');
        void pin.offsetWidth;
        pin.classList.add('shake');
        v = '';
        drawPin();
      };
      const onKey = (e: KeyboardEvent) => {
        if (mode !== 'lock' || !panel.contains(pin)) return document.removeEventListener('keydown', onKey);
        if ((e.target as HTMLElement).closest('input, textarea')) return;
        if (/^[0-9]$/.test(e.key)) press(e.key);
        else if (e.key === 'Backspace') press('del');
        else if (e.key === 'Enter' && !(e.target as HTMLElement).closest('button')) press('ok');
        else return;
        e.preventDefault();
      };
      document.addEventListener('keydown', onKey);
      panel.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((b) => b.addEventListener('click', () => press(b.dataset.key!)));
      wireHint(panel);
      panel.querySelector('[data-back]')!.addEventListener('click', () => {
        document.removeEventListener('keydown', onKey);
        backToRoom(t.id);
      });
      panel.querySelector<HTMLButtonElement>('[data-key="1"]')!.focus({ preventScroll: true });
      return;
    }
    // 仕分けの鍵
    const s = sortUI({ ...L.sort!, hint: L.hint }, () => {
      add(L.open);
      say('正解！', L.ok, 'ok');
      backToRoom(t.id);
    });
    leaveRoomFor(`<div class="lockp"><p class="lock-h">${esc(t.name)}</p><p class="lock-q">${esc(fill(L.q))}</p>${s.html}</div>${backBtn}`);
    say(t.name, 'カードを1枚ずつ仕分けて、「これで決定」を押そう。', 'q');
    s.wire(panel);
    panel.querySelector('[data-back]')!.addEventListener('click', () => backToRoom(t.id));
  }

  // ---- 仕分け ----
  function sortUI(spec: Sort, onSolved: () => void) {
    const pick: (number | null)[] = spec.cards.map(() => null);
    const html = `
      <div class="sort">
        <ol class="sort-cards">${spec.cards
          .map(
            (c, k) => `
          <li class="sort-c" data-card="${k}">
            <p class="sort-t"><span class="sort-mark" aria-hidden="true"></span>${esc(fill(c.text))}</p>
            <div class="sort-g" role="group" aria-label="${esc(c.text)}">${spec.groups
              .map((g, j) => `<button type="button" class="sort-b" data-g="${j}" aria-pressed="false">${esc(g)}</button>`)
              .join('')}</div>
          </li>`,
          )
          .join('')}</ol>
        <p class="sort-msg" data-sort-msg aria-live="polite"></p>
        <div class="p-actions"><button type="button" class="g-btn primary" data-sort-check>これで決定</button></div>
        ${hintHtml(spec.hint)}
      </div>`;
    function wire(el: HTMLElement) {
      const msg = el.querySelector<HTMLElement>('[data-sort-msg]')!;
      el.querySelectorAll<HTMLElement>('[data-card]').forEach((li) => {
        const k = Number(li.dataset.card);
        li.querySelectorAll<HTMLButtonElement>('[data-g]').forEach((b) =>
          b.addEventListener('click', () => {
            pick[k] = Number(b.dataset.g);
            li.querySelectorAll<HTMLButtonElement>('[data-g]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            li.classList.remove('ng');
          }),
        );
      });
      wireHint(el);
      el.querySelector('[data-sort-check]')!.addEventListener('click', () => {
        const left = pick.filter((p) => p === null).length;
        if (left) {
          msg.textContent = `まだ分けていないカードが${left}枚あるよ。`;
          return;
        }
        const wrong = spec.cards.map((c, k) => (pick[k] !== c.in - 1 ? k : -1)).filter((k) => k >= 0);
        el.querySelectorAll<HTMLElement>('[data-card]').forEach((li) => li.classList.toggle('ng', wrong.includes(Number(li.dataset.card))));
        if (wrong.length) {
          S.mistakes++;
          msg.textContent = `×のついたカードが${wrong.length}枚あるよ。分け方を見直そう。`;
          say('ざんねん', `${wrong.length}枚が、ちがうグループに入っているみたい。`, 'ng');
          return;
        }
        msg.textContent = '';
        el.querySelectorAll<HTMLElement>('[data-card]').forEach((li) => li.classList.add('ok'));
        el.querySelectorAll<HTMLButtonElement>('.sort button').forEach((b) => (b.disabled = true));
        el.querySelector('.sort .p-actions')?.remove();
        el.querySelector('.sort .p-hint')?.remove();
        onSolved();
      });
    }
    return { html, wire };
  }

  /** 仕分けのステップ */
  function sort(st: any) {
    const s = sortUI(st.sort, () => {
      say('正解！', st.sort.ok, 'ok');
      ctx.tapToGo();
    });
    say('仕分け', st.sort.q, 'q');
    ctx.openPanel(`<div class="lockp"><p class="lock-q">${esc(fill(st.sort.q))}</p>${s.html}</div>`);
    s.wire(panel);
  }

  // ---- 組み立て ----
  const stepSlots = () => (step?.slots as string[]).map((id) => X.board!.slots.find((s) => s.id === id)!);
  const turnSlotFor = (item: string) => stepSlots().find((s) => s.turn && items(s).includes(item));
  function buildHud(scroll = false) {
    hideTip();
    const ts = sel ? turnSlotFor(sel) : undefined;
    let turnbox = '';
    if (sel && ts) {
      const a = X.arts[X.items[sel].art];
      const sa = X.arts[ts.art!];
      const unit = 72 / Math.max(a.w, a.h, sa?.w ?? 0, sa?.h ?? 0);
      const deg = ((spins[sel] ?? 0) * 360) / ts.turn!;
      turnbox = `
        <div class="turnbox">
          <figure><div class="tb-a"><div class="tb-rot" data-rot style="transform:rotate(${deg}deg)">${artEl(X.items[sel].art, `width:${a.w * unit}px;height:${a.h * unit}px`)}</div></div><figcaption>${esc(X.items[sel].name)}</figcaption></figure>
          <button type="button" class="g-btn sub" data-rotate>回す</button>
          ${sa ? `<figure><div class="tb-a">${artEl(ts.art!, `width:${sa.w * unit}px;height:${sa.h * unit}px`)}</div><figcaption>${esc(ts.name)}</figcaption></figure>` : ''}
        </div>`;
    }
    ctx.openPanel(
      `<div class="hud">
        <p class="hud-goal"><span class="hud-h">目標</span><span>${esc(fill(step.goal))}</span></p>
        <div class="hud-build">
          <div class="hud-row"><span class="hud-h">部品</span>${invList(true)}</div>
          ${turnbox}
        </div>
        <p class="hud-tip">${sel ? (ts ? '「回す」で向きを合わせてから、上の画面で取り付ける場所を押そう。' : `「${esc(X.items[sel].name)}」を選んでいます。上の画面で、取り付ける場所を押そう。`) : '部品を選んでから、上の画面で取り付ける場所を押そう。'}</p>
        ${tapHint()}
      </div>`,
      false,
    );
    root.classList.add('big');
    if (scroll) requestAnimationFrame(() => root.scrollIntoView({ block: 'start', behavior: ctx.reduce ? 'auto' : 'smooth' }));
  }
  function build(st: any) {
    step = st.build;
    finished = false;
    sel = null;
    mode = 'build';
    view = 'board';
    root.classList.add('fp');
    say('組み立て', step.goal, 'q');
    buildHud(true);
    drawBoard();
    checkBuild();
  }
  function checkBuild() {
    if (mode !== 'build' || finished) return;
    if (stepSlots().every((s) => filled(s))) {
      finished = true;
      ctx.tapToGo();
    }
  }
  function choose(id: string) {
    sel = sel === id ? null : id;
    if (sel) {
      const ts = turnSlotFor(sel);
      if (ts && spins[sel] === undefined) spins[sel] = ts.turn === 4 ? 2 : 1;
    }
    buildHud();
    drawBoard();
    panel.querySelector<HTMLElement>(`[data-item="${id}"]`)?.focus({ preventScroll: true });
  }
  function place(id: string) {
    const sl = X.board!.slots.find((s) => s.id === id)!;
    if (!sel) return say(undefined, `ここは「${sl.name}」。先に、下の部品から取り付けるものを選ぼう。`);
    const it = X.items[sel];
    if (!items(sl).includes(sel)) {
      S.mistakes++;
      return say('ちがうみたい', `「${sl.name}」には、${it.name}は取り付けられない。`, 'ng');
    }
    if (sl.turn && rotOf(sel, sl.turn) !== 0) {
      S.mistakes++;
      return say('向きがちがう！', `このままだと入らない。むりに押しこむとこわれてしまう。下の「回す」で、${it.name}の向きを合わせよう。`, 'ng');
    }
    add(`in:${sl.id}:${sel}`);
    say('取り付けた！', typeof sl.place === 'string' ? sl.place : sl.place[sel] ?? `${it.name}を取り付けた！`, 'ok');
    sel = null;
    buildHud();
    drawBoard();
    checkBuild();
    if (!finished) panel.querySelector<HTMLElement>('[data-item]')?.focus({ preventScroll: true });
  }

  // ---- ホバー（またはキーボードで選んだとき）に出る説明 ----
  let tipEl: HTMLElement | null = null;
  let tipFor: HTMLElement | null = null;
  function tipOf(el: HTMLElement): { t: string; b: string; a: string } | null {
    const id = el.dataset.thing;
    if (id) {
      const t = wallOf()?.things.find((x) => x.id === id);
      if (!t) return null;
      if (t.need && !has(t.need)) return { t: t.name, b: t.wait ?? t.look ?? '', a: '' };
      if (t.take) return { t: t.name, b: t.look ?? X.items[t.take]?.desc ?? '', a: '押して拾う' };
      if (t.lock) return { t: t.name, b: t.look ?? '', a: t.lock.code ? '押して番号を入れる' : '押してしかけを試す' };
      if (t.card) return { t: t.name, b: t.look ?? '', a: '押して読む' };
      if (t.open) return { t: t.name, b: '', a: '押して開ける' }; // look は開けたあとの文なので、ここでは出さない
      return { t: t.name, b: t.look ?? '', a: '' };
    }
    const item = el.dataset.item;
    if (item && X.items[item]) {
      const it = X.items[item];
      return { t: it.name, b: it.desc, a: mode === 'build' ? (sel === item ? '押すと、選ぶのをやめる' : '押して選ぶ') : '' };
    }
    const sid = el.dataset.slot;
    if (sid && X.board) {
      const sl = X.board.slots.find((x) => x.id === sid)!;
      return { t: sl.name, b: '', a: sel ? `押して「${X.items[sel].name}」を取り付ける` : '下の部品を選んでから押す' };
    }
    return null;
  }
  function showTip(el: HTMLElement) {
    const info = tipOf(el);
    if (!info) return hideTip();
    if (!tipEl) {
      tipEl = document.createElement('div');
      tipEl.className = 'tip';
      tipEl.id = 'esc-tip';
      tipEl.setAttribute('role', 'tooltip');
    }
    if (tipEl.parentElement !== root) root.appendChild(tipEl);
    tipEl.innerHTML =
      `<p class="tip-t">${esc(info.t)}</p>` +
      (info.b ? `<p class="tip-b">${esc(fill(info.b))}</p>` : '') +
      (info.a ? `<p class="tip-a">${esc(info.a)}</p>` : '');
    tipEl.hidden = false;
    tipFor?.removeAttribute('aria-describedby');
    tipFor = el;
    el.setAttribute('aria-describedby', 'esc-tip');
    // ものの上に出す（上に場所がなければ下、どちらもなければものの中）。ゲーム画面の外にははみ出さない
    const R = root.getBoundingClientRect();
    const area = (el.closest('[data-stage]') ?? root).getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const w = tipEl.offsetWidth;
    const h = tipEl.offsetHeight;
    const x = Math.max(area.left + 6, Math.min(r.left + r.width / 2 - w / 2, area.right - w - 6)) - R.left;
    let y = r.top - h - 8;
    if (y < area.top + 6) y = r.bottom + 8 + h <= area.bottom - 6 ? r.bottom + 8 : Math.max(area.top + 6, r.top + 8);
    tipEl.style.left = `${x}px`;
    tipEl.style.top = `${y - R.top}px`;
  }
  function hideTip() {
    if (tipEl) tipEl.hidden = true;
    tipFor?.removeAttribute('aria-describedby');
    tipFor = null;
  }
  const tipTarget = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('[data-thing], [data-item], [data-slot]');
  root.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = tipTarget(e);
    if (el && el !== tipFor) showTip(el);
  });
  root.addEventListener('pointerout', (e) => {
    const el = tipTarget(e);
    if (el && el === tipFor && !el.contains(e.relatedTarget as Node)) hideTip();
  });
  // キーボードで操作しているときだけ、選んだものの説明を出す（タップのあとに出たままにならないように）
  let byKey = false;
  document.addEventListener('keydown', () => (byKey = true), true);
  document.addEventListener('pointerdown', () => (byKey = false), true);
  root.addEventListener('focusin', (e) => {
    const el = tipTarget(e);
    if (el && byKey) showTip(el);
  });
  root.addEventListener('focusout', (e) => {
    if (tipTarget(e) === tipFor) hideTip();
  });

  // ---- 押したとき ----
  bg.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    const tb = el.closest<HTMLElement>('[data-turn]');
    if (tb && mode === 'room') return turn(Number(tb.dataset.turn));
    const th = el.closest<HTMLElement>('[data-thing]');
    if (th && mode === 'room') return act(th.dataset.thing!);
    const sl = el.closest<HTMLElement>('[data-slot]');
    if (sl && mode === 'build') return place(sl.dataset.slot!);
  });
  panel.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    const it = el.closest<HTMLElement>('[data-item]');
    if (it && mode === 'build') return choose(it.dataset.item!);
    if (it && mode === 'room') {
      const x = X.items[it.dataset.item!];
      return say(x.name, x.desc);
    }
    if (el.closest('[data-rotate]') && sel) {
      const ts = turnSlotFor(sel)!;
      spins[sel] = (spins[sel] ?? 0) + 1;
      // 見た目は同じ向きに回し続ける（ぐるっと戻らないように、回した回数で角度を決める）
      const r = panel.querySelector<HTMLElement>('[data-rot]');
      if (r) r.style.transform = `rotate(${(spins[sel] * 360) / ts.turn!}deg)`;
      return;
    }
    if (el.closest('[data-glow]')) {
      const v = bg.querySelector('[data-view]');
      v?.classList.remove('glow');
      void (v as HTMLElement | null)?.offsetWidth;
      v?.classList.add('glow');
    }
  });
  document.addEventListener('keydown', (e) => {
    if (mode !== 'room' || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    if ((e.target as HTMLElement).closest('input, textarea, [data-log]')) return;
    e.preventDefault();
    turn(e.key === 'ArrowLeft' ? -1 : 1);
  });

  /** room / build のステップを終えるとき */
  function leave() {
    hideTip();
    if (mode === 'none') return;
    mode = 'none';
    step = null;
    sel = null;
    finished = false;
    root.classList.remove('fp', 'big');
    draw();
  }

  /** 途中の章から始めるとき：それまでのステップを終えたことにする */
  function forward(st: any) {
    if ('set' in st) add(st.set);
    if ('room' in st) {
      for (const f of st.until) {
        add(f);
        // 拾った部品が入っていた箱なども、開いたことにする
        if (f.startsWith('got:'))
          for (const w of X.rooms[st.room]?.walls ?? []) for (const t of w.things) if (t.take === f.slice(4) && t.if) add(t.if);
      }
    }
    if ('build' in st)
      for (const id of st.build.slots) {
        const sl = X.board!.slots.find((s) => s.id === id)!;
        const placed = placedItems();
        const it = items(sl).find((x) => has(`got:${x}`) && !placed.has(x)) ?? items(sl)[0];
        add(`got:${it}`);
        add(`in:${sl.id}:${it}`);
      }
  }

  return { show, draw, sceneArt, room, build, sort, leave, forward, active: () => mode !== 'none' };
}
