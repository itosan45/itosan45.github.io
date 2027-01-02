/* Explosions drawn from effect art (2026-10-31 user: rebuild the explosions with the image effects, without making them heavier).
   Art: Kenney "Particle Pack" 1.1, CC0 (assets/fx/kenney/License.txt), packed once into one 4x4 atlas (blast_atlas.png: luminance + alpha).
   Two instanced draws in total, whatever the number of explosions: fire/flash/sparks (additive) and smoke/debris (normal blending).
   Every particle is a camera-facing quad turned in the vertex shader, so no matrices are rebuilt per camera. Capacity is fixed and
   created once (smaller on phones); when it is full the oldest particle is replaced, so a busy moment never grows the cost. No lights. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ExplosionSprites=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 // Atlas cells (4x4): the order blast_atlas.png was packed in.
 const CELLS={fire:[0,1],flame:[2,3],smoke:[4,5,6,7,8,9,15],flash:10,ring:11,debris:12,spark:13,glow:14};
 const clamp=n=>Math.max(0,Math.min(1,n));
 // Fire colour over a particle's life (0 just lit .. 1 gone): white-yellow -> orange -> deep red.
 const FIRE=[[1,.95,.78],[1,.62,.22],[.85,.26,.06],[.35,.08,.02]];
 function fireColor(k,out){const f=clamp(k)*3,i=Math.min(2,Math.floor(f)),m=f-i,A=FIRE[i],B=FIRE[i+1];out[0]=A[0]+(B[0]-A[0])*m;out[1]=A[1]+(B[1]-A[1])*m;out[2]=A[2]+(B[2]-A[2])*m;return out}
 // The particles one explosion makes, by size class; plain data so it can be tested without a renderer.
 function plan(size=1,{final=false,linger=false,coarse=false}={}){const s=Math.max(.3,size),k=coarse?.55:1,n=v=>Math.max(1,Math.round(v*k));
  return {flash:1,ring:final||s>=1?1:0,glow:final?1:0,fire:n((final?9:4)+2*Math.min(2,s)),flame:n(final?5:s>=.8?2:0),sparks:n(final?6:3),smoke:n(((final?8:3)+(linger?3:0))*.65),debris:n(final?5:s>=.8?2:0)}}
 /* 2026-12-22 読み込み残り④: the blast atlas used plain TextureLoader.load (the game passes no map, so this was the path every in-game blast took);
    a stalled or failed request left the atlas blank for the visit and it was never asked again. It now goes through the shared stall guard and is asked
    again a few times. The texture is the same object the two banks' shaders hold, and gets its picture when it arrives. Nothing waits for it. */
 const ATLAS_RETRY_MS=[3000,9000,20000];
 /* Beck 12/22 (#689, same pattern): after the last retry the atlas stayed blank for the visit. retryArt() starts a fresh series when it has failed;
    the game calls it when a stage is entered (game-world.js applyStageWorld, added with the effect images). */
 function loadAtlas(T,tex,url){const state={status:'loading',tries:0};let timer=null;if(typeof document==='undefined'){state.status='idle';return {state,retry:()=>{}}}
  const get=async attempt=>{let blob=null;state.tries++;state.status='loading';try{const {stallFetch}=await import('./asset-stall-load.mjs?v=1');blob=URL.createObjectURL(new Blob([await stallFetch(url)],{type:'image/png'}));
    tex.image=await new T.ImageLoader().loadAsync(blob);tex.needsUpdate=true;state.status='ready'}
   catch(e){state.status='failed';console.warn('Blast atlas not loaded; asking again',e);const wait=globalThis.ASSET_RETRY_MS||ATLAS_RETRY_MS;if(attempt<wait.length)timer=setTimeout(()=>get(attempt+1),wait[attempt])}
   finally{if(blob)URL.revokeObjectURL(blob)}};
  get(0);return {state,retry:()=>{if(state.status==='failed'&&!tex.image){clearTimeout(timer);get(0)}}}}
 function create(T,scene,{url='./assets/fx/kenney/blast_atlas.png',coarse=false,map=null,space=null,ground=null}={}){const inSpace=()=>{try{return !!(typeof space==='function'?space():space)}catch(_){return false}},groundKind=()=>{try{return typeof ground==='function'?ground():ground}catch(_){return null}};
  const tex=map||new T.Texture();tex.colorSpace=T.NoColorSpace;tex.generateMipmaps=true;const art=map?{state:{status:'given',tries:0},retry:()=>{}}:loadAtlas(T,tex,url);
  const VS=`attribute vec4 aSprite; attribute vec4 aTint; varying vec2 vUv; varying vec4 vTint;
   void main(){float s=length(instanceMatrix[0].xyz);float r=aSprite.y;vec2 p=mat2(cos(r),sin(r),-sin(r),cos(r))*position.xy*s;vec4 c;
    if(aSprite.z>.5){vec4 w=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);w.xz+=p;c=viewMatrix*w;}
    else{c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);c.xy+=p;}
    float cell=aSprite.x;vUv=(vec2(mod(cell,4.),3.-floor(cell/4.))+uv)/4.;vTint=aTint;gl_Position=projectionMatrix*c;}`;
  const bank=(additive,cap)=>{const geo=new T.PlaneGeometry(1,1),sprite=new T.InstancedBufferAttribute(new Float32Array(cap*4),4),tint=new T.InstancedBufferAttribute(new Float32Array(cap*4),4);sprite.setUsage(T.DynamicDrawUsage);tint.setUsage(T.DynamicDrawUsage);geo.setAttribute('aSprite',sprite);geo.setAttribute('aTint',tint);
   const mat=new T.ShaderMaterial({uniforms:{map:{value:tex}},vertexShader:VS,transparent:true,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending,toneMapped:false,
    fragmentShader:additive?'uniform sampler2D map; varying vec2 vUv; varying vec4 vTint; void main(){vec4 t=texture2D(map,vUv);float a=t.a*vTint.a;if(a<.004)discard;gl_FragColor=vec4(vTint.rgb*(.45+.85*t.r),a);}'
     :'uniform sampler2D map; varying vec2 vUv; varying vec4 vTint; void main(){vec4 t=texture2D(map,vUv);float a=t.a*vTint.a;if(a<.004)discard;gl_FragColor=vec4(vTint.rgb*(.5+.7*t.r),a);}'});
   const mesh=new T.InstancedMesh(geo,mat,cap);mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=additive?6:5;mesh.name=additive?'blast fire sprites':'blast smoke sprites';scene.add(mesh);return {mesh,sprite,tint,cap,live:[]}};
  const fire=bank(true,coarse?90:160),smoke=bank(false,coarse?60:110),dummy=new T.Object3D(),col=[0,0,0],rnd=Math.random;
  function add(b,p){if(b.live.length>=b.cap)b.live.shift();b.live.push(p);return p}
  // One particle: kind decides colour and motion; pos is copied.
  function part(kind,pos,size,life,{vel=null,grow=1,cell=0,spin=0,alpha=1,delay=0,gravity=0,rot=null,flat=false,tint=null}={}){const b=kind==='smoke'||kind==='debris'||kind==='dust'||kind==='wake'||kind==='spray'||kind==='mist'||kind==='ripple'?smoke:fire;
   return add(b,{kind,x:pos.x,y:pos.y,z:pos.z,vx:vel?vel.x:0,vy:vel?vel.y:0,vz:vel?vel.z:0,size:size*(.82+rnd()*.36),grow:grow*(.85+rnd()*.3),life:life+delay,max:life,delay,cell,rot:rot===null?rnd()*Math.PI*2:rot,spin:spin*(.6+rnd()*.8),alpha:alpha*(.8+rnd()*.35),gravity,seed:rnd(),flat,tint})}
  // Terrain dust palette by stage map: sand is pale and warm, snow throws white-blue powder, foundry ash is dark,
  // harbour concrete is wet grey, cave dust is dark brown. One shared pool, only the tint changes.
  const DUST_TINT={'desert-outpost':[.78,.64,.42],'snow-communications':[.92,.96,1],'ridge-relay':[.55,.47,.36],'night-foundry':[.3,.29,.28],'aktau-harbor':[.42,.45,.46],'cave-hangar':[.36,.31,.25],'river-city':[.52,.52,.5],'saryshagan-silos':[.62,.58,.48]};
  const dustTint=()=>DUST_TINT[groundKind()]||[.5,.44,.36];
  const pick=a=>a[Math.floor(rnd()*a.length)],dir=(h=1)=>{const a=rnd()*Math.PI*2,u=rnd()*2-1,r=Math.sqrt(1-u*u);return {x:Math.cos(a)*r,y:Math.abs(u)*h+(1-h)*u,z:Math.sin(a)*r}};
  // An explosion of `size` (about 1 = a mech-sized blast) at `pos`.
  function explode(pos,size=1,opts={}){const s=Math.max(.3,size),n=plan(s,{...opts,coarse}),final=!!opts.final,vac=opts.space!==undefined?!!opts.space:inSpace();
   part('flash',pos,(final?14:7)*s,final?.2:.12,{cell:CELLS.flash,grow:1.4,tint:vac?[.82,.9,1]:null});
   if(n.glow)part('glow',pos,(vac?11:18)*s,.7,{cell:CELLS.glow,alpha:vac?.18:.55,grow:1.3,tint:vac?[.55,.7,1]:null});
   if(n.ring)part('ring',pos,4*s,vac?(final?.6:.42):(final?.45:.3),{cell:CELLS.ring,grow:vac?(final?6.5:5):(final?7:5),alpha:vac?.13:.8,tint:vac?[.75,.85,1]:null});
   if(!vac&&final)part('ripple',{x:pos.x,y:pos.y-2.2*s,z:pos.z},7*s,.8,{cell:CELLS.ring,grow:3.4,alpha:.34,flat:true,tint:dustTint()});
   for(let i=0;i<n.fire;i++){const d=dir(vac?0:.6),r=(final?2.4:1.2)*s*rnd();part('fire',{x:pos.x+d.x*r,y:pos.y+d.y*r*(vac?1:.7),z:pos.z+d.z*r},(final?7:3.4)*s*(.6+rnd()*.6),((final?.75:.45)+rnd()*.3)*(vac?.8:1),{cell:pick(CELLS.fire),grow:vac?2.3:1.9,spin:(rnd()-.5)*1.5,vel:vac?{x:d.x*6*s,y:d.y*6*s,z:d.z*6*s}:{x:d.x*3*s,y:(1.5+rnd()*2.5)*s,z:d.z*3*s},delay:i<3?0:rnd()*(final?.25:.1)})}
   // Ground flames rise; in vacuum use an isotropic 3D velocity with no preferred vertical direction.
   for(let i=0;i<n.flame;i++){const d=dir(vac?0:1),speed=7*s;const vel=vac?{x:d.x*speed,y:d.y*speed,z:d.z*speed}:{x:d.x*speed,y:(4+rnd()*6)*s,z:d.z*speed};part('flame',pos,(final?4:2.6)*s*(.7+rnd()*.5),.35+rnd()*.25,{cell:pick(CELLS.flame),grow:1.5,vel,rot:0})}
   for(let i=0;i<n.sparks;i++){const d=dir(vac?0:.8);part('spark',pos,(1+rnd())*s,(.25+rnd()*.2)*(vac?2.2:1),{cell:CELLS.spark,vel:vac?{x:d.x*24*s,y:d.y*24*s,z:d.z*24*s}:{x:d.x*18*s,y:(d.y*14+4)*s,z:d.z*18*s},gravity:vac?0:20,spin:(rnd()-.5)*8})}
   for(let i=0;i<(vac?Math.ceil(n.smoke/3):n.smoke);i++){const d=dir(vac?0:.5),r=1.6*s*rnd();part('smoke',{x:pos.x+d.x*r,y:pos.y+(vac?d.y*r:.4*s),z:pos.z+d.z*r},(final?7.5:4)*s*(.7+rnd()*.5),((opts.linger?3.6:2)+rnd()*1.2)*(vac?.55:1),{cell:pick(CELLS.smoke),grow:2.2,spin:(rnd()-.5)*.6,alpha:(final?.9:.72)*(vac?.6:1),vel:vac?{x:d.x*4*s,y:d.y*4*s,z:d.z*4*s}:{x:d.x*1.6*s,y:(1.6+rnd()*2)*s,z:d.z*1.6*s},delay:.08+rnd()*.25})}
   for(let i=0;i<n.debris;i++){const d=dir(vac?0:.9);part('debris',pos,(.8+rnd()*.9)*s,(.9+rnd()*.5)*(vac?1.8:1),{cell:CELLS.debris,vel:vac?{x:d.x*15*s,y:d.y*15*s,z:d.z*15*s}:{x:d.x*12*s,y:(6+rnd()*9)*s,z:d.z*12*s},gravity:vac?0:24,spin:(rnd()-.5)*6})}
  }
  // A small hit burst (impacts, crippled parts): a flash, a few sparks and a puff.
  function puff(pos,size=.5){const s=Math.max(.2,size);part('flash',pos,4*s,.08,{cell:CELLS.flash});part('fire',pos,2.2*s,.28,{cell:pick(CELLS.fire),grow:1.6});for(let i=0;i<(coarse?2:3);i++){const d=dir(.8);part('spark',pos,.9*s,.2+rnd()*.15,{cell:CELLS.spark,vel:{x:d.x*14*s,y:(d.y*10+3)*s,z:d.z*14*s},gravity:20})}part('smoke',pos,2.4*s,1+rnd()*.6,{cell:pick(CELLS.smoke),grow:2,alpha:.45,vel:{x:0,y:1.5*s,z:0},delay:.05})}
  // Ground dust kicked up by a heavy footfall: a low brown puff that spreads and settles.
  // Landing ring (2026-11-08): low puffs pushed out along the ground in a ring, more and wider for a harder landing (k 0..1).
  function landDust(pos,k=.5){const n=coarse?6:10,s=.7+.8*k,off=rnd()*Math.PI*2,tint=dustTint();part('ripple',{x:pos.x,y:pos.y+.12,z:pos.z},4.5*s,.65,{cell:CELLS.ring,grow:2.6,alpha:.55+.16*k,flat:true,tint});for(let i=0;i<n;i++){const a=off+i/n*Math.PI*2+(rnd()-.5)*.55,r=1.1+rnd()*1.3,c=Math.cos(a),z=Math.sin(a),sp=(6+9*k)*(.65+rnd()*.7);part('dust',{x:pos.x+c*r,y:pos.y+.25+rnd()*.5,z:pos.z+z*r},3.4*s*(.7+rnd()*.7),.85+rnd()*.45,{cell:pick(CELLS.smoke),grow:2.1,alpha:.55+.15*k,vel:{x:c*sp,y:.4+rnd()*.9,z:z*sp},spin:(rnd()-.5)*.8,tint})}}
  // Skid-stop: puffs thrown forward off the planted feet when a boost dash stops hard. dir = direction of travel (x,z).
  // A dash wake (2026-12-10): a wide, dense plume that stays in the air behind a machine moving fast on the ground; dir points the way the dust streams (backwards from the travel).
  function wake(pos,dir,k=.5){const n=coarse?3:5;for(let i=0;i<n;i++){const lat=(rnd()-.5)*3.4,back=.8+rnd()*1.6,q={x:pos.x+dir.x*back-dir.z*lat,y:pos.y+.4+rnd()*.8,z:pos.z+dir.z*back+dir.x*lat};
   part('wake',q,4.2+3*k+rnd()*1.5,1.1+rnd()*.5,{cell:pick(CELLS.smoke),grow:2.3,alpha:.62,vel:{x:dir.x*(2.5+4*k)+(rnd()-.5)*1.6,y:.9+rnd()*.6,z:dir.z*(2.5+4*k)+(rnd()-.5)*1.6},spin:(rnd()-.5)*.7,tint:dustTint()})}}
  function skidDust(pos,dir,k=.5){const n=coarse?3:6;for(let i=0;i<n;i++){const side=(i%2?1:-1)*1.3,q={x:pos.x-dir.z*side+dir.x*(.4+rnd()),y:pos.y+.3,z:pos.z+dir.x*side+dir.z*(.4+rnd())};part('dust',q,2.6+1.6*k,.7+rnd()*.3,{cell:pick(CELLS.smoke),grow:2,alpha:.42,vel:{x:dir.x*(5+7*k)+(rnd()-.5)*2,y:.9,z:dir.z*(5+7*k)+(rnd()-.5)*2},spin:(rnd()-.5)*.8,tint:dustTint()})}}
  // Rocket exhaust (broadcast.js, the stage 5 launch): a flame tongue at the nozzle and a slow, long-lived puff that builds a smoke column.
  // `hot` adds the ground-hugging billow of the first seconds off the pad.
  function plume(pos,size=2,hot=false){const s=Math.max(.5,size);part('flame',pos,3.2*s,.32,{cell:pick(CELLS.flame),grow:1.5,vel:{x:0,y:-9*s,z:0},rot:0});
   part('smoke',{x:pos.x+(rnd()-.5)*s,y:pos.y,z:pos.z+(rnd()-.5)*s},4.6*s,11+rnd()*3,{cell:pick(CELLS.smoke),grow:2.6,alpha:.82,spin:(rnd()-.5)*.3,vel:{x:(rnd()-.5)*1.6,y:.5,z:(rnd()-.5)*1.6}});
   if(hot)for(let i=0;i<(coarse?1:2);i++){const a=rnd()*Math.PI*2;part('smoke',{x:pos.x,y:Math.max(1,pos.y-14),z:pos.z},7*s,5+rnd()*2,{cell:pick(CELLS.smoke),grow:2.4,alpha:.72,vel:{x:Math.cos(a)*14,y:1.2,z:Math.sin(a)*14}})}}
  // A rising pillar of fire (stage 11's last silo): fat fire puffs and flame tongues that climb, plus smoke at the top; no flash and no shock ring, so a stack of these
  // reads as one burning column rather than a string of blasts.
  function column(pos,size=2,smoky=false){const s=Math.max(.6,size);
   for(let i=0;i<(coarse?2:3);i++){const d=dir(0);part('fire',{x:pos.x+d.x*s*.45,y:pos.y+rnd()*s*.8,z:pos.z+d.z*s*.45},(3.2+rnd()*2.2)*s,.75+rnd()*.5,{cell:pick(CELLS.fire),grow:1.5,spin:(rnd()-.5)*1.2,vel:{x:d.x*1.4,y:(5+rnd()*7)*s*.6,z:d.z*1.4}})}
   part('flame',pos,(2.6+rnd()*1.6)*s,.55+rnd()*.3,{cell:pick(CELLS.flame),grow:1.35,vel:{x:0,y:(9+rnd()*8)*s*.5,z:0},rot:0});
   if(smoky)part('smoke',{x:pos.x,y:pos.y+s,z:pos.z},(4+rnd()*2)*s,2.8+rnd()*1.2,{cell:pick(CELLS.smoke),grow:2.3,alpha:.78,spin:(rnd()-.5)*.4,vel:{x:(rnd()-.5)*1.5,y:5+rnd()*3,z:(rnd()-.5)*1.5}})}
  // Sea water (2026-11-14 user: the black squad climbs out of the sea, so no sand dust there). spray = droplets that fall back
  // under gravity; mist = a white haze that spreads and drags like dust. Both ride the smoke draw, so no extra draw call.
  // splash: the burst where a machine breaks the surface (k 0..1). drip: water streaming off a body that has just left the
  // sea. wetLand: a soaked machine landing on concrete - a white mist ring and a ring of falling droplets instead of dust.
  function splash(pos,k=.7){const n=coarse?5:9,s=.7+.6*k;
   for(let i=0;i<(coarse?2:3);i++)part('ripple',{x:pos.x+(rnd()-.5)*1.6*s,y:pos.y+.1+i*.05,z:pos.z+(rnd()-.5)*1.6*s},(3.2+i*1.7)*s,1.1+rnd()*.5,{cell:CELLS.ring,grow:2.4,alpha:.9-i*.16,flat:true,tint:[.42,.58,.66],delay:i*.14});
   for(let i=0;i<n;i++){const a=rnd()*Math.PI*2,r=rnd()*2.2*s,c=Math.cos(a),z=Math.sin(a);
    part('spray',{x:pos.x+c*r,y:pos.y+.2,z:pos.z+z*r},(.9+rnd()*1)*s,.8+rnd()*.5,{cell:pick(CELLS.smoke),grow:1.35,alpha:.85,gravity:16,vel:{x:c*(2+rnd()*4)*s,y:(7+rnd()*9)*s,z:z*(2+rnd()*4)*s}})}
   for(let i=0;i<(coarse?2:3);i++){const a=rnd()*Math.PI*2;part('mist',{x:pos.x,y:pos.y+.6,z:pos.z},3.2*s,1.4+rnd()*.6,{cell:pick(CELLS.smoke),grow:2.2,alpha:.4,vel:{x:Math.cos(a)*5*s,y:1.2,z:Math.sin(a)*5*s}})}}
  function drip(pos,size=1){const s=Math.max(.3,size);for(let i=0;i<(coarse?1:2);i++){const d=dir(0);part('spray',{x:pos.x+d.x*1.4*s,y:pos.y,z:pos.z+d.z*1.4*s},.7*s+rnd()*.5,.6+rnd()*.3,{cell:pick(CELLS.smoke),grow:1.3,alpha:.6,gravity:20,vel:{x:d.x*.8,y:-1-rnd()*2,z:d.z*.8}})}}
  function wetLand(pos,k=.5){const n=coarse?6:10,s=.7+.8*k,off=rnd()*Math.PI*2;part('ripple',{x:pos.x,y:pos.y+.1,z:pos.z},5*s,.9,{cell:CELLS.ring,grow:2.8,alpha:.75,flat:true,tint:[.42,.58,.66]});for(let i=0;i<n;i++){const a=off+i/n*Math.PI*2+(rnd()-.5)*.5,c=Math.cos(a),z=Math.sin(a);
    part('mist',{x:pos.x+c*1.6,y:pos.y+.35,z:pos.z+z*1.6},2.2*s,.7+rnd()*.3,{cell:pick(CELLS.smoke),grow:2,alpha:.28+.1*k,vel:{x:c*(6+8*k),y:.5,z:z*(6+8*k)}});
    part('spray',{x:pos.x+c*1.2,y:pos.y+.3,z:pos.z+z*1.2},(.8+rnd()*.6)*s,.5+rnd()*.3,{cell:pick(CELLS.smoke),grow:1.3,alpha:.65,gravity:18,vel:{x:c*(5+5*k),y:3+rnd()*3,z:z*(5+5*k)}})}}
  function dust(pos,size=1){const s=Math.max(.3,size);for(let i=0;i<(coarse?1:2);i++){const d=dir(0);part('dust',{x:pos.x+d.x*.6*s,y:pos.y+.3,z:pos.z+d.z*.6*s},2.2*s,.7+rnd()*.3,{cell:pick(CELLS.smoke),grow:1.9,alpha:.32,vel:{x:d.x*2.5*s,y:.6,z:d.z*2.5*s},spin:(rnd()-.5)*.8,tint:dustTint()})}}
  function colour(p,k){const v=.86+p.seed*.28;switch(p.kind){
   case 'dust':{const t=p.tint||[.42,.36,.28];return [t[0]*v,t[1]*v,t[2]*v,p.alpha*(k<.15?k/.15:1)*(1-k)]}
   case 'wake':{const t=p.tint||[.92,.8,.6];return [Math.min(1,t[0]*1.18)*v,Math.min(1,t[1]*1.18)*v,Math.min(1,t[2]*1.18)*v,p.alpha*(k<.15?k/.15:1)*(1-k)]}
   case 'ripple':{const t=p.tint||[.82,.9,.94];return [t[0],t[1],t[2],p.alpha*(k<.1?k/.1:1)*(1-k)*(1-k)]}
   case 'spray':return [.86,.92,.95,p.alpha*(k<.08?k/.08:1)*(1-k)];
   case 'mist':return [.8,.86,.9,p.alpha*(k<.15?k/.15:1)*(1-k)];
   case 'fire':fireColor(k*.9,col);return [col[0],col[1],col[2],p.alpha*(k<.08?k/.08:1)*(1-k*k)];
   case 'flame':fireColor(.15+k*.8,col);return [col[0],col[1],col[2],p.alpha*(1-k)];
   case 'flash':{const t=p.tint||[1,.93,.78];return [t[0],t[1],t[2],p.alpha*(1-k)*(1-k)]}
   case 'glow':{const t=p.tint||[1,.5,.16];return [t[0],t[1],t[2],p.alpha*(1-k)]}
   case 'ring':{const t=p.tint||[1,.82,.6];return [t[0],t[1],t[2],p.alpha*(1-k)*(1-k)]}
   case 'spark':return [1,.78,.4,1-k];
   case 'debris':return [.16,.14,.12,(1-k*k)];
   default:{const g=(.5-.3*clamp(k*1.6))*v;return [g,g*.97,g*.93,p.alpha*(k<.12?k/.12:1)*(1-k)]}}}
  function draw(b,dt){const live=b.live;for(let i=live.length-1;i>=0;i--){const p=live[i];p.life-=dt;if(p.life<=0)live.splice(i,1)}let n=0;
   for(const p of live){if(p.life>p.max)continue;const age=p.max-p.life,k=age/p.max;p.vy-=p.gravity*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.kind==='smoke'||p.kind==='fire'||p.kind==='dust'||p.kind==='wake'||p.kind==='mist'){const drag=Math.exp(-(p.kind==='smoke'?.9:2.2)*dt);p.vx*=drag;p.vz*=drag;p.vy*=p.kind==='smoke'?Math.exp(-.35*dt):drag}p.rot+=p.spin*dt;
    const size=p.size*(1+(p.grow-1)*(1-(1-k)*(1-k)));dummy.position.set(p.x,p.y,p.z);dummy.scale.setScalar(size);dummy.updateMatrix();b.mesh.setMatrixAt(n,dummy.matrix);
    const c=colour(p,k);b.sprite.setXYZW(n,p.cell,p.rot,p.flat?1:0,0);b.tint.setXYZW(n,c[0],c[1],c[2],Math.max(0,c[3]));n++}
   b.mesh.count=n;b.mesh.visible=n>0;if(n){b.mesh.instanceMatrix.needsUpdate=true;b.sprite.needsUpdate=true;b.tint.needsUpdate=true}}
  return {tex,artState:()=>({...art.state}),retryArt:()=>art.retry(),explode,puff,dust,landDust,skidDust,wake,plume,column,splash,drip,wetLand,
   // 2026-11-28 user: a story scene is its own space; nothing burning from the fight shows in it, nothing from it is left after.
   clear(){fire.live.length=0;smoke.live.length=0;draw(fire,0);draw(smoke,0)},tick(dt){dt=Math.max(0,Math.min(.08,Number(dt)||0));draw(fire,dt);draw(smoke,dt)},
   reset(){for(const b of [fire,smoke]){b.live.length=0;b.mesh.count=0;b.mesh.visible=false}},
   stats:()=>({fire:fire.live.length,smoke:smoke.live.length,capacity:fire.cap+smoke.cap,draws:(fire.mesh.visible?1:0)+(smoke.mesh.visible?1:0)}),
   meshes:[fire.mesh,smoke.mesh]};
 }
 return {CELLS,plan,fireColor,create};
});
