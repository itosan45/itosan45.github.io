// Main loop and lifecycle: boot, init, reset, restart, title dismissal, the per-frame animate(), renderGame(), GPU warm-up, resize, small mesh helpers.
// Moved verbatim from index.html's inline script (refactor stage 3, 2026-11-30). Classic script loaded just
// before it, so these stay global functions and read the inline script's top-level state at call time.
function mat(c,metal=.4,rough=.65){const k=c+':'+metal;if(!mats[k])mats[k]=createStandardMaterial({color:c,metalness:metal,roughness:rough});return mats[k]}
function box(g,x,y,z,w,h,d,c){let m=createGameMesh(geoBox,typeof c==='string'||typeof c==='number'?mat(c):c);m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=!coarseDeviceGlobal||Math.max(w,h,d)>=2.5;m.receiveShadow=true;g.add(m);return m}
function cyl(g,x,y,z,r,h,c,r2=r,n=12){let m=createGameMesh(new THREE.CylinderGeometry(r2,r,h,n),mat(c));m.position.set(x,y,z);m.castShadow=!coarseDeviceGlobal||Math.max(r*2,h)>=2.5;g.add(m);return m}
function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
function select(i){if(isSecondaryWeapon(i))return fireSecondary(i);if(!weapons[i]||(player&&weaponLost(player,i))||(player?.melee&&weapon!==i))return false;if(weapon!==i&&!isMelee(i)&&meleeCinema)cancelMeleeCinema();if(weapon!==i)GameAudio.play(i===5?'saberOn':'uiEquip');weapon=i;if(player){legionRigModule?.setEquipmentWeapon(player,i,{animate:true});updateSaberBeams(player,i,0)}updateMagazineHud();if(i!==2&&!(player?.loadout?.includes(3)&&!weaponLost(player,3))){scopeActive=false;$('scopeOverlay').style.display='none';document.querySelector('.cross').style.opacity='1';camera.fov=cameraMode==='cockpit'?76:57;camera.updateProjectionMatrix()}updateScopeButton();document.querySelectorAll('.weapon').forEach((b,j)=>b.classList.toggle('active',j===i));cool=Math.min(cool,.2);if(player&&paused)renderGame();return true}
function init()
{
mapLayout=StageLayout.get(campaignRun?campaignStage:demoStage);
if(mapLayout.terrainSource)mapLayout.terrain=RidgeTerrain.field();
// Stage 12 keeps its own guard objective in the demo too: its runtime drives grunts -> black squad -> ace, and an
// eliminate objective cleared the demo the moment the grunts fell, before the squad or the ace ever came (2026-11-13 user).
if(/[?&]carrier=1/.test(location.search))mapLayout={...mapLayout,structures:[...mapLayout.structures,{x:0,z:-260,type:'aircarrier',id:'NIMBUS'}]};
if(!campaignRun&&demoStage>1&&demoStage!==12)mapLayout={...mapLayout,objective:'戦闘デモ / 敵戦力の殲滅',objectiveConfig:{type:'eliminate',label:'敵戦力の殲滅',points:[],targetIds:[]}};
missionTotal=StageLayout.totalTargets(mapLayout);
commandSite=null;
commandCapture=MissionObjective.create();
resultHoldUntil=0;
window.resultHoldUntil=0;
resultWin=false;
resultAge=0;
applyStageWorld();
player=addUnit(-8,120,false,'A-01');
player.hp=player.max=playerArmorMax;
$('frameSelect').value=selectedFrame;
$('playerFrameName').textContent=({standard:'アストラ・レイヴン',kestrel:'ケストレル',grendel:'グレンデル G-03',bastion:'バスティオン',lynx:'LYNX S-04',reclaimed:'鹵獲軍用機・アイアンバック',support:'レイヴン／単装肩砲仕様',transformer:'グリモア'})[selectedFrame];
allies=SquadTrial.roster(location.search).map((id,i)=>addUnit(i===0?-30:30,132,false,id));
orders=allies.map(()=>2);
if(mapLayout.spawn)
{
player.g.position.set(mapLayout.spawn.x,mapLayout.terrain?.height(mapLayout.spawn.x,mapLayout.spawn.z)??mapLayout.spawn.y,mapLayout.spawn.z);
altitude=player.g.position.y;
for(
const [allyIndex,ally]
of allies.entries())
{
 if(isSpace()){ally.g.position.y=altitude;if(mapLayout.map==='active-fleet')ally.g.position.copy(player.g.position).add(new V(...SquadTrial.spawnOffset(allyIndex,true)))}
 else{ally.g.position.copy(player.g.position).add(new V(...SquadTrial.spawnOffset(allyIndex)));if(mapLayout.terrain)ally.g.position.y=mapLayout.terrain.height(ally.g.position.x,ally.g.position.z)||0;}
}
}
spaceVelocity=[0,0,0];
window.MissionRuntime?.reset(mapLayout);
enemyDeploymentData=mapLayout.enemies;
// Prepare every anatomy that can arrive later, not only the first wave. In
// particular stage 8's captured machine and stages 3/7's bosses arrive mid-fight.
warmEnemyFrames=[];
if(legionRigModule){
 const frames=new Set(['standard','mole']);
 if(campaignRun&&campaignStage>=2&&enemyDeploymentData.some(u=>u.id==='KARST-02'))frames.add('reclaimed');
 if(enemyDeploymentData.some(u=>u.id==='AZURE-01'))frames.add(legionRigModule.specialEnemyProfile(campaignStage)?.frame||(isSpace()?'space_heavy':'ground_ace'));
 warmEnemyFrames=[...frames];
 for(const frame of frames)try{legionRigModule.prepareEnemyRig(frame)}catch(error){console.warn('Enemy preparation unavailable; retaining attachment fallback',frame,error)}
 // MORTAR units (ai 'sniper') carry the sniper camera; their programs are prepared with a separate warm unit (see enemyRenderWarmups).
 warmEnemyFrames.push('standard#sniper');
}
enemyWave=0;
enemyWaveUnits=[];
deployEnemyWave(0,false);
for(
const p
of mapLayout.structures)
{
if(isSpace())
{
if(p.type==='warship'){FleetRuntime.spawn(p);continue}
OrbitalRuntime.target(p);
continue
}
const before=targets.length;
structure(p.x,p.z,p.type,p.id);
if(p.y!=null&&(isSpace()||!mapLayout.terrain))
{
const t=targets[before];
if(t)
{
t.g.position.y=p.y;
for(
const c
of worldColliders)
if(c.id===p.id)
{
c.minY=p.y;
c.maxY=p.y+c.height;
c.height=c.maxY
}
}
}
}
target=enemyWaveUnits[0]||null;
$('objective').textContent='敵戦力の殲滅　00 / '+missionTotal;
$('banner').querySelector('p').textContent=mapLayout.map==='desert-outpost'?'敵前進拠点の制圧を確認。シュライク小隊、帰還せよ。':'カザフスタン南部の防衛網、沈黙。小隊全機の帰還を確認。';
}
function lockMovieActive(){return !!(window.Deployment?.active()||window.MissionClear?.active()||window.StageStory?.active()||window.LandBoss?.cinematic()||window.SiloRuntime?.recovering()||window.CarrierShowdown?.recovering()||window.Intermission?.isOpen())}
// 2026-12-17: a squadmate walking between the third-person camera and the player filled the whole screen with its armour.
// For the one draw only, a squadmate whose middle is within 6 m of the camera is left out of the frame (its shadow too), and put
// straight back after the draw, so nothing else that reads its visibility sees a change.
const camHiddenAllies=[];let camAllyMid=null;
function hideAlliesNearCamera(){showAlliesNearCamera();if(cameraMode!=='tps'||!player||typeof allies==='undefined')return;camAllyMid??=new THREE.Vector3();for(const u of allies){const g=u?.g;if(!g||!g.visible||u.dead)continue;camAllyMid.copy(g.position);camAllyMid.y+=4;if(camAllyMid.distanceToSquared(camera.position)<36){g.visible=false;camHiddenAllies.push(g)}}}
function showAlliesNearCamera(){for(const g of camHiddenAllies)g.visible=true;camHiddenAllies.length=0}
function renderGame()
{
window.PoseDamper?.run();
stageBackdrop?.follow(camera);
syncCockpitWeapon();
// A scene that returns early from animate() never reaches updateCockpit, so the frame would stay over it: hide it here, in the draw path every scene shares.
if(!cockpitViewActive())$('cockpitFrame').style.display='none';
refreshViewButton();
mobileWeaponPad?.refresh();
updateSupplyGuide();
const movieLockHidden=lockMovieActive();
if(movieLockHidden){$('lock').style.display='none';lockPos.ready=false}
const showDepthLock=!!(!movieLockHidden&&player&&target&&(!target.dead||holdingDefeatedLock())&&!target.dormant&&target.g?.visible!==false&&lockPos.ready&&!titleActive&&!over&&!scopeActive&&!meleeCinema&&!window.Deployment?.active()&&!window.MissionClear?.active()&&!window.Intermission?.isOpen()&&$('hud').style.visibility!=='hidden');
const depthLockPoint=showDepthLock?(target.type==='mech'&&target.parts?partPoint(target,playerAimPart(target)):target.g.position.clone().add(new V(0,5,0))):null;
const lockRing=showDepthLock?{hp:target.max>0?Math.max(0,target.hp)/target.max:1,poise:target.type==='mech'&&target.enemy&&!target.isAce&&!target.dead?(staggered(target)?1:Math.min(1,poiseNow(target)/Math.max(1e-6,poiseLimit(target)))):null,staggered:target.type==='mech'&&!target.dead&&staggered(target),id:target.id??null}:{};
depthLockMarker.update(depthLockPoint,{visible:showDepthLock,viewportWidth:innerWidth,viewportHeight:innerHeight,...lockRing});
const cockpit=cockpitViewActive(),tightTPS=player&&cameraMode==='tps'&&!meleeCinema&&!over&&!titleActive&&!window.Deployment?.active()&&!window.StageStory?.active()&&camera.position.distanceToSquared(player.g.position.clone().add(new V(0,6.5,0)))<16,hidden=player&&!titleActive&&(tightTPS||scopeActive||(cockpit&&!player.g.userData.skinnedLegion)),wasVisible=player?.g.visible;
if(hidden)
player.g.visible=false;
const masked=cockpit&&legionRigModule?.beginCockpitRender(player);
try
{
window.GamePerf?.mark('hud-camera');
// 2026-11-28 user ("ぴくぴくはゆるさん"): fade sudden pose jumps of every machine before the frame is drawn (legion-rig presentPoses).
// Real time, not the battle clock: `time` stands still during event movies, and a fade begun as a scene opened never
// advanced (2026-11-29 user: the stage 3 ace's arms were stuck straight for its whole conversation).
window.FramePasses?.runLate({time:performance.now()/1000});
window.AktauRuntime?.applyAceCamera?.(camera); // Grimoire arrival event camera (2026-12-18, MP4 retired): late, so the follow camera cannot overwrite it // frame-passes.js: presentPoses, aceDuel.late, speedLines, in that order
hideAlliesNearCamera();
stageScene?.farTick?.(camera);// R2: on by default at 250 (?farParts=0 turns it off)
renderer.render(scene,camera);
showAlliesNearCamera();
window.GamePerf?.mark('render-submit')
}
finally
{
if(masked)
legionRigModule.endCockpitRender(player);
if(hidden)
player.g.visible=wasVisible
}
}
function dismissTitle(manual=false){const wasTitle=titleActive;if(!manual&&titleActive)beginDemoBattle();if(demoStartTimer){clearTimeout(demoStartTimer);demoStartTimer=null}document.body.dataset.screen='battle';if(manual){enableSound();GameAudio.play('sortie');enterAndroidFullscreen()}titleActive=false;$('hud').style.visibility='visible';$('titleScreen').style.display='none';clock.getDelta();if(manual){auto=false;manualYaw=player.g.rotation.y;updateMode()}else if(wasTitle&&demoBattle)window.Deployment?.begin(isSpace()?'carrier':'transport',demoStage)}
function reset()
{
window.GamePerf?.reset();
defeatedLock?.cancel();
mobileWeaponPad?.clear();window.SpaceRuntime?.clearInput?.();
stopEngineAudio();
guardActive=false;sniperJamUntil=0;sniperJamReadyAt=0;demoSniperScopeUntil=0;demoSniperScopeReadyAt=0;demoSniperScopeShots=0;
window.ChainDetonations?.reset();window.Blasts?.reset();window.EnemyDrones?.reset();missileHintGiven=false;missileAlertUntil=0;missileAlarmAgain=0;hitStop=0;hitStopDebt=0;footDip=0;cineBarsOn=false;$('cineBars')?.classList.remove('on');finishSlow=0;finishFocus=null;window.EnemyBeams?.reset();DamageEffects?.reset();

demoBattle=false;
demoCameraYaw=null;
window.Deployment?.reset();
window.MissionClear?.reset();window.Broadcast?.reset();window.SiloRuntime?.reset();window.AirCarrier?.reset();window.CarrierShowdown?.reset();window.StageGimmicks?.reset();window.AktauRuntime?.reset();window.LandBoss?.resetIntro?.();window.TransformerAce?.reset();window.StageStory?.reset();window.Fx?.clearScorch();window.StageStory?.apply(campaignStage);
window.CarloRuntime?.reset();window.FleetRuntime?.reset();
window.MissionRuntime?.dispose();
missionOutcome=null;
missionObjective=null;
missionObjectiveState=null;
window.Intermission?.resetOutcome?.();
cancelMeleeCinema();
meleeEffects?.clear();
clearCombatInput();
resetSupportFire();
cannonQueue.length=0; // 2026-12-13 (B60): a shoulder-cannon shot still waiting for its cannon belongs to the battle before; kept, it sent a round out of the old machine on the first frame of this one
for(
let i=worldColliders.length-1
;i>=0;i--)
if(worldColliders[i].id)
worldColliders.splice(i,1);
document.body.dataset.screen='battle';
resetMagazines();
scopeActive=false;
scopeTime=0;
camera.fov=57;
camera.updateProjectionMatrix();
$('scopeOverlay').style.display='none';
hitUntil=0;
lastHitSource=null;
lockThreat=null;
threatBeep=0;
threatWarningCount=0;
threatQuietTime=0;
$('threatDir').style.display='none';
$('lockWarning').style.display='none';
aceUnit=null;
aceAwake=false;
aceIntro=0;
$('aceHud').style.display='none';
$('aceIntro').style.display='none';
baseAlert=false;
alertTime=0;
detectedBy=null;
resupply=null;
supplyLock=0;
titleActive=false;
$('hud').style.visibility='visible';
$('titleScreen').style.display='none';
altitude=0;
verticalSpeed=0;
flightGrounded=true;
flightGroundHeight=0;
jumpRequest=false;
hoverActive=false;
paused=false;
$('tactical').style.display='none';
for(
let u
of [...units,...targets.filter(t=>t.type!=='mech')])
{
legionRigModule?.disposeLegionRig(u);
disposeLegacyUnitResources(u);
u.groundHardware?.dispose();
u.g.userData.wreckMaterials?.forEach(m=>m.dispose());
u.orbital?.dispose();
window.LandBoss?.release?.(u);
window.TransformerAce?.release(u);
scene.remove(u.g)
}
for(
let s
of shots)
{
if(s.bolt)Fx.releaseBolt(s.bolt);
if(s.visualShot)Fx.releaseShot(s.visualShot);
else if(s.vis)MissileVisuals.release(s.m);
else{scene.remove(s.m);
s.m.geometry.dispose();
s.m.material.dispose()}
}
window.MissileVisuals?.clear?.();

for(
let e
of effects)
if(e.fxBolt)window.Fx?.releaseBolt?.(e.fxBolt);else if(e.visualShot)window.Fx?.releaseShot?.(e.visualShot);else if(!window.MissileVisuals?.release(e.m)&&!SpaceRuntime.releaseSpecialMissile(e.m)&&!effectPool?.release(e.m)&&!beamPool?.release(e.m))
{
scene.remove(e.m);
e.m.geometry.dispose();
e.m.material.dispose()
}
units=[];
targets=[];
shots=[];
effects=[];
time=0;radioUntil=0;radioAudioPending=false;landDipAt=-9;landDipK=0; /* a landing record from the last sortie must not replay at the same clock time (2026-12-05, found by the split hit/land check) */
quickBoostState=QuickBoost.create(); // Reset dodge deadline, motion and cooldown with the sortie clock.
playerFastUntil=-9;skidUntil=-9;skidNext=0;wakeNext=0;hitAt=0;lastPlayerPos=null;playerSpeedH=0;boostKick=0;boostFov=0;boostCam=0;boostCamRising=false; /* 2026-12-13 (B61): the rest of the same group. The dust clocks held the last battle's time, so the dash wake and braking dust stayed silent for that many seconds; the old position made the first frame "move" from there to the start point (boost kick, field of view punch, braking dust) */ missileDownCd=0;beamFxCd=0;beamFlinchCd=0;crossfireTalk=0;missileBeepAt=0;beamHeld=0;beamFullCue=false;beamReleased=false;demoLosCache={id:null,w:-1,at:-1,ok:true};demoLosBlockedSince=-1;playerBoostFx=0;slowMoUntil=0;slowMoK=1; /* 2026-12-13 (B61, found by setting every number to a far value before reset()): the same fault in the other clocks. Kept, the knock-down by a missile or heavy beam (missileDownCd, beamFxCd, beamFlinchCd), the crossfire call, the incoming-missile warning beep and the demo autopilot's line-of-sight cache (demoLosCache.at, demoLosBlockedSince) stayed off for as many seconds as the battle before had lasted; a charge held or a slow motion still running when the battle ended (beamHeld, slowMoUntil) went on into the new one */
kills=0;
playerArmorMax=(selectedFrame==='grendel'?2700:selectedFrame==='bastion'?2800:selectedFrame==='kestrel'?2100:selectedFrame==='reclaimed'?2600:2400)+(campaignLoadout?.armor==='reinforced'?400:0);
campaignMobility=(selectedFrame==='grendel'?.9:selectedFrame==='kestrel'?1.15:selectedFrame==='bastion'?.85:selectedFrame==='reclaimed'?.98:1)*(campaignLoadout?.armor==='reinforced'?.95:1);
health=playerArmorMax;
boost=100;
cool=0;
cycle=-1;
over=false;
auto=true;
$('banner').style.display='none';
$('banner').querySelector('h2').textContent='MISSION COMPLETE';
$('banner').querySelector('p').textContent='カザフスタン南部の防衛網、沈黙。小隊全機の帰還を確認。';
weapon=0;
init();
weapon=player.loadout.find(i=>!isMelee(i))??4;
select(weapon);
refreshPartHud();
updateMode();
decorateTouchUI();moveMenuTools();
warmRenderPrograms();
radio('SHRIKE 3 / SQUAD LINK','交戦を始めます。敵基地への突破口を開きます。')
}
// Camera shake noise (2026-12-17, user: more impact; repo skill 3d-action-camera-director): the jolt used to be a fresh random
// offset every frame, which reads as a fine buzz. Sums of incommensurate sines on the real clock move smoothly at 6-9 Hz,
// keep running through hit-stop, and add a little roll. Values are -1..1; callers scale them by the current shake.

