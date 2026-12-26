/* Stage 12 — Aktau, the Caspian naval port (design memo: aktau/2026-11-09-aktau-stage-design.md).
 * Three acts, driven here because the flow crosses systems that no single existing module owns:
 *   1. defence — production mechs and drones shell the three STEP-ARK capacitors while the port's workers evacuate;
 *   2. the broadcast — the ceasefire-conference relay (Broadcast module, stage-12 entry), after which the Ocean Union's
 *      two escort ships weigh anchor and leave, the ASH COUNCIL declares the accord dead, and a black heavy squad of
 *      three (the Caspian B14 model, loadPilot/attachPilot below) comes ashore over the breakwater;
 *   3. the transforming ace crosses from the sea sky, changes form in front of the squad, fights hit-and-run, and
 *      withdraws at about 35% hull — it is never destroyed here (design decision, 2026-11-09).
 * The mission itself (guard objective: all three capacitors lost = failure) lives in mission-objectives.js; this
 * runtime owns the set pieces, the capacitor glow, the sabotage fire solution, and the act flow.
 * The stage-12 broadcast voice track is read by Kokoro-82M (am_michael) like stage 5's (2026-12-17); until the files exist
 * under assets/audio/broadcast/, Broadcast falls back to game-clock subtitles — the speech is NOT silent-complete,
 * see aktau/implementation-log.md. */
