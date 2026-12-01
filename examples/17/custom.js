// #17 Randactions 2 の Custom Mode のデータ。盤面・編集の規則・Undo の履歴・コードの読み書きを持つ。
// main.js（画面）とテストの両方で読み込む。DOM に触れないこと。core.js の後に読み込み、公開するものは self.RandactionsCustom に載せる。
//
// カスタムステージ d = { grid, start, goal, test }。grid は 25×22 のマスで、値は空き・四角・菱型だけ。
// スタート・ゴール・テスト開始位置（印）は { c, r } か null で、grid とは別に持つ。1 マスに置けるものは 1 つだけ。
(() => {
  'use strict';

  const { COLS, ROWS, EMPTY, BLOCK, DIAMOND, GOAL } = self.Randactions;

  const TOOLS = ['block', 'diamond', 'start', 'goal', 'test', 'erase']; // 数字キー 1〜6 の順
  const MARKS = ['start', 'goal', 'test'];

  // ---------- 盤面 ----------
  function create() {
    return { grid: new Uint8Array(COLS * ROWS), start: null, goal: null, test: null };
  }

  const copyMark = (m) => (m ? { c: m.c, r: m.r } : null);
  const sameMark = (a, b) => (a ? !!b && a.c === b.c && a.r === b.r : !b);
  const markAt = (d, c, r) => MARKS.find((k) => d[k] && d[k].c === c && d[k].r === r) || null;

  function clone(d) {
    return { grid: Uint8Array.from(d.grid), start: copyMark(d.start), goal: copyMark(d.goal), test: copyMark(d.test) };
  }

  function same(a, b) {
    if (!MARKS.every((k) => sameMark(a[k], b[k]))) return false;
    for (let i = 0; i < a.grid.length; i++) if (a.grid[i] !== b.grid[i]) return false;
    return true;
  }

  // ---------- 編集の規則 ----------
  // 道具 tool をマス (c, r) に使う。中身が変わったら true
  //   block / diamond: マスを塗る。印のあるマスは飛ばす（ドラッグ中にうっかり消さないように）
  //   erase: マスを空け、印があれば消す
  //   start / goal / test: 印をそのマスへ移す。そのマスの四角・菱型と、ほかの印は消える
  function apply(d, tool, c, r) {
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false;
    const i = r * COLS + c;
    const here = markAt(d, c, r);
    if (tool === 'block' || tool === 'diamond') {
      const v = tool === 'block' ? BLOCK : DIAMOND;
      if (here || d.grid[i] === v) return false;
      d.grid[i] = v;
      return true;
    }
    if (tool === 'erase') {
      if (!here && d.grid[i] === EMPTY) return false;
      if (here) d[here] = null;
      d.grid[i] = EMPTY;
      return true;
    }
    if (!MARKS.includes(tool)) return false;
    if (here === tool) return false;
    if (here) d[here] = null;
    d.grid[i] = EMPTY;
    d[tool] = { c, r };
    return true;
  }

  // 盤面と印をすべて消す。中身が変わったら true
  function clearAll(d) {
    const empty = create();
    if (same(d, empty)) return false;
    d.grid.fill(EMPTY);
    MARKS.forEach((k) => { d[k] = null; });
    return true;
  }

  // (c0, r0) から (c1, r1) までの、両端を含み 8 方向に隣どうしでつながるマス（Bresenham）。
  // ドラッグでマウスを速く動かしたとき、途中のマスを飛ばさないために使う
  function cellsBetween(c0, r0, c1, r1) {
    const out = [];
    const dc = Math.abs(c1 - c0);
    const dr = Math.abs(r1 - r0);
    const sc = c0 < c1 ? 1 : -1;
    const sr = r0 < r1 ? 1 : -1;
    let err = dc - dr;
    let c = c0;
    let r = r0;
    for (;;) {
      out.push([c, r]);
      if (c === c1 && r === r1) return out;
      const e2 = 2 * err;
      if (e2 > -dr) { err -= dr; c += sc; }
      if (e2 < dc) { err += dc; r += sr; }
    }
  }

  // ---------- 編集の履歴 ----------
  // ロード中のステージ（data）と Undo の履歴を持つ。ボタンを押してから離すまでの 1 回の操作（begin〜end）を 1 手とし、
  // 何も変わらなかった操作は数えない。version は data の中身が変わるたびに増える（Check の結果が古いかの判定に使う）
  function createEditor(d = create(), limit = 200) {
    const history = []; // 1 手前ごとの data の写し
    let before = null;  // 操作中なら、始めたときの写し
    const ed = {
      data: d,
      version: 0,
      begin() {
        if (before) ed.end();
        before = clone(ed.data);
      },
      paint(tool, c, r) {
        const alone = !before;
        if (alone) ed.begin();
        const changed = apply(ed.data, tool, c, r);
        if (changed) ed.version++;
        if (alone) ed.end();
        return changed;
      },
      end() {
        const snap = before;
        before = null;
        if (!snap || same(snap, ed.data)) return false;
        history.push(snap);
        if (history.length > limit) history.shift();
        return true;
      },
      undo() {
        if (before) ed.end();
        if (!history.length) return false;
        ed.data = history.pop();
        ed.version++;
        return true;
      },
      clear() {
        if (before) ed.end();
        const snap = clone(ed.data);
        if (!clearAll(ed.data)) return false;
        history.push(snap);
        if (history.length > limit) history.shift();
        ed.version++;
        return true;
      },
      replace(next) {
        before = null;
        history.length = 0;
        ed.data = next;
        ed.version++;
      },
    };
    return ed;
  }

  // ---------- 遊ぶ ----------
  // core.js の step・solve・resetPlayer にそのまま渡せるステージ。grid は写しで、ゴールのマスを GOAL にする。
  // useTest ならテスト開始位置から（無ければスタートから）始める。始める位置が無ければ null
  function toStage(d, useTest = false) {
    const start = (useTest && d.test) || d.start;
    if (!start) return null;
    const grid = Uint8Array.from(d.grid);
    if (d.goal) grid[d.goal.r * COLS + d.goal.c] = GOAL;
    return { cols: COLS, rows: ROWS, grid, start: copyMark(start), goal: copyMark(d.goal), mode: 'custom' };
  }

  const canPlay = (d) => !!(d.start && d.goal);
  const canTest = (d) => !!(d.start || d.test);

  // 到達判定（core.js の solve）の結果の文言。solve は位置をまとめて探すので、道を見落とすことがある。
  // そのため「クリアできない」とは言い切らない
  function checkLabel(presses) {
    if (presses === null) return 'Too complex to check';
    if (presses === Infinity) return 'No route found';
    return `Clearable · ${presses} ${presses === 1 ? 'jump' : 'jumps'} min`;
  }

  // ---------- コード ----------
  // 接頭辞 RA1. に、パディングなしの base64url で 144 バイトを続けた 196 文字。
  //   バイト 0〜137: マス（行優先）を 2 ビットずつ。マス i はバイト i >> 2 のビット (i & 3) × 2 から。0 空き・1 四角・2 菱型
  //   バイト 138〜143: スタート・ゴール・テスト開始位置の（列, 行）。置いていなければ (255, 255)
  // 形式を変えるときは接頭辞を RA2. などにして見分ける
  const PREFIX = 'RA1.';
  const CELL_BYTES = Math.ceil((COLS * ROWS) / 4);
  const CODE_BYTES = CELL_BYTES + MARKS.length * 2;
  const CODE_LENGTH = PREFIX.length + (CODE_BYTES / 3) * 4;
  const NONE = 255;

  function encode(d) {
    const bytes = new Uint8Array(CODE_BYTES);
    for (let i = 0; i < d.grid.length; i++) bytes[i >> 2] |= d.grid[i] << ((i & 3) * 2);
    MARKS.forEach((k, n) => {
      bytes[CELL_BYTES + n * 2] = d[k] ? d[k].c : NONE;
      bytes[CELL_BYTES + n * 2 + 1] = d[k] ? d[k].r : NONE;
    });
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return PREFIX + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // 空白と改行は取り除いてから読む。読めなければ null
  function decode(text) {
    if (typeof text !== 'string') return null;
    const code = text.replace(/\s+/g, '');
    if (code.length !== CODE_LENGTH || !code.startsWith(PREFIX)) return null;
    const body = code.slice(PREFIX.length);
    if (!/^[A-Za-z0-9_-]+$/.test(body)) return null;
    const bin = atob(body.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    const d = create();
    for (let i = 0; i < CELL_BYTES * 4; i++) {
      const v = (bytes[i >> 2] >> ((i & 3) * 2)) & 3;
      if (i >= d.grid.length) {
        if (v !== 0) return null; // 最後のバイトの使わないビット
      } else if (v > DIAMOND) {
        return null;
      } else {
        d.grid[i] = v;
      }
    }
    for (let n = 0; n < MARKS.length; n++) {
      const c = bytes[CELL_BYTES + n * 2];
      const r = bytes[CELL_BYTES + n * 2 + 1];
      if (c === NONE && r === NONE) continue;
      if (c >= COLS || r >= ROWS) return null;
      if (markAt(d, c, r) || d.grid[r * COLS + c] !== EMPTY) return null; // 印どうしの重なり・印の下の四角や菱型
      d[MARKS[n]] = { c, r };
    }
    return d;
  }

  self.RandactionsCustom = {
    TOOLS, create, clone, same, apply, clearAll, cellsBetween, createEditor, toStage, canPlay, canTest, checkLabel,
    encode, decode,
  };
})();
