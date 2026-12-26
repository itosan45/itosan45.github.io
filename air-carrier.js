/* Air carrier "NIMBUS" (2026-11-21, docs/design/2026-11-21-air-carrier.md). A large hovering enemy mother ship, original design
   (model: Meshy text-to-3D, our own prompt, reduced by scripts/prepare_expansion_glb.compress; assets/models/air-carrier.glb).
   - It hovers 60-80 m up and circles its anchor slowly; it is never one big hit box:
     the four deck turrets are separate targets (not counted as kills) with their own hit balls, and the reactor core under the
     belly is the real target (the objective id). The core is behind a shutter while two or more turrets still fire
     (hits do 25 %), so the order of play is: knock out the guns, then the core.
   - The belly hatch drops an enemy machine now and then (at most DROP_LIVE alive at once, DROP_TOTAL in all).
   - Destroying the core makes the ship list, trail fire and smoke, and crash; the wreck burns on the ground.
   index.html calls spawn() from structure(type 'aircarrier'), tick() every frame, and passes hooks with init(). */
(function(){
 'use strict';
 const V=THREE.Vector3,UP=new V(0,1,0),MODEL_URL='./assets/models/air-carrier.glb?v=nimbus-1';
 const LAST_STAND_LINE='シャッターが開いた！ 炉心が見える！ ……高度を下げてくるぞ、ミサイルに注意！',LENGTH=96,ALT=70,ALT_LAST=46,MISSILE_EVERY=7,ORBIT=70,CORE_HP=4800,TURRET_HP=630,DROP_EVERY=16,DROP_LIVE=2,DROP_TOTAL=6,REACH=300;
 // model space (after scaling to LENGTH): deck turret seats and the belly core / hatch, measured from the Meshy render
 const SEATS=[[-30,9,-20],[-30,9,20],[22,9,-22],[22,9,22]],CORE=[0,-15,0],HATCH=[14,-13,0];
 let template=null,turretTemplate=null,promise=null,status='idle',hooks={},ship=null,shots=[];
 const pool=[],{geometry:boltGeo,material:boltMat}=window.FxSprites.tracer(THREE,14,1.95);
 const call=(name,...a)=>{try{return hooks[name]?.(...a)}catch(e){console.warn('carrier',name,e)}};
 function init(h){hooks=h||{}}
 async function load(){if(promise)return promise;status='loading';promise=(async()=>{try{const {GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js');const {stallLoad}=await import('./asset-stall-load.mjs?v=1');
  const s=(await stallLoad(new GLTFLoader(),MODEL_URL)).scene,b=new THREE.Box3().setFromObject(s),size=b.getSize(new V()),k=LENGTH/Math.max(size.x,size.z);
  s.scale.setScalar(k);s.position.copy(b.getCenter(new V())).multiplyScalar(-k);s.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false}});
  try{const t=(await stallLoad(new GLTFLoader(),'./assets/models/carrier-turret.glb?v=meshy-1')).scene,tb=new THREE.Box3().setFromObject(t),ts=tb.getSize(new V()),tk=7.5/ts.y;t.scale.setScalar(tk);t.position.set(-tb.getCenter(new V()).x*tk,-tb.min.y*tk,-tb.getCenter(new V()).z*tk);window.ArmorFinish?.paint(t,3.2);turretTemplate=new THREE.Group().add(t)}catch(e){console.warn('carrier turret model',e)}
  template=s;status='ready'}catch(e){status='failed';promise=null;console.error('AirCarrier model',e)}})();return promise}
 // the parts we add on top of the model: turrets (a base and a twin barrel that aims), the glowing core and its shutter
 function buildParts(root){
  const metal=new THREE.MeshStandardMaterial({color:0x3a4048,metalness:.6,roughness:.5}),stripe=new THREE.MeshStandardMaterial({color:0xd8762a,metalness:.3,roughness:.6});
  window.ArmorFinish?.finish(metal,.85);
  const turrets=SEATS.map(p=>{const base=new THREE.Group();base.position.fromArray(p);
   const ring=new THREE.Mesh(new THREE.CylinderGeometry(3.4,4,2.4,10),metal),head=new THREE.Group(),box=new THREE.Mesh(new THREE.BoxGeometry(4.6,2.6,5.2),metal),band=new THREE.Mesh(new THREE.BoxGeometry(4.7,.5,5.3),stripe);
   head.position.y=2.4;band.position.y=.9;head.add(box,band);
   for(const x of [-1.1,1.1]){const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.35,.4,7,6).rotateX(Math.PI/2).translate(0,0,-5.5),metal);barrel.position.x=x;head.add(barrel)}
   if(turretTemplate){ring.visible=false;box.visible=band.visible=false;head.children.filter(c=>c!==box&&c!==band).forEach(c=>c.visible=false);head.position.y=0;head.add(turretTemplate.clone(true))}
   base.add(ring,head);root.add(base);return {base,head}});
  const coreMat=new THREE.MeshBasicMaterial({color:0x4fc8ff,toneMapped:false}),core=new THREE.Mesh(new THREE.SphereGeometry(5.5,16,12),coreMat);core.position.fromArray(CORE);
  const shutter=new THREE.Mesh(new THREE.CylinderGeometry(7.5,7.5,1.2,14,1,true,0,Math.PI*2),metal);shutter.position.fromArray(CORE);shutter.position.y+=1;
  const halo=new THREE.Mesh(new THREE.SphereGeometry(8,14,10),new THREE.MeshBasicMaterial({color:0x2a9cff,transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));halo.position.fromArray(CORE);
  root.add(core,shutter,halo);return {turrets,core,coreMat,shutter,halo,metal,stripe}}
 function partTarget(id,hp,extra){const g=new THREE.Group();hooks.scene.add(g);g.userData.targetCenter=new V();
  const u={g,hp,max:hp,type:'carrier-part',enemy:true,id,dead:false,cd:3,fixedSpheres:[[new V(),1]],...extra};hooks.targets().push(u);return u}
 function spawn(x,z,id='NIMBUS'){
  const root=new THREE.Group();root.name='NIMBUS';const ground=call('ground',x,z)??0;root.position.set(x,ground+ALT+90,z);hooks.scene.add(root);
  const body=new THREE.Group();root.add(body);
  const core=partTarget(id,CORE_HP,{carrierCore:true,carrier:true});core.g.userData.targetCenter=new V();
  const turrets=SEATS.map((p,i)=>partTarget(id+'-GUN-'+(i+1),TURRET_HP,{noCount:true,carrier:true,gunState:{cool:2+Math.random()*3,burst:null,side:0}}));
  ship={root,body,anchor:new V(x,ground,z),core,turrets,parts:null,angle:Math.random()*6.28,t:0,dropT:DROP_EVERY*.6,dropped:0,drops:[],fall:null,arrive:1,shutter:1};
  const install=()=>{if(!ship||ship.root!==root)return;if(template)body.add(template.clone(true));ship.parts=buildParts(body)};
  if(template)install();else load().then(install);
  return core}
 function shutterOpen(){return !!ship&&ship.turrets.filter(u=>!u.dead).length<2}
 // index.html damage(): hits on the core are cut to 25 % while its shutter is closed
 function coreScale(u){return u.carrierCore&&!shutterOpen()?.25:1}
 function placeTargets(){const s=ship;s.root.updateMatrixWorld(true);const w=a=>s.body.localToWorld(new V().fromArray(a));
  const c=w(CORE);s.core.g.position.copy(c);s.core.fixedSpheres[0][0].copy(c);s.core.fixedSpheres[0][1]=8;
  s.turrets.forEach((u,i)=>{const p=w([SEATS[i][0],SEATS[i][1]+2.5,SEATS[i][2]]);u.g.position.copy(p);u.fixedSpheres[0][0].copy(p);u.fixedSpheres[0][1]=5})}
 function fly(dt){const s=ship,P=hooks.player()?.g.position;s.t+=dt;s.arrive=Math.max(0,s.arrive-dt/6);
  s.angle+=dt*(.05+(shutterOpen()?.03:0));const lag=s.anchor.clone().add(new V(Math.cos(s.angle)*ORBIT,0,Math.sin(s.angle)*ORBIT));
  const ground=call('ground',lag.x,lag.z)??s.anchor.y,want=new V(lag.x,ground+(shutterOpen()?ALT_LAST:ALT)+Math.sin(s.t*.4)*6+s.arrive*s.arrive*90,lag.z);
  s.root.position.lerp(want,1-Math.exp(-.6*dt));
  // nose along the orbit (model front is -X), a slight bank into the turn
  const yaw=-s.angle+Math.PI;s.root.rotation.set(0,yaw,0);const hurt=s.turrets.filter(u=>u.dead).length;s.list=(s.list||0)+((hurt*.035)-(s.list||0))*Math.min(1,dt*.8);s.body.rotation.set(Math.sin(s.t*.5)*.02+s.list*.5,0,-.06-s.list); // lists further into its wounds as turrets die (2026-11-21)
  if(P&&s.parts)for(const [i,t] of s.parts.turrets.entries()){if(s.turrets[i].dead)continue;const head=t.head,wp=head.getWorldPosition(new V()),to=P.clone().add(new V(0,4,0)).sub(wp);
   const local=to.applyQuaternion(head.parent.getWorldQuaternion(new THREE.Quaternion()).invert());head.rotation.y=Math.atan2(-local.x,-local.z)}}
 function launch(o,vel,srcId){if(shots.length>(hooks.coarse?.()?10:22))return;window.Fx?.glow?.(o,6,.1,0xffbc72);const m=pool.pop()||new THREE.Mesh(boltGeo,boltMat);m.position.copy(o);m.quaternion.setFromUnitVectors(UP,vel.clone().normalize());hooks.scene.add(m);shots.push({m,v:vel,life:4,srcId,source:o.clone()})}
 // last stand (2026-11-21): once the shutter is open the ship sinks to 46 m, drops faster and fires pairs of homing missiles from its belly
 function salvo(dt){const s=ship,P=hooks.player()?.g.position;if(!P||!shutterOpen()||s.core.dead)return;
  if(!s.lastStand){s.lastStand=true;s.missileT=2.5;s.dropT=Math.min(s.dropT,4);call('say',LAST_STAND_LINE);call('shake',.5)}
  s.missileT-=dt;if(s.missileT>0)return;s.missileT=MISSILE_EVERY;call('sfx','lock',null);
  for(const side of [-1,1]){const o=s.body.localToWorld(new V(-6,-12,side*14)),m=window.MissileVisuals?.acquire?.(6);if(!m)continue;m.scale.multiplyScalar(2.2);m.position.copy(o);hooks.scene.add(m);
   shots.push({m,v:new V(side*8,-14,0).applyQuaternion(s.root.quaternion),life:7,srcId:s.core.id,source:o.clone(),missile:true,age:0});call('burst',o,2,.4)}}
 function shoot(dt){const s=ship,P=hooks.player()?.g.position;if(!P)return;
  for(const u of s.turrets){if(u.dead)continue;const st=u.gunState,o=u.g.position;if(o.distanceTo(P)>REACH){st.burst=null;continue}
   if(st.burst){st.burst.clock-=dt;if(st.burst.clock<=0){const aim=P.clone().add(new V((Math.random()-.5)*7,4+(Math.random()-.5)*4,(Math.random()-.5)*7)),dir=aim.sub(o).normalize();
     launch(o.clone().addScaledVector(dir,6),dir.multiplyScalar(150),u.id);call('sfx','cannon',o);st.burst.clock=.16;if(--st.burst.left<=0){st.burst=null;st.cool=2.6+Math.random()*2}}}
   else if((st.cool-=dt)<=0)st.burst={left:4,clock:.2}}
  flyShots(dt)}
 function flyShots(dt){const P=hooks.player()?.g.position;if(!P)return;
  const c=P.clone().add(new V(0,4,0)),line=new THREE.Line3(),near=new V();
  for(let i=shots.length-1;i>=0;i--){const b=shots[i];b.life-=dt;if(b.missile){b.age+=dt;const sp=Math.min(80,b.v.length()+45*dt),dir=b.v.clone().normalize();if(b.age>.6&&b.age<4){const want=c.clone().sub(b.m.position).normalize(),a=dir.angleTo(want);if(a>1e-4)dir.lerp(want,Math.min(1,1.1*dt/a)).normalize()}b.v.copy(dir).multiplyScalar(sp);b.m.quaternion.setFromUnitVectors(UP,dir);window.MissileVisuals?.trail?.(b,dt)}const prev=b.m.position.clone();b.m.position.addScaledVector(b.v,dt);line.set(prev,b.m.position);line.closestPointToPoint(c,true,near);
   const hitP=near.distanceTo(c)<3.2,wall=!hitP&&call('wall',prev,b.m.position,b.srcId);
   if(!b.missile&&(hitP||wall))window.Fx?.sparks?.(hitP?near:wall.point,1.5,0xffd18c);
   if(hitP){const e=hooks.env?.()||{};if(!e.over&&!e.cinematic)call('hitPlayer',b.missile?42:14,b.source); // the death-throes ring flies after the win: show it, never let it hurt a pilot who has already won
   call('burst',near,b.missile?10:3,b.missile?.8:.3);if(b.missile)call('sfx','blast',near)}else if(wall)call('burst',wall.point,b.missile?6:2,b.missile?.6:.3);
   if(hitP||wall||b.life<=0){if(b.missile)window.MissileVisuals?.release?.(b.m);else{b.m.removeFromParent();if(pool.length<30)pool.push(b.m)}shots.splice(i,1)}}}
 function drop(dt){const s=ship;s.dropT-=dt;s.drops=s.drops.filter(u=>!u.dead);if(s.dropT>0)return;s.dropT=s.lastStand?DROP_EVERY*.6:DROP_EVERY;
  if(s.dropped>=DROP_TOTAL||s.drops.length>=DROP_LIVE||!shutterOpen()&&s.dropped>=DROP_TOTAL-2)return;
  const p=s.body.localToWorld(new V().fromArray(HATCH)),u=call('drop',p,s.core.id+'-DROP-'+(++s.dropped));if(u)s.drops.push(u);call('burst',p,3,.5);call('say','空母の腹が開いた！ 降下してくるぞ！')}
 function crash(dt){const s=ship,f=s.fall;f.t+=dt;
  // death throes (2026-11-22): 0.8 s into the fall the dying ship looses one last ring of homing missiles; dodge it to finish the fight
  if(!f.barrage&&f.t>.8){f.barrage=true;call('say','まだ撃ってくる！ 最後の砲撃だ、かわせ！');call('sfx','lock',null);
   for(let k=0;k<6;k++){const a=k/6*Math.PI*2,o=s.body.localToWorld(new V(Math.cos(a)*30,-10,Math.sin(a)*20)),m=window.MissileVisuals?.acquire?.(6);if(!m)continue;m.scale.multiplyScalar(2.2);m.position.copy(o);hooks.scene.add(m);
    shots.push({m,v:new V(Math.cos(a)*14,-10,Math.sin(a)*14),life:7,srcId:s.core.id,source:o.clone(),missile:true,age:0});call('burst',o,2,.4)}}if(!f.landed){f.v+=22*dt;s.root.position.y-=f.v*dt;s.root.position.addScaledVector(f.drift,dt);s.body.rotation.z+=f.roll*dt;s.body.rotation.x+=f.pitch*dt}
  if(!f.landed&&(f.smoke-=dt)<=0){f.smoke=.12;const p=s.body.localToWorld(new V((Math.random()-.5)*60,0,(Math.random()-.5)*40));call('burst',p,0,2.2+Math.random()*2);window.Blasts?.puff?.(p,2.4)}
  const ground=call('ground',s.root.position.x,s.root.position.z)??0;
  if(s.root.position.y<ground+6&&!f.landed){f.landed=true;const p=s.root.position.clone();for(let k=0;k<6;k++)call('burst',p.clone().add(new V((Math.random()-.5)*50,4+Math.random()*10,(Math.random()-.5)*40)),0,6+Math.random()*4);call('shake',1.4);call('sfx','blastHeavy',p);s.root.position.y=ground+3;f.v=0}
  if(shots.length)flyShots(dt);
  if(f.landed&&(f.burn-=dt)<=0&&f.t<20){f.burn=.5;window.Blasts?.plume?.(s.root.position.clone().add(new V((Math.random()-.5)*40,6,(Math.random()-.5)*30)),3.5,false)}}
 function tick(dt){if(!ship)return;dt=Math.min(.1,Math.max(0,dt));const s=ship,p=s.parts;
  if(s.core.dead&&!s.fall){s.fall={t:0,v:0,smoke:0,burn:0,landed:false,drift:new V(Math.cos(s.angle+1.57),0,Math.sin(s.angle+1.57)).multiplyScalar(10),roll:(Math.random()<.5?-1:1)*.18,pitch:.08};
   for(const u of s.turrets)if(!u.dead){u.dead=true;u.hp=0}call('say','空母の炉心を破壊！ 墜ちるぞ！');call('slowmo',1.6,.3);call('shake',1);call('sfx','blastHeavy',s.core.g.position)}
  /* 2026-12-22 ベックの残件: count the deaths from the turrets, not from the model's parts. With the model still loading, salvo() gave the warning and the
     arriving model counted the same deaths again (two calls). Calls no longer wait for the model. */
  {const gone=s.turrets.filter(u=>u.dead).length,killed=gone>(s.told||0);if(killed)s.told=gone;
   /* 2026-12-22 #624残件 (Beck 05:00): one call per tick. Two turrets dying in the same frame used to call twice, and the kill that opened the shutter
      was followed by the last-stand warning (2 calls with one left, 3 when 3→1 at once). The opening kill now speaks the last-stand line itself, once. */
   if(killed&&!s.core.dead){const left=s.turrets.filter(u=>!u.dead).length;
    if(left<2&&!s.lastStand){s.lastStand=true;s.missileT=2.5;s.dropT=Math.min(s.dropT,4);call('say',LAST_STAND_LINE);call('shake',.5)}
    else call('say',['最後の砲台を潰した！ 炉心を叩け！','炉心のシャッターが開いた！ 腹の炉心を狙え！','砲台2基目、撃破！ あと1基で炉心のシャッターが開く！','砲台1基撃破！ 残り3基！'][left]||'砲台撃破！')}}
  if(p){for(const [i,t] of p.turrets.entries()){if(s.turrets[i].dead&&t.base.visible){t.base.visible=false;call('burst',s.turrets[i].g.position,0,3);call('sfx','blast',s.turrets[i].g.position);call('shake',.35);
    /* 2026-12-22 user (台本の矛盾①): the shutter opens with one turret left (shutterOpen), so the call that said "one more" at that moment now says it is open */}
   // burning seats (2026-11-21): a dead turret keeps smoking so the damage reads from far off
   if(s.turrets[i].dead&&!s.fall){t.smokeT=(t.smokeT||0)-dt;if(t.smokeT<=0){t.smokeT=.35;window.Blasts?.puff?.(s.turrets[i].g.position.clone().add(new V(0,2,0)),1.6)}}}
   const open=shutterOpen();s.shutter+=((open?0:1)-s.shutter)*Math.min(1,dt*2);p.shutter.visible=s.shutter>.05&&!s.core.dead;
   p.shutter.scale.y=Math.max(.05,s.shutter*6);p.halo.material.opacity=s.core.dead?0:open?.3+.15*Math.sin(s.t*6):.12;p.coreMat.color.setHex(s.core.dead?0x221a18:open?0x6fe0ff:0x2a6f99)}
  if(!s.fall&&hooks.escaping?.()){s.root.position.y+=28*dt;s.root.rotation.y+=.05*dt;placeTargets();return}
  if(s.fall)crash(dt);else{const env=hooks.env?.()||{};if(env.paused||env.over)return;fly(dt);if(!env.cinematic){salvo(dt);shoot(dt);drop(dt)}}
  placeTargets()}
 function reset(){if(ship){ship.root.removeFromParent();for(const u of [ship.core,...ship.turrets])u.g.removeFromParent()}ship=null;for(const b of shots){if(b.missile)window.MissileVisuals?.release?.(b.m);else b.m.removeFromParent()}shots=[]}
 function state(){if(!ship)return {active:false};const s=ship;return {active:true,core:{id:s.core.id,hp:s.core.hp,dead:s.core.dead},turretsAlive:s.turrets.filter(u=>!u.dead).length,shutterOpen:shutterOpen(),dropped:s.dropped,falling:!!s.fall,fallT:s.fall?.t,barrage:!!s.fall?.barrage,lastStand:!!s.lastStand,missiles:shots.filter(b=>b.missile).length,y:s.root.position.y,shots:shots.length}}
 window.AirCarrier={init,load,spawn,tick,reset,state,coreScale,shutterOpen,status:()=>status,constants:{LENGTH,ALT,CORE_HP,TURRET_HP,DROP_TOTAL,DROP_LIVE}};
})();
