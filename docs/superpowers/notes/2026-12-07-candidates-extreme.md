# Extreme 向けの型の候補（2026-12-07）

Custom Mode の「Load code」で読み込んで遊べます。どれも 25×22 の中央に型だけを置いたステージで、S がスタート、G がゴールです。
幅は「押す時期・離す時期をそれぞれ独立に ±r tick ずらしても必ずクリアできる」最大の r から 2r+1 で測った値（右向き。左右反転でも同じ幅を確かめています）。
どれも水か静止プラットフォームを使うので、Extreme だけで使います。Hard 候補（skip・hole・shaft・notch・pillar・window・stairs）は Extreme でも同じ幅で使えます。

記号: E 入口の足場、X 出口の足場、= 四角、# 菱型、~ 水、w 水（本体）、p 静止プラットフォーム、o 本体（必ず通る空間）、. 空けておくマス、S 着地場所、G ゴール、- 型の外。

名前の数字は穴や間隔の幅で、同じ名前の頭（pool・column・perch・ledge・steps・sink）は 1 つの種類の変形としてまとめる想定です。

- 難配置の種類: pool（水の池から小ジャンプで上がる）、column（水の柱で落下を遅らせる）、perch（穴の中の静止プラットフォーム）、ledge（静止プラットフォームから 1 段下へ）、steps（静止プラットフォーム 2 つ）、sink（水の柱→静止プラットフォーム）の 6 種
- 癒し区間の種類: pond（天井の無い池）、float（水の柱で 1 段下へ）、hops（静止プラットフォーム→水の柱）、perch-23-up（perch の変形だが幅 5）

## 折り返し専用の型（未達）

今ある overhang（ネズミ返し）のほかに、出口へ跳ぶ途中で向きを変える型を 4 案（菱型の壁で折り返す型 2 つ、水の池・静止プラットフォームを使う型 1 つずつ）試しましたが、採れるものは作れませんでした。

- 出口が入口より 4 段上だと、型の左の外（前の区間の上）を 2 段ジャンプで真上に登れば出口に届き、本体を通らない抜け道になる
- 5 段上にすると 2 段ジャンプでは届かず解けない
- 途中に静止プラットフォームを置いて 5 段上にすると、抜け道は無くなるが幅が 1 tick しかない

折り返しは overhang だけのまま進め、型を思いつけば後から足せます。

## 難配置（幅 3）

### pool-3

- 操作: 水の池に入り、水の中の低いジャンプで、低い天井の下の 1 段上の出口へ上がる（1 回）
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [29,10]

```
---.###.---
....ooo....
....ooo...G
S...oooXXXX
EEEEwww=---
---=====---
```

```
RA2.7ZAxCsJAFESvIlOP4K5o9F9l2WLRoMInK9kvKYJ3F6J2KqQyRXjtPGaYHnYxrSE4pOa4uOasyzWIDuI3xBniPdHmrkBCWHEkkbPz1fED09z2xL347bxT2wE3osd9bpjUB7PzbycSxVJrkFBxH4lTTgoJruIuElYXgzQ31fsD
```

### pool-4

- 操作: pool の池を 4 マスにしたもの（水に入る前と水の中で 2 回跳ぶ）
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [36,12,52,8]

```
---.####.---
....oooo....
....oooo...G
S...ooooXXXX
EEEEwwww=---
---======---
```

```
RA2.7dCxCsIwEMbxV5Fv_gQTtOq9SsgQtKhwNNKcdBDf3SUFF0UnO5Tfen_uuDvsYtpCcEjdcXHNWZdrEAPEb4gzxHuiz0OBhLDijyLn5k3jqyneNnLVp2acaSr39R73Yro_mJt_N5EolnqDhIb7SJxyUkhwW-4iYW0xSHdTfTwB
```

### pool-5

- 操作: pool の池を 5 マス、天井を 1 段高くしたもの
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [36,10,50,12]

```
---.#####.---
....ooooo....
....ooooo....
....ooooo...G
S...oooooXXXX
EEEEwwwww=---
---=======---
```

```
RA2.7dAxCsJAEIXhq8irn5BdSNC5yrLFokGFISvZkRSSu9towCKgaJEi_O18zDB32MW0heCQuuPmmrNuaxADxNfEGeI90eehQEKo-GWRq5kxfmp5t_1m3LN585poptyHe9xby_3Bav5nIlEs9QYJDV0ViVNOCglux30krC0G6W6q4wM
```

### pool-6

- 操作: pool の池を 6 マス、天井を 1 段高くしたもの
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [36,8,50,16]

```
---.######.---
....oooooo....
....oooooo....
....oooooo...G
S...ooooooXXXX
EEEEwwwwww=---
---========---
```

