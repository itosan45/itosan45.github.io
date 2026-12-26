/* Carlo keeps the proven Kestrel skeleton; his attacks and staging are separate. */
(function(){
 'use strict';let film=null;
 const pilot='カルロ中尉',clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
 function ai(u,dt){
  if(film||u.withdrawing)return;u.carloClock=(u.carloClock||0)+dt;u.cd-=dt;u.aimTarget=player;
  const old=u.g.position.clone(),delta=player.g.position.clone().sub(old);if(!isSpace())delta.y=0;const distance=delta.length(),forward=delta.clone().normalize(),side=new V(-forward.z,0,forward.x),anger=1-clamp(u.hp/u.max),speed=32+anger*24;
  u.bossPhase=anger>.7?3:anger>.4?2:1;u.g.rotation.y=Math.atan2(-forward.x,-forward.z);u.state='CARLO / '+(u.bossPhase===3?'BERSERK':'ASSAULT');
  if(u.melee){u.carloMelee=true;locomotion(u,0,isSpace(),isSpace(),dt);return}
  if(u.carloMelee){u.carloMelee=false;u.cd=1.15-anger*.5}
  if(distance<16&&u.cd<=0){if(beginMelee(u,player,5)){u.attacksFired++;u.cd=1.3-anger*.55;return}}
  const rush=distance>25&&u.carloClock%3.3<1.1,direction=forward.clone().multiplyScalar(distance>15?1:distance<10?-.45:0).addScaledVector(side,Math.sin(u.carloClock*1.6)*(distance<45?.65:.22));if(direction.length()>1)direction.normalize();
  u.g.position.addScaledVector(direction,dt*speed*(rush?1.35:1));resolveWorldCollision(u.g.position,3.7,old);const limits=arena();for(const axis of ['x','z'])u.g.position[axis]=clamp(u.g.position[axis],limits[axis][0]+12,limits[axis][1]-12);
  if(isSpace()){u.g.position.y+=clamp(player.g.position.y-u.g.position.y,-speed*.7*dt,speed*.7*dt);u.g.position.y=clamp(u.g.position.y,limits.y[0]+12,limits.y[1]-12)}else u.g.position.y=mapLayout.terrain?.height(u.g.position.x,u.g.position.z)??0;
  u.g.userData.walkSpeed=speed;const axes=locomotionAxes(u,direction);locomotion(u,direction.length(),isSpace()||rush,isSpace(),dt,axes.strafe,axes.forward);
  if(rush)legionRigModule.applyCinematicPose(u,{torsoLean:.18,hipYaw:.08*Math.sin(u.carloClock*1.6),leftKnee:.25,rightKnee:.35});
  // A disabled sword arm does not make the warrior freeze in a melee request.
  if(u.parts.right.hp<=0&&distance<12&&u.cd<=0){u.cd=1.4;indirectHit(85,partPoint(player),15,u.g.position);u.attacksFired++;sfx('thud',u.g.position)}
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
