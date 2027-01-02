// Combat: weapons and firing, hit parts, targeting and locks, damage, beams and charge shots, secondary fire, poise/stagger, hit reactions, wrecks.
// Moved verbatim from index.html's inline script (refactor stage 3, 2026-11-30). Classic script loaded just
// before it, so these stay global functions and read the inline script's top-level state at call time.
function sniperHasClearShot(t){if(!player||!t||t.dead||t.dormant)return false;const origin=legionRigModule?.weaponMuzzle(player,2,'right',true)||player.g.localToWorld(new V(2.5,4.3,-5)),part=t.warship?'bridge':t.parts?playerAimPart(t):'torso',point=partPoint(t,part),obstruction=segmentWorldHit(origin,point,t.id);return !obstruction||obstruction.distance>=origin.distanceTo(point)-.05}
function interceptTime(origin,point,velocity,speed){
 const r=point.clone().sub(origin),a=velocity.lengthSq()-speed*speed,b=2*r.dot(velocity),c=r.lengthSq();
 if(Math.abs(a)<1e-8)return b<0?Math.min(3,-c/b):0;
 const discriminant=b*b-4*a*c;if(discriminant<0)return 0;const root=Math.sqrt(discriminant),times=[(-b-root)/(2*a),(-b+root)/(2*a)].filter(t=>t>0&&t<=3);return times.length?Math.min(...times):0;
}
function bossHitRadius(u){if(!(u.landBoss||u.mobileBoss))return 0;if(!u.hitR){const s=new THREE.Box3().setFromObject(u.g).getSize(new V());u.hitR=THREE.MathUtils.clamp(Math.max(s.x,s.z)*.32,12,26)}return u.hitR}
function targetSpheres(u){const p=u.g.position;if(u.warship)return [];if(u.drone)return [[p.clone(),2.9]];if(u.fixedSpheres)return u.fixedSpheres;
 if(u.landBoss||u.mobileBoss)return [[partPoint(u,'torso'),bossHitRadius(u)]];
 if(u.type==='tower'){u.hitH||=Math.max(12,new THREE.Box3().setFromObject(u.g).getSize(new V()).y);const n=Math.max(2,Math.round(u.hitH/7)),out=[];for(let i=0;i<n;i++)out.push([p.clone().add(new V(0,4+(u.hitH-8)*i/(n-1),0)),7.5]);return out}
 if(u.type==='tank')return [[p.clone().add(new V(0,3,0)),4.5]];return [[p.clone().add(new V(0,3,0)),8]]}
function damageAsteroid(c,damage,point){
 const rock=c?.asteroid;if(!rock||rock.hp<=0)return;
 rock.hp-=damage;
 if(rock.hp>0)return;
 rock.slot.visible=false;
 const index=worldColliders.indexOf(c);if(index!==-1)worldColliders.splice(index,1);
 burst(point,18,.75);
}
function projectileImpact(s,start,end){
 const wall=segmentWorldHit(start,end),length=start.distanceTo(end),ray=new THREE.Ray(start,end.clone().sub(start).normalize());
 let first=wall?{point:wall.point,distance:wall.distance,collider:wall.collider,u:targets.find(u=>u.id===wall.collider.id&&!u.dead&&!u.dormant),part:wall.part||'torso'}:null;
 for(const u of targets){if(u.dead||u.dormant||u.warship)continue; // Ship triangles were tested by segmentWorldHit.
  if(u.frame==='grendel'){const h=legionRigModule?.unitRayHit(u,ray,length);if(h&&(!first||h.distance<first.distance))first=h;continue}const packHit=FlightPackEnemies.rayHit(u,ray,length);if(packHit&&(!first||packHit.distance<first.distance))first=packHit;
  const part=u===s.t?s.part:'torso',center=u.type==='mech'?partPoint(u,part):u.drone?u.g.position.clone():u.g.position.clone().add(new V(0,3,0));if(u.type==='tower'||u.fixedSpheres){let q=null;for(const [c,r] of targetSpheres(u)){const sp=new THREE.Sphere(c,r),x=sp.containsPoint(start)?start.clone():ray.intersectSphere(sp,new V());if(x&&(!q||x.distanceTo(start)<q.distanceTo(start)))q=x}if(q){const distance=q.distanceTo(start);if(distance<=length&&(!first||distance<first.distance))first={u,part,point:q,distance}}continue}
  const radius=u.type==='mech'?(part==='head'?1.65:part==='left'||part==='right'?1.9:3.15):u.type==='tank'?4.5:u.drone?2.9:8;
  const sphere=new THREE.Sphere(center,radius*(u.type==='mech'?(u.g.scale.x||1):1)),point=sphere.containsPoint(start)?start.clone():ray.intersectSphere(sphere,new V());
  if(!point)continue;const distance=point.distanceTo(start);
  if(distance<=length&&(!first||distance<first.distance))first={u,part,point,distance};
 }return first;
}
function holdingDefeatedLock(){return !!target?.dead&&defeatedLock?.active(target)}
function tickDefeatedLock(dt){if(!holdingDefeatedLock()){defeatedLock?.cancel();return}const fx=target.fx,waiting=!!fx&&!fx.exploded&&(fx.kind==='kneel'||fx.kind==='blackfall'||fx.kind==='blow');if(defeatedLock.tick(dt,!!window.ChainDetonations?.state(target)?.finalEmitted,waiting))chooseTarget()}
function isSecondaryWeapon(i){return i===6||i===7||i===3}
function fireSecondary(i=player?.loadout.find(w=>isSecondaryWeapon(w))){if(!isSecondaryWeapon(i))return false;if(!player||paused||over||titleActive||time<(player.secondaryReadyAt||0)||weaponLost(player,i))return false;const before=magazines?.[i]?.n;shoot(player,target,i);if(magazines[i].n===before)return false;player.secondaryReadyAt=time+weapons[i].rate;return true}
function saberBeamOwner(unit,hand){return `${unit.id||unit.g?.uuid||unit.frame||'unit'}:${hand}`}
function updateSaberBeams(unit,index,dt=0){const fx=window.Fx;if(!fx)return;for(const hand of ['right','offhand'])fx.hideSaberBeam(saberBeamOwner(unit,hand));if(index!==5||unit.dead||unit.disarmed)return;const hands=legionRigModule?.dualFor?.(unit,5)?['right','offhand']:['right'];for(const hand of hands){const blade=legionRigModule?.meleeBlade(unit,5,hand);fx.saberBeam(saberBeamOwner(unit,hand),blade?.hilt,blade?.tip,dt)}}
function updateSceneSaberBeams(dt){const story=window.StageStory?.state();for(const u of [player,...allies,...targets]){if(!u?.g?.userData?.skinnedLegion)continue;const rig=u.g.userData.skinnedLegion,carloScene=story?.id?.startsWith('carlo')&&u.frame==='carlo'&&u.isAce,held=u===player?(window.AceDuel?.active?.()?5:weapon):carloScene?(story.id==='carlo6out'?-1:5):(u.melee?.wi??rig.selectedWeapon??u.g.userData.selectedWeapon??-1);updateSaberBeams(u,held,dt)}}
function queueDestruction(u,priority=false){if(!window.ChainDetonations)return;const base=u.g.position.clone(),center=u.g.userData.targetCenter?.clone()||new V(0,4,0),
// Bind-space rule (browser_all_stage_reinforcements): a kill must not pay per-vertex bounds work. Rigged
// units cache their destruction size at attach/spawn (userData.destroySize); a skinned unit without a cache
// takes the standard size. Only non-skinned targets (ships, structures) are still measured here.
cachedSize=u.g.userData.destroySize,
size=cachedSize?new V(cachedSize[0],cachedSize[1],cachedSize[2]):(()=>{let skinned=false;u.g.traverse(o=>{if(o.isSkinnedMesh)skinned=true});return skinned?new V(4,7,3):new THREE.Box3().setFromObject(u.g).getSize(new V())})(),spots=[[-.35,.05,.2],[.35,.15,-.1],[-.15,.35,-.2],[.25,-.12,.15],[0,.24,.3],[0,0,0]],scale=THREE.MathUtils.clamp(Math.max(size.x,size.z)/8,.75,5);
const started=ChainDetonations.start(u,i=>{const a=spots[i],local=center.clone().add(new V(a[0]*size.x,a[1]*size.y,a[2]*size.z));if(u.type!=='mech'){u.g.updateMatrixWorld(true);return u.g.localToWorld(local)}return u.g.position.clone().add(local.applyAxisAngle(new V(0,1,0),u.g.rotation.y))},scale,priority);if(!started)burst(base.clone().add(center),3,.35)}
function burst(pos,n=30,scale=1,linger=false)
{
shake=Math.min(1.3,shake+.3*scale);
// Effect-art blasts (explosion-sprites.js); a landing's small dust burst (scale .3) keeps the old puffs.
if(window.Blasts&&scale>.3){if(scale>=.75)Blasts.explode(pos,scale,{linger});else Blasts.puff(pos,scale*1.4);if(scale>=.55)sfx(scale>=1.2?'blastHeavy':'blast',pos);return}
if(!effectPool)
return;
if(coarseDeviceGlobal)
n=Math.min(n,10);
const palette=[['spark-amber',0xffe5a2],['spark-orange',0xfa843f],['spark-smoke',0x484a3e]];
for(
let i=0
;i<n;i++)
{
const key=linger&&i%3===2?'wreck-smoke':palette[i%3][0],m=effectPool.acquire(key,()=>
{
const material=key==='wreck-smoke'?createStandardMaterial({color:0x5d5951,transparent:true,opacity:.6,depthWrite:false},true):effectMaterials[key];
const mesh=createGameMesh(effectGeometry,material);
mesh.castShadow=false;
mesh.receiveShadow=false;
scene.add(mesh);
return mesh
}
);
if(!m)
continue;
const radius=(.3+rnd()*1.5)*scale;
m.position.copy(pos);
m.scale.setScalar(radius);
const smoke=linger&&i%3===2,life=smoke?2+rnd():.5+rnd()*1.3;
if(smoke)
m.material.opacity=.6;
effects.push({m,v:new V((rnd()-.5)*(smoke?5:25),smoke?3:4+rnd()*20,(rnd()-.5)*(smoke?5:25)).multiplyScalar(scale),life,max:life,smoke:i%3===2,wreckSmoke:smoke})
}
const blast=effectPool.acquire('blast',()=>
{
const mesh=createGameMesh(new THREE.SphereGeometry(1,12,8),effectMaterials.blast);
mesh.castShadow=false;
mesh.receiveShadow=false;
scene.add(mesh);
return mesh
}
);
if(blast)
{
blast.position.copy(pos);
blast.scale.setScalar(1);
blast.material.opacity=.42;
effects.push({m:blast,v:new V(),life:linger?.6:.16,max:linger?.6:.16,blast:true,scale:3.4*scale})
}
if(scale>=.55)
sfx(scale>=1.2?'blastHeavy':'blast',pos)
}
function partPoint(u,part='torso'){if(part==='pack'&&u.flightPack)return FlightPackEnemies.packPoint(u);if(u.warship&&window.FleetRuntime?.partPoint)return window.FleetRuntime.partPoint(u,part==='torso'?'bridge':part);const actual=legionRigModule?.unitPartPoint?.(u,part);if(actual)return actual;if(u.g.userData.targetCenter)return u.g.localToWorld(u.g.userData.targetCenter.clone());if(u.g.userData.customFrame){const d=u.g.userData,n=part==='head'?d.head:part==='left'?d.forearms[1]:part==='right'?d.forearms[0]:d.torso;if(n){u.g.updateMatrixWorld(true);return n.getWorldPosition(new V())}}const p={head:[0,7.5,0],left:[-2.2,5,0],right:[2.2,5,0],torso:[0,4.8,0]}[part]||[0,4.8,0];return u.g.localToWorld(new V(...p))}
// Which part a shot at this point hits (2026-12-09 user: decide the damaged part by where the shell lands; the head only above the shoulders).
// Heights and widths come from the unit's own part points, so every machine, size and facing use the same rule. A part already lost counts as the torso.
function hitPartAt(u,point){if(!u?.parts||!point||u.warship)return null;const L=partPoint(u,'left'),R=partPoint(u,'right'),T=partPoint(u,'torso'),H=partPoint(u,'head'),across=L.clone().sub(R);across.y=0;const half=across.length()/2,rise=H.y-T.y;if(half<.1||rise<.1)return null;across.normalize();
 const lateral=point.clone().sub(T).dot(across),y=point.y,shoulder=T.y+.65*rise,armLow=T.y-1.3*rise;let part='torso';
 if(Math.abs(lateral)>.57*half&&y>armLow&&y<H.y+rise)part=lateral>0?'left':'right';else if(y>shoulder)part='head';
 return u.parts[part]?.hp>0?part:'torso'}
