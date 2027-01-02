/* Attract-mode movement only; campaign input and rewards remain independent. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.DemoDirector=factory()})(globalThis,function(){
 function motion(time,space){const t=Math.max(0,Number(time)||0),run=t%12>=3&&t%12<8,sign=Math.tanh(Math.sin((t+2)*Math.PI/10)*5);return space?{gait:'flight',orbit:sign*.9,vertical:Math.sin(t*.55)*.42,boost:t%10>=3&&t%10<7}:{gait:run?'run':'walk',orbit:sign*(run?18:6),vertical:0,boost:false}}
 function stage(value){if(value==='space')return 6;if(value==='ground')return 1;const n=Number(value);return Number.isFinite(n)?Math.max(1,Math.min(13,Math.floor(n)||1)):1}
 function layout(source){return {...source,objective:'戦闘デモ / 敵戦力の殲滅',objectiveConfig:{type:'eliminate',label:'敵戦力の殲滅',points:[],targetIds:[]}}}
 return {motion,stage,layout};
});

/* Stage selection for attract mode; campaign progress stays in Intermission. */
if(typeof window!=='undefined')(function(){
 'use strict';
 const key='iron-verdict.demo-stage.v1',$=id=>document.getElementById(id);
 let selected=1,epoch=0,starting=false,initialized=false;
 function countdown(){return starting?'デモを準備中…':Math.max(0,Math.ceil(DEMO_TITLE_DELAY-titleElapsed))+'秒後に STAGE '+(window.Campaign?.missions?.find(m=>m.stage===selected)?.order??selected)+' のデモ開始'}
 function cancel(){epoch++;starting=false;titleElapsed=0;if($('demoStart'))$('demoStart').disabled=false}
 function select(value){cancel();selected=DemoDirector.stage(value);try{localStorage.setItem(key,String(selected))}catch(_){}if($('demoStage'))$('demoStage').value=String(selected);titleElapsed=0;$('titleCountdown').textContent=countdown()}
 function init(){
  if(initialized)return true;
  try{
   const actions=document.querySelector('#titleScreen .title-actions'),button=$('demoStart'),space=$('spaceDemoStart');if(!actions||!button||!space||!window.Campaign?.missions)return false;
   const group=document.createElement('div');group.className='demo-stage-controls';const label=document.createElement('div');label.className='demo-stage-label';const caption=document.createElement('span');caption.textContent='自動デモのステージ';
   try{selected=DemoDirector.stage(localStorage.getItem(key))}catch(_){}
   const picker=GamePicker.cycler(document,{id:'demoStage',label:'自動デモのステージ',value:String(selected),options:[...Campaign.missions].sort((a,b)=>(a.order??a.stage)-(b.order??b.stage)).map(m=>({value:String(m.stage),text:String(m.order).padStart(2,'0')+' / '+(m.environment==='space'?'宇宙':'地上')+' / '+m.title})),onChange:v=>{titleElapsed=0;select(v)}});label.append(caption,picker);group.appendChild(label);actions.insertBefore(group,button);group.appendChild(button);button.textContent='デモ開始';space.hidden=true;space.style.display='none';
   picker.onpointerdown=picker.onkeydown=()=>{titleElapsed=0};
   // 素材の読み込み中に一覧を開き直したら、待っている開始はやめる（一覧の裏でデモが始まっていた。568の12）。
   picker.onclick=()=>{if(starting&&GamePicker.isOpen())cancel()};button.onkeydown=e=>{if(['Enter','Space'].includes(e.code))e.stopPropagation()};button.onclick=()=>{enableSound();enterAndroidFullscreen();start()};initialized=true;$('titleCountdown').textContent=countdown();return true;
  }catch(error){console.warn('Demo menu unavailable; basic demos remain available',error);return false}
 }
 async function start(value=selected){
  if(!initialized&&!init())return false;globalThis.GamePicker?.closeMenus?.(document);const next=DemoDirector.stage(value);select(next);const ticket=++epoch,fromScreen=document.body.dataset.screen;starting=true;$('demoStart').disabled=true;$('titleCountdown').textContent=countdown();
  try{
   if([3,7].includes(next)&&!legionRigModule)throw Error('base-rig-unavailable');
   const special=legionRigModule?.specialEnemyProfile(next);if(special)await legionRigModule.loadSpecialEnemyRig(special.frame);
   // Await only while the model is still loading, so a ready model keeps the synchronous start the title timer relies on.
   if(next===5&&window.LandBoss&&window.LandBoss.status()!=='ready'){await window.LandBoss.load();if(window.LandBoss.status()!=='ready')throw Error('boss asset unavailable')}
   if(next===8){await window.VesperBoss?.load();if(window.VesperBoss?.state().status!=='ready')throw Error('boss asset unavailable')}
   if(next===13){await window.AirCarrier?.load();if(window.AirCarrier?.status()!=='ready')throw Error('carrier asset unavailable')}
   if(next===12){await window.TransformerAce?.load();if(window.TransformerAce?.status()!=='ready')throw Error('boss asset unavailable')}
   if(ticket!==epoch||fromScreen==='title'&&document.body.dataset.screen!=='title')return false;
   if(globalThis.GamePicker?.isOpen?.()){cancel();return false}
   startDemoBattleAtStage(next);return true;
  }catch(error){if(ticket===epoch){titleElapsed=0;showToast(error.message==='base-rig-unavailable'?'機体データを読み込めませんでした。ページを再読み込みしてください。':'デモ用の機体を読み込めませんでした。もう一度開始してください。')}return false}
  finally{if(ticket===epoch){starting=false;$('demoStart').disabled=false;if(titleActive)$('titleCountdown').textContent=countdown()}}
 }
 window.DemoStages={init,select,start,cancel,stage:()=>selected,ready:()=>initialized,countdown,pending:()=>starting};
})();
