// Melee: link ownership, contact boxes, collision, engagement, combat update, melee cinema, reactions.
// Moved verbatim from index.html's inline script (refactor stage 3, 2026-11-30). Classic script loaded just
// before it, so these stay global functions and read the inline script's top-level state at call time.
function meleeImpact(pos,forward,combo={weapon:4},contact={}){const style=MeleeEffects.contactStyle(combo,contact.guarded);if(combo.weapon===5&&!contact.guarded&&window.Fx)window.Fx.sparks(pos,1.08,0x9deeff) /* 2027-01-01 top-3: 1.5x the old .72 (prototype 2.4x lingered white and hid the machine) */;else if(window.Fx?.glow)window.Fx.glow(pos,contact.guarded?2.2:3,.16,style.core);else{const core=createGameMesh(new THREE.SphereGeometry(1,10,8),glow(style.core));core.castShadow=false;core.receiveShadow=false;core.position.copy(pos);core.scale.setScalar(.12);scene.add(core);effects.push({m:core,v:new V(),life:.16,max:.16,impactFlash:true})}meleeEffects?.impact(pos,forward,combo,contact)}
function cancelMeleeCinema(){meleeCinema=null;document.body.classList.remove('melee-cinema');camera.fov=scopeActive?(weapon===2?18:24):cameraMode==='cockpit'?76:57;camera.updateProjectionMatrix()}
function meleeShotPose(victimPoint,side){
 const p=player.g.position,origins=[p.clone().add(new V(0,4.5,0)),victimPoint.clone().add(new V(0,4.5,0))];
 for(const lift of [0,7])for(const sign of [side,-side]){
  const pose=MeleeCamera.frame(p,victimPoint,camera.aspect,sign),eye=new V(pose.eye.x,pose.eye.y+lift,pose.eye.z),focus=new V(pose.focus.x,pose.focus.y,pose.focus.z);
  if([...origins,focus].every(origin=>!segmentWorldHit(origin,eye)))return {eye,focus,side:sign};
 }
 return null;
}
function startMeleeCinema(victim){
 if(cameraMode!=='tps'||!victim||!victim.enemy||victim.type!=='mech'||victim.dead||victim.dormant||!victim.g.visible||titleActive||scopeActive||over||player.g.position.distanceTo(victim.g.position)>17)return false;
 if(meleeCinema&&meleeCinema.victim===victim){meleeCinema.endAt=meleeCinema.age+.90;return true}
 if(segmentWorldHit(player.g.position.clone().add(new V(0,4.5,0)),victim.g.position.clone().add(new V(0,4.5,0))))return false;
 const front=victim.g.position.clone().sub(player.g.position).setY(0).normalize(),lateral=new V(front.z,0,-front.x),center=victim.g.position.clone().add(player.g.position).multiplyScalar(.5),side=camera.position.clone().sub(center).dot(lateral)>=0?1:-1;
 const pose=meleeShotPose(victim.g.position,side);if(!pose)return false;
 meleeCinema={victim,anchor:victim.g.position.clone(),side:pose.side,age:0,endAt:.90,returning:false,eye:pose.eye,focus:pose.focus};document.body.classList.add('melee-cinema');return true;
}
function updateMeleeCinema(dt){
 const shot=meleeCinema;if(!shot)return;
 if(cameraMode!=='tps'||over||titleActive||scopeActive){cancelMeleeCinema();return}
 shot.age+=dt;if(!shot.victim.dead)shot.anchor.copy(shot.victim.g.position);
 if(player.fx||resupply||weaponLost(player,weapon))shot.endAt=Math.min(shot.endAt,shot.age);
 const blend=THREE.MathUtils.clamp((shot.age-shot.endAt)/.25,0,1);shot.returning=blend>0;
 if(blend>=1){cancelMeleeCinema();return}
 const pose=meleeShotPose(shot.anchor,shot.side);
 if(pose&&!shot.returning){shot.eye.copy(pose.eye);shot.focus.copy(pose.focus);shot.side=pose.side}
 else if(!pose)shot.endAt=Math.min(shot.endAt,shot.age);
 /* 2027-01-01 top-3 camera ease, as an overlay on the existing melee shot only: close in during the
    windup (0.93x distance, FOV 47), pull back through the cut (1.10x, FOV 54), close again in recovery.
    The base MeleeCamera.frame distance (>=19 m, focus at mid-height +4.5) is kept, so even the close
    beat frames head and feet (prototype close beat at 12.6 m/FOV 38 cut the head). Occlusion: the eased
    eye must still see player, victim and focus without a world hit (segmentWorldHit, same gate as
    meleeShotPose); if it cannot, the un-eased eye is used. The normal camera's occlusion correction
    and its release (returning blend below) are untouched. */
 const easePose=player.melee?MeleeMotion.sample(player.melee.combo,Math.min(1,player.melee.elapsed/Math.max(.001,player.melee.duration))):null;
 const sp=easePose?easePose.strikePhase:1,smooth01=x=>{x=THREE.MathUtils.clamp(x,0,1);return x*x*(3-2*x)};
 const pull=smooth01(sp/.3)*(1-smooth01((sp-.7)/.3)),easeScale=.93+.17*pull,easeFov=47+7*pull;
 const easedEye=shot.focus.clone().add(shot.eye.clone().sub(shot.focus).multiplyScalar(easeScale));
 const easedFocus=shot.focus.clone();easedFocus.y-=.5*(1-pull); /* close beat: feet keep frame margin, head had margin to spare (measured NDC head .63 / feet -.99) */
 const easeClear=[player.g.position.clone().add(new V(0,4.5,0)),shot.anchor.clone().add(new V(0,4.5,0)),shot.focus,easedFocus].every(origin=>!segmentWorldHit(origin,easedEye));
 shot.easeScale=easeClear?easeScale:1;shot.easeFov=easeClear?easeFov:50;shot.easePull=pull;
 const normalPosition=camera.position.clone(),normalRotation=camera.quaternion.clone();camera.position.copy(easeClear?easedEye:shot.eye).lerp(normalPosition,blend);camera.lookAt(easeClear?easedFocus:shot.focus);camera.quaternion.slerp(normalRotation,blend);camera.fov=THREE.MathUtils.lerp(shot.easeFov,cameraMode==='cockpit'?76:57,blend);camera.updateProjectionMatrix();$('cockpitFrame').style.display='none';
}
function meleeStunned(u){return !!(u?.hitReact?.melee&&u.hitReact.elapsed<u.hitReact.stop)}
function applyMeleeReaction(victim,attacker,pose,attack,tangent,guarded){
 if(victim.dead||victim.hp<=0||victim===player&&health<=0)return;
 const endsCut=pose.strike===attack.combo.strikes-1||!attack.confirmedTarget;attack.lastVictim=victim;attack.lastGuarded=!!guarded;
 victim.meleeRestUntil=Math.max(victim.meleeRestUntil||0,time+.5);if(!guarded){attack.restAfter=0.65;if(endsCut)meleeKnockBack(victim,attack,0.8)} /* 2026-12-30: victim rest 1.4->0.8 and the attacker rests 0.65 after a landed cut, so one side cannot fix the phase and hit forever while the other's swings keep being cancelled */
 // Light stop on each strike, a full one on the combo's last strike (keeps a whole combo within its time).
 addHitStop(guarded?.025:pose.strike===attack.combo.strikes-1?.08:.035);
 if(!guarded&&staggerKnockdown(victim,attacker))return;
 const response=MeleeMotion.impactResponse({cutType:pose.cutType,finalStrike:pose.strike===attack.combo.strikes-1,guarded,space:isSpace(),boss:!!victim.isAce,style:attack.combo.style});
 if(response.kind==='knockdown'&&victim!==player&&(victim.downCd||0)<=time){releaseMeleeLink(victim.melee);victim.melee=null;victim.hitReact=null;if(startDefeat(victim,'down',attacker.g.position)&&victim.fx)victim.fx.cut={cutType:response.cutType,style:response.style};return}
 const r=victim.hitReact;if(!r)return;Object.assign(r,response,{elapsed:0,melee:true,cutType:pose.cutType,cutDirection:tangent.clone(),guarded,space:isSpace(),hold:.075});
 if(!guarded&&victim.melee&&!victim.melee.confirmedTarget&&victim.melee.elapsed<.25&&victim.melee.elapsed<attack.elapsed-.12){releaseMeleeLink(victim.melee);victim.melee=null} /* 2026-12-30 clash: a swing already committed (elapsed>=0.25) trades instead of being cancelled, so mutual swings cannot lock into one-sided whiffs */
 if(!guarded){r.velocity.copy(attack.direction).multiplyScalar(response.kind==='knockdown'?7:attack.combo.bunker&&pose.strike===0?1.2:4);if(isSpace())r.velocity.addScaledVector(tangent,2)}
}
function meleeLinkOwner(victim){const a=victim?.comboHeldBy;return a&&a.owner?.melee===a&&a.confirmedTarget===victim&&!a.owner.dead&&!over?a:null}
function releaseMeleeLink(a){if(!a)return;if(a.confirmedTarget?.comboHeldBy===a)a.confirmedTarget.comboHeldBy=null;if(a)a.confirmedTarget=null}
function meleeOpening(u,t){return !!t&&!t.dead&&t.hitReact?.kind!=='knockdown'&&(isSpace()||!((t.mobilityLeft||0)>0)&&Math.abs(t.g.position.y-u.g.position.y)<2.5)}
function meleeBoxes(v){const out=[];for(const c of worldColliders)if(c.id===v.id)out.push(new THREE.Box3(new V(c.minX,c.minY??0,c.minZ),new V(c.maxX,c.maxY??c.height,c.maxZ)).expandByScalar(.4));if(!out.length)out.push(new THREE.Box3().setFromObject(v.g));return out}
function meleeGap(u,t){const d=u.g.position.distanceTo(t.g.position);if(!meleeHull(t))return d;let best=d;for(const box of meleeBoxes(t)){const p=u.g.position.clone();p.y=THREE.MathUtils.clamp(p.y,box.min.y,box.max.y);best=Math.min(best,box.distanceToPoint(p))}return best}
function bladeBoxContact(edge,boxes){const length=edge.hilt.distanceTo(edge.tip);if(length<1e-6)return null;const ray=new THREE.Ray(edge.hilt.clone(),edge.tip.clone().sub(edge.hilt).multiplyScalar(1/length));
 for(const box of boxes){if(box.containsPoint(edge.hilt))return edge.hilt.clone();const point=ray.intersectBox(box,new V());if(point&&point.distanceTo(edge.hilt)<=length)return point}return null}
