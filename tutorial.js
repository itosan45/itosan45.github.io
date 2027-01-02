/* First-play tutorial for stage 1 (2026-11-15 stage-2 audit, task #66).
   Benchmarks teach 3-5 controls in the first minutes, one at a time and by doing them
   (docs/research/2026-11-13-mobile-benchmarks.md). This runs only on a player's first
   stage-1 sortie, after the deployment cinematic, and never during demos. Each step
   lights the one control it teaches, dims the ones not taught yet, and advances when
   the player has actually done it. Finishing or skipping stores a flag, so it never
   returns. AGENTS.md keeps help text out of normal combat; this is the tutorial. */
(function(){
 'use strict';
 const KEY='iron-verdict.tutorial.v1';
 const touch=()=>matchMedia('(pointer:coarse)').matches;
 const steps=[
  {id:'move',select:['#stick'],touch:'左のスティックで、機体を前へ動かしてください。',keys:'WASD（矢印キー）で、機体を前へ動かしてください。'},
  {id:'lock',select:['#lockTouch'],touch:'右の「目標」で、敵をロックしてください。',keys:'Tab で、敵をロックしてください。'},
  {id:'shoot',select:['.direct-weapon:not(.melee)'],touch:'右下の銃のボタンで、ロックした敵を撃ってください。',keys:'Space（クリック）で、ロックした敵を撃ってください。'},
  {id:'boost',select:['#boostTouch'],touch:'回避／ブーストボタンを長押しして間合いを詰めてください。短くタッチすると横回避です。',keys:'Shift で、一気に間合いを詰めてください。'},
  {id:'melee',select:['.direct-weapon.melee'],touch:'ナイフのボタンで、近くの敵を斬ってください。',keys:'5 でナイフに持ち替え、Space で斬ってください。'},
  // 2026-11-21 (board task 6): the last step teaches the stagger -> down chain by doing it
  {id:'down',select:['.direct-weapon'],touch:'攻撃を当て続けると、敵はよろけてからダウンします。敵を一機ダウンさせてください。',keys:'攻撃を当て続けると、敵はよろけてからダウンします。敵を一機ダウンさせてください。'}
 ];
 let state=null;
 function done(){try{return localStorage.getItem(KEY)==='done'}catch(_){return false}}
 function store(){try{localStorage.setItem(KEY,'done')}catch(_){}}
 const panel=document.createElement('section');panel.id='tutorialPanel';panel.hidden=true;panel.setAttribute('role','status');panel.setAttribute('aria-live','polite');
 panel.innerHTML='<div class="tut-head"><span>ROOST NINE ／ 機体確認</span><b id="tutStep"></b></div><p id="tutText"></p><button type="button" id="tutSkip">スキップ</button>';
 const style=document.createElement('style');
 style.textContent='#tutorialPanel{position:fixed;right:max(12px,env(safe-area-inset-right));top:84px;z-index:40;width:min(340px,44vw);padding:8px 12px 10px;background:#0b1d22e6;border:1px solid #e6c07a88;color:#eaf2ec;font:13px/1.45 sans-serif;box-shadow:0 6px 18px #0008;pointer-events:auto}'
  +'#tutorialPanel .tut-head{display:flex;justify-content:space-between;font-size:10px;letter-spacing:.08em;color:#e6c07a;margin-bottom:3px}'
  +'#tutorialPanel p{margin:0 0 6px;font-size:14px}#tutorialPanel #tutSkip{display:block;margin-left:auto;min-width:66px;min-height:44px;padding:4px 10px;background:transparent;color:#b9cbbf;border:1px solid #7f978b88;font-size:11px}'
  +'#tutorialPanel.tut-done{border-color:#9fd7a8aa}'
  // 568の04番: 横向きの低い画面では、照準の敵の名前（上）と距離（下）の間の帯に収め、スキップは本文の右に置く
  +'@media (max-height:400px){#tutorialPanel:not([hidden]){display:grid;grid-template-columns:1fr auto;column-gap:8px;align-items:center;top:calc(48% - 46px);width:min(300px,44vw);padding:5px 10px 6px}#tutorialPanel .tut-head{grid-column:1/3}#tutorialPanel p{margin:0;font-size:12px;line-height:1.35}}'
  +'body.tutorial-on #touch .action:not(.tut-ok),body.tutorial-on .direct-weapon:not(.tut-ok),body.tutorial-on #buttons>button:not(.tut-ok),body.tutorial-on #guardButton:not(.tut-ok){opacity:.22!important}'
  +'.tut-focus{outline:3px solid #ffd27a!important;outline-offset:3px;animation:tutPulse 1.1s ease-in-out infinite}@keyframes tutPulse{50%{outline-color:#ffd27a33}}';
 document.head.appendChild(style);document.body.appendChild(panel);
 function els(sel){return sel.flatMap(s=>[...document.querySelectorAll(s)])}
 function mark(){
  document.querySelectorAll('.tut-focus').forEach(e=>e.classList.remove('tut-focus'));
  document.querySelectorAll('.tut-ok').forEach(e=>e.classList.remove('tut-ok'));
  if(!state)return;
  for(let i=0;i<=state.index&&i<steps.length;i++)for(const e of els(steps[i].select)){e.classList.add('tut-ok');if(i===state.index)e.classList.add('tut-focus')}
 }
 function show(){
  const s=steps[state.index];
  document.getElementById('tutStep').textContent=(state.index+1)+' / '+steps.length;
  document.getElementById('tutText').textContent=guide(s);
  panel.classList.remove('tut-done');mark();
 }
 // 568の04番: 射撃の案内は照準の表示（射程外・遮蔽中）に合わせる。成否の判定は変えない
 function guide(s){
  if(s.id==='shoot'&&typeof lockShootState==='function'){
   const t=touch();
   if(!target||target.dead)return t?'右の「目標」で敵をロックしてから、撃ってください。':'Tab で敵をロックしてから、撃ってください。';
   const at=lockShootState(target);
   if(!at.inRange)return t?'敵が射程の外です。左のスティックで近づいてから撃ってください。':'敵が射程の外です。W で近づいてから撃ってください。';
   if(!at.clear)return '敵が遮蔽物の陰です。横へ回り込んでから撃ってください。';
  }
  return touch()?s.touch:s.keys;
 }
 function hp(u){return u?(u.hp??u.health??0):0}
 // The game auto-acquires a lock and allies shoot too, so a step only counts the player's own press.
 const pressed=new Set();
 const press=(id)=>{if(state&&!paused)pressed.add(id)}; // 2026-12-20 (ベック): a key pressed while the game is paused (the tactics map, C) used to count, so the step advanced on resume without the action ever happening
 document.addEventListener('pointerdown',e=>{const t=e.target.closest?.('#lockTouch,#boostTouch,.direct-weapon');if(!t)return;press(t.id==='lockTouch'?'lock':t.id==='boostTouch'?'boost':t.classList.contains('melee')?'melee':'shoot')},true);
 document.addEventListener('keydown',e=>{if(e.code==='Tab')press('lock');else if(e.code==='Space')press('fire');else if(/Shift/.test(e.code)||e.code==='KeyX')press('boost')},true);
 document.addEventListener('mousedown',e=>{if(e.target?.tagName==='CANVAS')press('fire')},true);
 function begin(){
  pressed.clear();state={index:0,forwardTravel:0,since:performance.now(),boost:typeof boost==='number'?boost:100,hp:hp(target),target};
  document.body.classList.add('tutorial-on');panel.hidden=false;show();
 }
 function finish(skipped){
  store();document.body.classList.remove('tutorial-on');state=null;mark();
  if(skipped){panel.hidden=true;return}
  document.getElementById('tutStep').textContent='完了';document.getElementById('tutText').textContent='確認終了。あとは任せた、シュライク。前進拠点を制圧して。';
  panel.classList.add('tut-done');setTimeout(()=>{panel.hidden=true},4000);
 }
 function next(){state.index++;pressed.clear();state.since=performance.now();state.boost=typeof boost==='number'?boost:100;state.target=target;state.hp=hp(target);if(state.index>=steps.length){finish(false);return}show()}
 // Use the same yaw as movement, not the mech's automatic lock-facing rotation.
 function recordForwardTravel(from,to,forwardInput,yaw){
  if(state?.index!==0||paused||forwardInput<=0)return;
  const along=-(to.x-from.x)*Math.sin(yaw)-(to.z-from.z)*Math.cos(yaw);
  if(along>1e-6)state.forwardTravel+=along;
 }
 function check(){
  const id=steps[state.index].id;
  if(id==='move')return state.forwardTravel>12;
  if(id==='lock')return pressed.has('lock')&&!!target&&!target.dead;
  if(id==='shoot'){if(target!==state.target){state.target=target;state.hp=hp(target)}return (pressed.has('shoot')||pressed.has('fire'))&&!!target&&(hp(target)<state.hp||target.dead)}
  if(id==='boost')return pressed.has('boost')&&typeof boost==='number'&&boost<state.boost-6;
  if(id==='melee')return (pressed.has('melee')||pressed.has('fire'))&&!!player.melee;
  if(id==='down')return typeof units!=='undefined'&&units.some(u=>u.enemy&&!u.dead&&(u.hitReact?.kind==='knockdown'||['down','blow','kneel'].includes(u.fx?.kind)))||(typeof kills==='number'&&(state.downKills??=kills)<kills);
  return false;
 }
 document.getElementById('tutSkip').onclick=()=>finish(true);
 // 2026-12-22 Beck: when the main script stops early (no WebGL), campaignRun is declared but never set, and reading it
 // throws on every frame (about 60 errors a second). Not set up yet = not eligible.
 function eligible(){try{return ready()}catch(e){return false}}
 function ready(){
  return typeof campaignRun!=='undefined'&&campaignRun?.missionId==='stage1'&&typeof player!=='undefined'&&player&&!player.dead
   &&typeof over!=='undefined'&&!over&&!titleActive&&!window.Deployment?.active?.()&&!window.MissionClear?.active?.()&&!window.Intermission?.isOpen?.();
 }
 function tick(){
  requestAnimationFrame(tick);
  if(!state){if(!panel.hidden&&!panel.classList.contains('tut-done'))panel.hidden=true;if(!done()&&eligible()&&!paused)begin();return}
  if(!eligible()){document.body.classList.remove('tutorial-on');panel.hidden=true;state=null;mark();return}
  if(paused)return;
  mark();
  const text=document.getElementById('tutText'),now=guide(steps[state.index]);if(text.textContent!==now)text.textContent=now;
  if(check())next();
 }
 requestAnimationFrame(tick);
 window.Tutorial={recordForwardTravel,active:()=>!!state,step:()=>state?steps[state.index].id:null,reset:()=>{try{localStorage.removeItem(KEY)}catch(_){}},skip:()=>state&&finish(true)};
})();