// A shot that arrives with only its origin (boss cannons, missiles, blasts) still has a direction: the point where that line enters the body is the near edge of the
// torso, at the height the line has there, with a little scatter. From the side it wears the near arm, from steeply above the head, from the front or back the torso.
function shotPartFromSource(source){if(!source?.isVector3||!player?.parts)return null;const T=partPoint(player,'torso'),H=partPoint(player,'head'),L=partPoint(player,'left'),R=partPoint(player,'right'),half=Math.hypot(L.x-R.x,L.z-R.z)/2,rise=H.y-T.y;if(half<.1||rise<.1)return null;
 const dx=source.x-T.x,dz=source.z-T.z,dist=Math.hypot(dx,dz);if(dist<.5)return null;const slope=(source.y-T.y)/dist,r=half*1.15,jx=(rnd()-.5)*.7*half,jy=(rnd()-.5)*1.4*rise;
 const at=new V(T.x+dx/dist*r-dz/dist*jx,T.y+slope*r+jy,T.z+dz/dist*r+dx/dist*jx);return hitPartAt(player,at)}
function scopeRayHit(){camera.updateMatrixWorld(true);const ray=new THREE.Ray(camera.position.clone(),camera.getWorldDirection(new V()).normalize()),hits=[];for(const u of targets){if(u.dead||u.dormant)continue;u.g.updateMatrixWorld(true);if(u.frame==='grendel'){const h=legionRigModule?.unitRayHit(u,ray);if(h)hits.push(h);continue}if(u.warship){const hit=warshipRayHit(u,ray);if(hit)hits.push(hit);continue}const packHit=FlightPackEnemies.rayHit(u,ray);if(packHit)hits.push(packHit);if(u.parts){for(const [part,radius] of [['head',u.g.userData.customFrame?1.15:1.35],['left',1.25],['right',1.25],['torso',2.15]]){if(!u.parts[part]||u.parts[part].hp<=0)continue;const point=ray.intersectSphere(new THREE.Sphere(partPoint(u,part),radius*(u.g.scale.x||1)),new V());if(point)hits.push({u,part,point,distance:point.distanceTo(ray.origin)})}}else{if(u.type==='tower'||u.drone||u.fixedSpheres){for(const [c,r] of targetSpheres(u)){const point=ray.intersectSphere(new THREE.Sphere(c,r),new V());if(point)hits.push({u,part:'torso',point,distance:point.distanceTo(ray.origin)})}}else{const radius=u.type==='tank'?5:u.type==='hangar'?16:5,center=u.g.position.clone().add(new V(0,u.type==='tank'?2:u.type==='hangar'?5:5,0)),point=ray.intersectSphere(new THREE.Sphere(center,radius),new V());if(point)hits.push({u,part:'torso',point,distance:point.distanceTo(ray.origin)})}}}hits.sort((a,b)=>a.distance-b.distance);const hit=hits[0];if(!hit)return null;const wall=segmentWorldHit(ray.origin,hit.point,hit.u.id);return wall&&wall.distance<hit.distance?null:hit}
function isMelee(i){return i===4||i===5}
function hasWeapon(u,i){return !!u&&(u.loadout?u.loadout.includes(i):i!==3||u.role==='support'||!!u.isAce)}
function weaponLost(u,i){return !hasWeapon(u,i)||!!(u.parts&&(u.parts.right.hp<=0&&i!==3&&i!==6&&i!==7||i===4&&['long_axe','machete'].includes(u.meleeVariant)&&!(u.frame==='grendel'&&u.meleeVariant==='machete')&&u.parts.left.hp<=0))}
function hitPart(u,part,amount){const p=u.parts&&u.parts[part];if(!p||p.hp<=0)return;if(part==='left'&&((u===player&&guardActive)||(u.enemy&&u.role==='guard')))sfx('shieldHit',u.g.position);p.hp=Math.max(0,p.hp-amount);if(p.hp===0){sfx('partBreak',u.g.position);p.nodes.forEach(n=>n.visible=false);legionRigModule?.setEquipmentWeapon(u,u===player?weapon:u.g.userData.selectedWeapon??0);const F=window.HitFeedback?HitFeedback.partBreak(HitFeedback.weight(u)):null;burst(partPoint(u,part),F?F.burstN:12,F?F.burstScale:.4);if(F){if(window.Blasts?.explode)Blasts.explode(partPoint(u,part),F.blastSize);shake=Math.max(shake,F.shake)}if(u===player){if(part==='left'){guardActive=false;$('guardButton').classList.remove('engaged');$('guardButton').setAttribute('aria-pressed','false');$('guardButton').style.opacity='.35'}radio('SYSTEM / 部位破壊',part==='head'?'頭部喪失。レーダー停止・射撃精度低下。':part==='right'?'右腕喪失。右手武器使用不能。肩キャノンは使用可能。':'左腕喪失。シールド防御が使用不能。');refreshPartHud()}else if(u===target)radio('TARGET / 部位破壊',u.id+'：'+partNames[part]+'を破壊。')}}
function partLockAvailable(){return !!(target&&!target.dead&&!target.dormant&&target.type==='mech'&&target.parts&&!scopeActive)}
function cycleAim(){if(!partLockAvailable())return;takeControl();const start=partOrder.indexOf(aimPart);for(let i=1;i<=partOrder.length;i++){const part=partOrder[(start+i)%partOrder.length];if(part==='torso'||target.parts[part]?.hp>0){aimPart=part;break}}refreshAimPicker()}
function shieldAvailable(){if(player?.hitReact?.kind==='knockdown')return false;if(typeof window!=="undefined"&&window.PlayerTransformer?.owns?.(player))return window.PlayerTransformer.guardReady(player)&&!player.fx&&!resupply&&!player.melee; /* the Grimoire guards only with its beam lance: the GLB on and both arms whole (#562). It never falls through to another frame's shield below. */if(weapon===4&&['long_axe','machete'].includes(player?.meleeVariant))return false;return !!player?.g.userData.skinnedLegion?.equipment?.shield&&player.parts.left.hp>0&&!((typeof isDual==='function'?isDual(player,weapon):!!player.dualWield&&[0,8,4,5].includes(weapon))&&!(weapon===4&&player.meleeVariant==='pile_bunker'))&&!player.fx&&!resupply}
function playerGuardBlend(){if(typeof window!=="undefined"&&window.PlayerTransformer?.guardCapable(player))return player.transformerAce.guardK||0;return player?.g.userData.skinnedLegion?.guardBlend||0} /* how far the guard is up: the rig's blend, or the Grimoire's lance guard */
function shieldDamage(amount,source){if(!guardActive||!shieldAvailable()||playerGuardBlend()<.65||!source)return amount;const toward=source.clone().sub(player.g.position).setY(0);if(toward.lengthSq()<.001)return amount;const forward=new V(0,0,-1).applyAxisAngle(new V(0,1,0),player.g.rotation.y);if(forward.dot(toward.normalize())<.35)return amount;sfx('shieldHit',player.g.position);return Math.round(amount*.35)}
function toggleGuard(){if(paused||over)return;if(!shieldAvailable()){if(window.PlayerTransformer?.owns?.(player))window.PlayerTransformer.lanceReady(player);/* says the lance is still loading, or asks for it again */return}takeControl();guardActive=!guardActive;sfx('servo');refreshGuardHud()}
function sparkPart(u,part){if(!effectPool||(coarseDeviceGlobal&&u.g.position.distanceToSquared(player.g.position)>8100))return;const p=partPoint(u,part),count=coarseDeviceGlobal?1:3;for(let i=0;i<count;i++){const key=i===0?'spark-amber':'spark-orange',m=effectPool.acquire(key,()=>{const mesh=createGameMesh(effectGeometry,effectMaterials[key]);mesh.castShadow=false;mesh.receiveShadow=false;scene.add(mesh);return mesh});if(!m)continue;m.scale.setScalar(.055);m.position.copy(p).add(new V((rnd()-.5)*.5,(rnd()-.5)*.4,(rnd()-.5)*.5));effects.push({m,v:new V((rnd()-.5)*9,rnd()*7,(rnd()-.5)*9),life:.14+rnd()*.2,max:.4})}if(rnd()<.28)beam(p,p.clone().add(new V((rnd()-.5)*1.2,rnd()*.8,(rnd()-.5)*1.2)),0xaeeaff,.025,.09)}
function startHitReaction(u,source,amount){if(!u?.g?.userData?.skinnedLegion||u.dead||u.fx)return false;if(u!==player&&amount>=50)u.duckUntil=Math.max(u.duckUntil||0,time+.9);const prev=u.hitReact;if(prev&&!prev.melee&&prev.kind!=='knockdown'&&amount<(prev.amount||0)&&prev.elapsed<prev.duration*.7){prev.velocity.multiplyScalar(.92);return true}const dir=u.g.position.clone().sub(source).setY(0);if(dir.lengthSq()<1e-5)dir.set(0,0,1).applyAxisAngle(new V(0,1,0),u.g.rotation.y);dir.normalize();const strength=Math.min(1.5,THREE.MathUtils.clamp(amount/90,.34,1.35)*(u===player?1.25:1)),impulse=THREE.MathUtils.clamp(amount/70,.45,7.5),old=prev?.velocity||new V();old.addScaledVector(dir,impulse);if(old.length()>8.5)old.setLength(8.5);u.hitReact={elapsed:0,duration:THREE.MathUtils.clamp(.22+amount/600,.24,.48),strength,dir,velocity:old,amount};return true}
function flinchCrouch(u){const r=u?.hitReact;if(!r||r.kind==='knockdown')return 0;const p=Math.min(1,r.elapsed/Math.max(.01,r.duration));return Math.sin(p*Math.PI)*Math.min(1,r.strength||0)}
function incomingShot(u){const c=u.g.position.clone().add(new V(0,4,0));for(const s of shots){if(!s.owner||s.owner.enemy||s.miss||!s.dir||!s.m)continue;const rel=c.clone().sub(s.m.position),along=rel.dot(s.dir);if(along<4||along>(s.speed||80)*.55)continue;if(rel.addScaledVector(s.dir,-along).length()<4.5)return s.dir}return null}
function guardTarget(t){const c=mapLayout?.objectiveConfig;return !!t&&c?.type==='guard'&&(c.targetIds||[]).includes(t.id)}
function beamHitPlayer(source,at,heavy){if(window.CarrierShowdown?.settling?.()||over||!player||player.dead||health<=0)return;const p=at?.clone?.()||player.g.position.clone().add(new V(0,5,0));if(time<beamFxCd)return;beamFxCd=time+.25;burst(p,heavy?18:11,heavy?.85:.55);sfx(heavy?'blastHeavy':'thud',p);shake=Math.max(shake,heavy?.9:.5);if(heavy){missileDown(source);return}if(time<beamFlinchCd||player.melee?.confirmedTarget||player.fx)return;if(startHitReaction(player,source||p,180)){beamFlinchCd=time+.9;addHitStop(.05)}}
function missileDown(source){if(window.CarrierShowdown?.settling?.()||over||!player||player.dead||health<=0||time<missileDownCd||player.melee?.confirmedTarget||player.fx)return;if(!startHitReaction(player,source||player.g.position,220))return;const r=player.hitReact;if(!r)return;Object.assign(r,MeleeMotion.impactResponse({finalStrike:true,space:isSpace(),style:'knife'}),{elapsed:0,melee:true,cutType:'diagonal',cutDirection:new V(1,0,0),space:isSpace(),hold:0});r.velocity.set(0,0,0);missileDownCd=time+r.duration+3;const at=player.g.position.clone().add(new V(0,4,0));burst(at,18,.9);shake=Math.max(shake,1);addHitStop(.1);sfx('blastHeavy',at)}
function advanceHitReactions(dt){for(const u of [player,...allies,...targets]){const k=u?.meleeKnock;if(k){if(u.dead||u.fx||(u===player&&health<=0)||isSpace()||k.lengthSq()<.4)u.meleeKnock=null;else{const before=u.g.position.clone();u.g.position.addScaledVector(k,dt);resolveWorldCollision(u.g.position,u.collisionRadius||3.3,before);k.multiplyScalar(Math.exp(-dt*5))}}}for(const u of [player,...allies,...targets]){const r=u.hitReact;if(!r||u.dead||u.fx){if(u.fx)u.hitReact=null;continue}if(meleeLinkOwner(u)){r.elapsed=Math.min(r.duration*.65,r.elapsed+dt);continue}if(u===player){r.elapsed+=dt;if(r.elapsed>=r.duration)u.hitReact=null;continue}const held=Math.min(dt,r.hold||0);r.hold=Math.max(0,(r.hold||0)-dt);const before=u.g.position.clone();u.g.position.addScaledVector(r.velocity,dt-held);if(isSpace())u.g.position.fromArray(RavenSpace.resolve(u.g.position.toArray(),before.toArray(),worldColliders,u.collisionRadius||3.3));else resolveWorldCollision(u.g.position,u.collisionRadius||(u.g.userData.skinnedLegion?3.3:2.8),before);r.velocity.multiplyScalar(Math.exp(-dt*7));r.elapsed+=dt;if(r.elapsed>=r.duration&&r.velocity.length()<.65)u.hitReact=null}}
function damage(u,d,part="torso",source=player.g.position,context={})
{
if(guardTarget(u)&&!context.byEnemy)return;
if(u&&u!==player&&!u.enemy)
{
damageSquad(u,d,part,source);
return
}
if(over||window.Deployment?.active()||!u||u.dead||u.dormant||u.withdrawing)
return;
if(u.warship&&window.FleetRuntime?.interceptDamage(u,d,part,source))return;
if(u.id==='NEREID-CORE'&&targets.some(t=>t.id.startsWith('OUTER-RELAY-')&&!t.dead))
{
showToast('先に要塞の動力炉2基を破壊してください');
return
}
if(relayShielded(u))
{
showToast('先に守備隊を一掃してください');
return
}
if(u.carrierCore)d*=window.AirCarrier?.coreScale?.(u)??1;
const held=context.held; /* 場面の間だけ止めた一撃を届ける時は、倍率も手応えの演出も当たった時に済んでいる */
if(!held)sfx('thud',u.g.position);
if(u.isAce&&!held)
{
if(part==='head')
d*=1.2;
else
if(part==='torso'&&u.parts.left.hp>0)
{
const toward=player.g.position.clone().sub(u.g.position).setY(0).normalize(),front=new V(0,0,-1).applyAxisAngle(new V(0,1,0),u.g.rotation.y);
if(front.dot(toward)>.3)
d*=u.hp>u.max*.55?.62:.83
}
if(u.dashLeft>0)
d*=.85
}
const cross=held?held.cross:crossfire(u,context.owner);
if(cross&&!held)
d*=1.25;
const followUp=held?held.followUp:inFollowUp(u)||u.isAce&&staggered(u),byPlayer=!context.owner||context.owner===player;
if(followUp&&!held)
d*=1.5;
// Down pursuit has weight (2026-11-08 direction note): a hit on a downed / broken machine stops play a beat longer, shakes harder and sounds heavier. No on-screen text.
if(!held&&followUp&&byPlayer&&u.type==='mech'&&time>=(u.followFeelAt||0)){u.followFeelAt=time+(context.melee?.05:.16);const F=window.HitFeedback?HitFeedback.hit(HitFeedback.weight(u),context):{shake:context.melee?.75:.45,hitStop:context.melee?.12:.07,burstN:context.melee?14:6,burstScale:context.melee?.7:.45};addHitStop(F.hitStop);shake=Math.max(shake,F.shake);sfx(context.melee?'partBreak':'shieldHit',u.g.position);burst(partPoint(u,part==='torso'?'torso':part),F.burstN,F.burstScale)}
if(part!=="torso")
hitPart(u,part,d);
if(!u.warship&&window.FleetRuntime?.interceptDamage(u,d,part,source))return;
if(window.CarloRuntime?.interceptDamage(u,d,source))return;
if(typeof aceInterceptDamage==='function'&&aceInterceptDamage(u,d,source,{...context,held:{cross,followUp}}))return;
u.hp-=d;
if(u.type==='mech'&&u.ai==='flanker')
u.evade=.65;
// Ranged hits fill every machine's gauge; melee hits also fill an ace's (an ordinary machine is knocked down by melee instead).
if(u.hp>0&&(!context.melee&&!meleeLinkOwner(u)||context.melee&&u.isAce))
addImpact(u,d/3*(cross?1.5:1)*(context.impactMultiplier||1));
if(d>=150&&!context.melee&&u.hp>0)
addHitStop(.05);
if(u.hp>0&&!u.fx)
startHitReaction(u,source,d);
if(u.hp<=0)
{
u.dead=true;
u.destroyedAt=time;u.defeatSource=source.clone();u.defeatAmount=d;
// Finishing beat (2026-11-08 direction note): only when the player finishes a downed / broken machine or an ace, 0.3 s of real time runs at quarter speed and the camera leans in low. Not on the mission's last kill (MissionClear has its own shot).
if(byPlayer&&u.type==='mech'&&(followUp||u.isAce)&&!(kills+1>=missionTotal&&(!missionObjective||mapLayout.objectiveConfig.type==='eliminate'))){finishSlow=FINISH_SLOW;finishFocus=u}
if(u===target)defeatedLock?.begin(u);
// Staged defeat (2026-11-11 user): a skinned mech staggers, drops to one knee, and only then
// explodes. Its detonation chain starts from explodeWreck at the end of the kneel (startDefeat
// below), not on the fatal hit. Everything else keeps the immediate chain.
const stagedDefeat=u.type==='mech'&&!u.isAce&&u.g.userData.skinnedLegion&&!(kills+1>=missionTotal&&(!missionObjective||mapLayout.objectiveConfig.type==='eliminate'));
// A boss that already blew up inside its own death scene (bork10out, carlo6out: u.cinematicDeath) gets no second
// explosion from the kill, the defeat or the mission clear (2026-11-29 user: one explosion settles it).
if(!stagedDefeat&&!u.cinematicDeath)queueDestruction(u,u===target);
if(!u.drone&&!u.noCount)
kills++;
if(!u.noCount)window.KillConfirm?.show(u.g.position,u.type==='mech'?9:4);
window.BattleVoice?.say('kill');
window.BattleVoice?.sayEnemy('down',u);
if(u.type!=='mech')
for(
let i=worldColliders.length-1
;i>=0;i--)
if(worldColliders[i].id===u.id)
worldColliders.splice(i,1);
if(u.captureFrame)
showToast('強奪機を行動不能にした。作戦成功後に回収できます');
if(u.type==='mech'&&!u.isAce)
advanceEnemyWave();
if(u.drone)
{
window.EnemyDrones.down(u)
}
else if(kills>=missionTotal&&(!missionObjective||mapLayout.objectiveConfig.type==='eliminate'))
{
missionOutcome='success';
defeatedLock?.cancel();
MissionClear.begin(u,source,d)
}
else
{
if(u.cinematicDeath){}
else if(u.g.userData.skinnedLegion&&startDefeat(u,d>=90&&rnd()<.65?'blow':'kneel',source))
{
burst(u.g.position.clone().add(new V(0,4,0)),6,.5)
}
else
{
queueDestruction(u);
charWreck(u);
u.g.rotation.z=.7;
if(!isSpace()&&!u.keepDeathAltitude)
u.g.position.y=-2
if(demoBattle&&u.type!=='mech')
{
u.g.rotation.z=0;
u.g.scale.y=u.type==='tank'?.35:.08;
u.g.position.y=-.15
}
}
}
if(u===target)
chooseTarget();
}
}
function chooseTarget(){if(scopeActive){defeatedLock?.cancel();target=null;return}if(holdingDefeatedLock())return;let live=targets.filter(lockable);live=lockPrefer(live);live.sort((a,b)=>a.g.position.distanceTo(player.g.position)+(a.drone?70:0)-b.g.position.distanceTo(player.g.position)-(b.drone?70:0));const next=live[0]||null;target=next;manualLock=false}
function bossShielded(){return targets.some(t=>t.id.startsWith('OUTER-RELAY-')&&!t.dead)}
function lockable(t){return !!t&&!t.dead&&!t.dormant&&t.g?.visible!==false&&!(typeof guardTarget==="function"&&guardTarget(t))&&!(t.enemy&&!t.mobileBoss&&window.VesperBoss?.blocksLine?.(player.g.position,t.g.position))&&!(t.id==='NEREID-CORE'&&bossShielded())&&!(typeof relayShielded==='function'&&relayShielded(t))&&!(t.enemy&&window.StageGimmicks&&player&&t.g.position.distanceTo(player.g.position)>StageGimmicks.lockRange())}
/* Lock candidates (2026-12-19, ベック第1面の初見指摘): Tab used to pick targets 517 M away or behind a wall with no sign of it. A target is "shootable" when it is inside the
   selected weapon's effective range (melee weapons 4/5 are exempt: you close in on purpose) and the line from the player to its aim point is not blocked by the world.
   Tab, the auto lock and the kill re-lock prefer shootable targets; if none is, every lockable one stays selectable and the HUD says why (lockShootNote). */
