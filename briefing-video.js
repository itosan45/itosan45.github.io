/* Briefing videos (2026-12-16 user direction, plan A): the text comms stay as they are and
 * each mission gains an optional "作戦映像" movie next to 「司令部と通信」. Only the one
 * movie the player asked for is loaded (preload=none, src set on play), so startup transfer
 * does not grow. Playback is a plain full-screen DOM overlay like entrance-cutscene.js.
 * Watching to the end (and only that) shows the four big routes — 格納庫 / ショップ / 出撃 /
 * タイトルメニューへ — plus a way back to the mission list. Skipping returns straight to
 * the mission list; a load error hands over to the text comms so progress never stops.
 * The movie itself is muted: its baked-in synthetic beeps are replaced by the game's
 * own SE (GameAudio events: radioOpen / radioPage / prologueKey / uiConfirm / uiCancel /
 * uiError) cued from the line timings, and the room's briefing BGM keeps playing under
 * it, ducked like the text comms (music-runtime policy() reads c.briefingVideo, fed
 * from window.musicContext in index.html). Pressing 出撃 (from the end panel or the
 * mission list) shows a short 出撃 telop first, then the existing sortie flow runs. */
(function(root){
 'use strict';
 // File names are keyed by mission ORDER (1-13, the number shown in the mission list),
 // not by stage id: order 6 is stage12 (カスピ海の軍港), order 13 is stage8, and so on.
 const FILES={
  1:'mission-01.mp4',2:'mission-02.mp4',3:'mission-03.mp4',4:'mission-04.mp4',
  5:'mission-05.mp4',6:'mission-06.mp4',7:'mission-07.mp4',8:'mission-08.mp4',
  9:'mission-09.mp4',10:'mission-10.mp4',11:'mission-11.mp4',12:'mission-12.mp4',
  13:'mission-13.mp4'
 };
 const BASE='./assets/video/briefing/';
 const SEEN_KEY='ivBriefingVideoSeen';
 let box=null,video=null,skipButton=null,endPanel=null,progressFill=null,titleLabel=null;
 let current=null; // {order,title,handlers,phase:'playing'|'ended',cues:[],cueIndex,lastTime,lastClick}
 let telop=null; // {done,timer} while the 出撃 telop is up
 const se=name=>{try{return root.GameAudio?.play?.(name)}catch(_){return false}};
 // Line timings match the movie generator: 2.5s title, then each line lasts
 // chars/7 + 0.8s, but the subtitle typewriter itself runs at 11 chars/s
 // starting 0.25s into the line (typeDur=min(dur-1.1, chars/11) in
 // generate.py), so the text is complete well before the line ends.
 // Type clicks therefore stop at typingUntil, not at the line end
 // (2026-12-16 user: カタカタが文字描画の長さを超えてしまっている).
 function lineCues(mission){
  const lines=root.CommanderComms?.briefing?.(mission)||[];
  let at=2.5,previous=null;const cues=[];
  for(const line of lines){
   const chars=Array.from(line.text).length;
   const dur=Math.round((chars/7+0.8)*100)/100;
   const typeDur=Math.min(dur-1.1,chars/11);
   cues.push({at,typingFrom:at+0.25,typingUntil:at+0.25+typeDur,speakerChange:line.speaker!==previous});
   previous=line.speaker;at+=dur;
  }
  return cues;
 }
 // Map-marker SE (2026-12-16 user: マップのマーカーが動くようなエフェクト音).
 // The generator's line-linked map events, copied from maps.py (orders
 // 1-5,7-13) and the mission-06 project: [selector, lineIndex, delay, kind],
 // fired at lineStart+delay so they stay in sync with the picture.
 // Kind -> existing game SE: light=uiCursor (short blip), show/hl=scope
 // (data blip), pulse=uiConfirm; enemy-ish markers get warning instead.
 const MAP_EVENTS={
  1:[['poi-patrol',3,2,'light'],['poi-guard',3,4,'light'],['poi-hangar',3,6,'light'],['wall-hl',4,2,'hl'],['poi-patrol',6,1,'pulse'],['poi-hangar',6,2.5,'pulse']],
  2:[['convoy',0,2,'show'],['poi-sec1',2,2,'light'],['poi-sec2',2,4,'light'],['poi-sec3',2,6,'light'],['side-hl',3,2,'hl'],['poi-sec3',6,1,'pulse']],
  3:[['poi-a',2,2,'light'],['poi-b',2,4,'light'],['poi-c',2,6,'light'],['furnace-hl',3,2,'hl'],['ace-marker',6,1.5,'show'],['poi-b',4,1,'pulse']],
  4:[['repair-route',1,1.5,'show'],['poi-sniper1',2,2.5,'light'],['poi-sniper2',2,4.5,'light'],['poi-relay1',2,6.5,'light'],['poi-relay2',3,2,'light'],['poi-relay1',5,1,'pulse'],['poi-sniper1',4,1,'pulse']],
  5:[['poi-jam-a',1,2,'light'],['poi-jam-b',1,4,'light'],['poi-terminal',2,3,'light'],['poi-terminal',4,1,'pulse'],['poi-jam-a',6,1,'pulse'],['poi-jam-b',6,2.2,'pulse']],
  6:[['cond-a',1,1.2,'light'],['cond-b',1,2.8,'light'],['cond-c',1,4.4,'light'],['gauges',3,2,'show'],['cond-a',3,2.2,'light'],['cond-b',3,4.8,'light'],['cond-c',3,7.4,'light'],['evac-route',4,0.6,'pulse'],['evac-label',4,0.9,'light'],['cover-hl',5,0.8,'hl'],['cond-abc',7,0.4,'pulse']],
  7:[['poi-power',1,2,'light'],['countdown',3,1.5,'show'],['poi-power',4,1,'pulse'],['poi-power',6,1,'pulse']],
  8:[['countdown8',1,2,'show'],['poi-silo1',2,2,'light'],['poi-silo2',2,4,'light'],['poi-silo3',2,6,'light'],['silo3-missile',3,4,'show'],['poi-silo3',4,1,'pulse']],
  9:[['poi-core',2,3,'light'],['poi-turret1',4,1,'light'],['poi-turret2',4,2,'light'],['poi-turret3',4,3,'light'],['poi-turret4',4,4,'light'],['guide-lights',5,1.5,'show'],['poi-core',6,1,'pulse']],
  10:[['transport',1,1,'show'],['poi-buoy1',2,2,'light'],['poi-buoy2',2,4,'light'],['poi-buoy3',2,6,'light'],['poi-buoy2',4,1,'pulse'],['transport',6,1,'pulse']],
  11:[['poi-boruk',1,2.5,'light'],['poi-boruk',2,3,'pulse']],
  12:[['heavy-mech',1,2,'show'],['poi-fire1',2,2,'light'],['poi-fire2',2,3.5,'light'],['poi-fire3',2,5,'light'],['poi-fire4',3,2,'light'],['heavy-mech',5,1,'pulse']],
  13:[['poi-reactor-a',2,3,'light'],['poi-reactor-b',2,5,'light'],['core-mech',3,5,'show'],['poi-reactor-a',6,1,'pulse'],['poi-reactor-b',7,1,'pulse']]
 };
 const MAP_SE={light:'uiCursor',show:'scope',hl:'scope',pulse:'uiConfirm'};
 function mapCues(order,lines){
  // Approach arrow draws 3.0s -> 9.0s in every movie.
  const cues=[{at:3,se:'uiCursor'},{at:9,se:'uiConfirm'}];
  for(const [sel,seg,delay,kind] of MAP_EVENTS[order]||[]){
   const line=lines[Math.min(seg,lines.length-1)];
   if(!line)continue;
   const enemy=/ace|heavy|core-mech|missile|boruk/.test(sel);
   cues.push({at:line.at+delay,se:enemy?'warning':(MAP_SE[kind]||'uiCursor')});
  }
  return cues.sort((a,b)=>a.at-b.at);
 }
 function srcFor(order){const file=FILES[order];return file?BASE+file+'?v=mouth-v3-20261217':null}
 function seenOrders(){try{const list=JSON.parse(localStorage.getItem(SEEN_KEY)||'[]');return Array.isArray(list)?list:[]}catch(_){return[]}}
 function seen(order){return seenOrders().includes(order)}
 function markSeen(order){try{const list=seenOrders();if(!list.includes(order)){list.push(order);localStorage.setItem(SEEN_KEY,JSON.stringify(list))}}catch(_){}}
 function injectStyle(){
  if(document.getElementById('briefingVideoStyle'))return;
  const style=document.createElement('style');style.id='briefingVideoStyle';
  style.textContent=[
   '#briefingVideo{position:fixed;inset:0;background:#000;z-index:320;display:none;opacity:0;transition:opacity .35s ease;font:14px/1.6 system-ui,sans-serif;color:#d9dfd7}',
   '#briefingVideo video{width:100%;height:100%;object-fit:contain;display:block;background:#000}',
   '#briefingVideo .bv-title{display:none;position:absolute;left:18px;top:14px;padding:6px 12px;background:#101d20b8;border:1px solid #76958866;color:#cfe3d8;font-size:12px;letter-spacing:.14em;pointer-events:none}',
   '#briefingVideo .bv-skip{position:absolute;right:18px;bottom:20px;min-height:48px;padding:11px 26px;background:#101d20d9;color:#e6efe8;border:1px solid #9db8a8;font:14px Arial;letter-spacing:3px;cursor:pointer;border-radius:3px}',
   '#briefingVideo .bv-skip:focus-visible,#briefingVideo .bv-end button:focus-visible{outline:2px solid #f0cb89;outline-offset:2px}',
   '#briefingVideo .bv-progress{position:absolute;left:0;right:0;bottom:0;height:4px;background:#ffffff22;pointer-events:none}',
   '#briefingVideo .bv-progress i{display:block;height:100%;width:0;background:#e2bb78}',
   '#briefingVideo .bv-end{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:#05090bf5;padding:18px;box-sizing:border-box}',
   '#briefingVideo .bv-end.open{display:flex}',
   '#briefingVideo .bv-end-panel{width:min(1080px,100%);max-height:100%;overflow:auto;background:#0a141add;border:1px solid #2c4a56;padding:18px 22px;box-sizing:border-box}',
   '#briefingVideo .bv-end-cols{display:grid;grid-template-columns:minmax(240px,380px) 1fr;gap:22px;align-items:start}',
   '#briefingVideo .bv-objective{border:1px solid #2c4a56;background:#0d1d26cc;padding:16px 18px;min-height:180px}',
   '#briefingVideo .bv-objective h3{margin:0 0 10px;color:#9fd8e8;font-size:16px;letter-spacing:.1em}',
   '#briefingVideo .bv-objective p{margin:0 0 10px;font-size:16px;line-height:1.7;color:#e6f0f2}',
   '#briefingVideo .bv-objective .bv-obj-note{font-size:13px;color:#a9c4cc}',
   '#briefingVideo .bv-end-kicker{color:#b9a67e;font-size:11px;letter-spacing:.22em;margin:0 0 6px}',
   '#briefingVideo .bv-end-panel h2{margin:0 0 4px;font-size:22px;letter-spacing:.06em;color:#eef3ec}',
   '#briefingVideo .bv-end-sub{margin:0 0 18px;color:#a4b5ac;font-size:12px}',
   '#briefingVideo .bv-end-grid{display:flex;flex-direction:column;gap:10px}',
   '#briefingVideo .bv-end-grid button{min-height:56px;padding:10px 16px;text-align:left;background:#0d1d26;color:#dde4db;border:1px solid #2c4a56;font:700 19px/1.3 system-ui,sans-serif;letter-spacing:.08em;cursor:pointer;border-radius:4px}',
   '#briefingVideo .bv-end-grid button small{display:block;font-size:11px;font-weight:400;color:#a4b5ac;letter-spacing:.04em;margin-top:3px}',
   '#briefingVideo .bv-end-grid button.bv-launch{background:#123c52;color:#fff;border-color:#59c2e0;box-shadow:0 0 0 1px #59c2e066 inset}',
   '#briefingVideo .bv-end-grid button.bv-launch small{color:#9fd8e8}',
   '#briefingVideo .bv-back{margin-top:14px;min-height:44px;padding:9px 22px;background:transparent;color:#c9d5c8;border:1px solid #4c5d59;font:13px system-ui,sans-serif;letter-spacing:.1em;cursor:pointer;border-radius:3px}',
   /* Unwatched badge on the mission-list button (intermission-ui.js adds the class). */
   '#intermission button.iv-video-new{border-color:#cba55e;color:#f1d398}',
   '#intermission button.iv-video-new .iv-video-badge{display:inline-block;margin-left:8px;padding:1px 7px;background:#e2bb78;color:#162124;font-size:10px;font-weight:700;letter-spacing:.12em;border-radius:2px;vertical-align:2px}',
   /* Two action buttons wrap taller than one; keep them clickable above long copy. */
   '#intermission[data-view="briefing"] .iv-briefing-side .iv-mission-copy{min-height:0;overflow:auto}',
   '#intermission[data-view="briefing"] .iv-briefing-side .iv-actions{flex:none;position:relative;z-index:2}',
   '@media(max-width:900px) and (orientation:landscape){#briefingVideo .bv-end-panel{padding:8px 14px}#briefingVideo .bv-end-panel h2{font-size:16px}#briefingVideo .bv-end-sub{display:none}#briefingVideo .bv-end-cols{gap:12px;grid-template-columns:minmax(200px,300px) 1fr}#briefingVideo .bv-end-grid{gap:6px}#briefingVideo .bv-end-grid button{min-height:40px;font-size:15px;padding:5px 12px}#briefingVideo .bv-end-grid button small{display:inline;margin-left:8px}#briefingVideo .bv-objective{padding:10px 12px;min-height:0}#briefingVideo .bv-objective p{font-size:13px}#briefingVideo .bv-skip{right:12px;bottom:14px;min-height:44px;padding:9px 20px}}',
   /* 568の03番: 映像には下の約23%に台詞の帯が焼き込まれている。横長の画面では「スキップ」を帯のすぐ上へ（映像の実際の表示位置から計算）。文字は隠さず縮めない。 */
   '@media(min-aspect-ratio:3/2){#briefingVideo .bv-skip{bottom:calc((100% - min(100%,56.25vw))/2 + min(100%,56.25vw)*.245)}}'
  ].join('\n');
  document.head.appendChild(style);
 }
 function build(){
  injectStyle();
  box=document.createElement('div');box.id='briefingVideo';box.setAttribute('role','dialog');box.setAttribute('aria-label','作戦映像');
  video=document.createElement('video');
  video.playsInline=true;video.preload='none';video.muted=true; // SE/BGM come from the game, not the movie track
  titleLabel=document.createElement('div');titleLabel.className='bv-title';
  skipButton=document.createElement('button');skipButton.type='button';skipButton.className='bv-skip';skipButton.textContent='スキップ';
  skipButton.setAttribute('aria-label','作戦映像をスキップして作戦選択へ戻る');
  skipButton.onclick=()=>finish('skip');
  const progress=document.createElement('div');progress.className='bv-progress';progressFill=document.createElement('i');progress.appendChild(progressFill);
  endPanel=document.createElement('div');endPanel.className='bv-end';
  endPanel.innerHTML='<div class="bv-end-panel"><p class="bv-end-kicker">BRIEFING COMPLETE</p><h2></h2><p class="bv-end-sub">作戦映像は以上です。次に進む先を選んでください。</p><div class="bv-end-cols"><div class="bv-end-grid">'
   +'<button type="button" data-bv-action="launch" class="bv-launch">▶ 出撃<small>SORTIE</small></button>'
   +'<button type="button" data-bv-action="hangar">▶ 格納庫<small>HANGAR</small></button>'
   +'<button type="button" data-bv-action="shop">▶ ショップ<small>SHOP</small></button>'
   +'<button type="button" data-bv-action="objective">▶ ミッション目的<small>MISSION OBJECTIVE</small></button>'
   +'<button type="button" data-bv-action="comms">▶ 司令部<small>HQ COMMS</small></button>'
   +'<button type="button" data-bv-action="title">▶ タイトルメニュー<small>TITLE</small></button>'
   +'</div><aside class="bv-objective"><h3>ミッション目的</h3><p class="bv-obj-main"></p><p class="bv-obj-note"></p></aside></div></div>';
  endPanel.querySelectorAll('[data-bv-action]').forEach(b=>{b.onclick=()=>{if(b.dataset.bvAction==='objective'){endPanel.querySelector('.bv-objective').scrollIntoView({block:'nearest'});endPanel.querySelector('.bv-objective h3').textContent='ミッション目的';se('uiWindow');return}navigate(b.dataset.bvAction)}});
  video.addEventListener('ended',()=>finish('ended'));
  video.addEventListener('error',()=>finish('error'),true);
  video.addEventListener('timeupdate',()=>{if(video.duration>0)progressFill.style.width=(video.currentTime/video.duration*100)+'%'});
  box.append(video,titleLabel,skipButton,progress,endPanel);
  document.body.appendChild(box);
 }
 function play(mission,handlers={}){
  const src=mission&&srcFor(mission.order);
  if(!src)return false;
  if(!box)build();
  const cues=lineCues(mission);
  current={order:mission.order,title:mission.title||'',objective:mission.objective||'',mapNote:mission.mapNote||'',handlers,phase:'playing',cues,cueIndex:0,mapCues:mapCues(mission.order,cues),mapIndex:0,lastTime:0,lastClick:-1,timer:null};
  endPanel.classList.remove('open');
  skipButton.style.display='';
  progressFill.style.width='0';
  titleLabel.textContent='作戦映像　MISSION '+String(mission.order).padStart(2,'0')+'　'+current.title;
  box.style.transition='none';box.style.opacity='1';box.style.display='block'; // cover old screen instantly, no fade-through
  root.GameMusic?.update?.();
  video.muted=true;
  video.src=src;
  const attempt=video.play();
  if(attempt&&attempt.catch)attempt.catch(()=>finish('error'));
  se('radioOpen');
  current.timer=setInterval(tickCues,70);
  skipButton.focus({preventScroll:true});
  return true;
 }
 function tickCues(){
  if(!current||current.phase!=='playing'||!video)return;
  const now=video.currentTime,previous=current.lastTime;
  current.lastTime=now;
  const natural=now-previous<1.5&&previous>0;
  while(current.cueIndex<current.cues.length&&current.cues[current.cueIndex].at<=now){
   const cue=current.cues[current.cueIndex++];
   // Only cue on natural playback, not on a seek jump (verification, buffering).
   if(cue.speakerChange&&natural)se('radioPage');
  }
  while(current.mapIndex<current.mapCues.length&&current.mapCues[current.mapIndex].at<=now){
   const cue=current.mapCues[current.mapIndex++];
   if(natural)se(cue.se);
  }
  const line=current.cues[current.cueIndex-1];
  if(line&&now>=line.typingFrom&&now<line.typingUntil&&now-current.lastClick>=0.068){
   if(se('prologueKey'))current.lastClick=now;
  }
 }
 function stopCues(){if(current?.timer){clearInterval(current.timer);current.timer=null}}
 function hideInstant(){if(!box)return;box.style.transition='none';box.style.opacity='0';box.style.display='none';video.pause();video.removeAttribute('src');video.load()}
 function hide(){
  if(!box)return;
  box.style.opacity='0';
  const done=()=>{if(!current){box.style.display='none';video.pause();video.removeAttribute('src');video.load()}};
  setTimeout(done,380);
 }
 // reason: 'ended' (watched through -> four routes), 'skip' (straight back to the
 // mission list), 'error' (hand over to the text comms). Only 'ended' marks seen.
 function finish(reason){
  if(!current||current.phase!=='playing')return;
  const {order,title,handlers}=current;
  stopCues();
  if(reason==='ended'){
   current.phase='ended';
   se('uiConfirm');
   markSeen(order);
   endPanel.querySelector('h2').textContent='MISSION '+String(order).padStart(2,'0')+'　'+title;endPanel.querySelector('.bv-obj-main').textContent=current.objective||'';endPanel.querySelector('.bv-obj-note').textContent=current.mapNote||'';
   endPanel.classList.add('open');
   skipButton.style.display='none';
   endPanel.querySelector('[data-bv-action="launch"]')?.focus({preventScroll:true});
   return;
  }
  current=null;
  root.GameMusic?.update?.();
  if(reason==='error'){se('uiError');handlers.onError?.()}
  else{se('uiCancel');handlers.onSkip?.()}
  hideInstant();
 }
 function navigate(action){
  if(!current||current.phase!=='ended')return;
  const handlers=current.handlers;
  se('uiConfirm');
  current=null;
  root.GameMusic?.update?.();
  handlers.onNavigate?.(action); // next screen renders under the opaque cover first
  endPanel.classList.remove('open');
  hideInstant();
 }
 // 出撃 telop (2026-12-16 user): shown after the player presses 出撃, before the
 // existing sortie flow (launch() -> sortie doors -> Deployment / OrbitLaunch).
 // Clicking or Escape cuts it short; the sortie itself is never blocked by it.
 function launchTelop(mission,done){
  injectStyle();
  if(telop){done?.();return}
  const boxEl=document.createElement('div');boxEl.id='briefingLaunchTelop';
  boxEl.setAttribute('role','status');boxEl.setAttribute('aria-label','出撃');
  boxEl.style.cssText='position:fixed;inset:0;background:#04070a;z-index:330;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;cursor:pointer;font-family:system-ui,sans-serif';
  const word=document.createElement('div');word.textContent='出 撃';
  word.style.cssText='color:#f3e9d2;font-size:min(17vw,120px);font-weight:800;letter-spacing:.18em;text-shadow:0 0 34px #e2bb7866,0 0 8px #e2bb78aa';
  const sub=document.createElement('div');
  sub.textContent='LAUNCH'+(mission?'　MISSION '+String(mission.order).padStart(2,'0')+'　'+(mission.title||''):'');
  sub.style.cssText='color:#b9a67e;font-size:13px;letter-spacing:.34em';
  boxEl.append(word,sub);document.body.appendChild(boxEl);
  se('uiConfirm');
  root.GameMusic?.update?.();
  const finishTelop=()=>{if(!telop)return;clearTimeout(telop.timer);telop=null;boxEl.remove();root.GameMusic?.update?.();done?.()};
  telop={done:finishTelop,timer:setTimeout(finishTelop,1600)};
  boxEl.onclick=finishTelop;
 }
 function active(){return !!current||!!telop}
 function state(){if(telop)return{active:true,phase:'telop'};return current?{active:true,order:current.order,phase:current.phase,src:video?.currentSrc||null,muted:!!video?.muted,currentTime:video?.currentTime||0,duration:video?.duration||0}:{active:false}}
 // Escape skips the movie instead of closing the room underneath it. This listener is
 // registered before intermission-ui.js loads, so stopImmediatePropagation wins.
 document.addEventListener('keydown',e=>{
  if(telop){if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();telop.done()}return}
  if(!current)return;
  if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(current.phase==='playing')finish('skip');else navigate('back')}
 },true);
 injectStyle(); // button badge/layout rules must apply before the first play
 root.BriefingVideo={play,launchTelop,active,seen,srcFor,state,FILES:{...FILES}};
})(window);
