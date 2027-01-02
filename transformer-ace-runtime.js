/* TRANSFORMER ACE: the transforming ace from the revolutionary highland proxy force (first appearance: the Caspian
   naval-port stage). The model cannot ride the standard legion rig: the humanoid GLB has 25 skinned meshes on a
   27-bone skeleton (the rig contract wants exactly one skinned mesh) and only two clips -- ms_idle (a held pose)
   and transform (0.6 s) -- with no walk/run, and the flight form is a separate boneless GLB. So, like LandBoss /
   VesperBoss, this module owns loading, the visual, the per-frame update and teardown, while the combat body
   (HP, parts, lock-on, defeat) stays a normal unit created by addUnit(); only the visible body is replaced.
   Transform contract (instruction sheet S17 / design memo S16, final values after head fix 3):
   play transform for 0.6 s, start brightening at 0.45 s, swap to the flight model at 0.6 s at full glow, then let
   the glow fall over 0.2 s. The flight model's origin goes to the transform end pose's centre of mass
   (0.03, 0.41, 8.37) in model space; the older (0.03, 0.35, 8.32) is NOT used. Scale is 0.7 (the model is built
   at 18 m; the game form is about 12.6 m), so every model-space offset is scaled by the carrier below.
   Both GLBs face glTF +Z (humanoid: backpack/binders at -Z, toes toward +Z; flight form: nose +Z, thrust nozzles
   at -Z). The game's unit forward is -Z (see aceAI / standbyAI: rotation.y = atan2(-dx, -dz)), so the carrier
   turns the models by PI, exactly like the legion carrier. Verified by rendered views, see
   docs/design/2026-11-09-transformer-ace-integration.md. */
