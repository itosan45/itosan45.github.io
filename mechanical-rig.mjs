import {nativeHeavyAnatomy} from './native-heavy-anatomy.mjs';
// Shared mechanical anatomy. THREE is injected so the same code is exercised in Node.
export function elbowPole(T,axis){
 const lateral=axis.x*axis.x,down=new T.Vector3(0,-1,0).addScaledVector(axis,axis.y);
 const pole=new T.Vector3(0,axis.z,-axis.y).multiplyScalar(1-lateral).addScaledVector(down,lateral);
 pole.addScaledVector(axis,-pole.dot(axis));
 if(pole.lengthSq()<1e-10)pole.copy(down);
 if(pole.lengthSq()<1e-10)pole.set(0,0,1).addScaledVector(axis,-axis.z);
 return pole.normalize();
}

export function armTriangle(T,shoulder,target,upper,lower,bodyRotation,poleHint=null,straight=false){
 const axis=target.clone().sub(shoulder),minimum=Math.sqrt(upper*upper+lower*lower+2*upper*lower*Math.cos(145*Math.PI/180));
 if(axis.lengthSq()<1e-10)axis.set(0,-1,0).applyQuaternion(bodyRotation);
 const distance=T.MathUtils.clamp(target.distanceTo(shoulder),minimum,(upper+lower)*(straight?1-1e-9:.9999));
 axis.normalize();let pole;if(poleHint){pole=poleHint.clone().applyQuaternion(bodyRotation);pole.addScaledVector(axis,-pole.dot(axis));if(pole.lengthSq()<1e-8)pole=elbowPole(T,axis.clone().applyQuaternion(bodyRotation.clone().invert())).applyQuaternion(bodyRotation);else pole.normalize()}else pole=elbowPole(T,axis.clone().applyQuaternion(bodyRotation.clone().invert())).applyQuaternion(bodyRotation);
 const along=(upper*upper-lower*lower+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,upper*upper-along*along));
 return {wrist:shoulder.clone().addScaledVector(axis,distance),elbow:shoulder.clone().addScaledVector(axis,along).addScaledVector(pole,height),pole,axis};
}

export function prepareMechanicalRig(T,unit,rig){
 const skeleton=rig.skin.skeleton,world=unit.g.getWorldQuaternion(new T.Quaternion()),bodyX=new T.Vector3(1,0,0).applyQuaternion(world);
 const toWorld=rig.skin.matrixWorld.clone().multiply(rig.skin.bindMatrix.clone().invert());
 const bind=bone=>toWorld.clone().multiply(skeleton.boneInverses[skeleton.bones.indexOf(bone)].clone().invert());
 rig.mechanics={arms:{},legs:{}};
 for(const side of ['Left','Right']){
  const arm=skeleton.getBoneByName(side+'Arm'),fore=skeleton.getBoneByName(side+'ForeArm'),hand=skeleton.getBoneByName(side+'Hand'),armour=skeleton.getBoneByName(side+'ShoulderArmour'),cap=armour||skeleton.getBoneByName(side+'Shoulder');
  if(!arm||!fore||!hand)continue;
  const upperBind=bind(arm),lowerBind=bind(fore),capBind=cap?bind(cap):null;
  rig.mechanics.arms[side]={arm,fore,hand,cap,armour:!!armour,sign:side==='Left'?-1:1,relation:capBind?upperBind.clone().invert().multiply(capBind):null,
   upperNormal:bodyX.clone().applyQuaternion(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(upperBind)).invert()),
   lowerNormal:bodyX.clone().applyQuaternion(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(lowerBind)).invert()),
   armPosition:arm.position.clone(),capPosition:cap?.position.clone(),armScale:arm.scale.clone(),capScale:cap?.scale.clone()};
  // Forward knees (-Z) produce a -X bend-plane normal. Using the arm's +X
  // normal reaches the same joint points but rolls both armour segments 180 degrees.
  const upper=skeleton.getBoneByName(side+'UpLeg'),lower=skeleton.getBoneByName(side+'Leg'),foot=skeleton.getBoneByName(side+'Foot');
  if(upper&&lower&&foot){const upperBind=bind(upper),lowerBind=bind(lower);rig.mechanics.legs[side]={upper,lower,foot,upperAxis:lower.position.clone(),lowerAxis:foot.position.clone(),upperNormal:bodyX.clone().negate().applyQuaternion(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(upperBind)).invert()),lowerNormal:bodyX.clone().negate().applyQuaternion(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(lowerBind)).invert())}}
 }
 return rig.mechanics;
}

