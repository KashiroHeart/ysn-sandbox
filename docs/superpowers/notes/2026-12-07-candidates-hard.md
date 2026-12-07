# Hard 向けの型の候補（2026-12-07）

Custom Mode の「Load code」で読み込んで遊べます。どれも 25×22 の中央に型だけを置いたステージで、S がスタート、G がゴールです。
幅は「押す時期・離す時期をそれぞれ独立に ±r tick ずらしても必ずクリアできる」最大の r から 2r+1 で測った値（右向き。左右反転でも同じ幅を確かめています）。

記号: E 入口の足場、X 出口の足場、= 四角、# 菱型、o 本体（必ず通る空間）、. 空けておくマス、S 着地場所、G ゴール、- 型の外。

## skip-1-1

- 操作: 低い天井の下で、1 マスの穴を 2 つ、小ジャンプを 2 回続けて越える
- 幅: 3 tick（Hard: 難配置 / Extreme: 難配置）
- 中心の台本: [36,4,66,4]

```
---.######.-
....oooooo..
S...oooooo.G
EEEEo==oXXXX
---......---
```

```
RA2.q1YqySzJSVWyUkpOzEtRKM7OLNA11DVU0lEqV7IyMtVRylCyMjLSUSrKLy9WsoqONtAhEcbqjOrBoccICQ4WtxlCoQESCWENvNtG9YxUPbE6SsUliUUlSlbRZjoWsTpK6fmJOUpW0YbmYF5JanGJklVeaU5OLQA
```

## skip-1-2

- 操作: skip の 2 つ目の穴を 2 マスにしたもの
- 幅: 3 tick（Hard: 難配置 / Extreme: 難配置）
- 中心の台本: [36,4,66,4]

```
---.#######.-
....ooooooo..
S...ooooooo.G
EEEEo==ooXXXX
---.......---
```

```
RA2.q1YqySzJSVWyUkpOzEtRKM7OLNA11DVS0lEqV7IyMtVRylCyMjLSUSrKLy9WsoqONtAhEcbqjOrBoccIBQ4OtxlCoQGURBYZaLeN6hmpemJ1lIpLEotKlKyizXQsYnWU0vMTc5Ssog0twLyS1OISJau80pycWgA
```

## hole

- 操作: 菱型の天井にあいた 3 マスの穴を、2 段ジャンプで斜めに抜けて上の足場へ
- 幅: 3 tick（Hard: 難配置 / Extreme: 難配置）
- 中心の台本: [20,8,34,16]

```
-..........-
-.........G-
###ooo##XXXX
S..ooo......
EEE.........
```

```
RA2.7ZAxCoNAFESvEqaeIi5E8V9l2WJJFg18XHC_WITcPRACaWwCghLkNdO8GZgH7G6aILjG4XbqsyYQM8RdiB7iHDHmuUC8P_NHAg9nI8e9-ebqw9o7C627-eBw_sEJRLE4GsTXbAPR5agQX9VsAmGpGGSYVJ8v
```

## shaft

- 操作: 縦穴を落ちながら、空中ジャンプで右の横穴（高さ 3）へ入る
- 幅: 3 tick（Hard: 難配置 / Extreme: 難配置）
- 中心の台本: [50,20]

```
-.#####------
S..ooo#------
EEEooo#------
--=ooo#######
--=ooooooo...
--=ooooooo..G
--=oooooooXXX
--=.....#..--
```

```
RA2.7dLBCsIwEATQX5E5z8EErGV_JeQQtLaF0EKz0oP474JCkVJKA15EmfNjZ5e9QVuNFQSn0J13qQkXBTFC7IFoINYSQz8miHN7ZsbzbxaMnZI_Z6sxz-SZl5t3nPVcMTk3-IR533GLWbzDl_3O7xlPJA2DQlzBoyfqPkSIMyWN8YRWSSHdNcb7Aw
```

## notch

- 操作: 低い天井の下で、1 段下がった足場に降りてから小ジャンプで出口へ上がる
- 幅: 5 tick（Hard: 難配置 / Extreme: 癒し区間）
- 中心の台本: [38,4,66,8]

```
--.##########-
...oooooooo...
S..oooooooo..G
EEEEoooooooXXX
---=ooo==oo=--
---=.......=--
```

```
RA2.q1YqySzJSVWyUkpOzEtRyMsvSc5Q0lEqV7IyMtVRylCyMjLSUSrKLy9WsoqONtAhEcbqjOrBoscICxx4txlCIaoaDDEs9hgiqUXmE6MHF3-oxemoHlrpidVRKi5JLCpRsoo21bGI1VFKz0_MUbKKNrQA80pSi0uUrPJKc3JqAQ
```

## pillar

- 操作: 天井の下で、1 マスの柱を踏み台にして 2 回跳ぶ（柱の上では止まらない）
- 幅: 5 tick（Hard: 難配置 / Extreme: 癒し区間）
- 中心の台本: [24,6,64,16]

```
---.##########.-
....oooooooooo..
....oooooooooo..
S...oooooooooo.G
EEEEoo=ooo=oXXXX
---...........--
```

```
RA2.7Y8xCoRADEWvIr9OoYMW5irDFMOuqBBUZiIWsndf2F0Wi2nsFIZX_CTw4GeHjiodGA8_PYtlFPEBhA1sGsIANoYQ5i2CrS3pJI6yk3BMgqt0O-NUP75z-c_j_U7_ZOeKjiNE9UHBtqbWEfrZC9hW7WfTLip4WkVebw
```

## window

- 操作: 菱型の天井にあいた 2 マスの穴を、1 回のジャンプで抜けて上の足場へ（Extreme の癒し区間向け）
- 幅: 7 tick（Hard: 使わない / Extreme: 癒し区間）
- 中心の台本: [21,19]

```
-........-
-.......G-
###..#XXXX
S........-
EEE.......
```

```
RA2.7ZCxCoMwGIRfRW6-oQZE_F8lZAgqVggJmL9kKH13QTt2cSitIN9yy3cH94TOGkYIeh-HqsxxSAVEgZiGuEOMIZZUMsTaGw_ieDk_c8zGnuo339j52PwnH1zO-R1HZPWLQmzLzhFT8gFi64atI3TMComPEF4r
```

## stairs

- 操作: 段違いの天井の下で、1 段ずつ 2 回上がる（Hard の癒し区間向け）
- 幅: 9 tick（Hard: 癒し区間 / Extreme: 使わない）
- 中心の台本: [30,6,62,12]

```
------########
--####........
..............
.............G
S.........XXXX
EEEE..==......
---....---....
```

```
RA2.7c-xCoNAEIThVwlTT-EdCHFf5bjiSCQRDoXbDRYh725jIEgMpNJC_nL3K-YJ6yy3EFxSfz2ppa4oiBHia-IO8Z4ow6iQECr-WeRhVo1f9Mt8-dndnndubs183hd_u9xzmG1NJNRSMUio6apI3IaUIcGd2UTCWjVI_8j5NQE
```

