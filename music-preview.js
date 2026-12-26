/* Single audio element: switching scenes never layers two tracks. No external audio requests. */
(function(){'use strict';
 const tracks=[
 {file:'title',scene:'TITLE / MENU',title:'タイトル',description:'タイトル画面とメニュー画面のBGM。',tags:['2分09秒','ユーザー提供'],revision:'user-20261106-1'},
 {file:'prologue',scene:'PROLOGUE',title:'旅立ち',description:'プロローグのBGM。',tags:['3分18秒','ユーザー提供'],revision:'user-20261106-prologue-1'},
 {file:'briefing',scene:'BRIEFING',title:'作戦卓',description:'Dm–B♭–C–Dsus4→Dmの乾いたミリタリー・ループ。硬いブラスとタイトなスネア。',tags:['112 BPM','吹奏楽・オーケストラ']},
 {file:'stage1',scene:'STAGE 01',title:'突入 — 砂塵の前線',description:'警告音のリフと弦の高速の刻みの上で、半音で沈むベースとホルンの主題。突然オルガンとチェンバロの静寂を挟み、解放しないまま総奏へ。',tags:['156 BPM','吹奏楽・オーケストラ']},
 {file:'stage2',scene:'STAGE 02・04・05',title:'地上戦2',description:'地上戦のBGM。',tags:['ユーザー提供'],revision:3},
 {file:'stage3',scene:'STAGE 03',title:'地上戦3 リミックス',description:'ステージ3のBGM。',tags:['ユーザー提供'],revision:3},
 {file:'result',scene:'RESULT',title:'凱歌',description:'ロールから、ホルンの4度・5度の呼びかけとトランペットの上昇。B♭–C–Dで力強く着地し、約73秒かけて余韻を残して終わる(Sunoで作り直し)。',tags:['116 BPM','吹奏楽・オーケストラ']},
 {file:'defeat',scene:'GAME OVER',title:'沈黙の戦線',description:'低い金管とティンパニが半音ずつ沈み、低い合唱が支える。重く、しかし嘆かない。',tags:['70 BPM','吹奏楽・オーケストラ']},
 {file:'sortie',scene:'SORTIE',title:'発進',description:'シンセの脈動とスネアの刻み、二小節ごとに一段上がる金管。',tags:['140 BPM','吹奏楽・オーケストラ']},
 {file:'space',scene:'ORBIT',title:'宇宙空間ステージ リミックス',description:'通常の宇宙戦のBGM。',tags:['ユーザー提供'],revision:3},
 {file:'boss',scene:'BOSS',title:'The Scavenger’s Toll',description:'ユーザー提供のボス戦BGM。地上・宇宙のボス戦で使用。',tags:['2分39秒','ユーザー提供'],revision:'scavengers-toll-1'},
 {file:'hangar',scene:'HANGAR',title:'整備区画',description:'パッド、ビブラフォン、フルート、ピチカートとライド。落ち着いた整備区画。',tags:['92 BPM','吹奏楽・オーケストラ']}
 ];
 const $=id=>document.getElementById(id),player=$('music');let selected=0,request=0;
 const status=text=>$('status').textContent=text;
 function refresh(){const t=tracks[selected];$('sceneLabel').textContent=t.scene;$('nowTitle').textContent=t.title;$('nowDescription').textContent=t.description;$('tags').replaceChildren(...t.tags.map(text=>{const s=document.createElement('span');s.textContent=text;return s}));document.querySelectorAll('[data-track]').forEach(b=>{const active=+b.dataset.track===selected;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active))})}
 async function play(){const token=++request;try{await player.play();if(token===request)status('再生中：'+tracks[selected].title)}catch(e){if(token===request&&e.name!=='AbortError')status('再生できませんでした。再生ボタンをもう一度押してください。')}}
 function choose(index,start=true){++request;player.pause();selected=index;const t=tracks[index],ext=player.canPlayType('audio/mpeg')?'mp3':'ogg';player.src='./music/original/'+t.file+'.'+ext+'?v='+(t.revision||1);player.load();refresh();status('選択：'+t.title);if(start)play()}
 document.querySelectorAll('[data-track]').forEach(b=>b.onclick=()=>choose(+b.dataset.track));
 $('play').onclick=play;$('stop').onclick=()=>{++request;player.pause();player.currentTime=0;status('停止中')};
 player.addEventListener('play',()=>{$('play').textContent='▶ 再生中';status('再生中：'+tracks[selected].title)});
 player.addEventListener('pause',()=>{$('play').textContent='▶ 再生する'});
 player.addEventListener('ended',()=>{if($('continuous').checked&&selected<tracks.length-1)choose(selected+1);else status('試聴終了。曲を選ぶと、もう一度聴けます。')});
 player.addEventListener('error',()=>status('音源を読み込めませんでした。接続を確認して、曲を選び直してください。'));
 player.addEventListener('volumechange',()=>{try{localStorage.setItem('ivTrialVolume',String(player.volume))}catch(e){}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){++request;player.pause();status('一時停止中。再生ボタンで再開できます。')}});
 window.addEventListener('pagehide',()=>player.pause());
 try{const v=localStorage.getItem('ivTrialVolume');player.volume=v===null?.75:Math.max(0,Math.min(1,Number(v)||0))}catch(e){player.volume=.75}
 choose(0,false);
})();