function shakeNoise(){const t=performance.now()/1000,w=(a,b,c)=>Math.sin(t*a+c)*.62+Math.sin(t*b+c*1.7)*.38;return {x:w(47,71,.3),y:w(53,83,2.1),roll:w(41,67,4.4)}}
function warmRenderPrograms(){if(!renderer||!scene||!camera)return 0;meleeEffects?.warm?.();const touched=[],before=renderer.info.programs.length,lit=new Set();
 // Shadow stand-ins (2026-12-17). three.js shares one depth material for every shadow caster and picks its program again only
 // when something it tracks changes between draws (instancing, for example); the program then follows whichever object is
 // drawn first after that change, with or without a texture. Which one comes first depends on what is on screen, so a fresh
 // combination could turn up mid-battle: on production stage 2 the supply station cost a 0.33-0.42 s frame about 29 s in.
 // These tiny meshes are drawn first, each right after an instancing change, so every combination is compiled here.
 if(!warmShadowStandIns){const tex=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);tex.needsUpdate=true;const box=new THREE.BoxGeometry(.1,.1,.1),g=new THREE.Group();g.name='shadow program preparation';
  const mk=(inst,map,side)=>{const mat=new THREE.MeshStandardMaterial({map:map?tex:null,side}),o=inst?new THREE.InstancedMesh(box,mat,1):new THREE.Mesh(box,mat);o.castShadow=true;return o};
  for(const side of [THREE.FrontSide,THREE.DoubleSide])for(const inst of [false,true])for(const map of [false,true])g.add(mk(!inst,false,THREE.FrontSide),mk(inst,map,side));
  warmShadowStandIns=g}
 warmShadowStandIns.position.copy(camera.position);scene.add(warmShadowStandIns);scene.children.unshift(scene.children.pop());
 if(!warmStandIns){warmStandIns=[false,true].map(tinted=>{const m=new THREE.InstancedMesh(window.VernierFlame.geometry(THREE,.9),window.VernierFlame.material(THREE,0xffffff,.8),1);if(tinted)m.setColorAt(0,new THREE.Color(0x80dfff));m.name='warm stand-in';return m})}
 let enemyWarmRoots=[];try{enemyWarmRoots=legionRigModule?.enemyRenderWarmups?.(warmEnemyFrames)||[]}catch(error){console.warn('Enemy GPU preparation unavailable',error)}
 if([3,7].includes(campaignStage))enemyWarmRoots.push(...(window.AceAmbush?.warmRoots()||[]));
 try{enemyWarmRoots.push(...(legionRigModule?.flameWarmRoots?.()||[]))}catch(error){console.warn('Flame GPU preparation unavailable',error)}
 if(!window.Deployment?.active()&&window.RecoveryVehicle?.ready())enemyWarmRoots.push(RecoveryVehicle.warmRoot());
 for(const root of enemyWarmRoots)scene.add(root);
 for(const m of warmStandIns)scene.add(m);
 scene.traverseVisible(o=>{if(o.isLight)lit.add(o)});
 scene.traverse(o=>{const rec={o,visible:o.visible,culled:o.frustumCulled,count:o.isInstancedMesh?o.count:null};if(o.isLight)o.visible=lit.has(o);else if(!o.visible)o.visible=true;if(o.material)o.frustumCulled=false;if(o.isInstancedMesh&&o.count===0)o.count=1;touched.push(rec)});
 const viewport=renderer.getViewport(new THREE.Vector4()),scissor=renderer.getScissorTest(),shadows=renderer.shadowMap.needsUpdate;
 try{renderer.setScissorTest(false);renderer.setViewport(0,0,1,1);renderer.shadowMap.needsUpdate=true;renderer.render(scene,camera);
 // Shadow shaders are chosen before this render's lights are set up. The second
 // pass prepares shadows with the now-established live light count as well.
 renderer.shadowMap.needsUpdate=true;renderer.render(scene,camera)}catch(error){console.warn('Shader warm-up skipped',error)}
 finally{renderer.setViewport(viewport);renderer.setScissorTest(scissor);renderer.shadowMap.needsUpdate=renderer.shadowMap.enabled||shadows;for(const r of touched){r.o.visible=r.visible;r.o.frustumCulled=r.culled;if(r.count!==null)r.o.count=r.count}for(const m of warmStandIns)scene.remove(m);scene.remove(warmShadowStandIns);for(const root of enemyWarmRoots)scene.remove(root)}
 return renderer.info.programs.length-before}
