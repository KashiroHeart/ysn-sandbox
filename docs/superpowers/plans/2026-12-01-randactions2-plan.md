# #17 Randactions 2 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** #16 Randactions を `examples/17/` に複製し、新しいブロック 5 種・ステージのタイトルと大きさ・右クリックの詳細設定・`RA2.` コード・PNG 保存・ポーズ・赤系の配色を足した #17 Randactions 2 を作る。

**Architecture:** #16 の 6 ファイルとテストを丸ごと複製してから改造する。core.js はステージが自分の大きさ（`cols`・`rows`）を持つ形にし、プレイ 1 回ごとの状態（取った鍵・鍵穴の開閉・移動プラットフォームの位置）を自機の状態 `p` に持たせる。物理（`step`）と到達判定（`solve`）は 1 系統のまま新しいブロックに対応させ、生成（Easy / Hard / Extreme）の中身は変えない。custom.js は盤面・設定・大きさ・タイトル・Undo・コードを持ち、main.js は画面・入力・描画を持つ。

**Tech Stack:** 素の JavaScript（ビルドなし）、Canvas、Web Worker、localStorage、`CompressionStream` / `DecompressionStream`。テストは Node 22 の `node --test`。

**Spec:** [`../specs/2026-12-01-randactions2-design.md`](../specs/2026-12-01-randactions2-design.md)（以下「設計書」）

## Global Constraints

