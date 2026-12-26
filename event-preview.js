/* Event preview (2026-11-09 user: "it would be good to make just the event scene and play it to check it — having to play the game
   until you reach the event movie before you can check it is hard").
   Open the game with ?event=<id> (for example index.html?event=icbm-launch): after one tap the stage is set up and only that event plays,
   then the page goes back to the title. Nothing is saved: the run is a throwaway one and the result screen is never reached.
   Events:
     ash-broadcast  stage 5, the ASH COUNCIL cut-in and the full 1:45 speech, then the launch (add &from=<seconds> to start late)
     icbm-launch    stage 5, the launch scene alone (the 23 s after the speech)
   Uses index.html's globals (campaignRun, campaignStage, campaignLoadout, selectedFrame, reset, takeControl, ...). */
(function(root){
 'use strict';
 const params=new URLSearchParams(location.search),id=params.get('event');
 function startKaragandaEncounter(){
  for(let k=0;k<24&&!aceUnit;k++){
   for(const t of targets)if(!t.dead&&!t.drone&&t.type==='mech'&&!t.isAce){t.dead=true;t.g.visible=false}
   advanceEnemyWave();
  }
  if(!aceUnit)throw Error('エース機が読み込めませんでした');
  aceUnit.dormant=false;aceUnit.g.visible=true;
  if(!StageStory.play('ace3',{unit:aceUnit}))throw Error('遭遇ムービーを開始できませんでした');
 }
 const EVENTS={
  'ace3-retreat':{label:'ステージ3　撤退ムービー（'+(params.get('motion')==='before'?'改修前':'改修後')+'）',stage:3,
   prepare:()=>legionRigModule.loadSpecialEnemyRig('ground_ace'),
   start:async()=>{
    for(let k=0;k<24&&!aceUnit;k++){
     for(const t of targets)if(!t.dead&&!t.drone&&t.type==='mech'&&!t.isAce){t.dead=true;t.g.visible=false}
     advanceEnemyWave();
     if(!aceUnit)await new Promise(requestAnimationFrame);
    }
    if(!aceUnit)throw Error('ステージ3のエース機を準備できませんでした');
    aceUnit.dormant=false;aceUnit.g.visible=true;
    if(!StageStory.play('ace3out',{unit:aceUnit}))throw Error('撤退ムービーを開始できませんでした');
   },done:()=>!root.StageStory.active()},
  'karaganda-yard':{label:'ステージ3　夜の製鉄所を試遊',stage:3,start:()=>{},done:()=>false},
  'karaganda-encounter':{label:'ステージ3　新背景でエース遭遇ムービー',stage:3,prepare:()=>legionRigModule.loadSpecialEnemyRig('ground_ace'),
   start:startKaragandaEncounter,done:()=>!root.StageStory.active()},
  // 2026-12-23: the defeat of stage 7's heavy (Julia's last lines). The
  // preview brings the fight to the ace, with a few enemies left standing; the player lands the last hits.
  'julia-defeat':{label:'ステージ7　大型重機動機（ジュリア）の撃破',stage:7,prepare:()=>legionRigModule.loadSpecialEnemyRig('space_heavy'),
   start:async()=>{
    for(let k=0;k<24&&!aceUnit;k++){
     for(const t of targets)if(!t.dead&&!t.drone&&t.type==='mech'&&!t.isAce){t.dead=true;t.g.visible=false;if(!t.noCount)kills++}
     advanceEnemyWave();
     if(!aceUnit)await new Promise(requestAnimationFrame);
    }
    if(!aceUnit)throw Error('ステージ7のエース機を準備できませんでした');
    for(const t of targets)if(t!==aceUnit&&!t.dead&&!t.drone){t.dead=true;t.g.visible=false;if(!t.noCount)kills++} /* counted, so the defeat reaches the real mission clear (Beck a1fc7e8a) */
   },done:()=>!!aceUnit&&aceUnit.dead},
  'ash-broadcast':{label:'ステージ5　ASH COUNCIL の放送 → ミサイル発射',stage:5,start:()=>{Broadcast.previewStart({from:Number(params.get('from'))||0})}},
  'icbm-launch':{label:'ステージ5　大型ミサイルの発射（放送の後）',stage:5,start:()=>{Broadcast.previewStart({launch:true})}},
  // Stage 12: `done` replaces the Broadcast-phase watch — the speech hands over to AktauRuntime (ships leave, the
  // black squad lands), so the preview ends when the landing is complete and act 2 is live.
  'aktau-speech':{label:'ステージ12　停戦会議中継 → 護衛艦の離脱 → 黒小隊の上陸',stage:12,start:()=>{AktauRuntime.previewBroadcast();Broadcast.useGameClock();Broadcast.previewStart({from:Number(params.get('from'))||0})},
   done:()=>{const a=root.AktauRuntime?.state();return!!a&&(a.phase==='part2'||a.phase==='part3'||a.phase==='cleared')}},
  'aktau-ace':{label:'ステージ12　可変機エースの登場・変形',stage:12,start:()=>{AktauRuntime.previewAce()},
   done:()=>{const a=root.AktauRuntime?.state();return!!a&&a.phase==='part3'}}
 };
 root.EventPreview={events:Object.fromEntries(Object.entries(EVENTS).map(([k,v])=>[k,v.label])),active:()=>!!(id&&EVENTS[id])};
 if(!id)return;
 const ev=EVENTS[id];
 function card(text,button){
  let c=document.getElementById('ivEventPreview');
  if(!c){c=document.createElement('div');c.id='ivEventPreview';c.style.cssText='position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#05080bf2;color:#eaf4f2;font:600 15px/1.6 sans-serif;text-align:center;padding:16px';document.body.appendChild(c)}
  c.innerHTML='';const p=document.createElement('div');p.style.whiteSpace='pre-line';p.textContent=text;c.appendChild(p);
  if(id==='ace3-retreat'&&button){const a=document.createElement('a');const other=params.get('motion')==='before'?'after':'before';a.href='?event=ace3-retreat&motion='+other;a.textContent=other==='before'?'改修前へ切り替え':'改修後へ切り替え';a.style.color='#86c9c0';c.appendChild(a)}
  if(button&&id.startsWith('karaganda-')){const a=document.createElement('a');const tour=id==='karaganda-yard';
   a.href='?event='+(tour?'karaganda-encounter':'karaganda-yard');a.textContent=tour?'遭遇ムービーだけ見る':'ステージ3を試遊する';a.style.color='#a0ced0';c.appendChild(a)}
  if(button){const b=document.createElement('button');b.textContent=button.label;b.style.cssText='font:700 17px sans-serif;padding:14px 26px;border:1px solid #86c9c0;background:#11292b;color:#eaf4f2;border-radius:6px;cursor:pointer';b.onclick=button.go;c.appendChild(b)}
  return c;
 }
 const toTitle=()=>{location.href=location.pathname};
 if(!ev){addEventListener('DOMContentLoaded',()=>card('イベント「'+id+'」はありません。\n使えるもの：'+Object.keys(EVENTS).join(' / '),{label:'タイトルへ',go:toTitle}));return}
 function ready(){try{return !!root.gameState?.().modelReady&&!!root.Broadcast&&!!root.StageStory}catch(_){return false}}
 async function enter(){
  clearTimeout(demoStartTimer);root.Intermission?.abandon?.();document.getElementById('intermission')?.classList.remove('open');document.body.classList.remove('opening-wait','intermission-open');titleActive=false;
  for(const el of ['openingStart','titleSplash','titleScreen','load'])document.getElementById(el)?.style.setProperty('display','none','important');
  await ev.prepare?.();
  campaignRun={id:'event-preview',missionId:'stage'+ev.stage,preview:true};campaignStage=ev.stage;
  campaignLoadout={frame:'standard',primary:'mg',secondary:'missile_launcher',melee:'knife',armor:'stock',booster:'stock_booster',dualWield:false};selectedFrame='standard';
  reset();root.Deployment?.skip?.();root.StageStory?.skip?.();takeControl();auto=false;paused=false;over=false;document.body.dataset.screen='battle';
  await ev.start();
  // Back to the title once the event is over (or if the run ends any other way) — the throwaway run never reaches a result.
  const watch=setInterval(()=>{const s=root.Broadcast.state();const finished=ev.done?ev.done():(s.phase==='done');if(finished||over||root.MissionClear?.active?.()){clearInterval(watch);setTimeout(()=>card('イベント再生が終わりました。',{label:'もう一度見る',go:()=>location.reload()}).appendChild(Object.assign(document.createElement('a'),{textContent:'タイトルへ',href:location.pathname,style:'color:#86c9c0'})),finished?1500:0)}},400);
 }
 addEventListener('DOMContentLoaded',()=>{
  const c=card('イベント再生\n'+ev.label+'\n\n読み込み中…');
  const wait=setInterval(()=>{if(!ready())return;clearInterval(wait);
   // The tap is what lets the browser play the sound.
   card('イベント再生\n'+ev.label,{label:'▶ 再生する',go:async()=>{root.GameAudio?.unlock?.({isTrusted:true});c.remove();try{await enter()}catch(e){console.error(e);card('再生できませんでした：'+e,{label:'タイトルへ',go:toTitle})}}});
  },300);
 });
})(window);