function restartBattle(){if(campaignRun&&window.Intermission){Intermission.retry();return}const wasDemo=demoBattle;reset();if(wasDemo)beginDemoBattle()}
function returnToTitleMenu(){toggleMenu(false);window.MissionClear?.reset?.();window.DemoStages?.cancel();window.Deployment?.reset();window.StageStory?.reset();endDemoBattle();window.Intermission?.abandon();window.Intermission?.close?.();reset();titleActive=true;titleElapsed=0;paused=false;document.body.dataset.screen='title';$('hud').style.visibility='hidden';$('titleSplash').hidden=true;$('titleScreen').style.display='flex';window.DemoStages?.init();window.GameMusic?.update();clock.getDelta()}
// A failed model download is the one boot error a phone player can fix themselves (reload on a better
// signal). The toast sits under the opening/title screens, so this notice stays on top until reloaded.
function showLoadFailure(){if(document.getElementById('loadFailure'))return;const d=document.createElement('div');d.id='loadFailure';d.setAttribute('role','alert');d.style.cssText='position:fixed;left:50%;bottom:12%;transform:translateX(-50%);z-index:400;max-width:80%;padding:10px 14px;background:#2a1514ee;border:1px solid #d77a5e;color:#ffe2d6;font:13px/1.5 sans-serif;text-align:center;pointer-events:auto';d.textContent='機体データを読み込めませんでした。電波の良い場所で再読み込みしてください。';const b=document.createElement('button');b.type='button';b.textContent='再読み込み';b.style.cssText='display:block;margin:8px auto 0;min-height:44px;padding:0 18px;font:13px sans-serif';b.onclick=()=>location.reload();d.append(b);document.body.append(d)}
function animate(){
window.PoseDamper?.restore();
 requestAnimationFrame(animate);
 const perf=window.GamePerf;
 if(perf){const active=!paused&&!over&&!titleActive&&!document.hidden&&!window.Deployment?.active()&&!window.MissionClear?.active()&&!window.StageStory?.active()&&!window.LandBoss?.cinematic()&&!window.Intermission?.isOpen();
 const drones=targets.reduce((n,u)=>n+(u.drone&&!u.dead?1:0),0),missiles=effects.reduce((n,e)=>n+(e.specialMissile||e.weaponIndex===6?1:0),0);
 const blastStats=window.Blasts?.stats();
 const label=drones?'ドローン戦':(effects.length>60||(blastStats&&blastStats.fire+blastStats.smoke>80))?'爆発・弾幕':missiles>3?'ミサイル戦':targets.some(u=>!u.dead&&(u.isAce||u.boss||u.spaceHeavyBoss||u.landBoss||u.vesperBoss||u.fortressBoss))?'ボス戦':'通常戦闘';
 perf.begin({active,stage:campaignRun?campaignStage:demoStage,label,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles});}
 try{
if(over||titleActive)defeatedLock?.cancel();
if(paused||over||titleActive||document.hidden)stopEngineAudio();
const frameElapsed=Math.min(clock.getDelta(),1);
let dt=Math.min(frameElapsed,.08);
renderDelta=dt;
// A boss arrival scene never outlives the battle: mission end, the victory shot or an opened briefing/result ends it.
if(window.StageStory?.active()&&(over||window.MissionClear?.active()||window.Intermission?.isOpen()))StageStory.skip();
stageBackdrop?.tick(dt);
// Effect particles (explosions, flashes) keep burning out during scenes and the clear shot, so nothing from the last moment of play hangs frozen over them.
window.GamePerf?.mark('setup');
if(!paused){window.Blasts?.tick(dt);window.Fx?.tick(dt);window.AirCarrier?.tick(dt);if(window.StageGimmicks&&player&&!titleActive){StageGimmicks.tick(dt);if(target&&target.enemy&&!target.dead&&!lockable(target)){target=null;chooseTarget()}}}
window.GamePerf?.mark('particles');
window.Broadcast?.tick(dt);window.SiloRuntime?.tick(dt);window.AktauRuntime?.tick(dt);window.CarrierShowdown?.tick(dt);
window.EnemyDrones?.presence(!(window.StageStory?.active()||window.Deployment?.active()||window.MissionClear?.active()||window.LandBoss?.cinematic()));
updateSpaceQuality(frameElapsed);

if(window.Deployment?.active())
{
window.PlayerTransformer?.ensure(); /* the sortie scene returns before the battle tick below: without this the Grimoire is only loaded after the scene and the Raven shows in it (2026-12-03 user) */
Deployment.tick(dt);
window.GameMusic?.update();
renderGame();
return
}
if(window.MissionClear?.active())
{
defeatedLock?.cancel();
MissionClear.tick(frameElapsed);
window.PlayerTransformer?.sceneEnd(frameElapsed); /* B78: the clear movie holds the battle too (mission-clear.js poses only skinned legions) */
updateSceneSaberBeams(frameElapsed);
renderGame();
return
}
if(document.hidden&&window.SiloRuntime?.holdsClear())return;
if(window.SiloRuntime?.recovering()&&!paused){SiloRuntime.recoveryTick(dt);renderGame();return}
if(window.CarrierShowdown?.recovering()&&!paused){CarrierShowdown.recoveryTick(dt);renderGame();return}
// Stage 5 boss arrival cut-scene (land-boss.js): the battle holds while the camera shows it in.
if(window.LandBoss?.cinematic()&&!paused)
{
LandBoss.cinemaTick(frameElapsed);
window.PlayerTransformer?.sceneEnd(frameElapsed); /* B78 */
updateSceneSaberBeams(frameElapsed);
renderGame();
return
}
// Boss arrival scenes of the other stages (stage-story.js): same idea, the battle holds while the camera and the talk play.
if(window.StageStory?.active()&&!paused)
{
defeatedLock?.cancel();
// Purely visual effects (tracers, sparks, smoke) keep running and burning out while a scene plays: a scene that fires or explodes things would otherwise leave them hanging in the air.
for(let i=effects.length-1;i>=0;i--){const e=effects[i];if(e.enemyWeapon||e.enemyBolt||e.impact||e.specialMissile)continue;e.life-=dt;if(e.life<=0){if(!window.MissileVisuals?.release(e.m)&&!effectPool?.release(e.m)&&!beamPool?.release(e.m)){scene.remove(e.m);e.m.geometry?.dispose();e.m.material?.dispose()}effects.splice(i,1);continue}if(e.update){e.update(e,dt);continue}if(e.v&&!e.beam&&!e.casing)e.m.position.addScaledVector(e.v,dt);
 // The same ageing as in battle: flashes and blasts grow and fade, smoke swells, debris particles fall and shrink (without it they drifted up and hung in the air).
 if(e.impactFlash){const p=1-e.life/e.max;e.m.scale.setScalar(.12+p*.95);e.m.material.opacity=Math.max(0,1-p)*.9}else if(e.blast){e.m.scale.setScalar((1-e.life/e.max)*e.scale+1);e.m.material.opacity=Math.max(0,e.life/e.max)*.42}else if(e.missileSmoke||e.wreckSmoke){e.m.scale.multiplyScalar(1+dt*.8);e.m.material.opacity=(e.wreckSmoke?.6:.48)*Math.max(0,e.life/e.max)}else if(!e.beam&&!e.casing){if(!isSpace()&&e.v)e.v.y-=dt*15;e.m.scale.multiplyScalar(e.smoke?1+dt*.5:1-dt*.35)}}
StageStory.tick(frameElapsed);
window.PlayerTransformer?.sceneEnd(frameElapsed); /* the Grimoire is not posed by the movie's rig calls: it is ticked here (idle, walking when the movie moves it), 2026-12-19 B78 */
updateSceneSaberBeams(frameElapsed);
window.GameMusic?.update();
renderGame();
return
}
// Hit stop: a few hundredths of a second where play almost freezes on a heavy impact (effects keep burning).
// The stopped time is paid back right after (play runs up to 1.5x until it has caught up), so a combo or an animation takes no longer overall.
if(finishSlow>0&&!paused){finishSlow=Math.max(0,finishSlow-frameElapsed);dt*=.25;if(finishSlow===0)finishFocus=null}
// Finishing-beat letterbox (2026-12-17, PV comparison idea): black bars slide in top and bottom for the slow finishing beat in the third-person view.
{const on=finishSlow>0&&cameraMode==='tps'&&!over;if(on!==cineBarsOn){cineBarsOn=on;$('cineBars')?.classList.toggle('on',on)}}
if(!paused&&performance.now()<slowMoUntil)dt*=slowMoK; // carrier kill slow motion (2026-11-22)
if(hitStop>0&&!paused){hitStop=Math.max(0,hitStop-frameElapsed);hitStopDebt+=dt*.94;dt*=.06}else if(hitStopDebt>0&&!paused){const extra=Math.min(hitStopDebt,dt*.5);hitStopDebt-=extra;dt+=extra}
if(!paused&&!titleActive&&!window.Intermission?.isOpen())
window.MissionRuntime?.tick(dt);
window.Intermission?.observe();
window.GameMusic?.update();
if(window.Intermission?.isOpen())
return;
shadowRefreshTimer-=dt;
if(renderer.shadowMap.enabled&&shadowRefreshTimer<=0)
{
renderer.shadowMap.needsUpdate=true;
shadowRefreshTimer=coarseDeviceGlobal?.28:.14
}
if(window.TitleGate?.isSplash())return;
if(titleActive)
{
if(document.body.dataset.screen!=='title')return;
titleElapsed+=document.hidden||window.FreeHangar?.isOpen()||window.GamePicker?.isOpen()?0:frameElapsed; // pause demo auto-start while the hangar or a list is open
$('titleCountdown').textContent=window.DemoStages?.ready()?DemoStages.countdown():Math.max(0,Math.ceil(DEMO_TITLE_DELAY-titleElapsed))+'秒後に地上デモ開始';
if(titleElapsed>=DEMO_TITLE_DELAY){if(window.DemoStages?.ready()){if(!DemoStages.pending())DemoStages.start()}else startTitleDemo('ground');return}
if(document.body.dataset.screen==='title')return;
camera.position.set(player.g.position.x-13+Math.sin(titleElapsed*.2)*2,7.7,player.g.position.z-20);
camera.lookAt(player.g.position.clone().add(new V(-6,4.8,0)));
player.g.rotation.y=.25;
allies.forEach((u,i)=>u.g.rotation.y=.15+i*.25);
renderGame();
return
}
if(paused)
return;
time+=dt;
const wasPreparingEvade=QuickBoost.preparing(quickBoostState);
quickBoostState=QuickBoost.step(quickBoostState,dt);
if(wasPreparingEvade&&!QuickBoost.preparing(quickBoostState)){shake=Math.max(shake,.12);sfx('boost',player.g.position)}
for(
const unit
of units)
unit.frameStart=unit.g.position.clone();
cool-=dt;
shake*=Math.pow(.91,Math.min(frameElapsed,.1)*60); // 2026-12-17: per real second, not per frame (at 30 fps the same jolt used to last twice as long)
$('flash').style.opacity*=.92;
updateBattleFrame(dt);window.PlayerTransformer?.tick(dt);
window.GamePerf?.mark('enemies-allies');
window.TransformerAce?.tick(dt);
updateMeleeCombat(dt);
window.MissileVisuals?.tick?.(dt);
if(window.MissionClear?.active())
{
MissionClear.tick(0);
renderGame();
return
}
advanceHitReactions(dt);
for(
const unit
of units)
{
// Shoulder-cannon rule (2026-11-10 user): a machine firing its shoulder cannon plants itself — while the
// cannon is deployed for firing, AI-driven machines do not travel; they hold the brace pose and shoot from
// where they stand (all machines). The human player's own movement is left to the player.
const cr=unit.g?.userData?.skinnedLegion;
if(cr&&!unit.dead&&(unit!==player||auto)&&cr.cannonHold>0&&!isSpace()&&unit.frameStart){unit.g.position.x=unit.frameStart.x;unit.g.position.z=unit.frameStart.z}
if(unit.frameStart)
unit.velocity=unit.g.position.clone().sub(unit.frameStart).multiplyScalar(1/Math.max(dt,.001))
}
updateProjectiles(dt);
if(window.MissionClear?.active())
{
MissionClear.tick(0);
renderGame();
return
}
updateEffects(dt);
if(target&&!target.dead&&!target.dormant&&!scopeActive&&!auto)
{
const toLock=target.g.position.clone().sub(player.g.position),lockYaw=Math.atan2(-toLock.x,-toLock.z),yawDelta=Math.atan2(Math.sin(lockYaw-manualYaw),Math.cos(lockYaw-manualYaw));
// 2026-12-17: a locked target passing almost straight overhead (a drone crossing above while the player boosts under it) flipped the
// heading about 180 degrees in half a second and swung the camera round through the player. On the ground the turn toward the lock
// fades out when the target is under 24 m away across the ground and stops under 8 m; in space it is unchanged.
const lockReach=isSpace()?1:THREE.MathUtils.clamp((Math.hypot(toLock.x,toLock.z)-8)/16,0,1);
manualYaw+=yawDelta*lockReach*(1-Math.exp(-dt*(isSpace()?8:4.2)));
manualYaw=Math.atan2(Math.sin(manualYaw),Math.cos(manualYaw))
}
let yaw=auto?(target&&!target.dead?Math.atan2(player.g.position.x-target.g.position.x,player.g.position.z-target.g.position.z):player.g.rotation.y):manualYaw;
if(auto&&demoBattle)
{
if(demoCameraYaw===null)
demoCameraYaw=yaw;
const turn=Math.atan2(Math.sin(yaw-demoCameraYaw),Math.cos(yaw-demoCameraYaw));
demoCameraYaw+=turn*(1-Math.exp(-dt*3));
yaw=demoCameraYaw
}
// Boost camera (2026-12-17, user: "2つとも入れて" after the same-genre PV comparison): while the player boosts on the ground the
// camera drops from 8 m to under 5 m, closes from 22 m to 17 m and steps a little to the side, so the ground streams past
// just below it; on the way in it follows more loosely for a moment (left behind by the burst), then settles back when the
// boost ends. Off in space, in the scope and in the cockpit view.
{const want=(!isSpace()&&cameraMode==='tps'&&!scopeActive&&!over&&(playerBoostFx>0||QuickBoost.intensity(quickBoostState)>0))?1:0;boostCam+=(want-boostCam)*(1-Math.exp(-dt*(want>boostCam?2.6:3.4)));boostCamRising=want>boostCam+.05}
let offset=new V(6+1.6*boostCam,8+pitch*17-3.3*boostCam,22-5*boostCam).applyAxisAngle(new V(0,1,0),yaw),desired=player.g.position.clone().add(offset);
camera.position.lerp(desired,1-Math.exp(-dt*(isSpace()&&hoverActive?14:boostCamRising?5:9)));
if(boostCam>.01&&mapLayout?.terrain){const floor=(mapLayout.terrain.height(camera.position.x,camera.position.z)||0)+1.8;if(camera.position.y<floor)camera.position.y=floor}
// Finishing beat camera: leans in low beside the player for the slow FINISH_SLOW (0.55 s) (applied directly, the follow lerp runs on slowed time).
if(finishSlow>0&&finishFocus&&cameraMode==='tps'){const k=Math.sin(Math.min(1,(FINISH_SLOW-finishSlow)/FINISH_SLOW)*Math.PI);camera.position.lerp(player.g.position.clone().add(new V(9,3.4,12).applyAxisAngle(new V(0,1,0),yaw)),.6*k)}
const shakeAmp=shake*Math.min(1,shake/.45);{const n=shakeNoise();camera.position.x+=n.x*shakeAmp*.42;camera.position.y+=n.y*shakeAmp*.34-footDip-landDipNow()}footDip*=.82;
if(auto&&demoBattle&&!over)
resolveDemoCamera(camera.position);
let look=player.g.position.clone().add(new V(0,5.2,0)).add(new V(0,0,-28).applyAxisAngle(new V(0,1,0),yaw));
if(target&&!target.dead&&!scopeActive)
look.lerp(target.g.position.clone().add(new V(0,4,0)),.20);
camera.lookAt(look);
if(shakeAmp>.002)camera.rotateZ(shakeNoise().roll*shakeAmp*.022); // a small roll on hard hits reads as the frame being struck
updateScope(dt);
updateCockpit(dt);
updateMeleeCinema(dt);
// 2026-11-29 (same-genre reference): boost speed lines and edge vignette, deeper with thruster output (speed-lines.js).
window.SpeedLines?.update(titleActive||over||paused||scopeActive||window.StageStory?.active()||window.Deployment?.active()||window.MissionClear?.active()?0:Math.max(playerBoostFx,QuickBoost.intensity(quickBoostState)),frameElapsed);
if(!auto&&cameraMode==='tps'&&!scopeActive&&!meleeCinema){if(!isSpace()){const lag=new V(quickBoostState.direction.x,0,quickBoostState.direction.z).multiplyScalar(.28*QuickBoost.speed(quickBoostState)*dt);camera.position.sub(lag.clampLength(0,.45));}const pivot=player.g.position.clone().add(new V(0,6.5,0));camera.position.fromArray(RavenFlight.cameraPosition(pivot.toArray(),camera.position.toArray(),worldColliders));terrainCameraFloor(camera.position,pivot);camera.lookAt(look)}
if(mapLayout.ceiling&&camera.position.y>mapLayout.ceiling-6){const sk=mapLayout.skylight,open=sk&&Math.hypot(camera.position.x-sk.x,camera.position.z-sk.z)<sk.r-8;if(!open){camera.position.y=mapLayout.ceiling-6;camera.lookAt(look)}}
sun.position.copy(player.g.position).add(mapLayout.map==='desert-outpost'?desertSunOffset:urbanSunOffset);
sun.target.position.copy(player.g.position);
updateLockMarker();
if(radioAudioPending&&time>=radioUntil)
{
radioAudioPending=false;
GameAudio.play('radioClose')
}
radioTyping?.seek(time-radioStart);
$('radio').style.opacity=time<radioUntil?'1':'0';
updateAce(dt);
updateAlarm();
updateWarnings(dt);updateMissileAlert(dt);updateStaggerHud();
sparkClock-=dt;
if(sparkClock<=0)
{
sparkClock=.16;
for(
let u
of units)
{
if(u.dead||u.g.position.distanceTo(player.g.position)>180)
continue;
for(
let k
of ['head','left','right'])
if(u.parts[k].hp<u.parts[k].max*.7)
sparkPart(u,k)
}
}
window.GamePerf?.mark('combat-effects');
hudtick+=dt;
updateHudTick();
const aceDisplayWeapon=legionRigModule?.presentGroundAceCombatPose?.(aceUnit,dt);
if(aceDisplayWeapon===5)updateSaberBeams(aceUnit,5);
renderGame()
}finally{perf?.end(over?(missionOutcome||'defeat'):null)}
}
// The battle frame while the mission runs: player control, flight, weapons, enemies, allies, support, melee (was the if(!over) block of animate). Split out of animate() verbatim (refactor stage 3, 2026-11-30).
// The demo autopilot's one frame (refactor stage 3, 2026-12-01): moved verbatim out of updateBattleFrame. It wrote the
// frame's moving / boosting / forward locals, so it starts from their initial values and hands them back.
function updateAutopilot(dt,playerStart){let moving=0,boosting=false,forward=0;

if(!isSpace()&&player.frame!=='grendel'&&time>3&&Math.floor((time-dt)/11)<Math.floor(time/11))
jumpRequest=true;
const demoSniper=player.frame==='lynx'&&hasWeapon(player,2);let demoSniperHasLOS=false;
if(demoSniper){
if(weapon!==2)select(2);
const distance=player.g.position.distanceTo(target.g.position);
demoSniperHasLOS=sniperHasClearShot(target);
if(!scopeActive&&demoSniperHasLOS&&time>=demoSniperScopeReadyAt&&distance>115&&distance<260){scopeActive=true;scopeTime=0;demoSniperScopeUntil=1e9;sfx('scope');updateScopeButton()}
if(scopeActive&&!demoSniperHasLOS){scopeActive=false;scopeTime=0;demoSniperScopeReadyAt=time+.35;updateScopeButton()}
if(scopeActive){const aim=target.g.position.clone().sub(player.g.position);manualYaw=Math.atan2(-aim.x,-aim.z);pitch=THREE.MathUtils.clamp(Math.atan2(aim.y-2.4,Math.hypot(aim.x,aim.z)),-.35,.4)}
if(time>=sniperJamReadyAt&&targets.some(e=>e.sniperThreatUntil>time&&e.aimTarget===player&&e.g.position.distanceTo(player.g.position)>120))activateSniperJam(true)
}else{
let phase=Math.floor(time/6)%5;
if(phase!==cycle)
{
cycle=phase;
// A free-hangar loadout (free-hangar.js) cycles its own guns and blade; the classic demo kit cycles MG..knife.
const melee=player.loadout.find(isMelee),guns=player.loadout.filter(w=>!isMelee(w)&&w!==6&&w!==7),pick=!campaignLoadout?(phase===3&&!hasWeapon(player,3)?0:phase):phase===4&&melee!=null?melee:guns.length?guns[phase%guns.length]:melee;
select(pick);
const lines={0:['SHRIKE 3 / SQUAD LINK','敵機を捕捉。マシンガンで装甲を削ります。'],1:['SHRIKE 3 / SQUAD LINK','バズーカ装填。敵の装甲を崩します。'],2:['SHRIKE 1','ビームライフル、射線確保。'],3:['SHRIKE 1','キャノン砲、発射。基地施設を破壊する。'],4:['SHRIKE 1','ブースト接近。ヒートダガーで切り開く。'],5:['SHRIKE 1','ブースト接近。ビームサーベルで斬り込む。'],8:['SHRIKE 1','ショットガン、距離を詰める。']};
radio(...(lines[pick]||lines[4]))
}}
if(!isSpace()&&target.flightPack&&Math.abs(target.g.position.y-player.g.position.y)>12&&isMelee(weapon)){const gun=player.loadout.find(w=>!isMelee(w)&&hasWeapon(player,w));if(gun!=null)select(gun)}
const demoLOS=demoSniper?demoSniperHasLOS:isMelee(weapon)||isSpace()?true:demoClearShot(target,weapon);
if(demoLOS)demoLosBlockedSince=-1;else{if(demoLosBlockedSince<0)demoLosBlockedSince=time;else if(time-demoLosBlockedSince>2.5){demoLosSide=-demoLosSide;demoLosBlockedSince=time}}
let dest=target.g.position.clone(),dist=isMelee(weapon)?meleeGap(player,target):dest.distanceTo(player.g.position),want=demoSniper?(demoSniperHasLOS?250:105):isMelee(weapon)?8:weapon===8?28:weapon===0?65:85;
const fireRange=isMelee(weapon)?Infinity:(DEMO_FIRE_RANGE[weapon]??220);
let dir=dest.sub(player.g.position);const demoMotion=DemoDirector.motion(time,isSpace());
if(!isSpace())dir.y=0;
dir.normalize();
if(isSpace()){
 const side=new V(-dir.z,0,dir.x).normalize(),drive=dir.clone().multiplyScalar(dist>want?1:dist<want*.65?-.6:0).addScaledVector(side,demoSniper&&scopeActive?0:demoMotion.orbit);drive.y+=demoSniper&&scopeActive?0:demoMotion.vertical;if(drive.length()>1)drive.normalize();
 boosting=demoMotion.boost&&boost>1&&boostHot<=0;SpaceRuntime.playerStep(drive,dt,boosting,playerStart,drive.y);moving=drive.length();
}else if(demoApproachHold(dist,want))
{
player.g.position.addScaledVector(dir,dt*(isMelee(weapon)?38:18));
moving=1;
forward=1;
boosting=(isMelee(weapon)||Math.floor(time/8)%2===1)&&boostHot<=0
}
else
{
let side=new V(-dir.z,0,dir.x);
if(demoSniper&&dist<110)player.g.position.addScaledVector(dir,-dt*13);
const band=ENGAGE_BAND[weapon];if(!isMelee(weapon)&&!demoSniper&&band&&dist<band[0])player.g.position.addScaledVector(dir,-dt*14);
if(!demoLOS&&!demoSniper){side.normalize();player.g.position.addScaledVector(side,demoLosSide*20*dt).addScaledVector(dir,dt*8);moving=1;boosting=boostHot<=0&&demoBoostGate(20)}else if(demoSniper&&scopeActive){moving=0}else{player.g.position.addScaledVector(side,demoMotion.orbit*dt);
moving=Math.min(1,Math.abs(demoMotion.orbit)/18)}
}
player.g.rotation.y=Math.atan2(-dir.x,-dir.z);
// The demo sniper opens with an ordinary scoped shot, then charges each following one to full before firing it.
if(demoSniper&&demoSniperHasLOS&&scopeActive&&scopeTime>=.6&&dist>=95&&demoSniperScopeShots>0&&canChargeShot()&&cool<=0){beamHeld+=dt;if(beamHeld>=ChargeBeam.FULL){chargeShot(player,target,1);demoSniperScopeShots++;beamHeld=0;cool=weapons[2].rate+.35}}
else if(cool<=0&&(!isMelee(weapon)||dist<=MELEE_REACH&&meleeOpening(player,target))&&(isMelee(weapon)||demoLOS&&dist<=fireRange)&&(!demoSniper||demoSniperHasLOS&&(dist<95||scopeActive&&scopeTime>=.6)))
{
beamHeld=0;
const meleeBefore=player.melee;
shoot(player,target,weapon);
if(demoSniper&&scopeActive)demoSniperScopeShots++
if(!isMelee(weapon)||(player.melee&&player.melee!==meleeBefore))cool=weapons[weapon].rate
}
// The demo pilot also fires the backpack shoulder cannons (a secondary) now and then, at targets in range.
// Whichever secondary is equipped (shoulder cannons or the missile launcher) is used; with the main weapon out of rounds / reloading the pilot reaches for it much more often (2026-11-10 user: the demo sniper never used its missiles; restored 2026-11-13 after a merge dropped it).
// Cannons need a clear line; guided missiles arc over cover.
{const sec=[3,6,7].find(w=>player.loadout.includes(w)),dry=!isMelee(weapon)&&(magazines?.[weapon]?.remaining>0||magazines?.[weapon]?.n===0);
if(sec&&target&&!target.dead&&dist<(sec===3?240:300)&&(sec!==3||isSpace()||demoClearShot(target,3))&&(!demoSniper||demoSniperHasLOS||dry||sec!==3)&&rnd()<dt*(dry?4:sec===3?1.4:.9))fireSecondary(sec)}

return {moving,boosting,forward}}
// The player's own controls for one frame (refactor stage 3, 2026-12-01): moved verbatim out of updateBattleFrame. It wrote
// the frame's moving / boosting / strafe / forward locals, so it starts from their initial values and hands them back.
function updateManualControl(dt,playerStart){let moving=0,boosting=false,strafe=0,forward=0;

let x=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+stick.x,z=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0)+stick.y;
let d=new V(x,0,z);
if(d.length()>1)
d.normalize();
strafe=d.x;
forward=-d.z;
d.applyAxisAngle(new V(0,1,0),manualYaw);
boosting=(keys.ShiftLeft||keys.ShiftRight||boostHeld||((keys.KeyJ||jumpHeld)&&!flightGrounded&&!isSpace()))&&boost>1&&boostHot<=0;
const dashSpeed=QuickBoost.speed(quickBoostState);
const dashDir=new V(quickBoostState.direction.x,0,quickBoostState.direction.z);
if(isSpace()){
 SpaceRuntime.playerStep(d,dt,boosting,playerStart);
 player.g.position.addScaledVector(dashDir,dashSpeed*dt*1.5);
}else{
 const walkSpeed=10*campaignMobility*(weaponPose>0?.25:1);
 const heldSpeed=45*campaignMobility*(player.booster==='high_mobility_vernier'?1.25:1)*(weaponPose>0?.25:1); // keep the pre-B slowdown while firing (12/19 ドラさん)
 const brace=QuickBoost.groundPose(quickBoostState);
 const velocity=d.clone().multiplyScalar(brace?0:boosting?heldSpeed:walkSpeed);
 if(dashSpeed>0){
  // Keep the stronger forward component when held boost takes over.
  const dashAlong=velocity.dot(dashDir);
  const burstWithInput=dashSpeed+(brace?0:walkSpeed*d.dot(dashDir));
  velocity.addScaledVector(dashDir,Math.max(0,burstWithInput-dashAlong));
 }
 const recentDash=quickBoostState.cooldown>QuickBoost.constants.cooldown-.42;
 const alignedHold=boosting&&recentDash&&d.dot(dashDir)>.98;
 if(alignedHold&&player.g.userData.lastGroundSpeed!=null){
  const prior=player.g.userData.lastGroundSpeed;
  const requested=velocity.dot(dashDir);
  const limit=145*dt;
  const next=THREE.MathUtils.clamp(requested,prior-limit,prior+limit);
  velocity.addScaledVector(dashDir,next-requested);
 }
 player.g.userData.lastGroundSpeed=velocity.dot(dashDir);
 const coast=player.g.userData.boostCoast;
 const canCoast=!brace&&flightGrounded&&!jumpRequest&&!player.melee&&!player.hitReact;
 if(canCoast&&(dashSpeed>0||boosting)&&velocity.lengthSq()>0){
  const duration=player.frame==='bastion'||player.frame==='grendel'?.38:player.frame==='kestrel'||player.frame==='lynx'?.22:.30;
  player.g.userData.boostCoast={velocity:velocity.clone().clampLength(0,24),duration,remaining:duration};
 }else if(canCoast&&d.lengthSq()===0&&coast?.remaining>0){
  const used=Math.min(dt,coast.remaining);
  velocity.copy(coast.velocity).multiplyScalar((coast.remaining-used*.5)/coast.duration*used/dt);
  coast.remaining-=used;
 }else delete player.g.userData.boostCoast;
 player.g.position.addScaledVector(velocity,dt);
}
moving=d.length();
player.g.position.x=THREE.MathUtils.clamp(player.g.position.x,arena().x[0],arena().x[1]);
player.g.position.z=THREE.MathUtils.clamp(player.g.position.z,arena().z[0],arena().z[1]);
resolveMeleeApproach(player,playerStart,player.melee?.victim||((keys.Space||fireHeld)&&isMelee(weapon)?target:null));
if(target)
{
let dir=target.g.position.clone().sub(player.g.position);
player.g.rotation.y=Math.atan2(-dir.x,-dir.z)
}
else
player.g.rotation.y=manualYaw;
mobileWeaponPad?.input.tick(time);
const chargeable=canChargeShot();
if(chargeable){const held=keys.Space||fireHeld;
 if(held&&cool<=0&&!(magazines?.[2]?.remaining>0)){beamHeld+=dt;if(beamHeld>=ChargeBeam.FULL&&!beamFullCue){beamFullCue=true;sfx('lock')}}
 else if(!held&&beamHeld>0){if(beamHeld<.3)shoot(player,target,2);else chargeShot(player,target,ChargeBeam.level(beamHeld));cool=weapons[2].rate+(beamHeld<.3?0:.35);beamHeld=0;beamFullCue=false;beamReleased=true}}
