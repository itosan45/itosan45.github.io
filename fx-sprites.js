/* Image-based effects (2026-10-31 user: replace the flat, untextured beams and flashes with real effect art).
   Art: Kenney "Particle Pack" 1.1, CC0 (assets/fx/kenney/License.txt). The images are white-on-transparent and are tinted and drawn additively.
   Everything is pooled and created once: no meshes or materials are made while playing, and no lights are added.
   - bolt: a beam-rifle round, a glowing streak along its flight with a bright head; oriented to the camera every frame.
   - flash: a muzzle flash turned along the barrel in screen space (sprites), in a few varieties.
   - sparks: a crackle of electric sparks at a hit point.
   - arcs/glint/ribbon: helpers the charge shot uses (charge-beam.js). */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FxSprites=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const NAMES=['trace_02','trace_05','star_05','star_07','flare_01','muzzle_01','muzzle_02','muzzle_03','muzzle_04','muzzle_05','spark_01','spark_02','spark_03','spark_04','spark_07','twirl_01','twirl_02','slash_03','scorch_01','scorch_02','scorch_03','flame_05','flame_06'];
 // The nose is the simulation origin. Concentric shells share a single draw.
 function tracer(T,length,width){
  const profile=[[0,-1,0],[.15,-.55,.15],[.23,-.14,1],[.18,-.04,1],[0,0,.75],
   [0,-1,0],[.52,-.25,.08],[.65,-.09,.23],[0,0,.12]];
  const geometry=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r*width,y*length)),8);
  const colors=[];
  for(let i=0;i<geometry.attributes.position.count;i++){
   const j=i%profile.length,k=profile[j][2];
   colors.push(k,k*(j===3?.94:.48),k*(j===3?.68:.11));
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,fog:false});
  return {geometry,material};
 }
 /* 2026-12-22 読み込み残り②: the effect images used plain TextureLoader.load, so a stalled or failed image stayed blank for the whole visit and was
    never asked again. Each image now goes through the shared stall guard and is asked again a few times after a failure. The textures are the same
    objects as before (made at once and shared by the pooled materials and Fx.tex), and get their picture when it arrives, as TextureLoader did.
    Nothing waits for them: until an image is in, that effect draws nothing, as before. */
 const ART_RETRY_MS=[3000,9000,20000];
 /* Beck 12/22 (#689, same pattern): after the last retry an image stayed blank for the visit. retryArt() starts a fresh series for each image that
    is still missing and not being fetched; the game calls it when a stage is entered (game-world.js applyStageWorld). */
 function loadArt(T,tex,base){const state={total:NAMES.length,ready:0,failed:0,retries:0},busy=new Set(),timers=new Map();
  const retry=()=>{for(const n of NAMES)if(!tex[n].image&&!busy.has(n)){clearTimeout(timers.get(n));timers.delete(n);one(n,0)}};
  if(typeof document==='undefined')return {state,retry:()=>{}};
  const one=async(n,attempt)=>{let url=null;busy.add(n);try{const {stallFetch}=await import('./asset-stall-load.mjs?v=1');url=URL.createObjectURL(new Blob([await stallFetch(base+n+'.png')],{type:'image/png'}));
    const img=await new T.ImageLoader().loadAsync(url);tex[n].image=img;tex[n].needsUpdate=true;state.ready++}
   catch(e){const wait=globalThis.ASSET_RETRY_MS||ART_RETRY_MS;if(attempt<wait.length){state.retries++;timers.set(n,setTimeout(()=>{timers.delete(n);one(n,attempt+1)},wait[attempt]))}else{state.failed++;console.warn('Effect image not loaded',n,e)}}
   finally{busy.delete(n);if(url)URL.revokeObjectURL(url)}};
  for(const n of NAMES)one(n,0);return {state,retry}}
 function create(T,scene,camera,{base='./assets/fx/kenney/',coarse=false}={}){
  const tex={};for(const n of NAMES){const t=new T.Texture();t.colorSpace=T.SRGBColorSpace;tex[n]=t}const art=loadArt(T,tex,base);
  const add=(map,color)=>new T.MeshBasicMaterial({map,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,side:T.DoubleSide,opacity:1});
  const spriteMat=(map,color)=>new T.SpriteMaterial({map,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
  const plane=new T.PlaneGeometry(1,1),tmp=new T.Vector3(),tmp2=new T.Vector3(),tmp3=new T.Vector3(),forward=new T.Vector3(),normal=new T.Vector3(),basis=new T.Matrix4(),UP=new T.Vector3(0,1,0),XAXIS=new T.Vector3(1,0,0);
  // Beam bolts: a streak quad (texture long axis on its local Y) and a head sprite.
  const bolts=[];function makeBolt(){const g=new T.Group(),streak=new T.Mesh(plane,add(tex.trace_02,0x8affc8)),core=new T.Mesh(plane,add(tex.trace_05,0xeafff4)),head=new T.Sprite(spriteMat(tex.star_05,0xc8ffe2));
   streak.renderOrder=core.renderOrder=head.renderOrder=4;g.add(streak,core,head);g.visible=false;g.frustumCulled=false;for(const m of [streak,core,head])m.frustumCulled=false;scene.add(g);return {g,streak,core,head,free:true}}
  for(let i=0;i<(coarse?16:24);i++)bolts.push(makeBolt());// shared by the player's beam rifle and the enemy ace's beam rounds
  // Orient a streak quad along `dir` and turn it about that axis to face the camera.
  function along(mesh,center,dir,length,width){mesh.position.copy(center);forward.copy(dir).normalize();const view=tmp.copy(camera.position).sub(center).normalize(),side=tmp2.crossVectors(forward,view);
   // A round flying straight at (or away from) the camera makes forward x view
   // vanish. The old fallback side (1,0,0) is itself parallel to the round
   // whenever it flies along +-X, so the frame collapsed (zero normal) and the
   // quad lost its orientation for that frame. Derive the fallback from an
   // axis far from the flight direction instead; the cone is the original
   // 1e-6 (about 0.06 degrees, where the streak is seen end-on and is a
   // sub-centimetre sliver), so nothing outside it changes. Wider cones and
   // blends were measured in the live loop and popped or rolled more than
   // the original, so they were rejected.
   if(side.lengthSq()<1e-6){side.crossVectors(forward,Math.abs(forward.y)<.9?UP:XAXIS);if(side.lengthSq()<1e-6)side.set(0,0,1)}
   side.normalize();normal.crossVectors(side,forward).normalize();
   basis.makeBasis(side,forward,normal);mesh.quaternion.setFromRotationMatrix(basis);mesh.scale.set(width,length,1)}
  // Ordinary bullets and bazooka/cannon rounds use one camera-facing textured
  // quad from a shared pool. Guided missiles keep their authored 3D silhouette.
  const projectilePool=[];for(let i=0;i<(coarse?120:160);i++){const mesh=new T.Mesh(plane,add(tex.trace_02,0xffffff));mesh.visible=false;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;mesh.renderOrder=4;scene.add(mesh);projectilePool.push({mesh,free:true})}
  let fleetTrace;
  function acquireTracer(){
   const shot=acquireShot();
   if(!shot)return null;
   fleetTrace??=tracer(T,12,1.65);
   shot.original=shot.mesh.material;
   shot.mesh.geometry=fleetTrace.geometry;
   shot.mesh.material=fleetTrace.material;
   return shot;
  }
  function acquireShot(color=0xffd37c){const shot=projectilePool.find(x=>x.free);if(!shot)return null;shot.free=false;shot.mesh.visible=true;shot.mesh.material.color.set(color);return shot}
  function orientShot(shot,pos,dir,length=2.2,width=.28){if(!shot)return;
   if(shot.original){
    shot.mesh.position.copy(pos);
    shot.mesh.scale.set(1,1,1);
    shot.mesh.quaternion.setFromUnitVectors(UP,forward.copy(dir).normalize());
    return;
   }
   const d=forward.copy(dir).normalize(),center=tmp3.copy(pos).addScaledVector(d,-length*.45);along(shot.mesh,center,d,length,width)}
  function releaseShot(shot){if(!shot)return false;if(shot.original){shot.mesh.geometry=plane;shot.mesh.material=shot.original;shot.original=null}shot.free=true;shot.mesh.visible=false;return true}
  // Sprites for flashes and sparks.
  const pool=[];for(let i=0;i<(coarse?18:30);i++){const s=new T.Sprite(spriteMat(tex.muzzle_01,0xffffff));s.visible=false;s.renderOrder=4;s.frustumCulled=false;scene.add(s);pool.push({s,life:0,max:1,size:1,grow:0})}
  let next=0;function sprite(map,pos,size,life,color,rotation,grow=0){const p=pool[next];next=(next+1)%pool.length;p.s.material.map=map;p.s.material.color.set(color);p.s.material.rotation=rotation;p.s.material.opacity=1;p.s.position.copy(pos);p.s.scale.set(size,size,1);p.s.visible=true;p.life=p.max=life;p.size=size;p.grow=grow;return p}
  // Each wielding hand gets independent, lazily allocated blade particles.
  // This keeps paired boss weapons lit without allocating anything per frame.
  const saberChannels=new Map(),maxSaberChannels=coarse?8:16,particlesPerSaber=coarse?6:8,
   saberParticleMaterials=[spriteMat(tex.spark_02,0xffa9e5),spriteMat(tex.star_05,0xffe1f7)],
   beamAxis=new T.Vector3(),beamSide=new T.Vector3(),beamUp=new T.Vector3(),beamView=new T.Vector3(),beamCenter=new T.Vector3();
  for(const material of saberParticleMaterials)material.depthTest=true;
  function createSaberChannel(owner){
   if(saberChannels.size>=maxSaberChannels)return null;
   // The equipped weapon owns the continuous blade, including in the viewer.
   // This channel supplies only the small sparks; do not draw a second blade.
   const particles=[];for(let i=0;i<particlesPerSaber;i++){const s=new T.Sprite(saberParticleMaterials[i%2]);s.visible=false;s.frustumCulled=false;s.renderOrder=8;scene.add(s);particles.push({s,phase:i/particlesPerSaber,orbit:i*2.399})}
   const channel={owner,active:false,particles,time:0,hilt:new T.Vector3(),tip:new T.Vector3()};saberChannels.set(owner,channel);return channel;
  }
  function saberBeam(owner,hilt,tip,dt=0){
   if(typeof owner!=='string'||!owner)return 0;
   let channel=saberChannels.get(owner);if(!hilt||!tip||hilt.distanceToSquared(tip)<.01){hideSaberBeam(owner);return 0}
   channel||=createSaberChannel(owner);if(!channel)return 0;
   channel.time+=Math.max(0,Math.min(.08,Number.isFinite(dt)?dt:0));channel.hilt.copy(hilt);channel.tip.copy(tip);beamAxis.copy(tip).sub(hilt);beamAxis.normalize();beamCenter.copy(hilt).add(tip).multiplyScalar(.5);channel.active=true;beamView.copy(camera.position).sub(beamCenter).normalize();beamSide.crossVectors(beamAxis,beamView);if(beamSide.lengthSq()<1e-6)beamSide.set(1,0,0);beamSide.normalize();beamUp.crossVectors(beamAxis,beamSide).normalize();
   let active=0;for(let i=0;i<channel.particles.length;i++){const p=channel.particles[i],phase=(p.phase+channel.time*(.9+(i%3)*.3))%1,angle=channel.time*(4.5+(i%4)*.4)+p.orbit,radius=.055+.025*Math.sin(channel.time*5+i*1.7),pulse=.5+.5*Math.sin(channel.time*11+i*2.3);p.s.position.copy(hilt).lerp(tip,phase).addScaledVector(beamSide,Math.cos(angle)*radius).addScaledVector(beamUp,Math.sin(angle)*radius);const size=.14+.10*pulse;p.s.scale.set(size,size*(i%3===0?1.65:1.2),1);p.s.visible=true;active++}return active;
  }
  function hideSaberBeam(owner){const channel=saberChannels.get(owner);if(!channel)return false;channel.active=false;for(const p of channel.particles)p.s.visible=false;return true}
  function saberBeamState(){const active=[...saberChannels.values()].filter(c=>c.active);return{capacity:maxSaberChannels,activeBlades:active.length,activeParticles:active.reduce((n,c)=>n+c.particles.filter(p=>p.s.visible).length,0),owners:active.map(c=>c.owner).sort(),blades:active.map(c=>({owner:c.owner,hilt:c.hilt.toArray(),tip:c.tip.toArray(),samples:c.particles.filter(p=>p.s.visible).slice(0,3).map(p=>p.s.position.toArray())}))}}
  // The screen-space angle of a direction at a point (so a flash or a spark points along the barrel on screen).
  function screenAngle(pos,dir){const a=pos.clone().project(camera),b=pos.clone().add(dir).project(camera);return Math.atan2(b.y-a.y,(b.x-a.x)*(camera.aspect||1))-Math.PI/2}
  const dummy=new T.Object3D(),zero=new T.Matrix4().makeScale(0,0,0);
  const scorches=new T.InstancedMesh(plane,new T.MeshBasicMaterial({map:tex.scorch_02,color:0x000000,transparent:true,opacity:.78,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),coarse?24:40);
  scorches.userData.max=scorches.count;for(let i=0;i<scorches.count;i++)scorches.setMatrixAt(i,zero);scorches.frustumCulled=false;scorches.visible=false;scorches.renderOrder=1;scene.add(scorches);let scorchNext=0,scorchUsed=0;
  const MUZZLES=['muzzle_01','muzzle_02','muzzle_03','muzzle_04','muzzle_05'],SPARKS=['spark_01','spark_02','spark_03','spark_04'];
  return {tex,artState:()=>({...art.state,missing:NAMES.filter(n=>!tex[n].image).length}),retryArt:()=>art.retry(),
   // A beam-rifle round. Returns a handle for orient()/release().
   acquireBolt(color=0x8affc8){const b=bolts.find(x=>x.free);if(!b)return null;b.free=false;b.g.visible=true;b.streak.material.color.set(color);return b},
   orient(b,pos,dir,length=12){if(!b)return;const d=dir.clone().normalize(),c=pos.clone().addScaledVector(d,-length*.45);along(b.streak,c,d,length,4.2);along(b.core,c,d,length*.85,2);b.head.position.copy(pos);const k=1+.12*Math.sin(performance.now()*.05);b.head.scale.set(3*k,3*k,1)},
   releaseBolt(b){if(b){b.free=true;b.g.visible=false}},
   acquireTracer,acquireShot,orientShot,releaseShot,
   projectileState(){const active=projectilePool.filter(x=>!x.free).length;return{capacity:projectilePool.length,active,drawCalls:active}},
   spriteState(){const active=pool.filter(p=>p.s.visible).length;return{capacity:pool.length,active}},
   saberBeam,hideSaberBeam,saberBeamState,
   // Muzzle flash: kind 'mg' small and quick, 'beam' a green flare, 'cannon' / 'shotgun' big.
   flash(pos,dir,kind='mg'){const n=MUZZLES[Math.floor(Math.random()*MUZZLES.length)],rot=screenAngle(pos,dir);
    if(kind==='beam'){sprite(tex.star_05,pos,2.6,.09,0x9affd2,0,6);sprite(tex.muzzle_02,pos.clone().addScaledVector(dir,.8),2.4,.07,0x9affd2,rot)}
    else{const size=kind==='cannon'?5.2:kind==='shotgun'?3.6:2;sprite(tex[n],pos.clone().addScaledVector(dir,size*.3),size,kind==='mg'?.05:.09,0xffd59a,rot);sprite(tex.star_05,pos,size*.8,.05,0xffc070,0,4)}},
   // A short glowing flash at a point (replaces per-hit glow spheres; uses the shared sprite pool).
   glow(pos,size=2.5,life=.15,color=0xffffff){sprite(tex.star_05,pos,size,life,color,0,6);sprite(tex.flare_01||tex.star_05,pos,size*.7,life*.8,0xffffff,0,0)},
   // A crackle of electric sparks.
   sparks(pos,scale=1,color=0xa8ffe0){for(let i=0;i<2;i++)sprite(tex[SPARKS[Math.floor(Math.random()*SPARKS.length)]],pos,(2+Math.random()*1.5)*scale,.1+Math.random()*.04,color,Math.random()*Math.PI*2,2);sprite(tex.star_05,pos,1.8*scale,.06,0xffffff,0,8)} /* 2027-01-01 top-3: shorter sparks, smaller white core */,
   // Arcs crawling round a charging muzzle (k 0..1); call every frame while charging.
   arcs(pos,k){if(Math.random()<.35+.5*k)sprite(tex[SPARKS[Math.floor(Math.random()*SPARKS.length)]],pos.clone().add(new T.Vector3((Math.random()-.5)*.6,(Math.random()-.5)*.6,(Math.random()-.5)*.6)),(.8+1.8*k)*(.7+Math.random()*.6),.05+Math.random()*.05,k>=1?0xeafff6:0x7dffbe,Math.random()*Math.PI*2)},
   // Ground scorch marks left where a machine or facility was destroyed (its wreck is removed inside the final blast). One instanced draw for all of them.
   scorch(pos,radius,ground){if(!scorches)return;const i=scorchNext;scorchNext=(scorchNext+1)%scorches.count;dummy.position.set(pos.x,ground+.06+i*.0004,pos.z);dummy.rotation.set(-Math.PI/2,0,Math.random()*Math.PI*2);dummy.scale.set(radius*2,radius*2,1);dummy.updateMatrix();scorches.setMatrixAt(i,dummy.matrix);scorches.instanceMatrix.needsUpdate=true;scorches.count=Math.max(scorches.count,0);scorches.visible=true;scorchUsed=Math.min(scorches.userData.max,scorchUsed+1)},
   // 2026-11-28 user: no effect from the fight shows in a story scene (sparks, muzzle flashes, puffs).
   clearSprites(){for(const p of pool){p.s.visible=false;p.life=0}},
   clearScorch(){if(!scorches)return;for(let i=0;i<scorches.userData.max;i++)scorches.setMatrixAt(i,zero);scorches.instanceMatrix.needsUpdate=true;scorches.visible=false;scorchNext=0;scorchUsed=0},
   along,
   tick(dt){for(const p of pool){if(!p.s.visible)continue;p.life-=dt;if(p.life<=0){p.s.visible=false;continue}const k=p.life/p.max;p.s.material.opacity=k;const s=p.size*(1+p.grow*(1-k)*.25);p.s.scale.set(s,s,1)}},
   reset(){for(const b of bolts){b.free=true;b.g.visible=false}for(const p of pool){p.s.visible=false;p.life=0}for(const channel of saberChannels.values())hideSaberBeam(channel.owner);this.clearScorch()}};
 }
 return {create,NAMES,tracer};
});