const lockClearCache=new Map();
function lockClear(t){const part=t.warship?'bridge':t.parts?playerAimPart(t):'torso',c=lockClearCache.get(t.id);if(c&&c.part===part&&time-c.at<.2&&time>=c.at)return c.ok;let ok=true;try{const origin=player.g.position.clone().add(new V(0,4.3,0)),point=partPoint(t,part),hit=segmentWorldHit(origin,point,t.id);ok=!hit||hit.distance>=origin.distanceTo(point)-.05}catch(e){ok=true}lockClearCache.set(t.id,{at:time,part,ok});return ok}
function lockShootState(t){if(!player||!t||t.dead)return{inRange:true,clear:true,ok:true};const wr=weapon===4||weapon===5?Infinity:(weaponEffectiveRanges[weapon]||Infinity),inRange=t.g.position.distanceTo(player.g.position)<=wr,clear=lockClear(t);return{inRange,clear,ok:inRange&&clear}}
function lockShootNote(t){const s=lockShootState(t);return (s.inRange?'':' / 射程外')+(s.clear?'':' / 遮蔽中')}
function lockPrefer(list){const ok=list.filter(t=>lockShootState(t).ok);return ok.length?ok:list}
function nextTarget(){if(scopeActive)return;defeatedLock?.cancel();let live=lockPrefer(targets.filter(lockable));if(live.length){const next=live[(live.indexOf(target)+1)%live.length];if(next!==target)sfx('lock');target=next;manualLock=true}}
function beam(a,b,color,width=.15,life=.1){if(!beamPool)return;const dir=b.clone().sub(a),length=dir.length();if(length<1e-6)return;const m=beamPool.acquire('beam',()=>{const mesh=createGameMesh(beamGeometry,glow(color));mesh.castShadow=false;mesh.receiveShadow=false;scene.add(mesh);return mesh});if(!m)return;m.material.emissive.setHex(color);m.scale.set(width,length,width);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new V(0,1,0),dir.multiplyScalar(1/length));effects.push({m,v:new V(),life,max:life,beam:true})}
function playerAimPart(t){const part=auto?partOrder[Math.floor(time/5)%4]:aimPart;return part!=='torso'&&t.parts?.[part]?.hp<=0?'torso':part}
function sniperShotReveals(){sniperJamUntil=0;if(!baseAlert){baseAlert=true;alertTime=time;detectedBy='LYNX SHOT'}for(const enemy of targets)if(!enemy.dead&&!enemy.dormant&&enemy.g.position.distanceTo(player.g.position)<250){enemy.alert=true;enemy.sniperThreatUntil=time+8;enemy.aimTarget=player}}
function canChargeShot(){return !!player&&(player.frame==='lynx'||!!player.playerTransformer)&&weapon===2&&!weaponLost(player,2)&&!player.melee&&!player.fx&&!resupply&&!!window.ChargeBeam}
function chargeMuzzle(){return (typeof PlayerTransformer!=="undefined"&&PlayerTransformer.muzzle(player,2))||(cockpitViewActive()&&!scopeActive?legionRigModule?.cockpitWeaponMuzzle(player,2):null)||legionRigModule?.weaponMuzzle(player,2)||player.g.localToWorld(new V(2.5,4.3,-5))}
function chargeShot(u,t,k){if(!u||u.dead||!consumeShot(2))return false;u.braceUntil=time+1.1;if(u===player)sniperShotReveals();legionRigModule?.setEquipmentWeapon(u,2,{firing:true});if(u===player)syncCockpitWeapon();
 const a=chargeMuzzle();let aim;// The sniper's own autopilot aims at its target (as its ordinary shots do), not along the camera: the camera is not pointed at anything in the demo.
 if((scopeActive&&!(auto&&u===player&&u.frame==='lynx'))||!t||t.dead){const hit=scopeRayHit();aim=hit?hit.point.clone():a.clone().add(camera.getWorldDirection(new V()).multiplyScalar(500))}else aim=partPoint(t,t.warship?'bridge':t.parts?playerAimPart(t):'torso');
 const dir=aim.clone().sub(a).normalize(),far=a.clone().addScaledVector(dir,650),wall=segmentWorldHit(a,far,u.id),b=wall?a.clone().addScaledVector(dir,wall.distance):far,r=ChargeBeam.radii(k);
 const hits=ChargeBeam.pierce(a.toArray(),b.toArray(),targets.filter(x=>!x.dead&&!x.dormant&&x.g.visible&&!x.warship).map(x=>({u:x,at:partPoint(x,'torso').toArray(),radius:r.glow+(bossHitRadius(x)||x.collisionRadius||(x.type==='mech'?3.4:7))})));
 // A structure's collider is a box around it: the beam stops at its face, before the centre the pierce test uses, so the structure itself must still count as struck (2026-11-01: the stage 4 jammers never broke under charged shots).
 const wallUnit=wall?targets.find(x=>x.id===wall.collider.id&&!x.dead&&!x.dormant):null;if(wallUnit&&!hits.some(h=>h.u===wallUnit))hits.push({u:wallUnit,t:1,part:wall.part});
 const dmg=ChargeBeam.damage(k,weapons[2].dmg)*(scopeActive&&scopeTime>.4?1.35:1);u.aimTarget=t;
 for(const h of hits){const at=a.clone().lerp(b,h.t);damage(h.u,dmg,h.part||(h.u.warship?'bridge':'torso'),a.clone());burst(at,10,.9+k*.6)}
 if(wall){damageAsteroid(wall.collider,dmg,b);burst(b,8,.7+k*.5)}ChargeFx?.fire(a,b,k);if(scopeActive&&u===player){pitch=Math.min(pitch+.035*(.5+k),1.2)}sfx('beam',null,1);sfx('cannon',null,.8);if(k>=1)sfx('blastHeavy',null,.45);shake=Math.max(shake,.25+.35*k);u.g.userData.fireRecoil=1;try{navigator.vibrate?.(40)}catch{}
 return true}
