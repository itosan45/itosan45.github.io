import {solveMechanicalArm} from './mechanical-rig.mjs';
import {fitMechanicalGrip} from './mechanical-grip.mjs';

// Search legal elbow planes while preserving the existing solved wrist target.
// isCandidateLegal, when supplied, receives world-space joint points.
export function fitBladeArm(T,unit,rig,pose,side,{basis,rest,weaponWorld,maxWrist=.55,maxForearmTwist=1.35,isCandidateLegal=null,displacementWeight=.04}={}){
 const p=rig.mechanics?.arms?.[side];if(!p)return null;
 unit.g.updateMatrixWorld(true);
 const original=[p.arm,p.fore,p.hand].map(b=>b.quaternion.clone()),restore=()=>{[p.arm,p.fore,p.hand].forEach((b,i)=>b.quaternion.copy(original[i]));unit.g.updateMatrixWorld(true)};
 const shoulder=p.arm.getWorldPosition(new T.Vector3()),elbow=p.fore.getWorldPosition(new T.Vector3()),wrist=p.hand.getWorldPosition(new T.Vector3()),upper=shoulder.distanceTo(elbow),lower=elbow.distanceTo(wrist),axis=wrist.clone().sub(shoulder).normalize();
 const body=unit.g.getWorldQuaternion(new T.Quaternion()),inverse=body.clone().invert(),sLocal=unit.g.worldToLocal(shoulder.clone()),wLocal=unit.g.worldToLocal(wrist.clone()),sign=Math.sign(sLocal.x)|| (side==='Left'?-1:1);
 let pole=elbow.clone().sub(shoulder);pole.addScaledVector(axis,-pole.dot(axis));
 if(pole.lengthSq()<1e-12){pole=new T.Vector3(0,-1,0).applyQuaternion(body);pole.addScaledVector(axis,-pole.dot(axis));if(pole.lengthSq()<1e-12){pole.set(1,0,0).applyQuaternion(body);pole.addScaledVector(axis,-pole.dot(axis));}}
 pole.normalize();const across=new T.Vector3().crossVectors(axis,pole).normalize(),desiredAxis=new T.Vector3(-1,0,0).applyQuaternion(weaponWorld).normalize();
 const grip=()=>fitMechanicalGrip(T,{fore:p.fore,hand:p.hand,rest,basis,weaponWorld,maxWrist,maxForearmTwist});
 const previousSolve=rig.mechanics.lastSolve;
 let best=null,rejected=0;
 for(let i=0;i<24;i++){
  restore();const angle=i*2*Math.PI/24,hint=pole.clone().multiplyScalar(Math.cos(angle)).addScaledVector(across,Math.sin(angle)).applyQuaternion(inverse);
  solveMechanicalArm(T,unit,rig,{...pose,palm:false,hand:wLocal.toArray(),elbowPole:hint.toArray()},side);
  const e=p.fore.getWorldPosition(new T.Vector3()),w=p.hand.getWorldPosition(new T.Vector3()),local=unit.g.worldToLocal(e.clone());
  // Forward is chassis -Z. Derive side from the actual shoulder, not its name.
  if(local.z>sLocal.z+.25*upper||sign*local.x<Math.min(sign*sLocal.x,sign*wLocal.x)-.2*upper||w.distanceTo(wrist)>1e-6||isCandidateLegal&&!isCandidateLegal({shoulder:shoulder.clone(),elbow:e.clone(),wrist:w.clone(),side,upper,lower})) {rejected++;continue;}
  const fit=grip(),actualAxis=new T.Vector3(-1,0,0).applyQuaternion(fit.actualWorld).normalize(),axisError=actualAxis.angleTo(desiredAxis),displacement=e.distanceTo(elbow)/Math.max(upper,1e-9),score=axisError+Math.max(0,displacementWeight)*displacement;
  if(!best||score<best.score-1e-10)best={...fit,axisError,score,candidate:i,elbowDisplacement:displacement,lastSolve:rig.mechanics.lastSolve,quaternions:[p.arm,p.fore,p.hand].map(b=>b.quaternion.clone())};
 }
 if(best){[p.arm,p.fore,p.hand].forEach((b,i)=>b.quaternion.copy(best.quaternions[i]));unit.g.updateMatrixWorld(true);delete best.quaternions;rig.mechanics.lastSolve=best.lastSolve;delete best.lastSolve;return {...best,candidates:24,rejected,fallback:false};}
 restore();rig.mechanics.lastSolve=previousSolve;const fit=grip(),axisError=new T.Vector3(-1,0,0).applyQuaternion(fit.actualWorld).angleTo(desiredAxis);
 return {...fit,axisError,candidates:24,rejected,fallback:true,candidate:null};
}