// 2026-12-21 (melee spacing, due 12/22): the stop distance was centre to centre whatever the target's size, so a large
// machine (e.g. the scaled space heavy) took the attacker inside its body. Add the target's extra half-width over a
// standard machine (shoulder half-width, measured once on its rig and scaled with it) to every spacing check on a mech.
const MELEE_BODY_REF=1.6;
function meleeStandoff(v,combo){if(!v||v.type!=='mech'||meleeHull(v))return 0;let half=v.g.userData.meleeHalfWidth;
 if(half==null){const sk=v.g.userData.skinnedLegion?.skin,L=sk?.skeleton.getBoneByName('LeftArm'),R=sk?.skeleton.getBoneByName('RightArm');
  if(L&&R){v.g.updateMatrixWorld(true);const a=L.getWorldPosition(new V()),b=R.getWorldPosition(new V());a.y=b.y=0;half=a.distanceTo(b)/2}else half=MELEE_BODY_REF*(v.g.scale.x||1);
  v.g.userData.meleeHalfWidth=half}
 return Math.max(0,half-MELEE_BODY_REF)} /* 2027-01-01 knife-lengthen: the knife used to zero this standoff because its 3.1m blade ended before a big machine's chest at any larger stop (2026-12-21: hits 1/8 at the old stop, 0/8 with standoff). The blade is now 4.4m and the stop 5.1m, so the knife takes the same half-width standoff as the saber (+0.19m vs a 1.5x target, 0 vs a standard one). */
function meleeHull(v){return !!v&&!v.dead&&v!==player&&v.type!=='mech'}
function resolveMeleeCollision(u,start,radius,victim){
 if(!meleeHull(victim))return resolveWorldCollision(u.g.position,radius,start);
 const own=[],rest=[];for(const c of worldColliders)(c.id===victim.id?own:rest).push(c);
 const step=(list,r)=>u.g.position.fromArray(isSpace()?RavenSpace.resolve(u.g.position.toArray(),start.toArray(),list,r):RavenFlight.slide(u.g.position.toArray(),start.toArray(),list,r,RavenSpace.resolve));
 step(rest,radius);step(own,MELEE_HULL_RADIUS);return u.g.position}