- ブランチは `claude/focused-keller-qyap7c`。PR は [KashiroHeart/ysn-sandbox#28](https://github.com/KashiroHeart/ysn-sandbox/pull/28)。
- AGENTS.md に従う。ビルド工程・バンドラ・トランスパイラ・パッケージマネージャー（`package.json` を含む）・外部ライブラリは入れない。ファイルは `examples/17/` に置き、ルート相対（`/examples/17/...`）で読み込む。
- `examples/16/` と `tests/16/` は一切変えない。
- 画面内の文言は英語。設計書に「」や `` ` `` で書いた文言をそのまま使う（`Randactions 2`、`(Untitled)`、`Save image`、`Stage`、`Resume`、`Back to title`、`Back to menu`、`Back to editor`、`Pause (Esc)`、`WASD Scroll · Right-click Settings`、`This code can't be read.`、`Clearable · N jumps min`、`No route found`、`Too complex to check`）。`·` は U+00B7。
- ページのタイトルは `#17 Randactions 2 | sandbox`。
- マスの値は固定: `EMPTY 0`・`BLOCK 1`・`DIAMOND 2`・`GOAL 3`・`PLATFORM 4`・`MOVER 5`・`WATER 6`・`KEY 7`・`KEYHOLE 8`。
- 移動プラットフォームの速さは Low / Middle / High = 1 / 2 / 4 px/tick（初期値 Low）、向きは Left / Right（初期値 Left）。
- 水の落下速度 2 px/tick、水中のジャンプの頂点 32 px。鍵の当たり判定はマス中央の 24×24。
- ステージの大きさ: 幅 10〜60、高さ 10〜40、初期値 25×22。タイトルは 0〜32 文字（コードポイント）で制御文字なし。
- 鍵は 1 ステージ 30 個まで（`MAX_KEYS = 30`）。取った鍵をビットで持つため（計画での判断。設計書 9.2 の「固定の上限なし」を、ビットの幅で 30 に抑える。31 個目は置けない・読めない）。
- localStorage のキーは `randactions2-custom`。読み書きはすべて try/catch で包む。
- テストは `tests/17/` に置き、Node 22 の組み込み（`node:test`・`node:assert/strict`）だけを使う。全体は `node --test tests/17/*.test.js`（Extreme のテストがあるので 5 分ほど。タイムアウトを 10 分にするかバックグラウンドで走らせる）。タスクの途中では、そのタスクのテストファイルだけを走らせてよい。
- コメントは日本語で、#16 の書き方（短い平叙文、`// ---------- 見出し ----------`）に合わせる。識別子は英語。
- 画面の確認は、リポジトリの直下で `python3 -m http.server 8017` を立て、`http://localhost:8017/examples/17/` を Playwright（1280×800）で開いて行う（#17 が使う URL は末尾スラッシュ付きのページと拡張子付きのファイルだけ）。確認用のスクリプトはスクラッチパッドに置き、リポジトリには入れない。
- コミットメッセージは `#17 Randactions 2: <内容>` の形にし、末尾にそのセッションで指示された帰属行（`Co-Authored-By:`・`Claude-Session:`）を付ける。

## Review Focus

1. 大きさを 25×22 以外にしたステージで、右端・下端・上端の当たり判定と描画・視点の範囲 → 期待: 端は #16 と同じ規則（左右と上は壁、下は落ちてミス）で、はみ出した描画やスクロールがない。→ Task 2 の 12×10 のテストと Task 9 の確認 6。
2. 鍵を取った直後に Replay / Test play / ポーズから戻る → 期待: 鍵・鍵穴・足場がすべて初期状態に戻る。→ Task 3 の「resetPlayer で戻る」テストと Task 10 の確認 4。
3. 起動直後（localStorage の非同期の読み込みが終わる前）に Custom Mode を開く・壊れた値が保存されている → 期待: 読み込み後のステージが表示され、壊れた値なら「No stage loaded.」として扱われ、例外で止まらない。→ Task 9 の確認 1・2。
4. 移動プラットフォームの設定パネルを開いたまま WASD・数字キー・Enter を押す、パネルの外のキャンバスを左クリックする → 期待: キーは無視され、外のクリックはパネルを閉じるだけで塗らない。→ Task 9 の確認 4。
5. Stage ダイアログで、幅・高さに範囲外・空・小数を入れる、33 文字以上のタイトルを貼る → 期待: 適用できず、元の値のまま。→ Task 6 の `configure` のテストと Task 9 の確認 5。

## ファイル構成

| ファイル | 役割 |
|---|---|
| `examples/17/core.js` | 物理・生成・到達判定（#16 から改造）。`self.Randactions` |
| `examples/17/custom.js` | カスタムステージの盤面・設定・大きさ・タイトル・Undo・コード（#16 から改造）。`self.RandactionsCustom` |
| `examples/17/worker.js` | 生成と Check（パスを 17 に） |
| `examples/17/index.html` | 画面の要素（道具 11 個・Stage ダイアログ・設定パネル・ポーズ・Save image） |
| `examples/17/main.css` | 赤系の配色と新しい要素 |
| `examples/17/main.js` | 画面・入力・描画・保存・画像 |
| `tests/17/*`（#16 から複製） | 既存のテストと基準値（`fixtures/easy-hard.json`） |
| `tests/17/blocks.test.js`（新規） | 静止プラットフォーム・水・鍵・鍵穴の物理 |
| `tests/17/movers.test.js`（新規） | 移動プラットフォームの物理 |
| `tests/17/solve2.test.js`（新規） | 鍵と移動プラットフォームのある Check |
| `tests/17/code2.test.js`（新規） | `RA2.` の読み書きと `RA1.` の読み込み |
| `index.html`（仮トップ）・`AGENTS.md` | リンクとテストの手順 |

---

### Task 1: #17 の土台（複製と名前の付け替え）

**Files:**
- Create: `examples/17/`（`examples/16/` の 6 ファイルの複製）、`tests/17/`（`tests/16/` の複製。`fixtures/` を含む）
- Modify: `index.html`（仮トップ）、`AGENTS.md`

**Interfaces:**
- Produces: #16 と同じ動作の #17。以後のタスクはこの複製を改造する。

- [ ] **Step 1: 複製する**

```bash
cp -r examples/16 examples/17
cp -r tests/16 tests/17
```

- [ ] **Step 2: パスと名前を 17 に直す**

`examples/17/` と `tests/17/` の中の `/examples/16/`・`../../examples/16/` をすべて `17` に直す（index.html の CSS・JS、main.js の 2 か所の `new Worker`、worker.js の `importScripts`、tests の `require`）。ファイル冒頭のコメントの `#16 Randactions` を `#17 Randactions 2` に直す。index.html の `<title>` を `#17 Randactions 2 | sandbox`、`<h1 class="game-title">` を `Randactions 2` にする。main.js の `STORE_KEY` を `randactions2-custom` にする。

- [ ] **Step 3: 置き換え漏れがないことを確かめる**

Run: `grep -rn "examples/16\|randactions-custom" examples/17 tests/17`
Expected: 出力なし

- [ ] **Step 4: テストが通ることを確かめる**

Run: `node --test tests/17/*.test.js`
Expected: すべて PASS（#16 と同じ件数）

- [ ] **Step 5: 仮トップと AGENTS.md**

仮トップ `index.html` の Examples リストの #16 の行の後に `<li><a href="/examples/17/">#17 Randactions 2</a></li>` を足す。AGENTS.md の最後の段落を「#16・#17 の生成・物理のテストは `node --test tests/16/*.test.js`・`node --test tests/17/*.test.js`（Node 22 以上、依存なし）。`tests/` は nginx の設定上公開されない。」にする。

- [ ] **Step 6: 画面で確かめる**

`http://localhost:8017/examples/17/` を開き、タイトルに「Randactions 2」が出て、Easy で遊べ、Custom Mode のメニューへ進めることを確かめる。コンソールにエラーが出ないこと。

- [ ] **Step 7: Commit**

```bash
git add examples/17 tests/17 index.html AGENTS.md
git commit -m "#17 Randactions 2: #16 を複製して土台を作る"
```

---

### Task 2: ステージの大きさをステージに持たせる（core.js）

**Files:**
- Modify: `examples/17/core.js`、`tests/17/helpers.js`
- Create: `tests/17/blocks.test.js`（このタスクでは大きさのテストだけ）

**Interfaces:**
- Produces:
  - 型 `Stage` = `{ cols, rows, grid: Uint8Array(cols × rows), start: {c, r}, goal: {c, r} | null, movers?: Array<{ c, r, dir: -1 | 1, speed: 1 | 2 | 4 }>, ... }`。生成のステージ（`buildStage`・`buildExtreme`・`fallbackStage` の戻り値）は `cols: 25, rows: 22` を持つ。
  - 定数 `R.COLS = 25`・`R.ROWS = 22` は「生成の大きさ」として残す。`STAGE_W`・`STAGE_H` は公開をやめる（物理と描画は `stage.cols * TILE` を使う）。
  - `R.collides(stage, p, x, y) → boolean`、`R.touched(stage, p, x, y) → 'miss' | 'clear' | null`（第 1 引数を grid から stage に、第 2 引数に自機の状態 p を足す。p は Task 3 で使う。このタスクでは受け取るだけ）。
  - `tests/17/helpers.js` に `parse(lines, movers = []) → Stage` を足す（下の記号表）。`stageFromRows` は `cols: R.COLS, rows: R.ROWS` を足して返す。

`parse` の記号（1 文字 1 マス。行の長さが cols、行数が rows）:

| 記号 | 中身 |
|---|---|
| `.` | 空き |
| `B` | 四角 |
| `D` | 菱形 |
| `P` | 静止プラットフォーム |
| `M` | 移動プラットフォーム。grid は空きにし、`movers` に `{ c, r, dir, speed }` を足す。向きと速さは引数 `movers` の同じ順番の要素 `{ dir, speed }`（無ければ `{ dir: -1, speed: 1 }`） |
| `W` | 水 |
| `K` | 鍵 |
| `H` | 鍵穴 |
| `S` | スタート（grid は空き） |
| `G` | ゴール（grid は `GOAL`） |

- [ ] **Step 1: 失敗するテストを書く（`tests/17/blocks.test.js`）**

```js
const { R, parse } = require('./helpers.js');
const stand = (s, ticks = 60, input = {}) => {
  const p = R.resetPlayer(s, {});
  const inp = { left: false, right: false, jump: false, queue: 0, ...input };
  let r = null;
  for (let i = 0; i < ticks && !r; i++) r = R.step(s, p, inp);
  return { p, r };
};

test('12×10 のステージでは、右の端が 12 マス目で止まる', () => {
  const s = parse([
    '............', '............', '............', '............', '............',
    '............', '............', '............', 'S...........', 'BBBBBBBBBBBB',
  ]);
  assert.equal(s.cols, 12);
  const { p, r } = stand(s, 200, { right: true });
  assert.equal(r, null);
  assert.ok(p.x + 27 <= 12 * R.TILE && p.x + 27 > 12 * R.TILE - 4);
});

test('12×10 のステージでは、10 行目の下へ落ちるとミス', () => {
  const s = parse([
    'S...........', '............', '............', '............', '............',
    '............', '............', '............', '............', '............',
  ]);
  assert.equal(stand(s, 200).r, 'miss');
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test tests/17/blocks.test.js`
Expected: FAIL（`parse is not a function`）

- [ ] **Step 3: helpers.js に `parse` を足し、core.js を stage の大きさで動くようにする**

core.js の当たり判定・進行・到達判定（`scanTiles`・`collides`・`touched`・`resetPlayer`・`settle`・`step`・`touchedBodies`・`search`）の `COLS`・`ROWS`・`STAGE_W`・`STAGE_H` を `stage.cols`・`stage.rows`・`stage.cols * TILE`・`stage.rows * TILE` に置き換える。生成側（`makeBuilder`〜`fallbackStage`）は定数のまま使い、戻り値に `cols: COLS, rows: ROWS` を足す。`collides`・`touched` の呼び出し元をすべて新しい引数に直す。tests/17 の既存テストで `R.collides(grid, …)`・`R.STAGE_W` などを使っている箇所も直す。main.js の `R.STAGE_W`・`R.COLS` などの参照は、このタスクでは `stage` の値か `R.COLS * R.TILE` に置き換えて動くようにしておく（本格的な対応は Task 8）。

- [ ] **Step 4: テストを走らせる**

Run: `node --test tests/17/*.test.js`
Expected: すべて PASS。特に `regression.test.js`（Easy / Hard の基準値）がそのまま通ること。

- [ ] **Step 5: Commit**

```bash
git add examples/17 tests/17
git commit -m "#17 Randactions 2: ステージが自分の大きさを持つようにする"
```

---

### Task 3: 静止プラットフォーム・水・鍵・鍵穴（core.js の step）

**Files:**
- Modify: `examples/17/core.js`、`tests/17/blocks.test.js`

**Interfaces:**
- Consumes: Task 2 の `Stage`・`parse`・`collides(stage, p, x, y)`。
- Produces:
  - 定数 `R.PLATFORM = 4`・`R.MOVER = 5`・`R.WATER = 6`・`R.KEY = 7`・`R.KEYHOLE = 8`・`R.WATER_FALL = 2`・`R.MAX_KEYS = 30`・`R.JUMP_SPEED`・`R.WATER_JUMP_SPEED`（`jumpApex` で頂点が 32px になる初速。`JUMP_SPEED` と同じ二分探索で求める）。
  - 自機の状態 `p` に足す欄: `got: number`（取った鍵のビット。鍵の番号は `R.keysOf(stage)` の添字）、`open: boolean`（鍵穴が消えたか）。`resetPlayer(stage, p)` は `got = 0`・`open = false` にする。
  - `R.keysOf(stage) → number[]` — KEY のマスの番号（行優先の昇順）。`stage.keys` に覚えておき、2 回目からはそれを返す。
  - `step` は `stage.grid` を書き換えない。

規則（設計書 6.1・6.3〜6.5）:
- `collides`: 端・`BLOCK`・`!p.open` のときの `KEYHOLE` を壁とする。
- 下向きの縦移動で、足元（`y + HIT_BOTTOM`）が足場の上面をまたぎ、底辺（`x + HIT_LEFT`〜`x + HIT_RIGHT`）が足場の x 範囲と重なれば、上面にのせて止める（前の位置で足元が上面以下にあったときだけ）。接地判定も、足元が上面ちょうど（誤差 `EPS`）で底辺が重なれば接地とする。足場は `PLATFORM` のマス（上半分 32×16）と、Task 4 の移動プラットフォーム。
- tick の終わりに、当たり判定の三角形がプラットフォームの 32×16 か水のマスに重なっているか、プラットフォームに接地していれば `jumps = 0`。
- ジャンプの瞬間に水に触れていれば初速を `WATER_JUMP_SPEED` にする。重力を足した後、水に触れていて `vy > 0` なら `vy = WATER_FALL`。
- 鍵: 三角形がマス中央の 24×24 と重なったら、その鍵のビットを `got` に立てる。すべてのビットが立ったら `open = true`。鍵の判定は横移動・縦移動の 1px ごとの `touched` と同じ場所で行う。
- 取った鍵（`got` のビットが立った KEY）と、`open` のときの `KEYHOLE` は空きとして扱う。

- [ ] **Step 1: 失敗するテストを足す（`tests/17/blocks.test.js`）**

```js
const feet = (p) => p.y + R.HIT_BOTTOM;

test('静止プラットフォームには上から乗れる（上から下へは抜けない）', () => {
  const s = parse(['.....', '..S..', '.....', '..P..', '.....', '.....']);
  const { p, r } = stand(s, 90);
  assert.equal(r, null);
  assert.equal(p.grounded, true);
  assert.equal(feet(p), 3 * R.TILE);
  assert.equal(p.jumps, 0);
});

test('静止プラットフォームは横から通り抜ける', () => {
  const s = parse(['......', 'S.P...', 'BBBBBB']);
  const { p } = stand(s, 40, { right: true });
  assert.ok(p.x >= 3 * R.TILE);
});

test('下から跳ぶと通り抜け、通り抜けている間は 2 段ジャンプが戻り、上に乗れる', () => {
  const s = parse(['......', '......', '..P...', '......', '..S...', 'BBBBBB']);
  const p = R.resetPlayer(s, {});
  const inp = { left: false, right: false, jump: true, queue: R.JUMP_BUFFER };
  let resetInside = false;
  let second = false;
  for (let i = 0; i < 200; i++) {
    R.step(s, p, inp);
    if (p.y + 5 < 2 * R.TILE + 16 && feet(p) > 2 * R.TILE && p.jumps === 0) resetInside = true;
    if (!second && resetInside && p.vy >= 0) { second = true; inp.queue = R.JUMP_BUFFER; }
  }
  assert.equal(resetInside, true);
  assert.equal(p.grounded, true);
  assert.equal(feet(p), 2 * R.TILE);
});

test('水の中では落下速度が 2px/tick になる', () => {
  const s = parse(['..S..', '.....', '.....', '..W..', '..W..', '..W..', '..W..', '..W..', '.....']);
  const p = R.resetPlayer(s, {});
  const inp = { left: false, right: false, jump: false, queue: 0 };
  const vys = [];
  for (let i = 0; i < 80; i++) {
    R.step(s, p, inp);
    if (p.y + 5 > 3 * R.TILE + 32 && feet(p) < 8 * R.TILE) vys.push(p.vy); // 確実に水の中
  }
  assert.ok(vys.length > 5);
  assert.ok(vys.every((v) => v === 2));
});

test('水の中のジャンプは高さが 1 マスまでで、水に触れている間は何度でも跳べる', () => {
  assert.ok(Math.abs(R.WATER_JUMP_SPEED - 7.5) < 1); // 頂点 32px の初速（目安）
  const s = parse(['WWWWW', 'WWWWW', 'WWWWW', 'WWSWW', 'BBBBB']);
  const p = R.resetPlayer(s, {});
  const y0 = p.y;
  const inp = { left: false, right: false, jump: true, queue: R.JUMP_BUFFER };
  let minY = y0;
  for (let i = 0; i < 40; i++) { R.step(s, p, inp); minY = Math.min(minY, p.y); }
  assert.ok(y0 - minY <= 32 && y0 - minY >= 30);
  const q = R.resetPlayer(s, {});
  const jumpAt = (t) => t % 6 === 0;
  for (let i = 0; i < 60; i++) {
    R.step(s, q, { left: false, right: false, jump: true, queue: jumpAt(i) ? 1 : 0 });
    if (i > 0 && !q.grounded) assert.equal(q.jumps, 0); // 触れている間は tick の終わりに 0
  }
});

test('鍵を取ると消え、最後の鍵で鍵穴が消えて通れる', () => {
  const s = parse(['.........', 'S.K.H..G.', 'BBBBBBBBB']);
  const before = Uint8Array.from(s.grid);
  const { p, r } = stand(s, 200, { right: true });
  assert.equal(r, 'clear');
  assert.equal(p.got, 1);
  assert.equal(p.open, true);
  assert.deepEqual(s.grid, before);
});

test('鍵が残っていれば鍵穴は消えない', () => {
  const s = parse(['..........', 'S.K.H..G.K', 'BBBBBBBBBB']);
  const { p, r } = stand(s, 200, { right: true });
  assert.equal(r, null);
  assert.equal(p.open, false);
  assert.ok(p.x + 27 <= 4 * R.TILE);
});

test('鍵の無いステージの鍵穴は壁のまま', () => {
  const s = parse(['.......', 'S...H.G', 'BBBBBBB']);
  const { p, r } = stand(s, 200, { right: true });
  assert.equal(r, null);
  assert.ok(p.x + 27 <= 4 * R.TILE);
});

test('鍵の当たり判定はマス中央の 24×24', () => {
  const s = parse(['.....', '..K..', 'BBBBB']);
  const p = R.resetPlayer(Object.assign(s, { start: { c: 0, r: 1 } }), {});
  const still = { left: false, right: false, jump: false, queue: 0 };
  // 三角形の右の辺は、鍵の下端（y = 60）の高さで x + 25.3 にある
  p.x = 40; R.step(s, p, still);
  assert.equal(p.got, 0);
  p.x = 45; R.step(s, p, still);
  assert.equal(p.got, 1);
});

test('resetPlayer で取った鍵と鍵穴が初期状態に戻る', () => {
  const s = parse(['.........', 'S.K.H..G.', 'BBBBBBBBB']);
  const { p } = stand(s, 200, { right: true });
  R.resetPlayer(s, p);
  assert.equal(p.got, 0);
  assert.equal(p.open, false);
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test tests/17/blocks.test.js`
Expected: 新しいテストが FAIL

- [ ] **Step 3: 上の規則を core.js に実装する**

`touched` は今の戻り値（`'miss'` / `'clear'` / `null`）のまま、鍵の取得を副作用として行う（`p.got`・`p.open` を更新）。水に触れているかは `inWater(stage, p, x, y) → boolean`、足場に触れているかは `onPlatform(stage, p, x, y) → boolean`（重なりまたは接地）として core.js の中に置く（公開しなくてよい）。

- [ ] **Step 4: テストを走らせる**

Run: `node --test tests/17/blocks.test.js tests/17/regression.test.js tests/17/sections.test.js`
Expected: すべて PASS

- [ ] **Step 5: Commit**

```bash
git add examples/17/core.js tests/17/blocks.test.js
git commit -m "#17 Randactions 2: 静止プラットフォーム・水・鍵・鍵穴の物理を足す"
```

---

### Task 4: 移動プラットフォーム（core.js の step）

**Files:**
- Modify: `examples/17/core.js`
- Create: `tests/17/movers.test.js`

**Interfaces:**
- Consumes: Task 3 の `p.open`・足場の一方通行。
- Produces:
  - 自機の状態 `p` に足す欄: `mv: Int32Array(2 × movers.length)`（`[x0, dir0, x1, dir1, …]`。x は px、dir は -1 / 1）。`resetPlayer` が `stage.movers` から作る（`x = c * TILE`）。`stage.movers` が無ければ長さ 0。
  - 足場の y 範囲は `r * TILE`〜`r * TILE + 16`（上半分）。

規則（設計書 6.2）:
- 1 tick の順序: ①乗っている足場を調べる（足元が足場の上面ちょうどで底辺が重なる。複数なら最初のもの）→ ②すべての足場を動かす → ③①の足場が動いた分だけ自機を 1px ずつ横に運ぶ（`collides` なら止める）→ ④入力の横移動 → ⑤ジャンプ → ⑥縦移動。
- 足場を動かす: 次の位置（`x + dir × speed`）の 32×16 が、その行の `BLOCK`・`!p.open` の `KEYHOLE`・ステージの左右の端に重なるなら、その tick は動かずに向きだけ反転する。重ならなければ動く。ほかの足場・菱形・水・鍵・ゴールは無視する。
- 足場の動きは自機の位置によらない（`p.mv` と `p.open` と盤面だけで決まる）。Task 5 がこの性質を使う。

- [ ] **Step 1: 失敗するテストを書く（`tests/17/movers.test.js`）**

```js
const { R, parse } = require('./helpers.js');
const still = () => ({ left: false, right: false, jump: false, queue: 0 });
const run = (s, p, n, inp = still()) => { for (let i = 0; i < n; i++) R.step(s, p, inp); };

test('右向き Low は 1px/tick で進み、四角の手前で 1 tick 止まって反転する', () => {
  const s = parse(['S.....', 'B.M..B', 'BBBBBB'], [{ dir: 1, speed: 1 }]);
  const p = R.resetPlayer(s, {});
  run(s, p, 64);
  assert.deepEqual([...p.mv], [128, 1]);
  run(s, p, 1);
  assert.deepEqual([...p.mv], [128, -1]);
  run(s, p, 1);
  assert.deepEqual([...p.mv], [127, -1]);
});

test('High は 4px/tick で、ステージの端でも反転する', () => {
  const s = parse(['S...', '..M.', 'BBBB'], [{ dir: 1, speed: 4 }]);
  const p = R.resetPlayer(s, {});
  run(s, p, 8);
  assert.deepEqual([...p.mv], [96, 1]);
  run(s, p, 1);
  assert.deepEqual([...p.mv], [96, -1]);
});

test('1 マスの隙間では動かない', () => {
  const s = parse(['S..', 'BMB', 'BBB'], [{ dir: 1, speed: 4 }]);
  const p = R.resetPlayer(s, {});
  run(s, p, 30);
  assert.equal(p.mv[0], 32);
});

test('静止プラットフォーム・菱形・水・鍵はすり抜ける', () => {
  const s = parse(['S.......', '.MPDWK..', 'BBBBBBBB'], [{ dir: 1, speed: 1 }]);
  const p = R.resetPlayer(s, {});
  run(s, p, 160);
  assert.equal(p.mv[0], 32 + 160);
});

test('閉じた鍵穴では反転し、開いた鍵穴は通り抜ける', () => {
  const s = parse(['S......', '.M..H..', 'BBBBBBB'], [{ dir: 1, speed: 1 }]);
  const p = R.resetPlayer(s, {});
  run(s, p, 70);
  assert.ok(p.mv[0] <= 96);
  R.resetPlayer(s, p);
  p.open = true;
  run(s, p, 100);
  assert.equal(p.mv[0], 132);
});

test('乗っている自機を運び、壁に当たると自機だけ止まる', () => {
  // 自機は足場の上面（y = 96）に立って始まる。壁は自機と同じ行の 6 列目
  const s = parse([
    '........', '........', '.S....B.', '.M......', '........', '........',
  ], [{ dir: 1, speed: 2 }]);
  const p = R.resetPlayer(s, {});
  assert.equal(p.grounded, true);
  run(s, p, 30);
  const x0 = p.x;
  run(s, p, 10);
  assert.equal(p.x, x0 + 20);
  run(s, p, 30); // 70 tick 目: 足場は x = 172、自機は壁の手前（x = 165）で止まっている
  assert.ok(p.x + 27 <= 6 * R.TILE && p.x + 27 > 6 * R.TILE - 4);
  assert.ok(p.mv[0] > p.x); // 足場は先へ進んだ
});

test('resetPlayer で足場が初期位置に戻る', () => {
  const s = parse(['S.....', '..M...', 'BBBBBB'], [{ dir: 1, speed: 2 }]);
  const p = R.resetPlayer(s, {});
  run(s, p, 20);
  R.resetPlayer(s, p);
  assert.deepEqual([...p.mv], [64, 1]);
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test tests/17/movers.test.js`
Expected: FAIL

- [ ] **Step 3: 上の規則を core.js に実装する**

足場の一方通行・接触による 2 段ジャンプのリセットは、Task 3 の `PLATFORM` と同じ関数で、`p.mv` の位置の 32×16 も対象にする。

- [ ] **Step 4: テストを走らせる**

Run: `node --test tests/17/movers.test.js tests/17/blocks.test.js tests/17/regression.test.js`
Expected: すべて PASS

- [ ] **Step 5: Commit**

```bash
git add examples/17/core.js tests/17/movers.test.js
git commit -m "#17 Randactions 2: 移動プラットフォームの物理を足す"
```

---

### Task 5: 鍵と移動プラットフォームのある Check（core.js の solve・worker.js）

**Files:**
- Modify: `examples/17/core.js`（`search`）、`examples/17/worker.js`（コメントだけ）
- Create: `tests/17/solve2.test.js`

**Interfaces:**
- Consumes: Task 3・4 の `p.got`・`p.open`・`p.mv`。
- Produces: `R.solve(stage, maxPresses, maxStates)` の戻り値は #16 と同じ（回数・`Infinity`・`null`）。鍵が `MAX_KEYS` を超えるステージは `null`。`R.solveCuts` は今までどおり（生成のステージには鍵も足場も無い）。

方法（設計書 9.2・9.3）:
- 探索の状態に `got`（取った鍵のビット）と、足場全体の状態の番号 `mid` を足す。`open` は `got` から決まるので持たない。
- 鍵も足場も無いステージは、今の数値のキーのまま（生成の速さを変えない）。どちらかがあれば、キーを `` `${base}:${got}:${mid}` `` の文字列にする（`base` は今の数値のキー）。
- 足場の状態は自機によらないので、番号を振って遷移を覚える:

```js
// 足場全体の状態（p.mv の中身）に番号を振る。next[mid * 2 + (open ? 1 : 0)] に 1 tick 後の番号を覚える
const ids = new Map();   // p.mv を文字列にしたもの → 番号
const configs = [];      // 番号 → Int32Array
const next = [];
const intern = (mv) => {
  const k = mv.join(',');
  let id = ids.get(k);
  if (id === undefined) { id = configs.length; ids.set(k, id); configs.push(Int32Array.from(mv)); }
  return id;
};
```

  状態を広げるときは `p.mv.set(configs[mid])` してから `step` を呼び、`step` の後に `next` に覚えた番号があればそれを、無ければ `intern(p.mv)` を使って覚える（`open` は step の前の値で引く。足場は鍵を取る前に動くので）。

- [ ] **Step 1: 失敗するテストを書く（`tests/17/solve2.test.js`）**

```js
const { R, parse } = require('./helpers.js');

// ゴールを鍵穴で囲った部屋（右下）。鍵を全部取らないと入れない
test('鍵穴の先のゴールは、鍵が取れれば届く', () => {
  const s = parse(['...........', '...........', '.......HHH.', 'S..K...HGH.', 'BBBBBBBBBBB']);
  assert.ok(Number.isFinite(R.solve(s)));
});

test('閉じ込められた鍵しか無ければ、鍵穴の先のゴールには届かない', () => {
  const s = parse(['...........', '...........', '..BBB..HHH.', 'S.BKB..HGH.', 'BBBBBBBBBBB']);
  assert.equal(R.solve(s), Infinity);
});

test('取れない鍵があっても、鍵穴を通らずに行けるなら届く', () => {
  const s = parse(['..........', '..........', '..........', '..BBB.....', 'S.BKB...G.', 'BBBBBBBBBB']);
  assert.ok(Number.isFinite(R.solve(s)));
});

test('最後に取ると詰む鍵があれば届かない', () => {
  // 下の鍵は深さ 6 マス（2 段ジャンプの約 5 マスより深い）の穴の底。両方の鍵を取らないと鍵穴は開かない。
  // 「いずれかの鍵からゴールへ」だけを調べる方法では、上の鍵から行けるので誤って Clearable になる
  const s = parse([
    '............',
    '............',
    'S..K........',
    'BBBBBBB.BHHH',
    'BBBBBBB.B.G.',
    'BBBBBBB.BBBB',
    'BBBBBBB.BBBB',
    'BBBBBBB.BBBB',
    'BBBBBBBKBBBB',
    'BBBBBBBBBBBB',
  ]);
  assert.equal(R.solve(s), Infinity);
});

test('鍵穴が道中にあって初めて成り立つ配置も届く', () => {
  // 鍵は床から 2 段ジャンプでも届かない高さ。鍵穴（5 行目）に乗ってから跳ぶと届き、
  // 取ると足場の鍵穴もゴールを囲む鍵穴も消える
  const s = parse([
    '............',
    '....K.......',
    '............',
    '............',
    '............',
    '....H.......',
    '............',
    '..........HH',
    'S.........HG',
    'BBBBBBBBBBBB',
  ]);
  assert.ok(Number.isFinite(R.solve(s)));
});

test('跳べない幅でも、移動プラットフォームに乗れば届く', () => {
  // 床の間は 14 マス。足場は右の床の手前で反転する
  const rows = ['..................', 'S................G', 'BBM.............BB', '..................'];
  assert.ok(Number.isFinite(R.solve(parse(rows, [{ dir: 1, speed: 2 }]))));
  assert.equal(R.solve(parse(rows.map((l) => l.replace('M', '.')))), Infinity);
});

test('鍵が 31 個以上のステージは Too complex（null）', () => {
  const line = 'K'.repeat(31);
  const s = parse(['S' + '.'.repeat(30), line, 'B'.repeat(31)]);
  assert.equal(R.solve(s), null);
});
```

テストの盤面は、物理の値（1 回のジャンプで足元が 80px 上がる、2 段で約 160px・5 マス、横移動 4px/tick）を前提にしている。実装後に盤面の意図（コメント）どおりにならない場合は、意図を保ったまま盤面を直してよい。

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test tests/17/solve2.test.js`
Expected: FAIL

- [ ] **Step 3: `search` に上の方法を実装する**

状態の配列（`X`・`Y`・…）に `GOT`・`MID` を足す。`solveCuts` の `cuts` の分岐はそのまま残す。worker.js の冒頭コメントに、stage が `cols`・`rows`・`movers` を持つことを書き足す（Worker への受け渡しは structured clone なので、コードの変更は要らない）。

- [ ] **Step 4: テストを走らせる**

Run: `node --test tests/17/*.test.js`
Expected: すべて PASS（Extreme・基準値を含む）

- [ ] **Step 5: Commit**

```bash
git add examples/17/core.js examples/17/worker.js tests/17/solve2.test.js
git commit -m "#17 Randactions 2: Check を鍵と移動プラットフォームに対応させる"
```

---

### Task 6: カスタムの盤面（custom.js）

**Files:**
- Modify: `examples/17/custom.js`、`tests/17/custom.test.js`

**Interfaces:**
- Consumes: `R.EMPTY`〜`R.KEYHOLE`・`R.MAX_KEYS`。custom.js からは `R.COLS`・`R.ROWS` を初期値としてだけ使う。
- Produces（`self.RandactionsCustom`。以下 `C`）:
  - 型 `Custom` = `{ title: string, cols, rows, grid: Uint8Array(cols × rows)（GOAL 以外の値）, opts: Map<number（マスの番号）, { dir: 0 | 1, speed: 0 | 1 | 2 }>（MOVER のマスだけ）, start, goal, test }`。`dir` は 0 Left・1 Right、`speed` は 0 Low・1 Middle・2 High（コードと同じ番号）。
  - `C.TOOLS = ['block', 'diamond', 'platform', 'mover', 'water', 'key', 'keyhole', 'start', 'goal', 'test', 'erase']`、`C.TOOL_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'E']`（同じ順）。
  - `C.LIMITS = { minCols: 10, maxCols: 60, minRows: 10, maxRows: 40, title: 32 }`
  - `C.create(cols = 25, rows = 22) → Custom`、`C.clone(d)`、`C.same(a, b)`（title・大きさ・grid・opts・印のすべて）。
  - `C.apply(d, tool, c, r) → boolean` — #16 の規則に新しい道具を足す。ブロック 7 種は印のあるマスを飛ばす。`mover` は `opts` に `{ dir: 0, speed: 0 }` を入れる。MOVER を別の値で上書き・消したら `opts` から消す。`key` は鍵がすでに `R.MAX_KEYS` 個あれば置かない（false）。
  - `C.optionAt(d, c, r) → { dir, speed } | null`
  - `C.setOption(d, c, r, { dir, speed }) → boolean` — MOVER のマスの設定を変える。変わったら true。
  - `C.validTitle(t) → boolean` — 文字列で、コードポイント 32 以下、制御文字（`/\p{Cc}/u`）なし。
  - `C.resize(d, cols, rows) → boolean` — 左下を基準に大きさを変える。旧 (c, r) は新 (c, r + rows − d.rows)。範囲外に出たマス・設定・印は消える。範囲外の大きさ・整数でない値は何もせず false。
  - `createEditor` に足す: `ed.setOption(c, r, opt) → boolean`（1 手）、`ed.configure({ title, cols, rows }) → boolean`（タイトルと大きさを 1 手でまとめて変える。`validTitle` でない・大きさが範囲外なら何もせず false）。
  - `C.toStage(d, useTest = false) → Stage | null` — `{ cols, rows, grid, start, goal, movers, mode: 'custom' }`。grid は写しで、MOVER を EMPTY に、ゴールのマスを GOAL にする。`movers` は MOVER のマスを行優先の昇順に `{ c, r, dir: opt.dir ? 1 : -1, speed: [1, 2, 4][opt.speed] }`。
  - `C.checkLabel` は #16 のまま。`C.cellsBetween`・`C.clearAll`・`C.canPlay`・`C.canTest` も #16 のまま（`clearAll` はタイトルと大きさを残し、grid・opts・印を消す）。

- [ ] **Step 1: 失敗するテストを足す（`tests/17/custom.test.js`）**

#16 から複製したテストの `R.COLS`・`R.ROWS` は `d.cols`・`d.rows` に直す。そのうえで次を足す。

```js
test('道具は 11 個で、キーは 1〜0 と E', () => {
  assert.deepEqual(C.TOOLS, ['block', 'diamond', 'platform', 'mover', 'water', 'key', 'keyhole', 'start', 'goal', 'test', 'erase']);
  assert.deepEqual(C.TOOL_KEYS, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'E']);
});

test('移動プラットフォームは Left・Low で置かれ、上書きや消去で設定も消える', () => {
  const d = C.create();
  C.apply(d, 'mover', 3, 3);
  assert.deepEqual(C.optionAt(d, 3, 3), { dir: 0, speed: 0 });
  assert.equal(C.setOption(d, 3, 3, { dir: 1, speed: 2 }), true);
  assert.equal(C.setOption(d, 3, 3, { dir: 1, speed: 2 }), false);
  C.apply(d, 'water', 3, 3);
  assert.equal(C.optionAt(d, 3, 3), null);
  assert.equal(d.opts.size, 0);
});

test('鍵は 30 個まで', () => {
  const d = C.create();
  for (let i = 0; i < 30; i++) assert.equal(C.apply(d, 'key', i % 25, 1 + Math.floor(i / 25)), true);
  assert.equal(C.apply(d, 'key', 10, 10), false);
});

test('resize は左下を基準にし、はみ出したものを消す', () => {
  const d = C.create();
  C.apply(d, 'block', 0, 21);   // 左下
  C.apply(d, 'mover', 24, 21);  // 右下
  C.apply(d, 'start', 2, 0);    // 上
  assert.equal(C.resize(d, 20, 12), true);
  assert.deepEqual([d.cols, d.rows], [20, 12]);
  assert.equal(d.grid[11 * 20 + 0], R.BLOCK);
  assert.equal(d.opts.size, 0);
  assert.equal(d.start, null);
  assert.equal(C.resize(d, 9, 12), false);
  assert.equal(C.resize(d, 20, 41), false);
  assert.equal(C.resize(d, 20.5, 12), false);
});

test('configure はタイトルと大きさを 1 手で変え、Undo で戻る', () => {
  const ed = C.createEditor();
  C.apply(ed.data, 'mover', 1, 21);
  assert.equal(ed.configure({ title: 'Gate', cols: 30, rows: 22 }), true);
  assert.equal(ed.data.title, 'Gate');
  assert.equal(ed.undo(), true);
  assert.deepEqual([ed.data.title, ed.data.cols], ['', 25]);
  assert.equal(ed.configure({ title: 'x'.repeat(33), cols: 25, rows: 22 }), false);
  assert.equal(ed.configure({ title: 'a\nb', cols: 25, rows: 22 }), false);
  assert.equal(ed.configure({ title: '🔑'.repeat(32), cols: 25, rows: 22 }), true);
});

test('setOption は Undo の 1 手', () => {
  const ed = C.createEditor();
  ed.paint('mover', 2, 2);
  assert.equal(ed.setOption(2, 2, { dir: 1, speed: 1 }), true);
  ed.undo();
  assert.deepEqual(C.optionAt(ed.data, 2, 2), { dir: 0, speed: 0 });
});

test('toStage は大きさ・足場の一覧を持ち、MOVER のマスを空きにする', () => {
  const d = C.create(12, 10);
  C.apply(d, 'mover', 4, 5);
  C.setOption(d, 4, 5, { dir: 1, speed: 1 });
  C.apply(d, 'start', 0, 0);
  C.apply(d, 'goal', 11, 0);
  const s = C.toStage(d);
  assert.deepEqual([s.cols, s.rows], [12, 10]);
  assert.deepEqual(s.movers, [{ c: 4, r: 5, dir: 1, speed: 2 }]);
  assert.equal(s.grid[5 * 12 + 4], R.EMPTY);
  assert.equal(s.grid[11], R.GOAL);
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test tests/17/custom.test.js`
Expected: FAIL

- [ ] **Step 3: 上の Interfaces どおりに custom.js を実装する**

`createEditor` の履歴は今のまま `clone` の写しで持つ（opts も写す）。この時点では #16 の `encode` / `decode`（`RA1.`）は残しておく（Task 7 で置き換える）が、`decode` は `C.create()` の 25×22 で作るので動き続ける。

- [ ] **Step 4: テストを走らせる**

Run: `node --test tests/17/custom.test.js tests/17/code.test.js`
Expected: すべて PASS

- [ ] **Step 5: Commit**

```bash
git add examples/17/custom.js tests/17/custom.test.js
git commit -m "#17 Randactions 2: カスタムの盤面に新しい道具・設定・大きさ・タイトルを足す"
```

---

### Task 7: `RA2.` コード（custom.js）

**Files:**
- Modify: `examples/17/custom.js`
- Create: `tests/17/code2.test.js`
- Modify: `tests/17/code.test.js`（`RA1.` を読むテストだけを残し、書き出しのテストは消す）

**Interfaces:**
- Consumes: Task 6 の `Custom`・`validTitle`・`LIMITS`。
- Produces:
  - `C.encode(d) → Promise<string>` — 常に `RA2.`。
  - `C.decode(text) → Promise<Custom | null>` — `RA2.` と `RA1.` を読む。空白・改行は取り除いてから読む。読めなければ null（例外を投げない）。
  - `C.payloadOf(d) → object`・`C.fromPayload(obj) → Custom | null` — 圧縮の前後の JSON（テストと decode が使う）。

形式（設計書 8 章）: `'RA2.' + base64url(deflate-raw(UTF-8(JSON.stringify(payload))))`（パディングなし）。payload は `{ title, w, h, rows, start, goal, test }`。`rows` は h 個の配列で、各行は w 個のマス。マスは数値、MOVER だけ `[5, dir, speed]`。印は `[c, r]` か `null`。圧縮は `new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()`、展開は `DecompressionStream('deflate-raw')` で同じ形にする（ブラウザと Node 22 の両方で動く）。展開に失敗したら null。

`fromPayload` が null を返すもの: キーの欠け、`w`・`h` が整数でない・範囲外、行数・列数の不一致、マスが 0〜8 の整数でない、GOAL（3）、MOVER が配列でない・ほかの値が配列、`dir` が 0/1 以外・`speed` が 0/1/2 以外、鍵が `MAX_KEYS` を超える、印が範囲外・印どうしの重なり・印の下が空きでない、`validTitle` でないタイトル。

- [ ] **Step 1: 失敗するテストを書く（`tests/17/code2.test.js`）**

```js
const { R, C } = require('./helpers.js');
const sample = () => {
  const d = C.create(12, 10);
  d.title = 'Key gate';
  C.apply(d, 'block', 0, 9);
  C.apply(d, 'mover', 3, 6);
  C.setOption(d, 3, 6, { dir: 1, speed: 2 });
  C.apply(d, 'key', 5, 5);
  C.apply(d, 'start', 0, 8);
  C.apply(d, 'goal', 11, 2);
  return d;
};
const inflate = async (code) => {
  const b64 = code.slice(4).replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
  const out = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  return JSON.parse(out);
};
const pack = async (obj) => {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  const buf = await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
  return 'RA2.' + btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

test('RA2. の中身は設計書 8 章の形', async () => {
  const code = await C.encode(sample());
  assert.match(code, /^RA2\.[A-Za-z0-9_-]+$/);
  const p = await inflate(code);
  assert.equal(p.title, 'Key gate');
  assert.deepEqual([p.w, p.h, p.rows.length, p.rows[0].length], [12, 10, 10, 12]);
  assert.deepEqual(p.rows[6][3], [5, 1, 2]);
  assert.equal(p.rows[9][0], R.BLOCK);
  assert.deepEqual([p.start, p.goal, p.test], [[0, 8], [11, 2], null]);
});

test('読み書きで元に戻る（空白と改行は無視する）', async () => {
  const d = sample();
  const code = await C.encode(d);
  const back = await C.decode(`  ${code.slice(0, 20)}\n${code.slice(20)} `);
  assert.ok(C.same(back, d));
});

test('壊れたコードは null', async () => {
  const good = await inflate(await C.encode(sample()));
  const bad = [
    { ...good, w: 9 }, { ...good, h: 41 }, { ...good, rows: good.rows.slice(1) },
    { ...good, rows: good.rows.map((r, i) => (i ? r : [...r, 0])) },
    { ...good, rows: good.rows.map((r, i) => (i ? r : [3, ...r.slice(1)])) },
    { ...good, rows: good.rows.map((r, i) => (i !== 6 ? r : r.map((v) => (Array.isArray(v) ? [5, 2, 0] : v)))) },
    { ...good, title: 'x'.repeat(33) }, { ...good, start: [11, 2] }, { ...good, start: [12, 0] },
  ];
  for (const obj of bad) assert.equal(await C.decode(await pack(obj)), null);
  for (const text of ['', 'RA2.', 'RA2.@@@', 'RA2.AAAA', 'RA3.' + (await C.encode(sample())).slice(4), null]) {
    assert.equal(await C.decode(text), null);
  }
});

test('RA1. は 25×22・タイトル空で読める', async () => {
  const rows = new Uint8Array(144);
  rows[0] = 1; // (0, 0) が四角
  rows.set([2, 5, 255, 255, 255, 255], 138);
  const code = 'RA1.' + btoa(String.fromCharCode(...rows)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const d = await C.decode(code);
  assert.deepEqual([d.title, d.cols, d.rows], ['', 25, 22]);
  assert.equal(d.grid[0], R.BLOCK);
  assert.deepEqual(d.start, { c: 2, r: 5 });
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test tests/17/code2.test.js`
Expected: FAIL

- [ ] **Step 3: encode / decode を実装する**

#16 の `RA1.` の読み込みは `decodeRA1(code) → Custom | null`（同期）として残し、`decode` から呼ぶ。`tests/17/code.test.js` は `RA1.` の書き出し（`C.encode` が `RA1.` を返す前提）のテストを消し、壊れた `RA1.` を読まないテストを `await C.decode(...)` に直す。

- [ ] **Step 4: テストを走らせる**

Run: `node --test tests/17/code2.test.js tests/17/code.test.js tests/17/custom.test.js`
Expected: すべて PASS

- [ ] **Step 5: Commit**

```bash
git add examples/17/custom.js tests/17/code2.test.js tests/17/code.test.js
git commit -m "#17 Randactions 2: RA2. コードを足し、RA1. も読めるようにする"
```

---

### Task 8: 配色と描画（main.css・main.js）

**Files:**
- Modify: `examples/17/main.css`、`examples/17/main.js`、`examples/17/index.html`（タイトルのグリフと凡例の色クラスはそのまま。新しいトークンを使う）

**Interfaces:**
- Consumes: `Stage`（`cols`・`rows`・`movers`）、自機の状態 `player`（`got`・`open`・`mv`）、`R.keysOf`、`Custom`（`opts`）。
- Produces（main.js の中）: `drawStage(s, play, ox, oy, now, opt)` — `play` はプレイ中の自機の状態（取った鍵・鍵穴・足場の位置を描く）か null（エディタ・背景・画像。足場は置いた位置、鍵と鍵穴はすべて描く）。`opt = { arrows: boolean（足場の矢印）, still: boolean（アニメーションを止める）}`。Task 11 が同じ関数で画像を描く。

配色（設計書 10 章）: main.css の `:root` のトークンのうち、#16 で青系だったもの（`--bg`・`--ink`・`--muted`・`--blue*`・`--key-line`・`--dialog*`・`--panel*`・`--field`・`--grid`・`--edge`・`--block*`、CSS 本文の `rgba(37, 89, 214, …)`・`rgba(19, 34, 79, …)`・`rgba(10, 20, 52, …)`・`rgba(236, 239, 244, …)`・`#eef2fb`）を、彩度と明度を保ったまま色相を +130° 回した値にする（例: `--blue: #d6253c`・`--blue-hover: #c21d30`・`--blue-press: #9f1828`・`--bg: #f4ecee`・`--block: #d82f47`・`--block-fill: #fbdfe2`・`--dialog: #4f1318`）。トークン名の `--blue` は `--main` に改める。そのほか:
- `--player: #1b4cd4`（#16 のまま）
- `--diamond: #3d3d3d`（無彩色）
- `--goal: #2b9af3`（空色）、`--clear: #2b9af3`
- `--miss: #ff6a8d`（淡い赤）
- `--water: rgba(43, 154, 243, .28)`
- 新しいブロックの線（`--platform`・`--key`・`--keyhole`）は実装で決める。四角の赤・菱形のグレー・自機とゴールの青と見分けがつくこと。

描画（設計書 6 章の Graphics）:
- 静止・移動プラットフォーム: マスの上半分 32×16。左右は 1 本線、上下は二重線で、二重線の間以外を塗る。
- 移動プラットフォームの矢印（`opt.arrows` のとき）: 向きに合わせた山形を、速さ Low / Middle / High で 1 / 2 / 3 個、マスの下半分に描く。
- 水: マス全体を `--water` で塗る。
- 鍵: 鍵のアイコン。`now` で ±2px 上下にイージング（`Math.sin`）。`opt.still` か `prefers-reduced-motion: reduce` のときは揺らさない。取った鍵は描かない。
- 鍵穴: 四角ブロックの見た目の内側の線を、前方後円墳の形（上が円、下が台形）にして中を塗る。`play.open` なら描かない。
- ステージの大きさは `s.cols`・`s.rows` で描く（枠・グリッド・見える範囲）。エディタの視点 `cam` の範囲も `custom.data.cols * TILE` などにする。

- [ ] **Step 1: main.css のトークンを差し替える**

- [ ] **Step 2: main.js の描画を差し替える**

`C`（色の表）に新しいトークンを足し、上の `drawStage` にする。プレイ中は `drawStage(stage, player, …)`、エディタは `drawStage(Custom.toStage 相当の盤面, null, …, { arrows: true })` にする（エディタはスタートが無くても描けるよう、`toStage` ではなく `custom.data` から直接描いてよい）。

- [ ] **Step 3: 画面で確かめる**

Node で次の盤面の `RA2.` コードを作り（`C.encode`）、Load code から読み込む: 12×10、床、静止プラットフォーム・右向き High の移動プラットフォーム・水 2 マス・鍵・鍵穴・スタート・ゴール。Playwright で次を確かめ、スクリーンショットを見る。
1. タイトル画面のボタン・背景が赤系で、自機のグリフは青。
2. エディタで、新しいブロックがそれぞれ設計書どおりの形で描かれ、移動プラットフォームに右向きの山形が 3 個ある。
3. メニューの Play で、足場が動き、鍵が揺れ、鍵を取ると鍵と鍵穴が消える。
4. Replay で鍵と鍵穴が戻る。
5. 12×10 のステージの外側にグリッドが描かれていない。

- [ ] **Step 4: テストが壊れていないことを確かめる**

Run: `node --test tests/17/custom.test.js tests/17/blocks.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add examples/17/main.css examples/17/main.js examples/17/index.html
git commit -m "#17 Randactions 2: 配色を赤系にし、新しいブロックを描く"
```

---

### Task 9: エディタとメニュー（index.html・main.js・main.css）

**Files:**
- Modify: `examples/17/index.html`、`examples/17/main.js`、`examples/17/main.css`

**Interfaces:**
- Consumes: Task 6 の `C.TOOLS`・`C.TOOL_KEYS`・`ed.setOption`・`ed.configure`・`C.optionAt`・`C.LIMITS`、Task 7 の非同期の `C.encode` / `C.decode`。

内容（設計書 7.3・7.4・12 章）:
- 道具バー: `C.TOOLS` の順に 11 個のボタン。`data-tool` は道具名、キーの表示は `C.TOOL_KEYS`、`title` は `Block`・`Diamond`・`Platform`・`Moving platform`・`Water`・`Key`・`Keyhole`・`Start`・`Goal`・`Test start`・`Eraser`。ヒントは「WASD Scroll · Right-click Settings」。キー入力は `Digit1`〜`Digit0`・`Numpad1`〜`Numpad0`・`KeyE`。
- 右ボタン: 消しゴムではなくなる。MOVER のマスなら設定パネル（`#mover-panel`）をそのマスの右横（はみ出すなら左横）に出す。中身は「Direction」の `Left` / `Right`、「Speed」の `Low` / `Middle` / `High` のトグルボタン（`aria-pressed`）。押すと `custom.setOption` して保存する。パネルの外を押す・Esc でパネルを閉じる。外を押したときはそのクリックで塗らない。パネルが出ている間は WASD・数字キー・E・Enter・Ctrl+Z を受けない。MOVER 以外のマスでは何もしない。ドラッグ中の右ボタンは無視する。
- 「Stage」ボタン（Undo・Clear の次）: ダイアログ（`#stage-dialog`、`role="dialog"`）に `Title`（`maxlength` に頼らず `C.validTitle` で判定）・`Width`・`Height`（`type="number"`、`min`/`max` は `C.LIMITS`）と `Apply`・`Cancel`。Apply は `custom.configure(...)` が true なら閉じて保存し、false なら閉じずに入力欄の下に `Width 10–60, height 10–40, title up to 32 characters.` を出す。Esc は Cancel と同じ。ダイアログ中は編集のキーを受けない。
- メニュー: 見出しの下にステージのタイトル（`#menu-stage-title`。空なら `(Untitled)`、ロード中のステージが無ければ隠す）。ボタンは `Play`・`Edit`/`Create new`・`Show code`・`Load code`・`Save image`（`data-menu="image"`。Task 11 まで押しても何もしない）・`Back to title`。`Save image` は `Show code` と同じ条件で押せる。
- 保存と読み込み: `save()` は `await C.encode(custom.data)` を localStorage に書く（書いている途中で次の save が来たら、最後のものが残るように番号で古い書き込みを捨てる）。起動時は `C.decode(localStorage...)` を待ってから `custom` を作る。待っている間に Custom Mode を押されたら、読み込みが終わってからメニューを開く。Show code は `await C.encode`、Load code は `await C.decode`。

- [ ] **Step 1: index.html の要素を足す**

- [ ] **Step 2: main.js の入力・保存・メニューを直す**

- [ ] **Step 3: main.css にパネルとダイアログの見た目を足す**

#16 の結果ダイアログと編集バーの見た目に揃える。

- [ ] **Step 4: 画面で確かめる**

Playwright で次を確かめる。盤面の中身は、ページの中で `await RandactionsCustom.decode(localStorage['randactions2-custom'])` を読んで調べる。
1. localStorage に壊れた値（`'RA2.xxxx'`）を入れて開くと、Custom Mode のメニューが「No stage loaded.」になり、コンソールにエラーが出ない。
2. ページを開いた直後（100ms 以内）に Custom Mode を押しても、保存済みのステージがメニューに出る（タイトルの表示で確かめる）。
3. Create new → キー 4 で移動プラットフォームを置く → 右クリックでパネルが出る → `Right`・`High` を押す → 盤面の opts が `{ dir: 1, speed: 2 }` になり、Ctrl+Z を 1 回押すと（パネルを閉じてから）`{ dir: 0, speed: 0 }` に戻る。
4. パネルを開いたまま D・3・Enter を押しても、視点・道具・画面が変わらない。パネルの外のマスを左クリックするとパネルが閉じ、そのマスは塗られない。四角の上で右クリックしても何も出ず、四角も消えない。
5. Stage ダイアログで Width に `61`、`9`、空欄、`12.5` を入れて Apply → 閉じずに案内が出て、大きさは変わらない。タイトルに 33 文字を入れても同じ。`Gate`・`30`・`15` で Apply → メニューに「Gate」と出て、盤面が 30×15 になる。Undo で元に戻る。
6. 30×15 にした盤面で、視点を WASD で端まで動かしたとき、ステージの右端・下端より先へ大きく行き過ぎない（#16 と同じく中心がステージの範囲内）。
7. Show code のコードを Load code に貼ると同じ盤面になる。#16 の Show code で得た `RA1.` のコードも読める。

- [ ] **Step 5: Commit**

```bash
git add examples/17/index.html examples/17/main.js examples/17/main.css
git commit -m "#17 Randactions 2: エディタの道具・右クリックの設定・Stage ダイアログ・メニューのタイトルを足す"
```

---

### Task 10: ポーズ（index.html・main.js・main.css）

**Files:**
- Modify: `examples/17/index.html`、`examples/17/main.js`、`examples/17/main.css`

内容（設計書 7.2）:
- 画面の値に `pause` を足す。ポーズのダイアログ（`#pause`）は結果ダイアログと同じ見た目で、文言は `Paused`、ボタンは `Resume` と `Back to title`（難易度から）/ `Back to menu`（メニューの Play から）。
- プレイ中の Esc: `playFrom` が `mode`・`custom` ならポーズ、`test` ならすぐエディタへ（今のまま）。ポーズ中の Esc は Resume。
- ポーズ中は tick を進めない（`frame` の `screen === 'play'` の条件で止まる）。描画はプレイ中の最後の姿のまま。
- Resume: `releaseAll()` 相当で `input` をすべて離し、押しっぱなしのキーは離すまで無視する（エディタの `stale` と同じ仕組みを使う）。`acc = 0` にしてから `show('play')`。
- 左下のボタン（`#play-back`）: `mode`・`custom` のプレイでは「Pause (Esc)」でポーズを開く、`test` では「Back to editor」。難易度のプレイでも表示する。
- ダイアログのフォーカスは、#16 の結果ダイアログと同じくダイアログ自体に置く（押しっぱなしのスペースでボタンが押されないように）。

- [ ] **Step 1: 要素と画面の切り替えを実装する**

- [ ] **Step 2: 画面で確かめる**

Playwright で次を確かめる。
1. Easy のプレイで Esc → 「Paused」と `Resume`・`Back to title` が出る。1 秒待っても自機の位置（`player` はページから見えないので、スクリーンショットの比較）が変わらない。
2. Esc をもう一度押すとプレイに戻る。D を押したまま Esc → Esc で戻ったとき、D を離して押し直すまで自機が動かない。
3. 菱形も穴も無いカスタムステージ（床とスタートとゴールを鍵穴で囲ったもの）をメニューの Play で遊び、左下の「Pause (Esc)」→ `Back to menu` でメニューに戻れる。
4. Test play で鍵を取ってから Esc でエディタに戻り、もう一度 Test play すると、鍵と鍵穴が戻っている。
5. Test play で Esc を押すと、ポーズを経ずにエディタに戻る。

- [ ] **Step 3: Commit**

```bash
git add examples/17/index.html examples/17/main.js examples/17/main.css
git commit -m "#17 Randactions 2: プレイ中の Esc でポーズできるようにする"
```

---

### Task 11: 画像の保存（main.js）

**Files:**
- Modify: `examples/17/main.js`

**Interfaces:**
- Consumes: Task 8 の `drawStage(s, null, ox, oy, now, { arrows: true, still: true })` と `drawMarks`、Task 9 のメニューの `data-menu="image"`。
- Produces: `imageFileName(title) → string`（main.js の中）— タイトルから `\/:*?"<>|` と制御文字を除き、前後の空白と末尾のピリオドを削って `.png` を付ける。空になったら `untitled.png`。

内容（設計書 11 章）:
- 別の canvas（`document.createElement('canvas')`）に等倍（1 マス 32px、dpr は掛けない）で描く。大きさは幅 `cols × 32`、高さ `40 + rows × 32`。上の 40px はタイトルの帯（`--bg` で塗り、`--ink` の 600 18px の Chakra Petch でタイトルか `(Untitled)` を左寄せ、左 12px）。その下にステージ全体と印（スタート・テスト開始位置・ゴール）、移動プラットフォームの矢印。ゴールの輪は描かない。
- `canvas.toBlob(..., 'image/png')` → `URL.createObjectURL` → `<a download>` を押して保存 → URL を解放する。フォントが読み込まれていなくても描けるよう、描く前に `document.fonts.ready` を待つ。

- [ ] **Step 1: 実装する**

- [ ] **Step 2: 画面で確かめる**

Playwright（`acceptDownloads: true`）で、Task 8 の 12×10 のステージ（タイトル `Key gate`）を読み込み、メニューの Save image を押す。
1. ダウンロードのファイル名が `Key gate.png`。
2. 画像の大きさが 384×360。
3. 画像を開いて見ると、タイトルの帯・ステージ・印・矢印が描かれ、カーソルの枠が無い。
4. タイトルを空にすると `untitled.png` になる。
5. スタートもゴールも無いステージでも保存できる。

- [ ] **Step 3: Commit**

```bash
git add examples/17/main.js
git commit -m "#17 Randactions 2: カスタムステージを PNG で保存できるようにする"
```

---

### Task 12: 仕上げの確認

**Files:**
- Modify: 必要に応じて `examples/17/index.html`（冒頭の説明コメント）、`examples/17/main.js`（冒頭のコメント）

- [ ] **Step 1: 冒頭のコメントを #17 の内容にする**

index.html の冒頭コメントと main.js・core.js・custom.js の冒頭コメントに、新しい画面（`pause`）・ブロック・コード形式・画像の保存を書き足す。

- [ ] **Step 2: すべてのテストを走らせる**

Run: `node --test tests/17/*.test.js`
Expected: すべて PASS

Run: `node --test tests/16/*.test.js`
Expected: すべて PASS（#16 が変わっていないこと）

Run: `git diff --stat main -- examples/16 tests/16`
Expected: 出力なし

- [ ] **Step 3: 画面を通しで確かめる**

Playwright で、タイトル → Easy で 1 回遊ぶ → Esc でポーズ → Back to title → Custom Mode → Create new → 新しいブロックをすべて置く → Stage でタイトルと大きさを変える → Check → Test play → Back to menu → Show code → Load code → Save image を通し、コンソールにエラーが出ないことを確かめる。スクリーンショットをユーザーに送る。

- [ ] **Step 4: Commit と push**

```bash
git add examples/17
git commit -m "#17 Randactions 2: 説明のコメントを更新する"
git push
```

PR（[KashiroHeart/ysn-sandbox#28](https://github.com/KashiroHeart/ysn-sandbox/pull/28)）の説明を、実装の内容に合わせて更新する。