else{beamHeld=0;beamFullCue=false}
if(scopeActive&&scopeWeapon()===3&&(keys.Space||fireHeld)){fireSecondary(3)}
else if(!chargeable&&!mobileWeaponPad?.input.ownsAttack()&&(keys.Space||fireHeld)&&cool<=0)
{
const meleeBefore=player.melee;
shoot(player,target,weapon);
if(!isMelee(weapon)||(player.melee&&player.melee!==meleeBefore))cool=weapons[weapon].rate
}
/* Flight update owns fuel consumption and recharge. */
return {moving,boosting,strafe,forward}}
function updateBattleFrame(dt){
if(!over)
{
// The demo sniper keeps the scope up and keeps firing while the target is in sniping range (2026-10-31 user); it comes out only when the target is gone, an enemy closes inside 95 m, or the target drifts out of range, and then it fights the normal way.
if(auto&&player?.frame==='lynx'&&scopeActive&&(!lockable(target)||target.g.position.distanceTo(player.g.position)<95||target.g.position.distanceTo(player.g.position)>275||time>=demoSniperScopeUntil||!sniperHasClearShot(target)))
{scopeActive=false;scopeTime=0;demoSniperScopeReadyAt=time+(lockable(target)&&target.g.position.distanceTo(player.g.position)<95?2.5:.5);updateScopeButton()}
if(!scopeActive&&!lockable(target))
chooseTarget();
updateAutoLock(dt);
let moving=0,boosting=false,strafe=0,forward=0;
player.g.userData.travelAim=false;
const playerStart=player.g.position.clone();
if(auto&&target&&!target.dead&&!player.melee&&!meleeStunned(player))
{const a=updateAutopilot(dt,playerStart);moving=a.moving;boosting=a.boosting;forward=a.forward}
else
if(!auto&&!resupply&&!player.melee?.confirmedTarget&&!meleeStunned(player))
{const m=updateManualControl(dt,playerStart);moving=m.moving;boosting=m.boosting;strafe=m.strafe;forward=m.forward}
// Grendel's ordinary walking follows its heavy native stride. Preserve boost, jump and melee travel.
const heavyWalkLimit=GrendelFrame.groundStepLimit({frame:player.frame,space:isSpace(),grounded:flightGrounded,boosting,quickBoost:QuickBoost.speed(quickBoostState),melee:!!player.melee,hit:!!player.hitReact,jump:jumpRequest,mobility:campaignMobility});
if(Number.isFinite(heavyWalkLimit)){const step=player.g.position.clone().sub(playerStart).setY(0),limit=heavyWalkLimit*dt;if(step.length()>limit){step.setLength(limit);player.g.position.x=playerStart.x+step.x;player.g.position.z=playerStart.z+step.z}}
if(meleeHull(player.melee?.victim))resolveMeleeCollision(player,playerStart,player.collisionRadius||2.8,player.melee.victim);else if(isSpace())player.g.position.fromArray(RavenSpace.resolve(player.g.position.toArray(),playerStart.toArray(),worldColliders,2.8));else resolveWorldCollision(player.g.position,player.collisionRadius||2.8,playerStart);
if(!auto&&window.Tutorial?.step()==='move')window.Tutorial.recordForwardTravel?.(playerStart,player.g.position,forward,manualYaw);
const playerStride=playerStart.distanceTo(player.g.position)/Math.max(dt,.001);
if(auto)
{
health=Math.min(playerArmorMax,health+dt*42);
for(
const p
of Object.values(player.parts))
if(p.hp>0&&p.hp<p.max)
p.hp=Math.min(p.max,p.hp+dt*8)
/* Flight update owns fuel consumption and recharge. */}
if(!player.melee?.confirmedTarget)updatePlayerFlight(dt,boosting,playerStart);
player.g.userData.gameBoosting=!!boosting; /* read by the rebuilt ace (player-transformer.js): the demo's boost and the manual boost both reach it */
playerBoostFx=boosting&&moving>.1?.5:0; // read by the speed lines further down this frame (outside this block's scope)
const rollerGrounded=GrendelFrame.groundRoller({frame:player.frame,space:isSpace(),grounded:flightGrounded,boosting,quickBoost:QuickBoost.speed(quickBoostState)});
const wasRolling=!!player.g.userData.groundRoller;
player.g.userData.groundRoller=rollerGrounded&&!QuickBoost.groundPose(quickBoostState)&&playerStride>.5&&!player.melee&&!player.hitReact;
if(player.g.userData.groundRoller&&!wasRolling){sfx('rollerDash');sfx('rollerMotorStart')}else if(wasRolling&&!player.g.userData.groundRoller)stopAudioEvent('rollerMotorStart');
hoverActive=boosting&&!rollerGrounded;
if(!isSpace()){
const hoverLift=boosting&&flightGrounded&&!rollerGrounded?.65+Math.sin(time*9)*.08:0;
const lastHoverLift=player.g.userData.boostHoverLift||0;
const boostHoverLift=flightGrounded&&!rollerGrounded
 ? lastHoverLift+THREE.MathUtils.clamp(hoverLift-lastHoverLift,-4*dt,4*dt)
 : hoverLift;
player.g.userData.boostHoverLift=boostHoverLift;
player.g.position.y=altitude+boostHoverLift;
}
player.g.userData.walkSpeed=playerStride;
locomotion(player,Math.min(1,playerStride/(boosting?45:10)),boosting&&!rollerGrounded,altitude>flightGroundHeight+.05,dt,strafe,forward);
updateSupply(dt);
/* MissionRuntime owns the active stage objective. */
if(player.g.userData.model&&!resupply)
player.g.userData.visual.position.y=modelTemplate.position.y+(boosting?-.28:0);
updateSystems(dt,moving,boosting);
thrusterTime-=dt;
if(!isSpace()&&(rollerGrounded?player.g.userData.groundRoller:boosting||altitude>flightGroundHeight+.05||QuickBoost.speed(quickBoostState)>0)&&thrusterTime<=0)
{
thrusterTime=.08;
for(
let sign
of [-1,1])
{
const rollerDust=!!player.g.userData.groundRoller,foot=rollerDust?player.g.userData.skinnedLegion?.skin.skeleton.getBoneByName(sign<0?'LeftFoot':'RightFoot'):null;
let pos=foot?foot.getWorldPosition(new V()).add(new V(0,0,.6).applyQuaternion(player.g.getWorldQuaternion(new THREE.Quaternion()))):player.g.localToWorld(new V(sign*.7,1,1));
if(rollerDust)pos.y=RavenFlight.supportAt(pos.x,pos.z,flightGroundHeight,worldColliders)+.1;
if(rollerDust&&window.Blasts?.dust){Blasts.dust(pos,.45);continue}
let m=createGameMesh(new THREE.IcosahedronGeometry(.24,0),createStandardMaterial({color:0xc2b697,transparent:true,opacity:.3}, true));
m.position.copy(pos);
scene.add(m);
effects.push({m,v:rollerDust?new V((rnd()-.5)*.7,.5,2+rnd()).applyQuaternion(player.g.getWorldQuaternion(new THREE.Quaternion())):new V((rnd()-.5)*4,1,(rnd()-.5)*4),life:.5,max:.5,smoke:true,rollerDust,supportHeight:flightGroundHeight,update:rollerDust?updateRollerDust:undefined})
}
}
if(!player.g.userData.model)
{
player.g.userData['leg-1'].rotation.x=Math.sin(time*(boosting?18:10))*.4*moving;
player.g.userData.leg1.rotation.x=-Math.sin(time*(boosting?18:10))*.4*moving;
for(
let s
of [-1,1])
{
player.g.userData['jet'+s].visible=boosting;
player.g.userData['jet'+s].scale.y=2+rnd()*2
}
}
window.GamePerf?.mark('player-mission');
updateSupportFire(dt);
window.FleetRuntime?.tick(dt);
window.VesperBoss?.tick(dt);window.FortressRuntime?.tick(dt);
window.LandBoss?.tick(dt);
updateDefeatFx(dt);
// First-sortie tutorial (2026-12-19, ベック第1面): while the control check is on screen the enemies hold still and cannot hurt the player
// (the player was being shot during the shooting step). Finishing or skipping it brings the AI back.
const tutorialHold=!!globalThis.Tutorial?.active?.();
if(!tutorialHold)window.EnemyDrones?.tick(dt);
tickDefeatedLock(dt);
updateAllies(dt);
if(!tutorialHold)updateEnemyUnits(dt,forward);
}
}
// Allies: orders, movement, firing, support (loop over allies). Split out of updateBattleFrame() verbatim (refactor stage 3, 2026-11-30).
// Squad formation vs. spread (ally-formation.js): one shared decision per frame for the wingmen on the default flank order.
let allyFormationSquad=null;
function allyFormationStep(dt){const AF=globalThis.AllyFormation;if(!AF)return null;if(!allyFormationSquad||allyFormationSquad.t0>time){allyFormationSquad=Object.assign(AF.createSquad(),{t0:time,said:-99});globalThis.allyFormationSquad=allyFormationSquad}
 const sq=allyFormationSquad;if(!baseAlert)return sq;const live=targets.filter(t=>!t.dead&&!t.dormant),pp=player.g.position;
 const changed=AF.update(sq,{boss:live.some(t=>t.isAce||t.boss||t.spaceHeavyBoss||t.landBoss||t.vesperBoss||t.fortressBoss),playerHp:health/playerArmorMax,nearEnemies:live.filter(t=>t.alert&&t.g.position.distanceTo(pp)<AF.config.nearRadius).length},dt);
 // Each switch is announced once (2026-12-23: the return to spread was dropped when it came within 15 s of the formation call). Only a repeat of the same call within 15 s stays quiet.
 if(changed&&(sq.saidMode!==sq.mode||time-sq.said>15)){const caller=allies.find((a,i)=>!a.dead&&orders[i]===2);if(caller){sq.said=time;sq.saidMode=sq.mode;radio(caller.id+' / SQUAD LINK',sq.mode==='formation'?'隊形を組む。背後と側面はこちらで押さえる。':'散開する。各機、別の敵を受け持て。')}}
 const aims=allies.map(a=>a.dead?null:a.aimTarget).filter(Boolean);if(aims.length>1&&new Set(aims).size<aims.length)sq.stats.sameTarget+=dt;return sq}
