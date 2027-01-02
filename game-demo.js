// Title demo: demo battles, demo camera, demo ally behaviour.
// Moved verbatim from index.html's inline script (refactor stage 3, 2026-11-30). Classic script loaded just
// before it, so these stay global functions and read the inline script's top-level state at call time.
function demoClearShot(t,w){if(!player||!t||t.dead)return false;if(demoLosCache.id===t.id&&demoLosCache.w===w&&time-demoLosCache.at<.15)return demoLosCache.ok;const origin=legionRigModule?.weaponMuzzle(player,w,'right',w===3)||player.g.localToWorld(new V(2.5,4.3,-5)),point=partPoint(t,t.warship?'bridge':'torso'),hit=segmentWorldHit(origin,point,t.id),ok=!hit||hit.distance>=origin.distanceTo(point)-.05;demoLosCache={id:t.id,w,at:time,ok};return ok}
function reinforceDemoEnemy(u){if(!u.enemy||!u.parts||u.dead||u.demoArmorScale)return;const scale=u.isAce?1.5:3;u.demoArmorScale=scale;u.hp*=scale;u.max*=scale}
function endDemoBattle(){if(!demoBattle)return;if(player?.frame==='lynx'&&scopeActive){scopeActive=false;scopeTime=0;updateScopeButton()}demoSniperScopeUntil=0;demoSniperScopeReadyAt=0;for(const u of enemyWaveUnits){if(!u.demoArmorScale)continue;u.hp/=u.demoArmorScale;u.max/=u.demoArmorScale;delete u.demoArmorScale}demoBattle=false;demoCameraYaw=null}
function beginDemoBattle(){if(campaignRun||demoBattle)return;demoBattle=true;for(const u of enemyWaveUnits)reinforceDemoEnemy(u);chooseTarget()}
function resolveDemoCamera(position){
 const pivot=player.g.position.clone().add(new V(0,6.5,0)),delta=position.clone().sub(pivot);let length=delta.length();
 if(length<10){if(length<.01)delta.set(6,3.5,22).applyAxisAngle(new V(0,1,0),demoCameraYaw||0);delta.normalize();position.copy(pivot).addScaledVector(delta,10);length=10}else delta.multiplyScalar(1/length);
 const ray=new THREE.Ray(pivot,delta),point=new V();let hit=segmentWorldHit(pivot,position),nearest=hit?.distance??Infinity,top=hit?.collider.height||0;
 for(const u of units){if(u===player||!u.g.visible||u.dormant)continue;const r=u.frame==='mole'?4.2:3.5,h=u.dead?3:10,bounds=new THREE.Box3(u.g.position.clone().add(new V(-r,0,-r)),u.g.position.clone().add(new V(r,h,r)));if(bounds.containsPoint(pivot)||!ray.intersectBox(bounds,point))continue;const d=point.distanceTo(pivot);if(d<nearest&&d<length){nearest=d;top=u.g.position.y+h}}
 if(nearest<length){if(nearest>=9)position.copy(pivot).addScaledVector(delta,nearest-1);else position.y=Math.max(position.y,pivot.y+12,top+3)}return position;
}
function demoVictoryReady(){return enemyWaveUnits.length>=enemyDeploymentData.length&&targets.filter(u=>!u.drone).length>=missionTotal&&targets.every(u=>u.dead||u.drone)}
function startTitleDemo(environment='ground'){if(typeof environment==='number')return window.DemoStages?.start(environment);return startDemoBattleAtStage(environment==='space'?6:1)}
function allyTurn(from,to,dt){let d=to-from;d=Math.atan2(Math.sin(d),Math.cos(d));const step=d*(1-Math.exp(-14*dt)),cap=7*dt;return from+Math.max(-cap,Math.min(cap,step))}
function demoBoostGate(min){const u=player.g.userData;u.demoBoostOn=u.demoBoostOn?boost>2:boost>min+20;return u.demoBoostOn}
function demoApproachHold(dist,want){const u=player.g.userData;u.demoApproach=u.demoApproach?dist>want*.9:dist>want*1.1;return u.demoApproach}
function startDemoBattleAtStage(stage){
// A stage with a special enemy (the stage 3 ace, the stage 7 heavy) needs its rig loaded first: entering from the free hangar or a result screen used to start the demo before it was ready, and the ace came out as an ordinary machine.
{const special=legionRigModule?.specialEnemyProfile?.(stage);if(special&&legionRigModule.specialEnemyRigState?.()[special.frame]!=='ready'){legionRigModule.loadSpecialEnemyRig(special.frame).then(()=>startDemoBattleAtStage(stage)).catch(()=>showToast('デモ用の機体を読み込めませんでした。もう一度お試しください。'));return true}}
window.Intermission?.abandon();window.FreeHangar?.apply();demoStage=stage;demoEnvironment=StageLayout.get(stage).environment;campaignStage=stage;toggleMenu(false);reset();beginDemoBattle();baseAlert=true;alertTime=0;for(const u of enemyWaveUnits)u.alert=true;titleActive=true;dismissTitle(false);updateMode();window.GameMusic?.refresh();return true}
