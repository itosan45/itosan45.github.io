# オリジナル完了音

`mission-clear-v1.ogg` は本作用に新規作成した短いスネアの導入と低い金管の一和音です。既存の成功ジングルの旋律・録音・素材は使用していません。

演奏音源：GeneralUser GS v2.0.3 / S. Christian Collins。録音の利用・商用利用を許可する条件は同梱の LICENSE-GeneralUser-GS.txt。音源バンク自体は同梱していません。

再生成：`python scripts/music/compose_clear_cue.py --soundfont /path/to/GeneralUser-GS.sf2`。音符・出力ハッシュは mission-clear.json に保存します。

## 着地音

`landing-heavy-v1.ogg` は同梱の Kenney Impact Sounds（CC0）の `impactMetal_heavy_000.ogg` と `impactPlate_heavy_000.ogg` を低域中心に編集した0.42秒の接地音です。ロボット合体音は着地には使用しません。元素材のライセンスは `../LICENSE-kenney-impact-sounds.txt`。再生成：`python scripts/audio/compose_landing.py`。出典・ハッシュ：`landing-heavy.json`。
