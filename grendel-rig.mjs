// Model-specific source and rigid-armor queries. No mesh re-rigging at runtime.
export function grendelSource(T,gltf){
 const skin=[];gltf.scene.traverse(o=>{if(o.isSkinnedMesh)skin.push(o)});
 if(skin.length!==1||!gltf.parser.json.extras?.mechanical_repair)throw Error('Invalid repaired Grendel asset');
 const base=gltf.scene,native=Object.fromEntries(gltf.animations.map(c=>[c.name,c]));
 for(const n of ['walk','run'])if(!native[n])throw Error('Missing Grendel '+n);
 const tracks=[];base.traverse(b=>{if(!b.isBone)return;tracks.push(new T.QuaternionKeyframeTrack(b.name+'.quaternion',[0,1],[...b.quaternion.toArray(),...b.quaternion.toArray()]));if(b.name==='Hips')tracks.push(new T.VectorKeyframeTrack('Hips.position',[0,1],[...b.position.toArray(),...b.position.toArray()]))});
 return {base,prefix:'grendel',frame:'grendel',closedHands:true,clips:[new T.AnimationClip('idle',1,tracks),...['walk','run'].map(n=>native[n].clone())],nativeClips:native};
}
export function grendelPart(bone,center){
 // The cockpit is torso-rigid; its upper sensor/canopy region is the head damage zone.
 if(bone==='Spine'&&Math.abs(center.x)<1.22&&center.y>8.45)return 1;
 if(/^Left(Arm|ForeArm|Hand)$/.test(bone))return 2;
 if(/^Right(Arm|ForeArm|Hand)$/.test(bone))return 3;
 return 0;
}
export function grendelNozzles(T,skin){
 const names=['Spine','Spine','LeftLeg','RightLeg'],points=[[1.45,7.15,-2.65],[-1.45,7.15,-2.65],[2.4,2.2,-2.4],[-2.4,2.2,-2.4]];
 return points.map((p,i)=>{const bone=skin.skeleton.getBoneByName(names[i]),bi=skin.skeleton.bones.indexOf(bone),inverse=skin.skeleton.boneInverses[bi].clone().multiply(skin.bindMatrix),q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(inverse));return [names[i],new T.Vector3(...p).applyMatrix4(inverse).toArray(),new T.Vector3(0,-.18,-1).normalize().applyQuaternion(q).toArray()]});
}
export function createGrendelCollider(T,unit,rig){
 const geo=rig.skin.geometry,pos=geo.attributes.position,joints=geo.attributes.skinIndex,weights=geo.attributes.skinWeight,idx=geo.index,groups=geo.groups,parts=['torso','head','left','right'],pieces=new Map(),v=new T.Vector3();let gi=0;
 for(let off=0;off<(idx?idx.count:pos.count);off+=3){while(gi+1<groups.length&&off>=groups[gi].start+groups[gi].count)gi++;const mat=groups[gi]?.materialIndex||0,ids=[0,1,2].map(k=>idx?idx.getX(off+k):off+k),joint=joints.getX(ids[0]),key=mat+':'+joint;let piece=pieces.get(key);
  if(!piece){const bone=rig.skin.skeleton.bones[joint];piece={part:parts[mat],bone,inverse:rig.skin.skeleton.boneInverses[joint].clone().multiply(rig.skin.bindMatrix),box:new T.Box3(),triangles:[]};pieces.set(key,piece)}
  const tri=ids.map(i=>{if(weights.getX(i)<.999||joints.getX(i)!==joint)throw Error('Grendel armor must stay rigid');return new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(piece.inverse)});for(const p of tri)piece.box.expandByPoint(p);piece.triangles.push(tri);
 }
 const live=p=>p.part==='torso'||unit.parts?.[p.part]?.hp>0;
 return {pieces:[...pieces.values()],point(part='torso'){
  unit.g.updateMatrixWorld(true);const box=new T.Box3();for(const p of pieces.values())if(p.part===part&&(part!=='torso'||['Spine','Hips'].includes(p.bone.name)))box.union(p.box.clone().applyMatrix4(p.bone.matrixWorld));return box.isEmpty()?null:box.getCenter(new T.Vector3());
 },rayHit(ray,maxDistance=Infinity,radius=0){
  unit.g.updateMatrixWorld(true);let best=null;const hit=new T.Vector3();
  for(const p of pieces.values()){if(!live(p))continue;const scale=p.bone.matrixWorld.getMaxScaleOnAxis(),local=ray.clone().applyMatrix4(p.bone.matrixWorld.clone().invert()),localRadius=radius/scale,box=radius?p.box.clone().expandByScalar(localRadius):p.box;if(!local.intersectBox(box,hit))continue;
   const entry=box.containsPoint(local.origin)?0:hit.clone().applyMatrix4(p.bone.matrixWorld).sub(ray.origin).dot(ray.direction);if(entry>maxDistance||best&&entry>best.distance)continue;
   for(const tri of p.triangles){let q=local.intersectTriangle(...tri,false,hit),candidate=q?.clone();
    if(!candidate&&radius>0){const limit=maxDistance/scale,triangle=new T.Triangle(...tri),candidates=[],onRay=new T.Vector3(),onEdge=new T.Vector3();
     for(const endpoint of [local.origin,...(Number.isFinite(limit)?[local.at(limit,new T.Vector3())]:[])]){const near=triangle.closestPointToPoint(endpoint,new T.Vector3());if(near.distanceToSquared(endpoint)<=localRadius*localRadius)candidates.push(near)}
     for(let i=0;i<3;i++)if(local.distanceSqToSegment(tri[i],tri[(i+1)%3],onRay,onEdge)<=localRadius*localRadius&&onRay.distanceTo(local.origin)<=limit)candidates.push(onEdge.clone());
     candidates.sort((a,b)=>a.distanceToSquared(local.origin)-b.distanceToSquared(local.origin));candidate=candidates[0];}
    if(!candidate)continue;const point=candidate.applyMatrix4(p.bone.matrixWorld),projection=point.clone().sub(ray.origin).dot(ray.direction),distance=radius?Math.min(maxDistance,Math.max(0,projection)):point.distanceTo(ray.origin);if(distance<=maxDistance&&(!best||distance<best.distance))best={u:unit,part:p.part,point,distance};}
  }return best;
 }};
}