(function(){
 'use strict';
 /* Predicates the game page defines (game-melee.js, game-combat.js, game-main.js). The garage viewer loads this file without that page, where each reads as "no"
    (2026-12-11: 被弾 on the Grimoire in the viewer threw "meleeStunned is not defined" every frame; B34). Each call looks the name up again, so the game's own function is used when it exists. */
 const host=(name,none)=>(...a)=>typeof window[name]==='function'?window[name](...a):none;
 const meleeEvading=host('meleeEvading',false);
 const meleeStunned=host('meleeStunned',false),staggered=host('staggered',false),meleeLinkOwner=host('meleeLinkOwner',null),isSpace=host('isSpace',false);
 const GUARD_POSE={x:2.4,y:10.6,z:3.0}; /* model-space fist spot of the lance guard */
 // The v2 hand mesh sits 1.9 units behind its bone along local -Z (measured 2026-12-05: skinned hand vertices in the hand bone's frame, centroid (-.08,.33,-1.9)); the weapon mounts go to the visible palm, not the bone.
 const HAND_GRIP=new THREE.Vector3(-.08,.3,-1.9);
 const SCALE=.7,MS_URL='./assets/models/transformer-ace-v2.glb',MA_URL='./assets/models/transformer-ace-ma-paint.glb',
  RIFLE_URL='./assets/models/transformer-ace-rifle.glb',AXE_URL='./assets/models/transformer-ace-axe.glb',
  SWAP_POS=new THREE.Vector3(.03,.41,8.37),TRANSFORM_TIME=.85,GLOW_START=.45,GLOW_TAIL=.2,
  HOVER_MS=1.15,MA_BASE_LIFT=3.0,FLIGHT_DROP=3.4,FLIGHT_PIVOT=6.7; /* the flight form is the humanoid's own bones turned prone: the hips (6.7 up) are the bank/pitch pivot, and the body hangs FLIGHT_DROP lower than the old single-mesh airframe sat */
 // Combat motion is borrowed by bone name (2026-11-10 user: the ace gets fighting motions too): walk / run
 // from the standard machines' armature files, fire / hit / axe work from the black heavy, whose skeleton
 // shares the game bone names. The armature files are cm-scale (Hips ~114.1) and the black heavy is metres
 // (Hips 10.0); this ace's Hips sit at 9.6, so Hips travel is rescaled by the hip-height ratio and pinned in
 // x/z, the same treatment legion-rig.js gives its borrowed clips.
 const BH_URL='./assets/models/grimoire-borrowed-clips.gltf' /* skeleton + the 5 borrowed combat clips extracted verbatim from the retired black heavy rig (2026-12-18 archive); the 7.44 MB model itself is no longer shipped */,WALK_URL='./generated_models/ally_walking_armature.glb',RUN_URL='./generated_models/ally_running_armature.glb';
 const SPINE_KEEP=.45,ARM_SWING_WALK=0,ARM_SWING_RUN=0; /* the borrowed clip's own arm swing is dropped (it flailed sideways); a fore-aft swing is added by applyWalkArmSwing */
 const ACE_HIPS_Y=9.6,BH_HIPS_Y=10,ALLY_HIPS_Y=114.10138607025146;
 /* The idle stance with the arms opened (2026-12-11 user: 「待機姿勢だけど腕をもう少し開けませんか　腰近すぎ」「腕だけ気をつけしてるみたいでダサい」).
    ms_idle's only key is the bind pose: both arms straight down against the hips. The ready stance leans each upper arm outward and bends the elbow, keeping the hand
    in its neutral forearm-local orientation. Worked out once on the template in its own frame (nose +Z, the left arm on +X) and written into the clip's key,
    bone-local through the parent's world quaternion; the holdPose snapshot, the blend back to idle after a transformation and every combat pose that starts from the idle bones follow it. */
 const IDLE_ARM_OUT=.42,IDLE_ELBOW=.55;
 function openIdleArms(scene,clips){const idle=clips.find(c=>c.name==='ms_idle');if(!idle)return;scene.updateMatrixWorld(true);
  const wq=o=>o.getWorldQuaternion(new THREE.Quaternion()),axisZ=new THREE.Vector3(0,0,1),axisX=new THREE.Vector3(1,0,0);
  for(const side of ['Left','Right']){const arm=scene.getObjectByName(side+'Arm'),fore=scene.getObjectByName(side+'ForeArm'),hand=scene.getObjectByName(side+'Hand');if(!arm||!fore||!hand)continue;
   const sgn=arm.getWorldPosition(new THREE.Vector3()).x>=0?1:-1,armW=wq(arm),foreW=wq(fore),handW=wq(hand),parentInv=wq(arm.parent).invert();
   const armW2=new THREE.Quaternion().setFromAxisAngle(axisZ,sgn*IDLE_ARM_OUT).multiply(armW);
   const foreW2=new THREE.Quaternion().setFromAxisAngle(axisX,-IDLE_ELBOW).multiply(armW2).multiply(armW.clone().invert()).multiply(foreW);
   const local={[side+'Arm']:parentInv.multiply(armW2),[side+'ForeArm']:armW2.clone().invert().multiply(foreW2),[side+'Hand']:foreW.clone().invert().multiply(handW)};
   for(const [name,q] of Object.entries(local)){const track=idle.tracks.find(t=>t.name===name+'.quaternion');if(track&&track.values.length===4)track.values.set(q.toArray())}}}
 function prepClip(c,name,targetHipsY,sourceHipsY,srcScene,dstScene,armSwing,spineKeep){if(!c)return null;const out=c.clone();out.name=name;const s=targetHipsY/sourceHipsY;
  // Same rule as legion-rig's borrowed clips (2026-11-10 user bug report): source clips carry per-bone
  // position/scale tracks in the SOURCE skeleton's offsets; on this skeleton they displace every bone and
  // the body falls apart. Only rotations travel, plus the Hips position pinned in x/z and scaled in y.
  out.tracks=out.tracks.filter(track=>{
   if(track.name.endsWith('.quaternion'))return true;
   if(track.name==='Hips.position'){const x=track.values[0],z=track.values[2];
    for(let i=0;i<track.values.length;i+=3){track.values[i]=x;track.values[i+1]*=s;track.values[i+2]=z}return true}
   return false});
  // Retarget into this skeleton's rest frame (2026-11-11 jerk fix): the source armatures' arm/leg bones
  // rest ~170 degrees away from this skeleton's, so an absolute copy leaves every crossfade between a
  // native clip (ms_idle) and a borrowed one slerping through the near-antipodal zone, where the blend
  // direction flips mid-fade and an elbow teleports. The regular machines never see this because all of
  // their clips share one armature. Re-express each borrowed rotation as (target rest) x (source rest)^-1
  // x (source key): at the source's rest the clip now shows this skeleton's rest, deviations carry over,
  // and blends take the short arc like a single-family clip set.
  if(srcScene&&dstScene){const delta=new Map();
   for(const track of out.tracks){if(!track.name.endsWith('.quaternion'))continue;
    const boneName=track.name.slice(0,-'.quaternion'.length);
    const srcBone=srcScene.getObjectByName(boneName),dstBone=dstScene.getObjectByName(boneName);
    if(!srcBone||!dstBone)continue;
    if(!delta.has(boneName))delta.set(boneName,dstBone.quaternion.clone().multiply(srcBone.quaternion.clone().invert()));
    const d=delta.get(boneName),v=track.values,q=new THREE.Quaternion();
    for(let i=0;i<v.length;i+=4){q.set(v[i],v[i+1],v[i+2],v[i+3]).premultiply(d);v[i]=q.x;v[i+1]=q.y;v[i+2]=q.z;v[i+3]=q.w}}}
  // Arms of the walk / run clips (2026-12-06 user: the arms dangled and swung side to side when walking): the borrowed walk is a
  // free-armed human's, but this machine keeps its built-in guns in the backs of the hands, held at the idle stance. Only a fraction
  // of the clip's arm swing is kept (a little life), the rest stays at this skeleton's rest.
  if(armSwing!==undefined&&dstScene){const rest=new THREE.Quaternion(),q=new THREE.Quaternion();
   for(const track of out.tracks){if(!track.name.endsWith('.quaternion'))continue;
    const boneName=track.name.slice(0,-'.quaternion'.length);if(!/^(Left|Right)(Shoulder|Arm|ForeArm|Hand)$/.test(boneName))continue;
    const dstBone=dstScene.getObjectByName(boneName);if(!dstBone)continue;rest.copy(dstBone.quaternion);const v=track.values;
    for(let i=0;i<v.length;i+=4){q.set(v[i],v[i+1],v[i+2],v[i+3]);if(q.dot(rest)<0){q.x=-q.x;q.y=-q.y;q.z=-q.z;q.w=-q.w}q.copy(rest).slerp(q,armSwing);v[i]=q.x;v[i+1]=q.y;v[i+2]=q.z;v[i+3]=q.w}}}
  // Torso of the walk / run clips: a human's spine rocks ~8 degrees side to side; on this machine the back binders are 14 m wings on that
  // chest, so the rock throws their tips about. Keep only a share of the spine / head rotation (Hips stay: the legs depend on them).
  if(spineKeep!==undefined&&dstScene){const rest=new THREE.Quaternion(),q=new THREE.Quaternion(),src=new THREE.Quaternion();
   for(const track of out.tracks){if(!track.name.endsWith('.quaternion'))continue;
    const boneName=track.name.slice(0,-'.quaternion'.length);if(!/^(Spine0[12]|Head)$/.test(boneName))continue;
    const dstBone=dstScene.getObjectByName(boneName);if(!dstBone)continue;rest.copy(dstBone.quaternion);const v=track.values;
    for(let i=0;i<v.length;i+=4){q.set(v[i],v[i+1],v[i+2],v[i+3]);if(q.dot(rest)<0){q.x=-q.x;q.y=-q.y;q.z=-q.z;q.w=-q.w}src.copy(q);q.copy(rest).slerp(src,spineKeep);v[i]=q.x;v[i+1]=q.y;v[i+2]=q.z;v[i+3]=q.w}}}
  return out}
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),approach=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));
 let templates=null,status='pending',promise=null,cloneSkeleton=null;
 const instances=new Map();
 // --- shared effect art -----------------------------------------------------------------------------------------
 // Crossed planes with the base at the origin and the tip at y=-1, so a jet points down its local -Y; rotate the
 // holder to aim it. Same construction as legion-rig's flameGeometry, tinted thruster blue like the legion jets.
 const flameShared={};
 function flameMesh(width){
  // Shared vernier flame (2026-12-30): six soft crossed planes, tip at y=-1 as before.
  const key=width;flameShared[key]||={geometry:window.VernierFlame.geometry(THREE,width,-1),
   material:window.VernierFlame.material(THREE,0x86c5ff)};
  const m=new THREE.Mesh(flameShared[key].geometry,flameShared[key].material);m.frustumCulled=false;m.renderOrder=3;return m}
 function glowSprite(){let tex=window.Fx?.tex?.flare_01||window.Fx?.tex?.star_05;
  if(!tex){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),grad=g.createRadialGradient(64,64,2,64,64,64);
   grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.3,'rgba(200,230,255,.55)');grad.addColorStop(1,'rgba(140,190,255,0)');
   g.fillStyle=grad;g.fillRect(0,0,128,128);tex=new THREE.CanvasTexture(c)}
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,color:0xbfe0ff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
  s.scale.setScalar(24);s.visible=false;s.renderOrder=5;return s}
 // --- loading ---------------------------------------------------------------------------------------------------
 async function load(){if(promise)return promise;promise=(async()=>{try{
   const {GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js'),{stallLoad}=await import('./asset-stall-load.mjs?v=1');({clone:cloneSkeleton}=await import('./vendor/utils/SkeletonUtils.js'));
   const loader=new GLTFLoader(),[ms,ma,rifle,axe]=await Promise.all([stallLoad(loader,MS_URL),stallLoad(loader,MA_URL),stallLoad(loader,RIFLE_URL),stallLoad(loader,AXE_URL)]);
   let lance=null;try{lance=(await stallLoad(loader,'./assets/models/beam-lance.glb?v=beam-lance-20261213')).scene}catch(e){console.warn('beam lance unavailable; spin attack disabled',e)}
   let borrowed=null;
   try{const [bh,wg,rg]=await Promise.all([stallLoad(loader,BH_URL),stallLoad(loader,WALK_URL),stallLoad(loader,RUN_URL)]);
    borrowed={walk:prepClip(wg.animations[0],'walk',ACE_HIPS_Y,ALLY_HIPS_Y,wg.scene,ms.scene,ARM_SWING_WALK,SPINE_KEEP),run:prepClip(rg.animations[0],'run',ACE_HIPS_Y,ALLY_HIPS_Y,rg.scene,ms.scene,ARM_SWING_RUN,SPINE_KEEP),
     fire:prepClip(bh.animations.find(a=>a.name==='fire'),'fire',ACE_HIPS_Y,BH_HIPS_Y,bh.scene,ms.scene),
     hit:prepClip(bh.animations.find(a=>a.name==='hit'),'hit',ACE_HIPS_Y,BH_HIPS_Y,bh.scene,ms.scene),
     melee1:prepClip(bh.animations.find(a=>a.name==='melee_1'),'melee1',ACE_HIPS_Y,BH_HIPS_Y,bh.scene,ms.scene),
     melee2:prepClip(bh.animations.find(a=>a.name==='melee_2'),'melee2',ACE_HIPS_Y,BH_HIPS_Y,bh.scene,ms.scene),
     kick:prepClip(bh.animations.find(a=>a.name==='kick_r'),'kick',ACE_HIPS_Y,BH_HIPS_Y,bh.scene,ms.scene)};
   }catch(error){console.warn('Transformer ace: borrowed combat clips unavailable, keeping idle-only motion',error)}
   /* 旧表示撤去⑫: without both paint files the ace would keep the jagged old parts / no paint UV for the whole tab, so it is not ready */
   const v2Ok=await window.GrimoirePaint.prepareV2(ms.scene),uvOk=await window.GrimoirePaint.prepare(ma.scene);if(!v2Ok||!uvOk)throw new Error('Grimoire paint data missing ('+(v2Ok?'':'V2 ')+(uvOk?'':'UV')+')');flipLegShells(ms.scene);window.GrimoirePaint.addCollar(ms.scene,window.THREE);
   openIdleArms(ms.scene,ms.animations);
   templates={ms:ms.scene,msClips:ms.animations,ma:ma.scene,rifle:rifle.scene,axe:axe.scene,lance,borrowed};status='ready';
  }catch(error){status='failed';promise=null;console.error('Transformer ace model unavailable',error)}})();return promise}
 // --- visual construction ---------------------------------------------------------------------------------------
 // Root (unit space: hover lift, flight tilt, death fall) -> carrier (scale .7, turned PI to face unit forward)
 // -> humanoid clone / flight clone / swap glow. Weapon clones hang on the RightHand bone.
/* every leg stance of the humanoid, as absolute bone quaternions (bind pose x brace rotations); a slerp target, never an accumulating rotate (split out of buildVisual 2026-12-05, statements unchanged) */
 function buildLegPoses(inst,msVisual,bone){
  /* the axes are the UNIT's (sideways -X and back -Z), not the world's: the numbers below were tuned on a machine turned half way round (an enemy ace), so world axes bent the player's knees backwards whenever the unit was built facing -Z (2026-12-07 user) */const crouchQ=(n,x,z)=>{const b=bone(n);if(!b)return null;msVisual.updateWorldMatrix(true,true);const inv=b.getWorldQuaternion(new THREE.Quaternion()).invert(),uq=inst.unit.g.getWorldQuaternion(new THREE.Quaternion()),axisX=new THREE.Vector3(-1,0,0).applyQuaternion(uq).applyQuaternion(inv),axisZ=new THREE.Vector3(0,0,-1).applyQuaternion(uq).applyQuaternion(inv);return b.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(axisX,x)).multiply(new THREE.Quaternion().setFromAxisAngle(axisZ,z))};
  inst.crouchPose={legLu:crouchQ('LeftUpLeg',-.75,-.3),legLl:crouchQ('LeftLeg',1.15,0),legLf:crouchQ('LeftFoot',-.45,0),
   legRu:crouchQ('RightUpLeg',-.35,.3),legRl:crouchQ('RightLeg',.95,0),legRf:crouchQ('RightFoot',-.55,0)};
  /* the lance-swing stance (2026-12-05): a lunge, right foot (the lance hand's side) forward and left foot back, both soles at the same height (found by a grid search on the real bones: tools/check/transformer_grip.py keeps it honest) */
  /* re-tuned 2026-12-07 once the knee axes were fixed (the old numbers only looked like a lunge because the knees bent backwards): right (lance side) leg forward with the knee bent, left leg trailing */
  inst.swingPose={legLu:crouchQ('LeftUpLeg',.3,-.3),legLl:crouchQ('LeftLeg',.8,0),legLf:crouchQ('LeftFoot',-.85,0),
   legRu:crouchQ('RightUpLeg',-1.1,.25),legRl:crouchQ('RightLeg',1.4,0),legRf:crouchQ('RightFoot',-.6,0)};
  // Hit stagger (2026-11-11 user: the Battle Operations cower — knees buckle and the machine hunches
  // over instead of leaning back): a symmetric deep leg bend in the regular machines' crouch amounts,
  // slerped like the beam pose so nothing accumulates.
  inst.flinchPose={legLu:crouchQ('LeftUpLeg',-.95,-.1),legLl:crouchQ('LeftLeg',1.5,0),legLf:crouchQ('LeftFoot',-.55,0),
   legRu:crouchQ('RightUpLeg',-.95,.1),legRl:crouchQ('RightLeg',1.5,0),legRf:crouchQ('RightFoot',-.55,0)};
  /* the catapult launch crouch: the standard machines sit until the knee is bent to about 55-65 degrees (2026-12-03 user: the Grimoire did not bend its knees) */
  inst.launchPose={legLu:crouchQ('LeftUpLeg',-1.0,-.1),legLl:crouchQ('LeftLeg',2.0,0),legLf:crouchQ('LeftFoot',-1.0,0),
   legRu:crouchQ('RightUpLeg',-1.0,.1),legRl:crouchQ('RightLeg',2.0,0),legRf:crouchQ('RightFoot',-1.0,0)};
  inst.airPose={legLu:crouchQ('LeftUpLeg',-.42,-.08),legLl:crouchQ('LeftLeg',1.05,0),legLf:crouchQ('LeftFoot',-.45,0),
   legRu:crouchQ('RightUpLeg',-.3,.08),legRl:crouchQ('RightLeg',.85,0),legRf:crouchQ('RightFoot',-.38,0)};
  /* the ground boost dash (2026-12-21 ドラさん measure, user: the Grimoire led with its knees): like the standard machines the thigh stays under the hip and the shin trails, so the line runs hip -> knee -> foot backwards */
  inst.dashPose={legLu:crouchQ('LeftUpLeg',-.25,-.08),legLl:crouchQ('LeftLeg',1.2,0),legLf:crouchQ('LeftFoot',-.7,0),
   legRu:crouchQ('RightUpLeg',-.31,.08),legRl:crouchQ('RightLeg',1.1,0),legRf:crouchQ('RightFoot',-.65,0)};
  /* space boost / float: the standard machines fold the legs back (thigh a little behind the hip, shin trailing about 70 degrees); airPose left the Grimoire's legs nearly straight (2026-12-03 user) */
  inst.spacePose={legLu:crouchQ('LeftUpLeg',.12,-.1),legLl:crouchQ('LeftLeg',1.4,0),legLf:crouchQ('LeftFoot',-.95,0),
   legRu:crouchQ('RightUpLeg',.06,.1),legRl:crouchQ('RightLeg',1.3,0),legRf:crouchQ('RightFoot',-.88,0)};
 }
 /* the rifle and the axe on the right hand bone (split out of buildVisual 2026-12-05, statements unchanged) */
 function buildHandWeapons(msVisual){
  // Weapons on the right hand bone. The rifle's barrel is its +Z with the muzzle marker at z=11.8 and the grip
  // under the receiver near the origin; the axe's grip wrap is at its origin with the head toward +X. The hand
  // bone's local axes come from the Blender export, so the fixed offsets below were set from rendered close-ups
  // (see the design memo): they put the rifle forward along the unit's aim with the grip in the palm.
  const hand=msVisual.getObjectByName('RightHand');
  const weapons={};
  if(hand){const rifle=templates.rifle.clone(true);rifle.name='transformer-ace rifle';
   rifle.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false}});
   const rg=new THREE.Group();rg.name='rifle mount';rg.add(rifle);rg.position.copy(HAND_GRIP);rg.rotation.set(0,Math.PI,0);hand.add(rg);weapons.rifle=rg;
   const axe=templates.axe.clone(true);axe.name='transformer-ace axe';
   axe.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false}});
   const ag=new THREE.Group();ag.name='axe mount';ag.add(axe);ag.position.copy(HAND_GRIP);ag.rotation.set(0,Math.PI/2,0);ag.visible=false;hand.add(ag);weapons.axe=ag;
   if(templates.lance){const lg=new THREE.Group();lg.name='spin lance mount';const k=18/(.951+.777),lv=templates.lance.clone(true);lv.name='beam lance model';lv.scale.setScalar(k);lv.position.set(.777*k-6,-.228*k,0);lv.traverse(o=>{if(o.isMesh)o.frustumCulled=false});lg.add(lv);lg.position.copy(HAND_GRIP);lg.rotation.set(0,Math.PI/2,0);lg.visible=false;hand.add(lg);weapons.lance=lg}}
  return {hand,weapons}}
 /* flight nozzle flames, humanoid hover jets and the glow sprite (split out of buildVisual 2026-12-05, statements unchanged) */
 function buildFlightEffects(maVisual,carrier){
  // Thruster flames on the flight form's own nozzle markers (rear, -Z in model space): the flame geometry points
  // down -Y, so rotate X by -PI/2 to point it back along +Z... the nozzle exits face -Z, the exhaust goes to -Z:
  // rotateX(+PI/2) maps -Y to -Z.
  const flames=[];
  for(const name of ['thrust_L','thrust_R']){const node=maVisual.getObjectByName(name);if(!node)continue;
   const f=flameMesh(1.15);f.rotation.x=Math.PI/2;f.scale.set(1,.001,1);f.visible=false;node.add(f);flames.push(f)}
  // Humanoid hover jets: under both feet and under the backpack, pointing down.
  const jets=[];
  for(const p of [[1.35,.15,.1],[-1.35,.15,.1],[0,12.2,-1.7]]){const f=flameMesh(.95);f.position.set(...p);f.scale.set(1,.001,1);f.visible=false;carrier.add(f);jets.push(f)}
  const glow=glowSprite();glow.position.copy(SWAP_POS).lerp(new THREE.Vector3(0,7,0),.35);carrier.add(glow);
  return {flames,jets,glow}}
 function isPlayerUnit(u){return typeof player!=='undefined'&&!!player&&u===player}
 function buildVisual(inst){const u=inst.unit;
  const root=new THREE.Group();root.name='TRANSFORMER ACE / visual root';inst.root=root;
  const carrier=new THREE.Group();carrier.name='transformer-ace carrier';carrier.scale.setScalar(SCALE);carrier.rotation.y=Math.PI;root.add(carrier);
  const msVisual=cloneSkeleton(templates.ms);msVisual.name='transformer-ace humanoid';inst.msVisual=msVisual;
  inst.wristRest=['LeftHand','RightHand'].map(name=>msVisual.getObjectByName(name)).filter(Boolean).map(hand=>[hand,hand.quaternion.clone()]);
  const mats=[],ownedMaterials=[];inst.mats=mats;inst.ownedMaterials=ownedMaterials;const cloneMaterial=m=>{const copy=m.clone();ownedMaterials.push(copy);return copy};msVisual.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
   o.material=Array.isArray(o.material)?o.material.map(cloneMaterial):cloneMaterial(o.material);
   for(const m of Array.isArray(o.material)?o.material:[o.material]){if(m.emissive){m.emissive=new THREE.Color(0x9fd8ff);m.emissiveIntensity=0;mats.push(m)}}}});
  if(!isPlayerUnit(u))window.GrimoirePaint.repaintOriginal?.(msVisual); /* enemy aces wear the original orange scheme (2026-12-08 user); the captured player machine is repainted white/navy by player-transformer.js */
  carrier.add(msVisual);
  const mixer=new THREE.AnimationMixer(msVisual);inst.mixer=mixer;const clips=Object.fromEntries(templates.msClips.map(c=>[c.name,mixer.clipAction(c)]));
  if(!clips.ms_idle||!clips.transform)throw Error('Transformer ace clips missing (ms_idle / transform)');
  clips.ms_idle.setLoop(THREE.LoopRepeat);clips.transform.setLoop(THREE.LoopOnce);clips.transform.clampWhenFinished=true;
  clips.ms_idle.play();mixer.update(0);
  const maVisual=templates.ma.clone(true);maVisual.name='transformer-ace flight form';maVisual.visible=false;
  const maGroup=new THREE.Group();maGroup.name='transformer-ace ma anchor';maGroup.position.copy(SWAP_POS);maGroup.add(maVisual);carrier.add(maGroup);
  maVisual.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
   o.material=Array.isArray(o.material)?o.material.map(cloneMaterial):cloneMaterial(o.material);
   for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.emissive){m.emissive=new THREE.Color(0x9fd8ff);m.emissiveIntensity=0;mats.push(m)}}});
  if(!isPlayerUnit(u))window.GrimoirePaint.repaintOriginal?.(maVisual);
  const {flames,jets,glow}=buildFlightEffects(maVisual,carrier);inst.glowSprite=glow;
  const {hand,weapons}=buildHandWeapons(msVisual);
  u.g.add(root);
  Object.assign(inst,{root,carrier,msVisual,maGroup,maVisual,mixer,clips,mats,flames,jets,glowSprite:glow,weapons,
   bones:{head:msVisual.getObjectByName('Head'),rightHand:hand,leftHand:msVisual.getObjectByName('LeftHand')}});
  // Combat motion and the two signature attacks (2026-11-10 user). Borrowed clips ride the same mixer as
  // ms_idle / transform; 'aim' IS the ms_idle action so the transform code's stop / play calls keep working.
  const actions={aim:clips.ms_idle};
  if(templates.borrowed)for(const k of ['walk','run','fire','hit','melee1','melee2','kick']){const c=templates.borrowed[k];if(!c)continue;
   const a=mixer.clipAction(c);if(k!=='walk'&&k!=='run'){a.setLoop(THREE.LoopOnce);a.clampWhenFinished=true}actions[k]=a}
  const bone=n=>msVisual.getObjectByName(n);
  Object.assign(inst,{actions,
   motion:{clip:'aim',loco:'aim',locoHold:0,fireUntil:0,hitUntil:0,hitCd:0,flinchUntil:0,aimK:0,prevHp:u.hp,prevStag:0,prevRec:0},
   beam:{phase:'idle',k:0,t:0,nextAt:0,armed:false,aim:new THREE.Vector3(),locked:null},
   axe:{phase:'idle',stage:0,t:0,nextAt:0,struck:false,spin:0},spin:{phase:'idle',t:0,struck:false,nextAt:0,log:[]},
   poseBones:{hips:bone('Hips'),binderL:bone('BinderL'),binderR:bone('BinderR'),spine1:bone('Spine01'),spine2:bone('Spine02'),head:bone('Head'),
    legL:{u:bone('LeftUpLeg'),l:bone('LeftLeg'),f:bone('LeftFoot')},legR:{u:bone('RightUpLeg'),l:bone('RightLeg'),f:bone('RightFoot')},
    armL:{s:bone('LeftShoulder'),a:bone('LeftArm'),f:bone('LeftForeArm'),h:bone('LeftHand')},armR:{s:bone('RightShoulder'),a:bone('RightArm'),f:bone('RightForeArm'),h:bone('RightHand')}},
   pose:computePose(),debugPose:null});
  addBinderMuzzles(inst);inst.flames=addFlightFlames(inst);inst.shield=buildFlightShield(inst);
  // The firing hold is the bind stance itself (ms_idle holds that same pose): snapshot the arm bones now,
  // before the mixer first poses them, so combat can blend the arms back to the hold while walking.
  inst.legRest={L:bone('LeftLeg')?.quaternion.clone(),R:bone('RightLeg')?.quaternion.clone()};inst.root.updateMatrixWorld(true);{const rq=inst.root.getWorldQuaternion(new THREE.Quaternion()).invert(),rel=n=>{const b=bone(n);return b?rq.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion())):null};inst.footRest={L:rel('LeftFoot'),R:rel('RightFoot')}}inst.holdPose={};for(const n of ['LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightShoulder','RightArm','RightForeArm','RightHand']){const b=bone(n);if(b)inst.holdPose[n]=b.quaternion.clone()}
  // The beam crouch targets are absolute quaternions (bind pose x the brace rotations), so posing is a
  // slerp, never an accumulating rotate: ms_idle is a one-keyframe clip and the mixer does not rewrite
  // every bone every frame (the same property behind the hips-sink fix in applyBeamPose).
  inst.evadeFeet=['part_LeftFoot','part_RightFoot'].map(name=>msVisual.getObjectByName(name)).filter(Boolean);
  buildLegPoses(inst,msVisual,bone);
  {
   // Use the same bind-space hinge as the existing brace pose.
   inst.lanceKnees=[[inst.poseBones.legL.l,inst.crouchPose.legLl],[inst.poseBones.legR.l,inst.crouchPose.legRl]]
    .filter(([bone,target])=>bone&&target).map(([bone,target])=>{
     const bind=bone.quaternion.clone(),inverse=bind.clone().invert(),bend=inverse.clone().multiply(target);
     return {bone,bind,inverse,axis:new THREE.Vector3(bend.x,bend.y,bend.z).normalize()};
    });
  }
  // Bones the relative-rotation overlays touch (spine/head tracking, recoil, flinch): snapshot after each
  // mixer update and restore before the next, so overlays never stack across frames.
  inst.poseBoneList=[];msVisual.traverse(o=>{if(o.isBone)inst.poseBoneList.push(o)});inst.cleanPose=null;
  // Bind each exhaust origin to its moving foot/back; the effect itself remains batched/shared.
  carrier.updateWorldMatrix(true,true);
  inst.jetAnchors=jets.map((f,i)=>{const bone=boneForJet(i);return {bone,local:bone.worldToLocal(f.getWorldPosition(new THREE.Vector3()))}});
  function boneForJet(i){return msVisual.getObjectByName(i===0?'LeftFoot':i===1?'RightFoot':'Spine02')||msVisual}
  // Hit reactions and part destruction follow the real model parts, not the replaced procedural body.
  const part=(names)=>names.map(n=>msVisual.getObjectByName(n)).filter(Boolean);
  if(u.parts){u.parts.head.nodes=part(['part_Head']);u.parts.left.nodes=part(['part_LeftShoulder','part_LeftArm','part_LeftForeArm','part_LeftHand']);
   u.parts.right.nodes=part(['part_RightShoulder','part_RightArm','part_RightForeArm','part_RightHand'])}
  u.g.userData.targetCenter=new THREE.Vector3(0,7.2,0);
  return inst}
 // --- combat pose data, computed once from the template's bind pose ------------------------------------------
 let poseCache=null;
 // The thigh and shin shells were modelled facing backwards (2026-12-01 user: "only thigh to shin look like the back of
 // the leg; keep the toes"). Mirror those two skinned shells front-to-back about their own centre in bind space (+Z is the toe side; inner and outer
 // sides stay where they are, which a half turn would swap), once per
 // loaded template (clones share the geometry). Weights are untouched, so they still follow the same bones.
 function flipLegShells(scene){window.GrimoirePaint.flipLegShells(scene,window.THREE)} /* the code lives in grimoire-paint.js (shared with the garage preview) */
 function computePose(){if(poseCache)return poseCache;const root=templates.ms;root.updateMatrixWorld(true);
  const bone=n=>root.getObjectByName(n),wp=n=>bone(n).getWorldPosition(new THREE.Vector3()),
   wq=n=>bone(n).getWorldQuaternion(new THREE.Quaternion());
  // Waist-fist arm targets by two-bone IK in bind space: fists pulled to both hips with the elbows bent (the
  // pulled-back fist shape the user specified: fists at the waist, backs of the hands down). Solved once here;
  // the per-frame beam pose blends the bones' local quaternions toward these targets, and only the binders aim.
  const armTarget={},guardTarget={};
  const solveArm=(side,target)=>{const S=wp(side+'Arm'),E=wp(side+'ForeArm'),W=wp(side+'Hand');
   const L1=S.distanceTo(E),L2=E.distanceTo(W);
   const toT=target.clone().sub(S),d=Math.min(toT.length(),L1+L2-.01);toT.normalize();
   const A=Math.acos(clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1));
   const pole=E.clone().sub(S).addScaledVector(toT,-E.clone().sub(S).dot(toT)).normalize();
   const axis=new THREE.Vector3().crossVectors(pole,toT).normalize();
   const dirSE=toT.clone().applyAxisAngle(axis,A),E2=S.clone().addScaledVector(dirSE,L1);
   const armWorld=new THREE.Quaternion().setFromUnitVectors(E.clone().sub(S).normalize(),dirSE).multiply(wq(side+'Arm'));
   const arm=bone(side+'Arm').parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(armWorld);
   const dirEW=target.clone().sub(E2).normalize();
   const foreWorld=new THREE.Quaternion().setFromUnitVectors(W.clone().sub(E).normalize(),dirEW).multiply(wq(side+'ForeArm'));
   return {arm,fore:armWorld.clone().invert().multiply(foreWorld),foreW:foreWorld}};
  for(const side of ['Left','Right']){const sgn=side==='Left'?1:-1,r=solveArm(side,new THREE.Vector3(sgn*2.55,8.55,.55));
   armTarget[side+'Arm']=r.arm;armTarget[side+'ForeArm']=r.fore;armTarget[side+'Hand']=bone(side+'Hand').quaternion.clone();
   }
  /* guard: both fists on the beam lance held across the chest (2026-12-03 user: hold it sideways). The fist's shell centre sits about 2 units past the
     wrist, so the targets are solved for the fist centre: the wrist goes where (fist - hand rotation * offset) lies. The right hand's rotation is fixed (the lance
     lies level, head toward the machine's left); the left hand is the mirror image of it. */
  const fistLocal={};
  for(const side of ['Left','Right']){const hb=bone(side+'Hand'),inv=hb.matrixWorld.clone().invert();let c=null;
   root.traverse(o=>{if(o.name==='part_'+side+'Hand'&&o.isSkinnedMesh&&o.geometry.attributes.position){o.skeleton.update();const P=o.geometry.attributes.position,v=new THREE.Vector3(),sum=new THREE.Vector3();
    for(let i=0;i<P.count;i++){o.getVertexPosition(i,v);v.applyMatrix4(o.matrixWorld);sum.add(v)}c=sum.divideScalar(P.count)}});
   fistLocal[side]=c?c.applyMatrix4(inv):new THREE.Vector3(0,1.8,0)}
  const axeQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,Math.PI/2,0)),rightHandQ=axeQ.clone().invert(); /* the lance mount on the hand turns it 90 deg about Y */
  const mirrorQ=q=>new THREE.Quaternion(q.x,-q.y,-q.z,q.w); /* a rotation seen in a mirror across the machine's centre plane */
  guardTarget.handQ={Right:rightHandQ,Left:mirrorQ(rightHandQ)};
  for(const side of ['Left','Right']){const sgn=side==='Left'?1:-1,fist=new THREE.Vector3(sgn*GUARD_POSE.x,GUARD_POSE.y,GUARD_POSE.z),
    wrist=fist.clone().sub(fistLocal[side].clone().applyQuaternion(guardTarget.handQ[side])),g=solveArm(side,wrist);
   guardTarget[side+'Arm']=g.arm;guardTarget[side+'ForeArm']=g.fore}
  guardTarget.fistLocal=fistLocal;
  // Binder tips: the binder bone sits near the TOP of its leaf (leaf spans model y 5.8..18, bone at ~14.8),
  // so most of the leaf hangs below the mount and the muzzle end is the weighted vertex FARTHEST from the
  // bone — the strongest-weighted vertex was the short top spike, which aimed the leaf wrong. The bone-to-tip
  // axis is what gets aimed at the target, Gaplant-style: the leaf swings forward and the far end fires.
  const tips={};
  for(const side of ['L','R']){const name='Binder'+side,boneObj=bone(name);if(!boneObj)continue;
   const bp=boneObj.getWorldPosition(new THREE.Vector3());let best=null;
   root.traverse(o=>{if(!o.isSkinnedMesh||!o.skeleton)return;const bi=o.skeleton.bones.findIndex(b=>b.name===name);if(bi<0)return;
    const pos=o.geometry.attributes.position,si=o.geometry.attributes.skinIndex,sw=o.geometry.attributes.skinWeight;
    o.updateWorldMatrix(true,false);
    for(let i=0;i<pos.count;i++){let w=0;for(let j=0;j<4;j++)if(si.getComponent(i,j)===bi)w=sw.getComponent(i,j);
     if(w>.5){const world=new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
      const d=world.distanceTo(bp);if(!best||d>best.d)best={d,world}}}});
   if(best){const local=boneObj.worldToLocal(best.world.clone());tips[side]={local,dir:local.clone().normalize(),len:local.length(),normal:leafNormal(root,boneObj,name,local.clone().normalize())}}}
  poseCache={armTarget,guardTarget,tips,flight:computeFlight(root,bone,tips),hipsY:bone('Hips')?bone('Hips').position.y:0};return poseCache}
 // The flight form (2026-12-05 user: the transformation should fold the real parts, like the Gaplant's mobile-armor mode): the
 // humanoid's rigid parts, turned prone. Hips pitch 90 deg forward (head leads, legs trail), the feet follow the legs, and the
 // binders swing forward and a little outward so their tips (the beam muzzles) lead the nose. Computed once on the rest pose:
 // q = goal rotations by bone name, rest = every bone's rest rotation, mounts = where each leg's exhaust leaves (the heel, aft).
 function computeFlight(root,bone,tips){const T=THREE,rx=a=>new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),a),rest=new Map(),all=[];
  root.traverse(o=>{if(o.isBone){all.push(o);rest.set(o.name,o.quaternion.clone())}});
  bone('Hips').quaternion.premultiply(rx(Math.PI/2));for(const n of ['LeftFoot','RightFoot'])bone(n)?.quaternion.premultiply(rx(-1.26));
  { /* legs drawn together: the rest legs splay a little outward, so turn each thigh and shin inward (about the hips-local z axis, a yaw once the body is prone) */
   const rz=a=>new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),a);bone('LeftUpLeg')?.quaternion.premultiply(rz(-.13));bone('RightUpLeg')?.quaternion.premultiply(rz(.13));bone('LeftLeg')?.quaternion.premultiply(rz(-.05));bone('RightLeg')?.quaternion.premultiply(rz(.05))}
  /* Waverider (2026-12-11 user: do not spread the wings diagonally; like the Zeta's flight form, bend the legs and raise the thighs): each thigh swings 180 deg forward about the hips-local x axis, so the legs lie under the belly pointing at the nose and the whole machine is a short wedge. */
  for(const n of ['LeftUpLeg','RightUpLeg'])bone(n)?.quaternion.premultiply(rx(-Math.PI));
  root.updateMatrixWorld(true);const rq=root.getWorldQuaternion(new T.Quaternion());
  for(const [n,side,sg] of [['BinderL','L',1],['BinderR','R',-1]]){const b=bone(n),tip=tips[side];if(!b||!tip)continue;
   const want=new T.Vector3(sg*FLIGHT_BINDER.out,FLIGHT_BINDER.up,FLIGHT_BINDER.fwd).normalize().applyQuaternion(rq),q0=b.getWorldQuaternion(new T.Quaternion()),cur=tip.dir.clone().applyQuaternion(q0);
   b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(leafQuat(b,tip,want,new T.Vector3(sg*FLIGHT_BINDER.dihedral,1,0).normalize().applyQuaternion(rq))))}
  root.updateMatrixWorld(true);const q={};for(const n of ['Hips','LeftFoot','RightFoot','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','BinderL','BinderR']){const b=bone(n);if(b)q[n]=b.quaternion.clone()}
  const aft=new T.Vector3(0,0,-1).applyQuaternion(rq),mounts={};
  for(const side of ['Left','Right']){const fb=bone(side+'Foot');if(!fb)continue;let best=null,v=new T.Vector3();
   root.traverse(o=>{if(!o.isSkinnedMesh||!(o.name==='part_'+side+'Foot'||o.name==='part_'+side+'ToeBase'))return;o.skeleton.update();const P=o.geometry.attributes.position;
    for(let i=0;i<P.count;i++){o.getVertexPosition(i,v);v.applyMatrix4(o.matrixWorld);const d=v.dot(aft);if(!best||d>best.d)best={d,w:v.clone()}}});
   if(best)mounts[side]={pos:fb.worldToLocal(best.w.clone()),quat:fb.getWorldQuaternion(new T.Quaternion()).invert().multiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,-1,0),aft))}}
  for(const b of all)b.quaternion.copy(rest.get(b.name));root.updateMatrixWorld(true);
  return {q,rest,mounts}}
 /* The binder is a leaf with an outer (painted) face. leafNormal finds that face's normal in the bone's own frame: the thin axis of the leaf's weighted vertices,
    turned to point away from the hips. leafQuat then turns the bone so the leaf's long axis follows wantW and the outer face looks toward upW (world vectors). */
 function leafNormal(root,boneObj,name,dirLocal){const T=THREE,pts=[];root.updateMatrixWorld(true);
  const hips=root.getObjectByName('Hips')?.getWorldPosition(new T.Vector3())||new T.Vector3(),q0=boneObj.getWorldQuaternion(new T.Quaternion()),qi=q0.clone().invert(),a=dirLocal.clone().applyQuaternion(q0);
  root.traverse(o=>{if(!o.isSkinnedMesh||!o.skeleton)return;const bi=o.skeleton.bones.findIndex(b=>b.name===name);if(bi<0)return;
   const pos=o.geometry.attributes.position,si=o.geometry.attributes.skinIndex,sw=o.geometry.attributes.skinWeight;o.updateWorldMatrix(true,false);
   for(let i=0;i<pos.count;i++){let w=0;for(let j=0;j<4;j++)if(si.getComponent(i,j)===bi)w=sw.getComponent(i,j);if(w>.5)pts.push(new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld))}});
  if(!pts.length)return new T.Vector3(0,0,1);const c=new T.Vector3();for(const p of pts)c.add(p);c.multiplyScalar(1/pts.length);
  const u=new T.Vector3(1,0,0).sub(a.clone().multiplyScalar(a.x)).normalize(),v=new T.Vector3().crossVectors(a,u);let sxx=0,sxy=0,syy=0;
  for(const p of pts){const d=p.clone().sub(c),x=d.dot(u),y=d.dot(v);sxx+=x*x;sxy+=x*y;syy+=y*y}
  const ang=.5*Math.atan2(2*sxy,sxx-syy),wide=u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(v,Math.sin(ang)),thin=new T.Vector3().crossVectors(a,wide).normalize();
  if(thin.dot(c.clone().sub(hips))<0)thin.negate();return thin.applyQuaternion(qi).normalize()}
 function leafQuat(bone,tip,wantW,upW){const T=THREE,q0=bone.getWorldQuaternion(new T.Quaternion()),a=tip.dir.clone().applyQuaternion(q0),n=tip.normal.clone().applyQuaternion(q0);
  n.sub(a.clone().multiplyScalar(n.dot(a))).normalize();const m=(x,y)=>new T.Matrix4().makeBasis(x,y,new T.Vector3().crossVectors(x,y));
  const nt=upW.clone().sub(wantW.clone().multiplyScalar(upW.dot(wantW)));if(nt.lengthSq()<1e-6)nt.copy(n);nt.normalize();
  const R=new T.Matrix4().multiplyMatrices(m(wantW,nt),m(a,n).invert());return new T.Quaternion().setFromRotationMatrix(R).multiply(q0)}
 /* The nose shield of the flight form, after the Zeta Gundam's shield (2026-12-10 user: the RG Zeta shield photo): in the Wave Rider mode that shield is the nose.
    A long tapered slab, wide at the mount and blunt at the tip, a raised rim and a rectangular groove pattern on the painted face, and a black mount block at the root with two
    rear prongs. Built from bevelled extrusions (crisp edges, no blob). The mount sits over the shoulders and the tip points well ahead of the face; nose is -Z in the root
    frame (the head is at z -5). It grows from the mount during the second half of the transformation and shrinks away first on the way back to the humanoid. */
 const SHIELD={len:13,y:5.0,z:-6.4}; /* in line with the body, ahead of the face (HG Zeta-type waverider photo: the long pointed shield is the nose, the wings sweep back beside the body) */
 function buildFlightShield(inst){const T=THREE,pl=!!inst.unit.playerTransformer,L=SHIELD.len,grp=new T.Group();grp.name='flight shield mount';
  /* Colours and finish come from the machine's own paint table (grimoire-paint.js SHIELD): the armour colour on the upper part, the machine's dark colour below, matte or glossy like the
     body (2026-12-11 user: 「グリモアの背中のシールドが色があってない　横に広すぎる気がするが」; a kit photo whose shield wears the body's pale / navy). The first version was one flat colour
     in a glossy metallic finish with a wide navy mount block and two prongs, which stuck out on both sides of the stowed shield. */
  const P=window.GrimoirePaint?.SHIELD?.[pl?'player':'enemy']||(pl?{upper:0xdfe3ea,lower:0x28447f,groove:0x8a93a6,rough:.95,metal:0,env:.25}:{upper:0xd96a1e,lower:0x353a41,groove:0x9b4512,rough:.35,metal:0});
  const mat=(c,r=P.rough,m=P.metal)=>{const x=new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});if(P.env!==undefined)x.envMapIntensity=P.env;return x};
  const paint=mat(P.upper),base=mat(P.lower),groove=mat(P.groove,.9,0);
  const slab=(pts,depth,bev,mat,name)=>{const sh=new T.Shape();pts.forEach(([x,y],i)=>i?sh.lineTo(x,y):sh.moveTo(x,y));sh.closePath();
   const g=new T.ExtrudeGeometry(sh,{depth,bevelEnabled:true,bevelThickness:bev,bevelSize:bev,bevelSegments:1,steps:1});g.rotateX(-Math.PI/2);const m=new T.Mesh(g,mat);m.name=name;m.castShadow=true;m.frustumCulled=false;return m};
  /* two tones, as on the kit: armour colour on the pointed upper part, the dark colour on the lower part. The outline is cut at 38 % of its length; each part's cut edge is pulled in by
     the bevel so the two meet exactly and the bevels leave a panel-line seam (hw: half width of the outline at height y). */
  const hw=y=>y<=L-3?.8-.5*(y-2.4)/(L-3-2.4):.3*(L-y)/3,YS=2.4+(L-2.4)*.38,bv=.1;
  grp.add(slab([[-hw(YS+bv),YS+bv],[hw(YS+bv),YS+bv],[.3,L-3],[0,L],[-.3,L-3]],.5,bv,paint,'flight shield'));
  grp.add(slab([[-.8,2.4],[.8,2.4],[hw(YS-bv),YS-bv],[-hw(YS-bv),YS-bv]],.5,bv,base,'flight shield body base'));
  /* the mount block and the two prongs join the shield to the fuselage in the flight form; stowed on the back they would stick out beyond the shield on both sides, so they grow in with the transformation (updateFlightShield) */
  const mount=slab([[-1.2,-.1],[1.2,-.1],[1.2,2.2],[.7,2.7],[-.7,2.7],[-1.2,2.2]],.55,.1,base,'flight shield mount block');grp.add(mount);
  const prongs=[1,-1].map(sg=>slab([[sg*1.15,-.1],[sg*1.7,-1.7],[sg*.8,-.1]],.35,.05,base,'flight shield prong'));prongs.forEach(m=>grp.add(m));grp.userData.hardware=[mount,...prongs];
  const strip=(cx,cy,w,l)=>{const m=new T.Mesh(new T.BoxGeometry(w,.06,l),groove);m.position.set(cx,.62,-cy);m.frustumCulled=false;grp.add(m)};
  const y0=YS+.7,y1=9.6,w0=.5; /* the rectangular groove frame and its inner bar, as on the model kit's shield, on the armour-coloured part */
  strip(-w0/2,(y0+y1)/2,.1,y1-y0);strip(w0/2,(y0+y1)/2,.1,y1-y0);strip(0,y0,w0,.1);strip(0,y1,w0,.1);strip(0,(y0+y1)/2,.1,(y1-y0)*.55);
  const rim=new T.Mesh(new T.BoxGeometry(.12,.14,L-5),base);rim.position.set(0,.66,-(2.4+(L-2.4)/2+.2));rim.visible=false;
  grp.position.set(0,SHIELD.y,SHIELD.z);grp.scale.setScalar(.001);grp.visible=false;grp.frustumCulled=false;inst.root.add(grp);return grp}
 /* Flight form: the binder gun barrels (the black parts at the wing tips) point along the nose instead of straight out sideways (2026-12-11 user: "the muzzles
    should face forward, it is more natural"). The wings keep their delta silhouette; only each barrel turns about its mount at the wing tip. k follows the same
    transform progress as the flight shield, so the barrels turn with the folding and are back along the binder axis in humanoid form (the beam stance needs that). */
 const MUZZLE_Y=new THREE.Vector3(0,1,0),_mq=new THREE.Quaternion(),_mf=new THREE.Vector3(),_ml=new THREE.Vector3(),_mt=new THREE.Quaternion();
 function updateMuzzleAim(inst){if(!inst.pose?.tips||!inst.msVisual)return;const s=x=>x*x*(3-2*x),T=TRANSFORM_TIME;let k=0;
  if(inst.form==='ma')k=1;else if(inst.form==='to-ma')k=s(clamp((inst.t/T-.55)/.45,0,1));else if(inst.form==='to-ms')k=1-s(clamp(inst.t/(T*.4),0,1));
  inst.msVisual.updateMatrixWorld(true);_mf.set(0,0,1).applyQuaternion(inst.msVisual.getWorldQuaternion(_mq));
  for(const [b,side] of [[inst.poseBones.binderL,'L'],[inst.poseBones.binderR,'R']]){const g=b?.getObjectByName('binder muzzle'),t=inst.pose.tips[side];if(!g||!t)continue;
   g.quaternion.setFromUnitVectors(MUZZLE_Y,t.dir);if(k<=.001)continue;
   b.getWorldQuaternion(_mt).invert();_ml.copy(_mf).applyQuaternion(_mt).normalize();_mt.setFromUnitVectors(MUZZLE_Y,_ml);g.quaternion.slerp(_mt,k)}}
 /* The nose shield stows on the back in the humanoid form (2026-12-11 user: "the nose retracts like the Methuss in robot form and sits on the middle of the backpack"):
    shrunk to the backpack's height, standing upright against the centre of its back face with the painted face outward, and it rides the Backpack bone, so it follows every
    humanoid motion. Through the transformation it unfolds from there to the nose (lifting over the shoulder on the way); backwards it folds back first. */
 const STOW_SCALE=.4,STOW_WIDTH=1.15,STOW_THICK=.7,_stM=new THREE.Matrix4(),_stP=new THREE.Vector3(),_stQ=new THREE.Quaternion(),_stS=new THREE.Vector3(),_stFP=new THREE.Vector3(),_stFQ=new THREE.Quaternion(),_stInv=new THREE.Matrix4();
 function initShieldStow(inst){try{const T=THREE,root=inst.root;root.updateMatrixWorld(true);const bone=inst.msVisual.getObjectByName('Backpack'),mesh=inst.msVisual.getObjectByName('part_Backpack');if(!bone||!mesh)return null;
  mesh.updateWorldMatrix(true,false);if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();const gb=mesh.geometry.boundingBox,sk=mesh.skeleton,bi=sk?sk.bones.indexOf(bone):-1;if(bi<0)return null;
  /* the backpack's box in the BONE's own space (bind matrix and inverse bind matrix, so it does not depend on the pose the model is in when this runs);
     only the directions (up, back) are read from the current upright pose */
  const toBone=new T.Matrix4().multiplyMatrices(sk.boneInverses[bi],mesh.bindMatrix),cs=[],v=new T.Vector3(),cL=new T.Vector3();
  for(let i=0;i<8;i++){cs.push(new T.Vector3(i&1?gb.max.x:gb.min.x,i&2?gb.max.y:gb.min.y,i&4?gb.max.z:gb.min.z).applyMatrix4(toBone));cL.add(cs[i])}cL.multiplyScalar(1/8);
  const boneQ=bone.getWorldQuaternion(new T.Quaternion()),rootQ=root.getWorldQuaternion(new T.Quaternion()),R=rootQ.clone().invert().multiply(boneQ),Ri=R.clone().invert(),
   back=new T.Vector3(0,0,1).applyQuaternion(Ri),up=new T.Vector3(0,1,0).applyQuaternion(Ri),L=SHIELD.len*STOW_SCALE;
  /* bone-space units may carry the model's scale: measure sizes in root units through the bone's world scale */
  const ws=bone.getWorldScale(new T.Vector3()).x/root.getWorldScale(new T.Vector3()).x;let hz=0;for(const c of cs)hz=Math.max(hz,v.copy(c).sub(cL).dot(back));
  const pos=cL.clone().addScaledVector(back,hz+.08/ws).addScaledVector(up,-L/2/ws),q=Ri.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2));
  return {bone,rel:new T.Matrix4().compose(pos,q,new T.Vector3(1,1,1).multiplyScalar(1/ws))}}catch(e){return null}}
 function updateFlightShield(inst){const g=inst.shield;if(!g)return;const s=x=>x*x*(3-2*x),T=TRANSFORM_TIME;let k=0;
  if(inst.form==='ma')k=1;else if(inst.form==='to-ma')k=s(clamp((inst.t/T-.3)/.7,0,1));else if(inst.form==='to-ms')k=1-s(clamp(inst.t/(T*.6),0,1));
  for(const m of g.userData.hardware||[]){const hk=s(clamp((k-.12)/.5,0,1));m.visible=hk>.01;m.scale.setScalar(Math.max(hk,.001))} /* mount block and prongs: only in the flight form and the unfolding */
  if(inst.shieldStow===undefined)inst.shieldStow=initShieldStow(inst);const st=inst.shieldStow;
  if(!st){g.visible=k>.01;g.scale.set(k,k,k);return}
  const root=inst.root;root.updateMatrixWorld(true);_stInv.copy(root.matrixWorld).invert();_stM.multiplyMatrices(_stInv,st.bone.matrixWorld).multiply(st.rel).decompose(_stP,_stQ,_stS);
  _stFP.set(0,SHIELD.y,SHIELD.z);_stFQ.identity();g.visible=true;
  g.position.copy(_stP).lerp(_stFP,k);g.position.y+=Math.sin(Math.PI*k)*2.5;g.quaternion.copy(_stQ).slerp(_stFQ,k);g.scale.set(STOW_WIDTH+(1-STOW_WIDTH)*k,STOW_THICK+(1-STOW_THICK)*k,STOW_SCALE+(1-STOW_SCALE)*k)}
 const FLIGHT_BINDER={out:.34,up:.1,fwd:-.93,dihedral:.15}; /* the two leaves spread out and sweep a little aft, outer face up, so they read as one delta wing (design sheet ma-mode.jpg, entrance movie); dihedral: how far the wing tips lift */
 /* The shoulder binders hang down and outward at ease (measured in the machine's own frame, +Z = toes). Baked bone quaternions slerped from that pose to the flight
    pose swing the tips BACKWARD first (z -0.34 mid-way) and then round the side (2026-12-07 user: "the binders open facing the opposite way when it transforms"), so
    during the folding both binders are steered by their direction instead: it travels straight from the starting direction to the flight direction, never aft. */
 const BINDER_IDLE={out:.57,up:-.79,fwd:.22};
 function binderDirs(inst){const mq=inst.msVisual.getWorldQuaternion(new THREE.Quaternion()).invert(),o={};inst.msVisual.updateMatrixWorld(true);
  for(const [bone,side] of [[inst.poseBones.binderL,'L'],[inst.poseBones.binderR,'R']]){const tip=inst.pose.tips?.[side];if(bone&&tip)o[side]=tip.dir.clone().applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(mq).normalize()}return o}
 function flightBinderDirs(){const F=FLIGHT_BINDER;return {L:new THREE.Vector3(F.out,F.up,F.fwd).normalize(),R:new THREE.Vector3(-F.out,F.up,F.fwd).normalize()}}
 function idleBinderDirs(){const I=BINDER_IDLE;return {L:new THREE.Vector3(I.out,I.up,I.fwd).normalize(),R:new THREE.Vector3(-I.out,I.up,I.fwd).normalize()}}
 /* p: 0 humanoid .. 1 flight. fromDirs is where the binders are at p=.08 and toDirs where they are at p=.9; between, the direction itself is eased from one to the other. */
 function steerBinders(inst,p,fromDirs,toDirs){const s=clamp((p-.08)/.82,0,1),k=s*s*(3-2*s);if(k<=0||!fromDirs||!toDirs)return;
  inst.msVisual.updateMatrixWorld(true);const mq=inst.msVisual.getWorldQuaternion(new THREE.Quaternion());
  for(const [bone,side] of [[inst.poseBones.binderL,'L'],[inst.poseBones.binderR,'R']]){const tip=inst.pose.tips?.[side],from=fromDirs[side],to=toDirs[side];if(!bone||!tip||!from||!to)continue;
   const want=from.clone().lerp(to,k).normalize().applyQuaternion(mq),q0=bone.getWorldQuaternion(new THREE.Quaternion()),cur=tip.dir.clone().applyQuaternion(q0);
   bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromUnitVectors(cur,want).multiply(q0)));bone.updateMatrixWorld(true)}}
 function addFlightFlames(inst){const out=[];for(const side of ['Left','Right']){const m=inst.pose.flight?.mounts?.[side],fb=inst.msVisual.getObjectByName(side+'Foot');if(!m||!fb)continue;
   const f=flameMesh(1.15);f.position.copy(m.pos);f.quaternion.copy(m.quat);f.scale.set(1,.001,1);f.visible=false;fb.add(f);out.push(f)}return out}
 // --- combat motion driver (humanoid form) ---------------------------------------------------------------------
 function setAceClip(inst,name,fade=.25){const m=inst.motion;if(!inst.actions||m.clip===name)return;const next=inst.actions[name];if(!next)return;
  const old=m.clip?inst.actions[m.clip]:null;next.reset();next.enabled=true;next.play();if(old&&old!==next)old.crossFadeTo(next,fade,false);m.clip=name}
 function driveMotion(inst,dt,now){const u=inst.unit,m=inst.motion;if(!inst.actions)return;
  const rec=u.g.userData.fireRecoil||0;if(rec>(m.prevRec||0)+.4&&now>m.fireUntil+.2)m.fireUntil=now+.7;m.prevRec=rec;
  const hpDrop=(m.prevHp??u.hp)-u.hp;m.prevHp=u.hp;
  const stag=u.staggerUntil||0,edge=stag>(m.prevStag||0)+1e-4;m.prevStag=stag;
  // Hit reaction: a short procedural flinch (applyCombatPose), like the regular machines — no full-body clip.
  if(!u.dead&&(edge||hpDrop>=Math.max(30,(u.max||1)*.02))&&now>(m.hitCd||0)){m.flinchUntil=now+.45;m.hitCd=now+2}
  if(inst.axe.phase==='combo')return; // the axe stage machine owns clip switching while it runs
  let loco=m.loco||'aim';const speed=inst.speed;
  if(loco==='aim'&&speed>2.5)loco='walk';else if(loco==='walk'&&speed<1)loco='aim';else if(loco==='walk'&&speed>16)loco='run';else if(loco==='run'&&speed<11)loco='walk';
  if(loco!==m.loco&&now>=(m.locoHold||0)){m.loco=loco;m.locoHold=now+.35}
  let name=m.loco;
  if(inst.beam.phase!=='idle'||inst.travel?.airborne||inst.travel?.dash>0||inst.travel?.land>0||inst.playerAir)name='aim';
  setAceClip(inst,name,.3);
  const act=inst.actions[name];if(act&&(name==='walk'||name==='run'))act.timeScale=gaitRate(name,speed)}
 // --- the binder beam (Gaplant reference: the guns live in the binders, the hands stay free) --------------------
 const BEAM={duration:1.5,lock:.4,recover:.9,range:150,period:6.5,radius:3.2};
 const _v=new THREE.Vector3(),_v2=new THREE.Vector3(),_tv=new THREE.Vector3(),_q=new THREE.Quaternion(),_q2=new THREE.Quaternion();
 const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 function playerTorso(out){if(typeof player==='undefined'||!player?.g)return null;
  if(typeof partPoint==='function'){const p=partPoint(player,'torso');if(p)return out.copy(p)}
  out.copy(player.g.position);out.y+=5;return out}
 // Beam muzzles in the binder tips (2026-12-05 user: "the binders should have gun muzzles like the Gaplant's"). Each binder gets a
 // short barrel along its bone-to-tip axis: a gunmetal housing, a light collar at the mouth and a dark bore. It rides the binder
 // bone, so it swings with the aim; the beam leaves from its mouth (MUZZLE_LEN past the plate's far edge).
 const MUZZLE_LEN=1.45;
 function addBinderMuzzles(inst){if(!inst.pose?.tips)return;
  const metal=new THREE.MeshStandardMaterial({color:0x2c313a,roughness:.45,metalness:.6}),collar=new THREE.MeshStandardMaterial({color:0xc9ced4,roughness:.55,metalness:.3}),bore=new THREE.MeshBasicMaterial({color:0x05070a});
  for(const side of ['L','R']){const b=side==='L'?inst.poseBones.binderL:inst.poseBones.binderR,t=inst.pose.tips[side];if(!b||!t||b.getObjectByName('binder muzzle'))continue;
   const g=new THREE.Group();g.name='binder muzzle';g.position.copy(t.local);g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),t.dir);
   const body=new THREE.Mesh(new THREE.CylinderGeometry(.15,.23,MUZZLE_LEN+.5,16),metal);body.position.y=(MUZZLE_LEN-.5)/2;
   const ring=new THREE.Mesh(new THREE.CylinderGeometry(.21,.18,.2,16),collar);ring.position.y=MUZZLE_LEN-.1;
   const hole=new THREE.Mesh(new THREE.CircleGeometry(.12,16),bore);hole.rotation.x=-Math.PI/2;hole.position.y=MUZZLE_LEN+.005;
   for(const m of [body,ring,hole]){m.castShadow=false;m.userData.muzzle=true;g.add(m)}
   b.add(g)}}
 function tipWorld(inst,side,out){const b=side==='L'?inst.poseBones.binderL:inst.poseBones.binderR,t=inst.pose?.tips?.[side];
  if(!b||!t)return null;return b.localToWorld(out.copy(t.local).addScaledVector(t.dir,MUZZLE_LEN))}
 function beamDamage(){return (typeof auto!=='undefined'&&auto)?20:(typeof campaignRun!=='undefined'&&campaignRun)?110:90}
 function startBeam(inst,now){const u=inst.unit,b=inst.beam;if(!window.EnemyBeams?.state?.().ready)return false;
  const aimP=playerTorso(new THREE.Vector3());if(!aimP)return false;b.aim.copy(aimP);
  let started=0;
  for(const side of ['L','R']){const ok=window.EnemyBeams.start({tier:'heavy',owner:u,
   muzzle:()=>inst.form==='ms'?tipWorld(inst,side,new THREE.Vector3()):null,
   aim:()=>playerTorso(new THREE.Vector3()),
   duration:BEAM.duration,lock:BEAM.lock,range:520,
   clip:(a,bb)=>typeof segmentWorldHit==='function'?(segmentWorldHit(a,bb,u.id)?.point||bb):bb,
   onFire:(a,bb)=>{if(typeof enemyBeamHits==='function')enemyBeamHits(a,bb,beamDamage(),BEAM.radius,a)}});
   if(ok)started++}
  if(!started)return false;
  if(typeof sfx==='function')sfx('lock',u.g.position);
  b.phase='aim';b.t=0;return true}
 function updateBeam(inst,dt,now){const b=inst.beam;if(!b||b.phase==='idle')return;b.t+=dt;
  if(b.phase==='aim'){if(b.t<BEAM.duration-BEAM.lock){const p=playerTorso(_v);if(p)b.aim.copy(p)}
   b.k=smooth(b.t/.6);
   if(b.t>=BEAM.duration){b.phase='recover';b.t=0;b.nextAt=now+(BEAM.period+Math.random()*1.5)*(inst.rage?.6:1)}}
  else if(b.phase==='recover'){b.k=1-smooth(b.t/BEAM.recover);if(b.t>=BEAM.recover){b.phase='idle';b.k=0}}}
 // --- the long-axe combo (Efreet Schneid reference: slip in fast, rising slash, spinning slash, slam) -----------
 const AXE_STAGES=[{clip:'melee2',dur:.5,strike:.22,dmg:110,spin:0,lunge:1.2},
  {clip:'melee1',dur:.95,strike:.45,dmg:120,spin:Math.PI*2,lunge:1.6},
  {clip:'melee1',dur:1.05,strike:.5,dmg:180,spin:0,lunge:2.2}];
 function startAxe(inst,stage=0){const ax=inst.axe;ax.phase='combo';ax.stage=stage;ax.t=0;ax.struck=false;ax.lunge=null;setWeapon(inst.unit,'axe');axeStageClip(inst)}
 function axeStageClip(inst){const ax=inst.axe,st=AXE_STAGES[ax.stage],a=inst.actions?.[st.clip];if(!a)return;
  // Crossfade from the outgoing clip like the regular machines' motion driver does (setAceClip):
  // a bare stop/reset/play slammed the new swing in at full weight and teleported both hands.
  const prev=inst.motion.clip&&inst.motion.clip!==st.clip?inst.actions[inst.motion.clip]:null;
  a.stop();a.reset();a.timeScale=st.clip==='melee1'&&ax.stage===2?.85:1;a.enabled=true;a.play();
  // The swing poses sit far from the stance, so the blend needs the regular machines' melee-entry
  // time, not a snap: .22s keeps the elbow sweep under control instead of whipping through the arc.
  if(prev)prev.crossFadeTo(a,.22,false);
  inst.motion.clip=st.clip}
 // The axe hits what the drawn head touches (2026-12-05: the old check dealt damage to anyone within 15 in front at a fixed time while the
 // head was behind the body or beside it, 10-18 away from the target). Each frame of a stage the head's sample points are tested against the
 // player; the first touch deals the damage, once per stage.
 const AXE_HEAD_PTS=[];for(const x of [5.5,7,8.5])for(const z of [-3,-1.5,0,1.5,2.8])AXE_HEAD_PTS.push(new THREE.Vector3(x,0,z));
 const AXE_HIT_R=2.8,AXE_START_D=18,AXE_REACH_GAP=8,AXE_LUNGE_MAX=9,_ap=new THREE.Vector3();
 function axeTouches(inst){const ag=inst.weapons?.axe,pg=player.g.position;if(!ag)return false;inst.root.updateMatrixWorld(true);
  for(const q of AXE_HEAD_PTS){_ap.copy(q).applyMatrix4(ag.matrixWorld);if(Math.hypot(_ap.x-pg.x,_ap.z-pg.z)<=AXE_HIT_R&&_ap.y>pg.y-1&&_ap.y<pg.y+12)return true}return false}
 function axeStrike(inst,st){const u=inst.unit;if(typeof player==='undefined'||!player||player.dead)return;
  // indirectHit's source is a position (the sniper charge passes its muzzle the same way), not the unit.
  if(typeof indirectHit==='function')indirectHit(st.dmg,player.g.position.clone(),99,u.g.position.clone());
  else if(typeof damage==='function')damage(player,st.dmg,'torso',u);
  if(typeof sfx==='function')sfx('blast',u.g.position)}
 function updateAxe(inst,dt,now,elapsed=inst.unit.melee?.elapsed){const ax=inst.axe;if(!ax||ax.phase!=='combo')return;
  if(ax.visualOnly){ /* the player's lance swing: the swing clip follows the player melee's own progress (no spin, no lunge), so what is drawn is what hits */
   const m=inst.unit.melee,a=inst.actions?.melee1;if(!a)return;const p=m?clamp(elapsed/Math.max(.01,m.duration),0,1):1;
   a.enabled=true;a.paused=false;a.timeScale=0;a.time=p*a.getClip().duration*.98;inst.carrier.rotation.y=Math.PI;inst.root.position.z=0;return}
  const st=AXE_STAGES[ax.stage];ax.t+=dt;
  const p=clamp(ax.t/st.dur,0,1);
  inst.carrier.rotation.y=Math.PI+(st.spin?st.spin*smooth(p):0);
  if(ax.lunge==null){let lg=st.lunge;if(typeof player!=='undefined'&&player&&!player.dead){const dd=Math.hypot(player.g.position.x-inst.unit.g.position.x,player.g.position.z-inst.unit.g.position.z);lg=clamp(dd-AXE_REACH_GAP,st.lunge,AXE_LUNGE_MAX)}ax.lunge=lg} /* slip in: the step forward closes the gap so the head reaches the target */
  inst.root.position.z=-ax.lunge*Math.sin(Math.PI*p);
  if(!ax.struck&&ax.t>=st.strike*.3&&typeof player!=='undefined'&&player&&!player.dead&&axeTouches(inst)){ax.struck=true;if(!meleeEvading(player))axeStrike(inst,st)} /* the player's swing (visualOnly) returned above: its damage is the player melee's own */
  if(ax.t>=st.dur){ax.stage++;ax.t=0;ax.struck=false;ax.lunge=null;
   if(ax.stage>=AXE_STAGES.length){ax.phase='idle';ax.nextAt=now+(inst.rage?4.5:7);inst.carrier.rotation.y=Math.PI;inst.root.position.z=0;setWeapon(inst.unit,'rifle')}
   else axeStageClip(inst)}}

 // --- spinning lance v2 (2027-01-01 user rejected v1 as lame: spin it for real, with effects;
 // the reference type is a wrist-axis propeller spin with a bright light disc, afterimage ghosts,
 // accelerating swing sound and a finishing thrust. Original design; only the motion/effect type
 // is borrowed). Body stays planted in the swing stance, feet down, no foot flames.
 const SPIN={windup:.35,active:.60,thrust:.30,recover:.55,dmg:60,hits:3,tickAt:[.53,.70,.87],thrustDmg:140,turns:12,startD:11,hitR:2.4,tip:8.4,judge:7.8}; /* v7 (2027-01-01 user): 3 spin ticks x60 + thrust 140 = 320 total kept; each tick sparks/sounds/flinches, the thrust blows the target away */
 function spinFx(inst){if(inst.spinFx)return inst.spinFx;const lg=inst.weapons?.lance;if(!lg)return null;
  const disc=new THREE.Group();disc.name='spin light disc';
  const mk=(geo,color,op)=>{const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));m.frustumCulled=false;disc.add(m);return m};
  const ring=mk(new THREE.RingGeometry(7.15,7.9,72),0xff7300,.9); /* v5 thin rim only, body stays visible */
  const ring2=mk(new THREE.RingGeometry(7.75,7.98,72),0xff9a1f,.95);
  const inner=mk(new THREE.CircleGeometry(7.8,72),0xff6a00,.16);
  const streaks=[];
  for(let i=0;i<3;i++){const st=mk(new THREE.RingGeometry(4.6+i*1.15,5.75+i*1.15,64,1,0,Math.PI*1.45),i%2?0xffd76a:0xff8c2a,.5);streaks.push(st) /* v5 wide arc ribbon trailing the tip */}
  disc.visible=false;inst.root.add(disc);
  const ghosts=[];
  for(let i=0;i<16;i++){const g=lg.clone(true);g.name='spin ghost '+i;
   const mat=new THREE.MeshBasicMaterial({color:0xffa63d,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
   g.traverse(o=>{if(o.isMesh){o.material=mat;o.frustumCulled=false;o.castShadow=false}});
   g.visible=false;lg.parent.add(g);ghosts.push({g,mat})}
  const _tc=document.createElement('canvas');_tc.width=_tc.height=128;{const g=_tc.getContext('2d'),gr=g.createRadialGradient(64,64,2,64,64,64);gr.addColorStop(0,'rgba(255,240,200,1)');gr.addColorStop(.35,'rgba(255,190,80,.55)');gr.addColorStop(1,'rgba(255,140,30,0)');g.fillStyle=gr;g.fillRect(0,0,128,128)}const tipGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(_tc),color:0xffd76a,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
  tipGlow.scale.setScalar(4.2);tipGlow.visible=false;inst.root.add(tipGlow);
  inst.spinFx={disc,ring,ring2,inner,streaks,ghosts,tipGlow};return inst.spinFx}
 function startSpin(inst){const sp=inst.spin;if(!inst.weapons?.lance||inst.unit.playerTransformer)return false;sp.phase='windup';sp.t=0;sp.struck=false;sp.thrustStruck=false;sp.hits=0;sp.lastHitT=-9; /* enemy ace only; 3 spin ticks + thrust */sp.angle=0;sp.snd=0;sp.log=[{ev:'start',t:0}];
  inst.weapons.lance.visible=true;inst.weapons.rifle.visible=false;inst.weapons.axe.visible=false;inst.weapon='lance';
  spinFx(inst);if(typeof sfx==='function')sfx('saberOn',inst.unit.g.position.clone());sp.log.push({ev:'sfx-saberOn',t:0});return true}
 function spinShaftTouch(inst){const lg=inst.weapons?.lance;if(!lg||typeof player==='undefined'||!player||player.dead)return null;
  inst.root.updateMatrixWorld(true);const grip=lg.getWorldPosition(new THREE.Vector3());
  const full=new THREE.Vector3(1,0,0).applyQuaternion(lg.getWorldQuaternion(new THREE.Quaternion()));const pg=player.g.position;
  for(let d=-3.6;d<=SPIN.judge;d+=.4){const px=grip.x+full.x*d,py=grip.y+full.y*d,pz=grip.z+full.z*d;
   if(Math.hypot(px-pg.x,pz-pg.z)<=SPIN.hitR&&py>pg.y-1&&py<pg.y+12)return{at:new THREE.Vector3(px,py,pz),axis:full,d}}
  return null}
 function spinStrike(inst,touch,kind){const u=inst.unit,dmg=kind==='thrust'?SPIN.thrustDmg:SPIN.dmg;
  inst.spin.log.push({ev:'contact-'+kind+(kind==='spin'?'-'+inst.spin.hits:''),t:+inst.spin.t.toFixed(3),d:+touch.d.toFixed(2),dmg});
  if(typeof indirectHit==='function')indirectHit(dmg,player.g.position.clone(),99,u.g.position.clone());
  else if(typeof damage==='function')damage(player,dmg,'torso',u);
  const out=player.g.position.clone().sub(u.g.position);out.y=0;out.normalize();
  const tang=new THREE.Vector3(-touch.axis.z,0,touch.axis.x);
  /* victim reaction (2027-01-01 user): every tick flinches through the joints/knees/lean of the
     existing melee hit reaction, not a whole-body slide; only the thrust blows the target away */
  const r=player.hitReact;
  if(r&&window.MeleeMotion?.impactResponse){const resp=window.MeleeMotion.impactResponse({cutType:kind==='thrust'?'thrust':'diagonal',finalStrike:false,space:typeof isSpace==='function'&&isSpace(),style:'axe'});
   Object.assign(r,resp,{stop:kind==='thrust'?.3:.12,elapsed:0,melee:true,cutType:kind==='thrust'?'thrust':'diagonal',cutDirection:tang.clone(),space:typeof isSpace==='function'&&isSpace(),hold:.05,strength:kind==='thrust'?1.3:1});
   if(r.velocity)r.velocity.set(0,0,0)}
  if(typeof sparkPart==='function'){sparkPart(player,'torso');sparkPart(player,'torso')}
  if(typeof sfx==='function'){sfx('saberHit',touch.at);if(kind==='thrust')sfx('blast',touch.at)}
  if(typeof addHitStop==='function')addHitStop(kind==='thrust'?.08:.03);
  player.meleeKnock=out.multiplyScalar(kind==='thrust'?34:1.2).addScaledVector(tang,kind==='thrust'?8:1.5); /* ticks pin, thrust blows away */
  if(typeof time!=='undefined')player.meleeRestUntil=Math.max(player.meleeRestUntil||0,time+(kind==='thrust'?.8:.4))}
 function spinDiscTouch(inst){const lg=inst.weapons?.lance;if(!lg||typeof player==='undefined'||!player||player.dead)return null;
  inst.root.updateMatrixWorld(true);const grip=lg.getWorldPosition(new THREE.Vector3());
  const {shaft,normal}=spinShaftQuat(inst,inst.spin.angle||0);
  const rel=player.g.position.clone().add(new THREE.Vector3(0,6,0)).sub(grip);
  const plane=Math.abs(rel.dot(normal)),radial=Math.sqrt(Math.max(0,rel.lengthSq()-plane*plane));
  /* swept disc: at 20 rev/s the shaft aliasing per frame cannot be sampled; the disc plane
     sweeps the target every revolution, so a tick lands when the target is inside the disc */
  if(plane>3||radial>6.2)return null; /* judge inside the 7.9 disc rim, like the lance judge inside its tip */
  return{at:player.g.position.clone().add(new THREE.Vector3(0,6,0)),axis:shaft,d:radial}}
 function spinTryHit(inst,kind){const sp=inst.spin;if(kind==='spin'&&(sp.struck||sp.hits>=SPIN.hits||sp.t<SPIN.tickAt[sp.hits]))return;if(kind==='thrust'&&(sp.thrustStruck||sp.t<SPIN.windup+SPIN.active+.07))return;
  const touch=kind==='spin'?spinDiscTouch(inst):spinShaftTouch(inst);if(!touch)return;
  const age=typeof quickBoostState!=='undefined'?quickBoostState?.braceAge:null;
  if(meleeEvading(player)||(age!=null&&age<.35)){sp.log.push({ev:'dodged-iframe-'+kind,t:+sp.t.toFixed(3),age:age==null?null:+age.toFixed(3)});if(kind==='spin'){sp.hits++;sp.lastHitT=sp.t;if(sp.hits>=SPIN.hits)sp.struck=true}else sp.thrustStruck=true;return} /* dodge i-frames: main's meleeEvading (#919); a dodged tick is consumed, not deferred */
  if(kind==='spin'){sp.hits++;sp.lastHitT=sp.t;if(sp.hits>=SPIN.hits)sp.struck=true}else sp.thrustStruck=true;spinStrike(inst,touch,kind)}
 function cancelSpin(inst){const sp=inst.spin;if(!sp||sp.phase==='idle')return;sp.phase='idle';sp.speed=0;inst.spinJet=0;
  if(inst.weapons?.lance)inst.weapons.lance.visible=false;
  const fx=inst.spinFx;if(fx){fx.disc.visible=false;fx.tipGlow.visible=false;for(const g of fx.ghosts)g.g.visible=false}
  if((inst.weapon||'rifle')==='lance')setWeapon(inst.unit,'rifle')}
 function updateSpin(inst,dt,now){const sp=inst.spin;if(!sp||sp.phase==='idle')return;sp.t+=dt;
  const total=SPIN.windup+SPIN.active+SPIN.thrust+SPIN.recover;
  if(sp.phase==='windup'&&sp.t>=SPIN.windup){sp.phase='active';sp.log.push({ev:'active',t:+sp.t.toFixed(3)})}
  if(sp.phase==='active'){const p=clamp((sp.t-SPIN.windup)/SPIN.active,0,1);
   const e=p<.05?10*p*p:(0.025+(p-.05)*1.026); /* v3 instant top speed */
   sp.angle=SPIN.turns*Math.PI*2*Math.min(1,e);sp.speed=clamp(p/.05,0,1);
   const half=Math.floor(sp.angle/Math.PI);
   if(half>sp.snd){sp.snd=half;if(typeof sfx==='function')sfx('saberSwing',inst.unit.g.position.clone(),.55+.45*sp.speed);
    sp.log.push({ev:'sfx-swing',t:+sp.t.toFixed(3),half})}
   {const yaw=inst.unit.g.rotation.y,fwd=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
    inst.unit.g.position.addScaledVector(fwd,dt*2.5*Math.sin(Math.PI*p))} /* v5 step-in: whole mass drives in: body drives forward through the spin */
   spinTryHit(inst,'spin');
   if(sp.t>=SPIN.windup+SPIN.active){sp.phase='thrust';sp.log.push({ev:'thrust',t:+sp.t.toFixed(3)});
    if(typeof sfx==='function'){sfx('saberSwing',inst.unit.g.position.clone(),1);sfx('boost',inst.unit.g.position.clone())}}}
  if(sp.phase==='thrust'){const p=clamp((sp.t-SPIN.windup-SPIN.active)/SPIN.thrust,0,1);
   sp.angle=SPIN.turns*Math.PI*2;sp.speed=1-p;
   const yaw=inst.unit.g.rotation.y,fwd=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
   inst.unit.g.position.addScaledVector(fwd,dt*7*Math.sin(Math.PI*Math.min(1,p*1.15)));
   spinTryHit(inst,'thrust');
   if(sp.t>=SPIN.windup+SPIN.active+SPIN.thrust){sp.phase='recover';sp.log.push({ev:'recover',t:+sp.t.toFixed(3)})}}
  if(sp.t>=total){sp.phase='idle';sp.nextAt=now+(inst.rage?4.5:7);sp.angle=0;sp.speed=0;
   if(inst.weapons?.lance)inst.weapons.lance.visible=false;setWeapon(inst.unit,'rifle');
   const fx=inst.spinFx;if(fx){fx.disc.visible=false;fx.tipGlow.visible=false;for(const g of fx.ghosts)g.g.visible=false}
   sp.log.push({ev:'end',t:+sp.t.toFixed(3)})}}
 function spinShaftQuat(inst,angle){const yaw=inst.unit.g.rotation.y;
  let fwd=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));const up=new THREE.Vector3(0,1,0);
  /* v4 thrust aims at the target chest (the grip sits off-axis; a purely forward shaft passed beside
     the target and the thrust whiffed after the spin had already connected) */
  if((inst.spin.phase==='thrust'||inst.spin.phase==='recover')&&typeof player!=='undefined'&&player&&!player.dead){
   const to=player.g.position.clone().add(new THREE.Vector3(0,6,0)).sub(inst.unit.g.position.clone().add(new THREE.Vector3(0,7,0)));
   if(to.lengthSq()>.01)fwd=fwd.multiplyScalar(.3).addScaledVector(to.normalize(),.7).normalize()}
  const shaft=up.clone().multiplyScalar(Math.cos(angle)).addScaledVector(fwd,Math.sin(angle)).normalize();
  const normal=new THREE.Vector3().crossVectors(up,fwd).normalize();
  const z=new THREE.Vector3().crossVectors(shaft,normal).normalize();
  return{shaft,normal,q:new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(shaft,normal,z))}}
 function applySpinPose(inst,dt){const sp=inst.spin;if(!sp||sp.phase==='idle'){inst.spinK=approach(inst.spinK||0,0,9,dt)}else inst.spinK=approach(inst.spinK||0,1,9,dt);
  const k=inst.spinK,P=inst.poseBones,T=inst.pose?.guardTarget;if(k<=.001||!T){if(inst.spinJet){inst.spinJet=0;inst.carrier.rotation.set(0,Math.PI,0);inst.carrier.position.x=0;inst.carrier.position.z=0}return}
  /* v6 one-hand spin (2027-01-01 user: a wrist spin cannot be two-handed; the left hand lets go
     during the windup, stays off as counterbalance through spin+thrust, re-grips late in recover) */
  const leftRelease=sp.phase==='windup'?smooth(clamp(sp.t/SPIN.windup,0,1)):sp.phase==='recover'?clamp(1-((sp.t-SPIN.windup-SPIN.active-SPIN.thrust)/SPIN.recover-.6)/.4,0,1):1;
  inst.spinLeftRelease=leftRelease;
  for(const [n,arm] of [['Left',P.armL],['Right',P.armR]]){if(!arm?.a||!arm.f)continue;const w=n==='Left'?k*(1-leftRelease):k;arm.a.quaternion.slerp(T[n+'Arm'],w);arm.f.quaternion.slerp(T[n+'ForeArm'],w)}

  /* --- v4 whole-body sync (2027-01-01 user: weapon-only motion looks wrong; the whole body must move
     with it). Choreography: windup coils away + sinks + weight back; active unwinds through the spin
     with two big torque beats (hips/spine/shoulders/binders), weight shifting side to side, knees
     pumping, head counter-turning to keep the target; thrust lunges the whole frame forward; recover
     settles. Carrier yaw/pitch/roll + lateral shift are absolute sets (reset as spinK fades). --- */
  {const ph=sp.phase,t=sp.t;
   const wp=ph==='windup'?smooth(clamp(t/SPIN.windup,0,1)):0;
   const ap=ph==='active'?clamp((t-SPIN.windup)/SPIN.active,0,1):0;
   const tp=ph==='thrust'?clamp((t-SPIN.windup-SPIN.active)/SPIN.thrust,0,1):0;
   const rp=ph==='recover'?clamp((t-SPIN.windup-SPIN.active-SPIN.thrust)/SPIN.recover,0,1):0;
   const beat=ph==='active'?Math.sin(ap*Math.PI*4):0; /* two torque beats across the 0.60 s spin */
   const unwind=ph==='active'?smooth(clamp(ap/.22,0,1)):ph==='thrust'||ph==='recover'?1:0;
   const settle=ph==='recover'?1-rp:1;
   const twist=(-.48*wp+.40*unwind+.18*beat*(1-ap*.5)) /* v5: -33deg coil -> +26deg unwind, readable */*(ph==='thrust'?1-.75*tp:ph==='recover'?settle:1)*k;
   const lean=(.05*wp-.07*unwind-.13*(ph==='thrust'?Math.sin(Math.PI*Math.min(1,tp*1.2)):0)+.05*beat)*k*(ph==='recover'?settle:1);
   const roll=(.06*wp-.08*unwind+.07*beat)*k*(ph==='recover'?settle:1);
   inst.carrier.rotation.set(lean,Math.PI+twist*.35,roll); /* carrier pivot is at ground: big yaw here swings hips/feet metres */
   inst.carrier.position.x=(.25*wp-.3*unwind+.2*beat*(1-ap*.4)) /* v5 legs: carrier shift kept small so planted feet do not slide; twist carries the sync */*k*(ph==='recover'?settle:1);
   inst.carrier.position.z=(.4*wp-.45*unwind-.7*(ph==='thrust'?Math.sin(Math.PI*Math.min(1,tp*1.15)):0))*k*(ph==='recover'?settle:1);
   inst.carrier.position.y=(ph==='active'?.55*Math.sin(Math.PI*ap):0)*k; /* boost step-in: feet leave ground while jets drive, planted in windup/thrust */
   if(P.hips&&inst.pose)P.hips.position.y-= (.35*wp+.15*Math.abs(beat)) /* axe stance already drops hips 2.1; extra sink only */*k*(ph==='recover'?settle:1);
   if(P.spine1){P.spine1.rotateY(twist*.95);P.spine1.rotateX(-lean*1.4)}
   if(P.spine2){P.spine2.rotateY(twist*1.25);P.spine2.rotateX(-lean*1.8)}
   if(P.head){P.head.rotateY(-twist*.85);P.head.rotateX(lean*.5)}
   if(P.binderL){P.binderL.rotateZ(-.38*wp-.30*Math.abs(beat)-.26*unwind);P.binderL.rotateX(.24*wp+.14*unwind)}
   if(P.binderR){P.binderR.rotateZ(.38*wp+.30*Math.abs(beat)+.26*unwind);P.binderR.rotateX(.24*wp+.14*unwind)}
   if(P.armL?.a){P.armL.a.rotateX((-1.15*wp+1.55*unwind+.95*beat)*k);P.armL.a.rotateZ((.55*wp-.65*unwind-.4*beat)*k)} /* v5 counter arm opens wide */
   if(P.armL?.f)P.armL.f.rotateX((.70*wp-.65*unwind)*k);
   if(P.armR?.s)P.armR.s.rotateY(twist*1.0);
   if(P.armL?.s)P.armL.s.rotateY(twist*1.0);
   /* knees/weight: deeper crouch in windup, pumping through beats, split lunge on thrust */
   /* legs: axe-stance swingPose (planted lunge) only; blending crouchPose over it folded the legs (2027-01-01 user: feet looked wrong) */
   if(ph==='thrust'&&inst.swingPose)blendLegs(P,inst.swingPose,.9*Math.sin(Math.PI*Math.min(1,tp*1.1))*k);
   /* legs stay planted: no alternating thigh swing during the spin */
   levelFeet(inst,.6*k); /* soles flat */
   inst.spinJet=ph==='windup'?1.4*wp:ph==='active'?4.2+2.2*Math.abs(beat):ph==='thrust'?7.0:ph==='recover'?1.6*settle:0; /* v5 jets readable */
   inst.spinBody={twist:+twist.toFixed(3),lean:+lean.toFixed(3),roll:+roll.toFixed(3),beat:+beat.toFixed(3),jet:inst.spinJet,leftRelease:+(inst.spinLeftRelease||0).toFixed(3),rifleVisible:!!inst.weapons?.rifle?.visible};
  }
  inst.msVisual.updateMatrixWorld(true);const rootQ=inst.msVisual.getWorldQuaternion(new THREE.Quaternion());
  for(const [n,arm] of [['Left',P.armL],['Right',P.armR]]){const hand=arm?.h;if(!hand||!T.handQ)continue;const w=n==='Left'?k*(1-leftRelease):k;
   const want=rootQ.clone().multiply(T.handQ[n]),local=hand.parent.getWorldQuaternion(_q2).invert().multiply(want);hand.quaternion.slerp(local,w)}
  inst.msVisual.updateMatrixWorld(true);
  const lg=inst.weapons?.lance;if(!lg||sp.phase==='idle')return;{const lv=lg.children[0];if(lv)lv.visible=true; /* v6: shaft stays drawn in its rotation plane (ghosts/disc trail it) */if(lv&&!lv.userData.spinBase){lv.userData.spinBase=lv.scale.x}if(lv){const b=lv.userData.spinBase;lv.scale.set(b,b*.62,b*.62)}}
  let angle=sp.angle||0;
  if(sp.phase==='windup')angle=-.5*(sp.t/SPIN.windup); /* small counter-wind before the spin */
  if(sp.phase==='thrust'){const p=clamp((sp.t-SPIN.windup-SPIN.active)/SPIN.thrust,0,1);
   const q=clamp(p*2.4,0,1);angle=SPIN.turns*Math.PI*2+(Math.PI/2)*(q*q*(3-2*q))} /* v4 shaft points forward by mid-thrust, before the lunge passes the target */
  if(sp.phase==='recover')angle=SPIN.turns*Math.PI*2+Math.PI/2;
  const {shaft,normal,q}=spinShaftQuat(inst,angle);
  const parentQ=lg.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  lg.quaternion.copy(parentQ.clone().multiply(q));lg.updateMatrixWorld(true);
  const fx=spinFx(inst);if(!fx)return;
  const grip=lg.getWorldPosition(new THREE.Vector3());
  const speed=sp.phase==='active'?(sp.speed||0):sp.phase==='thrust'?.65:sp.phase==='windup'?.25*(sp.t/SPIN.windup):0; /* arc visible through coil and thrust sweep */
  /* light disc in the shaft plane, centred on the grip, streak rings counter-rotating */
  fx.disc.visible=speed>.02;
  if(fx.disc.visible){const rootInv=inst.root.getWorldQuaternion(new THREE.Quaternion()).invert();
   fx.disc.position.copy(inst.root.worldToLocal(grip.clone()));
   const up=new THREE.Vector3(0,1,0),fwd=new THREE.Vector3().crossVectors(normal,up).normalize();
   const basis=new THREE.Matrix4().makeBasis(fwd,up,normal.clone().negate());
   fx.disc.quaternion.copy(rootInv.multiply(new THREE.Quaternion().setFromRotationMatrix(basis)));
   fx.ring.material.opacity=.16*speed;fx.ring2.material.opacity=.22*speed;fx.inner.material.opacity=.02*speed;
   fx.streaks.forEach((st,i)=>{st.material.opacity=(.26-i*.06)*speed;st.rotation.z=angle-i*.55}); /* arcs sweep with the shaft, trailing behind the tip */
   const pulse=1+.03*Math.sin(angle*2);fx.disc.scale.setScalar(pulse)}
  /* afterimage ghosts trailing the shaft */
  fx.ghosts.forEach((gh,i)=>{const on=sp.phase==='active'&&speed>.15;gh.g.visible=on;if(!on)return;
   const ga=angle-(i+1)*.39,gq=spinShaftQuat(inst,ga).q;
   gh.g.position.copy(lg.position);gh.g.quaternion.copy(parentQ.clone().multiply(gq));
   gh.mat.opacity=.085*speed*(1-i/16.5);gh.g.updateMatrixWorld(true)});
  /* tip glow riding the spearhead */
  fx.tipGlow.visible=speed>.02;
  if(fx.tipGlow.visible){fx.tipGlow.position.copy(inst.root.worldToLocal(grip.clone().addScaledVector(shaft,SPIN.tip)));
   fx.tipGlow.material.opacity=.20*speed;fx.tipGlow.scale.setScalar(1.8+1.1*speed)}}
 function updateSpecialTriggers(inst,now){const u=inst.unit;
  if(inst.beam.phase!=='idle'||inst.axe.phase!=='idle'||inst.spin.phase!=='idle'||u.dead||inst.retreat||inst.form!=='ms')return;
  // Second phase (2026-11-22): below 65% the ace stops holding back. Beam, axe and flight passes come round sooner,
  // the binder glows hot and the pilot calls it on the radio once.
  if(!inst.rage&&inst.beam.armed&&u.hp<u.max*.65&&!u.dead){inst.rage=true;try{setGlow(inst,1)}catch(_){}
   try{(globalThis.radio||(()=>{}))('ACE / TRANSFORMER','……面白い。ここからは本気で行くぞ。');globalThis.shake!==undefined&&(globalThis.shake=Math.max(globalThis.shake,.4))}catch(_){}}
  if(!(inst.beam.armed||u.hp<u.max)||u.dormant||inst.travel?.airborne||inst.travel?.dash>0||inst.travel?.land>0||meleeStunned(u)||staggered(u))return;
  if(typeof player==='undefined'||!player||player.dead)return;
  const d=u.g.position.distanceTo(player.g.position);
  if(d<SPIN.startD&&now>inst.spin.nextAt&&inst.weapons?.lance)startSpin(inst);
  else if(d<AXE_START_D&&now>inst.axe.nextAt&&!inst.weapons?.lance)startAxe(inst);
  else if(d<BEAM.range&&now>inst.beam.nextAt&&(inst.weapon||'rifle')!=='axe')startBeam(inst,now)}
 // The beam pose, applied after the mixer: hips drop, arms go to the waist fists, only the binders track the
 // target so their tips point at the enemy. The rifle is stowed while the pose holds (the fists must be empty).
 // Swing stance (2026-12-05 user: "doesn't it spread its legs and lower its hips when it swings?"). The standard machines plant a split stance
 // and drop the hips for every melee swing (legion-rig.js: drop .8 x plant, front foot +1, rear foot -3); the Grimoire swung from its idle
 // legs (foot gap 1.9 and hips down .4 of 7.9 the whole combo). The wide, deep legs of the binder-beam stance (crouchPose, hips -1.9) are reused,
 // eased in over ~.15 s as the swing starts and out as it ends, so the feet stay on the ground that stance was built for.
 const SWING_STANCE=1,SWING_STANCE_RATE=9,SWING_DROP=2.1;
 /* slerp the six leg bones of poseBones P toward the leg pose C ({legLu,legLl,legLf,legRu,legRl,legRf}) by k */
 function blendLegs(P,C,k){if(!P||!C)return;for(const [bone,key] of [[P.legL.u,'legLu'],[P.legL.l,'legLl'],[P.legL.f,'legLf'],[P.legR.u,'legRu'],[P.legR.l,'legRl'],[P.legR.f,'legRf']])if(bone&&C[key])bone.quaternion.slerp(C[key],k)}
 function applyAxeStance(inst,dt){const ax=inst.axe,P=inst.poseBones,C=inst.swingPose||inst.crouchPose;if(!ax||!P||!C||!inst.pose)return;
  let target=0;if((ax.phase==='combo'||inst.spin.phase!=='idle')&&inst.form==='ms'&&!inst.unit.dead&&inst.beam.k<=.001){target=SWING_STANCE;
   if(!ax.visualOnly&&ax.stage>=AXE_STAGES.length-1&&ax.t>AXE_STAGES[ax.stage].dur*.7)target=0}
  inst.swingK=approach(inst.swingK||0,target,SWING_STANCE_RATE,dt);const k=inst.swingK;
  if(k<=.002){if(inst.swingDropped&&P.hips){P.hips.position.y=inst.pose.hipsY;inst.swingDropped=false}inst.swingK=0;return}
  if(P.hips){P.hips.position.y=inst.pose.hipsY-SWING_DROP*k;inst.swingDropped=true}
  blendLegs(P,C,k)}
 function applyBeamPose(inst){const b=inst.beam,k=inst.debugPose?inst.debugPose.k:b.k;const P=inst.poseBones;
  // The hips drop is an absolute set from the bind height, never a decrement: ms_idle is a one-keyframe clip
  // whose only key sits at the clip's end, so the mixer never rewrites Hips.position — a -= sank the whole
  // machine a little more every frame the pose held (muzzles ended up metres underground).
  if(k<=0.001){if(inst.hipsDropped&&P.hips&&inst.pose){P.hips.position.y=inst.pose.hipsY;inst.hipsDropped=false}return}
  if(!inst.pose)return;
  // Firing stance from the Guncannon reference photo (2026-11-10 user): legs wide, hips dropped deep, the
  // machine braces on its legs while the binders shoot — not a standing shot.
  if(P.hips){P.hips.position.y=inst.pose.hipsY-1.9*k;inst.hipsDropped=true}
  const C=inst.crouchPose;if(C){if(P.legL.u&&C.legLu)P.legL.u.quaternion.slerp(C.legLu,k);if(P.legL.l&&C.legLl)P.legL.l.quaternion.slerp(C.legLl,k);if(P.legL.f&&C.legLf)P.legL.f.quaternion.slerp(C.legLf,k);
   if(P.legR.u&&C.legRu)P.legR.u.quaternion.slerp(C.legRu,k);if(P.legR.l&&C.legRl)P.legR.l.quaternion.slerp(C.legRl,k);if(P.legR.f&&C.legRf)P.legR.f.quaternion.slerp(C.legRf,k)}
  for(const [bones,names] of [[P.armL,['LeftArm','LeftForeArm','LeftHand']],[P.armR,['RightArm','RightForeArm','RightHand']]]){
   if(bones.a)bones.a.quaternion.slerp(inst.pose.armTarget[names[0]],k);
   if(bones.f)bones.f.quaternion.slerp(inst.pose.armTarget[names[1]],k);
   if(bones.h)bones.h.quaternion.slerp(inst.pose.armTarget[names[2]],k)}
  // The target needs its own temp: _v is reused as `desired` inside the loop, so aliasing it made the
  // second binder aim from the first binder's direction vector (it pointed backwards in pose checks).
  const target=inst.debugPose?_tv.set(...inst.debugPose.target):b.aim;
  inst.msVisual.updateMatrixWorld(true);
  for(const [bone,side] of [[P.binderL,'L'],[P.binderR,'R']]){const tip=inst.pose.tips?.[side];if(!bone||!tip)continue;
   bone.getWorldPosition(_v2);const desired=_v.copy(target).sub(_v2).normalize();
   bone.getWorldQuaternion(_q);const curDir=tip.dir.clone().applyQuaternion(_q);
   const worldNew=new THREE.Quaternion().setFromUnitVectors(curDir,desired).multiply(_q);
   const local=bone.parent.getWorldQuaternion(_q2).invert().multiply(worldNew);
   bone.quaternion.slerp(local,k)}
  if(inst.weapons?.rifle)inst.weapons.rifle.visible=false}
 // The player's binder guns: while it shoots, only the two binders swing their tips onto the aim point (no braced stance;
 // that one belongs to the enemy's big binder beam). inst.playerAim={k,at} is set by player-transformer.js.
 // Machine guns in the backs of the hands: both arms reach out toward the aim point while they fire (2026-12-02 user: the
 // arms did not extend). Each arm is turned so its hand points at the aim, then the forearm straightens the same way.
 function applyPlayerArmAim(inst,dt){const a=inst.playerAim;if(!a)return;
  /* only toward the front half: a target past the side would wind the arms round behind the back (2026-12-06, the arm audit). Past about 70 deg the aim fades, behind it is gone. */
  const g=inst.unit.g;g.updateWorldMatrix(true,false);const rel=g.worldToLocal(_v.copy(a.at)),off=Math.abs(Math.atan2(rel.x,-rel.z)),front=1-smooth((off-1.2)/.6);
  a.aw=approach(a.aw||0,(a.armK||0)*front,14,dt);const k=a.aw,P=inst.poseBones;if(k<=.001||inst.beam.k>.001)return;
  for(const arm of [P.armL,P.armR]){if(!arm?.a||!arm.f||!arm.h)continue;
   for(const bone of [arm.a,arm.f]){inst.msVisual.updateMatrixWorld(true);bone.getWorldPosition(_v2);arm.h.getWorldPosition(_tv);
    const cur=_tv.sub(_v2).normalize(),want=_v.copy(a.at).sub(_v2).normalize();bone.getWorldQuaternion(_q);
    const local=bone.parent.getWorldQuaternion(_q2).invert().multiply(new THREE.Quaternion().setFromUnitVectors(cur,want).multiply(_q));bone.quaternion.slerp(local,k)}}
  // The guns sit on the backs of the hands, so the fists point at the aim with the palms DOWN (2026-12-05 user: "palms down
  // for the machine gun?"). The hand bone's +Y runs to the fingertips and its X is the palm's normal (measured on the v2 mesh).
  inst.msVisual.updateMatrixWorld(true);
  for(const [n,arm] of [['Left',P.armL],['Right',P.armR]]){const h=arm?.h;if(!h)continue;h.getWorldPosition(_v2);
   const f=_v.copy(a.at).sub(_v2).normalize(),down=_tv.set(0,-1,0),nrm=down.addScaledVector(f,-down.dot(f));if(nrm.lengthSq()<1e-4)continue;nrm.normalize();
   const pl=n==="Left"?-1:1,X=nrm.clone(),Y=f.clone(),Z=X.clone().cross(Y);
   const Mw=new THREE.Matrix4().makeBasis(X,Y,Z),lx=new THREE.Vector3(pl,0,0),ly=new THREE.Vector3(0,1,0),lz=lx.clone().cross(ly),Ml=new THREE.Matrix4().makeBasis(lx,ly,lz);
   const R=new THREE.Quaternion().setFromRotationMatrix(Mw.multiply(Ml.transpose()));
   const local=h.parent.getWorldQuaternion(_q2).invert().multiply(R);h.quaternion.slerp(local,k)}
  inst.msVisual.updateMatrixWorld(true)}
  // Lance guard (2026-12-03 user: "hold it sideways"). The beam lance lies across the chest, held in both fists, head toward the
 // machine's left. The arms go to the solved guard pose, the right hand is turned so the lance (mounted on it like the ace's axe)
 // lies level in the machine's frame. inst.guardK is also what the damage reduction reads (player-transformer.js).
 function applyPlayerGuard(inst,dt){inst.guardK=approach(inst.guardK||0,inst.playerGuard&&inst.form==='ms'?1:0,9,dt);const k=inst.guardK,P=inst.poseBones,T=inst.pose?.guardTarget;
  if(k<=.001||!T||inst.beam.k>.001)return;
  for(const [n,arm] of [['Left',P.armL],['Right',P.armR]]){if(!arm?.a||!arm.f)continue;arm.a.quaternion.slerp(T[n+'Arm'],k);arm.f.quaternion.slerp(T[n+'ForeArm'],k)}
  inst.msVisual.updateMatrixWorld(true);const rootQ=inst.msVisual.getWorldQuaternion(new THREE.Quaternion());
  for(const [n,arm] of [['Left',P.armL],['Right',P.armR]]){const hand=arm?.h;if(!hand||!T.handQ)continue;
   const want=rootQ.clone().multiply(T.handQ[n]),local=hand.parent.getWorldQuaternion(_q2).invert().multiply(want);hand.quaternion.slerp(local,k)}
  inst.msVisual.updateMatrixWorld(true)}
 const BINDER_AIM_MAX=.45,BINDER_AIM_RATE=3; // 26 degrees from the hanging pose at most; the lean eases in over about a third of a second
 function applyPlayerBinderAim(inst,dt){const a=inst.playerAim;if(!a)return;applyPlayerArmAim(inst,dt);a.w=approach(a.w||0,a.k,BINDER_AIM_RATE,dt);const k=a.w,P=inst.poseBones;if(k<=.001||!inst.pose||inst.beam.k>.001)return;
  inst.msVisual.updateMatrixWorld(true);const idleQ=inst.msVisual.getWorldQuaternion(new THREE.Quaternion()),idle=idleBinderDirs();
  for(const [bone,side] of [[P.binderL,'L'],[P.binderR,'R']]){const tip=inst.pose.tips?.[side];if(!bone||!tip)continue;
   bone.getWorldPosition(_v2);const desired=_v.copy(a.at).sub(_v2).normalize();
   // (2026-12-07 user: the binders chase the lock-on target far too much) the 14 m wings lean toward the target only a little way from where they hang, and slowly
   {const rest=idle[side].clone().applyQuaternion(idleQ),ang=Math.acos(clamp(rest.dot(desired),-1,1));if(ang>BINDER_AIM_MAX){const turn=new THREE.Quaternion().setFromUnitVectors(rest,desired);turn.slerp(new THREE.Quaternion(),1-BINDER_AIM_MAX/ang);desired.copy(rest).applyQuaternion(turn)}}
   bone.getWorldQuaternion(_q);const curDir=tip.dir.clone().applyQuaternion(_q);
   const local=bone.parent.getWorldQuaternion(_q2).invert().multiply(new THREE.Quaternion().setFromUnitVectors(curDir,desired).multiply(_q));bone.quaternion.slerp(local,k)}
  inst.msVisual.updateMatrixWorld(true)}
 // Procedural combat pose, the regular machines' recipe (2026-11-10 user: match the existing machines'
 // combat actions; the binder beam above is the exception and keeps its own pose): while firing, the arms
 // blend back to the bind hold, the chest and head track the player (yaw ±0.6 rad, chest 35%), elevation
 // pitches the chest, and each shot's recoil kicks chest and gun arm with the regular rig's amounts. A hit
 // is a brief backward flinch. The beam pose and the axe combo own the body while they run, so this skips.
 // Give each lance beat its own torso action while preserving the lower-body tracks.
 function applyLanceKneeFlexion(inst){
  for(const {bone,bind,inverse,axis} of inst.lanceKnees){
   const rotation=inverse.clone().multiply(bone.quaternion);
   const flexion=rotation.x*axis.x+rotation.y*axis.y+rotation.z*axis.z;
   rotation.set(axis.x*flexion,axis.y*flexion,axis.z*flexion,rotation.w).normalize();
   bone.quaternion.copy(bind).multiply(rotation);
  }
 }
 // Solve the grip with an outward elbow, then send the blade across the target's torso height.
 // Both the rendered pose and the swept-contact samples use this same solve.
 function applyLanceOpeningSweep(inst,phase){
  const arm=inst.poseBones.armR,lance=inst.lance;
  if(!lance||!arm?.a||!arm.f||!arm.h)return;
  const weight=smooth(phase/.43)*(1-smooth((phase-.77)/.23));
  if(weight<=0)return;
  const sweep=smooth((phase-.48)/.31),root=inst.unit.g;
  const right=new THREE.Vector3(Math.cos(root.rotation.y),0,-Math.sin(root.rotation.y));
  const forward=new THREE.Vector3(-Math.sin(root.rotation.y),0,-Math.cos(root.rotation.y));
  const shoulder=arm.a.getWorldPosition(new THREE.Vector3());
  const elbow=arm.f.getWorldPosition(new THREE.Vector3());
  const wrist=arm.h.getWorldPosition(new THREE.Vector3());
  const grip=root.position.clone().addScaledVector(right,1.85-1.1*sweep).addScaledVector(forward,1.7+.9*sweep);
  grip.y+=6.2;
  const aim=grip.lerp(wrist,1-weight).sub(shoulder);
  const upper=shoulder.distanceTo(elbow),lower=elbow.distanceTo(wrist),reach=aim.length();
  if(Math.min(upper,lower,reach)<.01)return;
  const distance=clamp(reach,Math.abs(upper-lower)+.005,upper+lower-.005);
  const axis=aim.multiplyScalar(1/reach),along=(upper*upper-lower*lower+distance*distance)/(2*distance);
  const pole=right.clone().add(new THREE.Vector3(0,-.65,0));
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const bend=shoulder.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
  const goal=shoulder.clone().addScaledVector(axis,distance);
  const aimBone=(bone,child,destination)=>{
   const pivot=bone.getWorldPosition(new THREE.Vector3());
   const from=child.getWorldPosition(new THREE.Vector3()).sub(pivot).normalize();
   const to=destination.clone().sub(pivot).normalize();
   const turn=new THREE.Quaternion().setFromUnitVectors(from,to);
   const world=bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(turn);
   bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
  };
  aimBone(arm.a,arm.f,bend);
  aimBone(arm.f,arm.h,goal);
  const yaw=1.05-2.5*sweep;
  const heading=forward.multiplyScalar(Math.cos(yaw)).addScaledVector(right,Math.sin(yaw));
  const bladeAxis=new THREE.Vector3(1,0,0).applyQuaternion(lance.getWorldQuaternion(new THREE.Quaternion()));
  const turn=new THREE.Quaternion().setFromUnitVectors(bladeAxis,heading);
  turn.slerp(new THREE.Quaternion(),1-weight);
  const wristWorld=arm.h.getWorldQuaternion(new THREE.Quaternion()).premultiply(turn);
  arm.h.quaternion.copy(arm.h.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wristWorld));
 }
 function applyPlayerLancePose(inst,elapsed=inst.unit.melee?.elapsed){
  const attack=inst.unit.melee,spine=inst.poseBones?.spine2;
  if(!inst.axe.visualOnly||!attack||!spine)return;
  const strikes=Math.max(1,attack.combo?.strikes||1);
  const progress=clamp(elapsed/attack.duration,0,1)*strikes;
  const strike=Math.min(strikes-1,Math.floor(progress));
  const phase=progress-strike;
  const windup=smooth(phase/.22)*(1-smooth((phase-.22)/.24));
  const followThrough=smooth((phase-.27)/.23)*(1-smooth((phase-.62)/.38));
  if(strike===0){
   spine.rotateY(.20*windup-.25*followThrough);
   spine.rotateX(.05*windup-.13*followThrough);
   applyLanceOpeningSweep(inst,phase);
  }else{
   spine.rotateY(-.11*windup+.08*followThrough);
   spine.rotateX(.11*windup-.22*followThrough);
  }
 }
 // Gait shaping (2026-12-06 user: "the dash legs look like a footballer dribbling", and "it only slides upright" leaving the trailer): the borrowed run clip lifts the heel of the swing
 // leg 4-6 m (a kick) under an upright body. The active walk / run clip eases the swing knee 40% toward straight (a lower, longer stride); this must not depend on whether a run clip played earlier.
 const GAIT_KNEE=.4,GAIT_LEAN=.1;
 const WALK_STRIDE_SPEED=9.5; /* ground speed the borrowed walk clip covers at rate 1 (measured by tools/check/transformer_foot_slip.py: the stance foot stays planted from 25% to 100% stick) */
 const RUN_STRIDE_SPEED=32; /* the same for the borrowed run clip (measured on the trailer's ramp run, 14-17 m/s: stance foot / body speed +0.03; the old speed/18 slid it back at 0.29 of the body speed) */
 function gaitRate(name,speed){return name==='run'?clamp(speed/RUN_STRIDE_SPEED,.45,1.5):clamp(speed/WALK_STRIDE_SPEED,.35,1.5)}
 function runLean(speed){return clamp((speed-5)/11,0,1)*GAIT_LEAN}
 function activeGaitWeight(action){return action?.isRunning?.()?action.getEffectiveWeight?.()||0:0}
 function softenGait(inst){const A=inst.actions,P=inst.poseBones,R=inst.legRest;if(!A||!P||!R||inst.form!=='ms'||inst.debugPose)return;
  const w=Math.min(1,activeGaitWeight(A.run)+activeGaitWeight(A.walk));if(w<=.01)return;
  if(P.legL?.l&&R.L)P.legL.l.quaternion.slerp(R.L,GAIT_KNEE*w);if(P.legR?.l&&R.R)P.legR.l.quaternion.slerp(R.R,GAIT_KNEE*w);spreadStance(inst,A);levelFeet(inst,FOOT_LEVEL*w)}
 // Feet stay flat (2026-12-12 foot-slip sweep): the borrowed clip pitches the foot ~60 degrees toe-down on this 3 m long foot, so its toe tip dipped under the ground and the lift-only fitGroundSole
 // raised the whole body 1.5 m on every step (a hop, both feet in the air a third of the time). Each foot keeps FOOT_LEVEL of its standing attitude (relative to the body) instead of the clip's.
 const FOOT_LEVEL=1,_fq=new THREE.Quaternion(),_fp=new THREE.Quaternion();
 function levelFeet(inst,w){const P=inst.poseBones,R=inst.footRest;if(!P||!R||w<=.001)return;inst.root.updateWorldMatrix(true,false);const rq=inst.root.getWorldQuaternion(_fq);
  for(const [leg,rel] of [[P.legL,R.L],[P.legR,R.R]]){const f=leg?.f;if(!f||!rel)continue;f.parent.updateWorldMatrix(true,false);f.getWorldQuaternion(_wq);_rq.copy(rq).multiply(rel);_wq.slerp(_rq,Math.min(1,w));f.parent.getWorldQuaternion(_fp).invert();f.quaternion.copy(_fp.multiply(_wq));f.updateMatrixWorld(true)}}
 // Foot spacing (2026-12-10 user: "from behind the footwork looks unnatural"): the borrowed walk / run clip puts both feet on nearly one line (a quarter of the hip width
 // apart, touching at the passing step). Each thigh is turned outward about the facing axis and the shin turned back by the same angle, so the foot keeps its upright
 // attitude and lands under the hip line, as on the other machines (about 0.8 hip widths apart walking, 1.2 running).
 const SPREAD=.22,_ax=new THREE.Vector3(),_hp=new THREE.Vector3(),_wq=new THREE.Quaternion(),_rq=new THREE.Quaternion();
 function turnAbout(bone,axis,ang){bone.parent.updateWorldMatrix(true,false);bone.getWorldQuaternion(_wq);_rq.setFromAxisAngle(axis,ang);_wq.premultiply(_rq);bone.parent.getWorldQuaternion(_rq).invert();bone.quaternion.copy(_rq.multiply(_wq));bone.updateMatrixWorld(true)}
 function spreadStance(inst,A){const P=inst.poseBones,vis=inst.msVisual;if(!vis||!P.legL?.u||!P.legR?.u)return;
  const w=Math.min(1,activeGaitWeight(A.run)+activeGaitWeight(A.walk));if(w<=.01)return;
  vis.updateMatrixWorld(true);_ax.set(0,0,1).applyQuaternion(vis.getWorldQuaternion(new THREE.Quaternion()));
  for(const leg of [P.legL,P.legR]){leg.u.getWorldPosition(_hp);const side=vis.worldToLocal(_hp).x>=0?1:-1,ang=side*SPREAD*w;turnAbout(leg.u,_ax,ang);if(leg.l)turnAbout(leg.l,_ax,-ang)}}
 // Walking arm swing (2026-12-06 user: arms swing forward and back about the shoulder when walking, not wobble sideways): each upper arm
 // pitches about the shoulder's side axis, opposite to the leg on its own side (left arm forward = right leg forward), the elbow
 // bends a little as the arm comes forward. Amount follows the walk / run weights of the mixer, so it fades with the gait.
 const SWING_GAIN=.75,SWING_MAX=.5,_sa=new THREE.Vector3(),_sb=new THREE.Vector3(),_sq=new THREE.Quaternion(),_sq2=new THREE.Quaternion(),_sx=new THREE.Vector3();
 function thighAngle(g,leg){if(!leg.u||!leg.l)return 0;leg.u.getWorldPosition(_sa);leg.l.getWorldPosition(_sb);g.worldToLocal(_sa);g.worldToLocal(_sb);
  const vy=_sb.y-_sa.y,vz=_sb.z-_sa.z;return Math.atan2(-vz,-vy)}
 function applyWalkArmSwing(inst,dt){const A=inst.actions,P=inst.poseBones;if(!A||!P||inst.form!=='ms'||inst.debugPose)return;
  const c=inst.motion?.clip;inst.armSwingW=approach(inst.armSwingW||0,c==='walk'||c==='run'?1:0,9,dt);const w=inst.armSwingW;if(w<=.01)return;
  const g=inst.unit.g;g.updateWorldMatrix(true,false);inst.msVisual.updateMatrixWorld(true);
  const aL=thighAngle(g,P.legL),aR=thighAngle(g,P.legR);
  g.getWorldQuaternion(_sq);_sx.set(1,0,0).applyQuaternion(_sq);
  for(const [arm,leg] of [[P.armL,aR],[P.armR,aL]]){if(!arm?.a)continue;
   const th=clamp(leg*SWING_GAIN,-SWING_MAX,SWING_MAX)*w;
   for(const [bone,ang] of [[arm.a,th],[arm.f,w*(.12+.45*Math.max(0,th/SWING_MAX)*.5)]]){if(!bone)continue;
    bone.parent.updateWorldMatrix(true,false);const q0=bone.getWorldQuaternion(_sq2);
    const turned=new THREE.Quaternion().setFromAxisAngle(_sx,ang).multiply(q0);
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(turned));bone.updateMatrixWorld(true)}}}
 function applyCombatPose(inst,dt,now){const m=inst.motion,P=inst.poseBones;if(!m||!P||!P.spine2)return;
  if(inst.beam.phase!=='idle'||inst.axe.phase==='combo'||inst.debugPose){m.aimK=0;if(inst.flinchDropped&&P.hips&&inst.pose){P.hips.position.y=inst.pose.hipsY;inst.flinchDropped=false}return}
  const firing=now<m.fireUntil;
  m.aimK=clamp((m.aimK||0)+(firing?dt*6:-dt*3.5),0,1);
  const fl=now<(m.flinchUntil||0)?1-(m.flinchUntil-now)/.45:0,k=m.aimK;
  if(fl<=0&&inst.flinchDropped&&P.hips&&inst.pose){P.hips.position.y=inst.pose.hipsY;inst.flinchDropped=false}
  if(k<=0.001&&fl<=0)return;
  if(k>0&&inst.holdPose)for(const [bones,names] of [[P.armL,['LeftShoulder','LeftArm','LeftForeArm','LeftHand']],[P.armR,['RightShoulder','RightArm','RightForeArm','RightHand']]]){
   if(bones.s&&inst.holdPose[names[0]])bones.s.quaternion.slerp(inst.holdPose[names[0]],k);
   if(bones.a&&inst.holdPose[names[1]])bones.a.quaternion.slerp(inst.holdPose[names[1]],k);
   if(bones.f&&inst.holdPose[names[2]])bones.f.quaternion.slerp(inst.holdPose[names[2]],k);
   if(bones.h&&inst.holdPose[names[3]])bones.h.quaternion.slerp(inst.holdPose[names[3]],k)}
  /* the enemy ace tracks the player's torso; the player's own Grimoire tracks its aim point (it used to track its own torso: a point inside itself, so the twist flipped side every frame) */
  if(k>0){const t=inst.unit.playerTransformer?(inst.playerAim?.at?_v.copy(inst.playerAim.at):null):playerTorso(_v);if(t){const local=inst.unit.g.worldToLocal(t.clone()),
    rawYaw=Math.atan2(local.x,-local.z),
    /* a target behind the machine: atan2 jumps between +pi and -pi, and the clamped chest twist flipped from one side to the other every frame
       (the arms that aim from the chest flashed with it; bone_action_audit fire, 2026-12-06). The twist fades out past the side, to nothing behind. */
    yaw=clamp(rawYaw,-.6,.6)*(1-smooth((Math.abs(rawYaw)-1.5)/.8)),
    pitch=clamp(Math.atan2(local.y-7,Math.hypot(local.x,local.z)),-.3,.35);
   P.spine2.rotateY(-yaw*.35*k);if(P.head)P.head.rotateY(-yaw*.6*k);P.spine2.rotateX(-pitch*.55*k);
   const rec=clamp(inst.unit.g.userData.fireRecoil||0,0,1)*k;
   if(rec>0){P.spine2.rotateX(-.1*rec);if(P.armR.a)P.armR.a.rotateX(-.1*rec);if(P.armR.f)P.armR.f.rotateX(-.24*rec)}}}
  if(fl>0){const d=Math.sin(Math.PI*fl);P.spine2.rotateX(.26*d);if(P.head)P.head.rotateX(.18*d);
   // Knees buckle under the hunch: legs slerp to the stagger pose and the hips drop from the height
   // snapshotted on the flinch's first frame (an absolute set, so the one-key idle cannot accumulate it).
   const C=inst.flinchPose,fk=Math.min(1,d*1.2);
   if(C){if(P.legL.u&&C.legLu)P.legL.u.quaternion.slerp(C.legLu,fk);if(P.legL.l&&C.legLl)P.legL.l.quaternion.slerp(C.legLl,fk);if(P.legL.f&&C.legLf)P.legL.f.quaternion.slerp(C.legLf,fk);
    if(P.legR.u&&C.legRu)P.legR.u.quaternion.slerp(C.legRu,fk);if(P.legR.l&&C.legRl)P.legR.l.quaternion.slerp(C.legRl,fk);if(P.legR.f&&C.legRf)P.legR.f.quaternion.slerp(C.legRf,fk)}
   if(P.hips&&inst.pose){if(!inst.flinchDropped){inst.flinchBaseY=P.hips.position.y;inst.flinchDropped=true}
    P.hips.position.y=(inst.flinchBaseY??inst.pose.hipsY)-1.15*fk}}}
 // Dispose only resources owned by an incomplete build. The cloned GLB meshes share source geometry;
 // their cloned materials and player-owned additions are tracked separately, just like release() below.
 function discardBuild(inst){
  try{inst.mixer?.stopAllAction();if(inst.msVisual)inst.mixer?.uncacheRoot(inst.msVisual)}catch(error){}
  for(const material of inst.ownedMaterials||inst.mats||[])material.dispose();
  for(const resource of inst.playerOwnedResources||[])resource.dispose();inst.playerOwnedResources?.clear();
  inst.root?.removeFromParent();
  if(inst.glowSprite?.material?.map&&!window.Fx?.tex?.flare_01)inst.glowSprite.material.map.dispose();
  inst.glowSprite?.material?.dispose();
 }
 // Replace the unit's visible body with the ace only after its complete visual has built. Until then the old
 // rig and body remain usable; malformed or unavailable model parts must not strand an invisible unit (#57).
 function attach(unit){if(!unit||instances.has(unit))return instances.get(unit)||null;
  if(status!=='ready'){console.warn('TransformerAce.attach before load finished:',status);return null}
  const rig=unit.g.userData.skinnedLegion,visual=unit.g.userData.visual;
  const partNodeDescriptors=unit.parts?Object.fromEntries(['head','left','right'].filter(k=>unit.parts[k]).map(k=>[k,Object.getOwnPropertyDescriptor(unit.parts[k],'nodes')])):null;
  const targetCenterDescriptor=Object.getOwnPropertyDescriptor(unit.g.userData,'targetCenter');
  const inst={unit,form:'ms',phase:0,t:0,glow:0,flameLevel:0,retreat:false,autoRange:0,lastPos:unit.g.position.clone(),speed:0,heading:unit.g.rotation.y,fall:0,phaseSeed:Math.random()*6.28};
  try{buildVisual(inst)}catch(error){
   discardBuild(inst);
   for(const [k,descriptor] of Object.entries(partNodeDescriptors||{})){if(descriptor)Object.defineProperty(unit.parts[k],'nodes',descriptor);else delete unit.parts[k].nodes}
   if(targetCenterDescriptor)Object.defineProperty(unit.g.userData,'targetCenter',targetCenterDescriptor);else delete unit.g.userData.targetCenter;
   console.error('Transformer ace visual build failed',error);return null
  }
  if(rig){try{rig.mixer.stopAllAction()}catch(error){}rig.carrier?.removeFromParent();rig.weapon?.removeFromParent();
   // Equipment holders are not all inside the carrier: attachEquipment also parks weapon/shield/cannon holders
   // directly on unit.g and poses them from updateLegionRig, which no longer runs for this unit. Left in place
   // they would float at the unit origin as a second, wrong weapon (seen in the first rendered check).
   for(const holder of [...Object.values(rig.equipment||{}),...Object.values(rig.missilePairs||{})])holder?.removeFromParent();
   rig.offhandWeapon?.removeFromParent();delete unit.g.userData.skinnedLegion}
  if(visual)visual.visible=false;
  unit.transformerAce=inst;unit.g.userData.transformerAce=inst;instances.set(unit,inst);return inst}
 // A normal enemy unit wearing the ace. Combat (HP / parts / lock-on / defeat) is the game's own; opts:
 // {id, hp, form:'ms'|'ma', altitude, weapon:'rifle'|'axe', autoRange}
 function spawn(x,z,opts={}){if(status!=='ready'){console.warn('TransformerAce.spawn before load finished:',status);return null}
  const u=addUnit(x,z,true,opts.id||'TRANSFORMER-ACE');if(!u)return null;
  // addUnit alone is not a complete enemy: the wave deployment code in index.html is what normally adds the
  // patrol route, waypoint, state and alert flag afterwards (standbyAI reads u.patrol[u.waypoint] every frame).
  // A unit spawned by this runtime gets the same post-processing here, with the deployment formula.
  u.patrol=[new THREE.Vector3(x,0,z),new THREE.Vector3(x+(x>0?-18:18),0,z+22),new THREE.Vector3(x+(x>0?-25:25),0,z-18)];
  u.waypoint=1;u.state='DEFEND';u.alert=false;u.dormant=false;
  const inst=attach(u);if(!inst){return u}
  // Destruction size is measured once here at spawn: queueDestruction must not measure skinned meshes at kill time.
  u.g.updateMatrixWorld(true);const ds=new THREE.Box3().setFromObject(u.g).getSize(new THREE.Vector3());u.g.userData.destroySize=[ds.x,ds.y,ds.z];
  if(opts.hp){u.hp=u.max=opts.hp}
  if(opts.altitude)u.g.position.y=opts.altitude;
  if(opts.weapon)setWeapon(u,opts.weapon);
  if(opts.autoRange)inst.autoRange=opts.autoRange;
  // opts.slow stretches every form change in real time (the clip itself is only 0.6 s, too quick to read in play: 2026-11-10 user, "it never transforms").
  if(opts.slow>1)inst.slow=opts.slow;
  if(opts.form==='ma'){
   // A flight-form spawn parks the skeleton at the flight pose; the reverse clip starts from it.
   inst.clips.ms_idle.stop();for(const b of inst.poseBoneList){const q=inst.pose.flight.q[b.name]||inst.pose.flight.rest.get(b.name);if(q)b.quaternion.copy(q)}
   inst.form='ma';inst.root.position.y=MA_BASE_LIFT-FLIGHT_DROP
  }
  return u}
 // The stage calls this when the ace's fight begins: from then on it uses the binder beam and the axe combo.
 function armBinderBeam(unit){const inst=instances.get(unit);if(!inst)return false;inst.beam.armed=true;inst.combatFlight={nextAt:inst.phase+7,until:0,passes:0};return true}
 function setWeapon(unit,name){const inst=instances.get(unit);if(!inst?.weapons?.rifle)return false;
  const stowed=inst.form==='ma'||inst.form==='to-ma';inst.weapons.rifle.visible=!stowed&&!unit.playerTransformer&&name!=='axe'&&name!=='lance';inst.weapons.axe.visible=!stowed&&!unit.playerTransformer&&name==='axe';if(inst.weapons.lance)inst.weapons.lance.visible=!stowed&&!unit.playerTransformer&&name==='lance';inst.weapon=name;return true}
 // Bake a complete connection clip; the mixer is the sole writer during folding.
 // The transformation as a baked clip from the CURRENT pose to the flight pose (or back to the idle pose): the legs and arms
 // tuck first, the hips pitch the body prone, and the binders swing forward last; backwards, the binders lead. Each bone has its own
 // window of the 0..1 timeline, eased, and its own slerp; there is no mesh swap.
 function connectedTransform(inst,reverse=false){
  if(inst.connection){inst.connection.stop();inst.mixer.uncacheClip(inst.connection.getClip());inst.connection=null}
  const F=inst.pose.flight.q,rest=inst.pose.flight.rest;
  const idleByBone=new Map();for(const track of inst.clips.ms_idle.getClip().tracks){const parsed=THREE.PropertyBinding.parseTrackName(track.name),node=THREE.PropertyBinding.findNode(inst.msVisual,parsed.nodeName);if(node?.isBone&&parsed.propertyName==='quaternion')idleByBone.set(node,track.createInterpolant())}
  const air=reverse&&inst.mobility&&inst.unit.g.position.y>RavenFlight.supportAt(inst.unit.g.position.x,inst.unit.g.position.z,inst.unit.g.position.y+1,worldColliders)+.08,airTargets=new Map([[inst.poseBones.legL.u,inst.airPose.legLu],[inst.poseBones.legL.l,inst.airPose.legLl],[inst.poseBones.legL.f,inst.airPose.legLf],[inst.poseBones.legR.u,inst.airPose.legRu],[inst.poseBones.legR.l,inst.airPose.legRl],[inst.poseBones.legR.f,inst.airPose.legRf]]);inst.returnAir=!!air;
  const WIN={Hips:[.12,.82],BinderL:[.38,1],BinderR:[.38,1],LeftFoot:[0,.6],RightFoot:[0,.6],LeftUpLeg:[.05,.7],RightUpLeg:[.05,.7],LeftLeg:[.05,.7],RightLeg:[.05,.7]},OTHER=[0,.65],sm=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
  const tracks=[],times=Array.from({length:37},(_,i)=>i*TRANSFORM_TIME/36);
  for(const bone of inst.poseBoneList){const qStart=bone.quaternion.clone(),pStart=bone.position.clone(),[w0,w1]=WIN[bone.name]||OTHER,qValues=[],pValues=[];
   let qGoal;if(!reverse)qGoal=(F[bone.name]||rest.get(bone.name)||qStart).clone();
   else{const idle=idleByBone.get(bone);qGoal=air&&airTargets.has(bone)?airTargets.get(bone).clone():idle?new THREE.Quaternion().fromArray(idle.evaluate(0)):(rest.get(bone.name)||qStart).clone()}
   let previous=null;
   for(const t of times){const u=t/TRANSFORM_TIME,k=reverse?1-sm((1-u-w0)/(w1-w0)):sm((u-w0)/(w1-w0)),q=qStart.clone().slerp(qGoal,k);
    if(previous&&previous.dot(q)<0)q.set(-q.x,-q.y,-q.z,-q.w);qValues.push(...q.toArray());pValues.push(...pStart.toArray());previous=q}
   tracks.push(new THREE.QuaternionKeyframeTrack(bone.uuid+'.quaternion',times,qValues),new THREE.VectorKeyframeTrack(bone.uuid+'.position',times,pValues))}
  const clip=new THREE.AnimationClip('connected-transform',TRANSFORM_TIME,tracks),action=inst.mixer.clipAction(clip);action.setLoop(THREE.LoopOnce);action.clampWhenFinished=true;action.timeScale=0;inst.connection=action;return action}
 function startTransform(unit){const inst=instances.get(unit);if(!inst||inst.retreat&&inst.form==='ma')return false;
  if(inst.form==='ms'){inst.binderStart=binderDirs(inst);const connected=connectedTransform(inst);inst.form='to-ma';inst.t=0;inst.clips.ms_idle.stop();
   // Combat motion and the specials stop with the form change; the beam's EnemyBeams shots cancel themselves
   // because their muzzle goes null once the humanoid form is gone.
   if(inst.actions)for(const k of ['walk','run','fire','hit','melee1','melee2','kick']){const a2=inst.actions[k];if(a2)a2.stop()}
   if(inst.motion)inst.motion.clip=null;
   if(inst.beam){inst.beam.phase='idle';inst.beam.k=0}
   if(inst.axe&&inst.axe.phase!=='idle'){inst.axe.phase='idle';inst.carrier.rotation.y=Math.PI;inst.root.position.z=0;setWeapon(unit,'rifle')}
   cancelSpin(inst);inst.carrier.rotation.set(0,Math.PI,0);inst.carrier.position.x=0;inst.carrier.position.z=0
   if(inst.weapons){if(inst.weapons.rifle)inst.weapons.rifle.visible=false;if(inst.weapons.axe)inst.weapons.axe.visible=false;if(inst.weapons.lance)inst.weapons.lance.visible=false} /* stowed for flight: in the prone pose the hand hangs under the belly and the rifle stood out as a rod (2026-12-10) */
   const a=connected;a.stop();a.reset();a.setLoop(THREE.LoopOnce);a.clampWhenFinished=true;a.timeScale=0;a.setEffectiveWeight(1);a.play();return true}
  if(inst.form==='ma'){if(inst.connection){
   // AnimationAction.stop restores its original binding values. Preserve the folded endpoint
   // until the reverse mixer action takes ownership instead of restoring the old aim pose.
   const parked=inst.poseBoneList.map(b=>[b,b.position.clone(),b.quaternion.clone()]);inst.connection.stop();inst.mixer.uncacheClip(inst.connection.getClip());inst.connection=null;
   for(const [b,p,q]of parked){b.position.copy(p);b.quaternion.copy(q)}
  }inst.binderEnd=binderDirs(inst);inst.form='to-ms';inst.t=0;inst.reverseBuilt=false;return true}return false}
 // Retreat is fixed (the stage never lets the player finish this ace): transform to the flight form if needed and
 // climb away; the stage runtime steers the unit itself out of the arena.
 function retreat(unit){const inst=instances.get(unit);if(!inst)return false;inst.retreat=true;
  if(inst.form==='ms')startTransform(unit);return true}
 // 2026-12-01 user: no glow when transforming ("it is not a UFO"). The transform timing still records inst.glow for callers,
 // but nothing lights up: emissive stays off and the glow sprite stays hidden.
 function setGlow(inst,g){inst.glow=g;for(const m of inst.mats)if(m.emissiveIntensity!==undefined)m.emissiveIntensity=0;
  inst.glowSprite.visible=false}
 function setFlames(inst,list,level,bias){list.forEach((f,i)=>{const l=level>.02?Math.max(0,level+(bias?.[i]||0)*level):0;f.visible=l>.02;if(f.visible)f.scale.y=Math.max(.001,l*(0.92+0.14*Math.sin(performance.now()*.09+f.position.x)))})}
 // --- human-form mobility: single owner of position, with the player's flight and burst integrators ------
 function incomingDirection(u){
  if(typeof shots==='undefined')return null;
  for(const shot of shots){if(!shot.owner||shot.owner.enemy||shot.life<=0||!shot.m||!shot.dir)continue;
   const dx=u.g.position.x-shot.m.position.x,dz=u.g.position.z-shot.m.position.z;
   const along=dx*shot.dir.x+dz*shot.dir.z;if(along<0||along>(shot.speed||0)*.45)continue;
   const cross=dx*shot.dir.z-dz*shot.dir.x;
   if(Math.abs(cross)>5||Math.abs(shot.m.position.y+shot.dir.y*along-(u.g.position.y+6))>9)continue;
   const sign=cross>=0?1:-1;return {x:shot.dir.z*sign,z:-shot.dir.x*sign};
  }return null;
 }
 function move(u,dt){const inst=instances.get(u);if(!inst)return false;
  // Arrival, cinematic transform, retreat and death retain their own trajectories.
  if(u.dead||u.dormant||inst.retreat)return true;
  const cycle=inst.combatFlight;
  if(cycle&&inst.form==='ms'&&inst.phase>=cycle.nextAt&&!inst.travel?.airborne&&inst.beam.phase==='idle'&&inst.axe.phase==='idle'&&inst.spin.phase==='idle'&&!meleeStunned(u)&&!staggered(u)&&!meleeLinkOwner(u)){
   cycle.until=0;cycle.passes++;startTransform(u);return true;
  }
  if(cycle&&inst.form==='ma'){
   if(!cycle.until)cycle.until=inst.phase+3.2;
   const prev=u.g.position.clone(),p=player.g.position,desired=Math.atan2(-(p.x-prev.x),-(p.z-prev.z));
   // Bank through a pass instead of snapping toward the target after overshoot.
   const delta=Math.atan2(Math.sin(desired-u.g.rotation.y),Math.cos(desired-u.g.rotation.y));
   u.g.rotation.y+=clamp(delta,-dt*.9,dt*.9);
   const speed=TransformerMobility.flightSpeed;
   u.g.position.x-=Math.sin(u.g.rotation.y)*speed*dt;u.g.position.z-=Math.cos(u.g.rotation.y)*speed*dt;
   const floor=RavenFlight.supportAt(u.g.position.x,u.g.position.z,Infinity,worldColliders);
   u.g.position.y=approach(u.g.position.y,Math.max(32,floor+12),2.5,dt);
   resolveWorldCollision(u.g.position,4.2,prev);const b=arena();
   u.g.position.x=clamp(u.g.position.x,b.x[0]+15,b.x[1]-15);u.g.position.z=clamp(u.g.position.z,b.z[0]+20,b.z[1]-30);
   u.state='FLIGHT PASS';
   if(inst.phase>=cycle.until){cycle.nextAt=inst.phase+(inst.rage?6:10);startTransform(u);if(inst.mobility){inst.mobility.flight.velocity=0;inst.mobility.burn=0}}
   return true;
  }
  if(inst.form!=='ms')return true;
  if(!inst.mobility)inst.mobility=TransformerMobility.create(u.g.position.y);
  const m=inst.mobility,previous=u.g.position.clone(),p=typeof player!=='undefined'?player:null;
  const stunned=meleeStunned(u)||staggered(u)||!!meleeLinkOwner(u),busy=inst.beam.phase!=='idle'||inst.axe.phase!=='idle'||!!u.melee;
  const dx=p?p.g.position.x-previous.x:0,dz=p?p.g.position.z-previous.z:0;
  m.flight.altitude=previous.y;
  const travel=TransformerMobility.step(m,{x:previous.x,z:previous.z,dx,dz,targetHeight:p?.g.position.y||0,
   active:!!(p&&!p.dead&&u.alert&&baseAlert),stunned,busy,threat:incomingDirection(u)},dt,worldColliders);
  inst.travel=travel;
  u.g.position.y=m.flight.altitude;
  u.g.position.x+=travel.direction.x*travel.speed*dt;u.g.position.z+=travel.direction.z*travel.speed*dt;
  resolveWorldCollision(u.g.position,4.2,previous);
  const bounds=arena();u.g.position.x=clamp(u.g.position.x,bounds.x[0]+15,bounds.x[1]-15);u.g.position.z=clamp(u.g.position.z,bounds.z[0]+20,bounds.z[1]-30);
  const moved=Math.hypot(u.g.position.x-previous.x,u.g.position.z-previous.z);
  m.blocked=travel.speed>1&&moved<travel.speed*dt*.2?m.blocked+dt:0;
  if(!stunned&&!busy&&Math.hypot(dx,dz)>1){const desired=Math.atan2(-dx,-dz),delta=Math.atan2(Math.sin(desired-u.g.rotation.y),Math.cos(desired-u.g.rotation.y));u.g.rotation.y+=clamp(delta,-3.5*dt,3.5*dt)}
  u.g.userData.walkSpeed=moved/Math.max(dt,.001);
  u.state=stunned?'STAGGER':busy?'ATTACK':travel.dash>0?'BOOST':travel.airborne?'JUMP':travel.speed>0?'ASSAULT':'GUARD';
  if(travel.dashStarted){u.dodgeAt=time;sfx('boost',u.g.position)}
  if(m.flight.landed)sfx('land',u.g.position);
  return true;
 }
 function canFire(u){const i=instances.get(u);return !!(i&&i.form==='ms'&&!i.retreat&&!u.dead&&!u.dormant&&u.alert&&baseAlert&&
  i.beam.phase==='idle'&&i.axe.phase==='idle'&&i.spin.phase==='idle'&&!i.travel?.dash&&!meleeStunned(u)&&!staggered(u)&&!meleeLinkOwner(u))}
 function applyTravelPose(inst,dt){const t=inst.travel,m=inst.mobility;if(!t||!m)return;
  const busy=inst.beam.phase!=='idle'||inst.axe.phase!=='idle'||inst.spin.phase!=='idle'||inst.debugPose,stunned=meleeStunned(inst.unit)||staggered(inst.unit);
  const floating=inst.unit.playerTransformer&&typeof isSpace==='function'&&isSpace(),desired=floating?1:(!busy&&!stunned&&(t.airborne||t.dash>0)?1:0); /* in space the legs stay folded through melee and flinches too, like the standard machines (2026-12-04) */
  if(inst.easeDesired!==desired){inst.easeDesired=desired;inst.easeAge=0}else inst.easeAge+=dt;inst.busyAge=busy||stunned?(inst.busyAge||0)+dt:0; /* the first frame of a swing or flinch must not pull the legs from the dash pose to the clip's crouch in one step: the easing starts slow and reaches the full rate in 0.1 s (2026-12-10) */inst.airK=approach(inst.airK||0,desired,inst.unit.playerTransformer?(busy||stunned?Math.min(6,2+inst.busyAge*40):Math.min(3.2,1+inst.easeAge*20)):12,dt); /* the player's legs ease into and out of the dash pose (about 0.25 s), not 2-3 frames */const k=inst.airK;
  if((!busy&&!stunned)||(inst.unit.playerTransformer&&k>.001)){ /* the player's pose is eased out by k when a beam, axe or flinch starts, never cut in one frame (2026-12-03 no leg flapping) */const space=inst.unit.playerTransformer&&inst.spacePose&&typeof isSpace==='function'&&isSpace(),C=space?inst.spacePose:inst.airPose,P=inst.poseBones;
   blendLegs(P,C,k);
   /* the ground dash pose has its own weight on top of the air pose, so ending the boost or jumping out of it eases the legs from the dash
      pose instead of switching the target in one frame (2026-12-21 Codex review: the legs snapped to the air pose when the boost ended) */
   if(inst.unit.playerTransformer&&inst.dashPose&&!space){inst.dashMix=approach(inst.dashMix||0,t.dash>0&&!t.airborne&&!busy&&!stunned?1:0,8,dt);if(inst.dashMix>.001)blendLegs(P,inst.dashPose,Math.min(k,inst.dashMix))}
  }
  const dir=new THREE.Vector3(t.direction.x,0,t.direction.z).applyAxisAngle(new THREE.Vector3(0,1,0),-inst.unit.g.rotation.y);
  const lean=busy||stunned?0:k*Math.min(1,t.speed/35);
  const stride=!busy&&!stunned&&!t.airborne&&!(t.dash>0)&&(inst.motion?.clip==='run'||inst.motion?.clip==='walk')?runLean(inst.speed)*Math.max(0,-dir.z):0; /* running on foot leans forward */
  const groundDash=inst.unit.playerTransformer&&t.dash>0&&!t.airborne&&!floating; /* the player's ground dash leans from the hip like the standard machines, so the head leads: the ace's .22 was tuned on a machine facing the other way and tipped the player's head back (2026-12-21) */
  inst.root.rotation.x=approach(inst.root.rotation.x,-dir.z*lean*(groundDash?-.25:.22)+stride,10,dt);
  inst.root.rotation.z=approach(inst.root.rotation.z,-dir.x*lean*.18,10,dt);
  // Keep the authored model's small sole clearance, without the old perpetual idle hover/bob.
  inst.root.position.y=approach(inst.root.position.y,t.airborne?.15:t.dash>0?.45:0,10,dt);
  const exhaust=new THREE.Vector3(-dir.x*lean,-(t.airborne?.9:.5),-dir.z*lean);
  aimTravelJets(inst,exhaust);
 }
 function aimTravelJets(inst,exhaust){
  inst.carrier.updateWorldMatrix(true,true);
  const inv=inst.carrier.matrixWorld.clone().invert();
  const localDir=exhaust.applyQuaternion(inst.unit.g.getWorldQuaternion(new THREE.Quaternion())).transformDirection(inv);
  for(let i=0;i<inst.jets.length;i++){const f=inst.jets[i],a=inst.jetAnchors[i];
   f.position.copy(a.local).applyMatrix4(a.bone.matrixWorld).applyMatrix4(inv);
   f.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),localDir)}
 }
 // --- per-frame update ------------------------------------------------------------------------------------------
 function fitGroundSole(inst,lift=0,plant=0){
  if(!inst.evadeFeet.length)return;
  inst.unit.g.updateMatrixWorld(true);
  const sole=new THREE.Box3(),foot=new THREE.Box3();
  for(const mesh of inst.evadeFeet)sole.union(foot.setFromObject(mesh,true));
  const gap=inst.unit.g.position.y+lift-sole.min.y;
  const correction=gap>=0?gap:gap*plant;
  inst.carrier.position.y+=correction/inst.root.matrixWorld.elements[5];
  inst.unit.g.updateMatrixWorld(true);
 }
 function applyGroundEvade(inst,evade){
  const root=inst.root;
  if(evade&&!inst.unit.melee){
     const P=inst.poseBones,C=inst.crouchPose,k=evade.sink;
     inst.carrier.position.y=evade.lift-.75*k;
     root.rotation.x=.30*evade.depth*evade.lean;
     root.rotation.z=-.30*evade.lateral*evade.lean;
     for(const [leg,upper,knee,foot] of [[P.legL,C.legLu,C.legLl,C.legLf],[P.legR,C.legRu,C.legRl,C.legRf]]){
      if(leg.u&&upper)leg.u.quaternion.slerp(upper,k);
      if(leg.l&&knee)leg.l.quaternion.slerp(knee,k);
      if(leg.f&&foot)leg.f.quaternion.slerp(foot,k);
     }
     applyLanceKneeFlexion(inst);
     fitGroundSole(inst,evade.lift,evade.plant??0);
     if(evade.jet>0)aimTravelJets(inst,new THREE.Vector3(-evade.lateral,-.24,-evade.depth));
     return evade.jet*5.4;
    }
  return null;
 }
 // In flight the binders are the control surfaces (Gaplant: thrusters in the binders steer it mid-flight). They sweep in on the inside of a
 // turn and out on the outside, and flare up when it brakes; each frame the bone is slerped to the new aim of its tip.
 function applyFlightBinders(inst,dt){const P=inst.poseBones,F=FLIGHT_BINDER;inst.msVisual.updateMatrixWorld(true);const mq=inst.msVisual.getWorldQuaternion(_q2),k=1-Math.exp(-9*dt);
  const flare=clamp(-(inst.accel||0)*.012,-.12,.3),yr=clamp(inst.yawRate||0,-2.5,2.5),slow=1-clamp(inst.speed/26,0,1);
  for(const [bone,side,sg] of [[P.binderL,'L',1],[P.binderR,'R',-1]]){const tip=inst.pose.tips?.[side];if(!bone||!tip)continue;
   const out=F.out+.4*slow-sg*yr*.22,want=_v.set(sg*Math.max(.04,out),F.up+flare,F.fwd).normalize().applyQuaternion(mq);
   const q0=bone.getWorldQuaternion(_q),cur=_tv.copy(tip.dir).applyQuaternion(q0);
   const local=bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(leafQuat(bone,tip,want,new THREE.Vector3(sg*F.dihedral,1,0).normalize().applyQuaternion(mq)));bone.quaternion.slerp(local,k)}
  inst.msVisual.updateMatrixWorld(true)}
 /* One frame of each form. tickUnit picks the one for inst.form; they report the engine flame / jet strengths through out. */
 function tickHumanoid(inst,dt,out){const u=inst.unit,root=inst.root;const nowS=inst.phase;
   if(inst.cleanPose)for(const [b,q] of inst.cleanPose)b.quaternion.copy(q);
   updateSpecialTriggers(inst,nowS);driveMotion(inst,dt,nowS);
   // Sample the player's lance pose before the mixer evaluates this frame.
   if(inst.axe.visualOnly)updateAxe(inst,dt,nowS);
   inst.mixer.update(dt);
   // The clip's own pose is kept BEFORE the hand correction below. The blade samples (sampleLance: several a frame, the last one drawn) restore this snapshot and re-evaluate the clip, and three.js skips
   // a bone whose blended value did not change since the last evaluation, so a sample that skipped the hand leaves it exactly as the snapshot has it. Taken after the correction, the hand sat at rest on
   // those samples and at the clip's value on the others: the lance combo drew the right hand 30 deg off on every other frame (B77).
   if(inst.poseBoneList)inst.cleanPose=inst.poseBoneList.map(b=>[b,b.quaternion.clone()]);
   // Keep the rigid hand aligned to the forearm: this corrects what the clips wrote, so it runs right after the mixer and BEFORE the pose overlays below (guard, lance swing, aim),
   // which turn the hand on purpose. Resetting after them wiped the guard's hand turn (lance tilted 34 deg, fists 5.5 m off it).
   for(const [hand,rest] of inst.wristRest)hand.quaternion.copy(rest);
   applyWalkArmSwing(inst,dt);softenGait(inst);
   updateBeam(inst,dt,nowS);if(!inst.axe.visualOnly)updateAxe(inst,dt,nowS);updateSpin(inst,dt,nowS);applyBeamPose(inst);applyAxeStance(inst,dt);applyCombatPose(inst,dt,nowS);applySpinPose(inst,dt);if(u.playerTransformer){
    if(inst.axe.visualOnly&&u.melee){inst.guardK=0;applyPlayerLancePose(inst)}
    else{applyPlayerBinderAim(inst,dt);applyPlayerGuard(inst,dt)}
   }
   if(inst.weapons?.rifle&&inst.beam.phase==='idle'&&inst.beam.k<=0.001&&!inst.debugPose)inst.weapons.rifle.visible=!u.playerTransformer&&(inst.weapon||'rifle')!=='axe'&&(inst.weapon||'rifle')!=='lance'&&inst.spin.phase==='idle'; /* v6: no horizontal rifle across a vertical spin disc */
   if(!u.playerTransformer&&inst.mobility){
    applyTravelPose(inst,dt);out.jet=inst.travel?.power||0;if(inst.spinJet>0){out.jet=Math.max(out.jet,inst.spinJet);aimTravelJets(inst,new THREE.Vector3(0,-.35,1))}
    const evade=window.QuickBoost?.groundPose(u.sideStep);
    if(evade){
     const {x,z}=u.sideStep.direction,yaw=u.g.rotation.y;
     evade.lateral=x*Math.cos(yaw)-z*Math.sin(yaw);evade.depth=x*Math.sin(yaw)+z*Math.cos(yaw);
     out.jet=applyGroundEvade(inst,evade)??out.jet;
    }
   }
   else if(u.playerTransformer){ /* the player's humanoid form: boost dash and jump use the enemy ace's dash pose, lean and exhaust (2026-12-02 user: boost made it run) */
    const v=inst.moveVel||{x:0,z:0},sp=Math.hypot(v.x,v.z),len=sp||1;
    /* the dash pose follows the game's boost, but with a hold and a lower exit speed so it cannot flicker on and off (2026-12-03 user: no leg flapping) */
    inst.dashT=(inst.dashT||0)+dt;const wantDash=!inst.playerEvade&&!!inst.playerBoost&&sp>(inst.dashOn?3:8);
    if(inst.playerEvade){inst.dashOn=false;inst.airK=0;inst.dashAt=undefined}
    else if(wantDash!==!!inst.dashOn&&inst.dashT-(inst.dashAt??-9)>=.4){inst.dashOn=wantDash;inst.dashAt=inst.dashT}
    const boosting=!!inst.dashOn;
    inst.travel={airborne:!!inst.playerAir,dash:boosting?1:0,land:0,speed:sp,direction:{x:v.x/len,z:v.z/len},power:boosting?1:inst.playerAir?.55:isSpace()?.12:0};
    if(!inst.mobility)inst.mobility={player:true}; /* marks the pose as travel-driven; move() is never called for the player */
    applyTravelPose(inst,dt);out.jet=inst.travel.power
    /* what the standard machines already show: a landing crouch, a hit flinch and a recoil kick (parity rule, 2026-12-02) */
    const crouch=Math.max(inst.landK||0,inst.flinchK||0);if(crouch>.01&&inst.crouchPose&&!u.melee){const C=inst.crouchPose,P=inst.poseBones,kk=Math.min(1,crouch)*.85;
     blendLegs(P,C,kk);
     if(P.hips&&inst.pose)P.hips.position.y=inst.pose.hipsY-1.4*kk;inst.hipsDropped=true}
    else if(inst.hipsDropped&&inst.beam.k<=.001&&inst.poseBones&&inst.poseBones.hips&&inst.pose){inst.poseBones.hips.position.y=inst.pose.hipsY;inst.hipsDropped=false}
    out.jet=applyGroundEvade(inst,inst.playerEvade)??out.jet;
    const grounded=!inst.playerAir&&!isSpace()&&!u.hitReact&&!u.fx;
    if(((inst.axe.visualOnly&&u.melee)||grounded)&&!isSpace())applyLanceKneeFlexion(inst); /* in space the knees stay folded (spacePose) through the lance: the ground hinge rule straightened them (2026-12-04) */
    if(grounded&&!u.melee&&!inst.playerEvade)fitGroundSole(inst,0,Math.min(1,activeGaitWeight(inst.actions?.run)+activeGaitWeight(inst.actions?.walk)));
    root.rotation.x-= (u.g.userData.fireRecoil||0)*.05}
   else{root.position.y=approach(root.position.y,HOVER_MS+Math.sin(inst.phase*1.7+inst.phaseSeed)*.16,5,dt);
    root.rotation.x=approach(root.rotation.x,0,5,dt);root.rotation.z=approach(root.rotation.z,0,5,dt);out.jet=.55+Math.min(.5,inst.speed*.02)}
 }
 function tickToFlight(inst,dt,out){const u=inst.unit,root=inst.root;inst.t+=dt/(inst.slow||1);const t=inst.t,a=inst.connection||inst.clips.transform,pr=clamp(t/TRANSFORM_TIME,0,1);
   a.timeScale=0;a.time=clamp(t,0,TRANSFORM_TIME);inst.mixer.update(0);steerBinders(inst,pr,inst.binderStart,flightBinderDirs());
   setGlow(inst,t<GLOW_START?0:(t-GLOW_START)/(TRANSFORM_TIME-GLOW_START));out.jet=0;out.flame=Math.max(0,(pr-.5)*2.4);
   root.position.y=approach(root.position.y,HOVER_MS+1.2+(MA_BASE_LIFT-FLIGHT_DROP-HOVER_MS-1.2)*pr,8,dt);
   if(t>=TRANSFORM_TIME){inst.form='ma';setGlow(inst,1)}
  }
 function tickFlight(inst,dt,out){const u=inst.unit,root=inst.root;if(inst.weapons){if(inst.weapons.rifle)inst.weapons.rifle.visible=false;if(inst.weapons.axe)inst.weapons.axe.visible=false;if(inst.weapons.lance)inst.weapons.lance.visible=false}const tail=inst.t<TRANSFORM_TIME+GLOW_TAIL;
   if(tail){inst.t+=dt/(inst.slow||1);setGlow(inst,Math.max(0,1-(inst.t-TRANSFORM_TIME)/GLOW_TAIL))}
   const lift=(inst.retreat?26:MA_BASE_LIFT)-FLIGHT_DROP;const baseY=approach(inst.flightY??root.position.y,lift+Math.sin(inst.phase*1.3+inst.phaseSeed)*.3,inst.retreat?1.2:4,dt);inst.flightY=baseY;
   // Fighter manoeuvres (2026-12-05 user: fly like the Gaplant's mobile-armor mode): it banks into a turn, pitches its nose
   // down while it accelerates and flares nose-up when it brakes, and the engines answer: both surge on acceleration, the outer
   // one pushes harder in a turn. Yaw rate and forward acceleration come from the unit's own motion, so player and AI share it.
   const fwdV=Math.hypot(inst.moveVel.x,inst.moveVel.z),pv=inst.prevFwd??fwdV,ph=inst.prevHeading??inst.heading; /* speed along the path, not along the nose: a turn is not braking */
   const yr=dt>0?(((inst.heading-ph+Math.PI*3)%(Math.PI*2))-Math.PI)/dt:0,ac=dt>0?(fwdV-pv)/dt:0;inst.prevFwd=fwdV;inst.prevHeading=inst.heading;
   inst.yawRate=approach(inst.yawRate||0,clamp(yr,-4,4),7,dt);inst.accel=approach(inst.accel||0,clamp(ac,-90,90),5,dt);
   const bankT=clamp(inst.yawRate*.62,-.95,.95),pitchT=clamp(-inst.speed*.006-inst.accel*.02,-.55,.5);
   root.rotation.z=approach(root.rotation.z,bankT,5,dt);root.rotation.x=approach(root.rotation.x,pitchT,4.5,dt);
   {const C=_tv.set(0,FLIGHT_PIVOT,0),R=_v.copy(C).applyEuler(root.rotation);root.position.set(C.x-R.x,baseY+C.y-R.y,C.z-R.z)} /* bank and pitch turn about the hips, not the feet-level origin */
   applyFlightBinders(inst,dt);
   const surge=clamp(inst.accel*.03,-.7,1);out.flame=Math.max(.35,1.1+Math.min(1.1,inst.speed*.028)+surge);
   inst.flameBias=[clamp(-inst.yawRate*.22,-.5,.5),clamp(inst.yawRate*.22,-.5,.5)]}
 function tickToHumanoid(inst,dt,out){const u=inst.unit,root=inst.root;inst.t+=dt/(inst.slow||1);const t=inst.t;
   out.flame=Math.max(0,1-t/(TRANSFORM_TIME*.5));
   if(t<GLOW_TAIL){setGlow(inst,t/GLOW_TAIL)}
   else{const ct=TRANSFORM_TIME-(t-GLOW_TAIL); // the clip runs backward from its folded end pose
    if(!inst.reverseBuilt){inst.reverseBuilt=true;
     const a=connectedTransform(inst,true);inst.clips.ms_idle.stop();a.stop();a.timeScale=0;a.reset();a.play();a.time=0}
    root.rotation.x=approach(root.rotation.x,0,8,dt);root.rotation.z=approach(root.rotation.z,0,8,dt);root.position.x=approach(root.position.x,0,8,dt);root.position.z=approach(root.position.z,0,8,dt);inst.flightY=undefined;
    const a=inst.connection||inst.clips.transform;a.time=inst.connection?clamp(TRANSFORM_TIME-ct,0,TRANSFORM_TIME):clamp(ct,0,TRANSFORM_TIME);inst.mixer.update(0);steerBinders(inst,clamp(ct/TRANSFORM_TIME,0,1),idleBinderDirs(),inst.binderEnd||flightBinderDirs());
    setGlow(inst,ct>GLOW_START?(ct-GLOW_START)/(TRANSFORM_TIME-GLOW_START):0);
    root.position.y=approach(root.position.y,HOVER_MS+1.2,5,dt);
    if(ct<=0){const returnedPose=inst.poseBoneList.map(b=>[b,b.position.clone(),b.quaternion.clone()]);inst.form='ms';root.position.x=0;root.position.z=0;root.rotation.x=0;root.rotation.z=0;inst.flightY=undefined;a.stop();if(inst.connection){inst.mixer.uncacheClip(inst.connection.getClip());inst.connection=null}for(const [bone,position,rotation]of returnedPose){bone.position.copy(position);bone.quaternion.copy(rotation)}inst.cleanPose=null;if(inst.returnAir)inst.airK=1;const idle=inst.clips.ms_idle;idle.reset();idle.play();setGlow(inst,0);if(inst.motion)inst.motion.clip='aim'}}
  }
 function tickUnit(inst,dt){const u=inst.unit,root=inst.root;
  inst.carrier.position.y=0;
  const now=u.g.position,speed=dt>0?Math.hypot(now.x-inst.lastPos.x,now.z-inst.lastPos.z)/dt:0; /* horizontal: a jump's climb is not running */
  inst.moveVel=dt>0?{x:(now.x-inst.lastPos.x)/dt,z:(now.z-inst.lastPos.z)/dt}:{x:0,z:0};inst.speed=approach(inst.speed,speed,6,dt);inst.lastPos.copy(now);
  const heading=u.g.rotation.y;inst.heading=heading;
  if(u.dead){cancelSpin(inst);setGlow(inst,0);setFlames(inst,inst.flames,0);setFlames(inst,inst.jets,0);
   inst.fall=Math.min(1,inst.fall+dt*.9);root.rotation.x=-inst.fall*Math.PI/2*.92;root.position.y=approach(root.position.y,0,4,dt);
   inst.mixer.update(dt);return}
  inst.phase+=dt;
  if(inst.retreat&&inst.form==='ms')startTransform(u);
  // Optional caller policy: far from the player it flies, close in it fights on foot (distance rule from the
  // stage design). Off unless the stage arms it with autoRange.
  if(inst.autoRange&&!inst.retreat&&typeof player!=='undefined'&&player){const d=u.g.position.distanceTo(player.g.position);
   if(inst.form==='ms'&&d>inst.autoRange*1.6)startTransform(u);else if(inst.form==='ma'&&d<inst.autoRange)startTransform(u)}
  const out={flame:0,jet:0};
  if(inst.form==='ms')tickHumanoid(inst,dt,out);
  else if(inst.form==='to-ma')tickToFlight(inst,dt,out);
  else if(inst.form==='ma')tickFlight(inst,dt,out);
  else if(inst.form==='to-ms')tickToHumanoid(inst,dt,out);
  updateFlightShield(inst);updateMuzzleAim(inst);
  let flameTarget=out.flame,jetTarget=out.jet;
  setFlames(inst,inst.flames,inst.form==='ma'||inst.form==='to-ma'||inst.form==='to-ms'?flameTarget:0,inst.form==='ma'?inst.flameBias:null);
  if(inst.form==='ms'&&typeof isSpace==='function'&&isSpace()){
   const state=u.playerTransformer?quickBoostState:u.sideStep,thrust=window.QuickBoost?.intensity(state)||0;
   if(thrust>0){
    const dir=new THREE.Vector3(-state.direction.x,-.24,-state.direction.z).applyAxisAngle(new THREE.Vector3(0,1,0),-u.g.rotation.y);
    aimTravelJets(inst,dir);jetTarget=5.4*thrust;
   }
  }
  setFlames(inst,inst.jets,inst.form==='ms'?jetTarget:0);
  hideLegacyJets(u);
 }
 function tick(dt){if(!instances.size)return;dt=Math.min(.1,Math.max(0,dt||0));
  if((typeof paused!=='undefined'&&paused)||(typeof over!=='undefined'&&over)||(typeof titleActive!=='undefined'&&titleActive))return;
  for(const inst of [...instances.values()]){if(!inst.unit.g.parent&&!inst.unit.dead)continue;if(inst.unit.playerTransformer)continue; /* the player's own ace is ticked once per frame by player-transformer.js */tickUnit(inst,dt)}}
 // The player's rebuilt ace (player-transformer.js): one unit, ticked from the main loop.
 // The player's rebuilt ace swings its lance with the ace's own combo motion; game-melee.js keeps the hit and the damage.
 function playerSwing(unit,on){const inst=instances.get(unit);if(!inst||inst.form!=='ms')return false;const ax=inst.axe;
  if(on){if(ax.phase==='combo')return true;startAxe(inst,1);ax.visualOnly=true;return true}
  if(ax.phase==='combo'){ax.phase='idle';ax.visualOnly=false;inst.carrier.rotation.y=Math.PI;inst.root.position.z=0;inst.motion.clip=null}return true}
 // Instantly back to the humanoid (a scene or a melee lock needs it now, not after a 1 s fold). Only from the settled flight form.
 function snapHuman(unit){const inst=instances.get(unit);if(!inst||inst.form==='ms')return false;/* B78: a fold caught half-way (to-ma / to-ms) used to be left as it was, so a movie that started in that second showed a half-folded machine */if(inst.form==='to-ma'){inst.t=TRANSFORM_TIME+.01;tickUnit(inst,1/60)}if(inst.form==='to-ms'){inst.t=TRANSFORM_TIME+GLOW_TAIL+.01;tickUnit(inst,1/60);return inst.form==='ms'}if(inst.form!=='ma')return false;inst.form='to-ms';inst.t=TRANSFORM_TIME+GLOW_TAIL+.01;tickUnit(inst,1/60); /* finish now: the main loop does not tick the ace while a scene runs */return inst.form==='ms'}
 // Sortie scenes (deployment.js) pose the Grimoire here, because updateLegionRig no longer runs for it: the launch / brace crouch,
 // the air pose, and the exhaust, which follows what the standard machines show (rear and slightly down, turned down while falling
 // on the ground). ctx: {dt, launch 0..1, brace 0..1, air, jet 0..1+, space}. launch=brace=jet=0 puts the ace back to its idle pose.
 function soleOffset(inst){if(inst.soleOff!==undefined)return inst.soleOff;
  const P=inst.poseBones;inst.msVisual.updateWorldMatrix(true,true);const feet=Math.min(P.legL.f.getWorldPosition(new THREE.Vector3()).y,P.legR.f.getWorldPosition(new THREE.Vector3()).y);
  const box=new THREE.Box3();box.setFromObject(inst.msVisual,true);inst.soleOff=box.isEmpty()?1:Math.max(0,feet-box.min.y);return inst.soleOff}
 function soleY(unit){const inst=instances.get(unit);if(!inst||!inst.msVisible&&!inst.msVisual?.visible)return null;const P=inst.poseBones;if(!P?.legL?.f||!P?.legR?.f)return null;
  inst.msVisual.updateWorldMatrix(true,true);return Math.min(P.legL.f.getWorldPosition(new THREE.Vector3()).y,P.legR.f.getWorldPosition(new THREE.Vector3()).y)-soleOffset(inst)}
 function deploymentPose(unit,ctx={}){const inst=instances.get(unit);if(!inst||inst.form!=='ms')return false;
  const dt=Math.min(.1,Math.max(0,ctx.dt||0)),P=inst.poseBones,launch=clamp(ctx.launch||0,0,1),brace=clamp(ctx.brace||0,0,1),air=ctx.air?1:0,jet=Math.max(0,ctx.jet||0);
  soleOffset(inst); /* measured once, at the first (upright) pose */
  if(inst.lance)inst.lance.visible=false; /* the lance is the built-in beam weapon: never drawn in a sortie / arrival movie (2026-12-06 user: it looked as if the Grimoire were holding a spear) */
  if(inst.weapons){if(inst.weapons.axe)inst.weapons.axe.visible=false;if(inst.weapons.rifle)inst.weapons.rifle.visible=false}
  if(ctx.walk!==undefined){ /* a caller that moves the machine itself (the trailer's ramp walk) drives the borrowed walk / run clip from its own speed; otherwise the feet stay planted while the body slides (2026-12-04 user) */
   const sp=Math.max(0,ctx.walk),name=sp>2.5?(sp>14?'run':'walk'):'aim';setAceClip(inst,name,.25);
   const act=inst.actions&&inst.actions[name];if(act&&(name==='walk'||name==='run'))act.timeScale=gaitRate(name,sp)}
  if(inst.cleanPose)for(const [b,q] of inst.cleanPose)b.quaternion.copy(q);
  inst.mixer.update(dt);if(inst.poseBoneList)inst.cleanPose=inst.poseBoneList.map(b=>[b,b.quaternion.clone()]);
  softenGait(inst);if(ctx.walk!==undefined)inst.root.rotation.x=approach(inst.root.rotation.x,runLean(ctx.walk),8,dt);
  const set=(C,k)=>{if(k<=.001||!C)return;blendLegs(P,C,k)};
  const crouch=Math.max(launch,brace*.85);
  if(launch>.001)set(inst.launchPose,launch);else if(air&&!crouch)set(inst.airPose,1);else set(inst.crouchPose,crouch);
  if(P.hips&&inst.pose&&inst.hipsDropped){P.hips.position.y=inst.pose.hipsY;inst.hipsDropped=false} /* the sole is planted by the caller; the hips are not lowered a second time */
  if(P.spine2&&crouch>.001)P.spine2.rotateX(-.12*crouch);
  /* The ramp walk / run over the trailer and the ground beyond (2026-12-12 foot-slip sweep): the body follows the lowest sole, as in the player's own walk, instead of the toes burying 1.8 m in the sand or the flat soles floating 1.3 m. */
  if(ctx.walk!==undefined){inst.carrier.position.y=0;const gw=Math.min(1,activeGaitWeight(inst.actions?.run)+activeGaitWeight(inst.actions?.walk));if(gw>.001&&!launch&&!air&&brace<=.001)fitGroundSole(inst,0,gw)}
  // Exhaust: the standard machines' backpack and calf flames go rearwards and a little down (space), and are turned further down while the
  // machine falls or hovers over ground. The Grimoire's three flames (both soles, the backpack) take that same direction.
  inst.carrier.updateWorldMatrix(true,true);
  const unitQ=unit.g.getWorldQuaternion(new THREE.Quaternion()),inv=inst.carrier.matrixWorld.clone().invert();
  const dir=new THREE.Vector3(0,-.4,.92).normalize();if(!ctx.space&&(air||brace>0))dir.lerp(new THREE.Vector3(0,-1,0),.45).normalize();
  const localDir=dir.applyQuaternion(unitQ).transformDirection(inv),flick=1+.08*Math.sin(performance.now()*.047);
  for(let i=0;i<inst.jets.length;i++){const f=inst.jets[i],a=inst.jetAnchors[i];f.position.copy(a.local).applyMatrix4(a.bone.matrixWorld).applyMatrix4(inv);f.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),localDir);
   f.visible=jet>.02;if(f.visible){f.scale.x=(i===2?1.5:1.2)*(.65+Math.min(1,jet)*.55);f.scale.z=f.scale.x;f.scale.y=Math.max(.001,(i===2?11:8)*jet*flick) /* sized for the Grimoire's height: the standard flames are about half a machine tall */}}
  setFlames(inst,inst.flames,0);hideLegacyJets(unit);return true}
 function sampleLance(unit,elapsed){
  const inst=instances.get(unit);
  if(!inst?.actions?.melee1||!unit.melee||!playerSwing(unit,true))return false;
  if(inst.cleanPose)for(const [bone,pose] of inst.cleanPose)bone.quaternion.copy(pose);
  updateAxe(inst,0,inst.phase,elapsed);
  /* three.js writes a bone only when the blended value differs from the mixer's previous evaluation. The blade samples re-evaluate the clip at the same or nearly the same time as the frame's tick, so in the flat parts
     of the swing the value was identical, the write was skipped, and the arm kept the tick's pose (the right arm flashed to the idle pose for single frames). A tiny weight offset makes every sample differ, so it is always written. */
  const swingAction=inst.actions.melee1,keepWeight=swingAction.weight;swingAction.weight=keepWeight*(1-1e-4);
  inst.mixer.update(0);swingAction.weight=keepWeight;
  applyAxeStance(inst,0); /* the sample reset the legs to the clip: put the swing stance back (the game samples the blade several times a frame, and the last sample is what is drawn) */
  applyPlayerLancePose(inst,elapsed);
  { /* the blade sample resets the bones to the clip; put the folded space legs back so the hit sample does not leave them straight (2026-12-04). On the ground the dash pose is eased out by airK the same way the tick does, so a swing that starts while boosting does not cut the legs from the dash pose in one frame (2026-12-10) */
   const space=typeof isSpace==='function'&&isSpace(),C=space?inst.spacePose:inst.airPose;
   if(C&&inst.poseBones&&(inst.airK||0)>.001)blendLegs(inst.poseBones,C,inst.airK);
  }
  applyLanceKneeFlexion(inst);
  return true;
 }
 /* The standard machines' ground burner cones (legion-rig jet-1 / jet1) are re-shown every frame by updateLegionRig; the Grimoire has its own flames, and the legacy cones stayed straight down beside the flight form (2026-12-04 user) */
 function hideLegacyJets(u){for(const sign of [-1,1]){const j=u.g.userData['jet'+sign];if(j&&j.visible)j.visible=false}}
 function tickOne(unit,dt){const inst=instances.get(unit);if(!inst)return;dt=Math.min(.1,Math.max(0,dt||0));tickUnit(inst,dt)}
 function release(unit){const inst=instances.get(unit);if(!inst)return;
  inst.mixer.stopAllAction();inst.mixer.uncacheRoot(inst.msVisual);
  for(const m of inst.ownedMaterials||inst.mats)m.dispose();
  for(const resource of inst.playerOwnedResources||[])resource.dispose();inst.playerOwnedResources?.clear();
  inst.root.removeFromParent();
  if(inst.glowSprite.material.map&&!window.Fx?.tex?.flare_01)inst.glowSprite.material.map.dispose();inst.glowSprite.material.dispose();
  instances.delete(unit);if(unit.transformerAce===inst)delete unit.transformerAce;delete unit.g.userData.transformerAce}
 function reset(){for(const unit of [...instances.keys()])release(unit)}
 function state(){return {status,ready:status==='ready',count:instances.size,
  units:[...instances.values()].map(inst=>({id:inst.unit.id,form:inst.form,glow:+inst.glow.toFixed(3),speed:+inst.speed.toFixed(1),
   combatPasses:inst.combatFlight?.passes||0,retreating:inst.retreat,weapon:inst.weapon||'rifle',msVisible:inst.msVisual.visible,maVisible:inst.form==='ma',
   motion:inst.motion?.clip||null,beam:inst.beam?.phase||null,beamArmed:!!inst.beam?.armed,axe:inst.axe?.phase||null,spin:inst.spin?.phase||null,
   mobility:inst.mobility?{fuel:+inst.mobility.flight.fuel.toFixed(1),grounded:inst.mobility.flight.grounded,vertical:inst.mobility.flight.velocity,
    dash:inst.travel?.dash||0,power:inst.travel?.power||0,airborne:!!inst.travel?.airborne}:null,
   flames:inst.flames.some(f=>f.visible),jets:inst.jets.some(f=>f.visible)}))}}
 window.TransformerAce={SPIN,startSpin:(u)=>{const i=instances.get(u);return i?startSpin(i):false},spinState:(u)=>{const i=instances.get(u);return i?{phase:i.spin.phase,t:i.spin.t,struck:i.spin.struck,log:i.spin.log,lance:!!i.weapons?.lance,lanceVisible:!!i.weapons?.lance?.visible,body:i.spinBody||null,carrierYaw:+(i.carrier.rotation.y-Math.PI).toFixed(3)}:null},FLIGHT_BINDER,load,spawn,attach,tickOne,deploymentPose,soleY,playerSwing,sampleLance,snapHuman,binderTip:(unit,side)=>{const inst=instances.get(unit);if(!inst)return null;inst.msVisual.updateMatrixWorld(true);return tipWorld(inst,side,new THREE.Vector3())},move,canFire,startTransform,retreat,setWeapon,armBinderBeam,release,reset,state,tick,status:()=>status,
  SWAP_POS:SWAP_POS.toArray(),SCALE,
  debug:{pose:(unit,k,target)=>{const inst=instances.get(unit);if(!inst)return false;inst.debugPose=k>0?{k,target:target||[0,5,0]}:null;return true},
   beam:unit=>{const inst=instances.get(unit);return inst?startBeam(inst,inst.phase):false},
   axe:unit=>{const inst=instances.get(unit);if(!inst)return false;startAxe(inst);return true},
   tips:unit=>{const inst=instances.get(unit);if(!inst)return null;inst.msVisual.updateMatrixWorld(true);
    return {L:tipWorld(inst,'L',new THREE.Vector3())?.toArray()||null,R:tipWorld(inst,'R',new THREE.Vector3())?.toArray()||null}}}};
})();
