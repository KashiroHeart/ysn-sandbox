# #16 Randactions Custom Mode 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 自由にステージを作り、編集画面から直接試せる Custom Mode を #16 Randactions に足す。

**Architecture:** 盤面のデータ・編集の規則・Undo の履歴・コードの読み書きは、DOM に触れない新しいファイル `examples/16/custom.js`（`self.RandactionsCustom`）にまとめ、Node でテストする。画面（メニュー・Show code・Load code・編集画面・Test play）は今の main.js の `data-screen` の切り替えに足す。Test play は今のゲームの進行と描画をそのまま使う。Check の到達判定は worker.js に新しい種類のメッセージとして足し、専用の Worker で行う。

**Tech Stack:** 素の JavaScript（ビルドなし）、Canvas、Web Worker、localStorage。テストは Node 22 の `node --test`。

**Spec:** [`../specs/2026-11-29-randactions-custom-design.md`](../specs/2026-11-29-randactions-custom-design.md)（以下「設計書」）

## Global Constraints

- 実装は、ユーザーが実行の方法を選んでから始める。ブランチは `claude/elegant-hopper-fhe7cv`。
- AGENTS.md に従う。ビルド工程・バンドラ・トランスパイラ・パッケージマネージャー（`package.json` を含む）は入れない。ファイルは `examples/16/` に置き、ルート相対で読み込む。
- `examples/16/core.js` は変えない。`tests/16/regression.test.js`（Easy / Hard の基準値）がそのまま通ること。
- 画面内の文言は英語で、設計書に「」や `` ` `` で書いた文言をそのまま使う。
- 盤面は 25×22（`R.COLS`・`R.ROWS`）。マスの値は core.js の `EMPTY`・`BLOCK`・`DIAMOND`・`GOAL` を使う。
- 道具は `'block'`・`'diamond'`・`'start'`・`'goal'`・`'test'`・`'erase'` の 6 つで、この順に数字キーの 1〜6。
- コードの形式は設計書 6 章のとおり（接頭辞 `RA1.`、base64url 192 文字、計 196 文字）。
- localStorage のキーは `randactions-custom`。読み書きはすべて try/catch で包む。
- Undo の履歴は 200 手まで。Test play のミス・クリアの表示は 1000 ms。
- テストは `tests/16/` に置き、Node 22 の組み込み（`node:test`・`node:assert/strict`）だけを使う。全体は `node --test tests/16/*.test.js` で走る（Extreme のテストがあるので 5 分ほどかかる。タイムアウトを 10 分にするか、バックグラウンドで走らせる）。タスクの途中では、そのタスクのテストファイルだけを走らせてよい。
- コメントは日本語で、今の core.js・main.js の書き方（短い平叙文、`// ---------- 見出し ----------`）に合わせる。識別子は英語にする。
- 画面の確認は、AGENTS.md の「ローカル確認」の手順で nginx を立てて行う。nginx が無ければ、リポジトリの直下で `python3 -m http.server 8016` を使ってよい（この機能が使う URL は `/examples/16/` と拡張子付きのファイルだけなので）。確認用の Playwright のスクリプトはスクラッチパッドに置き、リポジトリには入れない。
- コミットメッセージは `#16 Randactions: <内容>` の形にし、末尾にそのセッションで指示された帰属行（`Co-Authored-By:`・`Claude-Session:`）を付ける。

## Review Focus

1. 生成待ち（「Generating…」）の間に Custom Mode に入る → 待っていたステージが届いて、勝手にプレイが始まる。期待: 生成待ちの間は Custom Mode を押せない。→ Task 5 の確認 8。
2. よそから貼ったコードに改行や前後の空白が入る、または途中で切れている → 期待: 空白と改行は無視して読める。切れていれば「This code can't be read.」を出す。→ Task 3 のテスト。
3. マウスを速く動かして塗る、キャンバスの外（下のバーの上やウィンドウの外）でボタンを離す → 期待: 途中のマスも塗られ、離した時点で 1 手として終わる。→ Task 1 の `cellsBetween` のテストと Task 6 の確認 3・4。
4. Test play のミスから戻った瞬間に A や D を押しっぱなしにしている → 期待: 表示位置が動かない。→ Task 7 の確認 5。
5. Check の判定中に盤面を変える → 期待: 古い盤面の結果は表示されない。→ Task 2 の `version` のテストと Task 6 の確認 8。

## ファイル構成

| ファイル | 役割 |
|---|---|
| `examples/16/custom.js`（新規） | カスタムステージのデータ・編集の規則・Undo の履歴・コードの読み書き・Check の結果の文言。DOM に触れない。`self.RandactionsCustom` に載せる |
| `examples/16/worker.js`（変更） | `{ check, stage }` を受けて到達判定の結果を返す |
| `examples/16/index.html`（変更） | Custom Mode ボタン、メニュー・Show code・Load code・編集画面の要素、custom.js の読み込み、冒頭の説明コメント |
| `examples/16/main.css`（変更） | 新しい画面と、枠線だけのボタン・ポップオーバー |
| `examples/16/main.js`（変更） | 画面の切り替え・保存・編集画面の入力と描画・Test play |
| `tests/16/helpers.js`（変更） | custom.js も読み込み、`C` として渡す |
| `tests/16/custom.test.js`（新規） | 編集の規則と履歴 |
| `tests/16/code.test.js`（新規） | コードの読み書き |
| `tests/16/worker.test.js`（新規） | worker.js のメッセージ |

---

### Task 1: 編集の規則（custom.js）

**Files:**
- Create: `examples/16/custom.js`, `tests/16/custom.test.js`
- Modify: `tests/16/helpers.js`（読み込みと export）

**Interfaces:**
- Consumes: `self.Randactions`（core.js）の `COLS`・`ROWS`・`EMPTY`・`BLOCK`・`DIAMOND`・`GOAL`。custom.js は core.js の後に読み込む。
- Produces（`self.RandactionsCustom`。以下 `C`）:
  - 型 `Custom` = `{ grid: Uint8Array(COLS × ROWS)（EMPTY・BLOCK・DIAMOND だけ）, start, goal, test }`。印はどれも `{ c, r } | null`。
  - `C.TOOLS = ['block', 'diamond', 'start', 'goal', 'test', 'erase']`
  - `C.create() → Custom`（空の盤面、印はすべて null）
  - `C.clone(d) → Custom`、`C.same(a, b) → boolean`（盤面と 3 つの印が等しいか）
  - `C.apply(d, tool, c, r) → boolean` — 設計書 4.6 の「置くきまり」どおりに d を変える。変わったら true。範囲外は何もせず false。
  - `C.clearAll(d) → boolean` — 盤面と印をすべて消す。変わったら true。
  - `C.cellsBetween(c0, r0, c1, r1) → Array<[c, r]>` — 両端を含み、隣どうし（斜めを含む 8 方向）でつながるマスの列（Bresenham）。
  - `C.toStage(d, useTest = false) → Stage | null` — core.js の `step`・`solve`・`resetPlayer` にそのまま渡せる `{ grid, start, goal, mode: 'custom' }`。`grid` は d.grid の写しで、ゴールのマスを `GOAL` にする。`start` は `useTest && d.test` ならテスト開始位置、そうでなければ `d.start`。どちらも無ければ null。`goal` は `d.goal`（null のこともある）。
  - `C.canPlay(d) → boolean`（スタートとゴールがある）、`C.canTest(d) → boolean`（スタートかテスト開始位置がある）
  - `C.checkLabel(presses: number | null) → string` — 設計書 4.7 の文言。数（有限）なら「Clearable · N jumps min」（N = 1 は「jump」）、`Infinity` なら「No route found」、`null` なら「Too complex to check」。`·` は U+00B7。
- Produces（`helpers.js`）: `C`（`require('../../examples/16/custom.js')` の後の `self.RandactionsCustom`）を export に足す。

- [ ] **Step 1: helpers.js で custom.js を読み込み、`C` を export に足す**

core.js の `require` の直後に `require('../../examples/16/custom.js')` を足し、`const C = self.RandactionsCustom;` を `module.exports` に加える。

- [ ] **Step 2: 失敗するテストを書く（`tests/16/custom.test.js`）**

```js
const { R, C } = require('./helpers.js');
const at = (d, c, r) => d.grid[r * R.COLS + c];
const floor = (d, r) => { for (let c = 0; c < R.COLS; c++) C.apply(d, 'block', c, r); };

test('create は空の盤面と、置いていない 3 つの印を作る', () => {
  const d = C.create();
  assert.equal(d.grid.length, R.COLS * R.ROWS);
  assert.ok(d.grid.every((v) => v === R.EMPTY));
  assert.deepEqual([d.start, d.goal, d.test], [null, null, null]);
});

test('Block・Diamond はマスを塗り、変わらなければ false を返す', () => {
  const d = C.create();
  assert.equal(C.apply(d, 'block', 3, 4), true);
  assert.equal(at(d, 3, 4), R.BLOCK);
  assert.equal(C.apply(d, 'block', 3, 4), false);
  assert.equal(C.apply(d, 'diamond', 3, 4), true);
  assert.equal(at(d, 3, 4), R.DIAMOND);
});

test('Block・Diamond は印のあるマスを飛ばす', () => {
  const d = C.create();
  C.apply(d, 'start', 2, 2);
  C.apply(d, 'goal', 5, 2);
  C.apply(d, 'test', 8, 2);
  for (const [c, r] of [[2, 2], [5, 2], [8, 2]]) {
    assert.equal(C.apply(d, 'block', c, r), false);
    assert.equal(C.apply(d, 'diamond', c, r), false);
    assert.equal(at(d, c, r), R.EMPTY);
  }
  assert.deepEqual([d.start, d.goal, d.test], [{ c: 2, r: 2 }, { c: 5, r: 2 }, { c: 8, r: 2 }]);
});

test('印は 1 つまでで、置き直すと前の位置から消え、置いたマスの四角・菱型を消す', () => {
  const d = C.create();
  C.apply(d, 'block', 6, 6);
  C.apply(d, 'diamond', 7, 7);
  C.apply(d, 'start', 1, 1);
  assert.equal(C.apply(d, 'start', 6, 6), true);
  assert.deepEqual(d.start, { c: 6, r: 6 });
  assert.equal(at(d, 6, 6), R.EMPTY);
  assert.equal(C.apply(d, 'start', 6, 6), false);
  C.apply(d, 'goal', 7, 7);
  assert.equal(at(d, 7, 7), R.EMPTY);
});

test('印をほかの印のマスに置くと、元の印が消える', () => {
  const d = C.create();
  C.apply(d, 'goal', 4, 4);
  C.apply(d, 'start', 4, 4);
  assert.deepEqual(d.start, { c: 4, r: 4 });
  assert.equal(d.goal, null);
});

test('Eraser はマスと印を消す', () => {
  const d = C.create();
  C.apply(d, 'block', 1, 1);
  C.apply(d, 'test', 2, 1);
  assert.equal(C.apply(d, 'erase', 1, 1), true);
  assert.equal(C.apply(d, 'erase', 2, 1), true);
  assert.equal(C.apply(d, 'erase', 2, 1), false);
  assert.ok(C.same(d, C.create()));
});

test('範囲外は何もしない', () => {
  const d = C.create();
  for (const [c, r] of [[-1, 0], [R.COLS, 0], [0, -1], [0, R.ROWS]]) {
    for (const tool of C.TOOLS) assert.equal(C.apply(d, tool, c, r), false);
  }
  assert.ok(C.same(d, C.create()));
});

test('clearAll は盤面と印を消し、空なら false', () => {
  const d = C.create();
  floor(d, 20);
  C.apply(d, 'start', 2, 19);
  assert.equal(C.clearAll(d), true);
  assert.ok(C.same(d, C.create()));
  assert.equal(C.clearAll(d), false);
});

test('cellsBetween は両端を含み、隣どうし（斜めも可）でつながる', () => {
  const cells = C.cellsBetween(0, 0, 7, 3);
  assert.equal(cells.length, 8);
  assert.deepEqual(cells[0], [0, 0]);
  assert.deepEqual(cells.at(-1), [7, 3]);
  for (let i = 1; i < cells.length; i++) {
    assert.ok(Math.abs(cells[i][0] - cells[i - 1][0]) <= 1 && Math.abs(cells[i][1] - cells[i - 1][1]) <= 1);
  }
  assert.deepEqual(C.cellsBetween(5, 9, 5, 6), [[5, 9], [5, 8], [5, 7], [5, 6]]);
  assert.deepEqual(C.cellsBetween(2, 2, 2, 2), [[2, 2]]);
});

test('toStage はゴールのマスを GOAL にした盤面の写しを作る', () => {
  const d = C.create();
  floor(d, 20);
  C.apply(d, 'start', 2, 19);
  C.apply(d, 'goal', 20, 19);
  C.apply(d, 'test', 10, 19);
  const s = C.toStage(d);
  assert.notEqual(s.grid, d.grid);
  assert.equal(s.grid[19 * R.COLS + 20], R.GOAL);
  assert.equal(at(d, 20, 19), R.EMPTY);
  assert.deepEqual([s.start, s.goal, s.mode], [{ c: 2, r: 19 }, { c: 20, r: 19 }, 'custom']);
  assert.deepEqual(C.toStage(d, true).start, { c: 10, r: 19 });
  d.test = null;
  assert.deepEqual(C.toStage(d, true).start, { c: 2, r: 19 });
  d.start = null;
  assert.equal(C.toStage(d), null);
  assert.equal(C.toStage(d, true), null);
  C.apply(d, 'test', 10, 19);
  assert.deepEqual(C.toStage(d, true).start, { c: 10, r: 19 });
  assert.equal(C.toStage(d), null);
});

test('toStage の結果は solve でそのまま調べられる', () => {
  const d = C.create();
  floor(d, 20);
  C.apply(d, 'start', 2, 19);
  C.apply(d, 'goal', 20, 19);
  assert.equal(R.solve(C.toStage(d)), 0);
});

test('canPlay はスタートとゴール、canTest はスタートかテスト開始位置', () => {
  const d = C.create();
  assert.deepEqual([C.canPlay(d), C.canTest(d)], [false, false]);
  C.apply(d, 'test', 1, 1);
  assert.deepEqual([C.canPlay(d), C.canTest(d)], [false, true]);
  C.apply(d, 'start', 2, 1);
  assert.deepEqual([C.canPlay(d), C.canTest(d)], [false, true]);
  C.apply(d, 'goal', 3, 1);
  assert.deepEqual([C.canPlay(d), C.canTest(d)], [true, true]);
});

test('checkLabel は判定の結果を文言にする', () => {
  assert.equal(C.checkLabel(0), 'Clearable · 0 jumps min');
  assert.equal(C.checkLabel(1), 'Clearable · 1 jump min');
  assert.equal(C.checkLabel(7), 'Clearable · 7 jumps min');
  assert.equal(C.checkLabel(Infinity), 'No route found');
  assert.equal(C.checkLabel(null), 'Too complex to check');
});
```

（ファイルの先頭は既存のテストと同じく `'use strict';`・`node:test`・`node:assert/strict` の読み込み。以降のタスクのテストも同じ。）

- [ ] **Step 3: 走らせて失敗することを確かめる**

Run: `node --test tests/16/custom.test.js`
Expected: FAIL（`Cannot find module '../../examples/16/custom.js'`）

- [ ] **Step 4: `examples/16/custom.js` を書く**

core.js と同じ IIFE（`'use strict'`）で、冒頭のコメントに役割（DOM に触れない、main.js とテストが読み込む）を書く。上の Interfaces の関数を `self.RandactionsCustom` に載せる。印のある・なしは `MARKS = ['start', 'goal', 'test']` で回す。

- [ ] **Step 5: 走らせて通ることを確かめる**

Run: `node --test tests/16/custom.test.js tests/16/regression.test.js`
Expected: `# fail 0`

- [ ] **Step 6: Commit** — `#16 Randactions: カスタムステージの編集の規則を追加`

---

### Task 2: 編集の履歴（createEditor）

**Files:**
- Modify: `examples/16/custom.js`
- Test: `tests/16/custom.test.js`（末尾に足す）

**Interfaces:**
- Consumes: Task 1 の `create`・`clone`・`same`・`apply`・`clearAll`。
- Produces:
  - `C.createEditor(d = C.create(), limit = 200) → Editor`。d は写さずにそのまま `data` にする。
  - `Editor.data: Custom` — ロード中のステージそのもの。
  - `Editor.version: number` — `data` の中身が変わるたびに 1 増える（paint で変わったとき・undo・clear・replace）。Check の結果が古いかどうかの判定に使う。
  - `Editor.begin()` — 1 回の操作を始める（今の `data` を控える）。操作の途中なら、先にそれを終える。
  - `Editor.paint(tool, c, r) → boolean` — `C.apply` と同じ。begin〜end の外で呼んだら、その 1 回で 1 手にする。
  - `Editor.end() → boolean` — 操作を終える。控えと中身が違えば履歴に積んで true。
  - `Editor.undo() → boolean` — 操作の途中なら先に終えてから、1 手戻す。戻せなければ false。
  - `Editor.clear() → boolean` — `C.clearAll` を 1 手として行う。
  - `Editor.replace(d)` — `data` を d にし、履歴を消す。
  - 履歴は `limit` 手を超えたら古いものから捨てる。

- [ ] **Step 1: 失敗するテストを書く**

```js
const cell = (e, c, r) => e.data.grid[r * R.COLS + c];

test('begin〜end の 1 回の操作を 1 手として戻す', () => {
  const e = C.createEditor();
  e.begin(); e.paint('block', 1, 1); e.paint('block', 2, 1);
  assert.equal(e.end(), true);
  e.begin(); e.paint('diamond', 5, 5); e.end();
  assert.equal(e.undo(), true);
  assert.equal(cell(e, 5, 5), R.EMPTY);
  assert.equal(cell(e, 2, 1), R.BLOCK);
  assert.equal(e.undo(), true);
  assert.ok(C.same(e.data, C.create()));
  assert.equal(e.undo(), false);
});

test('何も変わらなかった操作は数えない', () => {
  const e = C.createEditor();
  e.paint('block', 1, 1);
  e.begin(); e.paint('block', 1, 1);
  assert.equal(e.end(), false);
  assert.equal(e.undo(), true);
  assert.equal(e.undo(), false);
});

test('begin の外の paint は 1 回で 1 手', () => {
  const e = C.createEditor();
  e.paint('block', 1, 1);
  e.paint('block', 2, 1);
  e.undo();
  assert.equal(cell(e, 1, 1), R.BLOCK);
  assert.equal(cell(e, 2, 1), R.EMPTY);
});

test('clear は 1 手で、Undo で戻る', () => {
  const e = C.createEditor();
  e.paint('block', 1, 1);
  e.paint('start', 3, 3);
  const before = C.clone(e.data);
  assert.equal(e.clear(), true);
  assert.ok(C.same(e.data, C.create()));
  assert.equal(e.clear(), false);
  e.undo();
  assert.ok(C.same(e.data, before));
});

test('履歴は limit 手まで', () => {
  const e = C.createEditor(C.create(), 3);
  for (let c = 0; c < 5; c++) e.paint('block', c, 0);
  let n = 0;
  while (e.undo()) n++;
  assert.equal(n, 3);
  assert.equal(cell(e, 1, 0), R.BLOCK);
  assert.equal(cell(e, 2, 0), R.EMPTY);
});

test('version は中身が変わったときだけ増える', () => {
  const e = C.createEditor();
  const v0 = e.version;
  e.begin(); e.paint('block', 1, 1);
  assert.equal(e.version, v0 + 1);
  e.paint('block', 1, 1);
  assert.equal(e.version, v0 + 1);
  e.end();
  e.undo();
  assert.equal(e.version, v0 + 2);
  e.undo();
  assert.equal(e.version, v0 + 2);
});

test('replace は中身を置き換えて履歴を消す', () => {
  const e = C.createEditor();
  e.paint('block', 1, 1);
  const d = C.create();
  C.apply(d, 'goal', 9, 9);
  const v = e.version;
  e.replace(d);
  assert.equal(e.data, d);
  assert.equal(e.version, v + 1);
  assert.equal(e.undo(), false);
});

test('操作の途中で undo すると、その操作を終えてから戻す', () => {
  const e = C.createEditor();
  e.begin(); e.paint('block', 1, 1);
  assert.equal(e.undo(), true);
  assert.ok(C.same(e.data, C.create()));
});
```

- [ ] **Step 2: 走らせて失敗することを確かめる** — Run: `node --test tests/16/custom.test.js` / Expected: FAIL（`C.createEditor is not a function`）
- [ ] **Step 3: `createEditor` を custom.js に書く** — 履歴は `Custom` の写し（`clone`）の配列にする。
- [ ] **Step 4: 走らせて通ることを確かめる** — Run: `node --test tests/16/custom.test.js` / Expected: `# fail 0`
- [ ] **Step 5: Commit** — `#16 Randactions: カスタムステージの Undo の履歴を追加`

---

### Task 3: コード（encode / decode）

**Files:**
- Modify: `examples/16/custom.js`
- Create: `tests/16/code.test.js`

**Interfaces:**
- Consumes: Task 1 の `create`・`same`・`apply`。
- Produces:
  - `C.encode(d: Custom) → string` — 設計書 6 章の形式の 196 文字。
  - `C.decode(text: unknown) → Custom | null` — 空白と改行を取り除いてから読む。設計書 6 章の「読めないもの」と、文字列でない値は null。
  - base64url の変換は `btoa` / `atob`（ブラウザと Node 22 の両方にある）に `+/` ↔ `-_` の置き換えとパディングの除去を足して行う。

- [ ] **Step 1: 失敗するテストを書く（`tests/16/code.test.js`）**

テストの中では、形式を独立に確かめるため、バイト列とコードの変換を自前で持つ。

```js
const { R, C } = require('./helpers.js');
const bytesOf = (code) =>
  Uint8Array.from(atob(code.slice(4).replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0));
const codeOf = (bytes) =>
  'RA1.' + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

test('空の盤面のコードは RA1. と base64url 192 文字', () => {
  assert.match(C.encode(C.create()), /^RA1\.[A-Za-z0-9_-]{192}$/);
});

test('バイトの並びは設計書 6 章のとおり', () => {
  const d = C.create();
  C.apply(d, 'block', 0, 0);
  C.apply(d, 'diamond', 1, 0);
  C.apply(d, 'diamond', 3, 0);
  C.apply(d, 'block', 24, 21);   // マス 549
  C.apply(d, 'start', 2, 5);
  C.apply(d, 'test', 7, 9);
  const b = bytesOf(C.encode(d));
  assert.equal(b.length, 144);
  assert.equal(b[0], 1 | (2 << 2) | (2 << 6));
  assert.equal(b[137], 1 << 2);
  assert.deepEqual([...b.slice(138)], [2, 5, 255, 255, 7, 9]);
});

test('読み書きで元に戻る', () => {
  const rng = R.makeRng(5);
  const d = C.create();
  for (let i = 0; i < d.grid.length; i++) d.grid[i] = Math.floor(rng() * 3);
  C.apply(d, 'start', 0, 0);
  C.apply(d, 'goal', 24, 21);
  C.apply(d, 'test', 12, 11);
  assert.ok(C.same(C.decode(C.encode(d)), d));
  assert.ok(C.same(C.decode(C.encode(C.create())), C.create()));
});

test('空白と改行は無視する', () => {
  const d = C.create();
  C.apply(d, 'goal', 3, 3);
  const code = C.encode(d);
  const messy = '  ' + code.slice(0, 50) + '\n' + code.slice(50, 120) + ' \r\n\t' + code.slice(120) + '\n';
  assert.ok(C.same(C.decode(messy), d));
});

test('読めないコードは null', () => {
  const good = C.encode(C.create());
  const b = bytesOf(good);
  const bad = (f) => { const x = Uint8Array.from(b); f(x); return codeOf(x); };
  const cases = [
    '', 'RA1.', 'RA2.' + good.slice(4), good.slice(0, -1), good + 'A',
    good.slice(0, -1) + '+', good.slice(0, -1) + '=',
    bad((x) => { x[0] = 3; }),                    // 値 3 のマス
    bad((x) => { x[137] = 1 << 4; }),              // 使わないビット
    bad((x) => { x[138] = 25; x[139] = 0; }),      // 列が範囲外
    bad((x) => { x[138] = 0; x[139] = 22; }),      // 行が範囲外
    bad((x) => { x[138] = 255; x[139] = 3; }),     // 片方だけ 255
    bad((x) => { x.set([4, 4, 4, 4], 138); }),     // スタートとゴールが重なる
    bad((x) => { x[0] = 1; x.set([0, 0], 138); }), // 印のマスが四角
  ];
  for (const code of cases) assert.equal(C.decode(code), null, code);
  for (const v of [null, undefined, 42, {}]) assert.equal(C.decode(v), null);
});
```

- [ ] **Step 2: 走らせて失敗することを確かめる** — Run: `node --test tests/16/code.test.js` / Expected: FAIL（`C.encode is not a function`）
- [ ] **Step 3: `encode`・`decode` を custom.js に書く** — 接頭辞と長さ（196）と文字（`/^[A-Za-z0-9_-]+$/`）を確かめてから `atob` する。
- [ ] **Step 4: 走らせて通ることを確かめる** — Run: `node --test tests/16/code.test.js tests/16/custom.test.js` / Expected: `# fail 0`
- [ ] **Step 5: Commit** — `#16 Randactions: カスタムステージのコードの読み書きを追加`

---

### Task 4: worker.js の到達判定

**Files:**
- Modify: `examples/16/worker.js`
- Create: `tests/16/worker.test.js`

**Interfaces:**
- Consumes: core.js の `solve(stage)`（戻り値は回数・`Infinity`・`null`）。
- Produces: メッセージ `{ check: number, stage: { grid, start, goal } }` を受けたら、`{ check, presses: R.solve(stage) }` を返す。`check` が無いメッセージは今までどおり `{ mode }` として扱う。冒頭のコメントに、受け取る 2 種類のメッセージを書く。

- [ ] **Step 1: 失敗するテストを書く（`tests/16/worker.test.js`）**

worker.js を Node で読み込むため、`importScripts`・`addEventListener`・`postMessage` を差し替える（`self` は helpers.js が `globalThis` にしている）。

```js
const { R } = require('./helpers.js');
const listeners = [];
const posted = [];
globalThis.importScripts = () => {};              // core.js は helpers.js で読み込み済み
globalThis.addEventListener = (type, fn) => { if (type === 'message') listeners.push(fn); };
globalThis.postMessage = (msg) => { posted.push(msg); };
require('../../examples/16/worker.js');
const send = (data) => { listeners.forEach((fn) => fn({ data })); return posted.at(-1); };

test('check を受け取ると、同じ番号と solve の結果を返す', () => {
  const out = send({ check: 7, stage: R.fallbackStage() });
  assert.deepEqual(out, { check: 7, presses: R.solve(R.fallbackStage()) });
});

test('mode を受け取ると、今までどおりその難易度のステージを返す', () => {
  const out = send({ mode: 'easy' });
  assert.equal(out.mode, 'easy');
  assert.equal(out.stage.mode, 'easy');
  assert.equal(out.stage.grid.length, R.COLS * R.ROWS);
});
```

- [ ] **Step 2: 走らせて失敗することを確かめる** — Run: `node --test tests/16/worker.test.js` / Expected: FAIL（1 つ目のテスト。今の worker.js は check のメッセージを mode として扱い、`generateStage(undefined, …)` で例外になる）
- [ ] **Step 3: worker.js に `check` の分岐を足す**
- [ ] **Step 4: 走らせて通ることを確かめる** — Run: `node --test tests/16/worker.test.js` / Expected: `# fail 0`
- [ ] **Step 5: Commit** — `#16 Randactions: Worker に到達判定のメッセージを追加`

---

### Task 5: メニュー・Show code・Load code・保存・メニューからのプレイ

**Files:**
- Modify: `examples/16/index.html`（冒頭のコメント、タイトル、新しい画面の要素、`custom.js` の読み込み）
- Modify: `examples/16/main.css`
- Modify: `examples/16/main.js`（冒頭のコメント、「画面」「ステージの用意」の節、結果ダイアログ、`render`）

**Interfaces:**
- Consumes: Task 1〜3 の `C.create`・`C.createEditor`・`C.toStage`・`C.canPlay`・`C.encode`・`C.decode`。
- Produces（main.js の中。Task 6・7 が使う）:
  - `let custom = null` — `Editor | null`。ロード中のステージ。
  - `let playFrom = 'mode'` — `'mode' | 'custom' | 'test'`。今のプレイがどこから始まったか。`show()` のたびに `app.dataset.from` に写す。
  - `save()` — `custom` があれば `C.encode(custom.data)` を localStorage の `randactions-custom` に書く。
  - `openMenu()` — メニューを出す（ボタンの文言・押せるか・理由の一行を更新し、最初の押せるボタンにフォーカス）。
  - `openEditor()` — `custom` が無ければ `C.createEditor()` で作って `save()`。表示位置をステージの中央にしてから `show('edit')`（表示位置は Task 6 で足す）。
  - 要素の id: `custom-mode`・`menu`・`menu-status`・`show-code`・`code-out`・`copy-note`・`load-code`・`code-in`・`load-error`・`editor`。

- [ ] **Step 1: index.html に要素を足す**

タイトルの `.start-buttons` の直後に置く:

```html
<button type="button" class="btn btn-outline btn-custom" id="custom-mode">Custom Mode</button>
```

`#title` の後に置く（`hidden` で始める）:

```html
<section class="menu-screen" id="menu" aria-labelledby="menu-title" hidden>
  <h2 class="screen-title" id="menu-title">Custom Mode</h2>
  <p class="menu-status" id="menu-status"></p>
  <div class="menu-buttons">
    <button type="button" class="btn btn-primary" data-menu="play">Play</button>
    <button type="button" class="btn btn-primary" data-menu="edit">Create new</button>
    <button type="button" class="btn btn-outline" data-menu="show">Show code</button>
    <button type="button" class="btn btn-outline" data-menu="load">Load code</button>
    <button type="button" class="btn btn-outline" data-menu="title">Back to title</button>
  </div>
</section>

<section class="menu-screen" id="show-code" aria-labelledby="show-title" hidden>
  <h2 class="screen-title" id="show-title">Stage code</h2>
  <textarea class="code-box" id="code-out" rows="4" readonly spellcheck="false" aria-labelledby="show-title"></textarea>
  <p class="code-note" id="copy-note" aria-live="polite"></p>
  <div class="code-actions">
    <button type="button" class="btn btn-primary" data-code="copy">Copy</button>
    <button type="button" class="btn btn-outline" data-code="back">Back to menu</button>
  </div>
</section>

<section class="menu-screen" id="load-code" aria-labelledby="load-title" hidden>
  <h2 class="screen-title" id="load-title">Load code</h2>
  <p class="code-note">Loading replaces the current stage.</p>
  <textarea class="code-box" id="code-in" rows="4" spellcheck="false" placeholder="Paste a stage code" aria-labelledby="load-title"></textarea>
  <p class="code-error" id="load-error" role="alert"></p>
  <div class="code-actions">
    <button type="button" class="btn btn-primary" data-code="load">Load</button>
    <button type="button" class="btn btn-outline" data-code="back">Back to menu</button>
  </div>
</section>

<div class="edit-ui" id="editor" hidden>
  <div class="edit-tools" role="toolbar" aria-label="Tools">
    <button type="button" class="tool" data-tool="block" title="Block" aria-pressed="true"><!-- 四角の絵 --><span class="tool-key">1</span></button>
    <button type="button" class="tool" data-tool="diamond" title="Diamond" aria-pressed="false"><!-- 菱型 --><span class="tool-key">2</span></button>
    <button type="button" class="tool" data-tool="start" title="Start" aria-pressed="false"><!-- ▲ --><span class="tool-key">3</span></button>
    <button type="button" class="tool" data-tool="goal" title="Goal" aria-pressed="false"><!-- ● --><span class="tool-key">4</span></button>
    <button type="button" class="tool" data-tool="test" title="Test start" aria-pressed="false"><!-- △ --><span class="tool-key">5</span></button>
    <button type="button" class="tool" data-tool="erase" title="Eraser" aria-pressed="false"><!-- 消しゴム --><span class="tool-key">6</span></button>
    <span class="edit-hint">WASD Scroll · Right-click Erase</span>
  </div>
  <div class="edit-bar">
    <button type="button" class="btn btn-outline btn-small" data-edit="undo" title="Undo (Ctrl+Z)">Undo</button>
    <button type="button" class="btn btn-outline btn-small" data-edit="clear">Clear</button>
    <button type="button" class="btn btn-outline btn-small" data-edit="check">Check</button>
    <span class="check-result" id="check-result" aria-live="polite"></span>
    <button type="button" class="btn btn-primary btn-small" data-edit="test" title="Test play (Enter)">Test play</button>
    <button type="button" class="btn btn-outline btn-small" data-edit="menu">Back to menu</button>
  </div>
</div>
```

道具の絵は、タイトルの `.glyphs` と同じ SVG（`g-block`・`g-diamond`・`g-player`・`g-goal`）を使う。△ は `g-player` と同じ形を輪郭だけにした新しいクラス `g-test`、消しゴムの絵は作り手に任せる。

スクリプトは `core.js`・`custom.js`・`main.js` の順に読み込む。冒頭のコメントの画面の一覧に `menu`・`show-code`・`load-code`・`edit` を足し、「Custom Mode はロード中のステージを custom.js の形で持ち、localStorage に保存する」と書く。

- [ ] **Step 2: main.css に見た目を足す**

- `:root` に `--panel: rgba(247, 249, 252, .86)`・`--panel-line: rgba(37, 89, 214, .2)`・`--error: #c2334d` を足す。
- `.btn-outline`: 背景は透明、`2px solid var(--key-line)` の枠、文字は `var(--blue)`。hover で背景 `rgba(37, 89, 214, .06)`。`:disabled` は `opacity: .5` で `cursor: default`。
- `.btn-custom`: タイトルの難易度ボタンの下に余白 14px を空けて置く。`min-width: 184px`、`height: 48px`。
- `.menu-screen`: `.title-screen` と同じ配置と背景（中央寄せ・放射状の覆い・`fade` のアニメーション）。`.screen-title` は `var(--blue)`・700・`clamp(34px, 8vw, 52px)`。`.menu-buttons` は縦に並べて幅 260px にそろえる（間隔 12px）。`.menu-status`・`.code-note` は `var(--muted)`・14px。`.code-error` は `var(--error)`・14px。
- `.code-box`: `width: min(560px, 100%)`、等幅のフォント（`ui-monospace, SFMono-Regular, Menlo, monospace`）14px、`word-break: break-all`、背景 `#fff`、枠 `1.5px solid var(--key-line)`、角丸 10px、`user-select: text`。`.code-actions` は横に並べる（間隔 12px）。
- `.edit-ui`: `position: absolute; inset: 0; pointer-events: none`。`.edit-tools` は上端から 16px、`.edit-bar` は下端から 16px に、横中央で置き、どちらも `pointer-events: auto`、背景 `var(--panel)`、`backdrop-filter: blur(10px)`、枠 `1px solid var(--panel-line)`、角丸 14px、影は `.dialog` より弱く。幅は `max-width: calc(100% - 32px)` にして折り返す。
- `.tool`: 44×44、角丸 10px、背景は透明。`[aria-pressed="true"]` は背景 `var(--block-fill)` と枠 `var(--blue)`。`.tool-key` は右下の 11px の数字。`.edit-hint` は区切り線（左の枠）の右に `var(--muted)`・13px。`.btn-small` は高さ 40px・15px・左右の余白 16px。`.check-result` は `var(--ink)`・14px。
- `.app[data-screen="edit"] .field { cursor: crosshair; }`
- `prefers-reduced-motion` の指定に `.menu-screen` を足す。

- [ ] **Step 3: main.js に、保存・メニュー・Show code・Load code・メニューからのプレイを足す**

- 起動時: localStorage の `randactions-custom` を読み、`C.decode` で読めたら `custom = C.createEditor(data)`。読めない・例外なら `custom = null`。
- `show(next)`: 今の 4 画面に、`menu`・`show-code`・`load-code`・`edit` の要素の `hidden` の切り替えを足す。`miss`・`clear` の結果ダイアログでは、2 つ目のボタンを `playFrom === 'custom'` なら `data-action="menu"`・「Back to menu」、それ以外なら `data-action="title"`・「Back to title」にする。
- タイトルの Custom Mode → `openMenu()`。`updateButtons()` で、生成待ち（`waitingFor`）の間は Custom Mode も `disabled` にする。メニューの「Back to title」は今の結果ダイアログの Back to title と同じく、デモを作り直して `show('title')` し、Custom Mode にフォーカスする。
- `openMenu()`: 設計書 4.2 のとおりに、`data-menu="edit"` の文言（Create new / Edit）、Play・Show code の `disabled`、`#menu-status` の一行を更新する。
- メニューの Play → `playFrom = 'custom'`、`play(C.toStage(custom.data))`。`startGame` では `playFrom = 'mode'` にする。結果ダイアログの `menu` → `openMenu()`（Replay は今のまま）。
- Show code → `#code-out` に `C.encode(custom.data)` を入れて出す。Copy → `navigator.clipboard.writeText`。成功したらボタンを 1500 ms「Copied」にする。失敗したら `#code-out` を `select()` して、`#copy-note` に「Press Ctrl+C to copy.」を出す。
- Load code → `#code-in` と `#load-error` を空にして出し、`#code-in` にフォーカスする。Load → `C.decode(#code-in の値)` が null なら `#load-error` に「This code can't be read.」を出す。読めたら `custom ? custom.replace(d) : custom = C.createEditor(d)`、`save()`、`openMenu()`。
- メニューの Create new / Edit → `openEditor()`。編集画面の「Back to menu」（`data-edit="menu"`）→ `openMenu()`。編集画面のほかのボタンは Task 6・7 で足す。
- `render()`: `menu`・`show-code`・`load-code` では、`custom` があればそのステージを、無ければ `demo` を、タイトルと同じ動く視点で描く（視点の式は関数に切り出してタイトルと共有する）。`edit` では、ひとまずステージの中央に固定した視点で描く。カスタムのステージを描くときは `drawStage({ grid: d.grid, goal: d.goal }, …)` に、スタート（▲、`drawPlayer` と同じ）とテスト開始位置（△、自機の色の輪郭だけ）の描画を足す。`drawStage` はゴールが null なら描かない。
- `keydown` の A・D・スペースの扱いは変えない。

- [ ] **Step 4: 画面で確かめる**

確認用のコードは Node で作る（床 20 行目・スタート (2, 19)・ゴール (20, 19)）:

```bash
node -e "globalThis.self=globalThis;require('./examples/16/core.js');require('./examples/16/custom.js');const C=self.RandactionsCustom,d=C.create();for(let c=0;c<25;c++)C.apply(d,'block',c,20);C.apply(d,'start',2,19);C.apply(d,'goal',20,19);console.log(C.encode(d))"
```

Playwright（1280×800、`context.grantPermissions(['clipboard-read', 'clipboard-write'])`）で次を確かめる。

1. タイトルで、Custom Mode が難易度のボタンの下の行にある（スクリーンショット）。
2. Custom Mode → `data-screen="menu"`。「No stage loaded.」、2 つ目のボタンが「Create new」、Play と Show code が `disabled`（スクリーンショット）。
3. Load code に `hello` を入れて Load → 「This code can't be read.」が出て、欄の中身は残る。上のコードの前後に空白と改行を付けて Load → メニューに戻り、2 つ目が「Edit」、Play が押せる。
4. Play → D を押し続ける → 5 秒以内に `data-screen="clear"`。ダイアログのボタンが「Replay」「Back to menu」。Back to menu → `data-screen="menu"`。
5. Show code → `#code-out` の値が上のコードと同じ。Copy → ボタンが「Copied」になり、クリップボードの中身がコードと同じ。
6. 読み直す → Custom Mode → 2 つ目が「Edit」、Play が押せる（保存されている）。
7. `localStorage['randactions-custom'] = 'broken'` にしてから読み直す → エラーなく開き、メニューは「No stage loaded.」。
8. 読み直してすぐ Extreme を押し、「Generating…」の間 → Custom Mode が `disabled`。
9. Easy で遊んでミスしたときのダイアログは「Back to title」のまま。
10. 390×844 で、メニュー・Show code・Load code に横スクロールが出ない（スクリーンショット）。
11. ここまでの間、コンソールにエラーが出ない。

- [ ] **Step 5: 全テストを走らせる** — Run: `node --test tests/16/*.test.js` / Expected: `# fail 0`
- [ ] **Step 6: Commit** — `#16 Randactions: Custom Mode のメニューとコードの画面を追加`

---

### Task 6: 編集画面

**Files:**
- Modify: `examples/16/main.js`（入力・描画・編集画面のボタン）、必要なら `examples/16/main.css`

**Interfaces:**
- Consumes: Task 2 の `Editor`（`begin`・`paint`・`end`・`undo`・`clear`・`version`）、Task 1 の `C.TOOLS`・`C.cellsBetween`・`C.canPlay`・`C.toStage`・`C.checkLabel`、Task 4 のメッセージ、Task 5 の `custom`・`save()`・`openEditor()`。
- Produces（Task 7 が使う）:
  - `const cam = { x, y }` — 編集画面の視点の中心（ステージ上の px）。`openEditor()` で `{ x: STAGE_W / 2, y: STAGE_H / 2 }` にする。
  - `const down = new Set()` — 押されているキーの `e.code`（keydown で足し、keyup で消す。`releaseAll` で空にする）。
  - `let stale = new Set()` — 編集画面で、離すまで無視するキー。

- [ ] **Step 1: 視点と WASD**

`render()` の `edit` では、`cam` を画面の中央に映す（今のプレイ中と同じ、dpr で丸めた `ox`・`oy`）。`moveView(dc, dr)` は `cam` を `dc × TILE`・`dr × TILE` 動かし、`x` を 0〜`STAGE_W`、`y` を 0〜`STAGE_H` に収める。`keydown` で `screen === 'edit'` のとき、`KeyW`・`KeyA`・`KeyS`・`KeyD` で `moveView`（`e.repeat` でも動かす）。ただし `stale.has(e.code)` なら何もしない。`keyup` で `stale` から消す。

- [ ] **Step 2: 道具の選択**

`let tool = 'block'`。`selectTool(t)` は `aria-pressed` を付け替える。道具のボタンのクリックと、`Digit1`〜`Digit6`・`Numpad1`〜`Numpad6` で `C.TOOLS[n - 1]` を選ぶ。

- [ ] **Step 3: マウスで塗る**

- マスの位置は、`render()` と同じ `ox`・`oy` から `Math.floor((clientX - ox) / TILE)`・`Math.floor((clientY - oy) / TILE)` で求める。
- `pointerdown`（`screen === 'edit'` のキャンバスだけ）: 左ボタンは `tool`、右ボタンは `'erase'`、ほかのボタンは無視する。
  - `'start'`・`'goal'`・`'test'` なら、`custom.begin()`・`paint`・`end()` をその場で行い、`end()` が true なら `save()`（ドラッグでは動かさない）。
  - ほかは `canvas.setPointerCapture(e.pointerId)`、`custom.begin()`、そのマスを `paint` して、`stroke = { id, tool, c, r }` を覚える。
- `pointermove`: カーソルの下のマスを `hover` に覚える（`pointerleave` で null）。`stroke` があれば、`C.cellsBetween(stroke.c, stroke.r, c, r)` のマスを順に `paint` し、`stroke.c`・`stroke.r` を更新する。
- `pointerup`・`pointercancel`・`lostpointercapture`: `stroke` があれば `custom.end()`。true なら `save()`。`stroke = null`。
- `contextmenu` は `screen === 'edit'` のとき `preventDefault()`。
- `render()` の `edit` では `hover` のマスに枠を描く（色は `C.player` を半透明にする。細部は作り手に任せる）。

- [ ] **Step 4: Undo・Clear・ボタンのフォーカス**

- Undo のボタンと、`(e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !e.shiftKey`（`screen === 'edit'` のとき。今の keydown の「修飾キーなら return」より前で扱い、`preventDefault()`）で `custom.undo()`。true なら `save()`。
- Clear のボタンで `custom.clear()`。true なら `save()`。
- 編集画面のボタン（道具・バー）をクリックしたら、`canvas.focus({ preventScroll: true })` でフォーカスをキャンバスに戻す（Back to menu を除く）。

- [ ] **Step 5: Check**

- `let checker = null`（初めて Check を押したときに `new Worker('/examples/16/worker.js')` を作る。例外なら null のまま）、`let checkId = 0`、`let checking = null`（`{ id, version }`）、`let checkShown = null`（表示中の結果の `version`）。
- Check: `C.canPlay(custom.data)` でなければ、`#check-result` に「Place a start and a goal.」を出して終わる。そうでなければ `checking = { id: ++checkId, version: custom.version }`、ボタンを `disabled`・`aria-busy="true"`・「Checking…」にする。`C.toStage(custom.data)` を `checker.postMessage({ check: id, stage }, [stage.grid.buffer])` で送る。`checker` が無ければ、`requestAnimationFrame` → `setTimeout(…, 0)` の後にこのスレッドで `R.solve(stage)` する（今の `generateHere` と同じ）。
- 結果（`{ check, presses }`）: `checking` が無いか番号が違えば捨てる。ボタンを戻す。`custom.version === checking.version` のときだけ `C.checkLabel(presses)` を出し、`checkShown = checking.version` にする。`checking = null`。
- `checker` の `error`: `terminate()` して null にし、判定中ならこのスレッドで判定し直す。
- 盤面が変わったら（`paint` が true、`undo`・`clear` が true のとき）、`#check-result` を空にする。

- [ ] **Step 6: 画面で確かめる**

Playwright（1280×800）で、Create new から始めて次を確かめる。盤面の中身は、ページの中で `RandactionsCustom.decode(localStorage['randactions-custom'])` を読んで調べる。

1. 編集画面に入ると、道具の一覧が上端から 16px 以上離れて上部にあり、6 つの道具に 1〜6 の数字が添えてある。Block が選ばれている。下部にバーがある（スクリーンショット）。
2. 画面の中央から 8px 下（`(w / 2, h / 2 + 8)`）をクリックすると、マス (12, 11) が四角になる。D を 1 回押してから同じ点をクリックすると、(13, 11) が四角になる。S を 2 秒押し続けた後、画面の中央から 8px 上をクリックすると 21 行目のマスが塗られる（視点の中心がステージの下端 704px で止まっている）。
3. `mouse.move(…, { steps: 1 })` で、(3, 5) から (10, 8) へ一気にドラッグする → `C.cellsBetween(3, 5, 10, 8)` のマスがすべて四角になる。
4. 上のドラッグをウィンドウの外（下のバーの上を通って画面外）で離す → Ctrl+Z 1 回で、そのドラッグの分がすべて消える。
5. 右ボタンでドラッグすると、塗ったマスが空く。`contextmenu` の既定の動作は止められている（ページの中で `contextmenu` の `defaultPrevented` を調べる）。
6. 3 キーで Start を選び、四角の上をクリック → そこがスタートになり、四角は消える。別のマスをクリック → スタートが移る（1 つだけ）。1 キーで Block に戻し、スタートの上をドラッグしても、スタートは消えない。
7. Clear → 盤面が空になる。Undo のボタン → 元に戻る。Clear をクリックした後にスペースを押しても、もう一度 Clear されない（`document.activeElement` がキャンバス）。
8. 床・スタート・ゴールを置いて Check → 「Clearable · 0 jumps min」。ゴールを消して Check → 「Place a start and a goal.」。ゴールを四角で囲んで Check → 「No route found」。Check の直後（結果が出る前）に 1 マス塗る → 結果の表示は出ないままになる。
9. 読み直して Edit → 塗った盤面が残っている。
10. ここまでの間、コンソールにエラーが出ない。

- [ ] **Step 7: 全テストを走らせる** — Run: `node --test tests/16/*.test.js` / Expected: `# fail 0`
- [ ] **Step 8: Commit** — `#16 Randactions: Custom Mode の編集画面を追加`

---

### Task 7: Test play

**Files:**
- Modify: `examples/16/index.html`（`.hud` と冒頭のコメント）, `examples/16/main.css`, `examples/16/main.js`

**Interfaces:**
- Consumes: Task 5 の `custom`・`playFrom`・`show()`、Task 6 の `cam`・`down`・`stale`、Task 1 の `C.canTest`・`C.toStage(d, true)`。
- Produces: `testPlay()`・`backToEditor()`、定数 `FLASH_MS = 1000`。

- [ ] **Step 1: Back to editor のボタン**

`.hud` の先頭に `<button type="button" class="btn btn-outline btn-small btn-back" id="back-to-editor" hidden>Back to editor</button>` を足す。`.hud` は `pointer-events: none` のまま、このボタンだけ `pointer-events: auto` にする。ボタンが見えるときは、操作説明がその右に並ぶ（`.hud` は横並びの flex で、縦は中央にそろえる）。`show()` で、`play` かつ `playFrom === 'test'` のときだけ見せる。

- [ ] **Step 2: Test play を始める**

`testPlay()`: `C.canTest(custom.data)` でなければ何もしない。`playFrom = 'test'`、`play(C.toStage(custom.data, true))`。編集画面の Test play のボタンと、`screen === 'edit'` での `Enter`（`e.repeat` は無視、`preventDefault()`）で呼ぶ。編集画面に入るとき・盤面が変わったときに、Test play のボタンの `disabled` を `!C.canTest(custom.data)` にする。

- [ ] **Step 3: ミス・クリアで自動で戻る**

`frame()` で `tick()` が結果を返したとき、`playFrom === 'test'` なら、結果ダイアログをボタンなしで出す（`#result` に `data-flash` を付け、CSS で `.dialog-actions` を隠し、文字を縦の中央に置く）。`FLASH_MS` 後に `backToEditor()` を呼ぶ（タイマーは覚えておき、先に戻ったら止める）。`playFrom` が `'test'` 以外なら今のまま。

- [ ] **Step 4: 編集画面へ戻る**

`backToEditor()`: タイマーを止め、`#result` の `data-flash` を外し、`show('edit')`、`stale = new Set(down)`、`canvas.focus({ preventScroll: true })`。`cam` は変えない（入る前の表示位置のまま）。Back to editor のボタンと、`playFrom === 'test'` で `play`・`miss`・`clear` の画面にいるときの `Escape` で呼ぶ。

- [ ] **Step 5: 冒頭のコメントを合わせる**

index.html と main.js の冒頭のコメントに、Test play（テスト開始位置から始まり、ミス・クリアで 1 秒後に編集画面へ戻る）を足す。

- [ ] **Step 6: 画面で確かめる**

Playwright（1280×800）で次を確かめる。

1. Create new の直後（スタートもテスト開始位置も無い）→ Test play のボタンが `disabled`。Enter を押しても `data-screen="edit"` のまま。
2. 床・スタート (2, 19)・ゴール (20, 19) を置いて Enter → `data-screen="play"`。左下に Back to editor があり、操作説明と重ならない（境界の矩形を比べる）（スクリーンショット）。
3. D を押し続ける → 「Stage Clear!」がボタンなしで出て（スクリーンショット）、1.5 秒以内に `data-screen="edit"` に戻る。
4. (12, 10) に菱型を置き、その上の (12, 5) にテスト開始位置を置いて Test play → 菱型に落ちて「Miss!」→ 1.5 秒以内に編集画面へ戻る。戻った後、Test play の前と同じ画面上の点をクリックすると、同じマスが塗られる（視点が変わっていない）。
5. D を押したまま（`keyboard.down('KeyD')`）Test play を始め、ミスかクリアで編集画面に戻っても押し続ける → 600 ms 待っても視点が動かない。一度離してからもう一度押す → 1 マス動く。
6. Test play 中に Esc → すぐに `data-screen="edit"`。もう一度 Test play → Back to editor のクリック → `data-screen="edit"`。
7. Back to menu → Play（メニュー）→ 2 秒待っても `data-screen="play"` のまま（菱型の上のテスト開始位置ではなく、床の上のスタートから始まっている）。そのまま D でクリア → ダイアログは「Replay」「Back to menu」のボタン付き。
8. ここまでの間、コンソールにエラーが出ない。

- [ ] **Step 7: 全テストを走らせる** — Run: `node --test tests/16/*.test.js` / Expected: `# fail 0`
- [ ] **Step 8: Commit** — `#16 Randactions: Custom Mode の Test play を追加`
