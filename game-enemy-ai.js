// Enemy AI: waves, alarm, standby AI, enemy fire and sniper charge.
// Moved verbatim from index.html's inline script (refactor stage 3, 2026-11-30). Classic script loaded just
// before it, so these stay global functions and read the inline script's top-level state at call time.
function deployEnemyWave(index,announce=true)
{
const records=enemyDeploymentData.slice(index*(mapLayout.waveSize||StageLayout.waveSize),(index+1)*(mapLayout.waveSize||StageLayout.waveSize)),wave=[];
for(
const [slot,d]
of records.entries())
{
const u=addUnit(d.x,d.z,true,d.id);
FlightPackEnemies.configure(u,d);
if(d.y!=null)
{
// On the ridge map the layout's 0 is below the slope: a ground machine starts on the terrain, a flying one keeps its authored height above it (2026-10-31 user: enemies were buried).
const ground=mapLayout.terrain?.height(d.x,d.z)??0,y=Math.max(d.y,ground+(d.y>0?d.y:0));
u.g.position.y=y;
u.anchor.y=y
}
if(d.id==='AZURE-01')
configureAce(u);
if(demoBattle)
reinforceDemoEnemy(u);
u.g.rotation.y=Math.PI;
u.waveSlot=index*(mapLayout.waveSize||StageLayout.waveSize)+slot;
u.state=announce?'REINFORCEMENTS':slot%4===0?'PATROL':slot%4===1?'SEARCH':'DEFEND';
u.patrol=[new V(d.x,0,d.z),new V(d.x+(d.x>0?-18:18),0,d.z+22),new V(d.x+(d.x>0?-25:25),0,d.z-18)];
u.waypoint=1;
u.alert=announce;
u.dormant=!!u.isAce;
wave.push(u);
if(announce)
burst(u.g.position.clone().add(new V(0,5,0)),8,.24)
}
enemyWaveUnits.push(...wave);
if(wave.length&&typeof window!=='undefined')
window.EnemyDrones?.onWave(index);
if(announce&&wave.length)
{
radio('SQUAD / 敵増援',(mapLayout.waves[index]||'敵増援')+'、'+wave.length+'機を確認。迎撃せよ。');
if(!scopeActive)
chooseTarget()
}
return wave.length
}
function advanceEnemyWave(){/* Stage 12 (Aktau) runs in strict authored order (2026-11-11 user: no grunts together with the black squad or the ace): once its flow leaves part 1, undeployed waves stay undeployed. In demo the flow jumps ahead mid-waves, and a black heavy's death would otherwise call the next grunt wave into the boss fight. */const akPhase=globalThis.AktauRuntime?.state?.().phase;if(typeof campaignStage!=='undefined'&&campaignStage===12&&akPhase&&!['part1','demo1','idle'].includes(akPhase))return;const size=mapLayout.waveSize||StageLayout.waveSize,current=enemyWaveUnits.slice(enemyWave*size,(enemyWave+1)*size);if(current.length&&current.every(u=>u.dead)){const next=enemyWave+1;if(next*size<enemyDeploymentData.length){enemyWave=next;deployEnemyWave(enemyWave)}}}
function raiseAlarm(u){if(baseAlert)return;baseAlert=true;alertTime=time;detectedBy=u.id;soundAlarm();radio('INTERCEPT / 敵基地通信','侵入機を発見！警報発令。各隊、持ち場から迎撃せよ。');$('alarmHud').style.borderColor='#d5765966'}
function standbyAI(u,dt){if(u.type!=='mech'&&u.type!=='tank')return true;const d=player.g.position.clone().sub(u.g.position),dist=d.length();if(!baseAlert){if(u.type==='mech'){if(u.ai==='assault'||u.ai==='flanker'){let dest=u.patrol[u.waypoint],dir=dest.clone().sub(u.g.position);if(u.flightPack)dir.y=0;const patrolMoving=dir.length()>=3;if(!patrolMoving)u.waypoint=(u.waypoint+1)%u.patrol.length;else{u.g.position.addScaledVector(dir.normalize(),dt*9.5);/* turn toward the next waypoint instead of snapping (2026-12-19: a patrolling machine turned 130 degrees in one frame, e.g. RUSHER-01 in the stage 10 fleet phase before Bork) */{const want=Math.atan2(-dir.x,-dir.z),turn=((want-u.g.rotation.y+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;u.g.rotation.y+=turn*(1-Math.exp(-dt*8))}}const mobility=robotMobility(u,patrolMoving?9.5:0,patrolMoving,dt,false);if(u.g.userData.model){u.g.userData.walkSpeed=patrolMoving?9.5:0;locomotion(u,patrolMoving?1:0,mobility.hover,false,dt)}else for(let sign of [-1,1])u.g.userData['jet'+sign].visible=mobility.hover;u.state='PATROL';if(!u.g.userData.model)for(let sign of [-1,1])u.g.userData['leg'+sign].rotation.x=Math.sin(time*6+sign)*.2}else{u.g.rotation.y=Math.PI+Math.sin(time*.35+u.phase)*.7;u.state=u.ai==='sniper'?'SEARCH':'DEFEND';if(u.flightPack){const m=robotMobility(u,0,false,dt,false);locomotion(u,0,m.hover,m.jumping,dt)}}}const forward=new V(0,0,-1).applyAxisAngle(new V(0,1,0),u.g.rotation.y),dot=forward.dot(d.clone().normalize()),range=u.ai==='sniper'?125:u.ai==='guard'?95:85,noise=shots.some(s=>s.life>0)&&dist<160;if((dist<range&&dot>.35)||dist<35||noise)raiseAlarm(u);return false}if(!u.alert){const delay=u.g.position.distanceTo(player.g.position)<130?.55:1.8+u.phase*.12;if(time-alertTime<delay){u.state='ALERT';u.g.rotation.y+=dt*.8;return false}u.alert=true;u.cd=Math.max(.4,u.cd)}return true}
function updateAlarm(){const t=time-alertTime;if(baseAlert){$('alarmHud').textContent='▲ BASE ALERT / 敵基地 交戦態勢';$('alarmHud').style.color=Math.sin(t*6)>0?'#ffd2a9':'#f18769';$('alarmHud').style.background=Math.sin(t*6)>0?'#713628aa':'#271d21aa';alarmBeacons.forEach((b,i)=>b.material.color.setHex(Math.sin(time*7+i)>0?0xff674b:0x682d23))}else{$('alarmHud').textContent='ENEMY BASE / 索敵・巡回中';$('alarmHud').style.color='#b6c8b9';$('alarmHud').style.background='#10232799';alarmBeacons.forEach(b=>b.material.color.setHex(0x71352c))}}
function enemyBeamHits(a,b,dmg,radius,source,onContact){if(over)return;if(player.frame==='grendel'){const delta=b.clone().sub(a),length=delta.length(),hit=length>1e-8?legionRigModule?.unitRayHit(player,new THREE.Ray(a,delta.normalize()),length,radius):null;if(hit){indirectHit(dmg,isSpace()?player.g.position.clone():player.g.position.clone().setY(0),5,source,hit.part);beamHitPlayer(source,hit.point,true);onContact?.(hit.point,true)}}else{const torso=player.g.position.clone().add(new V(0,5,0));if(EnemyBeams.distanceToSegment(torso,a,b)<=radius){indirectHit(dmg,isSpace()?player.g.position.clone():player.g.position.clone().setY(0),99,source);beamHitPlayer(source,torso,true);onContact?.(torso,true)}}for(const al of allies){if(al.dead||al===player)continue;if(EnemyBeams.distanceToSegment(al.g.position.clone().add(new V(0,5,0)),a,b)<=radius){damage(al,dmg*.6,'torso',source);if(onContact)onContact(al.g.position.clone().add(new V(0,5,0)),true)}}window.Blasts?.explode?.(b,radius>3?1.4:.7);sfx(radius>3?'blastHeavy':'beam',a)}
function enemySniperCharge(u,victim){if(u.ai!=='sniper'||!window.EnemyBeams?.state().ready||EnemyBeams.busy(u)||u.disarmed||u.parts.right.hp<=0||EnemyWeapons.backup(u))return false;u.sniperShots=(u.sniperShots||0)+1;if(u.sniperShots%3)return false;
 const muzzle=()=>{if(u.dead||(u.role==='support'&&u.weaponType==='cannon'&&u.parts.right.hp<=0))return null;/* 2026-12-31: right arm lost during the charge cancels the rifle sniper shot instead of firing from the arm position (shoulder-cannon support only; missile variant unchanged) */const wi=u.role==='support'&&u.weaponType==='cannon'?2:EnemyWeapons.profile(u).index;/* plan A (2026-12-31 user): normal rounds stay shoulder-cannon shells, the red sniper beam leaves the hand-held beam rifle; losing the right arm therefore ends sniping while the cannons keep firing */legionRigModule?.setEquipmentWeapon(u,wi);return legionRigModule?.weaponMuzzle(u,wi,'right',wi===3)||partPoint(u,'right')};
 const ok=EnemyBeams.start({tier:'charge',owner:u,muzzle,aim:()=>victim&&!victim.dead?partPoint(victim,'torso'):null,duration:1.3,lock:.35,range:420,
  clip:(a,b)=>segmentWorldHit(a,b,u.id)?.point||b,
  onCharge:(m,dir,k,locked)=>{const to=victim&&!victim.dead?partPoint(victim,'torso'):m.clone().addScaledVector(dir,120);beam(m,to,0xff4060,locked?.06:.03,.05)},
  onFire:(a,b)=>enemyBeamHits(a,b,auto?20:campaignRun?95:80,2.4,a)});
 if(ok)sfx('lock',u.g.position);return ok}
function enemyFire(u){
 if(over||u.dead||u.dormant)return false;
 const victim=EnemyWeapons.chooseTarget(u);if(!victim)return false;
 if(enemySniperCharge(u,victim))return true;
 if(u.type==='mech'&&!EnemyWeapons.backup(u)&&(!u.flightPack||u.flightState?.grounded)&&u.parts.right.hp>0&&u.g.position.distanceTo(victim.g.position)<(u.blackHeavy?26:12))return beginMelee(u,victim,u.role==='support'?5:u.isAce?5:4,false);
 if(u.role==='close'&&!EnemyWeapons.backup(u))return false;
 if(window.MissionRuntime?.hit(u))return true;
 // The black heavy fires its shoulder beam cannon only when landed (2026-11-12 user): while it
 // travels on its verniers the cannon stays silent. Its beam saber melee is not gated.
 if(u.blackHeavy&&!u.blackGrounded)return false;
 return EnemyWeapons.fire(u,victim);
}