function updateAllies(dt){
const squad=allyFormationStep(dt);let flankSlot=0;
for(let i=0;i<allies.length;i++){
 const u=allies[i],order=orders[i];if(u.dead||u.fx)continue;if(updateAISideStep(u,dt))continue;if(meleeStunned(u)){if(!isSpace())robotMobility(u,0,false,dt,false);locomotion(u,0,isSpace(),isSpace(),dt);continue}if(u.melee){u.closeFor=0;robotMobility(u,0,false,dt,false);continue}
 const live=targets.filter(t=>!t.dead&&!t.dormant&&!guardTarget(t)),mechs=live.filter(t=>t.type==='mech');let at=(order===0||u.role==='support')&&target&&!target.dead&&!target.dormant?target:(mechs.length?mechs:live).sort((a,b)=>a.g.position.distanceToSquared(u.g.position)-b.g.position.distanceToSquared(u.g.position))[0]||null;
 // Default flank order: in formation every wingman takes a guard slot around the player; spread, the gunners split the enemies.
 const guardSlot=squad&&order===2&&baseAlert&&squad.mode==='formation'?flankSlot++:null,spreadPick=squad&&order===2&&baseAlert&&squad.mode==='spread'&&u.role!=='support';
 if((guardSlot!=null||spreadPick)&&live.length){const pp=player.g.position,cand=live.map(t=>({id:t,x:t.g.position.x,z:t.g.position.z,mech:t.type==='mech'})),taken=allies.filter(a=>a!==u&&!a.dead&&a.aimTarget).map(a=>a.aimTarget);
  const pick=AllyFormation.pickTarget(guardSlot??0,squad,cand,{x:u.g.position.x,z:u.g.position.z},{x:pp.x,z:pp.z,heading:player.g.rotation.y},taken);if(pick)at=pick.id}
 const equippedMelee=u.loadout.find(w=>isMelee(w)&&!weaponLost(u,w));
 const distance=at?at.g.position.distanceTo(u.g.position):Infinity,threat=effects.some(e=>e.enemyWeapon&&e.aimUnit===u&&e.m.position.distanceTo(u.g.position)<75),crippled=u.parts.right.hp<=0||(u.parts.left.hp<=0&&u.parts.head.hp<=0),tactic=SquadTactics.plan(u,{distance,order,support:u.role==='support',canMelee:guardSlot==null&&(!at||isSpace()||Math.abs(at.g.position.y-u.g.position.y)<=12)&&equippedMelee!=null&&u.parts.right.hp>0&&time>(u.meleeRest||0),meleeWeapon:equippedMelee,threat,space:isSpace(),crippled:crippled||!!u.retreatCalled},dt);if(tactic.retreat&&!u.retreatCalled){u.retreatCalled=true;radio(u.id+' / SQUAD LINK',crippled?'機体損傷、戦闘継続不能。補給基地へ後退する。':'装甲限界。補給基地へ後退する。')}u.state=tactic.mode;u.decoy=order===1&&!tactic.retreat;
 let dest=player.g.position.clone().add(new V(i===0?-17:19,0,9)),front=at?at.g.position.clone().sub(u.g.position).setY(0).normalize():new V(0,0,-1),side=new V(-front.z,0,front.x);u.repairDest=null;
 // Fighting slots are fixed around the enemy relative to the player's line (enemy -> player turned left / right), not
// re-derived from the ally's own bearing each frame: that offset point slid with the ally and made it orbit the enemy.
 if(at&&baseAlert){const axis=player.g.position.clone().sub(at.g.position);axis.y=0;if(axis.lengthSq()<1)axis.copy(front).multiplyScalar(-1);axis.normalize();const turn=tactic.approach?0:(i===0?-1:1)*(order===1?.45:.9);
  dest=tactic.approach?at.g.position.clone().addScaledVector(front,-tactic.range):at.g.position.clone().addScaledVector(axis.applyAxisAngle(new V(0,1,0),turn),tactic.range)}
 if(guardSlot!=null&&!tactic.retreat){const pp=player.g.position,sl=AllyFormation.slot(guardSlot,{x:pp.x,z:pp.z,heading:player.g.rotation.y});dest=new V(sl.x,pp.y,sl.z);u.state=sl.role==='rear'?'GUARD_REAR':'GUARD_SIDE'}
 // In blade range the ally plants and faces the enemy instead of chasing an offset point around it (it used to circle
 // at up to 140 deg/s). If no cut comes within 2.5 s (enemy hopping, knocked down), it drops back to guns for 6 s.
 if(at&&baseAlert&&tactic.approach&&distance<tactic.range+6){dest=u.g.position.clone();u.closeFor=(u.closeFor||0)+dt;if(u.closeFor>2.5){u.meleeRest=time+6;u.closeFor=0}}else u.closeFor=0;
 if(tactic.retreat){const base=supplyBases.filter(b=>b.g.visible).sort((a,b)=>a.g.position.distanceToSquared(u.g.position)-b.g.position.distanceToSquared(u.g.position))[0];if(base){dest=base.g.position.clone();u.repairDest=dest.clone();if(u.g.position.distanceTo(dest)<12&&time-(u.lastHitAt??-10)>3){u.hp=Math.min(u.max,u.hp+dt*45);if(u.hp>=u.max&&u.retreatCalled){for(const p of Object.values(u.parts)){p.hp=p.max;p.nodes.forEach(n=>n.visible=true)}legionRigModule?.setEquipmentWeapon(u,u.g.userData.selectedWeapon??0);u.retreatCalled=false;radio(u.id+' / SQUAD LINK','補給完了。戦線に復帰する。')}}}}
 if(!tactic.retreat&&allyCrowded(u,dest))u.roomUntil=time+ALLY_ROOM_HOLD;const givingRoom=!tactic.retreat&&time<(u.roomUntil||0);if(givingRoom){dest=allyRoomSpot(u,i);u.state='GIVE_ROOM'}
 u.tacticalTargetHeight=isSpace()?dest.y:undefined;if(!isSpace())dest.y=u.g.position.y;const d=dest.sub(u.g.position),allyStart=u.g.position.clone(),speed=isSpace()?32:u.frame==='kestrel'?23:19;const length=d.length();if(length>.1)u.g.position.addScaledVector(d,Math.min(1,dt*speed/length));if(tactic.dodge){u.dodgeAt=time;u.g.position.addScaledVector(side,dt*(isSpace()?55:34)*tactic.sign)}if(tactic.jump)u.mobilityClock=0;
 resolveWorldCollision(u.g.position,u.g.userData.skinnedLegion?3.3:2.8,allyStart);{// 2026-11-28 user: the ally's choice flickered melee/gun/melee for one frame and the arms jumped 100+ deg. A new choice must hold 0.2 s (at once if the current weapon is lost).
 const want=hasWeapon(u,tactic.weapon)&&!weaponLost(u,tactic.weapon)?tactic.weapon:u.loadout.find(w=>!weaponLost(u,w))??4,cur=u.g.userData.selectedWeapon;
 if(cur==null||want===cur||weaponLost(u,cur)||!hasWeapon(u,cur)){u.g.userData.selectedWeapon=want;u.weaponWantT=0}else{u.weaponWantT=(u.weaponWant===want?u.weaponWantT||0:0)+dt;u.weaponWant=want;if(u.weaponWantT>=.2){u.g.userData.selectedWeapon=want;u.weaponWantT=0}}}if(givingRoom&&isMelee(u.g.userData.selectedWeapon)){const gun=u.loadout.find(w=>!isMelee(w)&&!weaponLost(u,w));if(gun!=null)u.g.userData.selectedWeapon=gun}
 u.aimTarget=at;
 if(at){const v=at.g.position.clone().sub(u.g.position);u.g.rotation.y=allyTurn(u.g.rotation.y,Math.atan2(-v.x,-v.z),dt);u.cd-=dt;if(u.cd<=0&&!tactic.retreat&&(baseAlert||keys.Space||fireHeld)&&(!isMelee(u.g.userData.selectedWeapon)||!givingRoom&&meleeOpening(u,at))&&!(u.g.userData.selectedWeapon===3&&distance>ALLY_CANNON_RANGE)){shoot(u,at,u.g.userData.selectedWeapon,true);u.cd=u.g.userData.selectedWeapon===4?1.8:u.g.userData.selectedWeapon===0?.35:u.g.userData.selectedWeapon===2?1.2:2.2}}
 const allySpeed=allyStart.distanceTo(u.g.position)/Math.max(dt,.001);u.g.userData.walkSpeed=allySpeed;const mobility=robotMobility(u,allySpeed,allySpeed>4||tactic.jump,dt,baseAlert),axes=locomotionAxes(u,u.g.position.clone().sub(allyStart));locomotion(u,Math.min(1,allySpeed/18),mobility.hover||mobility.jumping,mobility.jumping,dt,axes.strafe,axes.forward)
}
}
// Enemy units: AI, movement, fire (loop over targets); forward is the player stick input used for evasion reads. Split out of updateBattleFrame() verbatim (refactor stage 3, 2026-11-30).
function incomingEnemyRound(u){
 const center=partPoint(u,'torso');
 for(const hit of effects){
  if(!hit.enemyWeapon||!hit.m||!hit.v||hit.m.userData?.missileVisual)continue;
  const speed=hit.v.length();
  if(speed<1)continue;
  const dir=hit.v.clone().divideScalar(speed),delta=center.clone().sub(hit.m.position),along=delta.dot(dir);
  if(along>=4&&along<=speed*.55&&delta.addScaledVector(dir,-along).length()<4.5)return dir;
 }
 return null;
}
const WEAVE_EXCLUDED=['juggernaut','carlo','space_heavy','mole'];
function weaveHeading(u){if(!u.enemy||u.blackHeavy||u.b14||u.transformerAce||u.spaceHeavyBoss||u.flightPack||WEAVE_EXCLUDED.includes(u.frame))return null;
 const to=player.g.position.clone().sub(u.g.position).setY(0),dist=to.length();if(dist<18||dist>170)return null;
 if(u.weaveAt===undefined)u.weaveAt=time+1+rnd()*2.5;if(time<u.weaveAt)return null;
 u.weaveAt=time+(u.ai==='sniper'?4:2.6)+rnd()*2.6;return to.normalize()}