(function(root){
 'use strict';
 const CAP_IDS=['CAP-A','CAP-B','CAP-C'];
 const BLACK_IDS=['KITE-1','KITE-2','KITE-3'];
 const BLACK_HP=3250;              // provisional balance (design memo allows tuning after a playthrough)
 const ACE_HP=12150,ACE_RETREAT=0.35;
 let hooks={},run=null,coarse=false;
 const env=()=>{try{return hooks.env?.()||{}}catch(_){return {}}};
 const call=(name,...a)=>{try{return hooks[name]?.(...a)}catch(e){console.warn('aktau',name,e)}};
 const eligible=e=>e.stage===12&&!e.title;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const lerp=(a,b,t)=>a+(b-a)*t;
 function radio(who,msg,hold=4.2){call('radio',who,msg,hold)}
 function capUnits(e){const by=new Map((e.targets||[]).map(u=>[u.id,u]));return CAP_IDS.map(id=>by.get(id)).filter(Boolean)}

 /* ------------------------------------------------------------------ set pieces */
 function makeShip(x,z,heading){
  const T=root.THREE,g=new T.Group(),mats=[];
  const mat=(c,r=.6,metal=.35)=>{const m=new T.MeshStandardMaterial({color:c,roughness:r,metalness:metal});mats.push(m);return m};
  const hullMat=mat(0x5d6a72,.55,.5),deckMat=mat(0x49545c,.7,.3),darkMat=mat(0x2e363d,.6,.4);
  // Hull from a plan-view shape (pointed bow), extruded — a silhouette, not a box.
  const s=new T.Shape();s.moveTo(-6,-30);s.lineTo(6,-30);s.lineTo(6,16);s.lineTo(3.4,28);s.lineTo(0,34);s.lineTo(-3.4,28);s.lineTo(-6,16);s.closePath();
  const hull=new T.Mesh(new T.ExtrudeGeometry(s,{depth:5,bevelEnabled:false}),hullMat);hull.rotation.x=Math.PI/2;hull.position.y=1;g.add(hull);
  const deck=new T.Mesh(new T.BoxGeometry(10.4,.8,52),deckMat);deck.position.set(0,3.6,-3);g.add(deck);
  const bridge=new T.Mesh(new T.BoxGeometry(8,6,7),hullMat);bridge.position.set(0,7,6);g.add(bridge);
  const winMat=mat(0x9fd8e8,.25,.1);winMat.emissive=new T.Color(0x2a4a55);
  const win=new T.Mesh(new T.BoxGeometry(8.2,1.1,5),winMat);win.position.set(0,8.6,6.4);g.add(win);
  const mast=new T.Mesh(new T.CylinderGeometry(.18,.3,9,6),darkMat);mast.position.set(0,14.5,4);g.add(mast);
  const funnel=new T.Mesh(new T.CylinderGeometry(1.5,1.8,5,10),darkMat);funnel.position.set(0,6.5,-6);g.add(funnel);
  for(const tz of[16,-16]){const base=new T.Mesh(new T.CylinderGeometry(2.4,2.8,1.6,10),deckMat);base.position.set(0,4.6,tz);g.add(base);
   const gun=new T.Mesh(new T.CylinderGeometry(.5,.5,9,8),darkMat);gun.rotation.x=Math.PI/2-.12;gun.position.set(0,5.6,tz+(tz>0?3.4:-3.4));g.add(gun)}
  const lampMat=mat(0xffc37a,.4,0);lampMat.emissive=new T.Color(0xff9c3f);lampMat.emissiveIntensity=1.6;
  const lamp=new T.Mesh(new T.SphereGeometry(.42,8,6),lampMat);lamp.position.set(0,19.2,4);g.add(lamp);
  g.position.set(x,-4,z);g.rotation.y=heading;g.userData.mats=mats;
  return g;
 }
 function makeTruck(x,z){
  const T=root.THREE,g=new T.Group(),mats=[];
  const mat=(c,r=.7,metal=.2)=>{const m=new T.MeshStandardMaterial({color:c,roughness:r,metalness:metal});mats.push(m);return m};
  const body=mat(0xc8b98a),dark=mat(0x33383c,.6,.3);
  const bed=new T.Mesh(new T.BoxGeometry(2.2,.5,5.4),body);bed.position.y=1.15;g.add(bed);
  const cab=new T.Mesh(new T.BoxGeometry(2.1,1.5,1.7),body);cab.position.set(0,1.55,3.2);g.add(cab);
  const crate=new T.Mesh(new T.BoxGeometry(1.9,1.1,2.6),mat(0x5d6b4a,.92,.02));crate.position.set(0,1.95,-.9);g.add(crate); // nopperi-9: canvas tarp load, not a grey box
  // Cab glass, grille, lights, mirrors, crate ribs and mudflaps (nopperi-8): no longer a plain box truck.
  const glass=mat(0x1c2b33,.25,.5),lampM=mat(0xffe2b0,.4,0);lampM.emissive=new T.Color(0xffc37a);lampM.emissiveIntensity=.9;
  const shield=new T.Mesh(new T.BoxGeometry(1.9,.62,.08),glass);shield.position.set(0,1.92,4.06);g.add(shield);
  for(const sx of[-1,1]){const side=new T.Mesh(new T.BoxGeometry(.08,.55,1.1),glass);side.position.set(sx*1.06,1.92,3.35);g.add(side);
   const mir=new T.Mesh(new T.BoxGeometry(.08,.34,.2),dark);mir.position.set(sx*1.28,1.95,3.95);g.add(mir);
   const head=new T.Mesh(new T.BoxGeometry(.42,.24,.08),lampM);head.position.set(sx*.72,1.18,4.08);g.add(head);
   const flap=new T.Mesh(new T.BoxGeometry(.5,.62,.08),dark);flap.position.set(sx*1.05,.42,-2.62);g.add(flap)}
  const grille=new T.Mesh(new T.BoxGeometry(1.5,.5,.08),dark);grille.position.set(0,1.15,4.08);g.add(grille);
  const bumper=new T.Mesh(new T.BoxGeometry(2.3,.3,.24),dark);bumper.position.set(0,.72,4.1);g.add(bumper);
  for(let rz=-2.05;rz<.3;rz+=.85){const rib=new T.Mesh(new T.BoxGeometry(1.96,1.16,.09),dark);rib.position.set(0,1.95,rz);g.add(rib)}
  for(const sx of[-.55,.55]){const strap=new T.Mesh(new T.BoxGeometry(.12,1.16,2.66),dark);strap.position.set(sx,1.95,-.9);g.add(strap)} // tarp straps over the top
  const dust=new T.Mesh(new T.BoxGeometry(2.14,.34,1.74),mat(0xa08c62,.95,.02));dust.position.set(0,.98,3.2);g.add(dust); // dusty cab skirt
  const tank=new T.Mesh(new T.CylinderGeometry(.34,.34,1.7,10),dark);tank.rotation.x=Math.PI/2;tank.position.set(.95,.72,.4);g.add(tank);
  const wheelG=new T.CylinderGeometry(.55,.55,.4,10);
  for(const [wx,wz] of[[-1.05,2.6],[1.05,2.6],[-1.05,-1.9],[1.05,-1.9]]){const w=new T.Mesh(wheelG,dark);w.rotation.z=Math.PI/2;w.position.set(wx,.55,wz);g.add(w)}
  const beaconMat=mat(0xffb35c,.4,0);beaconMat.emissive=new T.Color(0xff8f2e);beaconMat.emissiveIntensity=2;
  const beacon=new T.Mesh(new T.SphereGeometry(.16,8,6),beaconMat);beacon.position.set(0,2.45,3.2);g.add(beacon);
  g.position.set(x,0,z);g.userData.mats=mats;g.userData.beacon=beaconMat;
  return g;
 }
 function disposeGroup(g){if(!g)return;g.removeFromParent();for(const m of g.userData.mats||[])m.dispose();g.traverse(o=>{if(o.geometry)o.geometry.dispose()})}

 /* ------------------------------------------------------------------ lifecycle */
 function init(h){hooks=h||{};coarse=!!hooks.coarse}
 function startRun(e){
  const scene=hooks.scene;if(!scene)return false;
  run={t:0,phase:e.demo?'demo1':'part1',caps:new Map(),saboteurs:new Map(),pending:[],warned:new Map(),capLost:0,
   ships:[],trucks:[],departT:0,black:[],blackLanded:false,ace:null,acePhase:'',aceT:0,clearReady:false,
   extraWave:0,extraT:0,evacDone:false,speechDone:false};
  for(const u of capUnits(e))run.caps.set(u.id,{unit:u,flash:0,dead:false});
  // The Ocean Union escort pair rides at anchor offshore; they are scenery with a job, not targets.
  run.ships=[{g:makeShip(225,-165,0),x:225,z:-165,dir:1},{g:makeShip(277.5,-352.5,0),x:277.5,z:-352.5,dir:1}];
  for(const s of run.ships)scene.add(s.g);
  // Workers' trucks pulling back to the southern warehouse lane while the fighting starts.
  run.trucks=[{g:makeTruck(-138,-96),z:-96,speed:11,delay:2},{g:makeTruck(-141,-210),z:-210,speed:9.5,delay:9},{g:makeTruck(-135,-330),z:-330,speed:12,delay:16}];
  for(const t of run.trucks)scene.add(t.g);
  loadPilot();
  return true;
 }
 function reset(){
  endAceCamera();
  if(!run)return;
  for(const s of run.ships)disposeGroup(s.g);
  for(const t of run.trucks)disposeGroup(t.g);
  run.pilotExhaust?.geometry.dispose();
  run.pilotExhaust?.material.dispose();
  run=null;
 }

 /* ------------------------------------------------------------------ part 1: sabotage fire + evacuation */
 function assignSaboteurs(e){
  // Every deployed production mech picks the nearest living capacitor and shells it with its own weapon profile
  // (an mg-class override so close-range frames still shoot). Enemy projectiles do not damage structures on their
  // own — the shot is visual, and the hit is booked here and applied through the central damage() at arrival time.
  const caps=capUnits(e).filter(u=>!u.dead);if(!caps.length)return;
  for(const u of e.units||[]){
   // Runtime-spawned bosses are excluded by reference/markers: addUnit renames enemy ids to callsigns, so id
   // checks cannot recognise them (the black squad carries the blackHeavy flag from spawn; the ace has transformerAce).
   if(!u.enemy||u.dead||u.dormant||run.saboteurs.has(u.id)||u.transformerAce||u.blackHeavy||run.black.some(b=>b.unit===u))continue;
   let best=null,bd=1e9;for(const c of caps){const d=u.g.position.distanceTo(c.g.position);if(d<bd){bd=d;best=c}}
   if(best)run.saboteurs.set(u.id,{unit:u,cap:best,cool:1+Math.random()*2});
  }
 }
 const SAB_SPEC={index:0,speed:150,damage:15,range:230,color:0xffcf81};
 function tickSabotage(dt,e){
  const EW=root.EnemyWeapons;if(!EW)return;
  for(const [id,s] of run.saboteurs){
   const u=s.unit;if(u.dead||u.dead===undefined){run.saboteurs.delete(id);continue}
   if(s.cap.dead){const caps=capUnits(e).filter(c=>!c.dead);if(!caps.length){run.saboteurs.delete(id);continue}s.cap=caps[0]}
   s.cool-=dt;if(s.cool>0)continue;
   const d=u.g.position.distanceTo(s.cap.g.position);
   if(d>SAB_SPEC.range){s.cool=.5;continue}
   if(u.fx||u.melee){s.cool=.4;continue}
   const ok=EW.fire(u,s.cap,{...SAB_SPEC});
   s.cool=ok?2.4+Math.random()*1.1:.6;
   if(ok)run.pending.push({at:run.t+d/SAB_SPEC.speed,cap:s.cap,dmg:SAB_SPEC.damage,from:u});
  }
  for(let i=run.pending.length-1;i>=0;i--){const p=run.pending[i];
   if(run.t<p.at)continue;run.pending.splice(i,1);
   if(!p.cap.dead)call('damage',p.cap,p.dmg,'torso',p.from&&!p.from.dead?p.from.g.position:null);}
 }
 function tickTrucks(dt){
  let moving=false;
  for(const t of run.trucks){
   if(t.delay>0){t.delay-=dt;continue}
   if(t.g.position.z>440){t.g.visible=false;continue}
   moving=true;t.z+=t.speed*dt;t.g.position.z=t.z;
   t.g.position.y=Math.sin(run.t*7+t.z)*0.04;
   if(t.g.userData.beacon)t.g.userData.beacon.emissiveIntensity=1.4+Math.sin(run.t*9)*1.2;
  }
  if(!moving&&run.trucks.every(t=>!t.g.visible||t.delay<=0)&&!run.evacDone){run.evacDone=true;
   if(run.phase==='part1')radio('整備班','こちら港の作業班。全員、倉庫裏まで下がりました。もう港には人はいません。',5)}
 }

 /* ------------------------------------------------------------------ capacitor glow */
 function tickCaps(dt,e){
  for(const [id,c] of run.caps){
   const u=c.unit,hw=u.groundHardware?.root?.userData;if(!hw)continue;
   const frac=clamp(u.hp/Math.max(1,u.max),0,1);
   if(u.dead&&!c.dead){c.dead=true;run.capLost++;
    if(hw.glowMaterial){hw.glowMaterial.color.setHex(0x1c1e20);hw.glowMaterial.emissive.setHex(0x000000)}
    if(hw.lamp)hw.lamp.material.emissiveIntensity=0;
    radio('ロースト・ナイン',`コンデンサー${id.slice(4)}、沈黙……！`,4.5);
    if(run.capLost===2)radio('作戦司令','残りは1基だ。その1基が停戦の灯りだ。何としても守れ。',5);
    continue}
   if(u.dead)continue;
   const gm=hw.glowMaterial;
   if(gm){const hurt=frac<.55,pulse=.75+.25*Math.sin(run.t*2.4+id.length);
    gm.color.setHex(hurt?0xff7a4d:0x63e8d8);gm.emissive.setHex(hurt?0xd84e16:0x1d8f83);
    gm.emissiveIntensity=(c.flash>0?3.2:pulse)*(0.45+0.55*frac);
    if(hw.lamp)hw.lamp.material.emissiveIntensity=c.flash>0?3:1.2+0.6*pulse}
   if(c.flash>0)c.flash-=dt;
   const prev=c.lastHp??u.hp;if(u.hp<prev-1)c.flash=.5;c.lastHp=u.hp;
   if(frac<.5&&!run.warned.get(id)){run.warned.set(id,run.t);
    radio('ロースト・ナイン',`コンデンサー${id.slice(4)}が狙われています。残量、半分を切りました。`,4.5)}
  }
 }

 /* ------------------------------------------------------------------ act flow */
 function wavesDone(){const w=call('waves');return!!w&&w.total>0&&w.deployed>=w.total&&w.alive<=0}
 function beginBroadcast(){
  run.phase='broadcast';
  radio('ロースト・ナイン','港への工作射撃、止みました。……停戦会議の中継が、全周波数で始まります。',5);
 }
 function onSpeechEnd(){
  if(!run||run.speechDone)return;run.speechDone=true;run.phase='depart';run.departT=0;
  radio('ケアン','あの艦……逃げたのか。護衛艦が、錨を上げていく。',4.5);
 }
 function tickDepart(dt){
  run.departT+=dt;let cleared=true;
  for(const s of run.ships){
   const sp=run.departT>2?Math.min(13,(run.departT-2)*1.4):0; // anchors up first, then a slow build to cruising speed
   s.x+=sp*dt;s.z-=sp*dt*.22;s.g.position.x=s.x;s.g.position.z=s.z;
   s.g.position.y=-4+Math.sin(run.t*.7+s.z)*.25;s.g.rotation.y=lerp(s.g.rotation.y,-.9,dt*.12);
   if(s.x<560)cleared=false;
  }
  if(run.departT>4&&!run.departRadio){run.departRadio=true;
   radio('ケアン','言ったとおりだな。分け前がなきゃ、守らない。……あれが大国の艦だ。',4.5)}
  if(run.departT>9&&!run.captRadio){run.captRadio=true;
   radio('シュライク隊長','国じゃない。人を守る。艦がいなくても、港は守る。',5)}
  if((run.departT>16||cleared)&&!run.black.length&&wavesDone()&&!env().targets.some(u=>u.enemy&&!u.dead&&['mech','tank','drone'].includes(u.type)))spawnBlackSquad();
 }
 // Every preceding enemy has been defeated before the squad can arrive.
 function clearGrunts(){run.noMoreWaves=true}
 let pilotAsset=null,pilotLoad=null;
 function loadPilot(){
  return pilotLoad||=(async()=>{
   const [{GLTFLoader},{clone}]=await Promise.all([import('./vendor/loaders/GLTFLoader.js'),import('./vendor/utils/SkeletonUtils.js')]);
   const {stallLoad}=await import('./asset-stall-load.mjs?v=1');
   const asset=await stallLoad(new GLTFLoader(),'./generated_models/caspian_b14.glb');
   pilotAsset={asset,clone};
  })().catch(error=>{console.warn('Aktau B14 load',error);pilotLoad=null});
 }
 // Keep the torso pitch steady throughout each stride. Entering or leaving a
 // locomotion clip still uses the same mixer cross-fade as the combat actions.
 function pilotGait(model,source,name,walk){
  const T=root.THREE;
  const steady=new Set(['Hips','Spine','Chest','Head']);
  const tracks=source.tracks.map(track=>{
   const copy=track.clone(),path=T.PropertyBinding.parseTrackName(track.name);
   const bone=model.getObjectByName(path.nodeName);
   if(!bone)return copy;
   if(path.propertyName==='quaternion'&&steady.has(bone.name)){
    const pose=bone.quaternion.clone();
    if(bone.name==='Hips'&&!walk)pose.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.08));
    return new T.QuaternionKeyframeTrack(track.name,[0,source.duration],[...pose.toArray(),...pose.toArray()]);
   }
   if(walk&&path.propertyName==='quaternion'){
    const pose=new T.Quaternion();
    for(let i=0;i<copy.values.length;i+=4){
     pose.fromArray(copy.values,i).slerp(bone.quaternion,.48).toArray(copy.values,i);
    }
   }
   if(walk&&bone.name==='Root'&&path.propertyName==='position'){
    for(let i=1;i<copy.values.length;i+=3)copy.values[i]=lerp(bone.position.y,copy.values[i],.35);
   }
   return copy;
  });
  return new T.AnimationClip(name,source.duration,tracks);
 }
 // Add a lower-body load and lead step to the existing claw timing. The world
 // movement is collision-checked separately, before the original contact cues.
 function pilotClawStance(model,clip){
  const T=root.THREE,modelRotation=model.getWorldQuaternion(new T.Quaternion());
  const axis=new T.Vector3(1,0,0).applyQuaternion(modelRotation);
  const lateralAxis=new T.Vector3(0,0,1).applyQuaternion(modelRotation);
  const up=new T.Vector3(0,1,0).applyQuaternion(modelRotation);
  const lead=clip.name==='Claw_Left'?'Left':'Right';
  const frames=Math.ceil(clip.duration*60),times=Array.from({length:frames+1},(_,i)=>clip.duration*i/frames);
  const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
  const tracks=clip.tracks.map(track=>{
   const path=T.PropertyBinding.parseTrackName(track.name);
   const bone=model.getObjectByName(path.nodeName);
   if(!bone)return track;
   const hipPosition=bone.name==='Hips'&&path.propertyName==='position';
   const hipRotation=bone.name==='Hips'&&path.propertyName==='quaternion';
   const leg=path.propertyName==='quaternion'&&bone.name.match(/^(Left|Right)(Thigh|Shin|Foot)$/);
   if(!hipPosition&&!hipRotation&&!leg)return track;
   const sample=track.createInterpolant(),values=[],rotation=new T.Quaternion(),delta=new T.Quaternion();
   const parentInverse=bone.parent.getWorldQuaternion(new T.Quaternion()).invert();
   const hinge=axis.clone().applyQuaternion(parentInverse);
   const spreadAxis=lateralAxis.clone().applyQuaternion(parentInverse);
   const waistAxis=up.clone().applyQuaternion(parentInverse);
   for(const time of times){
    const load=ease(0,.21,time)*(1-ease(.54,clip.duration,time));
    const step=ease(.10,.35,time)*(1-ease(.64,clip.duration,time));
    const turn=(lead==='Right'?1:-1)*(-.14*load+.35*step);
    const value=sample.evaluate(time);
    if(hipPosition){
     values.push(value[0],value[1]-.052*load,value[2]+.035*step);
     continue;
    }
    rotation.fromArray(value);
    if(hipRotation)rotation.premultiply(delta.setFromAxisAngle(waistAxis,turn));
    if(leg){
     const front=leg[1]===lead,part=leg[2];
     const frontBack=(front?.38:-.27)*step;
     const bend=(front?.65:.28)*load;
     const thighPitch=-bend*.6-frontBack;
     const pitch=part==='Thigh'?thighPitch:part==='Shin'?bend:-thighPitch-bend;
     rotation.premultiply(delta.setFromAxisAngle(hinge,pitch));
     const spread=(leg[1]==='Left'?1:-1)*.22*step;
     if(part==='Thigh'){
      rotation.premultiply(delta.setFromAxisAngle(spreadAxis,spread));
      rotation.premultiply(delta.setFromAxisAngle(waistAxis,-turn));
     }
     if(part==='Foot')rotation.premultiply(delta.setFromAxisAngle(spreadAxis,-spread));
    }
    values.push(...rotation.toArray());
   }
   const Track=hipPosition?T.VectorKeyframeTrack:T.QuaternionKeyframeTrack;
   return new Track(track.name,times,values);
  });
  return new T.AnimationClip(clip.name,clip.duration,tracks);
 }
 function makePilotExhaust(T,u,model){
  if(!run.pilotExhaust){
   const geometry=new T.PlaneGeometry(1,1);geometry.translate(0,.5,0);
   const material=new T.MeshBasicMaterial({map:root.Fx?.tex.flame_06,color:0x6acaff,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,side:T.DoubleSide});
   run.pilotExhaust={geometry,material};
  }
  const chest=model.getObjectByName('Chest');
  return [-1,1].map(side=>{
   const socket=new T.Group();
   socket.position.copy(chest.worldToLocal(u.g.localToWorld(new T.Vector3(side*1.35,6.7,2.25))));
   socket.quaternion.copy(chest.getWorldQuaternion(new T.Quaternion()).invert().multiply(u.g.getWorldQuaternion(new T.Quaternion())));
   // Exhaust points rearward and downward from the two backpack outlets.
   socket.rotateX(2.13);socket.visible=false;
   socket.name='B14 exhaust';chest.add(socket);
   for(const rotation of [0,Math.PI/2]){
    const plume=new T.Mesh(run.pilotExhaust.geometry,run.pilotExhaust.material);
    plume.rotation.y=rotation;plume.renderOrder=3;socket.add(plume);
   }
   socket.scale.set(.13,.48,.13);
   return socket;
  });
 }
 const jumpTime={takeoff:.20,boostEnd:.91,landed:1.10,settled:1.39};
 function tickPilotJump(u,dt){
  const b=u.b14,j=b.jump,p=u.g.position,old=p.clone();
  j.age=Math.min(j.age+dt,jumpTime.settled);
  const t=j.age,{takeoff,boostEnd,landed,settled}=jumpTime;
  const air=clamp((t-takeoff)/(landed-takeoff),0,1);
  const smooth=x=>root.THREE.MathUtils.smoothstep(x,0,1);
  const speed=t<takeoff?lerp(9,13,t/takeoff):t<boostEnd?lerp(13,29,smooth((t-takeoff)/.24)):
   t<landed?lerp(29,9,smooth((t-boostEnd)/(landed-boostEnd))):lerp(9,0,smooth((t-landed)/(settled-landed)));
  const floor=RavenFlight.supportAt(p.x,p.z,p.y,worldColliders);
  p.addScaledVector(j.dir,dt*speed);
  p.y=floor+3.6*Math.sin(Math.PI*air);
  resolveWorldCollision(p,4.2,old);
  const bounds=arena();p.x=clamp(p.x,bounds.x[0]+15,bounds.x[1]-15);p.z=clamp(p.z,bounds.z[0]+20,bounds.z[1]-30);
  if(t>=landed){
   p.y=RavenFlight.supportAt(p.x,p.z,p.y,worldColliders);
   if(!j.touched){j.touched=true;root.Blasts?.wetLand?.(p,.85)}
  }
  const thrust=t>=takeoff&&t<boostEnd;
  if(thrust&&!u.blackBoost)call('sfx','boost',p);
  u.blackBoost=thrust;
  u.state=thrust?'JUMP BOOST':t<takeoff?'TAKEOFF':t<landed?'DESCENT':'LANDING';
  const power=thrust?smooth((t-takeoff)/.11)*(1-smooth((t-boostEnd+.16)/.16)):0;
  for(const jet of b.exhaust){
   jet.visible=power>.01;jet.scale.y=.1+.46*power;
  }
  if(t>=settled)b.jump=null;
 }
 function attachPilot(u){
  if(!pilotAsset||u.b14)return;
  const {asset,clone}=pilotAsset,model=clone(asset.scene),T=root.THREE;
  const required=['Boost','Jump','Dash','Hit_Kneel','Hit_Fall','Claw_Right','Claw_Left','Claw_Combo','Palm_MG_Right','Palm_MG_Left'];
  if(required.some(name=>!asset.animations.find(clip=>clip.name===name)))return;
  const sockets=Object.fromEntries(['Right','Left'].flatMap(side=>['PalmMuzzle','ClawUpperTip','ClawLowerTip'].map(suffix=>[side+suffix,model.getObjectByName(side+suffix)])));
  if(Object.values(sockets).some(socket=>!socket))return;
  model.name='Caspian B14';model.rotation.y=Math.PI;
  const hidden=[...u.g.children];u.g.add(model);
  model.updateWorldMatrix(true,true);
  const right=new T.Vector3(1,0,0).applyQuaternion(model.getWorldQuaternion(new T.Quaternion()));
  const knees=['LeftShin','RightShin'].map(name=>model.getObjectByName(name)).filter(Boolean).map(bone=>{
   const bind=bone.quaternion.clone(),inverse=bind.clone().invert();
   const axis=right.clone().applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert()).normalize();
   return {bone,bind,inverse,axis};
  });
  const mixer=new T.AnimationMixer(model),clips=new Map(asset.animations.map(clip=>[clip.name,clip]));
  for(const name of ['Claw_Right','Claw_Left','Claw_Combo'])clips.set(name,pilotClawStance(model,clips.get(name)));
  clips.set('Walk',pilotGait(model,clips.get('Dash'),'Walk',true));
  clips.set('Run',pilotGait(model,clips.get('Dash'),'Run',false));
  u.b14={model,hidden,mixer,clips,sockets,knees,exhaust:makePilotExhaust(T,u,model),jump:null,jumpedCycle:-1,action:null,name:null,groundMotion:null,age:0,delay:1.25,cycle:0,fired:new Set(),mg:0,claw:0};
  const hips=model.getObjectByName('Hips'),legs={};
  for(const [side,phase] of [['Left',0],['Right',.5]]){
   const thigh=model.getObjectByName(side+'Thigh'),shin=model.getObjectByName(side+'Shin'),foot=model.getObjectByName(side+'Foot');
   if(thigh?.parent!==hips||!shin||!foot)break;
   legs[side]={thigh,shin,foot,thighRest:thigh.quaternion.clone(),shinRest:shin.quaternion.clone(),
    ankleContact:true,pole:new T.Vector3(0,0,1),phase};
  }
  if(legs.Left&&legs.Right&&root.QuadrupedGait){
   const chest=model.getObjectByName('Chest'),yawAxis=new T.Vector3(0,1,0),turn=new T.Quaternion();
   const hipRest=hips.quaternion.clone(),chestRest=chest?.quaternion.clone();
   const hipRun=hipRest.clone().premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.08));
   u.b14.gait=root.QuadrupedGait.create(T,{legs,walker:hips,restY:hips.position.y},u.g,{
    duty:.55,hipDrop:-.105,lift:.60,keepReach:true,
    onPhase(phase,dt){
     const b=u.b14,cycle=phase*Math.PI*2;
     // Clock the arm swing and pelvic yaw from the same distance-driven phase.
     // Rotate before solving the legs so the yaw cannot drag a planted foot.
     b.action.time=phase*b.action.getClip().duration;
     b.mixer.update(dt);
     const yaw=Math.sin(cycle)*(b.name==='Run'?.16:.11);
     hips.quaternion.copy(b.name==='Run'?hipRun:hipRest).premultiply(turn.setFromAxisAngle(yawAxis,yaw));
     if(chestRest)chest.quaternion.copy(chestRest).premultiply(turn.setFromAxisAngle(yawAxis,-yaw*.6));
    }
   });
  }
  for(const child of hidden)child.visible=false;
 }
 function pilotPose(u,name,dt,still=false){
  const b=u.b14;if(!b)return;
  for(const child of b.hidden)child.visible=false;
  const gait=name==='Walk'||name==='Run';
  if(name!==b.name||(name==='Boost'||name==='Dash')&&!still&&b.age>=b.action.getClip().duration){
   // 2026-11-28 user (no twitching anywhere): cross-fade every change over 0.15 s. A hard stop/start
   // snapped up to 79 deg in one frame (kneel on landing, attack to idle, attack to fall).
   const prev=b.action,next=name?b.mixer.clipAction(b.clips.get(name)):null;
   b.name=name;b.age=0;b.fired.clear();
   if(next&&next===prev)next.reset().play();
   else{prev?.fadeOut(.15);if(next){next.reset().setLoop(gait?root.THREE.LoopRepeat:root.THREE.LoopOnce,gait?Infinity:1);next.clampWhenFinished=!gait;next.paused=gait&&!!b.gait;next.fadeIn(.15).play()}}
   b.action=next;
  }
  b.age+=dt;
  if(gait&&b.gait)b.gait.update(dt,b.age,name==='Run'?5.2:3.8);
  // still: hold the first, upright frame of the clip (2026-12-19 user: the Boost loop's crouch read as a synchronised bow on the rise to the breakwater)
  else{if(b.action)b.action.timeScale=still?0:1;b.mixer.update(dt);b.gait?.reset()}
  const evade=root.QuickBoost.groundPose(u.dead?null:u.sideStep),dir=u.sideStep?.direction,yaw=u.g.rotation.y;
  if(evade)for(const {bone,bind,inverse,axis} of b.knees){
   const bend=inverse.clone().multiply(bone.quaternion);
   const along=bend.x*axis.x+bend.y*axis.y+bend.z*axis.z;
   bone.quaternion.setFromAxisAngle(axis,2*Math.atan2(along,bend.w)).premultiply(bind);
  }
  const lean=evade?.lean??0;
  const lateral=lean*(dir?dir.x*Math.cos(yaw)-dir.z*Math.sin(yaw):0);
  const depth=lean*(dir?dir.x*Math.sin(yaw)+dir.z*Math.cos(yaw):0);
  b.model.rotation.set(-depth*.18,Math.PI,lateral*.28,'YXZ');
  b.model.position.y=(evade?.lift??0)-(evade?.sink??0)*.22;
  u.g.updateMatrixWorld(true);
 }
 function pilotPoint(b,name){return b.sockets[name].getWorldPosition(new root.THREE.Vector3())}
 function tickPilot(u,v,dt){
  const b=u.b14;
  if(u.dead){b.jump=null;for(const jet of b.exhaust)jet.visible=false;pilotPose(u,'Hit_Fall',dt);return}
  if(b.jump){
   const t=b.jump.age;
   pilotPose(u,t<jumpTime.takeoff?'Jump':t<jumpTime.landed?'Boost':'Hit_Kneel',dt);
   return;
  }
  if(u.sideStep){pilotPose(u,root.QuickBoost.speed(u.sideStep)>0?'Boost':'Hit_Kneel',dt);return}
  if(!v||v.dead){pilotPose(u,null,dt);return}
  const T=root.THREE,dist=u.g.position.distanceTo(v.g.position);
  b.delay=Math.max(0,b.delay-dt);
  const attacks=['Claw_Right','Claw_Left','Claw_Combo'];
  if(b.action&&/^(Claw|Palm_MG)/.test(b.name)&&b.age<b.action.getClip().duration){
   pilotPose(u,b.name,dt);
   const cue=b.name.startsWith('Palm_MG_')?[[13/30,b.name.endsWith('Right')?'Right':'Left'],[18/30,b.name.endsWith('Right')?'Right':'Left'],[23/30,b.name.endsWith('Right')?'Right':'Left']]:
    b.name==='Claw_Combo'?[[12/30,'Right'],[19/30,'Left'],[33/30,'Right'],[33/30,'Left']]:[[b.name==='Claw_Right'?15/30:14/30,b.name.endsWith('Right')?'Right':'Left']];
   const victim=call('pilotCenter',v);
   cue.forEach(([at,side],i)=>{
    if(b.age<at||b.fired.has(i))return;b.fired.add(i);
    if(u.parts?.[side.toLowerCase()]?.hp<=0)return;
    if(b.name.startsWith('Palm_MG_')){
     if(call('pilotFire',u,v,pilotPoint(b,side+'PalmMuzzle')))b.mg++;
    }else if(victim){
     const a=pilotPoint(b,side+'ClawUpperTip'),tip=pilotPoint(b,side+'ClawLowerTip');
     const closest=new T.Line3(a,tip).closestPointToPoint(victim,true,new T.Vector3());
     if(closest.distanceTo(victim)<4.2&&call('pilotClaw',u,v,closest))b.claw++;
    }
   });
   return;
  }
  if(b.delay===0&&dist<85){
   let name=dist<13?attacks[b.cycle++%attacks.length]:'Palm_MG_'+(b.cycle++%2?'Left':'Right');
   const side=name.endsWith('Left')?'left':'right';if(u.parts?.[side]?.hp<=0)name=name.replace(/_(Left|Right)$/,side==='left'?'_Right':'_Left');
   pilotPose(u,name,dt);b.delay=b.action.getClip().duration+.95;return;
  }
  pilotPose(u,u.blackBoost?'Boost':u.b14.groundMotion,dt);
 }
 function spawnBlackSquad(){
  clearGrunts(); // close further waves only; preceding enemies must already be defeated
  const e=env(),add=hooks.addUnit;if(!add)return;
  const spots=[[117,-200],[117,-277],[117,-360]]; // on the breakwater (authored x=78, z=-133/-185/-240)
  run.black=[];
  loadPilot();
  for(let i=0;i<3;i++){
   const u=add(spots[i][0]+26,spots[i][1],true,BLACK_IDS[i]);if(!u)continue;
   u.max=BLACK_HP;u.hp=BLACK_HP;u.role='support';u.ai='assault';u.dormant=true;u.alert=false;
   // B14-only squad (2026-12-18, old black heavy rig archived): the flags the old rig's attach used to
   // stamp are set here instead, so the AI / evasion / weight checks keyed on blackHeavy keep working.
   u.blackHeavy=true;u.collisionRadius=3.4;u.dualWield=false;u.g.userData.targetCenter=new root.THREE.Vector3(0,6.4,0);
   // Its melee is a beam saber (2026-11-12 user): the stock assault loadout carries a heat dagger
   // instead, and weaponLost() refused every saber swing until the saber was in the loadout.
   if(u.loadout&&!u.loadout.includes(5))u.loadout.push(5);
   const V3=root.THREE.Vector3; // standbyAI clones patrol points: they must be vectors, not plain {x,z}
   u.patrol=[new V3(spots[i][0],0,spots[i][1]),new V3(40,0,spots[i][1]),new V3(-40,0,spots[i][1]+30)];u.waypoint=0;
   u.g.position.set(spots[i][0]+26,-3,spots[i][1]);
   run.black.push({unit:u,from:{x:spots[i][0]+26,z:spots[i][1]},to:{x:spots[i][0],z:spots[i][1]},land:0,attached:false,idx:i,mode:'hover',modeT:0});
  }
  run.phase='black-landing';run.blackT=0;
  if(startBlackCinema())return;
  radio('ロースト・ナイン','防波堤に熱源、三つ！　重量級が海から上がってきます！',4.5);
  call('sfx','alarm');
 }
 /* Real-time entrance (approved v3 storyboard, docs/design/2026-11-14-black-squad-entrance-script.md section 6;
    capture script tools/handoff/black_entrance_v3_shot.py): 33 s, 6 cuts on the game clock, subtitles from
    StageStory 'aktauBlack' pinned to the cuts. 1 the sea boils red behind the breakwater, 2 the climb seen from
    below, 3 the dripping line-up, 4 KITE-3 looks at the crane and the leader answers, 5 our side, 6 the heavy
    advance onto a low camera and a push into the leader's monoeye. The squad closes on the middle spot for the
    shots and starts the fight from there. */
 function startBlackCinema(){
  const SS=root.StageStory,T=root.THREE,leader=run.black[0]?.unit;if(!SS||!T||!leader)return false;
  if(!pilotAsset)return false; // B14-only: the entrance waits for the B14 model itself (loadPilot from startRun)
  const BW=5.6,H=10.8,RISE0=5,RISE=5,ADV=28.5,spots=[[123,-277],[123,-296],[123,-258]],delay=[0,.5,.9];
  run.black.forEach((b,i)=>{b.to={x:spots[i][0],z:spots[i][1]};b.from={x:spots[i][0]+26,z:spots[i][1]};b.dust=0});
  const cv=root.document.createElement('canvas');cv.width=cv.height=64;const cx=cv.getContext('2d'),gr=cx.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(255,60,40,1)');gr.addColorStop(.35,'rgba(255,30,20,.55)');gr.addColorStop(1,'rgba(255,0,0,0)');cx.fillStyle=gr;cx.fillRect(0,0,64,64);
  const tex=new T.CanvasTexture(cv),scene=hooks.scene,glows=run.black.map(b=>{const g=new T.Sprite(new T.SpriteMaterial({map:tex,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:0}));g.scale.set(5,5,1);g.position.set(b.from.x,.35,b.to.z);scene?.add(g);return g});
  // The receiving side stands on the quay facing the breakwater (v3 shot 5) and starts the fight from there.
  const ev=env(),squad=[ev.player,...(ev.allies||[])].filter(u=>u?.g&&!u.dead);
  squad.forEach((u,i)=>{const z=-277+(i-1)*14,y=root.mapLayout?.terrain?.height?.(62,z)??0;u.g.position.set(62,y,z);u.g.rotation.y=Math.PI/2;u.vel?.set?.(0,0,0)});
  const sm=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},V=(x,y,z)=>new T.Vector3(x,y,z);
  let t=0,acc=0,sp=0,sq=0;
  const pose=(r,dt)=>{t=r.t;acc+=dt;const step=acc>=1/30;if(step)acc=0;const B=root.Blasts;
   run.black.forEach((b,idx)=>{const u=b.unit,tx=b.to.x,tz=b.to.z,k=clamp((t-RISE0-delay[idx])/RISE,0,1),landed=k>=1;
    let x=lerp(tx+26,tx,sm(k)),y;
    if(t<RISE0+delay[idx]){y=-14;x=tx+26}else{const arc=Math.sin(k*Math.PI)*4.5;y=k<1?lerp(-14,BW,1-(1-k)*(1-k))+arc*(k>.55?1:k/.55):BW}
    if(t>=ADV)x=tx-(t-ADV)*2.8;
    u.g.position.set(x,y,tz);u.g.rotation.y=Math.PI/2;
    const lt=t-RISE0-delay[idx]-RISE;
    attachPilot(u);pilotPose(u,!landed?'Boost':t>=ADV?'Dash':null,dt,!landed); // rising: Boost held upright, no crouch loop
    const head=u.b14?.model.getObjectByName('Head');if(head){let yaw=0;
     if(idx===2)yaw=.62*sm((t-18)/1.4)*(1-sm((t-26.5)/1.2));
     if(idx===0)yaw=.34*sm((t-20.8)/1)*(1-sm((t-26.5)/1.2));
     if(yaw){head.rotateY(yaw-(b.headYaw||0));u.g.updateMatrixWorld(true)}
     else if(u.b14&&b.headYaw)head.rotateY(-b.headYaw);
     b.headYaw=yaw;}
    if(B&&step){sp++;
     if(t<RISE0+delay[idx]){const g=sm((t-.6-idx*.5)/3.8);if(g>0&&sp%Math.max(3,Math.round(14-10*g))===0)B.splash?.(V(tx+26+(Math.random()-.5)*3,0,tz+(Math.random()-.5)*3),.35+.6*g)}
     else if(!landed&&y<1.5&&sp%6===0)B.splash?.(V(x,0,tz),.9);else if(!landed&&y>0&&sp%3===0)B.drip?.(V(x,y+6,tz),1);
     if(landed&&t<ADV&&sp%9===idx*3)B.drip?.(V(x,BW+5.5,tz),.6);
     if(landed&&b.dust<3&&lt>=b.dust*.05&&t<ADV){B.wetLand?.(V(tx,BW,tz),1);b.dust++}
     if(t>=ADV&&sp%11===idx*3)B.wetLand?.(V(x,BW,tz),.35)}
    glows[idx].material.opacity=t<RISE0+delay[idx]?.85*sm((t-1.2-idx*.6)/2.2):0});
   // heavy footfalls on the advance: the picture shakes with each step
   if(t>=ADV&&Math.floor((t-ADV)/.62)!==sq){sq=Math.floor((t-ADV)/.62);call('sfx','land')}
  };
  const camera=()=>{const L=leader.g.position,p=env().player?.g?.position;let eye,look,fov=40,k;
   if(t<5){k=t/5;eye=[lerp(111,113,k),BW+3,-277];look=[149,0,-277];fov=44}
   else if(t<11.5){k=sm((t-5)/6.5);eye=[lerp(80,86,k),2,-277];look=[123,BW+5.5,-277];fov=42}
   else if(t<17.5){k=(t-11.5)/6;eye=[lerp(86,88.5,k),BW+5,-277];look=[123,BW+5.5,-277];fov=48}
   else if(t<24){eye=[102,BW+4,-262];look=[123,BW+6.5,-268];fov=46}
   else if(t<28.5){k=(t-24)/4.5;eye=[lerp(108,92,k),BW+7,-283];look=[62,6,-277];fov=36}
   else{k=sm((t-31.5)/1.5);const lo=[101,BW+1.2,-277],hi=[L.x-8.5,BW+H*.86,L.z+1];eye=lo.map((v,i)=>lerp(v,hi[i],k));look=[L.x,lerp(BW+6,BW+H*.86,k),L.z];fov=lerp(42,36,k)}
   return {eye,look,fov}};
  const done=()=>{for(const g of glows){scene?.remove(g);g.material.dispose()}tex.dispose();
   for(const b of run.black){b.unit.g.position.set(b.unit.g.position.x,BW,b.to.z);b.unit.dormant=false;b.unit.alert=true}
   run.blackScene=true;run.phase='part2';run.extraT=6};
  if(!SS.play('aktauBlack',{unit:leader,pose,camera,onEnd:done})){for(const g of glows)scene?.remove(g);return false}
  run.phase='black-cinema';run.blackScene=true;call('sfx','alarm');return true;
 }
 function tickBlackLanding(dt){
  run.blackT+=dt;const T=3.4,k=clamp(run.blackT/T,0,1);
  for(let idx=0;idx<run.black.length;idx++){
   const b=run.black[idx],u=b.unit;
   const x=lerp(b.from.x,b.to.x,k),z=b.from.z,y=lerp(-3,5.6,Math.sin(k*Math.PI*.5));
   u.g.position.set(x,y,z);u.g.rotation.y=-Math.PI/2;
   // Sea water, not sand or rocket exhaust (2026-11-14 user): a splash where the hull breaks the surface, water running off
   // the body once it is out, and a wet mist ring when it sets down on the breakwater.
   const B=root.Blasts;if(B?.splash){const p=u.g.position;if(p.y<1.5&&run.blackT%0.25<dt)B.splash({x:p.x,y:0,z:p.z},.8);else if(p.y>0&&k<1&&run.blackT%0.12<dt)B.drip({x:p.x,y:p.y+6,z:p.z},1);
    if(k>=1&&!b.wetLanded){b.wetLanded=true;B.wetLand({x:p.x,y:p.y,z:p.z},.9)}}
   attachPilot(u);pilotPose(u,k>=1?null:'Boost',dt);
  }
  if(k>=1&&!run.blackScene){
   run.blackScene=true;
   const leader=run.black[0]?.unit;
   const go=()=>{for(const b of run.black){b.unit.dormant=false;b.unit.alert=true}run.phase='part2';run.extraT=6};
   if(leader&&root.StageStory?.play('aktauBlack',{unit:leader,onEnd:go}))return;
   go();
  }
 }
 // Squad movement is authored once per frame; generic assault AI must not move the same bodies again.
 function tickBlackFormation(dt,e){
  const alive=run.black.filter(b=>!b.unit.dead),p=e.player;if(!alive.length||!p)return;
  run.formationClock=(run.formationClock||0)+dt;
  const cycle=run.formationClock%14,jet=cycle>=6,cycleIndex=Math.floor(run.formationClock/14);
  if(!jet||!run.attackAxis){const c=alive.reduce((a,b)=>({x:a.x+b.unit.g.position.x/alive.length,z:a.z+b.unit.g.position.z/alive.length}),{x:0,z:0});
   const dx=p.g.position.x-c.x,dz=p.g.position.z-c.z,n=Math.hypot(dx,dz)||1;
   run.attackAxis={x:dx/n,z:dz/n};run.attackOrigin=c}
  const f=run.attackAxis,side={x:-f.z,z:f.x};run.formation=jet?'jet-stream':'arrow';
  for(let i=0;i<alive.length;i++){const u=alive[i].unit;u.blackFormationMotion=true;
   if(u.b14?.jump){tickPilotJump(u,dt);continue}
   // A black unit that is itself meleeing holds position: the melee system owns its
   // gap (lunge/press) and facing, so the formation must not drag it away from its
   // victim mid-swing (2026-11-21: formation pulled RUSHER-1 10-14 m away in 0.5 s,
   // both strikes of the two-cut combo missed at 7-19 m).
   if(typeof meleeStunned==='function'&&(u.melee||meleeStunned(u)||staggered(u)||meleeLinkOwner(u))){u.sideStep=null;continue}
   if(!u.b14&&u.sideStep)continue;
   if(u.b14){
    const b=u.b14;
    if(b.name==='Run'&&jet&&cycle-6-i*.55>=0&&b.jumpedCycle!==cycleIndex&&!u.sideStep){
     const dir=p.g.position.clone().sub(u.g.position);dir.y=0;
     if(dir.lengthSq()>42*42){
      b.jumpedCycle=cycleIndex;b.jump={age:0,dir:dir.normalize(),touched:false};
      tickPilotJump(u,dt);continue;
     }
    }
    b.groundMotion=null;u.blackBoost=false;
    const pilot=u.b14,attacking=/^(Claw|Palm_MG)/.test(pilot.name)&&pilot.age<pilot.action.getClip().duration;
    if(!attacking&&root.updateAISideStep?.(u,dt)){u.blackBoost=false;continue}
   }
   const old=u.g.position.clone();let x,z,speed;
   if(jet){const elapsed=cycle-6-i*.55,travel=Math.max(0,elapsed)*42-26-i*14;
    x=run.attackOrigin.x+f.x*travel;z=run.attackOrigin.z+f.z*travel;speed=elapsed>0?42:18;
   }else{const wing=i===0?0:i%2?1:-1,back=i===0?38:56;
    x=p.g.position.x-f.x*back+side.x*wing*22;z=p.g.position.z-f.z*back+side.z*wing*22;speed=19}
   if(u.b14){
    u.blackGrounded=false;u.blackHoverK=0;
    const attacking=u.b14.action&&/^Claw|^Palm_MG/.test(u.b14.name)&&u.b14.age<u.b14.action.getClip().duration;
    const floorGap=Math.hypot(old.x-p.g.position.x,old.z-p.g.position.z);
    const claw=attacking&&u.b14.name.startsWith('Claw');
    const advance=claw&&u.b14.age>=.12&&u.b14.age<.4;
    const moving=!attacking&&floorGap>10;
    u.b14.groundMotion=moving?(floorGap>28?'Run':'Walk'):null;
    const stopGap=advance?7.5:10;
    const travel=Math.max(0,floorGap-stopGap);
    const fraction=(moving||advance)&&floorGap>0?travel/floorGap:0;
    x=lerp(old.x,p.g.position.x,fraction);z=lerp(old.z,p.g.position.z,fraction);
    speed=advance?12:u.b14.groundMotion==='Run'?9:4.2;
   }
   const dx=x-old.x,dz=z-old.z,n=Math.hypot(dx,dz),k=n>0?Math.min(1,speed*dt/n):0;
   // While a unit is landed to fire its beam cannon (blackGrounded) it holds position (2026-11-10 rule).
   if(!u.blackGrounded){u.g.position.x+=dx*k;u.g.position.z+=dz*k;
   if(typeof resolveWorldCollision==='function')resolveWorldCollision(u.g.position,4.2,old);
   const bounds=typeof arena==='function'?arena():null;if(bounds){u.g.position.x=clamp(u.g.position.x,bounds.x[0]+15,bounds.x[1]-15);u.g.position.z=clamp(u.g.position.z,bounds.z[0]+20,bounds.z[1]-30)}}
   const floor=typeof RavenFlight!=='undefined'?RavenFlight.supportAt(u.g.position.x,u.g.position.z,u.g.position.y,worldColliders):0;
   // Height is owned by the vernier cycle (tickBlackCycle): hover at +0.45 m, floor only when landed.
   u.g.position.y=lerp(u.g.position.y,floor+.45*(u.blackHoverK??1),Math.min(1,dt*8));
   u.g.rotation.y=Math.atan2(-(p.g.position.x-u.g.position.x),-(p.g.position.z-u.g.position.z));
   u.blackBoost=!u.b14&&jet&&cycle-6-i*.55>0&&n>3;u.state=u.blackBoost?'JET STREAM':'ARROW';
  }
 }
 // The black heavy's combat cycle (2026-11-12 user): it travels on its verniers most of the time
 // and touches down only to fire its shoulder beam cannon. This driver owns the cycle state;
 // index.html's robotMobility (and tickBlackFormation in part2) read blackHoverK for the height,
 // enemyFire reads blackGrounded for the cannon gate, and the rig reads the airborne context
 // for the jets and tucked legs.
 function tickBlackCycle(b,dt){
  const u=b.unit;
  if(u.dormant||!u.alert){b.mode='hover';b.modeT=0;b.fired=false;u.blackGrounded=false;u.blackHoverK=1;return null}
  b.modeT=(b.modeT||0)+dt;
  const p=env().player,dist=p&&!p.dead?u.g.position.distanceTo(p.g.position):Infinity;
  if(b.mode==='hover'){
   u.blackHoverK=1;
   // Come down only when the cannon is about ready and a target is within reach.
   if(b.modeT>3.4+(b.idx||0)*.9&&(u.cd??.45)<=.45&&dist<235){b.mode='descend';b.modeT=0}
  }else if(b.mode==='descend'){
   u.blackHoverK=Math.max(0,1-b.modeT/.7);
   if(b.modeT>=.7){b.mode='grounded';b.modeT=0;b.fired=false}
  }else if(b.mode==='grounded'){
   u.blackHoverK=0;u.blackGrounded=true;
   if((u.g.userData.fireRecoil||0)>.3)b.fired=true;
   if((b.fired&&b.modeT>.9)||b.modeT>4){b.mode='rise';b.modeT=0}
  }else{ // rise
   u.blackHoverK=Math.min(1,b.modeT/.7);
   if(b.modeT>=.7){b.mode='hover';b.modeT=0}
  }
  if(b.mode!=='grounded')u.blackGrounded=false;
  return b.mode;

 }
 function tickPart2(dt,e){
  tickBlackFormation(dt,e);
  for(const b of run.black){
   const u=b.unit;
   if(!u.dead)attachPilot(u);
   if(u.b14){
    if(u.dead&&u.b14.name!=='Hit_Fall')run.lastBlack=u;
    tickPilot(u,e.player,dt);
   }
  }
  // The black squad fights alone. An earlier draft trickled extra production mechs in during this
  // act; the user asked for the stage to run in strict order — small fry, then the squad, then the
  // ace as the boss — with nothing mixed in (2026-11-11), so nothing spawns here.
  // Show the last B14 falling from its actual combat position before introducing the ace.
  if(run.black.length&&run.black.every(b=>b.unit.dead)){
   run.phase='black-down';run.downT=0;playSquadDefeat();
  }
 }
 function playSquadDefeat(){
  const battle=run,unit=battle.black.find(b=>b.unit===battle.lastBlack)?.unit??battle.black[0]?.unit;
  if(!unit?.b14)return;
  const {position}=unit.g,positionAtDefeat=position.clone();
  const focus=positionAtDefeat.clone().add(new root.THREE.Vector3(0,4,0));
  const angle=unit.g.rotation.y;
  let elapsed=0,blasted=false;
  const pose=(story,dt)=>{
   elapsed=story.t;
   unit.g.visible=elapsed<3.45;
   if(elapsed>=2.6&&!blasted){blasted=true;root.Blasts?.explode?.(focus,1.45);call('sfx','blastHeavy',focus)}
   pilotPose(unit,'Hit_Fall',dt);
  };
  const camera=()=>{
   const distance=lerp(26,20,clamp(elapsed/4,0,1)),yaw=angle+.55;
   return {eye:[focus.x+Math.sin(yaw)*distance,focus.y+4,focus.z+Math.cos(yaw)*distance],look:focus.toArray(),fov:42};
  };
  const done=()=>{unit.g.visible=false;if(run===battle)run.downT=1.2};
  if(root.StageStory?.play('aktauB14Defeat',{unit,pose,camera,onEnd:done})){
   unit.g.visible=true;
   if(unit.b14.action){unit.b14.action.stop();unit.b14.action=null;}
   unit.b14.name=null;
  }
 }
 function tickBlackDown(dt){run.downT+=dt;if(run.downT>1.2&&!root.StageStory?.active())beginAceApproach()}
 // 2026-12-18 (user): the generated entrance MP4 is retired; the arrival is played by the real
 // machine with an event camera cut to the movie's beats — sea-skimming streak-in, transform over
 // the quay, landing with spray/sparks, axe ignition — then the conversation scene opens.
 // applyAceCamera() runs late in renderGame (game-main.js) so the follow camera cannot overwrite it.
 let aceSkipButton=null;
 function aceCameraUi(on){
  const bars=root.document?.getElementById('cineBars');if(bars)bars.classList.toggle('on',!!on);
  if(on&&!aceSkipButton&&root.document){
   aceSkipButton=root.document.createElement('button');aceSkipButton.type='button';aceSkipButton.textContent='スキップ';
   aceSkipButton.setAttribute('aria-label','登場シーンをスキップ');
   aceSkipButton.style.cssText='position:fixed;right:18px;bottom:16px;z-index:310;padding:9px 18px;background:#101d20cc;color:#d7e3dc;border:1px solid #76958888;font:12px Arial;letter-spacing:2px;cursor:pointer';
   aceSkipButton.onclick=()=>{if(run&&run.phase==='ace-approach')run.aceSkip=true};
   root.document.body.appendChild(aceSkipButton);
  }
  if(aceSkipButton)aceSkipButton.style.display=on?'block':'none';
 }
 function endAceCamera(){aceCameraUi(false);if(run)run.aceCam=null}
 function beginAceApproach(){
  run.phase='ace-approach';run.aceT=0;run.aceSkip=false;run.aceCam={events:new Set(),splashT:0};
  radio('ロースト・ナイン','海上高空に高速の熱源！　こちらへ向かいます！',4.5);call('sfx','alarm');
  aceCameraUi(true);
 }
 function front0(r){const dx=r.aceTo.x-r.aceFrom.x,dz=r.aceTo.z-r.aceFrom.z;return dx/(Math.hypot(dx,dz)||1)}
 function applyAceCamera(camera){
  if(!run||run.phase!=='ace-approach'||!run.ace||!camera)return false;
  const T=root.THREE,u=run.ace,p=u.g.position;
  const fx=run.aceTo.x-run.aceFrom.x,fz=run.aceTo.z-run.aceFrom.z,fl=Math.hypot(fx,fz)||1;
  const front={x:fx/fl,z:fz/fl},side={x:-front.z,z:front.x};
  const transforming=run.aceScene==='transform',t=run.aceT;
  let eye,look,fov=46;
  if(transforming){
   const k=clamp(run.aceSceneT/2.6,0,1),ang=.7+k*.9,r=44-10*k;
   eye=new T.Vector3(p.x+Math.sin(ang)*r*side.x+Math.cos(ang)*r*front.x,9-2*k,p.z+Math.sin(ang)*r*side.z+Math.cos(ang)*r*front.z);
   look=new T.Vector3(p.x,p.y+6,p.z);fov=44;
  }else if(t<2.4){ // low over the sea, side tracking: the streak-in with spray below
   eye=new T.Vector3(p.x+side.x*44-front.x*18,Math.max(5,p.y*.8),p.z+side.z*44-front.z*18);
   look=new T.Vector3(p.x+front.x*14,p.y+2,p.z+front.z*14);fov=50;
  }else{ // front quarter, closing in as it crosses the breakwater
   eye=new T.Vector3(p.x+front.x*42+side.x*24,Math.max(7,p.y*.65+5),p.z+front.z*42+side.z*24);
   look=new T.Vector3(p.x,p.y+4,p.z);fov=46;
  }
  camera.position.copy(eye);camera.lookAt(look);
  if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix()}
  camera.updateMatrixWorld(true);
  return true;
 }
 function tickAceApproach(dt,e){
  run.aceT+=dt;
  const TA=root.TransformerAce;
  if(!run.ace){
   if(!TA||TA.status()!=='ready'){if(TA&&(run.aceRetryAt??0)<=run.t){run.aceRetryAt=run.t+5;TA.load()}run.aceT=0;return}
   // autoRange stays off (0): the runtime owns every form change. The generic mobility grounds the unit, so a
   // distance-policy transformation mid-fight would park the flight form on the apron; the flight form belongs
   // to this runtime's steered phases — the approach here and the withdrawal in tickAce — and the fight is on foot.
   const u=TA.spawn(230,-300,{id:'TRANSFORMER-ACE',hp:ACE_HP,form:'ma',altitude:130,weapon:'rifle',autoRange:0,slow:3.4});
   if(!u){return}
   run.ace=u;u.dormant=true;u.role='guard';u.ai='assault';
   run.aceFrom={x:230,z:-300};
   const p=e.player;run.aceTo={x:(p?p.g.position.x:0)+70,z:(p?p.g.position.z:-40)-30};
   return;
  }
  const u=run.ace,flightSpeed=root.TransformerMobility.flightSpeed,approachTime=Math.max(6.8,Math.hypot(run.aceTo.x-run.aceFrom.x,run.aceTo.z-run.aceFrom.z)/flightSpeed),k=run.aceSkip?1:clamp(run.aceT/approachTime,0,1);
  u.g.position.x=lerp(run.aceFrom.x,run.aceTo.x,k);
  u.g.position.z=lerp(run.aceFrom.z,run.aceTo.z,k);
  if(!run.aceScene)u.g.position.y=18+112*(1-k)*(1-k); // 130 m down to a sea-skimming 18 m at the quay
  if(!run.aceScene&&run.aceCam){run.aceCam.splashT-=dt;const B=root.Blasts;if(B?.splash&&u.g.position.x>105&&u.g.position.y<52&&run.aceCam.splashT<=0){run.aceCam.splashT=.14;B.splash({x:u.g.position.x-front0(run)*8,y:0,z:u.g.position.z},.85)}}
  u.g.rotation.y=Math.atan2(run.aceTo.x-run.aceFrom.x,-(run.aceTo.z-run.aceFrom.z))+Math.PI;
  if(k>=1&&!run.aceScene){
   // Transform and landing BEFORE the arrival scene, not during it: while a StageStory scene plays, animate()
   // holds the main battle update, so TransformerAce.tick is starved — a transform started together with the
   // scene stayed frozen at its first frame for the whole conversation (frame-checked 2026-11-10: form 'to-ms',
   // glow 0, for the full ~21 s scene, and the flight form at 26 m altitude left the scene camera's frame
   // entirely for its own dialogue line). The player camera watches the approach anyway, so the descent and the
   // form change play out in the open; the scene then opens on the grounded humanoid its camera is framed for.
   run.aceScene='transform';run.aceSceneT=0;
   root.TransformerAce?.startTransform(u);
   return;
  }
  if(k>=1&&run.aceScene==='transform'){
   run.aceSceneT+=dt;
   const p=run.aceSkip?1:clamp(run.aceSceneT/2.6,0,1); // descend the last 18 m while the form changes (slowed 3.4x so it can be read)
   u.g.position.y=lerp(18,0,p*p);
   if(p>=1&&run.aceCam&&!run.aceCam.events.has('land')){run.aceCam.events.add('land');const B=root.Blasts;B?.wetLand?.({x:u.g.position.x,y:0,z:u.g.position.z},1.15);call('burst',u.g.position.clone().setY(2),22,.9);call('shake',.38);call('sfx','thud',u.g.position);call('sfx','saberOn',u.g.position)}
   const form=u.transformerAce?.form;
   if((form==='ms'&&p>=1)||run.aceSceneT>5.5){ // the time cap is a failsafe: never hold the scene forever
    run.aceScene=true;endAceCamera();
    const go=()=>{u.dormant=false;u.alert=true;
     // The fight has to start here, in the port: the ace was spawned over the sea, so its addUnit anchor and
     // patrol still point offshore, and while the base alarm is unraised the generic standby AI walks assault
     // units along their patrol instead of fighting — the ace strolled back out to sea at patrol speed, never
     // fired a shot, and the stage only ended when a chasing player ground it down to the withdrawal line
     // (2026-11-10 user report, probe-verified). Re-anchor and re-patrol it on the landing spot and raise the
     // engagement state the LandBoss wake uses, so the assault AI and enemy fire take over.
     const p=u.g.position,V3=root.THREE.Vector3;
     if(u.anchor)u.anchor.set(p.x,0,p.z);
     u.patrol=[new V3(p.x,0,p.z),new V3(p.x+26,0,p.z+18),new V3(p.x-26,0,p.z-16)];u.waypoint=0;
     call('engage');
     // The fight is on: the ace may now use its binder beam and axe combo (2026-11-10 user).
     root.TransformerAce?.armBinderBeam?.(u);
     run.phase='part3';run.acePhase='fight'};
    if(root.StageStory?.play('aktauAce',{unit:u,onEnd:go}))return;
    go();
   }
  }
 }
 function tickAce(dt,e){
  const u=run.ace;if(!u)return;
  const form=u.transformerAce?.form||'ma';
  if(run.phase==='part3'){
   // Human-form combat owns its height through the shared player flight solver.
   // The stage owns form changes and withdrawal only; never pull an airborne fighter to y=0.
   // Combat form changes are owned by TransformerAce, including its flight pass.
   if(u.hp<=u.max*ACE_RETREAT&&!u.dead){
    // Same starvation as the arrival: transform to the flight form FIRST (TransformerAce.tick still runs —
    // no scene is playing yet), open the farewell scene only once the flight form is on. Starting the scene
    // together with the transform left the humanoid sliding away mid-line and vanishing at aceT>5 while its
    // own farewell lines were still playing (frame-checked 2026-11-10).
    run.phase='ace-retreat-transform';run.aceT=0;u.dormant=true;u.alert=false;
    root.TransformerAce?.retreat(u);
   }
   return;
  }
  if(run.phase==='ace-retreat-transform'){
   run.aceT+=dt;
   const form=u.transformerAce?.form;
   if(form==='ma'||run.aceT>3.5){ // time cap is a failsafe, as on the arrival
    run.phase='ace-retreat';run.aceT=0;
    if(!root.StageStory?.play('aktauAceOut',{unit:u}))radio('UNKNOWN / 可変機','……なかなかやる。だが覚えておけ。平和は、分け前が決める。',5);
    radio('ロースト・ナイン','エース機、離脱していきます。追跡は不要です。',4.5);
   }
   return;
  }
  if(run.phase==='ace-retreat'){
   if(root.StageStory?.active())return; // the farewell scene frames this unit: hold position until it ends
   run.aceT+=dt;
   const flightSpeed=root.TransformerMobility.flightSpeed,norm=Math.hypot(46,10);u.g.position.x+=46/norm*flightSpeed*dt;u.g.position.z-=10/norm*flightSpeed*dt;u.g.position.y=lerp(u.g.position.y,60,clamp(dt*.8,0,1));
   if(run.aceT>5){u.g.visible=false;run.acePhase='gone';run.clearReady=true;run.phase='cleared'}
  }
 }

 /* ------------------------------------------------------------------ tick / state */
 function tick(dt){
  const e=env();if(!eligible(e)){if(run)reset();return}
  if(e.paused||e.over)return;
  if(!run){if(!startRun(e))return}
  run.t+=dt;
  if(!run.noMoreWaves)assignSaboteurs(e);tickSabotage(dt,e);tickTrucks(dt);tickCaps(dt,e);
  for(const b of run.black)if(!b.unit.dead&&!b.unit.b14&&run.phase!=='black-landing'&&run.phase!=='black-cinema'){if(window.updateAISideStep?.(b.unit,dt))continue;tickBlackCycle(b,dt)}
  switch(run.phase){
   case 'part1':if(wavesDone())beginBroadcast();break;
   case 'demo1':if(wavesDone()){run.phase='depart';run.departT=8}break;
   case 'broadcast':break; // Broadcast module runs the speech; onSpeechEnd() advances us.
   case 'depart':tickDepart(dt);break;
   case 'black-landing':tickBlackLanding(dt);break;
   case 'part2':tickPart2(dt,e);break;
   case 'black-down':tickBlackDown(dt);break;
   case 'ace-approach':tickAceApproach(dt,e);break;
   case 'part3':case 'ace-retreat-transform':case 'ace-retreat':tickAce(dt,e);break;
  }
 }
 function guardClear(){return !!(run&&run.clearReady)}
 function broadcastReady(){return !!(run&&(run.phase==='broadcast'||run.phase==='depart'||run.speechDone))}
 function objectiveLabel(){
  if(!run)return null;
  switch(run.phase){
   case 'part2':case 'black-landing':case 'black-cinema':case 'black-down':return '黒い重量級小隊を撃退し、コンデンサーを守れ';
   case 'part3':case 'ace-approach':case 'ace-retreat-transform':case 'ace-retreat':return '可変機を退け、コンデンサーを守れ';
   default:return null;
  }
 }
 function state(){
  if(!run)return{phase:'idle'};
  return{phase:run.phase,clearReady:run.clearReady,evacDone:run.evacDone,saboteurs:run.saboteurs.size,pendingShots:run.pending.length,
   caps:[...run.caps.entries()].map(([id,c])=>({id,hp:Math.max(0,Math.round(c.unit.hp)),max:c.unit.max,dead:c.unit.dead})),
   formation:run.formation||null,black:run.black.map(b=>({id:b.unit.id,hp:Math.max(0,Math.round(b.unit.hp)),dead:b.unit.dead,attached:!!b.unit.b14,...(b.unit.b14?{pilot:{action:b.unit.b14.name,mg:b.unit.b14.mg,claw:b.unit.b14.claw}}:{})})),
   ace:run.ace?{id:run.ace.id,hp:Math.max(0,Math.round(run.ace.hp)),max:run.ace.max,form:run.ace.transformerAce?.form,gone:run.acePhase==='gone'}:null,
   ships:run.ships.map(s=>({x:Math.round(s.x),z:Math.round(s.z)}))};
 }
 // Test/preview drivers (event-preview.js): skip straight to an act without playing the whole stage.
 function previewBroadcast(){const e=env();if(!run)startRun(e);if(run){run.phase='broadcast';for(const u of e.units||[])if(u.enemy&&!u.dead)u.dormant=true}}
 function previewAce(){const e=env();if(!run)startRun(e);if(run&&run.phase!=='part3')beginAceApproach()}
function previewBlack(){const e=env();if(!run)startRun(e);if(!run)return;for(const u of e.targets||[])if(u.enemy&&!u.dead&&!run.black.some(b=>b.unit===u)){u.hp=0;u.dead=true;u.g.visible=false}if(!run.black.length)spawnBlackSquad()}

 root.AktauRuntime={init,tick,reset,state,guardClear,broadcastReady,objectiveLabel,onSpeechEnd,previewBroadcast,previewAce,previewBlack,loadPilot,applyAceCamera};
})(window);