function allyCrowded(u,goal){const d=Math.min(player.g.position.distanceTo(u.g.position),player.g.position.distanceTo(goal));return d<ALLY_ROOM_NEAR||(!!player.melee&&d<ALLY_ROOM+20)}
function allyRoomSpot(u,i){const f=camera.getWorldDirection(new V());if(!isSpace())f.y=0;if(f.lengthSq()<1e-6)f.set(0,0,-1);f.normalize();const right=new V(-f.z,0,f.x).normalize();
 const spot=player.g.position.clone().addScaledVector(f,-ALLY_ROOM).addScaledVector(right,(i%2?1:-1)*16);if(isSpace())spot.y=player.g.position.y+(i%2?8:-8);else spot.y=u.g.position.y;
 // Keep the spot on the terrain grid: behind the player at the ridge spawn is z=420, past the grid's z=400 edge, so
 // the wingman could never arrive and GIVE_ROOM refreshed forever (2026-12-30 third-wingman report).
 const terrain=mapLayout?.terrain;if(terrain&&!isSpace()){spot.x=Math.max(terrain.minX+2,Math.min(terrain.maxX-2,spot.x));spot.z=Math.max(terrain.minZ+2,Math.min(terrain.maxZ-2,spot.z))}
 return spot}
function meleeEvading(v){return v===player?time+1e-9<(quickBoostState.meleeEvadeUntil??-1):time-(v.dodgeAt??-9)<.15}
// Why a cut cannot start, in ONE place (2026-12-12, #58). beginMelee refuses with it, and everything that PAYS for a cut before it starts asks it first: the player's boost
// (shoot -> consumeShot) and the touch pad (press, repeated attempts, display). A refused press then costs nothing. Before, the boost was paid first: in the flight form a keyboard
// press lost 8 and a touch press lost it all (the pad retried every frame), while no cut ever began.
function meleeFormBlocked(u){return !!window.PlayerTransformer?.flightForm(u)} // the rebuilt ace cannot cut in its flight form, nor while it changes form
// 2026-12-17 user: "自機と敵機が良く分からん無限の切り合いをする" / knock back on a melee hit. Two machines used to stay a few metres
// apart after every cut (the push was under 1 m, the player was not pushed at all, and an enemy's cut on the player is a single strike
// with no follow-up), so both started a new cut at once, forever. Now the hit that ends a cut (a combo's last strike, a strike with no
// follow-up, or the last strike that landed when the combo stops) slides the victim about 4 m away, the player too, and the victim
// cannot start a cut of its own for 1.4 s (0.5 s after a strike inside a combo). A computer-driven machine also waits 0.6 s after its
// own cut before the next. Not in space.
function meleeStartBlocked(u,wi){return (u===player&&quickBoostState.remaining>0)||time<(u.g?.userData?.backDodgeUntil||0)||meleeFormBlocked(u)||(u.playerTransformer&&wi===4&&window.PlayerTransformer?.lanceReady&&!window.PlayerTransformer.lanceReady(u))/* #562: no lance drawn, no lance attack */||weaponLost(u,wi)||!!u.dead||!!u.fx||!!u.melee||(u.meleeRestUntil||0)>time}
function meleeKnockBack(victim,attack,rest){if(!victim||victim.dead||isSpace())return;const d=attack.direction.clone();d.y=0;if(d.lengthSq()<1e-6)return;victim.meleeKnock=d.normalize().multiplyScalar(44);victim.meleeRestUntil=Math.max(victim.meleeRestUntil||0,time+rest);attack.pushed=true}
function meleeEndKnockBack(attack){const v=attack?.lastVictim;if(v&&!attack.pushed&&!attack.lastGuarded)meleeKnockBack(v,attack,1)}
// 2026-12-30 close-whiff fix (candidate): the opening step and chase used to stop at combo.spacing, which is
// outside the blade's reach for some frame/weapon pairs, so the first strike whiffed and followSpacing was
// never reached. Stop where the confirmed follow-up already stops (followSpacing), no new distance invented.
function meleeStopDistance(combo){return combo.followSpacing??combo.spacing-1}
// Body separation (same candidate): machines could overlap to centre distance 0. Push overlapping mechs apart
// half each, capped per frame, always through resolveWorldCollision so walls/steps are never entered.
// Space is excluded until measured separately.
function resolveMeleeBodySeparation(dt){
 if(isSpace())return;
 const list=units.filter(u=>u&&!u.dead&&!u.fx&&!u.dormant&&u.type==='mech'&&u.g.visible);
 for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
  const a=list[i],b=list[j];if(Math.abs(a.g.position.y-b.g.position.y)>6)continue;
  const offset=b.g.position.clone().sub(a.g.position);offset.y=0;const dist=offset.length();
  let want=((a.collisionRadius||3.3)+(b.collisionRadius||3.3))*.8;
  /* knife-lengthen: body separation alone equilibrates a large-radius pair at 7.44m (want 8.04 vs the
     follow-up step), outside any blade/fan reach, so follow-up strikes whiffed. While a knife combo is
     running on the other machine, cap the separation want at stop+standoff+0.3 (5.59m vs 1.5x) so the
     pair settles at the 5.1m stop the lengthened blade was sized for. Outside a knife combo, and for
     every other weapon, the want is unchanged. */
  for(const [x,y] of [[a,b],[b,a]]){const c=x.melee?.combo;if(c&&x.melee.victim===y&&c.weapon===4&&(!c.variant||c.variant==='knife'))want=Math.min(want,meleeStopDistance(c)+meleeStandoff(y,c)+.3)}
  if(dist>=want)continue;
  if(dist<1e-4)offset.set(1,0,0);else offset.multiplyScalar(1/dist);
  const push=Math.min((want-dist)/2,dt*20);
  const beforeA=a.g.position.clone(),beforeB=b.g.position.clone();
  a.g.position.addScaledVector(offset,-push);resolveWorldCollision(a.g.position,a.collisionRadius||3.3,beforeA);
  b.g.position.addScaledVector(offset,push);resolveWorldCollision(b.g.position,b.collisionRadius||3.3,beforeB);
 }
}
function beginMelee(u,victim,wi,ally=false){if(meleeStartBlocked(u,wi))return false;
 const destination=victim&&!victim.dead?victim.g.position.clone():u.g.position.clone().add(new V(0,0,-8).applyAxisAngle(new V(0,1,0),u.g.rotation.y));
 const direction=destination.sub(u.g.position);if(!isSpace())direction.y=0;const distance=direction.length();if(distance<.001)direction.set(0,0,-1);direction.normalize();
 const combo=MeleeMotion.profile(MeleeMotion.motionIdentity(u),wi,u.meleeSkin==='beam_spear'&&wi===4?'beam_spear':u.meleeVariant,!!(isDual(u,wi)&&u.parts.left.hp>0&&u.parts.right.hp>0)),inMeleeReach=!!victim&&distance<=combo.spacing+meleeStandoff(victim,combo)+6,needed=Math.max(0,distance-meleeStopDistance(combo)-meleeStandoff(victim,combo));sfx(combo.bunker?'pileDrive':wi===5?'saberSwing':'blade',u.g.position);u.melee={owner:u,elapsed:0,duration:combo.duration,combo,wi,victim,ally,direction,travel:Math.min(MELEE_TRAVEL,needed),boostDash:combo.bunker||inMeleeReach,moved:0,hit:false,hits:new Set(),lastStrike:0,previous:null};
 if(u!==player||auto)u.meleeRestUntil=time+combo.duration+.6;u.g.userData.selectedWeapon=wi;legionRigModule?.setEquipmentWeapon(u,wi);if(u===player){meleeTimer=.58;if(startMeleeCinema(victim))meleeCinema.endAt=combo.duration+.05}return true;
}
// One post-hit path for blade contact and the close-range fan assist (2027-01-01 pile-bunker audit):
// the fan path used to skip target fixing, so applyMeleeReaction saw !confirmedTarget on strike 0 and
// treated it as combo end (knockback 44 = blow-away on the first pile hit, no bunker hit-stop/FX).
// opts: armor/chosen/strikeBlade/candidates/hull/center/displayed (blade contact only),
// tangent (assist passes attack.direction), leftBlade, assist flag for the contact record.
function resolveMeleeHit(u,attack,pose,victim,contact,opts={}){
const armor=opts.armor||null,chosen=opts.chosen||null,leftBlade=opts.leftBlade||null;
if((u===player||attack.ally||(u.enemy&&victim!==player))&&pose.strike===0){attack.confirmedTarget=victim;attack.victim=victim;victim.comboHeldBy=attack;if(victim.melee&&!victim.melee.confirmedTarget&&victim.melee.elapsed<.25&&victim.melee.elapsed<attack.elapsed-.12){releaseMeleeLink(victim.melee);victim.melee=null} /* 2026-12-30 mole-knife clash: the first-strike link used to cancel the victim's swing unconditionally, before damage, defeating the elapsed>=0.25 trade rule in applyMeleeReaction; now both paths use the same condition */if(u===player)spaceVelocity=[0,0,0]}
const hitPartId=armor?.part&&victim.parts?.[armor.part]?.hp>0?armor.part:'torso';
attack.contact={part:hitPartId,point:(armor?.entry||contact).clone(),strike:pose.strike,hand:chosen?.left?'left':'right',fraction:armor?.fraction??1,assist:!!opts.assist,distance:chosen?new THREE.Line3(chosen.edge.hilt,chosen.edge.tip).closestPointToPoint(armor?.entry||contact,true,new V()).distanceTo(armor?.entry||contact):null};
attack.hit=true;
attack.hits.add(pose.strike);if(attack.torso0==null&&victim.type==='mech'&&victim===attack.victim)attack.torso0=partPoint(victim,'torso').y; /* the standing torso height, for the ground aim of the next cut */
const frameMelee=u.frame==='grendel'?GrendelFrame.meleeDamage:1;
const amount=frameMelee*(u.enemy?(auto?(u.isAce?20:12):(u.isAce?165:46)):attack.ally?90:weapons[attack.wi].dmg)*(u===player&&leftBlade?1.25:1)/attack.combo.strikes;
const guarded=victim===player&&guardActive&&shieldAvailable()&&playerGuardBlend()>=.65&&new V(0,0,-1).applyAxisAngle(new V(0,1,0),player.g.rotation.y).dot(u.g.position.clone().sub(player.g.position).setY(0).normalize())>=.35;
if(victim===player){const before=health;indirectHit(amount,player.g.position.clone(),5,u.g.position,hitPartId);if(health>0&&health<before){startHitReaction(player,u.g.position,before-health);if(player.hitReact)player.hitReact.velocity.set(0,0,0)}}
else
if(!victim.enemy)
damageSquad(victim,amount,hitPartId,u.g.position,{melee:true});
else
damage(victim,amount,hitPartId,u.g.position,{melee:true,impactMultiplier:u.frame==='grendel'?GrendelFrame.meleeImpact:1});
// Recoil and contact light share the blade's actual direction at the armor hit.
const previous=opts.strikeBlade===leftBlade?attack.previousLeft:attack.previous;
const tangent=opts.tangent?opts.tangent.clone():previous?opts.strikeBlade.tip.clone().sub(previous.tip):opts.strikeBlade.tip.clone().sub(opts.strikeBlade.hilt);
if(tangent.lengthSq()<.000001)tangent.copy(attack.direction);tangent.normalize();
if(victim.hitReact){victim.hitReact.hold=.075;victim.hitReact.cutType=pose.cutType;victim.hitReact.cutDirection=tangent.clone();victim.hitReact.guarded=guarded;victim.hitReact.space=isSpace();if(isSpace())victim.hitReact.velocity.copy(attack.direction).multiplyScalar(1.5);}
attack.hitStop=attack.combo.bunker&&!guarded?.20:attack.wi===4?.075:.055;
if(attack.combo.bunker&&!guarded){/* 2026-12-20 user (commercial-level melee): the stake's charge fires on contact: a muzzle blast at the armour, a big spent cartridge thrown from the breech and a heavier stop */const fxAt=(armor?.entry||contact).clone().addScaledVector(attack.direction,-1.1),finalStrike=pose.strike===attack.combo.strikes-1;window.Blasts?.puff(fxAt,finalStrike?1.35:1.15);if(finalStrike)window.Blasts?.puff(fxAt,1.1);window.Fx?.sparks?.(fxAt,finalStrike?2.1:2.0,0xffc27a);shake=Math.max(shake,.38);const edge=legionRigModule?.meleeBlade(u,attack.wi),fwd=attack.direction.clone().setY(0).normalize(),right=new V(-fwd.z,0,fwd.x);if(edge&&window.WeaponEffects?.eject){const shell=WeaponEffects.eject(THREE,scene,effects,edge.hilt.clone(),fwd,right);shell?.scale.setScalar(4.2)}}
if(u===player&&meleeCinema)
meleeCinema.endAt+=attack.hitStop;
meleeImpact(armor?.entry||contact,attack.direction,attack.combo,{tangent,guarded,normal:armor?.normal});
/* 2026-12-21 user (commercial-level melee, 第7段): the dual X-slash finisher lands with both blades. A heavier stop and shake than a
   single cut, and the second blade's spark crosses the first (its tangent mirrored across the attack line), so the hit reads as an X. */
if(opts.candidates&&attack.combo.dual&&pose.strike===2&&!guarded&&!attack.crossFx){attack.crossFx=true;const stop0=attack.hitStop;attack.hitStop=Math.max(stop0,.11);shake=Math.max(shake,.3);if(u===player&&meleeCinema)meleeCinema.endAt+=attack.hitStop-stop0;
 const side=new V(-attack.direction.z,0,attack.direction.x).normalize(),mirrored=tangent.clone().addScaledVector(side,-2*tangent.dot(side)).normalize();/* 2026-12-21 Beck/ドラさん受け入れ: the crossing spark comes from the OTHER blade's own contact, and only when that blade also reaches the armor
   (unwalled) at this moment; a one-blade hit shows one spark. */
 const others=opts.candidates.filter(c=>c.left!==chosen.left&&!(c.sample?.elapsed>chosen.sample.elapsed+1e-6));if(chosen.wallFrom){const real=chosen.left?opts.displayed.blade:opts.displayed.left;if(real)(real.segments||[real]).forEach((edge,seg)=>others.push({edge:{hilt:edge.hilt.clone(),tip:edge.tip.clone()},sample:opts.displayed,left:!chosen.left,seg}))} /* a contact found between samples: the other blade at that same moment counts too (Beck 2026-12-22 条件3: both blades deep in the armour only between two samples showed one spark) */let otherHit=null;if(others.length){let pt=null,nm=null,from=null;
  if(opts.hull){for(const c of others){const q=bladeBoxContact(c.edge,opts.hull);if(q){pt=q;from=c.edge;break}}}
  else if(victim.g.userData.skinnedLegion){const a2=legionRigModule.meleeArmorPath(victim,others.map(c=>c.edge),attack.combo.penetration);if(a2){pt=a2.entry||a2.point;nm=a2.normal;from=others[a2.sampleIndex].edge}}
  else for(const c of others){const near=new THREE.Line3(c.edge.hilt,c.edge.tip).closestPointToPoint(opts.center,true,new V());if(near.distanceTo(opts.center)<=2.5){pt=near;from=c.edge;break}}
  if(pt&&!segmentWorldHit(from.hilt,pt,victim.id))otherHit={point:pt,normal:nm}}
 if(otherHit)meleeImpact(otherHit.point,attack.direction,attack.combo,{tangent:mirrored,guarded,normal:otherHit.normal});}
sfx(AudioCatalog.meleeHit({weapon:attack.wi,style:attack.combo.style,guarded}),contact);
applyMeleeReaction(victim,u,pose,attack,tangent,guarded);
}
function updateMeleeCombat(dt)
{
resolveMeleeBodySeparation(dt);
meleeEffects?.update(dt);
for(
const u
of units)
{
const attack=u.melee;
if(!attack)
continue;
if(u.dead||u.fx||(u===player&&resupply)||weaponLost(u,attack.wi))
{
releaseMeleeLink(attack);u.melee=null;
if(u===player)
meleeTimer=0;
continue
}
attack.wallElapsed=(attack.wallElapsed||0)+dt;
if(attack.wallElapsed>attack.duration+1.2){releaseMeleeLink(attack);u.melee=null;continue}
const held=Math.min(dt,attack.hitStop||0);
attack.hitStop=Math.max(0,(attack.hitStop||0)-dt);
attack.elapsed=Math.min(attack.duration,attack.elapsed+dt-held);
let phase=attack.elapsed/attack.duration,pose=MeleeMotion.sample(attack.combo,phase);
if(attack.confirmedTarget&&(attack.confirmedTarget.dead||attack.confirmedTarget.dormant||!attack.confirmedTarget.g.visible)){releaseMeleeLink(attack);u.melee=null;continue}
// Close the confirmed follow-up gap during its windup, while the blade can still sweep through armor.
// Waiting until the end of the active cut leaves an angled knife already past its target.
if(attack.confirmedTarget&&attack.hits.size<attack.combo.strikes){const offset=attack.confirmedTarget.g.position.clone().sub(u.g.position);if(!isSpace())offset.y=0;const distance=offset.length(),step=Math.min(Math.max(0,distance-(attack.combo.bunker?5.3:(attack.combo.followSpacing??attack.combo.spacing-1)+meleeStandoff(attack.confirmedTarget,attack.combo))),dt*18);if(distance>.01){const before=u.g.position.clone();u.g.position.addScaledVector(offset,step/distance);resolveMeleeApproach(u,before,attack.confirmedTarget);resolveWorldCollision(u.g.position,u.collisionRadius||(u.g.userData.skinnedLegion?3.3:2.8),before)}}
// A linked follow-up may wait briefly for spacing, but must never park the blade
// (and lock manual movement/weapon input) until the global attack watchdog fires.
// When contact is unreachable, finish the real swing without inventing a hit.
if(attack.confirmedTarget&&pose.strike>0&&!attack.hits.has(pose.strike)&&phase*attack.combo.strikes-pose.strike>(attack.combo.followHold??.66)){
 if(attack.followWaitStrike!==pose.strike){attack.followWaitStrike=pose.strike;attack.followWaitElapsed=0}
 if(attack.followWaitElapsed<.12){attack.followWaitElapsed+=dt;attack.elapsed=(pose.strike+(attack.combo.followHold??.66))/attack.combo.strikes*attack.duration;phase=attack.elapsed/attack.duration;pose=MeleeMotion.sample(attack.combo,phase)}
}
if(pose.strike!==attack.lastStrike)
{
sfx(attack.combo.bunker?'pileDrive':attack.wi===5?'saberSwing':'blade',u.g.position);
attack.lastStrike=pose.strike;
attack.previous=null;attack.previousLeft=null
}
// The opening step is continuous and respects world collision, rather than snapping to the target.
const start=u.g.position.clone(),lunge=.32/attack.combo.strikes,quarry=attack.victim;
if(!attack.confirmedTarget&&phase<=lunge&&quarry&&!quarry.dead&&!quarry.dormant&&!attack.homingCut){
 if(meleeEvading(quarry))attack.homingCut=true;
 else{const want=quarry.g.position.clone().sub(u.g.position);if(!isSpace())want.y=0;const gap=want.length();
  if(gap>.01){want.normalize();const angle=attack.direction.angleTo(want);if(angle>1e-4)attack.direction.lerp(want,Math.min(1,dt*MELEE_TURN/angle)).normalize();
   attack.travel=THREE.MathUtils.clamp(attack.moved+gap-meleeStopDistance(attack.combo)-meleeStandoff(quarry,attack.combo),attack.moved-2,attack.combo.bunker?attack.moved+Math.max(0,gap-5.3):MELEE_TRAVEL)}}
}
const desired=attack.travel*MeleeMotion.openingProgress(attack.combo,phase),step=attack.combo.bunker&&attack.hit&&phase<.5?0:THREE.MathUtils.clamp(desired-attack.moved,-dt*MELEE_LUNGE_SPEED,dt*MELEE_LUNGE_SPEED);
u.g.position.addScaledVector(attack.direction,step);
// The knife finisher commits the chassis as well as the arm; approach remains
// bounded by target spacing and the normal world/body collision resolution.
const driveGoal=MeleeMotion.driveDistance(attack.combo,phase),driveRemaining=Math.max(0,driveGoal-(attack.driveTraveled||0));
if(driveRemaining>0){const target=attack.confirmedTarget||quarry,offset=target&&!target.dead?target.g.position.clone().sub(u.g.position):attack.direction.clone();if(!isSpace())offset.y=0;const gap=offset.length(),available=target&&!target.dead?Math.max(0,gap-Math.max(2.65,meleeStopDistance(attack.combo)+meleeStandoff(target,attack.combo))):driveRemaining/* knife-lengthen: the kestrel finisher drive used to commit to gap 2.65m, sinking the hand into a large torso; bound it by the same stop+standoff (only the kestrel knife has a nonzero drive) */,drive=Math.min(driveRemaining,available,dt*22);if(drive>0&&gap>.001){u.g.position.addScaledVector(offset,drive/gap);attack.driveTraveled=(attack.driveTraveled||0)+drive}}

// After the lunge, keep pressing a retreating target (slower, a few metres at most) until the first strike connects.
if(!attack.confirmedTarget&&!attack.hit&&phase>lunge&&pose.strike===0&&quarry&&!quarry.dead&&!quarry.dormant&&!attack.homingCut){
 if(meleeEvading(quarry))attack.homingCut=true;
 else{const want=quarry.g.position.clone().sub(u.g.position);if(!isSpace())want.y=0;const gap=want.length();
  if(gap>.01){want.normalize();const angle=attack.direction.angleTo(want);if(angle>1e-4)attack.direction.lerp(want,Math.min(1,dt*MELEE_TURN/angle)).normalize();
   const press=Math.min(Math.max(0,attack.combo.bunker?gap-5.3:gap-meleeStopDistance(attack.combo)-meleeStandoff(quarry,attack.combo)),dt*MELEE_CHASE,MELEE_CHASE_MAX-(attack.chased||0));if(press>0){u.g.position.addScaledVector(attack.direction,press);attack.chased=(attack.chased||0)+press}}}
}
resolveMeleeApproach(u,start,attack.victim);
attack.moved+=step;
resolveMeleeCollision(u,start,u.collisionRadius||(u.g.userData.skinnedLegion?3.3:2.8),attack.victim);
if(isSpace()&&attack.victim&&!attack.victim.dead){const delta=attack.victim.g.position.clone().sub(u.g.position);attack.spacePitch=THREE.MathUtils.clamp(Math.atan2(delta.y,Math.max(.01,Math.hypot(delta.x,delta.z))),-.9,.9)}
/* 2026-12-21 user (commercial-level melee): on the ground a cut that has already landed makes the target crouch (a mole drops its torso by
   about 1.2-1.5 m), and the next cut used to pass over it. Once a strike has landed, the arms aim down at the target's torso as it sinks, by
   the same shoulder pivot the space aim uses (arms only; the body and the feet stay where they are). */
else if(!isSpace()&&attack.wi===4&&attack.torso0!=null&&attack.victim&&!attack.victim.dead){ /* weapon 4 (knife, axe, pile): the saber's second cut is a level sweep that already meets a sinking torso, and aiming it down made the mole's saber miss vs a standard (2026-12-21) */const drop=Math.max(0,attack.torso0-partPoint(attack.victim,'torso').y);
 const gap=Math.max(2,Math.hypot(attack.victim.g.position.x-u.g.position.x,attack.victim.g.position.z-u.g.position.z));attack.groundPitch=-THREE.MathUtils.clamp(Math.atan2(drop,gap),0,.45)}
const facing=attack.victim&&!attack.victim.dead&&u.g.position.distanceTo(attack.victim.g.position)<18?attack.victim.g.position.clone().sub(u.g.position).setY(0).normalize():attack.direction;
let thrustYaw=0;
if((attack.combo.bunker||u.frame==='grendel'&&attack.combo.lance&&pose.strike===2)&&attack.victim&&!attack.victim.dead){const edge=legionRigModule?.meleeBlade(u,attack.wi);if(edge){const lane=u.g.worldToLocal(edge.hilt.clone()).x,gap=Math.hypot(attack.victim.g.position.x-u.g.position.x,attack.victim.g.position.z-u.g.position.z);thrustYaw=MeleeContact.thrustFacingOffset(lane,gap);if(attack.combo.lance)thrustYaw*=THREE.MathUtils.smoothstep(phase*attack.combo.strikes-2,0,.34)}}
if(u.frame==='grendel'&&(attack.combo.bunker||attack.combo.lance)){const f=phase*attack.combo.strikes;if(attack.combo.bunker)thrustYaw*=THREE.MathUtils.smoothstep(f,0,.35);thrustYaw*=1-THREE.MathUtils.smoothstep(f,attack.combo.strikes-.18,attack.combo.strikes)}
const faceYaw=Math.atan2(-facing.x,-facing.z)+thrustYaw;
if(u.frame==='grendel'&&attack.combo.variant==='long_axe'){
 const f=phase*attack.combo.strikes,turnIn=THREE.MathUtils.smoothstep(f,0,.48),turnOut=1-THREE.MathUtils.smoothstep(f,attack.combo.strikes-.32,attack.combo.strikes);
 // Second cut = a full pivot turn on the left foot into the same level cut (2026-11-14 user: spin round on one foot like
 // an armored trooper's turn, no need for a vertical chop). The turn ends just before the contact (0.56 of the strike),
 // so the accepted two-hand pose and hit geometry are unchanged; the pivot offset returns to zero with the turn.
 const sp=f-1,spin=!attack.combo.lance&&sp>0&&sp<1?-Math.PI*2*THREE.MathUtils.smoothstep(sp,.02,.5):0,base=faceYaw-1.05*turnIn*turnOut,px=-1.7;
 const pivotStart=u.g.position.clone();if(attack.spinOff)u.g.position.sub(attack.spinOff);const pivotBase=u.g.position.clone();
 attack.spinOff=spin?new V(px*(Math.cos(base)-Math.cos(base+spin)),0,-px*(Math.sin(base)-Math.sin(base+spin))):null;
 if(attack.spinOff)u.g.position.add(attack.spinOff);
 resolveMeleeCollision(u,pivotStart,u.collisionRadius||3.3,attack.victim);
 attack.spinOff=spin?u.g.position.clone().sub(pivotBase):null;
 u.g.rotation.y=base+spin;
}else u.g.rotation.y=faceYaw;
const airborne=u===player?altitude>flightGroundHeight+.05:(u.mobilityLeft||0)>0,hovering=u===player?hoverActive:!airborne&&u.g.position.y>.1,opening=attack.boostDash&&phase<(attack.combo.bunker?.55:.40)/attack.combo.strikes?Math.sin(Math.PI*phase*attack.combo.strikes/(attack.combo.bunker?.55:.40)):0;
legionRigModule?.updateLegionRig(u,0,hovering,airborne,0,{space:isSpace(),groundHeight:u===player?flightGroundHeight:u.flightPack&&u.flightState?.grounded?u.flightState.altitude:(mapLayout.terrain?.height(u.g.position.x,u.g.position.z)??0),weapon:attack.wi,meleePhase:phase,quickBoost:Math.max(opening,attack.spinOff?Math.sin(Math.PI*THREE.MathUtils.clamp((phase*attack.combo.strikes-1-.02)/.48,0,1)):0)}); // verniers fire through the pivot turn (2026-11-14 user)
const bladeAt=u.playerTransformer&&attack.wi===4
 ? elapsed=>window.PlayerTransformer.meleeBlade(u,elapsed)
 : ()=>legionRigModule?.meleeBlade(u,attack.wi);
let blade=bladeAt(attack.elapsed),leftBlade=u.dualWield?legionRigModule?.meleeBlade(u,attack.wi,'offhand'):null;
if((pose.active||(u.blackHeavy&&pose.strike>0&&pose.strikePhase>=.2&&attack.hits.has(0)))&&!attack.hits.has(pose.strike)&&blade&&attack.recoverAt==null)
{
const victims=attack.confirmedTarget?[attack.confirmedTarget]:u.enemy?[player,...allies]:targets;
const currentElapsed=attack.elapsed,firstElapsed=attack.previous&&attack.previousElapsed!=null?attack.previousElapsed:currentElapsed,steps=Math.min(8,Math.max(1,Math.ceil((currentElapsed-firstElapsed)*120))),samples=[];
const displayPose=elapsed=>{const p=elapsed/attack.duration,boost=attack.boostDash?MeleeMotion.openingBoost(attack.combo,p):0;legionRigModule.updateLegionRig(u,0,hovering,airborne,0,{space:isSpace(),groundHeight:u===player?flightGroundHeight:u.flightPack&&u.flightState?.grounded?u.flightState.altitude:(mapLayout.terrain?.height(u.g.position.x,u.g.position.z)??0),weapon:attack.wi,meleePhase:p,quickBoost:boost});return{elapsed,fraction:currentElapsed===firstElapsed?1:(elapsed-firstElapsed)/(currentElapsed-firstElapsed),blade:bladeAt(elapsed),left:u.dualWield?legionRigModule.meleeBlade(u,attack.wi,'offhand'):null}};
// Sample the real skeleton curve, never the straight chord between two blades.
for(let i=0;i<=steps;i++)samples.push(displayPose(firstElapsed+(currentElapsed-firstElapsed)*i/steps));
blade=samples.at(-1).blade;leftBlade=samples.at(-1).left;
for(const victim of victims){
if(victim===u||victim.dead||victim.dormant||meleeEvading(victim))continue; /* 2027-01-01 dodge A: melee contact cannot land on an evading victim (player 0.35s / enemy-ally 0.15s); projectiles and beams use other hit paths and still land */
const center=partPoint(victim,'torso'),candidates=[],hull=meleeHull(victim)?meleeBoxes(victim):null;
const sweepFrom=new Map(); /* the same hand's same edge in the sample before, for the sweep between samples (2026-12-22: a cut that is deep in the armour only between two samples was lost at 15 FPS) */
samples.forEach((sample,si)=>{for(const bladeEdge of MeleeMotion.strikeHands(attack.combo,pose.strike).map(side=>side==='left'?sample.left:sample.blade)){if(!bladeEdge)continue;const left=bladeEdge===sample.left;(bladeEdge.segments||[bladeEdge]).forEach((edge,seg)=>{sweepFrom.set(si+'|'+left+'|'+seg,edge);if(hull){candidates.push({edge,sample,left,si,seg});return}const near=new THREE.Line3(edge.hilt,edge.tip).closestPointToPoint(center,true,new V());if(near.distanceToSquared(center)>36)return;candidates.push({edge,sample,left,si,seg})})}});
if(!candidates.length)continue;
let armor=null,contact=null,chosen=null,pool=candidates;
// A wall in front of one blade must not cancel the other blade (2026-12-21 Beck: right blade walled, left blade on the armor, finisher lost). Pick again without the walled blade.
for(let tries=0;tries<3&&pool.length;tries++){const candidates=pool;armor=null;contact=null;chosen=null;
if(hull){for(const candidate of candidates){const point=bladeBoxContact(candidate.edge,hull);if(point){chosen=candidate;contact=point;break}}}
else if(victim.g.userData.skinnedLegion){armor=legionRigModule.meleeArmorPath(victim,candidates.map(c=>c.edge),attack.combo.penetration);if(armor){chosen=candidates[armor.sampleIndex];contact=armor.point}
 else if(legionRigModule.meleeArmorContact)for(const candidate of candidates){const before=candidate.si>0?sweepFrom.get((candidate.si-1)+'|'+candidate.left+'|'+candidate.seg):null;if(!before)continue;const inStrike=sm=>{const q=MeleeMotion.sample(attack.combo,sm.elapsed/attack.duration);return q.active&&q.strike===pose.strike};if(!inStrike(samples[candidate.si-1])||!inStrike(candidate.sample))continue; /* both ends inside this strike's active window */const swept=legionRigModule.meleeArmorContact(victim,candidate.edge,attack.combo.penetration,before);if(!swept)continue;
  /* the straight chord between two samples only says where to look: confirm on the real skeleton between them (Beck 2026-12-22: only a real-rig contact of 0.70 m or more counts) */
  const e0=samples[candidate.si-1].elapsed,e1=candidate.sample.elapsed;let found=null;for(let k=1;k<8&&!found;k++){const d=displayPose(e0+(e1-e0)*k/8),real=candidate.left?d.left:d.blade,edge=real&&(real.segments||[real])[candidate.seg];if(!edge)continue;const hit=legionRigModule.meleeArmorContact(victim,edge,attack.combo.penetration);if(hit)found={hit,chosen:{...candidate,edge:{hilt:edge.hilt.clone(),tip:edge.tip.clone()},sample:d,wallFrom:edge.hilt.clone()}}}
  if(!found){displayPose(currentElapsed);continue}armor=found.hit;chosen=found.chosen;contact=found.hit.point;break}} /* no sample alone is deep enough: sweep each hand from its sample before (the same edge, interpolated) */
else for(const candidate of candidates){const near=new THREE.Line3(candidate.edge.hilt,candidate.edge.tip).closestPointToPoint(center,true,new V());if(near.distanceTo(center)<=2.5){chosen=candidate;contact=near;break}}
if(!contact)break;if(!segmentWorldHit(chosen.wallFrom||chosen.edge.hilt,contact,victim.id))break; /* a swept contact is walled from the hilt where it was at the contact, not at the sample end (Beck 2026-12-22) */const walled=chosen.left;pool=pool.filter(c=>c.left!==walled);contact=null}
if(!contact)continue;
attack.elapsed=chosen.sample.elapsed;phase=attack.elapsed/attack.duration;pose=MeleeMotion.sample(attack.combo,phase);const displayed=displayPose(attack.elapsed);blade=displayed.blade;leftBlade=displayed.left;const strikeBlade=chosen.left?leftBlade:blade;if(armor)armor.fraction=chosen.sample.fraction;
resolveMeleeHit(u,attack,pose,victim,contact,{armor,chosen,leftBlade,strikeBlade,candidates,hull,center,displayed});
break;
}
}
/* 2026-12-30 close-whiff fan insurance: some frame/weapon pairs (mole saber) stop at followSpacing
   yet the blade geometry never reaches the armor, so every swing whiffed at every distance. Late in the
   active window, a target inside the front fan (inner radius 0, +-60 deg, within stop+standoff+1 m,
   height diff <=3 m, no wall between, not evading) counts as hit. Blade contact still wins when it lands. */
if(pose.active&&pose.strikePhase>.55&&!attack.hits.has(pose.strike)&&attack.recoverAt==null&&attack.victim&&!attack.victim.dead&&!attack.victim.dormant&&!meleeEvading(attack.victim)){
 const fv=attack.victim,to=fv.g.position.clone().sub(u.g.position);if(!isSpace())to.y=0;const fd=to.length();
 const facing=new V(0,0,-1).applyAxisAngle(new V(0,1,0),u.g.rotation.y);
 if(fd<=meleeStopDistance(attack.combo)+meleeStandoff(fv,attack.combo)+1&&Math.abs(u.g.position.y-fv.g.position.y)<=3&&fd>1e-4&&facing.dot(to.clone().multiplyScalar(1/fd))>=.5&&!segmentWorldHit(u.g.position.clone().add(new V(0,5,0)),partPoint(fv,'torso'),fv.id)){
  resolveMeleeHit(u,attack,pose,fv,partPoint(fv,'torso'),{assist:true,tangent:attack.direction,leftBlade});
 }
}
if(!attack.hit&&pose.strike>0&&attack.recoverAt==null&&(attack.homingCut||!attack.victim||attack.victim.dead||(meleeHull(attack.victim)?meleeGap(u,attack.victim):u.g.position.distanceTo(attack.victim.g.position))>attack.combo.spacing+meleeStandoff(attack.victim,attack.combo)+2.5))attack.recoverAt=attack.elapsed+MELEE_RECOVERY; // the target got away: stop swinging at air (a target still in front keeps the combo)
if(attack.recoverAt!=null&&attack.elapsed>=attack.recoverAt){meleeEndKnockBack(attack);if(attack.restAfter)u.meleeRestUntil=Math.max(u.meleeRestUntil||0,time+attack.restAfter);releaseMeleeLink(attack);u.melee=null;if(u===player){meleeTimer=0;if(meleeCinema)meleeCinema.endAt=Math.min(meleeCinema.endAt,meleeCinema.age)}continue}
if(pose.active&&blade&&attack.recoverAt==null&&(u===player||u.g.position.distanceToSquared(player.g.position)<14400))
{
const swingingHands=MeleeMotion.strikeHands(attack.combo,pose.strike);
if(swingingHands.includes('right'))
meleeEffects?.trace(attack,pose.strike,blade,attack.combo);
if(leftBlade&&swingingHands.includes('left'))
meleeEffects?.trace(attack.offhandTrace||=( {} ),pose.strike,leftBlade,attack.combo)
}
attack.previous=pose.active?blade:null;attack.previousLeft=pose.active?leftBlade:null;attack.previousElapsed=pose.active?attack.elapsed:null;
if(attack.elapsed>=attack.duration)
{
meleeEndKnockBack(attack);if(attack.restAfter)u.meleeRestUntil=Math.max(u.meleeRestUntil||0,time+attack.restAfter);releaseMeleeLink(attack);u.melee=null;
if(u===player)
meleeTimer=0
}
}
}
function resolveMeleeApproach(u,start,victim){
 if(!victim||victim.dead||victim.dormant||Math.abs(u.g.position.y-victim.g.position.y)>6)return;
 const movement=u.g.position.clone().sub(start).setY(0),offset=start.clone().sub(victim.g.position).setY(0),radius=(u.melee?Math.max(2.4,meleeStopDistance(u.melee.combo)):3.2)+meleeStandoff(victim,u.melee?.combo);
 const length=movement.lengthSq();if(length<1e-10)return;
 const inward=offset.dot(movement),c=offset.lengthSq()-radius*radius;if(inward>=0)return;
 let t=0;if(c>0){const discriminant=inward*inward-length*c;if(discriminant<0)return;t=(-inward-Math.sqrt(discriminant))/length;if(t<0||t>1)return}
 const contact=start.clone().addScaledVector(movement,t),normal=contact.clone().sub(victim.g.position).setY(0).normalize(),remaining=movement.multiplyScalar(1-t);
 remaining.addScaledVector(normal,-Math.min(0,remaining.dot(normal)));contact.add(remaining);
 u.g.position.x=contact.x;u.g.position.z=contact.z;
}