function updateAISideStep(u,dt){
 const space=isSpace(),p=u.g.position;
 const floorAt=position=>u.b14?RavenFlight.supportAt(position.x,position.z,position.y,worldColliders):(mapLayout.terrain?.height(position.x,position.z)??0);
 const ground=space?0:floorAt(p);
 const flight=u.transformerAce?.mobility?.flight||u.flightState;
 if(u.dead||u.dormant||u.type!=='mech'||u.melee||u.hitReact||meleeLinkOwner(u)||meleeStunned(u)||staggered(u)||
   (u.transformerAce&&u.transformerAce.form!=='ms')||(!space&&!(flight?.grounded??p.y<=ground+.4))){
  u.sideStep=null;
  return false;
 }
 const preparing=QuickBoost.preparing(u.sideStep);
 if(u.sideStep)u.sideStep=QuickBoost.step(u.sideStep,dt);
 if(!u.sideStep?.remaining&&!QuickBoost.groundPose(u.sideStep)){
  u.sideStep=null;
  if(!(baseAlert||u.alert)||u.hp<u.max*.3||time<(u.dodgeReadyAt||0))return false;
  // Backward dodge (2026-12-30 trial, all machines): a melee attacker
  // closing on this machine triggers a straight-back hop to cut the range,
  // on a longer ready timer than side evade so it cannot kite forever.
  const meleeThreat=units.find(m=>m!==u&&!m.dead&&m.melee?.victim===u&&m.g.position.distanceTo(p)<17);
  if(meleeThreat&&!space){
   u.dodgeReadyAt=time+(u.isAce?1.6:2.2);
   if(rnd()<(u.isAce?.8:.5)){
    const away=p.clone().sub(meleeThreat.g.position).setY(0);
    if(away.lengthSq()>.01){away.normalize();
     u.sideStep=QuickBoost.start(null,100,away,{groundBrace:true,frame:u.b14?'caspian_b14':u.transformerAce?'transformer':u.frame}).state;
     if(u.sideStep?.remaining){if(u.sideStep.braceAge!=null)u.sideStep.braceAge=2/30;u.dodgeAt=time;u.g.userData.backDodgeUntil=time+.58;
      const from=p.clone(),speed=QuickBoost.speed(u.sideStep)*.58,d=u.sideStep.direction;
      p.x+=d.x*speed*dt;p.z+=d.z*speed*dt;
      resolveWorldCollision(p,u.collisionRadius||(u.g.userData.skinnedLegion?3.3:2.8),from);
      p.y=floorAt(p);u.state='EVADE';
      if(!u.transformerAce)locomotion(u,0,space,space,dt);
      return true}
    }
   }
   return false;
  }
  let incoming=u.enemy?incomingShot(u):incomingEnemyRound(u),weave=false;
  // Without a shot coming, a machine in battle still weaves from side to side (2026-12-10 user: the enemies should use side-steps more).
  if(!incoming){incoming=weaveHeading(u);weave=!!incoming}
  if(!incoming)return false;
  u.dodgeReadyAt=time+(u.isAce?.9:1.3);
  if(!weave&&rnd()>=(u.isAce?.8:.65))return false;
  const side=new V(-incoming.z,0,incoming.x).multiplyScalar(weave?(u.weaveSign=-(u.weaveSign||1)):(rnd()<.5?1:-1));
  u.sideStep=QuickBoost.start(null,100,side,{groundBrace:!space,frame:u.b14?'caspian_b14':u.transformerAce?'transformer':u.frame}).state;
  if(!u.sideStep?.remaining)return false;
  if(space){sfx('boost',p);u.dodgeAt=time}
 }
 if(preparing&&!QuickBoost.preparing(u.sideStep)){sfx('boost',p);u.dodgeAt=time}
 const from=p.clone(),speed=QuickBoost.speed(u.sideStep)*.58,d=u.sideStep.direction;
 p.x+=d.x*speed*dt;p.z+=d.z*speed*dt;
 resolveWorldCollision(p,u.collisionRadius||(u.g.userData.skinnedLegion?3.3:2.8),from);
 p.x=THREE.MathUtils.clamp(p.x,arena().x[0]+15,arena().x[1]-15);
 p.z=THREE.MathUtils.clamp(p.z,arena().z[0]+20,arena().z[1]-30);
 if(!space)p.y=floorAt(p);
 u.state='EVADE';
 if(u.b14)return true;
 if(!u.transformerAce)locomotion(u,0,space,space,dt);
 return true;
}
function updateEnemyUnits(dt,forward){
for(
let u
of targets)
{
if(u.dead||u.dormant||u.fx||u.drone||u.warship)
continue;

// The transforming ace owns human-form mobility, using the player flight/dash rules.
// Keep the common weapon/collision/damage systems, but never run generic hop AI on it too.
if(u.blackFormationMotion&&window.AktauRuntime?.state().phase==='part2'){
 if(u.b14||u.sideStep)continue;
 if(!meleeStunned(u)&&!staggered(u)){u.cd-=dt;if(u.cd<0){enemyFire(u);u.cd=EnemyWeapons.fired(u)}}
 continue;
}
if(updateAISideStep(u,dt))continue;
if(window.TransformerAce?.move(u,dt)){
 if(window.TransformerAce.canFire(u)){u.cd-=dt;if(u.cd<0&&u.g.position.distanceTo(player.g.position)<160){enemyFire(u);u.cd=EnemyWeapons.fired(u)}}
 continue;
}
if(meleeLinkOwner(u)||meleeStunned(u)||staggered(u)){const mobility=!isSpace()&&u.type==='mech'?robotMobility(u,0,false,dt,false):{hover:isSpace(),jumping:isSpace()};locomotion(u,0,mobility.hover,mobility.jumping,dt);continue}
if(u.melee)
{
if(u.isAce)aceAI(u,dt);else robotMobility(u,0,false,dt,false);
continue
}
if(u.g.userData.customFrame)
{
u.lodClock=(u.lodClock||0)-dt;
if(u.lodClock<=0)
{
u.lodClock=.25;
const highDetail=u.g.position.distanceTo(player.g.position)<42;
if(highDetail!==u.highDetail)
{
u.highDetail=highDetail;
u.g.traverse(o=>
{
if(o.isMesh&&o.userData.lodDetail)
o.visible=highDetail
}
)
}
}
}
if(u.isAce)
{
const savedY=u.g.position.y;
aceAI(u,dt);
if(isSpace()&&!u.spaceHeavyBoss&&!['juggernaut','carlo'].includes(u.frame))
{
u.g.position.y=savedY;
SpaceRuntime.mobility(u,true,dt);
locomotion(u,1,true,true,dt)
}
continue
}
if(window.FleetRuntime?.escortAI(u,dt))continue;
if(EnemyWeapons.disarmed(u)){withdrawDisarmedEnemy(u,dt);continue}
if(u.disarmed){u.disarmed=false;u.withdrawOrigin=u.withdrawGoal=null}if(u.backupActive&&!EnemyWeapons.backup(u)){u.backupActive=false;u.dualWield=u.role==='skirmish';u.g.userData.selectedWeapon=u.role==='close'?4:u.role==='guard'?1:0}
if(!standbyAI(u,dt))
continue;
if(u.type==='mech')
{
const pv=(EnemyWeapons.chooseTarget(u)||player).g.position.clone().sub(u.g.position),dist=pv.length(),forward=pv.clone().setY(0).normalize(),side=new V(-forward.z,0,forward.x);
u.g.rotation.y=Math.atan2(-pv.x,-pv.z);
u.evade=Math.max(0,(u.evade||0)-dt);
const enemyStart=u.g.position.clone();
let move=new V(),speed=0,strideSpeed=0,hoverMotion=false,jumping=false;
const damaged=u.hp<u.max*.3;
if(dist<210)
{
if(u.flightPack){speed=FlightPackEnemies.guide(u,forward,side,Math.hypot(pv.x,pv.z),move)}else if(damaged)
{
move.addScaledVector(forward,-1).addScaledVector(side,Math.sin(u.phase)>0?.6:-.6);
speed=15;
u.state='RETREAT'
}
else
if(u.ai==='assault')
{
// Close only to the distance the weapon in hand works at (2026-11-13 user: NPCs hug each other and fire bazookas and machine guns point-blank).
// Blades still close in; guns hold a band and back off when the target is nearer than its inner edge.
// The black heavy squad (Caspian port) both shells from range and closes in with its beam saber: every 14 s each
// machine spends about 5 s charging into blade range, staggered by its phase, so the three never all close at once.
// Without this the beam-cannon band kept them at 70 m+ and they never drew the saber (2026-11-13 user).
const bladeRush=u.blackHeavy&&((time+u.phase*4.7)%14)>9;
const band=bladeRush?[16,22]:ENGAGE_BAND[EnemyWeapons.profile(u)?.index]||ENGAGE_BAND.melee;
if(dist>band[1])
move.add(forward);
else
if(dist<band[0])
move.addScaledVector(forward,-1);
move.addScaledVector(side,Math.sin(time*.8+u.phase)*.35);
speed=18;
u.state='ASSAULT'
}
else
if(u.ai==='sniper')
{
if(dist<85)
move.addScaledVector(forward,-1);
else
if(dist>140)
move.add(forward);
speed=9;
u.state=u.cd<.8?'AIMING':'SNIPER'
}
else
if(u.ai==='flanker')
{
move.addScaledVector(side,Math.sin(u.phase)>0?1:-1);
if(dist>65)
move.addScaledVector(forward,.7);
if(dist<38)
move.addScaledVector(forward,-.7);
speed=20;
u.state='FLANK'
}
else
{
let home=u.anchor.clone().sub(u.g.position);
if(home.length()>14)
move.add(home.normalize());
else
move.addScaledVector(side,Math.sin(time*.6+u.phase)*.5);
speed=8;
u.state='GUARD'
}
if(!isSpace()&&u.flightPack&&!u.flightState?.grounded&&!(u.evade>0)&&!damaged&&!u.fx&&!u.melee&&!u.hitReact&&time>=(u.dodgeReadyAt||0)&&!staggered(u)){
 const shotDir=incomingShot(u);
 if(shotDir){
  u.dodgeReadyAt=time+(u.isAce?.9:1.3);
  if(rnd()<(u.isAce?.8:.55)){
   u.evade=u.isAce?.5:.42;u.dodgeAt=time;
   const sd=new V(-shotDir.z,0,shotDir.x).normalize();
   u.evadeSign=(sd.dot(side)>=0?1:-1)*(rnd()<.5?1:-1);
  }
 }
}
if(u.evade>0)
{
move.addScaledVector(side,u.dodgeAt>time-.6?(u.evadeSign||1)*2.2:(Math.sin(u.phase)>0?2:-2));
speed=u.dodgeAt>time-.6?22:17;
u.state='EVADE'
}
// Thruster dashes in every direction (2026-12-10 user: more boosts and side-steps): far away the machine closes in, near it backs off, in between it slides sideways.
// One dash every 3-5 s, 0.6-0.8 s long.
if((EnemyWeapons.grunt(u)||u.captureFrame)&&!u.flightPack&&!damaged&&dist>12&&dist<150&&time>=(u.boostReadyAt||0))
{
const rush=u.ai==='assault',closeIn=dist>(rush?30:100);
u.boostDir=closeIn?forward.clone():!rush&&dist<40?forward.clone().multiplyScalar(-1):side.clone().multiplyScalar(rnd()<.5?1:-1);
u.boostUntil=time+(closeIn?.8:.6);
u.boostReadyAt=time+3+rnd()*2;
u.boosts=(u.boosts||0)+1;
sfx('boost',u.g.position)
}
if(time<(u.boostUntil||0)&&u.boostDir){move.multiplyScalar(.25).add(u.boostDir);speed=Math.max(speed,18)*1.7;u.state='BOOST'}
if(move.length()>1)
move.normalize();
u.g.position.addScaledVector(move,dt*speed*(EnemyWeapons.grunt(u)?1.05:1)*(isSpace()?1.65:1));
resolveWorldCollision(u.g.position,u.g.userData.skinnedLegion?3.3:2.8,enemyStart);
u.g.position.x=THREE.MathUtils.clamp(u.g.position.x,arena().x[0]+15,arena().x[1]-15);
u.g.position.z=THREE.MathUtils.clamp(u.g.position.z,arena().z[0]+20,arena().z[1]-30);
strideSpeed=enemyStart.distanceTo(u.g.position)/Math.max(dt,.001);
if(time<(u.boostUntil||0)&&u.boostDir&&!isSpace()&&dist<170&&window.Blasts?.wake&&time>=(u.wakeNext||0)){u.wakeNext=time+.08;Blasts.wake(u.g.position.clone().setY(mapLayout.terrain?.height(u.g.position.x,u.g.position.z)??u.g.position.y),{x:-u.boostDir.x,z:-u.boostDir.z},.6)}
const mobility=robotMobility(u,strideSpeed,dist<170&&strideSpeed>1,dt,true);
hoverMotion=mobility.hover;
jumping=mobility.jumping
}else if(u.flightPack||u.mobilityLeft>0){const mobility=robotMobility(u,0,false,dt,false);hoverMotion=mobility.hover;jumping=mobility.jumping}
// A machine that stands still on the ridge map used to keep the height it was spawned at and sank into the slope (2026-10-31 user): it follows the ground even when it does not move.
else if(!isSpace()&&mapLayout.terrain&&!u.dead){u.g.position.y=THREE.MathUtils.lerp(u.g.position.y,mapLayout.terrain.height(u.g.position.x,u.g.position.z),1-Math.exp(-dt*8))}
if(u.g.userData.model)
{
u.g.userData.walkSpeed=strideSpeed;
const enemyAxes=locomotionAxes(u,u.g.position.clone().sub(enemyStart));
locomotion(u,Math.min(1,strideSpeed/18),hoverMotion||jumping,jumping,dt,enemyAxes.strafe,enemyAxes.forward)
}
else
{
for(
let sign
of [-1,1])
u.g.userData['leg'+sign].rotation.x=Math.sin(time*(speed>10?12:7)+u.phase+sign)*Math.min(.42,speed*.04);
for(
let sign
of [-1,1])
u.g.userData['jet'+sign].visible=(hoverMotion||jumping)&&move.length()>.2
}
}
if(u.type==='mech'||u.type==='tank')
{
u.cd-=dt;
const range=u.ai==='sniper'?205:u.ai==='guard'?130:160;
if(u.cd<0&&u.g.position.distanceTo(u.aimTarget?.g.position||player.g.position)<range)
{
enemyFire(u);
u.cd=EnemyWeapons.fired(u)
}
}
}
}
// Projectiles in flight: movement, hits, expiry. Split out of animate() verbatim (refactor stage 3, 2026-11-30).
function updateProjectiles(dt){
for(
let i=shots.length-1
;i>=0;i--)
{
const shot=shots[i];
if(!shot)continue; // another shot's hit can remove several shots in one pass (2026-11-15)
shot.prev.copy(shot.m.position);
if(shot.guided&&shot.t&&!shot.t.dead){const aim=partPoint(shot.t,shot.part||'torso').sub(shot.m.position).normalize(),direction=RavenMissiles.steer(shot.dir.toArray(),aim.toArray(),shot.turnRate*dt*(shot.vis&&shot.age<.8?2.6:1));shot.dir.set(...direction);shot.m.quaternion.setFromUnitVectors(new V(0,1,0),shot.dir)}
shot.m.position.addScaledVector(shot.dir,shot.speed*dt*(shot.vis?MissileVisuals.launchFactor(shot.age):1));if(shot.bolt)Fx.orient(shot.bolt,shot.m.position,shot.dir);if(shot.visualShot)Fx.orientShot(shot.visualShot,shot.m.position,shot.dir,shot.visualShot.length,shot.visualShot.width);
if(shot.vis){shot.age+=dt;MissileVisuals.trail(shot,dt)}
shot.life-=dt;
let impact=projectileImpact(shot,shot.prev,shot.m.position);
if(!impact&&shot.guided&&shot.age>=shot.arcDuration)
impact={point:shot.m.position.clone(),part:'torso'};
if(impact)
shot.m.position.copy(impact.point);
if(!shot.missile&&!shot.bolt&&!shot.visualShot&&shot.prev.distanceTo(shot.m.position)>0)
{/* tracer (2026-11-21 board task 2): at least ~9 m long and a little thicker, so a burst reads as streaks, not dots */const seg=shot.m.position.clone().sub(shot.prev),len=seg.length();shot.flown=(shot.flown||0)+len;const back=Math.min(9,shot.flown),from=len<back?shot.m.position.clone().addScaledVector(seg,-back/len):shot.prev;beam(from,shot.m.position,shot.color,shot.splash?.2:.12,.07)}
if(impact)
{
if(!shot.miss)damageAsteroid(impact.collider,shot.dmg,impact.point);
if(shot.splash)
{
burst(impact.point,shot.missile?24:18,shot.missile?1:.8);
for(
const t
of targets)
{
if(t.dead||t.dormant)
continue;
if(t===impact.u&&!shot.miss)
{
if(shot.owner===player&&t.type==='mech'&&time>=(t.heavyFeelAt||0)){t.heavyFeelAt=time+(shot.missile?.25:.12);const F=window.HitFeedback?.heavyHit?.(HitFeedback.weight(t),{missile:shot.missile})||{shake:.32,hitStop:.05};addHitStop(F.hitStop);shake=Math.max(shake,F.shake);window.Fx?.flash?.(impact.point,shot.dir.clone().negate(),'cannon');try{navigator.vibrate?.(shot.missile?20:35)}catch{}}
damage(t,shot.dmg,impact.part,shot.prev,{owner:shot.owner});
continue
}
const center=partPoint(t,'torso'),distance=center.distanceTo(impact.point),damageAmount=RavenMissiles.blastDamage(shot.dmg,distance,shot.splash);
if(damageAmount>0&&!segmentWorldHit(impact.point.clone().addScaledVector(shot.dir,-.05),center,t.id))
damage(t,damageAmount,'torso',shot.prev,{owner:shot.owner})
}
}
else
if(impact.u&&!shot.miss)
{
damage(impact.u,shot.dmg,impact.part,shot.prev,{owner:shot.owner});
burst(impact.point,3,.18)
}
else
burst(impact.point,3,.15);
shot.hitAt=impact.point.clone();
shot.life=0
}
if(shot.life<=0)
{
if(shot.bolt){if(shot.hitAt)Fx.sparks(shot.hitAt,.9);Fx.releaseBolt(shot.bolt)}
if(shot.visualShot)Fx.releaseShot(shot.visualShot);else if(shot.vis)MissileVisuals.release(shot.m);
else{scene.remove(shot.m);
shot.m.geometry.dispose();
shot.m.material.dispose()}
shots.splice(i,1)
}
}
}
// Short-lived effects (tracers, sparks, smoke): age and remove. Split out of animate() verbatim (refactor stage 3, 2026-11-30).
function updateEffects(dt){
for(
let i=effects.length-1
;i>=0;i--)
{
let e=effects[i];
/* 2026-12-23 (Beck f9f37b9d): while stage 13's duel settles (from the frame the ace dies), enemy rounds and pending impacts leave quietly: no hit, no burst, released at once */
if((e.enemyBolt||e.enemyWeapon||e.specialMissile||e.impact)&&window.CarrierShowdown?.settling?.()){if(e.fxBolt)window.Fx?.releaseBolt?.(e.fxBolt);else if(e.visualShot)window.Fx?.releaseShot?.(e.visualShot);else if(e.m&&!window.MissileVisuals?.release(e.m)&&!SpaceRuntime.releaseSpecialMissile(e.m)&&!effectPool?.release(e.m)&&!beamPool?.release(e.m)){scene.remove(e.m);e.m.geometry?.dispose();e.m.material?.dispose()}effects.splice(i,1);continue}
e.life-=dt;
if(e.update){e.update(e,dt);if(e.life>0)continue}
if(e.specialMissile)SpaceRuntime.stepSpecialMissile(e,dt);
if(e.enemyBolt)
e.prev.copy(e.m.position);
if(e.casing)
WeaponEffects.advance(e,dt);
else
e.m.position.addScaledVector(e.v,dt*(e.enemyWeapon&&e.m.userData?.missileVisual?MissileVisuals.launchFactor(e.age||0):1));
if(e.enemyWeapon&&e.m.userData?.missileVisual){e.age=(e.age||0)+dt;MissileVisuals.trail(e,dt)}
if(e.fxBolt)window.Fx?.orient?.(e.fxBolt,e.m.position,e.v,e.shotLength||9);
if(e.visualShot)window.Fx?.orientShot?.(e.visualShot,e.m.position,e.v,e.shotLength||(e.heavyFleet?5.5:2.2),e.shotWidth||(e.heavyFleet?1.05:.28));
if(e.enemyWeapon)
EnemyWeapons.collide(e);
else if(e.enemyBolt)
{
const center=player.g.position.clone().add(new V(0,4,0)),near=new THREE.Line3(e.prev,e.m.position).closestPointToPoint(center,true,new V());
const obstruction=segmentWorldHit(e.prev,e.m.position,e.sourceId);const boltDelta=e.m.position.clone().sub(e.prev),preciseBolt=player.frame==='grendel'&&boltDelta.length()>1e-8?legionRigModule?.unitRayHit(player,new THREE.Ray(e.prev,boltDelta.clone().normalize()),boltDelta.length()):null;
if(obstruction)
{
e.m.position.copy(obstruction.point);
e.life=0
}
else
if(!over&&(player.frame==='grendel'?!!preciseBolt:near.distanceTo(center)<2.6))
{
indirectHit(e.damage,isSpace()?player.g.position.clone():player.g.position.clone().setY(0),5,e.source,preciseBolt?.part);
burst(preciseBolt?.point||near,6,.3);
e.life=0
}
else
if(e.life>0&&!e.noTrail&&!e.visualShot)
beam(e.prev,e.m.position,e.boltColor||0xff567a,e.heavyFleet?.20:.11,e.heavyFleet?.12:.06)
}
if(e.impactFlash)
{
const p=1-e.life/e.max;
e.m.scale.setScalar(.12+p*.95);
e.m.material.opacity=Math.max(0,1-p)*.9
}
else
if(e.blast)
{
e.m.scale.setScalar((1-e.life/e.max)*e.scale+1);
e.m.material.opacity=Math.max(0,e.life/e.max)*.42
}
else
if(e.missileSmoke||e.wreckSmoke)
{
e.m.scale.multiplyScalar(1+dt*.8);
e.m.material.opacity=(e.wreckSmoke?.6:.48)*Math.max(0,e.life/e.max)
}
else
if(!e.beam&&!e.casing&&!e.specialMissile&&!e.visualShot)
{
if(!isSpace()&&!e.enemyWeapon)
e.v.y-=dt*15;
e.m.scale.multiplyScalar(e.smoke?1+dt*.5:1-dt*.35)
}
if(e.life<=0)
{
if(e.impact)
{
burst(e.impact.clone().add(new V(0,2,0)),16,.7);
if(isSpace()||altitude<4)
{const before=health;indirectHit(e.damage,e.impact,9,e.source);if(e.specialMissile&&health>0&&health<before)missileDown(e.source)}
}
if(e.fxBolt)window.Fx?.releaseBolt?.(e.fxBolt);else if(e.visualShot)window.Fx?.releaseShot?.(e.visualShot);else if(!window.MissileVisuals?.release(e.m)&&!SpaceRuntime.releaseSpecialMissile(e.m)&&!effectPool?.release(e.m)&&!beamPool?.release(e.m))
{
scene.remove(e.m);
e.m.geometry.dispose();
e.m.material.dispose()
}
effects.splice(i,1)
}
}
}
// The lock-on marker over the current target. Split out of animate() verbatim (refactor stage 3, 2026-11-30).
/* Beck 12/22 10:07 (+ radar overlap): near an edge the target name / distance ran off a phone screen or lay over the radar and top
   buttons. Slide only those two texts to the nearest free spot; the brackets stay on the target. */
