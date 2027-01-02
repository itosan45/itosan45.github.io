const KICK_PUSH=.8,KICK_BRAKE=.3,KICK_FADE=6;
// Player: flight, motion tracking, quick boost, joystick and mobile pad, control hand-off and mode.
// Moved verbatim from index.html's inline script (refactor stage 3, 2026-11-30). Classic script loaded just
// before it, so these stay global functions and read the inline script's top-level state at call time.
function landDipNow(){const d=.32+.36*landDipK,u=(time-landDipAt)/d;if(u<0||u>=1)return 0;const sink=u<.2?Math.sin(u/.2*Math.PI/2):1-((x=>x*x*(3-2*x))((u-.2)/.8));return sink*landDipK*1.1}
function trackPlayerMotion(dt){if(!player||dt<=0)return 0;const p=player.g.position;const wakeDx=lastPlayerPos?p.x-lastPlayerPos.x:0,wakeDz=lastPlayerPos?p.z-lastPlayerPos.z:0;if(lastPlayerPos){const v=Math.hypot(p.x-lastPlayerPos.x,p.z-lastPlayerPos.z)/dt;const before=playerSpeedH;playerSpeedH+=(Math.min(v,140)-playerSpeedH)*(1-Math.exp(-dt*12));const dv=playerSpeedH-before;boostKick=Math.max(-2.4,Math.min(5.4,boostKick+dv*(dv>0?KICK_PUSH:KICK_BRAKE)))}lastPlayerPos=(lastPlayerPos||new V()).copy(p);
 if(!isSpace()&&flightGrounded){if(playerSpeedH>34)playerFastUntil=time+.3;else if(playerSpeedH<14&&time<playerFastUntil){playerFastUntil=-9;skidUntil=time+.32;skidNext=0}}
 // A dust wake streams behind a machine at dash speed (2026-12-10 user: more sense of speed): the dust follows the travel direction, bigger the faster it goes.
 if(!isSpace()&&flightGrounded&&playerSpeedH>34&&window.Blasts?.wake&&time>=wakeNext){const m=Math.hypot(wakeDx,wakeDz);if(m>.001){wakeNext=time+.07;Blasts.wake(p.clone().setY(flightGroundHeight),{x:-wakeDx/m,z:-wakeDz/m},.5+Math.min(.5,(playerSpeedH-34)/50))}}
 if(!isSpace()&&flightGrounded&&(time<skidUntil||player.g.userData.boostCoast?.remaining>0&&playerSpeedH<30)&&window.Blasts?.skidDust&&time>=skidNext){skidNext=time+.08;const f=new V(0,0,-1).applyAxisAngle(new V(0,1,0),player.g.rotation.y);Blasts.skidDust(p.clone().setY(flightGroundHeight),{x:f.x,z:f.z},.7)}
 // 2026-12-17 (same-genre PV comparison, "ため→解放"): the brace before a quick boost tightens the view by 3 degrees, then the burst
 // opens it fast (up to +6 on top of the speed widening) and it settles over the dash. Rising is quick so the punch lands with the burst.
 const want=scopeActive||isSpace()?0:QuickBoost.preparing(quickBoostState)?-3:THREE.MathUtils.clamp((playerSpeedH-20)/25,0,1)*4+QuickBoost.intensity(quickBoostState)*6;boostFov+=(want-boostFov)*(1-Math.exp(-dt*(want>boostFov?18:7)));
 // Punch and settle (2026-12-10 user: more contrast, more exhilaration): the speed gained in a frame pushes the view angle out for an instant and the speed lost pulls it in; both fade in about a third of a second, so a dash starts with a push and a stop ends with a tightening.
 boostKick*=Math.exp(-dt*KICK_FADE);if(scopeActive||isSpace())boostKick=0;return boostFov+boostKick}