```
RA2.7dBBCsJADIXhq8hbP6Ez0KK5yjCLQYsKoSOdSBfSu7tRKKKg6KKL8i_DR0KusJNpC8EudfvVOWddNyAGiK-JI8R7os9DgYRQ8csiF_PS-Elzu-1X4-69M495M8l9tMc9Nd8fLOZ_JhLFUm-QUNNVkTjkpJDgNtxGwtpikO6iOt4A
```

### column-33

- 操作: 低い天井の下の穴の真ん中に水の柱。水で落ちるのを遅らせ、2 回目のジャンプで 1 段上の出口へ
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [36,6,68,16]

```
---.#######.---
....ooooooo....
....ooooooo...G
S...ooo~oooXXXX
EEEEooo~ooo.---
---.ooo~ooo.---
---....~....---
---.........---
```

```
RA2.7dC9CsIwFIbhW5Fv_gSb0mLPrYQMoRYVYgLNKR2K9-5gl0IX8QeH8g5nCA_nkAl61dBB0Pp42rUpDLe4L0sQI8RUxAViDNGnMUOsPfDFHDezasyi_7rtWT3PYm7dLF_rN_Z82_zq3zbzaeOIrL5XiK3YOOKcfIDYouHREdplhcQhhPsD
```

### column-23

- 操作: column の柱を入口寄りにしたもの
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [28,6,62,16]

```
---.######.---
....oooooo....
....oooooo...G
S...oo~oooXXXX
EEEEoo~ooo.---
---.oo~ooo.---
---...~....---
---........---
```

```
RA2.7dC_CsJADMfxV5HfHMGmtNS8ynHD0RYV4h30UjqI7y5Chw46iH9wKN8hw_Eh4S6wk2kPQRtit2mTjue45RKECcIV4QhhJgxpyhDndvRinlbz0PCif7vtXj3PYu6ZWb7Xb-z5tvnVv63m88YTsoXBIK6ivSccUlCIKxpqPMH6bJA4ql5v
```

### column-43

- 操作: column の穴を広げたもの
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [38,20,64,16]

```
---.########.---
....oooooooo....
....oooooooo...G
S...oooo~oooXXXX
EEEEoooo~ooo.---
---.oooo~ooo.---
---.....~....---
---..........---
```

```
RA2.7dC9CsIwFIbhW5Fv_gQba7HnVkKGUIsKMYHmlA7Fe3epS-ki_uBQ3uEM4eEcMkKvGloIGh9PmyaF_ha35R7EADEH4gIxhujSkCHW7vhijqtZMGbWP932rJpmMbVk5m_VG3u-bX71b6v5tHFEVt8pxJasHXFOPkBsUfPoCG2zQmIfwv0B
```

### perch-33

- 操作: 低い天井の下の穴の真ん中に静止プラットフォーム。小ジャンプで乗り、もう一度小ジャンプで出口へ
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [36,4,60,16]

```
---.#######.---
....ooooooo....
....ooooooo....
S...ooopooo...G
EEEEoooooooXXXX
---.ooooooo.---
---.........---
---.........---
```

```
RA2.7Y-xCoQwEER_5Zh6BY1n4f5KSBG8cApBJVmxOPx3Qa-Ru0I7BXnVLPNg9gNpxDswKtu-Hr0LVZ3kOQgjWBWEGqwUIXRjBGud0kEM3c5fR20417aV5y4n-7Lt_FxP8M_tXNUxhCg2CFgXVBrCu7MerLNySeKigNvB-2kG
```

### perch-32

- 操作: perch の出口を近くしたもの
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [24,6,52,16]

```
---.######.---
....oooooo....
....oooooo....
S...ooopoo...G
EEEEooooooXXXX
---.oooooo.---
---........---
---........---
```

```
RA2.7Y-xCoNAEER_RabegG4UdH_luOLQIwYOlbsVC8m_B5IUFhZJZ0BeNcs8mF2hdw0egtYNXTb52PaXK4OwQLgi9BBmQhyXBDEmpx-xdDq7Dm842rY35VdO8WHb2Lkd4J_T-VfHEpK6qBBTUWMJt9EFiCnqV1KfFDLMITye
```

### perch-33-up

- 操作: perch の出口を 1 段上にしたもの
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [34,8,68,4]

```
---.#######.---
....ooooooo....
....ooooooo...G
S...ooopoooXXXX
EEEEooooooo.---
---.ooooooo.---
---.........---
---.........---
```

```
RA2.7c6xCoMwFIXhVylnPkKNFep9lZAh2FALQSW54iB99w51KXXpUgqVf7jD5YOzQG8aAwSt7y-HMaS2K6qqmEYQM8TURAcxhkjDnCHWHvlhjrvZNOal39r27LTecm3bvH2_sm03_2QckdUnhdiajSOug48QWzY8O0JDVkg_xXh_AA
```

