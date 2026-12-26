/* Active capital ships: all anchors are local to the moving hull. */
(function(){
 'use strict';
 let ships=[],operation=null,clock=0,radioQueue=[],radioAt=0,sceneRun=null,lastSunk=null;
 const BORK='ボルク大尉',clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 function remove(list,item){const i=list.indexOf(item);if(i>=0)list.splice(i,1)}
 function disposeScene(r){if(!r)return;for(const d of r.debris||[]){d.m.removeFromParent();d.m.geometry.dispose();for(const m of Array.isArray(d.m.material)?d.m.material:[d.m.material])m.dispose()}}
 // One short, unshadowed bounce for the entire fleet. Keep the light count stable.
 let bounce=null;
 function illuminate(p,heavy){
  const power=heavy?140:42;
  if(!bounce||bounce.intensity>power)return;
  bounce.position.copy(p);bounce.position.y+=2;
  bounce.intensity=power;
 }
 function fleetImpact(p,heavy=false){
  const size=heavy?2:1;
  window.Fx?.glow?.(p,4*size,.125,0xffbc72);
  window.Fx?.sparks?.(p,1.45*size,0xffda98);
  if(typeof effectPool==='undefined'||!effectPool)return;
  for(let i=0;i<3*size;i++){
   const m=effectPool.acquire('spark-amber',()=>{
    const mesh=createGameMesh(effectGeometry,effectMaterials['spark-amber']);
    mesh.castShadow=mesh.receiveShadow=false;scene.add(mesh);return mesh;
   });
   if(!m)break;
   const a=i*2.4,life=.16+.04*(i%3);
   m.position.copy(p);m.scale.setScalar(.24*size);
   const v=new V(Math.cos(a),Math.sin(a),i%2?.6:-.6).multiplyScalar(12*size);
   effects.push({m,v,life,max:life,clearOnSceneTransition:true});
  }
 }
 function reset(){bounce?.removeFromParent();bounce=null;disposeScene(sceneRun);for(const u of ships){remove(worldColliders,u.collider);remove(targets,u);u.g.removeFromParent();for(const r of u.fleetResources)r.dispose()}ships=[];operation=null;clock=0;radioQueue=[];radioAt=0;sceneRun=null;lastSunk=null}
 function start(){bounce=new THREE.PointLight(0xffac61,0,34,1.5);scene.add(bounce);operation=FleetOperation.create();clock=0}
 function resource(u,r){u.fleetResources.push(r);return r}
 function mesh(u,geometry,material,parent,pos,part=null){const m=new THREE.Mesh(resource(u,geometry),material);m.position.set(...pos);if(part)m.userData.warshipPart=part;parent.add(m);return m}
 // Each exhaust keeps two draws. Geometry starts at the lip so changes in
 // length never detach the flame from the ship.
 function exhaustMaterial(u,phase,disc){
  return resource(u,new THREE.ShaderMaterial({
   uniforms:{time:{value:0},phase:{value:phase},power:{value:1}},
   transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
   vertexShader:`
    varying vec2 vUv;
    varying vec3 vNormalView,vEye;
    void main(){
     vUv=uv;
     vec4 mv=modelViewMatrix*vec4(position,1.);
     vNormalView=normalMatrix*normal;
     vEye=-mv.xyz;
     gl_Position=projectionMatrix*mv;
    }`,
   fragmentShader:`
    uniform float time,phase,power;
    varying vec2 vUv;
    varying vec3 vNormalView,vEye;
    void main(){
     float t=time*6.+phase;
     vec3 ice=vec3(.55,.92,1.),blue=vec3(.08,.46,1.);
     ${disc?`
      float r=length(vUv-.5)*2.;
      float rim=exp(-70.*abs(r-.89));
      float hot=1.-smoothstep(.15,.94,r);
      vec3 rgb=mix(blue,ice,hot);
      float a=(.34+.56*hot+.48*rim)*(.96+.04*sin(t));
     `:`
      float z=vUv.y;
      float angle=vUv.x*6.283185;
      float edge=clamp(dot(normalize(vNormalView),normalize(vEye)),0.,1.);
      float flow=sin(24.*z-t*2.+.65*sin(angle*3.+t))+ .45*sin(37.*z-3.*t+angle*5.);
      float fade=1.-smoothstep(.02,1.,z+.07*flow*z);
      float pulse=pow(max(0.,cos(32.*z-.32*sin(t)+.45*flow)),3.);
      float spine=pow(edge,8.);
      float hot=pow(fade,4.)*(.7+.3*edge)+.25*pulse*spine;
      vec3 rgb=mix(vec3(.12,.19,.65),blue,fade);
      rgb=mix(rgb,ice,hot);
      float a=fade*(.045+.58*edge+.37*spine)*(.79+.14*flow+.32*pulse);
     `}
     gl_FragColor=vec4(rgb,a*power);
    }`
  }));
 }
 function animateExhaust(n,time,power){
  const t=time*5+n.phase;
  n.plume.scale.y=power*(.94+.075*Math.sin(t)+.04*Math.sin(2.7*t));
  for(const m of [n.plume,n.core]){
   m.visible=power>.01;
   m.material.uniforms.time.value=time;
   m.material.uniforms.power.value=power;
  }
 }
 function spawn(p){
  if(!operation)start();const g=new THREE.Group();g.position.set(p.x,p.y,p.z);g.rotation.y=(ships.length-1)*.22;scene.add(g);
  const u={g,id:p.id,type:'warship',enemy:true,hp:27000,max:27000,dead:false,alert:true,cd:3,warship:true,index:ships.length,fleetResources:[],turrets:[],mainTurrets:[],nozzles:[],sections:{bridge:{hp:6000,max:6000},hull:{hp:21000,max:21000}},anchor:g.position.clone(),age:0,shot:0};
  const hull=HeroModels.create('carrier',165);if(!hull)throw Error('Fleet hull asset unavailable');g.add(hull);u.fleetHull=hull;g.name='ACTIVE WARSHIP / '+p.id;
  const steel=resource(u,new THREE.MeshStandardMaterial({color:0x718596,metalness:.7,roughness:.45})),dark=resource(u,new THREE.MeshStandardMaterial({color:0x15232c,metalness:.55,roughness:.6}));u.fleetDark=dark;
  const gunSteel=resource(u,steel.clone()),gunDark=resource(u,dark.clone());
  window.ArmorFinish?.finish(gunSteel,.48);
  window.ArmorFinish?.finish(gunDark,.62);
  const ray=new THREE.Raycaster(),deckAt=(x,z)=>{g.updateMatrixWorld(true);
   // Some carrier assets have a recessed center channel. If a hardpoint lands in
   // that opening, find the nearest real deck triangle rather than leaving its
   // mount at the old 20 m fallback height (the floating main gun).
   const offsets=[[0,0],[3,0],[-3,0],[0,-3],[0,3],[3,-3],[-3,-3],[3,3],[-3,3],[6,0],[-6,0],[0,-6],[0,6]];
   for(const [dx,dz] of offsets){const from=g.localToWorld(new V(x+dx,150,z+dz));ray.set(from,new V(0,-1,0));const hit=ray.intersectObject(hull,true)[0];if(hit)return g.worldToLocal(hit.point.clone())}
   return new V(x,20,z)};
  // Seat each turret on actual drawn deck, never at an assumed box-top height.
  for(const [i,z]of [-42,-8,27].entries()){
   const local=deckAt(0,z),mount=new THREE.Group();mount.position.copy(local);g.add(mount);mesh(u,new THREE.CylinderGeometry(3.5,4.5,1.4,12),gunDark,mount,[0,.7,0],`machinegun:${i}`);
   const yaw=new THREE.Group();yaw.position.y=1.5;mount.add(yaw);const armor=mesh(u,new THREE.LatheGeometry([[4,0],[4.2,.35],[4.2,.65],[3.85,.73],[3.85,.94],[4.08,1],[3.88,2.65],[3.05,3.6],[2.1,3.72],[2,4],[0,4]].map(([r,h])=>new THREE.Vector2(r,h)),12),gunSteel,yaw,[0,0,0],`machinegun:${i}`);armor.scale.set(1,.7,1.15);
   const pitch=new THREE.Group();pitch.position.set(0,1.1,-1.2);yaw.add(pitch);const ports=[];
   for(const x of [-1.25,1.25]){const barrel=mesh(u,new THREE.CylinderGeometry(.48,.7,9,8),gunDark,pitch,[x,0,-4.5],`machinegun:${i}`);barrel.rotation.x=Math.PI/2;const ring=mesh(u,new THREE.CylinderGeometry(.68,.68,.8,8),gunSteel,pitch,[x,0,-8.6],`machinegun:${i}`);ring.rotation.x=Math.PI/2;const point=new THREE.Object3D();point.position.set(x,0,-9.05);pitch.add(point);ports.push(point)}
   u.turrets.push({kind:'machinegun',index:i,mount,yaw,pitch,ports,cd:1.6+i*.85+u.index*.65,hp:780,disabled:false});
  }
  const bounds=new THREE.Box3().setFromObject(hull),size=bounds.getSize(new V()),bridgeDeck=deckAt(size.x*.16,size.z*.08),bridge=new THREE.Group();bridge.position.copy(bridgeDeck);g.add(bridge);
  // One continuous armored superstructure, with the observation band inset under its brow.
  const levels=[
   [-2.8,7.2,-7,8.4], [1.4,6.1,-6,7.3], [4.8,4.8,-4.5,4.9], [6.1,3.9,-3.7,3.8]
  ];
  const corners=levels.flatMap(([y,w,fore,aft])=>[-1,1].flatMap(side=>[[side*w,y,fore],[side*w,y,aft]]));
  const perimeter=[0,2,3,1],faces=[];
  const quad=(a,b,c,d)=>faces.push(...corners[a],...corners[b],...corners[c],...corners[a],...corners[c],...corners[d]);
  for(let row=0;row<levels.length-1;row++)for(let i=0;i<4;i++){
   const a=row*4+perimeter[i],b=row*4+perimeter[(i+1)%4];quad(a,a+4,b+4,b)
  }
  quad(12,13,15,14);
  const shell=new THREE.BufferGeometry();shell.setAttribute('position',new THREE.Float32BufferAttribute(faces,3));shell.computeVertexNormals();
  const plating=resource(u,steel.clone());
  plating.color.setHex(0x475566);plating.roughness=.62;
  window.ArmorFinish?.finish(plating,.24);
  mesh(u,shell,plating,bridge,[0,0,0],'bridge');
  const glass=resource(u,new THREE.MeshStandardMaterial({color:0x284654,emissive:0x376478,roughness:.22,metalness:.35}));
  for(let i=-2;i<=2;i++){
   const surround=mesh(u,new THREE.BoxGeometry(1.55,1.35,.38),dark,bridge,[i*1.7,4,-4.92],'bridge');
   surround.rotation.x=.42;
   const pane=mesh(u,new THREE.BoxGeometry(1.13,.62,.14),glass,bridge,[i*1.7,4,-5.12],'bridge');pane.rotation.x=.42
  }
  bridge.name='WARSHIP BRIDGE / destructible';u.sections.bridge.node=bridge;u.partPoints={bridge:bridgeDeck.clone().add(new V(0,3.7,0)),mainGun:null};
  // Main gun: Meshy turret (remesh 23,614 tris, 4 barrels 2x2). Scale 9.1248 fits
  // the 17 m overall width (INTEGRATION.md). Base origin = deck contact point;
  // head origin = cut plane; pitch pivot = trunnion centre, 0.3629 (local) above
  // the cut plane. If a GLB part is unavailable (not uploaded yet / load failed)
  // the old primitive turret is used for that part, so the stage still plays.
  const TURRET_SCALE=9.1248,TURRET_BASE_H=0.1597*TURRET_SCALE,TURRET_PITCH_H=0.3629*TURRET_SCALE;
  const mainSeat=deckAt(0,-60),mainMount=new THREE.Group();mainMount.position.copy(mainSeat);g.add(mainMount);
  const tagTurret=o=>{o.traverse(n=>{if(n.isMesh){n.userData.warshipPart='mainGun';n.castShadow=false;n.receiveShadow=true}});return o};
  const mainYaw=new THREE.Group(),mainPitch=new THREE.Group();
  mainYaw.position.y=2.5;mainPitch.position.set(0,1.4,-1.5);
  mainMount.add(mainYaw);mainYaw.add(mainPitch);
  const fallbackBase=mesh(u,new THREE.CylinderGeometry(7,8.5,2.5,16),dark,mainMount,[0,1.25,0],'mainGun');
  const fallbackDome=mesh(u,new THREE.SphereGeometry(7,16,10,0,Math.PI*2,0,Math.PI/2),steel,mainYaw,[0,0,0],'mainGun');
  fallbackDome.scale.set(1,.68,1.2);
  const fallbackMeshes=[fallbackBase,fallbackDome],mainPorts=[];
  function setPorts(coordinates){
   for(const port of mainPorts)port.removeFromParent();
   mainPorts.length=0;
   for(const [x,y,z] of coordinates){
    const port=new THREE.Object3D();port.position.set(x,y,z);
    mainPitch.add(port);mainPorts.push(port);
   }
  }
  for(const x of [-2,2]){
   const barrel=mesh(u,new THREE.CylinderGeometry(1.15,1.55,22,12),dark,mainPitch,[x,0,-11],'mainGun');
   const muzzle=mesh(u,new THREE.CylinderGeometry(1.65,1.65,1.5,12),steel,mainPitch,[x,0,-21.8],'mainGun');
   barrel.rotation.x=muzzle.rotation.x=Math.PI/2;
   fallbackMeshes.push(barrel,muzzle);
  }
  setPorts([[-2,0,-22.7],[2,0,-22.7]]);
  const mainTurret={kind:'mainGun',mount:mainMount,yaw:mainYaw,pitch:mainPitch,ports:mainPorts,hp:1350,disabled:false,cd:5.5+u.index*1.7,pivotH:3.9,pitchZ0:-1.5};
  u.mainTurrets.push(mainTurret);u.partPoints.mainGun=mainSeat.clone().add(new V(0,7,0));
  window.HeroModels?.loadFleetTurret?.().then(ready=>{
   if(!ready||!ships.includes(u)||u.dead||mainTurret.disabled)return;
   const base=window.HeroModels.turretPart('base'),head=window.HeroModels.turretPart('head');
   if(!base||!head)return;
   for(const part of fallbackMeshes){
    part.removeFromParent();remove(u.fleetResources,part.geometry);part.geometry.dispose();
   }
   window.ArmorFinish?.paint(base,4);window.ArmorFinish?.paint(head,4);
   base.scale.setScalar(TURRET_SCALE);head.scale.setScalar(TURRET_SCALE);
   head.position.y=-TURRET_PITCH_H;
   mainMount.add(tagTurret(base));mainPitch.add(tagTurret(head));
   mainYaw.position.y=TURRET_BASE_H;
   mainPitch.position.set(0,TURRET_PITCH_H,(mainTurret.recoil||0)*1.4);
   mainTurret.pivotH=TURRET_BASE_H+TURRET_PITCH_H;mainTurret.pitchZ0=0;
   // Measured head-local tips converted to pitch space.
   setPorts([[-1.323,1.114,-8.577],[1.323,1.114,-8.577],[-1.369,-.300,-6.387],[1.369,-.300,-6.387]]);
   u.g.updateMatrixWorld(true);
  });
  // HeroModels carrier at length 165. Centers measured on the four rim
  // loops at local Z 81–82.5; the inner disks sit inside the original bells.
  const throat=resource(u,new THREE.CircleGeometry(4.34,24));
  const jet=resource(u,new THREE.CylinderGeometry(.12,4.05,23,20,1,true).translate(0,11.5,0));
  for(const x of [-15.5,15.45])for(const y of [-8.38,3.04]){
   const root=new THREE.Group(),phase=u.index*1.73+u.nozzles.length*2.4;
   root.position.set(x,y,80.4);g.add(root);
   const core=new THREE.Mesh(throat,exhaustMaterial(u,phase,true));
   const plume=new THREE.Mesh(jet,exhaustMaterial(u,phase,false));
   plume.rotation.x=Math.PI/2;
   core.userData.exhaust=plume.userData.exhaust=true;
   root.add(core,plume);
   u.nozzles.push({root,core,plume,phase});
  }

  u.g.updateMatrixWorld(true);const targetBounds=new THREE.Box3().setFromObject(g);u.g.userData.targetCenter=g.worldToLocal(targetBounds.getCenter(new V()));u.collider={id:u.id,kind:'warship',walkable:false};Object.defineProperty(u.collider,'unit',{value:u});worldColliders.push(u.collider);syncCollider(u);ships.push(u);targets.push(u);return u;
 }
 function partPoint(u,part='bridge'){if(u.frame==='juggernaut'&&typeof window.partPoint==='function')return window.partPoint(u,part);if(part==='bridge'&&u.partPoints?.bridge)return u.g.localToWorld(u.partPoints.bridge.clone());if(part==='mainGun'&&u.partPoints?.mainGun)return u.g.localToWorld(u.partPoints.mainGun.clone());if(part.startsWith('machinegun:')){const i=Number(part.split(':')[1]),t=u.turrets[i];if(t){u.g.updateMatrixWorld(true);return t.mount.getWorldPosition(new V()).add(new V(0,2,0))}}return u.g.userData.targetCenter?u.g.localToWorld(u.g.userData.targetCenter.clone()):u.g.position.clone()}
 function disablePart(u,part){u.g.traverse(o=>{if(o.isMesh&&o.userData.warshipPart===part){o.material=Array.isArray(o.material)?o.material.map(()=>u.fleetDark):u.fleetDark}})}
 function sinkShip(u){if(u.dead)return;u.dead=true;lastSunk=u;u.age=0;u.finalBlast=false;kills++;u.destroyedAt=time;operation.sink(u.index);radioQueue.push(['艦長 / '+u.id,'弾幕が薄いぞ！　対空砲、あの白い機体を止めろ！'],[BORK,['一番艦、応答しろ。護衛隊は残る二隻を守れ！','二隻も落とされたか……。残る艦に護衛を集めろ！','全艦、応答なし……。わしが出る。生きている者は退避しろ。'][operation.state().sunk-1]]);for(const t of [...u.turrets,...u.mainTurrets])t.disabled=true;
  u.g.traverse(o=>{if(!o.isMesh||!o.material||o.userData.warshipPart||o.userData.exhaust) return;const darken=m=>{const copy=resource(u,m.clone());copy.color?.multiplyScalar(.72);copy.roughness=Math.max(copy.roughness||0,.72);return copy};o.material=Array.isArray(o.material)?o.material.map(darken):darken(o.material)});
  u.exhaustStart=clock;
  // Blast sizes are scaled to the 165 m hull: the old 3.4–4.5 mech-scale pops looked cheap on a capital ship (2026-11-10 user).
  window.Blasts?.explode(partPoint(u,'bridge'),8,{linger:true});for(const z of [-44,35])window.Blasts?.explode(u.g.localToWorld(new V(0,12,z)),6,{linger:true});if(target===u)target=null;
 }
 function syncCollider(u){const b=new THREE.Box3().setFromObject(u.g);Object.assign(u.collider,{minX:b.min.x,maxX:b.max.x,minY:b.min.y,maxY:b.max.y,minZ:b.min.z,maxZ:b.max.z,height:b.max.y})}
 function bolt(from,to,damage,speed=140,sourceId=null,caliber=1,color=0xffbd72){const shotLength=caliber>1?5.5:12,shotWidth=caliber>1?1.05:1.65;
  illuminate(from,caliber>1);
  window.Fx?.glow?.(from,5,.095,0xffb866);
  const dir=to.clone().sub(from).normalize(),visual=caliber===1&&window.Fx?.acquireTracer?window.Fx.acquireTracer():window.Fx?.acquireShot?.(color,shotLength,shotWidth),m=visual?.mesh||createGameMesh(new THREE.SphereGeometry(.3*caliber,8,6),glow(color));m.position.copy(from);if(visual)window.Fx.orientShot(visual,from,dir,shotLength,shotWidth);else{m.visible=false;scene.add(m)}/* 2026-11-16 user: pool overflow drew 3D spheres; an overflow round stays invisible but still hits */effects.push({m,v:dir.clone().multiplyScalar(speed),life:4.5,max:4.5,enemyBolt:true,enemyWeapon:true,shotLength,shotWidth,onContact:fleetImpact,heavyFleet:caliber>1,boltColor:color,prev:from.clone(),source:from.clone(),sourceId,damage,visualShot:visual});beam(from,from.clone().addScaledVector(dir,2.5),0xffd7a0,.2,.09);sfx('cannon',from)}
 function rifleShot(u,aim,phase,round){
  const from=legionRigModule.weaponMuzzle(u,2);if(!from)return false;
  const dir=aim.clone().sub(from).normalize(),side=new V(-dir.z,0,dir.x);if(side.lengthSq()<1e-5)side.set(1,0,0);side.normalize();
  dir.addScaledVector(side,[-.012,.006,-.004,.01,0][round%5]).normalize();
  const speed=phase===3?220:phase===2?200:180,damage=phase===3?68:phase===2?58:50,color=0x9ae5ff;
  const m=createGameMesh(new THREE.SphereGeometry(.42,6,5),glow('#9ae5ff'));m.position.copy(from);scene.add(m);
  effects.push({m,v:dir.clone().multiplyScalar(speed),life:3,max:3,beam:true,enemyBolt:true,boltColor:color,prev:from.clone(),source:from.clone(),sourceId:u.id,damage});
  beam(from,from.clone().addScaledVector(dir,2.8),color,.24,.08);sfx('beam',from);u.attacksFired++;return true;
 }
 function interceptDamage(u,d,part,source){
  if(u.warship){if(u.dead)return true;const gun=String(part||'').match(/^machinegun:(\d+)$/);if(gun){const t=u.turrets[Number(gun[1])];if(!t||t.disabled)return true;t.hp=Math.max(0,t.hp-d);if(t.hp===0){t.disabled=true;disablePart(u,`machinegun:${t.index}`);window.Blasts?.puff?.(partPoint(u,`machinegun:${t.index}`),1.8)}return true}
   if(part==='mainGun'){const t=u.mainTurrets[0];if(t&&!t.disabled){t.hp=Math.max(0,t.hp-d);if(t.hp===0){t.disabled=true;disablePart(u,'mainGun');window.Blasts?.puff?.(partPoint(u,'mainGun'),2.3)}}return true}
   const bridge=part==='bridge',section=u.sections[bridge?'bridge':'hull'];section.hp=Math.max(0,section.hp-d);u.hp=Math.max(0,u.hp-d);sfx('thud',partPoint(u,bridge?'bridge':'hull'));if(section.hp===0||u.hp===0)sinkShip(u);return true}
  if(u.frame==='juggernaut'&&!u.fleetDeathDone&&d>=u.hp&&operation?.state().phase==='boss'){
   operation.defeatBoss();u.hp=1;u.withdrawing={cinematic:true};u.attack=null;u.borkBrain=null;releaseMeleeLink(u.melee);u.melee=null;
   beginScene('bork10out',u,()=>{u.withdrawing=null;u.fleetDeathDone=true;u.cinematicDeath=true;operation.deathDone();damage(u,u.max*10,'torso',source);u.g.visible=false});return true;
  }return false;
 }
 function visualTick(dt){
  // The combat loop advances effects during live play. A paused frame export
  // advances only StageStory, so its own shot must still have a finite life.
  if(paused&&sceneRun){window.Blasts?.tick(dt);for(const e of effects)if(e.fleetMovie){e.life-=dt;if(e.life<=0)e.m.visible=false}}
  for(const u of ships)if(u.dead&&u.age<FleetOperation.SINK_SECONDS){const old=u.age;u.age+=dt;u.g.position.addScaledVector(new V((u.index-1)*2,-3,-1),dt);u.g.rotation.z+=(u.index%2?1:-1)*dt*.035;u.g.rotation.x+=dt*.018;
   if(Math.floor(old/.45)!==Math.floor(u.age/.45)){const spot=u.g.localToWorld(new V(Math.sin(u.age*8)*12,8,Math.cos(u.age*5)*65));window.Blasts?.explode(spot,6.5,{linger:true});sfx('blastHeavy',spot)}
   for(const n of u.nozzles)animateExhaust(n,u.exhaustStart+u.age,Math.max(0,1-u.age/2.2));
   if(u.age>=FleetOperation.SINK_SECONDS){if(!u.finalBlast){u.finalBlast=true;window.Blasts?.explode(partPoint(u,'bridge'),16,{linger:true,final:true});u.g.visible=false}const i=worldColliders.indexOf(u.collider);if(i>=0)worldColliders.splice(i,1)}else syncCollider(u);
  }
 }
 function tick(dt){
  if(!operation)return;if(bounce)bounce.intensity*=Math.exp(-dt*17);clock+=dt;visualTick(dt);const events=operation.step(dt);
  if(radioQueue.length&&clock>=radioAt){const [who,text]=radioQueue.shift();radio(who,text);radioAt=clock+Math.max(4.6,Typewriter.seconds(text)+1)}
  if(events.includes('entrance'))activateAce();
  for(const u of ships){if(u.dead)continue;u.g.position.copy(u.anchor).add(new V(Math.sin(clock*.05+u.index)*18,Math.sin(clock*.065+u.index)*6,Math.sin(clock*.035+u.index)*12));u.g.rotation.y=(u.index-1)*.22+Math.sin(clock*.04)*.06;syncCollider(u);
   const fireTurret=t=>{const dF=u.g.position.distanceTo(player.g.position),rT=clamp(dF/640,.15,1);u.g.updateMatrixWorld(true);for(const port of t.ports){const from=port.getWorldPosition(new V()),aim=player.g.position.clone().add(new V(Math.sin(u.shot++)*14*rT,(4+Math.cos(u.shot)*8)*rT,0));bolt(from,aim,32,120,u.id)}};
   for(const t of u.turrets){if(t.disabled)continue;t.mount.updateWorldMatrix(true,false);const local=t.mount.worldToLocal(player.g.position.clone());t.yaw.rotation.y=Math.atan2(-local.x,-local.z);t.pitch.rotation.x=clamp(Math.atan2(local.y-2,Math.hypot(local.x,local.z)),-.45,1.1);t.cd-=dt;const distT=u.g.position.distanceTo(player.g.position);if(t.burst>0){t.burstT-=dt;if(t.burstT<=0){fireTurret(t);t.burst--;t.burstT+=.12}}else if(t.cd<=0&&(baseAlert||distT<180)&&distT<780){t.cd=distT<200?1.5:2.4;t.burst=2;t.burstT=.12;fireTurret(t)}}
   for(const t of u.mainTurrets){if(t.disabled)continue;t.recoil=Math.max(0,(t.recoil||0)-dt*2.4);t.pitch.position.z=(t.pitchZ0??-1.5)+t.recoil*1.4;t.mount.updateWorldMatrix(true,false);const local=t.mount.worldToLocal(player.g.position.clone());t.yaw.rotation.y=Math.atan2(-local.x,-local.z);t.pitch.rotation.x=clamp(Math.atan2(local.y-(t.pivotH??3.9),Math.hypot(local.x,local.z)),-.25,.82);t.cd-=dt;if(t.cd<=0&&baseAlert&&u.g.position.distanceTo(player.g.position)<780){
     // Tier 3 (2026-11-09 user: the warships' main gun was weak; it should be at least as big and showy as the player's charged beam): each barrel
     // gathers a large gold glow for 1.8 s while the turret tracks, the aim locks 0.45 s before, then a thick beam burns through. Falls back to shells without EnemyBeams.
     t.disabledGun??=()=>t.disabled||u.dead;
     if(window.EnemyBeams?.state().ready&&typeof enemyBeamHits==='function'){if(!EnemyBeams.busy(t)){t.cd=9.5+u.index*1.5;let started=0;for(let i=0;i<t.ports.length;i++){const port=t.ports[i];if(EnemyBeams.start({tier:'heavy',fleet:true,owner:t,muzzle:()=>{u.g.updateWorldMatrix(true);return port.getWorldPosition(new V())},aim:()=>player.g.position.clone().add(new V((i?1:-1)*2.2,4,0)),duration:1.8,lock:.45,range:900,clip:(a,b)=>segmentWorldHit(a,b,u.id)?.point||b,onFire:(a,b)=>{
       illuminate(a,true);
       enemyBeamHits(a,b,auto?34:58,4.2,a,fleetImpact);
       if(a.distanceTo(b)<899.999)fleetImpact(b,true);
       t.recoil=1;shake=Math.max(shake,.35)}}))started++}if(started)sfx('warning',t.ports[0].getWorldPosition(new V()))}}
     else{t.cd=8+u.index*1.5;u.g.updateWorldMatrix(true);const rM=clamp(u.g.position.distanceTo(player.g.position)/640,.15,1);for(let i=0;i<t.ports.length;i++){const from=t.ports[i].getWorldPosition(new V()),to=player.g.position.clone().add(new V((i?1:-1)*3+Math.sin(u.shot++)*4*rM,(4+Math.cos(u.shot)*4)*rM,0));bolt(from,to,41,76,u.id,2.8,0xff9458);sfx('blastHeavy',from)}t.recoil=1}}}
   for(const n of u.nozzles)animateExhaust(n,clock,1);
  }
 }
 function canActivate(){return operation?.state().phase==='entrance'&&radioQueue.length===0&&clock>=radioAt}
 function entered(u){radioQueue=[];beginScene('bork10',u,()=>{operation.entranceDone();aceIntro=0})}
 function escortAI(u,dt){
  if(mapLayout.map!=='active-fleet'||!operation||u.type!=='mech'||u.isAce||u.drone||u.dead||u.dormant||EnemyWeapons.disarmed(u))return false;
  if(sceneRun||!baseAlert)return false;
  const slot=(u.waveSlot||0)%6,b=u.fleetEscort||={velocity:new V()},old=u.g.position.clone(),limits=mapLayout.bounds,phase=operation.state().phase,retreat=phase==='boss'||phase==='death'||phase==='complete';
  const diving=u.role==='close'&&(clock+slot*1.7)%9<3,away=old.clone().sub(player.g.position).normalize(),radius=diving?9:u.role==='close'?32:u.role==='support'?125:92,angle=slot*Math.PI/3+Math.sin(clock*.09)*.18;
  // Six fixed bearings above and below the squad close from different sides.
  // Only the destination moves; bounded acceleration and hull collision move
  // the actual machine, so wrapping behind the player never teleports it.
  const goal=retreat?old.clone().addScaledVector(away,140):player.g.position.clone().add(new V(Math.cos(angle)*radius,diving?0:slot%2?38:-32,Math.sin(angle)*radius));
  for(const axis of ['x','y','z'])goal[axis]=clamp(goal[axis],limits[axis][0]+18,limits[axis][1]-25);
  const desired=goal.clone().sub(old),distance=desired.length(),speed=retreat?36:27;if(distance>1)desired.multiplyScalar(Math.min(speed,distance*1.8)/distance);else desired.set(0,0,0);
  b.velocity.lerp(desired,1-Math.exp(-dt*2.2));u.g.position.addScaledVector(b.velocity,dt);u.g.position.fromArray(RavenSpace.resolve(u.g.position.toArray(),old.toArray(),worldColliders,u.collisionRadius||3.3));
  u.alert=true;u.anchor.copy(goal);u.state=retreat?'WITHDRAW':'ENCIRCLE';u.aimTarget=retreat?null:EnemyWeapons.chooseTarget(u)||player;
  if(retreat){const heading=b.velocity.lengthSq()>1?b.velocity:away;u.g.rotation.y=Math.atan2(-heading.x,-heading.z)}else aimUnit(u,u.aimTarget.g.position);
  const actual=u.g.position.clone().sub(old),stride=actual.length()/Math.max(dt,.001);u.g.userData.walkSpeed=stride;const axes=locomotionAxes(u,actual);locomotion(u,Math.min(1,stride/20),stride>12,true,dt,axes.strafe,axes.forward);
  if(!retreat){const spec=EnemyWeapons.profile(u);if(EnemyWeapons.ready(u,dt)){if(spec.index===4){if(u.g.position.distanceTo(u.aimTarget.g.position)<15&&beginMelee(u,u.aimTarget,4))EnemyWeapons.fired(u)}else if(EnemyWeapons.fire(u,u.aimTarget))EnemyWeapons.fired(u)}}
  return true;
 }
 function aimUnit(u,toward){const d=toward.clone().sub(u.g.position);u.g.rotation.y=Math.atan2(-d.x,-d.z)}
 function ai(u,dt){
  if(sceneRun||u.dead||u.dormant||u.withdrawing||operation?.state().phase!=='boss')return;
  const b=u.borkBrain||={t:0,cycle:0,cd:1.6,velocity:new V(),attack:null};b.t+=dt;b.cd-=dt;
  const delta=player.g.position.clone().sub(u.g.position),dist=delta.length(),dir=delta.clone().normalize(),old=u.g.position.clone();
  u.aimTarget=player;u.bossPhase=u.hp<u.max*.25?3:u.hp<u.max*.55?2:1;
  // BREAK cancels the proprietary attack as well as the shared ace attack.
  // Otherwise a beam prepared before the break fired immediately on recovery.
  if((u.staggerUntil||0)>time||b.attack&&(u.poiseImmuneUntil||0)>b.attack.breakUntil){b.attack=null;b.velocity.set(0,0,0);b.cd=Math.max(b.cd,1.25);if((u.staggerUntil||0)>time)return}
  if(!b.attack&&b.cd<=0){let kind=dist<24&&b.lastKind!=='axe'?'axe':['beam','ram','beam','axe'][b.cycle++%4];if(kind==='axe'&&u.parts.right.hp<=0)kind='ram';b.lastKind=kind;b.attack={kind,t:0,aim:partPoint(player).clone(),fired:false,hit:false,rounds:0,breakUntil:u.poiseImmuneUntil||0};sfx('warning',u.g.position)}
  const a=b.attack;let power=0,ram=0,axePhase=null,boost=false,fireBeam=false;
  if(a?.kind!=='ram'||a.t<.8)aimUnit(u,player.g.position);
  if(a){a.t+=dt;
   if(a.kind==='beam'){
    const rounds=u.bossPhase===3?5:u.bossPhase===2?4:3,interval=u.bossPhase===3?.18:.22;
    power=a.t<.48?clamp(a.t/.48):.72+.28*Math.max(0,1-(a.t-.48)/(rounds*interval+.25));u.state='BORK / BEAM RIFLE BURST';
    a.aim.copy(partPoint(player));
    const flank=new V(-dir.z,0,dir.x).multiplyScalar(u.bossPhase===3?17:u.bossPhase===2?13:9);b.velocity.lerp(flank,1-Math.exp(-dt*4));u.g.position.addScaledVector(b.velocity,dt);
    const shotAt=.48+(a.rounds||0)*interval;
    fireBeam=a.rounds<rounds&&a.t>=shotAt;
    if(a.t>1.45+rounds*interval){b.attack=null;b.cd=u.bossPhase===3?.85:u.bossPhase===2?1.1:1.5}
   }else if(a.kind==='ram'){
    u.state='BORK / SHOULDER';ram=a.t<1.8?clamp(a.t/.8):1-clamp((a.t-1.8)/.8);
    if(a.t<.8)b.velocity.copy(dir).multiplyScalar(-7);
    else if(a.t<1.8){a.dir||=a.aim.clone().sub(partPoint(u)).normalize();u.g.rotation.y=Math.atan2(-a.dir.x,-a.dir.z);b.velocity.lerp(a.dir.clone().multiplyScalar(u.bossPhase===3?150:u.bossPhase===2?126:106),1-Math.exp(-dt*8));boost=true;if(dist<12&&!a.hit){a.hit=true;u.attacksFired++;indirectHit(170,player.g.position.clone(),16,u.g.position);burst(partPoint(u),8,.65)}}
    else b.velocity.multiplyScalar(Math.exp(-dt*5));
    u.g.position.addScaledVector(b.velocity,dt);if(a.t>2.6){b.attack=null;b.cd=1.2}
   }else{
    u.state='BORK / AXE';const winding=a.t<.85,striking=a.t>=.85&&a.t<1.45;
    axePhase=a.t<.85?.32*clamp(a.t/.85):a.t<1.45?.32+.46*clamp((a.t-.85)/.6):.78+.22*clamp((a.t-1.45)/.75);
    const desired=dir.clone().multiplyScalar(winding?dist>14?(u.bossPhase===3?62:u.bossPhase===2?46:34):0:striking?18:0);b.velocity.lerp(desired,1-Math.exp(-dt*8));u.g.position.addScaledVector(b.velocity,dt);
    // Stop the lunge at the drawn axe's working distance. Inertia used to
    // carry the hull through the player and leave the blade behind the target.
    const spacing=Math.max((window.MeleeMotion?.profile('juggernaut',4,'long_axe')?.spacing??6)*u.g.scale.x,(u.collisionRadius||3.7)+(player.collisionRadius||3.3)+.6),advance=u.g.position.clone().sub(old).dot(dir),allowed=Math.max(0,dist-spacing);
    if(advance>allowed){u.g.position.addScaledVector(dir,allowed-advance);b.velocity.addScaledVector(dir,-Math.max(0,b.velocity.dot(dir)))}
    boost=winding&&dist>24;
    if(striking&&!a.fired){a.fired=true;u.attacksFired++;sfx('saberSwing',u.g.position)}
    if(a.t>2.2){b.attack=null;b.cd=1.4}
   }
  }else{
   const side=new V(-dir.z,0,dir.x),phase=u.bossPhase||1; b.dashCooldown=Math.max(0,(b.dashCooldown||0)-dt);
   if(b.dashCooldown<=0&&dist>28){b.dashDirection=(dist>118?dir.clone():side.multiplyScalar(Math.sin(b.t*1.7)>=0?1:-1)).normalize();b.dashLeft=phase===3?.48:phase===2?.5:.52;b.dashCooldown=phase===3?1.35:phase===2?1.9:2.45}
   const dash=b.dashLeft>0;if(dash)b.dashLeft=Math.max(0,b.dashLeft-dt);
   const wanted=dash?b.dashDirection.clone().multiplyScalar(phase===3?128:phase===2?112:96):dir.clone().multiplyScalar(dist>125?20:dist<60?-16:0).addScaledVector(side,Math.sin(b.t*.25)*12);
   b.velocity.lerp(wanted,1-Math.exp(-dt*(dash?10:3)));u.g.position.addScaledVector(b.velocity,dt);boost=dash;u.state=dash?'BORK / BOOST DASH':'BORK / GUARD';
  }
  u.g.position.fromArray(RavenSpace.resolve(u.g.position.toArray(),old.toArray(),worldColliders,u.collisionRadius));const bounds=mapLayout.bounds;for(const axis of ['x','y','z'])u.g.position[axis]=clamp(u.g.position[axis],bounds[axis][0]+15,bounds[axis][1]-15);
  u.g.userData.walkSpeed=b.velocity.length();legionRigModule.poseJuggernaut(u,{dt,aim:a?.aim||partPoint(player),charge:a?.kind==='beam'?power:0,ram,axePhase,boost});
  if(fireBeam&&rifleShot(u,a.aim,u.bossPhase,a.rounds)){a.rounds++;a.fired=true}
  // A heavy axe hits only where its drawn cutting edge passes the real skin.
  // Range alone never awards the blow, and a sweep can connect only once.
  if(a?.kind==='axe'&&a.t>=.85&&a.t<=1.45){const blade=legionRigModule.meleeBlade?.(u,4);if(blade){if(!a.hit){const hit=legionRigModule.meleeArmorContact?.(player,blade,.3,a.previousBlade);if(hit){a.hit=true;indirectHit(220,player.g.position.clone(),12,u.g.position);burst(hit.entry||partPoint(player),12,.7);sfx('saberHit',hit.entry||partPoint(player))}}a.previousBlade={hilt:blade.hilt.clone(),tip:blade.tip.clone()}}}
 }
 // StageStory supplies text/skip/input ownership. This supplies the actual
 // joint motion, object choreography and cameras; a skipped scene settles once.
 function beginScene(id,u,onEnd){
  const death=id.endsWith('out'),p=player.g.position.clone(),up=new V(0,1,0),dir=p.clone().sub(u.g.position).setY(0).normalize();if(dir.lengthSq()<.1)dir.set(0,0,1);const side=new V(dir.z,0,-dir.x),origin=death?u.g.position.clone():p.clone().addScaledVector(dir,-80),emerge=lastSunk?lastSunk.g.position.clone().addScaledVector(up,25):origin.clone().addScaledVector(dir,-55).addScaledVector(up,20);
  const cue=name=>StageStory.poseCue(id,name);
  const timing=death?{release:cue('release')}:{charge:cue('charge'),ram:cue('ram'),axe:cue('axe'),recover:cue('recover')};
  // The rifle is stowed just before charge reaches zero, so start blending before the ram cue.
  const poseKey=t=>death?t>=timing.release:t<timing.charge?'idle':t<timing.ram-.05?'charge':t<timing.axe?'ram':t<timing.recover?'axe':'recover';
  const actors=[player,...allies].filter(a=>a?.g&&!a.dead).map(a=>({unit:a,position:a.g.position.clone(),rotation:a.g.rotation.clone(),walkSpeed:a.g.userData.walkSpeed}));const r={id,u,p,origin,emerge,dir,side,actors,t:0,events:new Set(),death,timing,cam:null,debris:[]};sceneRun=r;
  const done=()=>{if(sceneRun!==r)return;
   // A skipped movie has exactly the same settled battle state as a watched one.
   if(!death){u.g.position.copy(r.origin).addScaledVector(r.dir,30).addScaledVector(r.side,-10);player.g.position.copy(r.p).addScaledVector(r.side,20);aimUnit(u,player.g.position)}
   for(const a of r.actors){a.unit.g.rotation.copy(a.rotation);a.unit.g.userData.walkSpeed=a.walkSpeed}disposeScene(r);sceneRun=null;u.g.rotation.z=0;u.g.rotation.x=0;u.g.visible=true;onEnd()};
  if(!StageStory.play(id,{unit:u,frame:dt=>{r.t+=dt;visualTick(dt);driftDebris(r,dt)},pose:()=>poseScene(r),poseKey,camera:()=>r.cam,onEnd:done}))done();
 }
 // Bake the currently deformed real part mesh before hiding the damaged arm.
 // In space the detached armour keeps its impulse; no terrestrial gravity.
 function detachPart(r,part){
  const rig=r.u.g.userData.skinnedLegion,skin=rig?.skin,material=rig?.parts?.[part];if(!skin||!material||r.u.parts?.[part]?.hp<=0)return;
  const source=skin.geometry,index=source.index,positions=[],uvs=[],uv=source.attributes.uv,groups=source.groups.filter(g=>g.materialIndex===3);
  skin.skeleton.update();skin.updateMatrixWorld(true);const point=new V();
  for(const group of groups)for(let n=group.start;n<group.start+group.count;n++){const id=index?index.getX(n):n;skin.getVertexPosition(id,point);point.applyMatrix4(skin.matrixWorld);positions.push(point.x,point.y,point.z);if(uv)uvs.push(uv.getX(id),uv.getY(id))}
  if(!positions.length)return;
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));if(uv)geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geo.computeBoundingBox();const center=geo.boundingBox.getCenter(new V());geo.translate(-center.x,-center.y,-center.z);geo.computeVertexNormals();geo.computeBoundingSphere();
  const mat=material.clone();mat.visible=true;const m=new THREE.Mesh(geo,mat);m.name='BORK / detached real right arm';m.position.copy(center);m.frustumCulled=false;scene.add(m);r.debris.push({m,v:r.side.clone().multiplyScalar(2.6).addScaledVector(r.dir,-1.8).add(new V(0,.8,0)),spin:new V(.18,.24,-.31)});
  hitPart(r.u,part,r.u.parts[part].hp);
 }
 function driftDebris(r,dt){for(const d of r.debris){d.m.position.addScaledVector(d.v,dt);d.m.rotation.x+=d.spin.x*dt;d.m.rotation.y+=d.spin.y*dt;d.m.rotation.z+=d.spin.z*dt}}
 function poseScene(r){
  const u=r.u,death=r.death,t=r.t,timing=r.timing,base=r.origin,side=r.side,f=r.dir,up=new V(0,1,0),event=(at,key,fn)=>{if(t>=at&&!r.events.has(key)){r.events.add(key);fn()}},mix=(a,b,k)=>a.clone().lerp(b,clamp(k));
  let charge=0,ram=0,axePhase=null,boost=false,lean=0;
  if(!death){
   const entry=clamp(t/4),ease=entry*entry*(3-2*entry);u.g.position.copy(mix(r.emerge,base,ease)).addScaledVector(up,Math.sin(entry*Math.PI)*6);aimUnit(u,r.p);boost=t<3.6;
   if(t>timing.charge&&t<timing.ram)charge=t<timing.ram-2?clamp((t-timing.charge)/3):1-clamp((t-timing.ram+2)/2);
   if(t>=timing.ram&&t<timing.axe){const rush=t-timing.ram-1;ram=clamp((t-timing.ram)/1.2);boost=rush>0;u.g.position.addScaledVector(f,45*clamp(rush/2));player.g.position.copy(r.p).addScaledVector(side,20*clamp(rush/1.8));}
   if(t>=timing.axe){const recover=clamp((t-timing.axe)/(timing.recover-timing.axe));u.g.position.copy(base).addScaledVector(f,45-15*recover).addScaledVector(side,-10*recover);if(t<timing.recover)axePhase=recover}
  }else{u.g.position.copy(base).addScaledVector(f,-Math.min(18,t*.6)).addScaledVector(up,-Math.max(0,t-14)*.6);u.g.rotation.z=Math.sin(t*.45)*.035+clamp((t-13)/8)*.3;aimUnit(u,r.p);lean=clamp(t/4)*.25;charge=t>8&&t<timing.release?clamp((t-8)/4)*.5:0;
   for(const [at,key]of [[.2,'hit'],[3.2,'arm'],[12.5,'pack'],[20,'chest'],[22.4,'final']])event(at,key,()=>{const pt=partPoint(u,key==='arm'?'right':'torso');if(key==='arm')detachPart(r,'right');if(key==='final')window.Blasts?.explode(pt,6,{linger:true});burst(pt,key==='final'?30:10,key==='final'?5:1.25,true);sfx('blastHeavy',pt)});
   if(t>23.2)u.g.visible=false;
  }
  legionRigModule.poseJuggernaut(u,{dt:1/30,aim:r.p.clone().addScaledVector(up,4),charge,ram,axePhase,boost,death:lean});
  if(!death)event(11.7,'beam',()=>{const from=legionRigModule.weaponMuzzle(u,2);if(from){const before=effects.length;beam(from,r.p.clone().addScaledVector(side,-18).addScaledVector(up,4),0xa9efff,.24,.45);for(let i=before;i<effects.length;i++)effects[i].fleetMovie=true;sfx('beam',from)}});
  for(const [i,a]of [player,...allies].entries()){legionRigModule.updateLegionRig(a,0,true,true,1/30,{space:true,weapon:a===player?weapon:0,aim:partPoint(u),quickBoost:!death&&t>14&&t<18?1:0});a.g.updateMatrixWorld(true)}
  const focus=partPoint(u,'head'),chest=partPoint(u),close=(distance=19)=>({eye:focus.clone().addScaledVector(f,distance).addScaledVector(side,5),look:focus.clone(),fov:30});let shot;
  if(!death){if(t<4)shot={eye:chest.clone().addScaledVector(f,40).addScaledVector(side,35).addScaledVector(up,10),look:chest.clone().lerp(lastSunk?.g.position||chest,.08),fov:50};else if(t<8)shot={eye:focus.clone().addScaledVector(f,19).addScaledVector(side,5+5*Math.sin((t-4)*.35)),look:focus,fov:30};else if(t<12)shot={eye:chest.clone().addScaledVector(f,24).addScaledVector(side,20),look:chest,fov:40};else if(t<15)shot={eye:chest.clone().addScaledVector(f,30).addScaledVector(side,22).addScaledVector(up,9),look:chest.clone().addScaledVector(f,8),fov:50};else if(t<21)shot={eye:base.clone().addScaledVector(f,55).addScaledVector(side,38).addScaledVector(up,15),look:chest,fov:46};else if(t<25)shot={eye:chest.clone().addScaledVector(f,27).addScaledVector(side,25).addScaledVector(up,7),look:chest,fov:48};else shot=close(25)}
  else{if(t<4)shot={eye:chest.clone().addScaledVector(f,27).addScaledVector(side,20),look:chest,fov:44};else if(t<12)shot=close();else if(t<17)shot={eye:chest.clone().addScaledVector(f,25).addScaledVector(side,-17),look:chest,fov:42};else if(t<27)shot={eye:base.clone().addScaledVector(side,48).addScaledVector(f,40).addScaledVector(up,10),look:base.clone().addScaledVector(up,3),fov:50};else{const head=partPoint(player,'head');shot={eye:head.clone().addScaledVector(f,-17).addScaledVector(side,5),look:head,fov:32}}}
  r.cam={eye:shot.eye.toArray(),look:shot.look.toArray(),fov:shot.fov,roll:!death&&t>15&&t<21?-.08:0};
 }
 function state(){return {operation:operation?.state()||null,ships:ships.map(u=>({id:u.id,hp:u.hp,dead:u.dead,age:u.age,position:u.g.position.toArray()})),scene:sceneRun?{id:sceneRun.id,t:sceneRun.t,camera:sceneRun.cam}:null}}
 window.FleetRuntime={reset,spawn,tick,visualTick,canActivate,entered,interceptDamage,escortAI,ai,partPoint,state};
})();
