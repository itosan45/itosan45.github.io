/* Enemy scout drones (2026-11-01 user: the Rustwing Scout model from Meshy goes into every ground stage as an addition to the enemy machines,
   fairly often, but balanced). A drone is a light, fast, fragile flyer that circles the player at 9-16 m and fires short low-damage bursts.
   - Not counted toward the mission total (kills, objectives and clear checks ignore them) so a stage's authored enemy list stays the same.
   - Spawns 2-3 at a time a few seconds after each enemy wave arrives, tops up while mechs remain, and never exceeds the alive cap (5, phones 3).
   - One shared model (0.7 MB, 7.6k triangles, 512 px textures); each drone is a clone sharing geometry and materials.
   Runs in classic-script scope with index.html (targets, effects, player, time, ...). */
(function(){
 'use strict';
 const STAGE_LIMIT=4,CAP=()=>coarseDeviceGlobal?3:STAGE_LIMIT;
 let proto=null,loading=null,pending=[],serial=0,topUpAt=0,visible=true;
 const drones=()=>targets.filter(t=>t.drone);
 // Stage 12 (Aktau) is fully authored — saboteurs first, then the black squad, then the ace, in that
 // order (2026-11-11 user: scouts arriving at random times and places mixed into every act and made
 // the stage chaotic). No drone spawns of either kind there.
 const aktauStage=()=>{try{return campaignStage===12}catch(_){return false}};
 const alive=()=>drones().filter(t=>!t.dead&&!t.crash);
 function load(){if(proto||loading)return loading;loading=(async()=>{
  const {GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js');const {stallLoad}=await import('./asset-stall-load.mjs?v=1');const gltf=await stallLoad(new GLTFLoader(),'./generated_models/enemy_drone.glb?v=1');
  const m=gltf.scene,box=new THREE.Box3().setFromObject(m),size=box.getSize(new V()),center=box.getCenter(new V());
  m.position.sub(center);const inner=new THREE.Group();inner.add(m);inner.rotation.y=Math.PI;const wrap=new THREE.Group();wrap.add(inner);wrap.scale.setScalar(4.6/Math.max(size.x,size.z,.01));
  wrap.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false}});proto=wrap})().catch(e=>{console.warn('Enemy drone model unavailable',e);loading=null});return loading}
 function groundAt(x,z){return RavenFlight.supportAt(x,z,Infinity,worldColliders)}
 function spawnOne(){
  if(!proto||serial>=STAGE_LIMIT||alive().length>=CAP())return null;
  const a=rnd()*Math.PI*2,r=125+rnd()*30,x=THREE.MathUtils.clamp(player.g.position.x+Math.cos(a)*r,arena().x[0]+20,arena().x[1]-20),z=THREE.MathUtils.clamp(player.g.position.z+Math.sin(a)*r,arena().z[0]+30,arena().z[1]-30);
  const g=proto.clone(true);g.rotation.order='YXZ';const alt=9+rnd()*7,y=groundAt(x,z)+alt;g.position.set(x,y,z);g.userData.targetCenter=new V(0,0,0);scene.add(g);
  // A red eye on the camera at the front: it reads in the dark and brightens just before a burst.
  let eye=null;if(window.Fx?.tex?.star_05){eye=new THREE.Sprite(new THREE.SpriteMaterial({map:window.Fx.tex.star_05,color:0xff3a2a,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));eye.position.set(0,-.35,-1.95);eye.scale.set(1.3,1.3,1);g.add(eye)}
  const n=++serial,u={g,type:'drone',drone:true,enemy:true,id:'SCOUT-'+String(n).padStart(2,'0'),eye,hp:110,max:110,dead:false,dormant:false,alert:false,phase:rnd()*6.28,cd:2.2+rnd()*2.5,anchor:new V(x,0,z),
   alt,orbit:a,orbitSpeed:(rnd()<.5?-1:1)*(.22+rnd()*.2),radius:34+rnd()*26,speed:24+rnd()*8,vel:new V(),burst:0,burstT:0,lastHp:110,jolt:0,bank:0};
  targets.push(u);return u}
 // Called when an enemy wave arrives: two or three scouts follow a few seconds later.
 function onWave(index){if(isSpace()||aktauStage())return;load();pending.push({at:time+5+rnd()*3,n:2+(index%2)})}
 function down(u){if(u.crash)return;u.crash={t:0,spin:(rnd()<.5?-1:1)*(3+rnd()*3),vy:0,puffT:0,vx:u.vel.clone()};sfx('thud',u.g.position)}
 function finish(u){window.Blasts?.explode(u.g.position,.85);sfx('blast',u.g.position,.4);shake=Math.max(shake,.12);u.g.visible=false;u.dead=true;u.g.removeFromParent();const i=targets.indexOf(u);if(i>=0)targets.splice(i,1)}
 function fire(u,victim,dir){const origin=u.g.position.clone().addScaledVector(dir,1.8);origin.y-=.3;EnemyWeapons.fire(u,victim,{index:0,speed:150,damage:8,range:175,color:0xff8a5c,origin});window.Fx?.flash(origin,dir,'mg')}
 function step(u,dt){
  if(u.crash){const c=u.crash;c.t+=dt;c.vy-=22*dt;u.g.position.x+=c.vx.x*dt*.5;u.g.position.z+=c.vx.z*dt*.5;u.g.position.y+=c.vy*dt;u.g.rotation.z+=c.spin*dt;u.g.rotation.x+=c.spin*.4*dt;
   // A wreck emits at a fixed rate; per-frame random emission saturated the particle banks on fast displays.
   c.puffT-=dt;if(c.puffT<=0){window.Blasts?.puff(u.g.position,.35);c.puffT+=coarseDeviceGlobal?.16:.12;}if(u.g.position.y<=groundAt(u.g.position.x,u.g.position.z)+1.2||c.t>1.8)finish(u);return}
  if(u.routing)return; /* 2026-12-23 (Beck a1fc7e8a): a drone breaking off after the ace falls only flies away (game-ace.js updateRout); it no longer aims or fires */
  if(u.hp<u.lastHp){u.jolt=.3;const away=u.g.position.clone().sub(player.g.position).setY(0).normalize();u.vel.addScaledVector(away,5);u.cd=Math.max(u.cd,.7)}u.lastHp=u.hp;u.jolt=Math.max(0,u.jolt-dt);
  const victim=EnemyWeapons.chooseTarget(u)||player,P=victim.g.position,to=P.clone().sub(u.g.position),dist=to.length();
  u.orbit+=u.orbitSpeed*dt;const rr=u.radius+Math.sin(time*.5+u.phase)*6;
  const wx=THREE.MathUtils.clamp(P.x+Math.cos(u.orbit)*rr,arena().x[0]+15,arena().x[1]-15),wz=THREE.MathUtils.clamp(P.z+Math.sin(u.orbit)*rr,arena().z[0]+20,arena().z[1]-25);
  const want=new V(wx,groundAt(wx,wz)+u.alt+Math.sin(time*1.3+u.phase)*1.2,wz),desired=want.sub(u.g.position).clampLength(0,u.speed);
  const before=u.g.position.clone();u.vel.lerp(desired,1-Math.exp(-dt*2));u.g.position.addScaledVector(u.vel,dt);u.velocity=u.vel;
  const flat=new V(to.x,0,to.z);if(flat.lengthSq()>1)u.g.rotation.y=Math.atan2(-flat.x,-flat.z);
  // Lean into the motion (local frame), and shiver a little when hit.
  const local=u.vel.clone().applyAxisAngle(new V(0,1,0),-u.g.rotation.y);u.g.rotation.x=THREE.MathUtils.lerp(u.g.rotation.x,THREE.MathUtils.clamp(local.z*.012,-.4,.4)+Math.sin(time*40)*u.jolt*.25,1-Math.exp(-dt*6));
  u.g.rotation.z=THREE.MathUtils.lerp(u.g.rotation.z,THREE.MathUtils.clamp(-local.x*.012,-.4,.4),1-Math.exp(-dt*6));
  // Short bursts: three bolts .16 s apart, then a pause of 2.6-4.2 s.
  if(u.eye){const warn=u.burst>0?1:u.cd<.5&&u.cd>0?1-u.cd*2:0,k=.5+.2*Math.sin(time*6+u.phase)+.8*warn;u.eye.material.opacity=Math.min(1,k);u.eye.scale.setScalar(1.1+1.2*warn)}
  u.cd-=dt;const forward=new V(0,0,-1).applyAxisAngle(new V(0,1,0),u.g.rotation.y);
  if(u.burst>0){u.burstT-=dt;if(u.burstT<=0){fire(u,victim,to.clone().normalize());u.burst--;u.burstT=.16}}
  else if(u.cd<=0&&dist>22&&dist<170){u.burst=3;u.burstT=.25;u.cd=2.6+rnd()*1.6}
  void before;void forward}
 function tick(dt){
  if(!proto)return;
  const active=!isSpace()&&!over&&!missionOutcome;
  for(const u of drones())u.g.visible=visible&&active&&!(u.dead&&!u.crash);
  if(!active||!visible){if(!active&&alive().length)for(const u of drones())if(!u.crash)u.dormant=true;return}
  if(!aktauStage()){
   if(pending.length&&time>=pending[0].at){const p=pending.shift();for(let i=0;i<p.n;i++)spawnOne()}
   if(time>=topUpAt){topUpAt=time+22;if(targets.some(t=>t.type==='mech'&&t.enemy&&!t.dead&&!t.dormant)&&alive().length<Math.max(2,CAP()-2))spawnOne()}
  }
  for(const u of drones()){if(u.dead&&!u.crash)continue;step(u,dt)}}
 function presence(on){visible=!!on;for(const u of drones())u.g.visible=visible&&!(u.dead&&!u.crash)}
 function reset(){for(const u of drones()){u.g.removeFromParent()}for(let i=targets.length-1;i>=0;i--)if(targets[i].drone)targets.splice(i,1);pending=[];serial=0;topUpAt=0;visible=true}
 /* 2026-12-23: once the stage's ace falls, no more scouts come (game-ace.js routGrunts); reset() opens it again for the next run */ function halt(){pending=[];serial=STAGE_LIMIT;topUpAt=Infinity}
 window.EnemyDrones={load,onWave,tick,presence,reset,down,spawnOne,alive,halt,state:()=>({loaded:!!proto,alive:alive().length,spawned:serial,limit:STAGE_LIMIT,pending:pending.length})}
})();