function updatePlayerFlight(dt,boosting,previous){if(meleeStunned(player))jumpRequest=false;if(!isSpace()&&typeof PlayerTransformer!=="undefined"&&PlayerTransformer.flightForm(player)){const h=PlayerTransformer.hold(dt,altitude);altitude=h.altitude;verticalSpeed=0;flightGrounded=false;flightGroundHeight=h.floor;jumpRequest=false;return {grounded:false,landed:false,groundHeight:h.floor}}if(isSpace()){altitude=player.g.position.y;flightGrounded=false;flightGroundHeight=-100;jumpRequest=false;return {grounded:false,landed:false}}
 const terrain=previous&&mapLayout.terrain;if(terrain){const ground=GrendelFrame.followGround({frame:player.frame,space:false,grounded:flightGrounded,jump:jumpRequest,hit:!!player.hitReact,melee:!!player.melee,altitude,oldTerrain:terrain.height(previous.x,previous.z),nextTerrain:terrain.height(player.g.position.x,player.g.position.z),distance:Math.hypot(player.g.position.x-previous.x,player.g.position.z-previous.z)});if(ground!==null){altitude=ground;verticalSpeed=0}}
 const jumpPowered=boost>15&&boostHot<=0,jumped=jumpRequest&&altitude<=flightGroundHeight+.08&&verticalSpeed<=0&&!resupply;
 const fallSpeed=-verticalSpeed,next=RavenFlight.step({altitude,velocity:verticalSpeed,fuel:boost},{x:player.g.position.x,z:player.g.position.z,jump:jumpRequest,boost:boosting,flightUnit:player.booster==='flight_unit'&&!isSpace(),fuelScale:player.booster==='high_mobility_vernier'?.8:1,hot:boostHot>0,repair:!!resupply},dt,worldColliders);
 altitude=next.altitude;verticalSpeed=next.velocity;boost=next.fuel;flightGrounded=next.grounded;flightGroundHeight=next.groundHeight;jumpRequest=false;
 if(jumped)sfx(jumpPowered?'boost':'foot');if(next.landed){const L=window.StepImpact?StepImpact.land(fallSpeed,StepImpact.weight(player)):{k:THREE.MathUtils.clamp((fallSpeed-12)/40,.3,1),shake:0},k=L.k;player.landImpact=Math.min(1,k);landDipAt=time;landDipK=k;shake=Math.max(shake,L.shake||.25+.45*k);sfx('land');const at=player.g.position.clone().setY(altitude);if(window.Blasts?.landDust)Blasts.landDust(at,k);else burst(at,8,.3)}
 // flight-pack downwash (2026-11-21): close over the ground the big lift fans kick up a ring of dust under the machine
 if(player.booster==='flight_unit'&&!isSpace()&&!next.grounded&&window.Blasts?.dust){const h=altitude-(next.groundHeight||0);player.washT=(player.washT||0)-dt;if(h<16&&player.washT<=0){player.washT=coarseDeviceGlobal?.32:.18;const a=Math.random()*6.28,r=3+Math.random()*4;Blasts.dust(new THREE.Vector3(player.g.position.x+Math.cos(a)*r,(next.groundHeight||0)+.3,player.g.position.z+Math.sin(a)*r),.9*(1-h/16)+.3)}}
 return next;
}
function updateSystems(dt,moving,hover){if(!magazines)resetMagazines();for(let m of magazines)if(m.remaining>0){m.remaining=Math.max(0,m.remaining-dt);if(m.remaining===0){m.n=m.max;sfx('reloadComplete')}}weaponPose=Math.max(0,weaponPose-dt);meleeTimer=player.melee?Math.max(0,(1-player.melee.elapsed/player.melee.duration)*.58):0;recoilKick*=Math.exp(-dt*10);boostHot=Math.max(0,boostHot-dt);if(boost<=1&&hover&&boostHot===0){boostHot=3.5;boost=0;radio('SYSTEM / OVERHEAT','スラスター過熱。冷却完了までホバーを停止。')}if(boostHot>0){$('boostlabel').textContent='COOL '+boostHot.toFixed(1)+'s';$('boostbar').style.background='#ed8c66'}else $('boostbar').style.background='#e7b982';const beat=Math.floor(time*10/Math.PI);if(moving>.25&&!hover&&flightGrounded&&!resupply&&beat!==stepBeat){;stepBeat=beat}updateSampleEngine(hover||QuickBoost.speed(quickBoostState)>0);updateMagazineHud()}
function takeControl(){if(titleActive)dismissTitle(true);endDemoBattle();if(auto&&player?.frame==='lynx'&&scopeActive){scopeActive=false;scopeTime=0;updateScopeButton()}if(auto){auto=false;manualYaw=player.g.rotation.y;updateMode()}}
function updateMode(){$('mode').textContent=auto?'● AUTOPILOT / DEMO':'● MANUAL / COMBAT';$('auto').textContent=auto?'手動操作へ':'デモ再開'}
function updateRollerDust(e,dt){e.m.position.addScaledVector(e.v,dt);const floor=RavenFlight.supportAt(e.m.position.x,e.m.position.z,e.supportHeight??flightGroundHeight,worldColliders);e.m.position.y=Math.max(floor+.1,e.m.position.y);e.m.scale.setScalar(1+(1-e.life/e.max)*2.5);e.m.material.opacity=.36*Math.max(0,e.life/e.max)}
function clearCombatInput(){window.clearBoostTouch?.();if(player?.g)player.g.userData.groundRoller=false;stopAudioEvent('rollerMotorStart');mobileWeaponPad?.clear();window.SpaceRuntime?.clearInput?.();window.PlayerTransformer?.setDown?.(false);for(const key in keys)keys[key]=false;fireHeld=boostHeld=jumpHeld=false;stick={x:0,y:0};drag=null;joyPointer=null;$('nub').style.transform=''}
function hold(id,set){let owner=null;$(id).onpointerdown=e=>{e.preventDefault();if(paused||over||owner!==null)return;takeControl();owner=e.pointerId;$(id).setPointerCapture(e.pointerId);set(true)};for(const event of ['pointerup','pointercancel','lostpointercapture'])$(id).addEventListener(event,e=>{if(owner===e.pointerId){owner=null;set(false)}})}
function startQuickBoost(){
 if(paused||over||titleActive||auto||resupply||meleeStunned(player)||player.melee||boostHot>0)return false;
 const x=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+stick.x;
 const back=(keys.KeyS||keys.ArrowDown?1:0)+Math.max(0,stick.y);
 const groundBrace=flightGrounded&&!isSpace()&&!player.melee&&!window.PlayerTransformer?.flightForm(player);
 // Backward dodge (2026-12-30 trial): back input + evade hops straight back
 // to cut melee range. Burst 0.30s is the melee-evading window (homing cut,
 // existing meleeEvading), brace 0.07s has no evasion, landing recovery
 // 0.21s blocks starting a cut; cooldown 0.78s / cost 18 shared with side
 // evade, so it cannot be chained to run away forever.
 const backward=back>.45&&back>Math.abs(x);
 const d=backward?new V(0,0,1).applyAxisAngle(new V(0,1,0),manualYaw)
   :new V(x<-.1?-1:1,0,0).applyAxisAngle(new V(0,1,0),manualYaw);
 const result=QuickBoost.start(quickBoostState,boost,d,{hot:boostHot>0,repair:!!resupply,groundBrace,frame:player.frame});
 if(!result.started)return false;
 // Melee dodge uses simulation time, independent of brace and burst duration.
 result.state.meleeEvadeUntil=time+.35;
 quickBoostState=result.state;boost=result.fuel;quickBoostCount++;if(backward)player.g.userData.backDodgeUntil=time+(groundBrace?.58:.30);
 if(!groundBrace){shake=Math.max(shake,.12);sfx('boost',player.g.position)}
 return true;
}
function joystick(e){if(paused||joyPointer!==e.pointerId)return;const r=$('stick').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,l=Math.max(1,Math.hypot(x,y)/35);stick={x:x/l/35,y:y/l/35};$('nub').style.transform=`translate(${x/l}px,${y/l}px)`}
function meleeDodgeLocked(){return quickBoostState.remaining>0||time<(player?.g?.userData?.backDodgeUntil||0)}
function mobilePadState(){
 const swapping=!!legionRigModule?.weaponSwapState(player).active;
 const states=weapons.map((w,i)=>{
  const equipped=!!player&&hasWeapon(player,i),lost=!equipped||weaponLost(player,i),m=magazines?.[i],melee=isMelee(i),reloading=!!m&&m.remaining>0;
  const secondary=i===6||i===7,remaining=secondary?Math.max(0,(player?.secondaryReadyAt||0)-time):i===weapon?Math.max(0,cool):0;
  const busy=!!player?.melee||!!player?.fx||swapping||remaining>0||(melee&&(meleeDodgeLocked()||meleeFormBlocked(player)));
  const usable=!lost&&!resupply&&!reloading&&!busy&&(!melee||boost>=8&&boostHot<=0);
  const fraction=lost?0:reloading?1-m.remaining/m.duration:melee?(usable?1:player?.melee?player.melee.elapsed/player.melee.duration:0):(m?.max?m.n/m.max:0);
  const text=lost?'損壊':reloading?'装填 '+m.remaining.toFixed(1)+'s':melee?(boost<8||boostHot>0?'出力不足':busy?'待機':'READY'):m?m.n+'/'+m.max:'';
  return{name:i===4?weapons[4].name:undefined,icon:i===4?(player?.meleeSkin==='beam_spear'?'beam_spear':['pile_bunker','long_axe','machete'].includes(player?.meleeVariant)?player.meleeVariant:undefined):undefined,equipped,lost,usable,acceptsInput:!lost&&!resupply&&!reloading&&(!melee||boost>=8&&boostHot<=0&&!meleeDodgeLocked()&&!meleeFormBlocked(player)),reloading,fraction,text};
 });
 return{weapons:states,weapon,time,space:isSpace(),groundFlight:!isSpace()&&!!window.PlayerTransformer?.flightForm?.(player),canReload:!!(player&&!isMelee(weapon)&&!resupply&&!weaponLost(player,weapon)&&magazines?.[weapon]?.remaining===0&&magazines[weapon].n<magazines[weapon].max)};
}
function installMobileWeaponPad(){
 if(!matchMedia('(pointer:coarse)').matches&&!new URLSearchParams(location.search).has('touchUI'))return;
 document.body.classList.add('mobile-weapon-ui');
 const blocked=()=>!player||paused||over||titleActive||!!resupply||window.Deployment?.active()||window.MissionClear?.active()||window.Intermission?.isOpen();
 const input=MobileWeaponPad.createInput({
  canStart:i=>!blocked()&&!weaponLost(player,i)&&!(magazines?.[i]?.remaining>0)&&(!isMelee(i)||boost>=8&&boostHot<=0&&!meleeDodgeLocked()&&!meleeFormBlocked(player)),
  isSecondary:i=>isSecondaryWeapon(i),onHeld:value=>fireHeld=value,
  attempt:i=>{
   if(blocked()||weaponLost(player,i))return'blocked';
   if(isMelee(i)&&(meleeDodgeLocked()||meleeFormBlocked(player)))return'blocked'; // flight form: this press can never start, drop it instead of retrying it every frame (#58)
   if(isSecondaryWeapon(i))return fireSecondary(i)?'fired':'wait';
   if(player.melee||player.fx)return'wait';
   // The sniper's beam rifle charges while the button is held (the battle loop builds and releases the charge).
   if(i===2&&(player.frame==='lynx'||player.playerTransformer)&&window.ChargeBeam){if(weapon!==2&&!select(2))return'wait';if(fireHeld)return'wait';if(beamReleased){beamReleased=false;return'fired'}if(cool<=0&&!beamHeld){shoot(player,target,2);cool=weapons[2].rate;return'fired'}return'wait'}
   if(weapon!==i&&!select(i))return'wait';
   if(legionRigModule?.weaponSwapState(player).active||cool>0||magazines?.[i]?.remaining>0)return'wait';
   const ammo=magazines?.[i]?.n,before=player.melee;shoot(player,target,i);
   if(isMelee(i)?!!player.melee&&player.melee!==before:magazines?.[i]?.n!==ammo){cool=weapons[i].rate;return'fired'}
   return'wait';
  }
 });
 mobileWeaponPad=MobileWeaponPad.createView({document,parent:$('touch'),input,read:mobilePadState,onPress:(pointer,id)=>{if(blocked())return false;takeControl();return input.press(pointer,id,time)}});
}
