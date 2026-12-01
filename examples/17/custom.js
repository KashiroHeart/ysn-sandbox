// #17 Randactions 2 の Custom Mode のデータ。盤面・編集の規則・Undo の履歴・コードの読み書きを持つ。
// main.js（画面）とテストの両方で読み込む。DOM に触れないこと。core.js の後に読み込み、公開するものは self.RandactionsCustom に載せる。
//
// カスタムステージ d = { title, cols, rows, grid, opts, start, goal, test }。grid は cols×rows のマスで、値は GOAL 以外。
// opts は MOVER のマス番号（r × cols + c）から { dir, speed } への Map。
// スタート・ゴール・テスト開始位置（印）は { c, r } か null で、grid とは別に持つ。1 マスに置けるものは 1 つだけ。
(() => {
  'use strict';

  const { COLS, ROWS, EMPTY, BLOCK, DIAMOND, GOAL, PLATFORM, MOVER, WATER, KEY, KEYHOLE, MAX_KEYS } = self.Randactions;

  const TOOLS = ['block', 'diamond', 'platform', 'mover', 'water', 'key', 'keyhole', 'start', 'goal', 'test', 'erase'];
  const TOOL_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'E']; // TOOLS と同じ順
  const MARKS = ['start', 'goal', 'test'];
  const CELL_TOOLS = { block: BLOCK, diamond: DIAMOND, platform: PLATFORM, mover: MOVER, water: WATER, key: KEY, keyhole: KEYHOLE };
  const LIMITS = { minCols: 10, maxCols: 60, minRows: 10, maxRows: 40, title: 32 };

  // ---------- 盤面 ----------
  function create(cols = COLS, rows = ROWS) {
    return { title: '', cols, rows, grid: new Uint8Array(cols * rows), opts: new Map(), start: null, goal: null, test: null };
  }

  const copyMark = (m) => (m ? { c: m.c, r: m.r } : null);
  const sameMark = (a, b) => (a ? !!b && a.c === b.c && a.r === b.r : !b);
  const markAt = (d, c, r) => MARKS.find((k) => d[k] && d[k].c === c && d[k].r === r) || null;

  function clone(d) {
    const opts = new Map();
    d.opts.forEach((o, i) => opts.set(i, { dir: o.dir, speed: o.speed }));
    return {
      title: d.title, cols: d.cols, rows: d.rows, grid: Uint8Array.from(d.grid), opts,
      start: copyMark(d.start), goal: copyMark(d.goal), test: copyMark(d.test),
    };
  }

  function same(a, b) {
    if (a.title !== b.title || a.cols !== b.cols || a.rows !== b.rows || a.opts.size !== b.opts.size) return false;
    for (const [i, o] of a.opts) {
      const p = b.opts.get(i);
      if (!p || p.dir !== o.dir || p.speed !== o.speed) return false;
    }
    if (!MARKS.every((k) => sameMark(a[k], b[k]))) return false;
    for (let i = 0; i < a.grid.length; i++) if (a.grid[i] !== b.grid[i]) return false;
    return true;
  }

  // ---------- 編集の規則 ----------
  // 道具 tool をマス (c, r) に使う。中身が変わったら true
  //   block / diamond / platform / mover / water / key / keyhole: マスを塗る。印のあるマスは飛ばす（ドラッグ中にうっかり消さないように）
  //     mover は { dir: 0, speed: 0 } の設定を持つ。MOVER を別の値で上書き・消したら設定も消える。鍵は MAX_KEYS 個まで
  //   erase: マスを空け、印があれば消す
  //   start / goal / test: 印をそのマスへ移す。そのマスの四角・菱型と、ほかの印は消える
  function apply(d, tool, c, r) {
    if (c < 0 || c >= d.cols || r < 0 || r >= d.rows) return false;
    const i = r * d.cols + c;
    const here = markAt(d, c, r);
    if (tool in CELL_TOOLS) {
      const v = CELL_TOOLS[tool];
      if (here || d.grid[i] === v) return false;
      if (v === KEY && d.grid.reduce((n, g) => n + (g === KEY), 0) >= MAX_KEYS) return false;
      d.grid[i] = v;
      if (v === MOVER) d.opts.set(i, { dir: 0, speed: 0 });
      else d.opts.delete(i);
      return true;
    }
    if (tool === 'erase') {
      if (!here && d.grid[i] === EMPTY) return false;
      if (here) d[here] = null;
      d.grid[i] = EMPTY;
      d.opts.delete(i);
      return true;
    }
    if (!MARKS.includes(tool)) return false;
    if (here === tool) return false;
    if (here) d[here] = null;
    d.grid[i] = EMPTY;
    d.opts.delete(i);
    d[tool] = { c, r };
    return true;
  }

  // MOVER のマスの設定。dir は 0 Left・1 Right、speed は 0 Low・1 Middle・2 High
  function optionAt(d, c, r) {
    const o = d.opts.get(r * d.cols + c);
    return o ? { dir: o.dir, speed: o.speed } : null;
  }

  // 設定を変える。変わったら true
  function setOption(d, c, r, opt) {
    const o = d.opts.get(r * d.cols + c);
    if (!o || (o.dir === opt.dir && o.speed === opt.speed)) return false;
    d.opts.set(r * d.cols + c, { dir: opt.dir, speed: opt.speed });
    return true;
  }

  // タイトルは 32 文字（コードポイント）以下で、制御文字を含まない文字列
  function validTitle(t) {
    return typeof t === 'string' && [...t].length <= LIMITS.title && !/\p{Cc}/u.test(t);
  }

  function validSize(cols, rows) {
    return Number.isInteger(cols) && Number.isInteger(rows)
      && cols >= LIMITS.minCols && cols <= LIMITS.maxCols && rows >= LIMITS.minRows && rows <= LIMITS.maxRows;
  }

  // 左下を基準に大きさを変える。旧 (c, r) は新 (c, r + rows − d.rows)。はみ出したマス・設定・印は消える。変わったら true
  function resize(d, cols, rows) {
    if (!validSize(cols, rows) || (cols === d.cols && rows === d.rows)) return false;
    const grid = new Uint8Array(cols * rows);
    const opts = new Map();
    const dr = rows - d.rows;
    const inside = (c, r) => c < cols && r + dr >= 0;
    for (let r = 0; r < d.rows; r++) {
      for (let c = 0; c < d.cols; c++) {
        if (!inside(c, r)) continue;
        const v = d.grid[r * d.cols + c];
        grid[(r + dr) * cols + c] = v;
        const o = d.opts.get(r * d.cols + c);
        if (o) opts.set((r + dr) * cols + c, o);
      }
    }
    MARKS.forEach((k) => { d[k] = d[k] && inside(d[k].c, d[k].r) ? { c: d[k].c, r: d[k].r + dr } : null; });
    d.cols = cols;
    d.rows = rows;
    d.grid = grid;
    d.opts = opts;
    return true;
  }

  // 盤面・設定・印をすべて消す（タイトルと大きさは残す）。中身が変わったら true
  function clearAll(d) {
    const empty = create(d.cols, d.rows);
    empty.title = d.title;
    if (same(d, empty)) return false;
    d.grid.fill(EMPTY);
    d.opts.clear();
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
      setOption(c, r, opt) {
        const alone = !before;
        if (alone) ed.begin();
        const changed = setOption(ed.data, c, r, opt);
        if (changed) ed.version++;
        if (alone) ed.end();
        return changed;
      },
      // タイトルと大きさを 1 手でまとめて変える。変わったら true
      configure({ title, cols, rows }) {
        if (!validTitle(title) || !validSize(cols, rows)) return false;
        if (before) ed.end();
        const snap = clone(ed.data);
        ed.data.title = title;
        resize(ed.data, cols, rows);
        if (same(snap, ed.data)) return false;
        history.push(snap);
        if (history.length > limit) history.shift();
        ed.version++;
        return true;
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
    const movers = [];
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] !== MOVER) continue;
      const o = d.opts.get(i) || { dir: 0, speed: 0 };
      movers.push({ c: i % d.cols, r: Math.floor(i / d.cols), dir: o.dir ? 1 : -1, speed: [1, 2, 4][o.speed] });
      grid[i] = EMPTY;
    }
    if (d.goal) grid[d.goal.r * d.cols + d.goal.c] = GOAL;
    return { cols: d.cols, rows: d.rows, grid, start: copyMark(start), goal: copyMark(d.goal), movers, mode: 'custom' };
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
  // RA1.（#16 の形式。読み込みだけ残す）: 接頭辞 RA1. に、パディングなしの base64url で 144 バイトを続けた 196 文字。
  //   バイト 0〜137: マス（行優先）を 2 ビットずつ。マス i はバイト i >> 2 のビット (i & 3) × 2 から。0 空き・1 四角・2 菱型
  //   バイト 138〜143: スタート・ゴール・テスト開始位置の（列, 行）。置いていなければ (255, 255)
  const PREFIX_1 = 'RA1.';
  const CELL_BYTES = Math.ceil((COLS * ROWS) / 4);
  const CODE_BYTES = CELL_BYTES + MARKS.length * 2;
  const CODE_LENGTH = PREFIX_1.length + (CODE_BYTES / 3) * 4;
  const NONE = 255;

  // 空白を取り除いた RA1. のコードを読む。読めなければ null
  function decodeRA1(code) {
    if (code.length !== CODE_LENGTH || !code.startsWith(PREFIX_1)) return null;
    const body = code.slice(PREFIX_1.length);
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


  // RA2.: 'RA2.' + base64url(deflate-raw(UTF-8(JSON))) でパディングなし。JSON は payloadOf の形（設計書 8 章）
  //   { title, w, h, rows, start, goal, test }。rows は h 個の配列で各行は w 個のマス。マスは数値、MOVER だけ [5, dir, speed]。印は [c, r] か null
  const PREFIX_2 = 'RA2.';
  const markOf = (m) => (m ? [m.c, m.r] : null);

  function payloadOf(d) {
    const rows = [];
    for (let r = 0; r < d.rows; r++) {
      const row = [];
      for (let c = 0; c < d.cols; c++) {
        const i = r * d.cols + c;
        const o = d.grid[i] === MOVER ? d.opts.get(i) || { dir: 0, speed: 0 } : null;
        row.push(o ? [MOVER, o.dir, o.speed] : d.grid[i]);
      }
      rows.push(row);
    }
    return { title: d.title, w: d.cols, h: d.rows, rows, start: markOf(d.start), goal: markOf(d.goal), test: markOf(d.test) };
  }

  const isMark = (m) => Array.isArray(m) && m.length === 2 && Number.isInteger(m[0]) && Number.isInteger(m[1]);

  // payloadOf の逆。読めなければ null
  function fromPayload(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
    const { title, w, h, rows, start, goal, test } = p;
    if (!validTitle(title) || !validSize(w, h) || !Array.isArray(rows) || rows.length !== h) return null;
    const d = create(w, h);
    d.title = title;
    let keys = 0;
    for (let r = 0; r < h; r++) {
      if (!Array.isArray(rows[r]) || rows[r].length !== w) return null;
      for (let c = 0; c < w; c++) {
        const v = rows[r][c];
        const i = r * w + c;
        if (Array.isArray(v)) {
          if (v.length !== 3 || v[0] !== MOVER || (v[1] !== 0 && v[1] !== 1) || ![0, 1, 2].includes(v[2])) return null;
          d.grid[i] = MOVER;
          d.opts.set(i, { dir: v[1], speed: v[2] });
        } else {
          if (!Number.isInteger(v) || v < EMPTY || v > KEYHOLE || v === GOAL || v === MOVER) return null;
          if (v === KEY && ++keys > MAX_KEYS) return null;
          d.grid[i] = v;
        }
      }
    }
    for (const [k, m] of [['start', start], ['goal', goal], ['test', test]]) {
      if (m === null) continue;
      if (!isMark(m) || m[0] < 0 || m[0] >= w || m[1] < 0 || m[1] >= h) return null;
      if (markAt(d, m[0], m[1]) || d.grid[m[1] * w + m[0]] !== EMPTY) return null; // 印どうしの重なり・印の下が空きでない
      d[k] = { c: m[0], r: m[1] };
    }
    return d;
  }

  // deflate-raw の圧縮と展開（ブラウザと Node 22 の両方で動く）
  const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

  async function encode(d) {
    const json = new TextEncoder().encode(JSON.stringify(payloadOf(d)));
    const packed = await pipe(json, new CompressionStream('deflate-raw'));
    let bin = '';
    packed.forEach((b) => { bin += String.fromCharCode(b); });
    return PREFIX_2 + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // 空白と改行は取り除いてから読む。RA2. と RA1. を読める。読めなければ null（例外は投げない）
  async function decode(text) {
    try {
      if (typeof text !== 'string') return null;
      const code = text.replace(/\s+/g, '');
      if (code.startsWith(PREFIX_1)) return decodeRA1(code);
      if (!code.startsWith(PREFIX_2)) return null;
      const body = code.slice(PREFIX_2.length);
      if (!/^[A-Za-z0-9_-]+$/.test(body)) return null;
      const bytes = Uint8Array.from(atob(body.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0));
      const json = await pipe(bytes, new DecompressionStream('deflate-raw'));
      return fromPayload(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(json)));
    } catch {
      return null;
    }
  }

  self.RandactionsCustom = {
    TOOLS, TOOL_KEYS, LIMITS, create, clone, same, apply, optionAt, setOption, validTitle, validSize, resize, clearAll, cellsBetween, createEditor, toStage, canPlay, canTest, checkLabel,
    encode, decode, payloadOf, fromPayload,
  };
})();
