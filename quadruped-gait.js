/* Four rigid three-joint legs: world-space planted soles, finite swing and analytic IK. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.QuadrupedGait=factory()})(globalThis,function(){
 'use strict';
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=p=>p*p*p*(p*(p*6-15)+10),TAU=Math.PI*2;
 function create(T,rig,body,options={}){
  const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),keys=Object.keys(rig.legs),position=rig.skin?.geometry.attributes.position,indices=rig.skin?.geometry.attributes.skinIndex;
  body.updateMatrixWorld(true);const previous=body.getWorldPosition(V()),previousQ=body.getWorldQuaternion(Q()),delta=V(),velocity=V(),at=V(),flat=Q(),rootQ=Q(),rotation=Q(),axis=V().set(0,0,1),up=V().set(0,1,0),feet=[];
  for(const key of keys){const l=rig.legs[key],soleWorld=V(),offset=V();
   if(l.ankleContact)l.foot.getWorldPosition(soleWorld);
   else{
    const index=rig.skin.skeleton.bones.indexOf(l.foot),bounds=new T.Box3(),p=V();
    for(let i=0;i<position.count;i++)if(indices.getX(i)===index)bounds.expandByPoint(p.fromBufferAttribute(position,i));
    const sole=V();let count=0;for(let i=0;i<position.count;i++)if(indices.getX(i)===index&&position.getY(i)<bounds.min.y+.03){sole.add(p.fromBufferAttribute(position,i));count++}sole.divideScalar(count||1);sole.y=bounds.min.y;
    rig.walker.localToWorld(soleWorld.copy(sole));l.foot.worldToLocal(offset.copy(soleWorld));
   }
   const nominal=body.worldToLocal(soleWorld.clone()),hip=rig.walker.localToWorld(l.thigh.position.clone());body.worldToLocal(hip);
   if(!l.ankleContact){
    // Pull the landing point slightly under the chassis.
    nominal.x+=(hip.x-nominal.x)*.30;nominal.z+=(hip.z-nominal.z)*.30;
   }
   const restRotation=l.ankleContact?previousQ.clone().invert().multiply(l.foot.getWorldQuaternion(Q())):rig.pivot.quaternion;
   const upper=l.shin.position.clone().applyQuaternion(l.thighRest),lower=l.foot.position.clone().applyQuaternion(l.shinRest),pole=l.pole??upper.clone();
   feet.push({key,...l,restRotation,baseY:nominal.y,nominal,offset,upper,lower,upperUnit:upper.clone().normalize(),lowerUnit:lower.clone().normalize(),pole,length1:upper.length(),length2:lower.length(),scale:l.foot.getWorldScale(V()),anchor:V(),start:V(),end:V(),goal:V(),anchorQ:Q(),startQ:Q(),targetQ:Q(),swing:false,initialized:false,phase:l.phase??((key==='FL'||key==='RR')?0:.5),error:0});
  }
  let phase=0,initialized=false,lastSpeed=0,yawRate=0;const duty=options.duty??.58,turnRadius=Math.max(...feet.map(f=>Math.hypot(f.nominal.x,f.nominal.z))),hip=V(),target=V(),direction=V(),bend=V(),knee=V(),lower=V(),ankle=V(),offset=V(),parentQ=Q(),tempQ=Q();
  function nominalPoint(f,out,lookAhead=0){out.copy(f.nominal).applyAxisAngle(up,yawRate*lookAhead);body.localToWorld(out);out.addScaledVector(velocity,lookAhead);out.y=f.ankleContact?body.position.y+f.baseY:0;return out}
  function solve(f,goal,footQ){
   offset.copy(f.offset).multiply(f.scale).applyQuaternion(footQ);ankle.copy(goal).sub(offset);rig.walker.worldToLocal(ankle);
   hip.copy(f.thigh.position);target.copy(ankle).sub(hip);const distance=target.length(),reach=clamp(distance,Math.abs(f.length1-f.length2)+1e-5,f.length1+f.length2-1e-5);direction.copy(target).normalize();
   bend.copy(f.pole).addScaledVector(direction,-f.pole.dot(direction));if(bend.lengthSq()<1e-8)bend.set(0,0,1).addScaledVector(direction,-direction.z);bend.normalize();
   const along=(f.length1*f.length1-f.length2*f.length2+reach*reach)/(2*reach),height=Math.sqrt(Math.max(0,f.length1*f.length1-along*along));knee.copy(hip).addScaledVector(direction,along).addScaledVector(bend,height);
   f.thigh.quaternion.setFromUnitVectors(f.upperUnit,target.copy(knee).sub(hip).normalize()).multiply(f.thighRest);
   lower.copy(hip).addScaledVector(direction,reach).sub(knee).applyQuaternion(tempQ.copy(f.thigh.quaternion).invert()).normalize();
   f.shin.quaternion.setFromUnitVectors(f.lowerUnit,lower).multiply(f.shinRest);f.thigh.updateWorldMatrix(true,true);
   f.shin.getWorldQuaternion(parentQ);f.foot.quaternion.copy(parentQ.invert().multiply(footQ));f.foot.updateWorldMatrix(true,false);
   at.copy(f.offset);f.foot.localToWorld(at);f.error=at.distanceTo(goal);
  }
  function update(dt,time,stride=5.6){dt=clamp(Number.isFinite(dt)?dt:0,0,.1);body.updateMatrixWorld(true);body.getWorldPosition(at);body.getWorldQuaternion(rootQ);delta.copy(at).sub(previous);const distance=delta.length(),turn=rootQ.angleTo(previousQ),teleport=initialized&&distance>Math.max(4,lastSpeed*dt*3+.5);
   tempQ.copy(previousQ).invert().multiply(rootQ);const turnAngle=2*Math.atan2(tempQ.y,tempQ.w);yawRate=dt>0?Math.atan2(Math.sin(turnAngle),Math.cos(turnAngle))/dt:0;velocity.copy(delta).multiplyScalar(dt>0?1/dt:0);const effective=distance+turn*turnRadius,moving=effective>.001;
   if(!initialized||teleport){phase=0;for(const f of feet)f.initialized=false;initialized=true;velocity.set(0,0,0);yawRate=0}else if(moving)phase=(phase+Math.min(.4,effective/stride))%1;else if((phase>.08&&phase<.5)||phase>.58)phase=(phase+dt*1.5)%1;
   lastSpeed=velocity.length();previous.copy(at);previousQ.copy(rootQ);
   options.onPhase?.(phase,dt);
   rig.walker.position.y=rig.restY+(options.hipDrop??0)+(moving?.018*Math.sin(phase*TAU*2):.006*Math.sin(time*1.3));rig.walker.updateWorldMatrix(true,true);
   const speed=Math.max(velocity.length(),effective/Math.max(dt,.001)),cycle=stride/Math.max(2,speed);
   for(const f of feet){flat.copy(rootQ).multiply(f.restRotation);const p=(phase+f.phase)%1,wantsSwing=p>=duty;
    if(!f.initialized){nominalPoint(f,f.anchor);f.anchorQ.copy(flat);f.startQ.copy(flat);f.targetQ.copy(flat);f.initialized=true;f.swing=false}
    if(wantsSwing&&!f.swing){f.start.copy(f.anchor);nominalPoint(f,f.end,Math.min(.55,cycle*(1-duty+duty*.5)));f.startQ.copy(f.anchorQ);f.swing=true}
    if(f.swing&&wantsSwing){const t=(p-duty)/(1-duty),w=smooth(t);f.goal.lerpVectors(f.start,f.end,w);f.goal.y+=16*t*t*(1-t)*(1-t)*(options.lift??.75);f.targetQ.copy(f.startQ).slerp(flat,w).multiply(rotation.setFromAxisAngle(axis,Math.sin(t*Math.PI)*.10));}
    else{if(f.swing){f.anchor.copy(f.end);f.anchorQ.copy(flat);f.swing=false}f.goal.copy(f.anchor);f.targetQ.copy(f.anchorQ)}
   }
   if(options.keepReach){
    // Give the pelvis enough room to turn without pulling a planted ankle
    // beyond the straight-leg limit.
    const scale=rig.walker.getWorldScale(at).y;
    let drop=0;
    for(const f of feet){
     f.thigh.getWorldPosition(hip);
     ankle.copy(f.goal).sub(offset.copy(f.offset).multiply(f.scale).applyQuaternion(f.targetQ));
     target.copy(hip).sub(ankle);
     const reach=(f.length1+f.length2)*scale-.01;
     const vertical=Math.sqrt(Math.max(0,reach*reach-target.x*target.x-target.z*target.z));
     drop=Math.max(drop,target.y-vertical);
    }
    rig.walker.position.y-=Math.min(.06,drop/scale);
    rig.walker.updateWorldMatrix(true,true);
   }
   for(const f of feet)solve(f,f.goal,f.targetQ);
   body.updateMatrixWorld(true);rig.skin?.skeleton.update();rig.gait=phase*TAU;
  }
  return {update,reset:()=>{initialized=false},feet,state:()=>({phase,feet:feet.map(f=>({key:f.key,swing:f.swing,error:f.error,goal:f.goal.toArray()}))})};
 }
 return {create};
});
