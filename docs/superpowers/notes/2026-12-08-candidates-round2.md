# 型の候補 2 回目: サンプル図から（2026-12-08）

ユーザーのサンプル図（2026-12-08）を、型の書き方に起こしたものです。Custom Mode の「Load code」で読み込んで遊べます。どれも 25×22 の中央に型だけを置いたステージで、S がスタート、G がゴールです。

段階は変形ごとに手で決めます（2026-12-08 のユーザー判断）。「段階の案」は、サンプル図の想定難易度をそのまま書き写したものです。「判定をお願いします」とあるものは、どの段階にするかを決めてください。

「参考の実測の幅」は、同じ向きを押し続け・折り返しは 1 回までの測り方で、押す時期・離す時期を独立に ±r tick ずらしても必ずクリアできる 2r+1 です。止まる・真上に跳んでから横へ動くといった操作を含まないので、段階を決めるのには使いません（形が変わっていないことの確かめに使います）。

**結果（2026-12-08）**: すべて採った。段階は skywalk-3・skywalk-4 が Extreme の難配置、rise-p が Extreme の癒し区間。overhang-1x2 は Extreme の癒し区間（平均の難しさが上がったので下げた）で、今の overhang の形をこれに置き換えた。core.js の SECTIONS では wall・slit・skywalk・vjump・rise・overhang の変形として入っている。入れるときに、rise・rise-p・overhang-1x2・overhang-1x2d は入口の足場を左へ 2 マス延ばした（入口の真上が壁で、ほかの足場から跳び乗る空間がなく、盤面のどこにも置けなかった。下のコードは延ばす前の形）。

記号: E 入口の足場、X 出口の足場、= 四角、# 菱型、p 静止プラットフォーム、o 本体（必ず通る空間）、. 空けておくマス、S 着地場所、G ゴール、- 型の外。

全体で変えたところ:

- 穴の下は、ほかのものが置かれないよう 1 行空けておく（今の型と同じ決まり）。
- 「超過」とあった V Jump +1・V Jump +2・Thrill Fall・Overhang +3x3・Overhang Platform は起こしていません。
- ネズミ返し（overhang-*）は折り返し専用で、ゴール G は返しの上です。実際のステージでは、返しに乗ったあと壁の上の X に跳び乗って逆向きへ進みます。

### wall-3x2

- 元のサンプル図: Diamond Wall 3x2（想定 Hard 癒）
- 段階の案: Hard 癒し / Extreme 使わない
- 変えたところ: 穴の下を 1 行空けておく行を足した
- 参考の実測の幅: 0（止まって真上に跳んでから右へ動く操作を入れると 5）

```
......
..oo..
..oo..
..##..
..##..
S.##.G
EE..XX
--..--
```

```
RA2.7dCxCsJAEATQX5GpR3BXLdxfOa44NERhSSC3coLk3y2sLAWLCGGKYYrXzBNxC-9gOJfhsmnFfbt_KIgG0yNxhakS09gqLKUdv0zmav7SKHWRRigfvbTfVvN7k4kaZQpYOlEkE_1YHJbk8J7R1YANd_f5BQ
```

### wall-4x2

- 元のサンプル図: Diamond Wall 4x2（想定 Hard 難・Extreme 癒）
- 段階の案: Hard 難配置 / Extreme 癒し
- 変えたところ: 本体の上に空けておく行を 1 行、穴の下に 1 行足した
- 参考の実測の幅: 0

```
......
..oo..
..oo..
..##..
..##..
..##..
S.##.G
EE..XX
--..--
```

```
RA2.7dCxCsJAEATQX5GpR8gtscj-ynHFoSERlgRyKyeI_57CyjKghRKmGKZ4zTzgV7ceinOeLoeazY7tXUBUqJyIESpCLHMt0Bgbbkzibn7SCOVvTGB462_-tpvPm0QUz4tDY8cgiRjmbNAY2tf0vjh0upk9Vw
```

### slit-3

- 元のサンプル図: Diamond Gate 2x3（想定 Hard 難・Extreme 癒）
- 段階の案: Hard 難配置 / Extreme 癒し
- 変えたところ: 穴の下を 1 行空けておく行を足した
- 参考の実測の幅: 7

```
------
..##..
..oo..
..oo..
..oo..
S.##.G
EE..XX
--..--
```

```
RA2.7Y-xCsJAEER_RaYewV21cH_luOLQEANLArmVFOK_p0hlKQRJEaYYpngw743owhsY7qV_HKp3cTyDmGB6JZ4wVWIcpgpL6cQfk7kzqzJK3ey3f_gI5au35rMz6zOZqFHGgKUbRTLRDsVhSS7LjKYGrH-5f2Y
```

