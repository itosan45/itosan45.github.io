/* Stage 11 "二度目を止めろ" (docs/design/2026-11-09-silo-stage.md): the silo field's countdown theatre.
   The rules live in mission-objectives.js (timeLimit) and the silos are ordinary targets (ground-structures.js 'silo'); this module only stages them:
   - the countdown calls over the radio (3:00, 2:00, 1:00, 0:30, 0:10), the warning beacons of every silo blink faster as time runs out;
   - the armoured cover of the last silo slides open (when it is the last one standing, or with 75 s left) and the missile rises out of it, at the pace of the countdown;
     an open silo is easier to hit (its armour is 55 %), which is the whole point: stop it before it clears the rim;
   - when a silo is destroyed its cover is thrown off, smoke keeps rising from the shaft, and the last one breathes a column of fire into the sky;
   - if the clock runs out the missile ignites and leaves (the mission has already failed; this is only the picture).
   index.html passes its helpers to init() (see `hooks`). */
(function(root){
 'use strict';
 const IDS=['SILO-A','SILO-B','SILO-C'],OPEN_AT=75,CALLS=[[180,n=>n>=3?'残り三分。サイロはまだ三基とも生きています。':n===2?'残り三分。サイロは残り二基です。':n===1?'残り三分。サイロは残り一基です。':'残り三分。'] /* 2026-12-22 user (台本の矛盾③): said only while all three stand */,[120,'残り二分。'],[60,'残り六十秒！ ふたが動いています！'],[30,'残り三十秒！'],[10,'十秒前！ 撃て！']];
 const MISSILE_LEN=26,RISE=22;
 let hooks={},run=null,coarse=false;
 const env=()=>{try{return hooks.env?.()||{}}catch(_){return {}}};
 const call=(name,...a)=>{try{return hooks[name]?.(...a)}catch(e){console.warn('silo',name,e)}};
 const eligible=e=>e.stage===11&&(!!e.campaign||!!e.demo)&&!e.title; // demo too (2026-11-22 user: the rematch must show in every mode)
 const mmss=t=>{t=Math.max(0,Math.ceil(t));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
 const smooth=k=>k<=0?0:k>=1?1:k*k*(3-2*k);
 function silos(e){return (e.targets||[]).filter(t=>IDS.includes(t.id))}
 function parts(u){const hw=u.groundHardware?.root?.userData;return hw&&hw.lid?hw:null}
 function fresh(e){return {calls:new Set(),deadSeen:new Set(),per:new Map(),launched:false,missile:null,t:0,columns:[],lids:[],craters:[],smoke:[],lastSay:0}}
 function per(u){let p=run.per.get(u.id);if(!p){p={open:0,opening:false,openedAt:null,leftAtOpen:null,missile:null,exposed:false};run.per.set(u.id,p)}return p}
 function ensureMissile(u,p){
  if(p.missile)return p.missile;const sc=hooks.scene,m=root.MissileVisuals?.acquire?.(6,MISSILE_LEN);if(!m||!sc)return null;
  const hw=parts(u);u.g.add(m);m.position.set(0,-MISSILE_LEN/2+2,0);m.rotation.set(0,0,0);m.visible=false;p.missile=m;return m;
 }
 // A destroyed silo is cleared from the field like every wreck (index.html clearWrecks: it goes out in its last blast and leaves a scorch mark). What stays is the part that tells the story:
 // the cover lies where the blast threw it, and the open shaft keeps glowing red in the scorch.
 function crater(u){
  const T=root.THREE,sc=hooks.scene;if(!T||!sc)return;
  const mat=new T.MeshBasicMaterial({color:0xff6a22,transparent:true,opacity:.6,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),geo=new T.CircleGeometry(5.8,24),m=new T.Mesh(geo,mat);
  m.rotation.x=-Math.PI/2;m.position.set(u.g.position.x,.16,u.g.position.z);m.renderOrder=3;sc.add(m);run.craters.push({m,mat,geo,phase:Math.random()*6});
 }
 function throwLid(u){
  const hw=parts(u);if(!hw)return;const lid=hw.lid,dir=Math.random()<.5?-1:1;if(hooks.scene)hooks.scene.attach(lid);
  // the cover leaves its rails: a short ballistic arc, then it lies tilted next to the silo
  run.lids.push({lid,vx:dir*(7+Math.random()*4),vy:20+Math.random()*6,vz:(Math.random()-.5)*8,sx:(Math.random()-.5)*4,sz:dir*(3+Math.random()*3),landed:false});
 }
 function smokeColumn(u,dt,big){
  const p=per(u);p.smoke=(p.smoke||0)-dt;if(p.smoke>0)return;p.smoke=coarse?.55:.28;
  const pos=u.g.position;root.Blasts?.plume?.({x:pos.x+(Math.random()-.5)*3,y:2.5,z:pos.z+(Math.random()-.5)*3},big?4.2:2.6,false);
 }
 function fireColumn(u,dt){
  // the last silo: a pillar of flame standing on the shaft for about seven seconds. Every tick sprays bursts over the whole height reached so far
  // (low and fat at the foot, thin and smoky near the top), so the pillar is solid at any moment instead of a blob climbing up.
  const c=run.columns.find(x=>x.u===u);if(!c)return;c.t+=dt;if(c.t>7.5){run.columns.splice(run.columns.indexOf(c),1);return}
  c.next-=dt;const pos=u.g.position,H=Math.min(120,14+c.t*70)*(c.t>5.2?Math.max(.45,1-(c.t-5.2)/3):1);
  while(c.next<=0){c.next+=coarse?.11:.07;const n=coarse?2:3;
   for(let i=0;i<n;i++){const r=Math.random(),h=2+H*Math.pow(r,1.2),foot=1-h/(H+3),spread=2+5*foot;
    root.Blasts?.column?.({x:pos.x+(Math.random()-.5)*spread,y:h,z:pos.z+(Math.random()-.5)*spread},2.1+3.4*foot,h>H*.6)}
   // the foot keeps blasting (a real explosion, with its flash and sparks) every third of a second
   c.foot=(c.foot||0)+1;if(c.foot%5===0)root.Blasts?.explode?.({x:pos.x+(Math.random()-.5)*6,y:3,z:pos.z+(Math.random()-.5)*6},2.6,{linger:true})}
  call('shake',Math.max(0,.55*(1-c.t/7.5)));
 }
 function tickLids(dt){
  for(const l of run.lids){if(l.landed)continue;l.vy-=26*dt;l.lid.position.x+=l.vx*dt;l.lid.position.y+=l.vy*dt;l.lid.position.z+=l.vz*dt;l.lid.rotation.x+=l.sx*dt;l.lid.rotation.z+=l.sz*dt;
   if(l.lid.position.y<.9&&l.vy<0){l.lid.position.y=.9;l.landed=true;l.lid.rotation.set(.12*(l.sx>0?1:-1),l.lid.rotation.y,.2*(l.sz>0?1:-1));call('sfx','blast',l.lid.getWorldPosition?.(new root.THREE.Vector3()),.5);root.Blasts?.puff?.(l.lid.getWorldPosition(new root.THREE.Vector3()),1.4)}}
 }
 function launchMissile(u,p){
  // time ran out: the round ignites and leaves the shaft (the mission has already failed; this is the picture)
  const m=p.missile||ensureMissile(u,p);if(!m)return;const T=root.THREE,world=new T.Vector3();m.getWorldPosition(world);u.g.remove(m);hooks.scene.add(m);m.position.copy(world);m.visible=true;
  run.missile={m,v:0,t:0,puff:0,boom:false};call('sfx','warning');call('shake',.7);root.Blasts?.explode?.({x:world.x,y:3,z:world.z},5,{linger:true,final:true});
 }
 function tickLaunch(dt){
  const s=run.missile;if(!s)return;const T=root.THREE;s.t+=dt;s.v=Math.min(220,s.v+(s.t<2?4:14)*dt);s.m.position.y+=s.v*dt;s.m.position.x+=s.v*dt*.08;
  root.MissileVisuals?.trail?.({m:s.m},dt);root.MissileVisuals?.tick?.(dt);
  s.puff-=dt;if(s.puff<=0&&root.Blasts?.plume){s.puff=coarse?.28:.14;root.Blasts.plume(new T.Vector3(s.m.position.x,s.m.position.y-MISSILE_LEN*.55,s.m.position.z),s.t<3?6:4,s.t<3)}
  if(s.t>20||s.m.position.y>1400){root.MissileVisuals?.release?.(s.m);run.missile=null}
 }
 // Stage11 owns its final opponent; Aktau's withdrawal policy never sees this unit.
 function allStopped(e){const all=silos(e);return all.length===IDS.length&&all.every(u=>u.dead)}
 function holdsClear(){const e=env();return eligible(e)&&hooks.mission?.()?.status!=='failure'&&allStopped(e)&&!run?.showdown?.clear}
 function recovering(){return run?.showdown?.phase==='recover'}
 // The duel is decided from the moment the ace falls: combat guidance still queued then is out of date.
 function finishing(){const s=run?.showdown;return !!s&&(s.phase==='destroyed'||s.phase==='exit'||s.phase==='cleared'||(s.phase==='fight'&&!!s.unit?.dead))}
 function recoveryTick(dt){const s=run?.showdown;if(!recovering()||env().paused)return;call('posePlayer',dt,false,false);root.TransformerAce.tick(dt);call('setCamera',sequenceCamera(s));}
 function objectiveLabel(){if(!holdsClear())return null;return run?.showdown?.phase==='fight'?'可変機を撃墜せよ':'上昇経路を確保せよ'}
 function sequenceCamera(s){
  const p=s.player.g.position,u=s.unit.g.position,dir=s.dir,side=s.side,at=s.act||'ascent',v=(base,f,r,y)=>base.clone().addScaledVector(dir,f).addScaledVector(side,r).add(new root.THREE.Vector3(0,y,0));
  let eye,look,fov=44;
  if(at==='incoming'){eye=v(p,6,28,9);look=v(p,72,0,9);fov=48}
  else if(at==='impact'){eye=v(p,-15,24,7);look=p.clone().lerp(u,.4).add(new root.THREE.Vector3(0,7,0));fov=52}
  else if(at==='transform'){eye=v(p,3,22,4);look=u.clone().add(new root.THREE.Vector3(0,7,0));fov=44}
  else if(at==='pilot'){eye=v(u,-18,5,6);look=v(u,0,0,9);fov=36}
  else if(at==='captain'){eye=v(p,13,-5,3);look=v(p,0,0,5);fov=40}
  else{eye=v(p,-19,20,5);look=v(p,10,0,7)}
  const cam={eye:eye.toArray(),look:look.toArray(),fov};return call('safeCamera',cam)||cam;
 }
 function beginFight(s){
  if(!s||run?.showdown!==s)return;
  // Scene skips still unfold the real connected clip before control returns.
  if(s.unit.transformerAce?.form!=='ms'){if(s.unit.transformerAce?.form==='ma')root.TransformerAce.startTransform(s.unit);s.player.g.position.copy(s.landing);s.unit.g.position.copy(s.front);s.unit.g.position.y=s.front.y+2;call('syncPlayer',true);s.act='transform';s.phase='recover';return}
  s.player.g.position.copy(s.landing);s.unit.g.position.copy(s.front);s.unit.g.position.y=s.front.y+2;
  call('syncPlayer',true);s.player.hitReact=null;
  s.unit.dormant=false;s.unit.alert=true;s.unit.anchor?.copy(s.unit.g.position);s.unit.state='ENGAGE';
  root.TransformerAce.armBinderBeam(s.unit);call('engage');s.phase='fight';s.phaseT=0;
 }
 function poseShowdown(s,r,dt){
  if(run?.showdown!==s)return;
  const cue=r.sc.lines[r.line],act=cue[3]?.act||'ascent',next=r.sc.lines[r.line+1]?.[0]??r.sc.duration,k=Math.min(1,Math.max(0,(r.t-cue[0])/Math.max(.001,next-cue[0]))),p=s.player,u=s.unit;
  if(act!==s.act){s.act=act;
   if(act==='impact'&&!s.struck){s.struck=true;call('impactPlayer',u.g.position,24);call('sfx','blastHeavy',p.g.position,.75);call('shake',.8)}
   if(act==='transform'&&u.transformerAce?.form==='ma')root.TransformerAce.startTransform(u);
  }
  p.g.rotation.y=act==='ascent'?s.startYaw+Math.atan2(Math.sin(s.yaw-s.startYaw),Math.cos(s.yaw-s.startYaw))*smooth(k):s.yaw;
  if(act==='ascent'){p.g.position.copy(s.origin);p.g.position.y+=smooth(k)*12;u.g.visible=false;}
  else if(act==='incoming'){p.g.position.copy(s.origin);p.g.position.y+=12;u.g.visible=true;u.g.position.copy(s.origin).addScaledVector(s.dir,s.approach-(s.approach-17)*k);u.g.position.y=s.origin.y+12;}
  else if(act==='impact'){p.g.position.copy(s.origin).lerp(s.landing,smooth(k));p.g.position.y=(s.origin.y+12)*(1-smooth(k))+s.landing.y*smooth(k);u.g.position.copy(s.near).lerp(s.front,smooth(k));u.g.position.y=(s.origin.y+12)*(1-smooth(k))+(s.front.y+6)*smooth(k);}
  else{p.g.position.copy(s.landing);if(act==='transform'){u.g.position.copy(s.front);u.g.position.y=s.front.y+6-4*smooth(k)}else{u.g.position.copy(s.front);u.g.position.y=s.front.y+2;}}
  u.g.rotation.y=s.yaw+Math.PI;
  if(p.hitReact)p.hitReact.elapsed=Math.min(act==='impact'?.7:p.hitReact.duration,p.hitReact.elapsed+dt);
  call('posePlayer',dt,act==='ascent'||act==='incoming',p.g.position.y>s.origin.y+.1);
  root.TransformerAce.tick(dt);call('syncPlayer',false);
 }
 function startShowdown(e,dt){
  if(run.showdown?.phase==='loading'&&run.showdown.retry>0){run.showdown.retry=Math.max(0,run.showdown.retry-dt);if(run.showdown.retry>0)return}
  const TA=root.TransformerAce;if(!TA||TA.status()!=='ready'){run.showdown={phase:'loading',retry:5};TA?.load?.()?.catch?.(error=>console.warn('stage11 ace load',error));return}
  if(root.StageStory?.active())return;
  const T=root.THREE,p=e.player;if(!T||!p)return;
  const origin=p.g.position.clone(),startYaw=p.g.rotation.y;let staging=null;
  // Preserve airborne/roof starts; choose an unobstructed strip for the forced landing and duel.
  for(const distance of [8,16,24,32,48,64]){for(const offset of [0,.52,-.52,1.05,-1.05,1.57,-1.57,2.1,-2.1,2.62,-2.62,Math.PI]){for(const lateral of [0,24,-24,40,-40,64,-64]){
   const yaw=startYaw+offset,dir=new T.Vector3(0,0,-1).applyAxisAngle(new T.Vector3(0,1,0),yaw),side=new T.Vector3(-dir.z,0,dir.x),landing=origin.clone().addScaledVector(dir,-distance).addScaledVector(side,lateral);landing.y=call('floor',landing)??0;
   const front=origin.clone().addScaledVector(dir,22).addScaledVector(side,lateral);front.y=call('floor',front)??0;
   let free=true;for(let j=0;j<=8;j++){const point=landing.clone().lerp(front,j/8);if(hooks.clearPoint&&call('clearPoint',point,5)!==true){free=false;break}}
   // The distant approach must also clear scenery (notably the 48m radar wall).
   const reach=(root.TransformerMobility?.flightSpeed||77.625)*2.6+17;
   if(free&&hooks.clearPoint)for(let j=0;j<=48;j++){const point=origin.clone().addScaledVector(dir,17+(reach-17)*j/48);point.y=origin.y+12;if(call('clearPoint',point,6)!==true){free=false;break}}
   // Check both forced impact descents at their actual interpolated heights.
   if(free&&hooks.clearPoint)for(let j=0;j<=32;j++){const k=smooth(j/32),a=origin.clone().lerp(landing,k),b=origin.clone().addScaledVector(dir,17).lerp(front,k);a.y=(origin.y+12)*(1-k)+landing.y*k;b.y=(origin.y+12)*(1-k)+(front.y+6)*k;if(call('clearPoint',a,5)!==true||call('clearPoint',b,6)!==true){free=false;break}}
   if(free){staging={yaw,dir,landing,front};break}
  }if(staging)break}if(staging)break}
  if(!staging){run.showdown={phase:'loading',retry:1};return}
  const {yaw,dir,landing,front}=staging,side=new T.Vector3(-dir.z,0,dir.x),approach=(root.TransformerMobility?.flightSpeed||77.625)*2.6+17,near=origin.clone().addScaledVector(dir,17);
  const spawn=origin.clone().addScaledVector(dir,approach),u=TA.spawn(spawn.x,spawn.z,{id:'TRANSFORMER-FINAL',hp:3240,form:'ma',altitude:origin.y+12,weapon:'rifle',slow:2});
  if(!u||!u.transformerAce){run.showdown={phase:'loading',retry:5};return}
  u.id='TRANSFORMER-FINAL';u.keepDeathAltitude=true;u.dormant=true;u.isAce=true;u.missionFinal=true;u.role='guard';u.ai='assault';u.g.rotation.y=yaw+Math.PI;
  const s=run.showdown={phase:'intro',phaseT:0,unit:u,player:p,origin,landing,front,near,dir,side,yaw,startYaw,approach,struck:false,clear:false};
  const finish=()=>{u.g.visible=true;beginFight(s)};
  if(!root.StageStory?.play('siloAce',{unit:u,pose:(r,dt)=>poseShowdown(s,r,dt),camera:()=>sequenceCamera(s),onEnd:finish})){TA.release(u);u.noCount=true;u.dead=true;u.g.visible=false;run.showdown={phase:'loading',retry:5}}else call('registerBoss',u)
 }
 function tickShowdown(dt,e){
  if(!allStopped(e)||e.over||hooks.mission?.()?.status==='failure')return;
  if(!run.showdown||run.showdown.phase==='loading'){startShowdown(e,dt);return}
  const s=run.showdown;s.phaseT+=dt;
  if(s.phase==='recover'&&s.unit.transformerAce?.form==='ms')beginFight(s)
  if(s.phase==='fight'&&s.unit.dead){call('finalBlast',s.unit);s.phase='destroyed';s.phaseT=0}
  if((s.phase==='destroyed'||s.phase==='exit')&&!root.MissionClear?.active?.())root.FinaleBlast?.tick?.(dt);
  if(s.phase==='destroyed'&&s.phaseT>=.45&&s.unit.g)s.unit.g.visible=false;
  if(s.phase==='destroyed'&&s.phaseT>=5.5){call('radio','ROOST NINE / 管制','進路クリア。上がれ');s.phase='exit';s.phaseT=0}
  if(s.phase==='exit'&&s.phaseT>=3){s.clear=true;s.phase='cleared'}
 }

 function tick(dt){
  const e=env();
  if(!eligible(e)){if(run)reset();return}
  if(!run)run=fresh(e);
  if(e.paused||e.hidden)return;
  const st=hooks.mission?.()||{},left=Number.isFinite(st.timeLeft)?st.timeLeft:null,all=silos(e);
  run.t+=dt;tickLids(dt);tickLaunch(dt);for(const c of run.craters)c.mat.opacity=.42+.2*Math.sin(run.t*3.1+c.phase)+.08*Math.sin(run.t*11+c.phase);
  tickShowdown(dt,e);
  const alive=all.filter(u=>!u.dead);
  // 1) countdown calls
  if(left!==null&&st.status==='active')for(const [at,say] of CALLS)if(left<=at&&!run.calls.has(at)&&left>at-8){run.calls.add(at);call('radio','ROOST NINE / 管制',typeof say==='function'?say(alive.length):say);if(at<=60)call('sfx','warning')}
  // 2) which silo opens
  const target=alive.length===1?alive[0]:(left!==null&&left<=OPEN_AT&&alive.length?alive[alive.length-1]:null);
  for(const u of all){
   const hw=parts(u),p=per(u);if(!hw)continue;
   if(u.dead){
    if(!run.deadSeen.has(u.id)){run.deadSeen.add(u.id);throwLid(u);hw.glow.material.opacity=.85;hw.glow.visible=true;hw.beacon.material.color.setHex(0x222222);
     if(p.missile){p.missile.visible=false}
     crater(u);
     const last=all.every(x=>x.dead);const n=all.filter(x=>x.dead).length;
     if(last){run.columns.push({u,t:0,next:0,h:0});call('sfx','blastHeavy',u.g.position,1);call('shake',1)}
     else{call('radio','ROOST NINE / 管制','サイロ'+u.id.slice(-1)+'、沈黙。残り'+(all.length-n)+'基。'+(left!==null?'発射まで '+mmss(left)+'。':''))}}
    smokeColumn(u,dt,all.every(x=>x.dead));fireColumn(u,dt);continue}
   // the lid and the missile of a live silo
   if(u===target&&!p.opening){p.opening=true;p.openedAt=run.t;p.leftAtOpen=left??120;u.hp=Math.min(u.hp,Math.round(u.max*.55));call('sfx','warning',u.g.position,1);if(alive.length===1&&left>OPEN_AT)call('radio','ROOST NINE / 管制','最後のサイロのふたが開く！ ミサイル本体が見えます、撃ち込んでください！')}
   if(p.opening){p.open=Math.min(1,(run.t-p.openedAt)/6);hw.lid.position.x=smooth(p.open)*hw.lidTravel;hw.glow.visible=true;hw.glow.material.opacity=.45*smooth(p.open)*(.75+.25*Math.sin(run.t*7));
    const m=ensureMissile(u,p);if(m){m.visible=p.open>.3;const k=left===null?smooth(p.open)*.4:Math.max(smooth(p.open)*.15,1-left/Math.max(1,p.leftAtOpen));m.position.y=-MISSILE_LEN/2+2+RISE*Math.min(1,k);m.position.x=0;
     if(st.status==='failure'&&!run.launched){run.launched=true;launchMissile(u,p)}}}
   // beacons: slow blink at the start, fast when time is short
   const rate=left!==null&&left<60?9:left!==null&&left<120?5:2.4;hw.beacon.material.color.setHex(Math.sin(run.t*rate*2)>0?0xff3a2a:0x5a2a24);
  }
 }
 // mission-clear/ music: the last minute is the climax
 const urgent=()=>{if(!run)return false;const st=hooks.mission?.()||{};return Number.isFinite(st.timeLeft)&&st.timeLeft<=60&&st.status==='active'};
 function reset(){
  if(run?.showdown?.unit)root.TransformerAce?.release?.(run.showdown.unit);
  if(run){for(const p of run.per.values())if(p.missile){root.MissileVisuals?.release?.(p.missile)}if(run.missile)root.MissileVisuals?.release?.(run.missile.m);for(const l of run.lids)l.lid.removeFromParent();for(const c of run.craters){c.m.removeFromParent();c.geo.dispose();c.mat.dispose()}}
  run=null;
 }
 function init(opts={}){coarse=!!opts.coarse;hooks=opts}
 function state(){return run?{t:+run.t.toFixed(1),calls:[...run.calls],dead:[...run.deadSeen],open:Object.fromEntries([...run.per].map(([k,p])=>[k,+p.open.toFixed(2)])),showdown:run.showdown?{phase:run.showdown.phase,act:run.showdown.act||null,unit:run.showdown.unit?.id||null,clear:!!run.showdown.clear,origin:run.showdown.origin?.toArray()||null,landing:run.showdown.landing?.toArray()||null,front:run.showdown.front?.toArray()||null}:null,columns:run.columns.length,launched:run.launched,lids:run.lids.length,missile:run.missile?{y:+run.missile.m.position.y.toFixed(1)}:null}:null}
 root.SiloRuntime={init,tick,reset,urgent,state,holdsClear,finishing,objectiveLabel,recovering,recoveryTick,IDS};
})(typeof window!=='undefined'?window:globalThis);
