import {grendelSource,grendelPart,grendelNozzles,createGrendelCollider,sampleGrendelNative} from './grendel-rig.mjs';
import {fitBladeArm} from './mechanical-blade-arm.mjs';
import {fitMechanicalGrip} from './mechanical-grip.mjs';
// Local integration of the existing Meshy rig. No API calls or credentials here.
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {stallFetch,stallLoad} from './asset-stall-load.mjs?v=1';
import {clone as cloneSkeleton} from './vendor/utils/SkeletonUtils.js';
import {toCreasedNormals} from './vendor/utils/BufferGeometryUtils.js';
import {prepareMechanicalRig,resetMechanicalPose,followShoulderArmour,relaxUnarmedHands,protractMechanicalShoulder,solveMechanicalArm,solveMechanicalLeg,aimMechanicalArm,separateShoulderWeights,rebindHeavyShoulderArmour,rebindHeavyJointFrames,addShoulderArmourJoints,assignShoulderArmourWeights,rigidifyArmInterfaces,rebindJuggernautShoulderArmour,rigidJuggernautBackPods} from './mechanical-rig.mjs?v=back-pods-20261211a';
import {advance as advancePoseCadence} from './simulation-cadence.mjs';
import {travelYaw,aimTwist} from './ground-heading.mjs';
import {createMissilePod} from './missile-pod.mjs?v=zz-round-4';
import {gripBasisColumns,closeHandGeometry} from './hand-grip.mjs';
import {HEAVY_MOBILITY_RATE} from './special-enemies.mjs';
import {createMeleeVariant,meleeVariant,setMeleeStroke} from './melee-variants.mjs';
export {meleeVariant};
export {specialEnemyProfile,heavyFlight,heavyBoostState,heavyAssaultVelocity,advanceHeavyVelocity,groundAceJump,HEAVY_MOBILITY_RATE} from './special-enemies.mjs';
export {travelYaw};
const T=window.THREE;
const meleeAssets={};
const variantFor=unit=>['pile_bunker','long_axe','machete'].includes(unit.meleeVariant)?unit.meleeVariant:unit.frame==='mole'?'pile_bunker':null;
// Native guards solve arm chains only; Carlo keeps its separately verified guard.
const nativeDialogueFrame=unit=>['ground_ace','space_heavy'].includes(unit.frame);
const dialogueGuardOn=(unit,context)=>context.dialogueGuard>0&&(unit.frame==='carlo'||nativeDialogueFrame(unit));
const dualSaberGuardFrame=unit=>unit.frame==='carlo';
const dualSaberCarryAllowed=(unit,context,weapon)=>(dualSaberGuardFrame(unit)||nativeDialogueFrame(unit))&&weapon===5&&dualFor(unit,5)&&!unit.dead&&!unit.fx&&!unit.disarmed&&!unit.heavyFiring&&!unit.melee&&context.meleePhase==null&&!context.cinematic&&!context.fx&&!context.hitReact&&!context.resultIdle&&!context.disarmed&&!context.repair&&!context.rangedAim;
const gripVariantFor=unit=>{const swap=unit.g.userData.skinnedLegion?.weaponSwap,shown=swap?(swap.elapsed/swap.duration<.54?swap.from:swap.to):unit.g.userData.selectedWeapon;return(unit.melee?.wi??shown)===4?variantFor(unit):null};
const component=(attribute,index,axis)=>attribute[["getX","getY","getZ","getW"][axis]](index);
let assets=null,allyAssets=null,sniperHeadAsset=null,sniperHeadLoad=null,legionLoad=null;
const expansionAssets={};
// Bind-space geometry and measurements are immutable for one source/frame.
// Reinforcements clone prepared geometry; their bones, materials and query caches stay private.
const rigPreparations=new WeakMap();
function preparationFor(source,frame){let frames=rigPreparations.get(source);if(!frames){frames=new Map();rigPreparations.set(source,frames)}if(!frames.has(frame))frames.set(frame,{});return frames.get(frame)}
// 2026-12-13 (B54, same type as the Grimoire hop B53): on Mole and Bastion 42-48% of the skin weight of the sole region (lowest 35 cm) sits on the SHIN bone (standard / lynx / kestrel: 15-24%).
// The borrowed walk clip pitches the foot, so the plates followed the shin, tilted ~60 degrees toe-down (a diagonal flap) and their tips went far below the floor; the ground fit
// (carrier.y = -lowest foot vertex, +-1.5 m) then raised the whole machine to keep the tip on the floor: a squat-hop with both feet in the air. A machine whose sole region is
// shin-weighted hands SOLE_FADE_MAX (60%) of the shin weight of the vertices below SOLE_HEIGHT_M to the FOOT bone, fading out smoothly up to SOLE_FADE_RISE (1 m) above the ankle
// (cutting it at a height tore the surface: edges up to 15x; cutting it by connected piece cracked it: the mesh is one welded surface with duplicated vertices, which got
// different weights, 1.6 m apart; moving all of it within a band that ends at the ankle stretched edges up to 5.9x once the feet are held flat: the steeper the fade, the more the
// bend of the ankle stretches, so the band is wide and the share is 60%: the sole-region shin share falls from 0.42-0.48 to 0.17-0.19, edges stay under 2.5x, the hop is gone).
// The result depends on the vertex alone (height and weights), so vertices at one position always agree. The decision and the edits are cached per source/frame and applied once per geometry.
// Machines whose sole is already foot-weighted are not touched. tools/check/walk_lift_all.py.
const SOLE_HEIGHT_M=.35,SOLE_SHIN_SHARE_MAX=.3,SOLE_FADE_MAX=.6,SOLE_FADE_RISE=1,soleRemapped=new WeakSet(),SKIN_SLOTS=['getX','getY','getZ','getW'],SKIN_SETTERS=['setX','setY','setZ','setW'];
const moleTerrainVertices=new WeakMap();
// 2026-12-20 (class C of the red-test triage): the cache was keyed by the skin geometry, but every unit has its own cloned geometry (and the mission-entry
// preparation unit is disposed), so each Mole spawn scanned all ~30,000 vertices again (a hitch on every Mole reinforcement). The vertex indices depend only on the
// source asset and frame, so they are kept on the per-source preparation (`prepared`), like footVertices and the sole remap.
function prepareMoleTerrainVertices(unit,rig,prepared){
 if(unit.frame!=='mole')return;
 const geometry=rig.skin.geometry;let vertices=prepared?.moleTerrain||moleTerrainVertices.get(geometry);
 if(!vertices){
  const index=geometry.getAttribute('skinIndex'),weight=geometry.getAttribute('skinWeight'),bones=rig.skin.skeleton.bones;
  if(!index||!weight)return;
  const ids={Left:new Set(),Right:new Set()};bones.forEach((bone,i)=>{const match=/^(Left|Right)(Leg|Foot|ToeBase)$/.exec(bone.name);if(match)ids[match[1]].add(i)});
  unit.g.updateMatrixWorld(true);rig.skin.skeleton.update();const toUnit=unit.g.matrixWorld.clone().invert().multiply(rig.skin.matrixWorld),point=new T.Vector3();vertices={Left:[],Right:[]};
  for(let i=0;i<index.count;i++){
   rig.skin.getVertexPosition(i,point).applyMatrix4(toUnit);if(point.y>SOLE_HEIGHT_M)continue;
   const share={Left:0,Right:0};for(let slot=0;slot<4;slot++){const bone=component(index,i,slot),value=component(weight,i,slot);for(const side of ['Left','Right'])if(ids[side].has(bone))share[side]+=value}
   const side=share.Left>=share.Right?'Left':'Right';if(share[side]>.35)vertices[side].push(i);
  }
  moleTerrainVertices.set(geometry,vertices);if(prepared)prepared.moleTerrain=vertices;
 }
 rig.moleTerrainVertices=vertices;
}
function fitMoleRunFeetToTerrain(unit,rig){
 // Correct only the Mole's terrain-following run stride; preserving the authored sole orientation avoids
 // using a chassis-wide lift to clear the dipped, shin-weighted running foot.
 if(rig.frame!=='mole'||rig.clip!=='run'||!rig.moleTerrainVertices||!rig.mechanics?.legs?.Left||!rig.mechanics?.legs?.Right)return;
 // mapLayout exists only in the game page; the hangar and action viewers have none (an undeclared name throws even behind ?.).
 let heightAt=null;try{heightAt=mapLayout?.terrain?.height}catch{}if(typeof heightAt!=='function')return;
 const skin=rig.skin,point=new T.Vector3(),footQ=new T.Quaternion(),parentQ=new T.Quaternion(),target=new T.Vector3();unit.g.updateWorldMatrix(true,true);skin.skeleton.update();
 for(const side of ['Left','Right']){
  let penetration=0;for(const i of rig.moleTerrainVertices[side]){skin.getVertexPosition(i,point).applyMatrix4(skin.matrixWorld);const ground=heightAt(point.x,point.z);if(Number.isFinite(ground))penetration=Math.max(penetration,ground-point.y)}
  if(penetration<=.05)continue;
  const foot=rig.mechanics.legs[side].foot,ankle=foot.getWorldPosition(target);foot.getWorldQuaternion(footQ);const lift=Math.min(1.25,penetration+.03);ankle.y+=lift;
  if(!solveMechanicalLeg(T,unit,rig,side,unit.g.worldToLocal(ankle).toArray(),[0,0,-1]))continue;
  unit.g.updateWorldMatrix(true,true);foot.parent.getWorldQuaternion(parentQ).invert();foot.quaternion.copy(parentQ.multiply(footQ));unit.g.updateWorldMatrix(true,true);skin.skeleton.update();
 }
}
function soleShinRemap(unit,skin,skeleton,prepared){
 const geometry=skin.geometry;if(soleRemapped.has(geometry))return;soleRemapped.add(geometry);
 const index=geometry.getAttribute('skinIndex'),weight=geometry.getAttribute('skinWeight'),position=geometry.getAttribute('position');if(!index||!weight||!position)return;
 if(!prepared.soleShin){
  const footOf={};skeleton.bones.forEach((b,k)=>{const m=/^(Left|Right)Leg$/.exec(b.name),foot=m&&skeleton.getBoneByName(m[1]+'Foot');if(foot)footOf[k]=skeleton.bones.indexOf(foot)});
  unit.g.updateMatrixWorld(true);
  // skinned position in unit space (what the check measures): unit <- mesh <- bind space <- blend of bone matrices <- bind pose position
  const toUnit=unit.g.matrixWorld.clone().invert().multiply(skin.matrixWorld).multiply(skin.bindMatrixInverse),
   boneToUnit=skeleton.bones.map((b,k)=>new T.Matrix4().multiplyMatrices(b.matrixWorld,skeleton.boneInverses[k]).multiply(skin.bindMatrix).premultiply(toUnit).elements),
   ankle=Math.max(...['LeftFoot','RightFoot'].map(n=>{const b=skeleton.getBoneByName(n);return b?unit.g.worldToLocal(b.getWorldPosition(new T.Vector3())).y:0})),fadeTop=Math.max(SOLE_HEIGHT_M+.3,ankle+SOLE_FADE_RISE),
   count=position.count,height=new Float32Array(count);let sole=0,shin=0;
  for(let i=0;i<count;i++){
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i);let h=0;
   for(let k=0;k<4;k++){const w=weight[SKIN_SLOTS[k]](i);if(w>0){const e=boneToUnit[index[SKIN_SLOTS[k]](i)];h+=w*(e[1]*x+e[5]*y+e[9]*z+e[13])}}
   height[i]=h;
   if(h<SOLE_HEIGHT_M){sole++;for(let k=0;k<4;k++){if(footOf[index[SKIN_SLOTS[k]](i)]!==undefined)shin+=weight[SKIN_SLOTS[k]](i)}}
  }
  const edits=prepared.soleShin=[];                                                   // vertex, slot, bone, weight
  if(sole&&shin/sole>SOLE_SHIN_SHARE_MAX)for(let i=0;i<count;i++){
   const fade=SOLE_FADE_MAX*(1-T.MathUtils.smoothstep(height[i],SOLE_HEIGHT_M,fadeTop));if(fade<.001)continue;
   let legSlot=-1,footSlot=-1,freeSlot=-1;
   for(let k=0;k<4;k++){const bone=index[SKIN_SLOTS[k]](i),w=weight[SKIN_SLOTS[k]](i);if(footOf[bone]!==undefined&&w>0&&legSlot<0)legSlot=k;if(w<=0&&freeSlot<0)freeSlot=k}
   if(legSlot<0)continue;const target=footOf[index[SKIN_SLOTS[legSlot]](i)];
   for(let k=0;k<4;k++)if(k!==legSlot&&index[SKIN_SLOTS[k]](i)===target&&weight[SKIN_SLOTS[k]](i)>0){footSlot=k;break}
   if(footSlot<0&&freeSlot>=0&&freeSlot!==legSlot)footSlot=freeSlot;if(footSlot<0)continue;
   const move=fade*weight[SKIN_SLOTS[legSlot]](i);
   edits.push(i,legSlot,index[SKIN_SLOTS[legSlot]](i),weight[SKIN_SLOTS[legSlot]](i)-move,i,footSlot,target,(index[SKIN_SLOTS[footSlot]](i)===target?weight[SKIN_SLOTS[footSlot]](i):0)+move);
  }
 }
 const edits=prepared.soleShin;
 for(let n=0;n<edits.length;n+=4){const k=edits[n+1];index[SKIN_SETTERS[k]](edits[n],edits[n+2]);weight[SKIN_SETTERS[k]](edits[n],edits[n+3])}
 if(edits.length){(index.isInterleavedBufferAttribute?index.data:index).needsUpdate=true;(weight.isInterleavedBufferAttribute?weight.data:weight).needsUpdate=true}
}
// 2026-12-13 (B54, second half): what is left after the sole fix is the clip's foot itself. The borrowed walk clip turns the foot about 40 degrees at heel strike and toe off,
// keeps the toe bent 10-17 degrees off its standing pose and swings the foot toe down (78 degrees). Mole's sole region is 5.3 m long (the standard machine's 2.8 m, Bastion's 4.1 m): the
// toe-down swing dips a corner of it 1.2 m below the other foot's sole, so the ground fit lifted the whole machine by 0.7-1.5 m (Bastion: 0.4 m extra). These machines
// walk flat-footed: both feet keep their standing orientation (only the heading follows the leg) and the toes keep their standing bend. A switch on which foot is planted
// was tried first and flickered every frame (the choice depended on the result of the previous frame), hence no switch. Only the machines whose sole weights the fix
// edited (rig.soleEdits: Mole, Bastion, Ground Ace, Juggernaut) walk flat-footed: with the plate on the foot bone a pitched foot dips the plate corner. The other machines pass
// tools/check/walk_lift_all.py without it, so the main machines keep the look players know.
const levelUnit=new T.Quaternion(),levelInverse=new T.Quaternion(),levelNow=new T.Quaternion(),levelRest=new T.Quaternion(),levelParent=new T.Quaternion();
function setupStanceLevel(unit,rig){
 if(!(rig.soleEdits>0))return;
 const find=name=>rig.bones.find(b=>b.name===name),foot=['LeftFoot','RightFoot'].map(find),toe=['LeftToeBase','RightToeBase'].map(find);if(foot.some(b=>!b)||toe.some(b=>!b))return;
 unit.g.updateMatrixWorld(true);const unitInverse=unit.g.getWorldQuaternion(new T.Quaternion()).invert();
 rig.stance={foot,toe,footRest:foot.map(f=>unitInverse.clone().multiply(f.getWorldQuaternion(new T.Quaternion()))),toeRest:toe.map(t=>t.quaternion.clone())};
}
function levelStanceFeet(unit,stance){
 unit.g.getWorldQuaternion(levelUnit);levelInverse.copy(levelUnit).invert();
 for(let side=0;side<2;side++){
  const foot=stance.foot[side],rest=stance.footRest[side];
  levelNow.copy(levelInverse).multiply(foot.getWorldQuaternion(levelParent));                // foot orientation in the unit's frame
  levelRest.copy(levelNow).multiply(levelParent.copy(rest).invert());                        // turn from the standing orientation to now
  const norm=Math.hypot(levelRest.y,levelRest.w)||1;levelRest.set(0,levelRest.y/norm,0,levelRest.w/norm).multiply(rest); // keep the heading only: standing tilt
  foot.parent.getWorldQuaternion(levelParent);levelRest.premultiply(levelUnit).premultiply(levelParent.invert());foot.quaternion.copy(levelRest);
  stance.toe[side].quaternion.copy(stance.toeRest[side]);foot.updateMatrixWorld(true);
 }
}
async function loadRig(prefix,game=true,{basePath=null,motionPrefix=prefix}={}){
 const loader=new GLTFLoader();
 const [base,walk,run]=await Promise.all([
  stallLoad(loader,basePath||`./generated_models/${prefix}_rigged${game?'_game':''}.glb`),
  stallLoad(loader,`./generated_models/${motionPrefix}_walking_armature.glb`),
  stallLoad(loader,`./generated_models/${motionPrefix}_running_armature.glb`)
 ]);
 let skin; base.scene.traverse(o=>{if(o.isSkinnedMesh)skin=o});
 const skins=[];base.scene.traverse(o=>{if(o.isSkinnedMesh)skins.push(o)});
 const required='Hips Spine02 neck Head LeftArm LeftForeArm LeftHand RightArm RightForeArm RightHand LeftUpLeg RightUpLeg LeftLeg RightLeg LeftFoot RightFoot LeftToeBase RightToeBase'.split(' ');
 if(skins.length!==1||!skin||required.some(name=>!skin.skeleton.getBoneByName(name))||!skin.geometry.attributes.skinIndex||!skin.geometry.attributes.skinWeight||Array.isArray(skin.material))throw Error('Incompatible rig contract: '+prefix);
 function clip(source,name){const c=source.animations[0]?.clone();if(!c)throw Error('Missing '+name+' animation');c.name=name;
  for(const track of c.tracks){if(track.name==='Hips.position'){const x=track.values[0],z=track.values[2];for(let i=0;i<track.values.length;i+=3){track.values[i]=x;track.values[i+2]=z}}}return c;
 }
 if(prefix==='ground_ace'){base.scene.updateMatrixWorld(true);rebindAceBody(skin)}
 if(prefix==='juggernaut'||prefix==='bork_user_design'){const id=skin.skeleton.bones.findIndex(b=>b.name==='Spine'),inv=skin.skeleton.boneInverses[id].clone().multiply(skin.bindMatrix);NOZZLES.juggernaut=[-.1,.1].map(x=>{const p=new T.Vector3(x,1.37,-.31),q=p.clone().add(new T.Vector3(0,-.12,-1)),a=p.applyMatrix4(inv),d=q.applyMatrix4(inv).sub(a).normalize();return ['Spine',a.toArray(),d.toArray()]})}

 const loaded={base:base.scene,prefix,anatomy:base.parser.json.extras?.juggernaut,clips:[clip(base,'idle'),clip(walk,'walk'),clip(run,'run')]};
 // The armature-only files provide motion; their debug meshes are never rendered.
 for(const file of [walk,run])file.scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose())}});
 return loaded;
}
// AZURE-01 (the stage 3 boss) arrives auto-skinned in ways that do not fit its design (2026-10-31 user: "is its face hidden by the binders? are the bones in odd places?"):
// the two big yellow binder pods on its shoulders hang on the upper-arm bones, so every raised arm or saber swing flings a pod in front of the face; the middle of the chest hangs on the
// clavicle bones; and part of the head hangs on them too. Weights are moved at load: pods -> the chest bone (they are back-mounted), chest centre -> the chest bone, head -> the head bone.
// Regions are in the bind pose (metres of a 1.8 m model): the arm roots (|x| .20-.30) are left alone so the shoulder joint still bends smoothly.
// The stage 3 boss (AZURE-01) came from an auto-skinned model: the big yellow binder pods hung on the arm bones and bits of the face on the shoulder bones, so raising an arm swung a pod in front of the
// face. The pods are re-cut as their own rigid parts of the torso (a vertex belongs to a pod if it is yellow or arm-weighted up on the shoulder, and so does every triangle with two such corners), and set a
// little back and out so the near pod no longer hides the head from the side - the melee shot (2026-10-31 user). The face goes to the head bone. Geometry coordinates are used as they are (the skin node is scaled).
const POD_OUT=.06,POD_BACK=.26;
function rebindAceBody(skin){
 const geometry=skin.geometry;let pos=geometry.attributes.position,index=geometry.attributes.skinIndex,weight=geometry.attributes.skinWeight;const idx=geometry.index,uv=geometry.attributes.uv,bones=skin.skeleton.bones,id=n=>bones.findIndex(b=>b.name===n);
 const chest=id('Spine02'),head=id('Head'),limb=new Set(['LeftShoulder','RightShoulder','LeftArm','RightArm','LeftForeArm','RightForeArm'].map(id).filter(i=>i>=0)),shoulders=new Set(['LeftShoulder','RightShoulder'].map(id).filter(i=>i>=0));
 if(chest<0||head<0||!idx)return 0;const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
 const map=skin.material[0]?.map||skin.material.map,img=map?.image;let data=null,cw=0,ch=0;
 if(img&&uv&&typeof document!=='undefined'){try{const c=document.createElement('canvas');cw=c.width=img.width;ch=c.height=img.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);data=g.getImageData(0,0,cw,ch).data}catch(error){data=null}}
 const yellow=i=>{if(!data)return false;const u=((uv.getX(i)%1)+1)%1,w=((uv.getY(i)%1)+1)%1,px=Math.min(cw-1,Math.floor(u*cw)),py=Math.min(ch-1,Math.floor((map.flipY?1-w:w)*ch)),k=(py*cw+px)*4,r=data[k],gg=data[k+1],bb=data[k+2];return r>120&&gg>70&&r-bb>70};
 const mixed=i=>{let sum=0;for(let k=0;k<4;k++){const b=component(index,i,k);if(limb.has(b))sum+=weight.getComponent(i,k)}return sum};
 const near=new Uint8Array(pos.count);
 for(let i=0;i<pos.count;i++){const x=Math.abs(pos.getX(i)),y=pos.getY(i);if(y>1.15&&x>.2&&yellow(i)||y>1.3&&x>.25&&mixed(i)>.5||y>1.4&&x>.42)near[i]=1}
 const pod=new Uint8Array(pos.count);for(let i=0;i<pos.count;i++)if(near[i])pod[i]=1;
 for(let t=0;t<idx.count;t+=3){const a=idx.getX(t),b=idx.getX(t+1),c=idx.getX(t+2);if(near[a]+near[b]+near[c]>=2){pod[a]=pod[b]=pod[c]=1}}
 let moved=0;
 // The pod triangles are cut out onto vertices of their own (so that moving them does not stretch the triangles around them), bound only to the chest bone, and set back and out.
 const podTri=[],bodyTri=[];for(let t=0;t<idx.count;t+=3){const a=idx.getX(t),b=idx.getX(t+1),c=idx.getX(t+2);(pod[a]+pod[b]+pod[c]>=2&&Math.abs(pos.getX(a))+Math.abs(pos.getX(b))+Math.abs(pos.getX(c))>.6?podTri:bodyTri).push(a,b,c)}
 if(podTri.length){const old=pos.count,extra=podTri.length,names=Object.keys(geometry.attributes),made=new Map();
  for(const name of names){const at=geometry.attributes[name];if(at.isInterleavedBufferAttribute)return 0;const arr=new at.array.constructor((old+extra)*at.itemSize);arr.set(at.array);const next=new T.BufferAttribute(arr,at.itemSize,at.normalized);for(let k=0;k<extra;k++)for(let c=0;c<at.itemSize;c++)arr[(old+k)*at.itemSize+c]=at.array[podTri[k]*at.itemSize+c];made.set(name,next)}
  for(const [name,at] of made)geometry.setAttribute(name,at);
  const npos=geometry.attributes.position,nidx=geometry.attributes.skinIndex,nw=geometry.attributes.skinWeight,rebuilt=[...bodyTri];
  for(let k=0;k<extra;k++){const v=old+k,x=npos.getX(v);nidx.setXYZW(v,chest,0,0,0);nw.setXYZW(v,1,0,0,0);npos.setXYZ(v,x+Math.sign(x)*POD_OUT,npos.getY(v),npos.getZ(v)-POD_BACK);rebuilt.push(v);moved++}
  geometry.setIndex(rebuilt);geometry.clearGroups();geometry.addGroup(0,rebuilt.length,0);pos=npos;index=nidx;weight=nw}
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),ax=Math.abs(x),y=pos.getY(i);
  const face=(1-smooth(.12,.15,ax))*smooth(1.44,1.50,y),centre=(1-smooth(.26,.32,ax))*smooth(.98,1.06,y)*(1-smooth(1.50,1.80,y));if(face<=0&&centre<=0)continue;
  const entries=[];for(let k=0;k<4;k++){const w=component(weight,i,k);if(w>0)entries.push([component(index,i,k),w])}
  const out=new Map(),add=(b,w)=>out.set(b,(out.get(b)||0)+w);
  for(const [b,w] of entries){const toChest=limb.has(b)?centre:0,toHead=Math.min(1-toChest,shoulders.has(b)?face:0);add(chest,w*toChest);add(head,w*toHead);add(b,w*(1-toChest-toHead))}
  const sorted=[...out.entries()].filter(e=>e[1]>1e-4).sort((p,q)=>q[1]-p[1]).slice(0,4),total=sorted.reduce((s2,e)=>s2+e[1],0)||1;
  for(let k=0;k<4;k++){const e=sorted[k];index.setComponent(i,k,e?e[0]:0);weight.setComponent(i,k,e?e[1]/total:0)}moved++}
 for(const name of ['position','skinIndex','skinWeight'])geometry.attributes[name].needsUpdate=true;geometry.computeBoundingBox();geometry.computeBoundingSphere();return moved}
async function loadSniperHead(){
 if(!sniperHeadLoad)sniperHeadLoad=stallLoad(new GLTFLoader(),'./generated_models/enemy_sniper_head.glb').then(gltf=>gltf.scene).catch(error=>{console.warn('Optional sniper head asset unavailable',error);return null});
 return sniperHeadLoad;
}
// Thruster nozzles per model (2026-10-31 user: review where every machine's verniers fire from). Measured on each model by casting rays at its back:
// two at the lower rear edge of the backpack (on the chest bone) and one on the back of each calf (on the shin bone), with the flame direction, all in bone space
// so they ride the pose. Order: pack left, pack right, calf left, calf right. Without an entry the old offsets are used.
// Walk clip rate (2026-12-12 stride match). A planted foot needs clip rate = body speed / S, where S is the speed the walk clip covers at rate 1.
// S is the clip's own value per machine (measured from the foot/body displacement ratio at 25% and 50% stick, tools/check/foot_slip.py;
// docs/design/2026-12-12-gait-stride-match.md). The old single 9.5 for every machine left the feet sliding forward at 50-75% stick (ratio +0.15..+0.28)
// and the 0.6 rate floor left them sliding backward at 25% (-0.15..-0.6). Machines without a measured S keep 9.5 and the 0.6 floor; the run clip is untouched (not measured).
export const WALK_STRIDE_SPEED={standard:7.1,reclaimed:7.1,support:7.1,lynx:8,bastion:8.1,kestrel:8.8};
const walkStrideSpeed=unit=>WALK_STRIDE_SPEED[unit.frame]||9.5,walkRateFloor=(unit,name)=>name==='walk'&&WALK_STRIDE_SPEED[unit.frame]?.35:.6;
const NOZZLES={juggernaut:[['Spine',[-.1,-.14,-.31],[0,-.12,-1]],['Spine',[.1,-.14,-.31],[0,-.12,-1]]],"ally":[["Spine",[8.99,-6.76,-32.83],[0.01,-0.51,-0.86]],["Spine",[-7.73,-6.49,-33.1],[0.01,-0.51,-0.86]],["LeftLeg",[-3.06,39.5,17.66],[-0.19,0.93,0.33]],["RightLeg",[3.45,37.98,18.15],[0.21,0.92,0.34]]],"kestrel":[["Spine",[10.48,-0.18,-27.45],[0.01,-0.46,-0.89]],["Spine",[-9.27,0.13,-27.8],[0.01,-0.46,-0.89]],["LeftLeg",[-1.73,43.05,11.21],[-0.14,0.98,0.14]],["RightLeg",[1.43,42.09,10.3],[0.12,0.98,0.13]]],"bastion":[["Spine",[7.36,-0.91,-50.17],[-0.01,-0.45,-0.89]],["Spine",[-7.5,-1.12,-50.11],[-0.01,-0.45,-0.89]],["LeftLeg",[-5.71,44.86,28.57],[-0.21,0.93,0.31]],["RightLeg",[5.8,44.26,28.53],[0.22,0.92,0.34]]],"lynx":[["Spine",[11.24,-5.94,-3.36],[-0.01,-0.43,-0.9]],["Spine",[-11.56,-6.28,-2.92],[-0.01,-0.43,-0.9]],["LeftLeg",[-2.15,33.5,15.65],[-0.18,0.8,0.57]],["RightLeg",[1.36,34.97,8.49],[0.18,0.91,0.38]]],"mole":[["Spine",[8.56,14.05,-61.14],[-0.02,-0.46,-0.89]],["Spine",[-15.78,12.66,-59.51],[-0.02,-0.46,-0.89]],["LeftLeg",[-6.14,37.73,30.95],[-0.24,0.86,0.45]],["RightLeg",[5.2,43.29,22.16],[0.24,0.94,0.25]]],"ground_ace":[["Spine",[8.96,-3.25,-37.32],[0.01,-0.43,-0.9]],["Spine",[-9.73,-2.59,-38.13],[0.01,-0.43,-0.9]],["LeftLeg",[-6.29,28.19,28.14],[-0.3,0.74,0.6]],["RightLeg",[3.33,36.65,13.46],[0.25,0.93,0.26]]],"legion":[["Spine",[3.71,1.54,-36.59],[-0.01,-0.3,-0.95]],["Spine",[-5.4,1.28,-36.34],[-0.01,-0.3,-0.95]],["LeftLeg",[-6.55,24.07,41.51],[-0.24,0.59,0.77]],["RightLeg",[6.57,28.79,41.36],[0.24,0.62,0.75]]]};
// Flames lean against the machine's travel (2026-11-01 user: the thrust should move a little with the direction of movement): the velocity in the
// machine's own frame, smoothed, tips every flame toward the opposite side (dashing forward pushes them back, strafing right pushes them left), up to ~35 deg.

// Dodge posture (2026-12-30 trial, learned from same-genre evade references):
// brace sink -> vernier burst with the whole body streamed along the dodge
// direction (lead leg tucked, trailing leg extended behind, free arm swung
// back, torso twisted into the move, head counter-leaning to keep the gaze),
// exhaust firing opposite the travel. Direction comes from evadePose
// lateral/depth (unit frame, forward = depth -1).
function applyEvadePosture(r,evade,bone){
 const k=T.MathUtils.clamp(evade.lean||0,0,1),sink=T.MathUtils.clamp(evade.sink||0,0,1);
 const lat=T.MathUtils.clamp(evade.lateral||0,-1,1),dep=T.MathUtils.clamp(evade.depth||0,-1,1);
 r.carrier.rotation.x=.38*dep*k;
 r.carrier.rotation.z=.42*lat*k; // carrier yaw is pi, so roll sign flips in world: +lat rolls the top toward +lat (travel), exhaust fires -lat
 r.carrier.rotation.y=Math.PI-.16*lat*k;
 const side=Math.abs(lat)>.3?(lat>0?'Right':'Left'):null;
 for(const name of ['Left','Right']){
  const lead=side===name,trail=side&&side!==name;
  const up=bone(name+'UpLeg'),leg=bone(name+'Leg'),foot=bone(name+'Foot');
  if(!up||!leg||!foot)continue;
  if(lead){up.rotateX(-.55*k-.3*sink);up.rotateZ((name==='Right'?-.28:.28)*k);leg.rotateX(1.15*k+.9*sink);foot.rotateX(-.45*k-.4*sink)}
  else if(trail){up.rotateX(.6*k-.3*sink);up.rotateZ((name==='Right'?.18:-.18)*k);leg.rotateX(.22*k+.9*sink);foot.rotateX(.55*k-.4*sink)}
  else if(dep>.3){ // backward dodge: body falls back, both legs stream
   // forward toward the enemy, toes pointed; landing plants the stagger
   const lead=name==='Left';
   up.rotateX((lead?-.85:-.45)*k-.3*sink);leg.rotateX((lead?.55:.95)*k+.9*sink);foot.rotateX((lead?.35:-.25)*k-.4*sink);
  }
  else{ // forward dodge: stagger along depth, legs stream opposite travel
   if(name==='Left'){up.rotateX(-.7*k-.3*sink);leg.rotateX(1.2*k+.9*sink);foot.rotateX(-.5*k-.4*sink)}
   else{up.rotateX(.65*k-.3*sink);leg.rotateX(.2*k+.9*sink);foot.rotateX(.6*k-.4*sink)}
  }
 }
 const spine=bone('Spine02')||bone('Spine01')||bone('Spine');
 if(spine){spine.rotateZ(.18*lat*k);spine.rotateY(.22*lat*k);spine.rotateX(.16*dep*k)}
 const head=bone('Head');
 if(head){head.rotateZ(-.14*lat*k);head.rotateY(-.18*lat*k);head.rotateX(-.1*dep*k)}
 const back=dep>.3?dep:0;
 const freeArm=bone('LeftArm'),freeFore=bone('LeftForeArm');
 if(freeArm){freeArm.rotateX((.75-1.35*back)*k);freeArm.rotateZ(-.4*Math.abs(lat)*k-.15*k)}
 if(freeFore)freeFore.rotateX(-.35*k);
 const gunArm=bone('RightArm'),gunFore=bone('RightForeArm');
 if(gunArm){gunArm.rotateX((-.3-.45*back)*k);gunArm.rotateZ(.25*lat*k)}
 if(gunFore)gunFore.rotateX(-.3*k);
}
// Vernier travel posture (2026-12-30 trial): the evade posture at half
// strength while boosting/hovering sideways or fore/aft. Body leans into
// the travel, exhaust (jetLean) tips opposite, legs stream, gaze stays.
// Evade itself is unchanged and stays twice as strong.
function applyTravelPosture(r,context,moving,hover,air,bone,dt){
 const vernier=T.MathUtils.clamp(Math.max(context.quickBoost||0,hover?.8:0,air?.6:0),0,1);
 const lat=T.MathUtils.clamp(context.strafe||0,-1,1),dep=-T.MathUtils.clamp(context.forward||0,-1,1);
 const dir=Math.hypot(lat,dep),want=(!context.evadePose&&context.meleePhase==null&&!context.fx&&!context.guard&&!context.hitReact&&moving>.08&&dir>.1)?vernier*Math.min(1,dir)*.5:0;
 r.travelPostureG=dt>0?T.MathUtils.damp(r.travelPostureG||0,want,7,dt):want;
 if(r.travelPostureG<.01||dir<.1)return;
 applyEvadePosture(r,{lean:r.travelPostureG,sink:0,lateral:lat/dir,depth:dep/dir},bone);
}
function sidestepExhaust(context){
 const pose=context.evadePose;
 return pose?new T.Vector3(-pose.lateral,-.24,-pose.depth).normalize():null;
}
function jetLean(unit,r,dt){const p=unit.g.getWorldPosition(new T.Vector3());r.jetLean||=new T.Vector3();
 if(r.jetPrev&&dt>0){const v=p.clone().sub(r.jetPrev).divideScalar(dt).applyQuaternion(unit.g.getWorldQuaternion(new T.Quaternion()).invert());v.y*=.5;const speed=v.length(),target=speed>.8&&speed<400?v.multiplyScalar(-Math.min(1,speed/32)*.7/speed):new T.Vector3();r.jetLean.lerp(target,1-Math.exp(-dt*7))}
 (r.jetPrev||=new T.Vector3()).copy(p);return r.jetLean}
// Boost flames come from the shared vernier-flame part (2026-12-30 user: the nozzle fire looked
// polygonal on every machine; variant B soft crossed planes). No flame image is loaded any more,
// so there is no hard-edged fallback while art streams in. setEffectArt stays as a no-op for callers.
export function setEffectArt(){}
function flameGeometry(T,width=1){return globalThis.VernierFlame.geometry(T,width)}
// The older hover jets (two cones under the backpack) get the same flame image: one shared geometry and material for every machine.
let legacyFlame=null;
function artJet(jet){legacyFlame||={geometry:flameGeometry(T,.95),material:jetMaterial(T,0x4f9dff)};
 for(const child of jet.children)child.visible=false;const flame=new T.Mesh(legacyFlame.geometry,legacyFlame.material);flame.rotation.z=Math.PI;flame.scale.set(1,3,1);flame.position.y=.15;flame.frustumCulled=false;flame.renderOrder=3;jet.add(flame);jet.userData.flameArt=flame}
// Stand-ins with the flame materials, rendered once by the shader warm-up so the first boost never compiles a shader mid-battle.
let flameWarm=null;
export function flameWarmRoots(){if(!flameWarm){const jets=new T.InstancedMesh(flameGeometry(T,1),jetMaterial(T,0xffffff),1);jets.setColorAt(0,new T.Color(0xffffff));jets.name='warm flame jets';const legacy=new T.Group();legacy.name='warm hover flame';artJet(legacy);flameWarm=[jets,legacy]}return flameWarm}
function jetFlicker(t,i=0){return 1+.07*Math.sin(t*43+i*2.4)+.05*Math.sin(t*71+i*5.1)+.03*Math.sin(t*23+i*1.3)}
function jetMaterial(T,color){return globalThis.VernierFlame.material(T,color)}
export async function loadLegionRig(){
 if(assets)return assets;
 if(!legionLoad)legionLoad=Promise.all([loadRig('legion'),loadSniperHead()]).then(([rig,head])=>{assets=rig;sniperHeadAsset=head;return rig}).catch(error=>{legionLoad=null;throw error});
 return legionLoad;
}
export async function loadAllyRig(){return allyAssets||=(await loadRig('ally'))}
export async function loadExpansionRigs(frames=['kestrel','bastion','mole','lynx','grendel']){const result={};for(const frame of frames){try{expansionAssets[frame]||=frame==='grendel'?grendelSource(T,await stallLoad(new GLTFLoader(),'./generated_models/grendel_rigged_game.glb')):await loadRig(frame);expansionAssets[frame].frame=frame;result[frame]='ready'}catch(error){result[frame]='failed';console.error('Expansion rig load failed: '+frame,error)}}return result}
const specialLoads={};
export function specialEnemyRigState(){return Object.fromEntries(['ground_ace','space_heavy','juggernaut','carlo'].map(k=>[k,expansionAssets[k]?'ready':specialLoads[k]?'loading':'idle']))}
export async function loadSpecialEnemyRig(frame){
 if(!['ground_ace','space_heavy','juggernaut','carlo'].includes(frame))throw Error('Unknown special enemy');
 if(expansionAssets[frame])return expansionAssets[frame];
 if(specialLoads[frame])return specialLoads[frame];
 specialLoads[frame]=(async()=>{let loaded;if(frame==='carlo')loaded=await loadRig('kestrel');else if(frame==='ground_ace')loaded=await loadRig(frame);else if(frame==='juggernaut')loaded=await loadRig('bork_user_design',true,{basePath:'./generated_models/bork_user_design_rigged_matte.glb',motionPrefix:'juggernaut'});else{
  const gltf=await stallLoad(new GLTFLoader(),'./generated_models/space_heavy_rigged_game.glb');let skin;gltf.scene.traverse(o=>{if(o.isSkinnedMesh)skin=o});if(!skin||skin.skeleton.bones.length!==24)throw Error('Invalid heavy skeleton');
  rebindHeavyJointFrames(T,skin);
  const clips=gltf.animations.map(c=>c.clone());for(const clip of clips)for(const track of clip.tracks)if(track.name==='Hips.position'){const x=track.values[0],z=track.values[2];for(let i=0;i<track.values.length;i+=3){track.values[i]=x;track.values[i+2]=z}}
  for(const name of ['idle','walk','run','space_idle','space_dash','shoot','missiles'])if(!clips.some(c=>c.name===name))throw Error('Missing heavy animation '+name);
  const start=new T.AnimationMixer(gltf.scene);start.clipAction(clips.find(c=>c.name==='space_idle')).play();start.update(0);gltf.scene.updateMatrixWorld(true);skin.skeleton.update();loaded={base:gltf.scene,clips};
 }loaded.frame=frame;expansionAssets[frame]=loaded;return loaded})().catch(error=>{delete specialLoads[frame];throw error});return specialLoads[frame];
}
// Mission entry prepares each enemy anatomy before any fighting starts. Loading a
// GLB alone does not prepare its bounds, closed hands or contact cells.
export function prepareEnemyRig(frame){
 const source=expansionAssets[frame]||(frame==='reclaimed'?allyAssets:['ground_ace','space_heavy','juggernaut','carlo'].includes(frame)?null:assets);
 if(!source)return false;
 if(preparationFor(source,frame).ready)return true;
 const root=new T.Group(),visual=new T.Group();root.add(visual);root.userData.visual=visual;
 const unit={g:root,frame,enemy:false,parts:Object.fromEntries(['head','left','right'].map(part=>[part,{nodes:[]}]))};
 try{attachLegionRig(unit,source);return true}finally{disposeLegionRig(unit)}
}
// Keep a representative body + loadout alive for GPU shader/texture preparation.
// CPU preparation alone cannot upload a boss which arrives after the first wave.
const enemyRenderWarmUnits=new Map();
export function enemyRenderWarmups(frames=[]){
 const wanted=new Set(frames);
 for(const [key,unit]of enemyRenderWarmUnits)if(!wanted.has(key)){disposeLegionRig(unit);enemyRenderWarmUnits.delete(key)}
 for(const key of wanted){
  if(enemyRenderWarmUnits.has(key))continue;
  // 'frame#sniper' (2026-12-17): the MORTAR role (ai 'sniper') mounts the sniper camera, whose lens turret is double-sided, so its
  // body and turret need their own shader programs. Measured on production stage 2: unprepared, the first MORTAR of the second
  // wave cost a 0.45-0.49 s frame about 54 s in; prepared here at the sortie, that frame stays at normal length.
  const [frame,variant]=key.split('#');
  const source=expansionAssets[frame]||(frame==='reclaimed'?allyAssets:['ground_ace','space_heavy','juggernaut','carlo'].includes(frame)?null:assets);if(!source)continue;
  const special=['ground_ace','space_heavy','juggernaut','carlo'].includes(frame),g=new T.Group();g.userData.visual=new T.Group();g.add(g.userData.visual);g.name='enemy GPU preparation / '+frame;
  const unit={g,frame,id:special?'AZURE-01':'warm-'+frame,enemy:true,isAce:special,role:frame==='mole'||frame==='juggernaut'?'close':'guard',dualWield:special,dualMeleeOnly:special,meleeVariant:frame==='mole'?'machete':frame==='juggernaut'?'long_axe':'knife',booster:frame==='carlo'?'high_mobility_vernier':undefined,loadout:frame==='carlo'?[5]:frame==='space_heavy'?[3,5,7]:frame==='ground_ace'?[0,1,3,5,7]:frame==='reclaimed'?[1,4]:[0,1,3,4],parts:Object.fromEntries(['head','left','right'].map(part=>[part,{hp:100,max:100,nodes:[]}]))};
  if(variant==='sniper'){unit.ai='sniper';unit.role='support';unit.id='warm-'+key}
  try{attachLegionRig(unit,source);attachEquipment(unit);if(variant==='sniper')for(let i=0;i<3;i++)updateLegionRig(unit,1/30,true,false,0,{});enemyRenderWarmUnits.set(key,unit)}catch(error){disposeLegionRig(unit);throw error}
 }
 for(const unit of enemyRenderWarmUnits.values())if(['ground_ace','space_heavy','juggernaut'].includes(unit.frame)){unit.heavyBoost=true;updateLegionRig(unit,0,true,unit.frame==='space_heavy',0,{space:unit.frame==='space_heavy',weapon:unit.frame==='juggernaut'?4:5,meleePhase:.45,quickBoost:1});unit.heavyBoost=false}
 return [...enemyRenderWarmUnits.values()].map(unit=>unit.g);
}
// Squad numbers (2026-10-31 user: a white number on each Shrike's chest or shoulder makes them easy to tell apart): SHRIKE 1 is the player, 2 is CAIRN, 3 is LYRA.
// One flat decal on the upper chest and one on the back, found by casting rays at the actual armour of whichever frame is worn, parented to the torso bone so it follows every pose.
// The glyph textures, materials and the quad are shared and created once, so repeated sorties allocate nothing new.
/* The number on a squad machine is the one in its callsign (A-01 -> 01, LYRA-02 -> 02, CAIRN-03 -> 03); a hand-kept table had LYRA and CAIRN swapped (2026-12-10). */
export function squadNumber(id){const m=/^(?:A|LYRA|CAIRN)-(\d{2})$/.exec(id||'');return m?m[1]:null}
const SQUAD_NUMBERS=new Proxy({},{get:(_,id)=>squadNumber(id)}),NUMBER_SPOTS={default:{front:[1.2,1.2],back:[0,.5]},kestrel:{front:[0,.35],back:[0,.35]},bastion:{front:[0,.7],back:[0,1.05]},lynx:{front:[.35,1.05],back:[0,.35]}},numberMaterials=new Map(),FRONT_FALLBACKS=[[1.2,.9],[-1.2,1.2],[0,1.3],[0,1],[.6,1.6]],BACK_FALLBACKS=[[0,1.3],[.9,1.6],[-.9,1.6],[0,2.1],[0,2.8]];let numberQuad=null;
function numberMaterial(digit){let m=numberMaterials.get(digit);if(!m){const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d');g.font='bold 100px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#ffffff';g.fillText(digit,128,68);
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;m=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6});numberMaterials.set(digit,m)}return m}
// The squad number also rides on the shield's outer face (Blue Destiny style "01"), which is always in view from behind; the pilot's own pack covers the torso's back.
function addShieldNumber(unit,model){const digit=SQUAD_NUMBERS[unit?.id];if(!digit||unit.enemy||!model.userData.singleShell)return;
 if(!numberQuad)numberQuad=new T.PlaneGeometry(1,1);
 const mesh=new T.Mesh(numberQuad,numberMaterial(digit));mesh.name='squad number shield';mesh.visible=SHOW_SQUAD_NUMBERS;mesh.userData.paintDecal=true;mesh.renderOrder=3;mesh.frustumCulled=false;if(model.userData.longShield){const b=model.userData.bounds;mesh.scale.set(1.25,.62,1);mesh.position.set(0,b.min.y+(b.max.y-b.min.y)*.42,b.max.z+.02)}else{mesh.scale.set(.66,.33,1);mesh.position.set(0,.2,.345)}model.add(mesh)}
// The mass-produced enemies read as lumps: their elbows, wrists, knees and ankles are buried in the armour. A dark joint ring (sized to the limb it sits on, hung on the bone) is wrapped
// round each so the joints show and bend like joints (2026-10-31 user). Built once per rig from the posed body mesh; a failure only skips the rings.
const JOINT_RINGS=[['LeftForeArm','LeftArm',.14,1.1],['RightForeArm','RightArm',.14,1.1],['LeftHand','LeftForeArm',.11,1.08],['RightHand','RightForeArm',.11,1.08],['LeftLeg','LeftUpLeg',.15,1.1],['RightLeg','RightUpLeg',.15,1.1],['LeftFoot','LeftLeg',.12,1.08],['RightFoot','RightLeg',.12,1.08]];
let jointRingMaterial=null;
const jointRingTemplates=new WeakMap();
function addJointRings(unit,rig,prepared){
 const skin=rig.skin,geo=skin.geometry,index=geo.attributes.skinIndex,weight=geo.attributes.skinWeight,position=geo.attributes.position,count=position.count,bones=skin.skeleton.bones,inverses=skin.skeleton.boneInverses;
 const cached=jointRingTemplates.get(prepared);if(cached){rig.jointRings=[];for(const t of cached){const bone=skin.skeleton.getBoneByName(t.name);if(!bone)continue;const mesh=new T.Mesh(new T.CylinderGeometry(t.radius,t.radius,t.height,12,1,false),jointRingMaterial);mesh.name='joint ring '+t.name;mesh.position.fromArray(t.position);mesh.quaternion.fromArray(t.quaternion);mesh.scale.fromArray(t.scale);mesh.frustumCulled=false;bone.add(mesh);rig.jointRings.push(mesh)}return}
 unit.g.updateMatrixWorld(true);skin.skeleton.update();for(const b of bones)b.updateWorldMatrix(true,false);
 const byName=new Map(bones.map((b,i)=>[b.name,i])),world=new Map(),bindAt=i=>new T.Vector3().setFromMatrixPosition(new T.Matrix4().copy(inverses[i]).invert());
 const posed=i=>{let p=world.get(i);if(!p){p=skin.getVertexPosition(i,new T.Vector3()).applyMatrix4(skin.matrixWorld);world.set(i,p)}return p};
 const dominant=i=>{let best=0,bw=-1;for(let k=0;k<4;k++){const w=component(weight,i,k);if(w>bw){bw=w;best=component(index,i,k)}}return best};
 jointRingMaterial||=new T.MeshStandardMaterial({color:0x14181b,metalness:.55,roughness:.5,flatShading:true});
 rig.jointRings=[];const templates=[];
 for(const [name,parentName,thickness,grow] of JOINT_RINGS){
  const bi=byName.get(name),pi=byName.get(parentName),bone=bones[bi],parent=bones[pi];if(!bone||!parent)continue;
  const joint=bone.getWorldPosition(new T.Vector3()),axis=joint.clone().sub(parent.getWorldPosition(new T.Vector3())),length=axis.length();if(length<1e-3)continue;axis.divideScalar(length);
  // Only the vertices near the joint in the bind pose are skinned (the whole mesh is 30,000 vertices and this runs for every enemy at start-up).
  const jb=bindAt(bi),bindLength=jb.distanceTo(bindAt(pi)),reach=bindLength*.8,ids=new Set([bi,pi]),spread=[],half=length*thickness*.6,v=new T.Vector3(),q=new T.Vector3();
  for(let i=0;i<count;i++){q.fromBufferAttribute(position,i);if(q.distanceTo(jb)>reach||!ids.has(dominant(i)))continue;v.copy(posed(i)).sub(joint);const along=v.dot(axis);if(Math.abs(along)>half)continue;const radial=v.addScaledVector(axis,-along).length();if(radial<length*.5)spread.push(radial)}
  if(spread.length<20)continue;spread.sort((x,y)=>x-y);const radius=spread[Math.floor(spread.length*.5)]*grow,height=length*thickness;
  const geometry=new T.CylinderGeometry(radius,radius,height,12,1,false),quaternion=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis),local=new T.Matrix4().copy(bone.matrixWorld).invert().multiply(new T.Matrix4().compose(joint,quaternion,new T.Vector3(1,1,1)));
  const mesh=new T.Mesh(geometry,jointRingMaterial);mesh.name='joint ring '+name;local.decompose(mesh.position,mesh.quaternion,mesh.scale);mesh.matrixAutoUpdate=true;mesh.frustumCulled=false;bone.add(mesh);rig.jointRings.push(mesh);templates.push({name,radius,height,position:mesh.position.toArray(),quaternion:mesh.quaternion.toArray(),scale:mesh.scale.toArray()})}
 jointRingTemplates.set(prepared,templates);
}
// The number is a thin grid laid over the armour: every grid point is dropped onto the plate that is actually on top there (rays against the posed body mesh) and
// lifted a hair off it, so the number follows the plate's curve and steps instead of hanging over it as a flat card (2026-10-31 user: it looked floating).
function numberDecal(skin,bone,found,digit,world=new Map()){
 const W=1.24,H=.62,COLS=12,ROWS=5,LIFT=.03,geo=skin.geometry,index=geo.index,body=geo.groups.find(g=>g.materialIndex===0);if(!index||!body)return null;
 const n=found.normal.clone().normalize(),right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),n).normalize(),up=new T.Vector3().crossVectors(n,right).normalize();
 const vw=i=>{let p=world.get(i);if(!p){p=skin.getVertexPosition(i,new T.Vector3()).applyMatrix4(skin.matrixWorld);world.set(i,p)}return p};
 const near=[];for(let i=body.start;i<body.start+body.count;i+=3){const t=[vw(index.getX(i)),vw(index.getX(i+1)),vw(index.getX(i+2))];if(t.some(p=>p.distanceTo(found.point)<2.2))near.push(t)}
 const ray=new T.Ray(),hit=new T.Vector3(),inverse=new T.Matrix4().copy(bone.matrixWorld).invert(),positions=[],uvs=[];let landed=0;
 for(let j=0;j<=ROWS;j++)for(let i=0;i<=COLS;i++){
  const u=(i/COLS-.5)*W,v=(j/ROWS-.5)*H,spot=found.point.clone().addScaledVector(right,u).addScaledVector(up,v);
  ray.set(spot.clone().addScaledVector(n,2.5),n.clone().negate());let best=null,bestDistance=Infinity;
  for(const [a,b2,c] of near){const point=ray.intersectTriangle(a,b2,c,true,hit);if(point){const d=point.distanceTo(ray.origin);if(d<bestDistance){bestDistance=d;best=point.clone()}}}
  if(best&&Math.abs(best.clone().sub(found.point).dot(n))<.9)landed++;else best=spot;
  positions.push(...best.addScaledVector(n,LIFT).applyMatrix4(inverse).toArray());uvs.push(i/COLS,j/ROWS)}
 if(landed<(COLS+1)*(ROWS+1)*.4)return null;
 const indices=[];for(let j=0;j<ROWS;j++)for(let i=0;i<COLS;i++){const a=j*(COLS+1)+i,b2=a+1,c=a+COLS+1,d=c+1;indices.push(a,b2,c,b2,d,c)}
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,numberMaterial(digit));mesh.renderOrder=3;mesh.frustumCulled=false;bone.add(mesh);return mesh}
const NUMBER_DECALS=new Map();
// The skinned mesh posed once into world space as a plain mesh. A ray at a SkinnedMesh skins all three corners of every
// triangle it tests, so the placement search paid that on each of its rays; posing every vertex once and casting at the
// copy finds the same faces (same index, groups and materials) for one skinning pass.
function posedSnapshot(skin){
 const geo=skin.geometry,count=geo.attributes.position.count,array=new Float32Array(count*3),v=new T.Vector3();
 for(let i=0;i<count;i++){skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld);array[i*3]=v.x;array[i*3+1]=v.y;array[i*3+2]=v.z}
 const copy=new T.BufferGeometry();copy.setAttribute('position',new T.BufferAttribute(array,3));copy.setIndex(geo.index);for(const g of geo.groups)copy.addGroup(g.start,g.count,g.materialIndex);
 const mesh=new T.Mesh(copy,skin.material);mesh.matrixAutoUpdate=false;mesh.updateMatrixWorld(true);
 const world={get:i=>new T.Vector3(array[i*3],array[i*3+1],array[i*3+2]),set(){}};
 return {mesh,world};
}
// 2026-12-19 user: the squad numbers look tacky, so they are not shown. They are still built and cached as before (#443), only hidden.
const SHOW_SQUAD_NUMBERS=false;
function addSquadNumber(unit,rig){
 const digit=SQUAD_NUMBERS[unit?.id];if(!digit||!rig?.skin||unit.enemy)return;
 const skin=rig.skin,bone=skin.skeleton.getBoneByName('Spine02');if(!bone||!skin.parent)return;
 // The decal is built in the torso bone's own space at the spawn pose, so every machine of the same frame and mesh gets
 // the same shape: reuse it instead of casting rays at the skinned mesh again (each search costs one skinning pass,
 // even after posedSnapshot). Only the digit's material differs.
 const cacheKey=(unit.frame||'default')+'|'+skin.geometry.attributes.position.count,cached=NUMBER_DECALS.get(cacheKey);
 if(cached){rig.numbers=[];for(const c of cached){const mesh=new T.Mesh(c.geometry,numberMaterial(digit));mesh.renderOrder=3;mesh.frustumCulled=false;mesh.name=c.name;mesh.visible=SHOW_SQUAD_NUMBERS;bone.add(mesh);rig.numbers.push(mesh)}return}
 unit.g.updateMatrixWorld(true);skin.skeleton.update();bone.updateWorldMatrix(true,false);
 const origin=bone.getWorldPosition(new T.Vector3()),facing=new T.Vector3(0,0,-1).applyQuaternion(unit.g.getWorldQuaternion(new T.Quaternion())).setY(0).normalize(),side=new T.Vector3().crossVectors(new T.Vector3(0,1,0),facing).normalize();
 const raycaster=new T.Raycaster(),posed=posedSnapshot(skin);
 // Where on each frame the number sits (metres right of and above the torso bone), kept clear of boxy gear by casting rays at the real armour; only body-plate hits count.
 const spots=NUMBER_SPOTS[unit.frame]||NUMBER_SPOTS.default;
 function find(direction,[wantSide,wantUp]){const target=origin.clone().addScaledVector(side,wantSide).add(new T.Vector3(0,wantUp,0));raycaster.set(target.clone().addScaledVector(direction,-8),direction);raycaster.far=16;
  const hit=raycaster.intersectObject(posed.mesh,false)[0];if(!hit?.face||hit.face.materialIndex!==0)return null;const normal=hit.face.normal.clone();if(-normal.dot(direction)<.7)return null;return{point:hit.point.clone(),normal}}
 const behind=facing.clone().negate(),placements=[['front',[spots.front,...FRONT_FALLBACKS].reduce((hit,spot)=>hit||find(facing,spot),null)],['back',[spots.back,...BACK_FALLBACKS].reduce((hit,spot)=>hit||find(behind,spot),null)]];
 rig.numbers=[];
 for(const [name,found] of placements){if(!found)continue;const mesh=numberDecal(skin,bone,found,digit,posed.world);if(!mesh)continue;mesh.name='squad number '+name;mesh.visible=SHOW_SQUAD_NUMBERS;rig.numbers.push(mesh)}
 NUMBER_DECALS.set(cacheKey,rig.numbers.map(m=>({name:m.name,geometry:m.geometry})));
}
export function attachAllyRig(unit){const rig=attachLegionRig(unit,expansionAssets[unit.frame]||allyAssets);rig.friendly=true;try{addSquadNumber(unit,rig)}catch(error){console.warn('squad number skipped',error)}return rig}
// A fixed cinematic pool, prepared with the sortie's shaders/bone textures.
// These actors never enter units/targets/allies or the combat reward roster.
// The regular army's machines are painted like the machines of the series that stage is modelled on (2026-10-31 user: they looked like unpainted plastic kits): pale grey-green limbs and
// plating, dark olive panels and joints, a red chest, a glowing visor, with the original shading kept through the luminance. Regions come from the model's own bind-pose position.
// Regular-army (Federation) paint for the event movies, after the GM in the reference footage (2026-10-31 user: the regular army looked like an unpainted kit and
// odd above the shoulders): white armour plates, dark grey frame, a red chest block and a green goggle visor. The machine faces local -Z; the geometry is about 1.9 tall.
function paintRegularArmy(material){material.color.set('#ffffff');material.roughness=.62;material.metalness=.1;material.customProgramCacheKey=()=> 'regular-army-gm-v3';
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vArmyPos;').replace('#include <begin_vertex>','#include <begin_vertex>\n vArmyPos=position;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vArmyPos;\nfloat armyVisor=0.;').replace('#include <map_fragment>',`#include <map_fragment>
   float armyTone=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
   // The base colours stay (white limbs, red chest); the dark navy armour becomes the Federation ground-type maroon, the visor a green goggle.
   float armyNavy=smoothstep(.0,.06,diffuseColor.b-diffuseColor.r)*(1.-smoothstep(.3,.5,armyTone));
   vec3 armyPaint=mix(diffuseColor.rgb*vec3(1.02,1.0,.97),vec3(.42,.075,.065)*(.55+armyTone*2.2),armyNavy);
   float ax=abs(vArmyPos.x),ay=vArmyPos.y,armyHead=smoothstep(1.6,1.64,ay)*(1.-smoothstep(.15,.19,ax));
   armyPaint=mix(armyPaint,vec3(.8,.8,.79)*(.7+armyTone*.6),armyHead*armyNavy);
   armyVisor=smoothstep(1.68,1.7,ay)*(1.-smoothstep(1.74,1.76,ay))*(1.-smoothstep(.085,.105,ax))*smoothstep(.04,.1,vArmyPos.z);
   armyPaint=mix(armyPaint,vec3(.1,.5,.22),armyVisor);
   diffuseColor.rgb=armyPaint;`).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(.15,.9,.4)*armyVisor*.55;');
 }}
let regularArmyPool=null;
export function regularArmyActors(){
 if(regularArmyPool){if(longShieldReady())for(const u of regularArmyPool)if(!u.g.userData.skinnedLegion.equipment.shield)attachEquipment(u);/* built while the shield was missing: add it once it arrived */return regularArmyPool}if(!allyAssets||!equipmentAssets.mg)return [];
 regularArmyPool=Array.from({length:3},(_,i)=>{const g=new T.Group();g.userData.visual=new T.Group();g.add(g.userData.visual);g.name='regular-army-cinematic-'+(i+1);
  const unit={g,id:'REGULAR-'+(i+1),frame:'standard',enemy:false,role:'rifleman',hp:100,max:100,loadout:[0],dualWield:false,parts:Object.fromEntries(['head','left','right'].map(p=>[p,{hp:100,max:100,nodes:[]}]))};
  const rig=attachAllyRig(unit);for(const material of rig.skin.material){paintRegularArmy(material)}
  attachEquipment(unit);setEquipmentWeapon(unit,0);return unit;
 });return regularArmyPool;
}
function partitionSkin(mesh,prepared,frame){
 let geo=(prepared.geometry||mesh.geometry).clone();
 if(!prepared.geometry&&frame!=='grendel')prepared.mechanicalWeights=separateShoulderWeights(T,mesh,geo);
 if(!prepared.geometry&&frame==='space_heavy'){const cap=rebindHeavyShoulderArmour(T,mesh,geo);geo=cap.geometry;prepared.heavyShoulderVertices=cap.moved}
 if(!prepared.geometry&&['space_heavy','juggernaut'].includes(frame)){assignShoulderArmourWeights(mesh,geo);if(frame==='juggernaut'){geo=rebindJuggernautShoulderArmour(T,mesh,geo);geo=rigidJuggernautBackPods(T,mesh,geo).geometry}const plates=rigidifyArmInterfaces(T,mesh,geo);geo=plates.geometry;prepared.rigidArmFaces=plates.moved}
 const skinIndex=geo.getAttribute('skinIndex'),weights=geo.getAttribute('skinWeight');
 const buckets=[[],[],[],[]],bones=mesh.skeleton.bones,part=bone=>/^Head|^head|^neck/.test(bone)?1:/^Left(Shoulder|Arm|ForeArm|Hand)/.test(bone)?2:/^Right(Shoulder|Arm|ForeArm|Hand)/.test(bone)?3:0;
 // 2026-12-09: most arm and head armour is weighted to the torso bones, so breaking a part hid almost nothing. Torso-weighted faces outside the torso width and
 // above the hands go to the arm on that side; faces on the neck line inside it go to the head. Zones come from the bind-pose bone positions (works for every frame).
 const restAt=name=>{const i=bones.findIndex(b=>b.name===name);return i<0?null:new T.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert())};
 const zoneArm=restAt('LeftArm'),zoneHand=restAt('LeftHand'),zoneHead=restAt('Head'),zoneNeck=restAt('neck')||zoneHead;
 const zones=zoneArm&&zoneHand&&zoneHead?(()=>{const half=Math.abs(zoneArm.x)*.72,low=zoneHand.y-.15,high=zoneNeck.y+.3,neck=zoneNeck.y+.03;return c=>{const ax=Math.abs(c.x);if(ax>half&&c.y>low&&c.y<high)return c.x>0?2:3;if(ax<=half&&c.y>neck&&Math.hypot(c.z-zoneHead.z,ax)<.3)return 1;return 0}})():null;
 const categories=bones.map(b=>part(b.name)),index=geo.index,count=index?index.count:geo.attributes.position.count;
 if(!prepared.geometry){for(let i=0;i<count;i+=3){const vertices=[0,1,2].map(j=>index?index.getX(i+j):i+j),score=[0,0,0,0];for(const v of vertices)for(let k=0;k<4;k++)score[categories[component(skinIndex,v,k)]??0]+=component(weights,v,k);let selected=0;for(let k=1;k<4;k++)if(score[k]>score[selected])selected=k;if(frame==='grendel'){const c=new T.Vector3();for(const v of vertices)c.add(new T.Vector3().fromBufferAttribute(geo.attributes.position,v));c.multiplyScalar(1/3);selected=grendelPart(bones[component(skinIndex,vertices[0],0)].name,c)}else if(selected===0&&zones){const c=new T.Vector3();for(const v of vertices)c.add(new T.Vector3().fromBufferAttribute(geo.attributes.position,v));selected=zones(c.multiplyScalar(1/3))}buckets[selected].push(...vertices)}
 geo.clearGroups();const ordered=[];for(let i=0;i<4;i++){const start=ordered.length;for(const vertex of buckets[i])ordered.push(vertex);geo.addGroup(start,buckets[i].length,i)}geo.setIndex(ordered)}mesh.geometry=geo;
 const source=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;mesh.material=[0,1,2,3].map(()=>source.clone());mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
 return {head:mesh.material[1],left:mesh.material[2],right:mesh.material[3]};
}
export function attachLegionRig(unit,source=assets){
 source=expansionAssets[unit.frame]||source;
 if(!source)throw Error('Enemy rig not loaded');
 const prepared=preparationFor(source,unit.frame||source.frame||'standard');
 const visual=cloneSkeleton(source.base),carrier=new T.Group(),skeletons=[];visual.traverse(o=>{if(o.isSkinnedMesh)skeletons.push(o)});
 if(skeletons.length!==1)throw Error('Expected exactly one skinned enemy mesh');
 const skin=skeletons[0];let skeleton=skin.skeleton;const bone=name=>skeleton.getBoneByName(name);visual.updateMatrixWorld(true);skin.skeleton.update();const bounds=prepared.bounds||(prepared.bounds=new T.Box3().setFromObject(visual,true)),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
 if(size.y<=0)throw Error('Enemy rig bounds invalid');
 visual.position.sub(new T.Vector3(center.x,bounds.min.y,center.z));carrier.add(visual);carrier.scale.setScalar((unit.frame==='mole'?8.4:unit.frame==='bastion'?9.2:9)/size.y);carrier.rotation.y=Math.PI;unit.g.add(carrier);
 const previous=unit.g.userData.visual;previous.visible=false;
 if(['space_heavy','juggernaut'].includes(unit.frame)){addShoulderArmourJoints(T,skin);skeleton=skin.skeleton}
 const partMaterials=partitionSkin(skin,prepared,unit.frame);if(unit.enemy&&!['ground_ace','space_heavy','juggernaut'].includes(unit.frame)){const tint=unit.id==='AZURE-01'?'#638bc0':unit.ai==='flanker'?'#8195b2':unit.ai==='sniper'?'#c1c5a7':unit.ai==='guard'?'#c2b77b':'#ddc3ad';skin.material.forEach(m=>{m.color.multiply(new T.Color(tint));if(unit.id==='AZURE-01'){m.color.set('#ffffff');m.customProgramCacheKey=()=> 'legion-ace-navy-v1';m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 vec3 originalArmor=diffuseColor.rgb;
 bool redOptic=originalArmor.r>0.12 && originalArmor.r>originalArmor.g*2.8 && originalArmor.r>originalArmor.b*2.2;
 if(!redOptic){float value=dot(originalArmor,vec3(0.2126,0.7152,0.0722));float panel=smoothstep(0.02,0.14,originalArmor.r-originalArmor.b);diffuseColor.rgb=mix(vec3(0.025,0.055,0.12),vec3(0.045,0.17,0.38),panel)*(0.6+value*2.2);}
`)} }})
 // 2026-11-08 user: enemy sniper type in light blue and navy with dark grey joints. Bright plating -> light blue, the darker armour -> navy,
 // the darkest frame and joints -> dark grey; the red optic stays. Shading follows the original texture's luminance.
 if(unit.ai==='sniper'&&unit.id!=='AZURE-01')skin.material.forEach(m=>{m.color.set('#ffffff');m.customProgramCacheKey=()=> 'legion-sniper-blue-v5';m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 vec3 src=diffuseColor.rgb;bool optic=src.r>0.45&&src.g<src.r*0.18&&src.b<src.r*0.18;
 if(!optic){float v=dot(src,vec3(0.2126,0.7152,0.0722));float plate=smoothstep(0.07,0.13,v),dark=1.-smoothstep(0.03,0.065,v),navy=smoothstep(0.02,0.1,src.b-src.r)*(1.-smoothstep(0.16,0.3,v));
  vec3 sky=vec3(0.26,0.66,0.96)*(0.85+v*0.7),deep=vec3(0.02,0.05,0.16)*(0.9+v*2.2);vec3 c=mix(deep,sky,plate*(1.-navy));diffuseColor.rgb=mix(c,vec3(0.07,0.072,0.078)*(0.85+v*3.),dark);}
`)}})}if(unit.frame==='carlo')for(const m of skin.material){m.customProgramCacheKey=()=> 'carlo-crimson-armor-v1';m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 float brightness=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722));float painted=smoothstep(0.06,0.20,brightness);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.55,0.035,0.025)*(0.3+brightness*1.8),painted);
`)};m.roughness=.48;m.metalness=.5}
 if(unit.frame==='juggernaut')for(const m of skin.material){m.normalScale?.setScalar(.12);m.emissiveIntensity=0;m.metalnessMap=null;m.roughnessMap=null;m.metalness=0;m.roughness=1;m.envMapIntensity=0;}
 for(const part of ['head','left','right'])unit.parts[part].nodes.push(partMaterials[part]);
 soleShinRemap(unit,skin,skeleton,prepared);
 const neutralPose=skeleton.bones.map(b=>({position:b.position.clone(),quaternion:b.quaternion.clone()}));
 for(const c of source.clips)despikeClip(c);
 const mixer=new T.AnimationMixer(visual),actions=Object.fromEntries(source.clips.map(c=>[c.name,mixer.clipAction(c)]));actions.idle.play();mixer.update(0);
 const data=unit.g.userData;
 data.head=bone('Head');data.forearms=[bone('RightForeArm'),bone('LeftForeArm')];data.hands=[bone('RightHand'),bone('LeftHand')];data.torso=bone('Spine02');
 const footVertices=prepared.footVertices||[],indices=skin.geometry.getAttribute('skinIndex'),weights=skin.geometry.getAttribute('skinWeight');if(!prepared.footVertices)for(let i=0;i<indices.count;i++){let weight=0;for(let k=0;k<4;k++)if(/^(Left|Right)(Leg|Foot|ToeBase)$/.test(skeleton.bones[component(indices,i,k)]?.name||''))weight+=component(weights,i,k);if(weight>.35)footVertices.push(i)}const rig={neutralPose,model:source.prefix||null,frame:unit.frame||source.frame||'standard',carrier,visual,skin,mixer,actions,clip:'idle',parts:partMaterials,bones:skeleton.bones,restFoot:0,footVertices:prepared.footVertices||(prepared.footVertices=footVertices.filter((_,n)=>n%6===0)),updates:0};
 unit.g.updateMatrixWorld(true);rig.restFoot=Math.min(...['LeftToeBase','RightToeBase'].map(name=>unit.g.worldToLocal(bone(name).getWorldPosition(new T.Vector3())).y));
 rig.soleEdits=(prepared.soleShin||[]).length/4;setupStanceLevel(unit,rig);prepareMoleTerrainVertices(unit,rig,prepared);
 // Reuse the already-authored melee equipment, without another paid asset request.
 const sword=previous.getObjectByName('beam-saber__pivot');if(sword){previous.updateWorldMatrix(true,true);rig.weapon=sword.clone(true);rig.weapon.scale.copy(sword.getWorldScale(new T.Vector3()));rig.weapon.traverse(o=>{if(o.isMesh){o.visible=true;o.userData.lodDetail=false;o.material=o.material.clone();if(o.material.emissive?.getHex()>0){o.material.color.set('#db924b');o.material.emissive.set('#ed6c22');o.material.emissiveIntensity=.8}}});unit.g.add(rig.weapon)}
 data.skinnedLegion=rig;if(source.anatomy)rig.integralRifle={...source.anatomy,hand:bone('RightHand')};rig.handGripGeometry=prepared.handGripGeometry||(prepared.handGripGeometry=(source.closedHands||['ground_ace','space_heavy','juggernaut'].includes(unit.frame))?{}:closeHandGeometry(T,skin));
 // 2026-11-08 user: the replacement sniper head looked cheap; snipers now keep the normal head and wear the small retrofitted camera on the face (sniper_eye).
 if(false&&unit.enemy&&unit.ai==='sniper'&&sniperHeadAsset&&!unit.isAce&&unit.id!=='AZURE-01'&&!['ground_ace','space_heavy','juggernaut'].includes(unit.frame)){
  // The single-mesh reference rig cannot replace just its head geometry, so
  // hide that material group and mount this textured replacement on Head.
  // Geometry and textures stay shared; each enemy receives isolated materials
  // so one unit's head damage cannot hide another unit's part.
  const head=sniperHeadAsset.clone(true),headBone=bone('Head');
  head.name='enemy-sniper-head';head.scale.setScalar(13.5);head.position.set(0,16,1.5);
  head.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone()}});
  partMaterials.head.visible=false;headBone.add(head);rig.roleHead=head;unit.parts.head.nodes.push(head);
 }
 if(!prepared.geometry)prepared.geometry=skin.geometry.clone();
 if(!prepared.handGrips)prepared.handGrips=measureHandGrips(unit,rig);
 rig.handGrips=Object.fromEntries(Object.entries(prepared.handGrips).map(([side,grip])=>[side,{point:grip.point.clone(),rest:grip.rest.clone().normalize()}]));
 prepareMechanicalRig(T,unit,rig);
 if(unit.frame==='grendel'){rig.nativeClips=source.nativeClips;rig.grendelBladeBasis={};unit.g.updateMatrixWorld(true);rig.grendelAnkleRest=Object.fromEntries(['Left','Right'].map(side=>{const ankle=bone(side+'Foot').getWorldPosition(new T.Vector3());return[side,unit.g.worldToLocal(ankle).toArray()]}));rig.grendelRollFootRotation=Object.fromEntries(['Left','Right'].map(side=>[side,unit.g.getWorldQuaternion(new T.Quaternion()).invert().multiply(bone(side+'Foot').getWorldQuaternion(new T.Quaternion()))]));for(const side of ['Right','Left']){const hand=bone(side+'Hand'),fore=bone(side+'ForeArm'),axis=hand.getWorldPosition(new T.Vector3()).sub(fore.getWorldPosition(new T.Vector3())).normalize().applyQuaternion(hand.getWorldQuaternion(new T.Quaternion()).invert());rig.grendelBladeBasis[side]=new T.Quaternion().setFromUnitVectors(axis,new T.Vector3(-1,0,0));}NOZZLES.grendel||=grendelNozzles(T,skin);rig.grendelCollider=createGrendelCollider(T,unit,rig);rig.grendelRollSoles=Object.fromEntries(['Left','Right'].map(side=>{const inverse=bone(side+'Foot').matrixWorld.clone().invert(),unique=new Map();for(const piece of rig.grendelCollider.pieces)if(piece.bone.name===side+'Foot'||piece.bone.name===side+'ToeBase')for(const tri of piece.triangles)for(const v of tri){const point=v.clone().applyMatrix4(piece.bone.matrixWorld).applyMatrix4(inverse);unique.set(point.toArray().map(x=>x.toFixed(5)).join(','),point)}return[side,[...unique.values()]]}));unit.collisionRadius=3.8;}
 prepareInternalMissiles(unit,rig);
 rig.meleeRestPose=rig.bones.map(b=>({position:b.position.clone(),quaternion:b.quaternion.clone()}));
 rig.meleeArmor=window.MeleeContact.create(T,skin,undefined,prepared);if(unit.frame==='mole')addMoleOptic(unit,rig);
 if(unit.frame==='reclaimed'){skin.material.forEach(m=>{m.color.multiply(new T.Color('#a3b7a0'));weatherMaterial(m,skin.geometry)});const mark=new T.Group(),material=new T.MeshStandardMaterial({color:unit.enemy?0xd95738:0x91d6c2,emissive:unit.enemy?0x5a1608:0x163a32,roughness:.5});for(const side of [-1,1]){const stripe=new T.Mesh(new T.BoxGeometry(.58,.13,.08),material);stripe.position.x=side*.22;stripe.rotation.z=side*.5;mark.add(stripe)}rig.recoveryMark=mark;unit.g.add(mark);attachIronbackArmor(unit,rig)}// The replaced body is retained through userData for legacy repair/fallback
 // references, but must not be visited by every forced skeleton/IK matrix update.
 if(unit.enemy&&!['ground_ace','space_heavy','juggernaut'].includes(unit.frame)){try{addJointRings(unit,rig,prepared)}catch(error){console.warn('joint rings skipped',error)}}
 // Destruction size is fixed at attach (bind space): queueDestruction must not measure skinned meshes at
 // kill time (browser_all_stage_reinforcements counts per-vertex work on a kill).
 data.destroySize=[size.x*carrier.scale.x,size.y*carrier.scale.y,size.z*carrier.scale.z];
 previous.removeFromParent();prepared.ready=true;return rig;
}
// Grendel owns its lower-body motion. Human-rig foot-height corrections must not
// lift its already planted baked feet after the wrist targets have been solved.
function updateGrendel(unit,r,moving,hover,air,dt,context){
 r.grendelClock=(r.grendelClock||0)+Math.max(0,dt);r.mechanics.protractionBase={};
 resetMechanicalPose(r);
 r.carrier.position.set(0,0,0);r.carrier.rotation.set(context.space&&unit.melee?unit.melee.spacePitch||0:0,Math.PI,0);
 const roller=!!context.groundRoller&&!context.space&&!air;
 r.airPose=air||hover&&!roller;r.gunPoseInput={moving,hover:hover&&!roller,air,context};
 const melee=context.meleePhase!=null,phase=context.meleePhase??0,fx=context.fx;let pose=melee?meleePose(phase,unit,context.weapon??4):null;
 r.grendelRecovery=0;if(melee&&unit.melee?.combo){const c=unit.melee.combo,d=window.MeleeChoreography.resolve('grendel',c.weapon,c.variant,c.dual,c.strikes-1);r.grendelRecovery=T.MathUtils.smoothstep(phase*c.strikes-(c.strikes-1),Math.max(.78,(d?.activeEnd||.75)+.01),1);}
 const airborne=air||hover&&!roller,ranged=!!context.rangedAim&&!context.resultIdle,shooting=ranged&&[0,1,2,8].includes(context.weapon??r.selectedWeapon??0);
 /* Grendel's firing stance (2026-12-08): the shared firing-stance table never reaches this path, so a still shot bends the knees a little through the frame's own crouch clip, eased in and out like the cannon brace; off while walking, in melee, guarding or airborne. */
 {const want=shooting&&moving<=.08&&!melee&&!fx&&!context.hitReact&&!context.guard&&!airborne&&!context.space?1:0;r.fireBraceG=T.MathUtils.lerp(r.fireBraceG||0,want,dt>0?1-Math.exp(-dt*8):1)}
 let name='idle',sample=r.grendelClock;
 if(fx){name='death';sample=(r.nativeClips.death?.duration||2.2)*T.MathUtils.clamp(fx.kneel||fx.flail||fx.sprawl||0,0,1)}
 else if(context.hitReact){name='hit';sample=Math.min(r.nativeClips.hit.duration,context.hitReact.elapsed||0)}
 else if(melee){name='crouch';sample=r.nativeClips.crouch.duration*.3*(pose.plant||0)}
 else if(context.evadePose){name='crouch';sample=r.nativeClips.crouch.duration*.35*context.evadePose.sink}
 else if(roller&&!context.guard){name='crouch';sample=r.nativeClips.crouch.duration*.26}
 else if(airborne||context.crouch>0||context.guard){name=context.guard?'guard':'crouch';sample=r.nativeClips[name].duration*.35*(airborne?.6:context.guard?1:context.crouch)}
 else if(context.weapon===3&&moving<=.08&&(r.cannonReady||0)>.01){name='crouch';sample=r.nativeClips.crouch.duration*.25*r.cannonReady}
 else if(shooting&&moving<=.08&&(r.fireBraceG||0)>.01&&!(context.weapon===3&&(r.cannonReady||0)>.01)){name='crouch';sample=r.nativeClips.crouch.duration*.16*r.fireBraceG}
 else if(moving>.08){const speed=unit.g.userData.walkSpeed||6;r.grendelGaitClip=r.grendelGaitClip==='run'?(speed>10.5?'run':'walk'):(speed>13?'run':'walk');name=r.grendelGaitClip;const clipDuration=r.nativeClips[name].duration,stride=name==='run'?6.2:3.8,rate=T.MathUtils.clamp(speed*clipDuration/stride,.65,3.0);if(r.grendelGaitPhaseClip!==name){r.grendelGaitTime=0;r.grendelGaitPhaseClip=name}r.grendelGaitTime+=Math.max(0,dt)*rate*(context.forward<-.12?-1:1);sample=r.grendelGaitTime;r.grendelGaitRate=rate}
 else if(shooting){name='idle';sample=r.grendelClock}
 sampleGrendelNative(T,r,name,sample);if(melee)pose=meleePose(phase,unit,context.weapon??4);
 // Wanzers keep the weapon arm braced while the legs carry the gait. Grendel's
 // generated run also folds the chest too far forward, so keep its torso poised
 // and let the hips and legs carry the heavy stride instead.
 if(!melee&&!fx&&!context.hitReact&&!context.guard&&(shooting||moving>.08||airborne)){
  const idle=r.grendelIdlePose;
  if(idle)for(const side of ['Left','Right'])for(const part of ['Shoulder','Arm','ForeArm','Hand']){const b=r.skin.skeleton.getBoneByName(side+part),i=r.bones.indexOf(b),p=idle[i];if(b&&p){b.position.copy(p.position);b.quaternion.copy(p.quaternion)}}
  if(idle&&(name==='walk'||name==='run'))for(const part of ['Spine','Spine01','Spine02','Neck','Head']){const b=r.skin.skeleton.getBoneByName(part),i=r.bones.indexOf(b),p=idle[i];if(b&&p){b.position.copy(p.position);b.quaternion.copy(p.quaternion)}}
  unit.g.updateMatrixWorld(true);
  if(shooting){
   const aim=context.aim?.clone()||unit.g.localToWorld(new T.Vector3(0,5,-60)),arm=r.skin.skeleton.getBoneByName('RightArm'),fore=r.skin.skeleton.getBoneByName('RightForeArm'),hand=r.skin.skeleton.getBoneByName('RightHand'),shoulder=arm.getWorldPosition(new T.Vector3()),elbow=fore.getWorldPosition(new T.Vector3()),wrist=hand.getWorldPosition(new T.Vector3()),localShoulder=unit.g.worldToLocal(shoulder.clone()),direction=aim.sub(shoulder).normalize().applyQuaternion(unit.g.getWorldQuaternion(new T.Quaternion()).invert()),reach=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist),target=localShoulder.addScaledVector(direction,Math.min(reach*.80,reach-.18));
   target.x-=.38;target.y-=.22;
   poseMeleeArm(unit,{hand:target.toArray(),elbowPole:[.45,-.68,-.24]},'Right');
  }
 }
 // Standing fire: one foot forward, the other back (same as the other machines, 2026-12-09).
 if(name==='crouch'&&shooting&&(r.fireBraceG||0)>.01){const g=r.fireBraceG;for(const [side,up,lo] of [['Left',-.11,.04],['Right',.1,-.05]]){const u=r.skin.skeleton.getBoneByName(side+'UpLeg'),l=r.skin.skeleton.getBoneByName(side+'Leg');u?.rotateX(up*g);l?.rotateX(lo*g)}unit.g.updateMatrixWorld(true)}
 const groundedGait=!fx&&!context.hitReact&&!melee&&!airborne&&!context.guard&&!(context.crouch>0)&&moving>.08&&(name==='walk'||name==='run');
 if(groundedGait){
  unit.g.updateMatrixWorld(true);if(r.grendelContactClip!==name){r.grendelFootLocks={};r.grendelContactState={};r.grendelContactClip=name}r.grendelFootLocks||={};r.grendelContactState||={};r.grendelNativeAnkles={};const targets={};
  for(const side of ['Left','Right']){
   const leg=r.mechanics.legs[side],foot=leg?.foot;if(!foot)continue;const state=r.grendelContactState[side]||= {ready:false,initialized:false},ankle=foot.getWorldPosition(new T.Vector3()),nativeLocal=unit.g.worldToLocal(ankle.clone()),rest=r.grendelAnkleRest?.[side]||[0,1.2,0],groundY=unit.g.position.y+rest[1],rearward=nativeLocal.z-rest[2],toeOff=name==='run'&&rearward>.26,touching=ankle.y<=groundY+.045&&!toeOff;
   r.grendelNativeAnkles[side]=nativeLocal.toArray();
   // Seed contact from the first sampled gait frame. A foot already on the floor
   // when movement starts must lock immediately instead of sliding until lift-off.
   if(!state.initialized){state.initialized=true;state.ready=true}
   if(!touching){state.ready=true;delete r.grendelFootLocks[side]}
   let lock=r.grendelFootLocks[side];if(touching&&!lock&&state.ready){const target=ankle.clone();target.y=groundY;lock=r.grendelFootLocks[side]={target,rotation:foot.getWorldQuaternion(new T.Quaternion())};state.ready=false}
   // Every foot gets a target after the pelvis drops. Swing feet keep their authored
   // fore/aft arc and clearance; stance feet stay at the world point where they landed.
   const target=lock?.target||ankle.clone();if(!lock){const lift=Math.max(0,target.y-groundY),runLift=lift*(name==='run'?8:1),toeLift=toeOff?T.MathUtils.clamp((rearward-.18)/.24,0,1)*.38:0;target.y=groundY+Math.max(runLift,toeLift);if(name==='run'){const swingLocal=unit.g.worldToLocal(target.clone());swingLocal.z=rest[2]+(swingLocal.z-rest[2])*1.18;target.copy(unit.g.localToWorld(swingLocal))}}targets[side]={target,rotation:lock?.rotation||foot.getWorldQuaternion(new T.Quaternion()),lock,pushOff:name==='run'&&!lock?T.MathUtils.clamp((nativeLocal.z-rest[2]-.08)/.36,0,1)*T.MathUtils.clamp(1-Math.max(0,nativeLocal.y-rest[1])/.2,0,1):0};
  }
  const hips=r.skin.skeleton.getBoneByName('Hips'),carrierScale=r.carrier.getWorldScale(new T.Vector3()).y,dropWorld=name==='run'?.45:.55;hips.position.y-=dropWorld/Math.max(carrierScale,.001);
  // Keep the weight over a planted foot with a controlled Wanzer lean, not a
  // collapsed chest. The native hip bob remains; only its excess crouch is removed.
  const pitch=name==='run'?.055:.018;for(const part of ['Spine','Spine01','Spine02'])r.skin.skeleton.getBoneByName(part).rotateX(-pitch);
  // The pelvis turns with the stride and the chest turns against it (2026-12-10 user: "the hips do not turn when walking"). The foot-lock solve below runs after this,
  // so the planted feet stay where they are while the hip joints swing around them. The stride is read from the authored fore/aft position of the two ankles.
  {const nl=r.grendelNativeAnkles.Left,nr=r.grendelNativeAnkles.Right;if(nl&&nr){const stride=T.MathUtils.clamp((nl[2]-nr[2])/0.9,-1,1),turn=(name==='run'?.17:.14)*stride,gaitW=r.gaitHipW=T.MathUtils.damp(r.gaitHipW??0,1,9,dt);hips.rotateY(turn*gaitW);for(const [part,share] of [['Spine',.5],['Spine01',.5],['Spine02',.6]])r.skin.skeleton.getBoneByName(part).rotateY(-turn*share*gaitW)}}
  unit.g.updateMatrixWorld(true);let maxError=0;
  for(const side of ['Left','Right']){const entry=targets[side],leg=r.mechanics.legs[side],foot=leg?.foot;if(!entry||!foot)continue;solveMechanicalLeg(T,unit,r,side,unit.g.worldToLocal(entry.target.clone()).toArray(),[0,0,-1]);unit.g.updateMatrixWorld(true);foot.quaternion.copy(foot.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(entry.rotation));if(entry.pushOff){const toe=r.skin.skeleton.getBoneByName(side+'ToeBase');if(toe)toe.rotateX(-.66*entry.pushOff)}unit.g.updateMatrixWorld(true);if(entry.lock){entry.lock.error=foot.getWorldPosition(new T.Vector3()).distanceTo(entry.target);maxError=Math.max(maxError,entry.lock.error)}}
  r.grendelFootLockError=maxError;
 }else{r.gaitHipW=0;r.grendelFootLocks={};r.grendelContactState={};r.grendelContactClip=null;r.grendelFootLockError=0;if(moving<=.08)r.grendelGaitClip=null}
 if(roller&&!melee&&!fx&&!context.hitReact&&!context.guard){
  for(const part of ['Spine','Spine01','Spine02'])r.skin.skeleton.getBoneByName(part).rotateX(-.055);
  unit.g.updateMatrixWorld(true);r.grendelRollFootError=0;
  for(const side of ['Left','Right']){
   const rest=r.grendelAnkleRest[side],target=new T.Vector3(rest[0]*.94,rest[1],rest[2]+(side==='Left'?-.4:.4)),foot=r.mechanics.legs[side].foot,world=unit.g.localToWorld(target.clone()),worldRotation=unit.g.getWorldQuaternion(new T.Quaternion()).multiply(r.grendelRollFootRotation[side]);
   if(context.groundHeightAt){
    const h=context.groundHeightAt,dx=(h(world.x+.5,world.z)-h(world.x-.5,world.z)),dz=(h(world.x,world.z+.5)-h(world.x,world.z-.5)),normal=new T.Vector3(-dx,1,-dz).normalize(),tilt=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),normal),angle=2*Math.acos(T.MathUtils.clamp(tilt.w,-1,1));if(angle>.6)tilt.identity().slerp(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),normal),.6/angle);worldRotation.premultiply(tilt);
    world.y=h(world.x,world.z)+rest[1];let clearance=Infinity;const point=new T.Vector3(),soleScale=foot.getWorldScale(new T.Vector3());for(const local of r.grendelRollSoles[side]){point.copy(local).multiply(soleScale).applyQuaternion(worldRotation).add(world);clearance=Math.min(clearance,point.y-h(point.x,point.z))}if(Number.isFinite(clearance))world.y+=.005-clearance;target.copy(unit.g.worldToLocal(world));
   }
   solveMechanicalLeg(T,unit,r,side,target.toArray(),[0,0,-1]);unit.g.updateMatrixWorld(true);foot.quaternion.copy(foot.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(worldRotation));unit.g.updateMatrixWorld(true);r.grendelRollFootError=Math.max(r.grendelRollFootError,foot.getWorldPosition(new T.Vector3()).distanceTo(unit.g.localToWorld(target.clone())));
  }
 }
 if(airborne&&!melee&&!fx&&!context.hitReact&&!context.guard&&moving>.08){const forward=T.MathUtils.clamp(context.forward??1,-1,1),lean=.055*forward;for(const part of ['Spine','Spine01','Spine02'])r.skin.skeleton.getBoneByName(part).rotateX(-lean)}
 // The crouch/guard clips shift Hips only to articulate the stance; they do
 // not translate unit.g. Keep that local offset in air as well, so weapon
 // targets and shoulder height agree. Gameplay still owns all root travel.
 r.clip=melee?'melee':roller?'roller':airborne?'boost':name;r.lastGait={clip:r.clip,forward:context.forward||0,strafe:context.strafe||0,rate:r.grendelGaitRate||1,footLockError:r.grendelFootLockError||0};
 r.guardBlend=T.MathUtils.damp(r.guardBlend||0,context.guard?1:0,12,Math.max(dt,1/120));
 r.aimPoint=ranged?context.aim?.clone()||null:null;
 if(r.weaponSwap){r.weaponSwap.elapsed+=dt;if(r.weaponSwap.elapsed>=r.weaponSwap.duration)r.weaponSwap=null}
 unit.g.updateMatrixWorld(true);
 // The Wanzers' weight comes from a planted, split stance. Grendel returns
 // before the shared humanoid melee pass, so drive its mechanical legs here:
 // pin both feet, step the lead foot into range, extend the rear leg, and drop
 // the carrier instead of letting the native crouch clip fold the body alone.
 let grendelMeleeDrop=0;
 if(melee&&!fx&&!airborne&&pose?.stance&&r.mechanics?.legs?.Left&&r.mechanics?.legs?.Right){
  const stance=pose.stance,feet={},leadSide=stance.leftKnee>=stance.rightKnee?'Left':'Right';unit.g.updateMatrixWorld(true);
  for(const side of ['Left','Right']){const foot=r.mechanics.legs[side].foot;if(!foot)continue;feet[side]=unit.g.worldToLocal(foot.getWorldPosition(new T.Vector3())).toArray();feet[side+'Rotation']=foot.getWorldQuaternion(new T.Quaternion());const toe=r.skin.skeleton.getBoneByName(side+'ToeBase');if(toe){const forward=unit.g.worldToLocal(toe.getWorldPosition(new T.Vector3())).sub(new T.Vector3(...feet[side]));forward.y=0;if(forward.lengthSq()>.0001&&forward.z<0)feet[side+'Pole']=forward.normalize().toArray()}}
  const hips=r.skin.skeleton.getBoneByName('Hips'),base=r.neutralPose[r.bones.indexOf(hips)];hips.position.copy(base.position);unit.g.updateMatrixWorld(true);
  grendelMeleeDrop=(pose.footwork?.drop??.55)*pose.plant*1.45;const lowered=r.carrier.getWorldPosition(new T.Vector3());lowered.y-=grendelMeleeDrop;r.carrier.position.copy(r.carrier.parent.worldToLocal(lowered));unit.g.updateMatrixWorld(true);
  for(const side of ['Left','Right']){if(!feet[side])continue;const lead=side===leadSide,target=feet[side].slice();target[1]+=lead ? .2*(stance.leadLift||0) : 0;target[2]+=lead?-(pose.footwork?.frontStep??.8)*1.35*pose.plant*pose.plant:(pose.footwork?.rearStep??1.2)*pose.plant;solveMechanicalLeg(T,unit,r,side,target,feet[side+'Pole']||[0,0,-1]);unit.g.updateMatrixWorld(true);const foot=r.mechanics.legs[side].foot;foot.quaternion.copy(foot.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(feet[side+'Rotation']));const toe=r.skin.skeleton.getBoneByName(side+'ToeBase');if(toe)toe.rotateX((stance[side.toLowerCase()+'Toe']||0));unit.g.updateMatrixWorld(true)}
 }
 if(melee&&!fx){
  const spine=r.skin.skeleton.getBoneByName('Spine'),unitWorld=unit.g.getWorldQuaternion(new T.Quaternion()),rotate=(axis,angle)=>{const local=axis.applyQuaternion(unitWorld).applyQuaternion(spine.parent.getWorldQuaternion(new T.Quaternion()).invert());spine.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(local,angle))};
  const combo=unit.melee?.combo,waistYaw=combo?window.MeleeMotion.waistYaw(combo,phase):0;rotate(new T.Vector3(0,1,0),(pose.twist||0)+waistYaw);rotate(new T.Vector3(1,0,0),-(pose.lean||0)*.45);unit.g.updateMatrixWorld(true);
  const hips=r.skin.skeleton.getBoneByName('Hips'),drop=(hips.position.y-r.neutralPose[r.bones.indexOf(hips)].position.y)*r.carrier.scale.y-grendelMeleeDrop,armPose=p=>({...p,hand:[p.hand[0],p.hand[1]+drop,p.hand[2]]});
  poseMeleeArm(unit,armPose(unit.melee?.combo?.dual?pairedMeleeArmPose(unit,phase,'Right'):pose),'Right');
  if(unit.melee?.combo?.dual)poseMeleeArm(unit,armPose(pairedMeleeArmPose(unit,phase,'Left')),'Left');
  // End in the actual native joint orientations, not just the native wrist
  // position: IK can reach the same point with a different elbow/wrist roll.
  if(r.grendelRecovery>0)for(const side of ['Right','Left'])for(const part of ['Shoulder','Arm','ForeArm','Hand']){const b=r.skin.skeleton.getBoneByName(side+part),clean=r.grendelCleanPose[r.bones.indexOf(b)];b.quaternion.slerp(clean.quaternion,r.grendelRecovery);b.position.lerp(clean.position,r.grendelRecovery)}
 }
 if(shooting&&!fx&&!context.hitReact&&!context.guard&&context.recoil>0){const spine=r.skin.skeleton.getBoneByName('Spine'),axis=new T.Vector3(1,0,0).applyQuaternion(unit.g.getWorldQuaternion(new T.Quaternion())).applyQuaternion(spine.parent.getWorldQuaternion(new T.Quaternion()).invert());spine.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,.035*T.MathUtils.clamp(context.recoil,0,1)));unit.g.updateMatrixWorld(true)}
 if(context.evadePose&&!fx){
  applyEvadePosture(r,context.evadePose,n=>r.skin.skeleton.getBoneByName(n));
  r.carrier.position.y+=context.evadePose.lift;
  unit.g.updateMatrixWorld(true);
 }else if(!fx){applyTravelPosture(r,context,moving,hover&&!roller,air,n=>r.skin.skeleton.getBoneByName(n),dt);unit.g.updateMatrixWorld(true)}
 const power=unit.dead||fx||context.repair||roller?0:context.deploymentJet??(context.evadePose?context.evadePose.jet*2.25:Math.max(context.quickBoost||0,hover?1:air?.55:0));r.jetPower=power;
 // Mount the same equipment used by gameplay and the action viewer. Carrying
 // suppresses aim; ranged intent is the only reason to raise the gun.
 updateEquipment(unit,{...context,aim:r.aimPoint,dt,jetPower:power,resultIdle:!melee&&!shooting&&!context.guard&&!fx});
 if(r.weapon)r.weapon.visible=false;
 followShoulderArmour(T,unit,r);
 if(power>0&&!r.thrusters){const geometry=flameGeometry(T,.9);r.thrusters=new T.InstancedMesh(geometry,jetMaterial(T,0xffffff),8);r.thrusters.frustumCulled=false;unit.g.add(r.thrusters);r.jetDummy=new T.Object3D()}
 if(r.thrusters){r.thrusters.visible=power>0;if(power>0){let i=0;const dummy=r.jetDummy,lean=jetLean(unit,r,dt);for(const [n,p,d] of NOZZLES.grendel){const b=r.skin.skeleton.getBoneByName(n),point=unit.g.worldToLocal(b.localToWorld(new T.Vector3(...p))),end=unit.g.worldToLocal(b.localToWorld(new T.Vector3(p[0]+d[0],p[1]+d[1],p[2]+d[2]))),direction=end.sub(point).normalize().add(lean).normalize();if(i<2&&unit.booster==='high_mobility_vernier'){point.copy(unit.g.worldToLocal(r.skin.skeleton.getBoneByName('Spine02').getWorldPosition(new T.Vector3()))).add(new T.Vector3(i?1.05:-1.05,.2,4.15));direction.set(0,-.12,1).add(lean).normalize()}if(air&&!context.space&&!(context.quickBoost>0))direction.lerp(new T.Vector3(0,-1,0),.5).normalize();const evadeDir=sidestepExhaust(context);if(evadeDir)direction.copy(evadeDir);dummy.position.copy(point);dummy.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction);dummy.scale.set(i<2?.8:.55,power*(i<2?3.7:2.4)*jetFlicker(r.grendelClock,i),i<2?.8:.55);dummy.updateMatrix();r.thrusters.setMatrixAt(i,dummy.matrix);{dummy.rotateY((r.grendelClock*9+i)%(Math.PI*2));dummy.scale.multiplyScalar(.6);dummy.scale.y*=1+.12*Math.sin(r.grendelClock*61+i*2);dummy.updateMatrix();r.thrusters.setMatrixAt(i+4,dummy.matrix)}i++}r.thrusters.instanceMatrix.needsUpdate=true}}
 for(const sign of [-1,1])if(unit.g.userData['jet'+sign])unit.g.userData['jet'+sign].visible=false;
 r.updates++;unit.g.updateMatrixWorld(true);
}

// Claude's rig has a different bind anatomy. Play its own clips without Meshy
// arm/leg offsets or the finger deformation authored for an open Meshy hand.
function updateNativeHeavy(unit,r,moving,dt,context){
 resetMechanicalPose(r);
 if(!r.heavyLayers){
  const lower=/^(Hips|LeftUpLeg|RightUpLeg|LeftLeg|RightLeg|LeftFoot|RightFoot|LeftToeBase|RightToeBase)\./,upper=/^(Spine|neck|Head|head|LeftShoulder|RightShoulder|LeftArm|RightArm|LeftForeArm|RightForeArm|LeftHand|RightHand)/;
  r.mixer.stopAllAction();r.heavyLayers={lower:{},upper:{}};
  for(const name of ['space_idle','space_dash']){const c=r.actions[name].getClip();r.heavyLayers.lower[name]=r.mixer.clipAction(new T.AnimationClip('heavy-lower-'+name,c.duration,c.tracks.filter(t=>lower.test(t.name))))}
  for(const name of ['space_idle','shoot','missiles']){const c=r.actions[name].getClip();r.heavyLayers.upper[name]=r.mixer.clipAction(new T.AnimationClip('heavy-upper-'+name,c.duration,c.tracks.filter(t=>upper.test(t.name))))}
  r.heavyLower=r.heavyUpper='space_idle';r.heavyLayers.lower.space_idle.play();r.heavyLayers.upper.space_idle.play();
 }
 const melee=context.meleePhase!=null,ready=melee||unit.heavyBrain?.attack?.kind==='melee'||(context.weapon===5&&!context.resultIdle&&!context.disarmed),lower=unit.heavyBoost?'space_dash':'space_idle',upper=ready?'space_idle':unit.heavyFiring==='missiles'?'missiles':unit.heavyFiring==='cannon'?'shoot':'space_idle';
 for(const [layer,next,key]of [['lower',lower,'heavyLower'],['upper',upper,'heavyUpper']])if(r[key]!==next){r.heavyLayers[layer][next].reset().play();r.heavyLayers[layer][r[key]].crossFadeTo(r.heavyLayers[layer][next],.18,false);r[key]=next}
 if(r.heavyCleanPose)for(let i=0;i<r.bones.length;i++)r.bones[i].quaternion.copy(r.heavyCleanPose[i]);
 r.mixer.update(dt*HEAVY_MOBILITY_RATE);r.heavyCleanPose=r.bones.map(b=>b.quaternion.clone());r.updates++;r.clip=melee?'saber':unit.heavyBoost?'space_dash':upper;r.lastGait={clip:r.clip,forward:0,strafe:0};
 r.carrier.position.set(0,0,0);r.carrier.rotation.set(unit.melee?.spacePitch||0,Math.PI,unit.heavyBank||0);unit.g.updateMatrixWorld(true);
 if(context.evadePose&&!context.fx){applyEvadePosture(r,context.evadePose,n=>r.skin.skeleton.getBoneByName(n));r.carrier.position.y+=context.evadePose.lift;unit.g.updateMatrixWorld(true)} /* 2026-12-30: space_heavy takes the same dodge posture as every other frame */
 // Add small mechanical responses in chassis axes. Do not assume the local
 // bone X axis matches the Meshy rig; imported joint orientations differ.
 const boost=unit.heavyBoost?1:0,brake=unit.heavyBraking||0,side=T.MathUtils.clamp(unit.heavyStrafe||context.strafe||0,-1,1),unitWorld=unit.g.getWorldQuaternion(new T.Quaternion());
 const rotate=(name,axis,angle)=>{const bone=r.skin.skeleton.getBoneByName(name);if(!bone||Math.abs(angle)<.00001)return;const local=axis.clone().applyQuaternion(unitWorld).applyQuaternion(bone.parent.getWorldQuaternion(new T.Quaternion()).invert());bone.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(local,angle));};
 const X=new T.Vector3(1,0,0),Z=new T.Vector3(0,0,1);
 rotate('Spine02',X,-boost*.12+brake*.22);rotate('Spine02',Z,-side*.12);rotate('Hips',Z,side*.06);
 // Fore/aft travel must reach the posture too (2026-12-30 audit: backward
 // tilt was exactly 0 and diagonal travel collapsed to lateral-only here,
 // because this path dropped context.forward and never triggered on brake).
 // Boost/brake stay authoritative; otherwise use the caller's forward axis,
 // falling back to the boss velocity's fore/aft component (same /90 scale
 // as heavyStrafe) since heavyBoss passes no axes through locomotion.
 const fore=boost?1:brake?-1:T.MathUtils.clamp(context.forward||(unit.velocity?-unit.velocity.clone().applyQuaternion(unitWorld.clone().invert()).z/90:0),-1,1);
 if(!melee&&!context.fx&&(Math.abs(side)>.1||boost||Math.abs(fore)>.1))applyTravelPosture(r,{...context,strafe:side,forward:fore,quickBoost:Math.max(boost,context.quickBoost||0)},Math.max(moving,.5),true,true,n=>r.skin.skeleton.getBoneByName(n),dt);
 for(const name of ['Left','Right']){
  const arm=r.skin.skeleton.getBoneByName(name+'Arm'),armX=unit.g.worldToLocal(arm.getWorldPosition(new T.Vector3())).x;
  rotate(name+'Arm',Z,Math.sign(armX)*boost*.12-side*.08);rotate(name+'ForeArm',X,boost*.15+brake*.25);
  rotate(name+'UpLeg',X,boost*.12-brake*.15);rotate(name+'Leg',X,-boost*.20-brake*.30);rotate(name+'Foot',X,boost*.12+brake*.20);
 }
 if(context.hitReact){const hit=context.hitReact,local=(hit.cutDirection||hit.dir).clone().applyQuaternion(unit.g.getWorldQuaternion(new T.Quaternion()).invert()),response=window.MeleeMotion.reaction(hit,local.toArray());r.carrier.rotation.x+=response.bodyPitch;rotate('Spine02',X,response.pitch);rotate('Spine02',Z,response.roll);rotate('Head',X,response.headPitch);rotate('LeftArm',Z,-response.leftArm);rotate('RightArm',Z,response.rightArm)}
 if(ready){const swing=meleePose(context.meleePhase,unit,5),paired=melee&&!!unit.melee?.combo?.dual,pose=swing;rotate('Spine02',new T.Vector3(0,1,0),pose.twist*.5);rotate('Spine02',X,pose.lean);unit.g.updateMatrixWorld(true);if(paired){poseMeleeArm(unit,pairedMeleeArmPose(unit,context.meleePhase,'Right'));poseMeleeArm(unit,pairedMeleeArmPose(unit,context.meleePhase,'Left'),'Left')}else poseMeleeArm(unit,pose)}
 // Render smoothing is stateful; zero-dt calls sample exact collision poses.
 // Do not let those samples inherit or update the visual arm history.
 if(ready&&unit.melee&&melee&&dt>0){
  const phase=context.meleePhase,prev=r.heavySwing;
  const continuous=prev?.attack===unit.melee&&phase>=prev.phase&&phase-prev.phase<.1;
  const history=continuous?prev:{attack:unit.melee,rotations:{}};
  const limit=Math.min(.38,Math.max(0,dt)*44);
  for(const side of ['Right','Left']){
   if(side==='Left'&&!unit.melee.combo?.dual)continue;
   const arm=boneForSide('Arm'),fore=boneForSide('ForeArm');
   function boneForSide(part){return r.skin.skeleton.getBoneByName(side+part)}
   // Sample both targets before rotating the parent.
   const targets=[arm,fore].map(b=>b.getWorldQuaternion(new T.Quaternion()));
   for(const [i,b] of [arm,fore].entries()){
    const last=history.rotations[b.name];
    if(!last){history.rotations[b.name]=targets[i];continue}
    last.rotateTowards(targets[i],limit);
    b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(last));
    b.updateWorldMatrix(false,true);
   }
  }
  history.phase=phase;r.heavySwing=history;
 }else if(r.heavySwing&&!melee)r.heavySwing=null;
 unit.g.updateMatrixWorld(true);r.skin.skeleton.update();updateEquipment(unit,{...context,weapon:ready?5:3,space:true,dt});if(dialogueGuardOn(unit,context)&&ready&&dualFor(unit,5)){if(nativeDialogueFrame(unit))poseNativeDialogueGuard(unit,dt);else poseDualSaberDialogueGuard(unit,T.MathUtils.clamp(context.dialogueGuard,0,1),context.lowerSabers);}else if(dualSaberCarryAllowed(unit,context,ready?5:3)){if(nativeDialogueFrame(unit))poseNativeDialogueGuard(unit,dt);else poseDualSaberCarry(unit);}relaxUnarmedHands(r,unit);followShoulderArmour(T,unit,r);unit.g.updateMatrixWorld(true);r.skin.skeleton.update();updateHeavyExhaust(unit,r,moving,dt,context);
}
// Landmarks on the original heavy body: two real circular dorsal nozzles.
// Bind-space anchors follow the imported arm/shoulder motion, not world offsets.
function updateHeavyExhaust(unit,r,moving,dt,context){
 const power=unit.dead||context.fx?0:context.evadePose?context.evadePose.jet*2.25:Math.max(unit.heavyBoost?1.6:0,context.quickBoost?1.2:0,moving>.08?.22:0);r.jetPower=power;
 if(!r.thrusters&&power>0){
  const geometry=flameGeometry(T,1.2);
  const material=jetMaterial(T,0xffffff);
  r.thrusters=new T.InstancedMesh(geometry,material,4);r.thrusters.name='heavy-dorsal-boost-exhaust';r.thrusters.frustumCulled=false;unit.g.add(r.thrusters);r.jetDummy=new T.Object3D();
  r.heavyNozzles=[-1,1].map(sign=>{
   const source=new T.Vector3(sign*1.7,4.35,-.9),candidates=r.skin.skeleton.bones.filter(b=>/^(Left|Right)ShoulderArmour$/.test(b.name));
   let bone=candidates[0],nearest=Infinity;for(const b of candidates){const index=r.skin.skeleton.bones.indexOf(b),bind=r.skin.skeleton.boneInverses[index].clone().invert(),distance=source.distanceTo(new T.Vector3().setFromMatrixPosition(bind));if(distance<nearest){nearest=distance;bone=b}}
   const index=r.skin.skeleton.bones.indexOf(bone),toBone=r.skin.skeleton.boneInverses[index].clone().multiply(r.skin.bindMatrix);
   return{bone,point:source.clone().applyMatrix4(toBone),end:source.clone().add(new T.Vector3(0,0,-1)).applyMatrix4(toBone)};
  });
  for(let i=0;i<4;i++)r.thrusters.setColorAt(i,new T.Color(i%2?0xc8ffff:0x4daeff));
 }
 if(!r.thrusters)return;r.thrusters.visible=power>0;if(!power)return;
 r.heavyJetBlend=T.MathUtils.lerp(r.heavyJetBlend||0,power,1-Math.exp(-dt*16));const dummy=r.jetDummy;let index=0;
 for(const nozzle of r.heavyNozzles){const point=unit.g.worldToLocal(nozzle.bone.localToWorld(nozzle.point.clone())),end=unit.g.worldToLocal(nozzle.bone.localToWorld(nozzle.end.clone())),direction=sidestepExhaust(context)??end.sub(point).normalize();
  for(const core of [false,true]){dummy.position.copy(point);dummy.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction);dummy.scale.set(core?.48:.85,(core?2.7:4)*r.heavyJetBlend*jetFlicker(r.mixer.time,index>>1),core?.48:.85);dummy.updateMatrix();r.thrusters.setMatrixAt(index++,dummy.matrix)}
 }r.thrusters.instanceMatrix.needsUpdate=true;
}
// The ground ace switches between imported carry, IK strike and boost poses.
// Keep the displayed pose continuous without changing attack phase or contact time.
function blendGroundAcePose(unit,r,weapon,dt,mode,channel){
 if(unit.dead||unit.disarmed||unit.fx){
  r.aceSaberPose=null;
  return;
 }
 const bones=r.skin.skeleton.bones,nodes=[r.carrier,...bones];
 let state=r.aceSaberPose;
 if(!state||state.channel!==channel){r.aceSaberPose={mode,channel,remaining:0,rotations:new Map(nodes.map(node=>[node,node.quaternion.clone()]))};return}
 if(mode!==state.mode){state.mode=mode;state.remaining=.12}
 const progress=state.remaining?Math.min(1,dt/state.remaining):1;
 state.remaining=Math.max(0,state.remaining-dt);
 // Bound the full parent-chain rotation, not just each local joint. A forearm
 // inherits the rotation of the shoulder and torso in the same rendered frame.
 const angles=new Map();
 function chain(node){
  if(!state.rotations.has(node))return 0;
  if(!angles.has(node))angles.set(node,chain(node.parent)+node.quaternion.angleTo(state.rotations.get(node)));
  return angles.get(node);
 }
 const travel=Math.max(...nodes.map(chain));
 const weight=Math.min(progress,travel>0?(54*Math.PI/180)*(dt*60)/travel:1);
 if(weight<1){
  unit.g.updateMatrixWorld(true);
  const attachments=[];
  for(const [side,holder]of [['Right',r.equipment?.[weaponNames[weapon]]],['Left',r.offhandWeapon]]){
   if(!holder?.visible)continue;
   const hand=r.skin.skeleton.getBoneByName(side+'Hand');
   const relative=hand.matrixWorld.clone().invert().multiply(holder.matrixWorld);
   attachments.push({holder,hand,relative});
  }
  for(const node of nodes)node.quaternion.slerp(state.rotations.get(node),1-weight);
  unit.g.updateMatrixWorld(true);
  for(const {holder,hand,relative}of attachments){
   const local=holder.parent.matrixWorld.clone().invert().multiply(hand.matrixWorld).multiply(relative);
   local.decompose(holder.position,holder.quaternion,holder.scale);
  }
 }
 for(const node of nodes)state.rotations.get(node).copy(node.quaternion);
}
export function presentGroundAceCombatPose(unit,dt){
 if(unit?.frame!=='ground_ace'||!unit.g.visible||unit.dormant)return;
 const r=unit.g.userData.skinnedLegion;
 if(!r)return;
 const weapon=r.selectedWeapon;
 const mode=unit.melee?'strike':weapon===5?'carry':'ranged';
 blendGroundAcePose(unit,r,weapon,dt,mode,'combat');
 unit.g.updateMatrixWorld(true);
 r.skin.skeleton.update();
 return weapon;
}
// 2026-11-28 user: a key that jumps out and straight back (e.g. the shared run clip's LeftFoot, key 13: 6 deg out, 5.3 back)
// flicks the foot once per stride. Such a lone key is replaced by the midpoint of its neighbours, once per clip.
function despikeClip(c){if(!c||c.userData?.despiked)return;c.userData={...(c.userData||{}),despiked:true};const a=new T.Quaternion(),b=new T.Quaternion(),m=new T.Quaternion(),ang=(x,y)=>2*Math.acos(Math.min(1,Math.abs(x.dot(y))))*57.2958;
 for(const t of c.tracks){if(!t.name.endsWith('.quaternion'))continue;const v=t.values,n=v.length/4;for(let i=1;i<n-1;i++){a.fromArray(v,(i-1)*4);m.fromArray(v,i*4);b.fromArray(v,(i+1)*4);const out=ang(a,m),back=ang(m,b),span=ang(a,b);if(out>4&&back>4&&span<.6*Math.min(out,back)){const mid=a.clone().slerp(b,.5);if(mid.dot(m)<0)mid.set(-mid.x,-mid.y,-mid.z,-mid.w);mid.toArray(v,i*4)}}}}
// Runs once per drawn frame, after every system has posed the machines (rig update, firing refits, scenes). A pose-mode
// switch, or any bone jumping more than 40 deg in one frame outside melee, cross-fades from the pose shown last frame
// over 0.16 s; held equipment follows the faded hands. Melee strikes stay crisp.
let presentClock=null;
// Held equipment follows its hand rigidly while presentPoses() changes the arm (refitting the grip would re-pose the forearm).
// Equipment is placed from the rig's bones, not parented to them. Which bone each item rides, for whatever changes a
// drawn pose (presentPoses here, pose-damper.js). "Nearest hand" gave the sword to the left hand or the launcher to a
// raised one, and the item stayed behind when that arm was changed (2027-01-01). The rig mounts the weapon on the
// right hand and the twin on the left. Launchers and cannons are a torso-mounted pair (updateEquipment): an arm bone
// would swing them with a raised arm.
const RIDES={shield:'LeftForeArm',sniper_eye:'Head',high_mobility_vernier:'Spine02',flight_unit:'Spine02',cannon:'Spine02',missile_launcher:'Spine02',missile_pod:'Spine02'};
export function heldItems(r){const bones=r?.skin?.skeleton?.bones,out=[];if(!bones)return out;
 const add=(o,name)=>{if(!o?.isObject3D||!o.visible||!o.parent)return;for(let p=o.parent;p;p=p.parent)if(bones.includes(p))return; /* a child of a bone follows by itself */
  const bone=bones.find(x=>x.name===name);if(bone)out.push([o,bone])};
 for(const [name,o] of Object.entries(r.equipment||{}))add(o,RIDES[name]||'RightHand');
 for(const o of Object.values(r.missilePairs||{}))add(o,'Spine02');
 add(r.offhandWeapon,'LeftHand');add(r.weapon,'RightHand');add(r.armor,'Spine02');add(r.recoveryMark,'Spine02');return out}
globalThis.legionHeldItems=heldItems; // pose-damper.js is a classic script
function captureHeld(unit,r){unit.g.updateMatrixWorld(true);return heldItems(r).map(([o,hand])=>({o,hand,rel:hand.matrixWorld.clone().invert().multiply(o.matrixWorld)}))}
function reattachHeld(unit,held){if(!held.length)return;unit.g.updateMatrixWorld(true);const m=new T.Matrix4(),size=new T.Vector3(); /* an item keeps its own size: a scaled, turned bone shears the matrix and the decomposed scale is wrong */
 for(const {o,hand,rel} of held){m.copy(o.parent.matrixWorld).invert().multiply(hand.matrixWorld).multiply(rel);m.decompose(o.position,o.quaternion,size);o.updateMatrixWorld(true)}}
// The support hand of a two-handed weapon. Blending the arms between poses turns each on its own, so the left hand left
// the shaft (beam lance: 3 m). Remember where the rig's own pose had it, and bend the left arm back there after the blends.
export function supportOf(unit,r){for(const [o] of heldItems(r)){const grip=o.userData.supportGrip,hand=grip&&o.visible&&r.skin.skeleton.getBoneByName('LeftHand');if(!hand)continue;
 unit.g.updateMatrixWorld(true);const at=hand.getWorldPosition(new T.Vector3());if(at.distanceTo(o.localToWorld(grip.clone()))<1.2)return{o,hand,local:o.worldToLocal(at)}}return null} // farther: the hand is free (carry)
export function holdSupport(unit,s){const hand=s.hand,fore=hand.parent,arm=fore.parent;unit.g.updateMatrixWorld(true);const target=s.o.localToWorld(s.local.clone()),A=arm.getWorldPosition(new T.Vector3()),B=fore.getWorldPosition(new T.Vector3()),C=hand.getWorldPosition(new T.Vector3());
 if(C.distanceTo(target)<.02)return false;const ab=A.distanceTo(B),bc=B.distanceTo(C),d=T.MathUtils.clamp(A.distanceTo(target),Math.abs(ab-bc)+.01,ab+bc-.01),ba=A.clone().sub(B),b2c=C.clone().sub(B),axis=ba.clone().cross(b2c);
 if(axis.lengthSq()>1e-8)spinBone(fore,axis.normalize(),Math.acos(T.MathUtils.clamp((ab*ab+bc*bc-d*d)/(2*ab*bc),-1,1))-ba.angleTo(b2c));
 const q=new T.Quaternion().setFromUnitVectors(hand.getWorldPosition(C).sub(A).normalize(),target.sub(A).normalize()),parent=arm.parent.getWorldQuaternion(new T.Quaternion());arm.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent));arm.updateMatrixWorld(true);return true}
globalThis.legionMarkSupport=unit=>{const r=unit.g?.userData?.skinnedLegion??unit.userData?.skinnedLegion;if(r)r.supportRig=supportOf(unit.g?unit:{g:unit},r)};
export function presentPoses(units,clock){const dt=presentClock==null?0:Math.max(0,Math.min(.1,clock-presentClock));presentClock=clock;const target=new T.Quaternion(),d0=new T.Quaternion(),d1=new T.Quaternion();
 for(const unit of units||[]){const r=unit?.g?.userData?.skinnedLegion,bones=r?.skin?.skeleton?.bones;if(!bones||!unit.g.visible)continue;
  if(!r.shown||r.shown.length!==bones.length){r.shown=bones.map(b=>b.quaternion.clone());r.shownSig=r.poseSig;r.presentUpdates=r.updates;continue}
  // Distant machines are posed at a lower cadence: on frames without a fresh pose the bones still hold what this pass
  // showed, so the fade keeps aiming at the last fresh pose instead of at itself.
  // Fresh = something posed the bones since they were shown: a rig update, or another system (a melee module, a scene).
  let fresh=r.updates===undefined||r.updates!==r.presentUpdates;r.presentUpdates=r.updates;
  if(!fresh)for(let i=0;i<bones.length;i++)if(Math.abs(bones[i].quaternion.dot(r.shown[i]))<.99999){fresh=true;break}
  // Before anything below replaces the bones: the items still sit where these bones put them. Captured after the copy to
  // r.target, the difference was kept and added up every frame (2027-01-01: the rifle walked 1.3 m from the hand).
  const held=fresh||r.xf?captureHeld(unit,r):[];let moved=false;
  const support=r.supportRig||(fresh||r.xf?supportOf(unit,r):null),blended=!!r.supportRig;r.supportRig=null; // supportRig: taken by pose-damper before its blend
  if(fresh)r.target=bones.map((b,i)=>(r.target?.[i]||new T.Quaternion()).copy(b.quaternion));else if(r.target&&r.xf){moved=true;for(let i=0;i<bones.length;i++)bones[i].quaternion.copy(r.target[i])}
  if(!fresh&&!r.xf)continue;
  // In melee only while the unit really is (the rig keeps the phase flag on the frame a combo ends, and the next combo can
  // start one frame later: that gap frame showed the idle pose, a 150 deg arm flick).
  const melee=unit.melee!==undefined?!!unit.melee:!!r.poseSkip;let start=false;
  // Two-frame flicker guard: a bone whose fresh pose goes out and straight back (>3 deg each way) is shown at the midpoint
  // of its last two fresh poses for 0.25 s, which removes an every-other-frame oscillation whatever drives it.
  if(fresh&&!melee){const n=bones.length;if(!r.tPrev||r.tPrev.length!==n){r.tPrev=bones.map(b=>b.quaternion.clone());r.tPrev2=r.tPrev.map(x=>x.clone());r.flick=new Float32Array(n)}else{
   for(let i=0;i<n;i++){const c=bones[i].quaternion,p1=r.tPrev[i],p2=r.tPrev2[i];
    d1.copy(p1).invert().multiply(c);d0.copy(p2).invert().multiply(p1);const a1=2*Math.acos(Math.min(1,Math.abs(d1.w))),a0=2*Math.acos(Math.min(1,Math.abs(d0.w)));
    if(a1>.0524&&a0>.0524&&(d1.x*d0.x+d1.y*d0.y+d1.z*d0.z)*Math.sign(d1.w*d0.w||1)<-.5*Math.sin(a1/2)*Math.sin(a0/2))r.flick[i]=.25;
    p2.copy(p1);p1.copy(c);if(r.flick[i]>0){r.flick[i]-=dt;c.copy(p2).slerp(p1,.5);moved=true}}}}
  else if(melee&&r.flick)r.flick.fill(0);
  // Inside a strike a single bone may still jump more than 50 deg in one frame and straight back (a glitch frame in the
  // combo, measured 135-160 deg on a forearm). Real swings stay well below that per frame (20-30 deg at most), so such a bone (with the rest of its
  // arm: shoulder, upper arm, forearm, hand) holds the shown pose for up to two frames.
  if(fresh&&melee){if(!r.hold||r.hold.length!==bones.length)r.hold=new Uint8Array(bones.length);
   const limb=n=>/^(Right|Left)(Shoulder|Arm|ForeArm|Hand)$/.exec(n)?.[1]||null,sides=new Set();
   for(let i=0;i<bones.length;i++)if(2*Math.acos(Math.min(1,Math.abs(bones[i].quaternion.dot(r.shown[i]))))>.87&&r.hold[i]<2)sides.add(limb(bones[i].name)||'#'+i);
   for(let i=0;i<bones.length;i++){const side=limb(bones[i].name);if(sides.has(side)||sides.has('#'+i)){bones[i].quaternion.copy(r.shown[i]);r.hold[i]++;moved=true}else r.hold[i]=0}}
  if(melee)r.xf=null;
  else if(r.poseSig!==r.shownSig)start=true;
  else if(fresh)for(let i=0;i<bones.length;i++){if(2*Math.acos(Math.min(1,Math.abs(bones[i].quaternion.dot(r.shown[i]))))>.698){start=true;break}}
  if(start)r.xf={t:0,dur:.16,from:r.shown.map(x=>x.clone())};
  if(r.xf){r.xf.t+=dt;const x=Math.min(1,r.xf.t/r.xf.dur),k=x*x*(3-2*x);
   if(x>=1)r.xf=null;else{for(let i=0;i<bones.length;i++){target.copy(bones[i].quaternion);bones[i].quaternion.copy(r.xf.from[i]).slerp(target,k)}moved=true}}
  // Last guard outside melee: no bone turns more than 30 deg in one drawn frame. A fade between two poses nearly 180 deg
  // apart can pick the other way round from one frame to the next (126 deg flips on an enemy's upper arm); stepping from
  // the shown pose keeps the turn on one side. Ordinary motion stays well under this.
  if(!melee)for(let i=0;i<bones.length;i++){const c=bones[i].quaternion,sh=r.shown[i],ang=2*Math.acos(Math.min(1,Math.abs(c.dot(sh))));if(ang>.524){target.copy(c);c.copy(sh).slerp(target,.524/ang);moved=true}}
  if(moved){unit.g.updateMatrixWorld(true);reattachHeld(unit,held)}
  if(support&&support.o.visible&&(moved||blended))holdSupport(unit,support); // one place for every change above
  for(let i=0;i<bones.length;i++)r.shown[i].copy(bones[i].quaternion);r.shownSig=r.poseSig}}
// The carrier's half-turn (pi) lives in its Euler angles, and the rig only ever writes rotation.x / rotation.z. Any quaternion write by a pose blend
// (slerp / copy) re-derives the Euler angles: as (pi,0,pi), or, after a blend toward a pose captured with the half-turn lost, as a body turned
// sideways or backwards. The next rotation.x write then turns the whole machine (2026-12-07: the stage-3 boss was carried sideways, back first).
// Called before the rig writes the tilt: takes the tilt out of the quaternion and puts the half-turn back.
const _kyQ=new T.Quaternion(),_kyE=new T.Euler(),_kyF=new T.Vector3(),_kyHalf=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-Math.PI);
export function keepCarrierYaw(c){
 if(!c)return;
 const turned=_kyF.set(0,0,1).applyQuaternion(c.quaternion).z<0;
 _kyQ.copy(c.quaternion);if(turned)_kyQ.multiply(_kyHalf);
 _kyE.setFromQuaternion(_kyQ,'XYZ');
 const x=Math.abs(_kyE.x)>.8?0:_kyE.x,z=Math.abs(_kyE.z)>.8?0:(turned?-_kyE.z:_kyE.z);
 c.rotation.set(x,Math.PI,z);
}
const FIRE_STYLE={standard:{spine:1,arm:1,fore:1,sink:.22,lean:-.03},support:{spine:1.1,arm:.9,fore:.9,sink:.2,lean:-.03},kestrel:{spine:.7,arm:1.2,fore:1.2,sink:.12,lean:-.08},bastion:{spine:1.3,arm:.5,fore:.5,sink:.4,lean:-.02},lynx:{spine:.8,arm:.8,fore:.8,sink:.18,lean:-.06},reclaimed:{spine:1.1,arm:1.1,fore:1.1,sink:.22,lean:-.02},mole:{spine:1.2,arm:.6,fore:.6,sink:.35,lean:-.02},grendel:{spine:1.2,arm:.6,fore:.6,sink:.3,lean:-.04}};
// Idle arms are never left hanging at attention (2026-12-11 user: 「待機姿勢だけど腕をもう少し開けませんか　腰近すぎ」「腕だけ気をつけしてるみたいでダサい」). The imported idle clips hang the free arm
// straight down against the hip. After every arm overlay has run, an arm that still hangs near vertical is lifted to a floor (leaning outward, bent at the elbow), worked out in the UNIT's own
// axes (a pose built in world axes bent the knees backwards on 2026-12-07). An arm that is raised, aiming or swinging a weapon does not hang, so its weight fades to nothing and it is left alone.
const ARM_FLOOR={out:.38,bend:.45,from:.45,to:.85},_afq=new T.Quaternion(),_afp=new T.Quaternion(),_afr=new T.Quaternion(),_afwd=new T.Vector3(),_afup=new T.Vector3(),_art=new T.Vector3(),_afh=new T.Vector3(),
 _afa=new T.Vector3(),_afe=new T.Vector3(),_afw=new T.Vector3(),_afu=new T.Vector3(),_aff=new T.Vector3(),_afx=new T.Vector3();
function spinBone(bone,axis,angle){bone.parent.updateWorldMatrix(true,false);bone.parent.getWorldQuaternion(_afp);_afr.setFromAxisAngle(axis,angle);bone.quaternion.premultiply(_afp.clone().invert().multiply(_afr).multiply(_afp));bone.updateMatrixWorld(true)}
function floorIdleArms(unit,r,dt,on){const keep=r.armFloorK||(r.armFloorK={Left:0,Right:0});if(!on&&keep.Left<.01&&keep.Right<.01)return;
 const sk=r.skin.skeleton,hips=sk.getBoneByName('Hips');if(!hips)return;unit.g.updateMatrixWorld(true);unit.g.getWorldQuaternion(_afq);_afwd.set(0,0,-1).applyQuaternion(_afq);_afup.set(0,1,0).applyQuaternion(_afq);_art.crossVectors(_afwd,_afup);hips.getWorldPosition(_afh);
 for(const side of ['Left','Right']){const k=keep[side]=T.MathUtils.damp(keep[side],on?1:0,8,dt);if(k<.01)continue;
  const arm=sk.getBoneByName(side+'Arm'),fore=sk.getBoneByName(side+'ForeArm'),hand=sk.getBoneByName(side+'Hand');if(!arm||!fore||!hand||!arm.parent)continue;
  arm.getWorldPosition(_afa);fore.getWorldPosition(_afe);hand.getWorldPosition(_afw);_afu.subVectors(_afe,_afa).normalize();_aff.subVectors(_afw,_afe).normalize();
  const s=_art.dot(_afx.subVectors(_afa,_afh))>=0?1:-1, // +1: the machine's right side
   hang=1-T.MathUtils.smoothstep(Math.acos(T.MathUtils.clamp(-_afu.dot(_afup),-1,1)),ARM_FLOOR.from,ARM_FLOOR.to), // 1 while the arm hangs, 0 once it is raised
   out=Math.asin(T.MathUtils.clamp(_afu.dot(_art)*s,-1,1)), // outward lean of the upper arm, negative when it leans in
   bend=_afu.angleTo(_aff)*(_aff.dot(_afwd)>=_afu.dot(_afwd)?1:-1), // elbow bend, positive when the forearm points further forward than the upper arm
   w=k*hang,dOut=Math.max(0,ARM_FLOOR.out-out)*w,dBend=Math.max(0,ARM_FLOOR.bend-bend)*w;
  if(dOut>1e-4)spinBone(arm,_afx.copy(_afwd).multiplyScalar(-s),dOut);
  if(dBend>1e-4)spinBone(fore,_art,dBend)}}
export function updateLegionRig(unit,moving,hover,air,dt,context={}){
 if(context.space){hover=true;air=true}
 const r=unit.g.userData.skinnedLegion;if(!r)return;const drawn=r.carrier?.rotation.clone();if(r.frame!=='space_heavy')keepCarrierYaw(r.carrier);r.poseMeleeProfile=context.meleeProfile||null;if(r.frame==='grendel'){updateGrendel(unit,r,moving,hover,air,dt,context);return}if(r.mechanics)r.mechanics.protractionBase={};r.airPose=air||hover;r.gunPoseInput=context.rangedAim!==undefined?{moving,hover,air,context}:null;if(r.frame==='space_heavy'){updateNativeHeavy(unit,r,moving,dt,context);return}if(context.distant&&context.meleePhase==null){const cadence=advancePoseCadence(r.poseCarry||0,dt);r.poseCarry=cadence.carry;if(!cadence.elapsed){if(drawn)r.carrier.rotation.copy(drawn);return}dt=cadence.elapsed}else r.poseCarry=0;resetMechanicalPose(r);const fx=context.fx;
 r.aimPoint=context.resultIdle?null:context.aim?.clone()||null;if(context.resultIdle){r.weaponSwap=null;r.guardBlend=0;unit.g.userData.riggedAttack=0}
 if(r.weaponSwap){r.weaponSwap.elapsed=Math.min(r.weaponSwap.duration,r.weaponSwap.elapsed+dt);if(r.weaponSwap.elapsed>=r.weaponSwap.duration)r.weaponSwap=null}
 if(!air&&!hover)unit.g.position.y=context.groundHeight||0;const movingGrounded=context.meleePhase==null&&!air&&!hover&&moving>.08,speed=unit.g.userData.walkSpeed||0,forward=context.travelAim?1:T.MathUtils.clamp(context.forward||0,-1,1);
 // Hysteresis prevents walk/run flicker around the transition speed; crossfades preserve the authored gait.
 // The measured speed is smoothed before it drives the clip and its rate: the AI's per-frame distance
 // jitter otherwise passes straight into the playback rate and the gait judders (2026-11-10 user).
 r.gaitSpeed=(r.gaitSpeed??speed)+(speed-(r.gaitSpeed??speed))*Math.min(1,dt*6);const gaitSpeed=r.gaitSpeed;
 const runThreshold=r.clip==='run'?10.5:13,name=context.meleePhase!=null||air||hover?'idle':movingGrounded?(gaitSpeed>runThreshold?'run':'walk'):'idle';
 if(name!==r.clip){const old=r.actions[r.clip];const next=r.actions[name];next.reset().play();old.crossFadeTo(next,.26,false);r.clip=name}
 r.carrier.position.set(0,0,0);r.carrier.rotation.z=0;r.carrier.rotation.x=context.meleePhase!=null?-Math.sin(context.meleePhase*Math.PI)*.1:hover?-.14:movingGrounded?(forward<-.12?.055:-.04):0;if(context.space&&unit.melee){const pitch=unit.melee.spacePitch||0;r.carrier.rotation.x=pitch;r.carrier.position.y=5.4*(1-Math.cos(pitch));r.carrier.position.z=-5.4*Math.sin(pitch)}r.lastGait={clip:name,forward,strafe:context.strafe||0};r.actions[name].timeScale=name==='idle'?1:(forward<-.12?-1:1)*T.MathUtils.clamp(gaitSpeed/(name==='run'?20:walkStrideSpeed(unit)),walkRateFloor(unit,name),1.5);const poseBones=r.skin.skeleton.bones;
 // The mixer skips bones whose animated value did not change (e.g. a static idle leg), so overlays applied last frame would stack up. Restore the clean pose first.
 if(r.cleanPose)for(let i=0;i<poseBones.length;i++)poseBones[i].quaternion.copy(r.cleanPose[i]);
 else for(const side of ["Right","Left"])r.skin.skeleton.getBoneByName(side+"Hand").quaternion.copy(r.handGrips[side].rest);
 r.mixer.update(dt);if(context.meleePhase==null&&r.frame!=='grendel'){const pelvis=r.skin.skeleton.getBoneByName('Hips');pelvis.position.y=r.neutralPose[r.bones.indexOf(pelvis)].position.y}r.cleanPose=poseBones.map(b=>b.quaternion.clone());r.updates++;
 if(context.meleePhase!=null&&!fx&&r.meleeRestPose)for(let i=0;i<poseBones.length;i++){poseBones[i].position.copy(r.meleeRestPose[i].position);poseBones[i].quaternion.copy(r.meleeRestPose[i].quaternion)}
 if(air||hover){for(const [i,name] of ['LeftUpLeg','RightUpLeg'].entries()){const hip=r.skin.skeleton.getBoneByName(name);hip.rotateX(air?.28:.13);hip.rotateZ((i===0?-1:1)*(air?.055:.025))}for(const name of ['LeftLeg','RightLeg'])r.skin.skeleton.getBoneByName(name).rotateX(air?.4:.5)}
 // A scripted thruster glide eases the legs up and down instead of snapping them (context.tuck 0..1, used by the event movies).
 else if(context.tuck>0){const k=Math.min(1,context.tuck);for(const [i,name] of ['LeftUpLeg','RightUpLeg'].entries()){const hip=r.skin.skeleton.getBoneByName(name);hip.rotateX(.34*k+(i?.12:-.05)*k);hip.rotateZ((i===0?-1:1)*.06*k)}for(const [i,name] of ['LeftLeg','RightLeg'].entries())r.skin.skeleton.getBoneByName(name).rotateX((i?.62:.38)*k);r.carrier.rotation.x-=.12*k}
 // Mechanical gait (2026-11-10 user: the borrowed human gait sways and swings like a zombie): while
 // actually walking or running on the ground, pull the spine chain, the head and the arm swing part-way
 // back to the bind pose, so the torso rides stiff and heavy over the legs and the stride reads as a
 // machine's, not a person's. Aiming, melee and the other authored poses are applied after this in the
 // same update and still win; conversation and idle poses (not moving) are untouched.
 if(movingGrounded&&context.meleePhase==null){const sk=r.skin.skeleton,NB=r.neutralPose;
  for(const [nm,k] of [['Spine',.34],['Spine01',.34],['Spine02',.3],['Head',.3],['LeftArm',.42],['RightArm',.42],['LeftForeArm',.22],['RightForeArm',.22]]){const b=sk.getBoneByName(nm);if(!b)continue;const idx=r.bones.indexOf(b);if(idx>=0&&NB[idx])b.quaternion.slerp(NB[idx].quaternion,k)}}
 // Heavy landing (2026-11-08 direction note): the feet stay planted while the hips sink and come back up, deeper for a harder landing and a heavier frame.
 // A quick sink (the first fifth) and a slow push back up; context.landImpact (0..1) comes from the fall speed. Rigs without leg IK keep the old knee flex.
 if(r.airborne&&!air&&!hover){const k=Math.max(.3,Math.min(1,context.landImpact??.45));r.landing={t:0,d:.32+.36*k,k}}r.airborne=air;if(context.meleePhase!=null||air||hover)r.landing=null;
 r.landingIK=false;if(r.landing){r.landing.t+=dt;const u=r.landing.t/r.landing.d;if(u>=1)r.landing=null;else{const sink=u<.2?Math.sin(u/.2*Math.PI/2):1-((x=>x*x*(3-2*x))((u-.2)/.8)),weight={bastion:1.3,juggernaut:1.4,space_heavy:1.3,mole:1.15,kestrel:.7,lynx:.85,carlo:.8}[unit.frame]??1,drop=sink*r.landing.k*weight*1.05;
  if(r.mechanics?.legs?.Left&&r.mechanics?.legs?.Right){const bone=name=>r.skin.skeleton.getBoneByName(name);unit.g.updateMatrixWorld(true);if(r.footVertices?.length){const skinToUnit=unit.g.matrixWorld.clone().invert().multiply(r.skin.matrixWorld),point=new T.Vector3();let min=Infinity;for(const index of r.footVertices)min=Math.min(min,r.skin.getVertexPosition(index,point).applyMatrix4(skinToUnit).y);r.carrier.position.y=T.MathUtils.clamp(-min,-1.5,1.5);unit.g.updateMatrixWorld(true)}const feet={};for(const side of ['Left','Right']){const foot=bone(side+'Foot');feet[side]=[unit.g.worldToLocal(foot.getWorldPosition(new T.Vector3())).toArray(),foot.getWorldQuaternion(new T.Quaternion())]}
   const lowered=r.carrier.getWorldPosition(new T.Vector3());lowered.y-=drop;r.carrier.position.copy(r.carrier.parent.worldToLocal(lowered));r.carrier.rotation.x+=.07*sink*r.landing.k;unit.g.updateMatrixWorld(true);
   for(const side of ['Left','Right']){solveMechanicalLeg(T,unit,r,side,feet[side][0],[0,0,-1]);const foot=bone(side+'Foot');unit.g.updateMatrixWorld(true);foot.quaternion.copy(foot.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(feet[side][1]))}r.landingDrop=drop;r.landingIK=true}
  else for(const name of ['LeftLeg','RightLeg'])r.skin.skeleton.getBoneByName(name).rotateX(sink*.3*r.landing.k)}}
 let groundedMeleePose=false;
 const bone=name=>r.skin.skeleton.getBoneByName(name),swapPhase=r.weaponSwap?r.weaponSwap.elapsed/r.weaponSwap.duration:0,poseWeapon=r.weaponSwap?(swapPhase<.56?r.weaponSwap.from:r.weaponSwap.to):context.weapon;
 const meleeTravel=[4,5].includes(poseWeapon)&&context.meleePhase==null&&!context.cinematicGuard&&!unit.melee;
 r.repairBlend=T.MathUtils.damp(r.repairBlend||0,context.repair?1:0,7,dt);
 r.travelPose=!fx&&!context.repair&&!r.weaponSwap&&meleeTravel&&unit.parts.left.hp>0&&unit.parts.right.hp>0&&(moving>.08||air||hover)?window.MeleeMotion.travel(r.frame,poseWeapon,{variant:variantFor(unit),forward,strafe:context.strafe||0,boost:Math.max(hover?1:0,context.quickBoost||0),phase:r.mixer.time}):null;
 if(!context.resultIdle&&!fx&&(r.friendly||(unit.enemy&&unit.alert)||context.cinematic)){
  // Local overlays retain imported footwork while giving the weapon arms an aiming pose.
  if(r.repairBlend>.01){const rk=r.repairBlend,rs=rk*rk*(3-2*rk);bone('LeftUpLeg').rotateX(-1.3*rs);bone('LeftLeg').rotateX(1.35*rs);bone('RightUpLeg').rotateX(-.1*rs);bone('RightLeg').rotateX(2.2*rs);bone('Spine02').rotateX(-.2*rs);bone('Head').rotateX(.1*rs);bone('LeftArm').rotateX(-.3*rs);bone('RightArm').rotateX(-.3*rs)}
  else if([4,5].includes(poseWeapon)){
   const swing=context.lockPose||meleePose(context.meleePhase,unit,poseWeapon),paired=!!(context.meleePhase!=null&&unit.melee?.combo?.dual),pose=swing,groundedMelee=context.meleePhase!=null&&!air&&!hover&&((unit.frame==='standard'&&pose.style==='knife')||unit.frame==='carlo'||(pose.footwork&&!['space_heavy','juggernaut'].includes(unit.frame)&&r.mechanics?.legs?.Left&&r.mechanics?.legs?.Right))&&!!pose.stance?{}:null;// The cut turns the body from the waist: the pelvis leads (it is shown a few frames ahead), then the lower and middle spine, and the chest and shoulders follow, so the step-in and the slash twist like a person's hips do (2026-10-31 user).
   if(groundedMelee){groundedMeleePose=true;unit.g.updateMatrixWorld(true);for(const side of ['Left','Right']){const foot=bone(side+'Foot');groundedMelee[side]=unit.g.worldToLocal(foot.getWorldPosition(new T.Vector3())).toArray();groundedMelee[side+'Rotation']=foot.getWorldQuaternion(new T.Quaternion());const toe=bone(side+'ToeBase');if(toe){const direction=unit.g.worldToLocal(toe.getWorldPosition(new T.Vector3())).sub(new T.Vector3(...groundedMelee[side]));direction.y=0;if(direction.lengthSq()>.0001&&direction.z<0)groundedMelee[side+'Pole']=direction.normalize().toArray()}}}
   const lead=context.meleePhase==null||context.lockPose?pose:meleePose(Math.min(1,context.meleePhase+.05),unit,poseWeapon),leadMix=variantFor(unit)==='long_axe'&&context.meleePhase!=null?T.MathUtils.smoothstep(context.meleePhase,0,.08)*(1-T.MathUtils.smoothstep(context.meleePhase,.92,1)):1,leadTwist=T.MathUtils.lerp(pose.twist,lead.twist,leadMix);
   bone('Hips').rotateY(leadTwist*.34);bone('Spine').rotateY(leadTwist*.26);bone('Spine01').rotateY(pose.twist*.2);bone('Spine02').rotateY(pose.twist*.4);bone('Spine02').rotateX(groundedMelee&&unit.frame==='standard'&&!pose.footwork?-pose.lean:pose.lean);
   if(pose.stance){const stance=pose.stance,k=air||hover?.4:1,leadSide=stance.leftKnee>=stance.rightKnee?'Left':'Right';for(const side of ['Left','Right']){const lower=side.toLowerCase(),hip=stance[lower+'Hip'];if(!groundedMelee){bone(side+'UpLeg').rotateX(hip[0]*k);bone(side+'UpLeg').rotateY(hip[1]*k);bone(side+'UpLeg').rotateZ(hip[2]*k);bone(side+'Leg').rotateX(stance[lower+'Knee']*k);bone(side+'Foot').rotateX((stance[lower+'Ankle']||0)*k)}const toe=r.skin.skeleton.getBoneByName(side+'ToeBase');if(toe&&!groundedMelee)toe.rotateX((stance[lower+'Toe']||0)*k)}const pelvis=bone('Hips'),base=r.neutralPose[r.bones.indexOf(pelvis)];if(groundedMelee){pelvis.position.copy(base.position);unit.g.updateMatrixWorld(true);const lowered=r.carrier.getWorldPosition(new T.Vector3());lowered.y-=(pose.footwork?.drop??(unit.frame==='carlo'?.45:.8))*pose.plant*k;r.carrier.position.copy(r.carrier.parent.worldToLocal(lowered));unit.g.updateMatrixWorld(true)}else pelvis.position.y=base.position.y-(pose.bodyDrop||0)*k;bone('LeftArm').rotateZ(pose.stance.counterArm);
    if(groundedMelee){unit.g.updateMatrixWorld(true);for(const side of ['Left','Right']){const target=groundedMelee[side].slice(),lead=side===leadSide;const stepHeights={standard:.3,support:.18,kestrel:.55,bastion:.12,lynx:.22,reclaimed:.38,mole:.3,legion:.25,ace:.3,ground_ace:.4,carlo:.48};target[1]=groundedMelee[side][1]+.15*pose.plant+(lead?(stepHeights[unit.frame]??.25)*(stance.leadLift||0):0);target[2]+=lead?-(pose.footwork?.frontStep??(unit.frame==='carlo'?1.8:1))*pose.plant*pose.plant:(pose.footwork?.rearStep??(unit.frame==='carlo'?2.2:3))*pose.plant;solveMechanicalLeg(T,unit,r,side,target,groundedMelee[side+'Pole']||[0,0,-1]);const foot=bone(side+'Foot');unit.g.updateMatrixWorld(true);foot.quaternion.copy(foot.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(groundedMelee[side+'Rotation']));const toe=bone(side+'ToeBase');if(toe)toe.rotateX((stance[side.toLowerCase()+'Toe']||0)*k)}}}
   bone('LeftArm').rotateX(-.35-pose.plant*.3);bone('LeftForeArm').rotateX(-.75);bone('Head').rotateY(-pose.twist*.5);
   if(!paired&&pose.counterGuard)poseMeleeArm(unit,pose.counterGuard,'Left');
   if(paired){poseMeleeArm(unit,pairedMeleeArmPose(unit,context.meleePhase,'Right'));poseMeleeArm(unit,pairedMeleeArmPose(unit,context.meleePhase,'Left'),'Left')}else poseMeleeArm(unit,pose);
  }
  // The shoulder cannons are on the backpack (as on a Guncannon): firing them does not raise or point the arms (2026-10-31 user).
  else if(poseWeapon===3){bone('RightForeArm').rotateX(-.35);bone('LeftArm').rotateX(context.guard?-.9:-.18);bone('LeftForeArm').rotateX(context.guard?-.9:-.3)}
  else {bone('RightForeArm').rotateX(-.3);bone('LeftArm').rotateX(context.guard?-.9:-.2);bone('LeftForeArm').rotateX(context.guard?-.9:-.25);unit.g.updateMatrixWorld(true);const arm=bone('RightArm'),hand=bone('RightHand'),current=hand.getWorldPosition(new T.Vector3()).sub(arm.getWorldPosition(new T.Vector3())).normalize(),desired=new T.Vector3(.15,-.16,-1).normalize().applyQuaternion(unit.g.getWorldQuaternion(new T.Quaternion())),world=arm.getWorldQuaternion(new T.Quaternion()).premultiply(new T.Quaternion().setFromUnitVectors(current,desired));arm.quaternion.copy(arm.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(world))}
  if(movingGrounded&&forward<-.12){const back=T.MathUtils.clamp(-forward,0,1);bone('Hips').rotateX(.07*back);bone('Spine02').rotateX(.08*back)}
  if(movingGrounded&&!context.travelAim&&Math.abs(context.strafe||0)>.02){const side=T.MathUtils.clamp(context.strafe,-1,1);bone('Hips').rotateY(-side*.09);bone('Spine02').rotateZ(-side*.07);bone('LeftUpLeg').rotateZ(side*.055);bone('RightUpLeg').rotateZ(-side*.055);bone('Head').rotateZ(side*.025)}
  if(context.aim&&context.meleePhase==null){const aim=unit.g.worldToLocal(context.aim.clone()),yaw=Math.atan2(aim.x,-aim.z);
   if(context.travelAim&&movingGrounded){const twist=aimTwist(yaw);bone('Spine').rotateY(-twist.torso*.25);bone('Spine01').rotateY(-twist.torso*.35);bone('Spine02').rotateY(-twist.torso*.4);bone('Head').rotateY(-twist.head);r.travelAim={yaw,...twist};
    // Aim each arm from its own shoulder, rather than mirroring a forward pose
    // across a chassis that now faces sideways. The outside arm extends farther.
    if(!context.repair&&!context.guard&&!r.weaponSwap&&!(r.frame==='lynx'&&poseWeapon===2)&&![3,4,5,6,7].includes(poseWeapon))for(const side of dualFor(unit,poseWeapon)?['Right','Left']:['Right']){
     if(unit.parts[side==='Right'?'right':'left'].hp<=0)continue;
     unit.g.updateMatrixWorld(true);const shoulder=unit.g.worldToLocal(bone(side+'Arm').getWorldPosition(new T.Vector3())),elbow=unit.g.worldToLocal(bone(side+'ForeArm').getWorldPosition(new T.Vector3())),wrist=unit.g.worldToLocal(bone(side+'Hand').getWorldPosition(new T.Vector3())),dir=aim.clone().sub(shoulder).normalize(),reach=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist),outside=side==='Left'?yaw<0:yaw>0;
     const side01=T.MathUtils.clamp((side==='Left'?-yaw:yaw)/.35,-1,1),hand=shoulder.clone().addScaledVector(dir,reach*(.85+.08*side01)); // 2026-11-28: continuous across straight ahead (was .93/.77 by side, an 80 deg arm flip when the target crossed the nose)poseMeleeArm(unit,{hand:hand.toArray(),pole:[side==='Left'?-1:1,-.45,.1]},side);
    }
   }else {r.travelAim=null;const limited=T.MathUtils.clamp(yaw,-.6,.6);bone('Head').rotateY(-limited);bone('Spine02').rotateY(-limited*.35)}}
  if(r.frame==='lynx'&&poseWeapon===2&&!context.repair&&!r.weaponSwap&&unit.parts.right.hp>0){
   const braced=!!context.sniperScope,boosting=!!(air||hover||context.quickBoost>.1);
   // Three distinct states: low carried weapon, compact boost carry, and braced optics.
   const right=braced?[1.12,5.05,-1.15]:boosting?[1.25,4.35,-.65]:[1.45,4.3,-.85];
   const left=braced?[.35,4.9,-2.1]:boosting?[-1.4,4.2,-.25]:[-1.45,4.35,-.3];
   poseMeleeArm(unit,{hand:right,pole:[1,-.3,.5]},'Right');
   if(unit.parts.left.hp>0)poseMeleeArm(unit,{hand:left,pole:[-1,-.3,.45]},'Left');
   bone('Spine02').rotateX(braced?-.08:boosting?.09:0);
   if(braced&&!air&&!hover){bone('LeftUpLeg').rotateX(-.2);bone('RightUpLeg').rotateX(.16);bone('LeftLeg').rotateX(.32);bone('RightLeg').rotateX(.2)}
  }
  if(r.frame!=='lynx'&&!dualFor(unit,poseWeapon)&&[0,1,2,8].includes(poseWeapon)&&context.meleePhase==null&&!context.guard&&!context.repair&&!r.weaponSwap&&unit.parts.left.hp>0){
   // The shield arm stays beside the chassis in the cockpit instead of aiming an empty hand.
   poseMeleeArm(unit,{hand:[-1.5,4.35,-.3],pole:[-1,.25,.55]},'Left');
  }
  // Two-handed rifle hold for the regular army in the event movies (2026-10-31 user: the arm holding the rifle looked wrong, not like a mobile suit): the right hand
  // draws in beside the chest with the elbow bent and tucked, and the left hand takes the fore-grip ahead of it along the line of fire.
  if(context.rifleHold&&context.aim&&context.meleePhase==null&&!fx&&poseWeapon===2&&unit.parts.right.hp>0&&!r.weaponSwap){
   // Support sniper braced hold (lynx coordinates, 2026-12-31 user plan A): the beam rifle stays in both hands while the
   // shoulder cannons fire the normal rounds; only the red sniper beam leaves the rifle muzzle.
   const kick=T.MathUtils.clamp(context.recoil||0,0,1);
   poseMeleeArm(unit,{hand:[1.12,5.05+kick*.06,-1.15+kick*.12],pole:[1,-.3,.5],palm:true},'Right');
   if(unit.parts.left.hp>0)poseMeleeArm(unit,{hand:[.9,5.15+kick*.06,-3.4+kick*.12],pole:[-1,-.3,.45],palm:true},'Left');
   bone('Spine02').rotateX(-.08);bone('LeftUpLeg').rotateX(-.2);bone('RightUpLeg').rotateX(.16);bone('LeftLeg').rotateX(.32);bone('RightLeg').rotateX(.2);
  }
  else if(context.rifleHold&&context.aim&&context.meleePhase==null&&!fx&&poseWeapon===0&&!dualFor(unit,poseWeapon)&&unit.parts.right.hp>0&&!r.weaponSwap){
   unit.g.updateMatrixWorld(true);const aimLocal=unit.g.worldToLocal(context.aim.clone()),shoulderR=unit.g.worldToLocal(bone('RightArm').getWorldPosition(new T.Vector3())),elbowR=unit.g.worldToLocal(bone('RightForeArm').getWorldPosition(new T.Vector3())),wristR=unit.g.worldToLocal(bone('RightHand').getWorldPosition(new T.Vector3())),
    length=shoulderR.distanceTo(elbowR)+elbowR.distanceTo(wristR),dir=aimLocal.clone().sub(shoulderR).normalize();dir.y=T.MathUtils.clamp(dir.y,-.35,.45);dir.normalize();
   // Each round kicks both hands back along the barrel together and lifts the muzzle a little, so the rifle never parts from the supporting hand.
   const kick=T.MathUtils.clamp(context.recoil||0,0,1),grip=shoulderR.clone().addScaledVector(dir,length*(.6-.05*kick)).add(new T.Vector3(-length*.14,-length*.17+length*.015*kick,0));
   poseMeleeArm(unit,{hand:grip.toArray(),pole:[1,-.75,.25]},'Right');
   if(unit.parts.left.hp>0){const fore=grip.clone().addScaledVector(dir,length*.78).add(new T.Vector3(-length*.04,-length*.05,0));poseMeleeArm(unit,{hand:fore.toArray(),pole:[-.9,-.8,.2]},'Left')}
  }
  if(context.recoil>0&&!context.rifleHold&&(context.weapon<4||context.weapon===8)){const kick=T.MathUtils.clamp(context.recoil,0,1),fs=FIRE_STYLE[r.frame]||FIRE_STYLE.standard;bone('Spine02').rotateX(-.1*kick*fs.spine);bone('RightArm').rotateX(-.1*kick*fs.arm);bone('RightForeArm').rotateX(-.24*kick*fs.fore)}if(context.quickBoost>0&&context.meleePhase==null){const dash=T.MathUtils.clamp(context.quickBoost,0,1);bone('Spine02').rotateX(-.28*dash);bone('Hips').rotateX(.12*dash);bone('LeftUpLeg').rotateX(-.16*dash);bone('RightUpLeg').rotateX(-.16*dash);if(!context.cinematicGuard){bone('LeftArm').rotateZ(-.2*dash);bone('RightArm').rotateZ(.2*dash)}}
  if(r.weaponSwap){const ease=Math.sin(Math.PI*swapPhase);bone('Spine02').rotateX(.07*ease);bone('Spine02').rotateY(-.08*ease);bone('RightArm').rotateX(.42*ease);bone('RightArm').rotateZ(-.22*ease);bone('RightForeArm').rotateX(.72*ease);bone('LeftArm').rotateX(-.16*ease);bone('LeftForeArm').rotateX(.24*ease);bone('Head').rotateY(-.06*ease)}
 }
 // Paired weapons (2026-10-31 user: only the machine gun and the shotgun are carried two at a time; melee pairs stay) share the right hand's actual stance, including recoil and the
 // imported arm lengths. Solve the left elbow too; a copied gun rotation alone leaves it hanging.
 if(!context.cinematicGuard&&!context.resultIdle&&!context.deploymentCarry&&!context.deploymentLaunch&&!fx&&!context.repair&&!(context.travelAim&&movingGrounded&&poseWeapon<4)&&dualFor(unit,poseWeapon)&&!(context.meleePhase!=null&&unit.melee?.combo?.dual)&&!(poseWeapon===4&&['long_axe','machete','pile_bunker'].includes(variantFor(unit)))&&unit.parts.left.hp>0){
  unit.g.updateMatrixWorld(true);const hand=unit.g.worldToLocal(bone('RightHand').getWorldPosition(new T.Vector3())),elbow=unit.g.worldToLocal(bone('RightForeArm').getWorldPosition(new T.Vector3())),shoulder=unit.g.worldToLocal(bone('LeftArm').getWorldPosition(new T.Vector3()));
  hand.x*=-1;elbow.x*=-1;elbow.sub(shoulder);poseMeleeArm(unit,r.travelPose?.Left||(context.meleePhase==null&&poseWeapon>=4?idleMeleeGuard(unit,poseWeapon):{hand:hand.toArray(),pole:elbow.toArray()}),'Left');
 }
 if(context.cinematicGuard&&unit.frame==='carlo'&&poseWeapon===5&&dualFor(unit,5)&&unit.parts.left.hp>0){
  // Carlo holds one blade high as a guard and the other across the waist;
  // the two grips stay fixed during radio dialogue instead of mirroring a wave.
  poseMeleeArm(unit,{hand:[-1.05,5.95,-1.72],direction:[.78,.05,-.62],pole:[-1,-.15,.35]},'Left');
 }
 if(!fx&&context.hitReact?.cutType){const hit=context.hitReact,local=(hit.cutDirection||hit.dir).clone().applyQuaternion(unit.g.getWorldQuaternion(new T.Quaternion()).invert()),pose=window.MeleeMotion.reaction(hit,local.toArray());r.carrier.rotation.x+=pose.bodyPitch;r.carrier.rotation.z=pose.bodyRoll;bone('Spine02').rotateX(pose.pitch);bone('Spine02').rotateY(pose.yaw);bone('Spine02').rotateZ(pose.roll);bone('Hips').rotateY(pose.hipsYaw);bone('Head').rotateX(pose.headPitch);bone('LeftArm').rotateZ(-pose.leftArm);bone('RightArm').rotateZ(pose.rightArm);bone('LeftLeg').rotateX(pose.leftKnee);bone('RightLeg').rotateX(pose.rightKnee);bone('LeftUpLeg').rotateX(-pose.leftKnee*.45);bone('RightUpLeg').rotateX(-pose.rightKnee*.45)}
 else if(!fx&&context.hitReact){const hit=context.hitReact,p=T.MathUtils.clamp(hit.elapsed/hit.duration,0,1),amp=Math.sin(p*Math.PI)*hit.strength,local=hit.dir.clone().applyQuaternion(unit.g.getWorldQuaternion(new T.Quaternion()).invert()),yaw=Math.atan2(local.x,-local.z);bone('Spine02').rotateX(.34*amp);bone('Spine02').rotateY(-yaw*.22*amp);bone('Hips').rotateY(yaw*.12*amp);bone('Head').rotateX(.24*amp);bone('LeftArm').rotateZ(-.14*amp);bone('RightArm').rotateZ(.14*amp);bone('LeftArm').rotateX(.18*amp);bone('RightArm').rotateX(.18*amp);bone('LeftForeArm').rotateX(.3*amp);bone('RightForeArm').rotateX(.3*amp)}
 if(context.deploymentBrace>0&&!fx){const k=T.MathUtils.clamp(context.deploymentBrace,0,1);bone('LeftUpLeg').rotateX(-.5*k);bone('RightUpLeg').rotateX(-.5*k);bone('LeftLeg').rotateX(.95*k);bone('RightLeg').rotateX(.95*k);bone('Spine02').rotateX(-.14*k);bone('LeftFoot').rotateX(-.45*k);bone('RightFoot').rotateX(-.45*k)}
 // Rail launch is a braced carrying pose, not a firing pose. Fade it only after separation.
 if(context.deploymentLaunch>0&&!fx){const k=T.MathUtils.clamp(context.deploymentLaunch,0,1);bone('LeftUpLeg').rotateX(-.55*k);bone('RightUpLeg').rotateX(-.55*k);bone('LeftLeg').rotateX(1.05*k);bone('RightLeg').rotateX(1.05*k);bone('Spine02').rotateX(-.12*k);bone('LeftFoot').rotateX(-.5*k);bone('RightFoot').rotateX(-.5*k);}
 if((context.deploymentCarry||context.deploymentLaunch)>0&&!fx){const k=T.MathUtils.clamp(context.deploymentCarry||context.deploymentLaunch,0,1);unit.g.updateMatrixWorld(true);
  for(const side of ['Right','Left']){const shoulder=unit.g.worldToLocal(bone(side+'Arm').getWorldPosition(new T.Vector3())),hand=shoulder.clone().add(new T.Vector3(side==='Right'?.18:-.18,-1.75,-.55));const current=unit.g.worldToLocal(bone(side+'Hand').getWorldPosition(new T.Vector3())).lerp(hand,k);poseMeleeArm(unit,{hand:current.toArray(),pole:[side==='Right'?1:-1,0,.35]},side)}
 }
 if(context.disarmed&&!fx){for(const name of ['RightArm','RightForeArm','RightHand']){const b=bone(name),index=r.bones.indexOf(b);b.quaternion.copy(r.cleanPose[index])}}
 if(context.resultIdle&&!fx){for(let i=0;i<r.skin.skeleton.bones.length;i++){const b=r.skin.skeleton.bones[i],rest=r.neutralPose[i];b.position.copy(rest.position);b.quaternion.copy(rest.quaternion)}unit.g.updateMatrixWorld(true);for(const side of ['Right','Left']){const shoulder=unit.g.worldToLocal(bone(side+'Arm').getWorldPosition(new T.Vector3())),elbow=unit.g.worldToLocal(bone(side+'ForeArm').getWorldPosition(new T.Vector3())),wrist=unit.g.worldToLocal(bone(side+'Hand').getWorldPosition(new T.Vector3())),reach=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist),sign=side==='Right'?1:-1;poseMeleeArm(unit,{hand:shoulder.clone().add(new T.Vector3(sign*reach*.20,-reach*.975,-.02)).toArray(),pole:[sign*.15,0,-1]},side)}}
 // Twin-cannon firing stance (2026-11-01 user, with Guncannon references): while the backpack cannons are lowered to fire, the machine drops its hips -
 // both knees bend, the stance opens a little and the upper body leans into the recoil. The feet-on-ground pass below then lowers the body to match.
 // Eased in and out with the cannons themselves; walking eases it off.
 {const want=!fx&&!air&&!hover&&!context.space&&!context.resultIdle&&r.equipment?.cannon?.visible&&stowsCannon(unit)?(r.cannonReady??0)*(1-Math.min(1,moving||0)*.65):0;
  r.cannonBrace=context.deploymentCarry||context.deploymentLaunch?0:T.MathUtils.lerp(r.cannonBrace||0,want,dt>0?1-Math.exp(-dt*9):1);const k=r.cannonBrace*r.cannonBrace*(3-2*r.cannonBrace);
  if(k>.01){bone('LeftUpLeg').rotateX(-.9*k);bone('RightUpLeg').rotateX(-.78*k);bone('LeftLeg').rotateX(1.45*k);bone('RightLeg').rotateX(1.3*k);bone('LeftFoot').rotateX(-.55*k);bone('RightFoot').rotateX(-.52*k);
   bone('LeftUpLeg').rotateZ(-.2*k);bone('RightUpLeg').rotateZ(.2*k);bone('Spine02').rotateX(-.2*k);bone('Head').rotateX(.14*k)}}
 // Firing stance per frame (2026-12-08: standard, Lynx and Grendel fired with the identical pose, only the body differed). Heavy frames plant a wider knee bend and soak the kick in the
 // torso; light frames lean into the shot with a sharper arm kick. A fraction of the cannon brace above, eased in and out, off while airborne, in melee, or walking.
 {const fs=FIRE_STYLE[r.frame]||FIRE_STYLE.standard,aimed=!fx&&!air&&!hover&&!context.space&&!context.resultIdle&&!context.deploymentCarry&&!context.deploymentLaunch&&!unit.melee&&context.meleePhase==null&&!context.guard&&!r.weaponSwap&&!!context.rangedAim&&[0,1,2,8].includes(context.weapon??r.selectedWeapon??0)&&!r.equipment?.cannon?.visible&&!(r.frame==='lynx'&&(context.weapon??r.selectedWeapon??0)===2),
   want=aimed?1-Math.min(1,moving||0)*.85:0;r.fireBrace=context.resultIdle||context.deploymentCarry||context.deploymentLaunch?0:T.MathUtils.lerp(r.fireBrace||0,want,dt>0?1-Math.exp(-dt*8):1); // sortie / result poses never inherit a brace left from the last shot (2026-12-09 audit)
  const k=r.fireBrace*r.fireBrace*(3-2*r.fireBrace),s=k*fs.sink;
  if(s>.004){bone('LeftUpLeg').rotateX(-.9*s);bone('RightUpLeg').rotateX(-.78*s);bone('LeftLeg').rotateX(1.45*s);bone('RightLeg').rotateX(1.3*s);bone('LeftFoot').rotateX(-.55*s);bone('RightFoot').rotateX(-.52*s);
   bone('LeftUpLeg').rotateZ(-.2*s);bone('RightUpLeg').rotateZ(.2*s)}
  // One foot forward, the other back (2026-12-09 reference frames: the firing stance is staggered, not square). The lynx already carries its own stagger.
  if(r.frame!=='lynx'&&k>.01){bone('LeftUpLeg').rotateX(-.11*k);bone('LeftLeg').rotateX(.04*k);bone('RightUpLeg').rotateX(.1*k);bone('RightLeg').rotateX(-.05*k)}
  if(k>.01)bone('Spine02').rotateX(fs.lean*k)}
 // Crouch (basic posture, driven by index.html through context.crouch): a symmetric two-leg bend in
 // the cannon-brace family. The grounded foot-height pass below settles the carrier, so feet stay planted.
 {const want=!fx&&!air&&!hover&&!context.space&&!unit.melee?(context.crouch||0)*(1-Math.min(1,moving||0)*.45):0;
  r.crouchBlend=T.MathUtils.lerp(r.crouchBlend||0,want,dt>0?1-Math.exp(-dt*10):1);const k=r.crouchBlend*r.crouchBlend*(3-2*r.crouchBlend);
  if(k>.01){bone('LeftUpLeg').rotateX(-.95*k);bone('RightUpLeg').rotateX(-.72*k);bone('LeftLeg').rotateX(1.5*k);bone('RightLeg').rotateX(1.22*k);bone('LeftFoot').rotateX(-.55*k);bone('RightFoot').rotateX(-.46*k);bone('LeftUpLeg').rotateZ(-.08*k);bone('RightUpLeg').rotateZ(.08*k);bone('Spine02').rotateX(-.16*k);bone('Head').rotateX(.12*k);bone('LeftForeArm').rotateX(-.55*k);bone('RightForeArm').rotateX(-.55*k);bone('LeftArm').rotateX(-.18*k);bone('RightArm').rotateX(-.18*k)}}
 if(fx){
  // Kneel (front leg planted, rear knee down) and blown-back flail, driven by index.html through context.fx.
  const k=fx.kneel||0,f=fx.flail||0;
  if(k>0&&(fx.deathKneel||fx.getup>0)&&r.mechanics?.legs?.Left&&r.mechanics?.legs?.Right){
   // Fatal kneel (2026-12-17 user reference): left foot planted with the knee up, right knee on the
   // ground, torso sunk and bowed, left hand resting on the raised knee, right arm hanging limp.
   // Solved with the mechanical leg/arm IK from the idle stance so the knee and sole really reach
   // the ground; the old fixed bone rotations left the rear foot in the air and the arms stiff.
   const kk=k*k*(3-2*k);unit.g.updateMatrixWorld(true);
   const at=n=>unit.g.worldToLocal(bone(n).getWorldPosition(new T.Vector3()));
   const cur={Left:at('LeftFoot'),Right:at('RightFoot'),LeftHand:at('LeftHand'),RightHand:at('RightHand')};
   const footRot={Left:bone('LeftFoot').getWorldQuaternion(new T.Quaternion()),Right:bone('RightFoot').getWorldQuaternion(new T.Quaternion())};
   r.carrier.position.y-=2.3*kk;unit.g.updateMatrixWorld(true);
   const mix=(a,b)=>a.clone().lerp(new T.Vector3(...b),kk).toArray();
   solveMechanicalLeg(T,unit,r,'Left',mix(cur.Left,[-1.15,.8,-1.6]),[0,0,-1]);
   solveMechanicalLeg(T,unit,r,'Right',mix(cur.Right,[1.15,.45,2.0]),[0,-1,-.15]);
   unit.g.updateMatrixWorld(true);
   for(const side of ['Left','Right']){const foot=bone(side+'Foot');foot.quaternion.copy(foot.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(footRot[side]))}
   bone('Hips').rotateX(.12*kk);bone('Spine01')?.rotateX(.35*kk);bone('Spine02').rotateX(.42*kk);bone('Head').rotateX(.45*kk);
   unit.g.updateMatrixWorld(true);const knee=at('LeftLeg');
   if(unit.parts.left.hp>0)poseMeleeArm(unit,{hand:mix(cur.LeftHand,[knee.x-.45,knee.y+.45,knee.z-.1]),elbowPole:[-1,-.35,.35],armExtension:1},'Left');
   if(unit.parts.right.hp>0)poseMeleeArm(unit,{hand:mix(cur.RightHand,[2.0,2.4,-.6]),elbowPole:[1,-.25,.65],armExtension:1},'Right');
  }
  else if(k>0){bone('LeftUpLeg').rotateX(-1.3*k);bone('LeftLeg').rotateX(1.35*k);bone('RightUpLeg').rotateX(-.1*k);bone('RightLeg').rotateX(2.2*k);bone('Spine02').rotateX(-.35*k);bone('Head').rotateX(-.3*k);bone('LeftArm').rotateX(-.4*k);bone('RightArm').rotateX(-.4*k)}
  if(f>0){bone('LeftArm').rotateZ(-1.1*f);bone('RightArm').rotateZ(1.1*f);bone('LeftForeArm').rotateX(-.6*f);bone('RightForeArm').rotateX(-.6*f);bone('LeftUpLeg').rotateX(.5*f);bone('RightUpLeg').rotateX(-.35*f);bone('Head').rotateX(.5*f)}
  const spread=T.MathUtils.clamp(fx.sprawl||0,0,1);if(spread>0){bone('LeftUpLeg').rotateZ(-.72*spread);bone('RightUpLeg').rotateZ(.58*spread);bone('LeftLeg').rotateX(1.25*spread);bone('RightLeg').rotateX(.22*spread);bone('LeftArm').rotateX(-.32*spread);bone('RightArm').rotateX(.18*spread);bone('LeftForeArm').rotateZ(-.24*spread);bone('RightForeArm').rotateZ(.18*spread)}
  r.carrier.rotation.x=fx.tilt||0;r.carrier.rotation.z=fx.roll||0;
 }
 const shieldGuard=!!context.guard&&!context.repair&&!fx&&!unit.melee&&unit.parts.left.hp>0&&!(dualFor(unit,poseWeapon)&&!(poseWeapon===4&&variantFor(unit)==='pile_bunker'));r.guardBlend=T.MathUtils.damp(r.guardBlend||0,shieldGuard?1:0,16,dt);if(r.guardBlend>.001){unit.g.updateMatrixWorld(true);const hand=unit.g.worldToLocal(bone('LeftHand').getWorldPosition(new T.Vector3())).lerp(new T.Vector3(-.55,5.55,-2.35),r.guardBlend);poseMeleeArm(unit,{hand:hand.toArray(),pole:[-1,.35,-.3]},'Left')}
 const attack=unit.g.userData.riggedAttack||0;if(attack>0){unit.g.userData.riggedAttack=Math.max(0,attack-dt);const swing=Math.sin((1-attack/.42)*Math.PI);r.skin.skeleton.getBoneByName('RightArm').rotateX(-swing*.75);r.skin.skeleton.getBoneByName('RightForeArm').rotateZ(swing*.6)}unit.g.updateMatrixWorld(true);
 floorIdleArms(unit,r,dt,name==='idle'&&!air&&!hover&&context.meleePhase==null&&!fx&&!context.repair&&!context.guard&&!r.weaponSwap&&!r.travelPose&&!context.cinematicGuard);
 // 2026-11-28 user ("ぴくぴくはゆるさん"): pose-mode switches (travel-facing on/off, weapon, hover/air, guard, scope,
 // leaving melee) used to replace the arm/torso pose in one frame — 40-120 deg jumps, and back again when the switch
 // flickered. The switch signature is recorded here; presentPoses() fades it just before the frame is drawn.
 const evade=context.evadePose;
 if(evade&&!fx){
  applyEvadePosture(r,evade,bone);
  r.carrier.updateWorldMatrix(true,true);
 }else if(!fx){applyTravelPosture(r,context,moving,hover,air,bone,dt);r.carrier.updateWorldMatrix(true,true)}
 if(fx&&fx.tilt>.05){r.carrier.position.y=0;unit.g.updateMatrixWorld(true);const skinToUnit=unit.g.matrixWorld.clone().invert().multiply(r.skin.matrixWorld),pt=new T.Vector3();let mn=Infinity;for(const index of r.footVertices)mn=Math.min(mn,r.skin.getVertexPosition(index,pt).applyMatrix4(skinToUnit).y);r.carrier.position.y=(isFinite(mn)?-mn:(fx.lift||0))+(fx.getup>0?-2.3*Math.pow(fx.kneel||0,2)*(3-2*(fx.kneel||0)):0);unit.g.updateMatrixWorld(true)}
 else if((fx?.deathKneel||fx?.getup>0)&&fx.kneel>0){/* the fatal kneel already sank the carrier and solved both legs to the ground */}
 else if(!air&&!hover&&r.footVertices.length&&!groundedMeleePose&&!r.landingIK){if(r.stance)levelStanceFeet(unit,r.stance);const skinToUnit=unit.g.matrixWorld.clone().invert().multiply(r.skin.matrixWorld),point=new T.Vector3();let min=Infinity;for(const index of r.footVertices)min=Math.min(min,r.skin.getVertexPosition(index,point).applyMatrix4(skinToUnit).y);r.carrier.position.y=T.MathUtils.clamp(-min,-1.5,1.5);unit.g.updateMatrixWorld(true)}
 if(evade&&!fx)r.carrier.position.y+=evade.lift;
 if(!evade&&!fx&&!air&&!hover&&!groundedMeleePose&&!r.landingIK)fitMoleRunFeetToTerrain(unit,r);
 if(r.weapon){r.weapon.visible=unit.parts.right.hp>0;const hand=r.skin.skeleton.getBoneByName('RightHand');r.weapon.position.copy(unit.g.worldToLocal(hand.getWorldPosition(new T.Vector3())));r.weapon.quaternion.copy(unit.g.getWorldQuaternion(new T.Quaternion()).invert().multiply(hand.getWorldQuaternion(new T.Quaternion())));r.weapon.rotateZ(-Math.PI/2)}
 if(r.equipment)updateEquipment(unit,{...(context.hitReact?.melee?{...context,aim:null}:context),dt});
 applyGunCarry(unit,r,context,poseWeapon,dt);
 if(dialogueGuardOn(unit,context)&&poseWeapon===5&&dualFor(unit,5)){if(nativeDialogueFrame(unit))poseNativeDialogueGuard(unit,dt);else poseDualSaberDialogueGuard(unit,T.MathUtils.clamp(context.dialogueGuard,0,1),context.lowerSabers);}
 else if(dualSaberCarryAllowed(unit,context,poseWeapon)){if(nativeDialogueFrame(unit))poseNativeDialogueGuard(unit,dt);else poseDualSaberCarry(unit);}
 r.poseSig=[!!r.travelAim,poseWeapon,r.selectedWeapon??unit.g.userData.selectedWeapon,!!(air||hover),context.meleePhase!=null,!!context.guard,!!context.sniperScope,!!unit.melee].join('|');r.poseSkip=context.meleePhase!=null;r.equipCtx=context.hitReact?.melee?{...context,aim:null}:context;
 // Four batched emissive jets follow this chassis' backpack and calves. No smoke particles in vacuum.
 const jetPower=fx||context.repair||unit.flightPack&&unit.flightState&&!unit.flightState.powered?0:context.deploymentJet!==undefined?context.deploymentJet:evade?evade.jet*2.25:Math.max(context.quickBoost||0,hover?1:context.space?(moving>.08?.25:0):air?.45:0);r.jetPower=jetPower;
 if(jetPower>0&&!r.thrusters){const geometry=flameGeometry(T,.9);const material=jetMaterial(T,0xffffff);const ports=NOZZLES[r.model]?.length||4;r.thrusters=new T.InstancedMesh(geometry,material,ports*2);for(let i=0;i<ports*2;i++)r.thrusters.setColorAt(i,new T.Color(i<ports?0x2c7dff:0xbfe9ff));r.thrusters.name='batched-backpack-calf-exhaust';r.thrusters.frustumCulled=false;unit.g.add(r.thrusters);r.jetDummy=new T.Object3D()}
 if(r.thrusters){r.thrusters.visible=jetPower>0;if(jetPower>0){const dummy=r.jetDummy;let i=0;const hmv=unit.booster==='high_mobility_vernier',nozzles=NOZZLES[r.model],evadeDir=sidestepExhaust(context);
  // Measured nozzles: hovering or falling (not dashing) turns the flames further down, so the machine reads as held up by them.
  if(nozzles){const down=!context.space&&(hover||air)&&!(context.quickBoost>0)?.45:0,inv=new T.Matrix4().copy(unit.g.matrixWorld).invert(),lean=jetLean(unit,r,dt);for(const [name,p,d] of nozzles){const b=bone(name);b.updateWorldMatrix(true,false);const back=i<2,w=b.localToWorld(new T.Vector3(...p)),tip=b.localToWorld(new T.Vector3(p[0]+d[0]*40,p[1]+d[1]*40,p[2]+d[2]*40));let point=w.clone().applyMatrix4(inv),dir=tip.applyMatrix4(inv).sub(point).normalize();
   // The high-mobility pack fires from its own two pods (the equipment mounted behind the chest).
   if(hmv&&back){point=unit.g.worldToLocal(bone('Spine02').getWorldPosition(new T.Vector3())).add(new T.Vector3((i?1:-1)*1.05,.2,4.15));dir=new T.Vector3(0,-.12,1).normalize()}if(down)dir.lerp(new T.Vector3(0,-1,0),down).normalize();dir.add(lean).normalize();if(evadeDir)dir.copy(evadeDir);
   dummy.position.copy(point);dummy.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir);dummy.scale.setScalar((back?1:.7)*(.65+jetPower*.55));dummy.scale.y=(back?(hmv?5:3.7):2.4)*jetPower*jetFlicker(r.mixer.time,i);dummy.updateMatrix();r.thrusters.setMatrixAt(i++,dummy.matrix);
   {dummy.rotateY((r.mixer.time*9+i)%(Math.PI*2));dummy.scale.x*=.5;dummy.scale.z*=.5;dummy.scale.y*=.55*(1+.12*Math.sin(r.mixer.time*61+i*2));dummy.updateMatrix();r.thrusters.setMatrixAt(i+(NOZZLES[r.model]?.length||4)-1,dummy.matrix)}}}
  else for(const [name,sign] of [['Spine02',-1],['Spine02',1],['LeftLeg',-1],['RightLeg',1]]){const point=unit.g.worldToLocal(bone(name).getWorldPosition(new T.Vector3())),back=name==='Spine02';dummy.position.copy(point).add(new T.Vector3(back?sign*(unit.booster==='high_mobility_vernier'?1.05:.65):0,back?.2:-.35,back?(unit.booster==='high_mobility_vernier'?4.15:1.12):.62));dummy.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),evadeDir??new T.Vector3(0,back?-.12:-.28,1).normalize());dummy.scale.setScalar((back?1:.7)*(.65+jetPower*.55));dummy.scale.y=(back?(unit.booster==='high_mobility_vernier'?5:3.7):2.4)*jetPower*jetFlicker(r.mixer.time,i);dummy.updateMatrix();r.thrusters.setMatrixAt(i++,dummy.matrix);
   // With the flame art: a narrower, shorter white-hot core inside each flame (same draw).
   {const roll=r.mixer.time*9+i;dummy.rotateY(roll%(Math.PI*2));dummy.scale.x*=.5;dummy.scale.z*=.5;dummy.scale.y*=.55*(1+.12*Math.sin(r.mixer.time*61+i*2));dummy.updateMatrix();r.thrusters.setMatrixAt(i+(NOZZLES[r.model]?.length||4)-1,dummy.matrix)}}r.thrusters.instanceMatrix.needsUpdate=true}}
 for(const sign of [-1,1]){const jet=unit.g.userData['jet'+sign];if(jet&&!jet.userData.flameArt)artJet(jet);if(jet&&NOZZLES[r.model]){jet.visible=false;continue}if(jet)jet.visible=(!unit.flightPack||!!unit.flightState?.powered)&&((hover&&(!unit.enemy||unit.alert))||air)}
 relaxUnarmedHands(r,unit);followShoulderArmour(T,unit,r);
 if(unit.frame==='ground_ace'&&context.aceAmbush){
  const mode=context.meleePhase!=null?'strike':context.quickBoost?'boost':'carry';
  blendGroundAcePose(unit,r,poseWeapon,dt,mode,'ambush');
 }
 // Keep GPU bone matrices current even when a paused frame is rendered again after a rooftop pose update.
 r.skin.skeleton.update();
 if(unit.frame==='carlo'&&!context.dialogueGuard){r.dialogueGuardStart=null;if(context.cinematic){const points={},holders={};for(const [side,h]of [['Right',r.equipment.saber],['Left',r.offhandWeapon]]){points[side]=unit.g.worldToLocal(bone(side+'Hand').localToWorld(r.handGrips[side].point.clone()));if(h)holders[side]=h.quaternion.clone()}r.dialoguePrePose={bones:r.skin.skeleton.bones.map(b=>({position:b.position.clone(),quaternion:b.quaternion.clone()})),carrierX:r.carrier.rotation.x,carrierZ:r.carrier.rotation.z,carrierAt:r.carrier.position.clone(),points,holders}}}
}
// Static radio stance is separate from attack/flight guard. Both palms are low,
// both blades point away from the partner, and the real hand owns each grip.
const dualSaberGuardAxes=(unit,r)=>window.BodyFrame.guardAxes(unit,r); // body-frame.js
function solveDualSaberGuardArm(unit,side,target){
 const r=unit.g.userData.skinnedLegion,{across,forward}=dualSaberGuardAxes(unit,r),sign=side==='Right'?1:-1,pole=forward.addScaledVector(across,sign*.15).add(new T.Vector3(0,-.2,0));solveMechanicalArm(T,unit,r,{hand:target,palm:true,elbowPole:pole.toArray()},side);
}
function fitDualSaberGuardGrip(unit,r,side,direction,wristLimit=MAX_WRIST_ANGLE){
 const hand=r.skin.skeleton.getBoneByName(side+'Hand'),fore=hand.parent,rest=r.handGrips[side].rest,basis=gripBasis[side==='Right'?'blade':'leftBlade'],world=unit.g.getWorldQuaternion(new T.Quaternion()).multiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(-1,0,0),direction)),axis=new T.Vector3(-1,0,0).applyQuaternion(world),from=hand.position.clone().normalize().applyQuaternion(world.clone().multiply(basis).multiply(rest.clone().invert())),to=hand.getWorldPosition(new T.Vector3()).sub(fore.getWorldPosition(new T.Vector3())).normalize();
 // Free roll belongs to the imported forearm frame, not an assumed hand +Y.
 from.addScaledVector(axis,-from.dot(axis));to.addScaledVector(axis,-to.dot(axis));if(from.lengthSq()>1e-6&&to.lengthSq()>1e-6){from.normalize();to.normalize();world.premultiply(new T.Quaternion().setFromAxisAngle(axis,Math.atan2(axis.dot(from.clone().cross(to)),from.dot(to))))}
 return fitMechanicalGrip(T,{fore,hand,rest,basis,weaponWorld:world,maxWrist:wristLimit,maxForearmTwist:1.35});
}
// Native skeletons retain the current animated pelvis, legs and carrier.
// Only arm chains are solved; imported neutral poses are not gameplay poses.
function guardBladeDirection(side,out,forward){return side==='Right'?out.clone().multiplyScalar(.38).addScaledVector(forward,.18).add(new T.Vector3(0,.91,0)).normalize():out.clone().multiplyScalar(.9).addScaledVector(forward,.08).add(new T.Vector3(0,-.3,0)).normalize()}
function poseNativeDialogueGuard(unit,dt){
 const r=unit.g.userData.skinnedLegion,bone=n=>r.skin.skeleton.getBoneByName(n),at=n=>unit.g.worldToLocal(bone(n).getWorldPosition(new T.Vector3()));
 unit.g.updateMatrixWorld(true);
 // The body's own axes (shoulders across, toes forward), not the unit's -Z/X: the stage 3 ace's skeleton sits a quarter
 // turn round in its group, so "out = sign of x" sent both hands to the same side, behind the hips, with both blades
 // trailing backwards (2026-11-29 user, back view). Measured from the bones each frame like the carry guard.
 const axes=dualSaberGuardAxes(unit,r),forward=axes.forward,chains=[];
 for(const side of ['Right','Left']){
  const hand=bone(side+'Hand'),holder=side==='Right'?r.equipment.saber:r.offhandWeapon;if(!holder)continue;
  const shoulder=at(side+'Arm'),out=axes.across.clone().multiplyScalar(side==='Right'?1:-1);
  const before=['Shoulder','Arm','ForeArm','Hand'].map(n=>bone(side+n)).filter(Boolean).map(b=>({b,q:b.quaternion.clone()}));
  // The Efreet Custom victory stance the user chose (efreet_win_129.0.jpg, 2026-11-17; repeated 2026-11-29): asymmetric.
  // Right hand raised to the chest, blade standing up and a little out at about 65 deg (2026-11-29 user: stand it more); left hand low, blade out and a little down.
  const direction=guardBladeDirection(side,out,forward);
  // User-selected Efreet victory stance: about a right angle at the elbow,
  // upper arm lowered, forearm opening out; retain each model's real lengths.
  const upper=at(side+'Arm').distanceTo(at(side+'ForeArm')),lower=at(side+'ForeArm').distanceTo(at(side+'Hand')),elbowAngle=100*Math.PI/180;
  const groundAce=unit.frame==='ground_ace';
  const reach=Math.sqrt(upper*upper+lower*lower-2*upper*lower*Math.cos(elbowAngle));
  const target=shoulder.clone().addScaledVector(out,reach*(groundAce?.42:.62)).add(new T.Vector3(0,-reach*(side==='Right'?(groundAce?.5:.45):(groundAce?.88:.78)),0)).addScaledVector(forward,side==='Right'?reach*.35:groundAce?reach*.20:0);
  solveMechanicalArm(T,unit,r,{hand:target.toArray(),palm:false,elbowPole:(groundAce?out.clone().multiplyScalar(.35).add(new T.Vector3(0,-1,0)).addScaledVector(forward,-.75):out.clone().multiplyScalar(-.2).add(new T.Vector3(0,-1,0)).addScaledVector(forward,.15)).toArray()},side);
  unit.g.updateMatrixWorld(true);
  const chain=[bone(side+'Arm'),bone(side+'ForeArm'),hand],saved=chain.map(b=>b.quaternion.clone()),wrist=at(side+'Hand'),bodyInverse=unit.g.getWorldQuaternion(new T.Quaternion()).invert();let best=null;
  const poleKey='nativeGuardPole'+side,cachedPole=r[poleKey];
  const axis=wrist.clone().sub(shoulder).normalize();
  const elbow=at(side+'ForeArm').sub(shoulder);
  const anatomicalPole=elbow.addScaledVector(axis,-elbow.dot(axis)).normalize();
  for(let attempt=0;attempt<(cachedPole===undefined?24:1);attempt++){
   const i=cachedPole??attempt;
   chain.forEach((b,j)=>b.quaternion.copy(saved[j]));unit.g.updateMatrixWorld(true);
   const angle=i*Math.PI*2/24;
   const pole=groundAce?anatomicalPole.clone().applyAxisAngle(axis,(i/23-.5)*Math.PI/2):new T.Vector3(Math.cos(angle),0,Math.sin(angle));
   solveMechanicalArm(T,unit,r,{hand:wrist.toArray(),palm:false,elbowPole:pole.toArray()},side);unit.g.updateMatrixWorld(true);
   const fit=fitDualSaberGuardGrip(unit,r,side,direction,0),actual=new T.Vector3(-1,0,0).applyQuaternion(fit.actualWorld).applyQuaternion(bodyInverse),error=actual.angleTo(direction);
   if(!best||error<best.error)best={error,index:i,q:chain.map(b=>b.quaternion.clone())};
  }
  if(best){r[poleKey]=best.index;chain.forEach((b,i)=>b.quaternion.copy(best.q[i]));}unit.g.updateMatrixWorld(true);
  chains.push({side,hand,holder,before});
 }
 for(const {side,hand,holder,before}of chains){
  for(const {b,q}of before){const key='nativeGuard'+b.uuid,previous=r[key]||q;r[key]=previous.clone().slerp(b.quaternion,1-Math.exp(-Math.max(0,dt)*12));b.quaternion.copy(r[key]);}
  unit.g.updateMatrixWorld(true);
  // Fit the wrist to the interpolated arm, rather than interpolating two
  // independently fitted wrist frames through the torso.
  const out=axes.across.clone().multiplyScalar(side==='Right'?1:-1),direction=guardBladeDirection(side,out,forward);
  fitDualSaberGuardGrip(unit,r,side,direction,0);unit.g.updateMatrixWorld(true);
  const basis=gripBasis[side==='Right'?'blade':'leftBlade'],world=hand.getWorldQuaternion(new T.Quaternion()).multiply(basis.clone().invert());holder.quaternion.copy(unit.g.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));
  holder.position.copy(unit.g.worldToLocal(hand.localToWorld(r.handGrips[side].point.clone()))).sub(holder.userData.grip.clone().multiply(holder.scale).applyQuaternion(holder.quaternion));
 }
 unit.g.updateMatrixWorld(true);r.skin.skeleton.update();
}
function poseDualSaberDialogueGuard(unit,blend,lower=0){
 const r=unit.g.userData.skinnedLegion,bones=r.skin.skeleton.bones,bone=n=>r.skin.skeleton.getBoneByName(n),start=r.dialogueGuardStart||r.dialoguePrePose,carrierX=blend<1&&start?start.carrierX:r.carrier.rotation.x,carrierZ=blend<1&&start?start.carrierZ:r.carrier.rotation.z,carrierAt=blend<1&&start?start.carrierAt:r.carrier.position,saved=blend<1?(start?.bones||bones.map(b=>({position:b.position.clone(),quaternion:b.quaternion.clone()}))):null;
 if(start)r.dialogueGuardStart=start;
 if(!r.dialogueGuardPose){
  for(let i=0;i<bones.length;i++){bones[i].position.copy(r.neutralPose[i].position);bones[i].quaternion.copy(r.neutralPose[i].quaternion)}
  r.carrier.rotation.x=0;r.carrier.rotation.z=0;r.carrier.position.set(0,0,0);unit.g.updateMatrixWorld(true);
  const at=n=>unit.g.worldToLocal(bone(n).getWorldPosition(new T.Vector3())),height=9,holders={},feet=Object.fromEntries(['Right','Left'].map(side=>[side,{target:at(side+'Foot'),rotation:bone(side+'Foot').getWorldQuaternion(new T.Quaternion())}]));
  // Native rigs mirror their anatomical axes. Preserve each foot's real side,
  // and make the neutral torso upright before replanting the measured ankles.
  const pelvis=bone('Hips'),torso=bone('neck').getWorldPosition(new T.Vector3()).sub(pelvis.getWorldPosition(new T.Vector3())).normalize(),upright=new T.Quaternion().setFromUnitVectors(torso,new T.Vector3(0,1,0));pelvis.quaternion.copy(pelvis.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(upright.multiply(pelvis.getWorldQuaternion(new T.Quaternion()))));unit.g.updateMatrixWorld(true);
  if(unit.frame!=='carlo'){const lower=pelvis.getWorldPosition(new T.Vector3()).addScaledVector(new T.Vector3(0,1,0),-height*.01*unit.g.getWorldScale(new T.Vector3()).y);pelvis.position.copy(pelvis.parent.worldToLocal(lower));unit.g.updateMatrixWorld(true)}
  const nativeAxes=dualSaberGuardAxes(unit,r),protractionSign=Math.sign(new T.Vector3(0,1,0).cross(nativeAxes.across).dot(nativeAxes.forward))||1;
  for(const [side,sign]of [['Right',1],['Left',-1]]){const joint=bone(side+'Arm').parent,index=bones.indexOf(joint);if(index>=0&&/Shoulder$/.test(joint.name)){joint.quaternion.copy(r.neutralPose[index].quaternion);unit.g.updateMatrixWorld(true);const world=joint.getWorldQuaternion(new T.Quaternion()).premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),sign*.5*protractionSign));joint.quaternion.copy(joint.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));unit.g.updateMatrixWorld(true)}}
  const guardAxes=dualSaberGuardAxes(unit,r);
  for(const side of ['Right','Left']){
   const foot=bone(side+'Foot'),{rotation,target}=feet[side],centre=at('Hips').x,footSign=Math.sign(target.x-centre)||(side==='Right'?1:-1);target.x=centre+footSign*height*.25;
   solveMechanicalLeg(T,unit,r,side,target.toArray(),guardAxes.forward.toArray());unit.g.updateMatrixWorld(true);foot.quaternion.copy(foot.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(rotation));
   const hand=bone(side+'Hand'),fore=bone(side+'ForeArm'),holder=side==='Right'?r.equipment.saber:r.offhandWeapon,basis=gripBasis[side==='Right'?'blade':'leftBlade'],rest=r.handGrips[side].rest,shoulder=at(side+'Arm'),sign=Math.sign(shoulder.x-at('Hips').x)||(side==='Right'?1:-1),goalY=height*(unit.frame==='carlo'?.475:.499),goalAngle=unit.frame==='carlo'?160:165;let outside=.7,targetY=goalY;
   if(!holder)continue;
   // Solve once from actual imported arm lengths and grip offsets. Cache the
   // resulting local pose; the conversation does not run an iterative IK each tick.
   for(let i=0;i<36;i++){
    hand.quaternion.copy(rest);const out=guardAxes.across.clone().multiplyScalar(side==='Right'?1:-1),target=shoulder.clone().addScaledVector(out,outside).addScaledVector(guardAxes.forward,.1);target.y=targetY;solveDualSaberGuardArm(unit,side,target.toArray());unit.g.updateMatrixWorld(true);
    const yaw=unit.frame==='carlo'?0:Math.PI/6,elevation=unit.frame==='carlo'?0:5*Math.PI/180,direction=out.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(guardAxes.forward,-Math.sin(yaw)).multiplyScalar(Math.cos(elevation)).add(new T.Vector3(0,-Math.sin(elevation),0)),fit=fitDualSaberGuardGrip(unit,r,side,direction);
    holder.quaternion.copy(unit.g.getWorldQuaternion(new T.Quaternion()).invert().multiply(fit.actualWorld));const palm=unit.g.worldToLocal(hand.localToWorld(r.handGrips[side].point.clone()));holder.position.copy(palm).sub(holder.userData.grip.clone().multiply(holder.scale).applyQuaternion(holder.quaternion));unit.g.updateMatrixWorld(true);
    const e=at(side+'ForeArm'),angle=at(side+'Arm').sub(e).angleTo(at(side+'Hand').sub(e))*180/Math.PI;
    if(Math.abs(angle-goalAngle)<.05&&Math.abs(palm.y-goalY)<.0001)break;
    outside=T.MathUtils.clamp(outside+.012*(goalAngle-angle),.1,2.4);targetY+=goalY-palm.y;
   }
   holders[side]={position:holder.position.clone(),quaternion:holder.quaternion.clone()};
  }
  r.dialogueGuardPose={bones:bones.map(b=>({position:b.position.clone(),quaternion:b.quaternion.clone()})),holders};
 }
 const pose=r.dialogueGuardPose;r.carrier.rotation.x=carrierX*(1-blend);r.carrier.rotation.z=carrierZ*(1-blend);r.carrier.position.copy(carrierAt).multiplyScalar(1-blend);
 for(let i=0;i<bones.length;i++){bones[i].position.copy(saved?saved[i].position.clone().lerp(pose.bones[i].position,blend):pose.bones[i].position);bones[i].quaternion.copy(saved?saved[i].quaternion.clone().slerp(pose.bones[i].quaternion,blend):pose.bones[i].quaternion)}
 unit.g.updateMatrixWorld(true);
 if(lower>0){
  // Lower both blade arms around the forward axis in presentation space.
  // Their holders follow the actual palms in the grip update below.
  const yaw=unit.g.getWorldQuaternion(new T.Quaternion());
  const axis=new T.Vector3(0,0,1).applyQuaternion(yaw);
  const centre=unit.g.worldToLocal(bone('Hips').getWorldPosition(new T.Vector3())).x;
  for(const side of ['Right','Left']){
   const arm=bone(side+'Arm');
   const out=Math.sign(unit.g.worldToLocal(arm.getWorldPosition(new T.Vector3())).x-centre);
   const drop=new T.Quaternion().setFromAxisAngle(axis,-out*lower*.68);
   const world=arm.getWorldQuaternion(new T.Quaternion()).premultiply(drop);
   arm.quaternion.copy(arm.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));
  }
  unit.g.updateMatrixWorld(true);
 }
 if(saved){
  // A continuous shoulder arc keeps the blade away from the chest without
  // an IK branch change or a detached weapon during the return to guard.
  const axis=dualSaberGuardAxes(unit,r).across.cross(new T.Vector3(0,1,0)).applyQuaternion(unit.g.getWorldQuaternion(new T.Quaternion())),arc=Math.sin(blend*Math.PI)*20*Math.PI/180;
  for(const [side,sign]of [['Right',1],['Left',-1]]){const arm=bone(side+'Arm'),world=arm.getWorldQuaternion(new T.Quaternion()).premultiply(new T.Quaternion().setFromAxisAngle(axis,sign*arc));arm.quaternion.copy(arm.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));unit.g.updateMatrixWorld(true)}
 }
 for(const [side,holder]of [['Right',r.equipment.saber],['Left',r.offhandWeapon]])if(holder&&pose.holders[side]){
  // During the transition the actual hand, not an interpolated weapon origin,
  // owns the grip. At the static endpoint use the measured cached orientation.
  const hand=bone(side+'Hand'),basis=gripBasis[side==='Right'?'blade':'leftBlade'],actual=hand.getWorldQuaternion(new T.Quaternion()).multiply(basis.clone().invert());holder.quaternion.copy(unit.g.getWorldQuaternion(new T.Quaternion()).invert().multiply(actual));const palm=unit.g.worldToLocal(hand.localToWorld(r.handGrips[side].point.clone()));holder.position.copy(palm).sub(holder.userData.grip.clone().multiply(holder.scale).applyQuaternion(holder.quaternion));
 }
 const pack=r.equipment.high_mobility_vernier;if(pack)pack.position.copy(unit.g.worldToLocal(bone('Spine02').getWorldPosition(new T.Vector3()))).add(new T.Vector3(0,.1,2.5));
 unit.g.updateMatrixWorld(true);r.skin.skeleton.update();
}
// Returning to combat must not restore the old inward idle blades. Reuse
// only the arm chains; running/boosting legs and torso remain fully animated.
function poseDualSaberCarry(unit){
 const r=unit.g.userData.skinnedLegion,bones=r.skin.skeleton.bones;
 if(!r.dialogueGuardPose){const saved=bones.map(b=>({position:b.position.clone(),quaternion:b.quaternion.clone()})),position=r.carrier.position.clone(),rotation=r.carrier.quaternion.clone();poseDualSaberDialogueGuard(unit,1);for(let i=0;i<bones.length;i++){bones[i].position.copy(saved[i].position);bones[i].quaternion.copy(saved[i].quaternion)}r.carrier.position.copy(position);r.carrier.quaternion.copy(rotation)}
 for(const side of ['Right','Left'])for(const suffix of ['Shoulder','Arm','ForeArm','Hand']){const bone=r.skin.skeleton.getBoneByName(side+suffix),pose=r.dialogueGuardPose.bones[bones.indexOf(bone)];bone.position.copy(pose.position);bone.quaternion.copy(pose.quaternion)}
 unit.g.updateMatrixWorld(true);
 for(const [side,h]of [['Right',r.equipment.saber],['Left',r.offhandWeapon]])if(h){const hand=r.skin.skeleton.getBoneByName(side+'Hand'),basis=gripBasis[side==='Right'?'blade':'leftBlade'],world=hand.getWorldQuaternion(new T.Quaternion()).multiply(basis.clone().invert());h.quaternion.copy(unit.g.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));h.position.copy(unit.g.worldToLocal(hand.localToWorld(r.handGrips[side].point.clone()))).sub(h.userData.grip.clone().multiply(h.scale).applyQuaternion(h.quaternion))}
 unit.g.updateMatrixWorld(true);
}
// Boss story scenes present their authored bone pose after the rig has placed the
// handheld blades (stage-story's presentBossPose runs last in the tick), so the
// grips stayed wherever the rig's own pose had put them: sabers crossed at the
// waist while the presented hands were up (ace3), or floating at head height
// while the presented hands were down (carlo9out). Re-fit the blade holders to
// the presented hands with the same grip recipe as the dual-saber carry, without
// touching the bones themselves.
export function refitEquipmentToHands(unit){
 const r=unit?.g?.userData?.skinnedLegion;if(!r?.skin?.skeleton||!r.equipment||!r.handGrips)return;
 unit.g.updateMatrixWorld(true);
 for(const [side,h]of [['Right',r.equipment.saber],['Left',r.offhandWeapon]])if(h){const hand=r.skin.skeleton.getBoneByName(side+'Hand'),basis=gripBasis[side==='Right'?'blade':'leftBlade'],world=hand.getWorldQuaternion(new T.Quaternion()).multiply(basis.clone().invert());h.quaternion.copy(unit.g.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));h.position.copy(unit.g.worldToLocal(hand.localToWorld(r.handGrips[side].point.clone()))).sub(h.userData.grip.clone().multiply(h.scale).applyQuaternion(h.quaternion))}
 unit.g.updateMatrixWorld(true);
}
// A dialogue pose is reapplied after the regular idle/result pose each frame. Keep
// it joint based so a mech acknowledges a speaker with its whole chassis instead
// of looking as if the model were simply dragged sideways by the root node.
// The integral rifle is the model's real mesh, rigidly weighted to RightHand.
// Solve both arms from their measured lengths, then turn the wrist so the
// original barrel (not an invented body offset) follows the target.
export function poseJuggernaut(unit,{dt=1/60,aim=null,charge=0,ram=0,axePhase=null,boost=false,death=0}={}){
 const r=unit?.g.userData.skinnedLegion;if(!r?.skin?.skeleton)return false;
 const c=T.MathUtils.clamp(charge,0,1),t=T.MathUtils.clamp(ram,0,1),swing=axePhase==null?null:T.MathUtils.clamp(axePhase,0,1);
 const armNames=['LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand'];
 const continuity=r.juggerContinuity||={arms:new Map(),shield:null,axeDelay:0,weapon:null};
 const maxTurn=Math.PI*900/180*Math.max(0,dt);
 const shownWeapon=swing==null&&c>.01?2:4;if(r.selectedWeapon!==shownWeapon||unit.g.userData.selectedWeapon!==shownWeapon)setEquipmentWeapon(unit,shownWeapon);
 // The approved heavy frame has no built-in rifle. The long axe is a held
 // asset; a charged shot forms at the palm without changing the arm skeleton.
 // The proprietary controller supplies ONE stroke over 2.2 seconds, not a
 // normalized phase for the shared three-hit ace combo.
 const meleeProfile=swing==null?null:(r.juggerAxeProfile||={...window.MeleeMotion.profile('juggernaut',4,'long_axe'),strikes:1,duration:2.2});
 updateLegionRig(unit,0,true,true,dt,{space:true,weapon:shownWeapon,meleePhase:swing,meleeProfile,resultIdle:false,quickBoost:boost?1:0});
 const bone=n=>r.skin.skeleton.getBoneByName(n);unit.g.updateMatrixWorld(true);
 applyCinematicPose(unit,{hipYaw:t*.2,torsoYaw:t*.38,torsoLean:t*.52+death,leftKnee:.12+t*.62,rightKnee:.2+t*.38,step:t*.42,headPitch:t*.12+death*.45});
 unit.g.updateMatrixWorld(true);
 if(c>.001){
  const shoulder=unit.g.worldToLocal(bone('RightArm').getWorldPosition(new T.Vector3())),direction=aim?unit.g.worldToLocal(aim.clone()).sub(shoulder).normalize():new T.Vector3(0,-1,0),hand=shoulder.clone().addScaledVector(direction,2.8);
  poseMeleeArm(unit,{hand:hand.toArray(),pole:[1,-.7,.2]},'Right');
  const left=unit.g.worldToLocal(bone('LeftArm').getWorldPosition(new T.Vector3())).add(new T.Vector3(-.2,-2.3,-.2));poseMeleeArm(unit,{hand:left.toArray(),pole:[-.8,-.8,.1]},'Left');
 }else if(t>.001){
  const shoulder=unit.g.worldToLocal(bone('RightArm').getWorldPosition(new T.Vector3())),hand=shoulder.clone().add(new T.Vector3(.3,-1.65,.3));poseMeleeArm(unit,{hand:hand.toArray(),pole:[1,-.7,.2]},'Right');
 }
 // The cinematic torso/ram pass writes bones after the initial equipment pass.
 // Mount against the final bones, otherwise the axe floats away from the fist.
 updateEquipment(unit,{space:true,weapon:swing==null&&c>.01?2:4,meleePhase:swing,dt,quickBoost:boost?1:0});
 // Equipment can solve the supporting arm again. Limit the final pose,
 // then move the held weapon with the corrected hand without re-running IK.
 unit.g.updateMatrixWorld(true);
 const hand=bone('RightHand'),axe=r.equipment.dagger,shield=r.equipment.shield;
 const attachment=axe?.visible?hand.matrixWorld.clone().invert().multiply(axe.matrixWorld):null;
 for(const name of armNames){
  const joint=bone(name),previous=continuity.arms.get(name);
  if(!joint)continue;
  if(previous)joint.quaternion.copy(previous.clone().rotateTowards(joint.quaternion,maxTurn));
  continuity.arms.set(name,joint.quaternion.clone());
 }
 unit.g.updateMatrixWorld(true);
 if(attachment){
  attachment.premultiply(hand.matrixWorld).premultiply(axe.parent.matrixWorld.clone().invert());
  attachment.decompose(axe.position,axe.quaternion,axe.scale);
 }
 if(continuity.weapon===2&&shownWeapon===4&&swing==null)continuity.axeDelay=.18;
 continuity.weapon=shownWeapon;
 continuity.axeDelay=Math.max(0,continuity.axeDelay-dt);
 if(axe&&shownWeapon===4&&swing==null&&continuity.axeDelay>0)axe.visible=false;
 if(shield?.visible){
  const elbow=bone('LeftForeArm').getWorldPosition(new T.Vector3()),wrist=bone('LeftHand').getWorldPosition(new T.Vector3());
  shield.position.copy(unit.g.worldToLocal(elbow.lerp(wrist,.48))).add(new T.Vector3(-.58,0,0));
  if(continuity.shield)shield.quaternion.copy(continuity.shield.clone().rotateTowards(shield.quaternion,maxTurn));
  continuity.shield=shield.quaternion.clone();
 }
 followShoulderArmour(T,unit,r);unit.g.updateMatrixWorld(true);r.skin.skeleton.update();r.juggerPose={charge:c,ram:t,axePhase:swing,boost,death};return true;
}
export function applyCinematicPose(unit,pose={}){
 const r=unit?.g?.userData?.skinnedLegion;if(!r?.skin?.skeleton)return false;
 const bone=name=>r.skin.skeleton.getBoneByName(name),rotate=(name,x=0,y=0,z=0)=>{const b=bone(name);if(!b)return;b.rotateX(x);b.rotateY(y);b.rotateZ(z)};
 const p={headYaw:0,headPitch:0,neckYaw:0,neckPitch:0,torsoYaw:0,torsoLean:0,hipYaw:0,hipRoll:0,leftShoulder:0,rightShoulder:0,leftElbow:0,rightElbow:0,leftKnee:0,rightKnee:0,step:0,...pose};
 rotate('Hips',0,p.hipYaw,p.hipRoll);
 rotate('Spine',0,p.torsoYaw*.2,p.hipRoll*.25);rotate('Spine01',0,p.torsoYaw*.3,0);rotate('Spine02',p.torsoLean,p.torsoYaw*.5,0);
 rotate('neck',p.neckPitch,p.neckYaw,0);rotate('Head',p.headPitch,p.headYaw,0);
 rotate('LeftArm',p.leftShoulder,0,.04*p.leftShoulder);rotate('RightArm',p.rightShoulder,0,-.04*p.rightShoulder);
 rotate('LeftForeArm',p.leftElbow);rotate('RightForeArm',p.rightElbow);
 rotate('LeftUpLeg',p.step*.35,0,0);rotate('RightUpLeg',-p.step*.35,0,0);
 rotate('LeftLeg',-p.leftKnee);rotate('RightLeg',-p.rightKnee);
 followShoulderArmour(T,unit,r);unit.g.updateMatrixWorld(true);r.skin.skeleton.update();r.cinematicPose=p;return true;
}
export function legionRigState(unit){
 const r=unit?.g.userData.skinnedLegion;if(!r)return null;
 return {id:unit.id,frame:r.frame,clip:r.clip,updates:r.updates,mixerTime:r.mixer.time,bones:r.bones.length,skinnedMeshes:1,oldBodyHidden:!unit.g.userData.visual.visible,weaponAttached:!!r.weapon||Object.keys(r.equipment||{}).length>0,equipment:r.equipment?Object.fromEntries(Object.entries(r.equipment).map(([k,v])=>[k,v.visible])):null,thrusters:{visible:!!r.thrusters?.visible,power:r.jetPower||0,instances:r.thrusters?.count||0},dualWield:!!unit.dualWield,offhandWeapon:r.offhandWeapon?.visible?r.offhandWeapon.name:null,attackTime:unit.melee?Math.max(0,unit.melee.duration-unit.melee.elapsed):0,partVisibility:{head:r.roleHead?.visible??r.parts.head.visible,left:r.parts.left.visible,right:r.parts.right.visible},roleHead:!!r.roleHead,leftLeg:r.skin.skeleton.getBoneByName('LeftLeg').quaternion.toArray(),rightLeg:r.skin.skeleton.getBoneByName('RightLeg').quaternion.toArray(),cinematicPose:r.cinematicPose||null};
}

// Equipment is independent of the body rig: the shoulder slot survives right-arm loss.
let equipmentAssets={},combinedMissileAsset,lynxRifleAsset=null;
let enemyShieldShell=null;
function createShieldShell(){
 const rows=[[-.9,.035],[-.78,.2],[-.58,.34],[-.3,.445],[0,.49],[.3,.49],[.58,.47],[.78,.39],[.9,.28]],across=[-1,-.62,0,.62,1],front=[],back=[],colors=[],indices=[],palette=[0x293b40,0x435a60,0x7e8a7e,0x435a60,0x293b40];
 for(let ri=0;ri<rows.length;ri++){const [y,width]=rows[ri];for(let ci=0;ci<across.length;ci++){const x=across[ci],ridge=.105+.205*(1-Math.abs(x));front.push(x*width,y,ridge);back.push(x*width,y,-.11);const tint=new T.Color(ri===7&&ci===2?0x9b7846:palette[ci]);colors.push(tint.r,tint.g,tint.b)}}
 const count=rows.length*across.length;for(let r=0;r<rows.length-1;r++)for(let c=0;c<across.length-1;c++){const a=r*across.length+c,b=a+1,d=(r+1)*across.length+c,e=d+1;indices.push(a,b,d,b,e,d,count+a,count+d,count+b,count+b,count+d,count+e)}
 const perimeter=[];for(let c=0;c<across.length;c++)perimeter.push((rows.length-1)*across.length+c);for(let r=rows.length-2;r>=0;r--)perimeter.push(r*across.length+across.length-1);for(let c=across.length-2;c>=0;c--)perimeter.push(c);for(let r=1;r<rows.length-1;r++)perimeter.push(r*across.length);
 for(let i=0;i<perimeter.length;i++){const a=perimeter[i],b=perimeter[(i+1)%perimeter.length];indices.push(a,count+a,b,b,count+a,count+b)}
 const positions=front.concat(back),vertexColors=colors.concat(colors);const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new T.Float32BufferAttribute(vertexColors,3));geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingBox();
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness:.68,roughness:.4,flatShading:true,side:T.DoubleSide}));
 mesh.name='shield-single-shell';mesh.castShadow=true;mesh.receiveShadow=true;
 const model=new T.Group();model.add(mesh);model.userData.singleShell=true;return model;
}
// 2026-11-07 user: "シールド置き換え" - Meta Muse Code (Kinako) long shield (assets/models/long-shield.glb, v2 without the star) replaces the procedural shell.
// Authored with Y up, the face toward +Z and the arm mount behind, which is the shell's own frame, so the guard mount and the squad number keep working.
// The procedural shell stays as the fallback if the file cannot load.
// 2026-11-08 user: "フライトユニットのポリゴンっぽい素材感が嫌だ". The GLB read as raw low-poly: hard facets on every round duct, flat
// near-black and toy orange vertex colours, glossy finish. On load: smooth the round surfaces (creased normals keep the hard panel edges),
// move the colours to the Strider's navy and worn off-white with a dull rust accent, roughen the finish, and lay the shared grime map
// over it with a box projection (each face takes the two axes it faces across).
// The camera wears the sniper livery (navy housing, dark grey hardware) so it reads as part of the machine, not a bolted-on olive box.
function paintSniperEye(root){const tones=[[[.074,.095,.078],[.022,.045,.13]],[[.147,.171,.188],[.075,.078,.085]],[[.022,.03,.037],[.035,.037,.042]]];
 root.traverse(o=>{if(!o.isMesh)return;const c=o.geometry.attributes.color;if(!c)return;for(let i=0;i<c.count;i++){const v=[c.getX(i),c.getY(i),c.getZ(i)];for(const [from,to] of tones)if(Math.abs(v[0]-from[0])+Math.abs(v[1]-from[1])+Math.abs(v[2]-from[2])<.02){c.setXYZ(i,...to);break}}c.needsUpdate=true;for(const m of [].concat(o.material))if(m.name!=='glow'){m.roughness=.6;m.metalness=.35}})}
function weatherFlightUnit(root){
 root.traverse(o=>{if(!o.isMesh)return;const mats=Array.isArray(o.material)?o.material:[o.material];if(mats.some(m=>m.name==='glow'))return;
  let g=o.geometry;g.deleteAttribute('uv');g=toCreasedNormals(g,Math.PI/5);o.geometry=g;
  const pos=g.attributes.position,nor=g.attributes.normal,uv=new Float32Array(pos.count*2),k=.74;
  for(let i=0;i<pos.count;i++){const ax=Math.abs(nor.getX(i)),ay=Math.abs(nor.getY(i)),az=Math.abs(nor.getZ(i)),x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
   const [u,v]=ax>=ay&&ax>=az?[z,y]:ay>=az?[x,z]:[x,y];uv[i*2]=u*k+.5;uv[i*2+1]=v*k*.5+.5}
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  for(const m of mats){m.roughness=m.name==="titanium"?.39:.56;m.metalness=m.name==="ceramic"?.24:.52;m.map=shieldGrime();m.roughnessMap=m.map;m.needsUpdate=true}});
}
let shieldGrimeTexture=null;
function shieldGrime(){if(shieldGrimeTexture)return shieldGrimeTexture;const c=document.createElement('canvas');c.width=256;c.height=512;const g=c.getContext('2d');
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 g.fillStyle='#ffffff';g.fillRect(0,0,256,512);
 for(let i=0;i<260;i++){const x=rnd()*256,y=rnd()*512,r=6+rnd()*26,a=.04+rnd()*.08;const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,`rgba(70,62,50,${a})`);grad.addColorStop(1,'rgba(70,62,50,0)');g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2)}
 for(let i=0;i<70;i++){const x=rnd()*256,y=rnd()*300,len=40+rnd()*180,w=1+rnd()*3;const grad=g.createLinearGradient(0,y,0,y+len);grad.addColorStop(0,`rgba(55,48,40,${.12+rnd()*.14})`);grad.addColorStop(1,'rgba(55,48,40,0)');g.fillStyle=grad;g.fillRect(x,y,w,len)}
 for(let i=0;i<120;i++){const x=rnd()*256,y=rnd()*512,w=2+rnd()*9,h=1+rnd()*3;g.fillStyle=rnd()<.6?`rgba(40,36,32,${.35+rnd()*.3})`:`rgba(255,255,255,${.25+rnd()*.25})`;g.save();g.translate(x,y);g.rotate((rnd()-.5)*.9);g.fillRect(0,0,w,h);g.restore()}
 const edge=g.createLinearGradient(0,0,256,0);edge.addColorStop(0,'rgba(50,44,38,.32)');edge.addColorStop(.12,'rgba(50,44,38,0)');edge.addColorStop(.88,'rgba(50,44,38,0)');edge.addColorStop(1,'rgba(50,44,38,.32)');g.fillStyle=edge;g.fillRect(0,0,256,512);
 const foot=g.createLinearGradient(0,512,0,0);foot.addColorStop(0,'rgba(60,50,38,.45)');foot.addColorStop(.35,'rgba(60,50,38,0)');g.fillStyle=foot;g.fillRect(0,0,256,512);
 shieldGrimeTexture=new T.CanvasTexture(c);shieldGrimeTexture.colorSpace=T.SRGBColorSpace;shieldGrimeTexture.anisotropy=2;shieldGrimeTexture.wrapS=shieldGrimeTexture.wrapT=T.RepeatWrapping;return shieldGrimeTexture}
/* 2026-12-22 旧表示撤去⑬: a failed long shield left every friendly machine on the plain shell for the whole tab (equipmentAssets.shield kept it).
   longShieldReady() says whether the real one is in; prepareLongShield() loads it again and swaps it in for the next machines; the sortie waits for it. */
/* Beck 12/22 08:15: the boot-time loadEquipment batch could finish after a retry and write its old plain shell over the real shield while ready stayed true.
   One owner now: longShieldModel is the only real shield, every write of equipmentAssets.shield goes through keepLongShield, and ready means the cache really holds it. */
let longShieldModel=null,longShieldPending=null;
/* 2026-12-22 (Beck 09:42): the boot batch and a sortie prepare each fetched the shield. One in-flight request is shared now;
   after a failure the next caller starts a new one. */
function fetchLongShield(loader){if(longShieldModel)return Promise.resolve(longShieldModel);
 return longShieldPending||=loadLongShield(loader||new GLTFLoader()).finally(()=>{longShieldPending=null})}
function keepLongShield(){if(longShieldModel)equipmentAssets.shield=longShieldModel}
export function longShieldReady(){return !!longShieldModel&&equipmentAssets.shield===longShieldModel}
export function prepareLongShield(){keepLongShield();if(longShieldModel)return Promise.resolve(true);
 return fetchLongShield().then(()=>{keepLongShield();return longShieldReady()})}
/* Ready only if the shield can really be drawn (Beck 12/22 11:34, 11:52): finite vertices, every index inside them, and one
   non-flat triangle inside the draw range of a shown material, with the mesh and all its parents visible. An empty helper mesh is fine. */
function drawableShield(model){let seen=false,broken=false;const tri=new T.Triangle(),shown=m=>!!m&&m.visible&&!(m.transparent&&m.opacity===0);
 model.traverseVisible(o=>{const g=o.isMesh&&o.geometry,p=g&&g.attributes.position;if(!p)return;const ix=g.index,total=ix?ix.count:p.count;
  for(let i=0;i<p.count;i++)if(!Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i))){broken=true;return}
  if(ix)for(let i=0;i<ix.count;i++)if(!(ix.getX(i)<p.count)){broken=true;return}
  const drawEnd=Math.min(total,g.drawRange.start+g.drawRange.count);
  for(const part of Array.isArray(o.material)?g.groups:[{start:0,count:total}]){if(!shown(Array.isArray(o.material)?o.material[part.materialIndex]:o.material))continue;
   const end=Math.min(drawEnd,part.start+part.count);
   for(let i=Math.max(g.drawRange.start,part.start);!seen&&i+2<end;i+=3)seen=tri.setFromAttributeAndIndices(p,ix?ix.getX(i):i,ix?ix.getX(i+1):i+1,ix?ix.getX(i+2):i+2).getArea()>1e-7}});
 return seen&&!broken}
async function loadLongShield(loader){
 try{const model=(await stallLoad(loader,'./assets/models/long-shield.glb?v=meshy-shield-tall-20261121')).scene;model.updateMatrixWorld(true);model.userData.singleShell=true;model.userData.longShield=true;model.userData.bounds=new T.Box3().setFromObject(model);
  // 2026-11-07 user: "色があわねえ" - the GLB's clean cool white and royal blue clashed with the Strider's worn warm white and near-black charcoal.
  // Each authored vertex colour (linear) is moved to the body's tone: white -> worn off-white, blues -> the body's dark navy, steel -> dark grey; blacks stay.
  const tones=[[[.638,.658,.694],[.46,.46,.44]],[[.022,.054,.195],[.03,.038,.062]],[[.01,.027,.107],[.014,.017,.027]],[[.262,.296,.319],[.12,.125,.13]]];
  model.traverse(o=>{if(!o.isMesh)return;o.name='shield-single-shell';const c=o.geometry.attributes.color;if(c){for(let i=0;i<c.count;i++){const v=[c.getX(i),c.getY(i),c.getZ(i)];let best=null,d=.02;for(const [from,to] of tones){const e=Math.abs(v[0]-from[0])+Math.abs(v[1]-from[1])+Math.abs(v[2]-from[2]);if(e<d){d=e;best=to}}if(best)c.setXYZ(i,...best)}c.needsUpdate=true}
   // 2026-11-07 user: "ウェザリング" - the body is worn and grimy but the shield was spotless. A grime map (mottling, rain streaks running down,
   // chipped scratches and darker rims) is painted once on a canvas, projected flat across the shield face (planar UVs from x/y) and multiplied over the colours.
   const textured=[].concat(o.material).some(m=>m.map);if(textured)return;const b=model.userData.bounds,pos=o.geometry.attributes.position,uv=new Float32Array(pos.count*2);for(let i=0;i<pos.count;i++){uv[i*2]=(pos.getX(i)-b.min.x)/(b.max.x-b.min.x);uv[i*2+1]=(pos.getY(i)-b.min.y)/(b.max.y-b.min.y)}o.geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
   for(const m of Array.isArray(o.material)?o.material:[o.material]){if(m.map)continue;m.roughness=.78;m.metalness=.28;m.map=shieldGrime();m.needsUpdate=true}});if(!drawableShield(model))throw new Error('long-shield.glb has nothing drawable');longShieldModel||=model;return longShieldModel}
 catch(error){console.warn('Long shield unavailable:',error);return null}/* no stand-in: a friendly machine carries the real shield or none (Beck 12/22 10:19) */
}
// 2026-12-13 user: beam lance Meshy model replaces the procedural beam spear visual only.
// The procedural spear stays as the fallback if the GLB cannot load (same pattern as the long shield).
// Mount math (source coordinates: striking end -X, grip [5.45,0,0], tip [-6.6,0,0]):
// GLB grip candidate (-0.59,0.228,0), spear tip x=0.951016, fan on -Y, so rotation.z=PI puts the
// striking end at -X and the fan on +Y, the same side as the old flame's edgeAim/contactSegments.
// 2026-12-13 user: match the current total length 12.6 instead of grip->tip (that made 14.87 total).
// scale=12.6/1.902054=6.6244169393; visual.position=(0.3,1.5103670622,0) is the measured compromise:
// visual tip [-6.0,-0.038,0] (0.6 short of the contact tip -6.6), butt [6.6,0,0], support hand on the
// GLB grip candidate (x=-0.596), main hand on the butt ball (x=-0.777). Grip-first would leave the tip
// 1.84 short of contact; tip-first would put the main hand on the thin butt spike (x=-0.868).
// The wrapper keeps position.x=0.3
// and gripAtOrigin so holder grip/support/tip/contactBase/contactSegments are exactly the old ones
// (holder grip 5.75, support 4.55, tip -6.3, contactBase 0); contact, spacing and motion are untouched.
// #583: a request that never answers must not hold the whole rig load (and with it the game's start). The bytes are our own fetch,
// aborted after 20 s without data (a slow line that keeps sending is not cut); the caller then falls back as for any failed load.
async function loadBeamLance(loader){
 const scene=(await loader.parseAsync(await stallFetch('./assets/models/beam-lance.glb?v=beam-lance-20261213',globalThis.LANCE_STALL_MS||20000),'./assets/models/')).scene;
 const build=wideGrip=>{
  const template=createMeleeVariant(T,'long_axe',{wideGrip,beamHead:true});
  const root=new T.Group();root.name=template.name;root.position.x=.3;
  const visual=scene.clone(true);visual.rotation.z=Math.PI;visual.scale.setScalar(6.6244169393);visual.position.set(.3,1.5103670622,0);root.add(visual);
  root.userData={...template.userData,gripAtOrigin:true};
  root.traverse(o=>{if(o.isMesh&&o.name==='beam_blade')o.userData.energyBlade=true});
  return root;
 };
 meleeAssets.beam_spear=build(false);
 meleeAssets.grendel_beam_spear=build(true);
}
export async function loadEquipment(names){
 if(!names){names=JSON.parse(new TextDecoder().decode(await stallFetch('./generated_models/equipment.json')))}
 const loader=new GLTFLoader();
 // Download every piece at once instead of one after another (2026-12-16): the same files and the same
 // per-item finishing, so nothing about the models changes; on a phone the waits no longer add up.
 const loadOne=async name=>{if(name==='shield')return fetchLongShield(loader);if(name==='missile_pod'||name==='missile_launcher')return createMissilePod(T,name==='missile_pod'?3:2);const path=name==='sniper_eye'?'./assets/models/sniper-eye.glb':name==='flight_unit'?'./assets/models/flight-unit.glb?v=flight-pack-redesign-20261215':name==='high_mobility_vernier'?'./generated_models/high_mobility_vernier_game.glb':name==='saber'?'./generated_models/weapon_saber_meshy.glb':name==='missile_launcher'?'./generated_models/weapon_missile_kit_meshy.glb':`./generated_models/weapon_${name}_game.glb`;const gltf=await stallLoad(loader,path);if(name==='saber')prepareSaberVisual(gltf.scene);if(name==='missile_launcher')prepareMissileKitVisual(gltf.scene);if(name==='flight_unit')weatherFlightUnit(gltf.scene);if(name==='sniper_eye')paintSniperEye(gltf.scene);return gltf.scene};
 const loaded=await Promise.all(names.map(loadOne));names.forEach((name,i)=>{equipmentAssets[name]=loaded[i]});keepLongShield();
 // User-approved common long-axe design, shared by player and enemy frames.
 meleeAssets.long_axe||=createMeleeVariant(T,'long_axe');
 // Beam spear shares the accepted axe shaft and grips; only its head differs.
 meleeAssets.beam_spear||=createMeleeVariant(T,'long_axe',{beamHead:true});
 if(names.includes('dagger'))try{await loadBeamLance(loader)}catch(error){console.warn('Beam lance unavailable, using the procedural beam spear:',error)}
 try{lynxRifleAsset=(await stallLoad(loader,'./generated_models/weapon_lynx_long_beam_rifle_game.glb')).scene}catch(error){console.warn('LYNX rifle unavailable',error)}
 return Object.keys(equipmentAssets);
}
let pileBunkerAsset=null;
const sizes={mg:4.2,shield:3.2,dagger:4.4/* 2027-01-01 knife-lengthen (user decision: lengthen the knife for close range): heat knife 3.1->4.4m total (steel edge 1.83->2.60m, grip-to-tip +1.03m) so the blade reaches at the 5.1m stop below; variant weapons (machete/pile/axe) override this length and are unchanged */,bazooka:5.5,cannon:5.3,beamrifle:4.5,saber:3.9,missile_launcher:2.55,missile_pod:2.25,shotgun:4.4,high_mobility_vernier:4.1,flight_unit:8.6,sniper_eye:1.15};
const weaponNames=['mg','bazooka','beamrifle','cannon','dagger','saber','missile_launcher','missile_pod','shotgun'];
const canMount=(unit,name)=>name==='sniper_eye'?!!unit.enemy&&unit.ai==='sniper'&&unit.frame!=='juggernaut':unit.frame==='juggernaut'?name==='dagger'&&unit.parts?.left?.hp>0&&unit.parts?.right?.hp>0:name==='flight_unit'?unit.booster==='flight_unit'&&(!unit.parts?.pack||unit.parts.pack.hp>0):name==='high_mobility_vernier'?unit.booster==='high_mobility_vernier'&&(!unit.parts?.pack||unit.parts.pack.hp>0):(name==='shield'&&unit.frame!=='space_heavy')||(unit.loadout?unit.loadout.includes(weaponNames.indexOf(name)):name!=='cannon'||unit.role==='support'||unit.isAce);
export function attachEquipment(unit){
 const r=unit.g.userData.skinnedLegion;if(!r)return;
 r.equipment||={};
 if(unit.armor==='reinforced'&&!r.armor){
  const armor=new T.Group(),material=new T.MeshStandardMaterial({color:0x52636a,metalness:.8,roughness:.42});
  for(const side of [-1,1]){const shape=new T.Shape();shape.moveTo(-.4,.52);shape.lineTo(.35,.4);shape.lineTo(.42,-.27);shape.lineTo(0,-.5);shape.lineTo(-.38,-.25);shape.closePath();const plate=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.18,bevelEnabled:true,bevelSize:.045,bevelThickness:.035,bevelSegments:1,steps:1}),material.clone());plate.position.x=side*.45;plate.rotation.y=side*.16;armor.add(plate)}r.armor=armor;unit.g.add(armor)
 }

 if(!equipmentAssets.saber)equipmentAssets.saber=createSaber();
 for(const [name,source] of Object.entries(equipmentAssets)){
  const variant=name==='dagger'?variantFor(unit):null;if(name==='dagger'&&r.equipment[name]&&((r.equipment[name].userData.variantId||null)!==variant||(r.equipment[name].userData.skin||null)!==(unit.meleeSkin||null))){r.equipment[name].removeFromParent();delete r.equipment[name]}
  if(name==='missile_pod'&&r.equipment[name]&&!!r.equipment[name].userData.launcherPorts!==canMount(unit,'missile_launcher')){r.equipment[name].removeFromParent();delete r.equipment[name]}if(r.equipment[name]||!canMount(unit,name))continue;if(!source&&!(name==='shield'&&unit.enemy))continue;/* a failed download leaves the friendly slot empty until the real one arrives */
  const chosenSource=name==='beamrifle'&&unit.frame==='lynx'&&lynxRifleAsset?lynxRifleAsset:source;
  let variantSource=null;
  if(variant==='long_axe'&&unit.frame==='grendel'){
   // Grendel keeps a wider static support point on the unified axe.
   variantSource=unit.meleeSkin==='beam_spear'?(meleeAssets.grendel_beam_spear||=createMeleeVariant(T,'long_axe',{wideGrip:true,beamHead:true})):(meleeAssets.grendel_long_axe||=createGrendelLongAxe(T));
  }else if(variant)variantSource=variant==='long_axe'&&unit.meleeSkin==='beam_spear'&&meleeAssets.beam_spear||(meleeAssets[variant]||=createMeleeVariant(T,variant));
  const model=(name==='missile_pod'&&canMount(unit,'missile_launcher')?(combinedMissileAsset||=createMissilePod(T,5)):name==='shield'&&unit.enemy?(enemyShieldShell||=createShieldShell()):variant?variantSource:chosenSource).clone(true)/* 2026-11-16 user: enemy machines keep the earlier green shell shield; the long shield is ours */,holder=new T.Group();if(name==='shield'){holder.userData.singleShell=model.userData.singleShell===true;addShieldNumber(unit,model)}model.traverse(o=>{if(o.isMesh){o.castShadow=!(o.userData.paintDecal||o.userData.energyBlade);o.receiveShadow=!o.userData.energyBlade;if(o.name==='beam-spear-flame'){o.onBeforeRender=()=>{const t=performance.now()*.001;o.material.map.offset.x=t*.7;o.material.opacity=.84+.06*Math.sin(t*9)}}else if(o.name==='beam_blade'){o.onBeforeRender=()=>{o.material.emissiveIntensity=1.15+.15*Math.sin(performance.now()*.009)}}}});model.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());if(!model.userData.gripAtOrigin)model.position.sub(center);const normalized=new T.Group();normalized.add(model);if(!model.userData.gripAtOrigin&&!['shield','high_mobility_vernier','flight_unit','sniper_eye'].includes(name)){if(size.z>size.x&&size.z>size.y)normalized.rotation.y=Math.PI/2;else if(size.y>size.x)normalized.rotation.z=-Math.PI/2}holder.add(normalized);const length=variant?(variant==='long_axe'?(unit.meleeSkin==='beam_spear'?9.1:9.1*(unit.frame==='bastion'?9.2:unit.frame==='mole'?8.4:9)*.65/12.12326507942403):{pile_bunker:3.8,long_axe:7.5,machete:4.5}[variant]):name==='beamrifle'&&unit.frame==='lynx'?6.1:name==='shield'&&!unit.enemy?4.4/* 2026-11-21 user: シールドもっと縦に長く */:sizes[name];const originalLength=model.userData.mountReferenceLength||name==='saber'&&source.userData.originalLength||Math.max(size.x,size.y,size.z);holder.scale.setScalar(length/originalLength);holder.userData.mountScale=holder.scale.x;holder.userData.gameLength=Math.max(size.x,size.y,size.z)*length/originalLength;normalized.updateMatrixWorld(true);const canonical=new T.Box3().setFromObject(normalized),extent=canonical.getSize(new T.Vector3());holder.userData.tip=new T.Vector3(name==='missile_launcher'&&!model.userData.muzzlePorts?canonical.max.x:canonical.min.x,canonical.getCenter(new T.Vector3()).y+((name==='mg'||name==='beamrifle'||name==='shotgun')?extent.y*.22:0),0);const gripFractions={mg:[.87,.22],bazooka:[.63,.20],beamrifle:[.63,.19],shotgun:[.76,.2],dagger:[.79,.53]},grip=gripFractions[name];holder.userData.grip=name==='saber'?new T.Vector3(canonical.max.x-originalLength*.085,0,0):grip&&!(unit.frame==='mole'&&name==='dagger')?new T.Vector3(canonical.min.x+extent.x*grip[0],canonical.min.y+extent.y*grip[1],0):new T.Vector3(canonical.max.x-extent.x*.22,0,0);if(variant){const meta=model.userData.meleeVariant||meleeVariant(variant),transform=p=>new T.Vector3(...p).add(model.position).applyQuaternion(normalized.quaternion);holder.userData.variantId=variant;holder.userData.skin=unit.meleeSkin||null;holder.userData.variantRootName=model.name;holder.userData.variantOffset=model.position.clone();holder.userData.variantRotation=normalized.quaternion.clone();holder.userData.grip=transform(meta.grip);holder.userData.tip=transform(meta.tip);holder.userData.contactBase=transform(meta.contactBase);holder.userData.baseTip=holder.userData.tip.clone();holder.userData.baseContact=holder.userData.contactBase.clone();if(meta.supportGrip)holder.userData.supportGrip=transform(meta.supportGrip);if(meta.socket)holder.userData.socket=transform(meta.socket);if(meta.edgeAim)holder.userData.edgeAim=transform(meta.edgeAim);if(meta.contactSegments)holder.userData.contactSegments=meta.contactSegments.map(segment=>segment.map(transform))}if(model.userData.sourceAsset){holder.userData.sourceAsset=model.userData.sourceAsset;holder.userData.trimmedTriangles=model.userData.trimmedTriangles}for(const key of ['muzzlePorts','launcherPorts'])if(model.userData[key])holder.userData[key]=model.userData[key].map(p=>new T.Vector3(...p).add(model.position).applyQuaternion(normalized.quaternion));if(holder.userData.muzzlePorts)holder.userData.nativeMuzzlePorts=holder.userData.muzzlePorts.map(p=>p.clone());if(name==='saber'){holder.userData.contactBase=new T.Vector3(-.06,0,0).add(model.position).applyQuaternion(normalized.quaternion);holder.userData.tip.y=holder.userData.contactBase.y;holder.userData.tip.z=holder.userData.contactBase.z;}if(name==='dagger'&&!variant)calibrateKnifeContact(holder);unit.g.add(holder);r.equipment[name]=holder;
 }
 if(unit.g.userData.saber)unit.g.userData.saber.visible=false;
 const initialWeapon=unit.g.userData.selectedWeapon??(unit.role==='support'?(unit.weaponType==='missile'?6:2):unit.role==='close'?4:unit.role==='guard'?1:0);r.selectedWeapon=initialWeapon;unit.g.userData.selectedWeapon=initialWeapon;unit.g.updateMatrixWorld(true);updateEquipment(unit,{weapon:initialWeapon});
}
// Sample the equipped steel, excluding the grip from contact and its trail.
// The points stay in holder coordinates, so all chassis scales share one blade.
function calibrateKnifeContact(holder){
 holder.updateMatrixWorld(true);const inverse=holder.matrixWorld.clone().invert(),points=[],bounds=new T.Box3();holder.traverse(mesh=>{if(!mesh.isMesh)return;const transform=inverse.clone().multiply(mesh.matrixWorld),a=mesh.geometry.attributes.position;for(let i=0;i<a.count;i++){const p=new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(transform);points.push(p);bounds.expandByPoint(p)}});
 const span=bounds.max.x-bounds.min.x,baseX=bounds.min.x+span*.60;
 const average=filter=>{const selected=points.filter(filter);return selected.reduce((p,v)=>p.add(v),new T.Vector3()).multiplyScalar(1/Math.max(1,selected.length))};
 holder.userData.tip=average(p=>p.x<bounds.min.x+span*.025);holder.userData.contactBase=average(p=>Math.abs(p.x-baseX)<span*.04);holder.userData.contactBase.x=baseX;holder.userData.steelContact=true;
}
// Two weapons at once (2026-10-31 user): two separate options, dual guns (only the machine gun and the shotgun; never the beam rifle) and dual blades
// (knife or saber). dualGuns / dualBlades default to on when a unit is simply dualWield (the enemies); a dualMeleeOnly unit pairs only its sabers.
const stowsCannon=unit=>unit.frame!=='ground_ace'&&!unit.isAce;
const STOWED=(()=>{const dir=new T.Vector3(0,1,.22).normalize(),x=dir.clone().negate(),y=new T.Vector3(0,0,-1).addScaledVector(x,-x.z).normalize(),z=new T.Vector3().crossVectors(x,y).normalize();return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))})();
// Blend a cannon between its raised rest (ready 0) and its aimed pose (ready 1, already set on the holder).
function stowCannon(holder,ready){const k=ready*ready*(3-2*ready);holder.quaternion.copy(STOWED.clone().slerp(holder.quaternion,k))}
export function cannonReady(unit){const r=unit?.g?.userData?.skinnedLegion;return !r?.equipment?.cannon||!stowsCannon(unit)?1:(r.cannonReady??0)}
export function deployCannon(unit,hold=3){const r=unit?.g?.userData?.skinnedLegion;if(r)r.cannonHold=Math.max(r.cannonHold||0,hold)}
export function dualFor(unit,w){if(!unit?.dualWield)return false;if(w===0||w===8)return unit.dualGuns!==false&&!unit.dualMeleeOnly;if(w===4||w===5)return unit.dualBlades!==false&&(!unit.dualMeleeOnly||w===5);return false}
// One shared shell, in palm radii. Local +X points toward the curled fingertips.
let foldedDigits;
function fingerShell(){
 if(foldedDigits)return foldedDigits;
 const positions=[];
 function plate(points,z,width){
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  const geo=new T.ExtrudeGeometry(shape,{depth:width,bevelSegments:1,bevelSize:.055,bevelThickness:.055});
  geo.translate(0,0,z);
  positions.push(...geo.attributes.position.array);
  geo.dispose();
 }
 for(let i=0;i<4;i++){
  const end=i===0?-.12:-.38;
  plate([[-.84,.91],[-.42,1.54],[.63,1.66],[1.52,.85],[1.52,end],[1.02,end],[.92,.57],[.42,1],[-.49,1],[-.74,.72]],i*.96-2.04,.76);
 }
 plate([[-.69,-.39],[-.81,-.93],[-.4,-1.52],[.84,-1.29],[1.08,-.83],[-.36,-.92]],.45,1.02);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.computeVertexNormals();
 foldedDigits=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x343c44,metalness:.58,roughness:.46}));
 foldedDigits.name='foldedDigits';
 return foldedDigits;
}
function showFingers(r,side,on){
 const grip=r.handGrips?.[side];
 if(!grip)return;
 if(on&&!grip.shell){
  const hand=r.skin.skeleton.getBoneByName(side+'Hand');
  const radius=r.handGripGeometry?.[side]?.radius||.16/Math.abs(hand.getWorldScale(new T.Vector3()).x);
  const shell=grip.shell=fingerShell().clone();
  shell.position.copy(grip.point);
  shell.scale.set(side==='Right'?-radius:radius,radius,radius*.86);
  hand.add(shell);
 }
 if(grip.shell)grip.shell.visible=!!on;
}
const handheldModels=['mg','bazooka','beamrifle','shotgun','dagger','saber'];
function updateEquipment(unit,context){
 const poseRig=unit.g.userData.skinnedLegion;if(poseRig)poseRig.equipmentPoseDt=context.dt||1/60;
 const r=unit.g.userData.skinnedLegion,right=unit.parts.right.hp>0,left=unit.parts.left.hp>0,wi=context.weapon??(unit.role==='support'?(unit.weaponType==='missile'?6:2):0);
 // Plan A support: a normal cannon shot momentarily selects weapon 3 for its muzzle; the held weapon is the rifle again next frame.
 if(unit.enemy&&unit.role==='support'&&unit.weaponType==='cannon'&&wi===2&&!r.weaponSwap){r.selectedWeapon=2;unit.g.userData.selectedWeapon=2}
 // Backpack cannons stand with their barrels raised while idle and swing down to fire (2026-10-31 user): 0.25 s down, held 3 s after the last shot, 0.7 s back up.
 if(r.equipment.cannon&&stowsCannon(unit)){const dt=Math.min(.1,context.dt||0);r.cannonHold=Math.max(0,(r.cannonHold||0)-dt);const want=r.cannonHold>0||context.cannonDeploy?1:0,cur=r.cannonReady??0;r.cannonReady=want>cur?Math.min(1,cur+dt/.25):Math.max(0,cur-dt/.7)}
 const swap=r.weaponSwap,swapPhase=swap?swap.elapsed/swap.duration:0,displayWeapon=swap?(swapPhase<.46?swap.from:swapPhase>.54?swap.to:-1):(unit.enemy&&unit.role==='support'&&unit.weaponType==='cannon'&&wi===3?2:wi);/* 2026-12-31: a normal cannon shot selects weapon 3 only for its muzzle; the held rifle stays shown (cannon holders are always visible) */
 const twoHanded=left&&right&&displayWeapon===4&&['long_axe','machete'].includes(variantFor(unit)),singleMelee=displayWeapon===4&&['long_axe','machete','pile_bunker'].includes(variantFor(unit)),dualActive=dualFor(unit,displayWeapon)&&!singleMelee;
 const offhandFallback=unit.enemy&&dualActive&&left&&!right&&[0,8].includes(displayWeapon);
 const mount=(holder,side,blade)=>{if(dialogueGuardOn(unit,context)&&dualSaberGuardFrame(unit)&&blade)return;if(context.resultIdle&&blade&&variantFor(unit)==='long_axe'){mountHandheld(unit,holder,side,blade,{...context,meleePhase:null});return}if(context.resultIdle)mountRestingHandheld(unit,holder,side,blade);else mountHandheld(unit,holder,side,blade,context)};
 const point=(bone,offset=new T.Vector3())=>unit.g.worldToLocal(r.skin.skeleton.getBoneByName(bone).localToWorld(offset));
 if(r.armor)r.armor.position.copy(point('Spine02')).add(new T.Vector3(0,.35,-1.05));
 if(r.recoveryMark)r.recoveryMark.position.copy(point('Spine02')).add(new T.Vector3(0,.9,-1.12));
 for(const [name,holder] of Object.entries(r.equipment)){
  const selected=weaponNames.indexOf(name);
  holder.visible=!!(canMount(unit,name)&&(name==='high_mobility_vernier'||name==='flight_unit'?true:name==='sniper_eye'?(!unit.parts?.head||unit.parts.head.hp>0):name==='shield'?left&&!dualActive&&!twoHanded&&(!unit.enemy||unit.role==='guard'||unit.frame==='mole'):name==='cannon'?true:name==='missile_launcher'||name==='missile_pod'?true:right&&displayWeapon===selected));
  if(internalMissileFrames.has(unit.frame)&&['missile_pod','missile_launcher'].includes(name))holder.visible=false;
  if(name==='dagger'&&['long_axe','machete'].includes(variantFor(unit))&&(!right||!left&&!(unit.frame==='grendel'&&variantFor(unit)==='machete')))holder.visible=false;if(!holder.visible)continue;
  // Source models use their long axis as X; use a stable local mount so the barrel stays on the firing line.
  holder.rotation.set(0,-Math.PI/2,0);
  if(name==='shield'){
   const elbow=point('LeftForeArm'),hand=point('LeftHand'),up=elbow.clone().sub(hand).normalize(),guard=T.MathUtils.clamp(r.guardBlend||0,0,1),normal=new T.Vector3(-1,0,0).lerp(new T.Vector3(0,0,-1),guard);normal.normalize();up.addScaledVector(normal,-up.dot(normal)).normalize();const across=up.clone().cross(normal).normalize();up.copy(normal).cross(across).normalize();holder.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(across,up,normal));holder.position.copy(elbow).lerp(hand,.48).addScaledVector(normal,.58);
  }
  else if(name==='high_mobility_vernier'){holder.position.copy(point('Spine02')).add(new T.Vector3(0,.1,2.5));holder.rotation.set(0,0,0)}
  // 2026-11-07: Meta Muse Code (Kinako) flight unit, authored facing glTF +Z with the pack behind the mount face; turned to face the machine's
  // -Z forward. Ducted fans spin about X, the top rotors about Y, faster when the thrusters burn.
  // 2026-11-08: Kinako's retrofitted sniper camera (assets/models/sniper-eye.glb) bolted on the head of enemy snipers so they read as the
  // marksman from far off. Authored facing +Z, so it is turned to the machine's -Z forward. Once alerted the three-lens turret (v2: three forward lenses on
  // a disc that turns about the fore-aft axis) indexes a third of a turn every few seconds, like a lens changer racking to the next optic.
  else if(name==="sniper_eye"){holder.position.copy(point("Head")).add(new T.Vector3(0,.28,-1.0));holder.rotation.set(0,Math.PI,0);
   const turret=holder.getObjectByName('lens_turret');if(turret){const ud=holder.userData,dt=Math.min(.1,context.dt||1/60);ud.lensClock=(ud.lensClock||0)+(unit.alert?dt:0);const step=Math.floor(ud.lensClock/3.2),phase=Math.min(1,(ud.lensClock-step*3.2)/.45);turret.rotation.z=(step+phase*phase*(3-2*phase))*Math.PI*2/3}}
  else if(name==='flight_unit'){const target=point("Spine02").add(new T.Vector3(0,1.15,2.3));holder.rotation.set(0,Math.PI,0);
   const grounded=!context.space&&!(unit.flightState&&!unit.flightState.grounded)&&unit.g.position.y-(context.groundHeight||0)<1.2;
   if(grounded){const dt=Math.min(.1,context.dt||1/60),prev=holder.userData.fpPos||target.clone();prev.lerp(target,1-Math.exp(-dt*5));holder.userData.fpPos=prev;holder.position.copy(prev)}else{holder.userData.fpPos=target.clone();holder.position.copy(target)}
  }
  else if(name==='cannon'){// The stage 3 boss's shoulder cannon sits further out and back (on the backpack side) so that its body does not stand in front of the face from a three-quarter view (2026-10-31 user).
   holder.position.copy(point('Spine02')).add(unit.frame==='ground_ace'?new T.Vector3(2.4,1.25,.9):new T.Vector3(1.45,1.7,.75));holder.rotation.y=Math.PI/2;
   if(unit.enemy&&unit.frame==='ground_ace'){
    // Keep the holder active so cannon shots retain the same muzzle transform.
    for(const model of holder.children)model.visible=false;
   }
  }// others: a pair on the backpack, one over each shoulder (the left one is the mirrored pair below)
  else if(name==='missile_launcher'||name==='missile_pod'){const pod=name==='missile_pod';if(!pod){holder.scale.setScalar(holder.userData.mountScale);holder.userData.muzzlePorts=holder.userData.nativeMuzzlePorts;for(const child of holder.children)child.visible=true}const shoulder=point(pod?'RightArm':'LeftArm'),grendel=unit.frame==='grendel';
   // Torso-mounted pair: symmetric around the shoulder midpoint, half a metre outboard of each
   // shoulder joint. Mirroring around the unit origin floated the far pod metres off the body
   // once vernier lean shifted the torso sideways (2027-01-01 user).
   const other=point(pod?'LeftArm':'RightArm'),centre=(shoulder.x+other.x)/2,lateral=Math.abs(shoulder.x-other.x)/2+.5;
   holder.position.set(grendel?shoulder.x*.70:centre+(pod?lateral:-lateral),shoulder.y+(grendel?1.65:pod&&canMount(unit,'missile_launcher')?1.05:.85),grendel?shoulder.z+.25:point('Spine02').z+(pod?.75:.85));holder.rotation.y=grendel?0:-Math.PI/2;
   // 2027-01-01 user: vernier travel leans the carrier (applyEvadePosture) but the pods stayed level and
   // floated off the shoulder. Tilt the holder with the carrier lean (its half-turn removed) so the pod
   // rides the torso; the mirrored pair below also takes its own shoulder's height.
   if(r.carrier&&!grendel){const lean=unit.g.getWorldQuaternion(new T.Quaternion()).invert().multiply(r.carrier.getWorldQuaternion(new T.Quaternion())).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-Math.PI));holder.quaternion.premultiply(lean)}}
   else if(name==='dagger'||name==='saber'){
   const pose=context.meleePhase!=null&&unit.melee?.combo?.dual?pairedMeleeArmPose(unit,context.meleePhase,'Right'):meleePose(context.meleePhase,unit,wi);if(holder.userData.variantId==='pile_bunker'){const root=holder.getObjectByName(holder.userData.variantRootName),amount=context.meleePhase==null?0:pose.stroke||0;setMeleeStroke(root,amount);const shift=new T.Vector3(-meleeVariant('pile_bunker').strokeMax*amount,0,0).applyQuaternion(holder.userData.variantRotation);holder.userData.tip.copy(holder.userData.baseTip).add(shift);holder.userData.contactBase.copy(holder.userData.baseContact).add(shift)}const direction=holder.userData.variantId==='long_axe'&&context.meleePhase==null?new T.Vector3(...((context.resultIdle||context.deploymentCarry)?longAxeCarryPose(unit):pose).direction).normalize():context.resultIdle?new T.Vector3(.12,-.32,-.94).normalize():context.deploymentCarry?new T.Vector3(.1,-.99,-.1).normalize():new T.Vector3(...pose.direction).normalize();holder.quaternion.setFromUnitVectors(new T.Vector3(-1,0,0),direction);
   // The axe's cutting edge is on local +Y. Roll around its shaft so that edge,
   // its hit points and the visible blade all lead the downward swing together.
   if(holder.userData.variantId==='long_axe')holder.rotateX(['photo-traced-long-axe','shared-haft-beam-spear'].includes(holder.userData.sourceAsset)?longAxeRoll(pose,r.airPose?0:Math.PI/2):Math.PI+(context.meleePhase!=null&&pose.strike===1?Math.PI/2:0));
   // The actual grip follows the hand; the blade shares the authored slash plane and collision path.
   mount(holder,'Right',true,context);
  }else if(name!=='shield'&&!name.startsWith('missile_')){if(unit.frame==='lynx'&&name==='beamrifle'&&!context.sniperScope&&!context.resultIdle)holder.quaternion.setFromUnitVectors(new T.Vector3(-1,0,0),new T.Vector3(.05,-.35,-.94).normalize());if(context.resultIdle||context.deploymentCarry)holder.quaternion.setFromUnitVectors(new T.Vector3(-1,0,0),new T.Vector3(.05,-.55,-.83).normalize());if(context.fx?.deathKneel)holder.quaternion.setFromUnitVectors(new T.Vector3(-1,0,0),new T.Vector3(.1,-.92,-.3).normalize());if(context.aim&&!context.repair&&!context.fx&&!swap&&!(unit.frame==='lynx'&&name==='beamrifle'&&!context.sniperScope))aimRangedWeapon(unit,holder,'Right',context.aim,name==='cannon');else mount(holder,'Right',false);}
  if(name==='cannon'&&context.aim&&!context.repair&&!context.fx&&!swap)aimRangedWeapon(unit,holder,'Right',context.aim,true);
  // Without an aim (a preview, a scripted pose) the lowered cannons point straight ahead, never along the hand (which could face backward).
  if(name==='cannon'&&!(context.aim&&!context.repair&&!context.fx&&!swap))holder.quaternion.setFromUnitVectors(new T.Vector3(-1,0,0),new T.Vector3(0,-.03,-1).normalize());
  if(name==='cannon'&&stowsCannon(unit))stowCannon(holder,r.cannonReady??0);
 }
 if((!dualActive||!left||!right&&!offhandFallback)&&r.offhandWeapon){r.offhandWeapon.visible=false;r.offhandWeapon.removeFromParent();r.offhandWeapon=null;r.offhandWeaponIndex=-1}
 if(!context.cinematicGuard&&!context.resultIdle&&!context.fx?.deathKneel&&dualActive&&left&&right&&displayWeapon>=4&&!(context.meleePhase!=null&&unit.melee?.combo?.dual)){
  // Mirror the finished right-arm solve, including its permitted grip roll.
  const bone=n=>r.skin.skeleton.getBoneByName(n),hand=unit.g.worldToLocal(bone('RightHand').getWorldPosition(new T.Vector3())),elbow=unit.g.worldToLocal(bone('RightForeArm').getWorldPosition(new T.Vector3())),shoulder=unit.g.worldToLocal(bone('LeftArm').getWorldPosition(new T.Vector3()));
  hand.x*=-1;elbow.x*=-1;elbow.sub(shoulder);poseMeleeArm(unit,r.travelPose?.Left||(context.meleePhase==null?idleMeleeGuard(unit,displayWeapon):{hand:hand.toArray(),pole:elbow.toArray()}),'Left');
 }
 if(dualActive&&left&&(right||offhandFallback)){const name=weaponNames[displayWeapon],source=r.equipment[name];if(source&&(source.visible||offhandFallback)){if(!r.offhandWeapon||r.offhandWeaponIndex!==displayWeapon){r.offhandWeapon?.removeFromParent();r.offhandWeapon=source.clone(true);r.offhandWeapon.userData.tip=source.userData.tip.clone();r.offhandWeapon.userData.grip=source.userData.grip.clone();if(source.userData.contactBase)r.offhandWeapon.userData.contactBase=source.userData.contactBase.clone();r.offhandWeapon.name='paired-'+name;r.offhandWeaponIndex=displayWeapon;unit.g.add(r.offhandWeapon)}const twin=r.offhandWeapon;twin.visible=true;twin.scale.copy(source.scale);const mirrored=new T.Matrix4().makeRotationFromQuaternion(source.quaternion).premultiply(new T.Matrix4().makeScale(-1,1,1)).multiply(new T.Matrix4().makeScale(1,1,-1));twin.quaternion.setFromRotationMatrix(mirrored);if(displayWeapon>=4&&context.meleePhase!=null&&unit.melee?.combo?.dual){const leftPose=pairedMeleeArmPose(unit,context.meleePhase,'Left');twin.quaternion.setFromUnitVectors(new T.Vector3(-1,0,0),new T.Vector3(...leftPose.direction).normalize())}else if(context.cinematicGuard&&displayWeapon===5)twin.quaternion.setFromUnitVectors(new T.Vector3(-1,0,0),new T.Vector3(-.78,-.04,-.62).normalize());else if(r.travelPose&&displayWeapon>=4)twin.quaternion.setFromUnitVectors(new T.Vector3(-1,0,0),new T.Vector3(...r.travelPose.Left.direction));else if(displayWeapon>=4&&context.meleePhase==null){const guard=idleMeleeGuard(unit,displayWeapon);twin.quaternion.setFromUnitVectors(new T.Vector3(-1,0,0),new T.Vector3(...guard.direction).normalize())}else if(context.fx?.deathKneel)twin.quaternion.setFromUnitVectors(new T.Vector3(-1,0,0),new T.Vector3(-.05,-.45,-.89).normalize());if([0,1,2,8].includes(displayWeapon)&&context.aim&&!context.repair&&!context.fx&&!swap)aimRangedWeapon(unit,twin,'Left',context.aim,false);else mount(twin,'Left',[4,5].includes(displayWeapon))}}
 // Both palms were solved against the same rigid shaft in mountTwoHandedMelee.
 const combinedPod=r.equipment.missile_pod,launcher=r.equipment.missile_launcher;
 if(combinedPod?.visible&&launcher?.visible&&combinedPod.userData.launcherPorts){launcher.position.copy(combinedPod.position);launcher.quaternion.copy(combinedPod.quaternion);launcher.scale.copy(combinedPod.scale);launcher.userData.muzzlePorts=combinedPod.userData.launcherPorts;for(const child of launcher.children)child.visible=false;}
 // Torso-mounted missiles are always a symmetric pair, independent of either arm.
 r.missilePairs||={};
 for(const name of ['missile_launcher','missile_pod',...(unit.frame==='ground_ace'||unit.isAce?[]:['cannon'])]){const source=r.equipment[name];let pair=r.missilePairs[name];if(source?.visible){if(pair?.userData.sourceHolder!==source.uuid){pair?.removeFromParent();pair=source.clone(true);for(const [k,v] of Object.entries(source.userData))if(v?.isVector3)pair.userData[k]=v.clone();pair.userData.sourceHolder=source.uuid;pair.name='paired-shoulder-'+name;r.missilePairs[name]=pair;unit.g.add(pair)}pair.visible=true;pair.position.copy(source.position);pair.position.x*=-1;if(name.startsWith('missile_')){const a=point('RightArm'),b=point('LeftArm');pair.position.x=a.x+b.x-source.position.x;pair.position.y+=point(name==='missile_pod'?'LeftArm':'RightArm').y-point(name==='missile_pod'?'RightArm':'LeftArm').y}if(name.startsWith('missile_'))pair.quaternion.set(source.quaternion.x,-source.quaternion.y,-source.quaternion.z,source.quaternion.w);else pair.quaternion.copy(source.quaternion);pair.scale.copy(source.scale);pair.children.forEach((child,i)=>child.visible=source.children[i].visible);if(name==='cannon'&&context.aim&&!context.repair&&!context.fx)aimRangedWeapon(unit,pair,'Left',context.aim,true);if(name==='cannon'&&stowsCannon(unit))stowCannon(pair,r.cannonReady??0)}else if(pair)pair.visible=false;}
 // Missile pods keep their lid shut until they fire (weaponMuzzle sets lidTimer): it pops open at once and drops shut again a moment after the last missile.
 for(const holder of [r.equipment.missile_pod,r.equipment.missile_launcher,...Object.values(r.missilePairs||{})])animatePodLid(holder,Math.min(.1,context.dt||0));
 // Empty hands have no mount callback to orient their forearms in the hangar.
 if(context.resultIdle){
  if(left&&!twoHanded&&!r.offhandWeapon?.visible)faceKnucklesOut(unit,r,'Left',r.skin.skeleton.getBoneByName('LeftHand'));
  if(right&&!r.integralRifle&&!handheldModels.some(name=>r.equipment[name]?.visible))faceKnucklesOut(unit,r,'Right',r.skin.skeleton.getBoneByName('RightHand'));
 }
 showFingers(r,'Right',right&&!offhandFallback&&handheldModels.some(name=>r.equipment[name]?.visible));
 showFingers(r,'Left',left&&(r.offhandWeapon?.visible||offhandFallback&&handheldModels.some(name=>r.equipment[name]?.visible)||twoHanded&&r.equipment.dagger?.visible));
 if(r.weapon)r.weapon.visible=Object.keys(r.equipment).length===0&&right;
}
function animatePodLid(holder,dt){const lid=holder?.getObjectByName('pod lid hinge');if(!lid)return;const want=holder.userData.lidTimer>0?(holder.userData.lidOpenAngle||1.75):0;holder.userData.lidTimer=Math.max(0,(holder.userData.lidTimer||0)-dt);lid.rotation.x+=(want-lid.rotation.x)*(1-Math.exp(-(want>lid.rotation.x?16:6)*dt))}

// Keep the original textured hands. The wrist bone is at the cuff, not in the fist.
// Measure each imported chassis once so palm attachments follow its own proportions.
function measureHandGrips(unit,rig){
 const result={},skin=rig.skin,indices=skin.geometry.attributes.skinIndex,weights=skin.geometry.attributes.skinWeight,point=new T.Vector3();unit.g.updateMatrixWorld(true);
 for(const side of ['Right','Left']){const hand=skin.skeleton.getBoneByName(side+'Hand'),index=skin.skeleton.bones.indexOf(hand),bounds=new T.Box3();
  for(let v=0;v<indices.count;v++)for(let k=0;k<4;k++)if(component(indices,v,k)===index&&component(weights,v,k)>.65){skin.getVertexPosition(v,point).applyMatrix4(skin.matrixWorld);hand.worldToLocal(point);bounds.expandByPoint(point);break}
  const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());center.y=bounds.min.y+size.y*.45;result[side]={point:rig.handGripGeometry?.[side]?.point.clone()||center,rest:hand.quaternion.clone().normalize()};
 }return result;
}
const MAX_WRIST_ANGLE=0;
const gripQuaternion=blade=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(...gripBasisColumns(blade).map(v=>new T.Vector3(...v))));
const gripBasis={blade:gripQuaternion(true),firearm:gripQuaternion(false),leftBlade:gripQuaternion(true),leftFirearm:gripQuaternion(false)};
// A camera fallback supplies a firing line even when the player has no lock.
// Only explicit player intent enables this overlay; previews, NPCs and movies
// retain their authored poses. Solve the shoulder/elbow first, keep the wrist
// neutral, then let each gun follow its actual closed hand.
function applyGunCarry(unit,r,context,weapon,dt){
 if(context.rangedAim===undefined||![0,1,2,8].includes(weapon)||context.resultIdle||context.repair||context.guard||context.fx||context.hitReact||context.disarmed||context.deploymentCarry||r.weaponSwap||context.meleePhase!=null){r.gunCarryBlend=0;r.gunCarryJointPose=null;r.gunShotPose=false;return}
 const firing=r.gunShotPose;if(dt>0)r.gunShotPose=false;
 r.gunCarryBlend=T.MathUtils.damp(r.gunCarryBlend||0,context.rangedAim?0:1,context.rangedAim?15:8,dt);
 if(r.gunCarryBlend<.001)r.gunCarryBlend=0;
 const blend=r.gunCarryBlend,unitWorld=unit.g.getWorldQuaternion(new T.Quaternion());
 for(const side of dualFor(unit,weapon)?['Right','Left']:['Right']){
  if(unit.parts[side==='Right'?'right':'left'].hp<=0)continue;
  const holder=side==='Right'?r.equipment?.[weaponNames[weapon]]:r.offhandWeapon;if(!holder?.visible)continue;
  const arm=r.skin.skeleton.getBoneByName(side+'Arm'),fore=r.skin.skeleton.getBoneByName(side+'ForeArm'),hand=r.skin.skeleton.getBoneByName(side+'Hand'),bones=[arm,fore,hand],aimed=bones.map(b=>b.quaternion.clone());
  if(blend>0){
  unit.g.updateMatrixWorld(true);const shoulder=unit.g.worldToLocal(arm.getWorldPosition(new T.Vector3())),elbow=unit.g.worldToLocal(fore.getWorldPosition(new T.Vector3())),wrist=unit.g.worldToLocal(hand.getWorldPosition(new T.Vector3())),reach=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist),sign=side==='Right'?1:-1;
  // Build carry from the imported bind frame, independent of the aim solver's axial roll.
  bones.forEach(b=>b.quaternion.copy(r.neutralPose[r.bones.indexOf(b)].quaternion));
  poseMeleeArm(unit,{hand:shoulder.clone().add(new T.Vector3(sign*reach*.24,-reach*.90,-reach*.16)).toArray(),elbowPole:[sign*.25,0,1]},side);
  hand.quaternion.copy(r.handGrips[side].rest);
  }
  // A lock change can also change the aim solver's forearm-roll branch.
  // Damping the solved joints prevents that branch change from snapping through
  // the smooth carry weight. The weapon remains attached to the damped fist.
  const previous=firing?null:r.gunCarryJointPose?.[side],response=1-Math.exp(-dt*18);
  bones.forEach((bone,i)=>{const goal=aimed[i].slerp(bone.quaternion.clone(),blend);bone.quaternion.copy(previous?previous[i].clone().slerp(goal,Math.min(response,12*dt/Math.max(.00001,previous[i].angleTo(goal)))):goal)});
  (r.gunCarryJointPose||={})[side]=bones.map(b=>b.quaternion.clone());
  unit.g.updateMatrixWorld(true);const basis=gripBasis[side==='Right'?'firearm':'leftFirearm'],world=hand.getWorldQuaternion(new T.Quaternion()).multiply(basis.clone().invert());
  holder.quaternion.copy(unitWorld.clone().invert().multiply(world));
  const palm=hand.localToWorld(r.handGrips[side].point.clone());holder.position.copy(unit.g.worldToLocal(palm)).sub(holder.userData.grip.clone().multiply(holder.scale).applyQuaternion(holder.quaternion));
 }
}
// Victory equipment follows the relaxed hand; it must never solve the arm again.
// A relaxed fist rolls with the forearm. Keep the wrist at its bind rotation.
function faceKnucklesOut(unit,r,side,hand){
 const fore=hand.parent,sign=side==='Right'?1:-1;
 hand.quaternion.copy(r.handGrips[side].rest);
 const axis=hand.position.clone().normalize();
 const back=new T.Vector3(-(r.handGripGeometry?.[side]?.sign??-sign),0,0).applyQuaternion(hand.quaternion).projectOnPlane(axis);
 const out=new T.Vector3(sign,0,0).applyQuaternion(unit.g.getWorldQuaternion(new T.Quaternion())).applyQuaternion(fore.getWorldQuaternion(new T.Quaternion()).invert()).projectOnPlane(axis);
 if(back.lengthSq()>.0001&&out.lengthSq()>.01){
  const angle=Math.atan2(axis.dot(back.clone().cross(out)),back.dot(out));
  fore.quaternion.multiply(new T.Quaternion().setFromAxisAngle(axis,angle));
 }
 fore.updateWorldMatrix(true,true);
}
function mountRestingHandheld(unit,holder,side,blade){
 const r=unit.g.userData.skinnedLegion,hand=r.skin.skeleton.getBoneByName(side+'Hand'),basis=blade&&r.grendelBladeBasis?r.grendelBladeBasis[side]:gripBasis[side==='Left'?(blade?'leftBlade':'leftFirearm'):(blade?'blade':'firearm')];
 unit.g.updateMatrixWorld(true);
 faceKnucklesOut(unit,r,side,hand);
 const unitWorld=unit.g.getWorldQuaternion(new T.Quaternion()),world=hand.getWorldQuaternion(new T.Quaternion()).multiply(basis.clone().invert());
 holder.quaternion.copy(unitWorld.invert().multiply(world));
 const palm=hand.localToWorld(r.handGrips[side].point.clone());holder.position.copy(unit.g.worldToLocal(palm)).sub(holder.userData.grip.clone().multiply(holder.scale).applyQuaternion(holder.quaternion));
}
function longAxeRoll(pose,extra){const p=pose.strikePhase||0,blend=T.MathUtils.smoothstep(p,0,.2)*(1-T.MathUtils.smoothstep(p,.82,1));return Math.PI+(pose.strike===1?extra*blend:0);}
function createGrendelLongAxe(T){const axe=createMeleeVariant(T,'long_axe',{wideGrip:true});
 // Static support point on the shortened haft, before the head socket. Neither
 // hand slides along the shaft during the combo.
 axe.userData.meleeVariant.supportGrip=[-2.839,0,0];axe.userData.supportGrip=[-2.839,0,0];return axe;}
function mountGrendelTwoHandedMelee(unit,holder,context={}){
 const r=unit.g.userData.skinnedLegion,variant=gripVariantFor(unit),photoAxe=['photo-traced-long-axe','shared-haft-beam-spear'].includes(holder.userData.sourceAsset),combo=window.MeleeMotion.profile('grendel',4,variant),ready=window.MeleeMotion.sample(combo,0),phase=context.resultIdle?null:context.meleePhase??(unit.melee?unit.melee.elapsed/unit.melee.duration:null),pose=phase==null?ready:meleePose(phase,unit,4);
 const clean=r.grendelIdlePose||r.neutralPose;
 for(const side of ['Right','Left'])for(const part of ['Shoulder','Arm','ForeArm','Hand']){const bone=r.skin.skeleton.getBoneByName(side+part),base=clean[r.bones.indexOf(bone)];bone.position.copy(base.position);bone.quaternion.copy(base.quaternion)}
 for(const side of ['Right','Left'])protractMechanicalShoulder(T,unit,r,side,holder.userData.sourceAsset==='photo-traced-long-axe'?1:.82,holder.userData.sourceAsset==='photo-traced-long-axe'?1:.82);
 unit.g.updateMatrixWorld(true);
 const shoulderPoint=side=>unit.g.worldToLocal(r.skin.skeleton.getBoneByName(side+'Arm').getWorldPosition(new T.Vector3())),shoulderRight=shoulderPoint('Right'),shoulderLeft=shoulderPoint('Left'),direction=new T.Vector3(...pose.direction).normalize();
 // Grendel's arms are long but its shoulder pivots are unusually wide. Put the
 // grips inward from those pivots, below the shoulders, and ahead of the chest
 // so both elbows stay bent and the shaft clears the torso.
 // Release the support hand before changing levels: a rigid cross-body bar
 // cannot pass the chest. Turn the head into free space, lift at the right
 // shoulder, then catch the haft again. Reverse that route after the combo.
 const axe=holder.userData.sourceAsset==='photo-traced-long-axe',transfer=axe?(phase==null?0:Math.min(1,phase/.13,(1-phase)/.13)):1,lift=T.MathUtils.smoothstep(transfer,.3,.65),carryBlend=axe?T.MathUtils.smoothstep(transfer,.85,1):1,catchGrip=axe?1-T.MathUtils.smoothstep(transfer,0,.16)+T.MathUtils.smoothstep(transfer,.9,1):1;

 const reference=new T.Vector3(...ready.hand),motion=new T.Vector3(...pose.hand).sub(reference).multiplyScalar(carryBlend),spacing=holder.userData.supportGrip.clone().sub(holder.userData.grip).length()*holder.scale.x,centerY=(shoulderRight.y+shoulderLeft.y)*.5+(photoAxe?T.MathUtils.lerp(-1,holder.userData.sourceAsset==='photo-traced-long-axe'?1.5:1.3,lift):.65)+(holder.userData.sourceAsset==='shared-haft-beam-spear'&&pose.strike===2?.9*T.MathUtils.smoothstep(pose.strikePhase,0,.08)*(1-T.MathUtils.smoothstep(pose.strikePhase,.28,.5)):0),centerZ=(shoulderRight.z+shoulderLeft.z)*.5-(holder.userData.sourceAsset==='photo-traced-long-axe'?2.1:2.0),right=new T.Vector3((shoulderRight.x+shoulderLeft.x)*.5+spacing*.5,centerY,centerZ).add(new T.Vector3(motion.x*.34,motion.y*(photoAxe?.1:.75),Math.min(0,motion.z*.28)));
 // The rear and forward hands do not sit on a cross-body bar. Cant the haft
 // toward the target so the axe head clears the chest and both wrists stay in
 // the same forward working lane.
 const axis=new T.Vector3(-1,0,0);
 if(holder.userData.sourceAsset==='photo-traced-long-axe'&&phase!=null){
  const p=pose.strikePhase,wind=T.MathUtils.smoothstep(p,0,.5),cut=T.MathUtils.smoothstep(p,.5,.72),recover=T.MathUtils.smoothstep(p,.82,1);
  if(pose.strike===1)axis.set(-1,0,0);else{const amplitude=pose.strike===2?.35:1;axis.set(-1,amplitude*(.24*wind-.44*cut)*(1-recover),-amplitude*.22*cut*(1-recover)).normalize();}
  // Rotate the pair about its midpoint, rather than swinging the support hand
  // around a fixed right fist and forcing the two arms into opposite reach limits.
  right.x-=spacing*.5*carryBlend;right.addScaledVector(axis,-spacing*.5*carryBlend);right.z-=Math.abs(axis.z)*spacing*.5*carryBlend;if(pose.strike===1)right.x+=motion.x*.25;
 }
 if(axe&&transfer<1){const turn=1.1*T.MathUtils.smoothstep(transfer,.08,.3)*(1-T.MathUtils.smoothstep(transfer,.65,.9));axis.lerp(new T.Vector3(-Math.cos(turn),0,-Math.sin(turn)),1-carryBlend).normalize();}
 const left=right.clone().addScaledVector(axis,spacing);
 const limbs=['Right','Left'].map((side,i)=>{const arm=r.skin.skeleton.getBoneByName(side+'Arm'),fore=r.skin.skeleton.getBoneByName(side+'ForeArm'),hand=r.skin.skeleton.getBoneByName(side+'Hand'),shoulderWorld=arm.getWorldPosition(new T.Vector3()),joint=fore.getWorldPosition(new T.Vector3()),end=hand.localToWorld(r.handGrips[side].point.clone()),upper=shoulderWorld.distanceTo(joint),lower=joint.distanceTo(end);return {side,target:i?left:right,shoulder:unit.g.worldToLocal(shoulderWorld),reach:upper+lower-.06}});
 // Keep the rigid two-grip pair inside both arm reach spheres with a small,
 // bounded common shift. This is a constant-time fit, unlike repeatedly
 // moving the weapon by each unreachable hand's full correction.
 const shift=new T.Vector3();for(let pass=0;pass<10;pass++){let changed=false;for(const limb of limbs){if(axe&&limb.side==='Left'&&catchGrip<.9999)continue;const delta=limb.target.clone().add(shift).sub(limb.shoulder),distance=delta.length();if(distance>limb.reach){shift.addScaledVector(delta,-(distance-limb.reach)/distance);changed=true}}if(!changed)break}
 right.add(shift);left.add(shift);
 // Reach out through the cut (2026-11-14 user: 'the arms are not fully extended'). Move the grip pair toward the cutting side and
 // forward, as far as both arms reach (bisection, so neither hand leaves its reach sphere and nothing drags the haft back into the chest).
 if(holder.userData.sourceAsset==='photo-traced-long-axe'&&phase!=null){const sp=pose.strikePhase||0,k=T.MathUtils.smoothstep(sp,.3,.52)*(1-T.MathUtils.smoothstep(sp,.74,.98));
  if(k>0){const want=new T.Vector3(-1.2,-.6,-2.2).multiplyScalar(k),fits=t=>limbs.every((limb,i)=>(i?left:right).clone().addScaledVector(want,t).distanceTo(limb.shoulder)<=limb.reach+.02);
   let lo=0,hi=1;if(fits(1))lo=1;else for(let n=0;n<12;n++){const mid=(lo+hi)/2;if(fits(mid))lo=mid;else hi=mid}right.addScaledVector(want,lo);left.addScaledVector(want,lo);r.grendelAxeReach=lo*k}else r.grendelAxeReach=0}
 const shaft=left.clone().sub(right).normalize(),gripAxis=holder.userData.supportGrip.clone().sub(holder.userData.grip).normalize();holder.quaternion.setFromUnitVectors(gripAxis,shaft);holder.quaternion.multiply(new T.Quaternion().setFromAxisAngle(gripAxis,-(photoAxe?longAxeRoll(pose,.7):Math.PI+(variant==='long_axe'&&pose.strike===1?Math.PI/2:0))));
 // Lead the free hand to the future catch position instead of chasing the
 // moving shaft at the last instant (which teleported the fist by 2.7 m).
 const approach=axe?T.MathUtils.smoothstep(transfer,.35,.85):1,futureCatch=right.clone().add(new T.Vector3(-spacing,0,0)),support=axe&&catchGrip<1?shoulderLeft.clone().add(new T.Vector3(-.15,-1,-1.7)).lerp(futureCatch,approach).lerp(left,catchGrip):left;
 for(const [side,target]of [['Right',right],['Left',support]])poseMeleeArm(unit,{hand:target.toArray(),palm:true,grendelGrip:true,supportPole:[.2,-.8,-.35]},side);
 unit.g.updateMatrixWorld(true);
 holder.position.copy(right).sub(holder.userData.grip.clone().multiply(holder.scale).applyQuaternion(holder.quaternion));unit.g.updateMatrixWorld(true);
 // Lead with the cutting edge (2026-11-14 user: 'the blade is not facing the opponent'). The edge used to point down
 // while the head travelled forward into the victim, so the flat of the blade arrived first. Roll the axe about its own shaft only, so both grips stay where they are; eased in over the
 // wind and out in the recovery of each strike. The wrist roll below then follows the new edge direction.
 {const attack=unit.melee,victim=attack?.confirmedTarget||attack?.victim,segments=holder.userData.contactSegments;
  if(holder.userData.sourceAsset==='photo-traced-long-axe'&&variant==='long_axe'&&phase!=null&&victim&&!victim.dead&&segments?.length){
   const center=new T.Vector3();let count=0;for(const segment of segments)for(const point of segment){center.add(point);count++}center.multiplyScalar(1/count);
   const axisW=holder.localToWorld(holder.userData.supportGrip.clone()).sub(holder.localToWorld(holder.userData.grip.clone())).normalize(),sock=holder.localToWorld(holder.userData.socket.clone());
   const from=holder.localToWorld(center.clone()).sub(sock),to=victim.g.localToWorld(new T.Vector3(0,5,0)).sub(sock); // aim the edge at the victim's chest, so it still faces the target while the body is mid-turn // the direction the head travels: forward (the body turns the left-side head forward into the victim), tipped a little down onto the torso
   from.addScaledVector(axisW,-from.dot(axisW));to.addScaledVector(axisW,-to.dot(axisW));
   if(from.lengthSq()>1e-6&&to.lengthSq()>1e-6){from.normalize();to.normalize();const blend=T.MathUtils.smoothstep(phase,.03,.1)*(1-T.MathUtils.smoothstep(phase,.92,1)),angle=T.MathUtils.clamp(Math.atan2(axisW.dot(from.clone().cross(to)),from.dot(to)),-1.7,1.7)*blend;
    holder.quaternion.multiply(new T.Quaternion().setFromAxisAngle(gripAxis,angle));
    holder.position.copy(right).sub(holder.userData.grip.clone().multiply(holder.scale).applyQuaternion(holder.quaternion));unit.g.updateMatrixWorld(true)}}}
 // Roll each fist around its wrist-to-palm axis. This leaves the grip point
 // fixed on the shaft while aligning the knuckles, without rebuilding the elbow.
 const weaponWorld=unit.g.getWorldQuaternion(new T.Quaternion()).multiply(holder.quaternion);
 r.grendelAxeWristRoll={};
 for(const side of ['Right','Left']){const hand=r.skin.skeleton.getBoneByName(side+'Hand'),axis=r.handGrips[side].point.clone().multiply(hand.scale).normalize(),basis=r.grendelBladeBasis[side],wanted=weaponWorld.clone().multiply(basis),delta=hand.getWorldQuaternion(new T.Quaternion()).invert().multiply(wanted),projection=delta.x*axis.x+delta.y*axis.y+delta.z*axis.z;let angle=2*Math.atan2(projection,delta.w);angle=Math.atan2(Math.sin(angle),Math.cos(angle));angle=T.MathUtils.clamp(angle,-.95,.95)*(side==='Left'?Math.max(catchGrip,approach):1);hand.quaternion.multiply(new T.Quaternion().setFromAxisAngle(axis,angle));r.grendelAxeWristRoll[side]=angle;}
 unit.g.updateMatrixWorld(true);
 const fit={};for(const [side,key]of [['Right','grip'],['Left','supportGrip']]){const hand=r.skin.skeleton.getBoneByName(side+'Hand'),palm=hand.localToWorld(r.handGrips[side].point.clone()),grip=holder.localToWorld(holder.userData[key].clone());fit[side]=palm.distanceTo(grip)}r.grendelAxeGripFit=fit;r.grendelAxeSupportAttached=catchGrip>.9999;
}
function aimLongAxeReturnEdge(unit,holder,phase){
 const attack=unit.melee,victim=attack?.confirmedTarget||attack?.victim;if(!['photo-traced-long-axe','shared-haft-beam-spear'].includes(holder.userData.sourceAsset)||!victim||victim.dead||phase==null)return;
 const pose=meleePose(phase,unit,4);if(pose.strike!==1)return;
 const targetRig=victim.g.userData.skinnedLegion,bones=targetRig?.skin?.skeleton,lower=bones?.getBoneByName('Spine01'),upper=bones?.getBoneByName('Spine02');
 const target=unitPartPoint(victim)|| (lower&&upper?lower.getWorldPosition(new T.Vector3()).add(upper.getWorldPosition(new T.Vector3())).multiplyScalar(.5):victim.g.localToWorld(new T.Vector3(0,5,0)));
 unit.g.updateMatrixWorld(true);const gripWorld=holder.localToWorld(holder.userData.grip.clone()),segments=holder.userData.contactSegments,center=new T.Vector3();let count=0;
 for(const segment of segments||[])for(const point of segment){center.add(point);count++;}if(!count)return;center.multiplyScalar(1/count);if(holder.userData.edgeAim)center.copy(holder.userData.edgeAim);
 const pole=holder.localToWorld(new T.Vector3(center.x,holder.userData.grip.y,holder.userData.grip.z)),axis=new T.Vector3(1,0,0).applyQuaternion(holder.getWorldQuaternion(new T.Quaternion())),from=holder.localToWorld(center).sub(pole),to=target.sub(pole);
 from.addScaledVector(axis,-from.dot(axis));to.addScaledVector(axis,-to.dot(axis));if(from.lengthSq()<1e-6||to.lengthSq()<1e-6)return;from.normalize();to.normalize();
 const p=pose.strikePhase,blend=T.MathUtils.smoothstep(p,.25,.5)*(1-T.MathUtils.smoothstep(p,.82,1)),angle=Math.atan2(axis.dot(from.clone().cross(to)),from.dot(to))*blend;
 holder.rotateX(angle);holder.position.copy(unit.g.worldToLocal(gripWorld)).sub(holder.userData.grip.clone().multiply(holder.scale).applyQuaternion(holder.quaternion));unit.g.updateMatrixWorld(true);
 const r=unit.g.userData.skinnedLegion,weaponWorld=unit.g.getWorldQuaternion(new T.Quaternion()).multiply(holder.quaternion);
 // A bounded wrist roll follows the circular grip without shifting either palm.
 for(const side of ['Right','Left']){const hand=r.skin.skeleton.getBoneByName(side+'Hand'),axis=r.handGrips[side].point.clone().multiply(hand.scale).normalize(),wanted=weaponWorld.clone().multiply(gripBasis[side==='Left'?'leftBlade':'blade']),delta=hand.getWorldQuaternion(new T.Quaternion()).invert().multiply(wanted),projection=delta.x*axis.x+delta.y*axis.y+delta.z*axis.z,raw=2*Math.atan2(projection,delta.w),roll=T.MathUtils.clamp(Math.atan2(Math.sin(raw),Math.cos(raw)),-.55,.55);hand.quaternion.multiply(new T.Quaternion().setFromAxisAngle(axis,roll));}
 unit.g.updateMatrixWorld(true);
 unit.g.userData.skinnedLegion.axeReturnRoll=angle;
}
function mountTwoHandedMelee(unit,holder,phase=null,carryOnly=false){
 const r=unit.g.userData.skinnedLegion,pose=(carryOnly?longAxeCarryPose(unit):meleePose(phase??(unit.melee?unit.melee.elapsed/unit.melee.duration:null),unit,4)),target=new T.Vector3(...pose.hand);
 if(r.airPose)target.y+=pose.airGripLift||0;
 for(const side of ['Right','Left'])protractMechanicalShoulder(T,unit,r,side,.5);
 if(pose.carryElbowBlend>0){
  // Carry height follows the imported shoulders, not a fixed world Y. A tall
  // walk pose otherwise pulls the hands to full reach through the chest.
  const limbs=['Right','Left'].map(side=>{const arm=r.skin.skeleton.getBoneByName(side+'Arm'),fore=r.skin.skeleton.getBoneByName(side+'ForeArm'),hand=r.skin.skeleton.getBoneByName(side+'Hand');hand.quaternion.copy(r.handGrips[side].rest);unit.g.updateMatrixWorld(true);const a=arm.getWorldPosition(new T.Vector3()),e=fore.getWorldPosition(new T.Vector3()),p=hand.localToWorld(r.handGrips[side].point.clone());return{y:unit.g.worldToLocal(a.clone()).y,reach:a.distanceTo(e)+e.distanceTo(p)}});
  const carryY=limbs.reduce((n,l)=>n+l.y-l.reach*.55,0)*.5+(pose.hand[1]-4.9);target.y=T.MathUtils.lerp(target.y,carryY,pose.carryElbowBlend);
 }
 target.x-=.7;target.z=Math.min(-2.2,target.z);
 // Carry belongs to the chest's frame. During a locked strafe the hips face
 // travel while the torso faces the enemy; unit-local grips would cross it.
 const chest=r.skin.skeleton.getBoneByName('Spine01'),rightShoulder=r.skin.skeleton.getBoneByName('RightArm'),leftShoulder=r.skin.skeleton.getBoneByName('LeftArm'),chestLocal=unit.g.worldToLocal(chest.getWorldPosition(new T.Vector3())),rightAt=unit.g.worldToLocal(rightShoulder.getWorldPosition(new T.Vector3())),leftAt=unit.g.worldToLocal(leftShoulder.getWorldPosition(new T.Vector3())),across=rightAt.clone().sub(leftAt),span=across.length(),carryYaw=Math.atan2(-across.z,across.x)*(pose.carryElbowBlend||0),carryRotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),carryYaw),forward=new T.Vector3(0,0,-1).applyQuaternion(carryRotation),clearance=Math.max(.95,span*.55);
 if(pose.carryElbowBlend>0){target.sub(chestLocal).applyQuaternion(carryRotation).add(chestLocal);holder.quaternion.premultiply(carryRotation)}
 holder.position.copy(target).sub(holder.userData.grip.clone().multiply(holder.scale).applyQuaternion(holder.quaternion));unit.g.updateMatrixWorld(true);
 // Project the rigid shaft into both arms' reachable shells. Both contact
 // points move together; no hand is stretched or detached from the weapon.
 for(let i=0;i<160;i++){let correction=0;for(const [side,key]of [['Right','grip'],['Left','supportGrip']]){
  const hand=r.skin.skeleton.getBoneByName(side+'Hand'),fore=hand.parent,arm=r.skin.skeleton.getBoneByName(side+'Arm');hand.quaternion.copy(r.handGrips[side].rest);unit.g.updateMatrixWorld(true);
  const shoulder=arm.getWorldPosition(new T.Vector3()),joint=fore.getWorldPosition(new T.Vector3()),palm=hand.localToWorld(r.handGrips[side].point.clone()),upper=shoulder.distanceTo(joint),lower=joint.distanceTo(palm),at=holder.localToWorld(holder.userData[key].clone()),delta=at.clone().sub(shoulder),distance=delta.length(),minimum=Math.sqrt(upper*upper+lower*lower+2*upper*lower*Math.cos(145*Math.PI/180)),reach=T.MathUtils.clamp(distance,minimum,upper+lower-.02);
  if(distance>.0001&&Math.abs(reach-distance)>.00001){correction=Math.max(correction,Math.abs(reach-distance));const shift=delta.multiplyScalar((reach-distance)/distance);holder.position.add(unit.g.worldToLocal(at.clone().add(shift)).sub(unit.g.worldToLocal(at)));unit.g.updateMatrixWorld(true)}
 }
 const nearest=Math.min(...['grip','supportGrip'].map(key=>unit.g.worldToLocal(holder.localToWorld(holder.userData[key].clone())).sub(chestLocal).dot(forward))),shift=Math.max(0,clearance-nearest);if(shift>0){holder.position.addScaledVector(forward,shift);unit.g.updateMatrixWorld(true);correction=Math.max(correction,shift)}
 if(correction<.00001)break;}

 for(const [side,key]of [['Right','grip'],['Left','supportGrip']]){const hand=r.skin.skeleton.getBoneByName(side+'Hand');hand.quaternion.copy(r.handGrips[side].rest);unit.g.updateMatrixWorld(true);poseMeleeArm(unit,{hand:unit.g.worldToLocal(holder.localToWorld(holder.userData[key].clone())).toArray(),palm:true,supportPole:unit.frame==='lynx'&&holder.userData.sourceAsset==='photo-traced-long-axe'?[1,-.8,-.4]:(pose.supportPole||pose.pole),carryElbowBlend:pose.carryElbowBlend,carryElbowYaw:carryYaw},side)}
 aimLongAxeReturnEdge(unit,holder,phase);
}

// Right-hand transport follows the moving chest, with the authored butt grip fixed.
// This is also the endpoint for the attack transition; the support hand is free.
function mountRightAxeCarry(unit,holder,attackBlend=0){
 // Boss roots are scaled: solve arm reach in the same unit coordinates as targets.
 const r=unit.g.userData.skinnedLegion,up=new T.Vector3(0,1,0),at=bone=>unit.g.worldToLocal(bone.getWorldPosition(new T.Vector3())),bones=r.skin.skeleton;
 unit.g.updateMatrixWorld(true);
 const rightShoulder=at(bones.getBoneByName('RightArm')),leftShoulder=at(bones.getBoneByName('LeftArm')),across=rightShoulder.clone().sub(leftShoulder).setY(0).normalize(),forward=up.clone().cross(across).normalize();
 const hand=bones.getBoneByName('RightHand'),fore=bones.getBoneByName('RightForeArm'),palm=hand.localToWorld(r.handGrips.Right.point.clone()),shoulderWorld=bones.getBoneByName('RightArm').getWorldPosition(new T.Vector3()),elbow=fore.getWorldPosition(new T.Vector3()),reach=rightShoulder.distanceTo(unit.g.worldToLocal(elbow.clone()))+unit.g.worldToLocal(elbow.clone()).distanceTo(unit.g.worldToLocal(palm.clone()));
 const carry=rightShoulder.clone().addScaledVector(across,reach*(unit.frame==='mole'?.43:.12)).addScaledVector(forward,reach*.22).addScaledVector(up,-reach*.82),attack=unit.g.worldToLocal(holder.localToWorld(holder.userData.grip.clone())),attackQ=holder.quaternion.clone();
 const localAxis=holder.userData.tip.clone().sub(holder.userData.grip).normalize(),carryQ=new T.Quaternion();
 // Cache the actual weapon bounds in holder coordinates; do not build a mesh
 // bounding box every frame. Pitch up slightly when the gait lowers the hand.
 if(!holder.userData.axeCarryBounds){const box=new T.Box3(),inverse=holder.matrixWorld.clone().invert();holder.traverse(o=>{if(!o.isMesh)return;o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox.clone().applyMatrix4(inverse.clone().multiply(o.matrixWorld)))});holder.userData.axeCarryBounds=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])holder.userData.axeCarryBounds.push(new T.Vector3(x,y,z));}
 for(let degrees=40;degrees>=16;degrees-=2){const radians=degrees*Math.PI/180,direction=forward.clone().multiplyScalar(Math.cos(radians)).addScaledVector(up,-Math.sin(radians)).addScaledVector(across,unit.frame==='mole'?.58:.18).normalize();carryQ.setFromUnitVectors(localAxis,direction);const lowest=Math.min(...holder.userData.axeCarryBounds.map(v=>v.clone().sub(holder.userData.grip).multiply(holder.scale).applyQuaternion(carryQ).add(carry).applyMatrix4(unit.g.matrixWorld).y-unit.g.position.y));if(lowest>=.18)break;}

 holder.quaternion.copy(carryQ).slerp(attackQ,attackBlend);
 const target=carry.lerp(attack,attackBlend),arc=unit.frame==='grendel'?Math.sin(Math.PI*attackBlend):0;target.addScaledVector(up,arc*.65).addScaledVector(forward,arc*.9);
 // Safe endpoints alone do not bound a quaternion interpolation: the head
 // can dip in the middle of the return. Check the blended pose as well.
 {const lowest=Math.min(...holder.userData.axeCarryBounds.map(v=>v.clone().sub(holder.userData.grip).multiply(holder.scale).applyQuaternion(holder.quaternion).add(target).applyMatrix4(unit.g.matrixWorld).y-unit.g.position.y));target.y+=Math.max(0,.18-lowest)/Math.max(.25,unit.g.matrixWorld.elements[5]);}
 const free=leftShoulder.clone().addScaledVector(across,-reach*.08).addScaledVector(up,-reach*(.86-(unit.frame==='grendel'?.4:0)*T.MathUtils.smoothstep(attackBlend,.05,.65))).addScaledVector(forward,reach*(.08+(unit.frame==='grendel'?.45:0)*T.MathUtils.smoothstep(attackBlend,.05,.65))),support=target.clone().add(holder.userData.supportGrip.clone().sub(holder.userData.grip).multiply(holder.scale).applyQuaternion(holder.quaternion));
 // Pass an explicit supportPole: the palm branch of poseMeleeArm otherwise
 // replaces elbowPole with the chest-to-elbow-centre direction (z doubled),
 // which folds both elbows forward of the shoulder-wrist line (measured
 // pole +F ~0.8 in the carry, 2026-11-23). The palm branch forces the x
 // sign from the shoulder side, so x is a magnitude: [1,-.4,.35] reads as
 // outward-down-back on both arms.
 poseMeleeArm(unit,{hand:target.toArray(),palm:true,grendelGrip:unit.frame==='grendel',elbowPole:across.clone().addScaledVector(up,-.4).toArray(),supportPole:[1,-.4,.35]},'Right');
 poseMeleeArm(unit,{hand:free.lerp(support,unit.frame==='grendel'?T.MathUtils.smoothstep(attackBlend,.7,1):attackBlend).toArray(),palm:true,grendelGrip:unit.frame==='grendel',elbowPole:across.clone().negate().addScaledVector(up,-.4).toArray(),supportPole:[1,-.4,.35]},'Left');
 unit.g.updateMatrixWorld(true);
 const actual=unit.g.worldToLocal(hand.localToWorld(r.handGrips.Right.point.clone()));holder.position.copy(actual).sub(holder.userData.grip.clone().multiply(holder.scale).applyQuaternion(holder.quaternion));unit.g.updateMatrixWorld(true);
 r.axeCarrySupportAttached=attackBlend>=.9999;
}
function mountAxeWithCarry(unit,holder,context,mountAttack){
 const phase=context.resultIdle||context.deploymentCarry?null:context.meleePhase??(unit.melee?unit.melee.elapsed/unit.melee.duration:null);
 if(phase==null){mountRightAxeCarry(unit,holder);return}
 mountAttack();
 // Keep the actual head above the floor through low follow-throughs too.
 // Both grips rise together; do not stretch the arm or shorten the shaft.
 if(holder.userData.axeCarryBounds){const lowest=Math.min(...holder.userData.axeCarryBounds.map(v=>v.clone().multiply(holder.scale).applyQuaternion(holder.quaternion).add(holder.position).applyMatrix4(unit.g.matrixWorld).y-unit.g.position.y)),lift=Math.max(0,.18-lowest)/Math.max(.25,unit.g.matrixWorld.elements[5]);if(lift>0){holder.position.y+=lift;unit.g.updateMatrixWorld(true);for(const [side,key]of [['Right','grip'],['Left','supportGrip']])poseMeleeArm(unit,{hand:unit.g.worldToLocal(holder.localToWorld(holder.userData[key].clone())).toArray(),palm:true,grendelGrip:unit.frame==='grendel',supportPole:unit.frame==='lynx'?[1,-.8,-.4]:[1,-.3,.5]},side);unit.g.updateMatrixWorld(true);}}
 const blend=T.MathUtils.smoothstep(Math.min(phase,1-phase),0,.13);unit.g.userData.skinnedLegion.axeCarrySupportAttached=blend>=.9999&&(unit.frame!=='grendel'||unit.g.userData.skinnedLegion.grendelAxeSupportAttached);
 if(blend<1)mountRightAxeCarry(unit,holder,blend);
}
function mountHandheld(unit,holder,side,blade,context={}){
 const r=unit.g.userData.skinnedLegion,hand=r.skin.skeleton.getBoneByName(side+'Hand');
 if(blade&&holder.userData.sourceAsset==='photo-traced-long-axe'&&gripVariantFor(unit)==='long_axe'){mountAxeWithCarry(unit,holder,context,()=>unit.frame==='grendel'?mountGrendelTwoHandedMelee(unit,holder,context):mountTwoHandedMelee(unit,holder,context.meleePhase));return}
 if(blade&&gripVariantFor(unit)==='long_axe'&&unit.frame==='grendel'&&!context.skipGrendelTwoHanded){mountGrendelTwoHandedMelee(unit,holder,context);return}
 if(blade&&['long_axe','machete'].includes(gripVariantFor(unit))&&unit.frame!=='grendel'&&(unit.frame!=='juggernaut'||['photo-traced-long-axe','shared-haft-beam-spear'].includes(holder.userData.sourceAsset))){mountTwoHandedMelee(unit,holder,context.meleePhase,gripVariantFor(unit)==='long_axe'&&!!(context.resultIdle||context.deploymentCarry));return}
 if(blade&&((['ground_ace','space_heavy','juggernaut'].includes(unit.frame)&&!unit.melee?.combo)||(unit.frame==='carlo'&&!unit.melee?.combo?.dual)||(['long_axe','machete'].includes(gripVariantFor(unit))&&!['juggernaut','grendel'].includes(unit.frame)))){mountSpecialBlade(unit,holder,side);return}
 const rest=r.handGrips[side].rest,basis=blade&&r.grendelBladeBasis?r.grendelBladeBasis[side]:gripBasis[side==='Left'?(blade?'leftBlade':'leftFirearm'):(blade?'blade':'firearm')];
 // The fist stays within its joint limit. Shoulder and forearm carry the requested
 // grip orientation rather than folding the wrist independently of the cuff.
 unit.g.updateMatrixWorld(true);
 const fore=hand.parent,arm=r.skin.skeleton.getBoneByName(side+'Arm'),wrist=hand.getWorldPosition(new T.Vector3()),shoulder=arm.getWorldPosition(new T.Vector3()),joint=fore.getWorldPosition(new T.Vector3());
 if(blade&&unit.frame!=='grendel'){
  // Blade roll is free along its cutting axis. Match it to the elbow plane
  // before distributing the remaining bend, preserving reach and slash direction.
  const unitWorld=unit.g.getWorldQuaternion(new T.Quaternion()),weaponWorld=unitWorld.clone().multiply(holder.quaternion),axis=new T.Vector3(1,0,0).applyQuaternion(weaponWorld),desiredFore=weaponWorld.clone().multiply(basis).multiply(rest.clone().invert()),from=hand.position.clone().normalize().applyQuaternion(desiredFore),to=wrist.clone().sub(joint).normalize();
  from.addScaledVector(axis,-from.dot(axis));to.addScaledVector(axis,-to.dot(axis));
  if(from.lengthSq()>.0001&&to.lengthSq()>.0001){from.normalize();to.normalize();const roll=Math.atan2(axis.dot(from.clone().cross(to)),from.dot(to));weaponWorld.premultiply(new T.Quaternion().setFromAxisAngle(axis,roll));holder.quaternion.copy(unitWorld.invert().multiply(weaponWorld));}
 }
 if(blade){
  const desired=unit.g.getWorldQuaternion(new T.Quaternion()).multiply(holder.quaternion);
  if(unit.frame==='grendel'&&unit.melee&&r.grendelRecovery>0){const long=holder.userData.gameLength>4,sign=side==='Left'?-1:1,direction=new T.Vector3(sign*(long?.66:.24),long?-.68:-.97,long?-.30:-.05).normalize().applyQuaternion(unit.g.getWorldQuaternion(new T.Quaternion())),carry=new T.Quaternion().setFromUnitVectors(new T.Vector3(-1,0,0),direction);desired.slerp(carry,r.grendelRecovery)}
  // 2026-12-20 (melee overhaul, Dora approved): a one-handed saber cut lets the wrist bend so the blade follows the authored
  // cut direction down through the target instead of staying upright with the forearm. A pile bunker likewise turns its stake
  // to point at the target on the drive (it was held upright in the fist while the arm punched). Other weapons keep the rigid grip.
  const grendel=unit.frame==='grendel'&&unit.melee,saberWrist=!grendel&&unit.melee&&unit.melee.wi===5&&!unit.dualWield?.6:!grendel&&unit.melee?.combo?.variant==='pile_bunker'?1.1:0,fit=fitMechanicalGrip(T,{fore,hand,rest,basis,weaponWorld:desired,maxWrist:saberWrist,maxForearmTwist:saberWrist,axisOnly:!!grendel});
  holder.quaternion.copy(unit.g.getWorldQuaternion(new T.Quaternion()).invert().multiply(fit.actualWorld));
  const palm=hand.localToWorld(r.handGrips[side].point.clone());holder.position.copy(unit.g.worldToLocal(palm)).sub(holder.userData.grip.clone().multiply(holder.scale).applyQuaternion(holder.quaternion));
  (r.gripFit||={})[side]={wristAngle:fit.wristAngle,forearmTwistAngle:fit.forearmTwistAngle,orientationError:fit.orientationError};
  return;
 }
 // Solve the arm with the hand fixed in its bind frame.
 const wristPose=rest,foreWorld=unit.g.getWorldQuaternion(new T.Quaternion()).multiply(holder.quaternion).multiply(basis).multiply(rest.clone().invert());
 const lower=hand.position.clone().multiply(fore.getWorldScale(new T.Vector3())).applyQuaternion(foreWorld),desiredElbow=wrist.clone().sub(lower);
 const direction=desiredElbow.sub(shoulder).normalize(),current=joint.clone().sub(shoulder).normalize(),armWorld=arm.getWorldQuaternion(new T.Quaternion()).premultiply(new T.Quaternion().setFromUnitVectors(current,direction));
 arm.quaternion.copy(arm.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(armWorld));unit.g.updateMatrixWorld(true);
 fore.quaternion.copy(fore.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(foreWorld));hand.quaternion.copy(wristPose);unit.g.updateMatrixWorld(true);
 const palm=hand.localToWorld(r.handGrips[side].point.clone());holder.position.copy(unit.g.worldToLocal(palm)).sub(holder.userData.grip.clone().multiply(holder.scale).applyQuaternion(holder.quaternion));
}

// Keep the two-bone elbow solve intact. A blade may roll in the forearm; its
// requested direction must not fold the elbow again to force a fixed weapon pose.
function mountSpecialBlade(unit,holder,side){
 const r=unit.g.userData.skinnedLegion,hand=r.skin.skeleton.getBoneByName(side+'Hand'),fore=hand.parent,rest=r.handGrips[side].rest,basis=r.grendelBladeBasis?.[side]||gripBasis[side==='Left'?'leftBlade':'blade'];
 unit.g.updateMatrixWorld(true);
 const unitWorld=unit.g.getWorldQuaternion(new T.Quaternion()),current=fore.getWorldQuaternion(new T.Quaternion()),axis=hand.position.clone().normalize(),worldAxis=axis.clone().applyQuaternion(current);
 // Match the cutting direction around the forearm axis. Quaternion swing/twist
 // decomposition is singular at a 180 degree swing; projected blade directions
 // leave that unrelated swing out of the pronation angle.
 const actual=current.clone().multiply(rest).multiply(basis.clone().invert()),from=new T.Vector3(-1,0,0).applyQuaternion(actual),to=new T.Vector3(-1,0,0).applyQuaternion(unitWorld.clone().multiply(holder.quaternion));
 from.addScaledVector(worldAxis,-from.dot(worldAxis));to.addScaledVector(worldAxis,-to.dot(worldAxis));
 if(r.bladeRollOwner!==unit.melee){r.bladeRollOwner=unit.melee;r.bladeRollRaw={};r.bladeRoll||={}}
 const previous=r.bladeRollRaw?.[side]??0;let angle=previous;
 const turn=from.lengthSq()>1e-6?worldAxis.dot(from.clone().normalize().cross(to)):0;
 if(from.lengthSq()>1e-6&&to.lengthSq()>1e-6){from.normalize();to.normalize();angle=Math.atan2(worldAxis.dot(from.clone().cross(to)),from.dot(to));while(angle-previous>Math.PI)angle-=Math.PI*2;while(angle-previous<-Math.PI)angle+=Math.PI*2;}
 // Keep the measured request unwrapped and separate from the bounded joint
 // response; a clipped angle cannot identify its continuous branch.
 (r.bladeRollRaw||={})[side]=angle;
 // The Meshy slash crosses the forearm axis, where axial roll is undefined.
 // A signed-cross response loses authority there; actuator speed also stays bounded.
 // The native heavy cuff requires its full bounded roll to reach the slash.
 const wantedRoll=(unit.frame==='space_heavy'||['long_axe','machete'].includes(gripVariantFor(unit)))?T.MathUtils.clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-1.35,1.35):T.MathUtils.clamp(turn,-1,1)*1.35;
 const previousRoll=r.bladeRoll?.[side]||0,rollStep=9*Math.min(.05,r.equipmentPoseDt||1/60);(r.bladeRoll||={})[side]=previousRoll+T.MathUtils.clamp(wantedRoll-previousRoll,-rollStep,rollStep);
 fore.quaternion.multiply(new T.Quaternion().setFromAxisAngle(axis,r.bladeRoll[side]));hand.quaternion.copy(rest);unit.g.updateMatrixWorld(true);
 actual.copy(hand.getWorldQuaternion(new T.Quaternion())).multiply(basis.clone().invert());holder.quaternion.copy(unitWorld.invert().multiply(actual));
 const palm=hand.localToWorld(r.handGrips[side].point.clone());holder.position.copy(unit.g.worldToLocal(palm)).sub(holder.userData.grip.clone().multiply(holder.scale).applyQuaternion(holder.quaternion));
}

function aimRangedWeapon(unit,holder,side,target,shoulder){
 for(let i=0;i<2;i++){
  holder.updateWorldMatrix(true,false);const muzzle=holder.localToWorld(holder.userData.tip.clone()),direction=unit.g.worldToLocal(target.clone()).sub(unit.g.worldToLocal(muzzle)).normalize();
  if(direction.lengthSq()<.5)return;
  const x=direction.negate(),y=new T.Vector3(0,1,0).addScaledVector(x,-x.y);
  if(y.lengthSq()<.0001)y.set(0,0,1).addScaledVector(x,-x.z);y.normalize();const z=new T.Vector3().crossVectors(x,y).normalize();
  holder.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
  if(!shoulder)mountHandheld(unit,holder,side,false);
 }
}

const internalMissileFrames=new Set(['ground_ace','space_heavy','juggernaut']);
function prepareInternalMissiles(unit,r){
 if(!internalMissileFrames.has(unit.frame))return;
 unit.g.updateMatrixWorld(true);const bone=r.skin.skeleton.getBoneByName('Spine02'),at=n=>unit.g.worldToLocal(r.skin.skeleton.getBoneByName(n).getWorldPosition(new T.Vector3())),left=at('LeftArm'),right=at('RightArm'),center=left.clone().add(right).multiplyScalar(.5),chest=at('Spine02'),half=Math.max(.7,Math.abs(right.x-left.x)*.5),inverse=bone.getWorldQuaternion(new T.Quaternion()).invert(),body=unit.g.getWorldQuaternion(new T.Quaternion());
 const ports=[];for(const row of [0,1])for(const sign of [-1,1]){const position=new T.Vector3(center.x+sign*half*.55,center.y+.35,chest.z+Math.max(.9,half*.95)+row*.22),direction=new T.Vector3(sign*.18,.98,.1).normalize();ports.push({point:bone.worldToLocal(unit.g.localToWorld(position)),direction:direction.applyQuaternion(body).applyQuaternion(inverse)})}
 r.internalMissiles={bone,ports,next:{6:0,7:0}};
}
function internalMissilePort(unit,index,advance=false){const r=unit.g.userData.skinnedLegion,p=r?.internalMissiles;if(!p||![6,7].includes(index))return null;unit.g.updateMatrixWorld(true);const n=p.next[index]||0,port=p.ports[n%p.ports.length];if(advance)p.next[index]=(n+1)%p.ports.length;return{origin:p.bone.localToWorld(port.point.clone()),direction:port.direction.clone().applyQuaternion(p.bone.getWorldQuaternion(new T.Quaternion())).normalize(),internal:true}}
export function missileLaunchPose(unit,index,advance=false){return internalMissilePort(unit,index,advance)||(()=>{const origin=weaponMuzzle(unit,index,'right',advance);return origin?{origin,direction:null,internal:false}:null})()}
export function internalMissileState(unit){const r=unit.g.userData.skinnedLegion,p=r?.internalMissiles;if(!p)return null;unit.g.updateMatrixWorld(true);return{ports:p.ports.map(port=>unit.g.worldToLocal(p.bone.localToWorld(port.point.clone())).toArray()),externalVisible:[r.equipment?.missile_pod,r.equipment?.missile_launcher,...Object.values(r.missilePairs||{}).filter(h=>h.name?.includes('missile'))].some(h=>h?.visible)}}
export function weaponMuzzle(unit,index,hand='right',advance=false){
 const internal=internalMissilePort(unit,index,advance);if(internal)return internal.origin;
 const r=unit.g.userData.skinnedLegion;if(index===2&&r?.integralRifle){r.integralRifle.hand.updateWorldMatrix(true,false);return r.integralRifle.hand.localToWorld(new T.Vector3(...r.integralRifle.muzzle_hand))}if(index===2&&unit.frame==='juggernaut'&&r?.skin?.skeleton){const palm=r.skin.skeleton.getBoneByName('RightHand');unit.g.updateMatrixWorld(true);return palm.localToWorld(new T.Vector3(0,.02,-.22))}if(advance&&index===3&&r)r.cannonHold=3;const holder=hand==='offhand'?r?.offhandWeapon:r?.equipment?.[weaponNames[index]];if(!holder?.visible)return null;
 holder.updateWorldMatrix(true,false);const ports=holder.userData.muzzlePorts;
 if(advance&&(index===6||index===7))for(const h of [holder,r.equipment.missile_pod,r.equipment.missile_launcher,...Object.values(r.missilePairs||{})])if(h)h.userData.lidTimer=1.25;
 if(ports?.length){const n=holder.userData.launchIndex||0,pair=r.missilePairs?.[weaponNames[index]],mount=n%2&&pair?.visible?pair:holder;mount.updateWorldMatrix(true,false);const tip=ports[Math.floor(n/2)%ports.length];if(advance)holder.userData.launchIndex=(n+1)%(ports.length*2);return mount.localToWorld(tip.clone())}
 const pair=r.missilePairs?.[weaponNames[index]],mount=pair?.visible&&(holder.userData.launchIndex||0)%2?pair:holder;if(advance&&pair)holder.userData.launchIndex=((holder.userData.launchIndex||0)+1)%2;mount.updateWorldMatrix(true,false);return mount.localToWorld(holder.userData.tip.clone());
}
// Weathering for the Ironback (2026-12-01 user: "weather it"): a salvaged machine, so mud rising from the feet, rust
// patches, rain streaks running down and chipped paint showing bare metal. Drawn in the material from the model-space
// position (it moves with the machine), normalised by the geometry's height so it works at any model scale. No textures.
function weatherMaterial(material,geometry){if(!material||material.userData.weathered)return;material.userData.weathered=true;
 geometry.computeBoundingBox();const b=geometry.boundingBox,h=Math.max(1e-6,b.max.y-b.min.y),u={uWeatherMinY:{value:b.min.y},uWeatherInvH:{value:1/h}};
 material.customProgramCacheKey=()=>'weathered-v5';
 material.onBeforeCompile=shader=>{Object.assign(shader.uniforms,u);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWeatherPos;').replace('#include <skinning_vertex>','#include <skinning_vertex>\nvWeatherPos=transformed;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vWeatherPos;uniform float uWeatherMinY;uniform float uWeatherInvH;
float wHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float wNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(wHash(i),wHash(i+vec3(1,0,0)),f.x),mix(wHash(i+vec3(0,1,0)),wHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(wHash(i+vec3(0,0,1)),wHash(i+vec3(1,0,1)),f.x),mix(wHash(i+vec3(0,1,1)),wHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float wFbm(vec3 p){float a=.5,s=0.;for(int k=0;k<4;k++){s+=a*wNoise(p);p*=2.03;a*=.5;}return s;}`)
  .replace('#include <map_fragment>',`#include <map_fragment>
{vec3 p=vWeatherPos*uWeatherInvH;float hgt=clamp((vWeatherPos.y-uWeatherMinY)*uWeatherInvH,0.,1.);
 diffuseColor.rgb*=mix(.72,1.02,wFbm(p*3.+1.7)); /* low-contrast grime over everything */
 float mud=1.-smoothstep(.0,.3,hgt+.08*wFbm(p*5.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.28,.21),mud*mud*.7);
 float rs=wFbm(vec3(p.x*7.,p.y*.7,p.z*7.)+5.3);float runs=smoothstep(.6,.74,rs)*(.55+.45*(1.-hgt));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.19,.11),runs*.58); /* rust running down */
 float spot=smoothstep(.7,.78,wFbm(p*5.+3.1))*(1.-hgt*.6);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.2,.1),spot*.62);
 float chip=smoothstep(.84,.87,wFbm(p*7.+7.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.49,.46),chip*.45);}`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+.25,0.,1.);');
 };material.needsUpdate=true}
// Ironback (frame 'reclaimed') add-on armour, 2026-11-30: a GLB whose top-level nodes are named attach_<Bone> and authored in
// unit space (metres, +Y up, front -Z) with each node's origin at that bone (spec on the board, made by ChatGPT). Each node is
// parented to its bone with the offset taken in the rig's neutral pose, so the parts follow the skeleton. No file -> no-op.
// Off until the GLB is delivered (a missing file would log a 404 on every boot). Verified with a test GLB on 2026-11-30: four
// parts attached to Spine / Head / both arms, the back plate on the back.
const IRONBACK_ARMOR_READY=true;let ironbackLoad=null;
function ironbackArmorAsset(){if(!IRONBACK_ARMOR_READY)return Promise.resolve(null);if(!ironbackLoad)ironbackLoad=stallLoad(new GLTFLoader(),'./assets/models/ironback-armor.glb').then(g=>g.scene).catch(()=>null);return ironbackLoad}
function attachIronbackArmor(unit,r){ironbackArmorAsset().then(src=>{if(!src||r.ironbackArmor||!r.skin?.skeleton)return;
 const bones=r.skin.skeleton.bones,saved=bones.map(b=>[b.position.clone(),b.quaternion.clone()]);
 if(r.neutralPose)r.neutralPose.forEach((n,i)=>{if(bones[i]){bones[i].position.copy(n.position);bones[i].quaternion.copy(n.quaternion)}});
 unit.g.updateMatrixWorld(true);const unitInv=unit.g.matrixWorld.clone().invert(),parts=[];
 src.updateMatrixWorld(true);const nodes=[];src.traverse(o=>{if(/^attach_/.test(o.name)&&!nodes.some(n=>{let p=o.parent;while(p){if(p===n)return true;p=p.parent}return false}))nodes.push(o)}); // exporters may wrap the nodes in a root
 for(const node of nodes){const m=/^attach_([A-Za-z0-9]+)/.exec(node.name),bone=m&&r.skin.skeleton.getBoneByName(m[1]);if(!bone)continue;
  const part=node.clone(true),boneInUnit=unitInv.clone().multiply(bone.matrixWorld),local=boneInUnit.invert().multiply(node.matrixWorld);
  local.decompose(part.position,part.quaternion,part.scale);part.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.material=o.material.clone();weatherMaterial(o.material,o.geometry)}});bone.add(part);parts.push(part)}
 bones.forEach((b,i)=>{b.position.copy(saved[i][0]);b.quaternion.copy(saved[i][1])});unit.g.updateMatrixWorld(true);r.ironbackArmor=parts})}
export function ironbackArmorParts(unit){return unit?.g?.userData?.skinnedLegion?.ironbackArmor||null}
export function meleeBlade(unit,index,hand='right'){
 const r=unit.g.userData.skinnedLegion,holder=hand==='offhand'?r?.offhandWeapon:r?.equipment?.[weaponNames[index]];if(!holder?.visible)return null;
 holder.updateWorldMatrix(true,false);return {hilt:holder.localToWorld((holder.userData.contactBase||holder.userData.grip).clone()),tip:holder.localToWorld(holder.userData.tip.clone()),...(holder.userData.contactSegments?{segments:holder.userData.contactSegments.map(([a,b])=>({hilt:holder.localToWorld(a.clone()),tip:holder.localToWorld(b.clone())}))}:{})};
}
// Broad phase runs in the game; only an active nearby blade skins this collider.
function queryMeleeArmor(unit,blades,minimum,previous,path){
 const r=unit?.g.userData.skinnedLegion;if(!r)return null;
 r.meleeArmor||=window.MeleeContact.create(T,r.skin);
 const query=collider=>path?collider.intersectPath(blades,minimum):collider.intersectSweep(previous,blades,minimum);
 let best=query(r.meleeArmor);if(best)best.part=['torso','head','left','right'][best.materialIndex]||'torso';
 // A replacement head is real geometry mounted on Head; its hidden old skin
 // group must not make a blade pass through the visible replacement.
 if(r.roleHead&&unit.parts.head.hp>0){
  if(!r.meleeHeadContacts){r.meleeHeadContacts=[];r.roleHead.traverse(mesh=>{if(mesh.isMesh&&mesh.geometry)r.meleeHeadContacts.push(window.MeleeContact.create(T,mesh,undefined,mesh.geometry))})}
  const order=hit=>path?hit.sampleIndex:hit.fraction??1;
  const origin=hit=>path?blades[hit.sampleIndex].hilt:previous?previous.hilt.clone().lerp(blades.hilt,hit.fraction??1):blades.hilt;
  for(const collider of r.meleeHeadContacts){const hit=query(collider);if(!hit)continue;hit.part='head';if(!best||order(hit)<order(best)||order(hit)===order(best)&&hit.entry.distanceToSquared(origin(hit))<best.entry.distanceToSquared(origin(best)))best=hit}
 }
 return best;
}
export function meleeArmorContact(unit,blade,minimum=.28,previous=null){return queryMeleeArmor(unit,blade,minimum,previous,false)}
export function meleeArmorPath(unit,blades,minimum=.28){return queryMeleeArmor(unit,blades,minimum,null,true)}

export function setEquipmentWeapon(unit,index,options={}){const r=unit?.g.userData.skinnedLegion;if(!r?.equipment)return;let current=r.selectedWeapon??unit.g.userData.selectedWeapon??index;if(r.weaponSwap){const phase=r.weaponSwap.elapsed/r.weaponSwap.duration;current=phase>=.54?r.weaponSwap.to:r.weaponSwap.from}if(options.animate&&current!==index)r.weaponSwap={from:current,to:index,elapsed:0,duration:.52};else r.weaponSwap=null;if(options.firing||current!==index){r.gunCarryBlend=0;r.gunCarryJointPose=null;r.gunShotPose=!!options.firing}r.selectedWeapon=index;unit.g.userData.selectedWeapon=index;if(options.firing&&r.gunPoseInput){const p=r.gunPoseInput;updateLegionRig(unit,p.moving,p.hover,p.air,0,{...p.context,weapon:index,rangedAim:true,sniperScope:p.context.sniperScope||unit.frame==='lynx'&&index===2});return}unit.g.updateMatrixWorld(true);updateEquipment(unit,{weapon:index,aim:r.aimPoint})}
export function weaponSwapState(unit){const swap=unit?.g.userData.skinnedLegion?.weaponSwap;if(!swap)return{active:false,phase:1,displayed:unit?.g.userData.selectedWeapon??0,pose:0};const phase=swap.elapsed/swap.duration;return{active:true,from:swap.from,to:swap.to,phase,displayed:phase<.46?swap.from:phase>.54?swap.to:-1,pose:Math.sin(Math.PI*phase)}}

// Key poses are absolute offsets from the imported animation, never integrated frame to frame.
function longAxeCarryPose(unit){return unit.frame==='grendel'?window.MeleeMotion.sample(window.MeleeMotion.profile('grendel',4,variantFor(unit)),0):window.MeleeMotion.travel(unit.frame,4,{variant:'long_axe'}).Right;}
export function meleePose(t,unit={},weapon=4){
 if(t==null&&unit.g?.userData.skinnedLegion?.travelPose)return unit.g.userData.skinnedLegion.travelPose.Right;
 if(t==null&&!unit.melee&&weapon===4&&variantFor(unit)==='long_axe'&&unit.frame!=='grendel')return longAxeCarryPose(unit);
 const profile=unit.melee?.combo||unit.g?.userData.skinnedLegion?.poseMeleeProfile||window.MeleeMotion.profile(window.MeleeMotion.motionIdentity(unit),weapon,variantFor(unit));
 let pose=window.MeleeMotion.sample(profile,t==null?0:t);
 // The carry is not the attack's first wind-up. Meet it at both boundaries so
 // starting/releasing a swing cannot teleport the hands or flip the pole.
 if(t!=null&&weapon===4&&variantFor(unit)==='long_axe'){
  const carry=longAxeCarryPose(unit),k=T.MathUtils.smoothstep(t,0,.08)*(1-T.MathUtils.smoothstep(t,.92,1)),blend=(a,b)=>T.MathUtils.lerp(a||0,b||0,k);
  pose={...pose,hand:new T.Vector3(...carry.hand).lerp(new T.Vector3(...pose.hand),k).toArray(),direction:new T.Vector3(...carry.direction).lerp(new T.Vector3(...pose.direction),k).normalize().toArray(),twist:blend(carry.twist,pose.twist),lean:blend(carry.lean,pose.lean),plant:blend(carry.plant,pose.plant),bodyDrop:blend(carry.bodyDrop,pose.bodyDrop),carryElbowBlend:unit.frame==='grendel'?0:1-k};
  if(pose.stance)pose.stance=Object.fromEntries(Object.entries(pose.stance).map(([key,value])=>[key,Array.isArray(value)?value.map((v,i)=>blend(carry.stance?.[key]?.[i],v)):blend(carry.stance?.[key],value)]));
 }
 const pitch=unit.melee?.spacePitch||unit.melee?.groundPitch||0,aimed=pitch?window.MeleeMotion.spaceAim(pose,pitch):pose;return grendelWaistPose(unit,aimed,t??0);
}
function idleMeleeGuard(unit,weapon){const p=window.MeleeMotion.profile(window.MeleeMotion.motionIdentity(unit),weapon,variantFor(unit),true);return window.MeleeMotion.mirrorPose(window.MeleeMotion.pairedGuard(p,0));}
function grendelWaistPose(unit,pose,phase){
 if(unit.frame!=='grendel'||!unit.melee)return pose;const yaw=window.MeleeMotion.waistYaw(unit.melee.combo,phase);if(!yaw)return pose;
 const spine=unit.g.userData.skinnedLegion?.skin.skeleton.getBoneByName('Spine');if(!spine)return pose;unit.g.updateMatrixWorld(true);const pivot=unit.g.worldToLocal(spine.getWorldPosition(new T.Vector3())),axis=new T.Vector3(0,1,0),hand=new T.Vector3(...pose.hand).sub(pivot).applyAxisAngle(axis,yaw).add(pivot),direction=new T.Vector3(...pose.direction).applyAxisAngle(axis,yaw);
 return {...pose,hand:hand.toArray(),direction:direction.toArray()};
}
function pairedMeleeArmPose(unit,phase,side){const pose=window.MeleeMotion.pairedArmPose(unit.melee.combo,phase,side),pitch=unit.melee?.spacePitch||unit.melee?.groundPitch||0,aimed=pitch?window.MeleeMotion.spaceAim(pose,pitch):pose;return grendelWaistPose(unit,aimed,phase);}
// Two-bone arm solve in world space accommodates each imported skeleton's proportions.
// Each call starts from cleanPose, so holding boost or replaying attacks cannot accumulate rotations.
function poseMeleeArm(unit,pose,side='Right'){
 const r=unit.g.userData.skinnedLegion,bone=n=>r.skin.skeleton.getBoneByName(n),arm=bone(side+'Arm'),elbow=bone(side+'ForeArm'),hand=bone(side+'Hand');unit.g.updateMatrixWorld(true);
 const before=unit.g.worldToLocal(arm.getWorldPosition(new T.Vector3())),sign=Math.sign(before.x)||(side==='Left'?-1:1),cross=sign*(before.x-pose.hand[0]);
 const grendelGrip=unit.frame==='grendel'&&pose.grendelGrip===true,grendelProtraction=grendelGrip&&gripVariantFor(unit)==='long_axe'&&unit.meleeSkin!=='beam_spear'?1:.82;
 protractMechanicalShoulder(T,unit,r,side,pose.palm?(grendelGrip?grendelProtraction:.5):pose.armExtension?T.MathUtils.clamp(cross/1.5,0,1)*.5*pose.armExtension:0,grendelGrip?grendelProtraction:.55);
 const shoulder=arm.getWorldPosition(new T.Vector3()),joint=elbow.getWorldPosition(new T.Vector3()),palm=pose.palm?hand.localToWorld(r.handGrips[side].point.clone()):hand.getWorldPosition(new T.Vector3()),upper=shoulder.distanceTo(joint),lower=joint.distanceTo(palm);
 const special=['ground_ace','space_heavy'].includes(unit.frame),variant=gripVariantFor(unit),stable=special||['long_axe','machete'].includes(variant),handTarget=new T.Vector3(...pose.hand);
 if(r.airPose&&pose.airElbowPole)pose={...pose,elbowPole:pose.airElbowPole,armLane:pose.airArmLane??pose.armLane};
 if(!pose.elbowPole){const localShoulder=unit.g.worldToLocal(shoulder.clone()),sign=Math.sign(localShoulder.x)||(side==='Left'?-1:1);pose={...pose,elbowPole:[sign,-.25,-.15]};}
 // Keep guards on a forward bend plane. A lateral pole becomes parallel
 // to a close high wrist and flips the elbow behind the shoulder on recovery.
 if(pose.guardPose||pose.guardBlend>0){const s=unit.g.worldToLocal(shoulder.clone()),sign=side==='Left'?-1:1,b=pose.guardPose?1:pose.guardBlend;handTarget.z=T.MathUtils.lerp(handTarget.z,Math.min(handTarget.z,s.z-.9),b);pose={...pose,elbowPole:new T.Vector3(...pose.elbowPole).lerp(new T.Vector3(sign,-.35,0),b).toArray()};}
 // The standard frame's right-hand knife combo used to sweep the wrist across
 // the centre line. Preserve the planted weapon-side lane so the forearm stays
 // outside the chest through the cut and follow-through.
 if(unit.frame==='standard'&&pose.style==='knife'){
  const shoulderLocal=unit.g.worldToLocal(shoulder.clone()),weaponSide=Math.sign(shoulderLocal.x)||1;
  const crossing=unit.melee?.combo?.dual&&pose.strike===2;handTarget.x=weaponSide*(crossing?Math.max(1.1,Math.abs(handTarget.x)):Math.max(Math.abs(handTarget.x),Math.abs(shoulderLocal.x)+.30));if(crossing){handTarget.z=Math.min(-2.5,handTarget.z);if(!pose.footwork)handTarget.y+=.7*pose.plant;}pose={...pose,elbowPole:[weaponSide,-.25,0]};
 }
 // A cut crosses the target with its blade, not with the wrist through the
 // opposite shoulder. Keep the imported short upper arms on their own side;
 // authored height, depth, timing and body turn remain machine-specific.
 if(unit.frame!=='grendel'&&!pose.palm&&(!['long_axe','machete'].includes(variant)||unit.frame==='juggernaut')){
  const s=unit.g.worldToLocal(shoulder.clone()),sign=side==='Left'?-1:1;
  handTarget.x=T.MathUtils.lerp(handTarget.x,sign*Math.max(Math.abs(s.x)+(variant==='pile_bunker'?(pose.armLane??.6):.30),sign*handTarget.x),1-(pose.armExtension||0));
  if(pose.footwork)handTarget.z=Math.min(handTarget.z,s.z-.3);
 }
 // Wide chest shells need a deeper front arc when the straight arm crosses.
 // Preserve the opposite-side finish instead of sending the humerus through armor.
 if(pose.armExtension){const depth={bastion:1,ace:.9,legion:1}[window.MeleeMotion.motionIdentity(unit)]||0;if(depth){const s=unit.g.worldToLocal(shoulder.clone()),sign=Math.sign(s.x)||(side==='Left'?-1:1),inward=sign*(s.x-handTarget.x);if(inward>0)handTarget.z=T.MathUtils.lerp(handTarget.z,Math.min(handTarget.z,s.z-inward*depth-.6),pose.armExtension);}}
 if(r.airPose&&!pose.palm)handTarget.y+=pose.airGripLift||0;
 if(r.airPose&&pose.strike>0)handTarget.y-=(unit.melee?.combo?.airFollowDrop||0)*(pose.plant||0);
 const chest=bone('Spine01')||bone('Spine02'),hips=bone('Hips'),head=bone('Head');
 if(!pose.palm&&chest&&hips&&head){const center=unit.g.worldToLocal(chest.getWorldPosition(new T.Vector3())),pelvis=unit.g.worldToLocal(hips.getWorldPosition(new T.Vector3())),top=unit.g.worldToLocal(head.getWorldPosition(new T.Vector3())),s=unit.g.worldToLocal(shoulder.clone()),sign=Math.sign(s.x)||(side==='Left'?-1:1),half=Math.max(.65,Math.abs(s.x-center.x)*.85),front=center.z-Math.max(.9,upper*.8),inHeight=handTarget.y>pelvis.y-.2&&handTarget.y<top.y-.2;
  if(inHeight&&Math.abs(handTarget.x-center.x)<half)handTarget.z=Math.min(handTarget.z,front-.2);
  if(inHeight&&sign*(handTarget.x-center.x)<half*.35)handTarget.z=Math.min(handTarget.z,front-upper*.4);
 }

 // The shared human-sized slash crosses these imported shoulders. Keep its
 // forward reach outside the shoulder instead of normalizing a near-zero axis.
 if(special&&!pose.footwork)handTarget.z=Math.min(-3.2,handTarget.z);
 if(unit.frame==='carlo'&&unit.melee?.combo?.dual&&pose.strike===2&&!pose.footwork)handTarget.y+=1.2*pose.plant;
 if(unit.frame==='ground_ace'&&!pose.footwork)handTarget.y-=1;
 if(variant==='machete'&&!pose.palm)handTarget.z=Math.min(-2.2,handTarget.z);
 if(['long_axe','machete'].includes(variant)&&!['juggernaut','grendel'].includes(unit.frame)&&side==='Right'&&!pose.palm)handTarget.x-=1.3;
 if(pose.palm&&chest){
  const target=unit.g.localToWorld(handTarget.clone()),axis=target.clone().sub(shoulder),d=Math.max(.001,axis.length());axis.normalize();
  const along=(upper*upper-lower*lower+d*d)/(2*d),center=shoulder.clone().addScaledVector(axis,along),body=chest.getWorldPosition(new T.Vector3()),away=center.sub(body).applyQuaternion(unit.g.getWorldQuaternion(new T.Quaternion()).invert());
  away.y*=.5;away.z*=2;if(away.lengthSq()<1e-8)away.set(side==='Left'?-1:1,0,-1);pose={...pose,elbowPole:pose.supportPole?[Math.sign(unit.g.worldToLocal(shoulder.clone()).x)*pose.supportPole[0],pose.supportPole[1],pose.supportPole[2]]:away.toArray()};
  if(pose.carryElbowBlend>0){const sign=side==='Left'?-1:1,carry=new T.Vector3(sign*.7,-.8,-.35).applyAxisAngle(new T.Vector3(0,1,0),pose.carryElbowYaw||0).normalize(),working=new T.Vector3(...pose.elbowPole).normalize();pose={...pose,elbowPole:working.lerp(carry,pose.carryElbowBlend).normalize().toArray()};}
 }
 if(variant==='pile_bunker'&&!pose.palm&&!pose.elbowPole){const s=unit.g.worldToLocal(shoulder.clone()),axis=handTarget.clone().sub(s).normalize(),sign=Math.sign(s.x)||(side==='Left'?-1:1);pose={...pose,elbowPole:[sign*.35,axis.z,-axis.y]};}
 solveMechanicalArm(T,unit,r,{...pose,hand:handTarget.toArray()},side);
 // These two imported cuffs use a quarter-turn grip frame. This is axial
 // pronation only: it leaves the signed elbow and wrist endpoint unchanged.
 if(special&&!pose.palm&&!pose.footwork){const fore=bone(side+'ForeArm'),hand=bone(side+'Hand');fore.quaternion.multiply(new T.Quaternion().setFromAxisAngle(hand.position.clone().normalize(),Math.PI/2));unit.g.updateMatrixWorld(true)}
}

export function prepareMissileKitVisual(root,minY=.2){
 const tube=new T.MeshStandardMaterial({color:0x8a948f,metalness:.7,roughness:.38}),frame=new T.MeshStandardMaterial({color:0x354b54,metalness:.78,roughness:.36}),rail=new T.MeshStandardMaterial({color:0x566c73,metalness:.72,roughness:.34});let triangles=0;
 root.traverse(mesh=>{if(!mesh.isMesh||!mesh.geometry.index)return;const source=mesh.geometry,index=source.index,position=source.attributes.position,normal=source.attributes.normal,uv=source.attributes.uv,remap=new Map(),positions=[],normals=[],uvs=[],parts=[[],[],[]];
  const copyVertex=old=>{let next=remap.get(old);if(next!==undefined)return next;next=positions.length/3;remap.set(old,next);positions.push(position.getX(old),position.getY(old),position.getZ(old));if(normal)normals.push(normal.getX(old),normal.getY(old),normal.getZ(old));if(uv)uvs.push(uv.getX(old),uv.getY(old));return next};
  for(let i=0;i<index.count;i+=3){const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2),y=(position.getY(a)+position.getY(b)+position.getY(c))/3;if(y<minY)continue;const x=(position.getX(a)+position.getX(b)+position.getX(c))/3,material=x<-.56||x>.56?0:y>.36?2:1;parts[material].push(copyVertex(a),copyVertex(b),copyVertex(c));triangles++}
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));if(normals.length)geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));else geometry.computeVertexNormals();if(uvs.length)geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));const all=[],materials=[tube,frame,rail];for(let materialIndex=0;materialIndex<parts.length;materialIndex++){const start=all.length;if(parts[materialIndex].length){all.push(...parts[materialIndex]);geometry.addGroup(start,parts[materialIndex].length,materialIndex)}}geometry.setIndex(all);geometry.computeBoundingBox();geometry.computeBoundingSphere();mesh.geometry=geometry;mesh.material=materials;mesh.name='meshy-shoulder-missile-array';mesh.castShadow=true;mesh.receiveShadow=true;
 });root.userData.sourceAsset='meshy-missile-kit';root.userData.trimmedTriangles=triangles;root.userData.trimMinimumY=minY;return root;
}
export function prepareSaberVisual(root){
 root.updateMatrixWorld(true);root.userData.originalLength=new T.Box3().setFromObject(root).getSize(new T.Vector3()).x;
 // Continuous energy surface: flame alpha/GLB UVs broke the blade into dots.
 // Keep depth testing so a blade behind armor cannot shine through the pilot.
 const SABER_BLADE_LENGTH=2.8,SABER_ITEM_LENGTH=3.9,blade=new T.MeshBasicMaterial({visible:false,color:0xffd9f5,transparent:true,opacity:.94,blending:T.AdditiveBlending,depthTest:true,depthWrite:false,toneMapped:false,side:T.DoubleSide});
 const hilt=new T.MeshStandardMaterial({color:0x35454b,metalness:.82,roughness:.3});
 const guard=new T.MeshStandardMaterial({color:0xc49656,metalness:.78,roughness:.28});
 let splitCount=0,bladeMin=0;
 root.traverse(mesh=>{if(!mesh.isMesh)return;const geometry=mesh.geometry,index=geometry.index;if(!index)return;const position=geometry.attributes.position,bladeIndices=[],hiltIndices=[],guardIndices=[];
  for(let i=0;i<index.count;i+=3){const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2),x=(position.getX(a)+position.getX(b)+position.getX(c))/3;if(x<-.06){bladeIndices.push(a,b,c);bladeMin=Math.min(bladeMin,position.getX(a),position.getX(b),position.getX(c))}else if(x>.58)guardIndices.push(a,b,c);else hiltIndices.push(a,b,c)}
  const groups=[];for(const [indices,materialIndex] of [[bladeIndices,0],[hiltIndices,1],[guardIndices,2]])if(indices.length){const start=groups.reduce((sum,g)=>sum+g.count,0);groups.push({start,count:indices.length,materialIndex})}
  if(!bladeIndices.length||!hiltIndices.length){mesh.material=hilt;return}
  // Set the energy section length independently of the original grip and guard.
  const factor=Math.max(.1,SABER_BLADE_LENGTH*root.userData.originalLength/(SABER_ITEM_LENGTH*Math.max(.001,-.06-bladeMin)));
  for(let i=0;i<position.count;i++){const x=position.getX(i);if(x<-.06)position.setX(i,-.06+(x+.06)*factor)}position.needsUpdate=true;geometry.computeBoundingBox();geometry.computeBoundingSphere();geometry.computeVertexNormals();
  geometry.setIndex([...bladeIndices,...hiltIndices,...guardIndices]);geometry.clearGroups();for(const group of groups)geometry.addGroup(group.start,group.count,group.materialIndex);mesh.material=[blade,hilt,guard];mesh.name='meshy-beam-saber';splitCount++;
 });
 // The generated asset supplies the handle, while a small continuous tapered
 // energy mesh is shared by the game, events and the standalone viewer.
 const scale=SABER_ITEM_LENGTH/root.userData.originalLength,beamLength=SABER_BLADE_LENGTH/scale;
 for(const [radius,color,opacity] of [[.18,0xff4bce,.5],[.085,0xfff2fc,1]]){
  const r=radius/scale,geometry=new T.LatheGeometry([[0,0],[r*.8,0],[r,beamLength*.025],[r,beamLength*.9],[r*.7,beamLength*.975],[0,beamLength]].map(p=>new T.Vector2(...p)),8);
  const material=opacity===1?new T.MeshBasicMaterial({color,transparent:true,opacity:1,depthTest:true,depthWrite:false,toneMapped:false}):new T.ShaderMaterial({
   uniforms:{tint:{value:new T.Color(color)}},transparent:true,depthTest:true,depthWrite:false,toneMapped:false,
   vertexShader:'varying vec3 n;varying vec3 p;void main(){vec4 v=modelViewMatrix*vec4(position,1.0);n=normalize(normalMatrix*normal);p=v.xyz;gl_Position=projectionMatrix*v;}',
   fragmentShader:'uniform vec3 tint;varying vec3 n;varying vec3 p;void main(){float a=pow(abs(dot(normalize(n),normalize(-p))),1.5)*0.55;gl_FragColor=vec4(tint,a);}'
  });
  const mesh=new T.Mesh(geometry,material);mesh.name=opacity===1?'saber-energy-core':'saber-energy-shell';mesh.userData.energyBlade=true;mesh.userData.beamLength=beamLength;mesh.rotation.z=Math.PI/2;mesh.position.x=-.06;mesh.renderOrder=opacity===1?8:7;root.add(mesh);
 }
 root.userData.materialSplitMeshes=splitCount;return root;
}
function createSaber(){
 const root=new T.Group(),metal=new T.MeshStandardMaterial({color:0x384c56,metalness:.8,roughness:.3}),light=new T.MeshStandardMaterial({color:0xa5fff1,emissive:0x46ffe3,emissiveIntensity:2.6,roughness:.2});
 const piece=(radius,length,x,material)=>{const mesh=new T.Mesh(new T.CylinderGeometry(radius,radius,length,10),material);mesh.rotation.z=Math.PI/2;mesh.position.x=x;root.add(mesh)};
 piece(.12,.7,.95,metal);piece(.22,.12,.56,metal);piece(.09,2.8,-.9,light);piece(.035,2.78,-.9,new T.MeshBasicMaterial({color:0xf1fffc}));return root;
}
// The cockpit renders the equipped chassis itself. No replacement arms, duplicate
// weapon models, independent scale, or second skeleton can drift from the loadout.
export function cockpitEye(unit){
 const r=unit?.g.userData.skinnedLegion;if(!r)return null;
 const head=unit.g.worldToLocal(r.skin.skeleton.getBoneByName('Head').getWorldPosition(new T.Vector3()));
 // The lens sits at the chassis head, ahead of its shoulders. It must not move
 // behind shoulder armor merely to fit a poorly positioned weapon-ready pose.
 return new T.Vector3(0,head.y-.15,head.z-.06);
}
export function disposeCockpitWeapon(unit){endCockpitRender(unit);const r=unit?.g.userData.skinnedLegion;if(r)delete r.cockpit}
export function updateCockpitWeapon(unit,camera,index,context={}){
 const r=unit?.g.userData.skinnedLegion;if(!r)return;
 const view=r.cockpit||=( {enabled:false,visible:false,index:-1,maskNodes:[],maskCount:0,masked:false} );
 const name=weaponNames[index],source=r.equipment?.[name];
 view.enabled=!!(context.enabled&&!context.scope);view.index=index;view.camera=camera;
 view.visible=!!(view.enabled&&source&&canMount(unit,name)&&(index===3||index===6||index===7||unit.parts.right.hp>0));
}
export function beginCockpitRender(unit){
 const r=unit?.g.userData.skinnedLegion,view=r?.cockpit;if(!view?.enabled||view.masked)return false;
 // Hide the torso/head for this draw only. Arm geometry, textures, skeleton, damage
 // and held equipment remain the same objects used by TPS and the hangar.
 view.bodyVisible=r.skin.material[0].visible;view.headVisible=r.skin.material[1].visible;
 r.skin.material[0].visible=false;r.skin.material[1].visible=false;
 // The squad number decals ride on the torso bone, so they are hidden with the body (otherwise the pilot's own chest number floats in the view).
 for(const n of r.numbers||[]){n.userData.cockpitSaved=n.visible;n.visible=false}
 // The iron-back armor kit is bolted onto the skeleton, not part of the body materials: its chest plate and back plate would surround the lens, so the pieces on the torso and head hide with the body (the arm pieces stay with the arms).
 view.armorSaved=[];for(const part of r.ironbackArmor||[])if(/^attach_(Spine|Neck|Head|Hips)/.test(part.name)){view.armorSaved.push([part,part.visible]);part.visible=false}
 const equipment=Object.values(r.equipment||{}).concat(Object.values(r.missilePairs||{}));let count=0;
 for(const node of unit.g.children){if(node===r.carrier||node===r.offhandWeapon||equipment.includes(node))continue;
  const saved=view.maskNodes[count]||=( {} );saved.node=node;saved.visible=node.visible;node.visible=false;count++;
 }
 view.maskCount=count;view.masked=true;return true;
}
export function endCockpitRender(unit){
 const r=unit?.g.userData.skinnedLegion,view=r?.cockpit;if(!view?.masked)return;
 r.skin.material[0].visible=view.bodyVisible;r.skin.material[1].visible=view.headVisible;
 for(const n of r.numbers||[])n.visible=n.userData.cockpitSaved??true;
 for(const [part,was] of view.armorSaved||[])part.visible=was;view.armorSaved=[];
 for(let i=0;i<view.maskCount;i++){const saved=view.maskNodes[i];saved.node.visible=saved.visible}
 view.masked=false;
}
export function cockpitWeaponMuzzle(unit,index){
 const view=unit?.g.userData.skinnedLegion?.cockpit;
 return view?.visible&&view.index===index?weaponMuzzle(unit,index):null;
}
export function cockpitWeaponState(unit){
 const r=unit?.g.userData.skinnedLegion,view=r?.cockpit;if(!view)return null;
 const swap=weaponSwapState(unit),holders=Object.entries(r.equipment||{}).filter(([name,holder])=>name!=='shield'&&holder.visible),point=name=>r.skin.skeleton.getBoneByName(name).getWorldPosition(new T.Vector3()).toArray();
 return {visible:view.visible,weapon:view.index,muzzle:cockpitWeaponMuzzle(unit,view.index)?.toArray()||null,transition:swap.active,transitionPhase:swap.phase,visibleModels:view.enabled?holders.length:0,models:holders.map(([,holder])=>holder.position.toArray()),arms:{source:'equipped-rig',frame:r.frame,mesh:r.skin.uuid,geometry:r.skin.geometry.uuid,visible:!!(view.enabled&&(r.parts.left.visible||r.parts.right.visible)),left:!!(view.enabled&&r.parts.left.visible),right:!!(view.enabled&&r.parts.right.visible),rightHand:point('RightHand'),leftHand:point('LeftHand')}};
}

// The old black heavy rig (black-tri-star-heavy-rig.glb, load/attach/update ~370 lines) was retired
// 2026-12-18 (user: not adopted, archive it). The stage-12 squad is B14-only (aktau-runtime.js);
// the Grimoire's borrowed combat clips live on in assets/models/grimoire-borrowed-clips.gltf.
export function disposeLegionRig(unit){
 const r=unit?.g.userData.skinnedLegion;if(!r)return;disposeCockpitWeapon(unit);r.mixer.stopAllAction();r.mixer.uncacheRoot(r.visual);
 for(const n of [...(r.numbers||[]),...(r.jointRings||[])]){n.geometry.dispose();n.removeFromParent()}
 if(r.thrusters){r.thrusters.geometry.dispose();r.thrusters.material.dispose();r.thrusters.dispose();r.thrusters.removeFromParent()}
 if(r.optic)r.optic.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
 if(r.roleHead){r.roleHead.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose()});r.roleHead.removeFromParent()}
 r.skin.geometry.dispose();for(const m of Array.isArray(r.skin.material)?r.skin.material:[r.skin.material])m.dispose();r.skin.skeleton.dispose();
 for(const holder of [...Object.values(r.equipment||{}),...Object.values(r.missilePairs||{})])holder.removeFromParent();r.offhandWeapon?.removeFromParent();
 if(r.weapon){r.weapon.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose()});r.weapon.removeFromParent()}
 if(r.armor){r.armor.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});r.armor.removeFromParent()}
 if(r.recoveryMark){const materials=new Set();r.recoveryMark.traverse(o=>{if(o.isMesh){o.geometry.dispose();materials.add(o.material)}});materials.forEach(m=>m.dispose());r.recoveryMark.removeFromParent()}
 r.carrier.removeFromParent();delete unit.g.userData.skinnedLegion;
}

function createPileBunker(){
 const g=new T.Group(),metal=new T.MeshStandardMaterial({color:0x66706c,metalness:.75,roughness:.48}),dark=new T.MeshStandardMaterial({color:0x27302c,metalness:.65,roughness:.6}),brass=new T.MeshStandardMaterial({color:0x9b7846,metalness:.8,roughness:.4});
 const cylinder=(x,y,z,r,length,mat)=>{const m=new T.Mesh(new T.CylinderGeometry(r,r,length,12),mat);m.rotation.z=Math.PI/2;m.position.set(x,y,z);g.add(m);return m};
 cylinder(0,0,0,.34,1.7,dark);cylinder(.5,0,0,.42,.28,brass);cylinder(-.7,0,0,.43,.2,metal);cylinder(.8,0,0,.37,.16,metal);
 for(const z of [-.35,.35]){cylinder(0,.2,z,.065,1.8,metal);cylinder(.2,-.2,z,.08,1.4,brass)}
 cylinder(-1.12,0,0,.16,.7,metal);const tip=new T.Mesh(new T.ConeGeometry(.16,.45,12),metal);tip.rotation.z=Math.PI/2;tip.position.x=-1.69;g.add(tip);
 const grip=new T.Mesh(new T.CylinderGeometry(.09,.11,.55,8),dark);grip.position.set(.5,-.48,0);g.add(grip);return g;
}

function addMoleOptic(unit,r){
 // Meshy weights the helmet crown to Head and the visor to neck; a Head-only bounds center lands above the eye socket.
 unit.g.updateMatrixWorld(true);const head=r.skin.skeleton.getBoneByName('Head'),anchor=unit.g.worldToLocal(head.getWorldPosition(new T.Vector3())),optic=new T.Group();optic.position.copy(anchor).add(new T.Vector3(0,.03,-.9));
 const rim=new T.Mesh(new T.SphereGeometry(.2,12,8),new T.MeshStandardMaterial({color:0x242725,metalness:.8,roughness:.4})),lens=new T.Mesh(new T.SphereGeometry(.145,12,8),new T.MeshBasicMaterial({color:0xff3724}));lens.position.z=-.12;optic.add(rim,lens);unit.g.add(optic);unit.g.updateMatrixWorld(true);head.attach(optic);r.optic=optic;unit.parts.head.nodes.push(optic);
}

// Development calibration only. Runtime animation uses the authored pole data;
// this search is never executed in the render or combat update loop.
export function calibrateMeleePose(unit,weapon,phase,overrides={}){
 const r=unit.g.userData.skinnedLegion,combo=unit.melee?.combo;if(!r||!combo)return null;
 const swing=window.MeleeMotion.sample(combo,phase),guard=window.MeleeMotion.pairedGuard(combo,phase),results=[];
 for(const side of combo.dual?['Right','Left']:['Right']){
  const inactive=combo.dual&&(swing.strike===0&&side==='Left'||swing.strike===1&&side==='Right');
  let pose=combo.dual?pairedMeleeArmPose(unit,phase,side):swing;if(!combo.dual&&side==='Left')pose=window.MeleeMotion.mirrorPose(pose);if(overrides[side]){pose={...pose,...overrides[side]};poseMeleeArm(unit,pose,side);}
  const desired=new T.Quaternion().setFromUnitVectors(new T.Vector3(-1,0,0),new T.Vector3(...pose.direction).normalize()),weaponWorld=unit.g.getWorldQuaternion(new T.Quaternion()).multiply(desired),basis=r.grendelBladeBasis?.[side]||gripBasis[side==='Left'?'leftBlade':'blade'];
  const chain=r.mechanics.arms[side],fit=unit.frame==='grendel'?fitMechanicalGrip(T,{fore:chain.fore,hand:chain.hand,basis,rest:r.handGrips[side].rest,weaponWorld,maxWrist:0,maxForearmTwist:0,axisOnly:true}):fitBladeArm(T,unit,r,pose,side,{basis,rest:r.handGrips[side].rest,weaponWorld,maxWrist:0});if(!fit)continue;if(unit.frame==='grendel')fit.axisError=new T.Vector3(-1,0,0).applyQuaternion(fit.actualWorld).angleTo(new T.Vector3(-1,0,0).applyQuaternion(weaponWorld));
  const p=r.mechanics.arms[side],shoulder=p.arm.getWorldPosition(new T.Vector3()),elbow=p.fore.getWorldPosition(new T.Vector3()),wrist=p.hand.getWorldPosition(new T.Vector3()),axis=wrist.clone().sub(shoulder).normalize(),pole=elbow.clone().sub(shoulder);pole.addScaledVector(axis,-pole.dot(axis)).normalize().applyQuaternion(unit.g.getWorldQuaternion(new T.Quaternion()).invert());
  const holder=side==='Left'?r.offhandWeapon:r.equipment?.[weaponNames[weapon]],blade=holder?(()=>{const q=fit.actualWorld,palm=p.hand.localToWorld(r.handGrips[side].point.clone()),origin=palm.sub(holder.userData.grip.clone().multiply(holder.scale).applyQuaternion(q)),at=v=>unit.g.worldToLocal(v.clone().multiply(holder.scale).applyQuaternion(q).add(origin)).toArray();return {hilt:at(holder.userData.contactBase||holder.userData.grip),tip:at(holder.userData.tip)}})():null;
  results.push({blade,side,inactive,phase,strike:swing.strike,pole:pole.toArray(),axisError:fit.axisError,wristAngle:fit.wristAngle,forearmTwistAngle:fit.forearmTwistAngle,fallback:fit.fallback,positions:{shoulder:unit.g.worldToLocal(shoulder).toArray(),elbow:unit.g.worldToLocal(elbow).toArray(),wrist:unit.g.worldToLocal(wrist).toArray()}});
 }
 return results;
}

// Development inspection against the actual deformed torso/head/leg triangles.
// Arm attachment surfaces are excluded; these are diagnostic centre-line checks.
export function meleeSelfContacts(unit,index){
 const r=unit.g.userData.skinnedLegion;if(!r)return [];
 if(!r.selfBodyContact){const geo=r.skin.geometry,faces=[];for(const group of geo.groups)if(group.materialIndex===0||group.materialIndex===1)for(let i=group.start;i<group.start+group.count;i++){const vertex=geo.index?geo.index.getX(i):i,bone=r.skin.skeleton.bones[geo.attributes.skinIndex.getX(vertex)];if(r.frame!=='grendel'||!/^((Left|Right)Shoulder)$/.test(bone?.name||''))faces.push(vertex)}r.selfBodyContact=window.MeleeContact.create(T,r.skin,faces);}
 unit.g.updateMatrixWorld(true);r.skin.skeleton.update();const queries=[],query=(label,a,b)=>{if(a.distanceTo(b)>=.05)queries.push({label,hilt:a,tip:b})};
 for(const side of ['Right','Left']){if(unit.parts[side==='Right'?'right':'left']?.hp<=0)continue;const arm=r.skin.skeleton.getBoneByName(side+'Arm'),fore=r.skin.skeleton.getBoneByName(side+'ForeArm'),hand=r.skin.skeleton.getBoneByName(side+'Hand');if(!arm||!fore||!hand)continue;const a=arm.getWorldPosition(new T.Vector3()),e=fore.getWorldPosition(new T.Vector3()),w=hand.getWorldPosition(new T.Vector3());query(side+' upper arm',a.clone().lerp(e,.35),e);query(side+' forearm',e.clone().lerp(w,.1),w);const holder=side==='Left'?r.offhandWeapon:r.equipment?.[weaponNames[index]];if(holder?.visible){if(holder.userData.sourceAsset==='shared-haft-beam-spear'){query(side+' spear haft',holder.localToWorld(holder.userData.grip.clone()),holder.localToWorld(new T.Vector3(-4.5,0,0).add(holder.userData.variantOffset).applyQuaternion(holder.userData.variantRotation)));for(const segment of holder.userData.contactSegments||[])query(side+' spear edge',holder.localToWorld(segment[0].clone()),holder.localToWorld(segment[1].clone()));}else if(unit.frame==='grendel'&&holder.userData.variantId==='long_axe'&&!holder.userData.skin){const socket=holder.localToWorld(holder.userData.socket.clone()),grip=holder.localToWorld(holder.userData.grip.clone()),tip=holder.localToWorld(holder.userData.tip.clone()),edge=holder.localToWorld(holder.userData.contactBase.clone());query(side+' haft',grip,socket);query(side+' forward haft',socket,holder.localToWorld(new T.Vector3(-6.25,0,0).add(holder.userData.variantOffset).applyQuaternion(holder.userData.variantRotation)));query(side+' axe edge',edge,tip);query(side+' axe face',socket,tip);query(side+' axe face',socket,edge);}else query(side+' weapon',holder.localToWorld(holder.userData.grip.clone()),holder.localToWorld(holder.userData.tip.clone()));}}
 const contacts=r.selfBodyContact.intersectMany(queries,.08),hits=[];contacts.forEach((hit,i)=>{if(hit)hits.push({part:queries[i].label,depth:hit.depth,point:unit.g.worldToLocal(hit.point.clone()).toArray()})});return hits;
}

export function unitPartPoint(unit,part='torso'){return unit?.g?.userData?.skinnedLegion?.grendelCollider?.point(part)||null}
export function unitRayHit(unit,ray,maxDistance=Infinity,radius=0){return unit?.g?.userData?.skinnedLegion?.grendelCollider?.rayHit(ray,maxDistance,radius)||null}