export function resetMechanicalPose(rig){
 for(const p of Object.values(rig.mechanics?.arms||{})){
  p.arm.position.copy(p.armPosition);p.arm.scale.copy(p.armScale);
  if(p.cap){p.cap.position.copy(p.capPosition);p.cap.scale.copy(p.capScale)}
 }
}

// Preserve the upper arm's world transform when its existing parent is the armour bone.
// This avoids changing imported animation tracks or stretching the arm to move the cap.
export function followShoulderArmour(T,unit,rig){
 for(const p of Object.values(rig.mechanics?.arms||{})){
  if(!p.cap||!p.armour)continue;p.arm.updateWorldMatrix(true,false);
  const upper=p.arm.matrixWorld.clone(),relation=p.relation.clone();
  if(p.armour){const direction=p.fore.getWorldPosition(new T.Vector3()).sub(p.arm.getWorldPosition(new T.Vector3())).normalize().applyQuaternion(unit.g.getWorldQuaternion(new T.Quaternion()).invert()),lift=Math.acos(T.MathUtils.clamp(-direction.y,-1,1)),k=T.MathUtils.smoothstep(lift,.25,1.5);p.clearance=k*1.25;relation.multiply(new T.Matrix4().makeRotationZ(p.sign*p.clearance))}
  p.expectedRelation=relation;const capWorld=upper.clone().multiply(relation);
  new T.Matrix4().copy(p.cap.parent.matrixWorld).invert().multiply(capWorld).decompose(p.cap.position,p.cap.quaternion,p.cap.scale);
  p.cap.updateWorldMatrix(false,true);
  new T.Matrix4().copy(p.arm.parent.matrixWorld).invert().multiply(upper).decompose(p.arm.position,p.arm.quaternion,p.arm.scale);
  p.arm.updateWorldMatrix(false,true);
 }
}

export function addShoulderArmourJoints(T,skin){
 const skeleton=skin.skeleton,bones=skeleton.bones.slice(),inverses=skeleton.boneInverses.map(m=>m.clone());let added=0;
 for(const side of ['Right','Left']){
  const arm=skeleton.getBoneByName(side+'Arm');if(!arm||skeleton.getBoneByName(side+'ShoulderArmour'))continue;
  const armBind=skeleton.boneInverses[skeleton.bones.indexOf(arm)].clone().invert(),capBind=new T.Matrix4().makeTranslation(...new T.Vector3().setFromMatrixPosition(armBind).toArray()),cap=new T.Bone();cap.name=side+'ShoulderArmour';
  armBind.clone().invert().multiply(capBind).decompose(cap.position,cap.quaternion,cap.scale);arm.add(cap);bones.push(cap);inverses.push(capBind.invert());added++;
 }
 if(added){const bind=skin.bindMatrix.clone();skin.bind(new T.Skeleton(bones,inverses),bind)}return added;
}

export function assignShoulderArmourWeights(skin,geometry){
 const bones=skin.skeleton.bones,index=geometry.attributes.skinIndex,map=new Map();
 for(const side of ['Left','Right']){const from=bones.findIndex(b=>b.name===side+'Shoulder'),to=bones.findIndex(b=>b.name===side+'ShoulderArmour');if(from>=0&&to>=0)map.set(from,to)}
 for(let i=0;i<index.count;i++)for(let k=0;k<4;k++){const id=index[['getX','getY','getZ','getW'][k]](i);if(map.has(id))index[['setX','setY','setZ','setW'][k]](i,map.get(id))}index.needsUpdate=true;
}

// Fused auto-rig surfaces can put the fist and thigh on the same triangle.
// Split at the existing triangle boundary: an armour face must never stretch
// between a moving arm and the torso/leg. Other body surfaces retain their skin.
export function rigidifyArmInterfaces(T,skin,geometry){
 const geo=geometry.index?geometry.toNonIndexed():geometry,index=geo.attributes.skinIndex,weight=geo.attributes.skinWeight,bones=skin.skeleton.bones,arm=bones.map(b=>/^(Left|Right)(Arm|ForeArm|Hand|ShoulderArmour)/.test(b.name));let moved=0;
 for(let i=0;i<index.count;i+=3){const scores=new Map();let limb=false;
  for(let j=0;j<3;j++)for(let k=0;k<4;k++){const id=index[['getX','getY','getZ','getW'][k]](i+j),w=weight[['getX','getY','getZ','getW'][k]](i+j);if(w<=1e-5)continue;scores.set(id,(scores.get(id)||0)+w);if(arm[id])limb=true}
  if(!limb||scores.size===1)continue;const winner=[...scores].sort((a,b)=>b[1]-a[1])[0][0];for(let j=0;j<3;j++){index.setXYZW(i+j,winner,0,0,0);weight.setXYZW(i+j,1,0,0,0)}moved++;
 }index.needsUpdate=weight.needsUpdate=true;return {geometry:geo,moved};
}