function isDual(u,w){return !!(legionRigModule?.dualFor?legionRigModule.dualFor(u,w):u?.dualWield&&[0,8,4,5].includes(w))}
function clearWrecks(){if(!window.Fx||!window.ChainDetonations)return;for(const u of targets){if(!u.dead||u.wreckCleared||!u.g.visible||u.captureFrame||u.isAce||u.landBoss||u.mobileBoss||u.missionFinal)continue;if(u.fx&&!u.fx.exploded)continue;if(!ChainDetonations.state(u)?.finalEmitted&&time-(u.destroyedAt||0)<=4)continue;u.wreckClearAt??=time+.3;if(time<u.wreckClearAt)continue;
 u.wreckCleared=true;const box=new THREE.Box3().setFromObject(u.g),size=box.getSize(new V()),c=box.getCenter(new V());u.g.visible=false;if(!isSpace()){const ground=mapLayout.terrain?.height(c.x,c.z)??0;Fx.scorch(c,THREE.MathUtils.clamp(Math.max(size.x,size.z)*.6,4,18),ground)}}}
function clearWrecksForScene(){for(const u of targets){if(!u.dead||u.wreckCleared||!u.g.visible||u.warship||u.captureFrame||u.isAce||u.landBoss||u.mobileBoss||u.missionFinal)continue;
 u.wreckCleared=true;const box=new THREE.Box3().setFromObject(u.g),size=box.getSize(new V()),c=box.getCenter(new V());u.g.visible=false;window.Blasts?.explode?.(c,THREE.MathUtils.clamp(Math.max(size.x,size.z)/7,.8,1.6));if(!isSpace()&&window.Fx){const ground=mapLayout.terrain?.height(c.x,c.z)??0;Fx.scorch(c,THREE.MathUtils.clamp(Math.max(size.x,size.z)*.6,4,18),ground)}}}
