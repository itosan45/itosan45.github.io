/* BASILISK: stage 5 land mobile armour (2026-10-26 user: "stage 5 is too easy; a ground-only mobile weapon boss in the spirit
   of the Rhinoceros from Rise from the Ashes", then "the lower body is off: use Meshy or the Hugging Face model", then "is the
   cannon all it has? I want missiles and machine guns, and the cannon turret must turn toward the player"). The body is the
   "heavy quadrupedal battle mech" from Scenario's 3D Collection (CC BY 4.0, Hugging Face), reduced and repainted by
   trials/scenario-3d/tools/build_quad_walker.mjs and rebuilt here at load into hull / turret ring / cannon barrel pieces plus one
   skinned mesh for the four jointed legs. The turret yaws on its ring and the 20 m-class cannon elevates on its own, so the shell
   leaves along the real barrel; two shoulder racks (3x3 cells each) launch the 18-cell salvos; two gatling guns on the turret
   sweep independently; the hull-mounted rotary joins in the last phase. It vents red-hot after heavy attacks, which is the
   opening (hits bite 50% deeper). Whole boss: 7 draw calls (hull, turret, barrel, legs, two gatlings, steam), not the 25 of the
   hand-assembled first version. Reasoning: docs/design/2026-10-26-land-boss.md. */