### slit-2

- 元のサンプル図: Diamond Gate 2x2（想定 Extreme 難）
- 段階の案: Hard 使わない / Extreme 難配置
- 変えたところ: 穴の下を 1 行空けておく行を足した
- 参考の実測の幅: 1

```
------
..##..
..##..
..oo..
..oo..
S.##.G
EE..XX
--..--
```

```
RA2.7c-xCsJAEATQX5GpR3CXWLi_clxxaIiBJYHcSgrJv6ewshSCpAhTDFO8Yt6IPryF4V6Gx6l6H2cFMcP0SjxhqsQ0zhWW0oU_JvMwmxql_sXs9Y9Qvnpvfw6zvclEjTIFLN0okoluLA5L0nxmtDVgw8t9WQE
```

### skywalk-3

- 元のサンプル図: Platform Skywalk を 3 枚に縮めたもの（想定なし）
- 段階の案: 判定をお願いします（使わない / Extreme 癒し / Extreme 難配置）
- 変えたところ: プラットフォームを 5 枚から 3 枚に
- 参考の実測の幅: 1

```
..#####..
..opppo..
..ooooo..
..ooooo..
S.#####.G
EE.....XX
--.....--
```

```
RA2.7Y8xCsJAFESvIlOPkF2NyL_KssWiwUg-CWS_LEG8u6BglyJdkPCqVzyGecLupg0El9Rfd7mbStJufwBRIL4mWoj3xDiUDAmh4kIit2am8T-W7Bw__MMfRzdra_izNWtpIpEtjQYJZ7oqErchKSS401etyQbpH6qvNw
```

### skywalk-4

- 元のサンプル図: Platform Skywalk を 4 枚に縮めたもの（想定なし）
- 段階の案: 判定をお願いします（使わない / Extreme 癒し / Extreme 難配置）
- 変えたところ: プラットフォームを 5 枚から 4 枚に
- 参考の実測の幅: 1

```
..######..
..oppppo..
..oooooo..
..oooooo..
S.######.G
EE......XX
--......--
```

```
RA2.7Y8xCsJAFESvIlOPkF2iwr_KssWiQSWfBLJfFgne3UKLFEG0UiG86hWPYUbY2bSBYJ-6wyq315K0XdcgCsRviBPEe2LoS4aEUPFDIpdmtvET3t-pn_z_H0f30r_9Z2l-p4lEtjQYJOzoqkgc-6SQ4LYPtSYbpLuo3u4
```

### skywalk-5

- 元のサンプル図: Platform Skywalk（想定 Extreme 難）
- 段階の案: Hard 使わない / Extreme 難配置
- 変えたところ: 入口・出口の行の長さをほかの行に合わせ（穴 7 マス）、穴の下を 1 行空けておく行を足した
- 参考の実測の幅: 0（3 回押す台本は測っていない）

```
..#######..
..opppppo..
..ooooooo..
..ooooooo..
S.#######.G
EE.......XX
--.......--
```

```
RA2.q1YqySzJSVWyUkpOzEtRKM6uLE_MydY1VdJRKleyMjLVUcpQsjIy0lEqyi8vVrKKjjbQIRHG6ozqwarHCAUSa48JHA51_xjqGOoQEBlycTqqhzZ6YnWUiksSi0qUrKLNdQwNYnWU0vMTc5Ssog2h3JLU4hIlq7zSnJxaAA
```

### vjump

- 元のサンプル図: V Jump（想定 Extreme 難）
- 段階の案: Hard 使わない / Extreme 難配置
- 変えたところ: なし
- 参考の実測の幅: 9

```
.........
...###...
...###...
....#....
S.oo#oo.G
EE.ooo.XX
--#ooo#--
--#.=.#--
```

```
RA2.7c0xCsJAEIXhq8irp9gZUGSusmyxaFDDJpHsxBTi3QXthAQDSarwF8MrPuYJu1kqoDjF-rx7lF11B6GHyp5whYoQ2qbPUO8dTSzQZmY18ml544bEbIaJB9fYH_m5_xqeaEbbzIomELLF1qD-SOwC4dLEBPV8-E4rskHrLqXXGw
```

### rise

- 元のサンプル図: Rise Up（想定 Hard 癒）
- 段階の案: Hard 癒し / Extreme 使わない
- 変えたところ: 入口を左下に移し、入った向き（右）のまま右上へ抜けるようにした（Hard には折り返し専用の型を置かないため）
- 参考の実測の幅: 1（段ごとに 1・1・3）

