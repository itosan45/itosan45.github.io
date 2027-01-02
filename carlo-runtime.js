/* Carlo keeps the proven Kestrel skeleton; his attacks and staging are separate. */
(function(){
 'use strict';let film=null;
 const pilot='カルロ中尉',clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));

 // 2026-12-31 user approved v7: dual-saber slash x2 -> crouch coil -> fast
 // somersault kick -> sharp spin kick knockback (generated-video timing,
 // elbow-pole IK so the saber arms do not fold backward). Ground only;
 // space keeps the normal melee. Both arms must be alive to start.
 // 2027-01-01 candidate B+A (user approved to proceed): coil shortened by
 // 0.30s (hits 2.53->2.23 / 2.93->2.63, total 3.9->3.6s) plus a stepping-in
 // track during the coil (see runCombo). Damage split unchanged (220 total).
 const COMBO_HITS=[[.70,.22,7.5,4],[1.33,.22,7.5,4],[2.23,.24,8.5,7],[2.63,.32,8.5,7]];
 function comboPose(u,c,realT){
  let t=realT;{const W=[[0,0],[.55,.4],[.85,.75],[1.15,.9],[1.5,1.25],[1.6,1.25],[2.05,1.78],[2.28,2.02],[2.75,2.62],[3.2,3.12],[3.6,3.72]];
   let w=W[W.length-1][1];for(let i=1;i<W.length;i++){if(t<=W[i][0]){const a=W[i-1],b=W[i];w=a[1]+(b[1]-a[1])*((t-a[0])/(b[0]-a[0]));break}}t=w}
  const r=u.g.userData.skinnedLegion;if(!r?.skin?.skeleton)return;
  const seg=(a,b)=>clamp((t-a)/(b-a)),S=x=>{x=clamp(x);return x*x*x*(x*(x*6-15)+10)},bump=(a,b)=>{const s=Math.sin(Math.PI*seg(a,b));return s*s};
  const KEYS=keys=>{if(t<=keys[0][0])return keys[0].slice(1);
   for(let i=1;i<keys.length;i++){if(t<=keys[i][0]){const a=keys[i-1],b=keys[i],k=S((t-a[0])/(b[0]-a[0]));
    return [a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k,a[3]+(b[3]-a[3])*k]}}
   return keys[keys.length-1].slice(1)};
  const wind=S(seg(0,.4))*(1-S(seg(.4,.75))),slash1=S(seg(.4,.75)),slash2=S(seg(.9,1.25));
  const crouch=S(seg(1.25,1.72))*(1-S(seg(1.78,2.02))),kick=S(seg(1.78,2.02)),flip=S(seg(2.02,2.62));
  const land=S(seg(2.62,3.12)),recover=S(seg(3.12,3.72)),air=bump(1.78,3.12);
  const bodyK=KEYS([[0,0,0,3.3],[.4,0,-.55,3.05],[.7,0,-.8,1.85],[.9,0,-.85,1.65],[1.18,0,-.9,.85],[1.45,0,-1.05,.95],[1.72,0,-1.25,1.05],[1.78,0,-1.2,1.0],[1.9,0,.1,.0],[2.02,0,1.5,-.2],[2.62,0,2.6,-.6],[3.12,0,0,2.3],[3.72,0,0,2.3]]);
  const footR=KEYS([[0,1.75,.95,3.7],[.4,1.95,.95,4.05],[.55,1.85,1.5,2.6],[.7,1.65,.95,1.05],[1.45,1.65,.95,1.05],[1.6,1.55,1.15,1.2],[1.72,1.5,.95,1.25],[1.78,1.5,.95,1.25],[1.9,.9,3.4,-1.9],[2.02,-.1,6.3,-4.7],[2.9,1.2,2.2,1.9],[3.12,1.7,.95,2.7],[3.72,1.7,.95,2.7]]);
  const footL=KEYS([[0,-1.75,.95,3.7],[.4,-1.95,.95,2.55],[.7,-1.95,.95,2.55],[.95,-1.9,1.45,1.4],[1.18,-1.65,.95,.15],[1.45,-1.65,.95,.15],[1.6,-1.55,1.1,.25],[1.72,-1.5,.95,.35],[1.9,-1.7,.95,.1],[2.02,-2.35,2.6,-.55],[2.9,-1.9,2.0,.9],[3.12,-1.7,.95,1.7],[3.72,-1.7,.95,1.7]]);
  const handR=KEYS([[0,1.2,5.2,-1.0],[.4,2.0,7.8,-1.6],[.7,.3,5.3,-1.6],[.9,.6,5.4,-1.8],[1.18,1.9,5.3,-.6],[1.45,2.0,4.9,-.4],[1.72,2.0,4.3,-.2],[1.9,2.0,5.8,-1.2],[2.02,2.0,7.7,-1.2],[2.9,2.0,6.4,-1.5],[3.12,1.9,5.6,-.7],[3.72,1.7,5.4,-.5]]);
  const handL=KEYS([[0,-1.2,5.2,-1.0],[.4,-1.9,4.7,-.5],[.7,-2.0,4.9,-.7],[.9,-2.0,7.6,-1.6],[1.18,0.0,5.4,-2.0],[1.45,-1.6,4.9,-.6],[1.72,-2.0,4.3,-.2],[1.9,-1.9,5.8,-1.2],[2.02,.4,7.8,-2.7],[2.9,-1.8,6.4,-1.5],[3.12,-1.9,5.6,-.7],[3.72,-1.7,5.4,-.5]]);
  // Stepping-in read for the coil track: each foot plants (world-still,
  // 70% of a 2.4m stride cycle) then swings forward with a lift (30%),
  // offset along the track direction, so the anchor travel does not read
  // as both feet sliding. Fades in over the first 0.5m and out with kick.
  if(c.trackDist>0){const env=Math.min(1,c.trackDist/.5)*(1-kick);
   if(env>0){const phase=c.trackDist/2.4;
    const stepFoot=(foot,off)=>{const q=(phase+off)%1;let s,lift=0;
     if(q<.7)s=.84-(q/.7)*1.68;else{const k=S((q-.7)/.3);s=-.84+1.68*k;lift=Math.sin(Math.PI*(q-.7)/.3)*.55}
     foot[0]+=(c.trackRight||0)*s*env;foot[2]-=(c.trackFwd??1)*s*env;foot[1]+=lift*env};
    stepFoot(footR,0);stepFoot(footL,.5)}}
  // Harness local frame: forward=-z, right=+x, body starts at z=3.3.
  const W=(x,y,z)=>c.anchor.clone().addScaledVector(c.right,x).addScaledVector(c.forward,3.3-z).add(new V(0,c.groundY+y,0));
  u.g.position.copy(W(0,0,bodyK[2]));u.g.position.y=c.groundY+bodyK[1]+(t>=2.02&&t<2.62?air*1.8:0);
  u.g.rotation.set(0,Math.atan2(-c.forward.x,-c.forward.z),0);
  const pitch=-Math.PI*2*flip;
  if(t>=2.02&&t<3.12){r.carrier.rotation.x=pitch;r.carrier.position.set(0,5.0*(1-Math.cos(pitch)),-5.0*Math.sin(pitch))}
  else{r.carrier.rotation.x=0;r.carrier.position.set(0,0,0)}
  const raiseR=S(seg(0,.4))*(1-slash1),raiseL=S(seg(.5,.9))*(1-slash2);
  const rightShoulder=-2.6*raiseR+2.3*slash1*(1-slash2)-1.3*slash2*(1-kick)-.8*kick-.9*crouch;
  const rightElbow=-.7*raiseR+.1*slash1*(1-slash2)-.6*slash2*(1-kick)-.5*kick-.8*crouch;
  const leftShoulder=.5*slash1*(1-S(seg(.5,.9)))-2.5*raiseL+2.1*slash2*(1-kick)-.8*kick-.9*crouch;
  const leftElbow=-.6*slash1*(1-S(seg(.5,.9)))-.7*raiseL+.1*slash2*(1-kick)-.5*kick-.8*crouch;
  const airArm=S(seg(1.9,2.02))*(1-S(seg(2.85,3.12)));
  legionRigModule.applyCinematicPose(u,{
   torsoLean:.35*wind+.5*slash1*(1-slash2)+.45*slash2*(1-kick)+.5*crouch+.15*(c.trackK||0)*crouch-.2*kick*(1-flip)+.3*land*(1-recover),
   hipYaw:.25*wind-.35*slash1*(1-slash2)+.3*slash2*(1-kick)-.3*kick,
   torsoYaw:.55*wind-1.0*slash1*(1-slash2)+.9*slash2*(1-kick)-.45*kick,
   leftKnee:.18,rightKnee:.18,step:0,headPitch:-.15*slash1-.1*kick,
   leftShoulder:leftShoulder*airArm,rightShoulder:rightShoulder*airArm,leftElbow:leftElbow*airArm,rightElbow:rightElbow*airArm});
  const bone=n=>r.skin.skeleton.getBoneByName(n);
  const aimBone=(joint,child,targetPos)=>{u.g.updateMatrixWorld(true);
   const jp=joint.getWorldPosition(new V()),cp=child.getWorldPosition(new V());
   const a=cp.sub(jp).normalize(),b=targetPos.clone().sub(jp).normalize();
   const D=new THREE.Quaternion().setFromUnitVectors(a,b);
   const pw=joint.parent.getWorldQuaternion(new THREE.Quaternion());
   joint.quaternion.copy(pw.clone().invert().multiply(D).multiply(pw).multiply(joint.quaternion));
   u.g.updateMatrixWorld(true)};
  const ikArm=(side,handKey)=>{const sh=bone(side+'Arm'),el=bone(side+'ForeArm'),ha=bone(side+'Hand');if(!sh||!el||!ha)return;
   u.g.updateMatrixWorld(true);
   const Sp=sh.getWorldPosition(new V()),E0=el.getWorldPosition(new V()),H0=ha.getWorldPosition(new V());
   const L1=Sp.distanceTo(E0),L2=E0.distanceTo(H0);
   let T=W(handKey[0],handKey[1],handKey[2]+bodyK[2]);
   const toT=T.clone().sub(Sp);let d=toT.length();const dMax=.94*(L1+L2),dMin=1.1;
   if(d>dMax||d<dMin){T=Sp.clone().add(toT.normalize().multiplyScalar(Math.max(dMin,Math.min(dMax,d))));d=T.distanceTo(Sp)}
   const dir=T.clone().sub(Sp).normalize();
   const a=(L1*L1-L2*L2+d*d)/(2*d),h=Math.sqrt(Math.max(L1*L1-a*a,0));
   const pole=c.right.clone().multiplyScalar(side==='Right'?1.0:-1.0).add(new V(0,-.6,0)).addScaledVector(c.forward,-1.2);
   const perp=pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
   const E=Sp.clone().add(dir.clone().multiplyScalar(a)).add(perp.multiplyScalar(h));
   aimBone(sh,el,E);aimBone(el,ha,T)};
  if(t<2.02||t>=2.85){ikArm('Right',handR);ikArm('Left',handL)}
  const setBlade=(holder,side,dir)=>{if(!holder||!r.handGrips?.[side])return;const hand=bone(side+'Hand');if(!hand)return;
   const gripW=hand.localToWorld(r.handGrips[side].point.clone());
   holder.quaternion.setFromUnitVectors(new V(-1,0,0),dir.clone().normalize());
   holder.position.copy(u.g.worldToLocal(gripW)).sub(holder.userData.grip.clone().multiply(holder.scale).applyQuaternion(holder.quaternion))};
  const lerpDir=(a,b,k)=>new V(...a).lerp(new V(...b),k);
  const dirR=lerpDir([.9,-.5,-.3],[.55,.9,-.2],raiseR).lerp(new V(-.9,-.35,-.75),slash1*(1-slash2)).lerp(new V(.9,-.5,-.3),slash2).lerp(new V(.8,-.6,.6),crouch);
  const dirL=lerpDir([-.9,-.5,-.3],[-.55,.9,-.2],raiseL).lerp(new V(.85,-.45,-.85),slash2*(1-kick)).lerp(new V(-.8,-.6,.6),crouch).lerp(new V(-.6,-.3,-.7),kick);
  bone('RightHand')?.rotateX(-.8*slash1*(1-slash2)+.5*raiseR);
  bone('LeftHand')?.rotateX(-.8*slash2*(1-kick)+.5*raiseL);
  u.g.updateMatrixWorld(true);
  setBlade(r.equipment?.saber,'Right',dirR);setBlade(r.offhandWeapon,'Left',dirL);
  const ikLeg=(side,target)=>{const up=bone(side+'UpLeg'),lo=bone(side+'Leg'),ft=bone(side+'Foot');if(!up||!lo||!ft)return;
   const T=W(target[0],target[1],target[2]);
   for(let it=0;it<16;it++){for(const j of [lo,up]){u.g.updateMatrixWorld(true);
     const jp=j.getWorldPosition(new V()),fp=ft.getWorldPosition(new V());
     const a=fp.sub(jp),b=T.clone().sub(jp);if(a.lengthSq()<1e-6||b.lengthSq()<1e-6)continue;
     const axis=new V().crossVectors(a,b);if(axis.lengthSq()<1e-8)continue;axis.normalize();
     let ang=Math.acos(Math.max(-1,Math.min(1,a.clone().normalize().dot(b.clone().normalize()))));
     ang=Math.min(ang,.45);const D=new THREE.Quaternion().setFromAxisAngle(axis,ang);
     const pw=j.parent.getWorldQuaternion(new THREE.Quaternion());
     j.quaternion.copy(pw.clone().invert().multiply(D).multiply(pw).multiply(j.quaternion))}}
   u.g.updateMatrixWorld(true)};
  if(t<2.02||t>=2.85){ikLeg('Right',footR);ikLeg('Left',footL)}
  else{const kickUp=bump(1.78,2.25);
   bone('RightUpLeg')?.rotateX(-2.1*kickUp-.7*bump(2.02,2.62));
   bone('RightLeg')?.rotateX(.9*bump(2.02,2.62)+.3*kickUp);
   bone('LeftUpLeg')?.rotateX(.55*air);bone('LeftLeg')?.rotateX(.8*air)}
  u.g.updateMatrixWorld(true);r.skin.skeleton.update();
  // 2027-01-02 user: every machine's melee draws the big arc. Carlo's combo
  // bypassed the shared trail (sparks only), so feed both saber slashes to
  // the same melee-effects ribbon as normal melee. Cosmetic only: contact,
  // damage and spark/sound timing are unchanged.
  if(typeof meleeEffects!=='undefined'&&meleeEffects&&legionRigModule?.meleeBlade){
   if(t>=.35&&t<=.9){const b=legionRigModule.meleeBlade(u,5);if(b)meleeEffects.trace(c.arcR??={},1,b,{weapon:5,style:'carlo'})}
   if(t>=.85&&t<=1.4){const b=legionRigModule.meleeBlade(u,5,'offhand');if(b)meleeEffects.trace(c.arcL??={},2,b,{weapon:5,style:'carlo'})}
   // 2027-01-02 user: the somersault kick gets an arc too, light blue to
   // read apart from the white saber arcs, and no flame on the foot. The
   // ribbon follows the kicking (right) leg hip->foot through the rise
   // and flip (warped t 1.78-2.62, covering kick hits 3 and 4).
   if(t>=1.78&&t<=2.62){const hip=bone('RightUpLeg'),foot=bone('RightFoot');
    if(hip&&foot)meleeEffects.trace(c.arcK??={},3,
     {hilt:hip.getWorldPosition(new V()),tip:foot.getWorldPosition(new V())},
     {weapon:5,style:'carlo-kick'})}
  }
 }
 function comboHit(u,c,index){
  const [,fraction,reach,height]=COMBO_HITS[index];
  const to=player.g.position.clone().sub(u.g.position),flat=Math.hypot(to.x,to.z);
  if(player.dead||health<=0||flat>reach||Math.abs(to.y)>height)return false;
  if(flat>.01&&c.forward.dot(to.clone().setY(0).normalize())<.3)return false;
  if(typeof meleeEvading==='function'&&meleeEvading(player))return false;
  if(typeof segmentWorldHit==='function'&&segmentWorldHit(u.g.position.clone().add(new V(0,5,0)),partPoint(player,'torso'),player.id))return false;
  const amount=(auto?27:220)*fraction;
  indirectHit(amount,player.g.position.clone(),9,u.g.position,'torso');
  if(typeof meleeImpact==='function')meleeImpact(partPoint(player,'torso'),c.forward,{weapon:5,style:'saber'},{});
  sfx(index<2?'saberHit':'thud',player.g.position);
  if(index===3&&health>0&&!isSpace()){player.meleeKnock=c.forward.clone().multiplyScalar(44);player.meleeRestUntil=Math.max(player.meleeRestUntil||0,time+.8)}
  return true;
 }
 function runCombo(u,dt,anger){
  const c=u.carloCombo;if(!c)return false;
  if(u.dead||u.fx||u.withdrawing||isSpace()||u.parts.right.hp<=0||u.parts.left.hp<=0||u.hitReact?.kind==='knockdown'||player.g.position.distanceTo(u.g.position)>55){
   const r=u.g.userData.skinnedLegion;if(r?.carrier){r.carrier.rotation.x=0;r.carrier.position.set(0,0,0)}
   u.carloCombo=null;u.cd=Math.max(u.cd,.6);return false}
  c.t+=dt;u.state='CARLO / COMBO';u.aimTarget=player;
  // Candidate B: stepping-in track during the shortened coil only
  // (real 1.60-2.05s). Weaker than normal melee tracking (40m/s, 8m):
  // speed cap 12m/s, total cap 6.0m, turn cap 100deg/s, and it only
  // closes until the anchor is 7.75m from the player (body gap ~5.5m
  // mid-coil), so a stationary/close player is never overshot and a
  // quick-boost evade (17m+) still escapes outright. Walking (10m/s)
  // no longer clears the kick-up, but can still shed the spin kick.
  c.trackK=c.trackK||0;
  if(c.t>=1.60&&c.t<=2.05&&dt>0){
   const to=player.g.position.clone().sub(c.anchor);to.y=0;const dist=to.length();
   if(dist>.01){const dir=to.clone().divideScalar(dist);
    const cur=Math.atan2(c.forward.x,c.forward.z),want=Math.atan2(dir.x,dir.z);
    let diff=want-cur;while(diff>Math.PI)diff-=Math.PI*2;while(diff<-Math.PI)diff+=Math.PI*2;
    const na=cur+clamp(diff,-1.745*dt,1.745*dt);
    c.forward.set(Math.sin(na),0,Math.cos(na));c.right.set(-c.forward.z,0,c.forward.x);
    const excess=dist-7.75;
    if(excess>0&&(c.trackDist||0)<6){
     const move=Math.min(12*dt,excess,6-(c.trackDist||0)),prev=c.anchor.clone();
     c.anchor.addScaledVector(dir,move);
     if(typeof resolveWorldCollision==='function')resolveWorldCollision(c.anchor,3.7,prev);
     const limits=arena();for(const axis of ['x','z'])c.anchor[axis]=clamp(c.anchor[axis],limits[axis][0]+12,limits[axis][1]-12);
     c.trackDist=(c.trackDist||0)+c.anchor.distanceTo(prev);
     c.trackRight=dir.dot(c.right);c.trackFwd=dir.dot(c.forward);
     c.trackK=Math.min(1,c.trackK+dt*6);
    }else c.trackK=Math.max(0,c.trackK-dt*6);
   }
   c.groundY=mapLayout.terrain?.height(c.anchor.x,c.anchor.z)??c.groundY;
  }else c.trackK=Math.max(0,c.trackK-dt*6);
  u.g.rotation.y=Math.atan2(-c.forward.x,-c.forward.z);
  locomotion(u,0,false,false,dt);
  comboPose(u,c,c.t);
  COMBO_HITS.forEach((hit,i)=>{if(!c.done.has(i)&&c.t>=hit[0]){c.done.add(i);if(comboHit(u,c,i))c.hits++}});
  if(c.t>=3.6){u.carloCombo=null;u.cd=1.15-anger*.5;u.comboCd=9-anger*3;locomotion(u,0,false,false,dt)}
  return true;
 }
 function ai(u,dt){
  if(film||u.withdrawing)return;u.carloClock=(u.carloClock||0)+dt;u.cd-=dt;u.aimTarget=player;
  const old=u.g.position.clone(),delta=player.g.position.clone().sub(old);if(!isSpace())delta.y=0;const distance=delta.length(),forward=delta.clone().normalize(),side=new V(-forward.z,0,forward.x),anger=1-clamp(u.hp/u.max),speed=32+anger*24;
  u.bossPhase=anger>.7?3:anger>.4?2:1;u.g.rotation.y=Math.atan2(-forward.x,-forward.z);u.state='CARLO / '+(u.bossPhase===3?'BERSERK':'ASSAULT');
  if(u.melee){u.carloMelee=true;locomotion(u,0,isSpace(),isSpace(),dt);return}
  if(u.carloMelee){u.carloMelee=false;u.cd=1.15-anger*.5}
  u.comboCd=(u.comboCd??6)-dt;
  if(u.carloCombo){runCombo(u,dt,anger);return}
  const flatDist=Math.hypot(delta.x,delta.z),heightDiff=player.g.position.y-u.g.position.y;
  if(!isSpace()&&u.cd<=0&&u.comboCd<=0&&u.parts.right.hp>0&&u.parts.left.hp>0&&flatDist>=5.5&&flatDist<=9.5&&heightDiff>=-2&&heightDiff<=6&&u.g.userData.skinnedLegion?.skin?.skeleton){
   u.dualWield=true;u.dualMeleeOnly=true;u.g.userData.selectedWeapon=5;legionRigModule?.setEquipmentWeapon(u,5);
   u.carloCombo={t:0,anchor:old.clone(),forward:forward.clone().setY(0).normalize(),right:side.clone(),groundY:u.g.position.y,done:new Set(),hits:0,trackDist:0,trackK:0,trackRight:0,trackFwd:1};
   u.attacksFired++;sfx('saberSwing',u.g.position);runCombo(u,0,anger);return}
  if(distance<16&&u.cd<=0){if(beginMelee(u,player,5)){u.attacksFired++;u.cd=1.3-anger*.55;return}}
  // 2026-12-30 user (real device): Carlo only ever closed in for melee and never shot.
  // At range he now fires the same beam burst the other aces use while he approaches;
  // inside melee range the sabers stay his answer, and a dead right arm means no shots
  // (2026-12-31 audit: the burst continuation must also stop, not just the burst start).
  u.shotCd=(u.shotCd??2.2)-dt;
  if(u.burstLeft>0){if(u.parts.right.hp<=0)u.burstLeft=0;else{u.burstTimer-=dt;if(u.burstTimer<=0&&typeof aceBolt==='function'){aceBolt(u,player.g.position.clone().add(new V(0,4,0)),(Math.random()-.5)*.02,u.bossPhase);u.burstLeft--;u.burstTimer=.16}}}
  if(distance>=28&&distance<220&&u.shotCd<=0&&u.parts.right.hp>0){u.burstLeft=u.bossPhase===3?5:3;u.burstTimer=0;u.shotCd=2.8-anger*.9;u.attacksFired++;sfx('beam',u.g.position)}
  const rush=distance>25&&u.carloClock%3.3<1.1,direction=forward.clone().multiplyScalar(distance>15?1:distance<10?-.45:0).addScaledVector(side,Math.sin(u.carloClock*1.6)*(distance<45?.65:.22));if(direction.length()>1)direction.normalize();
  u.g.position.addScaledVector(direction,dt*speed*(rush?1.35:1));resolveWorldCollision(u.g.position,3.7,old);const limits=arena();for(const axis of ['x','z'])u.g.position[axis]=clamp(u.g.position[axis],limits[axis][0]+12,limits[axis][1]-12);
  if(isSpace()){u.g.position.y+=clamp(player.g.position.y-u.g.position.y,-speed*.7*dt,speed*.7*dt);u.g.position.y=clamp(u.g.position.y,limits.y[0]+12,limits.y[1]-12)}else u.g.position.y=mapLayout.terrain?.height(u.g.position.x,u.g.position.z)??0;
  u.g.userData.walkSpeed=speed;const axes=locomotionAxes(u,direction);locomotion(u,direction.length(),isSpace()||rush,isSpace(),dt,axes.strafe,axes.forward);
  if(rush)legionRigModule.applyCinematicPose(u,{torsoLean:.18,hipYaw:.08*Math.sin(u.carloClock*1.6),leftKnee:.25,rightKnee:.35});
  // A disabled sword arm does not make the warrior freeze in a melee request.
  if(u.parts.right.hp<=0&&distance<12&&u.cd<=0){u.cd=1.4;u.attacksFired++;if(!meleeEvading(player)){indirectHit(85,partPoint(player),15,u.g.position);sfx('thud',u.g.position)}}
 }
 function entered(u){play('carlo'+campaignStage,u,()=>{aceIntro=0})} // 2026-12-18: entrance is the in-engine scene only (generated MP4 retired)
 function interceptDamage(u,d,source){
  if(u.frame!=='carlo'||u.carloFinished||film)return false;
  if(campaignStage===9&&u.hp-d<=u.max*.30){u.hp=u.max*.30;u.withdrawing={cinematic:true};releaseMeleeLink(u.melee);u.melee=null;play('carlo9out',u,()=>{u.withdrawing=null;u.retreated=true;u.dead=true;u.destroyedAt=time;u.g.visible=false;kills++;if(target===u)target=null;$('aceHud').style.display='none'});return true}
  if(campaignStage===6&&u.hp-d<=0){u.hp=1;u.withdrawing={cinematic:true};releaseMeleeLink(u.melee);u.melee=null;play('carlo6out',u,()=>{u.withdrawing=null;u.carloFinished=true;u.cinematicDeath=true;damage(u,u.max*10,'torso',source);u.g.visible=false});return true}
  return false;
 }
 function play(id,u,onEnd){
  const origin=u.g.position.clone(),playerStart=player.g.position.clone(),front=playerStart.clone().sub(origin).setY(0).normalize();if(front.lengthSq()<.01)front.set(0,0,1);const side=new V(front.z,0,-front.x),space=isSpace(),escape=id==='carlo9out',death=id==='carlo6out';
  const r={id,u,origin,playerStart,front,side,space,escape,death,t:0,events:new Set(),cam:null};film=r;
  const finish=()=>{if(film!==r)return;film=null;u.g.rotation.z=0;u.g.rotation.x=0;onEnd()};
  if(!StageStory.play(id,{unit:u,frame:dt=>r.t+=dt,pose:()=>pose(r),camera:()=>r.cam,onEnd:finish}))finish();
 }
 function clearGroundCamera(shot,focus,front,side){
  const terrain=mapLayout.terrain,clear=(eye)=>{for(let i=0;i<12;i++){const at=i/12,p=eye.clone().lerp(focus,at);if((terrain?.height(p.x,p.z)??-1000)+3>p.y)return false;for(const c of worldColliders){if(c.kind==='mech'||c.kind==='warship'||!Number.isFinite(c.minX)||!Number.isFinite(c.maxY))continue;if(p.x>c.minX-3&&p.x<c.maxX+3&&p.z>c.minZ-3&&p.z<c.maxZ+3&&p.y>c.minY-3&&p.y<c.maxY+4)return false}}return true};
  if(clear(shot.eye))return shot;
  const options=[];for(const height of [22,35,48])for(const sign of [1,-1])for(const forward of [28,-28])options.push(focus.clone().addScaledVector(front,forward).addScaledVector(side,sign*38).add(new V(0,height,0)));
  const found=options.find(eye=>clear(eye));shot.eye=found||focus.clone().add(new V(0,85,12));shot.look=focus;shot.fov=Math.max(shot.fov,35);return shot;
 }
 // 2026-11-25 user (real device): the 1.25 s raise read slow and soft. After landing the blades dip for a beat,
 // then snap up into the guard in about a tenth of a second and hold (1 = lowered, 0 = guard).
 function snapGuard(x){if(x<=0)return 1;if(x<.06)return 1+.12*Math.sin(Math.PI/2*x/.06);const k=Math.min(1,(x-.06)/.12);return 1.12*Math.pow(1-k,3)}
 function pose(r){
  const {u,t,origin,front,side,space,escape,death}=r,event=(at,key,fn)=>{if(t>=at&&!r.events.has(key)){r.events.add(key);fn()}},up=new V(0,1,0);
  let moving=0,boost=0;
  const approach=!escape&&!death,landing=3.8;
  if(escape){u.g.position.copy(origin);/* 2026-12-26 user: he holds still while talking; StageStory's outro takes him away */
   event(7,'cover',()=>{const from=legionRigModule.weaponMuzzle(player,weapon);if(from){const to=origin.clone().addScaledVector(side,10).addScaledVector(up,4);beam(from,to,0xffcf8f,.15,.1);burst(to,6,.65)}});
  }else if(death){u.g.position.copy(origin).addScaledVector(front,-Math.min(12,t*.45));if(space)u.g.position.y-=Math.max(0,t-14)*.45;u.g.rotation.z=clamp((t-13)/9)*.25;
   for(const [at,key]of [[.2,'hit'],[7,'arm'],[14,'back'],[20,'final']])event(at,key,()=>{burst(partPoint(u,key==='arm'?'right':'torso'),key==='final'?30:10,key==='final'?3.2:1.1,true);sfx('blastHeavy',u.g.position)});if(t>20.8)u.g.visible=false;
  }else{const enter=1-THREE.MathUtils.smoothstep(t,0,landing);u.g.position.copy(origin).addScaledVector(front,-55*enter).addScaledVector(side,12*enter);moving=enter>0?1:0;boost=enter>0?1:0;
   event(3.2,'brake',()=>sfx('boost',u.g.position));event(landing,'land',()=>sfx('thud',u.g.position));event(landing+.35,'ignite',()=>sfx('saberOn',u.g.position));
  }
  {const delta=player.g.position.clone().sub(u.g.position);u.g.rotation.y=Math.atan2(-delta.x,-delta.z)}
  if(!space)u.g.position.y=mapLayout.terrain?.height(u.g.position.x,u.g.position.z)??0;else if(!death)u.g.position.y=origin.y+Math.sin(t*.35)*1.2;
  u.g.userData.walkSpeed=moving?45:0;legionRigModule.updateLegionRig(u,moving,space||boost>0,space,1/30,{space,groundHeight:u.g.position.y,weapon:5,cinematic:true,cinematicGuard:true,dialogueGuard:approach||(!death&&!moving)?1:0,lowerSabers:approach?snapGuard(t-landing):0,quickBoost:boost,aim:partPoint(player)});
  if(death)legionRigModule.applyCinematicPose(u,{torsoLean:clamp(t/16)*.35,headPitch:clamp(t/16)*.2,leftKnee:.2,rightKnee:.4});
  for(const a of [player,...allies])legionRigModule.updateLegionRig(a,0,space,space,1/30,{space,groundHeight:a.g.position.y,weapon:a===player?weapon:0,aim:partPoint(u)});
  const head=partPoint(u,'head'),body=partPoint(u),close={eye:head.clone().addScaledVector(front,18).addScaledVector(side,5),look:head,fov:30};let c;
  if(t<4)c={eye:body.clone().addScaledVector(front,25).addScaledVector(side,20).addScaledVector(up,3),look:body,fov:46};
  else if(t<9)c=close;
  else if(t<15)c={eye:body.clone().addScaledVector(front,22).addScaledVector(side,-20),look:body,fov:44};
  else if(escape||death)c={eye:origin.clone().addScaledVector(front,40).addScaledVector(side,40).addScaledVector(up,8),look:death?origin.clone().addScaledVector(up,5):body,fov:50};
  else c=close;
  if(!space)c=clearGroundCamera(c,head,front,side);
  r.cam={eye:c.eye.toArray(),look:c.look.toArray(),fov:c.fov,roll:!death&&!escape&&t>9&&t<15?-.08:0};
 }
 window.CarloRuntime={ai,entered,interceptDamage,reset:()=>{film=null},state:()=>film?{id:film.id,t:film.t}:null};
})();