### ledge-33

- 操作: 静止プラットフォームに乗り、1 段下の出口へ、天井に頭を当てずに跳ぶ
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [24,6,52,16]

```
---.#######.---
....ooooooo....
....ooooooo....
S...ooopooo....
EEEEooooooo...G
---.oooooooXXXX
---.ooo.ooo.---
---.........---
---.........---
```

```
RA2.7dCxCsJAEIThV5GpR8hdTJF9leOKwxxRWBLIraQQ391CG9FCsbki_PW3DHuFnU0zBMc0DTvNw5j3bQtihfiOOEG8J5Z5LZAQGv5Y5GY-Gv9SXdseHb4y7tn_294uVfCDzdRgIlEsLQYJHftIjHNSSHA9XRMJy8Ug00X1dgc
```

### ledge-34

- 操作: ledge の出口を遠くしたもの
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [36,4,60,16]

```
---.########.---
....oooooooo....
....oooooooo....
S...ooopoooo....
EEEEoooooooo...G
---.ooooooooXXXX
---.ooo.oooo.---
---..........---
---..........---
```

```
RA2.7dCxCsJAEIThV5GpR8idZ5F9leOKwxxRWBLIraQQ391CK7VQEEwR_vpbhr3ATqYFgkMeuo2Wri_bXQAxQ_yeOEK8J6ZxrpAYG35Z4mreGP_UkrbdCx8Z9-gX215u_f0Hq1mGSUS1PBkkBraJ6MeskOhauiYRVqpBhrPq9QY
```

### ledge-44

- 操作: ledge の穴を両側とも広げたもの
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [38,8,66,16]

```
---.#########.---
....ooooooooo....
....ooooooooo....
S...oooopoooo....
EEEEooooooooo...G
---.oooooooooXXXX
---.oooo.oooo.---
---...........---
---...........---
```

```
RA2.7dCxCsIwFIXhV5EzHyENcfC-SsgQbKjCpYXmSgfx3V3qog4KDhnKP3-Xw73BLqYFglMe-52Wfij7EEAsEH8gzhDviXlaKiRGxx9L3MwH499qZ9uz8IXp1v6z7eVaAz_YTAsmEdXybJAYeEzEMGWFRO_YuURYqQYZr6r3Bw
```

### steps-222

- 操作: 低い天井の下の静止プラットフォーム 2 つを、小ジャンプで渡って 1 段上の出口へ
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [28,6,68,16]

```
---.########.---
....oooooooo....
....oooooooo...G
S...oopoopooXXXX
EEEEoooooooo.---
---.oooooooo.---
---..........---
---..........---
```

```
RA2.7c6xCsJAEIThV5GpRzBLBLOvclxxmEOFI5HsSgrx3UVIIZrGRgTDD9ssH8wVfvKSodinrl2Z57OtRQTECJUtcYSKEEM_GjSEDT8scjEzRl76pW2P6qdbTc2Zt98Xti3m30wkzNPg0FCzicShTwUaqoa7SHg2h3aXUm53
```

### steps-232

- 操作: steps の間を広げ、天井を 1 段高くしたもの
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [38,16,70,16]

```
---.#########.---
....ooooooooo....
....ooooooooo....
....ooooooooo...G
S...oopooopooXXXX
EEEEooooooooo.---
---.ooooooooo.---
---...........---
---...........---
```

```
RA2.7c-xCsIwEMbxV5Fv_oT0rIP3KiFD0FCF0Epz0kH67i4uWpc6ZSj_4YbjB3dP2M1yguIc-8uuWLqXvRwExASVI3GFihDjMBWo944rC9zMDyOL6rntX9N-zObd0nxtqv1nM7WYQBSLo0F9y8YFohtihnpxPAXCUjFo_8h5fgE
```

### sink-222

- 操作: 水の柱で落ちるのを遅らせてから静止プラットフォームへ、そこから 1 段上の出口へ
- 幅: 3 tick（Extreme: 難配置）
- 中心の台本: [34,6,64,20]

```
---.########.---
....oooooooo....
....oooooooo...G
S...oo~oopooXXXX
EEEEoo~ooooo.---
---.oo~ooooo.---
---...~......---
---..........---
```

```
RA2.7ZCxCsJAEER_RaYewSwxmP2V44pDgwaPC-RWUoj_LgYLkTQKEYvwYJrlMcNeYa3FBop9SIdVbtN5LSIgBqhsiRNUhOi7IUOd2_BDPBdnwpE3_mnbg2rMcsziyZTzequ-7pnf-dXfFmcOxxPZQm9QV7L2xLELEeqKmjtPWJMNmi4x3u4
```

## 癒し区間（幅 5〜7）

### perch-23-up