function clearCombatEffectsForScene(){
 for(const shot of shots){if(shot.bolt)Fx?.releaseBolt(shot.bolt);if(shot.visualShot)Fx?.releaseShot(shot.visualShot);else if(shot.vis)MissileVisuals?.release(shot.m);else{scene.remove(shot.m);shot.m.geometry?.dispose();for(const m of Array.isArray(shot.m.material)?shot.m.material:[shot.m.material])m?.dispose?.()}}shots.length=0;
 for(let i=effects.length-1;i>=0;i--){const e=effects[i];if(!(e.enemyWeapon||e.enemyBolt||e.impact||e.clearOnSceneTransition||e.specialMissile||e.beam||e.smoke||e.wreckSmoke))continue; /* smoke too: wreck smoke from the fight hung over the movie's first second (2026-12-02) */if(e.fxBolt)Fx?.releaseBolt(e.fxBolt);else if(e.visualShot)Fx?.releaseShot(e.visualShot);else if(!MissileVisuals?.release(e.m)&&!SpaceRuntime?.releaseSpecialMissile(e.m)&&!effectPool?.release(e.m)&&!beamPool?.release(e.m)){scene.remove(e.m);e.m.geometry?.dispose();for(const m of Array.isArray(e.m.material)?e.m.material:[e.m.material])m?.dispose?.()}effects.splice(i,1)}
 meleeEffects?.clear?.();
 // 2026-11-28 user: the play space's effects must not remain in an event movie (and the movie's must not remain in play):
 // explosions and smoke, sparks and flashes, and ground scorch marks are cleared too.
 window.Blasts?.clear?.();window.Fx?.clearSprites?.();window.Fx?.clearScorch?.();
 // 2026-12-13 (B57 sweep): the player's missile support still on its way belongs to the fight too: its ground ring and the missiles not yet landed
 // hung through the whole movie and fell after it. game-support.js (a classic script loaded with this one) owns them.
 if(typeof clearSupportEffects==='function')clearSupportEffects();
 // 2026-12-13 (B59, same sweep): a shoulder-cannon shot still waiting for its cannon to swing down (cannonQueue, index.html) is a fight order too. The combat clock (time) stands
 // still in a movie, so the waiting shot hung through it, the cannon swung down at the end of the movie and one round came out that nobody asked for. Drop the orders and let
 // the cannons that were only called down fold back (a cannon that has already swung down keeps its own hold).
 if(typeof cannonQueue!=='undefined'){for(const q of cannonQueue){const r=q.u?.g?.userData?.skinnedLegion;if(r&&(r.cannonReady||0)<.9)r.cannonHold=0}cannonQueue.length=0}
}
// 2026-12-18 user (all stages): bullets and missiles from the fight stayed on screen in the clear movie. clearCombatEffectsForScene runs when the
// movie starts, but the frame that lands the last kill keeps running after it (other units' fire and launches later in that frame), and the movie
// never advances shots, so those rounds hung in the air for the whole movie. The movie calls this every frame: rounds, bolts and missiles of the
// fight go as soon as they appear. Explosions, smoke and scorch of the finale are left to the movie.
function isFightProjectile(e){return !!(e.enemyWeapon||e.enemyBolt||e.specialMissile||e.impact||e.beam||e.clearOnSceneTransition)}
function clearCombatProjectilesForScene(){
 for(const shot of shots){if(shot.bolt)Fx?.releaseBolt(shot.bolt);if(shot.visualShot)Fx?.releaseShot(shot.visualShot);else if(shot.vis)MissileVisuals?.release(shot.m);else{scene.remove(shot.m);shot.m.geometry?.dispose();for(const m of Array.isArray(shot.m.material)?shot.m.material:[shot.m.material])m?.dispose?.()}}shots.length=0;
 for(let i=effects.length-1;i>=0;i--){const e=effects[i];if(!isFightProjectile(e))continue;if(e.fxBolt)Fx?.releaseBolt(e.fxBolt);else if(e.visualShot)Fx?.releaseShot(e.visualShot);else if(!MissileVisuals?.release(e.m)&&!SpaceRuntime?.releaseSpecialMissile(e.m)&&!effectPool?.release(e.m)&&!beamPool?.release(e.m)){scene.remove(e.m);e.m.geometry?.dispose();for(const m of Array.isArray(e.m.material)?e.m.material:[e.m.material])m?.dispose?.()}effects.splice(i,1)}
}
window.clearCombatProjectilesForScene=clearCombatProjectilesForScene;
function updateCannonQueue(){for(let i=cannonQueue.length-1;i>=0;i--){const q=cannonQueue[i];if(q.u.dead||time-q.at>1.5){cannonQueue.splice(i,1);continue}if(legionRigModule.cannonReady(q.u)>=.9){cannonQueue.splice(i,1);const before=q.u===player?magazines?.[3]?.n:null;shoot(q.u,q.t&&!q.t.dead?q.t:target,3,q.ally);if(q.u===player&&magazines?.[3]?.n!==before)player.secondaryReadyAt=time+weapons[3].rate}}}
function shoot(u,t,wi,ally=false){if(u.dead||meleeStunned(u))return;if(ally&&u!==player)window.BattleVoice?.say('attack',u);if(u===player&&legionRigModule?.weaponSwapState(player).active)return;const freeAim=!ally&&u===player&&((scopeActive&&!(auto&&u.frame==='lynx'))||(!isMelee(wi)&&(!t||t.dead)));if((!t||t.dead)&&!freeAim&&!isMelee(wi)||(u===player&&resupply))return;if(weaponLost(u,wi)){if(u===player){radio('SYSTEM / WEAPON LOST',hasWeapon(u,3)?'右腕武装を喪失。搭載中の肩キャノンは使用可能。':'使用可能な手持ち武装を喪失。');if(auto&&hasWeapon(u,3))select(3)}return}if(u.melee||u.fx)return;if(wi===3&&legionRigModule?.cannonReady&&legionRigModule.cannonReady(u)<.9){legionRigModule.deployCannon(u);if(!cannonQueue.some(q=>q.u===u))cannonQueue.push({u,t,ally,at:time});return}if(u===player&&isMelee(wi)&&meleeStartBlocked(u,wi))return;/* a cut that cannot start is not paid for (#58) */if(u===player&&!consumeShot(wi))return;if(u===player&&u.frame==='lynx'&&wi===2){sniperShotReveals();u.braceUntil=time+.9}if(isMelee(wi)){beginMelee(u,t,wi,ally);return;}if(wi!==6&&wi!==7&&!(u===player&&wi===3)){legionRigModule?.setEquipmentWeapon(u,wi,{firing:true});if(u===player)syncCockpitWeapon()}const rayHit=freeAim?scopeRayHit():null;if(freeAim)t=rayHit?.u||null;let hit=freeAim?rayHit?.part||'torso':(!ally&&u===player&&t.parts)?playerAimPart(t):t?.warship?'bridge':'torso';if(t?.parts&&hit!=='torso'&&t.parts[hit].hp<=0)hit='torso';let inaccurate=u.parts&&u.parts.head.hp<=0,miss=inaccurate&&rnd()<.65;let w=weapons[wi],a=(typeof PlayerTransformer!=="undefined"&&PlayerTransformer.muzzle(u,wi))||(u===player&&!scopeActive&&wi!==6&&wi!==7&&wi!==3?legionRigModule?.cockpitWeaponMuzzle(u,wi):null)||legionRigModule?.weaponMuzzle(u,wi,'right',true)||u.g.localToWorld(new V(2.5,4.3,-5)),b=freeAim?(rayHit?rayHit.point.clone():a.clone().add(camera.getWorldDirection(new V()).multiplyScalar(400))):t.warship?partPoint(t,hit):t.type==='mech'||t.drone?partPoint(t,hit):t.g.position.clone().add(new V(0,3,0)),dist=a.distanceTo(b);if(!freeAim&&wi!==4&&t.velocity)b.addScaledVector(t.velocity,interceptTime(a,b,t.velocity,w.speed));if(miss)b.add(new V((rnd()>.5?1:-1)*(5+rnd()*8),rnd()*8,0));if(u===player&&!freeAim&&dist>(u.frame==='lynx'&&wi===2?650:weaponEffectiveRanges[wi])){const excess=dist-weaponEffectiveRanges[wi],spread=Math.min(24,2+excess*.12);b.add(new V((rnd()-.5)*spread,(rnd()-.5)*spread,(rnd()-.5)*spread))}u.aimTarget=t;const direction=b.clone().sub(a).normalize(),guided=!!w.guided&&dist<=weaponEffectiveRanges[wi];const shotLength=wi===0?1.5:wi===1?3.8:wi===3?4.8:wi===8?.8:2.2,shotWidth=wi===0?.16:wi===1?.72:wi===3?.92:wi===8?.13:.28,visualShot=!guided&&wi!==2?window.Fx?.acquireShot?.(w.color)||null:null,m=guided&&window.MissileVisuals?MissileVisuals.acquire(wi,wi===6?3.6:2.9):visualShot?.mesh||createGameMesh(guided?new THREE.ConeGeometry(wi===6?.2:.13,wi===6?1.15:.78,8):new THREE.SphereGeometry(wi===1?.55:.25,6,4),glow(w.color));m.position.copy(a);if(guided)m.quaternion.setFromUnitVectors(new V(0,1,0),direction);if(visualShot){visualShot.length=shotLength;visualShot.width=shotWidth;window.Fx.orientShot(visualShot,a,direction,shotLength,shotWidth)}else scene.add(m);const shot={m,visualShot,owner:u,part:hit,miss,dir:direction.clone(),t,aimPoint:b.clone(),speed:w.speed,life:guided?5:3,dmg:ally?w.dmg*.35:w.dmg*(scopeActive&&u===player&&scopeTime>.4?1.35:1),splash:w.splash,color:w.color,prev:a.clone(),guided,turnRate:wi===6?1.35:1.75,missile:guided,vis:!!m.userData?.missileVisual,age:0};if(wi===8){const spread=.045,axis=new V(1,0,0);if(Math.abs(direction.dot(axis))>.9)axis.set(0,1,0);axis.cross(direction).normalize();const up=direction.clone().cross(axis).normalize();shot.dmg*=THREE.MathUtils.clamp(1-dist/240,.3,1);for(let i=1;i<6;i++){const angle=i*Math.PI*2/5,dir=direction.clone().addScaledVector(axis,Math.cos(angle)*spread).addScaledVector(up,Math.sin(angle)*spread).normalize(),pelletVisual=window.Fx?.acquireShot?.(w.color)||null,pellet=pelletVisual?.mesh||createGameMesh(new THREE.SphereGeometry(.2,4,3),glow(w.color));pellet.position.copy(a);if(pelletVisual){pelletVisual.length=.8;pelletVisual.width=.13;window.Fx.orientShot(pelletVisual,a,dir,.8,.13)}else scene.add(pellet);shots.push({...shot,m:pellet,visualShot:pelletVisual,bolt:null,dir,prev:a.clone()})}u.g.userData.fireRecoil=1;sfx('thud',u.g.position)}if(shot.vis&&t&&!t.dead){shot.dir.multiplyScalar(.55).add(new V((rnd()-.5)*.5,.8+rnd()*.3,(rnd()-.5)*.5)).normalize();m.quaternion.setFromUnitVectors(new V(0,1,0),shot.dir)}shots.push(shot);// Two guns are carried only as machine guns or shotguns (2026-10-31 user); the second shotgun fires its own spread of pellets.
if(u===player&&isDual(u,wi)&&u.parts.left.hp>0){const off=legionRigModule?.weaponMuzzle(u,wi,'offhand');if(off){const d=b.clone().sub(off).normalize(),count=wi===8?6:1,axis=new V(1,0,0);if(Math.abs(d.dot(axis))>.9)axis.set(0,1,0);axis.cross(d).normalize();const up2=d.clone().cross(axis).normalize();for(let k=0;k<count;k++){const angle=k*Math.PI*2/5,dir=k===0?d.clone():d.clone().addScaledVector(axis,Math.cos(angle)*.045).addScaledVector(up2,Math.sin(angle)*.045).normalize(),pairVisual=window.Fx?.acquireShot?.(w.color)||null,pair=pairVisual?.mesh||createGameMesh(new THREE.SphereGeometry(wi===8?.2:.25,6,4),glow(w.color));pair.position.copy(off);if(pairVisual){pairVisual.length=wi===8?.8:shotLength;pairVisual.width=wi===8?.13:shotWidth;window.Fx.orientShot(pairVisual,off,dir,pairVisual.length,pairVisual.width)}else scene.add(pair);shots.push({...shot,m:pair,visualShot:pairVisual,bolt:null,dir,prev:off.clone()})}}}if(wi===0){const right=new V(1,0,0).applyAxisAngle(new V(0,1,0),u.g.rotation.y);WeaponEffects.eject(THREE,scene,effects,a,direction,right);u.g.userData.fireRecoil=.72;if(u===player){shake=Math.max(shake,.22);try{navigator.vibrate?.(18)}catch{}}}if(window.Fx&&[0,1,2,3,8].includes(wi)){Fx.flash(a,direction,wi===2?'beam':wi===3||wi===1?'cannon':wi===8?'shotgun':'mg');if(wi===2&&!shot.bolt){m.visible=false;shot.bolt=Fx.acquireBolt(w.color);Fx.orient(shot.bolt,a,direction)}}else beam(a,a.clone().add(direction.clone().multiplyScalar(6)),w.color,.35,.065);sfx(wi===0?'mg':wi===1||wi>=6?'bazooka':wi===2?'beam':'cannon',u.g.position)}
function breakScopeByHit(){if(!scopeActive)return;if(auto)demoSniperScopeReadyAt=Math.max(demoSniperScopeReadyAt||0,time+3);scopeActive=false;scopeTime=0;beamHeld=0;chooseTarget();camera.fov=cameraMode==='cockpit'?76:57;camera.updateProjectionMatrix();$('scopeOverlay').style.display='none';$('lock').style.display='';updateScopeButton();sfx('scope')}
function hitFeedback(source){breakScopeByHit();window.BattleVoice?.say('leaderHit');sfx('thud',source);hitAt=time;hitUntil=time+.65;lastHitSource=source.clone();$('flash').style.opacity=.9;shake=Math.max(shake,.35)}
function updateWarnings(dt){const lure=allies.find((a,i)=>orders[i]===1&&!a.dead&&a.hp>0);let threats=baseAlert&&!over?targets.filter(t=>!t.dead&&!t.dormant&&t.alert&&t.g.position.distanceTo(player.g.position)<(t.isAce?220:t.role==='support'?210:170)&&t.cd<.9&&!(lure&&lure.g.position.distanceTo(t.g.position)<100)):[];threats.sort((a,b)=>a.cd-b.cd);lockThreat=threats[0]||null;let hit=time<hitUntil,source=hit?lastHitSource:lockThreat?lockThreat.g.position:null;$('lockWarning').style.display=lockThreat&&!hit?'block':'none';if(lockThreat)$('lockWarning').style.opacity=Math.sin(time*18)>.2?'1':'.35';if(source){const dir=source.clone().sub(player.g.position).setY(0).normalize(),f=camera.getWorldDirection(new V()).setY(0).normalize(),r=new V(-f.z,0,f.x),angle=Math.atan2(dir.dot(r),dir.dot(f));$('threatDir').style.display='block';$('threatDir').style.left=(50+Math.sin(angle)*42)+'%';$('threatDir').style.top=(50-Math.cos(angle)*35)+'%';$('threatArrow').style.transform='rotate('+angle*180/Math.PI+'deg)';$('threatDir').style.color=hit?'#ff4b32':'#ffb77b';$('threatText').textContent=hit?(Math.cos(angle)<0?'REAR HIT':'HIT'):(Math.cos(angle)<0?'REAR LOCK':'LOCK');updateThreatAudio(dt,!!lockThreat,Math.cos(angle)<0)}else{updateThreatAudio(dt,false);$('threatDir').style.display='none'}if(hit)$('flash').style.opacity=Math.sin((time-hitAt)*42)>0?.85:.25;else $('flash').style.opacity*=.86}
function addHitStop(seconds){hitStop=Math.max(hitStop,seconds)}
function poiseLimit(u){return u.frame==='juggernaut'?1050:u.spaceHeavyBoss?620:u.isAce?480:u.frame==='bastion'||u.frame==='mole'?135:100}
function staggered(u){return (u?.staggerUntil||0)>time}
function inFollowUp(u){return u?.fx?.kind==='down'&&u.fx.t<(u.fx.followUntil||1.35)}
function poiseNow(u){if(!u)return 0;const idle=time-(u.poiseAt||0),grace=u.isAce?1.5:1,rate=u.isAce?20:30;return Math.max(0,(u.poise||0)-Math.max(0,idle-grace)*rate)}
function addImpact(u,amount){if(!u||u.dead||u===player||!u.enemy||u.type!=='mech'||u.fx||staggered(u)||(u.poiseImmuneUntil||0)>time)return;u.poise=poiseNow(u)+amount;u.poiseAt=time;if(u.poise>=poiseLimit(u)){u.poise=0;startStagger(u)}}
function startStagger(u){const boss=!!u.isAce;u.staggerUntil=time+(boss?3:.95);u.poiseImmuneUntil=u.staggerUntil+(boss?6:1.2);u.attack=null;u.burstLeft=0;u.chargeLeft=0;u.dashLeft=0;u.aceJump=null;
 if(u.g.userData.skinnedLegion)startHitReaction(u,player.g.position,boss?420:300);sfx('thud',u.g.position);window.Blasts?.puff(u.g.position.clone().add(new V(0,6.5,0)),boss?1.1:.7);addHitStop(boss?.12:.08);shake=Math.max(shake,boss?.6:.32)}
