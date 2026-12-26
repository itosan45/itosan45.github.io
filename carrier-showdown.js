/* Stage 13 "地の底の空母" finale (2026-11-22, user policy C, Claude Code assignment E): the carrier NIMBUS is not
   the end of the stage. When its core falls, the transforming ace drops through the skylight (the big hole in the
   cavern ceiling over the carrier's anchor) for a final duel, and only its destruction completes the mission.
   - holdsClear() keeps the destroy objective in its hold phase from the moment the core dies until the duel is
     settled, so the mission can never complete at the carrier kill (mission-runtime.js passes it as
     completionHold / noClock, the same door stage 11 uses through SiloRuntime).
   - The staging follows stage 11's showdown (silo-runtime.js): TransformerAce spawn, a StageStory scene
     ('caveAce' in stage-story.js) with pose/camera callbacks, beginFight, the shared finale blast, then clear.
   - The ace fights to destruction here: TransformerAce.retreat is only ever called by aktau-runtime.js, which
     owns stage 12 alone, so no withdrawal policy ever sees this unit. Its second phase (binder beam armed and
     hull under 65 %: shorter special intervals) is the runtime's own and works unchanged.
   index.html passes its helpers to init() (see `hooks`) and calls tick() every frame. */
(function(root){
 'use strict';
 const ACE_ID='TRANSFORMER-CAVE',ACE_HP=3240; // stage 11's final duel strength: a duel, not a raid boss
 const SKY={x:0,z:-250},SKY_ALT=112; // the skylight over the carrier anchor (stage-layout.js: skylight {x:0,z:-250,r:70}, ceiling 120)
 let hooks={},run=null,coarse=false;
 const env=()=>{try{return hooks.env?.()||{}}catch(_){return {}}};
 const call=(name,...a)=>{try{return hooks[name]?.(...a)}catch(e){console.warn('carrier-showdown',name,e)}};
 const eligible=e=>e.stage===13&&(!!e.campaign||!!e.demo)&&!e.title;
 const smooth=k=>k<=0?0:k>=1?1:k*k*(3-2*k);
 function core(e){return (e.targets||[]).find(t=>t&&t.carrierCore)||null}
 function coreDead(e){const c=core(e);return !!c&&!!c.dead}
 function fresh(){return {t:0,showdown:null}}
 // The mission holds from the core's death until the duel is settled. This reads the target list directly, so it
 // is already true on the first mission tick after the kill, before this module's own tick has run.
 function holdsClear(){const e=env();return eligible(e)&&hooks.mission?.()?.status!=='failure'&&coreDead(e)&&!run?.showdown?.clear}
 function recovering(){return run?.showdown?.phase==='recover'}
 // The duel is decided from the moment the ace falls: combat guidance still queued then is out of date.
 function finishing(){const s=run?.showdown;return !!s&&(s.phase==='destroyed'||s.phase==='exit'||s.phase==='cleared'||(s.phase==='fight'&&!!s.unit?.dead))}
 function recoveryTick(dt){const s=run?.showdown;if(!recovering()||env().paused)return;call('posePlayer',dt,false,false);root.TransformerAce.tick(dt);call('setCamera',sequenceCamera(s));}
 function objectiveLabel(){if(!holdsClear())return null;const ph=run?.showdown?.phase;return ph==='fight'||ph==='destroyed'||ph==='exit'?'可変機を撃墜せよ':'可変機が降下してくる'}
 function sequenceCamera(s){
  const p=s.player.g.position,u=s.unit.g.position,dir=s.dir,side=s.side,at=s.act||'descent',v=(base,f,r,y)=>base.clone().addScaledVector(dir,f).addScaledVector(side,r).add(new root.THREE.Vector3(0,y,0));
  let eye,look,fov=44;
  if(at==='descent'){eye=v(p,-8,26,11);look=u.clone().add(new root.THREE.Vector3(0,4,0));fov=48}
  else if(at==='transform'){eye=v(p,3,22,4);look=u.clone().add(new root.THREE.Vector3(0,7,0));fov=44}
  else if(at==='pilot'){eye=v(u,-18,5,6);look=v(u,0,0,9);fov=36}
  else if(at==='captain'){eye=v(p,13,-5,3);look=v(p,0,0,5);fov=40}
  else{eye=v(u,15,11,6);look=u.clone().add(new root.THREE.Vector3(0,8,0));fov=32}
  const cam={eye:eye.toArray(),look:look.toArray(),fov};return call('safeCamera',cam)||cam;
 }
 function beginFight(s){
  if(!s||run?.showdown!==s)return;
  s.unit.cinematicDeath=true; /* 2026-12-23 (Beck a1fc7e8a): the kill path adds no second explosion; finalBlast below is the one that settles it */
  // Scene skips still unfold the real connected clip before control returns.
  if(s.unit.transformerAce?.form!=='ms'){if(s.unit.transformerAce?.form==='ma')root.TransformerAce.startTransform(s.unit);s.player.g.position.copy(s.origin);s.unit.g.position.copy(s.front);s.unit.g.position.y=s.front.y+2;call('syncPlayer',true);s.act='transform';s.phase='recover';return}
  s.player.g.position.copy(s.origin);s.unit.g.position.copy(s.front);s.unit.g.position.y=s.front.y+2;
  call('syncPlayer',true);s.player.hitReact=null;
  s.unit.dormant=false;s.unit.alert=true;s.unit.anchor?.copy(s.unit.g.position);s.unit.state='ENGAGE';
  root.TransformerAce.armBinderBeam(s.unit);call('engage');s.phase='fight';s.phaseT=0;
 }
 // The current act's time window inside the scene (an act may span several lines: the descent covers two radio calls).
 function actWindow(r,act){const lines=r.sc.lines;let start=null,end=r.sc.duration;for(let i=0;i<lines.length;i++){if(lines[i][3]?.act===act){if(start===null)start=lines[i][0]}else if(start!==null){end=lines[i][0];break}}
  return start===null?null:{start,end}}
 function poseShowdown(s,r,dt){
  if(run?.showdown!==s)return;
  const cue=r.sc.lines[r.line],act=cue[3]?.act||'descent',p=s.player,u=s.unit;
  if(act!==s.act)s.act=act;
  if(act==='transform'&&u.transformerAce?.form==='ma')root.TransformerAce.startTransform(u);
  const win=actWindow(r,act),k=win?Math.min(1,Math.max(0,(r.t-win.start)/Math.max(.001,win.end-win.start))):0;
  if(act==='descent'){
   p.g.position.copy(s.origin);
   p.g.rotation.y=s.startYaw+Math.atan2(Math.sin(s.yaw-s.startYaw),Math.cos(s.yaw-s.startYaw))*smooth(k);
   u.g.visible=true;u.g.position.copy(s.sky).lerp(s.high,smooth(k));
  }else if(act==='transform'){
   p.g.position.copy(s.origin);p.g.rotation.y=s.yaw;
   u.g.position.copy(s.front);u.g.position.y=s.front.y+26-24*smooth(k);
  }else{
   p.g.position.copy(s.origin);p.g.rotation.y=s.yaw;
   u.g.position.copy(s.front);u.g.position.y=s.front.y+2;
  }
  u.g.rotation.y=s.yaw+Math.PI;
  call('posePlayer',dt,false,false);
  root.TransformerAce.tick(dt);
 }
 function startShowdown(e,dt){
  if(run.showdown?.phase==='loading'&&run.showdown.retry>0){run.showdown.retry=Math.max(0,run.showdown.retry-dt);if(run.showdown.retry>0)return}
  const TA=root.TransformerAce;if(!TA||TA.status()!=='ready'){run.showdown={phase:'loading',retry:5};TA?.load?.()?.catch?.(error=>console.warn('stage13 ace load',error));return}
  if(root.StageStory?.active())return;
  const T=root.THREE,p=e.player;if(!T||!p)return;
  const origin=p.g.position.clone(),startYaw=p.g.rotation.y;let staging=null;
  // The player keeps the ground they won on; only the ace's landing point is chosen: a clear strip ahead of the
  // player (any heading), with a clear column to drop through. The cavern pillars are the obstacles that matter.
  for(const distance of [22,16,28,36]){for(const offset of [0,.52,-.52,1.05,-1.05,1.57,-1.57,2.1,-2.1,2.62,-2.62,Math.PI]){
   const yaw=startYaw+offset,dir=new T.Vector3(0,0,-1).applyAxisAngle(new T.Vector3(0,1,0),yaw),front=origin.clone().addScaledVector(dir,distance);front.y=call('floor',front)??0;
   let free=true;for(let j=0;j<=8;j++){const point=origin.clone().lerp(front,j/8);point.y=front.y;if(hooks.clearPoint&&call('clearPoint',point,5)!==true){free=false;break}}
   if(free&&hooks.clearPoint)for(let j=0;j<=8;j++){const point=front.clone();point.y=front.y+2+(26-2)*j/8;if(call('clearPoint',point,6)!==true){free=false;break}}
   if(free){staging={yaw,dir,front};break}
  }if(staging)break}
  if(!staging){run.showdown={phase:'loading',retry:1};return}
  const {yaw,dir,front}=staging,side=new T.Vector3(-dir.z,0,dir.x);
  const sky=new T.Vector3(SKY.x,SKY_ALT,SKY.z),high=front.clone();high.y=front.y+26;
  const u=TA.spawn(SKY.x,SKY.z,{id:ACE_ID,hp:ACE_HP,form:'ma',altitude:SKY_ALT,weapon:'rifle',slow:2});
  if(!u||!u.transformerAce){run.showdown={phase:'loading',retry:5};return}
  u.id=ACE_ID;u.keepDeathAltitude=true;u.dormant=true;u.isAce=true;u.missionFinal=true;u.role='guard';u.ai='assault';u.g.rotation.y=yaw+Math.PI;
  const s=run.showdown={phase:'intro',phaseT:0,unit:u,player:p,origin,front,sky,high,dir,side,yaw,startYaw,act:'descent',clear:false};
  const finish=()=>{u.g.visible=true;beginFight(s)};
  if(!root.StageStory?.play('caveAce',{unit:u,pose:(r,dt)=>poseShowdown(s,r,dt),camera:()=>sequenceCamera(s),onEnd:finish})){TA.release(u);u.noCount=true;u.dead=true;u.g.visible=false;run.showdown={phase:'loading',retry:5}}else call('registerBoss',u)
 }
 function tickShowdown(dt,e){
  if(!coreDead(e)||e.over||hooks.mission?.()?.status==='failure')return;
  if(!run.showdown||run.showdown.phase==='loading'){startShowdown(e,dt);return}
  const s=run.showdown;s.phaseT+=dt;
  if(s.phase==='recover'&&s.unit.transformerAce?.form==='ms')beginFight(s)
  if(s.phase==='fight'&&s.unit.dead){call('finalBlast',s.unit);root.routGrunts?.(s.unit);s.phase='destroyed';s.phaseT=0} /* 2026-12-23: the garrison breaks off when the ace falls (game-ace.js) */
  if((s.phase==='destroyed'||s.phase==='exit')&&!root.MissionClear?.active?.())root.FinaleBlast?.tick?.(dt);
  if(s.phase==='destroyed'&&s.phaseT>=.45&&s.unit.g)s.unit.g.visible=false;
  if(s.phase==='destroyed'&&s.phaseT>=5.5){call('radio','ROOST NINE / 管制','可変機、沈黙。空洞の反応は消えました。大穴から帰投してください');s.phase='exit';s.phaseT=0}
  if(s.phase==='exit'&&s.phaseT>=3){s.clear=true;s.phase='cleared'}
 }
 function tick(dt){
  const e=env();
  if(!eligible(e)){if(run)reset();return}
  if(!run)run=fresh();
  if(e.paused||e.hidden)return;
  run.t+=dt;tickShowdown(dt,e);
 }
 function reset(){
  if(run?.showdown?.unit)root.TransformerAce?.release?.(run.showdown.unit);
  run=null;
 }
 function init(opts={}){coarse=!!opts.coarse;hooks=opts}
 function state(){return run?{t:+run.t.toFixed(1),showdown:run.showdown?{phase:run.showdown.phase,act:run.showdown.act||null,unit:run.showdown.unit?.id||null,clear:!!run.showdown.clear,front:run.showdown.front?.toArray()||null,origin:run.showdown.origin?.toArray()||null}:null,holdsClear:holdsClear()}:null}
 function settling(){const s=run?.showdown,p=s?.phase;return p==='destroyed'||p==='exit'||p==='cleared'||(p==='fight'&&!!s.unit?.dead)} /* Beck f71af8db: also the very frame the ace dies, before this module's tick sees it */
 root.CarrierShowdown={init,tick,reset,state,holdsClear,finishing,objectiveLabel,recovering,recoveryTick,settling,ACE_ID};
})(typeof window!=='undefined'?window:globalThis);
