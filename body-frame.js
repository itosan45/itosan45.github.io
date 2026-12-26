// Body frame: where a machine's front, sides and head are (refactor stage 1, 2026-11-29).
// One home for the axis rules that used to be copied into several files and disagreed per model (the boss shown from
// behind, the stage 3 ace's sabers trailing backwards). Read the bones rather than assume the unit's -Z / X: model
// skeletons sit at different turns inside their groups. Callers: stage-story.js (cameras), legion-rig.js (guards).
// Moved verbatim first; any behaviour change to these rules belongs in its own commit, checked by golden_scenes.py.
(function(){
 const T=()=>window.THREE;
 // Flat world direction the machine faces. Measured 2026-11-30 on the real bosses: the shoulder line (left -> right) is
 // the reliable body axis on every model, while the left toe pointed 100 deg off (stage 3 ace) or backwards (stage 7 space
 // stance), which put boss cameras behind or beside the face. Front = up x (right shoulder - left shoulder).
 // Used for the boss's own close-up (checked on film 2026-11-30); the toe rule remains the fallback.
 function shoulderFront(unit,front=-1){const THREE=T();{const sk=unit.g.userData.skinnedLegion?.skin?.skeleton;let L=sk?.getBoneByName('LeftArm'),R=sk?.getBoneByName('RightArm');
  if(!sk){unit.g.traverse(o=>{if(o.isSkinnedMesh&&o.skeleton&&!L){L=o.skeleton.getBoneByName('LeftArm');R=o.skeleton.getBoneByName('RightArm')}})}
  if(L&&R){unit.g.updateMatrixWorld(true);const across=R.getWorldPosition(new THREE.Vector3()).sub(L.getWorldPosition(new THREE.Vector3()));across.y=0;
   if(across.lengthSq()>1e-4){const f=new THREE.Vector3(0,1,0).cross(across.normalize());return f.normalize().toArray()}}}
  return facing(unit,front)}
 // The older rule, still used by every other camera and pose (changing it moved ace3's shots by up to 270 m and Carlo's
 // charge by 5 m in golden_scenes.py, 2026-11-30): left toe for a rigged machine, else the scene's front axis.
 function facing(unit,front=-1){const THREE=T();if(unit.frame==='space_heavy'){const v=new THREE.Vector3(0,0,-1).applyQuaternion(unit.g.getWorldQuaternion(new THREE.Quaternion()));v.y=0;return v.normalize().toArray()}const rig=unit.g.userData.skinnedLegion;if(rig){const bone=n=>rig.skin.skeleton.getBoneByName(n),toe=bone('LeftToeBase'),foot=bone('LeftFoot');if(toe&&foot){unit.g.updateMatrixWorld(true);const a=toe.getWorldPosition(new THREE.Vector3()),b=foot.getWorldPosition(new THREE.Vector3()),v=a.sub(b);v.y=0;if(v.lengthSq()>1e-4)return v.normalize().toArray()}}
  const v=new THREE.Vector3(0,0,front).applyQuaternion(unit.g.getWorldQuaternion(new THREE.Quaternion()));v.y=0;return v.lengthSq()>1e-4?v.normalize().toArray():null}
 // World position of the Head bone ([x,y,z]); null for machines without a skeleton.
 function head(unit){const THREE=T(),rig=unit.g.userData.skinnedLegion;let bone=rig?.skin.skeleton.getBoneByName('Head');
  if(!bone){unit.g.traverse(o=>{if(!bone&&o.isSkinnedMesh&&o.skeleton)bone=o.skeleton.getBoneByName('Head')||null})} // black heavy / transformer ace: any skinned mesh's Head bone
  if(!bone)return null;unit.g.updateMatrixWorld(true);const v=bone.getWorldPosition(new THREE.Vector3());return [v.x,v.y,v.z]}
 // +1 / -1: which way along the group's local Z the machine visibly faces, from its thrusters (always on the back) to its
 // chest. NOTE: it poses the rig with boost lit to read the thruster instances; call it only where the scene re-poses
 // the unit before the next draw.
 function thrusterFront(u,space){const THREE=T(),g=u.g,rig=g.userData.skinnedLegion;if(!rig)return -1;
  try{(typeof legionRigModule!=='undefined'?legionRigModule:null)?.updateLegionRig?.(u,1,true,true,0,{quickBoost:1,space})}catch(_){} // index.html's module binding
  const th=rig.thrusters,chestB=rig.skin?.skeleton?.getBoneByName('Spine02');if(!th?.count||!chestB)return -1;g.updateMatrixWorld(true);
  const m=new THREE.Matrix4(),p=new THREE.Vector3(),c=new THREE.Vector3();for(let i=0;i<th.count;i++){th.getMatrixAt(i,m);p.setFromMatrixPosition(m).applyMatrix4(th.matrixWorld);c.add(p)}c.divideScalar(th.count);
  const fwd=chestB.getWorldPosition(new THREE.Vector3()).sub(c).setY(0);if(fwd.lengthSq()<1e-6)return -1;const z=new THREE.Vector3(0,0,1).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion())).setY(0);return fwd.dot(z)>0?1:-1}
 // Unit-local flat axes from the bones: across = left shoulder -> right shoulder, forward = from the feet (toe - ankle).
 function guardAxes(unit,r){const THREE=T(),at=n=>unit.g.worldToLocal(r.skin.skeleton.getBoneByName(n).getWorldPosition(new THREE.Vector3())),across=at('RightArm').sub(at('LeftArm')).setY(0).normalize(),forward=at('RightToeBase').sub(at('RightFoot')).add(at('LeftToeBase').sub(at('LeftFoot'))).setY(0);forward.addScaledVector(across,-forward.dot(across));if(forward.lengthSq()<1e-6)forward.copy(new THREE.Vector3(0,1,0).cross(across));return{across,forward:forward.normalize()}}
 window.BodyFrame={facing,shoulderFront,head,thrusterFront,guardAxes};
})();