// The original blue hull has a continuous box-shaped cap, with some corners
// assigned to the upper arm or chest by the auto-rigger. Keep its whole shell
// on the new armour hinge so opening it cannot peel the corners apart.
export function rebindJuggernautShoulderArmour(T,skin,geometry){
 const geo=geometry.index?geometry.toNonIndexed():geometry,pos=geo.attributes.position,index=geo.attributes.skinIndex,weight=geo.attributes.skinWeight,bones=skin.skeleton.bones;
 for(let i=0;i<pos.count;i+=3){const centre=new T.Vector3();for(let k=0;k<3;k++)centre.add(new T.Vector3().fromBufferAttribute(pos,i+k));centre.divideScalar(3);
  if(Math.abs(centre.x)<.215||centre.y<1.54||centre.z>.10)continue;
  const id=bones.findIndex(b=>b.name===(centre.x>0?'Left':'Right')+'ShoulderArmour');for(let k=0;k<3;k++){index.setXYZW(i+k,id,0,0,0);weight.setXYZW(i+k,1,0,0,0)}
 }index.needsUpdate=weight.needsUpdate=true;return geo;
}

// Captain Bork's back pods (2026-12-11 user: 「ボルク大尉のロボを…なおして下さい」). The auto-rigger skinned each tall pod behind the head to three bones - the head, the chest and the shoulder armour -
// in long vertical streaks, so a head turn or a raised arm tore the pod apart and a 40-triangle cap of the left pod floated beside the head in every pose. The pods are back-mounted equipment:
// every connected piece (vertices welded by position) that lies wholly behind the shoulders (max z < -0.08) and above the chest (min y > 1.40), in metres of the 1.9 m model, goes whole onto the chest bone.
export function rigidJuggernautBackPods(T,skin,geometry){
 const geo=geometry.index?geometry.toNonIndexed():geometry,pos=geo.attributes.position,index=geo.attributes.skinIndex,weight=geo.attributes.skinWeight,chest=skin.skeleton.bones.findIndex(b=>b.name==='Spine02');
 if(chest<0)return {geometry:geo,moved:0,pieces:0};
 const key=i=>Math.round(pos.getX(i)*2000)+','+Math.round(pos.getY(i)*2000)+','+Math.round(pos.getZ(i)*2000),parent=new Map(),find=k=>{while(parent.get(k)!==k){parent.set(k,parent.get(parent.get(k)));k=parent.get(k)}return k};
 for(let i=0;i<pos.count;i++){const k=key(i);if(!parent.has(k))parent.set(k,k)}
 for(let i=0;i<pos.count;i+=3){const a=find(key(i));for(let j=1;j<3;j++){const b=find(key(i+j));if(a!==b)parent.set(b,a)}}
 const pieces=new Map();
 for(let i=0;i<pos.count;i+=3){const root=find(key(i));let c=pieces.get(root);if(!c){c={maxZ:-Infinity,minY:Infinity,first:[]};pieces.set(root,c)}c.first.push(i);for(let j=0;j<3;j++){c.maxZ=Math.max(c.maxZ,pos.getZ(i+j));c.minY=Math.min(c.minY,pos.getY(i+j))}}
 let moved=0,count=0;
 for(const c of pieces.values()){if(c.maxZ>=-.08||c.minY<=1.40||c.first.length<20)continue;count++;
  for(const i of c.first)for(let j=0;j<3;j++){index.setXYZW(i+j,chest,0,0,0);weight.setXYZW(i+j,1,0,0,0)}moved+=c.first.length}
 index.needsUpdate=weight.needsUpdate=true;return {geometry:geo,moved,pieces:count};
}