function crossfire(u,owner){if(!u?.enemy||!owner||!owner.g)return false;const side=owner===player?'p':allies.includes(owner)?'a':null;if(!side)return false;const dir=owner.g.position.clone().sub(u.g.position).setY(0);if(dir.lengthSq()<1)return false;dir.normalize();
 const log=u.fireLog||={};log[side]={at:time,dir,who:owner};const p=log.p,a=log.a;if(!p||!a||time-p.at>2.5||time-a.at>2.5||p.dir.dot(a.dir)>.71)return false;
 if(time>(crossfireTalk||0)&&!a.who.dead){crossfireTalk=time+18;radio(a.who.id+' / SQUAD LINK',['十字砲火、捉えた！','挟んだぞ、逃がすな！','こっちからも撃ち込む！'][Math.floor(rnd()*3)])}return true}
function staggerKnockdown(victim,attacker){if(!victim||victim.isAce||victim===player||!staggered(victim)||!victim.g.userData.skinnedLegion)return false;releaseMeleeLink(victim.melee);victim.melee=null;victim.hitReact=null;victim.staggerUntil=0;if(!startDefeat(victim,'down',attacker.g.position))return false;victim.fx.hold=1.1;victim.fx.followUntil=2.2;addHitStop(.11);shake=Math.max(shake,.45);return true}
function missileAlert(seconds=1){if(!player||player.dead)return;missileAlertUntil=Math.max(missileAlertUntil,time+seconds);GameAudio.play('alarm');missileAlarmAgain=time+.32;if(!missileHintGiven){missileHintGiven=true;radio('ROOST NINE / 警告','ミサイル多数接近！　射線上から退避してください！')}}
function updateAutoLock(dt){if(auto||manualLock||scopeActive||over||holdingDefeatedLock())return;const aktauPhase=globalThis.AktauRuntime?.state?.().phase;if(aktauPhase==='broadcast'||aktauPhase==='depart')return;/* Aktau speech/departure: a leftover drone must not steal the target (and camera) from the harbour; manual lock still works */autoLockClock-=dt;if(autoLockClock>0)return;autoLockClock=.25;let best=null,bd=1e9;for(const t of targets){if(!lockable(t)||!t.g.visible)continue;const d=t.g.position.distanceTo(player.g.position)+(lockShootState(t).ok?0:1e5);if(d<bd){bd=d;best=t}}if(!best||best===target)return;const cd=target&&!target.dead?target.g.position.distanceTo(player.g.position)+(lockShootState(target).ok?0:1e5):1e9;if(bd<cd-6)target=best}
function damageSquad(u,amount,part='torso',source=player.g.position,context=null){if(window.CarrierShowdown?.settling?.())return; /* Beck f71af8db: the squad is safe while the duel settles */
 if(!u||u.dead||over||window.Deployment?.active())return;
 if(demoBattle)amount*=u.retreatCalled?.5:2.5; // the demo shows allies wearing down, losing limbs and resupplying (2026-10-25 user); retreating ones are spared so they reach supply
 u.lastHitAt=time;hitPart(u,part,amount);
 // Torso hits also wear the most damaged limb, so a long fight costs an arm or the head before the hull gives out.
 if(part==='torso'&&!context?.melee){const limbs=['head','left','right'].filter(k=>u.parts[k]?.hp>0),worn=limbs.filter(k=>u.parts[k].hp<u.parts[k].max).sort((a,b)=>u.parts[a].hp/u.parts[a].max-u.parts[b].hp/u.parts[b].max);if(limbs.length)hitPart(u,worn[0]||limbs[Math.floor(rnd()*limbs.length)],amount*.8)}
 u.hp=Math.max(0,u.hp-amount);if(u.hp>0)window.BattleVoice?.say(u.hp<u.max*.35?'hitHeavy':'hitLight',u);
 if(u.hp===0){u.dead=true;u.melee=null;u.hitReact=null;u.state='INCAPACITATED';startDefeat(u,'kneel',source);radio(u.id+' / SQUAD LINK','行動不能。作戦を継続してください。')}
 else startHitReaction(u,source,amount);
}
