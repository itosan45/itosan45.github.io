// Parked walker: the walker parked on the field, its detours and pose.
// Moved verbatim from index.html's inline script (refactor stage 3, 2026-11-30). Classic script loaded just
// before it, so these stay global functions and read the inline script's top-level state at call time.
function updateParkedWalker(dt){
 if(isSpace())return;
 const w=parkedWalker;if(!w||!player||titleActive||paused||over)return;
 dt=Math.max(0,Math.min(.08,Number.isFinite(dt)?dt:0));if(!dt)return;
 let at=null,nearest=Infinity;
 for(const candidate of targets){if(candidate.dead||candidate.dormant||!candidate.g.visible)continue;const d=candidate.g.position.distanceToSquared(w.g.position);if(d<nearest){nearest=d;at=candidate}}
 const goal=player.g.position.clone().setY(0).add(new V(24,0,-8));
 if(baseAlert&&at){
  const front=at.g.position.clone().sub(player.g.position).setY(0);
  if(front.lengthSq()>1e-6)front.normalize();else front.set(0,0,-1);
  const side=new V(-front.z,0,front.x);
  goal.copy(at.g.position).addScaledVector(front,-72).addScaledVector(side,22).setY(0);
  const offset=goal.clone().sub(player.g.position).setY(0);if(offset.length()>65)goal.copy(player.g.position).setY(0).add(offset.setLength(65));
 }
 goal.x=THREE.MathUtils.clamp(goal.x,arena().x[0]+15,arena().x[1]-15);goal.z=THREE.MathUtils.clamp(goal.z,arena().z[0]+20,arena().z[1]-15);resolveWorldCollision(goal,3.6);
 if(w.detourGoal&&goal.distanceToSquared(w.detourGoal)>25*25){w.detour=[];w.detourGoal=null;w.blockedTime=0}
 if(w.detour.length&&w.g.position.distanceTo(w.detour[0])<1.5)w.detour.shift();
 const destination=w.detour[0]||goal,stop=w.detour.length?1:3.5;
 const before=w.g.position.clone(),delta=destination.clone().sub(w.g.position).setY(0),distance=delta.length();
 if(distance>stop){const speed=distance>65?18:distance>25?11:7;w.g.position.addScaledVector(delta,Math.min(speed*dt,distance-stop)/distance);resolveWorldCollision(w.g.position,3.3)}
 const travelled=before.distanceTo(w.g.position);w.speed=travelled/dt;w.targetId=at?.id||null;
 w.blockedTime=distance>8&&w.speed<2?w.blockedTime+dt:0;
 if(w.blockedTime>.35&&!w.detour.length){
  const wall=segmentWorldHit(w.g.position.clone().setY(.5),goal.clone().setY(.5));
  if(wall){w.detour=parkedWalkerDetour(w.g.position,goal,wall.collider);w.detourGoal=goal.clone()}
  w.blockedTime=0;
 }
 w.state=w.speed>.2?(baseAlert?'ADVANCE':'FOLLOW'):(baseAlert&&at?'SUPPORT':'HOLD');
 const facing=baseAlert&&at?at.g.position.clone().sub(w.g.position).setY(0):w.g.position.clone().sub(before);
 let error=0;
 if(facing.lengthSq()>1e-8){const want=Math.atan2(-facing.x,-facing.z);error=Math.atan2(Math.sin(want-w.g.rotation.y),Math.cos(want-w.g.rotation.y));w.g.rotation.y+=error*(1-Math.exp(-dt*6))}
 poseParkedWalker(w,w.speed,travelled);
 w.cd=Math.max(0,w.cd-dt);
 if(baseAlert&&at&&nearest<180*180&&w.cd<=0&&Math.abs(error)<.25){shoot(w,at,2,true);w.cd=1.1}
}
function parkedWalkerState(){const w=parkedWalker;return w?{id:w.id,state:w.state,speed:w.speed,position:w.g.position.toArray(),target:w.targetId,walkPhase:w.walkPhase}:null}
function parkedWalkerDetour(from,goal,c){
 const pad=5.5,x0=c.minX-pad,x1=c.maxX+pad,z0=c.minZ-pad,z1=c.maxZ+pad;
 const side=[];
 if(from.x<=c.minX)side.push(['west',c.minX-from.x]);if(from.x>=c.maxX)side.push(['east',from.x-c.maxX]);
 if(from.z<=c.minZ)side.push(['north',c.minZ-from.z]);if(from.z>=c.maxZ)side.push(['south',from.z-c.maxZ]);
 side.sort((a,b)=>a[1]-b[1]);
 const corners={south:[[[x0,z1],[x0,z0]],[[x1,z1],[x1,z0]]],north:[[[x0,z0],[x0,z1]],[[x1,z0],[x1,z1]]],west:[[[x0,z0],[x1,z0]],[[x0,z1],[x1,z1]]],east:[[[x1,z0],[x0,z0]],[[x1,z1],[x0,z1]]]};
 const routes=corners[side[0]?.[0]]||[];
 const paths=routes.map(points=>points.map(([x,z])=>new V(THREE.MathUtils.clamp(x,arena().x[0]+15,arena().x[1]-15),0,THREE.MathUtils.clamp(z,arena().z[0]+20,arena().z[1]-15))));
 const length=path=>from.distanceTo(path[0])+path[0].distanceTo(path[1])+path[1].distanceTo(goal);
 paths.sort((a,b)=>length(a)-length(b));return paths[0]||[];
}
function resetParkedWalker(){
 const w=parkedWalker;if(!w)return;
 w.g.position.set(12,0,107);w.g.rotation.set(0,Math.PI,0);w.cd=2;w.walkPhase=0;w.speed=0;w.targetId=null;w.state='FOLLOW';w.detour=[];w.detourGoal=null;w.blockedTime=0;
 poseParkedWalker(w,0);
}
function poseParkedWalker(w,speed,distance=0){
 if(!w.joints)return;
 w.walkPhase+=distance*.72;
 const drive=Math.min(1,speed/11),phase=w.walkPhase;
 for(const joint of Object.values(w.joints)){joint.node.rotation.copy(joint.rotation);joint.node.position.copy(joint.position)}
 for(const [side,offset] of [['L',0],['R',Math.PI]]){
  const swing=Math.sin(phase+offset),leg=w.joints['leg_'+side],shin=w.joints['shin_'+side],arm=w.joints['arm_'+side];
  if(leg)leg.node.rotation.x+=swing*.4*drive;
  if(shin)shin.node.rotation.x+=Math.max(0,-swing)*.55*drive;
  if(arm)arm.node.rotation.x-=swing*.12*drive;
 }
 if(w.joints.body){w.joints.body.node.position.y+=Math.abs(Math.sin(phase*2))*.025*drive;w.joints.body.node.rotation.x+=.025*drive}
}