```
#....
=oooG
=o#XX
=ooo=
=ooo=
==#o=
=ooo=
=ooo=
=o#==
.ooo.
Sooo.
EEEE.
```

```
RA2.7dC9CsJAEATgV5Gpp8ge_sC-ynHFoYcGjgTuVlKI7y6KpT8kGEghU23xMctcYK3lBMU-dodVaWsCMUDdhjhBnSNKP1So9w1HJvBv3hg3wchE4yiv7Zee-Y08dljmb-N3-5gfGnlm7p5lmEBUi8WgXhrKNhDHPub7ueYuEJaqQbtzztcb
```

### rise-p

- 元のサンプル図: Rise Up (Platform)（想定 Extreme 癒 or 難）
- 段階の案: 判定をお願いします（Extreme 癒し / Extreme 難配置）
- 変えたところ: 入口を左下に移し、入った向きのまま右上へ抜けるようにした
- 参考の実測の幅: 3（段ごとに 3・5・5）

```
#.....
=#oooG
=oopXX
=oo#=-
=poo=-
=#oo=-
=oop=-
.oo#.-
Sooo.-
EEEE.-
```

```
RA2.7dDBCsIwDAbgV5H_HGEtFTGvUnooWnRQNmkjO8jeXYQJHlZdxZsSCLl8JH-ukFZiAGPvu8MqtTmszyAMYL0hnMBaE1I_ZLC1DVWWo7-ZNfoDo16rgrl3Q2qalhs9L4rGPNm6PHXmkWe5aaY8NX97U4XbVOnPX93za8YRsvgkYLsjZRzh2PsItsrQ1hEkZAF3lxjHGw
```

### overhang-1x1

- 元のサンプル図: Overhang +1x1（想定 Extreme 癒 or 難）
- 段階の案: Hard 使わない / Extreme 難配置（折り返し専用）
- 変えたところ: 返しの左の壁を四角だけで 3 段立て、その上に出口 X（L の字）。入口を 2 マス左へ延ばした（X が型の左端だと、型の左の外から 2 段ジャンプで X に届く）。四角の壁の上に菱型を重ねると、菱型の脇の四角の角に立てて X に届くので重ねない
- 参考の実測の幅: 3

```
........
..X.....
..=.....
..=Goo..
..===o..
S...oo..
EEEE....
........
```

```
RA2.7dFBCsIwFATQq8isR_AHBP1XCVkEDa0QEki-VpDe3RMoCBVdlFk_BmYesIvlBMUplvOm3lIbYxm2chcQE9TtiRHqHNHq1KHe7_hhAlezoJG_NvLaLbSBvG_5-T-r-YYJRLfYDOoPFAnEUGOGehEeA2GpG7Rcc56f
```

### overhang-1x2

- 元のサンプル図: Overhang +1x2（想定 Extreme 癒）
- 段階の案: Hard 使わない / Extreme 癒し（折り返し専用）
- 変えたところ: 返しの左の壁の上に出口 X（L の字）。今の overhang とほぼ同じ形（今の overhang は Extreme の難配置として置いている）
- 参考の実測の幅: 3

```
......
X.....
=Goo..
===o..
..oo..
S.oo..
EE....
......
```

```
RA2.7dFBCsIwFATQq8isR-gPCPqvErIIGlohJJB8rSDe3RtUBFGEMuu3mJk77Gw5QXGM5bSp19SmWMat3ByIGep2xAR1jmh17lDvB76ZwNV8zMjXjCy5H2-w2OjvPl3NaxOIbrEZ1B8oEoixxgz1MnAfCEvdoOWS8-MJ
```

### overhang-1x2d

- 元のサンプル図: Overhang +1x2 Diamond（想定 Extreme 難）
- 段階の案: Hard 使わない / Extreme 難配置（折り返し専用）
- 変えたところ: 返しの左の壁の上に出口 X（L の字）
- 参考の実測の幅: 1

```
.......
X......
=G.oo..
===#o..
...oo..
.S.oo..
=EE....
.......
```

```
RA2.7dHBCsIwEATQX5E5r9BdEMr-Ssgh2NAWQgLJagXx34t4VwQRhTKnObzD7lxhs6UIxTHkYVfOsU4hj3u-yADCApUDYYKKEGpZGtS5jt6Mp818zPDXzD3yoz_gZzf93aabeW08oVmoBnXcEbMnjCWkR-09wWIzaD6ldFsB
```

