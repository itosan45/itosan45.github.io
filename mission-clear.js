/* Mission completion presentation only. Combat scoring and damage remain in index.html. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.document)root.MissionClear=api.install(root);
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 const EXPLOSION_TIME_SCALE=1/4;
 function createController(hooks){
  // Keep the fatal hit readable for a beat, then move straight to the squad
  // once every final blast effect has faded. The effect readiness gate below
  // still prevents the dialogue shot from appearing over a visible explosion.
  const impactDuration=.95,heroDuration=4.6,slowRate=.4;
  let stage='idle',elapsed=0,heroElapsed=0,stats=null,settled=null,returned=false,exploded=false,resumePending=false,epilogue=[],talkIndex=-1;
  // After-battle conversation (every campaign stage, stage-story.js): the hero shot holds in silence while the lines type out (hooks.typeSeconds
  // gives the prologue's typing time; without it a line takes TALK seconds as before), then the result opens and the music starts.
  const TALK=3.6,HOLD=1.5,TAIL=.6;let plan=null;
  const typeOf=l=>hooks.typeSeconds?hooks.typeSeconds(l.text):TALK-HOLD,
   build=()=>{let t=0;const at=epilogue.map(l=>{const start=t;t+=typeOf(l)+HOLD;return start});return {at,length:t}},
   getPlan=()=>plan||(plan=build()),heroLength=()=>Math.max(heroDuration,epilogue.length?getPlan().length+TAIL:0);
  function talk(){if(!epilogue.length||stage!=='hero')return;const {at}=getPlan();let i=0;while(i+1<at.length&&heroElapsed>=at[i+1])i++;
   if(i!==talkIndex){talkIndex=i;hooks.talk?.(epilogue[i],i,epilogue.length)}hooks.talkTime?.(heroElapsed-at[i],i)}
  function explode(){if(exploded)return;exploded=true;hooks.explode()}
  // After the final wreck disappears, the silent dialogue moves from the battlefield to a composed mech shot; the result opens with its music afterward.
  const cameraStage=()=>stage;
  function hero(){if(stage!=='impact')return;explode();hooks.dismiss?.();stage='hero';heroElapsed=0;hooks.fanfare();hooks.camera(cameraStage(),0)}
  function result(){if(stage==='idle'||stage==='result')return;hero();hooks.talk?.(null);settled=hooks.settle();stage='result';hooks.result(stats,settled)}
  function begin(snapshot,objective=false){if(stage!=='idle')return false;stats=Object.freeze({...snapshot});stage=objective?'hero':'impact';elapsed=0;heroElapsed=0;returned=false;exploded=false;resumePending=false;hooks.begin(objective);if(objective)hooks.fanfare();hooks.camera(stage,0);return true}
  return {
   begin:snapshot=>begin(snapshot),
   beginObjective:snapshot=>begin(snapshot,true),
   tick(dt){
    if(stage==='idle'||hooks.hidden()||hooks.paused())return;
    if(resumePending){resumePending=false;dt=0}dt=Math.max(0,Math.min(.1,Number.isFinite(dt)?dt:0));
    if(stage==='result'){hooks.visual(dt);hooks.camera(stage,1);return}
    if(stage==='impact'){
     const slow=Math.min(dt,Math.max(0,impactDuration-elapsed));elapsed+=dt;hooks.visual(slow*slowRate+(dt-slow));
     if(elapsed>=.35)explode();
     if(elapsed>=impactDuration&&(hooks.readyToReveal?.()??true))hero();
     else hooks.camera(stage,0);
     return;
    }
    heroElapsed+=dt;hooks.visual(dt);talk();hooks.camera(cameraStage(),Math.min(1,heroElapsed/heroLength()));if(heroElapsed>=heroLength())result();
   },
   suspend(){resumePending=true},
   skip(){if(!hooks.hidden()&&!hooks.paused())result()},
   reset(){stage='idle';elapsed=heroElapsed=0;stats=null;settled=null;returned=false;exploded=false;resumePending=false;epilogue=[];talkIndex=-1;plan=null;hooks.talk?.(null);hooks.reset()},
   setEpilogue(lines){epilogue=Array.isArray(lines)?lines.filter(l=>l&&l.text).map(l=>({speaker:String(l.speaker||''),text:String(l.text)})):[];talkIndex=-1;plan=null},epilogue:()=>epilogue.map(l=>({...l})),
   returnToRoom(){if(stage!=='result'||returned)return;returned=true;hooks.room(settled)},
   // The conversation is running over the explosion scene: no music until the result opens (music-runtime.js policy).
   talking:()=>stage==='hero'&&epilogue.length>0,
   explosionTimeScale:EXPLOSION_TIME_SCALE,
   active:()=>stage!=='idle',phase:()=>stage
  }
 }
 function install(win){
  const doc=win.document;
  let heroTalked=false,impactClock=0,victim=null,deathSource=null,hitAmount=0,startEye=null,startLook=null,oldFov=57,returnFocus=null,heroShot=null,heroUnits=[],impactAnchor=null,impactFollow=null,heroGestureBases=[],heroSpeaker='',heroLineAt=0,heroElapsed=0;
  const panel=doc.createElement('section');panel.id='missionClear';panel.hidden=true;panel.setAttribute('aria-label','作戦完了');
  panel.innerHTML='<div class="mc-letterbox mc-top"></div><div class="mc-letterbox mc-bottom"></div><div class="mc-heading" aria-live="polite"><strong>MISSION COMPLETE</strong></div><div class="mc-talk" hidden aria-live="polite"><div class="mc-face iv-face" aria-hidden="true"></div><b></b><span></span></div><button class="mc-skip" type="button">演出をスキップ</button><section class="mc-result" role="dialog" aria-modal="true" aria-labelledby="mcTitle" hidden><h2 id="mcTitle">MISSION COMPLETE</h2><dl><div><dt>撃破数</dt><dd id="mcKills"></dd></div><div><dt>作戦時間</dt><dd id="mcTime"></dd></div><div><dt>残存耐久</dt><dd id="mcHealth"></dd></div><div><dt>獲得報酬</dt><dd id="mcReward"></dd></div></dl><p class="mc-save" id="mcSave" role="status"></p><div class="mc-demo" id="mcDemo" hidden><label>次のデモ<select id="mcDemoStage" aria-label="次に見るデモのステージ"></select></label><button id="mcDemoGo" type="button">このステージをデモで見る</button><button id="mcDemoHangar" type="button">機体を変えて見る(格納庫)</button></div><button id="mcRoom" type="button">作戦室へ戻る <span aria-hidden="true">→</span></button></section>';
  doc.body.appendChild(panel);
  const talkText=panel.querySelector('.mc-talk span'),reveal=win.Typewriter?win.Typewriter.createReveal({element:talkText,audio:()=>win.GameAudio}):null;
  const el=id=>doc.getElementById(id),resultPanel=panel.querySelector('.mc-result'),skipButton=panel.querySelector('.mc-skip');
  function updateParticles(dt){
   updateDefeatFx(dt);
   for(let i=effects.length-1;i>=0;i--){const e=effects[i];e.life-=dt;if(e.update){e.update(e,dt);if(e.life>0)continue}
    if(e.casing)WeaponEffects.advance(e,dt);else if(e.v)e.m.position.addScaledVector(e.v,dt);
    if(e.impactFlash){const p=1-e.life/e.max;e.m.scale.setScalar(.12+p*.95);e.m.material.opacity=Math.max(0,1-p)*.9}
    else if(e.blast){e.m.scale.setScalar((1-e.life/e.max)*e.scale+1);e.m.material.opacity=Math.max(0,e.life/e.max)*.42}
    else if(e.missileSmoke||e.wreckSmoke){e.m.scale.multiplyScalar(1+dt*.8);e.m.material.opacity=(e.wreckSmoke?.6:.48)*Math.max(0,e.life/e.max)}
    else if(!e.beam&&!e.casing&&e.v){e.v.y-=dt*15;e.m.scale.multiplyScalar(e.smoke?1+dt*.5:1-dt*.35)}
    if(e.life<=0){if(!effectPool?.release(e.m)&&!beamPool?.release(e.m)){scene.remove(e.m);e.m.geometry.dispose();e.m.material.dispose()}effects.splice(i,1)}
   }
  }
  function safeEye(focus,desired){const hit=segmentWorldHit(focus,desired);if(!hit)return desired;const length=focus.distanceTo(desired);return focus.clone().lerp(desired,Math.max(0,(hit.distance-.8)/Math.max(.001,length)))}
  function poseForResult(units,dt){
   meleeTimer=0;guardActive=false;recoilKick=0;
   for(const unit of units){
    unit.melee=null;unit.fx=null;unit.hitReact=null;
    if(legionRigModule&&unit.g.userData.skinnedLegion)legionRigModule.updateLegionRig(unit,0,false,false,dt,{space:isSpace(),groundHeight:unit.g.position.y,weapon:unit===player?weapon:(unit.g.userData.selectedWeapon??0),resultIdle:true,quickBoost:0});
    else locomotion(unit,0,false,false,dt);
   }
  }
  function rememberHeroGesture(){heroGestureBases=[...new Set([player,...heroUnits.filter(u=>u!==player)])].filter(unit=>unit?.g).map(unit=>({unit,position:unit.g.position.clone(),yaw:unit.g.rotation.y}))}
  // The squad settles into one calm stance when the conversation shot opens and then stays still while people talk (2026-10-31 user: machines moving in step with
  // whoever speaks looked unnatural and creepy). Nothing here depends on the current line or speaker; each machine keeps its own slight, fixed head and torso angle.
  function animateHeroGesture(dt){if(!heroGestureBases.length)rememberHeroGesture();const blend=Math.min(1,Math.max(0,(heroElapsed-.15)/.9)),ease=blend*blend*(3-2*blend);
   for(const a of heroGestureBases){const u=a.unit,isPilot=u===player,rig=u.g.userData.skinnedLegion,turn=isPilot?-.05:.04,pose=isPilot?{headYaw:.16*ease,torsoYaw:.05*ease}:{headYaw:-.14*ease,torsoYaw:-.05*ease};
    const desiredYaw=a.yaw+turn*ease,delta=Math.atan2(Math.sin(desiredYaw-u.g.rotation.y),Math.cos(desiredYaw-u.g.rotation.y));u.g.rotation.y+=delta*Math.min(1,Math.max(0,dt)*5);
    if(rig&&legionRigModule)legionRigModule.applyCinematicPose(u,pose);u.g.updateMatrixWorld(true)
   }
  }
  // Height of what is drawn of a machine (parts that are hidden do not count), above its feet.
  function visibleTop(unit){const box=new THREE.Box3();unit.g.updateMatrixWorld(true);const walk=o=>{if(o.visible===false)return;if(o.isMesh&&o.geometry){if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld))}for(const c of o.children)walk(c)};walk(unit.g);return box.isEmpty()?0:box.max.y-unit.g.position.y}
  function heroViewX(crop){return innerHeight>innerWidth?0:crop==='bust'?.21:Math.min(.24,Math.max(.12,1.2/(12*Math.tan(44*Math.PI/360)*(innerWidth/innerHeight))+.02))}
  // options.unit frames that one machine alone (used per line); options.wide keeps the full-body presets. Neither changes the cast or its resting positions.
  function chooseHeroShot(options={}){
   const solo=options.unit||null,target=solo||player,position=target.g.position,axis=new V(0,1,0),yaw=target.g.rotation.y;
   const portrait=innerHeight>innerWidth,aspect=innerWidth/innerHeight,preview=camera.clone();
   const nearby=solo?[]:allies.filter(u=>!portrait&&!u.dead&&u.hp>0&&u.g.visible&&u.g.position.distanceTo(position)<=12&&Math.abs(u.g.position.y-position.y)<5).sort((a,b)=>a.g.position.distanceToSquared(position)-b.g.position.distanceToSquared(position));
   // The first hero camera runs before visual(). Restore the actual result
   // stance before measuring its crown or testing any player/wingman framing.
   if(!solo)poseForResult([player,...nearby],0);
   const presets=[
    {name:'front',angle:0,distance:12.8,height:-2.5,fov:44,dolly:.035},
    {name:'left-close',angle:-.38,distance:12.2,height:-2.3,fov:46,dolly:.025},
    {name:'right-close',angle:.38,distance:12.2,height:-2.3,fov:46,dolly:.025},
    {name:'left-wide',angle:-.72,distance:14,height:-1.9,fov:44,dolly:.045},
    {name:'right-wide',angle:.72,distance:14,height:-1.9,fov:44,dolly:.045},
    {name:'bust-front',angle:0,distance:7.5,height:-.55,fov:42,dolly:.02,crop:'bust'},
    {name:'bust-left',angle:-.48,distance:7.8,height:-.45,fov:42,dolly:.02,crop:'bust'},
    {name:'bust-right',angle:.48,distance:7.8,height:-.45,fov:42,dolly:.02,crop:'bust'}
   ];
   // Shuffle once per victory, never during the dolly or on the result screen.
   for(let i=presets.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[presets[i],presets[j]]=[presets[j],presets[i]]}
   if(options.wide)presets.splice(0,presets.length,...presets.filter(p=>!p.crop));
   // A cut must change the picture: never repeat the previous preset, and try the opposite side of the machine first.
   if(options.avoid){const prev=options.avoid,sign=v=>Math.sign(v.angle||0),rank=p=>(p.name===prev.variant?2:0)+(sign(p)===sign(prev)&&sign(p)!==0?1:0);presets.sort((a,b)=>rank(a)-rank(b))}
   const companions=solo?[null]:Math.random()<.35?[null,...nearby]:[...nearby,null];
   // Measure the posed skin once, including the helmet/antenna, rather than
   // assuming the old full-body head sample also bounds a tight close-up.
   // A machine with no skinned legion mesh (the Grimoire, 13 m to the top of its wings against the standard 10 m) is framed by its own visible height:
   // with the standard numbers the hero shots showed it from the hips down (2026-12-19, B78). hs stays 1 for every skinned machine.
   const skin=target.g.userData.skinnedLegion?.skin,top=skin?0:visibleTop(target),hs=skin?1:Math.max(1,top/10),crown=skin?new THREE.Box3().setFromObject(skin,true).max.y-position.y+.18:top>0?top+.18:8.8;
   // Where the head ends (the sample the framing must keep inside the picture): 8.2 m on every skinned machine (unchanged); a machine with no skin is measured at its own head bone
   // (the Grimoire's head is at 11 m, so the standard 8.2 left its visor touching the top edge of the close shots).
   const headBone=skin?null:target.transformerAce?.poseBones?.head,headTop=skin?8.2:headBone?(headBone.updateWorldMatrix(true,false),headBone.getWorldPosition(new V()).y-position.y+1.2):Math.max(8.2*hs,top>0?top-1.2:0);
   function fits(subjects,focus,eye,fov,crop){
    if(segmentWorldHit(focus,eye)||subjects.some(u=>segmentWorldHit(u.g.position.clone().add(new V(0,5,0)),eye)))return false;
    preview.aspect=aspect;preview.position.copy(eye);preview.lookAt(focus);preview.fov=fov;preview.setViewOffset(innerWidth,innerHeight,innerWidth*heroViewX(crop),portrait?innerHeight*.16:0,innerWidth,innerHeight);preview.updateProjectionMatrix();preview.updateMatrixWorld(true);
    const side=new V(1,0,0).applyQuaternion(preview.quaternion);
    const samples=crop==='bust'?[[0,crown],[-.8,crown-.6],[.8,crown-.6],[-2.3,crown-2.3],[2.3,crown-2.3],[0,crown-3.5]]:[[0,headTop],[-2.3*hs,6*hs],[2.3*hs,6*hs]];
    return !subjects.some(u=>samples.some(([offset,height])=>{const p=u.g.position.clone().add(new V(0,height,0)).addScaledVector(side,offset).project(preview);return p.z<-1||p.z>1||p.y<-.9||p.y>.9||p.x<-.95||p.x>(portrait?.95:.05)}));
   }
   // Keep combat positions. Check both ends of each gentle push before accepting it.
   for(const preset of presets){
    for(const companion of preset.crop==='bust'?[null]:companions){
     const focus=position.clone().add(new V(0,preset.crop==='bust'?crown-2.2:5.1*hs,0)),subjects=[target,...(companion?[companion]:[])];
     if(companion)focus.lerp(companion.g.position.clone().add(new V(0,5.1,0)),.4);
     const distance=(preset.distance*hs+(companion?3+position.distanceTo(companion.g.position)*.4:0))*Math.max(1,.85/aspect);
     const eye=focus.clone().add(new V(preset.crop==='bust'?0:2.8*hs,preset.height*hs,-distance).applyAxisAngle(axis,yaw+preset.angle)),fov=preset.fov+(companion?4:0);
     if(!fits(subjects,focus,eye,fov,preset.crop)||!fits(subjects,focus,eye.clone().lerp(focus,preset.dolly),fov,preset.crop))continue;
     if(!solo){heroUnits=subjects;rememberHeroGesture()}return{focus,eye,fov,dolly:preset.dolly,crop:preset.crop,variant:preset.name,angle:preset.angle,aspect,fallback:false,solo:!!solo,unit:solo?.id??null};
    }
   }
   if(solo)return null;
   // When the close shots are blocked, try a higher, wider solo shot first.
   heroUnits=[player];const focus=position.clone().add(new V(0,5.1*hs,0));let best=null,bestDistance=-1;
   for(const angle of [0,.8,-.8,Math.PI/2,-Math.PI/2,Math.PI]){
    const eye=safeEye(focus,focus.clone().add(new V(0,3*hs,-18*hs*Math.max(1,.85/aspect)).applyAxisAngle(axis,yaw+angle)));
    const candidate={focus,eye,fov:58,dolly:0,variant:'clearance',angle,aspect,fallback:true};
    if(fits([player],focus,eye,candidate.fov))return candidate;
    const distance=focus.distanceToSquared(eye);if(distance>bestDistance){best=candidate;bestDistance=distance}
   }
   rememberHeroGesture();return best;
  }
  // The camera shudders for about a second as the final blast goes off (2026-10-31 reference list: explosion = wide shot, shake, then a cut); smaller on phones,
  // and none when the device asks for reduced motion. Time is the effect clock, so it follows the slow motion.
  function blastShake(){
   if(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
   const t=impactClock-.1;if(t<=0||t>1.3)return;
   const k=Math.min(1,t/.08)*Math.pow(1-t/1.3,2),a=(typeof coarseDeviceGlobal!=='undefined'&&coarseDeviceGlobal?.16:.32)*k;
   camera.position.x+=Math.sin(impactClock*53)*a;camera.position.y+=Math.sin(impactClock*67+1.3)*a*.7;camera.position.z+=Math.sin(impactClock*59+2.1)*a}
  // Who is talking, as a machine: the captain is the player, SHRIKE 2 and 3 are the wingmen. Radio voices (ROOST NINE, the commander) have none.
  const speakerUnit=who=>/SHRIKE 1|隊長/.test(who)?player:/SHRIKE 3|LYRA|SQUAD LINK/.test(who)?allies.find(a=>/LYRA/.test(a.id)):/SHRIKE 2|CAIRN/.test(who)?allies.find(a=>/CAIRN/.test(a.id)):null;
  // Each line is its own held shot (2026-10-31 reference: speaker in a still medium shot, hard cut at the next speaker). A machine that is not in the shot's cast, or is out of
  // frame, and every radio voice, get a wide full-body shot of the pilot instead.
  function cutToSpeaker(who){
   if(!heroShot)heroShot=chooseHeroShot();
   const unit=speakerUnit(who),usable=unit&&unit.g?.visible&&!unit.dead&&unit.hp>0&&(unit===player||unit.g.position.distanceTo(player.g.position)<=70);
   const prev=heroShot,next=(usable?chooseHeroShot({unit,avoid:prev}):null)||chooseHeroShot({unit:player,wide:true,avoid:prev})||heroShot;
   // A wingman who is farther than the opening cast joins it now, so the idle stance reaches him every frame and he keeps his own fixed angle.
   if(next?.solo&&unit&&unit!==player&&!heroUnits.includes(unit)){heroUnits=[...heroUnits,unit];heroGestureBases.push({unit,position:unit.g.position.clone(),yaw:unit.g.rotation.y});poseForResult([unit],0)}
   heroShot=next;
  }
  function aimHero(progress){
   if(!heroShot)heroShot=chooseHeroShot();
   // While people talk the camera barely moves inside each shot (a slow push and a few degrees of drift measured from the cut); otherwise it keeps the old slow orbit.
   const talking=heroTalked,{focus,eye,fov,dolly,aspect,crop}=heroShot,p=talking?Math.min(1,Math.max(0,(heroElapsed-heroLineAt)/6)):Math.min(1,Math.max(0,progress)),ease=p*p*(3-2*p),orbit=(campaignStage%2?1:-1)*(talking?.06:.42)*ease,baseOffset=eye.clone().sub(focus).applyAxisAngle(new V(0,1,0),orbit),shotEye=focus.clone().add(baseOffset).lerp(focus,ease*dolly);
   camera.position.copy(safeEye(focus,shotEye));camera.lookAt(focus);
   // Preserve horizontal room when a device rotates without choosing a new shot.
   camera.aspect=innerWidth/innerHeight;camera.fov=2*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,aspect/camera.aspect))*180/Math.PI;
   camera.setViewOffset(innerWidth,innerHeight,innerWidth*heroViewX(crop),innerHeight>innerWidth?innerHeight*.16:0,innerWidth,innerHeight);camera.updateProjectionMatrix();
  }
  const controller=createController({
   hidden:()=>doc.hidden,paused:()=>paused,
   begin(objective){
    win.clearCombatEffectsForScene?.();
    // 2026-12-19 user: smoke and sparks from broken parts, and enemy charge beams, kept going through the after-battle talk and the result.
    // Clear them here; game-defeat.js stops DamageEffects/EnemyBeams ticking while the clear presentation runs (finale chains keep going).
    (win.DamageEffects||(typeof DamageEffects!=='undefined'?DamageEffects:null))?.reset?.();win.EnemyBeams?.reset?.();
    heroTalked=false;impactClock=0;heroShot=null;heroUnits=[];heroGestureBases=[];heroSpeaker='';heroLineAt=0;heroElapsed=0;impactAnchor=null;impactFollow=new V();if(victim)victim.g.visible=true;returnFocus=doc.activeElement;oldFov=camera.fov;startLook=(victim?victim.g.position:player.g.position).clone().add(new V(0,4,0));startEye=camera.position.clone();if(cameraMode==='cockpit'||scopeActive)startEye=safeEye(player.g.position.clone().add(new V(0,5,0)),player.g.position.clone().add(new V(8,10,22).applyAxisAngle(new V(0,1,0),player.g.rotation.y)));
    if(victim){
     const size=new THREE.Box3().setFromObject(victim.g).getSize(new V()),height=Math.max(7,size.y),distance=Math.max(17,height*1.7,Math.max(size.x,size.z)*1.25),focus=victim.g.position.clone().add(new V(0,Math.min(height*.5,14),0));
     const toward=startEye.clone().sub(focus).setY(0);if(toward.lengthSq()<.01)toward.set(0,0,1);toward.normalize();
     for(const angle of [0,.55,-.55,1.1,-1.1]){const offset=toward.clone().applyAxisAngle(new V(0,1,0),angle).multiplyScalar(distance).add(new V(0,height*.2,0)),eye=focus.clone().add(offset);if(!segmentWorldHit(focus,eye)){startEye=eye;startLook=focus;break}}
     impactAnchor=victim.g.position.clone();
    }
    over=true;stopEngineAudio();if(typeof stopBattleActionVoices==='function')stopBattleActionVoices();clearCombatInput();cancelMeleeCinema();scopeActive=false;scopeTime=0;el('scopeOverlay').style.display='none';el('banner').style.display='none';
    if(el('systemMenu')?.classList.contains('open'))toggleMenu(false);
    for(const id of ['lock','lockWarning','threatDir','aceIntro'])if(el(id))el(id).style.display='none';
    if(el('ivFieldComms'))el('ivFieldComms').hidden=true;
    doc.body.dataset.screen='victory';doc.body.classList.add('mission-clear-active');panel.hidden=false;panel.dataset.phase='impact';resultPanel.hidden=true;skipButton.hidden=false;skipButton.focus({preventScroll:true});
    el('objective').textContent=objective?'任務目標達成':'敵戦力の殲滅　'+kills+' / '+missionTotal;el('progress').style.width='100%';
    if(victim){victim.missionFinal=true;if(victim.g.userData.skinnedLegion&&!victim.isAce&&!victim.fx)startDefeat(victim,hitAmount>=90?'blow':'kneel',deathSource);queueDestruction(victim,true)}
    win.GameMusic?.update();
    if(engineAudio&&audio)engineAudio.gain.gain.setTargetAtTime(0,audio.currentTime,.04);
   },
   visual(dt){
    win.clearCombatProjectilesForScene?.(); // rounds fired in the frame that ended the fight (see game-combat.js)
    updateParticles(dt);win.FinaleBlast?.tick(dt);if(controller.phase()==='impact')impactClock+=dt;
    if(victim&&controller.phase()==='impact'&&win.ChainDetonations?.state(victim).finalEmitted)victim.g.visible=false;
    panel.classList.toggle('mc-quiet',controller.phase()==='hero'&&heroElapsed>2.4);
    if(controller.phase()!=='impact'){
     poseForResult(heroUnits.length?heroUnits:[player],dt);if(controller.phase()==='hero'){heroElapsed+=dt;animateHeroGesture(dt)}
    }
   },
   readyToReveal(){if(!victim)return true;const state=win.ChainDetonations?.state(victim);if(state&&victim.g.visible&&state.finalEmitted)victim.g.visible=false;const wreckDone=!state||(!victim.g.visible&&state.finished);return wreckDone&&!effects.some(e=>e.finale)&&!win.FinaleBlast?.active()},
   dismiss(){if(victim){victim.g.visible=false;win.ChainDetonations?.clear(victim)}},
   camera(stage,progress){
    player.g.visible=true;
    if(stage==='impact'){if(victim?.g.visible&&impactAnchor)impactFollow.copy(victim.g.position).sub(impactAnchor);const follow=impactFollow||new V();camera.clearViewOffset();
     // While the conversation plays the camera slowly surveys the battlefield after the fight (2026-10-27 user): it starts on the blast, then drifts back and round
     // (about 43 degrees over the whole talk), rising a little, while its gaze eases from the blast toward the field between it and the squad. Eased at both ends so it never jerks.
     const blast=startLook.clone().add(follow),ease=progress*progress*(3-2*progress),field=blast.clone().lerp(player.g.position.clone().add(new V(0,6,0)),.35),focus=blast.clone().lerp(field,ease),
      offset=startEye.clone().add(follow).sub(blast).multiplyScalar(1+.3*ease).applyAxisAngle(new V(0,1,0),.75*ease);offset.y+=ease*offset.length()*.09;
     camera.position.copy(progress>0?safeEye(blast,blast.clone().add(offset)):startEye.clone().add(follow));camera.lookAt(focus);camera.fov=57;camera.updateProjectionMatrix();blastShake()}
    else if(stage==='hero'||stage==='result')aimHero(progress);
   },
   explode(){
    if(!victim)return;
    if(victim.fx){if(!victim.fx.exploded){victim.fx.t=Math.max(victim.fx.t,1.35);updateDefeatFx(0)}if(!victim.fx.exploded){explodeWreck(victim);victim.fx.exploded=true}victim.fx.done=true}
    else explodeWreck(victim);
    if(typeof finaleBlast==='function')finaleBlast(victim)
   },
   // Silent victory shot: the lines type out like the prologue (typewriter.js) with only the key clicks, no radio blip.
   typeSeconds:text=>win.Typewriter?win.Typewriter.seconds(text):undefined,
   talk(line,i){const box=panel.querySelector('.mc-talk');box.hidden=!line;if(!line){heroSpeaker='';reveal?.cancel();delete box.dataset.full;return}
    heroSpeaker=line.speaker;heroLineAt=heroElapsed;heroTalked=true;cutToSpeaker(line.speaker);box.querySelector('b').textContent=line.speaker;box.querySelector('.mc-face').dataset.actor=win.CommPortraits?.actorFor(line.speaker)||'signal';box.dataset.line=String(i);box.dataset.full=line.text;if(reveal)reveal.set(line.text);else talkText.textContent=line.text},
   talkTime(t){reveal?.seek(t)},
   fanfare(){panel.dataset.phase='hero';win.PlayerTransformer?.toHuman?.();win.SceneStage?.landPlayer?.(); /* B78: the clear movie shows the machine standing on the ground, never in flight form or in the air (nothing ticks the flight code once the mission is over) */win.GameMusic?.update();if(controller.epilogue().length)return;radio('COMMAND / 任務完了',victim?'全目標の沈黙を確認。よくやった、シュライク小隊。':'任務目標の達成を確認。小隊全機、帰投せよ。')},
   settle(){return win.Intermission?.settleVictory?.()||{ok:true,reward:0,demo:true}},
   result(stats,settled){
    panel.dataset.phase='result';doc.body.dataset.screen='result';doc.body.classList.add('mc-mono');resultPanel.hidden=false;skipButton.hidden=true;win.GameMusic?.update();
    el('mcKills').textContent=stats.kills+' / '+stats.total;
    el('mcTime').textContent=String(Math.floor(stats.time/60)).padStart(2,'0')+':'+String(Math.floor(stats.time%60)).padStart(2,'0');
    el('mcHealth').textContent=Math.max(0,Math.round(stats.health)).toLocaleString()+' / '+stats.maxHealth.toLocaleString();
    el('mcReward').textContent=settled.ok?(settled.reward??settled.result?.reward??0).toLocaleString()+' PT':'精算を確認してください';
    const warning=win.Intermission?.read?.().warning;el('mcRoom').textContent=settled.demo?'メニューに戻る':(()=>{const r=settled.result,missions=win.Campaign?.missions||[],done=r?.cleared?missions.find(m=>m.id===r.missionId):null;return done&&missions.some(m=>m.order===done.order+1)?'次作戦のブリーフィングへ':'作戦室へ戻る'})();
    // After an auto demo the player can go straight on to another stage (or change the machine in the free hangar) and watch it, without going through the play flow (2026-10-31 user).
    el('mcDemo').hidden=!settled.demo;if(settled.demo){const pick=el('mcDemoStage'),missions=win.Campaign?.missions||[],current=typeof demoStage!=='undefined'?demoStage:1;pick.replaceChildren();for(const m of [...missions].sort((a,b)=>(a.order??a.stage)-(b.order??b.stage))){const o=doc.createElement('option');o.value=String(m.stage);o.textContent=String(m.order??m.stage).padStart(2,'0')+' / '+(m.environment==='space'?'宇宙':'地上')+' / '+m.title;pick.appendChild(o)}
     const ordered=[...missions].sort((a,b)=>(a.order??a.stage)-(b.order??b.stage)),at=ordered.findIndex(m=>m.stage===current),next=ordered.length?ordered[(at+1)%ordered.length].stage:1;/* next demo by campaign order, not by stage id (stage 9 is the 4th mission) */pick.value=String(next);armDemoAuto()}else disarmDemoAuto();el('mcSave').textContent=warning||(!settled.ok?'作戦室で記録を確認してください。':settled.demo?'デモプレイ ／ 報酬の加算なし':'報酬を受領しました。');el('mcRoom').focus({preventScroll:true});
   },
   reset(){disarmDemoAuto();win.FinaleBlast?.hideAll();panel.hidden=true;resultPanel.hidden=true;doc.body.classList.remove('mission-clear-active','mc-mono');if(typeof camera!=='undefined'){camera.clearViewOffset();camera.fov=oldFov;camera.updateProjectionMatrix()}victim=null;deathSource=null;startEye=null;startLook=null;heroShot=null;heroUnits=[];heroGestureBases=[];heroSpeaker='';heroElapsed=0;impactAnchor=null;impactFollow=null;if(returnFocus?.isConnected&&returnFocus!==doc.body)returnFocus.focus({preventScroll:true});returnFocus=null},
   room(){const demo=typeof demoBattle!=='undefined'&&demoBattle&&!(typeof campaignRun!=='undefined'&&campaignRun);if(demo&&win.returnToTitleMenu){win.returnToTitleMenu();return}controller.reset();/* 2026-12-17 user: a clear goes straight to the next mission briefing; the select screen stays for re-selecting. */if(win.Intermission?.openAfterResult)win.Intermission.openAfterResult();else win.Intermission?.open('briefing',true)}
  });
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)controller.suspend()});
  skipButton.onclick=()=>controller.skip();el('mcDemoGo').onclick=()=>{const stage=Number(el('mcDemoStage').value)||1;controller.reset();win.DemoStages?.start(stage)};
  // Unattended demo result (2026-11-09 user): with no input the next stage's demo (story order) starts by itself after DEMO_AUTO seconds. Any touch, click or key stops the countdown.
  const DEMO_AUTO=12,demoGoLabel='このステージをデモで見る';let demoAuto=null;
  function disarmDemoAuto(){if(!demoAuto)return;clearInterval(demoAuto);demoAuto=null;el('mcDemoGo').textContent=demoGoLabel}
  function armDemoAuto(){disarmDemoAuto();const until=performance.now()+DEMO_AUTO*1000,tick=()=>{if(panel.hidden||el('mcDemo').hidden){disarmDemoAuto();return}const left=Math.ceil((until-performance.now())/1000);if(left<=0){disarmDemoAuto();el('mcDemoGo').click();return}el('mcDemoGo').textContent=demoGoLabel+'（'+left+'秒後に自動で開始）'};demoAuto=setInterval(tick,250);tick()}
  doc.addEventListener('pointerdown',disarmDemoAuto,true);panel.addEventListener('change',disarmDemoAuto,true);doc.addEventListener('keydown',()=>{if(demoAuto)disarmDemoAuto()},true);
  el('mcDemoHangar').onclick=()=>{const stage=Number(el('mcDemoStage').value)||1;if(typeof demoStage!=='undefined')demoStage=stage;win.FreeHangar?.open()};el('mcRoom').onclick=()=>controller.returnToRoom();
  doc.addEventListener('keydown',event=>{
   if(!controller.active()||win.Intermission?.isFreeHangar?.())return;
   event.stopImmediatePropagation();
   const result=controller.phase()==='result';
   if(event.code==='Tab'){
    event.preventDefault();
    const controls=result?['mcRoom','mcDemoStage','mcDemoGo','mcDemoHangar'].map(el)
     .filter(control=>control&&!control.disabled&&!control.closest('[hidden]')):[skipButton];
    const index=controls.indexOf(doc.activeElement);
    const next=index<0?(event.shiftKey?controls.length-1:0):(index+(event.shiftKey?-1:1)+controls.length)%controls.length;
    controls[next]?.focus();
    return;
   }
   if(result){
    const control=event.target;
    if(control&&resultPanel.contains(control)&&(control.matches('select')||control.matches('button')&&['Enter','Space'].includes(event.code)&&!event.repeat))return;
    event.preventDefault();
    return;
   }
   event.preventDefault();
   if(!event.repeat&&['Escape','Enter','Space'].includes(event.code))controller.skip();
  },true);
  function startPresentation(objective,unit,source,amount){if(controller.active())return false;if(unit?.cinematicDeath)objective=true; // it already exploded in its scene: clear without a second blast
  victim=objective?null:unit;deathSource=objective?null:source.clone();hitAmount=objective?0:amount;const stats={kills,total:missionTotal,time,health,maxHealth:playerArmorMax};const begun=objective?controller.beginObjective(stats):controller.begin(stats);if(begun&&win.matchMedia?.('(prefers-reduced-motion: reduce)').matches)controller.skip();return begun}
  return{...controller,shot:()=>({solo:heroShot?.solo??false,unit:heroShot?.unit??null,variant:heroShot?.variant??null,angle:heroShot?.angle??null,dolly:heroShot?.dolly??null,fallback:heroShot?.fallback??false,subjects:heroUnits.map(u=>u.id),victimGone:!!victim&&!victim.g.visible,destruction:victim?win.ChainDetonations?.state(victim):null}),begin:(unit,source,amount)=>startPresentation(false,unit,source,amount),beginObjective:()=>startPresentation(true)};
 }
 return{createController,install};
});