function fitLockText(x,y){const shown=b=>!b.checkVisibility||b.checkVisibility({checkVisibilityCSS:true,checkOpacity:true}),rects=q=>[...document.querySelectorAll(q)].filter(shown).map(b=>b.getBoundingClientRect()).filter(b=>b.width),els=[$('targetName'),$('range')];
 for(const e of els)if(e.style.transform)e.style.transform='';
 // 教材と無線の枠は画面の内寄りにも出るので、重なるときは位置に関係なく避ける（568の04番）。
 const panels=rects('#tutorialPanel,#ivFieldComms'),near=x<70||x>innerWidth-240||y<140||y>innerHeight-130;
 if(!near&&!(panels.length&&els.some(e=>{const r=e.getBoundingClientRect();return panels.some(b=>r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top)})))return;
 const boxes=rects('#radar,#buttons button,#hud .mission').concat(panels);
 for(const e of els){
  const r=e.getBoundingClientRect(),w=r.width,h=r.height,maxX=innerWidth-4-w,maxY=innerHeight-4-h,cx=Math.min(Math.max(r.left,4),maxX),cy=Math.min(Math.max(r.top,4),maxY);
  const spots=[[cx,cy]];let best=spots[0],far=1e9;
  for(let i=0;i<spots.length&&i<40;i++){const [l,t]=spots[i],b=boxes.find(b=>l<b.right&&l+w>b.left&&t<b.bottom&&t+h>b.top);
   if(!b){const d=Math.abs(l-r.left)+Math.abs(t-r.top);if(d<far){far=d;best=spots[i]}continue}
   for(const [nl,nt] of [[b.left-w-2,t],[b.right+2,t],[l,b.bottom+2],[l,b.top-h-2]])if(nl>=4&&nl<=maxX&&nt>=4&&nt<=maxY)spots.push([nl,nt])}
  const dx=best[0]-r.left,dy=best[1]-r.top;if(dx||dy)e.style.transform='translate('+dx+'px,'+dy+'px)';
  boxes.push({left:best[0],top:best[1],right:best[0]+w,bottom:best[1]+h,width:w})}}