export function relaxUnarmedHands(rig,unit){
 const equipment=rig.equipment||{},held=Object.entries(equipment).some(([name,h])=>h.visible&&['mg','shotgun','beamrifle','bazooka','dagger','saber'].includes(name));
 const twoHanded=held&&['long_axe','machete'].includes(unit.meleeVariant),left=rig.offhandWeapon?.visible||twoHanded;
 for(const [side,p] of Object.entries(rig.mechanics?.arms||{})){
  if(side==='Right'?(held||rig.integralRifle||rig.weapon?.visible):left)continue;
  p.hand.quaternion.copy(rig.handGrips[side].rest);
 }
}

// Use the existing clavicle hinge to bring a crossing arm in front of armor.
// The angle is absolute within a pose update, so repeated equipment mounting
// cannot accumulate rotations. Missing clavicles are never synthesized here.
export function protractMechanicalShoulder(T,unit,rig,side,amount=0,maxAmount=.55){
 const arm=rig.mechanics?.arms?.[side]?.arm,joint=arm?.parent;if(!joint?.isBone||!/Shoulder$/.test(joint.name))return false;
 const cache=rig.mechanics.protractionBase||=( {} ),base=cache[side]||=(joint.quaternion.clone());joint.quaternion.copy(base);unit.g.updateMatrixWorld(true);
 const local=unit.g.worldToLocal(arm.getWorldPosition(new T.Vector3())),sign=Math.sign(local.x)||(side==='Left'?-1:1),angle=sign*T.MathUtils.clamp(amount,0,maxAmount),axis=new T.Vector3(0,1,0).applyQuaternion(unit.g.getWorldQuaternion(new T.Quaternion()));
 const world=joint.getWorldQuaternion(new T.Quaternion()).premultiply(new T.Quaternion().setFromAxisAngle(axis,angle));joint.quaternion.copy(joint.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));unit.g.updateMatrixWorld(true);return true;
}

export function solveMechanicalArm(T,unit,rig,pose,side){
 const p=rig.mechanics?.arms[side];if(!p)return false;
 unit.g.updateMatrixWorld(true);
 const shoulder=p.arm.getWorldPosition(new T.Vector3()),joint=p.fore.getWorldPosition(new T.Vector3());
 const end=pose.palm?p.hand.localToWorld(rig.handGrips[side].point.clone()):p.hand.getWorldPosition(new T.Vector3());
 const target=unit.g.localToWorld(new T.Vector3(...pose.hand)),extension=T.MathUtils.clamp(pose.armExtension||0,0,1);
 if(extension){const delta=target.clone().sub(shoulder),distance=delta.length(),reach=shoulder.distanceTo(joint)+joint.distanceTo(end);if(distance>1e-6)target.copy(shoulder).addScaledVector(delta.divideScalar(distance),T.MathUtils.lerp(distance,reach,extension));}
 const hint=pose.elbowPole?new T.Vector3(...pose.elbowPole):null,triangle=armTriangle(T,shoulder,target,shoulder.distanceTo(joint),joint.distanceTo(end),unit.g.getWorldQuaternion(new T.Quaternion()),hint,extension>.999);
 const normal=triangle.elbow.clone().sub(shoulder).cross(triangle.wrist.clone().sub(triangle.elbow)).normalize();
 const frame=(direction,n)=>{const x=direction.clone().normalize(),y=n.clone().addScaledVector(x,-n.dot(x)).normalize(),z=new T.Vector3().crossVectors(x,y);return new T.Matrix4().makeBasis(x,y,z)};
 for(const [bone,localAxis,n,target] of [[p.arm,p.fore.position,p.upperNormal,triangle.elbow],
  [p.fore,pose.palm?p.fore.worldToLocal(end.clone()):p.hand.position,p.lowerNormal,triangle.wrist]]){
  const world=new T.Quaternion().setFromRotationMatrix(frame(target.clone().sub(bone.getWorldPosition(new T.Vector3())),normal).multiply(frame(localAxis,n).invert()));
  bone.quaternion.copy(bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));unit.g.updateMatrixWorld(true);
 }
 rig.mechanics.lastSolve={side,wrist:triangle.wrist.toArray(),elbow:triangle.elbow.toArray(),pole:triangle.pole.toArray()};
 return true;
}

