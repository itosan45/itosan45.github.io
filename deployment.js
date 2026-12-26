/* Sortie presentation owns only the intro; combat starts after the hand-off. */
(function(){
 'use strict';
 const panel=document.createElement('section');panel.id='deployment';panel.hidden=true;panel.setAttribute('aria-label','出撃演出');
 panel.innerHTML='<div class="dep-bars dep-top"></div><button id="depSkip" type="button">出撃演出をスキップ</button><div class="dep-bars dep-bottom"></div>';
 panel.insertAdjacentHTML('beforeend','<div id="depHud" data-stage=""><div class="dh-rim dh-top"></div><div class="dh-rim dh-bottom"></div><div class="dh-ring dh-l"><b>100</b></div><div class="dh-ring dh-r"><b>100</b></div><div class="dh-word"></div><div class="dh-name"></div><div class="dh-flash"></div></div><div id="depCaption" hidden>MISSION START</div>');
 document.body.appendChild(panel);
 // 2026-12-03 user reference (docs/design/2026-12-03-sortie-reference-user.md): the sortie opens on a start-up sequence: a low push-in on the machine, a close pan up the armour, the
 // system check turning to READY, the head sensor flaring in a face close-up, a low orbit; then the launch. Machine-relative shots; the launch scene itself is untouched (age stays 0 meanwhile).
 /* 2026-12-21 user (via Dora): the sortie is a run of hard cuts with big near/far jumps, not long mid shots: hangar wide -> armour extreme close -> cockpit HUD ->
    black beat -> READY -> the eye -> low angle grazing the camera -> corridor dash -> outside flash -> landing with MISSION START. One skeleton for ground,
    flight (aircraft drop) and space. Full 18-23 s, skippable; from the second sortie on it is cut to about 6 s. Camera grammar only, no reference material. */
 const PRELUDE_FULL=7.6,PRELUDE_SHORT=1.6,SHORT_TOTAL=6,SEEN_KEY='ravenSortieSeenV2';let wideYaw=null,wideInfo=null,PRELUDE=PRELUDE_FULL,shortCut=false,total=0,launchT=0,fxEl=null,flashAt=-1,prevP=null,fwdS=null,landedAt=-1;
 let pre=0,prelude=false,caption=false,sensor=null,standH=9;
 let running=false,kind='transport',age=0,craft=null,origin=null,squad=[],last=null,resume=false,oldFov=57,oldVisible='',jetMaterial=null,cameraShot='idle',arrivalStage=0;
 function clearJets(){for(const s of squad){for(const m of s.jets){m.removeFromParent();m.geometry.dispose()}s.unit.g.rotation.x=0;s.unit.g.rotation.z=0}jetMaterial?.dispose();jetMaterial=null}
 function clean(){endPrelude();fx(null);panel.querySelector('#depCaption').hidden=true;craft?.dispose();craft=null;clearJets();panel.hidden=true;document.body.classList.remove('deployment-active');document.getElementById('hud').style.visibility=oldVisible;running=false;age=0;squad=[];last=null;cameraShot='idle'}
 const ARRIVAL_KEY='ravenArrivalSeenV1'; /* stages whose arrival talk and place caption have played once */
 function arrivalSeen(stage){try{return (JSON.parse(localStorage.getItem(ARRIVAL_KEY)||'[]')).includes(stage)}catch(e){return false}}
 function markArrival(stage){try{const a=JSON.parse(localStorage.getItem(ARRIVAL_KEY)||'[]');if(!a.includes(stage)){a.push(stage);localStorage.setItem(ARRIVAL_KEY,JSON.stringify(a))}}catch(e){}}
 function finish(skip=false,keepArrival=false){if(!running)return;const space=kind==='carrier',speed=last?.speed||30,stage=arrivalStage;for(const s of squad){if(skip)s.unit.g.position.copy(s.destination);s.unit.g.visible=true;s.unit.g.rotation.set(0,0,0);if(s.unit.transformerAce&&window.TransformerAce?.deploymentPose)window.TransformerAce.deploymentPose(s.unit,{dt:0,space,air:false,brace:0,jet:0,launch:0});else legionRigModule?.updateLegionRig(s.unit,0,false,space,0,{weapon:s.unit===player?weapon:0,groundHeight:s.destination.y})}altitude=player.g.position.y;verticalSpeed=0;flightGrounded=!space;flightGroundHeight=space?-100:origin.y;clearCombatInput();jumpRequest=false;hoverActive=space&&!skip;if(space)spaceVelocity=skip?[0,0,0]:[0,0,-speed];manualYaw=0;camera.fov=oldFov;camera.updateProjectionMatrix();if(skip){camera.position.copy(player.g.position).add(new V(6,8,22));camera.lookAt(player.g.position.clone().add(new V(0,5,-25)))}document.body.dataset.screen='battle';clean();clock.getDelta();const resumeBattle=()=>{radio('SHRIKE FLIGHT / 作戦開始',mapLayout.objective);window.GameMusic?.refresh()};if(stage&&(!skip||keepArrival)&&window.StageStory?.playArrival(stage,{onEnd:resumeBattle}))markArrival(stage);else resumeBattle()}
 // 2026-11-06 user: on the catapult the machine's feet did not sit on the carriage. The launch crouch bends the knees with the hips held, which
 // lifted the toes about 3 m above it. Lower the body so the toes rest on the carriage (the toe joint stands 0.35 m above the sole), and let go as
 // the crouch eases out after release, so the machine leaves the rail from where it stood.
 const plantTmp=new THREE.Vector3();
 const WING_DELAY=.7;
 function plantOnCarriage(unit,c=craft?.carriage,t=age){const R=RavenDeployment.constants;if(!c)return;const k=t<=R.release?1:1-ease((t-R.release)/.65);if(k<=0)return;
  const toes=unit.g.userData.plantToes||(unit.g.userData.plantToes=(unit.g.getObjectByProperty('isSkinnedMesh',true)?.skeleton.bones||[]).filter(b=>/ToeBase$/.test(b.name)));
  craft.root.updateMatrixWorld(true);unit.g.updateMatrixWorld(true);let low=Infinity;for(const b of toes)low=Math.min(low,b.getWorldPosition(plantTmp).y);
  if(!toes.length){const sole=unit.transformerAce?window.TransformerAce?.soleY?.(unit):null;if(sole==null)return;low=sole+.35} /* the Grimoire has no toe bones: its sole stands the same way on the carriage */
  const top=c.localToWorld(plantTmp.set(0,.8,0)).y;unit.g.position.y-=(low-(top+.35))*k;unit.g.updateMatrixWorld(true)}
 function begin(nextKind='transport',stage=0,opts={}){
  if(running)reset();pre=0;prelude=!!opts?.prelude&&!matchMedia('(prefers-reduced-motion: reduce)').matches;caption=!!opts?.prelude;{let seen=false;try{seen=localStorage.getItem(SEEN_KEY)==='1';if(prelude)localStorage.setItem(SEEN_KEY,'1')}catch(e){}shortCut=prelude&&seen&&!opts?.full;wideYaw=null;wideInfo=null;PRELUDE=shortCut?PRELUDE_SHORT:PRELUDE_FULL;total=0;launchT=0;flashAt=-1;prevP=null;fwdS=null;landedAt=-1}if(!player||!window.SortieCraft)return false;
  {const hb=(player.g.updateMatrixWorld(true),player.g.getObjectByName('Head'));standH=hb?(hb.getWorldPosition(new V()).y-player.g.position.y)/Math.max(1e-6,player.g.scale.y):9}
  window.PlayerTransformer?.ensure(); /* the Grimoire is on the player before the first frame of the scene, not the Raven (2026-12-03) */
  arrivalStage=Math.max(0,Math.floor(Number(stage)||0));kind=nextKind==='carrier'?'carrier':!opts.transport&&arrivalStage>=1&&arrivalStage<=5&&window.RecoveryVehicle?.ready()?'recovery':'transport'; /* opts.transport: the player picked the transport after an RN-09 failure (#568) */oldVisible=document.getElementById('hud').style.visibility;oldFov=camera.fov;origin=player.g.position.clone();const insertionShift=kind!=='carrier'&&mapLayout.map==='desert-outpost'?Math.min(0,65-origin.z):0;origin.z+=insertionShift;age=0;resume=false;running=true;
  clearCombatInput();jumpRequest=false;scopeActive=false;document.getElementById('scopeOverlay').style.display='none';paused=false;
  document.body.dataset.screen='deployment';document.body.classList.add('deployment-active');document.getElementById('hud').style.visibility='hidden';panel.hidden=false;
  craft=kind==='recovery'?RecoveryVehicle.create():SortieCraft.create(THREE,kind);if(kind!=='recovery')window.HeroModels?.craft(kind,craft);craft.root.position.copy(origin).add(kind==='recovery'?new V(-28,0,26):new V(kind==='carrier'?14:0,kind==='carrier'?-.8:50,kind==='carrier'?RavenDeployment.constants.carrierZ:36));scene.add(craft.root);for(const jet of craft.jets||[])jet.visible=true;
  jetMaterial=new THREE.MeshBasicMaterial({color:0x93eaff,transparent:true,opacity:.85,depthWrite:false,blending:THREE.AdditiveBlending});
  squad=[player,...allies].map((unit,i)=>{const jets=[-1,1].map(sign=>{const m=new THREE.Mesh(new THREE.ConeGeometry(.3,2.8,6),jetMaterial);m.position.set(sign*.75,3.6,1.1);m.rotation.z=Math.PI;unit.g.add(m);return m});return{unit,destination:unit.g.position.clone().add(new V(0,0,insertionShift)),jets,delay:i*.16,style:unit.frame||unit.role||'standard'}});
  /* 2026-12-22 user: a ground (trailer) launch needs no vernier fire. The back cones were never hidden on the trailer, so they burned through the
     whole ground scene. They start hidden here; only the flight-unit take-off (poseFlightLaunch) lights them. Transport and carrier set them per frame. */
  if(kind==='recovery')for(const s of squad)for(const j of s.jets)j.visible=false;
  pose(0);document.getElementById('depSkip').focus({preventScroll:true});
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)finish(true);return true;
 }
 function duration(){return kind==='recovery'?RecoveryVehicle.duration:RavenDeployment.duration(kind)}
 function pose(dt){
  if(kind==='recovery'){poseRecovery(dt);return}
  last=RavenDeployment.sample(kind,age);const duration=RavenDeployment.duration(kind),space=kind==='carrier';
  if(space)craft.signal(last.signal);
  craft.root.position.copy(origin).add(new V(space?14:0,space?-.8:50,last.craftZ));
  for(let i=0;i<squad.length;i++){
   // 2026-11-06 user: "no Gundam mobile suit launches with its weapon thrust forward". Machines on and leaving the catapults use the battle
   // pose for an unaimed gun (weapon lowered; legion-rig applyGunCarry, fixed by Codex in fcc3ad9), not a launch-only arm pose.
   // Carrier: the lead machine rides the port catapult; the first wingman rides the starboard one 0.7 s later (2026-11-06 user: twin catapults).
   const railT=space?(i===0?age:i===1&&craft.carriage2?age-WING_DELAY:null):null,onRail=railT!==null;
   const s=squad[i],p=onRail?RavenDeployment.sample(kind,Math.max(0,railT),0):RavenDeployment.sample(kind,age,i);s.unit.g.visible=true;s.unit.g.rotation.set(space&&(p.phase==='release'||p.phase==='ready')?-.25*Math.min(1,p.speed/RavenDeployment.constants.launchSpeed):0,0,0);
   if(space&&i===1&&onRail){const R=RavenDeployment.constants,free=Math.max(0,ease((railT-R.release)/(duration-R.release)));s.unit.g.position.copy(squad[0].destination).add(new V(craft.root.userData.secondBayShift||44,0,0)).lerp(s.destination,free).add(new V(...p.offset))}
   else if(space&&i>0){const blend=ease((age-RavenDeployment.constants.release)/(duration-RavenDeployment.constants.release)),sign=i===1?-1:1;s.unit.g.position.copy(s.destination).add(new V(sign*25*(1-blend),8*(1-blend),30*(duration-age)))}
   else if(space)s.unit.g.position.copy(s.destination).add(new V(...p.offset));
   else{const delta=s.destination.clone().sub(origin);s.unit.g.position.copy(origin).add(new V(...p.offset)).addScaledVector(delta,p.spread);if(i>0)s.unit.g.position.x+=2.5*(1-p.spread);const floor=craft.deckFloor?.(p.phase==='standby'||p.phase==='exit'?p.localZ:27)||0;s.unit.g.position.y+=floor*(1-p.spread)}
   const air=space?p.phase==='release'||p.phase==='ready':p.phase==='fall'||p.phase==='brake',backing=!space&&p.phase==='exit';
   if(s.unit.transformerAce&&window.TransformerAce?.deploymentPose){ /* the Grimoire has its own runtime; the legion rig no longer poses it (2026-12-03 user: it did not bend its knees on launch and its flames pointed the wrong way) */
    window.TransformerAce.deploymentPose(s.unit,{dt:Math.min(dt,.08),space,air,brace:p.brace||0,jet:space&&i>0&&!onRail?.8:p.jet,launch:space?(onRail?(railT<=RavenDeployment.constants.release?1:1-ease((railT-RavenDeployment.constants.release)/.65)):0):0});
   }else
   legionRigModule?.updateLegionRig(s.unit,backing?.6:0,air&&p.jet>0,air,Math.min(dt,.08),{space,weapon:s.unit===player?weapon:s.unit.g.userData.selectedWeapon||0,rangedAim:space?false:undefined,deploymentCarry:space?0:p.phase==='ready'?0:1,deploymentLaunch:space?(onRail?(railT<=RavenDeployment.constants.release?1:1-ease((railT-RavenDeployment.constants.release)/.65)):0):0,deploymentBrace:p.brace,deploymentJet:space&&i>0&&!onRail?.8:p.jet,groundHeight:s.unit.g.position.y,forward:backing?-1:0});
   if(space&&onRail)plantOnCarriage(s.unit,i===0?craft.carriage:craft.carriage2,railT);
   if(!space&&p.phase==='land'&&s.lastPhase!=='land'&&!inPrelude()){sfx('land',s.unit.g.position);burst(s.unit.g.position.clone(),6,.25)}
   if(!inPrelude()){launchSound(s,p,i,space?'space':'drop',dt);s.lastPhase=p.phase}
   if(i===0&&craft?.root.userData.plumesFitted)for(const [k,jet] of (craft.jets||[]).entries()){const f=1+.07*Math.sin(age*41+k*1.7)+.04*Math.sin(age*97+k);jet.scale.y=jet.userData.plumeLength*f}
   for(const jet of s.jets){jet.rotation.set(space?Math.PI/2:0,0,space?0:Math.PI);jet.position.y=space?5:3.6;jet.position.z=space?2.5:1.1;jet.visible=!inPrelude()&&!s.unit.g.userData.skinnedLegion&&!s.unit.transformerAce&&((space&&i>0&&!onRail)||p.jet>.01);jet.scale.set(1,(space&&i>0&&!onRail?.8:p.jet)*(s.style==='bastion'?1.25:1),1)}
  }
  if(craft.ramp)craft.ramp.visible=false; // GLB's real rear ramp is already open.
  if(craft.carriage&&space){craft.carriage.position.z=last.railZ;craft.carriage.visible=age<=RavenDeployment.constants.release}
  if(craft.carriage2&&space){const t2=Math.max(0,age-WING_DELAY);craft.carriage2.position.z=RavenDeployment.sample(kind,t2,0).railZ;craft.carriage2.visible=t2<=RavenDeployment.constants.release;for(const c of craft.carriage2.children)if(/clamp/.test(c.name))c.visible=t2<RavenDeployment.constants.release-.08}
  if(craft.clamps)for(const clamp of craft.clamps)clamp.visible=age<RavenDeployment.constants.release-.08;
  const focus=player.g.position.clone().add(new V(0,5,0)),handoff=ease((age-(duration-.9))/.9);let eye,look,fov;
  if(space){
   // One continuous pull-back, in the order it happens (2026-10-31 user: make the catapult launch natural and easy to follow, like the sortie truck): the camera opens close on the
   // lock pin under the signal lights, backs off to the end of the launch corridor and watches the machine race away down the rail, cuts outside the bow just as the machine bursts
   // out toward it with the carrier behind, then swings round from the front to the rear while backing off (the carrier and the Earth fall behind) and eases into the ordinary view.
   const carriage=craft.carriage?.getWorldPosition(new V())||player.g.position,rest=origin.clone().add(new V(0,0,RavenDeployment.sample('carrier',0).offset[2]));
   // 2026-12-19 user: space launch camera in the style of a catapult sortie shot --
   // low rear three-quarter close-up while locked, a hard pull to a low side view as it races
   // down the rail, the machine bursting past a near-fixed bow camera, then the swing round
   // to behind. Camera grammar only; no reference material is used.
   const pinEye=focus.clone().add(new V(2,2,17)),pinLook=focus.clone().add(new V(0,2,0));
   const corridorEye=focus.clone().add(new V(3,5,26));
   const gameplayEye=focus.clone().add(new V(6,3,22)),gameplayLook=focus.clone().add(new V(0,0,-25));
   const cut=RavenDeployment.constants.release-.05,pull=ease(age/.8);
   if(age<cut){
    cameraShot=age<.4?'lock-pin-close':age<.9?'rear-catapult':'side-catapult';
    eye=pinEye.clone().lerp(corridorEye,pull);look=pinLook.clone().lerp(focus,pull);fov=36+7*pull;
   }else{
    const u=ease((age-cut)/(duration-.9-cut)),pass=ease((age-cut-.45)/.85);
    cameraShot=age<cut+1.3?'bow-pass':age<duration-.9?'launch-arc':'flight-follow';
    const bowEye=rest.clone().add(new V(-26,7,-120));
    const turn=2.9*(1-u)+.15*u,dist=30-6*u,high=5-1*u;
    const arcEye=focus.clone().add(new V(Math.sin(turn)*dist,high,Math.cos(turn)*dist));
    // Bow-pass path bulges out to port and above the hull (2026-12-19): a straight lerp
    // from the bow camera to the arc grazed the carrier wall for ~0.4 s after the cut.
    const ctrl=rest.clone().add(new V(-40,13,-95)),q=pass;
    // Until the machine is clear of the bow the camera stays in the corridor behind it;
    // cutting outside earlier put the hull wall between camera and machine (~0.4 s of wall).
    eye=age<cut+.45?corridorEye.clone():bowEye.multiplyScalar((1-q)*(1-q)).add(ctrl.multiplyScalar(2*(1-q)*q)).add(arcEye.multiplyScalar(q*q));
    look=focus.clone();fov=58-6*u;
   }
   const handoffMix=ease((age-(duration-.9))/.9);if(handoffMix>0){eye=eye.lerp(gameplayEye,handoffMix);look=look.lerp(gameplayLook,handoffMix);fov=fov+(57-fov)*handoffMix}
  }else{
   // Read the whole thing from outside, in the order it happens (2026-10-31 user: make the transport launch easy to follow): the craft flies in from the side, the camera
   // slips round behind its open ramp as the machine walks to the edge, then follows the drop from the side and settles into the ordinary view. The camera never goes inside the
   // hull, so no wall or floor can fill the picture. All positions are relative to the craft until the machine leaves it.
   const exit=RavenDeployment.constants.transportExit,at=craft.root.position,drop=ease((age-exit)/1.5),round=ease(age/2.2);
   const sideEye=at.clone().add(new V(-66,-12,-16)),rearEye=at.clone().add(new V(-13,-1,50)),sideLook=at.clone().add(new V(0,3,8)),rearLook=at.clone().add(new V(0,-1,27));
   const fallEye=focus.clone().add(new V(15,1.5,13)),fallLook=focus.clone().add(new V(0,0,-8));
   const gameplayEye=focus.clone().add(new V(6,3,22)),gameplayLook=focus.clone().add(new V(0,0,-25));
   eye=sideEye.lerp(rearEye,round).lerp(fallEye,drop).lerp(gameplayEye,handoff);
   look=sideLook.lerp(rearLook,round).lerp(fallLook,drop).lerp(gameplayLook,handoff);
   fov=54-7*round+8*drop+3*handoff;
  }
  camera.position.copy(eye);camera.lookAt(look);camera.fov=fov;camera.updateProjectionMatrix();
  sun.position.copy(player.g.position).add(new V(70,110,45));sun.target.position.copy(player.g.position);renderer.shadowMap.needsUpdate=true;
 }

 // Launch sound design (2026-11-17 user: 「どの動きに対してどの音が必要か」). One row per motion; Kenney CC0 sounds in sfx/.
 //  space catapult: lock = clamps bite (heavy plate + hatch) / accelerate = catapult kick (low boom) then the rail run (thrust repeated, getting louder)
 //                  / release = leaving the deck (thrust + distant boom) / ready = verniers trimming (soft thrust)
 //  transport drop: standby = rear hatch opening / exit = machine steps off the ramp (plate clunk) / fall = wind and airframe (low thrust, sparse)
 //                  / brake = verniers firing hard (dense thrust) / land = existing heavy metal impact
 //  trailer ramp:   raise = hydraulic frame lift (giant arm 2) / unclamp = clamps swing open (servo + clunk) / ramp = ramp lowers (giant arm 1) then footsteps / gather = landing thud
 //  (Muse fetched giant-arm 1/2 from 効果音ラボ, 2026-11-17)
 const LAUNCH_SOUND={
  space:{lock:{enter:[['thud',1],['reload',.8]]},accelerate:{enter:[['cannon',.9],['boost',1]],loop:['boost',.22,.55,1.1]},release:{enter:[['boost',1],['blast',.35]]},ready:{loop:['boost',.6,.25,.25]}},
  drop:{standby:{enter:[['reload',1]]},exit:{enter:[['thud',1],['foot',.8]]},fall:{loop:['boost',.5,.18,.3]},brake:{enter:[['boost',1]],loop:['boost',.15,.6,.9]}},
  trailer:{raise:{enter:[['servoGiant2',1]]},unclamp:{enter:[['servo',1],['thud',.6]]},ramp:{enter:[['servoGiant1',1],['thud',.7]],loop:['foot',.42,.7,.7]}}
 };
 function launchSound(s,p,i,kind,dt){
  const row=LAUNCH_SOUND[kind]?.[p.phase],at=s.unit.g.position,lead=i===0,g=lead?1:.5;
  if(p.phase!==s.lastPhase){s.soundAge=0;s.soundNext=0;if(row?.enter&&(lead||kind==='space'))for(const [type,gain] of row.enter)sfx(type,at,gain*g)}
  if(!row?.loop||!lead&&kind!=='space')return;
  s.soundAge=(s.soundAge||0)+dt;const [type,every,from,to]=row.loop;
  if(s.soundAge>=(s.soundNext||0)){const k=Math.min(1,s.soundAge/1.5);sfx(type,at,(from+(to-from)*k)*g);s.soundNext=s.soundAge+every}
 }
 function poseRecovery(dt){
  craft.pose(age);last=RecoveryVehicle.sample(age,0,{deckHeight:craft.deckHeight});
  for(let i=0;i<squad.length;i++){
   // RN-09 has two seats, so a third machine never rides a rack or shares Lyra's seat: it makes its own
   // vernier descent beside the trailer and walks in during the gather (2026-11-19, field report item 5:
   // the third machine had no sortie scene at all and simply stood at its post for the whole trailer scene).
   if(i>=2){poseRecoveryThird(squad[i],i,dt);continue}

   const s=squad[i],local=s.destination.clone().sub(craft.root.position),p=RecoveryVehicle.sample(age,i,{deckHeight:craft.deckHeight,destination:local.toArray()}),previous=s.unit.g.position.clone();
   if(s.unit.booster==='flight_unit'&&age>=5.3){poseFlightLaunch(s,i,dt);continue}
   s.unit.g.position.copy(craft.root.position).add(new V(...p.offset));s.unit.g.rotation.set(p.tilt,p.yaw,0);s.unit.g.visible=true;
   const speed=dt>0&&p.moving?Math.min(20,s.unit.g.position.distanceTo(previous)/dt):0;s.unit.g.userData.walkSpeed=speed;
   if(s.unit.transformerAce&&window.TransformerAce?.deploymentPose)window.TransformerAce.deploymentPose(s.unit,{dt:Math.min(dt,.08),walk:speed}); /* the Grimoire has its own runtime; the legion rig does not pose it */
   else legionRigModule?.updateLegionRig(s.unit,speed/20,false,false,Math.min(dt,.08),{weapon:s.unit===player?weapon:s.unit.g.userData.selectedWeapon||0,deploymentCarry:1,groundHeight:s.unit.g.position.y,forward:1});
   if(p.phase==='gather'&&s.lastPhase==='ramp')sfx('land',s.unit.g.position);
   if(!inPrelude()){launchSound(s,p,i,'trailer',dt);s.lastPhase=p.phase}
  }
  const base=craft.root.position,focus=player.g.position.clone().add(new V(0,4,0));let eye,look,fov;
  // One continuous pull-back instead of fixed cuts (2026-10-31 user: "start close and move away little by little"): the camera opens on the first machine's boots in the
  // clamp, then backs off, rises and circles round the vehicle as the pair stand, step down and walk out, and finally eases into the ordinary behind-the-squad view.
  // The labels only name the part of the pull-back for the state report.
  const pull=ease(age/11.8),zoom=Math.pow(pull,1.15),mid=squad.slice(0,2).reduce((p,s)=>p.add(s.unit.g.position),new V()).multiplyScalar(1/Math.max(1,Math.min(2,squad.length)));
  const lookAt=player.g.position.clone().add(new V(0,1.5,0)).lerp(mid.clone().add(new V(0,4.2,0)),ease(age/3.2)),theta=-2.26+2.52*ease(age/12.6),dist=6.5+46*zoom,rise=1.8+15*pull;
  eye=lookAt.clone().add(new V(Math.sin(theta)*dist,rise,Math.cos(theta)*dist));look=lookAt;fov=40+17*pull;
  if(player.booster==='flight_unit'&&age>5.3){const fu=ease((age-5.3)/1.2)*(1-ease((age-11.8)/2));eye.lerp(player.g.position.clone().add(new V(-16,6,20)),fu*.75);look.lerp(player.g.position.clone().add(new V(0,4,0)),fu*.85)}
  const hand=ease((age-11.8)/2);if(hand>0){eye.lerp(player.g.position.clone().add(new V(6,8,22)),hand);look.lerp(player.g.position.clone().add(new V(0,5,-25)),hand);fov=mixFov(fov,oldFov,hand)}
  cameraShot=age<.9?'support-lock-detail':age<3.9?'service-rack-rise':age<5.3?'boot-clamp-release':age<8.8?'ramp-descent':age<12.8?'squad-rendezvous':'ground-handoff';
  camera.position.copy(eye);camera.lookAt(look);camera.fov=fov;camera.updateProjectionMatrix();sun.position.copy(player.g.position).add(new V(70,110,45));sun.target.position.copy(player.g.position);renderer.shadowMap.needsUpdate=true;
 }
 // 2026-12-19 user: with the flight unit fitted the machine does not walk off the trailer.
 // It crouches on the deck, the rear nozzles fire, and it flies to its post and settles.
 function poseFlightLaunch(s,i,dt){
  const unit=s.unit,deck=craft.deckHeight,footZ=i?5:-9;
  const start=craft.root.position.clone().add(new V(0,deck,footZ));
  const crouch=ease((age-5.3)/1.0)*(age<6.3?1:1-ease((age-6.3)/.5));
  const u=ease((age-6.3)/4.4);
  unit.g.visible=true;
  unit.g.position.copy(start).lerp(s.destination,u);
  unit.g.position.y+=Math.sin(Math.PI*Math.min(1,u))*20-crouch*1.6;
  const dir=s.destination.clone().sub(start);let yaw=Math.atan2(-dir.x,-dir.z);yaw*=1-ease((age-11.5)/1.5);
  unit.g.rotation.set(-.35*Math.sin(Math.PI*Math.min(1,u))*(age>6.3?1:0)+crouch*.18,yaw,0);
  unit.g.userData.walkSpeed=0;
  const jet=age<6.3?.25*crouch:(u<1?1:0);
  legionRigModule?.updateLegionRig(unit,0,u>0&&u<1,u>0&&u<1,Math.min(dt,.08),{weapon:unit===player?weapon:unit.g.userData.selectedWeapon||0,deploymentCarry:1,deploymentBrace:crouch,deploymentJet:jet,groundHeight:unit.g.position.y,forward:1});
  for(const j of s.jets){j.rotation.set(-.5,0,Math.PI);j.position.set(j===s.jets[0]?-.75:.75,3.6,1.6);j.visible=jet>.01;j.scale.set(1.4,jet*2.2,1.4)}
  if(age>=6.3&&s.lastPhase!=='flight-launch'){sfx('boost',unit.g.position,1);burst(unit.g.position.clone(),8,.3)}
  if(u>=1&&s.lastPhase==='flight-launch'){sfx('land',unit.g.position);burst(unit.g.position.clone(),6,.25)}
  s.lastPhase=u>=1?'flight-settle':'flight-launch';
 }
 // Third and later machines (the ?squad=3 trial's CAIRN-03) have no rack on RN-09. While the seated pair are
 // raised, released and walk down their ramps, the extra machine descends under its own verniers to a clear
 // spot beside the trailer (outside the ramps' reach), touches down as the pair start down, then walks to
 // its post inside the same gather window and settles facing forward exactly at the hand-off.
 function poseRecoveryThird(s,i,dt){
  s.destination.y=mapLayout.terrain?.height(s.destination.x,s.destination.z)??s.destination.y;
  const unit=s.unit,local=s.destination.clone().sub(craft.root.position),side=local.x>=0?1:-1;
  const anchor=craft.root.position.clone().add(new V(side*(21+(i-2)*8),0,Math.max(-12,Math.min(12,local.z))+(i-2)*6));
  anchor.y=mapLayout.terrain?.height(anchor.x,anchor.z)??anchor.y;
  const down=ease((age-1)/4.4),walk=ease((age-6.2)/(RecoveryVehicle.duration-6.2)),previous=unit.g.position.clone();let phase;
  unit.g.visible=true;
  if(down<1){
   phase='descend';
   const start=anchor.clone().add(new V(side*7,30,5));
   unit.g.position.copy(start).lerp(anchor,down);unit.g.position.y=anchor.y+30*(1-down);
   unit.g.rotation.set(0,Math.atan2(-(s.destination.x-unit.g.position.x),-(s.destination.z-unit.g.position.z)),0);
   unit.g.userData.walkSpeed=0;
   legionRigModule?.updateLegionRig(unit,0,true,true,Math.min(dt,.08),{weapon:3,deploymentCarry:1,deploymentJet:.85,groundHeight:unit.g.position.y,forward:1});
  }else if(walk<=0){
   phase='settle';unit.g.position.copy(anchor);
   unit.g.rotation.set(0,Math.atan2(-(s.destination.x-anchor.x),-(s.destination.z-anchor.z)),0);
   unit.g.userData.walkSpeed=0;
   legionRigModule?.updateLegionRig(unit,0,false,false,Math.min(dt,.08),{weapon:3,deploymentCarry:1,groundHeight:anchor.y,forward:1});
  }else{
   phase='gather';unit.g.position.copy(anchor).lerp(s.destination,walk);
   const dir=s.destination.clone().sub(anchor);let yaw=Math.atan2(-dir.x,-dir.z);yaw*=1-ease((age-13)/.8);
   unit.g.rotation.set(0,yaw,0);
   const speed=dt>0&&walk<1?Math.min(20,unit.g.position.distanceTo(previous)/dt):0;unit.g.userData.walkSpeed=speed;
   legionRigModule?.updateLegionRig(unit,speed/20,false,false,Math.min(dt,.08),{weapon:3,deploymentCarry:1,groundHeight:unit.g.position.y,forward:1});
  }
  if(phase==='settle'&&s.lastPhase==='descend'){sfx('land',unit.g.position);burst(unit.g.position.clone(),6,.25)}
  s.lastPhase=phase;
 }
 function mixFov(a,b,t){return a+(b-a)*t}
 function ease(n){n=Math.max(0,Math.min(1,n));return n*n*(3-2*n)}
 // The trailer carries the machine lying down and its rack stands it up by about 3.85 s, so there the sequence starts when it stands; on the catapult and in the transport it stands at 0.
 function preludeAt(){return kind==='recovery'?3.85:0}
 function inPrelude(){return prelude&&pre<PRELUDE&&age>=preludeAt()-1e-6}
 function endPrelude(){const h=panel.querySelector('#depHud');if(h)h.dataset.stage='';if(sensor){sensor.removeFromParent();sensor.material.map?.dispose();sensor.material.dispose();sensor=null}}
 // The head sensor flare: a violet-white glow with a horizontal streak, bright at the cut to the face and fading over about a second.
 function sensorSprite(){if(sensor)return sensor;const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');let r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.18,'rgba(190,170,255,.85)');r.addColorStop(1,'rgba(120,90,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);
  r=g.createLinearGradient(0,0,128,0);r.addColorStop(0,'rgba(180,170,255,0)');r.addColorStop(.5,'rgba(255,255,255,.9)');r.addColorStop(1,'rgba(180,170,255,0)');g.fillStyle=r;g.fillRect(0,60,128,8);
  sensor=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending}));sensor.renderOrder=999;scene.add(sensor);return sensor}
 const preRay=new THREE.Raycaster(),headTmp=new THREE.Vector3(),eyeTmp=new THREE.Vector3(),lookTmp=new THREE.Vector3();
 // C1 is meant to be wide: in the cargo bay or the catapult corridor the default three-quarter spot often sits behind a wall, the wall clamp then pulls the
 // camera in and the wall fills an edge of the frame. Pick once per sortie the yaw around the machine whose line of sight is clearest (front half only).
 function wideScore(look,eye,H){if(!craft)return {clear:1,near:0};const dir=eye.clone().sub(look),dist=dir.length();dir.divideScalar(dist);preRay.set(look,dir);preRay.far=dist;
  const hit=preRay.intersectObject(craft.root,true)[0],clear=hit?Math.max(0,hit.distance-.6)/dist:1,cam=hit?look.clone().addScaledVector(dir,Math.max(.3*dist,hit.distance-.6)):eye;
  // how much of a 64-degree, 844x390-shaped view is a hull surface closer than 0.8 H (a wall filling an edge)
  const fwd=look.clone().sub(cam).normalize(),right=new V().crossVectors(fwd,new V(0,1,0)).normalize(),up=new V().crossVectors(right,fwd);let near=0,n=0;
  for(let ix=-4;ix<=4;ix++)for(let iy=-1;iy<=1;iy++){const r=fwd.clone().addScaledVector(right,Math.tan(.56*2.16)*ix/4).addScaledVector(up,Math.tan(.56)*iy).normalize();preRay.set(cam,r);preRay.far=.8*H;n++;if(preRay.intersectObject(craft.root,true).length)near++}
  return {clear,near:near/n}}
 // C1 is meant to be wide: in the cargo bay or the catapult corridor the default three-quarter spot often sits behind a wall (the wall clamp then pulls the
 // camera in) or next to one (it fills an edge of the frame). Pick once per sortie the yaw around the machine, in the front half, with a clear line of
 // sight and the least near wall in view.
 function wideAngle(L,side){if(wideYaw!=null)return wideYaw;const H=Math.max(6,Math.min(12,standH)),look=L(0,.5,0,new V()),r=3.71,y=.75,base=side*Math.atan2(1.7,3.3);let best=base,bestCost=1e9,baseScore=null,bestScore=null;
  for(const d of [0,-.25,.25,-.5,.5,-.8,.8,-1.1,1.1]){const a=base+d,sc=wideScore(look,L(Math.sin(a)*r,y,-Math.cos(a)*r,new V()),H),cost=(1-sc.clear)*2+sc.near+Math.abs(d)*.05;
   if(d===0)baseScore=sc;if(cost<bestCost-1e-6){bestCost=cost;best=a;bestScore=sc}}
  wideYaw=best;wideInfo={yaw:+best.toFixed(2),base:+base.toFixed(2),clear:+bestScore.clear.toFixed(2),near:+bestScore.near.toFixed(2),baseClear:+baseScore.clear.toFixed(2),baseNear:+baseScore.near.toFixed(2)};return wideYaw}
 function preludeCamera(t){
  const g=player.g;g.updateMatrixWorld(true);const head=g.userData.depHead||(g.userData.depHead=g.getObjectByName('Head')||null);
  const H=Math.max(6,Math.min(12,standH)),L=(x,y,z,o)=>(o||eyeTmp).copy(g.localToWorld(new V(x*H,y*H,z*H)));
  const mix=(a,b,u)=>a+(b-a)*u;let e,l,fov;
  const boneAt=(n,d)=>{const o=g.getObjectByName(n);if(!o)return d;const v=g.worldToLocal(o.getWorldPosition(new V())).divideScalar(H);return[v.x,v.y,v.z]};
  // Keep the near shots on the side away from the closest wingman (the cargo bay holds two machines side by side; the nearer one filled the frame).
  let side=1,near=1e9;for(const s of squad.slice(1)){const lp=g.worldToLocal(s.unit.g.position.clone());const d=Math.hypot(lp.x,lp.z);if(d<near){near=d;side=lp.x>0?-1:1}}if(near>3*H)side=1;
  if(shortCut)t=5.1+t*(PRELUDE_FULL-5.1)/PRELUDE_SHORT; /* second sortie on: READY and the eye only */
  // C1 hangar wide (far, high, wide lens) -> C2 armour extreme close (long lens, quick slide) -> C3 cockpit HUD (from the head, looking out)
  // -> C4 black beat -> C5 READY (low front silhouette) -> C6 the eye (extreme close, the sensor flare). Hard cuts between them.
  if(t<1.8){const u=ease(t/1.8),r=mix(3.71,3.33,u),a=wideAngle(L,side);e=[Math.sin(a)*r,mix(.75,.68,u),-Math.cos(a)*r];l=[0,.5,0];fov=64;cameraShot='v2-hangar-wide'}
  else if(t<2.9){const u=ease((t-1.8)/1.1),b=boneAt(side>0?'RightArm':'LeftArm',[side*.17,.97,-.10]);e=[b[0]+side*mix(.27,.20,u),b[1]+.10,b[2]+mix(-.40,-.36,u)];l=[b[0]-side*.06,b[1]-.02,b[2]];fov=34;cameraShot='v2-armor-extreme'} /* shoulder block at a range where its edges, seams and paint lines read (yasu: the extreme close looked like melted caramel) */
  else if(t<4.6){const u=ease((t-2.9)/1.7);e=[0,.96,mix(-.24,-.30,u)];l=[0,mix(.93,.88,u),-3];fov=74;cameraShot='v2-cockpit-hud'} /* just in front of the visor, looking out the way the pilot does */
  else if(t<5.1){e=[0,.12,-1.4];l=[0,.7,0];fov=40;cameraShot='v2-black'}
  else if(t<6.3){const u=ease((t-5.1)/1.2);e=[side*.10,mix(.10,.13,u),mix(-1.45,-1.25,u)];l=[0,.72,0];fov=mix(42,38,u);cameraShot='v2-ready'}
  else{const u=ease((t-6.3)/1.3),b=boneAt('Head',[0,1,-.15]);e=[b[0]+side*mix(.10,.08,u),b[1]+mix(-.04,-.06,u),b[2]+mix(-.58,-.50,u)];l=[b[0],b[1]+.055,b[2]-.05];fov=mix(34,28,u);cameraShot='v2-eye'} /* the whole head with both eyes in frame, pushing in */
  L(...e);L(...l,lookTmp);
  if(head&&cameraShot==='v2-cockpit-hud'){const hp=head.getWorldPosition(headTmp),base=L(0,1.0,0,new V());const off=hp.clone().sub(base);eyeTmp.add(off);lookTmp.add(off)} /* follow the real head, not the standing estimate */
  // never through a wall: the ray from the look point to the eye stops short of the first hull surface (the transport's bay is only a few metres long)
  if(craft){const dir=eyeTmp.clone().sub(lookTmp),dist=dir.length();if(dist>.01){dir.divideScalar(dist);preRay.set(lookTmp,dir);preRay.far=dist;const hit=preRay.intersectObject(craft.root,true)[0];if(hit)eyeTmp.copy(lookTmp).addScaledVector(dir,Math.max(.3*dist,hit.distance-.6))}}
  // never below the deck the machine stands on (the catapult carriage stands about 0.8 m proud of the machine's origin)
  const floorY=kind==='carrier'&&craft?.carriage?craft.carriage.localToWorld(new V(0,.8,0)).y:g.position.y;eyeTmp.y=Math.max(eyeTmp.y,floorY+1.4);camera.position.copy(eyeTmp);camera.lookAt(lookTmp);camera.fov=fov;camera.updateProjectionMatrix();
  const flare=t>=6.3&&t<7.6?Math.pow(1-(t-6.3)/1.3,1.2):t>=5.1&&t<6.3?.3:0,sp=sensorSprite();
  if(head)head.getWorldPosition(sp.position);else sp.position.copy(g.position).y+=H;sp.position.addScaledVector(new V(0,0,-1).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion())),.25*H);
  sp.visible=flare>.01&&t>=5.1;sp.material.opacity=Math.min(.9,flare);const k=H*(.03+.09*flare);sp.scale.set(k*3,k,1);
  const hud=panel.querySelector('#depHud'),stage=t>=2.9&&t<4.6?'check':t>=5.1&&t<5.3?'flash':t>=5.3&&t<6.3?'ready':'';if(hud.dataset.stage!==stage){hud.dataset.stage=stage;if(stage==='ready'){hud.querySelector('.dh-word').textContent='READY';hud.querySelector('.dh-name').textContent=document.getElementById('playerFrameName')?.textContent||'';sfx('reload',g.position,.8)}else if(stage==='check')hud.querySelector('.dh-word').textContent='';}
  if(stage==='check'&&t>3.9)hud.querySelector('.dh-word').textContent='COMPLETE';
  fx(t>=4.6&&t<5.1?'#000':null,1); /* C4: the black beat, silent */
  const beat=(at,f)=>{const k='b'+at;if(t>=at&&!sp.userData[k]){sp.userData[k]=true;f()}};
  beat(1.8,()=>sfx('servo',g.position,.9));beat(2.9,()=>sfx('reload',g.position,.5));beat(5.1,()=>sfx('thud',g.position,.9));beat(6.3,()=>sfx('boost',g.position,.4));
 }
 // Full-screen black (the beat) or white (the flash out into the light) over the picture; null clears it.
 function fx(color,opacity=1){if(!fxEl){fxEl=document.createElement('div');fxEl.id='depFx';fxEl.style.cssText='position:absolute;inset:0;pointer-events:none;opacity:0';const skip=document.getElementById('depSkip');panel.insertBefore(fxEl,skip||null)}
  if(!color||opacity<=0){fxEl.style.opacity='0';return}fxEl.style.background=color;fxEl.style.opacity=String(Math.min(1,opacity))}
 // C7-C10 after the start-up cuts, the same skeleton for every kind: a low camera the machine sweeps past, the dash alongside it, a white flash
 // out into the open, then the wide exterior that holds through the landing (MISSION START). The last 0.9 s stays the kind's own hand-off to play.
 function director(dt){if(age>duration()-.9)return;const g=player.g,p=g.position.clone(),H=Math.max(6,Math.min(12,standH)),mix=(x,y,u)=>x+(y-x)*u;
  if(prevP&&dt>0){const v=p.clone().sub(prevP);v.y=0;if(v.lengthSq()>(4*dt)*(4*dt)){v.normalize();fwdS=fwdS?fwdS.lerp(v,.25).normalize():v}}prevP=p.clone();
  const face=new V(0,0,-1).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()));face.y=0;if(face.lengthSq()<1e-6)face.set(0,0,-1);face.normalize();
  const fwd=(fwdS||face).clone(),side=new V().crossVectors(fwd,new V(0,1,0)).normalize(),a=launchT,T=duration()-preludeAt();let eye,look,fov;
  {let near=1e9,sx=0;for(const q of squad.slice(1)){const d=q.unit.g.position.clone().sub(p);const dd=d.length();if(dd<near){near=dd;sx=d.dot(side)}}if(near<30&&sx>0)side.negate()} /* keep the low and side cameras on the side away from the nearest wingman */
  if(a<1.4){const u=ease(a/1.4);eye=p.clone().addScaledVector(fwd,mix(8,-4,u)).addScaledVector(side,3.2);eye.y+=1.2;look=p.clone();look.y+=H*.6;fov=76;cameraShot='v2-low-graze'}
  else if(a<3.2){const u=(a-1.4)/1.8;eye=p.clone().addScaledVector(side,4.2).addScaledVector(fwd,-3.2);eye.y+=H*.5+Math.sin(a*53)*.06;look=p.clone().addScaledVector(fwd,3.5);look.y+=H*.5;fov=80-8*u;cameraShot='v2-corridor-dash'}
  else{const u=ease((a-3.2)/Math.max(1,T-4.1));eye=p.clone().addScaledVector(fwd,mix(15,21,u)).addScaledVector(side,-mix(7,9,u));eye.y+=mix(1.6,3.2,u);look=p.clone();look.y+=H*.5;fov=mix(46,52,u);cameraShot='v2-exterior';
   if(flashAt<0){flashAt=a;sfx('boost',p,.6)}}
  fx(a>=3.2&&a<3.65?'#fff':null,1-(a-3.2)/.45);
  if(craft&&a<3.2){const dir=eye.clone().sub(look),dist=dir.length();if(dist>.01){dir.divideScalar(dist);preRay.set(look,dir);preRay.far=dist;const hit=preRay.intersectObject(craft.root,true)[0];if(hit)eye.copy(look).addScaledVector(dir,Math.max(.3*dist,hit.distance-.6))}}
  if(kind!=='carrier'){const gy=mapLayout.terrain?.height?.(eye.x,eye.z)??0;eye.y=Math.max(eye.y,gy+.5)}
  camera.position.copy(eye);camera.lookAt(look);camera.fov=fov;camera.updateProjectionMatrix()}
 function tick(dt){if(!running||document.hidden||paused)return;if(resume){dt=0;resume=false}
  if(prelude&&pre<=0&&age<preludeAt()){const at=preludeAt(),d=Math.max(0,Math.min(Number.isFinite(dt)?dt:0,.08));if(age+d>=at)dt=Math.max(0,at-age)}
  if(inPrelude()){const d=Math.max(0,Math.min(Number.isFinite(dt)?dt:0,.08));pre=Math.min(PRELUDE,pre+d);total+=d;age=preludeAt();pose(d);if(pre<PRELUDE)preludeCamera(pre);else{endPrelude();pose(0)}return}
  if(caption){const cap=panel.querySelector('#depCaption'),show=shortCut?total>SHORT_TOTAL-1.8:age>duration()-2.6&&age<duration();if(cap.hidden===show)cap.hidden=!show}
  const real=Math.max(0,Math.min(Number.isFinite(dt)?dt:0,.08)),launching=prelude&&age>=preludeAt()-1e-6,step=real*(shortCut&&launching?1.7:1);total+=real;
  age=Math.min(duration(),age+step);if(age>=duration()-1e-7)age=duration();pose(step);if(launching&&caption){launchT+=step;director(step)}
  if(shortCut&&total>=SHORT_TOTAL){finish(true,!!arrivalStage&&!arrivalSeen(arrivalStage));return} /* 2026-12-22 Dora: the short sortie still plays a stage's arrival talk and place caption the first time (the skip button still skips them) */if(age>=duration())finish(false)}
 function reset(){if(!running)return;for(const s of squad){s.unit.g.position.copy(s.destination);s.unit.g.visible=true;s.unit.g.rotation.set(0,0,0);legionRigModule?.updateLegionRig(s.unit,0,false,kind==='carrier',0,{weapon:s.unit===player?weapon:0,groundHeight:s.destination.y});}clean();camera.fov=oldFov;camera.updateProjectionMatrix();clearCombatInput()}
 document.getElementById('depSkip').onclick=()=>finish(true);
 document.addEventListener('keydown',e=>{if(!running)return;e.preventDefault();e.stopImmediatePropagation();if(!e.repeat&&['Escape','Enter','Space'].includes(e.code))finish(true)},true);
 document.addEventListener('visibilitychange',()=>{if(running){resume=true;clearCombatInput()}});
 window.Deployment={begin,tick,skip:()=>finish(true),reset,active:()=>running,state:()=>({active:running,kind,age,prelude:inPrelude(),preludeAge:pre,wide:wideInfo,phase:last?.phase||'idle',cameraShot,craft:!!craft,position:player?.g.position.toArray(),craftPosition:craft?.root.position.toArray(),railZ:last?.railZ,speed:last?.speed,deckFloor:craft?.deckFloor?.(27),duration:duration()})};
})();
