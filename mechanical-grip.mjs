// Fit an attainable grip to an already solved chain. Never rebuild its elbow.
// weaponWorld is the requested weapon quaternion; basis maps weapon to hand.
export function fitMechanicalGrip(T,{fore,hand,rest,basis,weaponWorld,maxWrist=.55,maxForearmTwist=1.35,axisOnly=false}){
 fore.updateWorldMatrix(true,true);
 const current=fore.getWorldQuaternion(new T.Quaternion()).normalize();
 // A blade's axial roll is free. Fit its cutting direction from the neutral
 // wrist frame, so crossing an arbitrary +/-PI weapon roll cannot flip a cuff.
 if(axisOnly){const neutral=current.clone().multiply(rest).multiply(basis.clone().invert()),axis=new T.Vector3(-1,0,0),from=axis.clone().applyQuaternion(neutral),to=axis.applyQuaternion(weaponWorld);weaponWorld=new T.Quaternion().setFromUnitVectors(from,to).multiply(neutral).normalize();}
 const wantedHand=weaponWorld.clone().multiply(basis).normalize();
 const goalFore=wantedHand.clone().multiply(rest.clone().invert()),delta=current.clone().invert().multiply(goalFore).normalize();
 // R*S*p is invariant under a local rotation about S*p, including nonuniform
 // forearm scale. Twisting about unscaled p would move the wrist in that case.
 const axis=hand.position.clone().multiply(fore.scale),twist=new T.Quaternion();
 let requestedForearmTwistAngle=0,forearmTwistAngle=0;
 if(axis.lengthSq()>1e-16){
  axis.normalize();const projection=delta.x*axis.x+delta.y*axis.y+delta.z*axis.z;
  const lengthSq=projection*projection+delta.w*delta.w;
  // A pure half-turn swing has no defined axial twist. Identity is a finite,
  // deterministic choice, independent of the sign representation of delta.
  if(lengthSq>1e-12){
   requestedForearmTwistAngle=2*Math.atan2(projection,delta.w);
   if(requestedForearmTwistAngle>Math.PI)requestedForearmTwistAngle-=2*Math.PI;
   if(requestedForearmTwistAngle<-Math.PI)requestedForearmTwistAngle+=2*Math.PI;
   // The two signed half-turns describe the same rotation. Choose +PI.
   if(Math.abs(Math.abs(requestedForearmTwistAngle)-Math.PI)<1e-12)requestedForearmTwistAngle=Math.PI;
   const twistLimit=Math.max(0,Math.min(Math.PI,Number.isFinite(maxForearmTwist)?maxForearmTwist:1.35));
   forearmTwistAngle=T.MathUtils.clamp(requestedForearmTwistAngle,-twistLimit,twistLimit);
   twist.setFromAxisAngle(axis,forearmTwistAngle);
  }
 }
 // Apply only local axial rotation: the forearm origin and wrist stay fixed.
 fore.quaternion.multiply(twist).normalize();fore.updateWorldMatrix(false,true);
 const aligned=fore.getWorldQuaternion(new T.Quaternion()).normalize();
 const requested=aligned.clone().invert().multiply(wantedHand).normalize();
 // Choose one quaternion hemisphere, including the exact half-turn tie.
 const relative=rest.clone().invert().multiply(requested),components=[relative.w,relative.x,relative.y,relative.z];
 const first=components.find(value=>Math.abs(value)>1e-12)||1;
 if(first<0)requested.set(-requested.x,-requested.y,-requested.z,-requested.w);
 const requestedAngle=rest.angleTo(requested);
 const limit=Math.max(0,Math.min(Math.PI,Number.isFinite(maxWrist)?maxWrist:.55));
 hand.quaternion.copy(rest).slerp(requested,requestedAngle>1e-12?Math.min(1,limit/requestedAngle):1).normalize();
 hand.updateWorldMatrix(false,true);
 const actualWorld=hand.getWorldQuaternion(new T.Quaternion()).multiply(basis.clone().invert()).normalize();
 return {actualWorld,requestedWristAngle:requestedAngle,wristAngle:rest.angleTo(hand.quaternion),wristLimited:requestedAngle>limit+1e-10,orientationError:actualWorld.angleTo(weaponWorld),requestedForearmTwistAngle,forearmTwistAngle};
}