function updateLockMarker(){
if(lockMovieActive()){$('lock').style.display='none';lockPos.ready=false;return}
if(target&&(!target.dead||holdingDefeatedLock())&&!scopeActive)
{
refreshAimPicker();
// Project against this frame's final camera pose, before renderer.render updates it.
camera.updateMatrixWorld(true);
const lockPoint=target.warship?partPoint(target,'bridge'):target.type==='mech'&&target.parts?partPoint(target,playerAimPart(target)):target.g.position.clone().add(new V(0,5,0));
let p=lockPoint.clone().project(camera);
const lockVisible=p.z>=-1&&p.z<=1&&Math.abs(p.x)<.95&&Math.abs(p.y)<.9,lockX=(p.x*.5+.5)*innerWidth,lockY=(-p.y*.5+.5)*innerHeight;
// Brackets identify the target, so they must never glide across unrelated units.
lockPos.target=target;
lockPos.x=lockX;
lockPos.y=lockY;
lockPos.ready=lockVisible;
$('lock').style.display=lockVisible?'block':'none';
$('lock').style.left=lockPos.x+'px';
$('lock').style.top=lockPos.y+'px';
// Stagger gauge under the lock (2026-11-22): the poise system already staggered every mech, but only aces showed
// the gauge. A thin bar under the reticle fills as hits build up and flashes while the target is staggered.
{let pb=$('lockPoise');if(!pb){pb=document.createElement('div');pb.id='lockPoise';pb.style.cssText='position:absolute;left:50%;top:calc(100% + 22px);transform:translateX(-50%);width:64px;height:4px;background:#0009;border:1px solid #ffe0aa66;pointer-events:none';const f=document.createElement('i');f.style.cssText='display:block;height:100%;width:0;background:#ffb347';pb.appendChild(f);$('lock').appendChild(pb)}
 const show=false&&lockVisible&&target&&!target.dead&&target.type==='mech'&&target.enemy&&!target.isAce;pb.style.display=show?'block':'none';
 if(show){const st=staggered(target),k=st?1:Math.min(1,poiseNow(target)/poiseLimit(target));pb.firstChild.style.width=(k*100)+'%';pb.firstChild.style.background=st?(Math.sin(time*20)>0?'#fff':'#ff6a3d'):'#ffb347'}}
$('targetName').textContent=holdingDefeatedLock()?'◆ '+(target.label||target.id)+' / 撃破':'◆ '+(target.label||target.id)+(target.captureSite?' / 制圧地点':target.type!=='mech'?' / 破壊目標':'')+(target.ai?' / '+({assault:'近接',sniper:'砲撃支援',flanker:'双銃遊撃',guard:'重装守備',ace:'エース'}[target.ai]):'');
$('range').style.color=lockShootState(target).ok?'':'#ff9a7a';
$('range').textContent=Math.round(target.g.position.distanceTo(player.g.position)*3)+' M'+lockShootNote(target)+(!target.dead&&target.type==='mech'&&target.parts?' / '+partNames[playerAimPart(target)]+(playerAimPart(target)==='torso'?'':' '+Math.ceil(target.parts[playerAimPart(target)].hp/target.parts[playerAimPart(target)].max*100)+'%'):'')
if(lockVisible)fitLockText(lockPos.x,lockPos.y);
}
else
{
$('lock').style.display='none';
refreshAimPicker();
lockPos.ready=false;
if(scopeActive)
{
$('targetName').textContent='';
$('range').textContent=''
}
}
}
// HUD refresh at 10 Hz (weapon buttons, readouts). Split out of animate() verbatim (refactor stage 3, 2026-11-30).
function updateHudTick(){
if(hudtick>.1)
{
hudtick=0;
const jamButton=$('sniperJam');jamButton.style.display=player?.frame==='lynx'?'':'none';if(player?.frame==='lynx'){const left=Math.max(0,sniperJamReadyAt-time);jamButton.disabled=left>0;jamButton.textContent=time<sniperJamUntil?'妨害中 '+Math.ceil(sniperJamUntil-time)+'s':left>0?'妨害 '+Math.ceil(left)+'s':'妨害 [ E ]'}
refreshPartHud();
$('hp').textContent=health>0?Math.max(1,Math.round(health)):0;
$('hpbar').style.width=health/playerArmorMax*100+'%';
const boostBar=$('boostbar'),boostLabel=$('boostlabel');
const boostRemaining=Math.round(boost);
const boostState=boostHot>0?'cooling':boost<=15?'low':'ready';
const boostText=boostState==='cooling'?'過熱 '+(Math.ceil(boostHot*10)/10).toFixed(1)+'秒':
 boostState==='low'?'残量低 '+boostRemaining:'BST '+boostRemaining;
boostBar.style.width=boost+'%';
if(boostLabel.textContent!==boostText)boostLabel.textContent=boostText;
if(boostLabel.dataset.state!==boostState){
 const color=boostState==='cooling'?'#ff9b8f':boostState==='low'?'#ffd470':'';
 boostLabel.dataset.state=boostState;
 boostLabel.style.color=color;
 boostBar.style.backgroundColor=color||'#e7b982';
}
if(!(campaignRun&&commandSite&&!commandSite.dead&&!targets.some(t=>t!==commandSite&&!t.dead&&!t.drone)))
{
$('objective').textContent=matchMedia('(pointer:coarse)').matches?'残敵 '+(missionTotal-kills):'敵戦力の殲滅　'+String(kills).padStart(2,'0')+' / '+missionTotal;
$('progress').style.width=kills/missionTotal*100+'%';
}
$('timer').textContent=String(Math.floor(time/60)).padStart(2,'0')+':'+String(Math.floor(time%60)).padStart(2,'0');
updateRadar();
window.MissionRuntime?.hud();
}
}
function resizeGame(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);if(player&&paused)renderGame()}
function setBootProgress(step,phase){$('loadProgress').value=step;$('loadPhase').textContent=phase}
async function boot()
{
try
{
// boot() starts from this inline script, before the deferred modules (DestructionFx, Deployment...) have run;
// wait for them so a fast effect-pool import cannot outrun a slow deferred file on a mobile connection.
if(document.readyState==='loading')await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));
installMobileWeaponPad();
meleeEffects=MeleeEffects.create(THREE,scene,{capacity:coarseDeviceGlobal?10:16,history:coarseDeviceGlobal?36:56,camera});
const {EffectPool}=await import('./effect-pool.mjs?v=1');
effectPool=new EffectPool(coarseDeviceGlobal?72:160,{'missile-smoke':coarseDeviceGlobal?18:40,'wreck-smoke':coarseDeviceGlobal?9:20});
beamPool=new EffectPool(coarseDeviceGlobal?48:128);
defeatedLock=DestructionFx.handoff();
window.Fx=window.FxSprites?.create(THREE,scene,camera,{coarse:coarseDeviceGlobal})||null;meleeEffects?.setTexture?.(window.Fx?.tex.trace_05);{/* 2026-11-08 user art: a flame-like streak laid along the blade's sweep (thin bright head leading) in place of the crescent. *//* 2026-12-22 読み込み残り③: the streak image used plain TextureLoader.load, so a stalled or failed request left it blank for the visit and it was never asked again. It now goes through the shared stall guard and is asked again a few times; the texture object handed to the melee trail is the same as before and gets its picture when it arrives. Nothing waits for it. */const streak=new THREE.Texture();streak.colorSpace=THREE.SRGBColorSpace;meleeEffects?.setSlashTexture?.(streak);let streakTimer=null;const slashArt={tex:streak,status:'loading',tries:0,retry(){if(slashArt.status==='failed'&&!streak.image){clearTimeout(streakTimer);getStreak(0)}}};window.SlashArt=slashArt;const getStreak=async attempt=>{let url=null;slashArt.tries++;slashArt.status='loading';try{const {stallFetch}=await import('./asset-stall-load.mjs?v=1');url=URL.createObjectURL(new Blob([await stallFetch('./assets/fx/slash_streak.png')],{type:'image/png'}));streak.image=await new THREE.ImageLoader().loadAsync(url);streak.needsUpdate=true;slashArt.status='ready'}catch(e){slashArt.status='failed';console.warn('Slash streak image not loaded; asking again',e);const wait=globalThis.ASSET_RETRY_MS||[3000,9000,20000];if(attempt<wait.length)streakTimer=setTimeout(()=>getStreak(attempt+1),wait[attempt])}finally{if(url)URL.revokeObjectURL(url)}};getStreak(0)}
window.ChargeFx=window.ChargeBeam?.create(THREE,scene,window.Fx)||null;window.EnemyBeams?.init(THREE,scene,window.Fx);
// In-battle broadcasts (broadcast.js): stage 5's ASH COUNCIL declaration and the launch after it.
window.StageGimmicks?.init({obstacles:()=>mapLayout.obstacles,ceiling:()=>mapLayout.ceiling,convoy:()=>window.MissionRuntime?.protectedActor?.(),damageConvoy:d=>window.MissionRuntime?.damageProtected?.(d),blast:p=>{burst(p,30,1.4);sfx('blastHeavy',p);shake=Math.max(shake,.5)},burst:(p,n,k)=>burst(p,n,k),coarse:()=>coarseDeviceGlobal,hit:(d,src)=>{indirectHit(d,player.g.position.clone(),6,src);burst(player.g.position.clone().add(new V(0,5,0)),6,.5)},sheltered:(p,axis)=>!!segmentWorldHit(p.clone().addScaledVector(axis,-60),p.clone().add(new V(0,4,0))),scale:()=>mapLayout.scale||1,sfx,mortar:(x,z,d)=>{const at=new V(x,0,z);burst(at,24,1.1);sfx('blastHeavy',at);shake=Math.max(shake,.6);indirectHit(d,at,11,at.clone().add(new V(0,40,0)))},THREE,scene,camera:()=>camera,player:()=>player,units:()=>units,headPoint:u=>partPoint(u,'head'),ground:()=>!isSpace(),map:()=>mapLayout.map,fog:()=>scene.fog,sand:new THREE.Color('#c9a777'),targets:()=>targets,radio:(n,m)=>radio(n,m),active:()=>!paused&&!over&&!window.Deployment?.active()&&!window.StageStory?.active()&&!auto});window.AirCarrier?.init({slowmo:(sec,k)=>{slowMoUntil=performance.now()+sec*1000;slowMoK=k},escaping:()=>window.MissionRuntime?.state()?.status==='failure',scene,targets:()=>targets,player:()=>player,coarse:()=>coarseDeviceGlobal,ground:(x,z)=>mapLayout.terrain?.height(x,z)??0,sfx,burst:(p,n,k)=>burst(p,n,k),shake:k=>{shake=Math.max(shake,k)},say:m=>radio('HQ',m),hitPlayer:(d,src)=>indirectHit(d,player.g.position.clone(),5,src),wall:(a,b,id)=>segmentWorldHit(a,b,id),env:()=>({paused,over:over||titleActive,cinematic:!!(window.Deployment?.active()||window.StageStory?.active()||window.MissionClear?.active())}),drop:(p,id)=>{const u=addUnit(p.x,p.z,true,id);u.g.position.y=p.y;u.noCount=true;u.state='REINFORCEMENTS';u.alert=true;u.patrol=[new V(p.x,0,p.z),new V(p.x+20,0,p.z+20),new V(p.x-20,0,p.z-10)];u.waypoint=1;return u}});window.SiloRuntime?.init({coarse:coarseDeviceGlobal,scene,env:()=>({stage:campaignStage,campaign:!!campaignRun,demo:demoBattle,title:titleActive,paused,hidden:document.hidden,over,targets,player}),mission:()=>window.MissionRuntime?.state(),radio,sfx,shake:k=>{shake=Math.max(shake,k)},floor:p=>mapLayout.terrain?.height(p.x,p.z)??0,
 posePlayer:(dt,hover,air)=>locomotion(player,0,hover,air,dt),
 clearPoint:(p,r)=>{const b=arena();if(p.x<b.x[0]+r+2||p.x>b.x[1]-r-2||p.z<b.z[0]+r+2||p.z>b.z[1]-r-2)return false;const q=p.clone();resolveWorldCollision(q,r,p);return q.distanceTo(p)<.05;},
 safeCamera:cam=>{const eye=new V(...cam.eye),look=new V(...cam.look);for(let n=0;n<8&&segmentWorldHit(eye,look);n++)eye.y+=12;return {...cam,eye:eye.toArray()};},
 setCamera:cam=>{camera.position.fromArray(cam.eye);camera.lookAt(...cam.look);camera.fov=cam.fov;camera.updateProjectionMatrix();},
 syncPlayer:ground=>{if(ground)clearCombatInput();altitude=player.g.position.y;verticalSpeed=0;flightGroundHeight=mapLayout.terrain?.height(player.g.position.x,player.g.position.z)??0;flightGrounded=!!ground;hoverActive=!ground;},
 impactPlayer:(source,amount)=>{if(globalThis.Tutorial?.active?.())return;health=Math.max(1,health-Math.min(24,amount));startHitReaction(player,source,220);if(player.hitReact){Object.assign(player.hitReact,MeleeMotion.impactResponse({finalStrike:true,space:false,style:'knife'}),{elapsed:0,melee:true,hold:0,space:false});player.hitReact.velocity.set(0,0,0)}},
 finalBlast:u=>finaleBlast(u),registerBoss:()=>{missionTotal++;},engage:()=>{baseAlert=true;alertTime=time;target=targets.find(u=>u.id==='TRANSFORMER-FINAL'&&!u.dead)||target;}});
window.CarrierShowdown?.init({coarse:coarseDeviceGlobal,scene,env:()=>({stage:campaignStage,campaign:!!campaignRun,demo:demoBattle,title:titleActive,paused,hidden:document.hidden,over,targets,player}),mission:()=>window.MissionRuntime?.state(),radio,sfx,shake:k=>{shake=Math.max(shake,k)},floor:p=>mapLayout.terrain?.height(p.x,p.z)??0,
 posePlayer:(dt,hover,air)=>locomotion(player,0,hover,air,dt),
 clearPoint:(p,r)=>{const b=arena();if(p.x<b.x[0]+r+2||p.x>b.x[1]-r-2||p.z<b.z[0]+r+2||p.z>b.z[1]-r-2)return false;const q=p.clone();resolveWorldCollision(q,r,p);return q.distanceTo(p)<.05;},
 safeCamera:cam=>{const eye=new V(...cam.eye),look=new V(...cam.look);for(let n=0;n<8&&segmentWorldHit(eye,look);n++)eye.y+=12;return {...cam,eye:eye.toArray()};},
 setCamera:cam=>{camera.position.fromArray(cam.eye);camera.lookAt(...cam.look);camera.fov=cam.fov;camera.updateProjectionMatrix();},
 syncPlayer:ground=>{if(ground)clearCombatInput();altitude=player.g.position.y;verticalSpeed=0;flightGroundHeight=mapLayout.terrain?.height(player.g.position.x,player.g.position.z)??0;flightGrounded=!!ground;hoverActive=!ground;},
 finalBlast:u=>finaleBlast(u),registerBoss:()=>{missionTotal++;},engage:()=>{baseAlert=true;alertTime=time;target=targets.find(u=>u.id==='TRANSFORMER-CAVE'&&!u.dead)||target;}});
window.Broadcast?.init({coarse:coarseDeviceGlobal,scene,env:()=>({stage:campaignStage,campaign:!!campaignRun,demo:demoBattle,title:titleActive,paused,over,player,allies,targets}),shake:k=>{shake=Math.max(shake,k)},radio,sfx,speechEnd:()=>window.AktauRuntime?.onSpeechEnd?.()});
window.AktauRuntime?.init({coarse:coarseDeviceGlobal,scene,env:()=>({stage:campaignStage,campaign:!!campaignRun,demo:demoBattle,title:titleActive,paused,over,targets,player,allies,units}),waves:()=>({deployed:enemyWaveUnits.length,total:enemyDeploymentData.length,alive:enemyWaveUnits.filter(u=>!u.dead).length}),radio,sfx,shake:k=>{shake=Math.max(shake,k)},damage:(u,d,part,source)=>damage(u,d,part,source||undefined,{byEnemy:true}),addUnit,legion:()=>legionRigModule, pilotCenter:u=>partPoint(u),
 pilotFire:(u,v,origin)=>EnemyWeapons.fire(u,v,{...EnemyWeapons.profile({role:'skirmish'}),origin}),
 pilotClaw:(u,v,point)=>{if(meleeEvading(player)||segmentWorldHit(point,partPoint(v),u.id))return false;burst(point,3,.35);sfx('thud',point);indirectHit(34,player.g.position.clone().setY(0),5,u.g.position);return true},
 engage:()=>{if(!baseAlert){baseAlert=true;alertTime=time}}});
window.Blasts=window.ExplosionSprites?.create(THREE,scene,{coarse:coarseDeviceGlobal,space:()=>isSpace(),ground:()=>mapLayout?.map})||null;
window.FinaleBlast=window.CinematicBlast?.create(THREE,{slots:3,coarse:coarseDeviceGlobal,map:window.Blasts?.tex||null})||null;if(window.FinaleBlast)scene.add(window.FinaleBlast.root);
window.ChainDetonations=DestructionFx.create(THREE,scene,{coarse:coarseDeviceGlobal,sprites:()=>window.Blasts,sound:(p,final)=>{sfx(final?'blastHeavy':'blast',p,final?.75:.23);shake=Math.max(shake,final?.3:.045)}});
DamageEffects=window.DamageFx?.create(THREE,scene,{coarse:coarseDeviceGlobal,random:rnd})||null;
beamGeometry=new THREE.CylinderGeometry(1,1,1,5);

effectGeometry=new THREE.IcosahedronGeometry(1,0);
effectMaterials={'spark-amber':glow(0xffe5a2),'spark-orange':glow(0xfa843f),'spark-smoke':glow(0x484a3e),blast:createStandardMaterial({color:0xff9d4c,transparent:true,opacity:.42,depthWrite:false,blending:THREE.AdditiveBlending},true)};
prepareSoundEffects().catch(()=>
{}
);
setBootProgress(1,'プレイヤー機体を準備中');
await prepareModel();
setBootProgress(2,'敵機体を準備中');
try
{
legionRigModule=await import('./legion-rig.js?v=pod-float-2-scale-1');window.FramePasses?.register('presentPoses',100,ctx=>legionRigModule?.presentPoses?.(units,ctx.time));
await legionRigModule.loadLegionRig();
legionRigStatus='ready'}
catch(error)
{
legionRigModule=null;
legionRigStatus='failed';
console.error('Enemy rig load failed',error);showLoadFailure()
}
setBootProgress(3,'僚機を準備中');
if(legionRigModule)
{
try
{
await legionRigModule.loadAllyRig();
allyRigStatus='ready';
setBootProgress(4,'装備・追加機体を準備中');
equipmentStatus=await legionRigModule.loadEquipment();
expansionRigStatus=await legionRigModule.loadExpansionRigs();
}
catch(error)
{
allyRigStatus='failed';
console.error('Ally rig load failed',error);showLoadFailure()
}
}
setBootProgress(5,'戦場を準備中');
await window.HeroModels?.load();
init();
window.VesperBoss?.load();
window.LandBoss?.load();if(mapLayout.structures.some(p=>p.type==='aircarrier'))window.AirCarrier?.load();
window.TransformerAce?.load();
prepareDesertScenery();

decorateTouchUI();
camera.position.set(0,12,106);
setBootProgress(6,'起動準備完了');
$('load').style.display='none';
if(window.Intermission?.playOpening)window.Intermission.playOpening();else window.TitleGate?.show();
$('titleCountdown').textContent=DEMO_TITLE_DELAY+'秒後に地上デモ開始';
animate()
}
catch(e)
{
$('load').innerHTML='モデルの起動に失敗しました<small>'+e.message+'</small>';
console.error(e)
}
}
function isSpace(){return mapLayout.environment==='space'}