// Ground a mechanical ankle at an explicit local target and choose the knee's
// bend plane. This prevents foot drift and reversed knees during a lunge.
export function solveMechanicalLeg(T,unit,rig,side,targetLocal,kneePole=[0,0,-1]){
 const p=rig.mechanics?.legs[side];if(!p)return false;unit.g.updateMatrixWorld(true);
 const hip=p.upper.getWorldPosition(new T.Vector3()),knee=p.lower.getWorldPosition(new T.Vector3()),ankle=p.foot.getWorldPosition(new T.Vector3()),target=unit.g.localToWorld(new T.Vector3(...targetLocal)),body=unit.g.getWorldQuaternion(new T.Quaternion());
 const reach=(hip.distanceTo(knee)+knee.distanceTo(ankle))*.995,delta=target.clone().sub(hip),horizontal=Math.hypot(delta.x,delta.z),limit=Math.sqrt(Math.max(0,reach*reach-delta.y*delta.y));if(horizontal>limit&&horizontal>0){target.x=hip.x+delta.x*limit/horizontal;target.z=hip.z+delta.z*limit/horizontal}
 const triangle=armTriangle(T,hip,target,hip.distanceTo(knee),knee.distanceTo(ankle),body,new T.Vector3(...kneePole)),normal=triangle.elbow.clone().sub(hip).cross(triangle.wrist.clone().sub(triangle.elbow)).normalize(),frame=(direction,n)=>{const x=direction.clone().normalize(),y=n.clone().addScaledVector(x,-n.dot(x)).normalize(),z=new T.Vector3().crossVectors(x,y);return new T.Matrix4().makeBasis(x,y,z)};
 for(const [bone,localAxis,n,destination]of [[p.upper,p.upperAxis,p.upperNormal,triangle.elbow],[p.lower,p.lowerAxis,p.lowerNormal,triangle.wrist]]){const world=new T.Quaternion().setFromRotationMatrix(frame(destination.clone().sub(bone.getWorldPosition(new T.Vector3())),normal).multiply(frame(localAxis,n).invert()));bone.quaternion.copy(bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));unit.g.updateMatrixWorld(true)}
 return true;
}

// An integral barrel has no independent weapon mount. Aim through the forearm
// and shoulder, retaining the imported wrist frame instead of bending the hand.
export function aimMechanicalArm(T,unit,rig,side,{direction,handDirection,bend}){
 const p=rig.mechanics?.arms[side];if(!p)return false;
 const frame=(direction,normal)=>{const x=direction.clone().normalize(),y=normal.clone().addScaledVector(x,-normal.dot(x)).normalize(),z=new T.Vector3().crossVectors(x,y);return new T.Matrix4().makeBasis(x,y,z)};
 const body=unit.g.getWorldQuaternion(new T.Quaternion()),axis=direction.clone().normalize(),normal=new T.Vector3(1,0,0).applyQuaternion(body);
 if(Math.abs(normal.dot(axis))>.98)normal.set(0,0,1).applyQuaternion(body);
 const barrel=handDirection.clone().applyQuaternion(rig.handGrips[side].rest),foreWorld=new T.Quaternion().setFromRotationMatrix(frame(axis,normal).multiply(frame(barrel,p.lowerNormal).invert()));
 const lower=p.hand.position.clone().normalize().applyQuaternion(foreWorld),hinge=p.lowerNormal.clone().applyQuaternion(foreWorld);hinge.addScaledVector(lower,-hinge.dot(lower)).normalize();
 const upper=lower.clone().applyAxisAngle(hinge,-T.MathUtils.clamp(bend,0,145*Math.PI/180));
 const armWorld=new T.Quaternion().setFromRotationMatrix(frame(upper,hinge).multiply(frame(p.fore.position,p.upperNormal).invert()));
 p.arm.quaternion.copy(p.arm.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(armWorld));p.arm.updateWorldMatrix(false,true);
 p.fore.quaternion.copy(p.fore.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(foreWorld));p.hand.quaternion.copy(rig.handGrips[side].rest);p.fore.updateWorldMatrix(false,true);
 return true;
}