- 操作: perch-up のプラットフォームを入口寄りにしたもの
- 幅: 5 tick（Extreme: 癒し区間）
- 中心の台本: [28,8,66,12]

```
---.######.---
....oooooo....
....oooooo...G
S...oopoooXXXX
EEEEoooooo.---
---.oooooo.---
---........---
---........---
```

```
RA2.7c-xCoMwEMbxVynf_Ak1VrD3KiFDsKEWgkpy4lD67qXg4GCHbhbkP9xw_ODuCX1oDBC0vr-dxpDarjBVMY0gZoipiQ5iDJGGOUOsPfPHHA-zacyqvd326bLMcumb2djv8p_D_K9xRFafFGJrXh1xH3yE2LJh4wgNWSH9FOPrDQ
```

### float-33

- 操作: 癒し: 水の柱で落ちるのを遅らせ、1 段下の出口へ
- 幅: 7 tick（Extreme: 癒し区間）
- 中心の台本: [36,6,58,16]

```
---.#######.---
....ooooooo....
....ooooooo....
S...ooo~ooo....
EEEEooo~ooo...G
---.ooo~oooXXXX
---.ooo~ooo.---
---.........---
---.........---
```

```
RA2.7dC7CsJAEIXhV5FTHyG7IULmVZYtFo0XGLKQHUkhvruFNoEUBgJahL_-ZoZ5wG6mHQTH1J92Z83J9nUNYoT4hrhCvCeGPBZICBUXFrmZWeMn_ddt7w5fGfdpiZnfM520xm2_-dtm1jaRKJYGg4SGbSQuOSkkuJauioR1xSD9XfX5Ag
```

### float-34

- 操作: 癒し: float の出口を遠くしたもの
- 幅: 5 tick（Extreme: 癒し区間）
- 中心の台本: [26,6,68,16]

```
---.########.---
....oooooooo....
....oooooooo....
S...ooo~oooo....
EEEEooo~oooo...G
---.ooo~ooooXXXX
---.ooo~oooo.---
---..........---
---..........---
```

```
RA2.7dC7CsJAEIXhV5FTHyG7RiHzKssWi8YLDFnIjqQQ391CG0XBoKBF-OtvZpgT7GDaQrBO3Wa21ZxsvqhBDBC_JPYQ74k-DwUSQsWRRU7mifEP_dNt11ZvGXdrjHm1537W57f95m-T-b6JRLHUGyTUbCKxy0khwTV0VSSsLQbpjqrnCw
```

### hops-222

- 操作: 癒し: 静止プラットフォームから水の柱を越えて 1 段上の出口へ
- 幅: 5 tick（Extreme: 癒し区間）
- 中心の台本: [38,20,70,16]

```
---.########.---
....oooooooo....
....oooooooo...G
S...oopoo~ooXXXX
EEEEooooo~oo.---
---.ooooo~oo.---
---......~...---
---..........---
```

```
RA2.7dCxCsJAEATQX5GpRzBLFLO_clxxaDDCkZPcSgrx38WQStOkiFiEgWmWB8M-YFeLNRSn0J43TbrlrYiA6KGyJxqoCNGlPkOd23FmPFczYeQj_7TtnXLow9DFmCnzdRvNvG2_Msv_bTVLGE9kC51BXcnKE5cUItQVFY-esDobtL3H-HwB
```

### pond-4

- 操作: 癒し: 天井の無い水の池の向こう、1 段上の出口へ
- 幅: 5 tick（Extreme: 癒し区間）
- 中心の台本: [28,20]

```
---......---
....oooo....
....oooo....
....oooo....
....oooo...G
S...ooooXXXX
EEEEwwww=---
---======---
```

```
RA2.7dC7CgIxEIXhV5FTH2En6ArzKiFFcBcVQiKbkS3Ed7dZwcZbZxH-dj4OzBV2sjRCsY95WJ1LHtYbEDPUbYkj1DliKnOFet_xxwKbaeajkaV35nHTL8nXO_LU__6gmVcmENXiZFDfUyQQhxIT1MuO0gXCxmrQfEnpdgc
```

### pond-6

- 操作: 癒し: pond の池を 6 マスにしたもの
- 幅: 7 tick（Extreme: 癒し区間）
- 中心の台本: [22,14,46,16]

```
---........---
....oooooo....
....oooooo....
....oooooo....
....oooooo...G
S...ooooooXXXX
EEEEwwwwww=---
---========---
```

```
RA2.7dDBCsIwEIThV5E5j9ANtMi-Ssgh2KJCSKRZ6UF8dy8KIgr15iH8x-VjYK-wk6UJin3M4-Zc8rgdQCxQ1xNHqHPEXJYK9b7jjwU208wKI4--med9eElW7chb__uDZj6bQFSLs0F9T5FAHEpMUC87ShcIm6pB8yWl2x0
```

