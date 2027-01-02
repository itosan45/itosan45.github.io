/* Space-only integration helpers keep zero-gravity AI and resupply out of ground physics. */
(function(){
 'use strict';let descendHeld=false,descendPointer=null;const groundHint=document.getElementById('hint').textContent;

 const altitudeReadout=document.createElement('span');altitudeReadout.id='spaceAltitude';altitudeReadout.hidden=true;altitudeReadout.style.cssText='position:absolute;right:4%;top:18%;font:12px monospace;color:#c5eee1';document.getElementById('hud').appendChild(altitudeReadout);
 const down=document.createElement('button');down.id='descendTouch';down.className='action';down.textContent='下降';down.setAttribute('aria-label','宇宙で下降 長押し');down.style.cssText='right:34%;bottom:28%;width:54px;height:54px;display:none';document.getElementById('touch').appendChild(down);
 down.onpointerdown=e=>{e.preventDefault();if(paused||over||titleActive||window.Deployment?.active()||window.Intermission?.isOpen()||descendPointer!==null)return;takeControl();descendPointer=e.pointerId;down.setPointerCapture(e.pointerId);descendHeld=true};for(const event of ['pointerup','pointercancel','lostpointercapture'])down.addEventListener(event,e=>{if(descendPointer===e.pointerId){descendPointer=null;descendHeld=false}});window.addEventListener('blur',()=>{descendHeld=false;descendPointer=null});
 function controls(){const space=isSpace();$('supplyMarker').classList.toggle('spaceSupplyGuide',space);$('supplyNotice').classList.toggle('spaceSupplyNotice',space);$('supplyMarker').hidden=space;$('supplyNotice').hidden=space;down.style.display=space?'':'none';document.getElementById('jumpTouch').setAttribute('aria-label',space?'上昇 長押し':'ジャンプ');document.getElementById('jumpTouch').textContent=space?'上昇':'JUMP';if(space)document.getElementById('hint').textContent='WASD 移動 · J 上昇 · K 下降 · SHIFT 加速 · SPACE 射撃 · TAB ロック切替 · C 小隊指示';else document.getElementById('hint').textContent=groundHint}
 function playerStep(direction,dt,boosting,previous,vertical=null){const d=direction.clone();d.y=vertical??(keys.KeyJ||jumpHeld?1:0)-(keys.KeyK||descendHeld?1:0);const next=RavenSpace.step({position:previous.toArray(),velocity:spaceVelocity,fuel:boost},{direction:d.toArray(),boost:boosting,moveScale:typeof campaignMobility==='number'?campaignMobility:1,boostScale:(typeof campaignMobility==='number'?campaignMobility:1)*(player.booster==='high_mobility_vernier'?1.25:1),fuelScale:player.booster==='high_mobility_vernier'?.8:1,repair:!!resupply,limits:mapLayout.bounds?[mapLayout.bounds.x,mapLayout.bounds.y,mapLayout.bounds.z]:undefined},dt);player.g.position.fromArray(RavenSpace.resolve(next.position,previous.toArray(),worldColliders,2.8));spaceVelocity=next.velocity;boost=next.fuel;altitude=player.g.position.y;verticalSpeed=spaceVelocity[1];flightGrounded=false;flightGroundHeight=-100;jumpRequest=false}
 function mobility(u,moving,dt){const before=u.g.position.clone(),axis=u.enemy?u.anchor.y:(u.repairDest?.y??u.tacticalTargetHeight??player.g.position.y+(u.role==='support'?16:-10));let targetY=axis;
  if(u.enemy&&u.alert){targetY=u.ai==='flanker'?(u.aimTarget?.g.position.y??player.g.position.y)+Math.sin(time*.5+u.phase)*32:u.ai==='assault'?(u.aimTarget?.g.position.y??player.g.position.y):u.ai==='sniper'?u.anchor.y+Math.sin(time*.2+u.phase)*9:u.anchor.y}
  const travel=12*dt;u.g.position.y+=THREE.MathUtils.clamp(targetY-u.g.position.y,-travel,travel);u.g.position.y=THREE.MathUtils.clamp(u.g.position.y,(mapLayout.bounds?.y[0]??-80)+5,(mapLayout.bounds?.y[1]??160)-15);u.g.position.fromArray(RavenSpace.resolve(u.g.position.toArray(),before.toArray(),worldColliders,3.3));return{hover:true,jumping:true};
 }
 // Pods reach out for the pilot: inside GUIDE metres a guide beam draws the frame in (a boost away still breaks free), inside DOCK it connects.
 const DOCK=16,GUIDE=45;let guiding=false;
 function supply(dt){supplyLock=Math.max(0,supplyLock-dt);const closest=supplyBases.filter(b=>b.g.visible).sort((a,b)=>a.g.position.distanceToSquared(player.g.position)-b.g.position.distanceToSquared(player.g.position))[0],distance=closest?closest.g.position.distanceTo(player.g.position):Infinity;guiding=false;
  if(!resupply&&closest&&supplyLock===0&&!auto&&!over){if(distance<DOCK){resupply={base:closest,t:0};spaceVelocity=[0,0,0];radio('SUPPLY / 接続','補給ポッドへ接続。僚機は援護を継続。')}
   else if(distance<GUIDE){const before=player.g.position.clone(),k=1-(distance-DOCK)/(GUIDE-DOCK),pull=closest.g.position.clone().sub(before).setLength(Math.min(distance-DOCK+.5,(12+28*k)*dt));player.g.position.fromArray(RavenSpace.resolve(before.clone().add(pull).toArray(),before.toArray(),worldColliders,2.8));beam(closest.g.position.clone(),player.g.position.clone().add(new V(0,4,0)),0x8fffd4,.12,.05);guiding=true}}
  if(resupply){resupply.t+=dt;health=Math.min(playerArmorMax,health+dt*200);boost=Math.min(100,boost+dt*25);$('supplyNotice').style.display='block';$('supplyNotice').textContent='軌道補給 '+Math.floor(Math.min(1,resupply.t/6)*100)+'%';if(resupply.t>=6){restoreUnit(player);health=playerArmorMax;boost=100;resetMagazines();resupply=null;supplyLock=12;$('supplyNotice').style.display='none'}}else $('supplyNotice').style.display='none';
  $('repairEdge').style.display=resupply?'block':'none';if(resupply)$('repairEdgeFill').style.width=Math.min(1,resupply.t/6)*100+'%';
  $('supplyNotice').hidden=!resupply}
 function fireSupport(u){const from=u.g.position.clone().add(new V(0,5,0)),toward=player.g.position.clone().add(new V(0,4,0));if(segmentWorldHit(from,toward,u.id))return;const dir=toward.sub(from).normalize();const visual=window.Fx?.acquireShot?.(0xffa461,2.2,.3),mesh=visual?.mesh||createGameMesh(new THREE.SphereGeometry(.25,6,4),glow(0xffa461));mesh.position.copy(from);if(visual)window.Fx.orientShot(visual,from,dir,2.2,.3);else scene.add(mesh);effects.push({m:mesh,visualShot:visual,v:dir.multiplyScalar(65),life:4,max:4,enemyBolt:true,prev:from.clone(),damage:35,source:u.g.position.clone()})}
 function supportTarget(point){const next=point.clone();next.y=target&&!target.dead?partPoint(target,'torso').y:player.g.position.y;return next}
 let specialMissileGeometry=null,specialMissileMaterial=null,specialMissilePool=null;
 function missileMesh(){
  if(!specialMissileGeometry){const positions=[],normals=[],colors=[];
   for(const [geometry,y,flip,color]of [[new THREE.CylinderGeometry(.16,.16,1.05,6),0,false,0xc6d2ca],[new THREE.ConeGeometry(.16,.4,6),.72,false,0x6d858c],[new THREE.ConeGeometry(.14,.5,6),-.78,true,0xffa957]]){const g=geometry.toNonIndexed();if(flip)g.rotateZ(Math.PI);g.translate(0,y,0);const p=g.attributes.position,n=g.attributes.normal,c=new THREE.Color(color);for(let v=0;v<p.count;v++){positions.push(p.getX(v),p.getY(v),p.getZ(v));normals.push(n.getX(v),n.getY(v),n.getZ(v));colors.push(c.r,c.g,c.b)}g.dispose();geometry.dispose()}
   specialMissileGeometry=new THREE.BufferGeometry();specialMissileGeometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));specialMissileGeometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));specialMissileGeometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));specialMissileMaterial=new THREE.MeshBasicMaterial({vertexColors:true});
  }const m=new THREE.Mesh(specialMissileGeometry,specialMissileMaterial);m.castShadow=false;m.receiveShadow=false;scene.add(m);return m;
 }
 function fireSpecialMissile(u,victim=player){
  if(u.dead||!effectPool||effects.filter(e=>e.specialMissile&&e.life>0).length>=24)return false;
  const launch=legionRigModule.missileLaunchPose?.(u,7,true),origin=launch?.origin||legionRigModule.weaponMuzzle(u,7,'right',true);if(!origin)return false;
  // The salvo uses the same missile look as everywhere else (white round, smoke ribbon, slow launch then acceleration) so it reads as a missile swarm.
  let m;if(window.MissileVisuals){m=MissileVisuals.acquire(7,u.spaceHeavyBoss?3.2:2.7);scene.add(m)}else{specialMissilePool||=new effectPool.constructor(24);m=specialMissilePool.acquire('missile',missileMesh)}if(!m)return false;
  const n=u.salvoFired||0;u.salvoFired=n+1;const direction=partPoint(victim,'torso').sub(origin).normalize().applyAxisAngle(new V(0,1,0),(n%2?1:-1)*(.12+n%3*.045));direction.y+=(n%3-1)*.09;direction.normalize();if(launch?.internal)direction.copy(launch.direction);
  m.position.copy(origin);if(!m.userData?.missileVisual)m.scale.setScalar(u.spaceHeavyBoss?1:.85);if(n%3===0)window.Blasts?.puff(origin,.45);m.quaternion.setFromUnitVectors(new V(0,1,0),direction);
  effects.push({m,v:direction.multiplyScalar(launch?.internal?30:115),backpackLoft:!!launch?.internal,life:3.8,max:3.8,enemyBolt:true,enemyWeapon:true,specialMissile:true,noTrail:true,sourceId:u.id,source:u.g.position.clone(),prev:origin.clone(),damage:u.spaceHeavyBoss?34:29,splash:4,weaponIndex:7,turnRate:u.parts.head.hp>0?(launch?.internal?2:.85):.25,aimUnit:victim});
  if(n%2===0)sfx('bazooka',origin);return true;
 }
 // Close in (the last ~0.3 s) the seeker loses the target: a sideways boost at the right moment makes the round fly past.
 function stepSpecialMissile(e,dt){const age=e.max-e.life,speed=e.backpackLoft?Math.min(115,30+age*90):115;if(e.backpackLoft&&age<.35){e.v.normalize().multiplyScalar(speed);e.m.quaternion.setFromUnitVectors(new V(0,1,0),e.v.clone().normalize());return}const victim=e.aimUnit;if(!victim||victim.dead||e.lockLost)return;if(partPoint(victim,'torso').distanceTo(e.m.position)<34){e.lockLost=true;return}const direction=e.v.clone().normalize(),aim=partPoint(victim,'torso').sub(e.m.position).normalize(),next=RavenMissiles.steer(direction.toArray(),aim.toArray(),dt*(e.turnRate||.85));e.v.fromArray(next).multiplyScalar(speed);e.m.quaternion.setFromUnitVectors(new V(0,1,0),new V(...next))}
 // Large native-rig boss: acceleration and altitude control replace grounded
 // walking/ram/artillery. Short telegraphs precede every ranged salvo.
 function heavyBoss(u,dt,intro=false){
  const b=u.heavyBrain||=( {clock:0,velocity:new V(),cooldown:1.5,cycle:0,attack:null} ),old=u.g.position.clone();b.clock+=dt;
  const phase=u.hp<u.max*.25?3:u.hp<u.max*.55?2:1,rate=legionRigModule.HEAVY_MOBILITY_RATE;u.bossPhase=phase;u.aimTarget=player;
  b.recover=Math.max(0,(b.recover||0)-dt);const rushing=b.attack?.kind==='melee'&&b.attack.t>=.65&&!b.attack.started;
  const boosting=!u.melee&&(rushing||b.recover>0||legionRigModule.heavyBoostState(b.clock));if(boosting&&!u.heavyBoost)sfx('boost',u.g.position);if(!boosting&&u.heavyBoost)b.brakeTime=.32;b.brakeTime=Math.max(0,(b.brakeTime||0)-dt);u.heavyBraking=b.brakeTime/.32;u.heavyBoost=boosting;
  const desired=u.melee?new V():rushing||b.recover>0?new V(...legionRigModule.heavyAssaultVelocity(u.g.position.toArray(),player.g.position.toArray(),b.clock,phase,b.recover>0)):new V(...legionRigModule.heavyFlight(u.g.position.toArray(),player.g.position.toArray(),b.clock,phase,!!b.attack&&b.attack.t<(b.attack.kind==='cannon'?1.25:1),boosting));
  b.velocity.fromArray(legionRigModule.advanceHeavyVelocity(b.velocity.toArray(),desired.toArray(),dt,boosting,RavenSpace.STANDARD_BOOST_SPEED,RavenSpace.RESPONSE_TIME));if(!u.melee)u.g.position.addScaledVector(b.velocity,dt);else b.velocity.set(0,0,0);
  const limits=mapLayout.bounds;for(const [axis,k]of [['x',0],['y',1],['z',2]])if(limits?.[axis])u.g.position[axis]=THREE.MathUtils.clamp(u.g.position[axis],limits[axis][0]+9,limits[axis][1]-18);
  u.g.position.fromArray(RavenSpace.resolve(u.g.position.toArray(),old.toArray(),worldColliders,u.collisionRadius||6.75));u.velocity=u.g.position.clone().sub(old).multiplyScalar(1/Math.max(.001,dt));
  const toward=player.g.position.clone().sub(u.g.position),yaw=Math.atan2(-toward.x,-toward.z),turn=Math.atan2(Math.sin(yaw-u.g.rotation.y),Math.cos(yaw-u.g.rotation.y));u.g.rotation.y+=THREE.MathUtils.clamp(turn,-dt*1.35*rate,dt*1.35*rate);u.heavyBank=THREE.MathUtils.clamp(-turn*.1,-.09,.09);u.heavyStrafe=b.velocity.clone().applyQuaternion(u.g.getWorldQuaternion(new THREE.Quaternion()).invert()).x/90;
  if(!intro)b.cooldown-=dt;if(b.clock>(u.heavyFireUntil||0))u.heavyFiring=null;
  if(!intro&&!b.attack&&!u.melee&&b.cooldown<=0&&toward.length()<310){let kind=['cannon','melee','missiles','melee'][b.cycle++%4];if(kind==='melee'&&u.parts.right.hp<=0)kind='missiles';b.attack={kind,t:0,next:kind==='cannon'?1.25:1,left:kind==='cannon'?phase+1:phase===1?18:24};sfx('warning',u.g.position)}
  if(b.attack){const a=b.attack;a.t+=dt;u.state=a.t<a.next?'BOSS / CHARGING':'BOSS / FIRING';
   if(a.kind==='melee'){
    u.state=a.t<.65?'BOSS / MELEE READY':u.melee?'BOSS / SLASH':'BOSS / ASSAULT';
    if(!a.started&&a.t>=.65&&toward.length()<16&&beginMelee(u,player,5)){a.started=true;u.attacksFired=(u.attacksFired||0)+1}
    if(a.started&&!u.melee||!a.started&&a.t>4.85||u.parts.right.hp<=0){b.attack=null;b.recover=1.05;b.cooldown=1.6}
   }else{
   if(a.kind==='cannon'&&a.t<1.25){const muzzle=legionRigModule.weaponMuzzle(u,3);if(muzzle)beam(muzzle,muzzle.clone().addScaledVector(toward.clone().normalize(),.65),0xff7ac7,.08,.05)}
   if(a.kind==='missiles'&&!a.alerted){a.alerted=true;window.missileAlert?.(a.next+.4)}if(a.t>=a.next){u.heavyFiring=a.kind;u.heavyFireUntil=b.clock+.45;if(a.kind==='missiles')fireSpecialMissile(u,player);else EnemyWeapons.fire(u,player,{index:3,speed:140,damage:85,range:350,color:0xff99cb,splash:5});u.attacksFired=(u.attacksFired||0)+1;a.next+=a.kind==='cannon'?.34:.12;if(--a.left<=0){b.attack=null;b.cooldown=phase===3?1.5:2.7}}
   }
  }else u.state='BOSS / MANEUVER';
  u.g.userData.walkSpeed=b.velocity.length();locomotion(u,b.velocity.length()>.3?1:0,true,true,dt);
 }
 window.SpaceRuntime={controls,playerStep,mobility,heavyBoss,fireSpecialMissile,stepSpecialMissile,releaseSpecialMissile:mesh=>specialMissilePool?.release(mesh)||false,specialMissileStats:()=>specialMissilePool?.stats()||{capacity:24,allocated:0,active:0,free:0},supply,fireSupport,supportTarget,clearInput:()=>{descendHeld=false;descendPointer=null}};
})();