(function(){
 'use strict';
 const ID='BASILISK',HP=11250,UP=new THREE.Vector3(0,1,0),SCALE=3.1;
 // Preferred range, top speed, acceleration and strafe per phase (1: full health, 2: below 60%, 3: below 30%).
 const MOVE=[null,{range:95,speed:18,accel:9,strafe:9},{range:80,speed:22,accel:12,strafe:12},{range:65,speed:26,accel:15,strafe:15}];
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),approach=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt)),stepAngle=(a,goal,rate,dt)=>a+clamp(wrap(goal-a),-rate*dt,rate*dt),
  pick=w=>{let r=Math.random()*w.reduce((s,[,x])=>s+x,0);for(const [k,x] of w)if((r-=x)<=0)return k;return w[0][0]};
 const bar=document.createElement('aside');bar.id='landBossStatus';bar.hidden=true;bar.style.cssText='position:absolute;top:13.5%;left:25%;width:30%;max-width:400px;pointer-events:none;color:#ffd8b1;font:10px monospace;text-align:center';bar.innerHTML='<b></b><div style="height:4px;background:#3e3439;margin-top:5px"><i style="display:block;height:100%;background:#e6a06c;width:100%"></i></div>';document.getElementById('hud').appendChild(bar);
 const additive=color=>new THREE.MeshBasicMaterial({color,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}),
  boltGeometry=new THREE.CylinderGeometry(.35,.35,5,6),shellGeometry=new THREE.CylinderGeometry(.9,.9,7,8),boltMaterial=additive(0xffb36b),shellMaterial=additive(0xff7448),
  flashGeometry=new THREE.ConeGeometry(.2,.9,6,1,true).rotateZ(Math.PI/2),flashMaterial=additive(0xffd9a0),
  tube=new THREE.CylinderGeometry(1,1,1,8,1,true).translate(0,.5,0),shots=[],pool=[];
 // Model space (front -X, up +Y, measured from orthographic renders and a height grid of the reduced model). The turret ring
 // turns about (PX,PZ); everything above TURRET_Y turns with it; the cannon barrel elevates about BREECH.
 const PX=.05,PZ=.04,TURRET_Y=3.9,BREECH=[-3.6,5.28,-.65],BARREL_CUT=[-3.4,4.3],
  LM={cannon:[-6.8,6.0,-.74],cannonDir:[-.97,.22,-.05],rotary:[-3.05,1.4,.42],steam:[2.1,5.9,.4]},
  RACKS=[{at:[-1.25,5.8,-.5],dir:[-.7,.66,-.3]},{at:[-.65,4.95,1.15],dir:[-.7,.66,.3]}],GATS=[{at:[-1.9,4.75,.95],side:1},{at:[-2.6,5.55,-1.45],side:-1}];
 const L=a=>new THREE.Vector3(...a),GAT_SCALE=1.4;
 // --- asset: loaded once at boot (index.html) and before the stage-5 demo; every boss instance is built from it ------------
 // The paint is vertex colour in linear units (olive hull, grey plates, dark seams, red stripes); added weapons use the same
 // palette so they read as part of the machine.
 const PAL={olive:[.106,.112,.071],drab:[.082,.087,.087],dark:[.012,.014,.015],steel:[.05,.056,.062],red:[.133,.026,.004],cream:[.3,.28,.22]};
 const Qt=new THREE.Quaternion(),Et=new THREE.Euler(),Mt=new THREE.Matrix4(),St=new THREE.Vector3(1,1,1),Vt=new THREE.Vector3(),CYL=(a,b,h,n)=>new THREE.CylinderGeometry(a,b,h,n),BOX=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
 // A coloured, non-indexed copy of a primitive, placed in the pieces' own frame.
 function piece(geo,col,x=0,y=0,z=0,rx=0,ry=0,rz=0){const g=geo.index?geo.toNonIndexed():geo.clone();g.applyMatrix4(Mt.compose(Vt.set(x,y,z),Qt.setFromEuler(Et.set(rx,ry,rz)),St));const n=g.attributes.position.count,c=new Float32Array(n*3);for(let i=0;i<n;i++)c.set(col,i*3);g.setAttribute('color',new THREE.BufferAttribute(c,3));g.deleteAttribute('uv');return g}
 const raw=g=>({p:g.attributes.position.array,nr:g.attributes.normal.array,c:g.attributes.color.array,n:g.attributes.position.count});
 function make(parts,skin){let n=0;for(const q of parts)n+=q.n;const g=new THREE.BufferGeometry(),p=new Float32Array(n*3),nr=new Float32Array(n*3),c=new Float32Array(n*3);let o=0;for(const q of parts){p.set(q.p,o);nr.set(q.nr,o);c.set(q.c,o);o+=q.n*3}
  g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(nr,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));
  if(skin){const idx=new Uint16Array(n*4),w=new Float32Array(n*4);let k=0;for(const q of parts)for(let i=0;i<q.n;i++,k++){idx[k*4]=q.bone;w[k*4]=1}g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(idx,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(w,4))}return g}
 // A mesh node baked into the model's root space (positions, normals, vertex colour) as plain arrays.
 function bake(mesh,inv){const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry,a=g.attributes,n=a.position.count,rel=new THREE.Matrix4().multiplyMatrices(inv,mesh.matrixWorld),p=new Float32Array(n*3),nr=new Float32Array(n*3),c=new Float32Array(n*3),v=new THREE.Vector3();
  for(let i=0;i<n;i++){v.fromBufferAttribute(a.position,i).applyMatrix4(rel).toArray(p,i*3);if(a.normal)v.fromBufferAttribute(a.normal,i).transformDirection(rel).toArray(nr,i*3);if(a.color){c[i*3]=a.color.getX(i);c[i*3+1]=a.color.getY(i);c[i*3+2]=a.color.getZ(i)}else c.set(PAL.drab,i*3)}return {p,nr,c,n}}
 // One 3x3 rack in its own frame (+Z is the firing axis): a box with a framed face, dark tube mouths and a missile nose in each.
 function rackParts(){const out=[],tubes=[],box=(w,h,d,col,x,y,z)=>out.push(piece(BOX(w,h,d),col,x,y,z));
  box(1.15,1,1.6,PAL.olive,0,0,-.8);box(1.27,1.12,.1,PAL.drab,0,0,-.02);box(.55,.5,.8,PAL.drab,0,-.72,-1.05);box(.1,.7,.9,PAL.red,.62,.05,-.7);box(.1,.7,.9,PAL.red,-.62,.05,-.7);
  for(let iy=-1;iy<=1;iy++)for(let ix=-1;ix<=1;ix++){const x=ix*.37,y=iy*.33;out.push(piece(CYL(.16,.16,.12,8),PAL.dark,x,y,.04,Math.PI/2),piece(CYL(.1,.1,.1,6),PAL.cream,x,y,.07,Math.PI/2),piece(CYL(0,.1,.2,6),PAL.red,x,y,.17,Math.PI/2));tubes.push([x,y,.4])}
  return {out,tubes}}
 // A gatling in its own frame (barrels point -X, spin about X): a body of revolution, so the spin reads while the shape stays one mesh.
 function gatParts(){const r=Math.PI/2,out=[piece(CYL(.2,.2,.8,10),PAL.drab,-.4,0,0,0,0,r),piece(CYL(.13,.13,.14,8),PAL.steel,.04,0,0,0,0,r),piece(CYL(.17,.17,.07,10),PAL.dark,-1.2,0,0,0,0,r),piece(CYL(.16,.16,.06,10),PAL.dark,-2.1,0,0,0,0,r)];
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2;out.push(piece(CYL(.04,.04,1.35,6),PAL.steel,-1.475,Math.cos(a)*.12,Math.sin(a)*.12,0,0,r))}return out}
 let trial=null,status='pending',promise=null;
 // Hull / turret / barrel by triangle centre (the body is one non-indexed mesh), the legs merged into one skinned geometry,
 // and the weapon geometry added to the turret. Everything is in model space, so the existing landmarks still apply.
 async function load(){
  if(promise)return promise;
  status='pending';
  promise=(async()=>{
   try{
    const {GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js');
    const loader=new GLTFLoader();
    const {prepareBasiliskTrial}=await import('./basilisk-visual-trial.js');
    const {stallLoad}=await import('./asset-stall-load.mjs?v=1');
    const gltf=await stallLoad(loader,'./generated_models/basilisk-visual-trial.glb');
    trial=prepareBasiliskTrial(THREE,gltf.scene);
    status='ready';
   }catch(error){
    status='failed';promise=null;console.error('BASILISK model unavailable',error);
   }
  })();
  return promise;
 }
 function model(){return trial?trialModel():null}
 function trialModel(){
  const root=new THREE.Group(),base=new THREE.Group(),pivot=new THREE.Group(),walker=new THREE.Group();
  root.name='BASILISK / land mobile armour';root.add(base);base.add(pivot);pivot.add(walker);
  pivot.rotation.y=Math.PI/2;pivot.scale.setScalar(SCALE);
  const material=trial.material.clone();material.emissive.setHex(0xff3a10);material.emissiveIntensity=0;
  // Close the opening left by the separate rotating turret with a recessed deck.
  const deck=new THREE.Mesh(trial.deckGeometry,trial.deckMaterial);
  deck.position.copy(trial.turret);deck.position.y-=.22;deck.receiveShadow=true;walker.add(deck);
  const bones=trial.pivots.map(([name,position])=>{const bone=new THREE.Bone();bone.name=name;bone.position.copy(position);return bone});
  trial.pivots.forEach(([, ,parent],i)=>(parent<0?walker:bones[parent]).add(bones[i]));
  const skin=new THREE.SkinnedMesh(trial.geometry,material);
  skin.castShadow=skin.receiveShadow=true;skin.frustumCulled=false;walker.add(skin);
  walker.updateMatrixWorld(true);skin.bind(new THREE.Skeleton(bones),skin.matrixWorld);
  const legs={};
  ['FL','FR','RL','RR'].forEach((key,i)=>{
   const [thigh,shin,foot]=bones.slice(i*3,i*3+3);
   legs[key]={thigh,shin,foot,thighRest:thigh.quaternion.clone(),shinRest:shin.quaternion.clone(),phase:i===0||i===3?0:.5};
  });
  const turret=bones[13],barrel=bones[14];
  const mark=(name,point,parent)=>{const node=new THREE.Object3D();node.name=name;node.position.copy(point);parent.add(node);return node};
  const cannon=mark('cannon',trial.tip.clone().sub(trial.breech),barrel);
  const rotary=mark('rotary',trial.rotary,walker);
  const racks=trial.racks.map(({at,sign},i)=>({
   dir:new V(-.86,.46,.21*sign).normalize(),parent:walker,
   tubes:Array.from({length:6},(_,j)=>mark('rack'+i+'_'+j,at.clone().add(new V(0,(Math.floor(j/3)-.5)*.18,(j%3-1)*.18)),walker))
  }));
  const gats=trial.guns.map((at,i)=>{
   const aim=mark('gunAim'+i,at,walker),spin=new THREE.Object3D();
   const flash=new THREE.Mesh(flashGeometry,flashMaterial);flash.position.x=-.07;flash.visible=false;aim.add(flash);
   return {aim,spin,muzzle:mark('gatling'+i,new V(),aim),flash,yaw:0,pitch:0,angle:0,spinRate:0,flashT:0};
  });
  const steam=new THREE.Mesh(window.VernierFlame.geometry(THREE,1.44),window.VernierFlame.material(THREE,0xff7a35,.5));
  steam.position.copy(trial.steam);steam.position.y+=1.1;steam.scale.set(1,2.4,1);steam.frustumCulled=false;steam.visible=false;walker.add(steam);
  root.userData.rig={base,pivot,walker,material,skin,legs,turret,barrel,muzzles:{cannon,rotary,racks},gats,steam,
   gait:0,restY:-.12,aim:{yaw:0,pitch:0},recoil:0,coreLocal:trial.core,cannonDir:trial.cannonDir,
   aimCenter:trial.breech,barrelRestX:barrel.position.x};
  return root;
 }
 // Legs: diagonal pairs step together; a swing leg flexes its knee. Amplitude follows speed, cadence is capped.
 const AX=new THREE.Vector3(0,0,1),qa=new THREE.Quaternion();
 function basicWalk(r,speed,dt,time){const moving=clamp(speed/14,0,1);r.gait+=dt*clamp(speed*.42,0,7)*(moving>.02?1:0);
  for(const k in r.legs){const l=r.legs[k],ph=r.gait+l.phase,swing=-.34*moving*Math.sin(ph),lift=.5*moving*Math.max(0,-Math.cos(ph)),idle=.03*Math.sin(time*1.3+l.phase);
   l.thigh.quaternion.copy(l.thighRest).multiply(qa.setFromAxisAngle(AX,swing+idle));l.shin.quaternion.copy(l.shinRest).multiply(qa.setFromAxisAngle(AX,lift-idle))}
  r.walker.position.y=r.restY+.04*Math.sin(time*1.7)}
 function walk(r,speed,dt,time){
  if(!window.QuadrupedGait){basicWalk(r,speed,dt,time);return}
  r.detailedGait||=QuadrupedGait.create(THREE,r,r.base.parent.parent||r.base.parent);r.detailedGait.update(dt,time);
 }
 // The turret ring, the cannon's elevation and both gatlings follow the pilot on their own; the legs and hull only turn slowly.
 // Directions are worked out in the walker's own space (the model's frame), so the yaw is atan2 of the target on the ground plane.
 const TURRET_LIMIT=2,TURRET_RATE=1.9,PITCH_RATE=1.3,GUN_RATE=3.4,_inv=new THREE.Matrix4(),PIVOT3=new THREE.Vector3(PX,5,PZ),PSI0=Math.atan2(LM.cannonDir[2],-LM.cannonDir[0]),E0=Math.asin(LM.cannonDir[1]/Math.hypot(...LM.cannonDir));
 function aim(u,b,dt){const r=u.g.userData.rig;if(!r)return;dt=Math.min(.1,Math.max(0,dt));r.walker.updateWorldMatrix(true,false);_inv.copy(r.walker.matrixWorld).invert();
  const slow=b.overheat>0||b.stagger>0?.35:1,pilot=center().applyMatrix4(_inv),objective=b.attack?.goal==='objective'?protectedPoint():null,
   d=(b.attack?.kind==='cannon'&&b.attack.dir)?b.attack.dir.clone().transformDirection(_inv):(objective?objective.applyMatrix4(_inv):pilot.clone()).sub(r.aimCenter||PIVOT3),a=r.aim;
  const cannonDir=r.cannonDir,psi0=cannonDir?Math.atan2(cannonDir.z,-cannonDir.x):PSI0,e0=cannonDir?Math.asin(cannonDir.y):E0;
  a.yaw=stepAngle(a.yaw,clamp(wrap(Math.atan2(d.z,-d.x)-psi0),-TURRET_LIMIT,TURRET_LIMIT),TURRET_RATE*slow,dt);
  a.pitch=stepAngle(a.pitch,clamp(e0-Math.atan2(d.y,Math.hypot(d.x,d.z)),-.6,.35),PITCH_RATE*slow,dt);
  r.turret.rotation.y=a.yaw;r.barrel.rotation.z=a.pitch;if(r.barrelMesh)r.barrelMesh.position.x=r.recoil*.8;else r.barrel.position.x=r.barrelRestX+r.recoil*.8;
  const c=Math.cos(a.yaw),s=Math.sin(a.yaw);
  for(const g of r.gats){const px=g.aim.position.x,pz=g.aim.position.z,dw=pilot.clone().sub(new THREE.Vector3(r.turret.position.x+px*c+pz*s,r.turret.position.y+g.aim.position.y,r.turret.position.z-px*s+pz*c)),tx=dw.x*c-dw.z*s,tz=dw.x*s+dw.z*c;
   if(g.aim.parent===r.walker){dw.copy(pilot).sub(g.aim.position);}
   const gx=g.aim.parent===r.walker?dw.x:tx,gz=g.aim.parent===r.walker?dw.z:tz;
   g.yaw=stepAngle(g.yaw,clamp(Math.atan2(gz,-gx),-2.1,2.1),GUN_RATE*slow,dt);g.pitch=stepAngle(g.pitch,clamp(-Math.atan2(dw.y,Math.hypot(gx,gz)),-.9,.45),GUN_RATE*slow,dt);
   g.aim.rotation.set(0,g.yaw,g.pitch,'YZX');g.spinRate=approach(g.spinRate,0,2.2,dt);g.angle+=g.spinRate*dt;g.spin.rotation.x=g.angle;if(g.flashT>0&&(g.flashT-=dt)<=0)g.flash.visible=false}}
 // Core box of the hull and legs, turned to the boss's yaw: the same collider shots, blades and walls use.
 const corners=[];for(let i=0;i<8;i++)corners.push(new THREE.Vector3());
 function bounds(u){const r=u.g.userData.rig;if(!r)return new THREE.Box3(new THREE.Vector3(u.g.position.x-16,0,u.g.position.z-16),new THREE.Vector3(u.g.position.x+16,20,u.g.position.z+16));
  u.g.updateMatrixWorld(true);r.pivot.updateMatrixWorld(true);const b=r.coreLocal,box=new THREE.Box3();let i=0;for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])box.expandByPoint(corners[i++].set(x,y+r.restY,z).applyMatrix4(r.walker.matrixWorld));return box}
 function updateCollider(u){const c=worldColliders.find(c=>c.id===u.id);if(!c)return;const b=bounds(u);Object.assign(c,{minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z,minY:0,maxY:b.max.y,height:b.max.y})}
 // Called by index.html's structure() for the 'landboss' entry: dormant and hidden until the grunts are down. The model may
 // still be loading (it is preloaded at boot, so normally it is not); the body is fitted the moment it arrives.
 function install(u){if(u.g.userData.rig||u.dead||!targets.includes(u))return;const visual=model();if(!visual)return;u.g.add(visual);u.g.userData.rig=visual.userData.rig;visual.userData.rig.base.visible=true;u.g.updateMatrixWorld(true);const b=bounds(u);u.g.userData.targetCenter=u.g.worldToLocal(b.getCenter(new V()));updateCollider(u)}
 function spawn(x,z,id=ID){const g=new THREE.Group();g.name='BASILISK';scene.add(g);g.position.set(x,0,z);g.rotation.y=0;g.visible=false;
  const u={g,hp:HP,max:HP,type:'landboss',enemy:true,id,dead:false,dormant:true,cd:0,captureSite:false,landBoss:true,label:'スラオシャ',bossPhase:1,bossFired:0};
  const b=bounds(u);g.userData.targetCenter=new V(0,9,0);targets.push(u);
  worldColliders.push({minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z,minY:0,maxY:b.max.y,height:b.max.y,kind:'landboss',id,walkable:false});
  u.landBrain={mode:'dormant',clock:0,cool:3,cannonCd:9,ramCd:6,salvoCd:4,attack:null,burst:null,salvo:null,overheat:0,stagger:0,smoke:0,strafe:1,strafeClock:6,vel:new V(),yaw:0,aim:0,hp:HP,gunSide:0};
  if(status==='ready')install(u);else load().then(()=>install(u));return u}
 const parts=u=>u.g.userData.rig,center=()=>player.g.position.clone().add(new V(0,4,0)),
  protectedPoint=()=>{const a=window.MissionRuntime?.protectedActor?.();return a?a.g.position.clone().add(new V(0,3,0)):null};
 const wp=o=>o.getWorldPosition(new V());
 function budget(){return (coarseDeviceGlobal?36:64)-shots.length}
 function launch(u,kind,origin,velocity,damage,radius,aim){if(budget()<1)return;let m;if(kind==='missile'&&window.MissileVisuals){m=MissileVisuals.acquire(6);m.scale.multiplyScalar(2.6)}else{m=pool.pop()||new THREE.Mesh(boltGeometry);m.geometry=kind==='shell'?shellGeometry:boltGeometry;m.material=kind==='shell'?shellMaterial:boltMaterial}
  m.position.copy(origin);m.quaternion.setFromUnitVectors(UP,velocity.clone().normalize());scene.add(m);shots.push({kind,m,v:velocity,life:kind==='missile'?6.5:560/velocity.length(),age:0,damage,radius,source:origin.clone(),aim});u.bossFired++}
 function finish(i){const s=shots[i];if(s.kind==='missile'&&window.MissileVisuals)MissileVisuals.release(s.m);else{s.m.removeFromParent();if(pool.length<64)pool.push(s.m)}shots.splice(i,1)}
 function explode(s,point){const heavy=s.kind!=='bolt';burst(point,heavy?12:4,heavy?.8:.25);if(heavy)sfx(s.kind==='shell'?'blastHeavy':'blast',point);
  const objective=protectedPoint();if(objective&&point.distanceTo(objective)<(s.kind==='shell'?14:7))window.MissionRuntime.damageProtected(s.damage*.8)}
 function updateShots(dt){const c=center(),line=new THREE.Line3(),near=new V();
  for(let i=shots.length-1;i>=0;i--){const s=shots[i];s.age+=dt;s.life-=dt;
   if(s.kind==='missile'){const goal=s.aim==='objective'?protectedPoint()||c:c,speed=Math.min(95,s.v.length()+60*dt),dir=s.v.clone().normalize();if(s.age>.5&&s.age<3.8){const want=goal.clone().sub(s.m.position).normalize(),angle=dir.angleTo(want);if(angle>1e-4)dir.lerp(want,Math.min(1,1.1*dt/angle)).normalize()}s.v.copy(dir).multiplyScalar(speed);s.m.quaternion.setFromUnitVectors(UP,dir)}
   else if(s.kind==='shell')s.v.y-=4*dt;
   const prev=s.m.position.clone();s.m.position.addScaledVector(s.v,dt);if(s.kind==='missile'&&window.MissileVisuals)MissileVisuals.trail(s,dt);line.set(prev,s.m.position);line.closestPointToPoint(c,true,near);const wall=segmentWorldHit(prev,s.m.position,ID),ground=s.m.position.y<.3;
   if(!over&&near.distanceTo(c)<s.radius){indirectHit(s.damage,player.g.position.clone(),s.kind==='shell'?9:5,s.source);explode(s,near);finish(i)}
   else if(wall||ground){explode(s,wall?wall.point:s.m.position.clone().setY(.4));finish(i)}
   else if(s.life<=0)finish(i)}}
 // Two gatlings on the turret, each aimed along its own barrel: one at a time in phase 1, both after that, and the hull rotary joins in
 // the last phase while the hull faces the pilot. Shots leave along the barrels, so the spread is real, not drawn.
 function fireRound(u,b){const r=parts(u);if(!r)return;const speed=[0,165,175,190][u.bossPhase],guns=u.bossPhase===1?[r.gats[b.gunSide=1-b.gunSide]]:r.gats;
  for(const g of guns){const origin=wp(g.muzzle),dir=new V(-1,0,0).transformDirection(g.aim.matrixWorld);dir.x+=(Math.random()-.5)*.07;dir.y+=(Math.random()-.5)*.05;dir.z+=(Math.random()-.5)*.07;dir.normalize();
   launch(u,'bolt',origin,dir.clone().multiplyScalar(speed),[0,30,34,38][u.bossPhase],2.6);beam(origin,origin.clone().addScaledVector(dir,4),0xffc58a,.9,.06);g.spinRate=26;g.flashT=.06;g.flash.visible=true;g.flash.scale.setScalar(GAT_SCALE*(.8+Math.random()*.5))}
  if(u.bossPhase===3){const origin=wp(r.muzzles.rotary),to=center().sub(origin).normalize();if(new V(Math.sin(b.yaw),0,Math.cos(b.yaw)).angleTo(to)<.7){launch(u,'bolt',origin,to.clone().multiplyScalar(speed),30,2.6);beam(origin,origin.clone().addScaledVector(to,4),0xffc58a,.9,.06)}}
  sfx('cannon',u.g.position)}
 // Shoulder racks: 2 x 9 cells fire in turn along the racks' own axes (the turret may be facing anywhere); a third of the missiles go
 // for the defended power unit.
 function launchMissile(u,b){const r=parts(u);if(!r)return;const k=b.salvo.left,rk=r.muzzles.racks[k%2],origin=wp(rk.tubes[(k>>1)%rk.tubes.length]),dir=rk.dir.clone().transformDirection((rk.parent||r.turret).matrixWorld).add(new V((Math.random()-.5)*.25,(Math.random()-.5)*.15,(Math.random()-.5)*.25)).normalize();
  launch(u,'missile',origin,dir.multiplyScalar(30),48,4,k%3===0&&protectedPoint()?'objective':'player');burst(origin,2,.4);if(k%2)sfx('missile',origin)}
 function startAttack(u,b,kind){if(kind==='barrage')b.burst={left:[0,8,10,12][u.bossPhase],clock:0,interval:u.bossPhase===3?.12:.16};
  else if(kind==='salvo'){b.salvo={left:18,clock:.4};b.salvoCd=u.bossPhase===3?9:12;sfx('lock',null)}
  else{b.attack={kind,t:0,hit:false,goal:kind==='cannon'&&protectedPoint()&&Math.random()<.35?'objective':'player'};if(kind==='cannon'){b.cannonCd=[0,13,11,9][u.bossPhase];sfx('warning',null)}else{b.ramCd=u.bossPhase===3?7:10;sfx('servo',u.g.position);sfx('warning',null)}}}
 function choose(u,b,distance){const w=[['barrage',3]];if(b.salvoCd<=0)w.push(['salvo',2]);if(b.cannonCd<=0)w.push(['cannon',2]);if(b.ramCd<=0&&distance<75&&u.bossPhase>=2)w.push(['ram',2.5]);const kind=pick(w);startAttack(u,b,kind);b.cool=kind==='barrage'?[0,2,1.7,1.4][u.bossPhase]:kind==='salvo'?2.2:1}
 function effects(b){if(!b.fx){const laser=new THREE.Mesh(tube,additive(0xff3a2a));laser.visible=false;laser.frustumCulled=false;scene.add(laser);b.fx={laser}}return b.fx}
 // Main gun: a 2 s aim with a red sight line along the barrel (the turret and barrel track for 1.4 s, then lock), then one heavy shell
 // along the barrel (if the turret has not caught up it flies wide). Afterwards it vents.
 function mainGun(u,b,dt){const a=b.attack,r=parts(u);if(!r){b.attack=null;return}const fx=effects(b),origin=wp(r.muzzles.cannon),axis=(r.cannonDir?.clone()||L(LM.cannonDir)).transformDirection(r.barrel.matrixWorld);a.t+=dt;
  if(a.t<2){if(a.t<1.4||!a.locked){a.dir=((a.goal==='objective'&&protectedPoint())||center()).sub(origin).normalize();if(a.t>=1.4)a.locked=true}const hit=segmentWorldHit(origin,origin.clone().addScaledVector(axis,420),ID),length=hit?.distance||420;
   fx.laser.visible=true;fx.laser.position.copy(origin);fx.laser.quaternion.setFromUnitVectors(UP,axis);fx.laser.scale.set(.18,length,.18);fx.laser.material.opacity=a.t>1.4?(Math.sin(a.t*50)>0?1:.3):.5}
  else if(!a.fired){a.fired=true;fx.laser.visible=false;const dir=axis.angleTo(a.dir)<.14?axis:a.dir;launch(u,'shell',origin,dir.clone().multiplyScalar(260),260,6);beam(origin,origin.clone().addScaledVector(dir,9),0xffd29a,3,.12);burst(origin,10,.6);sfx('blastHeavy',origin);shake=Math.max(shake,.45);b.vel.addScaledVector(new V(0,0,-1).applyAxisAngle(UP,b.yaw),9);r.recoil=1}
  else if(a.t>2.6){b.attack=null;b.overheat=5.5;sfx('servo',u.g.position)}}
 // Ram: brace, then the walker lunges; contact throws the pilot clear.
 function ram(u,b,dt){const a=b.attack;a.t+=dt;
  if(a.t<.9){b.vel.multiplyScalar(Math.exp(-3*dt));a.dir=player.g.position.clone().sub(u.g.position).setY(0).normalize()}
  else if(a.t<2.2){if(!a.dashing){a.dashing=true;sfx('boost',u.g.position)}b.vel.copy(a.dir).multiplyScalar(60);const to=player.g.position.clone().sub(u.g.position).setY(0);
   if(!a.hit&&!over&&to.length()<22){a.hit=true;indirectHit(200,player.g.position.clone(),9,u.g.position.clone());player.g.position.addScaledVector(to.normalize(),10);shake=1.1;sfx('blastHeavy',null);b.vel.multiplyScalar(.2);a.t=2.2}}
  else if(a.t<3)b.vel.multiplyScalar(Math.exp(-4*dt));else b.attack=null}
 function steer(u,b,dt){const p=u.g.position,move=MOVE[u.bossPhase],to=player.g.position.clone().sub(p).setY(0),distance=to.length(),desired=new V();
  if(b.mode==='arrive'){const goal=(protectedPoint()||player.g.position).clone().setY(0),d=goal.sub(p).setY(0);desired.copy(d.normalize()).multiplyScalar(move.speed*1.4)}
  else{const flat=to.clone().normalize(),side=new V(-flat.z,0,flat.x).multiplyScalar(b.strafe*move.strafe);desired.copy(flat).multiplyScalar(clamp((distance-move.range)*.4,-move.speed,move.speed)).add(side)}
  if(b.attack?.kind==='cannon')desired.multiplyScalar(.2);if(b.overheat>0)desired.multiplyScalar(.25);if(b.stagger>0)desired.set(0,0,0);if(desired.length()>move.speed*1.4)desired.setLength(move.speed*1.4);
  const dv=desired.sub(b.vel),limit=move.accel*dt;if(dv.length()>limit)dv.setLength(limit);b.vel.add(dv);b.vel.y=0}
 // Heavy walker: inertia, arena bounds, a push out of buildings (the body is ~16 m in radius), a slow whole-body turn toward its target
 // (the turret and guns do the quick aiming, see aim()).
 function move(u,b,dt){const p=u.g.position,old=p.clone();if(b.attack?.kind!=='ram'||b.attack.t<.9||b.attack.t>=2.2)steer(u,b,dt);p.addScaledVector(b.vel,dt);
  const lim=mapLayout.bounds||{x:[-240,240],z:[-460,470]};p.x=clamp(p.x,lim.x[0]+20,lim.x[1]-20);p.z=clamp(p.z,lim.z[0]+20,lim.z[1]-20);
  for(const c of worldColliders){if(c.id===ID||c.walkable)continue;const R=15,inX=p.x>c.minX-R&&p.x<c.maxX+R,inZ=p.z>c.minZ-R&&p.z<c.maxZ+R;if(!inX||!inZ)continue;const dx=Math.min(p.x-(c.minX-R),(c.maxX+R)-p.x),dz=Math.min(p.z-(c.minZ-R),(c.maxZ+R)-p.z);if(dx<dz){p.x=p.x-(c.minX-R)<(c.maxX+R)-p.x?c.minX-R:c.maxX+R;b.vel.x=0}else{p.z=p.z-(c.minZ-R)<(c.maxZ+R)-p.z?c.minZ-R:c.maxZ+R;b.vel.z=0}}
  p.y=0;const r=parts(u),heading=b.vel.length()>3?Math.atan2(b.vel.x,b.vel.z):b.yaw,aimAt=b.attack?.goal==='objective'&&protectedPoint()?protectedPoint():player.g.position,toTarget=Math.atan2(aimAt.x-p.x,aimAt.z-p.z),
   goal=b.attack?.kind==='ram'?Math.atan2(player.g.position.x-p.x,player.g.position.z-p.z):b.mode==='arrive'?heading:toTarget,rate=b.attack?.kind==='cannon'?(b.attack.t<1.4?.35:.1):b.overheat>0||b.stagger>0?.25:.55;
  b.yaw=wrap(b.yaw+clamp(wrap(goal-b.yaw),-rate*dt,rate*dt));u.g.rotation.set(0,b.yaw,0);
  if(r){const speed=u.velocity?u.velocity.length():0;
   const right=new V(Math.cos(b.yaw),0,-Math.sin(b.yaw)),fore=new V(Math.sin(b.yaw),0,Math.cos(b.yaw));r.recoil=Math.max(0,(r.recoil||0)-dt*2.5);
   r.base.rotation.x=approach(r.base.rotation.x,clamp(-b.vel.dot(fore)*.0025,-.06,.06)+(b.attack?.kind==='cannon'&&b.attack.dir?clamp(-Math.asin(clamp(b.attack.dir.y,-1,1)),-.08,.12)*.5:0)+r.recoil*.05,3,dt);
   r.base.rotation.z=approach(r.base.rotation.z,clamp(b.vel.dot(right)*.003,-.08,.08)+(b.stagger>0?Math.sin(b.clock*11)*.04:0),3,dt);
   const hot=b.overheat>0;r.material.emissiveIntensity=approach(r.material.emissiveIntensity,hot?.05+.02*Math.sin(b.clock*9):b.attack?.kind==="cannon"?.02:0,4,dt);r.steam.visible=hot;if(hot){r.steam.scale.set(1,2.4*(1+.3*Math.sin(b.clock*20)),1);r.steam.material.opacity=.4+.2*Math.sin(b.clock*13)}
   walk(r,Math.min(speed,b.vel.length()+1),dt,b.clock);aim(u,b,dt)}
  u.velocity=p.clone().sub(old).multiplyScalar(1/Math.max(dt,.001));updateCollider(u)}
 // Story beats (2026-10-26 user): the boss arrives once the grunts are wiped out, in a short skippable cut-scene with the
 // operator's warning; after it falls the squad talks over the victory shot, then the result opens (MissionClear epilogue, text in stage-story.js).
 const INTRO=[[0,'ROOST NINE / 管制','警告。発進設備の外から大型の熱源が急速接近……地上を滑走しています。速い！'],[2.6,'復興司令部 / J・アンダーソン大佐','陸戦重機動兵器だ。アッシュ・オーダーの識別信号……軌道上から再送された命令で動いているぞ。'],[5.2,'SHRIKE 1 / Owen Ward','退避船には近づけさせない。全機、散開して迎え撃て！']],
  INTRO_END=7.6;
 const intro=document.createElement('section');intro.id='bossIntro';intro.hidden=true;intro.setAttribute('aria-label','陸戦重機動兵器の接近');
 intro.innerHTML='<i class="bi-bar bi-top"></i><i class="bi-bar bi-bottom"></i><div class="bi-talk" aria-live="polite"><b></b><span></span></div><button type="button" class="bi-skip">スキップ</button>';document.body.appendChild(intro);
 const introStyle=document.createElement('style');introStyle.textContent='#bossIntro{position:fixed;inset:0;z-index:125;pointer-events:auto;color:#f3eedf}#bossIntro[hidden]{display:none}#bossIntro .bi-bar{position:absolute;left:0;right:0;height:11%;background:#000}#bossIntro .bi-top{top:0}#bossIntro .bi-bottom{bottom:0}#bossIntro .bi-talk{position:absolute;left:50%;bottom:calc(13% + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(680px,calc(100% - 32px));padding:10px 16px;background:#160707d9;border-left:3px solid #e0573f;font-size:15px;line-height:1.6;text-shadow:0 1px 4px #000}#bossIntro .bi-talk b{display:block;color:#f0a58e;font-size:11px;letter-spacing:.14em;margin-bottom:2px}#bossIntro .bi-skip{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:calc(2% + env(safe-area-inset-bottom));min-height:40px;padding:8px 14px;background:#0009;color:#e8e2d2;border:1px solid #fff5;font:inherit;font-size:12px}body.boss-intro #hud,body.boss-intro #touch{visibility:hidden!important}@media(max-height:480px){#bossIntro .bi-talk{font-size:13px;padding:7px 12px}}';document.head.appendChild(introStyle);
 let cine=null;
 // Every enemy robot of the operation (all waves) is down: the field is clear for the boss.
 function gruntsCleared(){const total=mapLayout?.enemies?.length||0;return total>0&&targets.filter(t=>t.enemy&&t.type==='mech'&&t.dead).length>=total}
 function wake(u,b,instant=false){u.dormant=false;u.g.visible=true;baseAlert=true;
  if(instant){b.mode='arrive';return}
  const toward=player.g.position.clone().setY(0),lim=mapLayout.bounds||{z:[-460,470]},stop=new V(clamp(toward.x*.5,-60,60),0,toward.z-150),start=new V(clamp(stop.x*.6,-40,40),0,Math.max(lim.z[0]+30,stop.z-135));
  u.g.position.copy(start);b.yaw=Math.atan2(stop.x-start.x,stop.z-start.z);b.aim=0;b.vel.set(0,0,0);u.g.rotation.set(0,b.yaw,0);b.mode='intro';
  window.PlayerTransformer?.toHuman?.();window.SceneStage?.landPlayer?.(); /* B78: the intro movie shows the player's machine standing on the ground */cine={u,b,t:0,start,stop,line:-1,dust:0,eye:camera.position.clone()};clearCombatInput?.();intro.hidden=false;document.body.classList.add('boss-intro');soundAlarm?.();shake=Math.max(shake,.3);updateCollider(u)}
 // The talk types out like the prologue (typewriter.js); every line types in well under the gap to the next cue (checked in tests/browser_land_boss.py).
 const introTalk=intro.querySelector('.bi-talk'),introReveal=window.Typewriter?Typewriter.createReveal({element:introTalk.querySelector('span'),audio:()=>window.GameAudio}):null;
 function say(i){const [,who,text]=INTRO[i];introTalk.querySelector('b').textContent=who;introTalk.dataset.line=String(i);introTalk.dataset.full=text;if(introReveal)introReveal.set(text);else introTalk.querySelector('span').textContent=text}
 function endIntro(){if(!cine)return;introReveal?.cancel();const {u,b,stop}=cine;u.g.position.copy(stop);b.mode='fight';b.cool=1.2;b.vel.set(0,0,0);parts(u).material.emissiveIntensity=0;updateCollider(u);cine=null;intro.hidden=true;document.body.classList.remove('boss-intro');radio('HQ / 管制','陸戦重機動兵器 BASILISK を撃破してください。撃破するまで退避船は発進できません。')}
 // Three shots: the hull racing in off the sea haze, a low close-up as it brakes and the mono-eye lights, then the pilot's view.
 function cinemaTick(dt){if(!cine)return;const c=cine,{u,b}=c,r=parts(u);dt=Math.min(.1,Math.max(0,dt));c.t+=dt;b.clock+=dt;
  const k=Math.min(1,c.t/5.2),ease=k<.77?k/.77*.88:.88+.12*(1-Math.pow(1-(k-.77)/.23,2)),before=u.g.position.clone();u.g.position.lerpVectors(c.start,c.stop,ease);const speed=u.g.position.distanceTo(before)/Math.max(dt,1e-3);
  r.base.rotation.x=approach(r.base.rotation.x,k<.77?-.03:.03*(1-k)*4,3,dt);walk(r,speed,dt,b.clock);
  if(speed>6&&(c.dust-=dt)<=0){c.dust=.12;for(const k of ['FL','FR','RL','RR']){if(Math.random()<.5)burst(wp(r.legs[k].foot).setY(.5),3,.6)}}
  // The system wakes: the whole hull pulses red-hot for a beat as it brakes (it has no face, so the glow is the "eye").
  r.material.emissiveIntensity=c.t>3.4&&c.t<4.8?.025+.015*Math.sin(c.t*26):0;aim(u,b,dt);
  const i=INTRO.reduce((n,[at],j)=>c.t>=at?j:n,0);if(i!==c.line){c.line=i;say(i)}introReveal?.seek(c.t-INTRO[i][0]);
  const p=u.g.position,fwd=new V(Math.sin(b.yaw),0,Math.cos(b.yaw)),side=new V(fwd.z,0,-fwd.x);
  if(c.t<2.6){const at=c.stop.clone().addScaledVector(fwd,62).addScaledVector(side,-34).add(new V(0,4,0));camera.position.copy(at);camera.lookAt(p.x,p.y+10,p.z)}
  else if(c.t<5.2){camera.position.copy(p).addScaledVector(fwd,46).addScaledVector(side,16).add(new V(0,5,0));camera.lookAt(p.x,p.y+10,p.z)}
  else{const back=player.g.position.clone().sub(p).setY(0).normalize();camera.position.copy(player.g.position).addScaledVector(back,16).add(new V(0,9,0));camera.lookAt(p.x,p.y+9,p.z)}
  camera.updateMatrixWorld(true);updateCollider(u);if(c.t>=INTRO_END)endIntro()}
 intro.querySelector('.bi-skip').onclick=e=>{e.stopPropagation();endIntro()};intro.addEventListener('pointerdown',e=>e.stopPropagation());
 document.addEventListener('keydown',e=>{if(cine&&['Escape','Enter','Space'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();endIntro()}},true);
 function teardown(){while(shots.length)finish(shots.length-1);if(active?.landBrain?.fx)active.landBrain.fx.laser.removeFromParent();if(active?.g.userData.rig)active.g.userData.rig.material.emissiveIntensity=0;active=null}
 let active=null;
 function tick(dt){const u=targets.find(t=>t.landBoss&&!t.dead);if(active&&active!==u)teardown();const live=u&&!u.dormant;bar.hidden=!live||titleActive||over;
  if(!u||paused||over||window.Deployment?.active())return;active=u;const b=u.landBrain;
  if(!u.g.userData.rig&&status==='ready')install(u);
  if(b.mode==='dormant'){if(!gruntsCleared()||window.Broadcast?.holdsBoss?.())return;// the ASH COUNCIL broadcast and the launch play first (broadcast.js)
   // Keep the objective alive on asset failure; retry at a bounded rate.
   if(!u.g.userData.rig){if(status==='failed'){b.modelRetry=(b.modelRetry??0)-dt;if(b.modelRetry<=0){b.modelRetry=5;load().then(()=>install(u))}}return}
   wake(u,b);return}
  if(b.mode==='intro')return;
  b.clock+=dt;
  // Overheated after the main gun or a full salvo: hits taken in this window bite 50% deeper (never the killing blow).
  const lost=b.hp-u.hp;if(lost>0&&b.overheat>0)u.hp=Math.max(1,u.hp-lost*.5);b.hp=u.hp;
  const phase=u.hp/u.max<.3?3:u.hp/u.max<.6?2:1;if(phase>u.bossPhase){u.bossPhase=phase;b.stagger=1.2;b.attack=null;b.burst=b.salvo=null;if(b.fx)b.fx.laser.visible=false;sfx('partBreak',null);sfx('blastHeavy',null);shake=Math.max(shake,.5)}
  if(b.mode==='arrive'&&(u.g.position.distanceTo(player.g.position)<140||(protectedPoint()&&u.g.position.distanceTo(protectedPoint())<130)))b.mode='fight';
  b.cannonCd-=dt;b.ramCd-=dt;b.salvoCd-=dt;b.overheat=Math.max(0,b.overheat-dt);if((b.strafeClock-=dt)<=0){b.strafe*=-1;b.strafeClock=5+Math.random()*3}
  if(b.stagger>0){b.stagger-=dt;if((b.smoke-=dt)<=0){const box=bounds(u),p=new V(THREE.MathUtils.lerp(box.min.x,box.max.x,Math.random()),THREE.MathUtils.lerp(box.min.y,box.max.y,.4+.5*Math.random()),THREE.MathUtils.lerp(box.min.z,box.max.z,Math.random()));burst(p,12,1.1);sfx('blast',p);b.smoke=.3}}
  // While charging in it already fires its arms (no heavy attacks until it has arrived).
  else if(b.mode==='arrive'){if(b.burst&&(b.burst.clock-=dt)<=0){fireRound(u,b);b.burst.clock=b.burst.interval;if(--b.burst.left<=0)b.burst=null}else if(!b.burst&&(b.cool-=dt)<=0&&u.g.position.distanceTo(player.g.position)<260){startAttack(u,b,'barrage');b.cool=1.6}}
  else if(b.mode==='fight'&&b.overheat<=0){
   if(u.bossPhase>=2&&(b.smoke-=dt)<=0){const box=bounds(u);burst(new V(THREE.MathUtils.lerp(box.min.x,box.max.x,Math.random()),box.max.y*.7,THREE.MathUtils.lerp(box.min.z,box.max.z,Math.random())),3,.6);b.smoke=u.bossPhase===3?.4:.9}
   if(b.attack)(b.attack.kind==='cannon'?mainGun:ram)(u,b,dt);else if((b.cool-=dt)<=0)choose(u,b,u.g.position.distanceTo(player.g.position));
   if(b.burst&&(b.burst.clock-=dt)<=0){fireRound(u,b);b.burst.clock=b.burst.interval;if(--b.burst.left<=0)b.burst=null}
   if(b.salvo&&(b.salvo.clock-=dt)<=0){launchMissile(u,b);b.salvo.clock=.08;if(--b.salvo.left<=0){b.salvo=null;b.overheat=3}}
   }
  move(u,b,dt);updateShots(dt);
  const text='スラオシャ / 陸戦重機動兵器'+(b.overheat>0?' / 排熱中':'')+' / '+Math.ceil(u.hp/u.max*100)+'%';if(bar.querySelector('b').textContent!==text)bar.querySelector('b').textContent=text;bar.querySelector('i').style.width=Math.max(0,u.hp/u.max*100)+'%'}
 // Called by index.html's reset() for each removed target: free what only this instance owns (the geometry is shared and stays).
 function release(u){const r=u.g.userData.rig;if(r){r.material.dispose();r.skin.skeleton.dispose();r.steam.material.dispose();r.steam.geometry.dispose()}u.landBrain?.fx?.laser.material.dispose()}
 function state(){const u=targets?.find(t=>t.landBoss),b=u?.landBrain;return {boss:u?{hp:u.hp,max:u.max,dead:u.dead,dormant:!!u.dormant,mode:b?.mode,phase:u.bossPhase,fired:u.bossFired||0,attack:b?.attack?.kind||(b?.burst?'barrage':b?.salvo?'salvo':null),overheat:b?.overheat>0,shots:shots.length,position:u.g.position.toArray()}:null}}
 // Before the boss shows itself the hold asks for the grunts; afterwards it names the boss.
 function holdLabel(){const u=targets?.find(t=>t.landBoss&&!t.dead);return u?(u.dormant?(status==='failed'?'モデル読込失敗：再試行中／メニューから再出撃':!u.g.userData.rig&&gruntsCleared()?'スラオシャを読み込み中':'周辺の敵機を一掃せよ'):'陸戦重機動兵器 スラオシャ を撃破せよ'):null}
 function resetIntro(){if(cine){cine=null;intro.hidden=true;document.body.classList.remove('boss-intro')}}
 window.LandBoss={load,spawn,tick,state,model,release,holdLabel,status:()=>status,cinematic:()=>!!cine,cinemaTick,skipIntro:endIntro,resetIntro,intro:()=>cine?{t:cine.t,line:cine.line}:null,
  wake:(instant=true)=>{const u=targets.find(t=>t.landBoss&&!t.dead);if(u&&u.landBrain.mode==='dormant'&&u.g.userData.rig)wake(u,u.landBrain,instant)}};
})();
