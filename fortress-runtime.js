/* Stage 8 asteroid fortress in play (2026-11-06; docs/design/2026-11-06-asteroid-fortress.md). asteroid-fortress.js builds the rock and the
   hardware; this file makes it fight:
   - the two reactors (ids OUTER-RELAY-A/B, kept from the old relays so the objective, lock-on and tests keep working) are real targets
     whose hit balls follow the vessel; destroying one blows it up and leaves its platform;
   - ten gun batteries are targets too (not counted as kills): the nearest few turn their heads to the pilot and fire tracer bursts, and a
     missile salvo comes now and then. They keep firing during the boss fight (the boss is inside the hangar until both reactors fall);
   - the hangar doors and the boss's rest and exit points are exposed for the boss entrance (vesper-boss.js). */
(function(){
 'use strict';
 const V=THREE.Vector3,UP=new V(0,1,0);
 let F=null,origin=null,devices=[],guns=[],shots=[],clock=0,missileCd=6,spawned=false;
 const pool=[],{geometry:boltGeo,material:boltMat}=window.FxSprites.tracer(THREE,21,3.2);
 const W=v=>v.clone().add(origin),L=v=>v.clone().sub(origin);
 const budget=()=>(coarseDeviceGlobal?10:24)-shots.length;
 function bind(){const s=typeof stageScene!=='undefined'&&stageScene?.root?.userData?.fortress||null;if(!s){if(F){F=null;origin=null;reset()}return null}
  if(F!==s.api){reset();F=s.api;origin=s.origin}return F}
 function reset(){for(const s of shots)release(s);shots=[];devices=[];guns=[];spawned=false;clock=0;missileCd=6}
 function release(s){if(s.kind==='missile'&&window.MissileVisuals)MissileVisuals.release(s.m);else{s.m.removeFromParent();if(pool.length<40)pool.push(s.m)}}
 // A target whose group sits at `centre` (world) and carries an invisible box so size-based effects (the chain detonation) have a size.
 function makeTarget(id,centre,size,hp,spheres,boxLocal,extra={}){
  const g=new THREE.Group();g.position.copy(centre);scene.add(g);const geo=new THREE.BoxGeometry(size[0],size[1],size[2]),mat=new THREE.MeshBasicMaterial({visible:false}),mesh=new THREE.Mesh(geo,mat);g.add(mesh);g.userData.targetCenter=new V(0,0,0);
  const b=boxLocal.clone().translate(origin);
  const u={g,hp,max:hp,type:'orbital',enemy:true,id,dead:false,cd:4,fixedSpheres:spheres.map(([c,r])=>[W(c),r]),orbital:{dispose(){g.removeFromParent();geo.dispose();mat.dispose()}},...extra};
  targets.push(u);worldColliders.push({minX:b.min.x,maxX:b.max.x,minY:b.min.y,maxY:b.max.y,minZ:b.min.z,maxZ:b.max.z,height:b.max.y,id,kind:'orbital',walkable:false});return u}
 function deviceTarget(p){if(!bind())return null;const d=F.anchors.devices.find(x=>x.id===p.id);if(!d)return null;
  const u=makeTarget(d.id,W(d.position),[60,110,60],1100,d.spheres,d.box,{reactor:d});devices.push(u);return u}
 function spawnGuns(){if(!bind()||spawned)return;spawned=true;
  for(const b of F.anchors.batteries){const box=new THREE.Box3().setFromCenterAndSize(b.sphere[0],new V(40,40,40));const u=makeTarget(b.id,W(b.pivot),[30,40,30],150,[b.sphere],box,{gun:b,noCount:true});u.gunState={cool:1+Math.random()*3,burst:null,aim:null,side:0};guns.push(u)}}
 function openDoors(k){bind()?.portOpen(k)}
 function port(){if(!bind())return null;const p=F.anchors.port;return {rest:W(p.bossRest),out:W(p.bossOut),mouth:W(p.mouth),matrix:p.matrix,cavity:p.cavity,origin:W(p.origin)}}
 function active(){return !!bind()}
 // --- shots -----------------------------------------------------------------------------------------------------------------
 function launch(kind,origin3,vel,damage,radius,srcId){if(budget()<1)return;let m;
  if(kind==='missile'&&window.MissileVisuals){m=MissileVisuals.acquire(6);m.scale.multiplyScalar(2.8)}else{m=pool.pop()||new THREE.Mesh(boltGeo,boltMat);m.scale.set(1,1,1)}
  m.position.copy(origin3);m.quaternion.setFromUnitVectors(UP,vel.clone().normalize());scene.add(m);shots.push({kind,m,v:vel,life:kind==='missile'?7:5.2,age:0,damage,radius,source:origin3.clone(),srcId})}
 function stepShots(dt){const c=player.g.position.clone().add(new V(0,4,0)),line=new THREE.Line3(),near=new V();
  for(let i=shots.length-1;i>=0;i--){const s=shots[i];s.age+=dt;s.life-=dt;
   if(s.kind==='missile'){const speed=Math.min(98,s.v.length()+60*dt),dir=s.v.clone().normalize();if(s.age>.5&&s.age<4.2){const want=c.clone().sub(s.m.position).normalize(),angle=dir.angleTo(want);if(angle>1e-4)dir.lerp(want,Math.min(1,1.15*dt/angle)).normalize()}s.v.copy(dir).multiplyScalar(speed);s.m.quaternion.setFromUnitVectors(UP,dir)}
   const prev=s.m.position.clone();s.m.position.addScaledVector(s.v,dt);if(s.kind==='missile'&&window.MissileVisuals)MissileVisuals.trail(s,dt);
   line.set(prev,s.m.position);line.closestPointToPoint(c,true,near);const wall=segmentWorldHit(prev,s.m.position,s.srcId),d=near.distanceTo(c);
   if(s.kind==='bolt'&&(wall&&d>=s.radius||!over&&d<s.radius))window.Fx?.sparks?.(d<s.radius?near:wall.point,2,0xffd18c);
   if(wall&&d>=s.radius){burst(wall.point,s.kind==='missile'?6:2,s.kind==='missile'?.6:.3);release(s);shots.splice(i,1)}
   else if(!over&&d<s.radius){indirectHit(s.damage,player.g.position.clone(),5,s.source);burst(near,s.kind==='missile'?10:4,s.kind==='missile'?.7:.3);if(s.kind==='missile')sfx('blast',near);release(s);shots.splice(i,1)}
   else if(s.life<=0){release(s);shots.splice(i,1)}}}
 // --- the batteries -----------------------------------------------------------------------------------------------------------
 const REACH=1100;
 function tickGuns(dt,boss){
  const P=player.g.position,Pl=L(P),alive=guns.filter(u=>!u.dead&&!u.dormant).map(u=>({u,d:u.g.position.distanceTo(P)})).filter(o=>o.d<REACH).sort((a,b)=>a.d-b.d),limit=boss?2:3;
  alive.forEach(({u},idx)=>{const st=u.gunState,b=u.gun;if(idx>=limit){st.burst=null;return}
   const tgt=Pl.clone().add(new V(0,4,0)),res=F.aimGun(b,tgt),muz=b.muzzles.map(m=>W(b.pivot.clone().add(m.clone().sub(b.pivot).applyQuaternion(res.q))));st.aim=res;
   if(st.burst){st.burst.clock-=dt;if(st.burst.clock<=0){const o=muz[st.side=1-st.side],speed=175,lead=new V().fromArray(typeof spaceVelocity!=='undefined'&&Array.isArray(spaceVelocity)?spaceVelocity:[0,0,0]),dist=o.distanceTo(P),
     aim=P.clone().add(new V(0,4,0)).addScaledVector(lead,dist/speed*.55).add(new V((Math.random()-.5)*14,(Math.random()-.5)*10,(Math.random()-.5)*14)),dir=aim.sub(o).normalize();
     window.Fx?.glow?.(o,10,.12,0xffbc72);launch('bolt',o,dir.clone().multiplyScalar(speed),15,3.2,u.id);F.recoil?.(b,st.side);sfx('cannon',o);st.burst.clock=.13;if(--st.burst.left<=0){st.burst=null;st.cool=(boss?4.4:2.8)+Math.random()*1.8}}}
   else if((st.cool-=dt)<=0&&u.g.position.distanceTo(P)<REACH-150)st.burst={left:3+(Math.random()<.4?2:0),clock:.25}});
  missileCd-=dt;if(missileCd<=0&&alive.length){const u=alive[Math.min(alive.length-1,Math.floor(Math.random()*Math.min(3,alive.length)))].u,b=u.gun,muz=b.muzzles;missileCd=boss?12:8.5;sfx('lock',null);
   for(let k=0;k<2;k++){const o=W(muz[k%2]),dir=b.rest.clone().transformDirection(F.root.matrixWorld).add(new V((Math.random()-.5)*.5,(Math.random()-.5)*.5,(Math.random()-.5)*.5)).normalize();launch('missile',o,dir.multiplyScalar(30),48,4,u.id);burst(o,2,.4)}}}
 // --- wrecks (2026-11-06): a destroyed reactor goes up in a chain of big blasts along its vessel, then a final one takes the vessel away and the platform
 // smoulders; a destroyed gun loses its head in one blast. (The general chain detonation in index.html sizes its blasts by the unit's box and reads small on a 130 m reactor.)
 // [time, x, y, z (fractions of the vessel's size), blast size]
 const CHAIN=[[0,.2,.7,.1,4],[.25,-.3,.2,.2,4.5],[.5,.3,-.5,-.2,5],[.8,-.2,-.1,.3,5.5],[1.1,.4,.5,-.3,6],[1.45,0,.1,0,7]];
 function tickWrecks(dt){for(const u of [...devices,...guns]){if(!u.dead)continue;if(u.wreckT===undefined){u.wreckT=0;u.wreckHidden=false;u.chain=0;u.smoke=0}u.wreckT+=dt;const at=u.g.position;
   if(u.reactor){const R=u.reactor;
    while(u.chain<CHAIN.length&&u.wreckT>=CHAIN[u.chain][0]){const [,x,y,z,size]=CHAIN[u.chain];
     // on the side of the vessel that faces the pilot: a blast inside the vessel's volume is hidden by its own surface
     const to=player.g.position.clone().sub(at).setY(0);if(to.lengthSq()<1)to.set(0,0,1);to.normalize();const side=new V(-to.z,0,to.x);
     burst(at.clone().addScaledVector(to,34).addScaledVector(side,x*40).add(new V(0,y*45,0)),0,size);shake=Math.max(shake,.5+.08*u.chain);u.chain++}
    if(!u.wreckHidden&&u.wreckT>1.8){u.wreckHidden=true;F.hide(R.tags[0]);burst(at.clone(),0,14);burst(at.clone().add(new V(0,30,0)),0,10);shake=Math.max(shake,1.1);sfx('blastHeavy',at)}
    if(u.wreckHidden&&u.wreckT<8&&(u.smoke-=dt)<=0){u.smoke=.45;const base=at.clone().add(new V((Math.random()-.5)*50,-34*(F.stats.size/400)+8,(Math.random()-.5)*40));window.Blasts?.puff(base,2.2)}}
   else if(!u.wreckHidden&&u.wreckT>.3){u.wreckHidden=true;F.hide(u.gun.head);burst(at.clone().add(new V(0,6,0)),0,2.6);sfx('blast',at)}}}
 function tick(dt){if(!bind())return;dt=Math.min(.1,Math.max(0,dt));clock+=dt;tickWrecks(dt);
  if(paused||over||!player||window.Deployment?.active?.()||window.StageStory?.active?.()||window.MissionClear?.active?.())return;
  if(!spawned)spawnGuns();
  const boss=!!(window.VesperBoss?.state?.()?.boss&&!window.VesperBoss.state().boss.dormant);tickGuns(dt,boss);stepShots(dt)}
 function clearShots(){for(const s of shots)release(s);shots=[]}
 function state(){return {active:!!F,devices:devices.map(u=>({id:u.id,dead:u.dead,hp:u.hp})),guns:guns.length,gunsAlive:guns.filter(u=>!u.dead).length,shots:shots.length}}
 window.FortressRuntime={active,bind,deviceTarget,spawnGuns,openDoors,port,tick,state,clearShots,stats:()=>F?.stats||null};
})();
