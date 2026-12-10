# #17 Randactions 2 ステージ生成の刷新 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 難易度の割り当てを 1 段上げ（Easy ← 今の Hard、Hard ← 今の Extreme − ネズミ返し＋型）、Extreme を「幅 3 の難配置・水と静止プラットフォームの型・折り返しの鍵とゴールを囲む鍵穴」で作り直す。

**Architecture:** 区間の型（`SECTIONS`）に実測の幅を持たせ、難易度ごとの幅の帯（`bands`）から段階（難配置 / 癒し区間）を決める（2026-12-08 から、段階は変形ごとに手で書く。Task 8 の注記）。今の `buildExtreme` を Hard と Extreme が共用する `buildSections(rng, m)` にし、設定（`MODES.hard` / `MODES.extreme`）だけで振る舞いを変える。型の候補は検証用のスクリプトで幅を測り、`RA2.` コードでユーザーに遊んでもらってから採る。

**Tech Stack:** 素の JavaScript（ビルドなし）、Web Worker。テストは Node 22 の `node --test`。

**Spec:** [`../specs/2026-12-07-randactions2-generation-design.md`](../specs/2026-12-07-randactions2-generation-design.md)（以下「設計書」）。前提として [#16 Extreme の設計](../specs/2026-11-26-randactions-extreme-design.md)（以下「#16 設計書」）

## Global Constraints

- ブランチは `claude/stage-generation-algorithm-iy0jqz`。PR は [KashiroHeart/ysn-sandbox#29](https://github.com/KashiroHeart/ysn-sandbox/pull/29)（ドラフト）。型が出そろって受け入れ基準を満たすまで main へ入れない。
- AGENTS.md に従う。ビルド工程・パッケージマネージャー・外部ライブラリは入れない。`examples/16/` と `tests/16/` は変えない。
- ステージの大きさ 25×22、物理（`step`）、到達判定（`search`）、Custom Mode、コード形式は変えない。
- 幅は #16 設計書 5 章の物差し（押す・離す・2 回目・切り返しの時期を独立に ±r tick ずらしても必ずクリア。幅 = 2r+1）。
- 幅の帯: Hard は難配置 3〜5・癒し区間 9〜11、Extreme は難配置 3・癒し区間 5〜7。
- 新しいブロック（静止プラットフォーム・水・鍵・鍵穴）は Extreme でだけ使う。移動プラットフォームは生成に出さない。
- 鍵は Extreme の折り返しにだけ、上限 3 個。鍵穴はゴールを囲む。
- テストは `tests/17/` に置き、Node 22 の組み込みだけを使う。全体は `node --test tests/17/*.test.js`（生成のテストがあるので数分。タイムアウトを 10 分にする）。
- 手で走らせるスクリプト（`windows-slow.js`・`stats.js`・`lab.js`）は `.test.js` で終わらせない。
- コメントは日本語で、今の core.js の書き方に合わせる。識別子は英語。画面内の文言は英語。
- コミットメッセージは `#17 Randactions 2: <内容>` にし、末尾にそのセッションで指示された帰属行を付ける。

## Review Focus

1. 最後の区間が折り返し専用の型で、鍵の置き場所とゴールが同じマスになる → 期待: その出口には鍵を置かず、ゴールは置ける。→ Task 4 のテスト「鍵とゴールは重ならない」。
2. 鍵をすべて取らずにゴールへ触れる抜け道（ゴールの斜め下から跳び込むなど） → 期待: 鍵を盤面から消したステージはクリアできない。→ Task 4 のテスト「鍵が無ければゴールに届かない」。
3. Hard の生成待ちの間に Easy / Extreme を押す → 期待: それぞれ自分の Worker で用意され、Hard を待たない。→ Task 3 の確認。
4. Extreme の癒し区間に使える型が少ない間（hop の g=4 だけ）に、「同じ種類を続けない」規則で並びが作れず固まる → 期待: `planSections` が有限回で並びを返す。→ Task 2 のテスト「並びはいつも規則を満たす」を Extreme の設定でも 2000 シード回す。
5. 水・プラットフォームを含む型を左右反転・ステージの端に置く → 期待: どちら向きでも幅が変わらない。→ Task 8 で、今の「各型は左右どちら向きでも…」のテストに新しい型も載る。

## ファイル構成

| ファイル | 役割 |
|---|---|
| `examples/17/core.js` | `MODES`・`SECTIONS`（幅つき）・`tierOf`・`planSections`・`buildSections`・`generateStage`・`demoStage` |
| `examples/17/main.js`・`index.html`・`worker.js` | Worker を難易度ごとに 1 つ（main.js）。コメントの更新 |
| `tests/17/helpers.js` | `snapshot`・`stageFromRows`（新しい記号）・`runPlan`（押下 n 回）・`measure`（windows-slow.js から移す）・`checkComposition(list, m)` |
| `tests/17/regression.test.js`・`fixtures/easy-hard.json` | Easy・デモが今の Hard・Easy と同じ盤面 |
| `tests/17/plan.test.js`・`build-extreme.test.js`→`build-sections.test.js`・`extreme.test.js`→`generate-sections.test.js` | Hard / Extreme の並び・組み立て・生成 |
| `tests/17/keys.test.js`（新規） | 鍵と鍵穴 |
| `tests/17/sections.test.js` | 型の決まりと幅（`widths` から r を出す） |
| `tests/17/lab.js`（新規）・`tests/17/candidates.js`（新規） | 型の候補の幅・抜け道・`RA2.` コードを出す |
| `tests/17/stats.js`・`windows-slow.js` | Hard / Extreme の受け入れ基準の集計、幅の実測 |

---

### Task 1: Easy に今の Hard を割り当てる

**Files:**
- Modify: `examples/17/core.js`（`MODES`・`demoStage`・`self.Randactions`）
- Modify: `tests/17/helpers.js`（`snapshot`）、`tests/17/regression.test.js`、`tests/17/make-snapshot.js`、`tests/17/fixtures/easy-hard.json`
- Test: `tests/17/regression.test.js`、`tests/17/worker.test.js`

**Interfaces:**
- Produces: `MODES.easy`（今の `MODES.hard` の値そのまま）、`MODES.demo`（今の `MODES.easy` の値そのまま。`demoStage` だけが使う）。`generateStage('easy', seed)` は今の `generateStage('hard', seed)` と同じ結果。
- Produces: `snapshot()` は `{ build: { demo, easy }, generate: { easy } }` を返す（各値の形は今と同じ）。

- [ ] **Step 1: 失敗するテストを書く**

`regression.test.js` を、今の基準値との対応で比べる形にする。

```js
test('Easy は今の Hard、デモは今の Easy と同じステージを作る', () => {
  const old = require('./fixtures/easy-hard.json');
  const now = snapshot();
  assert.deepEqual(now.build.easy, old.build.hard);
  assert.deepEqual(now.build.demo, old.build.easy);
  assert.deepEqual(now.generate.easy, old.generate.hard);
});
```

`snapshot()` は `build` を `['demo', 'easy']`（`R.MODES[mode]` で `buildStage`）、`generate` を `['easy']` で作る。

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test tests/17/regression.test.js`
Expected: FAIL（`MODES.demo` が無い）

- [ ] **Step 3: `MODES` を付け替える**

`MODES.easy` ← 今の `hard` の中身、`MODES.demo` ← 今の `easy` の中身。`demoStage` は `MODES.demo` を使う。`MODES.hard` は Task 2 で区間の型の設定に置き換えるので、ここでは今の `MODES.extreme` を複製した値を仮に入れ、`generateStage` の分岐（今の `mode === 'extreme'`）を `m.sectioned` で判定するように変え、`MODES.hard`・`MODES.extreme` に `sectioned: true` を付ける。コメント（「難易度」の見出し）を新しい割り当てに直す。

- [ ] **Step 4: 通ることを確かめる**

Run: `node --test tests/17/regression.test.js tests/17/worker.test.js`
Expected: PASS

- [ ] **Step 5: 基準値を新しい形で書き直す**

Run: `node tests/17/make-snapshot.js`。`regression.test.js` を `assert.deepEqual(snapshot(), require('./fixtures/easy-hard.json'))` に戻し、ファイル名とテスト名を `fixtures/easy-demo.json`・「Easy とデモは基準値と同じステージを作る」に直す（`make-snapshot.js` の出力先も）。古い `easy-hard.json` は消す。再び `node --test tests/17/regression.test.js` が PASS。

- [ ] **Step 6: コミット**

---

### Task 2: 型に幅を持たせ、Hard と Extreme で組み立てを共用する

**Files:**
- Modify: `examples/17/core.js`（`MODES.hard`・`MODES.extreme`・`SECTIONS`・`planSections`・`buildExtreme`→`buildSections`・`generateStage`・`self.Randactions`）
- Modify: `tests/17/helpers.js`（`checkComposition`）
- Rename/Modify: `tests/17/build-extreme.test.js` → `tests/17/build-sections.test.js`、`tests/17/extreme.test.js` → `tests/17/generate-sections.test.js`
- Modify: `tests/17/plan.test.js`、`tests/17/sections.test.js`、`tests/17/stats.js`、`tests/17/windows-slow.js`

**Interfaces:**
- Produces: `SECTIONS[kind] = { turn: boolean, variants: string[][], widths: number[] }`。`widths[i]` は `variants[i]` の実測の幅。`tier` は持たない。今の値: drop `[3]`、hop `[3, 3, 5]`、capped `[3, 3, 3]`、overhang `[3]`、gate `[9, 9, 9]`、roomy `[9, 11]`（#16 設計書 6 章の実測値）。
- Produces: `tierOf(width: number, m) -> 'hard' | 'relief' | null`（`m.bands.hard` / `m.bands.relief` の閉区間に入るか）。
- Produces: `variantsFor(kind, tier, m) -> number[]`（その難易度・段階で使える変形の添字。型が新しいブロックを含み `m.special` が偽なら空）。
- Produces: `MODES.hard` / `MODES.extreme` の共通の項目: `sectioned: true`、`bands`、`hard: [min, max]`、`relief: [min, max]`、`run`（難配置を続けられる数）、`turnRate`（折り返し専用の型を狙う割合）、`maxTurns`（折り返し専用の型の上限）、`special`（新しいブロックの型を使うか）、`keys`（鍵の上限）。ほかは今の `MODES.extreme` の項目（`firstRow`・`firstLen`・`stepDy`・`gap`・`len`・`links`・`attempts`・`floor`・`side`・`pillars`・`diamonds`・`nearPath`・`maxTries`・`budgetMs`）。
- Produces: `buildSections(rng, m) -> stage | null`（今の `buildExtreme` の一般化。`stage.sections[i]` は今の項目に加えて `tier` をその難易度で決まった値で持つ）。`buildExtreme` は消す。
- Produces: `generateStage` は `m.sectioned` なら `buildSections` と `solveCuts` を使い、`stage.valid` を付ける（Hard も）。
- Produces: `checkComposition(list, m)`（helpers.js）。数の範囲は `m.hard`・`m.relief`、続けられる数は `m.run`、折り返し専用の型は `m.maxTurns` 個まで。

設定値:

| 項目 | Hard | Extreme |
|---|---|---|
| `bands` | `{ hard: [3, 5], relief: [9, 11] }` | `{ hard: [3, 3], relief: [5, 7] }` |
| `hard` / `relief` / `run` | `[3, 5]` / `[1, 2]` / `2` | `[3, 5]` / `[1, 2]` / `3`（ユーザー了承。設計書 15 章） |
| `turnRate` / `maxTurns` | `0` / `0` | `0.25` / `1`（今の `overhangRate`） |
| `special` / `keys` | `false` / `0` | `true` / `3` |
| そのほか | 今の `MODES.extreme` の値 | 今の `MODES.extreme` の値 |

- [ ] **Step 1: 失敗するテストを書く**

- `plan.test.js`: 2000 シードで `planSections(rng, MODES.hard)` と `planSections(rng, MODES.extreme)` が `checkComposition(plan, m)` を満たし、折り返し専用の型を含まない。Hard の種類の集合は `['capped', 'drop', 'gate', 'hop', 'roomy']`、難配置の数の集合は `[3, 4, 5]`。Extreme は難配置の数の集合が `[3, 4, 5]`、癒し区間の種類が `['hop']`（今の型のうち幅 5〜7 は hop の g=4 だけ）。`checkComposition` の既存の表のテストは `MODES.hard` を渡す形にし、`run: 3` のとき難配置 3 連続を許し 4 連続を `hard-run` にするケースを足す。
- `tierOf` のテスト（`plan.test.js` に）: `tierOf(5, MODES.hard) === 'hard'`、`tierOf(5, MODES.extreme) === 'relief'`、`tierOf(9, MODES.extreme) === null`、`tierOf(7, MODES.hard) === null`。
- `build-sections.test.js`: 今の `build-extreme.test.js` の 4 つのテストを、Hard と Extreme それぞれ 400 シードで回す。「ネズミ返しだけが向きを変える」は「`turn` の型だけが向きを変える」にし、Hard には `turn` の型が出ないことも確かめる。置いた区間の変形の幅が `tierOf(width, m) === section.tier` を満たすことも確かめる。
- `generate-sections.test.js`: 今の `extreme.test.js` の 2 つのテストを Hard と Extreme の両方で。Hard も `valid === true`（シード 1, 2、`budgetMs: Infinity`）。
- `sections.test.js`: `PLANS` の幅の下限 r を、`tier` ではなく `(SECTIONS[kind].widths[i] - 1) / 2` から出す（今の 1 と 4 の代わり）。`widths.length === variants.length` も確かめる。本体の有無は「どちらかの難易度で難配置になる変形には本体がある」に直す（幅 3〜5 は本体あり、9 以上は本体なし）。

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test tests/17/plan.test.js tests/17/build-sections.test.js tests/17/sections.test.js`
Expected: FAIL（`tierOf`・`buildSections` が無い）

- [ ] **Step 3: core.js を変える**

`SECTIONS` から `tier` を外して `widths` を足す。`planSections` は種類の候補を `variantsFor(kind, tier, m).length > 0` かつ `!turn` で選び、難配置の数の上限を `Math.min(m.hard[1], m.run * (relief + 1))`、規則の判定の「3 連続」を「`m.run + 1` 連続」にする。直前と同じ種類を除くと候補が残らないときは、段階の並びから引き直す（引き直しは 100 回まで。それでも作れなければ「同じ種類を続けない」を外したその回の並びを返す）。`buildSections` の `tryKind` は `variantsFor(kind, item.tier, m)` の変形だけを試し、折り返し専用の型は `m.turnRate` と `m.maxTurns` で使い（候補は `turn: true` で `variantsFor(kind, 'hard', m)` が空でない種類からシャッフルして試す）、置いた区間に `tier` を記録する。`placeSection` の `tier: def.tier` は呼び出し側から渡す。`stats.js` は引数でモードを受け（`node tests/17/stats.js <hard|extreme> [シード数]`）、ネズミ返しの割合の基準を外す。`windows-slow.js` は表示と判定に `widths` と Hard / Extreme の帯を使う。

- [ ] **Step 4: 通ることを確かめる**

Run: `node --test tests/17/*.test.js`（10 分）
Expected: PASS

- [ ] **Step 5: 集計を見る**

Run: `node tests/17/stats.js hard 30` と `node tests/17/stats.js extreme 30`。Hard は今の Extreme の基準（valid 90% 以上・中央値 10 秒以下・最大 25 秒以下）を満たすこと。Extreme の結果は記録だけする（癒し区間の型が足りないので、基準は Task 9 で満たす）。数値をコミットメッセージに書く。

- [ ] **Step 6: コミット**

---

### Task 3: Worker を難易度ごとに 1 つにする

**Files:**
- Modify: `examples/17/main.js:4,139-180`（`GROUP`・`workers`・コメント）、`examples/17/index.html:19`（コメント）、`examples/17/worker.js`（コメントだけ）

**Interfaces:**
- Consumes: なし（`generateStage(mode, seed)` は今のまま）。
- Produces: `GROUP = { easy: 0, hard: 1, extreme: 2 }`、`workers` は 3 つ。

- [ ] **Step 1: 変える**

`GROUP` と `workers` の長さを 3 にし、コメントを「Hard と Extreme は作るのに時間がかかるので、難易度ごとに別の Worker で作る」に直す。

- [ ] **Step 2: 画面で確かめる**

リポジトリの直下で `python3 -m http.server 8017` を立て、`http://localhost:8017/examples/17/` を Playwright（1280×800）で開く（#17 のページは末尾スラッシュ付きの URL とファイルだけを使うので、http.server で開ける）。確かめること:
1. 開いてすぐ Hard を押し、直後に Esc → Back to title → Easy を押すと、Easy が 1 秒以内に始まる（Hard の生成に待たされない）。
2. 3 つの難易度がどれも始まり、コンソールにエラーが無い。
スクリプトはスクラッチパッドに置く。

- [ ] **Step 3: `node --test tests/17/worker.test.js` が PASS することを確かめてコミット**

---

### Task 4: Extreme の折り返しに鍵を置き、ゴールを鍵穴で囲む

**Files:**
- Modify: `examples/17/core.js`（`makeBuilder` の `snapshot`/`restore`、`buildSections`）
- Create: `tests/17/keys.test.js`
- Modify: `tests/17/stats.js`（鍵の数・鍵穴の囲みの集計と基準）

**Interfaces:**
- Consumes: `buildSections(rng, m)`、`MODES.extreme.keys`（Task 2）。
- Produces: `stage.turns: { c, r }[]`（折り返しの場所。鍵を置いたかどうかに関わらず全部）。鍵は `grid` の `KEY`、鍵穴は `KEYHOLE`。

規則（設計書 6 章を具体化したもの）:
- 折り返しの場所: (a) `tryItem` で `nextPlat` が進めず向きを変えた足場 `p`、(b) 区間を後ろ向き（`dd === -d`）に置いた起点の足場 `p`、(c) `turn` の型の出口の足場。
- 鍵のマス: (a)(b) は足場 `p` の、来た向きの側の端の 1 つ上（`d > 0` なら `p.c + p.len - 1`、`d < 0` なら `p.c`。行は `p.r - 1`）。(c) は出口の足場の、`exitDir` と逆の側の端の 1 つ上。そのマスが `EMPTY` でなければ置かない。
- 最後の区間の出口（ゴールの足場）は折り返しの場所に数えない。
- 数: 折り返しが `m.keys` より多ければ、`rng` でシャッフルして `m.keys` 個を選ぶ。`m.keys === 0`（Hard）なら記録だけして置かない。
- 鍵穴: 鍵を 1 つ以上置いたときだけ、ゴールの 8 近傍のうち `EMPTY` のマスをすべて `KEYHOLE` にする。
- 鍵と鍵穴は `decorate` の前に置き、`keep` にする。折り返しの記録は `snapshot`/`restore` で一緒に戻す。

- [ ] **Step 1: 失敗するテストを書く**

`keys.test.js`（Extreme は `buildSections(makeRng(seed), MODES.extreme)` を 400 シード、Hard も 400 シード）:
- 「Hard には鍵も鍵穴も無い」。
- 「Extreme の鍵は 3 個まで、折り返しの数を超えない」: `keysOf(s).length <= Math.min(3, s.turns.length)`。
- 「折り返しのある Extreme には鍵がある」: `s.turns.length > 0` のステージの 95% 以上で鍵が 1 個以上（置き場所がふさがっている場合を許す）。
- 「鍵とゴールは重ならない」: 鍵のマスはどれも `s.goal` と違う。
- 「鍵穴はゴールの 8 近傍の空きを埋める」: 鍵のあるステージで、ゴールの 8 近傍に `EMPTY` が無い。
- 「鍵が無ければゴールに届かない」: `generateStage('extreme', seed, { budgetMs: Infinity })` のシード 1, 2 で鍵のあるものについて、盤面の `KEY` を `EMPTY` にしたステージの `solve` が `Infinity`。鍵があるままなら有限。

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test tests/17/keys.test.js`
Expected: FAIL（`turns` が無い）

- [ ] **Step 3: `buildSections` に鍵と鍵穴を足す**

- [ ] **Step 4: 通ることを確かめる**

Run: `node --test tests/17/*.test.js`（10 分）
Expected: PASS

- [ ] **Step 5: 生成時間を測る**

Run: `node tests/17/stats.js extreme 30`。`stats.js` に「鍵の数の分布」「折り返しのあるステージのうち鍵のある割合」「鍵のあるステージのうちゴールが囲まれている割合（100% が基準）」を足しておく。生成時間の中央値・最大を Task 2 の Extreme と比べ、コミットメッセージに書く。大きく伸びた（中央値が 1.5 倍を超えた）ときは、`keys` を 2 にした値も測って両方を記録する（どちらにするかは Task 9 で決める）。

- [ ] **Step 6: コミット**

---

### Task 5: 型の候補を測る道具

**Files:**
- Modify: `examples/17/core.js`（`placeSection` の記号）
- Modify: `tests/17/helpers.js`（`stageFromRows`・`runPlan`・`hypercubeFails`・`measure`）、`tests/17/windows-slow.js`（`measure` を helpers から使う）
- Create: `tests/17/candidates.js`、`tests/17/lab.js`
- Test: `tests/17/sections.test.js`（記号）、`tests/17/lab-tools.test.js`（新規）

**Interfaces:**
- Produces: 型の記号に `~`（水）、`w`（水で、本体）、`p`（静止プラットフォーム）を足す。`placeSection` は `~`・`w`→`WATER`、`p`→`PLATFORM` を置き、置く先は四角と同じく `free` であること。`w` は本体（`body`）にも入る。`stageFromRows` も同じ。`cut` のとき `w` は菱型にする。
- Produces: `runPlan(stage, plan, dir)` の `plan` は `[t1, h1, t2, h2, …, tn, hn]`（偶数長、押下 n 回）か、その末尾に切り返しの tick `u` を 1 つ足した奇数長。今の 2・4・5 要素の台本はそのまま同じ意味。
- Produces: `measure(rows, grid, dir = 1) -> { width, center }`（windows-slow.js から helpers.js へ移す。`grid` は台本の各要素の候補値の配列の配列で、長さは任意）。
- Produces: `candidates.js` は `module.exports = [{ name, intent: 'hard' | 'extreme', rows, grid, note }]`。`note` は意図した操作（日本語 1 行）。
- Produces: `node tests/17/lab.js [name ...]` は候補ごとに次を 1 行ずつ表示する: 名前、`solve` の押下回数、`measure` の幅と中心の台本、抜け道（`cut` のステージの `solve` が `Infinity` なら `no-bypass`）、左右反転でも幅が同じか、`RA2.` コード。コードは 25×22 の空のステージに型を中央（`stageFromRows(rows, floor((25 - w) / 2), 6)`）に置き、`S` をスタート、`G` をゴールにした `C.create()` の盤面を `C.encode` したもの。タイトルは `cand <name>`（32 文字まで）。

- [ ] **Step 1: 失敗するテストを書く**

`lab-tools.test.js`:
- `runPlan` の偶数長 6 要素（押下 3 回）が、手で組んだ「水の中で 3 回跳んで登る」小さな型（3 段の水の柱の上に出口の足場）でクリアする。台本は Step 3 で求めた値を書き込む。
- `stageFromRows` が `~`・`w`・`p` を `WATER`・`WATER`・`PLATFORM` にし、`w` を `body` に入れ、`cut` で `w` を菱型にする。
- `measure` が `SECTIONS.drop.variants[0]` で幅 3、`SECTIONS.gate.variants[0]` で幅 9 を返す（今の windows-slow.js の格子を使う。数十秒かかるので、このテストだけは `{ timeout: 600000 }`）。

`sections.test.js` の記号の正規表現を `/^[EX=#o.SG\-~wp]+$/` にする。

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test tests/17/lab-tools.test.js`
Expected: FAIL

- [ ] **Step 3: helpers.js・core.js・lab.js を書く**

`candidates.js` は空の配列で始め、`lab.js` の動作確認用に上の「水の中で 3 回跳ぶ」型を 1 つだけ入れておく。

- [ ] **Step 4: 通ることを確かめる**

Run: `node --test tests/17/lab-tools.test.js tests/17/sections.test.js` と `node tests/17/lab.js`
Expected: PASS。`lab.js` が 1 行を出し、出た `RA2.` コードを `C.decode` で読み戻せる（Step 1 のテストに足す）。

- [ ] **Step 5: コミット**

---

### Task 6: Hard 向けの型の候補（四角と菱型）→ ユーザーの確認

**Files:**
- Modify: `tests/17/candidates.js`
- Create: `docs/superpowers/notes/2026-12-07-candidates-hard.md`

**Interfaces:**
- Consumes: `lab.js`・`measure`（Task 5）。

設計書 5.1 章の数に届くように候補を作る。Hard の難配置は今 3 種（drop・hop・capped）なので 3 種以上、Hard の癒し区間は今 2 種（gate・roomy）なので 1 種以上、それぞれ 2〜4 通りの変形を持たせる。四角と菱型だけで、Extreme でも使えるよう、幅 3 の変形を含めるとよい。出発点の案（採るかどうかは測ってから）:
- 縦穴（落ちながら空中ジャンプで横穴へ抜ける）
- 菱型にはさまれた 2 マスの隙間を、小ジャンプで抜ける
- 段差の連続（小ジャンプを続ける。天井を菱型で塞ぐ）
- 切り返し（ジャンプ中に逆向きへ戻って下段へ。overhang とは違う形のもの）
- 癒し区間: 広い穴と、穴の上の 1 マスの菱型

- [ ] **Step 1: 候補を書き、`node tests/17/lab.js` で測る**

各候補が満たすこと: `solve` が有限、`no-bypass`（癒し区間は不要）、左右で幅が同じ、幅が Hard か Extreme の帯のどれかに入る、本体の周り 8 マスが型の中、幅は 10 列以下を目安。満たさないものは直すか捨てる。

- [ ] **Step 2: 一覧を書く**

`docs/superpowers/notes/2026-12-07-candidates-hard.md` に、候補ごとに: 名前、型の行（コードブロック）、幅（とどの難易度・段階に入るか）、意図した操作、`RA2.` コード。

- [ ] **Step 3: コミットして push し、ユーザーに一覧を渡して止まる**

ユーザーが Custom Mode で遊び、候補ごとに「採る / 直す / 捨てる」を返す。画像で傾向が示されたら候補に起こして Step 1 から繰り返す。返事が来るまで Task 7 に進んでよいが、Task 8 には進まない。

---

### Task 7: Extreme 向けの型の候補（水・静止プラットフォーム・折り返し）→ ユーザーの確認

**Files:**
- Modify: `tests/17/candidates.js`
- Create: `docs/superpowers/notes/2026-12-07-candidates-extreme.md`

**Interfaces:**
- Consumes: Task 6 と同じ。

設計書 5.1・5.2 章に沿って、水・静止プラットフォームを含む型を 6〜8 種と、Extreme の癒し区間（幅 5〜7）を 2 種以上作る（今は hop の g=4 だけ）。難配置はすべて幅 3。折り返し専用の型（`turn`）も 1〜2 種作る。出発点の案:
- 水の柱を、刻みの細かいジャンプで登る（天井と左右を菱型で絞る）
- 水の中を一定の速さで落ちながら、菱型の間を横へ抜ける
- 天井の下に並べた静止プラットフォームを、連打で渡る
- 下から静止プラットフォームをすり抜けて乗り、すぐ跳ぶ
- 水から出る瞬間の小ジャンプで、低い天井の下の足場へ

- [ ] **Step 1〜3: Task 6 と同じ（一覧は `candidates-extreme.md`）**

水の中で何度も跳ぶ型は、`grid` の次元が増えて測定が重くなる。台本の各要素の候補を、意図した操作のまわり ±10 tick 程度に絞って測る。

---

### Task 8: 採った型を SECTIONS に入れる

**2026-12-08 の変更（ユーザー判断）:** 段階は幅から決めず、変形ごとに `tiers`（Hard・Extreme の順に 1 文字ずつ。h = 難配置、r = 癒し区間、- = 使わない）で手で書く。`MODES` の `bands` と `special`、`tierOf`、型の `widths`・`extreme` はなくし、実測の幅はテストの `PLANS` に移す。難配置に使う変形（h を含む）は本体を持ち抜け道がなく、癒し区間にしか使わない変形は本体を持たない。水・静止プラットフォームを含む変形は Hard の段階を - にする。Task 8 は 1 回目の候補で採った型（Hard の候補すべてと、column・float・hops・perch）で行い、2 回目の候補（サンプル図から）はユーザーの判断のあとで同じ手順で足す。2 回目の候補はすべて採り（2026-12-08）、wall・slit・skywalk・vjump・rise を足し、overhang を 3 変形（頭上 2 マスは Extreme の癒し区間）に置き換えた。折り返し専用の型も癒し区間として置けるようにし、テストの台本に `{ first, jumps, moves }`（止まる・何度も向きを変える）の形を足した。

**Files:**
- Modify: `examples/17/core.js`（`SECTIONS`）、`tests/17/sections.test.js`（`PLANS`）、`tests/17/plan.test.js`・`build-sections.test.js`（種類の集合）
- Modify: `tests/17/candidates.js`（採った候補は消す）

**Interfaces:**
- Consumes: Task 6・7 でユーザーが採ると返した候補だけ。
- Produces: `SECTIONS` に新しい種類（`widths` つき）。`PLANS` に、`lab.js` が出した中心の台本。

- [ ] **Step 1: 失敗するテストを書く**

`sections.test.js` の「種類と変形の数は台本の表と合う」に新しい種類の `PLANS` を足す（core.js にまだ無いので FAIL）。`plan.test.js` の種類の集合を、Hard と Extreme で使えるようになる種類に直す。

- [ ] **Step 2: 失敗を確かめる** — `node --test tests/17/sections.test.js tests/17/plan.test.js` が FAIL

- [ ] **Step 3: `SECTIONS` に足す**

型の上に、今の型と同じ書き方で 1〜2 行のコメント（何をさせる型か）を付ける。

- [ ] **Step 4: 通ることを確かめる**

Run: `node --test tests/17/*.test.js`（10 分）と `node tests/17/windows-slow.js`（数分。全部 `ok`）
Expected: PASS

- [ ] **Step 5: 5.1 章の最低数を確かめる**

Hard・Extreme それぞれで、難配置に使える種類が 6 種以上、癒し区間に使える種類が 3 種以上あること（`plan.test.js` に「使える種類の数」のテストとして足す）。届かなければ Task 6・7 に戻って候補を足す。

- [ ] **Step 6: コミット**

---

### Task 9: 受け入れ基準に合わせて調整し、仕上げる

**2026-12-10 の最終レビューでの変更:** 鍵の上限は 1 個（Task 2 の表・Task 4 の「3 個まで」から変更。設計書 15 章）。生成の時間の上限は「経過時間＋最も遅かった候補 1 つの時間」で判断する。ゴールの隣に水・静止プラットフォームがある候補と、前の区間の中に鍵穴が入る候補は捨てる。

**Files:**
- Modify: `examples/17/core.js`（`MODES.hard`・`MODES.extreme` の調整できる値）、`tests/17/stats.js`
- Modify: `docs/superpowers/specs/2026-12-07-randactions2-generation-design.md`（末尾に「実装時の変更」の章）、`examples/17/core.js` 冒頭・`index.html` のコメント

- [ ] **Step 1: 集計する**

Run: `node tests/17/stats.js hard 30` と `node tests/17/stats.js extreme 30`。基準（設計書 10 章）: valid 90% 以上、中央値 10 秒以下、最大 25 秒以下、難配置に使える種類のどれも 8% 以上のステージに出る（2026-12-08 に 15% から下げた。設計書 15 章）。Extreme は、折り返しのあるステージの鍵の割合と、鍵のあるステージでゴールが囲まれている割合（100%）。

- [ ] **Step 2: 満たさなければ調整する**

相談なしに動かしてよいのは、設計書 7 章の範囲の区間の数（Extreme の難配置の下限は 3 以上、続けられる数は 3 以上）、鍵の上限、状態数の上限（`solveCuts` の `maxStates`）、候補数（`maxTries`）、時間の上限（`budgetMs`。25 秒の基準の内側で）、寄り道・飾りの量、`turnRate`・`maxTurns`。これで満たせなければ、数値を添えてユーザーに相談して止まる。

- [ ] **Step 3: 全体のテストと画面の確認**

`node --test tests/17/*.test.js` が PASS。Task 3 の Step 2 と同じ方法で 3 つの難易度を 2 回ずつ遊び始め、Extreme で鍵・鍵穴が描かれていること、コンソールにエラーが無いことを確かめる（スクリーンショットを 1 枚ずつ見る）。

- [ ] **Step 4: 文書を直す**

設計書の末尾に「15. 実装時の変更（日付）」として、調整した値と、設計書と違うことになった点を書く。core.js の「難易度」「区間の型」の見出しのコメントと、index.html の冒頭コメントを新しい割り当てに合わせる。

- [ ] **Step 5: コミットして push する**