// Restore the last mixer-only pose, not bind pose: PropertyMixer deliberately
// skips rewriting unchanged channels at held times. Mechanical overlays must
// never become that clean pose or erase an unchanged animation channel.
export function sampleGrendelNative(T,r,name,time){
 const previous=r.grendelCleanPose||r.neutralPose;
 r.bones.forEach((b,i)=>{b.position.copy(previous[i].position);b.quaternion.copy(previous[i].quaternion)});
 r.grendelActions||=Object.fromEntries(Object.entries(r.nativeClips).map(([n,c])=>[n,r.mixer.clipAction(c)]));
 const action=name==='idle'?r.actions.idle:r.grendelActions[name];
 if(r.grendelName!==name){r.mixer.stopAllAction();r.grendelName=name;}
 const duration=action.getClip().duration,loop=['idle','walk','run'].includes(name),sample=loop?((time%duration)+duration)%duration:Math.min(duration-1e-5,Math.max(0,time));
 action.enabled=true;action.paused=false;action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();r.mixer.setTime(sample);
 if(name==='idle'&&!r.grendelIdlePose)r.grendelIdlePose=r.bones.map(b=>({position:b.position.clone(),quaternion:b.quaternion.clone()}));
 r.grendelCleanPose||=r.bones.map(b=>({position:b.position.clone(),quaternion:b.quaternion.clone()}));
 r.bones.forEach((b,i)=>{r.grendelCleanPose[i].position.copy(b.position);r.grendelCleanPose[i].quaternion.copy(b.quaternion)});
}
