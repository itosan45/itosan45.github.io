/* Stage arrival, boss entrance and clear-to-result story scenes.
   The arrival beat after natural deployment is short and terrain-specific. Boss entrance scenes keep their existing triggers.
   Each campaign clear still has its typed squad conversation; mission-clear.js supplies the mech camera and restrained motions.
   Script/camera data are plain values and pure math (tests/stage-story.cjs); the overlay is the browser part.
   Design notes: docs/design/2026-10-26-stage-story.md. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.StageStory=Object.assign({},api,api.install(root))})(typeof globalThis!=='undefined'?globalThis:this,function(root){
 'use strict';
 // Typing time of a line (typewriter.js, the prologue's pace); the cues below follow it so a line never gets cut off by the next one.
 const typer=()=>root.Typewriter||(typeof require==='function'?require('./typewriter.js'):null),typeSeconds=text=>typer()?.seconds(text)??Array.from(text).length*.05;
 const BEAT='',HQ='ROOST NINE',CMD='復興司令部 / J・アンダーソン大佐',CAPT='SHRIKE 1',LYRA='SHRIKE 3 / SQUAD LINK',CAIRN='SHRIKE 2',line=(speaker,text)=>({speaker,text});
 // Played in silence over the victory shot; each line types out (prologue style) and rests, then the result opens and the music starts (mission-clear.js).
 const EPILOGUES={
  1:[line(HQ,'前進拠点の反応が消えました。救助車列に安全な進路を送りますね。'),line(CMD,'よくやった。後続を入れる。貴隊は端末の記録を回収しろ。'),line(LYRA,'台帳は「退避完了」です。ですが街の中から人の信号が出ています。'),line(CAPT,'記録を持ち帰る。次は、その街を確かめよう。')],
  2:[line(HQ,'車列は封鎖線を通過しました。乗員の無事も確認できています。'),line(LYRA,'最後尾も出ました。……置いてきた人はいません。'),line(CMD,'次の信号は製鉄区からだ。無人のはずの設備が動いている。'),line(CAPT,'整備を急ごう。夜になる前に止める。')],
  3:[line(LYRA,'逃げられました。ですが右腕は落としました。しばらく出てこられないはずです。'),line(HQ,'生産ノードの停止を確認。作戦目標、達成です。'),line(CMD,'生産系統は止まった。だがアッシュ・オーダーの送信は、まだ続いている。'),line(CAIRN,'逃げた機体の記録に撤回命令の経路が残っていました。まずアルマトイ北方の丘陵を経由しています。'),line(CAPT,'あのパイロットは、また来る。記録を持ち帰る。まず丘陵の中継器を押さえるぞ。')],
  4:[line(HQ,'妨害装置の停止を確認しました。撤回命令の記録も確保できています。'),line(LYRA,'停戦の翌日に出された命令です。中継点で止められています。'),line(CMD,'発信元は地上ではない。こちらでも経路を追う。'),line(CAPT,'了解。次はアクタウ、港の灯りを守る。')],
  5:[line(HQ,'スラオシャの熱源が消失しました。退避船の発進準備が整っています。'),line(CMD,'発進を許可する。よく守った、シュライク小隊。'),line(LYRA,'あの機体への命令は軌道から来ていました。まだ終わっていません。'),line(CAPT,'船を送り出す。俺たちは先にサリシャガンへ向かい、二発目を止める。')],
  6:[line(HQ,'中継ブイ三基を確保しました。輸送船の航路は維持できています。'),line(CMD,'送信経路は稼働艦隊の包囲網の先だ。突破して要塞へ向かえ。'),line(LYRA,'船は無事です。次の射線を確認します。'),line(CAPT,'助かる。補給して、艦隊を抜けるぞ。')],
  7:[line(HQ,'大型機と小惑星帯の火点、反応が止まりました。要塞への航路が開いています。'),line(CMD,'次は指揮システム NEREID だ。記録の確保も忘れるな。'),line(CAIRN,'撤回命令が届いていたら、あのパイロットとも戦わずに済んだのでしょうか。'),line(CAPT,'分かってる。補給を終えたら突入する。')],
  8:[line(HQ,'NEREID-COREの停止を確認しました。アッシュ・オーダーの送信も止まっています。お疲れさまでした。'),line(CMD,'終わった。……よく戻った、シュライク小隊。'),line(LYRA,'撤回命令を全系統に再送しました。今度は全機に届きます。'),line(HQ,'軌道待機中の一発目も撤回を受信。弾頭の起爆系、停止を確認しました。'),line(CAPT,'帰ろう。街で待っている人たちがいる。')],
  9:[line(HQ,'丘陵の中継器二基、停止しました。'),line(LYRA,'傍受した符号は、天山山麓の通信基地を経由しています。'),line(CAIRN,'アッシュ・オーダーの撤回記録も、あの基地に残っているはずです。'),line(CAPT,'次は通信基地を押さえるぞ。')]
 };
 // Boss arrival scenes: [speaker, text] lines; height is the boss's rough size in metres (it sets the camera distance); focus is where the close-up looks, as a fraction of
 // that height above the boss's origin (a standing pilot-sized ace has its origin at the feet, so its head is high; the VESPER hull's origin is its centre).
 // The cue of each line follows the typing time of the line before it (GAP to read), and the scene ends TAIL after the last line.
 const RAW={
  // Stage 3 is staged like the boss reveals of the series it follows: the ambush, then a pull-back over the wreckage, a tilt up the machine from its boots to its face, the squad's reactions in close-up,
  // an extreme close-up of the face, the voice, and a last sweep round the squad as it spreads (2026-10-31 user: too short and plain). A line's 3rd item sets its shot ({shot,hold,sfx,shake}); a line with no text is a silent beat held for `hold` seconds.
  ace3:{front:-1,focus:0.62,label:'カーバンクルの出現',height:13,alarm:true,lines:[[BEAT,'',{shot:'pull',hold:3.8,sfx:'land',shake:.5}],[HQ,'正規軍の三機が、あの一機に落とされました！　こちらに向かってきます！',{shot:'tilt'}],[LYRA,'正規軍の弾がかわされています。当たっても装甲ではじかれます。',{shot:'ally'}],[CAPT,'カーバンクルか。この工場の守りは、あいつ一機で足りるってことか。'],[BEAT,'',{shot:'face',hold:3.4,sfx:'titleImpact',shake:.6,flash:'eye'}],['AZURE-01 / ジュリア少佐','正規軍は落とした。次は貴様たちの番だ。'],[HQ,'敵が仕掛けてきます、備えてください！',{shot:'pull'}],[CMD,'あの動きを見たな。正面から追うと撃たれる。射線を交差させて止めろ。',{shot:'push'}],[CAPT,'二番機は後ろから援護しつつ経路を送れ。三番機は右だ。俺が正面で引きつける。'],[BEAT,'',{shot:'hero',hold:4.6,sfx:'alarm'}]]},
  // 2026-12-23 (やっさん): Julia's last lines in space, played on the fatal hit before the heavy explodes (game-ace.js aceInterceptDamage).
  ace7out:{front:-1,focus:0.62,label:'大型重機動機の沈黙',height:14,lines:[[BEAT,'',{hold:2.4,sfx:'blastHeavy'}],['AZURE-01 / ジュリア少佐','……この機体でも、届かないか。',{min:4}],[LYRA,'少佐、撤回命令は出ていた！　機体を捨てて下がれ！',{min:4.2}],['AZURE-01 / ジュリア少佐','知っているさ。届いた時には、帰る隊はもうなかった。',{min:5}],['AZURE-01 / ジュリア少佐','01番。……速かったな。',{min:3.6}],[BEAT,'',{hold:1.2}]]},
  // Stage 3 ace leaves (2026-11-01 user: she fights the squad on screen, loses her right arm to the captain's cut, fires a parting salvo and boosts away): ace-duel.js poses the machines and holds the camera.
  ace3out:{front:-1,duel:true,focus:0.62,label:'カーバンクルの撤退',height:13,lines:[[BEAT,'',{act:'lock0',hold:2.8,sfx:'saberHit'}],['AZURE-01 / ジュリア少佐','貴様、なかなかやるな。',{act:'lock',min:4.2}],[CAPT,'強い……このままでは……！',{act:'lock2',min:4.2}],[LYRA,'隊長、援護します！',{act:'approach',min:4.6}],[BEAT,'',{act:'sever',hold:4.2}],['AZURE-01 / ジュリア少佐','右腕をやられたか……。その肩の01番、覚えたぞ。',{act:'recoil',min:3.4}],[CAPT,'逃がすか、ここで落とす！',{act:'press',min:3.6}],['AZURE-01 / ジュリア少佐','今日はここまでだ。次は私の方が速い。首を洗っておけ。',{act:'depart',min:5.0}],[BEAT,'',{act:'hold',hold:4.7}]]},
  carlo9:{front:-1,height:10,alarm:true,lines:[[BEAT,'',{hold:6}],['カルロ中尉','おっ、いい動きだな。簡単に落ちるなよ！',{min:4,flash:'eye'}],[LYRA,'赤い機体です。こちらを向いています！',{min:4}],['カルロ中尉','守りの連中は片付いたか。次は俺とやろうぜ！',{min:4}],[CAPT,'三番機は下がって援護。俺があいつを止める。',{min:4}],[BEAT,'',{hold:4}]]},
  carlo9out:{front:-1,height:10,lines:[[BEAT,'',{hold:4}],['カルロ中尉','当てたな！　いいぞ、やるじゃねえか！',{min:4}],[LYRA,'隊長、合流します！',{min:4}],[CAPT,'二機で押さえる。逃がすな！',{min:4}],['カルロ中尉','お楽しみは取っとくぜ。次は逃げ場のない所でやろうや！',{min:5}],[BEAT,'',{hold:5}]]},
  carlo6:{front:-1,height:10,alarm:true,lines:[[BEAT,'',{hold:6}],['カルロ中尉','よう、シュライク！　丘じゃお楽しみを残しといたんだ。今度は空の上だぜ。',{min:4}],[CAPT,'あの赤い機体……丘で取り逃がしたパイロットか。',{min:4}],['カルロ中尉','後ろの船も連れてきたのか？　逃げずに俺とやれよ！',{min:5}],[LYRA,'輸送船への射線は私が切ります。隊長はあの赤い機体を。',{min:4}],[BEAT,'',{hold:4}]]},
  carlo6out:{front:-1,height:10,lines:[[BEAT,'',{hold:4}],['カルロ中尉','ははは！　まだだ、まだ動くぞ俺の機体は！',{min:5}],[CAPT,'三番機、船を離せ。あいつはまだ突っ込んでくる！',{min:4}],['カルロ中尉','逃げるなよ！　まだ終わってねえぞ！',{min:4}],['カルロ中尉','もう一発撃ってこい、シュライ――',{min:4}],[BEAT,'',{hold:6}],[LYRA,'敵機の反応、消失。輸送船は無事です。',{min:4}]]},
  // Stage 5, after the ASH COUNCIL broadcast (broadcast.js; docs/design/2026-11-09-baikonur-broadcast.md): a large missile leaves a pad to the north-east.
  // broadcast.js supplies the cameras (the squad turning, the pad on a long lens, the climb over the squad) and the missile itself.
  icbm5:{front:-1,height:10,alarm:true,label:'大型ミサイルの発射',lines:[[BEAT,'',{hold:2.2}],[HQ,'北東の発射場に熱源！　大型ミサイル、発射されました！',{min:3.8}],[CAIRN,'隊長……あれ、まさか核ですか……！？',{min:3.2}],
   [CMD,'ASH ORDER は本気だ。二度目の「アッシュ・デイ」を始めるつもりだ。',{min:4.4}],[HQ,'軌道は東へ……追跡を続けます。',{min:3}],[CAPT,'まずは目の前だ。退避船を上げる。この場所だけは渡さない。',{min:4.2}],[BEAT,'',{hold:.8}]]},
  bork10:{front:-1,height:12.2,alarm:true,lines:[
   [BEAT,'',{hold:4}],['ボルク大尉','三隻とも、わしの目の前で……。',{min:4}],
   [CAPT,'紫と赤の重装甲機……護衛隊の隊長か！',{min:4,poseCue:'charge'}],
   ['ボルク大尉','残った者は下がれ。わしがあの二機を止める。',{min:4,poseCue:'ram',poseDelay:2}],
   [LYRA,'隊長、来ます！',{min:4}],['ボルク大尉','若いの。ここから先は、わしを倒して通れ！',{min:5,poseCue:'axe',poseDelay:1}],
   [BEAT,'',{hold:4,poseCue:'recover'}]]},
  bork10out:{front:-1,height:12.2,lines:[
   [BEAT,'',{hold:4}],['ボルク大尉','右腕も、主機も……まだ、動け。',{min:4}],
   [LYRA,'大尉、撤回命令は出ていた！　あなたたちは下がれたんだ！',{min:5}],
   ['ボルク大尉','艦も、部下も……わしが守るはずだった。',{min:4,poseCue:'release'}],
   ['ボルク大尉','生きている者は逃げろ。もう、わしの命令に縛られるな。',{min:5}],
   [BEAT,'',{hold:5}],[CAPT,'……進むぞ。あの命令を、ここで終わらせる。',{min:4}]]},
  ace7:{front:-1,focus:0.62,label:'大型重機動機の出現',height:14,alarm:true,lines:[[HQ,'大型機が進路を塞いでいます。あの加速は、正規軍の機体では捉えられませんでした。'],[CMD,'NEREIDを守る直掩機だ。上下に散って、火点と分けて当たれ。'],['AZURE-01 / ジュリア少佐','また会ったな、工場で戦った隊長機。右腕の借りを返しに来た。'],[CAPT,'あの声……工場のカーバンクルのパイロットだ。'],[LYRA,'少佐、撤回命令は出ている！'],[CAPT,'岩の陰に入れ。互いの死角を埋めるぞ。']]},
  vesper8:{front:1,focus:0.18,label:'セラフの起動',height:62,alarm:true,lines:[[BEAT,'',{hold:5.4,sfx:'servo',shot:'pull'}],[HQ,'動力炉の停止を確認。……港口の隔壁が開いていきます！'],[BEAT,'',{hold:6.4,sfx:'boost',shot:'pull'}],['NEREID / 指揮コア','停止信号を確認できません。アッシュ・オーダーの送信を継続します。'],[CMD,'あれがアッシュ・オーダーを送っている本体だ。送信を止めて、撤回命令の記録を守れ。'],[CAPT,'了解。残る護衛にも注意しろ。あのコアを止める。']]},
  // Stage 12 (aktau design memo): the black heavy squad comes out of the sea over the breakwater, in the moment the
  // ASH COUNCIL declares the accord dead. Each pilot has one line of their own; the third used to work this port.
  aktauBlack:{front:-1,focus:0.6,label:'黒い重量級小隊の上陸',height:11,alarm:true,lines:[[BEAT,'',{at:0,hold:5}],[HQ,'防波堤に熱源、三つ！　重量級です、海から上がってきます！',{at:5,min:3.6}],['KITE-1 / 黒小隊長','契約は港の灯りを消すことだ。感情は入れるな。',{at:11.5,min:4}],['KITE-3 / 黒小隊','……この港、俺が働いていた桟橋だ。クレーンは、まだあのままだな。',{at:17.5,min:3.4}],['KITE-2 / 黒小隊','言うな。……行くぞ、給料分だけは働け。',{at:21,min:3}],[CAPT,'国じゃない。人を守る。あの灯りは、落とさせない。',{at:24,min:4.2}],[BEAT,'',{at:28.5,hold:4.5,sfx:'land',shake:.4}]]},
  aktauB14Defeat:{front:-1,height:10.8,label:'水陸両用小隊の撃破',lines:[[BEAT,'',{hold:4.2}]]},
  // Stage 12: the transforming ace drops out of the sea sky in flight form and changes in front of the squad.
  siloAce:{front:-1,focus:.62,height:12.6,lines:[[HQ,'全サイロ沈黙。回収機が上がる、上昇軌道へ',{act:'ascent',min:3.4}], [HQ,'高速の反応、正面！',{act:'incoming',min:2.6}], [BEAT,'',{act:'impact',hold:2,sfx:'blastHeavy'}], [BEAT,'',{act:'transform',hold:3.2}], ['UNKNOWN / 可変機パイロット','上には行かせない。ここで終わりだ',{act:'pilot',min:4}], [CAPT,'どけ。二発目はもう止めた',{act:'captain',min:3.6}],[BEAT,'',{act:'face',hold:1.4}]]},
  // Stage 13: the carrier is down, and the transforming ace comes through the skylight for the last duel (carrier-showdown.js poses the machines).
  caveAce:{front:-1,focus:.62,height:12.6,lines:[[HQ,'空母の反応、消失！',{act:'descent',min:2.6}], [HQ,'……待ってください、大穴から新しい熱源！　降下してきます！',{act:'descent',min:3.4}], [BEAT,'',{act:'transform',hold:3.2}], ['UNKNOWN / 可変機パイロット','空母は捨て駒だ。お前たちは、ここで終わる',{act:'pilot',min:4}], [CAPT,'来い。今度は逃がさない',{act:'captain',min:3.2}],[BEAT,'',{act:'face',hold:1.4}]]},
  aktauAce:{front:-1,focus:0.62,label:'可変機の出現',height:12.6,alarm:true,lines:[[BEAT,'',{hold:3,sfx:'boost'}],[HQ,'海上高空に高速の熱源！　……機影が、形を変えます！',{min:3.8}],['UNKNOWN / 可変機','停戦は、大国のための平和だ。港の灯りは、誰のものだ？',{min:4.8}],[LYRA,'変形しました……！　あの機体、人の形に！',{min:3.4}],[CAPT,'来るぞ。一撃で離れる戦い方だ。間合いを詰めさせるな。',{min:4.2}],[BEAT,'',{hold:2}]]},
  aktauAceOut:{front:-1,focus:0.62,label:'可変機の撤退',height:12.6,lines:[['UNKNOWN / 可変機','……なかなかやる。だが覚えておけ。平和は、分け前が決める。',{min:4.8}],[CAPT,'追うな。港を守り切る方が先だ。',{min:3.6}],[HQ,'エース機、海上へ離脱。反応、遠ざかります。',{min:3.4}],[BEAT,'',{hold:2}]]}
 },GAP=.7,TAIL=1.8,built={};
 // Campaign-entry scenes: one observed event and one squad decision, not another briefing. `caption` is the place line shown over the first seconds (2026-10-31 reference list).
 // Each profile is composed for its actual terrain and uses a different camera path.
 const ARRIVALS={
  1:{caption:['KYZYLORDA / 前進基地','クズロルダ州 · 夕刻'],profile:'gate-lens',camera:{eye:[10,6,22,-15,7,17],look:[0,3,-30,0,4,-48],fov:[40,44]},motion:[[1.2,-.8,.08],[-1.6,-.3,-.06]],lines:[[HQ,'哨戒機は門の内側です。封鎖を始めたようです。'],[LYRA,'車列の信号は生きています。格納庫裏へ誘導します。'],[CAPT,'正面は撃つな。退路を開ける。俺が右を押さえる。']]},
  2:{caption:['SYR DARYA / 市街区','シルダリヤ沿い'],profile:'convoy-track',camera:{eye:[20,3,18,-15,2,11],look:[0,3,-24,-8,2,-37],fov:[50,54]},motion:[[1.8,-1.2,-.1],[-1.1,-.4,.08]],lines:[[HQ,'救助車を確認。車両から離れないでください。'],[LYRA,'後ろは私が守ります。隊長は前をお願いします。'],[CAPT,'了解。前は俺が守る。河川沿いの出口まで護衛する。']]},
  3:{caption:['KARAGANDA / 製鉄区','カラガンダ工業地帯 · 夜'],profile:'foundry-parallax',camera:{eye:[-18,9,13,13,5,17],look:[-3,4,-22,5,3,-38],fov:[48,54]},motion:[[-1.4,-.6,.12],[1.1,-.9,-.1]],lines:[[HQ,'炉の圧力が上昇。蒸気で奥が見えません。'],[LYRA,'照準反射だけ見えました。機体はまだ動いていません。'],[CAPT,'生産棟の記録を優先。設備への射撃は絞れ。']]},
  4:{caption:['TIAN SHAN / 通信基地','天山山麓 · 雪'],profile:'ridge-overlook',camera:{eye:[0,22,30,-18,12,22],look:[0,0,-25,4,2,-42],fov:[48,52]},motion:[[.8,-1.3,-.08],[-1.2,-.8,.1]],lines:[[HQ,'通信が割れる。尾根の向こうから同じ符号が三度。'],[LYRA,'二番機、反対側をお願いします。'],[CAPT,'合図が消えたら止まれ。通信を戻してから進む。']]},
  5:{caption:['BAIKONUR / 発進設備','バイコヌール宇宙基地 · 夜明け'],profile:'cable-dolly',camera:{eye:[25,3,7,11,7,21],look:[0,2,-16,-8,8,-36],fov:[44,50]},motion:[[-1.1,-.8,.06],[1.3,-.5,-.08]],lines:[[HQ,'退避船の灯火が二つ消えました。電源系を見ます。'],[LYRA,'格納庫の奥に大きな熱源です。まだ動いていません。'],[CAPT,'先に発電区を確保する。船への射線を空けろ。']]},
  6:{caption:['LOW ORBIT / 残骸帯','地球周回軌道'],profile:'orbital-spiral',camera:{eye:[1,8,28,17,15,7],look:[0,3,-20,-8,-2,-12],fov:[54,62]},motion:[[1.1,.7,-.1],[-1.4,.9,.1]],lines:[[HQ,'ブイは上下に三基。高度を分けて航路を開きます。'],[LYRA,'船体に新しい弾痕。残骸の陰を使ってください。'],[CAPT,'下の反応も見る。上の射線を切るぞ。']]},
  7:{caption:['ASTEROID BELT / 夜側','小惑星帯 · 地球の夜側'],profile:'wreck-sweep',camera:{eye:[-22,7,12,15,5,22],look:[-6,6,-32,10,3,-26],fov:[46,56]},motion:[[-1.5,.4,.12],[1.5,-.6,-.1]],lines:[[HQ,'左の火点は二つ。小惑星で射線が途切れます。'],[LYRA,'大型の熱源が動いています。足を止めましょう。'],[CAPT,'三番機は右へ。俺は中央を抜ける。']]},
  8:{caption:['NEREID / 軌道指揮要塞','指揮要塞 外周'],profile:'fortress-axis',camera:{eye:[0,2,32,0,14,27],look:[0,5,-34,0,16,-60],fov:[42,48]},motion:[[.7,.3,-.05],[-.8,.5,.07]],lines:[[HQ,'小惑星NEREIDを視認。正面の港口は閉鎖中、表面の砲台が動いています。'],[LYRA,'砲口がこちらを向きました。弾幕が来ます。'],[CAPT,'砲台の射線を横切るな。まず港口の両脇の動力炉を止める。']]},
  9:{caption:['ALMATY NORTH / 丘陵','アルマトイ北方 · 丘陵'],profile:'ridge-perch',camera:{eye:[-14,16,33,15,12,21],look:[-2,11,-18,5,13,-39],fov:[46,52]},motion:[[-1.2,-.8,.06],[1.4,-.4,-.08]],lines:[[HQ,'中継器の反応は二つ。周辺に守備機がいます。'],[LYRA,'遮蔽は岩だけです。足を止めないでください。'],[CAPT,'了解。二番機、三番機、ついてこい。中継器を叩く。']]}
 };
 ARRIVALS[11]={...ARRIVALS[5],caption:['SARYSHAGAN / 地下発射場','バルハシ湖西 · 夕刻'],lines:[[HQ,'サイロのふたが三つとも動いています。二発目の発射準備、進行中。'],[LYRA,'バイコヌールからの発射映像、まだ煙が残っています……。'],[CAPT,'発射まで四分三十秒。サイロを一基ずつ潰す。時間を使わせるな。']]};
 ARRIVALS[10]={...ARRIVALS[6],caption:['ACTIVE FLEET / 包囲網','地球周回軌道'],lines:[[HQ,'戦艦三隻が航路を塞いでいます。全艦、砲塔が動いています！'],[LYRA,'上下から護衛機です。船体の陰へ抜けましょう。'],[CAPT,'まず艦の砲撃を止める。三番機、背後を頼む。']]};
 EPILOGUES[11]=[line(HQ,'サイロ三基、沈黙。発射シーケンス、停止しました。'),line(CAIRN,'……上がりませんでした。二発目は、上がりませんでした。'),line(CAPT,'一発目は軌道にいる。追う。船で上がるぞ。')];
 ARRIVALS[12]={caption:['AKTAU / 港湾区','アクタウ港 · 夕刻'],profile:'quay-track',camera:{eye:[24,5,20,-14,6,16],look:[0,4,-26,-6,5,-40],fov:[44,50]},motion:[[1.4,-1,.08],[-1.2,-.5,-.06]],lines:[[HQ,'港の自治会から入電。作業員がまだヤードの中にいます。避難が終わっていません。'],[LYRA,'コンテナの間から人の信号が複数です。……まだ大勢残っています。'],[CAPT,'避難路を守る。コンデンサーの電源も落とさせない。全機、港を背にするな。']]};
 ARRIVALS[13]={...ARRIVALS[11],caption:['USTYURT / 地下格納空洞','ウスチュルト台地 · 地下'],lines:[[HQ,'空洞の奥、大穴の下に空母の反応。降下機の発進音も拾っています。'],[LYRA,'天井の穴から光が落ちています。あそこが出口です。']]};
 EPILOGUES[13]=[line(HQ,'空母ニンバス、墜落を確認。大穴の下で燃えています。'),line(CAIRN,'あんな大きいのが地面に寝ていると、空洞が狭く見えますね。'),line(CAPT,'これで空から邪魔は来ない。次は、一発目を追って宇宙へ上がる。')];
 EPILOGUES[12]=[line(HQ,'エース機の反応、遠ざかります。コンデンサーの灯り、残っています。'),line(LYRA,'人は無事です。港もまだ動きます。'),line(CMD,'よく守った。だが大洋連合は艦を引いた。次は空だ。バイコヌールの退避船を上げるぞ。'),line(CAPT,'了解。港の灯りを残したまま、出る。')];
 EPILOGUES[10]=[line(HQ,'全艦と護衛隊長機の反応が止まりました。'),line(LYRA,'救難信号があります。生存者の座標を輸送船へ送ります。'),line(CAPT,'救助を頼む。俺たちは小惑星帯の奥へ向かう。')];
 const arrivalBuilt={},CLOSEUP_FOV=24;
 function buildArrival(stage){const raw=ARRIVALS[stage];if(!raw)return null;let t=0;const lines=raw.lines.map(([who,text])=>{const at=t;t+=typeSeconds(text)+.42;return[at,who,text]});return{stage,id:'arrival-'+stage,arrival:true,caption:raw.caption,profile:raw.profile,camera:raw.camera,motion:raw.motion,talkDuration:t-.42+1.25,duration:t-.42+1.25+MOVE_SECONDS,lines}}
 const arrival=stage=>{const n=Math.floor(Number(stage));const sc=ARRIVALS[n]&&(arrivalBuilt[n]||(arrivalBuilt[n]=buildArrival(n)));return sc?{...sc,caption:[...sc.caption],camera:{eye:[...sc.camera.eye],look:[...sc.camera.look],fov:[...sc.camera.fov]},motion:sc.motion.map(v=>[...v]),lines:sc.lines.map(v=>[...v])}:null};
 const lerp=(a,b,t)=>a+(b-a)*t,ease01=n=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n)};
 // Move-out (2026-10-31 user: after the sortie conversation the squad runs or walks toward the objective, with a worked camera). The squad turns, one machine after another, and runs the
 // heading to the objective (clamped to a cone ahead so a wall behind the objective is not hit head-on); the camera cuts to a low rear three-quarter view that lets them run away from it.
 const MOVE_SECONDS=4.4,MOVE_STANDOFF=75,MOVE_DELAY=[0,.45,.8],MOVE_SPEED=[15,14,13.5],MOVE_RAMP=.9,MOVE_CONE=.7;
 // Heading (x,z unit) from the pilot to the objective; straight ahead (-Z) when there is none, and never more than MOVE_CONE radians off it.
 function moveHeading(from,to){let dx=0,dz=-1;if(to){const x=to[0]-from[0],z=to[2]-from[2],n=Math.hypot(x,z);if(n>1){dx=x/n;dz=z/n}}
  const angle=Math.atan2(dx,-dz),limited=Math.max(-MOVE_CONE,Math.min(MOVE_CONE,angle));return [Math.sin(limited),-Math.cos(limited)]}
 // Metres run by machine `i` `t` seconds into the move-out: it waits its turn, eases up to speed, then holds it.
 function moveDistance(i,t,space=false){const speed=(MOVE_SPEED[i]??13.5)*(space?1.6:1),x=t-(MOVE_DELAY[i]??.8);if(x<=0)return 0;return speed*(x<MOVE_RAMP?x*x/(2*MOVE_RAMP):x-MOVE_RAMP/2)}
 // Yaw (radians, rotation.y) of machine `i`: it swings from where it stood to the heading over its first .7 s.
 function moveYaw(i,t,from,heading){const target=Math.atan2(-heading[0],-heading[1]);let d=target-from;d=Math.atan2(Math.sin(d),Math.cos(d));return from+d*ease01((t-(MOVE_DELAY[i]??.8))/.7)}
 // The move-out shot: a low rear three-quarter view that dollies slowly along the heading while looking at the leader, so the squad runs away from the lens.
 function moveCameraFor(start,heading,leader,t){const side=[heading[1],0,-heading[0]],k=Math.max(0,t),eye=[start[0]-heading[0]*13+side[0]*5.5+heading[0]*10*k,start[1]+2.4+.15*k,start[2]-heading[1]*13+side[2]*5.5+heading[1]*10*k];
  return {eye,look:[leader[0],leader[1]+4.5,leader[2]],fov:lerp(46,52,ease01(k/MOVE_SECONDS))}}
 function arrivalCameraFor(sc,t,player){const p=ease01(t/Math.max(.001,sc.duration)),mix=v=>v.slice(0,3).map((x,i)=>lerp(x,v[i+3],p)),eye=mix(sc.camera.eye),look=mix(sc.camera.look);return{eye:eye.map((v,i)=>v+player[i]),look:look.map((v,i)=>v+player[i]),fov:lerp(sc.camera.fov[0],sc.camera.fov[1],p)}}
 // Dialogue camera (2026-10-31 reference: every line is its own held, nearly still shot of the speaker, low and a little off-axis, with hard cuts between speakers;
 // docs/design/2026-10-31-event-movie-pass.md). `flip` alternates the side so the cuts read as shot and reverse shot. Pure: positions are [x,y,z], yaw is the unit's rotation.y
 // (a machine faces its local -Z); `since` is the seconds this line has been on screen and only drives a very slow push.
 const SPEAKER_SHOT={distance:11.5,push:1.1,eyeHeight:1.7,chest:4.9,side:2.8,fov:40};
 // A shot that names no lens uses this one, not the lens the player happened to have when the scene opened (2026-12-12: the cockpit view's 76 degrees leaked into those shots; the view the player chose must not change a movie).
 const NORMAL_FOV=57;
 function speakerCameraFor(pos,yaw,flip,since,height=9){const s=SPEAKER_SHOT,k=Math.max(1,(Number(height)||9)/9),push=ease01(since/6)*s.push*k,c=Math.cos(yaw),n=Math.sin(yaw),lx=s.side*k*(flip?-1:1),lz=-(s.distance*k-push);
  return {eye:[pos[0]+lx*c+lz*n,pos[1]+s.eyeHeight*k,pos[2]-lx*n+lz*c],look:[pos[0],pos[1]+s.chest*k,pos[2]],fov:s.fov}}
 // Boss entrance shots follow the line, not the clock (2026-10-31 user: fix the boss entrance the same way): a radio voice gets a low wide shot of the boss (alternating sides), the
 // boss's own line gets the telephoto close-up, the captain's line gets the captain. `variant` flips the side on each new radio line. Pure; the caller clears the view of scenery.
 const isBossVoice=who=>/AZURE|NEREID|UNKNOWN|ボルク|KITE/.test(who),isCaptainVoice=who=>/SHRIKE 1/.test(who);
 // `frame` walks the same-genre dialogue order (Missing Link talk scenes, studied 2026-11-28: shots of 3-5 s, low wide
 // -> chest -> neck-to-head telephoto pushing in slowly -> eye-level waist), so the boss's lines and the radio lines
 // do not repeat one framing. frame 0 is the shot each kind had before.
 function bossShotFor(sc,kind,since,boss,player,variant=0,facing=null,head=null,frame=0){const h=sc.height,focus=sc.focus??.62,flat=[player[0]-boss[0],0,player[2]-boss[2]],n=len(flat),d=n>1e-3?flat.map(v=>v/n):[0,0,1],side=[d[2],0,-d[0]],u=ease01(since/6);
  // The close-up is taken from in front of the machine, where its face is (not from the pilot's side, which can be its back and its thrusters).
  if(kind==='boss'){const f=facing&&len(facing)>1e-3?facing.map(v=>v/len(facing)):d,fs=[f[2],0,-f[0]],sg=variant%2?-1:1,fr=frame%3;
   if(fr===1)return {eye:add(add(add(boss,f,h*(1.9-.15*u)),fs,sg*h*.38),[0,1,0],h*.22),look:add(boss,[0,1,0],h*focus),fov:40}; // chest, from a little below
   if(fr===2)return {eye:add(add(add(boss,f,h*(2.3-.12*u)),fs,-sg*h*.55),[0,1,0],h*.5),look:add(boss,[0,1,0],h*.48),fov:44}; // waist, at its eye level
   // a little above the head looking down past the shoulders, the face in the upper part of the frame, clear of the
   // subtitles (2026-11-29, ace7 filmed: at head height the shoulder pods filled the frame and the face sat behind the text)
   if(head)return {eye:add(add(add(head,f,h*(.95-.08*u)),fs,h*.18*(variant%2?-1:1)),[0,1,0],h*.2),look:head,fov:CLOSEUP_FOV};
   return {eye:add(add(add(boss,f,h*(1.05-.1*u)),fs,h*.3*(variant%2?-1:1)),[0,1,0],h*(focus-.07)),look:add(boss,[0,1,0],h*focus),fov:CLOSEUP_FOV}}
  if(frame%2===1&&focus>=.3)return {eye:add(add(add(boss,d,h*(2.1-.15*u)),side,(variant%2?-1:1)*h*.5),[0,1,0],h*.35),look:add(boss,[0,1,0],h*.6),fov:42}; // a nearer chest shot from our side
  return {eye:add(add(add(boss,d,h*(3.3-.4*u)),side,(variant%2?-1:1)*h*.8),[0,1,0],h*(.3-.05*u)),look:add(boss,[0,1,0],h*(focus<.3?0:.5)),fov:null}}
 // Staged shots of the boss reveal (pure: positions are [x,y,z]). `since` is the time in the shot and `dur` its length. They keep outside the machine (the nearest eye is about 0.5 of its height away).
 const rotY=(v,a)=>[v[0]*Math.cos(a)+v[2]*Math.sin(a),v[1],-v[0]*Math.sin(a)+v[2]*Math.cos(a)];
 function ceremonyShot(shot,since,dur,boss,player,facing,head,h){
  const f=facing&&len(facing)>1e-3?facing.map(v=>v/len(facing)):[0,0,1],fs=[f[2],0,-f[0]],k=ease01(since/Math.max(.5,dur)),up=[0,1,0],headP=head||add(boss,up,h*.8);
  if(shot==='tilt'){const eye=add(add(boss,f,h*(1.05-.12*k)),fs,h*.24);eye[1]=boss[1]+1.1;return {eye,look:add(boss,up,h*(.04+.78*k)),fov:lerp(48,36,k)}}
  if(shot==='face'){ // straight in front of the face, a little to the side, through a long lens, pushing in
   const sgn=(player[0]-boss[0])*fs[0]+(player[2]-boss[2])*fs[2]>0?-1:1,eye=add(add(headP,f,h*(.8-.26*k)),fs,sgn*h*(.12-.03*k));eye[1]=headP[1]+h*.03;return {eye,look:headP,fov:lerp(28,19,k)}}
  if(shot==='pull'){const eye=add(add(boss,f,h*(1.5+2.2*k)),fs,h*(.9+.5*k));eye[1]=boss[1]+h*(.5+1.0*k);return {eye,look:add(boss,up,h*(.55-.2*k)),fov:lerp(44,56,k)}}
  if(shot==='push'){ // a dolly in on the machine's body from the front, off to one side
   const eye=add(add(boss,f,h*(2.8-1.6*k)),fs,h*.5);eye[1]=boss[1]+h*(.35+.05*k);return {eye,look:add(boss,up,h*.62),fov:lerp(44,36,k)}}
  if(shot==='hero'){ // a slow orbit round the machine at ease, low, so the whole body and the binder pack read against the sky; the scene hands back to the fight from here
   const ang=lerp(.55,-.5,k),dir=rotY(f,ang),eye=add(boss,dir,h*lerp(2.5,2.1,k));eye[1]=boss[1]+h*lerp(.28,.42,k);return {eye,look:add(boss,up,h*.58),fov:lerp(46,40,k)}}
  return null}
 const ambushApi=()=>root.AceAmbush||(typeof require==='function'?require('./ace-ambush.js'):null);
 function build(id){const raw=RAW[id];if(!raw)return null;const intro=ambushApi()?.sequence(id);let t=intro?.duration||0;const lines=[...(intro?.lines||[]),...raw.lines.map(([who,text,opts])=>{const at=opts?.at??t;t=at;t+=text?Math.max(typeSeconds(text)+GAP,opts?.min||0):(opts?.hold||2);return opts?[at,who,text,{...opts}]:[at,who,text]})];return {label:raw.label,height:raw.height,focus:raw.focus,front:raw.front,alarm:raw.alarm,duel:!!raw.duel,lines,leadIn:intro?.duration||0,duration:t-GAP+TAIL}}
 const epilogue=stage=>(EPILOGUES[stage]||[]).map(l=>({...l})),bossScene=id=>RAW[id]?(built[id]||(built[id]=build(id))):null,sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),len=a=>Math.hypot(...a);
 // Camera: a wide shot from the pilot's side that pushes in, a low shot from the other side, a telephoto close-up on the boss's head and guns (it stays outside the
 // boss, the narrow lens does the closing in), then over the pilot's shoulder. `fov` is set on every shot so the lens goes back after the close-up.
 // Pure: positions are [x,y,z]; it never returns the boss's own position, so a pilot standing on the boss cannot break it.
 function cameraFor(sc,t,boss,player){const h=sc.height,T=sc.duration-(sc.leadIn||0),flat=[player[0]-boss[0],0,player[2]-boss[2]],n=len(flat),d=n>1e-3?flat.map(v=>v/n):[0,0,1],side=[d[2],0,-d[0]],k=Math.max(0,Math.min(1,(t-(sc.leadIn||0))/T));
  if(k<.5){const u=k/.5,dist=h*(3.4-1.1*u);return {eye:add(add(add(boss,d,dist),side,h*.8),[0,1,0],h*(.35-.1*u)),look:add(boss,[0,1,0],h*.55),fov:null}}
  if(k<.68){const u=(k-.5)/.18,dist=h*(1.9-.2*u);return {eye:add(add(add(boss,d,dist),side,-h*.7),[0,1,0],h*.14),look:add(boss,[0,1,0],h*.6),fov:null}}
  if(k<.84){const u=(k-.68)/.16,focus=sc.focus??.62;return {eye:add(add(add(boss,d,h*(1.05-.1*u)),side,h*.3),[0,1,0],h*(focus-.07)),look:add(boss,[0,1,0],h*focus),fov:CLOSEUP_FOV}}
  return {eye:add(add(player,d,Math.min(16,Math.max(8,n*.12))),[0,1,0],8),look:add(boss,[0,1,0],h*.5),fov:null}}
 function poseCueAt(lines,cue){
  const line=lines?.find(line=>line[3]?.poseCue===cue);
  return line?line[0]+(line[3].poseDelay??0):undefined;
 }
 function poseCue(id,cue){return poseCueAt(build(id)?.lines,cue)}
 function install(win){if(!win.document)return {};const doc=win.document;let run=null;
  const el=doc.createElement('section');el.id='storyScene';el.hidden=true;el.setAttribute('aria-label','作戦地域への到着通信');
  el.innerHTML='<i class="ss-bar ss-top"></i><i class="ss-bar ss-bottom"></i><div class="ss-talk" aria-live="polite"><div class="ss-face iv-face" aria-hidden="true"></div><b></b><span></span></div><div class="ss-caption" hidden><b></b><span></span></div><button type="button" class="ss-skip">スキップ</button>';doc.body.appendChild(el);
  const css=doc.createElement('style');css.textContent='body.story-scene #ivFieldComms,body.story-scene #radio{display:none!important}#storyScene{position:fixed;inset:0;z-index:125;pointer-events:auto;color:#f3eedf}#storyScene[hidden]{display:none}#storyScene .ss-bar{position:absolute;left:0;right:0;height:11%;background:#000}#storyScene .ss-top{top:0}#storyScene .ss-bottom{bottom:0}#storyScene .ss-talk{position:absolute;left:50%;bottom:calc(13% + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(680px,calc(100% - 32px));padding:10px 16px;background:#160707d9;border-left:3px solid #e0573f;font-size:15px;line-height:1.6;text-shadow:0 1px 4px #000}#storyScene .ss-talk b{display:block;color:#f0a58e;font-size:11px;letter-spacing:.14em;margin-bottom:2px}#storyScene .ss-caption{position:absolute;left:max(20px,env(safe-area-inset-left));top:calc(11% + 16px);padding-left:10px;border-left:2px solid #e0573f;text-shadow:0 1px 4px #000;animation:ssCaption 4.2s ease both}#storyScene .ss-caption[hidden]{display:none}#storyScene .ss-caption b{display:block;font-size:13px;letter-spacing:.2em;color:#f3eedf}#storyScene .ss-caption span{display:block;margin-top:2px;font-size:11px;letter-spacing:.12em;color:#f0a58e}@keyframes ssCaption{0%{opacity:0}14%,76%{opacity:1}100%{opacity:0}}@media(max-height:480px){#storyScene .ss-caption b{font-size:11px}#storyScene .ss-caption span{font-size:10px}}#storyScene .ss-skip{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:calc(2% + env(safe-area-inset-bottom));min-height:40px;padding:8px 14px;background:#0009;color:#e8e2d2;border:1px solid #fff5;font:inherit;font-size:12px}#storyScene .ss-radio-only .ss-face{display:none}body.story-scene #hud,body.story-scene #touch{visibility:hidden!important}@media(max-height:480px){#storyScene .ss-talk{font-size:13px;padding:7px 12px}}';doc.head.appendChild(css);
  const talkText=el.querySelector('.ss-talk span'),reveal=win.Typewriter?win.Typewriter.createReveal({element:talkText,audio:()=>win.GameAudio}):null;
  const bossPoint=u=>{const p=u.g.position;return [p.x,p.y,p.z]},say=i=>{const [,who,text]=run.sc.lines[i];run.lineAt=run.sc.lines[i][0];el.querySelector('.ss-talk').style.visibility=text?'':'hidden';el.querySelector('b').textContent=who;el.querySelector('.ss-talk').classList.toggle('ss-radio-only',who.startsWith('正規軍'));el.querySelector('.ss-face').dataset.actor=win.CommPortraits?.actorFor(who)||'signal';el.querySelector('.ss-talk').dataset.line=String(i);el.querySelector('.ss-talk').dataset.full=text;if(reveal)reveal.set(text);else talkText.textContent=text};
  // Before a fight the squad stands to arms (2026-10-31 user: the player's machine must take a proper ready stance so it reads as "we are about to fight"): the weapon is raised
  // and aimed at the threat, and the stance is the same on every line, never following whoever speaks (moving in step with the speaker looked unnatural and creepy). The threat is the
  // boss in an entrance scene, and straight ahead of each machine in an arrival scene. The victory conversation (mission-clear.js) keeps its relaxed stance.
  function poseConversation(r){
   // The boss stands at ease in its reveal (arms down, weapons low), which also keeps its chest and neck plates from being dragged out of shape by raised arms in the close-ups.
   // The boss stands ready, sabers drawn and held low with its idle sway, rather than frozen at ease (2026-10-31 user: it looked like a statue); the close-ups are checked so the arms and blades stay clear of the face.
   // (While the regular army is being cut down the ace is driven by the ambush itself; posing it at ease here froze its arms for the whole fight.)
   // The shots that look at the upper body and face (tilt up, push-in, face) keep the at-ease pose: with the arms raised the chest and neck plates are dragged out of shape and cover the face (checked in the close-up frames).
   let shotNow;for(let i=r.line;i>=0&&!shotNow;i--)shotNow=r.sc.lines[i]?.[3]?.shot;const closeUp=['tilt','push','face'].includes(shotNow);
   // 2026-11-27 user (trailer review): the player's arms twitched through the stage 5 missile launch. That scene stars the player
   // (StageStory 'icbm5', unit = player), so the boss guard below and the actors' aim pass both wrote the same arms every frame,
   // and the aim pass aimed the player at its own chest, which flipped the arm every other frame (413 reversals in 15 s).
   // A unit that is also one of the actors is posed once, as an actor, and an actor never aims at itself.
   const unitIsActor=r.actors.some(a=>a.unit===r.unit);
   if(!unitIsActor&&!r.arrival&&!win.AceAmbush?.state?.()&&r.unit?.g?.userData?.skinnedLegion&&legionRigModule){const u=r.unit;/* Native low guard retains the animated pelvis and legs, including close-ups. */legionRigModule.updateLegionRig(u,0,false,false,.016,['ground_ace','space_heavy'].includes(u.frame)?{space:isSpace(),groundHeight:u.g.position.y,weapon:5,cinematic:true,dialogueGuard:1,quickBoost:0,crouch:isSpace()?0:.45/* 2026-11-29 user: bend the knees a little, drop the hips */}:closeUp?{space:isSpace(),groundHeight:u.g.position.y,weapon:0,resultIdle:true,quickBoost:0}:{space:isSpace(),groundHeight:u.g.position.y,weapon:5,cinematic:true,quickBoost:0});u.g.updateMatrixWorld(true)}
   const aimAt=u=>{if(!r.arrival&&r.unit?.g&&u!==r.unit){const b=bossPoint(r.unit);return new THREE.Vector3(b[0],b[1]+r.sc.height*((r.sc.focus??.62)<.3?0:.5),b[2])}
    const ahead=new THREE.Vector3(0,0,-1).applyQuaternion(u.g.getWorldQuaternion(new THREE.Quaternion()));ahead.y=0;ahead.normalize();return u.g.position.clone().addScaledVector(ahead,70).add(new THREE.Vector3(0,5,0))};
   for(const a of r.actors){const u=a.unit,rig=u.g.userData.skinnedLegion;if(!rig||!legionRigModule)continue;
    legionRigModule.updateLegionRig(u,0,false,false,.016,{space:isSpace(),groundHeight:u.g.position.y,weapon:u===player?weapon:(u.g.userData.selectedWeapon??0),aim:aimAt(u),quickBoost:0});u.g.updateMatrixWorld(true)}
  }
  function applyArrivalPose(r,progress){const p=ease01(progress),travel=ease01(Math.min(1,p/.24));
   for(let i=0;i<r.actors.length;i++){const a=r.actors[i],move=r.sc.motion[i]||[0,0,0],u=a.unit,weight=i===0?.35:.28;u.g.position.set(a.position.x+move[0]*weight*travel,a.position.y,a.position.z+move[1]*weight*travel);u.g.rotation.y=a.yaw+move[2]*travel}
   poseConversation(r);
  }
  function end(notify=true){if(!run)return;const r=run;win.ScreenFlash?.clear();if(r.eyeFlash){r.eyeFlash.dispose();r.eyeFlash=null}if(r.charge)finishCharge(r);if(r.outro)finishOutro(r,false);if(r.death)finishDeath(r,false);restoreBossPose(r);win.SceneStage.exit(r.space);win.AceAmbush?.end(!notify);win.AceDuel?.end(r);if(r.sc.arrival)(r.moveStarted||applyArrivalPose(r,notify?1:Math.min(1,r.t/((r.sc.talkDuration||r.sc.duration)*.58)),0));for(const a of r.actors)if(r.moveStarted&&a.unit?.g?.userData)a.unit.g.userData.walkSpeed=a.walkSpeed;el.querySelector('.ss-talk').style.visibility='';run=null;reveal?.cancel();caption.hidden=true;el.hidden=true;doc.body.classList.remove('story-scene');if(r.cameraStart){camera.position.copy(r.cameraStart.position);camera.quaternion.copy(r.cameraStart.quaternion);camera.fov=r.cameraStart.fov;camera.updateProjectionMatrix()}
   if(notify)r.onEnd?.()}
  // (player and camera are index.html's top-level bindings, not window properties.)
 // Starts a scene for the unit; false when there is none for this id (the caller then keeps its old behaviour).
  /* 2026-11-28 user: a story scene (encounter, withdrawal, defeat) is a separate space from the stage. The squad must not
     appear wherever it happened to be fighting ("why is it standing there?" while the regular army is cut down), and
     nothing from either side carries over. At the start the player and wingmen are recorded and stood in a fixed
     line in front of the scene's machine (captain in the middle, wingmen to the sides and a little back, all facing
     it); during an ambush lead-in (the regular army being destroyed) they are not shown at all. A scene's own pose
     callback may still place them. At the end they go back exactly where they were, and the scene's explosions and
     smoke are cleared with the fight's projectiles. */
  /* 2026-11-28 user: every boss entrance opens on the enemy machine coming at us at speed with the camera glued to it
     (timing reference only: no art copied). Before the scene's own first line, three cuts (see tickCharge) bring it from
     far away onto the exact spot and facing the scene starts it at, so the scene carries on unchanged. User calls: the
     travel must not be short; frame the chest / base of the neck, never start from the feet; always show its front.
     aktauBlack is left out: its entrance is the three machines rising out of the sea. */
  const CHARGE_SCENES=new Set(['ace3','ace7','carlo9','carlo6','bork10','vesper8','siloAce','caveAce','aktauAce']);
  // 2026-11-28 user: the travel was too short (2.0 s) -> 4.5 s.
  const CHARGE={chase:2.2,front:2.6,face:1.6};CHARGE.total=CHARGE.chase+CHARGE.front+CHARGE.face;
  function setupCharge(r){const u=r.unit,g=u?.g;if(!g)return null;
   // Where the scene itself starts the machine: let its pose (or the ambush) place it once at t=0.
   try{if(r.sc.leadIn)win.AceAmbush?.tick?.(0);if(r.pose)r.pose(r,0)}catch(_){}
   const target=g.position.clone(),rot=g.rotation.clone(),h=Math.max(6,Number(r.sc.height)||10),space=typeof isSpace==='function'&&isSpace();
   // It charges at whoever it is about to meet: the squad, or in an ambush the regular-army line.
   let f=new THREE.Vector3();const army=r.sc.leadIn?(legionRigModule?.regularArmyActors?.()||[]).filter(a=>a?.g):[];
   if(army.length){const c=new THREE.Vector3();for(const a of army)c.add(a.g.getWorldPosition(new THREE.Vector3()));c.divideScalar(army.length);f.subVectors(c,target);f.y=0}
   else if(!r.sc.leadIn&&player?.g){f.subVectors(player.g.position,target);f.y=0}
   if(f.lengthSq()<1){const v=win.BodyFrame.shoulderFront(u,r.sc.front??-1);f.set(v[0],0,v[2])}if(f.lengthSq()<1e-6)f.set(0,0,1);f.normalize();
   const side=new THREE.Vector3(-f.z,0,f.x),dist=THREE.MathUtils.clamp(h*30,300,680),start=target.clone().addScaledVector(f,-dist);if(!space)start.y=target.y+h*.35;
   const T=THREE,mat=new T.SpriteMaterial({map:glowTexture(),color:0x9fd8ff,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false,opacity:0}),flare=new T.Sprite(mat);if(typeof scene!=='undefined')scene.add(flare);
   // Which local axis is a model's front differs between machines (a yaw from the game's -Z rule, or from the feet,
   // showed the ace's back). The thrusters are on the back: with them lit, front = from their centre to the chest.
   const sign=visualFrontSign(u,space);
   return {t:0,target,rot,f,side,start,h,space,flare,shake:0,yaw:sign>0?Math.atan2(f.x,f.z):Math.atan2(-f.x,-f.z)}}
  const visualFrontSign=(u,space)=>win.BodyFrame.thrusterFront(u,space); // body-frame.js
  // Keep a prelude/outro camera out of the scenery: if a building or a container stack is between the point it looks
  // at and the camera, bring the camera in to just in front of it (2026-11-29: at the Aktau quay the retreat outro
  // filmed the inside of a container stack). The solid meshes are gathered once per prelude/outro.
  function clearEye(o,eye,look){if(!o.meshes)o.meshes=solidMeshes();const dir=eye.clone().sub(look),len=dir.length();if(len<1e-3)return eye;dir.divideScalar(len);
   occluder.set(look,dir);occluder.near=0;occluder.far=len;let hits=[];try{hits=occluder.intersectObjects(o.meshes,false)}catch(_){}
   if(!hits.length)return eye;return look.clone().addScaledVector(dir,Math.max(Math.min(len,4),hits[0].distance-1.5))}
  let glowTex=null;function glowTexture(){if(glowTex)return glowTex;const c=doc.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),gr=x.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(170,220,255,.85)');gr.addColorStop(1,'rgba(80,150,255,0)');x.fillStyle=gr;x.fillRect(0,0,64,64);glowTex=new THREE.CanvasTexture(c);return glowTex}
  function chargePos(c,s){const p=c.start.clone().lerp(c.target,s);if(!c.space)p.y+=Math.sin(Math.PI*s)*c.h*.5*(1-s);return p}
  // Cut timing learned from same-genre entrances (Missing Link cutscenes, studied 2026-11-28 via vidIQ): an approach is
  // 2-3 cuts of 2-4 s; the face is held back for the last cut, which comes in tight on the head as the machine brakes.
  //   1 chase (2.2 s): from high behind, wide lens, wind shake, running at whoever it meets (its back to us)
  //   2 front (2.6 s): in front of it, backing away at chest height, chest/waist framed, about 2x its height, standard lens
  //   3 face  (1.6 s): fixed telephoto on the neck/head; it brakes into the shot (dust, shake, FOV punch), the eye lights
  function tickCharge(r,dt){const c=r.charge,g=r.unit.g,T=THREE;if(r.space?.leadIn)squadShown(r.space,false);squadOnCue(r,null);c.t+=dt;const t=c.t,
   // Candidate 2026-12-31 (stage 3 only): a shorter charge with one continuous speed profile
   // (accelerate 1.2 s, cruise, brake 1.0 s). The old three-piece curve dropped 127->55 m/s at the
   // front cut and spiked to ~181 m/s at the face cut (measured), which read as a lurch, then a crawl.
   CH=(r.id==='ace3'||r.id==='ace7')?{chase:1.5,front:1.7,face:1,total:4.2}:CHARGE,A=CH.chase,F=A+CH.front;
   let s;if(r.id==='ace3'||r.id==='ace7'){const TT=CH.total,acc=.9,brk=TT-.8,V=1/(TT-acc/2-(TT-brk)/2);
    s=t<acc?V*t*t/(2*acc):t<brk?V*(acc/2+t-acc):1-V*(TT-t)*(TT-t)/(2*(TT-brk));s=Math.min(1,s)}
   else if(t<A){const p=t/A;s=.55*Math.pow(p,1.3)}else if(t<F){const p=(t-A)/CHARGE.front;s=.55+.37*p}else{const p=Math.min(1,(t-F)/.5);s=.92+.08*(1-Math.pow(1-p,3))}
   const pos=chargePos(c,s);g.position.copy(pos);g.rotation.set(0,c.yaw,0);g.updateMatrixWorld(true);
   const braking=t>=F&&t<F+.5,rig=g.userData.skinnedLegion;if(rig&&t<F+.6)try{legionRigModule?.updateLegionRig?.(r.unit,s<1?1:0,true,s<1,dt,{quickBoost:s<.92?1:.4,space:c.space})}catch(_){}
   const up=new T.Vector3(0,1,0),fl=c.flare,jet=pos.clone().addScaledVector(c.f,-c.h*.35).add(new T.Vector3(0,c.h*.55,0));fl.position.copy(jet);fl.material.opacity=t<F+.3?1:Math.max(0,1-(t-F-.3)/.3);fl.scale.setScalar(c.h*((r.id==='ace3'||r.id==='ace7')?0.95:.7)*(.85+.15*Math.random()));
   if(((r.id==='ace3'||r.id==='ace7')?s>.97:t>=F)&&!c.braked){c.braked=true;c.shake=1.6;if(typeof sfx==='function')try{sfx('blastHeavy',c.target)}catch(_){}if(!c.space)try{(win.Blasts?.landDust||win.Blasts?.dust)?.call(win.Blasts,c.target.clone(),2.2)}catch(_){}}
   c.shake=Math.max(0,c.shake-dt*2.6);let eye,look,fov;
   if(t<A){const p=t/A,fast=r.id==='ace3'||r.id==='ace7';eye=pos.clone().addScaledVector(c.f,-c.h*(fast?1.9:2.3)).addScaledVector(c.side,c.h*.5).addScaledVector(up,c.h*(fast?.95:1.15));look=pos.clone().addScaledVector(up,c.h*.6).addScaledVector(c.f,c.h*2);fov=(fast?68:60)-6*p}
   else if(t<F){const p=(t-A)/CH.front;eye=pos.clone().addScaledVector(c.f,c.h*THREE.MathUtils.lerp((r.id==='ace3'||r.id==='ace7')?2:2.4,(r.id==='ace3'||r.id==='ace7')?1.45:1.8,p)).addScaledVector(c.side,c.h*.25).addScaledVector(up,c.h*.6);look=pos.clone().addScaledVector(up,c.h*.6);fov=(r.id==='ace3'||r.id==='ace7')?50:45}
   else{const q=Math.min(1,(t-F)/CH.face),punch=12*Math.exp(-(t-F)*7)*Math.min(1,(t-F)/.05);// Aim at the real head (its bone), not a guessed fraction of the height: the ace's head sits lower than 0.86 of it.
    if(!c.headAt){const hb=rig?.skin?.skeleton?.getBoneByName('Head');c.headAt=hb?hb.getWorldPosition(new T.Vector3()).sub(g.position):new T.Vector3(0,c.h*.8,0)}
    const headW=c.target.clone().add(c.headAt);eye=headW.clone().addScaledVector(c.f,c.h*((r.id==='ace3'||r.id==='ace7')?1.05:1.25)).addScaledVector(c.side,c.h*.1).addScaledVector(up,-c.h*.12);look=headW.clone().addScaledVector(up,-c.h*.04);fov=30-3*q+punch;
    // The eye lights as the face is finally shown.
    const head=rig?.skin?.skeleton?.getBoneByName('Head');if(head&&t>F+.55){if(!c.eye){c.eye=new T.Sprite(new T.SpriteMaterial({map:glowTexture(),color:0xff4040,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}));if(typeof scene!=='undefined')scene.add(c.eye)}
     const k=Math.min(1,(t-F-.55)/.12),hp=head.getWorldPosition(new T.Vector3()).addScaledVector(c.f,c.h*.06);c.eye.position.copy(hp);c.eye.material.opacity=k*(.8+.2*Math.sin(t*30));c.eye.scale.setScalar(c.h*(.22-.1*Math.min(1,(t-F-.55)/.5)))}}
   const wind=t<F?(t<A?.45:.22)*c.h/10:0,amp=wind+c.shake*.9*c.h/10,j=()=>(Math.random()*2-1)*amp;eye.x+=j();eye.y+=j();eye.z+=j();
   if(!c.space){const gy=groundAt(eye.x,eye.z,eye.y-5);if(eye.y<gy+1.5)eye.y=gy+1.5}
   eye=clearEye(c,eye,look);
   // Candidate 2026-12-31 (stage 3 only): swing between the three charge cuts over .4 s instead of teleporting.
   if(r.id==='ace3'||r.id==='ace7'){const cut=t<A?0:t<F?1:2;if(c.cut!==undefined&&c.cut!==cut&&c.prevEye){c.blendFrom={eye:c.prevEye,look:c.prevLook,fov:c.prevFov};c.blendAt=t}c.cut=cut;
    if(c.blendFrom){const k=Math.min(1,(t-c.blendAt)/.7),e=k*k*(3-2*k);if(k>=1)c.blendFrom=null;else{eye=c.blendFrom.eye.clone().lerp(eye,e);look=c.blendFrom.look.clone().lerp(look,e);fov=c.blendFrom.fov+(fov-c.blendFrom.fov)*e}}
    c.prevEye=eye.clone();c.prevLook=look.clone();c.prevFov=fov}
   camera.position.copy(eye);camera.lookAt(look);if(c.shake>0)camera.rotateZ((Math.random()*2-1)*.03*c.shake);camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
   if(t>=CH.total)finishCharge(r)}
  /* 2026-11-29 (same-genre reference, Missing Link retreats): a boss that withdraws at the end of its scene gets a
     ~5.4 s outro after the last line: 1 ignition close-up on its back, low and near (1.3 s); 2 a high wide shot seeing it
     boost away and climb (2.6 s); 3 the empty spot held with the dust settling (1.5 s). A separate space like the
     entrance: the machine goes back where the scene left it when the outro ends, and the stage's own withdrawal runs. */
  const RETREAT_OUTRO=new Set(['carlo9out','aktauAceOut']);
  const OUTRO={fire:1.3,away:2.6,empty:1.5};OUTRO.total=OUTRO.fire+OUTRO.away+OUTRO.empty;
  function setupOutro(r){const u=r.unit,g=u?.g;if(!g)return null;const T=THREE,h=Math.max(6,Number(r.sc.height)||10),space=typeof isSpace==='function'&&isSpace();
   const d=new T.Vector3();if(player?.g){d.subVectors(g.position,player.g.position);d.y=0}if(d.lengthSq()<1){const v=win.BodyFrame.shoulderFront(u,r.sc.front??-1);d.set(-v[0],0,-v[2])}if(d.lengthSq()<1e-6)d.set(0,0,-1);d.normalize();
   const sign=visualFrontSign(u,space),mat=new T.SpriteMaterial({map:glowTexture(),color:0x9fd8ff,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false,opacity:0}),flare=new T.Sprite(mat);if(typeof scene!=='undefined')scene.add(flare);
   // frame on the body it really has: the transforming ace leaves in jet form, a flat craft far lower than its scene height
   // (filmed 2026-11-29: the jet sat on the bottom edge and the flare, sized for a standing mech, hid it)
   let v=h,cy=h*.5,len=h*.7;try{const b=new T.Box3().setFromObject(g);if(!b.isEmpty()){v=Math.min(h,Math.max(1.5,b.max.y-b.min.y));cy=(b.max.y+b.min.y)/2-g.position.y;const sz=b.getSize(new T.Vector3());len=Math.max(v*.7,Math.max(sz.x,sz.z)*.5)}}catch(_){}
   return {t:0,start:g.position.clone(),rot:g.rotation.clone(),visible:g.visible,d,side:new T.Vector3(-d.z,0,d.x),h,v,cy,len,space,flare,yaw:sign>0?Math.atan2(d.x,d.z):Math.atan2(-d.x,-d.z)}}
  function tickOutro(r,dt){cueSquad(r);const o=r.outro,g=r.unit.g,T=THREE;o.t+=dt;const t=o.t,A=OUTRO.fire,B=A+OUTRO.away,up=new T.Vector3(0,1,0);
   let travel=0;if(t>=A){const p=Math.min(1,(t-A)/OUTRO.away);travel=p*p}
   const pos=o.start.clone().addScaledVector(o.d,o.h*16*travel).addScaledVector(up,(o.space?.4:1)*o.h*4*travel);g.position.copy(pos);g.rotation.set(0,o.yaw,0);g.visible=t<B||!o.visible?o.visible:false;g.updateMatrixWorld(true);
   const rig=g.userData.skinnedLegion;if(rig&&t<B)try{legionRigModule?.updateLegionRig?.(r.unit,t>=A?1:0,true,t>=A,dt,{quickBoost:t>=A?1:Math.min(1,t/A),space:o.space})}catch(_){}
   const jet=pos.clone().addScaledVector(o.d,-Math.min(o.h*.35,o.len*.5)).addScaledVector(up,o.cy+o.v*.05);o.flare.position.copy(jet);o.flare.material.opacity=t<A?Math.min(1,t/A*1.4):t<B?1:0;o.flare.scale.setScalar(o.v*(t<A?.35+.5*t/A:.8)*(.85+.15*Math.random()));
   if(t>=A&&!o.lifted){o.lifted=true;o.shake=.7;if(!o.space)try{(win.Blasts?.landDust||win.Blasts?.dust)?.call(win.Blasts,o.start.clone(),1.3)}catch(_){}}
   o.shake=Math.max(0,(o.shake||0)-dt*2);let eye,look,fov;
   if(t<A){// ignition: low and close behind it (between it and the squad), on the backpack
    eye=o.start.clone().addScaledVector(o.d,-o.h*1.3).addScaledVector(o.side,o.h*.35).addScaledVector(up,o.cy-o.v*.05);look=o.start.clone().addScaledVector(up,o.cy+o.v*.12);fov=40}
   else{// high wide, seeing it go; then hold on the empty spot
    eye=o.start.clone().addScaledVector(o.d,-o.h*2.2).addScaledVector(o.side,o.h*1.6).addScaledVector(up,o.h*2.3);
    look=t<B?pos.clone().addScaledVector(up,o.cy).lerp(o.start.clone().addScaledVector(o.d,o.h*6),.25):o.start.clone().addScaledVector(o.d,o.h*3).addScaledVector(up,o.h*.8);fov=50}
   const amp=o.shake*.6*o.h/10,j=()=>(Math.random()*2-1)*amp;eye.x+=j();eye.y+=j();eye.z+=j();
   if(!o.space){const gy=groundAt(eye.x,eye.z,eye.y-5);if(eye.y<gy+1.5)eye.y=gy+1.5}
   eye=clearEye(o,eye,look);
   camera.position.copy(eye);camera.lookAt(look);camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
   if(t>=OUTRO.total)finishOutro(r,true)}
  function finishOutro(r,thenEnd){const o=r.outro;if(!o)return;r.outro=null;const g=r.unit?.g;if(g){g.position.copy(o.start);g.rotation.copy(o.rot);g.visible=o.visible;g.updateMatrixWorld(true)}o.flare.removeFromParent();o.flare.material.dispose();if(thenEnd)end()}
  /* 2026-11-29 (same-genre reference, Missing Link kills): a boss whose scene ends in its death gets a ~4.8 s outro after
     the last line: 1 a fast push-in on the chest that slows to a crawl, sparks bursting (1.1 s); 2 a still telephoto on
     the head as its eye goes dark (0.9 s); 3 a low wide shot: it blows up (the game's finale blast) and the fire and smoke
     are held (2.8 s). For a death scene without its own explosion. Both current ones blow up inside the scene already
     (carlo6out: hull detonation; bork10out: he is gone before the last line), so none uses it: filmed on the real
     Bork, it showed empty space and then a second explosion. */
  const DEATH_OUTRO=new Set();
  const DEATH={zoom:1.1,head:.9,blast:2.8};DEATH.total=DEATH.zoom+DEATH.head+DEATH.blast;
  function setupDeath(r){const u=r.unit,g=u?.g;if(!g)return null;const T=THREE,h=Math.max(6,Number(r.sc.height)||10),rig=g.userData.skinnedLegion;g.updateMatrixWorld(true);
   const bone=n=>rig?.skin?.skeleton?.getBoneByName(n)?.getWorldPosition(new T.Vector3()),pos=g.position.clone(),chest=bone('Spine02')||pos.clone().add(new T.Vector3(0,h*.6,0)),head=bone('Head')||pos.clone().add(new T.Vector3(0,h*.85,0));
   const d=new T.Vector3();if(player?.g){d.subVectors(player.g.position,pos);d.y=0}if(d.lengthSq()<1){const v=win.BodyFrame.shoulderFront(u,r.sc.front??-1);d.set(v[0],0,v[2])}if(d.lengthSq()<1e-6)d.set(0,0,1);d.normalize();
   const eye=new T.Sprite(new T.SpriteMaterial({map:glowTexture(),color:0xff4a3a,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false,opacity:0}));if(typeof scene!=='undefined')scene.add(eye);
   // The squad stands in a line in front of it (stageSquad): shoot from 40 deg off that line for the close shots and
   // from the side for the blast, so no squad machine is between the camera and the explosion.
   const side=new T.Vector3(-d.z,0,d.x),cam=d.clone().multiplyScalar(Math.cos(.7)).addScaledVector(side,Math.sin(.7)).normalize();
   return {t:0,pos,chest,head,d:cam,face:d,side,h,visible:g.visible,eye,space:typeof isSpace==='function'&&isSpace()}}
  function tickDeath(r,dt){cueSquad(r);const o=r.death,g=r.unit.g,T=THREE;o.t+=dt;const t=o.t,A=DEATH.zoom,B=A+DEATH.head,up=new T.Vector3(0,1,0);let eye,look,fov;
   if(t<A){const p=t/A,k=1-Math.pow(1-p,4);eye=o.chest.clone().addScaledVector(o.d,o.h*THREE.MathUtils.lerp(3.2,1.35,k)).addScaledVector(o.side,o.h*.25);look=o.chest.clone();fov=40;
    if(!o.sparked){o.sparked=true;try{win.Blasts?.puff?.(o.chest.clone().addScaledVector(o.d,o.h*.15),.9);win.Blasts?.explode?.(o.chest.clone().addScaledVector(o.side,o.h*.2),.45)}catch(_){}if(typeof sfx==='function')try{sfx('thud',o.chest)}catch(_){}}}
   else if(t<B){const q=(t-A)/DEATH.head;eye=o.head.clone().addScaledVector(o.d,o.h*1.3).addScaledVector(up,-o.h*.08);look=o.head.clone();fov=26-2*q;
    // its eye glows once more and goes dark
    o.eye.position.copy(o.head.clone().addScaledVector(o.d,o.h*.06));o.eye.material.opacity=q<.35?1:Math.max(0,1-(q-.35)/.45)*(.6+.4*Math.random());o.eye.scale.setScalar(o.h*.2)}
   else{o.eye.material.opacity=0;eye=o.pos.clone().addScaledVector(o.side,o.h*4.2).addScaledVector(o.face,-o.h*.6).addScaledVector(up,o.h*.3);look=o.pos.clone().addScaledVector(up,o.h*.5);fov=52;
    if(!o.blown){o.blown=true;try{if(typeof finaleBlast==='function')finaleBlast(r.unit);else win.Blasts?.explode?.(o.chest,3)}catch(_){}}
    if(t>=B+.18&&g.visible)g.visible=false;win.FinaleBlast?.tick?.(dt)} // the finale blast is only aged by its owners (mission clear, silo), so age it here
   if(!o.space){const gy=groundAt(eye.x,eye.z,eye.y-5);if(eye.y<gy+1.5)eye.y=gy+1.5}
   const amp=(o.blown?Math.max(0,1-(t-B)/1.2)*.8:0)*o.h/10,j=()=>(Math.random()*2-1)*amp;eye.x+=j();eye.y+=j();eye.z+=j();
   eye=clearEye(o,eye,look);
   camera.position.copy(eye);camera.lookAt(look);camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
   if(t>=DEATH.total)finishDeath(r,true)}
  function finishDeath(r,thenEnd){const o=r.death;if(!o)return;r.death=null;o.eye.removeFromParent();o.eye.material.dispose();if(thenEnd)end()}
  function finishCharge(r){const c=r.charge;if(!c)return;r.charge=null;const g=r.unit?.g;if(g){g.position.copy(c.target);g.rotation.copy(c.rot);g.updateMatrixWorld(true)}c.flare.removeFromParent();c.flare.material.dispose();if(c.eye){c.eye.removeFromParent();c.eye.material.dispose()}el.querySelector('.ss-talk').style.visibility='';if(r.line>=0)say(r.line)}
  // Squad staging for a boss scene lives in scene-stage.js (refactor stage 4, 2026-12-01).
  function stageSquad(sc,unit){return win.SceneStage.stageSquad(sc,unit)}
  function squadShown(space,show){return win.SceneStage.squadShown(space,show)}
  function play(id,{unit,frame,pose,poseKey,camera:customCamera,onEnd}={}){const sc=bossScene(id);if(!sc||!unit||run)return false;const space=stageSquad(sc,unit);const actors=[player,...(allies||[])].filter(u=>u?.g).map(actor=>({unit:actor,isPlayer:actor===player,position:actor.g.position.clone(),yaw:actor.g.rotation.y}));run={id,sc,unit,frame,pose,poseKey,customCamera,onEnd,t:0,line:-1,lineAt:0,actors,space,cameraStart:{position:camera.position.clone(),quaternion:camera.quaternion.clone(),fov:camera.fov}};win.SceneStage.enter({wrecks:true,units:[unit]});if(sc.leadIn)win.AceAmbush?.begin(id,unit);if(sc.duel)win.AceDuel?.begin(run);el.hidden=false;doc.body.classList.add('story-scene');if(sc.alarm&&typeof soundAlarm==='function')soundAlarm();say(0);run.line=0;if(CHARGE_SCENES.has(id)){run.charge=setupCharge(run);if(run.charge)el.querySelector('.ss-talk').style.visibility='hidden'}return true}
  // Restarts the fade each time a scene opens; a scene without a caption (boss entrances) keeps it hidden.
  const caption=el.querySelector('.ss-caption');function showCaption(c){if(!c){caption.hidden=true;return}caption.querySelector('b').textContent=c[0];caption.querySelector('span').textContent=c[1];caption.hidden=false;caption.style.animation='none';void caption.offsetWidth;caption.style.animation=''}
  function playArrival(stage,{onEnd}={}){const sc=arrival(stage);if(!sc||run||!player)return false;const actors=[player,...(allies||[])].filter(u=>u?.g).map(unit=>({unit,isPlayer:unit===player,position:unit.g.position.clone(),yaw:unit.g.rotation.y,walkSpeed:unit.g.userData.walkSpeed}));run={id:sc.id,sc,unit:player,onEnd,t:0,line:-1,lineAt:0,arrival:true,actors,lastTravel:0,cameraStart:{position:camera.position.clone(),quaternion:camera.quaternion.clone(),fov:camera.fov}};win.SceneStage.enter();el.hidden=false;doc.body.classList.add('story-scene');say(0);run.line=0;showCaption(sc.caption);return true}
  // Which machine is talking: the captain is the player, SHRIKE 2 and 3 are the wingmen; radio voices (ROOST NINE, the commander) have no machine, so they keep the place shot.
  const speakerUnit=who=>/SHRIKE 1/.test(who)?player:/SHRIKE 3|LYRA|SQUAD LINK/.test(who)?(allies||[]).find(a=>/LYRA/.test(a.id)):/SHRIKE 2|CAIRN/.test(who)?(allies||[]).find(a=>/CAIRN/.test(a.id)):null;
  // Is any scenery between the subject `a` and the camera `b`? The ray is cast from the camera, so a one-sided wall counts when its visible face points at the camera. Real drawn geometry is tested, not just the collision boxes (roof panels and hull plates that hid the whole picture were not colliders). Machines,
  // skinned meshes and see-through effects never count. Called once per shot, not per frame.
  const occluder=new THREE.Raycaster();
  // (The boss-scene getter is named bossScene so that `scene` below is the drawn 3D scene.)
  // Machines are skipped, but facilities (which are targets too) are scenery and must count.
  function solidMeshes(){const machine=u=>u?.g&&(u.type==='mech'||u.mobileBoss||u.landBoss||u.isAce||u.g.userData.skinnedLegion),roots=new Set([player.g,...(allies||[]).map(u=>u.g),...(typeof units!=='undefined'?units:[]).filter(machine).map(u=>u.g),...(typeof targets!=='undefined'?targets:[]).filter(machine).map(u=>u.g)]),meshes=[];
   // Drawn solid meshes only (no machines, skinned or see-through things, nothing without positions), so one odd object cannot break the test.
   const walk=o=>{if(!o.visible||roots.has(o))return;if(o.isMesh&&!o.isSkinnedMesh&&o.geometry?.attributes?.position&&!o.material?.transparent&&!(o.material?.blending>1))meshes.push(o);for(const child of o.children)walk(child)};walk(scene);return meshes}
  function sceneryBetween(a,b,meshes=solidMeshes()){const dir=a.clone().sub(b),length=dir.length();if(length<1e-3)return false;dir.divideScalar(length);occluder.set(b,dir);occluder.near=0;occluder.far=length;
   try{return occluder.intersectObjects(meshes,false).length>0}catch(error){console.warn('scenery test failed',String(error));return false}}
  // The nearest unobstructed variant of a camera: swing round the subject, lift, then close in. The result is a rotate/lift/scale about the look point, so it can be reapplied to the
  // same shot as it slowly pushes in, without searching again.
  const UP=new THREE.Vector3(0,1,0);
  function applyAdjust(cam,adj){if(!adj)return cam;const look=new THREE.Vector3(...cam.look),rel=new THREE.Vector3(...cam.eye).sub(look).applyAxisAngle(UP,adj.angle).multiplyScalar(adj.scale);rel.y+=adj.lift;return {...cam,eye:look.add(rel).toArray()}}
  function findAdjust(cam,height,top,prev){const look=new THREE.Vector3(...cam.look),topV=top?new THREE.Vector3(...top):null,meshes=solidMeshes(),tries=[];for(const lift of [0,.35,.9,1.8])for(const scale of [1,.75,.55])for(const angle of [0,.5,-.5,1,-1,1.57,-1.57])tries.push({angle,scale,lift:lift*height});if(prev)tries.sort((x,y)=>(Math.abs(x.angle-prev.angle)+Math.abs(x.scale-prev.scale)+Math.abs(x.lift-prev.lift)/Math.max(1,height))-(Math.abs(y.angle-prev.angle)+Math.abs(y.scale-prev.scale)+Math.abs(y.lift-prev.lift)/Math.max(1,height)));
   for(const adj of tries){const eye=new THREE.Vector3(...applyAdjust(cam,adj).eye);if(!sceneryBetween(look,eye,meshes)&&(!topV||!sceneryBetween(topV,eye,meshes)))return adj}return null}
  // One adjustment per shot, found when the shot starts; null means the plain camera is already clear.
  // A shot also counts as blocked when scenery crosses the ray to the TOP of the subject: a structure can hang
  // into the upper frame (the Aktau mass-driver rail over the retreating ace, 2026-11-10 check) without ever
  // crossing the centre ray, so the centre test alone called that shot clear while the frame was half dark.
  function clearShot(r,key,make,height,top){if(r.shotKey!==key){r.shotKey=key;const base=make(0),eye0=new THREE.Vector3(...base.eye),look0=new THREE.Vector3(...base.look);const blocked=sceneryBetween(look0,eye0)||(top?sceneryBetween(new THREE.Vector3(...top),eye0):false);r.shotAdjust=blocked?findAdjust(base,height,top):null}return applyAdjust(make(Math.max(0,r.t-r.shotStart)),r.shotAdjust)}
  // The place shot plays out over the opening radio line(s) only, then the speakers take over.
  // Objective: the nearest live enemy (arrival scenes hold them asleep, so dormant ones count), else straight ahead.
  function objectivePoint(){const p=player.g.position;let best=null,bestD=Infinity;for(const t of (typeof targets!=='undefined'?targets:[])){if(!t?.g||t.dead||!t.enemy||t.mobileBoss&&!t.g.visible)continue;const d=t.g.position.distanceTo(p);if(d>12&&d<bestD){bestD=d;best=t}}return best?[best.g.position.x,best.g.position.y,best.g.position.z]:null}
  // Starts at the end of the talk: freezes where each machine stands and picks the heading; from then on the squad runs it.
  function startMoveOut(r){r.moveStarted=true;r.shotStart=r.t;const p=player.g.position;const goal=objectivePoint();r.moveHeading=moveHeading([p.x,p.y,p.z],goal);r.moveCap=goal?Math.max(14,Math.hypot(goal[0]-p.x,goal[2]-p.z)-MOVE_STANDOFF):1e4;r.moveStartPos=[p.x,p.y,p.z];
   for(const a of r.actors){a.base=a.unit.g.position.clone();a.baseYaw=a.unit.g.rotation.y}
   el.querySelector('.ss-talk').style.visibility='hidden';reveal?.cancel()}
  function groundAt(x,z,fallback){const terrain=typeof mapLayout!=='undefined'?mapLayout.terrain:null;return terrain?terrain.height(x,z):fallback}
  function moveOut(r,dt){if(!r.moveStarted)startMoveOut(r);const t=r.t-r.sc.talkDuration,space=typeof isSpace==='function'&&isSpace(),h=r.moveHeading;
   for(let i=0;i<r.actors.length;i++){const a=r.actors[i],u=a.unit,run=r.moveCap*Math.tanh(moveDistance(i,t,space)/r.moveCap),prev=u.g.position.clone();
    u.g.position.set(a.base.x+h[0]*run,a.base.y,a.base.z+h[1]*run);if(typeof resolveWorldCollision==='function')resolveWorldCollision(u.g.position,u.collisionRadius||(u.g.userData.skinnedLegion?3.3:2.8),prev);
    if(!space)u.g.position.y=groundAt(u.g.position.x,u.g.position.z,a.base.y);u.g.rotation.y=moveYaw(i,t,a.baseYaw,h);
    const rig=u.g.userData.skinnedLegion;if(!rig||!legionRigModule)continue;const speed=Math.hypot(u.g.position.x-prev.x,u.g.position.z-prev.z)/Math.max(dt,1e-3);
    u.g.userData.walkSpeed=Math.max(0,Math.min(18,speed));
    // Each machine's boots thump once per stride while it runs (2026-10-31 user: the run in the event movie was silent); in space there is nothing to step on.
    a.stepClock=(a.stepClock||0)+dt;if(!space&&speed>1.5){if(a.stepClock>=Math.max(.26,Math.min(.62,5.2/speed))){a.stepClock=0;if(typeof sfx==='function')sfx('foot',u===player?null:u.g.position.clone(),1.15)}}else if(speed<=1.5)a.stepClock=0;
    const ahead=u.g.position.clone().add(new THREE.Vector3(h[0]*70,5,h[1]*70));
    legionRigModule.updateLegionRig(u,speed>.5?1:0,space,space,Math.max(dt,.016),{space,groundHeight:u.g.position.y,weapon:u===player?weapon:(u.g.userData.selectedWeapon??0),aim:ahead,quickBoost:0});u.g.updateMatrixWorld(true)}}
  function moveCamera(r){const t=r.t-r.sc.talkDuration,p=player.g.position,cam=moveCameraFor(r.moveStartPos,r.moveHeading,[p.x,p.y,p.z],t);return clearShot(r,'move',()=>cam,8)}
  function dialogueCamera(r){const lines=r.sc.lines,who=lines[r.line]?.[1]||'',unit=speakerUnit(who),first=lines.findIndex(l=>speakerUnit(l[1])),placeEnd=first>0?lines[first][0]:r.sc.talkDuration,at=[player.g.position.x,player.g.position.y,player.g.position.z];
   if(unit?.g&&unit.g.visible&&!unit.dead){r.shotStart=lines[r.line][0];return clearShot(r,'a'+r.line,since=>speakerCameraFor([unit.g.position.x,unit.g.position.y,unit.g.position.z],unit.g.rotation.y,unit===player,since,r.sc.height),9)}
   return arrivalCameraFor({...r.sc,duration:Math.max(1,placeEnd)},Math.min(r.t,placeEnd),at)}
  // The way a machine faces, flat: from its toes and ankles when it is a rigged machine, otherwise its own forward (the scene says which local axis is the front).
  // The head bone of a rigged machine (its face is what the close-up is for); null for machines without a skeleton, which use the scene's height fraction.
  const headOf=unit=>win.BodyFrame.head(unit); // body-frame.js
  const facingOf=(unit,front=-1)=>win.BodyFrame.facing(unit,front); // body-frame.js
  // Boss entrance after the ambush: radio -> wide shot of the boss, the boss's own line -> telephoto close-up, the captain -> the captain.
  // 2026-12-19 user: in a three-machine squad the wingmen showed up in the boss's entrance shots. They stay hidden through the entrance,
  // except a wingman on its own line, whose speaker shot frames it. The player's machine keeps its place; restoreSquad puts everyone back.
  function squadOnCue(r,speaker){if(!r.space||(r.space.leadIn&&r.t<r.space.leadIn))return;for(const s of r.space.saved){if(s.u===player)continue;s.u.g.visible=s.visible&&(Array.isArray(speaker)?speaker.includes(s.u):s.u===speaker)}}
  // 2026-12-19 user: wingmen showed in the background of entrance, retreat and defeat scenes that do not use bossCamera (duel, custom camera, outro, death).
  // Every frame, on every path: a wingman is shown only on a line it speaks itself, plus the shots that are meant to show the squad (SQUAD_SHOTS).
  // The charge chase (tickCharge) keeps hiding every wingman, as before.
  const lyra=()=>(allies||[]).find(a=>/LYRA/.test(a.id)),
   SQUAD_SHOTS={icbm5:()=>true /* the squad looks up at the launch */,aktauBlack:r=>r.t>=24&&r.t<28.5 /* v3 shot 5, our side */,
    ace3out:r=>{const i=r.sc.lines.findIndex(l=>/LYRA/.test(l[1]||''));return i>=0&&r.line>=i?[lyra()]:false} /* LYRA comes in to cover the captain */};
  function cueSquad(r){if(!r.space)return;const rule=SQUAD_SHOTS[r.id]?.(r);if(rule===true){if(!(r.space.leadIn&&r.t<r.space.leadIn))for(const s of r.space.saved)s.u.g.visible=s.visible;return}
   const cur=r.outro||r.death?null:r.sc.lines[Math.max(0,r.line)],o=cur?.[3],ally=cur?speakerUnit(cur[1]||''):null,
    keep=[...(Array.isArray(rule)?rule:[]),...(ally&&ally!==player&&!ally.dead&&!(o?.shot&&o.shot!=='ally')?[ally]:[])].filter(Boolean);
   squadOnCue(r,keep)}
  function bossCamera(r){const lines=r.sc.lines,i=Math.max(0,r.line),who=lines[i]?.[1]||'';if(!lines[i])return squadOnCue(r,null),cameraFor(r.sc,r.t,bossPoint(r.unit),[player.g.position.x,player.g.position.y,player.g.position.z]);
   const kind=isBossVoice(who)?'boss':isCaptainVoice(who)?'captain':'radio',boss=bossPoint(r.unit),facing=win.BodyFrame.shoulderFront(r.unit,r.sc.front),/* staged cuts too: with the toe rule the stage 3 tilt and face cuts framed a leg / the sabers' lower edge (2026-11-30) */head=kind==='boss'?headOf(r.unit):null,at=[player.g.position.x,player.g.position.y,player.g.position.z],variant=lines.slice(0,i).filter(l=>!isBossVoice(l[1])&&!isCaptainVoice(l[1])).length;
   const opts=lines[i][3],end=lines[i+1]?lines[i+1][0]:r.sc.duration,full=Math.max(.8,opts?.hold||end-lines[i][0]),ally=speakerUnit(who),h=r.sc.height,
    // a line longer than 5.5 s is cut in two (reference shots last 3-5 s); the second half takes the next framing
    seg=!opts?.shot&&full>5.5&&r.t-lines[i][0]>=full/2?1:0,dur=full>5.5&&!opts?.shot?full/2:full,
    frame=lines.slice(0,i).filter(l=>(isBossVoice(l[1])?'boss':isCaptainVoice(l[1])?'captain':'radio')===kind).length+seg;
   squadOnCue(r,ally&&ally!==player&&!ally.dead&&!(opts?.shot&&opts.shot!=='ally')?ally:null);
   r.shotStart=lines[i][0]+seg*dur;
   const make=since=>{const staged=opts?.shot&&opts.shot!=='ally'?ceremonyShot(opts.shot,since,dur,boss,at,facing,headOf(r.unit),h):null;
     if(staged)return staged;
     if(ally&&ally!==player&&ally.g&&ally.g.visible&&!ally.dead)return speakerCameraFor([ally.g.position.x,ally.g.position.y,ally.g.position.z],ally.g.rotation.y,!!seg,since,h);
     return kind==='captain'?speakerCameraFor(at,player.g.rotation.y,!seg,since,h):bossShotFor(r.sc,kind,since,boss,at,variant+seg,facing,head,frame)},
    subjTop=h<=20?(kind==='captain'?[at[0],at[1]+9.5,at[2]]:ally&&ally!==player&&ally.g?[ally.g.position.x,ally.g.position.y+9.5,ally.g.position.z]:[boss[0],boss[1]+h,boss[2]]):null,
    cam=opts?.shot&&opts.shot!=='ally'?stagedClear(r,'b'+i,make,h*.3):clearShot(r,'b'+i+'_'+seg,make,kind==='boss'?h*.3:Math.max(9,h*.3),subjTop);
   // A beat with a shake (a footfall, the eye flaring) rattles the lens and settles within about a second.
   const since=Math.max(0,r.t-lines[i][0]);if(opts?.shake&&since<1.1){const a=opts.shake*Math.exp(-since*3.2)*.55;cam.eye=[cam.eye[0]+Math.sin(since*61)*a,cam.eye[1]+Math.cos(since*53)*a,cam.eye[2]+Math.sin(since*47+1)*a]}
   return cam}
  // A staged shot moves a long way, so the view is checked against the scenery every fifth of a second (not once) and swung clear when a wall comes between the lens and the machine.
  function stagedClear(r,key,make,height){const cam=make(Math.max(0,r.t-r.shotStart));if(r.stageKey!==key){r.stageKey=key;r.stageAt=-9;r.stageAdjust=null}
   if(r.t-r.stageAt>.2){r.stageAt=r.t;const blocked=sceneryBetween(new THREE.Vector3(...cam.look),new THREE.Vector3(...cam.eye));r.stageAdjust=blocked?findAdjust(cam,height):null}return applyAdjust(cam,r.stageAdjust)}
  // The ambush's own camera keeps its moves; only a view that scenery blocks is swung clear (looked at every few frames, and the same adjustment holds in between).
  function ambushClear(r,cam){if(r.ambushAt===undefined||r.t-r.ambushAt>.2){r.ambushAt=r.t;const blocked=sceneryBetween(new THREE.Vector3(...cam.look),new THREE.Vector3(...cam.eye));
   // Candidate 2026-12-31: keep the previous adjustment while it still clears, so the eye does not flip
   // between mirrored positions every re-check (measured 160-213 m one-frame jumps in the stage 3 ambush).
   if(r.ambushAdjust){const kept=applyAdjust(cam,r.ambushAdjust);if(!sceneryBetween(new THREE.Vector3(...kept.look),new THREE.Vector3(...kept.eye)))return kept}
   r.ambushAdjust=blocked?findAdjust(cam,9,null,r.ambushAdjust):r.ambushAdjust}return applyAdjust(cam,r.ambushAdjust)}
  const torsoBones=/^(hips|pelvis|spine|spine01|spine1)$/i;
  // Snap-and-hold timing (seconds): wind-up, strike, settle; overshoot is a fraction past the new pose.
  const SNAP={windup:.05,strike:.11,settle:.1,pull:.08,over:.1,follow:.18};
  const SNAP_CAP=40*60; // deg per second: at most 40 deg per 60 Hz frame on any bone
  const easeOutCubic=x=>1-Math.pow(1-Math.max(0,Math.min(1,x)),3);
  function snapWeight(t){const {windup:a,strike:b,settle:c,pull,over}=SNAP;
   if(t<=0)return 0;
   if(t<a)return -pull*Math.sin(Math.PI/2*t/a);
   if(t<a+b)return -pull+(1+over+pull)*easeOutCubic((t-a)/b);
   if(t<a+b+c)return 1+over*(1-ease01((t-a-b)/c));
   return 1}
  function idleWindow(r){
   switch(r.id){
    case 'ace3':case 'ace7':return [r.sc.leadIn,r.sc.duration];
    case 'carlo6':case 'carlo9':return [6,r.sc.duration];
    case 'carlo9out':return [0,r.sc.duration];
    case 'bork10':return r.t<14?[4,8]:[25.35,r.sc.duration];
    case 'aktauAce':case 'aktauAceOut':return [0,r.sc.duration];
    default:return null;
   }
  }
  function prepareBossPose(r,nextTime){
   // Undo presentation offsets before calling the authored pose. Stateful rig
   // solvers should always see their own previous output.
   const cut=r.id==='ace3'?r.sc.leadIn:undefined;
   const changed=r.poseKey&&r.poseKey(r.t)!==r.poseKey(nextTime);
   if(changed||(cut!==undefined&&r.t<cut&&nextTime>=cut)){
    const from=new Map(),root=r.unit.g;
    root.traverse(bone=>{if(bone.isBone)from.set(bone,bone.quaternion.clone())});
    r.poseBlend={at:r.t,from};
   }
   restoreBossPose(r);
  }
  function restoreBossPose(r){
   if(!r.poseRaw)return;
   for(const [node,rotation]of r.poseRaw)node.quaternion.copy(rotation);
   r.poseRaw.clear();
  }
  function presentBossPose(r){
   const blend=r.poseBlend;
   const window=idleWindow(r);
   const idle=window?ease01((r.t-window[0])/.4)*ease01((window[1]-r.t)/.4):0;
   // 2026-11-25 user (real device): the uniform 0.35 s blend made every boss move soft and slow, with no menace.
   // Machines read heavy when they move fast and then stop dead, so a pose change is now a short wind-up,
   // a quick strike into the new pose with a small overshoot, and a settle into a hold (snapWeight).
   // Handoffs onto a moving target (follow) stay monotonic so the quaternion arc cannot flip, but finish in 0.18 s.
   const slow=r.id==='ace3';
   // 2026-11-25 Codex round-3 audit: a big pose change (Bork's shoulder armour at 13.05 s, Carlo's hand at 10 s)
   // moved 65-69 deg in one frame, because the strike's first frame covers about half of the whole swing.
   // Stretch the clock only for those big swings so no bone outruns SNAP_CAP; normal moves keep their speed.
   if(blend&&blend.stretch===undefined){
    // A hand turns with its shoulder, arm and forearm, so add each joint's swing down the chain.
    let span=0;const acc=new Map();
    r.unit.g.traverse(node=>{const from=blend.from.get(node);const own=from&&node!==r.unit.g?node.quaternion.angleTo(from):0;
     const total=own+(acc.get(node.parent)||0);acc.set(node,total);span=Math.max(span,total)});
    const peak=slow?3/SNAP.follow:(1+SNAP.over+SNAP.pull)*3/SNAP.strike;
    blend.stretch=Math.max(1,span*180/Math.PI*peak/SNAP_CAP);
   }
   const since=blend?(r.t-blend.at)/blend.stretch:Infinity;
   const weight=blend?(slow?easeOutCubic(Math.min(1,since/SNAP.follow)):snapWeight(since)):1;
   if(weight===1)r.poseBlend=null;
   if(weight===1&&!idle)return;
   const raw=r.poseRaw||=new Map();
   if(idle){
    const transform=r.unit.transformerAce;
    if(transform?.form==='ma'&&transform.msVisual){
     const airframe=transform.msVisual;
     raw.set(airframe,airframe.quaternion.clone());
     airframe.rotateZ(Math.sin(r.t*2*Math.PI/3.6)*idle*.4*Math.PI/180);
    }else{
     if(!r.idleBones){
      r.idleBones=[];
      r.unit.g.traverse(node=>{if(node.isBone&&torsoBones.test(node.name))r.idleBones.push(node)});
     }
     for(const bone of r.idleBones){
      raw.set(bone,bone.quaternion.clone());
      const hip=/^(hips|pelvis)$/i.test(bone.name);
      const cycle=hip?3.6:2.9;
      const angle=Math.sin(r.t*2*Math.PI/cycle)*idle*(hip?.6:.4)*Math.PI/180;
      if(hip)bone.rotateZ(angle);else bone.rotateX(angle);
     }
    }
   }
   if(weight<1){
    // Handoffs with a moving target continue from the last displayed
    // pose so the quaternion arc cannot flip around the initial orientation.
    const follow=slow;
    const step=follow?(weight-(blend.weight??0))/(1-(blend.weight??0)):weight;
    for(const [node,from]of blend.from){
     if(!raw.has(node))raw.set(node,node.quaternion.clone());
     node.quaternion.slerp(from,1-step);
     if(follow)from.copy(node.quaternion);
    }
    blend.weight=weight;
   }
   r.unit.g.updateMatrixWorld(true);
  }
  function limitBossArmMotion(r,dt){
   if(!['ace7','bork10','bork10out'].includes(r.id))return;
   const unit=r.unit,root=unit.g,rig=root.userData.skinnedLegion;
   if(!rig?.skin?.skeleton)return;
   const previous=r.armPresentation||=new Map();
   const raw=r.poseRaw||=new Map();
   const attachments=[];
   root.updateMatrixWorld(true);
   const capture=(holder,boneName)=>{
    const bone=rig.skin.skeleton.getBoneByName(boneName);
    if(!holder?.visible||!bone)return;
    attachments.push({holder,bone,offset:bone.matrixWorld.clone().invert().multiply(holder.matrixWorld)});
   };
   for(const name of ['mg','bazooka','beamrifle','dagger','shotgun'])capture(rig.equipment?.[name],'RightHand');
   capture(rig.equipment?.shield,'LeftForeArm');
   const rootRotation=root.getWorldQuaternion(new THREE.Quaternion());
   const inverseRoot=rootRotation.clone().invert();
   const maxTurn=SNAP_CAP*Math.PI/180*dt;
   root.traverse(bone=>{
    if(!bone.isBone||!/^(Left|Right)(Shoulder(?:Armour)?|Arm|ForeArm|Hand)$/.test(bone.name))return;
    const prior=previous.get(bone);
    const authored=bone.quaternion.clone();
    const parentRotation=bone.parent.getWorldQuaternion(new THREE.Quaternion());
    if(prior)bone.quaternion.copy(prior.local).rotateTowards(authored,maxTurn);
    const current=parentRotation.clone().multiply(bone.quaternion).premultiply(inverseRoot);
    if(prior&&prior.root.angleTo(current)>maxTurn){
     current.copy(prior.root).rotateTowards(parentRotation.clone().multiply(bone.quaternion).premultiply(inverseRoot),maxTurn);
     const local=current.clone().premultiply(rootRotation).premultiply(parentRotation.clone().invert());
     bone.quaternion.copy(prior.local).rotateTowards(local,maxTurn);
    }
    if(!raw.has(bone))raw.set(bone,authored);
    bone.updateMatrixWorld(true);
    previous.set(bone,{local:bone.quaternion.clone(),root:bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(inverseRoot)});
   });
   for(const {holder,bone,offset} of attachments){
    offset.premultiply(bone.matrixWorld).premultiply(holder.parent.matrixWorld.clone().invert());
    offset.decompose(holder.position,holder.quaternion,holder.scale);
   }
   root.updateMatrixWorld(true);
  }
  // A beat with {flash:'eye'} lights the machine's eye as its close-up opens (eye-flash.js: the shape, the sprites and their clean-up).
  // The flare follows the head every frame; it ends by itself, and end() / the charge, outro and death modes take it away.
  // A world point [x,y,z] on the screen as fractions from the top left, for the full-screen flash to centre on a burst (null behind the camera).
  const flashProject=p=>{if(typeof camera==='undefined'||typeof THREE==='undefined')return null;const v=new THREE.Vector3(p[0],p[1],p[2]).project(camera);return v.z<1?[v.x*.5+.5,-v.y*.5+.5]:null};
  function startEyeFlash(r){if(r.eyeFlash){r.eyeFlash.dispose();r.eyeFlash=null}const u=r.unit;if(!u?.g||!win.EyeFlash||typeof scene==='undefined')return;
   r.eyeFlash=win.EyeFlash.create(THREE,scene,{doc,h:Math.max(6,Number(r.sc.height)||10),frame:u.frame,getAnchor:()=>{const head=headOf(u);return head?{head,facing:win.BodyFrame.shoulderFront(u,r.sc.front??-1)}:null}})}
  function tick(dt){if(!run)return;const r=run;dt=Math.min(.1,Math.max(0,dt));win.ScreenFlash?.update(dt,flashProject);if(r.eyeFlash&&(r.charge||r.outro||r.death)){r.eyeFlash.dispose();r.eyeFlash=null}if(r.charge){tickCharge(r,dt);return}if(r.outro){tickOutro(r,dt);return}if(r.death){tickDeath(r,dt);return}if(r.space?.leadIn)squadShown(r.space,r.t>=r.space.leadIn);if(!r.arrival)prepareBossPose(r,r.t+dt);r.t+=dt;r.frame?.(dt);if(r.sc.leadIn)win.AceAmbush?.tick(r.t);
   const i=r.sc.lines.reduce((n,[at],j)=>r.t>=at?j:n,0);if(i!==r.line){r.line=i;say(i);const cue=r.sc.lines[i][3]?.sfx;if(cue&&typeof sfx==='function')sfx(cue);if(r.sc.lines[i][3]?.flash==='eye')startEyeFlash(r)}reveal?.seek(r.t-r.sc.lines[i][0]);
   if(r.pose)r.pose(r,dt);else if(r.arrival){if(r.t>=r.sc.talkDuration)moveOut(r,dt);else applyArrivalPose(r,Math.min(1,r.t/(r.sc.talkDuration*.58)),dt)}else if(r.sc.duel&&win.AceDuel)win.AceDuel.pose(r,dt);else poseConversation(r);
   if(!r.arrival){presentBossPose(r);limitBossArmMotion(r,dt)}
   if(!r.arrival)legionRigModule?.refitEquipmentToHands?.(r.unit);
   const ambush=win.AceAmbush?.camera();let cam=r.customCamera?.()||(ambush?ambushClear(r,ambush):r.sc.duel&&win.AceDuel?.camera(r)?ambushClear(r,win.AceDuel.camera(r)):r.moveStarted?moveCamera(r):r.arrival?dialogueCamera(r):bossCamera(r));
   // Candidate 2026-12-31 (stage 3 only): blend .45 s when the dialogue shot changes (line change or the
   // ambush handing over), instead of the eye teleporting up to ~190 m in one frame (measured).
   if(r.id==='ace3'||r.id==='ace7'){const key=ambush?'ambush':'L'+r.line;
    if(!r.prevCam){const dir=camera.getWorldDirection(new THREE.Vector3());r.prevCam={eye:camera.position.toArray(),look:camera.position.clone().addScaledVector(dir,50).toArray(),fov:camera.fov}}
    const jump=Math.hypot(cam.eye[0]-r.prevCam.eye[0],cam.eye[1]-r.prevCam.eye[1],cam.eye[2]-r.prevCam.eye[2]);
    if(!r.blendFrom&&((r.camKey!==undefined&&r.camKey!==key)||jump>8)){r.blendFrom=r.prevCam;r.blendAt=r.t}
    r.camKey=key;
    if(r.blendFrom){const k=Math.min(1,(r.t-r.blendAt)/.8),e=k*k*(3-2*k);if(k>=1)r.blendFrom=null;else cam={...cam,eye:r.blendFrom.eye.map((v,j)=>v+(cam.eye[j]-v)*e),look:r.blendFrom.look.map((v,j)=>v+(cam.look[j]-v)*e),fov:(r.blendFrom.fov||55)+((cam.fov||55)-(r.blendFrom.fov||55))*e}}
    // v2: hard cap on one-frame eye travel (6 m) so an adjustment flip can never teleport the eye;
    // legitimate tracking/blend swings stay well under this (measured).
    {const dx=cam.eye[0]-r.prevCam.eye[0],dy=cam.eye[1]-r.prevCam.eye[1],dz=cam.eye[2]-r.prevCam.eye[2],dl=Math.hypot(dx,dy,dz);
     if(dl>6)cam={...cam,eye:[r.prevCam.eye[0]+dx/dl*6,r.prevCam.eye[1]+dy/dl*6,r.prevCam.eye[2]+dz/dl*6]}}
    r.prevCam={eye:[...cam.eye],look:[...cam.look],fov:cam.fov}}
   camera.position.set(...cam.eye);camera.lookAt(...cam.look);if(cam.roll)camera.rotateZ(cam.roll);camera.fov=cam.fov||NORMAL_FOV;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);cueSquad(r);
   if(r.eyeFlash&&!r.eyeFlash.update(dt,[camera.position.x,camera.position.y,camera.position.z]))r.eyeFlash=null;
   if(r.t>=r.sc.duration){if(RETREAT_OUTRO.has(r.id)&&!r.outroDone){r.outroDone=true;r.outro=setupOutro(r);if(r.outro){el.querySelector('.ss-talk').style.visibility='hidden';return}}if(DEATH_OUTRO.has(r.id)&&!r.deathDone){r.deathDone=true;r.death=setupDeath(r);if(r.death){el.querySelector('.ss-talk').style.visibility='hidden';return}}end()}}
  el.querySelector('.ss-skip').onclick=e=>{e.stopPropagation();end()};el.addEventListener('pointerdown',e=>e.stopPropagation());
  doc.addEventListener('keydown',e=>{if(run&&['Escape','Enter','Space'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();end()}},true);
  // Stage 8 objective line by step: the defence fleet, then the outer relays, then the core (index.html shields each step behind the one before).
  function objectiveLabel(){if(typeof mapLayout==='undefined'||mapLayout?.map!=='orbital-fortress')return null;
   if(fleetStanding()){const left=Math.max(1,enemyDeploymentData.length-enemyWaveUnits.filter(u=>u.dead).length);return '要塞の守備隊を一掃せよ(残り'+left+'機)'}
   if(targets.some(t=>t.id.startsWith('OUTER-RELAY-')&&!t.dead))return '要塞の動力炉2基を破壊せよ';
   return '指揮コア セラフを撃破せよ'}
  // Hands this stage's clear conversation to the victory shot (campaign and demo battles; versus matches have none).
  function apply(stage){win.MissionClear?.setEpilogue?.(epilogue(stage))}
  return {play,playArrival,tick,skip:()=>end(true),apply,objectiveLabel,reset:()=>{if(run)end(false)},active:()=>!!run,state:()=>run?{id:run.id,charging:!!run.charge,outro:!!run.outro,dying:!!run.death,t:run.t,line:run.line,lines:run.sc.lines.length,arrival:!!run.arrival,profile:run.sc.profile,duration:run.sc.duration,adjust:run.ambushAdjust||run.shotAdjust||null,cap:run.moveCap}:null}}
 return {EPILOGUES,epilogue,scene:bossScene,arrival,arrivalCameraFor,ceremonyShot,moveHeading,MOVE_STANDOFF,moveDistance,moveYaw,moveCameraFor,MOVE_SECONDS,speakerCameraFor,bossShotFor,isBossVoice,poseCue,sceneIds:()=>Object.keys(RAW),cameraFor,install};
});
