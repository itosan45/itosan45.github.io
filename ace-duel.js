/* Stage 3 ace withdrawal as an event movie. Driven by stage-story.js (scene 'ace3out'): this module poses the real machines each frame and supplies the camera.
   Storyboard (2026-11-02 user): it opens already in a saber lock between the captain and the ace (crackling sparks), seen from low down looking up at both;
   "貴様、なかなかやるな" / "強い……このままでは……". Cut: far off, the third machine closes in on its thrusters, firing — "隊長、援護します！" — and the burst takes
   her right arm at the shoulder. Then her line, the captain's lunge, her parting salvo and her escape, and the arm left smoking on the ground.
   Each cut frames only the machines it is about (2026-11-02 user: forcing all three into every shot made the pictures odd).
   Each beat of the scene names an act (`opts.act`); the machines move between keyframes in a frame local to the fight: x along the ace -> captain line, z to the side.
   Classic-script scope with index.html (player, allies, THREE, legionRigModule, meleeEffects, beam, burst, sfx, hitPart, shake). No damage is dealt here. */
(function(){
 'use strict';
 const ACTS=['lock0','lock','lock2','approach','sever','recoil','press','depart','hold'];
 // Saber lock (measured 2026-11-02 with the blade segments): 6.5 m apart, her cut at phase .5 and his at .25, the blades cross about mid-length, 8 m up.
 const LOCK={gap:6.5,ace:.5,cap:.25};
 // The Grimoire (the transformer frame) fights with its beam lance, not a saber (2026-12-19, B78: it stood as a statue through this movie, arms hanging, and her sabers cut empty air).
 // In the lock its lance is held at this phase of its swing (the blade points straight ahead at chest height, the same pose the battle draws); the beam begins about a lance length
 // ahead of the hand, so the pair stands TF_GAP m further apart than the standard pair. The ace's saber is turned onto the beam at TF_CROSS of its length (late()).
 const TF_LOCK_SWING=.62,TF_GAP=9.5,TF_CROSS=.4,TF_CAM_PAIR=1.5; // the shots of the pair stand off this much further for the Grimoire (wider, taller, and its lance puts the two further apart)
 // End keyframes of each act: ace A, captain P and the third machine L as [x,z] in the local frame. The start of an act is the end of the one before it.
 const KEY={
  lock0:{A:[11.25,0],P:[18.75,0],L:[150,125]}, // 7.5 m apart (was 10): the blades (about 3 m) reach the crossing point (2026-11-30)
  lock:{A:[11.55,0],P:[19.05,0],L:[150,125]},
  lock2:{A:[12.15,0],P:[19.65,0],L:[150,125]},
  approach:{A:[11.2,0],P:[21.2,0],L:[24,30]},
  sever:{A:[9.4,0],P:[18.6,0],L:[22,28]},
  recoil:{A:[-3,0],P:[17.5,0],L:[20,26]},
  press:{A:[-12,0],P:[3,0],L:[16,22]},
  depart:{A:[-130,0],P:[3,0],L:[16,22]},
  hold:{A:[-175,0],P:[3,0],L:[16,22]}
 };
 const clamp=n=>Math.max(0,Math.min(1,n)),ease=n=>{n=clamp(n);return n*n*(3-2*n)},lerp=(a,b,k)=>a+(b-a)*k;
 // Short, separate action beats: the captain commits, then the ace turns before thrust.
 const PRESS_START=.10,PRESS_END=1.35,PRESS_SWING_START=.42,PRESS_SWING_END=1.16,ESCAPE_TURN=.46;
 function pressBeat(s){
  const phase=clamp((s-PRESS_START)/(PRESS_END-PRESS_START));
  const swing=clamp((s-PRESS_SWING_START)/(PRESS_SWING_END-PRESS_SWING_START));
  return {walk:ease(phase),thrust:4*phase*(1-phase),swing:swing>0&&swing<1?swing:null};
 }
 function escapeBeat(s,dur){
  const phase=clamp((s-ESCAPE_TURN)/Math.max(.01,dur-ESCAPE_TURN));
  return {turn:ease(clamp(s/ESCAPE_TURN)),travel:Math.pow(phase,2.3),lift:9*Math.pow(phase,3.5),thrust:phase>0?clamp(phase*8):0};
 }
 let st=null;
 const W=(x,z,y=0)=>st.C.clone().addScaledVector(st.d,x).addScaledVector(st.s,z).add(new THREE.Vector3(0,y,0));
 const yawTo=(from,to)=>Math.atan2(-(to.x-from.x),-(to.z-from.z));
 // The transformer frame is a different rig (TransformerAce, not a skinned legion): legionRigModule does not pose it, and its blade is the lance's beam.
 const isTf=u=>!!(u&&u.playerTransformer&&u.transformerAce);
 const bladeOf=u=>isTf(u)?window.PlayerTransformer?.lanceBlade?.(u):legionRigModule?.meleeBlade?.(u,5);
 function begin(r){
  const ace=r.unit,from=ace.g.position.clone(),d=player.g.position.clone().sub(from).setY(0);if(d.lengthSq()<1)d.set(0,0,1);d.normalize();
  const s=new THREE.Vector3(-d.z,0,d.x);
  st={ace,C:new THREE.Vector3(from.x,0,from.z),d,s,y:ace.g.position.y,debris:[],shells:[],armCut:false,prevWeapon:typeof weapon!=='undefined'?weapon:0,fireAt:0,missiles:0,sparkAt:0,clangAt:0};
  // Stage 3 fields the captain and the third machine only (allies holds LYRA-02); SHRIKE 2 is not in this battle.
  st.units={A:ace,P:player,L:(allies||[]).find(a=>/LYRA/.test(a.id))||(allies||[])[0]||null};
  for(const k of ['A','P','L']){const u=st.units[k];if(u?.g){u.g.visible=true;u.melee=null;u.hitReact=null}}
  // The captain fights the lock with a beam saber: it is mounted for the scene only (his loadout may carry a knife) and taken off again at the end.
  st.tf=isTf(player);
  if(!st.tf){st.prevLoadout=player.loadout?[...player.loadout]:null;if(player.loadout&&!player.loadout.includes(5)){player.loadout=[...player.loadout,5];st.addedSaber=true}
   try{legionRigModule?.attachEquipment?.(player);legionRigModule?.setEquipmentWeapon(player,5)}catch(e){}}
  ace.g.userData.walkSpeed=0;if(typeof target!=='undefined')target=null;{const rb=document.getElementById('radio');if(rb)rb.style.opacity='0'}
  place(0,1);
 }
 function local(act,key,k){const i=ACTS.indexOf(act),from=KEY[ACTS[Math.max(0,i-1)]][key],to=KEY[act][key];return [lerp(from[0],to[0],k),lerp(from[1],to[1],k)]}
 function place(i,k,capK=k){const act=ACTS[i];for(const key of ['A','P','L']){const u=st.units[key];if(!u?.g)continue;const p=local(act,key,key==='P'?capK:k);
  if(key==='P'&&st.tf)p[0]+=TF_GAP*(act==='press'?1-capK:i<ACTS.indexOf('press')?1:0); /* the Grimoire's lance is longer: it closes in during the press until it stands where the standard captain does */
  u.g.position.copy(W(p[0],p[1]));u.g.position.y=st.y}}
 function rig(u,moving,hover,air,dt,ctx){const o={space:false,groundHeight:u.g.position.y,quickBoost:0,...ctx};legionRigModule.updateLegionRig(u,moving,hover,air,Math.max(dt,.016),o);u.g.updateMatrixWorld(true)}
 function torso(u){return u.g.position.clone().add(new THREE.Vector3(0,5,0))}
 // Turn a held saber about its hilt so the blade points at `target` (a wrist turn; the arm pose stays). Used in the lock so the
 // two blades really cross at one point between the machines (2026-11-30 user: the blades never touched; measured 4-8 m apart).
 // Turned about the gripping hand (a wrist turn): turning about the blade base swung the hilt 1.8 m out of the palm (2026-11-30).
 function aimBlade(u,target){const b=legionRigModule?.meleeBlade?.(u,5),r=u.g.userData.skinnedLegion,h=r?.equipment?.saber,hand=r?.skin?.skeleton?.getBoneByName('RightHand');if(!b||!h?.parent||!hand)return;
  const pivot=hand.getWorldPosition(new THREE.Vector3()),cur=b.tip.clone().sub(pivot).normalize(),want=target.clone().sub(pivot).normalize(),q=new THREE.Quaternion().setFromUnitVectors(cur,want);
  h.updateMatrixWorld(true);const wp=h.getWorldPosition(new THREE.Vector3()),wq=h.getWorldQuaternion(new THREE.Quaternion()),np=pivot.clone().add(wp.sub(pivot).applyQuaternion(q));
  h.quaternion.copy(h.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q.multiply(wq)));h.position.copy(h.parent.worldToLocal(np));h.updateMatrixWorld(true)}
 // The real muzzle of the weapon the machine holds (2026-11-02 user: the shots came out of the body, not the gun).
 function muzzle(u){const idx=u.g.userData.selectedWeapon??0;let m=null;try{m=legionRigModule?.weaponMuzzle?.(u,idx)||null}catch(e){}return {point:m||torso(u).add(new THREE.Vector3(0,1,0)),heavy:idx===1||idx===3}}
 // Closest points of two blade segments: where the sabers meet.
 function bladeContact(a,b){const u=a.tip.clone().sub(a.hilt),v=b.tip.clone().sub(b.hilt),w=a.hilt.clone().sub(b.hilt),A1=u.dot(u),B=u.dot(v),C1=v.dot(v),D=u.dot(w),E=v.dot(w);
  let t=clamp(E/C1),s=clamp((B*t-D)/A1);t=clamp((B*s+E)/C1);const p=a.hilt.clone().addScaledVector(u,s),q=b.hilt.clone().addScaledVector(v,t);return {point:p.lerp(q,.5),gap:p.distanceTo(q)}}
 // The flash at the crossing blades (2026-12-09 reference frames: a big pink bloom stays on the contact point and swells on each shove).
 function glow(at,op,size){if(!st.glow){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,245,255,1)');g.addColorStop(.25,'rgba(255,150,230,.8)');g.addColorStop(1,'rgba(255,60,200,0)');x.fillStyle=g;x.fillRect(0,0,64,64);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,depthTest:false,fog:false}));sp.name='duelLockGlow';sp.renderOrder=40;scene.add(sp);st.glow=sp}
  const g=st.glow;g.visible=true;g.position.copy(at);g.scale.setScalar(size);g.material.opacity=op}
 // Flying sparks of the lock (2026-12-11 user: sparks yes, the periodic explosions no). Thin hot streaks thrown from the crossing blades, falling
 // under gravity; no smoke ball, no blast sound, no screen shake. Each streak is a sprite stretched along its screen-space velocity.
 const SPARK_MAX=56,SPARK_UP=new THREE.Vector3(0,1,0);
 function sparkFx(at,n,power){if(!st.sparks){const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d'),g=x.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,236,170,.85)');g.addColorStop(1,'rgba(255,170,60,0)');x.fillStyle=g;x.fillRect(0,0,32,32);st.sparkTex=new THREE.CanvasTexture(c);st.sparks=[]}
  for(let i=0;i<n&&st.sparks.length<SPARK_MAX;i++){const m=new THREE.Sprite(new THREE.SpriteMaterial({map:st.sparkTex,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,fog:false,color:i%3===2?0xffb4ee:0xfff0c4}));m.renderOrder=41;m.position.copy(at);
   const v=new THREE.Vector3(Math.random()-.5,Math.random()*.9-.1,Math.random()-.5).normalize().multiplyScalar((6+Math.random()*9)*power).addScaledVector(SPARK_UP,2.5),sp={m,v,life:.3+Math.random()*.35,max:0,len:.5+Math.random()*.4};sp.max=sp.life;
   const a=new THREE.Vector3(),b=new THREE.Vector3();m.onBeforeRender=(rd,sc,cam)=>{a.copy(m.position).project(cam);b.copy(m.position).addScaledVector(v,.03).project(cam);m.material.rotation=Math.atan2(b.y-a.y,(b.x-a.x)*cam.aspect)};
   scene.add(m);st.sparks.push(sp)}}
 function updateSparks(dt){if(!st.sparks)return;for(let i=st.sparks.length-1;i>=0;i--){const sp=st.sparks[i];sp.life-=dt;sp.v.y-=16*dt;sp.m.position.addScaledVector(sp.v,dt);
   if(sp.life<=0||sp.m.position.y<st.y){sp.m.removeFromParent();sp.m.material.dispose();st.sparks.splice(i,1);continue}
   const k=sp.life/sp.max,speed=sp.v.length();sp.m.material.opacity=Math.min(1,k*1.6);sp.m.scale.set(Math.min(1.1,.12+speed*.03)*sp.len,.11*(.5+k*.5),1)}}
 function makeDebris(){
  // The real arm (2026-11-02 user: the falling arm looked like toy blocks): the triangles of the ace's own right arm (the material group the part damage hides) are baked in
  // the pose of this instant into a plain mesh with the same material, so what flies off is her arm, plating and hand, not stand-in boxes.
  const T=THREE,rig=st.ace.g.userData.skinnedLegion,skin=rig?.skin;
  if(skin){const geo=skin.geometry,group=geo.groups.find(g=>g.materialIndex===3),index=geo.index,pos=geo.attributes.position,uv=geo.attributes.uv;
   if(group&&group.count>0){skin.skeleton.update();skin.updateMatrixWorld(true);const map=new Map(),positions=[],uvs=[],tris=[],p=new T.Vector3();
    for(let n=group.start;n<group.start+group.count;n++){const v=index?index.getX(n):n;let id=map.get(v);if(id===undefined){id=map.size;map.set(v,id);skin.getVertexPosition(v,p);p.applyMatrix4(skin.matrixWorld);positions.push(p.x,p.y,p.z);if(uv)uvs.push(uv.getX(v),uv.getY(v))}tris.push(id)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(tris);g.computeBoundingBox();
    const c=g.boundingBox.getCenter(new T.Vector3());g.translate(-c.x,-c.y,-c.z);g.computeVertexNormals();g.computeBoundingSphere();
    const src=rig.parts.right,mat=src.clone();mat.visible=true;mat.side=T.DoubleSide;const m=new T.Mesh(g,mat);m.position.copy(c);m.castShadow=true;m.frustumCulled=false;scene.add(m);
    // Thrown outward and up, away from the blast, turning over slowly (a heavy limb, not a twig).
    const right=new T.Vector3(1,0,0).applyAxisAngle(new T.Vector3(0,1,0),st.ace.g.rotation.y),fwd=new T.Vector3(0,0,-1).applyAxisAngle(new T.Vector3(0,1,0),st.ace.g.rotation.y);const v=st.d.clone().multiplyScalar(-9).addScaledVector(st.s,2.5).add(new T.Vector3(0,13,0));
    let cut=new T.Vector3(),best=1e9;const sh=partPoint(st.ace,'right');for(let n=0;n<positions.length;n+=3){const dx=positions[n]-sh.x,dy=positions[n+1]-sh.y,dz=positions[n+2]-sh.z,q=dx*dx+dy*dy+dz*dz;if(q<best){best=q;cut.set(positions[n]-c.x,positions[n+1]-c.y,positions[n+2]-c.z)}}
    st.debris.push({m,v,spin:new T.Vector3(2.2,.6,-1.6),rest:false,arm:true,cut});st.stump=st.t0=0;return}}
  // Fallback when the machine has no skinned mesh: one dark chunk.
  const m=new T.Mesh(new T.BoxGeometry(1,1,2.4),new T.MeshStandardMaterial({color:0x1d3b6e,metalness:.55,roughness:.4}));m.position.copy(partPoint(st.ace,'right'));scene.add(m);st.debris.push({m,v:new T.Vector3(0,9,0),spin:new T.Vector3(2,1,1),rest:false});
 }
 function updateDebris(dt){const box=new THREE.Box3();for(const b of st.debris){if(b.rest)continue;b.v.y-=26*dt;b.m.position.addScaledVector(b.v,dt);b.m.rotation.x+=b.spin.x*dt;b.m.rotation.y+=b.spin.y*dt;b.m.rotation.z+=b.spin.z*dt;
  // Lands on the ground by its real extent, bounces once heavily with dust and a thud, then lies there.
  b.m.updateMatrixWorld(true);box.setFromObject(b.m);const ground=st.y;if(box.min.y<ground){b.m.position.y+=ground-box.min.y;if(b.v.y<-5){b.v.y*=-.22;b.v.x*=.45;b.v.z*=.45;b.spin.multiplyScalar(.35);window.Blasts?.dust?.(b.m.position.clone(),1.2);sfx('thud',b.m.position.clone(),1);shake=Math.max(shake,.4)}else{b.rest=true}}}
  for(const b of st.debris)if(b.arm&&b.rest&&b.cut){b.smoke=(b.smoke||0)+dt;if(b.smoke>.22){b.smoke=0;const p=b.m.localToWorld(b.cut.clone());window.Blasts?.puff?.(p,.45)}}
  // The stump keeps sparking and smoking for a while.
  if(st.armCut&&st.units?.A&&!st.leftField){st.stump=(st.stump||0)+dt;if(st.stump>.08){st.stump=0;const sh=partPoint(st.units.A,'right');window.Blasts?.puff?.(sh,.7);if(Math.random()<.7)burst(sh,4,.45)}}}
 function act(r){const i=Math.max(0,r.line),opts=r.sc.lines[i]?.[3],name=opts?.act||'lock0',start=r.sc.lines[i][0],end=r.sc.lines[i+1]?r.sc.lines[i+1][0]:r.sc.duration;return {name,index:ACTS.indexOf(name),since:Math.max(0,r.t-start),dur:Math.max(.5,end-start)}}
 const LOCKED=['lock0','lock','lock2','approach'];
 function pose(r,dt){
  if(!st)begin(r);const a=act(r);if(a.index<0)return;const k=ease(a.since/Math.max(.3,a.dur*(a.name==='depart'?1:.85)));
  const press=a.name==='press'?pressBeat(a.since):null,escape=a.name==='depart'?escapeBeat(a.since,a.dur):null;
  place(a.index,escape?.travel??k,press?.walk??escape?.travel??k);
  const A=st.units.A,P=st.units.P,L=st.units.L,t=r.t;
  const locked=LOCKED.includes(a.name)||(a.name==='sever'&&a.since<1.05);
  // In the lock the two machines strain against each other: a slow shove back and forth along the line.
  // 2026-11-07 user: the lock looked like sumo (bodies bumping, the blades hidden low between them). The machines now stand 10 m apart and hold a
  // dedicated lock pose instead of a frozen swing: saber thrust up and forward from chest height, body leaning in, feet braced, so the two blades
  // meet in a peak between them at head height and the sparks show against the sky.
  const mirrorPose=q=>({...q,hand:[-q.hand[0],q.hand[1],-q.hand[2]],direction:[-q.direction[0],q.direction[1],-q.direction[2]]});
  const lockPose=s=>({hand:[.75,7.2+s*.15,-3.9-s*.25],direction:[-.28,.74,-.61],twist:.12,lean:.3+s*.06,plant:1,style:'saber'});
  let surge=0;if(locked){const pulse=Math.pow(Math.max(0,Math.sin(t*4.6)),6);surge=pulse;const shove=Math.sin(t*2.3)*.18+Math.sin(t*5.1)*.05+pulse*.55*(Math.sin(t*2.3)>0?1:-1);A.g.position.addScaledVector(st.d,shove);P.g.position.addScaledVector(st.d,shove)}
  const at=A.g.position,pp=P.g.position;
  // 2026-11-30 user: in this movie the ace fought facing away and the blades never met (measured: body facing -1 along the
  // line to the captain, blade gap 7.8-8.4 m). On this rig path its body faces the group's +Z, not the game's -Z. Measured
  // once with the shoulder line (body-frame.js); when reversed the group turns half round and her lock pose is mirrored.
  if(st.flipA===undefined){A.g.rotation.y=yawTo(at,pp);rig(A,0,false,false,0,{weapon:5,aim:torso(P),meleePhase:LOCK.ace,lockPose:lockPose(0)});A.g.updateMatrixWorld(true);
   const f=window.BodyFrame?.shoulderFront?.(A,-1),z=new THREE.Vector3(0,0,-1).applyQuaternion(A.g.getWorldQuaternion(new THREE.Quaternion()));st.flipA=!!f&&f[0]*z.x+f[2]*z.z<0}
  A.g.rotation.y=yawTo(at,pp)+(escape?Math.PI*escape.turn:a.name==='hold'?Math.PI:0)+(st.flipA?Math.PI:0);
  P.g.rotation.y=yawTo(pp,at);if(L?.g&&a.name!=='approach')L.g.rotation.y=yawTo(L.g.position,at);
  const aimA=torso(P),aimAce=torso(A);
  // The captain: saber locked with hers; after the shot he guards, then lunges in the press.
  const capBoost=press?.thrust??0,pLock=LOCK.cap+Math.sin(t*3.7)*.012;
  if(capBoost>0&&a.since>=PRESS_START&&a.since-dt<PRESS_START)sfx('boost',P.g.position.clone(),.8);
  const capGuard=!locked&&['sever','recoil'].includes(a.name);
  if(st.tf)window.PlayerTransformer.scene(P,dt,{guard:capGuard,boost:capBoost>0,swing:locked?TF_LOCK_SWING+surge*.015:press?.swing??null}); /* the Grimoire: its own rig, driven by the movie's act (lance held in the lock, guard, press swing) */
  else rig(P,0,capBoost>0,false,dt,{weapon:5,aim:aimAce,guard:capGuard,meleePhase:locked?pLock:press?.swing??null,lockPose:locked?lockPose(surge):null,quickBoost:capBoost,forward:capBoost>0?1:0});
  const aAway=a.name==='depart'||a.name==='hold',aLock=LOCK.ace+Math.sin(t*3.7+1)*.012;
  if(aAway){const thrust=escape?.thrust??1;A.g.userData.walkSpeed=0;rig(A,0,thrust>0,false,dt,{weapon:5,aim:null,quickBoost:thrust,forward:thrust>0?1:0})}
  // 2026-11-07 user: she stood still through her lines "like karate practice". Hit and withdrawing pilots in Z / ZZ keep moving: she staggers
  // back on her thrusters after losing the arm and keeps backing off while the captain presses, so no line is spoken standing still.
  else if(['recoil','press'].includes(a.name)){A.g.userData.walkSpeed=0;rig(A,0,true,false,dt,{weapon:5,aim:aimA,quickBoost:a.name==='recoil'?.9:.6,forward:-1});if(Math.floor(t*5)!==Math.floor((t-dt)*5))window.Blasts?.puff?.(A.g.position.clone().add(new THREE.Vector3(0,3,0)).addScaledVector(st.d,2.5),.55)}
  else rig(A,0,false,false,dt,{weapon:5,aim:aimA,meleePhase:locked?aLock:null,lockPose:locked?(st.flipA?mirrorPose(lockPose(surge)):lockPose(surge)):null});
  if(aAway){if(escape){A.g.position.y=st.y+escape.lift}else{const t2=a.since;A.g.position.copy(W(-130-60*t2-14*t2*t2,0,9+7*t2+3*t2*t2));A.g.visible=A.g.position.distanceTo(player.g.position)<330;if(Math.floor(t2*6)!==Math.floor((t2-dt)*6)&&A.g.visible)window.Blasts?.puff?.(A.g.position.clone(),.9)}}
  /* 2027-01-01 user: event movies get the same big arc ribbon as battle melee (press swing; the held lock draws none) */
  if(press?.swing!=null&&legionRigModule?.meleeBlade&&typeof meleeEffects!=='undefined'&&meleeEffects){const pb=bladeOf(P);if(pb)meleeEffects.trace(st.arcOwner??={},0,pb,{weapon:5,heavy:true})}
  if(!locked&&st.glow)st.glow.visible=false;
  st.lockLive=locked; // the blades are turned onto the crossing point in late(), after every other pass has posed the hands
  // The crackle of the lock: sparks where the blades meet, a flash and a hiss every few tenths of a second, the lens trembling.
  if(locked&&legionRigModule?.meleeBlade){const ba=bladeOf(A),bp=bladeOf(P);if(ba&&bp){const c=bladeContact(ba,bp);st.contact=c.point;glow(c.point,.55+surge*.45,2.6+surge*3.4);
   if(t-st.sparkAt>.06){st.sparkAt=t;sparkFx(c.point,2+Math.round(surge*5),.7+surge*.7)}
   if(t-st.clangAt>.28+Math.random()*.12){st.clangAt=t;if(typeof meleeEffects!=='undefined'&&meleeEffects)meleeEffects.impact(c.point,st.d.clone(),{weapon:5,heavy:true},{guarded:true});sfx('saberHit',c.point,.8);shake=Math.max(shake,.18)}}}
  // The third machine: off in the distance until the cut, then in on its thrusters, low over the ground, firing as it comes.
  if(L?.g){const boosting=a.name==='approach'&&a.since<a.dur*.92;
   if(boosting){const f=clamp(a.since/a.dur);L.g.position.y=st.y+Math.sin(f*Math.PI)*2.2;const toward=at.clone().sub(L.g.position).setY(0).normalize();L.g.rotation.order='YXZ';L.g.rotation.y=Math.atan2(-toward.x,-toward.z);L.g.rotation.x=-.3*Math.sin(Math.min(1,f*3)*Math.PI/2)*(f<.85?1:(1-f)/.15);L.g.userData.walkSpeed=55;
    rig(L,1,true,false,dt,{weapon:L.g.userData.selectedWeapon??0,aim:aimAce,quickBoost:1,forward:1});if(Math.floor(a.since*7)!==Math.floor((a.since-dt)*7))window.Blasts?.dust?.(L.g.position.clone(),.6);if(a.since<.25&&a.since-dt<=0)sfx('boost',L.g.position.clone(),1)}
   else{L.g.rotation.x=0;L.g.userData.walkSpeed=0;rig(L,0,false,false,dt,{weapon:L.g.userData.selectedWeapon??0,aim:aimAce})}
   // Firing while closing in, then the burst into the shoulder joint.
   const firing=(a.name==='approach'&&a.since>a.dur*.35)||(a.name==='sever'&&!st.armCut);
   if(firing){const mz=muzzle(L),gap=mz.heavy?.42:.08;if(t-st.fireAt>gap){st.fireAt=t;const from=mz.point,sh=partPoint(A,'right'),aimPt=a.name==='sever'?sh:aimAce,spread=a.name==='sever'?.8:2.4,to=aimPt.clone().add(new THREE.Vector3((Math.random()-.5)*spread,(Math.random()-.5)*spread,(Math.random()-.5)*.8));
    window.Fx?.flash?.(from,to.clone().sub(from).normalize(),'mg');
    if(mz.heavy){window.Blasts?.puff?.(from,.6);sfx('bazooka',L.g.position.clone(),.8);const m=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,1.4,8),new THREE.MeshBasicMaterial({color:0xffc27a}));m.position.copy(from);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),to.clone().sub(from).normalize());scene.add(m);st.shells.push({m,from:from.clone(),to:to.clone(),t:0,dur:Math.max(.12,from.distanceTo(to)/160),trail:0})}
    else{beam(from,to,0xffd88a,.16,.08);sfx('mg',L.g.position.clone(),.6);burst(aimPt,a.name==='sever'?3+Math.floor(a.since*4):2,.35)}}}}
  // The hit: at 1.05 s into the shot the joint blows and the arm comes off; the lock breaks.
  if(a.name==='sever'&&!st.armCut&&a.since>=1.05){st.armCut=true;const sh=partPoint(A,'right');if(A.parts.right.hp>0)hitPart(A,'right',A.parts.right.hp);makeDebris();burst(sh,30,1.4);window.Blasts?.explode?.(sh,1.3);sfx('blastHeavy',sh,1);shake=Math.max(shake,1);window.ScreenFlash?.fire({world:[sh.x,sh.y,sh.z]})}
  // The parting salvo: missiles from the shoulder into the ground between the two machines.
  if(a.name==='press'&&a.since>.9){const n=Math.floor((a.since-.9)/.2);while(st.missiles<Math.min(5,n+1)){const i=st.missiles++;const to=W(10.4+(i%2)*1.2,(i-2)*3.2),from=partPoint(A,'torso').add(new THREE.Vector3(0,3,0));
   // Missiles fly as missiles (smoke behind them, a burst where they hit), not as straight beams.
   const m=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,1.6,8),new THREE.MeshBasicMaterial({color:0xffb070}));m.position.copy(from);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),to.clone().sub(from).normalize());scene.add(m);st.shells.push({m,from,to,t:0,dur:Math.max(.2,from.distanceTo(to)/70),trail:0,big:true});sfx('missile',from,.7)}}
  if(escape?.thrust>0&&Math.floor(a.since*8)!==Math.floor((a.since-dt)*8)&&A.g.position.distanceTo(player.g.position)<140)window.Blasts?.puff?.(A.g.position.clone(),.7);
  if(escape?.thrust>0&&a.since-dt<=ESCAPE_TURN)sfx('boost',A.g.position.clone(),1);
  // Rockets in flight: smoke behind them, a burst where they land.
  for(let i=st.shells.length-1;i>=0;i--){const sh=st.shells[i];sh.t+=dt;const f=Math.min(1,sh.t/sh.dur);sh.m.position.copy(sh.from).lerp(sh.to,f);sh.trail+=dt;if(sh.trail>.03){sh.trail=0;window.Blasts?.puff?.(sh.m.position.clone(),.35)}if(f>=1){window.Blasts?.explode?.(sh.to,sh.big?1.1:.7);burst(sh.to,sh.big?10:8,sh.big?1:.6);sfx('blast',sh.to,.8);if(sh.big)shake=Math.max(shake,.7);sh.m.removeFromParent();st.shells.splice(i,1)}}
  if(typeof meleeEffects!=='undefined')meleeEffects?.update(dt);
  if(a.name==='hold')st.leftField=true;
  updateDebris(dt);updateSparks(dt);
 }
 // Camera per act (eye and look are world positions as arrays). Each cut frames only what it is about.
 function camera(r){
  if(!st)return null;const a=act(r),k=clamp(a.since/a.dur),P=st.units.P,A=st.units.A,L=st.units.L;const v=x=>x.toArray(),up=y=>new THREE.Vector3(0,y,0);
  // The Grimoire is taller and wider than the standard captain, and stands further from the ace (its lance is long): the shots that frame the pair or the captain stand off by these factors.
  const ws=st.tf?TF_CAM_PAIR:1;
  const Ap=A.g.position,Pp=P.g.position,c=(st.contact||Ap.clone().lerp(Pp,.5).add(up(8)));
  // Her facing is taken from where she looks (at the captain), not from the model's local axis.
  const fwdA=(a.name==='depart'||a.name==='hold'?Ap.clone().sub(Pp):Pp.clone().sub(Ap)).setY(0).normalize(),rightA=new THREE.Vector3(-fwdA.z,0,fwdA.x);
  switch(a.name){
   // The lock, cut every second or so like the reference footage: the blades' contact filling the frame, the pair from the ground, her face behind the blades. Frames are tilted.
   case 'lock0':{const mid=Ap.clone().lerp(Pp,.5);
    if(a.since<.9)return {eye:v(c.clone().addScaledVector(st.s,-8.5).addScaledVector(st.d,-.4).add(up(-1.6))),look:v(c),fov:34,roll:.14};
    if(a.since<1.9)return {eye:v(mid.clone().addScaledVector(st.s,-21*ws).addScaledVector(st.d,lerp(-1.2,1.2,(a.since-.9))).add(up(3.5))),look:v(mid.clone().add(up(7))),fov:46,roll:-.03};// both machines side-on, full height, the blades' peak between them
    return {eye:v(Ap.clone().addScaledVector(fwdA,3.6).addScaledVector(rightA,-7.4).add(up(7.4))),look:v(Ap.clone().addScaledVector(fwdA,1.2).add(up(8.6))),fov:40,roll:.1}}
   // Her line: her face close, low, from the side of the captain's shoulder; then both from below.
   case 'lock':{const mid=Ap.clone().lerp(Pp,.5);if(a.since<2.1)return {eye:v(Ap.clone().addScaledVector(fwdA,6).addScaledVector(rightA,-10).add(up(9))),look:v(Ap.clone().addScaledVector(fwdA,1.6).add(up(8.4))),fov:38,roll:-.06};// her face from her front quarter on the side away from her own shoulder cannon
    return {eye:v(mid.clone().addScaledVector(st.s,-19*ws).addScaledVector(st.d,lerp(1.5,-1.5,k)).add(up(2.5))),look:v(c.clone().lerp(mid.clone().add(up(7)),.4)),fov:46,roll:.04}}
   // His line: his machine straining, close and low; then the contact, close, as she presses.
   case 'lock2':{const fwdP=fwdA.clone().negate(),rightP=new THREE.Vector3(-fwdP.z,0,fwdP.x);if(a.since<2.1){
     // The Grimoire's shield wings stand out wide and the hangar is on its left: the standard close-up (front left of the captain) would sit inside the wing or the wall. Seen from its right instead, the machine, its lance and the blades' meeting all in one frame (2026-12-19, probe frames).
     if(st.tf)return {eye:v(Pp.clone().addScaledVector(fwdP,4).addScaledVector(rightP,18).add(up(10))),look:v(Pp.clone().addScaledVector(fwdP,6).add(up(9))),fov:44,roll:-.06};
     return {eye:v(Pp.clone().addScaledVector(fwdP,3.6).addScaledVector(rightP,-7.4).add(up(6.8))),look:v(Pp.clone().addScaledVector(fwdP,1.2).add(up(8.3))),fov:40,roll:.08}}
    return {eye:v(c.clone().addScaledVector(st.s,8.5).addScaledVector(st.d,.4).add(up(-1.6))),look:v(c),fov:34,roll:-.13}}
   // The third machine: far off on a long lens; then low alongside it as it rushes in (the ground streaming past); then over its shoulder as it fires into her.
   case 'approach':{const Lp=L?.g.position||W(60,60),toward=Ap.clone().sub(Lp).setY(0).normalize(),side=new THREE.Vector3(-toward.z,0,toward.x);
    if(a.since<1.4)return {eye:v(W(16,14,3.2)),look:v(Lp.clone().add(up(4.5))),fov:22,roll:0};
    if(a.since<3.0)return {eye:v(Lp.clone().addScaledVector(side,9).addScaledVector(toward,-2.5).add(up(2.2))),look:v(Lp.clone().addScaledVector(toward,6).add(up(4.2))),fov:52,roll:.1};
    return {eye:v(Lp.clone().addScaledVector(toward,-7.5).addScaledVector(side,2.6).add(up(7.6))),look:v(Ap.clone().add(up(6.5))),fov:44,roll:-.05}}
   // The hit and the arm: from the far side of her, her shoulder and the arm's flight across the frame.
   case 'sever':{const sh=Ap.clone().add(up(6.5)),eye=Ap.clone().addScaledVector(st.s,-21).addScaledVector(st.d,-3).add(up(6)),deb=st.debris[0];
    const follow=deb?clamp((a.since-1.2)/.8):0,look=deb?sh.clone().lerp(deb.m.position.clone().setY(Math.max(3,deb.m.position.y)),follow*.5):sh;return {eye:v(eye),look:v(look),fov:46}}
   // Her line: in front of her, low, the burning shoulder.
   case 'recoil':{const cc=Ap.clone().add(up(7.6));return {eye:v(cc.clone().addScaledVector(fwdA,lerp(8.6,8,k)).addScaledVector(rightA,4.2).add(up(-2))),look:v(cc.clone().addScaledVector(rightA,.6)),fov:48}}
   case 'press':{const mid=Ap.clone().lerp(Pp,.5);return {eye:v(mid.clone().addScaledVector(st.d,lerp(12,9.5,k)).addScaledVector(st.s,-17).add(up(4-mid.y))),look:v(mid.clone().add(up(5-mid.y))),fov:lerp(46,42,k)}}
   case 'depart':{if(k<.42){const e=Ap.clone().addScaledVector(st.s,16).addScaledVector(st.d,5).add(up(3.5));return {eye:v(e),look:v(Ap.clone().add(up(5))),fov:46}}
    const u=ease((k-.42)/.58);return {eye:v(W(lerp(20,24,u),lerp(-12,-9,u),lerp(6,8,u))),look:v(Ap.clone().add(up(5))),fov:lerp(40,24,u)}}
   case 'hold':{const arm=st.debris.find(b=>b.arm);if(a.since<1.4||!arm){const Ap2=A.g.visible?Ap:W(-260,0,40);return {eye:v(Pp.clone().addScaledVector(st.d,st.tf?12:9).addScaledVector(st.s,st.tf?7:4).add(up(st.tf?10:8.5))),look:v(Ap2.clone().add(up(4))),fov:22}} // over the captain's shoulder (the Grimoire's wing in the foreground, its head and chest stand 1.35 times as high)
    const ap=arm.m.position,toSquad=Pp.clone().sub(ap).setY(0).normalize(),u2=ease((a.since-1.4)/Math.max(.5,a.dur-1.4)),eye=ap.clone().addScaledVector(toSquad,-lerp(11,8.5,u2)).add(new THREE.Vector3(-toSquad.z,0,toSquad.x).multiplyScalar(3)).add(up(lerp(2.2,2.6,u2)));return {eye:v(eye),look:v(ap.clone().lerp(Pp.clone().add(up(5)),.45)),fov:44}}
  }return null}
 function end(r){if(!st)return;if(st.sparks){for(const sp of st.sparks){sp.m.removeFromParent();sp.m.material.dispose()}st.sparkTex?.dispose()}if(st.glow){st.glow.material.map?.dispose();st.glow.material.dispose();st.glow.removeFromParent()}for(const b of st.debris)b.m.removeFromParent();for(const sh of st.shells)sh.m.removeFromParent();
  // Take the scene's saber off again and give the captain back his own weapon.
  try{if(st.addedSaber&&st.prevLoadout){player.loadout=st.prevLoadout;const rg=player.g.userData.skinnedLegion;if(rg?.equipment?.saber){rg.equipment.saber.removeFromParent();delete rg.equipment.saber}}if(!st.tf)legionRigModule?.setEquipmentWeapon(player,st.prevWeapon)}catch(e){}
  if(st.tf)window.PlayerTransformer?.scene(player,0,{}); /* the lance, the swing and the guard the movie asked for are put away before the battle comes back */
  st=null}
 // Last write before the frame is drawn (index.html renderGame, after presentPoses): other passes re-mount the held sabers
 // during the frame, so turning them earlier did not survive (measured 2026-11-30: aimed to 0 deg, drawn 1.2-1.4 rad off).
 // The Grimoire's beam is not turned (the lance is part of its own pose): the ace's saber is turned about her hand onto the beam instead, so the two blades cross there.
 // Closest points of two blade segments (a on the first, b on the second).
 function closest(a,b){const u=a.tip.clone().sub(a.hilt),v=b.tip.clone().sub(b.hilt),w=a.hilt.clone().sub(b.hilt),A1=u.dot(u),B=u.dot(v),C1=v.dot(v),D=u.dot(w),E=v.dot(w);
  let t=clamp(E/C1),s=clamp((B*t-D)/A1);t=clamp((B*s+E)/C1);return {pa:a.hilt.clone().addScaledVector(u,s),pb:b.hilt.clone().addScaledVector(v,t)}}
 function lateBeam(A,bp){const m=bp.hilt.clone().lerp(bp.tip,TF_CROSS);aimBlade(A,m);
  // the blade line does not run exactly through the palm: one correction pass moves only her saber onto the beam (as for two sabers)
  const a2=legionRigModule.meleeBlade(A,5);if(a2){const c=closest(a2,bp);aimBlade(A,m.clone().add(c.pb.sub(c.pa)))}
  const a3=legionRigModule.meleeBlade(A,5);if(a3){const c=closest(a3,bp);st.lockGap=c.pa.distanceTo(c.pb)}}
 function late(){if(!st?.lockLive)return;const A=st.units.A,P=st.units.P,ba=bladeOf(A),bp=bladeOf(P);if(!ba||!bp)return;
  if(st.tf){lateBeam(A,bp);return}
  // crossing point: between the hilts, raised so each blade meets it at about 85% of its length (never above 1.6 m)
  const hand=u=>u.g.userData.skinnedLegion.skin.skeleton.getBoneByName('RightHand').getWorldPosition(new THREE.Vector3()),ha=hand(A),hp=hand(P);
  const la=ba.tip.distanceTo(ha)-.15*ba.tip.distanceTo(ba.hilt),lp=bp.tip.distanceTo(hp)-.15*bp.tip.distanceTo(bp.hilt),m=ha.clone().lerp(hp,la/(la+lp)),half=ha.distanceTo(m),reach=Math.min(la,lp);
  m.y+=Math.min(1.6,Math.sqrt(Math.max(0,reach*reach-half*half)));st.lockGap=Math.max(0,half-reach);aimBlade(A,m);aimBlade(P,m);
  // the blade lines do not run exactly through the palms: one correction pass closes the remaining offset (0.6 m measured)
  const a2=legionRigModule.meleeBlade(A,5),p2=legionRigModule.meleeBlade(P,5);if(a2&&p2){const u=a2.tip.clone().sub(a2.hilt),v=p2.tip.clone().sub(p2.hilt),w=a2.hilt.clone().sub(p2.hilt),A1=u.dot(u),B=u.dot(v),C1=v.dot(v),D=u.dot(w),E=v.dot(w);let t2=clamp(E/C1),s2=clamp((B*t2-D)/A1);t2=clamp((B*s2+E)/C1);
   const pa=a2.hilt.clone().addScaledVector(u,s2),pb=p2.hilt.clone().addScaledVector(v,t2),off=pb.sub(pa).multiplyScalar(.5);aimBlade(A,m.clone().add(off));aimBlade(P,m.clone().sub(off))}}
 window.AceDuel={begin,pose,camera,end,late,acts:ACTS,active:()=>!!st};window.FramePasses?.register('aceDuel.late',200,late)
})();

