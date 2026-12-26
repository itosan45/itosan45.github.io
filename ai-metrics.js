/* AI measurement, record only (2026-12-22 board: 「AIの計測の仕組み（記録のみ、動きは変えない）」).
 Off unless the page is opened with ?aimetrics=1 (or localStorage 'iron-verdict.aimetrics' = '1'). It only reads the game's
 state from its own animation-frame loop: it calls no game function and writes nothing back, so play is the same with it on.
 Per sortie it keeps: player hits and damage taken, how many enemies fired in the same 1.5 s, the share of time enemies
 stood outside the player's front ±30°, wingmen aiming at the same enemy, formation/spread seconds and switches (when
 ally-formation.js is present), kills, and when each boss/ace fell. Read it with AIMetrics.report() or AIMetrics.current(). */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AIMetrics=api})(typeof window==='undefined'?globalThis:window,function(){
 const WINDOW=1.5;
 function createRun(t0){return{startedAt:t0,gameSec:0,alertSec:0,playerHits:0,playerDamage:0,firingMax:0,firingSum:0,firingSamples:0,outsideFrontSec:0,enemySec:0,
  wingSameSec:0,wingPairSec:0,modeSec:{},modeSwitches:0,lastMode:null,kills:0,bossDown:[]}}
 // One step from a snapshot of the game state. Pure, so tests drive it without the game. Returns the run.
 // s: {time,alert,health,player:{x,z,heading},enemies:[{id,x,z,boss,dead}],shots:[{sourceId,at}],wingAims:[id|null],mode,hits:[{dmg}]}
 function step(run,mem,s){const dt=mem.time==null?0:Math.max(0,Math.min(.5,s.time-mem.time));mem.time=s.time;run.gameSec+=dt;
  // Hits come one by one from the game's own hit function (two hits in one frame are two hits, 2026-12-23 ベック). An armour drop the
  // hit list does not explain (a melee blow) still counts as one hit.
  const hits=s.hits||[],listed=hits.reduce((a,h)=>a+h.dmg,0);run.playerHits+=hits.length;run.playerDamage+=listed;
  if(mem.health!=null){const drop=mem.health-s.health;if(drop-listed>.01){run.playerHits++;run.playerDamage+=drop-listed}}mem.health=s.health;
  if(!s.alert)return run;run.alertSec+=dt;
  mem.shots=(mem.shots||[]).concat(s.shots).filter(x=>s.time-x.at<=WINDOW);const firing=new Set(mem.shots.map(x=>x.sourceId)).size;
  run.firingMax=Math.max(run.firingMax,firing);run.firingSum+=firing;run.firingSamples++;
  const f={x:-Math.sin(s.player.heading),z:-Math.cos(s.player.heading)},live=s.enemies.filter(e=>!e.dead);
  for(const e of live){const dx=e.x-s.player.x,dz=e.z-s.player.z,len=Math.hypot(dx,dz)||1;run.enemySec+=dt;if((dx*f.x+dz*f.z)/len<Math.cos(Math.PI/6))run.outsideFrontSec+=dt}
  const aims=s.wingAims.filter(a=>a!=null);if(aims.length>1){run.wingPairSec+=dt;if(new Set(aims).size<aims.length)run.wingSameSec+=dt}
  if(s.mode){run.modeSec[s.mode]=(run.modeSec[s.mode]||0)+dt;if(run.lastMode&&run.lastMode!==s.mode)run.modeSwitches++;run.lastMode=s.mode}
  const dead=new Set(s.enemies.filter(e=>e.dead).map(e=>e.id));mem.dead=mem.dead||new Set();
  for(const id of dead)if(!mem.dead.has(id)){run.kills++;const e=s.enemies.find(x=>x.id===id);if(e?.boss)run.bossDown.push({id,at:+(s.time-run.startedAt).toFixed(1)})}mem.dead=dead;
  return run}
 function summary(run){const r=x=>+x.toFixed(2);return{gameSec:r(run.gameSec),alertSec:r(run.alertSec),playerHits:run.playerHits,playerDamage:Math.round(run.playerDamage),
  firingMax:run.firingMax,firingAvg:r(run.firingSamples?run.firingSum/run.firingSamples:0),outsideFrontRatio:r(run.enemySec?run.outsideFrontSec/run.enemySec:0),
  wingSameRatio:r(run.wingPairSec?run.wingSameSec/run.wingPairSec:0),modeSec:Object.fromEntries(Object.entries(run.modeSec).map(([k,v])=>[k,r(v)])),modeSwitches:run.modeSwitches,
  kills:run.kills,bossDown:run.bossDown}}
 const runs=[];let run=null,mem={},seen=typeof WeakSet==='function'?new WeakSet():null,raf=0,hitLog=[];
 // Watches the game's hit function without changing it: the wrapper calls the original with the same arguments and returns its result,
 // and only notes how much armour that one call took. Installed only when the metrics are on.
 function watchHits(){/* eslint-disable no-undef */if(typeof indirectHit!=='function'||indirectHit.__aiMetrics)return;const original=indirectHit;
  const watched=function(...args){const before=typeof health==='number'?health:null;const result=original.apply(this,args);
   if(before!=null&&typeof health==='number'&&health<before-.01)hitLog.push({dmg:before-health});return result};
  watched.__aiMetrics=true;globalThis.indirectHit=watched}
 // Reads the game's own globals by name (classic scripts share one global scope). Anything missing means "not in battle yet".
 function snapshot(){/* eslint-disable no-undef */
  if(typeof time!=='number'||typeof player==='undefined'||!player?.g||typeof targets==='undefined')return null;
  const shots=[];if(typeof effects!=='undefined'&&seen)for(const e of effects){if(e&&e.enemyWeapon&&!seen.has(e)){seen.add(e);shots.push({sourceId:e.sourceId||'?',at:time})}}
  const isBoss=t=>!!(t.isAce||t.boss||t.spaceHeavyBoss||t.landBoss||t.vesperBoss||t.fortressBoss);
  return{time,alert:typeof baseAlert!=='undefined'&&!!baseAlert,health:typeof health==='number'?health:0,
   player:{x:player.g.position.x,z:player.g.position.z,heading:player.g.rotation.y},
   enemies:targets.filter(t=>!t.dormant).map(t=>({id:t.id||t,x:t.g.position.x,z:t.g.position.z,boss:isBoss(t),dead:!!t.dead})),
   shots,wingAims:typeof allies!=='undefined'?allies.filter(a=>!a.dead).map(a=>a.aimTarget?(a.aimTarget.id||'t'+targets.indexOf(a.aimTarget)):null):[],
   mode:globalThis.allyFormationSquad?.mode||null,hits:hitLog.splice(0)}}
 function tick(){raf=requestAnimationFrame(tick);let s;try{s=snapshot()}catch(e){return}if(!s)return;
  if(!run||s.time+.5<(mem.time??0)){if(run)runs.push(summary(run));run=createRun(s.time);mem={}}step(run,mem,s)}
 function enabled(){try{return new URLSearchParams(location.search).get('aimetrics')==='1'||localStorage.getItem('iron-verdict.aimetrics')==='1'}catch(e){return false}}
 function start(){if(!raf&&typeof requestAnimationFrame==='function'){watchHits();raf=requestAnimationFrame(tick)}}
 function current(){return run?summary(run):null}
 function report(){return runs.concat(run?[summary(run)]:[])}
 if(typeof window!=='undefined'&&typeof location!=='undefined'&&enabled())start();
 return{step,createRun,summary,start,current,report,enabled,watchHits,pendingHits:()=>hitLog.slice()};
});
