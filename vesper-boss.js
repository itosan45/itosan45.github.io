/* VESPER CITADEL: the original Meshy siege platform, rigged at load time and driven by a battle state machine.
   References and reasoning: docs/design/2026-10-23-vesper-boss.md. No paid calls at runtime. */
(function(){
 'use strict';let template=null,status='pending',promise=null,active=null;
 // Landmarks measured on boss_vesper_citadel_game.glb (unit space, front +Z, up +Y) for the right side; the left mirrors X.
 // Joint landmarks measured on boss_vesper_citadel_game.glb (unit space, front +Z, up +Y) for the right side; the left mirrors X.
 // Each arm narrows at the shoulder (|x| 0.42) and bends at the elbow (|x| 0.57); the claw hand splits into a fore and an aft finger at the knuckle.
 const ARMS=[{shoulder:[.42,.40,-.08],elbow:[.58,.43,-.02],muzzle:[.86,.66,.59]},{shoulder:[.42,.17,-.03],elbow:[.57,.17,.17],muzzle:[.87,.23,.59]},{shoulder:[.42,-.14,.14],elbow:[.56,-.11,.19],knuckle:[.63,-.11,.30],muzzle:[.9,-.1,.5]}],
  CANNON=[0,-.12,.43],NOZZLES=[[-.21,.55,-.6],[-.07,.55,-.6],[.07,.55,-.6],[.21,.55,-.6]],UP=new THREE.Vector3(0,1,0);
 // Per phase (index 0 is the barrier phase): preferred range, top speed, acceleration, strafe speed.
 const MOVE=[{range:0,speed:13,accel:8,strafe:0},{range:150,speed:18,accel:10,strafe:12},{range:115,speed:24,accel:14,strafe:16},{range:85,speed:30,accel:18,strafe:20}];
 // The fortress layout is authored at field scale 1 and spread by StageLayout (docs/design/2026-10-23-map-scale.md).
 const field=()=>({k:typeof mapLayout!=='undefined'&&mapLayout.scale||1,y:typeof mapLayout!=='undefined'&&mapLayout.scaleY||1});
 const bar=document.createElement('aside');bar.id='vesperStatus';bar.hidden=true;bar.style.cssText='position:absolute;top:13.5%;left:25%;width:30%;max-width:400px;pointer-events:none;color:#ffd8b1;font:10px monospace;text-align:center';bar.innerHTML='<b></b><div style="height:4px;background:#3e3439;margin-top:5px"><i style="display:block;height:100%;background:#e6a06c;width:100%"></i></div>';document.getElementById('hud').appendChild(bar);
 const additive=color=>new THREE.MeshBasicMaterial({color,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}),
  boltGeometry=new THREE.CylinderGeometry(.45,.45,6,6),boltMaterials=[additive(0xffa66b),additive(0xb895ff),additive(0xff7d96)],
  tube=new THREE.CylinderGeometry(1,1,1,12,1,true).translate(0,.5,0),ball=new THREE.SphereGeometry(1,16,10),
  pool=[],shots=[];let plume=null;
 const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)},clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),
  wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),approach=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt)),pick=w=>{let r=Math.random()*w.reduce((s,[,x])=>s+x,0);for(const [k,x] of w)if((r-=x)<=0)return k;return w[0][0]};
 // One mesh, one material: weight each side to a shoulder-elbow chain per arm, plus fore and aft claw fingers, so the hull stays whole.
 // Bones: 0 hull, then per side (right 1-8, left 9-16) upper shoulder/elbow, lower shoulder/elbow, claw shoulder/elbow, fore finger, aft finger.
 function skin(g){const p=g.attributes.position,n=p.count,index=new Uint16Array(n*4),weight=new Float32Array(n*4);
  for(let i=0;i<n;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ax=Math.abs(x),k=x<0?9:1;let limb=smooth(.4,.46,ax);if(ax<.62)limb*=smooth(-.31,-.25,y);// skirt plates stay on the hull
   const upper=smooth(.29,.33,y),claw=1-smooth(.01,.05,y),mid=Math.max(0,1-upper-claw),eu=smooth(.55,.61,ax),em=smooth(.54,.6,ax),ec=smooth(.53,.59,ax),finger=smooth(.62,.68,ax),fore=smooth(.29,.35,z);
   const w=[[0,1-limb],[k,limb*upper*(1-eu)],[k+1,limb*upper*eu],[k+2,limb*mid*(1-em)],[k+3,limb*mid*em],[k+4,limb*claw*(1-ec)],[k+5,limb*claw*ec*(1-finger)],[k+6,limb*claw*ec*finger*fore],[k+7,limb*claw*ec*finger*(1-fore)]].filter(a=>a[1]>1e-4).sort((a,b)=>b[1]-a[1]).slice(0,4),total=w.reduce((s,a)=>s+a[1],0);
   for(let j=0;j<4;j++){index[i*4+j]=w[j]?w[j][0]:0;weight[i*4+j]=w[j]?w[j][1]/total:0}}
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(index,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weight,4))}
 async function load(){if(promise)return promise;promise=(async()=>{try{const {GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js');const {stallLoad}=await import('./asset-stall-load.mjs?v=1');template=(await stallLoad(new GLTFLoader(),'./generated_models/boss_vesper_citadel_game.glb')).scene;let mesh=null;template.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;mesh=mesh||o}});skin(mesh.geometry);template.userData.mesh=mesh;status='ready'}catch(e){status='failed';promise=null;console.error('Vesper GLB unavailable',e)}})();return promise}
 function rig(){const source=template.userData.mesh,body=new THREE.SkinnedMesh(source.geometry,source.material),hull=new THREE.Bone(),bones=[hull],muzzles=[],joint=(parent,at,from,side)=>{const bone=new THREE.Bone();bone.position.set(side*(at[0]-from[0]),at[1]-from[1],at[2]-from[2]);bone.userData.rest=bone.position.clone();bone.userData.side=side;parent.add(bone);bones.push(bone);return bone},tip=(bone,arm,from,side)=>{const m=new THREE.Object3D();m.position.set(side*(arm.muzzle[0]-from[0]),arm.muzzle[1]-from[1],arm.muzzle[2]-from[2]);bone.add(m);muzzles.push(m)};body.add(hull);
  for(const s of [1,-1])for(const arm of ARMS){const shoulder=joint(hull,arm.shoulder,[0,0,0],s),elbow=joint(shoulder,arm.elbow,arm.shoulder,s);if(arm.knuckle){const fore=joint(elbow,arm.knuckle,arm.elbow,s);joint(elbow,arm.knuckle,arm.elbow,s);tip(fore,arm,arm.knuckle,s)}else tip(elbow,arm,arm.elbow,s)}
  body.updateMatrixWorld(true);body.bind(new THREE.Skeleton(bones));body.frustumCulled=false;body.castShadow=body.receiveShadow=false;
  const flames=NOZZLES.map(n=>{plume??=window.VernierFlame.geometry(THREE,.8).rotateX(-Math.PI/2);const m=new THREE.Mesh(plume,window.VernierFlame.material(THREE,0x9fd4ff));m.position.fromArray(n);m.scale.set(.035,.035,.2);m.frustumCulled=false;body.add(m);return m}),
   charge=new THREE.Mesh(ball,additive(0xffb070)),barrier=new THREE.Mesh(ball,barrierMaterial());charge.position.fromArray(CANNON);charge.visible=false;barrier.scale.set(1.24,1,.95);body.add(charge,barrier);
  return {body,bones,muzzles,flames,charge,barrier,cannon:new THREE.Object3D().translateX(CANNON[0]).translateY(CANNON[1]).translateZ(CANNON[2])}}
 function barrierMaterial(){return new THREE.ShaderMaterial({uniforms:{time:{value:0},opacity:{value:1}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:'varying vec3 vn;varying vec3 vv;varying vec3 vp;void main(){vp=position;vec4 w=modelViewMatrix*vec4(position,1.);vn=normalize(normalMatrix*normal);vv=normalize(-w.xyz);gl_Position=projectionMatrix*w;}',
  fragmentShader:'uniform float time;uniform float opacity;varying vec3 vn;varying vec3 vv;varying vec3 vp;void main(){float f=pow(1.-abs(dot(vn,vv)),2.4);float band=.5+.5*sin(vp.y*38.-time*3.);gl_FragColor=vec4(vec3(1.,.6,.34)*(f*.8+band*f*.35+.025)*opacity,1.);}'})}
 // Bounds of the hull mesh alone: the barrier, flames and charge glow must not grow the model or its collider.
 function hullBox(r){r.body.updateMatrixWorld(true);if(!r.body.geometry.boundingBox)r.body.geometry.computeBoundingBox();return r.body.geometry.boundingBox.clone().applyMatrix4(r.body.matrixWorld)}
 function model(height=62){if(!template)return null;const root=new THREE.Group(),parts=rig();root.add(parts.body);parts.body.add(parts.cannon);const b=hullBox(parts),size=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3());parts.body.position.sub(center);root.scale.setScalar(height/size.y);root.userData.rig=parts;root.name='VESPER CITADEL / original Meshy';return root}
 function attach(u){u.mobileBoss=true;u.hp=u.max=10800;u.bossPhase=1;u.bossFired=0;const port=window.FortressRuntime?.port?.();u.g.position.copy(port?port.rest:new V(0,45*field().y,-235*field().k));u.g.rotation.order='YXZ';
  // 2026-11-06: the boss waits inside the asteroid's hangar (dormant, hidden, unlockable) until both reactors fall; then the doors open and it flies out.
  if(port){u.dormant=true;u.g.visible=false}
  const install=()=>{if(u.dead||!targets.includes(u))return;const visual=model();if(!visual)return;u.g.clear();u.g.add(visual);u.bossVisual=visual;u.g.updateMatrixWorld(true);const box=hullBox(visual.userData.rig);visual.userData.rig.barrier.visible=false;u.bossBounds=box.clone().applyMatrix4(u.g.matrixWorld.clone().invert());updateCollider(u)};
  u.brain={mode:port?'dormant':'hunt',clock:0,cool:2.4,cannonCd:6,ramCd:0,attack:null,burst:null,salvo:null,stagger:0,overheat:0,smoke:0,strafe:1,strafeClock:6,vel:new V(),yaw:Math.PI,pitch:0,roll:0,hp:u.hp,recoil:[0,0,0,0,0,0],phase:0,breakFade:0,lag:new V(),coverT:0,coverCd:0,recent:0};
  if(template)install();else load().then(install)}
 function updateCollider(u){const c=worldColliders.find(c=>c.id===u.id);if(!c||!u.bossBounds)return;u.g.updateMatrixWorld(true);const b=u.bossBounds.clone().applyMatrix4(u.g.matrixWorld);Object.assign(c,{minX:b.min.x,maxX:b.max.x,minY:b.min.y,maxY:b.max.y,minZ:b.min.z,maxZ:b.max.z,height:b.max.y})}
 const parts=u=>u.bossVisual?.userData.rig,playerCenter=()=>player.g.position.clone().add(new V(0,4,0)),
  muzzle=(u,i)=>{const r=parts(u);return r?r.muzzles[i].getWorldPosition(new V()):u.g.localToWorld(new V((i<3?1:-1)*12,6-4*(i%3),14))},
  forward=u=>new V(0,0,1).applyQuaternion(u.g.quaternion),hullPoint=u=>{const b=u.bossBounds;return b?u.g.localToWorld(new V(THREE.MathUtils.lerp(b.min.x,b.max.x,.2+.6*Math.random()),THREE.MathUtils.lerp(b.min.y,b.max.y,.2+.6*Math.random()),THREE.MathUtils.lerp(b.min.z,b.max.z,.3+.5*Math.random()))):u.g.position.clone()};
 function budget(){return (coarseDeviceGlobal?40:70)-shots.length}
 function launch(u,kind,origin,velocity,damage){let m;if(kind==='missile'&&window.MissileVisuals){m=MissileVisuals.acquire(6);m.scale.multiplyScalar(3.2)}else{m=pool.pop()||new THREE.Mesh(boltGeometry);m.material=boltMaterials[Math.min(2,u.bossPhase-1)]}
  m.position.copy(origin);m.quaternion.setFromUnitVectors(UP,velocity.clone().normalize());scene.add(m);shots.push({kind,m,v:velocity,life:kind==='missile'?7:520/velocity.length(),age:0,damage,radius:kind==='missile'?4:2.8,source:origin.clone(),sourceId:u.id});u.bossFired++}
 function finish(i){const s=shots[i];if(s.kind==='missile'&&window.MissileVisuals)MissileVisuals.release(s.m);else{s.m.removeFromParent();if(pool.length<70)pool.push(s.m)}shots.splice(i,1)}
 function updateShots(dt){const center=playerCenter(),line=new THREE.Line3(),near=new V();
  for(let i=shots.length-1;i>=0;i--){const s=shots[i];s.age+=dt;s.life-=dt;
   if(s.kind==='missile'){const speed=Math.min(105,s.v.length()+70*dt),dir=s.v.clone().normalize();if(s.age>.55&&s.age<4.2){const want=center.clone().sub(s.m.position).normalize(),angle=dir.angleTo(want);if(angle>1e-4)dir.lerp(want,Math.min(1,1.25*dt/angle)).normalize()}s.v.copy(dir).multiplyScalar(speed);s.m.quaternion.setFromUnitVectors(UP,dir)}
   const prev=s.m.position.clone();s.m.position.addScaledVector(s.v,dt);if(s.kind==='missile'&&window.MissileVisuals)MissileVisuals.trail(s,dt);line.set(prev,s.m.position);line.closestPointToPoint(center,true,near);const wall=segmentWorldHit(prev,s.m.position,s.sourceId);
   if(wall&&near.distanceTo(center)>=s.radius){burst(wall.point,s.kind==='missile'?6:3,s.kind==='missile'?.5:.25);finish(i)}
   else if(!over&&near.distanceTo(center)<s.radius){indirectHit(s.damage,player.g.position.clone(),5,s.source);burst(near,s.kind==='missile'?10:6,s.kind==='missile'?.6:.3);if(s.kind==='missile')sfx('blast',near);finish(i)}
   else if(s.life<=0)finish(i)}}
 // Arm guns: rounds alternate sides in phase 1, every gun fires from phase 2, faster and denser in phase 3.
 function fireRound(u,b){const phase=u.bossPhase,speed=[140,150,170][phase-1],guns=phase===1?(b.burst.left%2?[0,1]:[3,4]):[0,1,3,4],center=playerCenter(),lead=new V().fromArray(spaceVelocity||[0,0,0]);
  for(const i of guns){if(budget()<1)break;const origin=muzzle(u,i),aim=center.clone().addScaledVector(lead,origin.distanceTo(center)/speed*.6).add(new V((Math.random()-.5)*6,(Math.random()-.5)*5,(Math.random()-.5)*6));const dir=aim.sub(origin).normalize();launch(u,'bolt',origin,dir.clone().multiplyScalar(speed),[40,46,52][phase-1]);beam(origin,origin.clone().addScaledVector(dir,5),0xffc58a,1.2,.07);b.recoil[i]=1}
  sfx('cannon',muzzle(u,guns[0]))}
 function launchMissile(u,b){if(budget()<1)return;const k=b.salvo.left,s=k%2?1:-1,local=new V(s*(9+3*(k%3)),20,-4-2*(k%4)),origin=u.g.localToWorld(local),dir=new V(s*.55,.8,-.25).applyQuaternion(u.g.quaternion).normalize();launch(u,'missile',origin,dir.multiplyScalar(36),62);if(k%2)sfx('missile',origin)}
 function startAttack(u,b,kind){if(kind==='barrage')b.burst={left:[3,4,5][u.bossPhase-1],clock:.45,interval:u.bossPhase===3?.14:.2};else if(kind==='salvo'){b.salvo={left:[6,8,12][u.bossPhase-1],clock:.3};sfx('lock',null)}else{b.attack={kind,t:0,hit:false};if(kind==='cannon'){b.cannonCd=b.mode==='guard'?15:11;sfx('saberOn',null);sfx('warning',null)}else{b.ramCd=u.bossPhase===3?6:8;sfx('servo',u.g.position);sfx('warning',null)}}}
 function choose(u,b,distance){const phase=u.bossPhase,guard=b.mode==='guard',w=[['barrage',3],['salvo',2]];if(b.cannonCd<=0)w.push(['cannon',guard?1.5:2]);if(!guard&&phase>=2&&b.ramCd<=0&&distance<180)w.push(['ram',phase===3?3:2]);const kind=pick(w);startAttack(u,b,kind);b.cool=kind==='barrage'?[2.6,2,1.5][phase-1]:kind==='salvo'?[3,2.5,2][phase-1]:1.2}
 // World-space beam meshes live outside the boss group so their length is in metres.
 function effectsFor(b){if(!b.fx){const laser=new THREE.Mesh(tube,additive(0xff4a3a)),core=new THREE.Mesh(tube,additive(0xfff1d8)),glow=new THREE.Mesh(tube,additive(0xff8a3c));for(const m of [laser,core,glow]){m.visible=false;m.frustumCulled=false;scene.add(m)}b.fx={laser,core,glow}}return b.fx}
 function stretch(m,origin,dir,length,radius){m.visible=true;m.position.copy(origin);m.quaternion.setFromUnitVectors(UP,dir);m.scale.set(radius,length,radius)}
 function cannon(u,b,dt){const a=b.attack,fx=effectsFor(b),r=parts(u),origin=r?r.cannon.getWorldPosition(new V()):u.g.localToWorld(new V(0,-5,20)),dir=forward(u);a.t+=dt;
  if(a.t<2.2){const k=a.t/2.2;if(r){r.charge.visible=true;r.charge.scale.setScalar(.015+.09*k*(.85+.15*Math.sin(a.t*40)))}const length=segmentWorldHit(origin,origin.clone().addScaledVector(dir,650),u.id)?.distance||650;stretch(fx.laser,origin,dir,length,.25+.25*k);fx.laser.material.opacity=a.t>1.8?(Math.sin(a.t*60)>0?1:.25):.55}
  else if(a.t<3.4){if(!a.fired){a.fired=true;sfx('beam',null);sfx('blastHeavy',null);fx.laser.visible=false}const hit=segmentWorldHit(origin,origin.clone().addScaledVector(dir,700),u.id),length=hit?.distance||700,fade=Math.min(1,(3.4-a.t)/.25,(a.t-2.2)/.08);
   stretch(fx.core,origin,dir,length,2.2*fade);stretch(fx.glow,origin,dir,length,5.5*fade);fx.glow.material.opacity=.45+.2*Math.sin(a.t*50);if(r)r.charge.scale.setScalar(.12*fade);shake=Math.max(shake,.35);
   if(hit&&Math.random()<dt*14)burst(hit.point,5,1.2);const center=playerCenter(),near=new THREE.Line3(origin,origin.clone().addScaledVector(dir,length)).closestPointToPoint(center,true,new V());
   if(!a.hit&&!over&&near.distanceTo(center)<6.5){a.hit=true;indirectHit(300,player.g.position.clone(),5,origin);shake=1.2}}
  else{fx.core.visible=fx.glow.visible=false;if(r)r.charge.visible=false;b.overheat=3;b.attack=null}}
 function ram(u,b,dt){const a=b.attack;a.t+=dt;
  if(a.t<1){b.vel.addScaledVector(forward(u),-14*dt);a.dir=playerCenter().sub(u.g.position).normalize()}
  else if(a.t<2.4){if(!a.dashing){a.dashing=true;sfx('boost',null);sfx('boost',u.g.position)}b.vel.copy(a.dir).multiplyScalar(118);const to=playerCenter().sub(u.g.position);
   if(!a.hit&&!over&&to.length()<30){a.hit=true;indirectHit(220,player.g.position.clone(),5,u.g.position.clone());const away=to.normalize();player.g.position.addScaledVector(away,9);if(Array.isArray(spaceVelocity))spaceVelocity.splice(0,3,...away.multiplyScalar(45).toArray());shake=1.3;sfx('blastHeavy',null);burst(player.g.position.clone().add(new V(0,4,0)),18,1);b.vel.multiplyScalar(-.15);a.t=2.4;return}// the claws connect: stop short instead of flying through the pilot
   if(to.dot(a.dir)<-25)a.t=Math.max(a.t,2.4)}
  else if(a.t<3.6)b.vel.multiplyScalar(Math.exp(-3*dt));else b.attack=null}
 function steer(u,b,dt){const p=u.g.position,target=player.g.position,move=MOVE[u.bossPhase],desired=new V();
  {const to=target.clone().sub(p),distance=to.length(),flat=to.clone().setY(0).normalize(),side=new V(-flat.z,0,flat.x).multiplyScalar(b.strafe*move.strafe);desired.copy(to.normalize()).multiplyScalar(clamp((distance-move.range)*.5,-move.speed,move.speed)).add(side);desired.y+=clamp(target.y+18-p.y,-10,10)}
  if(b.attack?.kind==='cannon')desired.multiplyScalar(.15);if(b.stagger>0)desired.set(0,0,0);if(desired.length()>move.speed)desired.setLength(move.speed);
  const dv=desired.sub(b.vel),limit=move.accel*dt;if(dv.length()>limit)dv.setLength(limit);b.vel.add(dv)}
 function move(u,b,dt){const p=u.g.position,old=p.clone();if(b.attack?.kind!=='ram'||b.attack.t<1||b.attack.t>=2.4)steer(u,b,dt);p.addScaledVector(b.vel,dt);
  // Stay inside the arena in front of the asteroid (clear of the hangar deck, which ends near z -310).
  p.x=clamp(p.x,-330,330);p.y=clamp(p.y,-60,260);p.z=clamp(p.z,-262,260);for(let i=0;i<3;i++){const k=['x','y','z'][i];if(Math.abs(p[k]-old[k]-b.vel[k]*dt)>1e-6)b.vel[k]=0}
  const to=playerCenter().sub(p),yawTarget=Math.atan2(to.x,to.z),pitchTarget=clamp(-Math.atan2(to.y,Math.hypot(to.x,to.z)),-.45,.45),a=b.attack,
   rate=a?.kind==='cannon'?(a.t<1.8?.9:a.t<2.2?0:.2):a?.kind==='ram'&&a.t>=1?0:b.stagger>0?.15:[.5,.5,.6,.8][u.bossPhase],turn=clamp(wrap(yawTarget-b.yaw),-rate*dt,rate*dt);
  b.yaw=wrap(b.yaw+turn);b.pitch=approach(b.pitch,a?.kind==='cannon'&&a.t>=1.8?b.pitch:pitchTarget,1.5*rate+.2,dt);const right=new V(Math.cos(b.yaw),0,-Math.sin(b.yaw));b.roll=approach(b.roll,clamp(-b.vel.dot(right)*.008-turn/Math.max(dt,1e-3)*.5,-.22,.22)+(b.stagger>0?Math.sin(b.clock*9)*.05:0),3,dt);
  u.g.rotation.set(b.pitch,b.yaw,b.roll);if(u.bossVisual)u.bossVisual.position.y=Math.sin(b.clock*.8)*.6;u.velocity=p.clone().sub(old).multiplyScalar(1/Math.max(dt,.001));updateCollider(u)}
 // Arm stances (2026-11-06 user: "the hands move all the time, like a monster or an insect, and it is creepy; there is no need to move them:
 // face the pilot and move only the manipulator the attack in hand uses"). This replaces the 2026-10-30 sweeping, grasping and trailing arms.
 // At rest every arm holds one still, symmetric pose. Only the arms an attack needs move, and only while it lasts, then settle back:
 // barrage: both gun arms raise and aim at the pilot (recoil on each round). cannon: fired from the chest, which the folded arms leave clear,
 // so no arm moves (a wide brace read as a spider in the 30fps review). ram: only the claw arms cock back, thrust on the charge and recover. Missiles leave from the back, so the arms stay still for a salvo.
 // When the boss staggers the hull shudders; the arms hold their pose instead of flailing.
 // Arm groups: 0 upper gun arm, 1 lower gun arm, 2 claw arm (bone pairs 0-1, 2-3, 4-5; fingers 6 fore and 7 aft). Angles are radians, slide is in model units (0.1 is about 6 m).
 function stance(b){const a=b.attack;return a?.kind==='ram'?(a.t<1?'windup':a.t<2.4?'strike':'recover'):a?.kind==='cannon'?'brace':b.burst?'aim':'rest'}
 function turn(bone,goal,rate,dt){bone.rotation.set(approach(bone.rotation.x,goal[0],rate,dt),approach(bone.rotation.y,goal[1],rate,dt),approach(bone.rotation.z,goal[2],rate,dt))}
 // A shoulder swings the whole arm forward (f) or up (r) and slides along its rail (sl); the elbow bends it forward (eb) and keeps the gun barrel facing front by the share `keep` of the swing.
 function limb(shoulder,elbow,s,g,dt,rate,f,r,sl,eb,keep,pitch=0,aim=0){turn(shoulder,[0,-s*f,s*r],rate,dt);shoulder.position.z=approach(shoulder.position.z,shoulder.userData.rest.z+sl,rate,dt);turn(elbow,[pitch,s*f*keep-s*eb+aim,0],rate,dt)}
 // At rest the arms fold forward against the hull (guns up, claws closed in front): spread wide, even a still pose read as a spider.
 // [forward swing, raise, slide, elbow bend] per stance for the gun arms; [swing, raise, slide, elbow, fore finger, aft finger] for the claws.
 const REST_GUN=[.5,-.25,0,.6],REST_CLAW=[.7,-.3,0,.9,.1,.1],
  GUN={rest:REST_GUN,aim:[.22,.16,.03,.2],brace:REST_GUN,windup:REST_GUN,strike:REST_GUN,recover:REST_GUN},
  CLAW={rest:REST_CLAW,aim:REST_CLAW,brace:REST_CLAW,windup:[-.7,.45,-.16,-.55,.78,.78],strike:[1.05,.02,.17,.15,-.12,-.12],recover:[.4,.2,.03,.1,.05,.05]};
 function pose(u,b,dt){const r=parts(u);if(!r)return;const player_=playerCenter(),local=u.g.worldToLocal(player_.clone()),yaw=clamp(Math.atan2(local.x,local.z),-.6,.6),pitch=clamp(-Math.atan2(local.y,Math.hypot(local.x,local.z)),-.4,.4),t=b.clock,
   mode=stance(b),rate=mode==='strike'?14:mode==='windup'?6:mode==='aim'?5:mode==='brace'?4:2.5;
  // The hull leans with its travel (smoothed velocity in its own frame); the arms do not trail it.
  const loc=b.vel.clone().applyQuaternion(u.g.quaternion.clone().invert());b.lag.set(approach(b.lag.x,loc.x,2.2,dt),approach(b.lag.y,loc.y,2.2,dt),approach(b.lag.z,loc.z,2.2,dt));
  const lz=clamp(b.lag.z/22,-1,1),lx=clamp(b.lag.x/22,-1,1);
  for(const side of [0,1]){const s=side?-1:1,bone=i=>r.bones[1+side*8+i];
   for(const g of [0,1]){const i=side*3+g,recoil=b.recoil[i]=Math.max(0,b.recoil[i]-dt*4),goal=GUN[mode],aiming=mode==='aim';
    limb(bone(g*2),bone(g*2+1),s,g,dt,rate,goal[0],goal[1]-(g?.08:0),goal[2]-.05*recoil,goal[3],.8,(aiming?clamp(pitch*.8,-.35,.35):0)-.55*recoil,aiming?clamp(yaw*.9,-.5,.5):0)}
   const c=CLAW[mode];limb(bone(4),bone(5),s,2,dt,rate,c[0],c[1],c[2],c[3],.3);
   turn(bone(6),[0,-s*c[4],0],mode==='strike'?22:5,dt);turn(bone(7),[0,s*c[5],0],mode==='strike'?22:5,dt)}
  // Hull: leans into its travel, rocks back as it winds up and drives forward on the strike, and shudders when it is hit.
  const v=u.bossVisual,a=b.attack,leanX=(a?.kind==='ram'?(a.t<1?-.2:a.t<2.4?.28:0):a?.kind==='cannon'?-.05:.12*lz)+(b.stagger>0?.05*Math.sin(t*13):0),leanZ=a?.kind==='cannon'?0:-.1*lx+(b.stagger>0?.06*Math.sin(t*11):0);
  v.rotation.x=approach(v.rotation.x,leanX,2.4,dt);v.rotation.z=approach(v.rotation.z,leanZ,2.4,dt);v.rotation.y=approach(v.rotation.y,0,1.5,dt);
  const thrust=clamp(.5+b.vel.length()/30+(b.attack?.kind==='ram'&&b.attack.t>=.6&&b.attack.t<2.4?1.6:0),.4,2.6),hot=b.overheat>0;
  r.flames.forEach((m,i)=>{m.scale.z=.2*thrust*(.85+.15*Math.sin(t*37+i*2));m.material.color.setHex(hot?(Math.sin(t*18)>0?0xff5a2a:0xff9a3a):0x9fd4ff)});
  if(hot&&!b.attack){r.charge.visible=true;r.charge.material.color.setHex(0xff4a2a);r.charge.scale.setScalar(.05+.015*Math.sin(t*14))}else r.charge.material.color.setHex(0xffb070);
  const shield=b.mode==='guard';r.barrier.material.uniforms.time.value=t;if(!shield&&b.breakFade>0){b.breakFade=Math.max(0,b.breakFade-dt);const k=1-b.breakFade;r.barrier.scale.set(1.24+.4*k,1+.4*k,.95+.4*k);r.barrier.material.uniforms.opacity.value=1-k;r.barrier.visible=b.breakFade>0}else r.barrier.visible=shield}
 function teardown(){while(shots.length)finish(shots.length-1);if(active?.brain?.fx)for(const m of Object.values(active.brain.fx))m.removeFromParent();active=null}
 // The barrier is gone (2026-11-06: the boss waits inside the hangar instead); kept for lock-on callers.
 function blocksLine(){return false}
 // --- the entrance (2026-11-06) ------------------------------------------------------------------------------------------------
 // Both reactors are down: the hangar doors slide open, the boss powers up inside, glides out past the landing deck and turns to the pilot. The
 // lines are scene 'vesper8' in stage-story.js; the motion, the doors and the camera run on this clock (the scene's own `frame` and `camera` hooks).
 const DOOR_END=5.2,MOVE_START=6,MOVE_END=18;
 const ent={t:0,prev:null,path:null};
 function entrancePoint(port,t){const fin=port.out.clone().add(new V(0,6,40)),x=Math.min(1,Math.max(0,(t-MOVE_START)/(MOVE_END-MOVE_START))),k=.3*x+.7*smooth(0,1,x);return port.rest.clone().lerp(fin,k)}
 function entranceCamera(port,u,t){const m=port.mouth,at=(x,y,z)=>m.clone().add(new V(x,y,z)),boss=u.g.position;let eye,look,fov=null;
  if(t<5.8){const k=t/5.8;eye=at(150-30*k,25,340-70*k);look=at(0,-4,0);fov=48}
  else if(t<10.6){const k=(t-5.8)/4.8;eye=at(-120+10*k,-46+6*k,175-45*k);look=boss.clone().add(new V(0,2,0));fov=50-6*k}
  else if(t<15.6){eye=at(215,14,135);look=boss.clone().add(new V(0,2,0));fov=50}
  else{const k=Math.min(1,(t-15.6)/6);eye=boss.clone().add(new V(-70+30*k,-34+10*k,250-40*k));look=boss.clone().add(new V(0,4,0));fov=48}
  return {eye:eye.toArray(),look:look.toArray(),fov}}
 function begin(u,b){const fr=window.FortressRuntime,port=fr?.port?.();
  if(!port||!window.StageStory){endEntrance(u,b,port);return}
  window.FortressRuntime?.clearShots?.();b.mode='emerging';u.dormant=false;u.g.visible=true;u.g.position.copy(port.rest);u.g.rotation.set(0,0,0);b.yaw=0;b.pitch=0;b.roll=0;b.vel.set(0,0,0);b.stagger=0;b.attack=null;b.burst=b.salvo=null;
  ent.t=0;ent.prev=port.rest.clone();sfx('servo',port.mouth);sfx('warning',null);shake=Math.max(shake,.3);
  const ok=window.StageStory.play('vesper8',{unit:u,
   frame:d=>{ent.t+=d;b.clock+=d;fr.openDoors(smooth(0,DOOR_END,ent.t));if(ent.t<DOOR_END)shake=Math.max(shake,.12);
    if(ent.t>=MOVE_START){if(!ent.boosted){ent.boosted=true;sfx('boost',port.mouth)}const to=entrancePoint(port,ent.t);b.vel.copy(to).sub(ent.prev).multiplyScalar(1/Math.max(d,1e-3));ent.prev.copy(to);u.g.position.copy(to);shake=Math.max(shake,.1);if(ent.t<MOVE_START+6&&(ent.puff=(ent.puff||0)-d)<=0){ent.puff=.22;for(const f of (parts(u)?.flames||[]))burst(f.getWorldPosition(new V()),3,.8)}}
    u.g.updateMatrixWorld(true);pose(u,b,d)},
   camera:()=>entranceCamera(port,u,ent.t),
   onEnd:()=>endEntrance(u,b,port)});
  if(!ok)endEntrance(u,b,port)}
 function endEntrance(u,b,port){window.FortressRuntime?.openDoors?.(1);ent.boosted=false;const fin=port?port.out.clone().add(new V(0,6,40)):u.g.position.clone();u.dormant=false;u.g.visible=true;u.g.position.copy(fin);b.vel.set(0,0,0);b.yaw=0;b.pitch=0;b.roll=0;u.g.rotation.set(0,0,0);
  b.mode='hunt';b.stagger=0;b.cool=1.6;b.attack=null;b.burst=b.salvo=null;u.g.updateMatrixWorld(true);updateCollider(u)}

 function tick(dt){let u=targets.find(t=>t.mobileBoss&&!t.dead);if(active&&active!==u)teardown();bar.hidden=!u||titleActive||over||u.dormant;if(!u||!u.brain||paused||over||window.Deployment?.active())return;active=u;const b=u.brain;
  if(b.mode==='dormant'){if(!targets.some(t=>t.id.startsWith('OUTER-RELAY-')&&!t.dead))begin(u,b);return}
  if(b.mode==='emerging')return;
  b.clock+=dt;
  // Overheated after the main cannon: hits taken in this window bite 50% deeper (never the killing blow, which damage() owns).
  const lost=b.hp-u.hp;if(lost>0&&b.overheat>0)u.hp=Math.max(1,u.hp-lost*.5);b.hp=u.hp;
  const shield=false,phase=u.hp/u.max<.3?3:u.hp/u.max<.65?2:1;
  if(phase>u.bossPhase){u.bossPhase=phase;b.stagger=2.2;b.attack=null;b.burst=b.salvo=null;if(b.fx)b.fx.laser.visible=b.fx.core.visible=b.fx.glow.visible=false;if(parts(u))parts(u).charge.visible=false;sfx('blastHeavy',null)}
  b.cannonCd-=dt;b.ramCd-=dt;b.overheat=Math.max(0,b.overheat-dt);if((b.strafeClock-=dt)<=0){b.strafe*=-1;b.strafeClock=5+Math.random()*3}
  if(b.stagger>0){b.stagger-=dt;if((b.smoke-=dt)<=0){const p=hullPoint(u);burst(p,14,1.4);sfx('blast',p);shake=Math.max(shake,.35);b.smoke=.28}}
  else{if(u.bossPhase===3&&(b.smoke-=dt)<=0){burst(hullPoint(u),4,.7);b.smoke=.6}
   if(b.attack)(b.attack.kind==='cannon'?cannon:ram)(u,b,dt);else if((b.cool-=dt)<=0)choose(u,b,u.g.position.distanceTo(player.g.position));
   if(b.burst&&(b.burst.clock-=dt)<=0){fireRound(u,b);b.burst.clock=b.burst.interval;if(--b.burst.left<=0)b.burst=null}
   if(b.salvo&&(b.salvo.clock-=dt)<=0){launchMissile(u,b);b.salvo.clock=.09;if(--b.salvo.left<=0)b.salvo=null}}
  move(u,b,dt);pose(u,b,dt);updateShots(dt);
  const text='SERAPH / セラフ / '+(shield?'外周障壁稼働':'PHASE '+u.bossPhase)+' / '+Math.ceil(u.hp/u.max*100)+'%';if(bar.querySelector('b').textContent!==text)bar.querySelector('b').textContent=text;bar.querySelector('i').style.width=Math.max(0,u.hp/u.max*100)+'%'}
 function state(){const u=targets?.find(t=>t.mobileBoss),b=u?.brain;return {status,boss:u?{hp:u.hp,dormant:!!u.dormant,phase:u.bossPhase,fired:u.bossFired||0,mode:b?.mode,attack:b?.attack?.kind||(b?.burst?'barrage':b?.salvo?'salvo':null),stagger:b?.stagger>0,overheat:b?.overheat>0,shots:shots.length,position:u.g.position.toArray()}:null}}
 window.VesperBoss={load,attach,tick,model,state,blocksLine};
})();