// This native heavy mesh assigned both complete shoulder shells to Spine.
// Split their triangles at the actual underside seam so a rigid cap rotates
// without stretching triangles into the chest or taking the central rear guns.
export function rebindHeavyShoulderArmour(T,skin,geometry){
 if(geometry.attributes.position.count!==nativeHeavyAnatomy.vertices||geometry.index?.count!==nativeHeavyAnatomy.triangles*3)throw Error('Native heavy shoulder topology changed');
 const geo=geometry.index?geometry.toNonIndexed():geometry,bones=skin.skeleton.bones,index=geo.attributes.skinIndex,weight=geo.attributes.skinWeight;
 let moved=0;
 for(const [side,ranges]of Object.entries(nativeHeavyAnatomy.regions))for(const [start,end]of ranges){let id=bones.findIndex(b=>b.name===side+'Armour');if(id<0)id=bones.findIndex(b=>b.name===side);for(let i=start*3;i<(end+1)*3;i++){index.setXYZW(i,id,0,0,0);weight.setXYZW(i,1,0,0,0);moved++}}
 index.needsUpdate=weight.needsUpdate=true;return {geometry:geo,moved};
}

export function rebindHeavyJointFrames(T,skin){
 skin.updateWorldMatrix(true,true);const skeleton=skin.skeleton;for(const bone of skeleton.bones)bone.updateWorldMatrix(true,false);
 const old=skeleton.bones.map(b=>b.matrixWorld.clone()),desired=old.map(m=>m.clone()),space=skin.matrixWorld.clone().multiply(skin.bindMatrix.clone().invert());
 for(const [name,point]of Object.entries(nativeHeavyAnatomy.joints)){const i=skeleton.bones.findIndex(b=>b.name===name);desired[i].setPosition(new T.Vector3(...point).applyMatrix4(space))}
 for(let i=0;i<skeleton.bones.length;i++){
  const bone=skeleton.bones[i],parent=skeleton.bones.indexOf(bone.parent),local=(parent>=0?desired[parent]:bone.parent.matrixWorld).clone().invert().multiply(desired[i]);local.decompose(bone.position,bone.quaternion,bone.scale);
  skeleton.boneInverses[i].premultiply(old[i]).premultiply(desired[i].clone().invert());
 }
 for(const bone of skeleton.bones)bone.updateWorldMatrix(true,false);skeleton.update();
}

// Only influences incorrectly assigned to a shoulder are redirected. Backpacks,
// face and central chest stay fixed while the actual outer armour follows the arm.
export function separateShoulderWeights(T,skin,geometry){
 const skeleton=skin.skeleton,bones=skeleton.bones,ids=n=>bones.findIndex(b=>b.name===n),l=ids('LeftArm'),r=ids('RightArm'),chest=ids('Spine02'),head=ids('Head');
 if(l<0||r<0||chest<0||head<0)return {moved:0};
 const toMesh=skin.bindMatrix.clone().invert(),point=id=>new T.Vector3().setFromMatrixPosition(toMesh.clone().multiply(skeleton.boneInverses[id].clone().invert()));
 const a=point(l),b=point(r),centre=a.clone().add(b).multiplyScalar(.5),span=Math.abs(a.x-b.x),headPoint=point(head),frontId=ids('headfront');
 const front=frontId>=0?point(frontId).sub(headPoint):new T.Vector3(0,0,1);front.y=0;front.normalize();
 const shoulders=new Set([ids('LeftShoulder'),ids('RightShoulder')]),pos=geometry.attributes.position,index=geometry.attributes.skinIndex,weight=geometry.attributes.skinWeight;
 let moved=0;
 for(let i=0;i<pos.count;i++){
  const p=new T.Vector3().fromBufferAttribute(pos,i),lateral=Math.abs(p.x-centre.x),depth=p.clone().sub(centre).dot(front);
  const face=lateral<span*.32&&p.y>headPoint.y-span*.07;
  const torso=lateral<span*.37&&p.y<centre.y+span*.12;
  const pack=lateral<span*.55&&depth<-span*.18&&p.y>centre.y-span*.40;
  if(!face&&!torso&&!pack)continue;
  const entries=new Map();let changed=false;
  for(let k=0;k<4;k++){
   let id=index[['getX','getY','getZ','getW'][k]](i);const w=weight[['getX','getY','getZ','getW'][k]](i);if(!w)continue;
   if(shoulders.has(id)){id=face?head:chest;changed=true}entries.set(id,(entries.get(id)||0)+w);
  }
  if(!changed)continue;const values=[...entries];for(let k=0;k<4;k++){index[['setX','setY','setZ','setW'][k]](i,values[k]?.[0]||0);weight[['setX','setY','setZ','setW'][k]](i,values[k]?.[1]||0)}moved++;
 }
 index.needsUpdate=weight.needsUpdate=true;return {moved};
}
