/* Shared, low-poly campaign scenery. No network assets or generated paid models. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.StageScenery=factory()})(globalThis,function(){
 // Space rock from a Meshy GLB (cratered drifter, 4,356 triangles, 1024 textures; docs/design/2026-12-09-asteroid-drifter.md). Loaded once, shared by every stage
 // (never disposed with a stage); until it is ready, or if it fails, the procedural rocks below are used.
 let drift=null,driftLoading=null;
 /* 2026-12-22 旧表示撤去⑤: a failed load is no longer fixed for the tab (driftLoading stayed true, so it was never fetched again and every later
    space stage kept the procedural rocks). prepareDrift() returns true/false, goes through the shared stall guard, and can be asked again; the sortie
    waits for it on stages with asteroid obstacles, so the stage is built with the real rock. */
 function prepareDrift(T){if(drift)return Promise.resolve(true);if(driftLoading)return driftLoading;if(typeof document==='undefined')return Promise.resolve(false);
  driftLoading=(async()=>{try{const [{GLTFLoader},{stallLoad}]=await Promise.all([import('./vendor/loaders/GLTFLoader.js'),import('./asset-stall-load.mjs?v=1')]);const g=await stallLoad(new GLTFLoader(),'./assets/models/asteroid-drifter.glb?v=drifter-1');let m=null;g.scene.updateMatrixWorld(true);g.scene.traverse(o=>{if(o.isMesh&&!m)m=o});if(!m)throw new Error('asteroid-drifter.glb has no mesh');
   const geo=m.geometry.clone();geo.applyMatrix4(m.matrixWorld);geo.computeBoundingBox();const b=geo.boundingBox,c=b.getCenter(new T.Vector3()),sz=b.getSize(new T.Vector3());
   geo.translate(-c.x,-c.y,-c.z);geo.scale(1/Math.max(sz.x,1e-6),1/Math.max(sz.y,1e-6),1/Math.max(sz.z,1e-6));geo.computeBoundingSphere();drift={geo,mat:m.material};return true}
  catch(e){console.warn('Space rock GLB not loaded yet; it will be fetched again',e);return false}finally{driftLoading=null}})();return driftLoading}
 function loadDrift(T){if(!drift)prepareDrift(T);return drift}
 /* 2026-12-22 旧表示撤去⑩: the Earth photo was one TextureLoader.load per tab kept on window; a failed load left an empty texture that later space
    stages took as the map (hasMap=1 with no image). prepareEarth() keeps only a loaded photo, goes through the stall guard, can be asked again,
    and the sortie waits for it on space stages. Until it is ready a stage shows the tint Earth and takes the photo when it arrives. */
 let earthMap=null,earthLoading=null;const earthWaiters=new Set();
 const earthWaiting=()=>earthWaiters.size;
 function prepareEarth(T){if(earthMap)return Promise.resolve(true);if(earthLoading)return earthLoading;if(typeof document==='undefined')return Promise.resolve(false);
  earthLoading=(async()=>{let url=null;try{const {stallFetch}=await import('./asset-stall-load.mjs?v=1');url=URL.createObjectURL(new Blob([await stallFetch('./assets/environment/orbit/earth-blue-marble.jpg')],{type:'image/jpeg'}));
   const t=await new T.TextureLoader().loadAsync(url);t.colorSpace=T.SRGBColorSpace;earthMap=t;for(const f of earthWaiters)f(t);earthWaiters.clear();return true}
  catch(e){console.warn('Earth photo not loaded yet; it will be fetched again',e);return false}finally{if(url)URL.revokeObjectURL(url);earthLoading=null}})();return earthLoading}
 // 2026-12-26 R2 (adopted 2026-12-27: on by default at 250, ?farParts=0 turns it off): in the big shared batches (>1000), thin parts (two short sides <= .3) whose centre is
 // farther than far (250; ?farParts=150 etc. for comparison) from the camera are left out of the drawn instances (fewer triangles), as in the judged mock. Thin ones are moved to the tail
 // once, so only the tail is rewritten, and only after the camera has moved STEP. farTick(null) draws everything again.
 const STEP=10;
 function farParts(T,root,far=250){
  const sets=[];root.updateMatrixWorld(true);
  root.traverse(mesh=>{if(!mesh.isInstancedMesh)return;
   const ribs=mesh.geometry.name==='container-ribs';
   if(!ribs&&mesh.count<=1000)return;
   const n=mesh.count,m=mesh.instanceMatrix.array,c=mesh.instanceColor?.array,base=[],thin=[];
   for(let i=0;i<n;i++){const o=i*16,side=[Math.hypot(m[o],m[o+1],m[o+2]),Math.hypot(m[o+4],m[o+5],m[o+6]),Math.hypot(m[o+8],m[o+9],m[o+10])].sort((a,b)=>a-b);(ribs||side[1]<=.3?thin:base).push(i)}
   if(!thin.length)return;mesh.computeBoundingSphere();// bounds of every part, taken before any is left out
   const mats=new Float32Array(n*16),cols=c?new Float32Array(n*3):null,pos=new Float32Array(thin.length*3),p=new T.Vector3();
   base.concat(thin).forEach((i,k)=>{mats.set(m.subarray(i*16,i*16+16),k*16);cols?.set(c.subarray(i*3,i*3+3),k*3)});
   thin.forEach((i,k)=>{p.fromArray(m,i*16+12).applyMatrix4(mesh.matrixWorld).toArray(pos,k*3)});
   m.set(mats);c?.set(cols);mesh.instanceMatrix.needsUpdate=true;if(c)mesh.instanceColor.needsUpdate=true;
   sets.push({mesh,mats,cols,pos,first:base.length,count:n})});
  const cam=new T.Vector3(),last=new T.Vector3(Infinity,0,0);
  const tick=camera=>{
   if(camera){camera.getWorldPosition(cam);if(cam.distanceToSquared(last)<STEP*STEP)return;last.copy(cam)}else last.set(Infinity,0,0);
   for(const s of sets){const a=s.mesh.instanceMatrix,c=s.mesh.instanceColor;let k=s.first;
    for(let j=0,len=s.pos.length/3;j<len;j++){if(camera){const dx=s.pos[j*3]-cam.x,dy=s.pos[j*3+1]-cam.y,dz=s.pos[j*3+2]-cam.z;if(dx*dx+dy*dy+dz*dz>far*far)continue}
     const from=s.first+j;a.array.set(s.mats.subarray(from*16,from*16+16),k*16);c?.array.set(s.cols.subarray(from*3,from*3+3),k*3);k++}
    s.mesh.count=k;if(k===s.first)continue;
    a.clearUpdateRanges?.();a.addUpdateRange?.(s.first*16,(k-s.first)*16);a.needsUpdate=true;
    if(c){c.clearUpdateRanges?.();c.addUpdateRange?.(s.first*3,(k-s.first)*3);c.needsUpdate=true}}
  };
  tick.sets=sets;return tick;
 }
 function create(T,layout){
  const root=new T.Group();root.name='STAGE-'+layout.map;
  const geometries=new Set(),materials=new Set(),ownedTextures=new Set(),batches=new Map(),colliders=[],space=layout.environment==='space';let disposed=false,fortress=null,earthWaiter=null,quayWaiter=null;
  const driftRock=space?loadDrift(T):null;
  // Only stage-local canvas textures and their clones. Loaded GLB materials stay shared.
  const keepTexture=t=>(ownedTextures.add(t),t);
  const keepG=g=>(geometries.add(g),g),keepM=m=>(materials.add(m),m);
  const cube=keepG(new T.BoxGeometry(1,1,1)),cylinder=keepG(new T.CylinderGeometry(1,1,1,8));
  const palette=space?['#536473','#26394a','#a6bbc4','#121d2b','#788792']:layout.map==='snow-communications'?['#b8c9d2','#7f969f','#e8f0f1','#586e78','#9ab1bb']:layout.map==='cave-hangar'?['#5c564e','#3b3732','#8d857a','#24211e','#6e665c']:layout.map==='saryshagan-silos'?['#8f8c82','#5a574e','#cbc5b4','#3a3935','#7d7767']:layout.map==='night-foundry'?['#3b464e','#222d39','#697b86','#242c33','#614839']:layout.map==='aktau-harbor'?['#8a8d90','#46525b','#c8b9a4','#2f3a42','#71806f']:['#8c9999','#465d66','#c2c9bd','#344a51','#71868b'];
  // Nopperi-7 structure weathering: world-space shader (blotch, rain/rust streaks, panel seams,
  // foot grime) on the shared palette and std materials, so warehouses, cranes, radar walls, tanks
  // and every other prop stop reading as flat colour. No textures, no new draw calls; shapes unchanged.
  const weatherize=(m,strength)=>{if(!strength)return m;m.userData.weather=strength;
   m.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader
     .replace('#include <common>','#include <common>\nvarying vec3 vWpos;varying vec3 vWnorm;')
     .replace('#include <project_vertex>',`#include <project_vertex>
      { vec4 wp4=vec4(transformed,1.0); vec3 on=objectNormal;
        #ifdef USE_INSTANCING
         wp4=instanceMatrix*wp4; on=mat3(instanceMatrix)*on;
        #endif
        wp4=modelMatrix*wp4; vWpos=wp4.xyz; vWnorm=normalize(mat3(modelMatrix)*on); }`);
    sh.fragmentShader=sh.fragmentShader
     .replace('#include <common>',`#include <common>
      varying vec3 vWpos;varying vec3 vWnorm;float gBlotch=0.5;
      float wHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float wNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
       return mix(mix(wHash(i),wHash(i+vec2(1,0)),f.x),mix(wHash(i+vec2(0,1)),wHash(i+vec2(1,1)),f.x),f.y);}`)
     .replace('#include <color_fragment>',`#include <color_fragment>
      { float W=${strength.toFixed(2)};
        vec3 wp=vWpos; float wall=1.0-smoothstep(0.45,0.75,abs(normalize(vWnorm).y));
        float blotch=wNoise(wp.xz*0.10+wp.y*0.06)*0.65+wNoise(wp.xz*0.45-wp.y*0.2)*0.35;
        float grain=wNoise(wp.xz*2.6+wp.y*1.7);
        gBlotch=blotch;
        diffuseColor.rgb*=1.0+W*((blotch-0.5)*0.72+(grain-0.5)*0.20);
        float streak=wNoise(vec2((wp.x+wp.z)*1.35,wp.y*0.10));
        float rust=smoothstep(0.70,0.95,streak)*wall*smoothstep(0.35,0.75,blotch);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.30,0.16,0.08),rust*0.42*W);
        float soot=smoothstep(0.68,0.95,wNoise(vec2((wp.x-wp.z)*0.8+7.0,wp.y*0.07)))*wall;
        diffuseColor.rgb*=1.0-soot*0.30*W;
        float seamY=smoothstep(0.06,0.0,abs(fract(wp.y/2.4)-0.5)-0.44);
        float seamV=smoothstep(0.05,0.0,abs(fract((wp.x+wp.z)/3.1)-0.5)-0.45);
        float seamT=smoothstep(0.05,0.0,abs(fract(wp.x/4.2)-0.5)-0.45)+smoothstep(0.05,0.0,abs(fract(wp.z/4.2)-0.5)-0.45);
        diffuseColor.rgb*=1.0-W*0.28*clamp(wall*max(seamY,seamV)+(1.0-wall)*clamp(seamT,0.0,1.0),0.0,1.0);
        float foot=smoothstep(2.2,0.0,wp.y);
        diffuseColor.rgb*=1.0-foot*(0.30+0.25*blotch)*W;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.23,0.19,0.13),foot*0.35*W);
      }`)
     .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+(gBlotch-0.5)*0.35,0.05,1.0);');
   };
   m.customProgramCacheKey=()=>'sc-weather-'+strength;
   return m};
  const mats=palette.map(color=>keepM(weatherize(new T.MeshStandardMaterial({color,roughness:.86,metalness:.25}),.9)));
  const lights=['#ffb655','#82dbe6','#f7eee0','#ef7251'].map(color=>keepM(new T.MeshBasicMaterial({color,toneMapped:false})));
  function place(geo,mat,x,y,z,w,h,d,rz=0,rx=0,ry=0){const key=geo.uuid+mat.uuid;let b=batches.get(key);if(!b)batches.set(key,b={geo,mat,items:[]});b.items.push([x,y,z,w,h,d,rx,ry,rz])}
  const box=(x,y,z,w,h,d,m=0,rz=0)=>place(cube,typeof m==='number'?mats[m]:m,x,y,z,w,h,d,rz);
  const tube=(x,y,z,r,h,m=1,rx=0)=>place(cylinder,mats[m],x,y,z,r,h,r,0,rx);
  const glow=(x,y,z,w,h,d,color=0)=>box(x,y,z,w,h,d,lights[color]);
  // Ground architecture (see docs/design/2026-10-23-ground-buildings.md). Every part stays inside the authored
  // collision box, so cover, sight lines and walkable roofs are unchanged; only the silhouette and detail change.
  const night=layout.map==='night-foundry',snowy=layout.map==='snow-communications';
  const std=(color,roughness=.88,metalness=.08,extra={})=>{const{weather=.75,...rest}=extra;return keepM(weatherize(new T.MeshStandardMaterial({color,roughness,metalness,...rest}),weather))};
  // Roles reuse the map palette; the few extra materials are created on first use only, keeping each stage
  // within the scenery material budget (one draw call per material and geometry).
  const A={concrete:mats[0],concreteDark:mats[1],trim:mats[2],steelLight:mats[2],clad:mats[0],rib:mats[1],slab:mats[4]};
  const lazy=(key,make)=>Object.defineProperty(A,key,{configurable:true,get(){const m=make();Object.defineProperty(A,key,{value:m});return m}});
  lazy('glass',()=>std(night?'#1d2a33':'#2c3d47',.28,.62,{weather:.2}));lazy('void',()=>std('#161a1b',1,0,{weather:.15}));lazy('steel',()=>std('#4b5558',.55,.7));
  lazy('hazard',()=>std('#c79a3a',.7,.2,{weather:1}));
  // Space hardware weathering (2026-12-14 nopperi 3): one shared procedural plate texture (panel seams,
  // rivets, scorch streaks, rust weep, faded markings) so derelict hulls/trusses stop reading as flat
  // coloured primitives. Canvas only, no transfer cost. Soft blotches only: no per-face colour steps.
  let sharedHullTex=null;const hullTex=()=>{if(sharedHullTex)return sharedHullTex;if(typeof document==='undefined')return null;
   const cv=document.createElement('canvas');cv.width=cv.height=512;const g=cv.getContext('2d'),rr=rand(90210);
   g.fillStyle='#b9bec2';g.fillRect(0,0,512,512);
   for(let i=0;i<220;i++){const v=140+rr()*70;g.fillStyle=`rgba(${v},${v+3},${v+7},${.1+rr()*.22})`;
    g.beginPath();g.ellipse(rr()*512,rr()*512,10+rr()*70,6+rr()*34,rr()*3,0,7);g.fill()}
   for(let i=0;i<46;i++){g.fillStyle=`rgba(${96+rr()*36|0},${66+rr()*24|0},${40+rr()*16|0},${.08+rr()*.2})`; // rust weep
    g.beginPath();g.ellipse(rr()*512,rr()*512,4+rr()*26,8+rr()*44,0,0,7);g.fill()}
   for(let i=0;i<26;i++){const x=rr()*512,y=rr()*300,len=60+rr()*190;const gr=g.createLinearGradient(0,y,0,y+len); // scorch streaks
    gr.addColorStop(0,`rgba(24,22,20,${.08+rr()*.1})`);gr.addColorStop(1,'rgba(24,22,20,0)');g.fillStyle=gr;g.fillRect(x,y,3+rr()*16,len)}
   for(let i=0;i<12;i++){const x=rr()*512,y=rr()*512,r=16+rr()*46;const gr=g.createRadialGradient(x,y,2,x,y,r); // burn blooms
    gr.addColorStop(0,`rgba(18,16,14,${.34+rr()*.3})`);gr.addColorStop(.6,`rgba(52,40,30,${.16+rr()*.14})`);gr.addColorStop(1,'rgba(52,40,30,0)');
    g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
   g.strokeStyle='rgba(38,42,46,.55)';g.lineWidth=2; // panel seams
   for(let x=0;x<=512;x+=86){g.beginPath();g.moveTo(x,0);g.lineTo(x,512);g.stroke()}
   for(let y=0;y<=512;y+=128){g.beginPath();g.moveTo(0,y);g.lineTo(512,y);g.stroke()}
   g.fillStyle='rgba(52,56,60,.8)'; // rivets along the seams
   for(let x=0;x<=512;x+=86)for(let y=10;y<512;y+=26){g.beginPath();g.arc(x+6,y,2.2,0,7);g.fill();g.beginPath();g.arc(x-6,y,2.2,0,7);g.fill()}
   for(let i=0;i<7;i++){g.fillStyle=`rgba(${150+rr()*60|0},${70+rr()*30|0},40,${.2+rr()*.25})`;g.fillRect(rr()*440,rr()*470,26+rr()*54,9+rr()*12)} // faded markings
   for(let i=0;i<7000;i++){const v=96+rr()*110;g.fillStyle=`rgba(${v},${v+2},${v+5},.5)`;g.fillRect(rr()*512,rr()*512,2,2)}
   const tex=keepTexture(new T.CanvasTexture(cv));tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;sharedHullTex=tex;return tex};
  const hullMat=(color,rough,metal,rx,ry)=>{const m=std(color,rough,metal),base=hullTex();
   if(base){const tex=keepTexture(base.clone());tex.repeat.set(rx,ry);tex.needsUpdate=true;m.map=tex;m.bumpMap=tex;m.bumpScale=1.6}return m};
  lazy('hullArmor',()=>hullMat('#77828c',.72,.42,4,2));
  lazy('hullDark',()=>hullMat('#3d454e',.8,.38,3,1));
  lazy('hullSlab',()=>hullMat('#6e7880',.76,.36,4,4));
  lazy('scorch',()=>std('#171412',.98,.05,{weather:.4}));
  lazy('asteroidRock',()=>{const tex=rockTex(),m=std('#6a6055',.97,.02,{vertexColors:true});
   if(tex){m.map=tex;m.bumpMap=tex;m.bumpScale=2.6}return m});
  // Weathering only (2026-12-14): the original rock shapes stay; a shared procedural canvas texture adds
  // low-contrast grime, strata tint, cracks and damp streaks on the surface. No geometry change, no transfer cost.
  // Cave only (2026-12-18, B71): the cave rocks and floor drew map + bump map + anisotropy 4 over a 150 x 900 m floor and ~190 rock instances,
  // which made stage 13 ~58% heavier per frame on the phone profile than before 2026-12-15 (docs/design/2026-12-18-stage13-weight.md).
  // The weathering is already painted into the colour map, so the cave drops the bump map and uses anisotropy 2 (image diff vs. before: mean <= 0.3/255).
  // tools/check/stage_render_cost.py gates the per-stage frame cost so a visual upgrade cannot silently make a stage unplayable again.
  const caveFill=layout.map==='cave-hangar';
  let sharedRockTex=null;const rockTex=()=>{if(sharedRockTex)return sharedRockTex;if(typeof document==='undefined')return null;const cv=document.createElement('canvas');cv.width=cv.height=512;
   // Stronger weathering for the cave only (2026-12-14 user: もっと汚して); other stages keep the milder
   // shared look so snow/ridge rocks do not turn muddy. Every layer is a soft blotch, streak or grain,
   // never a per-face colour step, so facets cannot read as crystal faces.
   const cave=layout.map==='cave-hangar',K=cave?1.9:1;
   const g=cv.getContext('2d'),rr=rand(4242);g.fillStyle=cave?'#a29888':'#b8b0a4';g.fillRect(0,0,512,512);
   for(let i=0;i<46*K;i++){const y=rr()*512,h=6+rr()*30,v=132+rr()*72;g.fillStyle=`rgba(${v},${v*.95|0},${v*.85|0},${.35*K})`;g.beginPath();
    g.moveTo(0,y);for(let x=0;x<=512;x+=32)g.lineTo(x,y+Math.sin(x*.02+i)*5);g.lineTo(512,y+h);g.lineTo(0,y+h);g.fill()}
   for(let i=0;i<260*K;i++){const v=102+rr()*104;g.fillStyle=`rgba(${v},${v*.94|0},${v*.84|0},${(.12+rr()*.2)*K})`;g.beginPath();
    g.ellipse(rr()*512,rr()*512,8+rr()*52,5+rr()*30,rr()*3,0,7);g.fill()}
   if(cave){ // mud-brown dust blotches and a little dull moss in the damp patches
    for(let i=0;i<150;i++){g.fillStyle=`rgba(${96+rr()*40|0},${74+rr()*28|0},${48+rr()*20|0},${.1+rr()*.22})`;g.beginPath();
     g.ellipse(rr()*512,300+rr()*212,10+rr()*46,6+rr()*22,rr()*3,0,7);g.fill()}
    for(let i=0;i<90;i++){g.fillStyle=`rgba(${58+rr()*26|0},${76+rr()*30|0},${44+rr()*18|0},${.08+rr()*.16})`;g.beginPath();
     g.ellipse(rr()*512,rr()*512,6+rr()*30,4+rr()*16,rr()*3,0,7);g.fill()}}
   for(let i=0;i<70*K;i++){const x=rr()*512,y=rr()*340,len=(40+rr()*130)*(cave?1.8:1);const gr=g.createLinearGradient(0,y,0,y+len);
    gr.addColorStop(0,`rgba(44,40,34,${.11*K})`);gr.addColorStop(1,'rgba(44,40,34,0)');g.fillStyle=gr;g.fillRect(x,y,1.5+rr()*(cave?7:4),len)}
   g.strokeStyle=`rgba(36,32,26,${.16*K})`;g.lineWidth=1;
   for(let i=0;i<16*K;i++){g.beginPath();let x=rr()*512,y=rr()*512;g.moveTo(x,y);for(let k=0;k<8;k++){x+=(rr()-.5)*56;y+=rr()*30;g.lineTo(x,y)}g.stroke()}
   for(let i=0;i<9000*K;i++){const v=88+rr()*124;g.fillStyle=`rgba(${v},${v*.95|0},${v*.87|0},.55)`;g.fillRect(rr()*512,rr()*512,2,2)}
   const tex=keepTexture(new T.CanvasTexture(cv));tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(2,1);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=caveFill?2:4;sharedRockTex=tex;return tex};
  lazy('rock',()=>{const tex=rockTex(),m=std(snowy?'#a9b6bc':layout.map==='cave-hangar'?'#4e4840':'#7d6f5e',.97,.02,{vertexColors:true});
   if(tex){m.map=tex;if(!caveFill){m.bumpMap=tex;m.bumpScale=3.4}}return m});
  lazy('groundStain',()=>std('#241f1a',.98,.02,{transparent:true,opacity:.62,weather:0}));
  lazy('sandbag',()=>std('#8a7a56',.98,.01,{vertexColors:true})); // nopperi-9: khaki bags, not black rock
  lazy('sandbag2',()=>std('#77683f',.98,.01,{vertexColors:true}));
  // Same weathered rock for plain geometry without vertex colours (the original pillar shaft box).
  lazy('rockPlain',()=>{const base=rockTex(),m=std(layout.map==='cave-hangar'?'#4e4840':'#7d6f5e',.97,.02);
   // The tall pillar shaft stretches the shared texture into wood grain; repeat it vertically instead.
   if(base){const tex=keepTexture(base.clone());tex.repeat.set(2,4);tex.needsUpdate=true;m.map=tex;if(!caveFill){m.bumpMap=tex;m.bumpScale=3.4}}return m});
  lazy('snow',()=>std('#dde8f1',.9,0,{weather:.5})); // nopperi-10: blue-shadow snow with weathering, not white blobs
  for(const key of ['glassPale'])lazy(key,()=>A.glass);lazy('shutter',()=>A.steel);
  // Industrial weathering (2026-12-14 nopperi 4): shared procedural canvas textures for containers,
  // cladding and poured concrete. Rust weep, soot, grime and faded markings only; the original shapes
  // stay. Canvas only, no transfer cost. Soft blotches/streaks, never per-face colour steps.
  const indTex=(seed,draw)=>{if(typeof document==='undefined')return null;const cv=document.createElement('canvas');cv.width=cv.height=512;
   draw(cv.getContext('2d'),rand(seed));const tex=keepTexture(new T.CanvasTexture(cv));tex.wrapS=tex.wrapT=T.RepeatWrapping;
   tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex};
  const grime=(g,rr,n,alpha)=>{for(let i=0;i<n;i++){const v=70+rr()*90;g.fillStyle=`rgba(${v},${v*.94|0},${v*.86|0},${alpha*(.4+rr())})`;
    g.beginPath();g.ellipse(rr()*512,rr()*512,8+rr()*60,5+rr()*34,rr()*3,0,7);g.fill()}};
  const rustWeep=(g,rr,n,alpha)=>{for(let i=0;i<n;i++){const x=rr()*512,y=rr()*360,len=50+rr()*190;
    const gr=g.createLinearGradient(0,y,0,y+len);gr.addColorStop(0,`rgba(${118+rr()*40|0},${62+rr()*26|0},30,${alpha*(.5+rr())})`);
    gr.addColorStop(1,'rgba(110,60,30,0)');g.fillStyle=gr;g.fillRect(x,y,2+rr()*9,len)}};
  const grain=(g,rr,n)=>{for(let i=0;i<n;i++){const v=60+rr()*140;g.fillStyle=`rgba(${v},${v*.96|0},${v*.9|0},.5)`;g.fillRect(rr()*512,rr()*512,2,2)}};
  let sharedCladTex=null;const cladTex=()=>sharedCladTex??=indTex(2718,(g,rr)=>{
   g.fillStyle='#bcbcbc';g.fillRect(0,0,512,512);
   for(let x=0;x<512;x+=42){const gr=g.createLinearGradient(x,0,x+42,0);
    gr.addColorStop(0,'rgba(36,38,42,.34)');gr.addColorStop(.5,'rgba(255,255,255,.13)');gr.addColorStop(1,'rgba(36,38,42,.34)');
    g.fillStyle=gr;g.fillRect(x,0,42,512)}
   g.strokeStyle='rgba(40,42,46,.5)';g.lineWidth=2;
   for(let y=0;y<=512;y+=170){g.beginPath();g.moveTo(0,y);g.lineTo(512,y);g.stroke()}
   grime(g,rr,170,.15);rustWeep(g,rr,52,.3);
   for(let i=0;i<20;i++){const x=rr()*512,y=rr()*200,len=90+rr()*240;const gr=g.createLinearGradient(0,y,0,y+len); // soot streaks
    gr.addColorStop(0,`rgba(22,22,24,${.12+rr()*.16})`);gr.addColorStop(1,'rgba(22,22,24,0)');g.fillStyle=gr;g.fillRect(x,y,6+rr()*22,len)}
   const foot=g.createLinearGradient(0,360,0,512);foot.addColorStop(0,'rgba(34,30,24,0)');foot.addColorStop(1,'rgba(34,30,24,.6)');
   g.fillStyle=foot;g.fillRect(0,360,512,152);grain(g,rr,7000)});
  let sharedConcTex=null;const concTex=()=>sharedConcTex??=indTex(1618,(g,rr)=>{
   g.fillStyle='#b4b4b2';g.fillRect(0,0,512,512);grime(g,rr,200,.14);
   for(let i=0;i<16;i++){g.fillStyle=`rgba(24,22,20,${.08+rr()*.16})`;g.beginPath(); // oil / damp stains
    g.ellipse(rr()*512,rr()*512,16+rr()*64,10+rr()*36,rr()*3,0,7);g.fill()}
   rustWeep(g,rr,22,.2);
   g.strokeStyle='rgba(34,34,36,.4)';g.lineWidth=1.4;
   for(let i=0;i<12;i++){g.beginPath();let x=rr()*512,y=rr()*512;g.moveTo(x,y);
    for(let k=0;k<7;k++){x+=(rr()-.5)*90;y+=(rr()-.5)*90;g.lineTo(x,y)}g.stroke()}
   grain(g,rr,10000)});
  const texMat=(color,rough,metal,tex,rx,ry,bump=1.8,family='')=>{const m=std(color,rough,metal);m.userData.stageMaterialFamily=family;
   if(tex){const t=keepTexture(tex.clone());t.repeat.set(rx,ry);t.needsUpdate=true;m.map=t;m.bumpMap=t;m.bumpScale=bump}return m};
  lazy('cladW',()=>texMat(night?'#67737e':'#a8aeaf',.82,.22,cladTex(),6,2,1.2,'cladding'));
  lazy('roof',()=>texMat(night?'#c0c9cf':'#98a2a8',.86,.18,cladTex(),8,3,1.7,'cladding')); // nopperi-10: dusk roof reads, not a black slab
  lazy('concQuay',()=>texMat('#7e8286',.95,.03,concTex(),3,42,.7,'concrete'));
  lazy('concPad',()=>texMat('#7a7c76',.95,.03,concTex(),14,16,.7,'concrete'));
  lazy('concW',()=>texMat('#8f9296',.95,.03,concTex(),10,10,.7,'concrete'));
  lazy('concDarkW',()=>texMat('#565e64',.96,.03,concTex(),6,3,.7,'concrete'));
  // City weathering (2026-12-14 nopperi 5): facade panels with rain streaks under the joints,
  // grime and rust weep, a dark foot band; asphalt with patches and cracks. Shapes stay original.
  let sharedFacadeTex=null;const facadeTex=()=>sharedFacadeTex??=indTex(5150,(g,rr)=>{
   g.fillStyle='#c4c4c0';g.fillRect(0,0,512,512);
   for(let px=0;px<512;px+=86)for(let py=0;py<512;py+=128){const v=rr(); // per-panel tone so big walls break up (nopperi-12)
    g.fillStyle=v>.5?`rgba(255,252,240,${(v-.5)*.22})`:`rgba(38,40,42,${(.5-v)*.3})`;g.fillRect(px,py,86,128)}
   grime(g,rr,240,.2);rustWeep(g,rr,34,.3);
   for(let i=0;i<52;i++){const x=rr()*512,y=rr()*300,len=70+rr()*260;const gr=g.createLinearGradient(0,y,0,y+len);
    gr.addColorStop(0,`rgba(36,38,38,${.2+rr()*.28})`);gr.addColorStop(1,'rgba(36,38,38,0)');g.fillStyle=gr;g.fillRect(x,y,3+rr()*15,len)}
   for(let y=0;y<=512;y+=128){const gr=g.createLinearGradient(0,y,0,y+26); // shadow under each floor band
    gr.addColorStop(0,'rgba(30,32,34,.4)');gr.addColorStop(1,'rgba(30,32,34,0)');g.fillStyle=gr;g.fillRect(0,y,512,26)}
   g.strokeStyle='rgba(36,38,40,.8)';g.lineWidth=3;
   for(let x=0;x<=512;x+=86){g.beginPath();g.moveTo(x,0);g.lineTo(x,512);g.stroke()}
   for(let y=0;y<=512;y+=128){g.beginPath();g.moveTo(0,y);g.lineTo(512,y);g.stroke()}
   g.fillStyle='rgba(52,54,56,.75)';
   for(let x=0;x<=512;x+=86)for(let y=12;y<512;y+=42){g.fillRect(x+5,y,3,3);g.fillRect(x-8,y,3,3)}
   const foot=g.createLinearGradient(0,390,0,512);foot.addColorStop(0,'rgba(36,34,30,0)');foot.addColorStop(1,'rgba(36,34,30,.62)');
   g.fillStyle=foot;g.fillRect(0,390,512,122);grain(g,rr,9000)});
  lazy('facades',()=>['#aeb2ac','#9fa8ad','#b3ab97'].map(c=>texMat(c,.9,.05,facadeTex(),5,4,1.6,'facade')));
  lazy('podiumW',()=>texMat('#565c60',.94,.05,facadeTex(),6,1,1.4,'facade'));
  lazy('roofW',()=>texMat('#5c605c',.97,.03,concTex(),5,5,1.1,'concrete'));
  let sharedAsphaltTex=null;const asphaltTex=()=>sharedAsphaltTex??=indTex(777,(g,rr)=>{
   g.fillStyle='#9a9d9c';g.fillRect(0,0,512,512);grime(g,rr,140,.16);
   for(let i=0;i<14;i++){g.fillStyle=`rgba(40,44,46,${.14+rr()*.17})`;g.fillRect(rr()*440,rr()*440,40+rr()*90,30+rr()*70)} // repair patches
   for(let i=0;i<18;i++){g.fillStyle=`rgba(20,20,22,${.16+rr()*.2})`;g.beginPath();
    g.ellipse(rr()*512,rr()*512,14+rr()*56,8+rr()*30,rr()*3,0,7);g.fill()} // oil / damp
   g.strokeStyle='rgba(22,24,26,.75)';g.lineWidth=2;
   for(let i=0;i<16;i++){g.beginPath();let x=rr()*512,y=rr()*512;g.moveTo(x,y);
    for(let k=0;k<8;k++){x+=(rr()-.5)*110;y+=(rr()-.5)*110;g.lineTo(x,y)}g.stroke()}
   grain(g,rr,14000)});
  lazy('asphaltW',()=>texMat('#46525c',.96,.02,asphaltTex(),3,30,.6,'asphalt')); // nopperi-13: cooler, less stretched
  lazy('snowRoad',()=>texMat('#8fa5b1',.95,.02,asphaltTex(),3,36,.5,'asphalt')); // nopperi-13: packed snow carriageway
  lazy('snowTrack',()=>std('#5f707c',.9,.02,{transparent:true,opacity:.42,weather:0}));
  lazy('tyreTrack',()=>std('#10151a',.85,.05,{transparent:true,opacity:.34,weather:0}));
  lazy('sidewalkW',()=>texMat('#9a9c96',.95,.03,concTex(),3,60,.6,'concrete'));
  lazy('rustSteel',()=>texMat('#5d5148',.86,.28,cladTex(),3,2,1.6,'cladding'));
  lazy('fender',()=>std('#191b1c',.98,.02));
  lazy('algae',()=>std('#2e4438',.97,.02));
  // Water (nopperi-8): procedural ripple canvas as map+bump so river/sea stop reading as flat slabs.
  let sharedWaterTex=null;const waterTex=()=>sharedWaterTex??=indTex(2468,(g,rr)=>{
   g.fillStyle='#b9c4c6';g.fillRect(0,0,512,512);
   for(let i=0;i<240;i++){const y=rr()*512,x=rr()*512,len=30+rr()*130,wob=2+rr()*5;
    g.strokeStyle=rr()>.5?`rgba(255,255,255,${.1+rr()*.22})`:`rgba(18,34,40,${.1+rr()*.2})`;g.lineWidth=1+rr()*2.4;
    g.beginPath();g.moveTo(x,y);for(let s=0;s<=4;s++)g.lineTo(x+len*s/4,y+Math.sin(s*1.7+rr()*3)*wob);g.stroke()}
   for(let i=0;i<70;i++){g.fillStyle=`rgba(230,240,242,${.06+rr()*.14})`;g.beginPath();
    g.ellipse(rr()*512,rr()*512,14+rr()*60,3+rr()*8,(rr()-.5)*.3,0,7);g.fill()}
   grain(g,rr,5000)});
  const waterMat=(color,rx,ry)=>{const m=keepM(new T.MeshStandardMaterial({color,roughness:.22,metalness:.25}));
   const t=waterTex();if(t){const c=keepTexture(t.clone());c.repeat.set(rx,ry);c.needsUpdate=true;m.map=c;m.bumpMap=c;m.bumpScale=2.4}return m};
  const lit=lights[night?0:2];
  const part=(m,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>place(cube,m,x,y,z,w,h,d,rz,rx,ry);
  const bagGeo=keepG((()=>{const g=new T.IcosahedronGeometry(.5,1),p=g.attributes.position,c=new Float32Array(p.count*3);
   for(let i=0;i<p.count;i++){const y=p.getY(i);c[i*3]=c[i*3+1]=c[i*3+2]=.82+.3*(y+.5)}g.setAttribute('color',new T.BufferAttribute(c,3));g.computeVertexNormals();return g})()); // nopperi-9: 80-tri sandbag
  const cyl=(m,x,y,z,r,h,rx=0,rz=0)=>place(cylinder,m,x,y,z,r,h,r,rz,rx);
  const rand=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
  // Unit triangular prism (gable roof volume): apex up, ridge along z.
  const prism=keepG((()=>{const g=new T.BufferGeometry(),a=[-.5,-.5],b=[.5,-.5],c=[0,.5],p=[];
   const tri=(u,v,w)=>p.push(...u,...v,...w);const q=(u,v,w,x)=>{tri(u,v,w);tri(u,w,x)};
   const P=(xy,z)=>[xy[0],xy[1],z];tri(P(a,.5),P(b,.5),P(c,.5));tri(P(a,-.5),P(c,-.5),P(b,-.5));
   q(P(a,-.5),P(b,-.5),P(b,.5),P(a,.5));q(P(b,-.5),P(c,-.5),P(c,.5),P(b,.5));q(P(c,-.5),P(a,-.5),P(a,.5),P(c,.5));
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return g})());
  // Faceted rock lumps: a displaced icosahedron, displaced by position hash so shared corners stay closed.
  const rocks=[3,11,29].map(seed=>{const g=new T.IcosahedronGeometry(.5,2),pos=g.attributes.position,r=rand(seed),ph=[...Array(12)].map(()=>r()*6.283),cache=new Map();
   const shape=(x,y,z)=>{let w=0,amp=.55,f=2.6;for(let k=0;k<4;k++){const o=k*3;w+=amp*Math.sin(x*f+ph[o])*Math.sin(y*f+ph[o+1])*Math.sin(z*f+ph[o+2]);amp*=.55;f*=2.1}return 1+.44*w-.14*Math.abs(Math.sin(x*4.6+ph[1])*Math.sin(z*3.8+ph[2]))+.1*Math.sin(y*5.2+ph[0])};
   for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),l=Math.hypot(x,y,z)||1,k=[x,y,z].map(v=>Math.round(v*1e4)).join();if(!cache.has(k))cache.set(k,shape(x/l,y/l,z/l));const s=cache.get(k);pos.setXYZ(i,x*s,y*s*(y>0?.94:1),z*s)}
   // Weathering tint only: a smooth, low-contrast function of position (same value at shared corners, so no
   // crystal facets): faint strata, damp darkening toward the foot. Geometry is the original lump.
   const col=new Float32Array(pos.count*3);
   const caveTint=layout.map==='cave-hangar';
   for(let i=0;i<pos.count;i++){const y=pos.getY(i),x=pos.getX(i),z=pos.getZ(i);
    const strata=(caveTint?.94:.97)+(caveTint?.06:.03)*Math.sin(y*14+seed*2.1+Math.sin(x*5+z*4)*1.2),
     damp=y<-.1?(caveTint?.6:.82)+(caveTint?.4:.18)*((y+.5)/.4):1,v=Math.min(1,strata*damp),
     mud=caveTint&&y<-.25?Math.min(1,(-.25-y)/.25):0; // brown dust/mud toward the foot, cave only
    col[i*3]=v*(1-mud*.08);col[i*3+1]=v*.985*(1-mud*.2);col[i*3+2]=v*.96*(1-mud*.38)}
   g.setAttribute('color',new T.BufferAttribute(col,3));
   g.computeVertexNormals();{const nrm=g.attributes.normal,acc=new Map(); // average normals at shared corners: melted, no crystal facets
    for(let i=0;i<pos.count;i++){const k=[pos.getX(i),pos.getY(i),pos.getZ(i)].map(v=>Math.round(v*1e4)).join(),e=acc.get(k)||[0,0,0];e[0]+=nrm.getX(i);e[1]+=nrm.getY(i);e[2]+=nrm.getZ(i);acc.set(k,e)}
    for(let i=0;i<pos.count;i++){const e=acc.get([pos.getX(i),pos.getY(i),pos.getZ(i)].map(v=>Math.round(v*1e4)).join()),l=Math.hypot(e[0],e[1],e[2])||1;nrm.setXYZ(i,e[0]/l,e[1]/l,e[2]/l)}}
   g.computeBoundingBox();return keepG(g)});
  // Space rocks (2026-12-08: the asteroid read as one big angular low-poly lump). A fine icosphere (1280 faces) shaped by layered
  // low and high frequency waves, a few craters with raised rims and smooth normals, so it reads as a pitted rock, not a gem.
  const asteroidRocks=[5,17,41].map(seed=>{const g=new T.IcosahedronGeometry(.5,7),pos=g.attributes.position,r=rand(seed),ph=[...Array(12)].map(()=>r()*6.283),
   axes=[.88+r()*.24,.8+r()*.3,.88+r()*.24],craters=[...Array(6)].map(()=>{const u=r()*2-1,t=r()*6.283,q=Math.sqrt(1-u*u);return {x:q*Math.cos(t),y:u,z:q*Math.sin(t),rad:.2+r()*.3,depth:.07+r()*.08}}),
   shape=(x,y,z)=>{let w=0,amp=.5,f=1.7;for(let k=0;k<4;k++){const o=k*3;w+=amp*Math.sin(x*f+ph[o])*Math.sin(y*f+ph[o+1])*Math.sin(z*f+ph[o+2]);amp*=.5;f*=2.1}
    let v=1+.34*w;for(const c of craters){const ang=Math.acos(Math.max(-1,Math.min(1,x*c.x+y*c.y+z*c.z))),t=ang/c.rad;if(t<1)v-=c.depth*(1-t*t)*(1-t*t);else if(t<1.35)v+=c.depth*.35*Math.sin((t-1)/.35*Math.PI)}return v},
   cache=new Map(),count=pos.count;
   for(let i=0;i<count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),l=Math.hypot(x,y,z)||1,k=[x,y,z].map(v=>Math.round(v*1e4)).join();if(!cache.has(k))cache.set(k,shape(x/l,y/l,z/l));const m=cache.get(k)*.5;pos.setXYZ(i,x/l*m*axes[0],y/l*m*axes[1],z/l*m*axes[2])}
   g.computeVertexNormals();const nrm=g.attributes.normal,acc=new Map();
   for(let i=0;i<count;i++){const k=[pos.getX(i),pos.getY(i),pos.getZ(i)].map(v=>Math.round(v*1e4)).join(),e=acc.get(k)||[0,0,0];e[0]+=nrm.getX(i);e[1]+=nrm.getY(i);e[2]+=nrm.getZ(i);acc.set(k,e)}
   for(let i=0;i<count;i++){const e=acc.get([pos.getX(i),pos.getY(i),pos.getZ(i)].map(v=>Math.round(v*1e4)).join()),l=Math.hypot(e[0],e[1],e[2])||1;nrm.setXYZ(i,e[0]/l,e[1]/l,e[2]/l)}
   // Weathering tint (2026-12-14): crater floors dark, rims pale, slow brown-grey drift. Smooth function of
   // direction only, so shared corners match and no facet can read as a crystal face.
   const col=new Float32Array(count*3);
   for(let i=0;i<count;i++){const x=pos.getX(i)/axes[0],y=pos.getY(i)/axes[1],z=pos.getZ(i)/axes[2],l=Math.hypot(x,y,z)||1,dx=x/l,dy=y/l,dz=z/l;
    let v=.8+.16*Math.sin(dx*5.3+ph[0])*Math.sin(dy*4.1+ph[1])+.1*Math.sin(dz*7.7+ph[2]);
    for(const c of craters){const ang=Math.acos(Math.max(-1,Math.min(1,dx*c.x+dy*c.y+dz*c.z))),t=ang/c.rad;
     if(t<1)v*=.52+.48*t*t;else if(t<1.4)v*=1+.16*Math.sin((t-1)/.4*Math.PI)}
    v=Math.max(.3,Math.min(1.12,v));col[i*3]=v;col[i*3+1]=v*.94;col[i*3+2]=v*.86}
   g.setAttribute('color',new T.BufferAttribute(col,3));
   g.computeBoundingBox();g.computeBoundingSphere();return keepG(g)});
  // Places a part flush on one face of a w*d footprint centred on (cx,cz). u runs along the face, out is the offset from it.
  // Nopperi-11: snow cap as a shell clipped from the same rock geometry (upper faces only,
  // wobbling snowline), placed with the rock's own transform. The old separate lump sat below
  // the rock top and showed only as white side patches.
  const snowCaps=rocks.map((g,gi)=>{const p=g.attributes.position,n=g.attributes.normal,pos=[],nrm=[];
   for(let t=0;t<p.count;t+=3){let cx=0,cy=0,cz=0;for(let k=0;k<3;k++){cx+=p.getX(t+k);cy+=p.getY(t+k);cz+=p.getZ(t+k)}cx/=3;cy/=3;cz/=3;
    const wob=Math.sin(cx*9+gi*2.7)*Math.sin(cz*7.3-gi*1.9)*.08+Math.sin((cx+cz)*15+gi)*.03;
    if(cy+wob<.29)continue;
    for(let k=0;k<3;k++){pos.push(p.getX(t+k),p.getY(t+k),p.getZ(t+k));nrm.push(n.getX(t+k),n.getY(t+k),n.getZ(t+k))}}
   const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   sg.setAttribute('normal',new T.Float32BufferAttribute(nrm,3));sg.computeBoundingBox();return keepG(sg)});
  function rockMass(cx,cz,w,h,d,seed,cap){
   // Three to four overlapping lumps break the box outline; snow sits on the upper faces only.
   const r=rand(seed),n=3+Math.floor(r()*2);
   for(let i=0;i<n;i++){const s=i?.55+r()*.35:1,lw=w*s,lh=h*(i?.5+r()*.45:1),ld=d*(i?.5+r()*.4:1),x=cx+(i?(r()-.5)*(w-lw):0),z=cz+(i?(r()-.5)*(d-ld):0),ry=r()*6.28;
    const bounds=rocks[i%3].boundingBox,scaleY=lh*1.12/(bounds.max.y-bounds.min.y),baseY=-bounds.min.y*scaleY-lh*(cap?.18:.2);
    place(rocks[i%3],A.rock,x,baseY,z,lw,scaleY,ld,0,0,ry);
    if(cap){place(snowCaps[i%3],A.snow,x,baseY+lh*.012,z,lw*1.02,scaleY*1.01,ld*1.02,0,0,ry); // nopperi-11: shell on the rock top
     // Snow drifted against the foot (2026-11-15 audit: rocks read as floating on bare white snow): buries the pointed base and gives a contact edge.
     place(rocks[(i+2)%3],A.snow,x,-lh*.04,z,lw*1.28,lh*.16,ld*1.28,0,0,ry+1.1)}}
  }
  function roofTop(cx,cz,w,d,y,r,tall){
   // Parapet, roofing, plant room, condensers, water tank, antenna; a billboard frame on some mid-rises.
   for(const f of faces(cx,cz,w,d))f.at(A.concreteDark,0,y+.55,f.len+.4,1.1,-.18,.36);
   part(A.roofW,cx,y+.12,cz,w-.5,.24,d-.5);
   const pw=w*(.28+r()*.12),pd=d*(.24+r()*.1),px=cx+(r()-.5)*(w-pw)*.6,pz=cz+(r()-.5)*(d-pd)*.6;
   part(A.podiumW,px,y+1.9,pz,pw,3.6,pd);part(A.trim,px,y+3.8,pz,pw+.4,.25,pd+.4);
   for(let i=0;i<4;i++)part(A.steel,px+pw/2+.06,y+1.2+i*.45,pz,.08,.22,pd*.6);
   const units=2+Math.floor(r()*3);for(let i=0;i<units;i++){const ux=cx+(r()-.5)*(w-4),uz=cz+(r()-.5)*(d-4);if(Math.abs(ux-px)<pw/2+2&&Math.abs(uz-pz)<pd/2+2)continue;
    part(A.steelLight,ux,y+.85,uz,2.4,1.4,1.6);cyl(A.steel,ux-.55,y+1.6,uz,.5,.12);cyl(A.steel,ux+.55,y+1.6,uz,.5,.12);part(A.steel,ux,y+.18,uz,2.8,.12,2)}
   if(r()>.35){const tx=cx-w/2+3,tz=cz+d/2-3;for(const a of [-1,1])for(const b of [-1,1])part(A.steel,tx+a*.9,y+1.3,tz+b*.9,.15,2.6,.15);cyl(A.steelLight,tx,y+3.3,tz,1.35,2.2)}
   if(tall){cyl(A.steel,cx+w*.3,y+6,cz-d*.3,.14,12);for(const h of [4,7.5,10.5])part(A.steel,cx+w*.3,y+h,cz-d*.3,2.2,.08,.08);glow(cx+w*.3,y+12.1,cz-d*.3,.3,.3,.3,3)}
   else if(r()>.55){const bx=cx+(r()-.5)*w*.3;for(const a of [-1,1])part(A.steel,bx+a*w*.22,y+2.6,cz,.25,5.2,.25);part(A.steel,bx,y+3.4,cz,w*.5,.2,.2);part(A.hazard,bx,y+4.2,cz+.18,w*.5,3,.12)}
   // Background upgrade wave1 (unit I city, 2026-12-29): roof duct run with
   // elbows, parapet railing and skylight slabs, all in existing material
   // batches. No rand draws, so existing roof placements stay put.
   cyl(A.steelLight,cx,y+1.0,cz-d/2+2.2,.42,w*.7,0,Math.PI/2);
   cyl(A.steelLight,cx-w*.35,y+1.0,cz-d/2+4.4,.42,4.4,Math.PI/2);
   cyl(A.steelLight,cx-w*.35,y+.55,cz-d/2+6.6,.42,1.1);
   for(let i=0;i<=8;i++)part(A.steel,cx-w/2+1+i*(w-2)/8,y+1.55,cz+d/2-.5,.07,1.1,.07);
   part(A.steel,cx,y+2.08,cz+d/2-.5,w-1.6,.07,.07);
   for(let i=0;i<3;i++){const sx=cx-w*.28+i*w*.28;
    part(A.glass,sx,y+.75,cz+d*.22,3.4,.12,2.2,.18);
    part(A.steel,sx,y+.35,cz+d*.22,3.2,.7,.14)}
  }
  function tower(cx,cz,w,d,y0,y1,style,r,damaged){
   // Body plus a facade system on all four faces: curtain wall, punched concrete or ribbon windows.
   part(A.facades[Math.abs(Math.round(cx*7+cz*13))%3],cx,(y0+y1)/2,cz,w,y1-y0,d);
   const floors=Math.max(2,Math.round((y1-y0)/3.8)),fh=(y1-y0)/floors;
   const pane=()=>{const v=r();return (damaged&&v<.22)||v<.1?A.void:night&&v>.82?lit:v>.7?A.glassPale:A.glass};
   for(const f of faces(cx,cz,w,d)){const bays=Math.max(2,Math.round(f.len/3.4)),bw=f.len/bays;
    for(let k=0;k<floors;k++){const y=y0+k*fh;
     f.at(A.concreteDark,0,y+.15,f.len+.3,.3,.08,.36);
     if(style==='curtain')f.at(pane(),0,y+fh*.55,f.len-.4,fh*.72,.05,.1);
     else if(style==='ribbon')f.at(pane(),0,y+fh*.6,f.len-1.2,fh*.42,.03,.1);
     else for(let b=0;b<bays;b++){const u=-f.len/2+(b+.5)*bw;f.at(pane(),u,y+fh*.56,bw*.58,fh*.52,.02,.1);f.at(A.trim,u,y+fh*.27,bw*.68,.16,.12,.24)}}
    if(style==='curtain')for(let b=0;b<=bays;b++)f.at(A.trim,-f.len/2+b*bw,(y0+y1)/2,.32,y1-y0,.22,.44);
    else for(const e of [-1,1])f.at(A.concreteDark,e*(f.len/2-.6),(y0+y1)/2,1.2,y1-y0,.12,.24);
    if(damaged&&r()>.5){const u=(r()-.5)*f.len*.6,sy=y0+(y1-y0)*(.3+r()*.5);f.at(A.scorch,u,sy,4+r()*4,5+r()*4,.13,.05)}}
  }
  function building(o){
   const r=rand(Math.round(o.x*73+o.z*131+o.h)),styles=['curtain','punched','ribbon'],style=styles[Math.floor(r()*3)],damaged=r()>.45;
   const podium=Math.min(7,o.h*.24),inset=1.2,tw=o.w-inset*2,td=o.d-inset*2,setback=o.h>27&&r()>.35,split=setback?podium+(o.h-podium)*.68:o.h;
   // Podium: dark base, tall lobby glazing between columns, an entrance canopy on the side facing the road.
   part(A.podiumW,o.x,podium/2,o.z,o.w,podium,o.d);
   for(const f of faces(o.x,o.z,o.w,o.d)){const cols=Math.max(2,Math.round(f.len/5));
    f.at(A.glass,0,podium*.45,f.len-1.2,podium*.62,.04,.1);
    for(let c=0;c<=cols;c++)f.at(A.concrete,-f.len/2+c*f.len/cols,podium/2,.7,podium,.2,.5);
    f.at(A.trim,0,podium-.4,f.len+.2,.8,.12,.36)}
   const roadSide=o.x>0?-1:1,cz=o.z;part(A.trim,o.x+roadSide*(o.w/2+1),podium*.62,cz,2,.3,Math.min(10,o.d*.4));
   for(const e of [-1,1])part(A.steel,o.x+roadSide*(o.w/2+1.7),podium*.31,cz+e*Math.min(4.6,o.d*.18),.2,podium*.62,.2);
   tower(o.x,o.z,tw,td,podium,split,style,r,damaged);
   if(setback){const uw=tw*.74,ud=td*.74;roofTop(o.x,o.z,tw,td,split,r,false);tower(o.x,o.z,uw,ud,split,o.h-1.2,style==='punched'?'ribbon':style,r,damaged);roofTop(o.x,o.z,uw,ud,o.h-1.2,r,true)}
   else roofTop(o.x,o.z,tw,td,o.h-1.2,r,o.h>26);
   if(damaged){
    // Blown-out top corner: exposed slab edges and bent rebar; rubble at the foot of the wall.
    const sx=o.x+(r()>.5?1:-1)*tw*.3,sz=o.z+(r()>.5?1:-1)*td*.3,top=setback?o.h-1.2:o.h-1.2;
    for(let k=0;k<3;k++)part(A.slab,sx,top-k*3.8+.2,sz,tw*.36,.35,td*.36,0,0,(r()-.5)*.25);
    for(let k=0;k<5;k++)cyl(A.steel,sx+(r()-.5)*tw*.3,top+.8,sz+(r()-.5)*td*.3,.05,1.8,(r()-.5)*.8,(r()-.5)*.8);
    for(let k=0;k<6;k++)place(rocks[k%3],A.concreteDark,o.x+(r()-.5)*o.w*.8,.5,o.z+(r()>.5?1:-1)*(o.d/2-1.2),1.5+r()*2.5,1+r()*1.2,1.5+r()*2,0,0,r()*6)}
   // Pavement apron and foot grime so the block meets the street instead of standing on bare ground.
   part(A.sidewalkW,o.x,.07,o.z,o.w+7,.14,o.d+7);
   for(let k=0;k<7;k++)place(cylinder,A.groundStain,o.x+(r()-.5)*(o.w+4),.16,o.z+(r()>.5?1:-1)*(o.d/2+1.6+r()*1.6),2+r()*3.6,.03,1.6+r()*2.6,0,0,r()*6.28);
   // Wall-mounted AC units and a drainpipe on the road face (visual only, inside the authored box depth).
   const fx=o.x+roadSide*(tw/2);
   for(let k=0;k<8;k++){const ay=podium+3+r()*(o.h-podium-5),az=o.z+(r()-.5)*(td-4);
    part(A.steel,fx+roadSide*.4,ay,az,.7,.95,1.5);part(A.void,fx+roadSide*.77,ay,az,.06,.65,1.25);part(A.rustSteel,fx+roadSide*.1,ay-1.6,az,.05,2.2,.5)}
   cyl(A.steel,fx+roadSide*.3,o.h/2,o.z+td/2-.8,.14,o.h);
   // Background upgrade wave1 (unit I city): podium sign band + blade sign
   // (inside the entrance canopy depth), shopfront awnings with lit strips,
   // balconies on the +Z face and a colour accent fin. Existing batches
   // only; variant from position hash, no rand draws.
   const v=Math.abs(Math.round(o.x*7+o.z*13))%3,signM=[A.hazard,A.concreteDark,A.slab][v];
   part(signM,o.x+roadSide*(o.w/2+.14),podium-1.15,o.z,.16,1.5,o.d*.72);
   for(let i=0;i<7;i++)part(A.void,o.x+roadSide*(o.w/2+.24),podium-1.15,o.z-o.d*.3+i*o.d*.1,.06,.8,.5+(i%3)*.35);
   part(signM,o.x+roadSide*(o.w/2+.75),podium+2.6,o.z+o.d/2-1.6,.18,5.4,1.5);
   for(const ay of [podium+4.9,podium+.4])part(A.steel,o.x+roadSide*(o.w/2-.35),ay,o.z+o.d/2-1.6,2.2,.18,.18);
   for(let i=0;i<4;i++){const z=o.z-o.d*.36+i*o.d*.24;
    part(i%2?A.hazard:A.slab,o.x+roadSide*(o.w/2+.85),podium*.58,z,1.7,.1,Math.min(4.2,o.d*.2));
    part(A.glass,o.x+roadSide*(o.w/2+.06),1.7,z,.08,3.2,Math.min(3.9,o.d*.19));
    glow(o.x+roadSide*(o.w/2+.11),2.9,z,.05,.5,Math.min(3.6,o.d*.18),0)}
   for(let f=0;f<3;f++){const y=podium+2.2+f*7.6;if(y>o.h-3.5)break;
    for(let i=0;i<3;i++){const x=o.x-tw*.3+i*tw*.3;
     part(A.concrete,x,y,o.z+td/2+.75,4.4,.38,1.5);
     part(A.concrete,x-2.15,y+.3,o.z+td/2+.75,.12,.9,1.5);
     part(A.concrete,x+2.15,y+.3,o.z+td/2+.75,.12,.9,1.5);
     part(A.steelLight,x,y+.55,o.z+td/2+1.45,4.4,.1,.1);
     for(let q=0;q<3;q++)part(A.steelLight,x-2+q*2,y+.3,o.z+td/2+1.45,.09,.55,.09)}}
   part([A.hazard,A.slab,A.trim][v],o.x+roadSide*(tw/2+.14),(podium+split)/2,o.z+td/2+.14,.3,split-podium,.3);
  }
  function warehouse(o){
   // Port warehouse (port-props.js, wave2 group1) fitted to the authored
   // obstacle envelope: length along Z inside o.d, body centred on o.x so
   // the ridge meets the gable collider slices in obstacle(), dock and
   // shutters facing +X (quay side at Aktau) protruding about as far as the
   // old dock did, peak at o.h. Colliders are unchanged; the shutter pivot
   // is baked closed like yardProp bakes container doors.
   portProp('warehouse',o.x,0,o.z,Math.PI/2,o.d/24,o.h/9.6,o.w/17.9);
   const r=rand(Math.round(o.x*17+o.z*29));
   for(let k=-1;k<=1;k++)place(cylinder,A.groundStain,o.x+o.w/2+4.6,.06,o.z+k*o.d*.28,3.4,.03,2.6,0,0,r()*6.28);
  }
  // Karaganda: layered silhouette, industrial cladding and restrained hot accents.
  const F={};
  function foundryMaterials(){
   if(F.heat)return F;
   const signal=color=>keepM(new T.MeshBasicMaterial({color,toneMapped:false}));
   Object.assign(F,{heat:signal('#ce7035'),pilot:signal('#9fafb8'),steel:std('#46515c',.6,.42),
    road:texMat('#39424a',.94,.05,asphaltTex(),2,26,.8),repair:texMat('#525c64',.92,.05,asphaltTex(),1,1,.6),line:std('#8e8261',.94,.02),soot:std('#1b252c',.97,.02)});
   return F;
  }
  function foundryHall(o,collider){
   const f=foundryMaterials(),{x,z,w,h,d}=o,side=x>0?-1:1,hot=o.kind==='furnace',eave=h*(hot?.7:.75),wall=x+side*(w/2-.18);
   part(A.concDarkW,x,.85,z,w,1.7,d);
   part(A.cladW,x,eave/2,z,w-.48,eave,d-.48);
   part(A.roof,x,eave-.12,z,w-.18,.24,d-.18);
   colliders.push({...collider,maxY:eave,height:eave});
   function roofPart(m,cx,cy,cz,width,height,depth,round=false){
    if(round)cyl(m,cx,cy,cz,width/2,height);
    else part(m,cx,cy,cz,width,height,depth);
    const top=cy+height/2;
    colliders.push({...collider,minX:cx-width/2,maxX:cx+width/2,minY:cy-height/2,maxY:top,
     minZ:cz-depth/2,maxZ:cz+depth/2,height:top});
   }
   const roofCylinder=(material,x,y,z,radius,height)=>roofPart(material,x,y,z,radius*2,height,radius*2,true);
   for(const face of faces(x,z,w-.54,d-.54)){
    const bays=Math.max(4,Math.round(face.len/6)),b=face.len/bays;
    for(let j=0;j<bays;j++){
     const u=-face.len/2+(j+.5)*b,variation=j%3;
     face.at(variation===1?A.rib:A.cladW,u,eave*.56,b-.4,eave*.68,.08,.12);
     face.at(f.steel,u-b*.46,eave*.5,.42,eave-.46,.12,.2);
     if(variation!==2)face.at(hot&&variation===0?f.heat:A.glass,u,eave*.83,b*.65,.72,.12,.1);
    }
    for(const y of [2,eave*.71,eave-.32])face.at(A.steel,0,y,face.len,.22,.12,.21);
   }
   const doorH=Math.min(8,h*.37),doorW=Math.min(8,d*.20);
   for(const i of [-1,0,1]){
    const dz=z+i*d*.275,lit=hot&&i===0;
    part(A.void,wall+side*.06,doorH/2+.64,dz,.12,doorH,doorW+.5);
    part(lit?f.heat:A.shutter,wall+side*.12,doorH/2+.64,dz,.08,doorH-.7,doorW-.8);
    for(const p of [-1,1])part(f.steel,wall+side*.12,doorH/2+.64,dz+p*doorW/2,.08,doorH,.34);
    for(let j=1;j<8;j++)part(lit?A.void:A.steel,wall+side*.152,1+j*(doorH-.7)/9,dz,.035,.13,doorW*.83);
    part(lit?f.heat:f.pilot,wall+side*.148,doorH+.88,dz,.045,.19,doorW*.30);
   }
   // Roof monitors, intake baffles and capped furnace exhaust, all within the collider height.
   for(const p of [-1,1]){
    const mx=x+p*w*.2,mw=w*(hot?.26:.22),rise=h-eave-.52,ml=d*(p<0?.72:.82);
    roofPart(A.rib,mx,eave+rise*.40,z,mw,rise*.8,ml);
    roofPart(A.roof,mx,eave+rise*.81,z,mw+.45,.29,ml+.33);
    for(let j=0;j<6;j++)part(j%3===0&&hot?f.heat:A.glass,mx+side*mw*.50,eave+rise*.58,z+(j-2.5)*ml/6,.056,rise*.32,ml*.089);
   }
   if(hot){const rx=x-side*w*.29,rz=z+d*.22,dh=h-eave;
    // Signature casting head: stepped pressure vessel, feed collar and twin exhausts.
    roofCylinder(A.roof,rx,eave+dh*.25,rz,5.0,dh*.50);
    roofCylinder(f.steel,rx,eave+dh*.51,rz,4.55,dh*.12);
    roofCylinder(A.rib,rx,eave+dh*.70,rz,3.27,dh*.34);
    roofCylinder(f.steel,rx,eave+dh*.89,rz,3.65,dh*.095);
    roofCylinder(f.heat,rx,eave+dh*.949,rz,1.48,.085);
    for(const a of [-1,1]){const ez=z-d*.23+a*3.3;roofCylinder(A.rib,rx,eave+dh*.45,ez,1.64,dh*.9);
     roofCylinder(f.steel,rx,h-.4,ez,1.91,.65);roofCylinder(f.heat,rx,h-.067,ez,1.0,.06)}
    // Approach side: recessed furnace slits and a broad crane door frame create a distinct landmark.
    const front=z+d*.5-.13,cx=x+side*w*.13;
    part(A.void,cx,eave*.51,front,w*.46,eave*.69,.20);
    part(A.roof,cx,eave*.52,front+.064,w*.38,eave*.57,.09);
    for(let j=0;j<4;j++)part(j===1||j===2?f.heat:f.line,cx,eave*(.38+j*.093),front+.112,w*(j%2?.29:.33),.54,.031);
    for(const dx of [-w*.245,w*.245])part(f.steel,cx+dx,eave*.50,front+.018,.72,eave*.77,.17);
    part(f.steel,cx,eave*.88,front+.018,w*.56,.54,.17);
   }else if(z<150){const tx=x-side*w*.34,ty=eave+1.78;
    for(const dz of [-d*.30,d*.30]){roofCylinder(f.steel,tx,ty,z+dz,1.95,3.55);roofCylinder(A.roof,tx,ty+1.78,z+dz,2.0,.15)}
   }
   // Background upgrade wave1 (unit I industrial, 2026-12-29), in existing
   // material batches: sign band + stripe on the road wall, high pipe run
   // with supports/flanges/valve wheels (above the door heads, so dock
   // access stays clear), dock lights, number plates and guide rails, roof
   // walkway/vents/skylights and gable wall fans. Chimney soot/bands/ladder
   // already exist in foundryStack. No collider change.
   part(A.hazard,wall+side*.25,eave-1.0,z,.16,1.4,d*.55);
   for(let i=0;i<7;i++)part(A.void,wall+side*.35,eave-1.0,z-d*.22+i*d*.073,.06,.75,.5+(i%3)*.4);
   part(A.trim,wall+side*.22,eave-1.95,z,.12,.35,d*.9);
   const pipeY=doorH+1.7;
   cyl(A.steelLight,wall+side*1.05,pipeY,z,.3,d*.86,Math.PI/2);
   cyl(A.steelLight,wall+side*1.05,pipeY+.75,z,.22,d*.86,Math.PI/2);
   for(let k=0;k<5;k++){const pz=z-d*.36+k*d*.18;
    part(A.steel,wall+side*.55,pipeY/2,pz,1.1,pipeY,.18);
    cyl(A.rustSteel,wall+side*1.05,pipeY,pz,.42,.5,Math.PI/2)}
   for(const pz of [z-d*.18,z+d*.18]){
    cyl(A.steelLight,wall+side*1.05,pipeY-1.0,pz,.24,2.0);
    cyl(A.hazard,wall+side*1.45,pipeY-1.6,pz,.5,.12,0,Math.PI/2)}
   for(const i of [-1,0,1]){const dz=z+i*d*.275;
    glow(wall+side*.22,doorH+1.05,dz,.08,.28,.9,0);
    part(A.hazard,wall+side*.2,doorH-.4,dz+doorW/2+.75,.08,.9,.9);
    for(const e of [-1,1])part(A.hazard,wall+side*3.4,.32,dz+e*2.2,4.6,.22,.22)}
   roofPart(A.steel,x+side*w*.36,eave+.25,z,1.4,.14,d*.8);
   for(let k=0;k<4;k++){if(hot&&k===3)continue;const vz=z-d*.33+k*d*.22;
    roofCylinder(A.steelLight,x-side*w*.42,eave+.8,vz,.85,1.6);
    roofCylinder(A.concreteDark,x-side*w*.42,eave+1.75,vz,1.05,.3)}
   // Skylights keep their tilt; the support follows the tilted top face (slope in flight.js),
   // so a landing stands on the glass instead of sinking to the flat roof below it.
   for(let k=0;k<3;k++){const sz=z-d*.28+k*d*.28;part(A.glass,x,eave+.45,sz,3.6,.16,6,.12);
    colliders.push({...collider,minX:x-1.8,maxX:x+1.8,minY:eave,maxY:eave+.45+.08/Math.cos(.12)+3*Math.tan(.12),
     minZ:sz-3,maxZ:sz+3,height:eave+.45+.08/Math.cos(.12)+3*Math.tan(.12),
     slopePerZ:-Math.tan(.12),slopeAtZ:sz,slopeHeight:eave+.45+.08/Math.cos(.12)})}
   for(const fx2 of [-w*.38,-w*.18]){
    cyl(A.concreteDark,x+side*fx2,eave-2.6,z+d/2+.25,1.5,.5,Math.PI/2);
    for(let bl=0;bl<4;bl++)part(A.steel,x+side*fx2,eave-2.6,z+d/2+.52,.28,2.5,.08,0,0,bl*Math.PI/4)}
  }
  function foundryStack(o,collider){
   const f=foundryMaterials(),{x,z,w,h,d}=o;
   const baseHeight=4.5;
   part(A.concDarkW,x,baseHeight/2,z,w,baseHeight,d);
   colliders.push({...collider,maxY:baseHeight,height:baseHeight});
   for(const [dx,dz,k] of [[-2.8,-2.4,1],[2.6,2.8,.83],[-2.8,3.2,.63]]){
    const top=h*k,r=dx>0?2.30:2.02,cx=x+dx,cz=z+dz,capRadius=r+.29;
    cyl(A.rustSteel,cx,(top+baseHeight)/2,cz,r,top-baseHeight);
    for(let y=8;y<top-1;y+=6)cyl(f.steel,x+dx,y,z+dz,r+.22,.24);
    // Soot-blackened cap band, rust weep plates, inspection ladder and a railed platform ring.
    cyl(f.soot,cx,top-2.2,cz,r+.06,3.6);
    for(let i=0;i<5;i++){const a=i/5*6.28+dx;part(A.rustSteel,cx+Math.cos(a)*(r+.05),(top+baseHeight)/2,cz+Math.sin(a)*(r+.05),.7,top-baseHeight-6,.08,0,-a,0)}
    const py=baseHeight+(top-baseHeight)*.62;
    cyl(f.steel,cx,py,cz,r+.85,.16);
    for(let i=0;i<10;i++){const a=i/10*6.28;part(f.steel,cx+Math.cos(a)*(r+.8),py+.55,cz+Math.sin(a)*(r+.8),.07,1.1,.07)}
    cyl(f.steel,cx,py+1.08,cz,r+.82,.06);
    for(let y=baseHeight+1;y<py;y+=1.1)part(f.steel,cx+r+.32,y,cz,.5,.07,.07);
    for(const e of [-1,1])part(f.steel,cx+r+.32,(baseHeight+py)/2,cz+e*.28,.07,py-baseHeight,.07);
    cyl(f.steel,cx,top-.38,cz,capRadius,.68);cyl(f.heat,cx,top-.026,cz,r*.55,.04);
    // Keep each chimney's hull local to its widest rim so the air between shafts remains open.
    colliders.push({...collider,minX:cx-capRadius,maxX:cx+capRadius,minY:baseHeight,maxY:top,
     minZ:cz-capRadius,maxZ:cz+capRadius,height:top});
   }
  }
  function foundryYard(k){
   const f=foundryMaterials(),z0=-100*k+60,len=420*k+250,r=rand(773);
   // Jointed service road. Marks and cable slots sit flush, not at cover height.
   part(f.road,0,.047,z0,46,.07,len);
   for(const x of [-15,-8,8,15])part(A.tyreTrack,x,.083,z0,3,.012,len*.98); // nopperi-13: polished tyre tracks
   for(const x of [-20.6,20.6])part(A.tyreTrack,x,.083,z0,3.6,.012,len*.98); // edge grime
   for(const x of [-21.8,21.8]){part(f.steel,x,.081,z0,.42,.024,len);part(f.soot,x+Math.sign(x)*.87,.07,z0,.34,.024,len)}
   for(let z=z0-len/2+8;z<z0+len/2-8;z+=15){
    part(f.soot,0,.084,z,44,.013,.16);
    const x=r()<.5?-1:1;
    part(f.repair,x*(4+r()*10),.087,z+4+r()*5,3+r()*7,.009,2+r()*5);
    if(r()>.28)part(f.line,0,.093,z+6,.42,.012,4.6);
    if(r()>.6)for(const j of [-1,1])part(f.line,x*18+j*.75,.098,z+8,1.15,.012,.48,0,.4*x);
   }
   for(let z=390;z>-400;z-=38)for(const x of [-21,21]){
    part(f.soot,x,.116,z,1,.056,3.6);part(f.pilot,x,.151,z,.24,.027,1.05);
   }
   // Side service spurs visually connect the main road to the buildings without adding blockers.
   for(const [side,z] of [[-1,-321],[1,-281],[-1,-148],[1,-125],[-1,27],[1,34],[-1,180],[1,244],[-1,334]]){
    part(f.road,side*59,.042,z,72,.066,10.5);
    for(const dz of [-4.7,4.7])part(f.soot,side*59,.079,z+dz,71,.015,.26);
    for(let j=0;j<4;j++)part(f.repair,side*(36+j*15),.08,z+(j%2?1.4:-1.4),10,.012,3.5);
   }
   // Rebuild existing overhead passes in the same world positions and envelope.
   for(const z of [-15*k,-150*k,-265*k,200]){
    for(const x of [-46,46]){part(A.roof,x,1,z,2,2,2);part(f.steel,x,14,z,1.6,26,1.6);}
    for(const dz of [-1,1]){
     part(A.steel,0,28.52,z+dz,92,.36,.28);part(A.steel,0,27.53,z+dz,92,.34,.28);
     for(let i=0;i<13;i++)part(f.steel,-42.45+i*7.075,28,z+dz,7.2,.13,.17,0,0,(i%2?1:-1)*.147);
    }
    for(const dz of [-.55,.55])cyl(A.rib,0,28,z+dz,.40,110,0,Math.PI/2);
    for(const x of [-37,-18,18,37])part(f.pilot,x,27.29,z,1.3,.05,.26);
   }
   // Taller silhouette is outside the flight envelope; these secondary structures are visual only.
   const edge=Math.max(Math.abs(layout.bounds?.x?.[0]??-240),Math.abs(layout.bounds?.x?.[1]??240));
   for(const [side,z,h] of [[-1,-370,70],[1,-328,91],[-1,-218,88],[1,-154,74],[-1,-18,61],[1,69,82],[-1,166,60],[1,245,67],[-1,327,52]]){
    const x=side*(edge+26);
    part(A.roof,x,13,z,34,26,38);
    for(const dz of [-10,10]){cyl(A.rib,x,h*.50,z+dz,4.5,h);cyl(f.steel,x,h*.72,z+dz,5.1,.52);cyl(f.steel,x,h-1,z+dz,5.3,.7);cyl(f.heat,x,h+.03,z+dz,2.7,.06)}
    part(A.rib,x,37,z,16,.82,32);
    for(let i=0;i<4;i++)part(f.heat,x-side*17.03,21,z+(i-1.5)*6,.07,.43,2.1);
   }
  }
  // Bake closed pivots once, then share geometry across all yards in this stage.
  const yardMeshes=new Map();
  function yardProp(kind,x,y,z,yaw,variant=0){
   const key=kind+variant;
   const api=globalThis.CodeProps||(typeof require==='function'&&require('./code-props.js'));
   if(!yardMeshes.has(key)){
    const model=kind==='container'?api.makeContainer(T,12.2,variant):kind==='barrier'?api.makeBarrier(T):api.makeDrum(T);
    const parts=[];model.updateMatrixWorld(true);
    model.traverse(m=>{
     if(!m.isMesh)return;
     const geo=keepG(m.geometry.applyMatrix4(m.matrixWorld));
     geo.name=m.name;
     parts.push([geo,keepM(m.material)]);
    });
    yardMeshes.set(key,parts);
   }
   for(const [geo,mat] of yardMeshes.get(key))place(geo,mat,x,y,z,1,1,1,0,0,yaw);
   if(kind==='container'){
    // Only the raised ribs fade out at distance. Painted corrugation stays on the shell.
    if(!yardMeshes.has('ribs')){
     const c=new api.Collector(T),uv=()=>[0,0];
     for(const x of [-5.75,-1.92,1.92,5.75])
      for(const sign of [-1,1])c.box(.09,2.25,.06,x,1.295,sign*1.19,uv);
     const mat=keepM(new T.MeshStandardMaterial({color:0x48483d,roughness:.83}));
     const geo=keepG(c.mesh(mat).geometry);geo.name='container-ribs';
     yardMeshes.set('ribs',[geo,mat]);
    }
    const [geo,mat]=yardMeshes.get('ribs');
    place(geo,mat,x,y,z,1,1,1,0,0,yaw);
   }
  }
  // Port set (port-props.js): baked pivots, one instanced batch per prop
  // mesh, shared across every placement in the stage. Scale is in prop-local
  // axes (place() composes T*R*S), yaw turns the prop to its game heading.
  const portMeshes=new Map();
  function portProp(kind,x,y,z,yaw=0,sx=1,sy=1,sz=1){
   if(!portMeshes.has(kind)){
    const api=globalThis.PortProps||(typeof require==='function'&&require('./port-props.js'));
    const model={crane:()=>api.makeCrane(T),warehouse:()=>api.makeWarehouse(T),tank:()=>api.makeFuelTank(T),
     light:()=>api.makeLightTower(T),fence:()=>api.makeFenceRun(T,4),stack:()=>api.makeContainerStack(T)}[kind]();
    const parts=[];model.updateMatrixWorld(true);
    model.traverse(m=>{if(!m.isMesh)return;
     const geo=keepG(m.geometry.applyMatrix4(m.matrixWorld));geo.name=m.name;
     parts.push([geo,keepM(m.material)])});
    portMeshes.set(kind,parts);
   }
   for(const [geo,mat] of portMeshes.get(kind))place(geo,mat,x,y,z,sx,sy,sz,0,0,yaw);
  }
  function containerYard(o){
   // 40 ft boxes (12.2 x 2.6 x 2.44 m) in rows; gaps and uneven tiers keep the stack from reading as one block.
   const r=rand(Math.round(o.x*7+o.z*13)),rows=Math.floor(o.w/2.7),cols=Math.max(1,Math.floor(o.d/12.7)),tiers=Math.max(1,Math.floor(o.h/2.62));
   for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const x=o.x-o.w/2+1.35+i*2.7+(rows*2.7<o.w?(o.w-rows*2.7)/2:0),z=o.z-o.d/2+6.35+j*12.7+(o.d-cols*12.7)/2;
    const stack=r()<.1?0:Math.max(1,tiers-Math.floor(r()*r()*tiers*1.2));
    // Preserve the old seeded colour draw so the next stack stays in place.
    for(let t=0;t<stack;t++){yardProp('container',x,t*2.62,z,Math.PI/2,Math.floor(r()*3))}
    // Trial only inside an existing blocked harbour footprint, never in a lane.
    if(!stack&&layout.map==='aktau-harbor'&&(i===0||i===rows-1)){
     yardProp('barrier',x,0,z,Math.PI/2);
     yardProp('drum',x,0,z+1.6,0);
     yardProp('drum',x,0,z+2.35,0);
    }
   }
   // Yard ground: oil stains, tyre arcs and a drainage channel along the open side.
   const open=o.x>0?-1:1;
   for(let i=0;i<7;i++){const sx=o.x+(r()-.5)*o.w*.9,sz=o.z+(r()-.5)*o.d*.9;
    place(cylinder,A.groundStain,sx,.06,sz,2.5+r()*4.5,.03,1.8+r()*3,0,0,r()*6.28)}
   for(let i=0;i<5;i++){const tx=o.x+open*(o.w/2+3+r()*7),tz=o.z-o.d/2+r()*o.d;
    part(A.groundStain,tx,.055,tz,.55,.025,9+r()*14,0,(r()-.5)*.5,0);
    part(A.groundStain,tx+open*2.1,.055,tz,.55,.025,9+r()*14,0,(r()-.5)*.5,0)}
   part(A.void,o.x+open*(o.w/2+1.4),.05,o.z,.8,.05,o.d*.96);
   for(let z=o.z-o.d/2+2;z<o.z+o.d/2-1;z+=3.2)part(A.steel,o.x+open*(o.w/2+1.4),.09,z,.7,.04,.4);
  }
  // Stage 11 (silo field). A hardened earth-covered bunker: sloped berm, concrete front with a blast door, vent stacks and an antenna mast.
  function bunker(o){
   const r=rand(Math.round(o.x*29+o.z*17)),front=o.z>-100?1:-1;
   part(A.concreteDark,o.x,.5,o.z,o.w,1,o.d);
   // earth berm: stepped slopes on the three sides that face the field, not the front
   rockMass(o.x,o.z-front*3,o.w*.96,o.h*1.15,o.d*.8,Math.round(o.x*13+o.z*7),false);
   // concrete front wall with a blast door, hazard lintel and two lamps
   const fz=o.z+front*(o.d/2-.2);
   part(A.concrete,o.x,o.h*.45,fz,o.w*.78,o.h*.9,.5);
   part(A.void,o.x,o.h*.36,fz+front*.28,o.w*.2,o.h*.72,.2);part(A.steel,o.x,o.h*.36,fz+front*.5,o.w*.22,o.h*.76,.18);
   part(A.hazard,o.x,o.h*.78,fz+front*.52,o.w*.26,.35,.12);
   // Sandbag rows and a dirt apron at the front foot (nopperi-8): the bunker meets the field.
   {const sr=rand(Math.round(o.x*7+o.z*3));
    for(let row=0;row<4;row++)for(let bx=-o.w*.36+(row%2)*.8;bx<o.w*.36;bx+=1.65){
     if(Math.abs(bx)<o.w*.13&&row<3)continue; // keep the blast door clear
     place(bagGeo,(row+Math.round(bx*2))%2?A.sandbag:A.sandbag2,
      o.x+bx+(sr()-.5)*.35,.34+row*.52,fz+front*(2.3-row*.3),1.8,1.25,1.35,0,0,sr()*.6)}
    place(cylinder,A.groundStain,o.x,.06,fz+front*4.5,o.w*.62,.05,7,0,0,sr()*6.28)}
   for(const s of [-1,1]){glow(o.x+s*o.w*.18,o.h*.62,fz+front*.4,.4,.4,.3,3);part(A.concreteDark,o.x+s*o.w*.33,o.h*.5,fz+front*.3,1.6,o.h*.9,1.2)}
   // roof: vents, an armoured air intake and a mast
   const vents=2+Math.floor(r()*2);for(let i=0;i<vents;i++){const x=o.x+(i-(vents-1)/2)*o.w*.28;cyl(A.concreteDark,x,o.h+1.2,o.z-front*3,.7,2.4);cyl(A.steel,x,o.h+2.55,o.z-front*3,.95,.3)}
   part(A.steel,o.x+o.w*.3,o.h+4,o.z+front*1,.18,8,.18);part(A.steelLight,o.x+o.w*.3,o.h+7,o.z+front*1,2.6,.12,.12);glow(o.x+o.w*.3,o.h+8.1,o.z+front*1,.3,.3,.3,3);
   // Unit I batch 2 (thinned): door ribs/hinges/wheel, wall pipes, drain,
   // lamp shades, vent louvres, fence wings, crates/drums. All into the
   // existing cube/cylinder batches (no new material or draw call); the
   // thin parts fall under the far-parts cull beyond 250 m. The prototype's
   // full set was +2,670 tris/bunker; this selection is roughly a quarter.
   {const dz=fz+front*.62;
    for(let i=-1;i<=1;i++)part(A.steel,o.x+i*o.w*.07,o.h*.36,dz,.22,o.h*.7,.14);
    for(const sy of [.18,.55])part(A.void,o.x-o.w*.115,o.h*sy,dz,.3,.5,.16);
    cyl(A.steel,o.x+o.w*.06,o.h*.36,dz+.12,.42,.14,Math.PI/2);
    part(A.hazard,o.x+o.w*.17,o.h*.66,dz,1.5,.9,.1);
    for(const sx of [-1,1]){cyl(A.concreteDark,o.x+sx*o.w*.3,o.h*.42,fz+front*.45,.17,o.h*.8);
     part(A.steel,o.x+sx*o.w*.3,o.h*.62,fz+front*.62,.8,1,.35);
     part(A.void,o.x+sx*o.w*.18,o.h*.82,fz+front*.45,1.1,.16,.7);
     for(let i=0;i<3;i++)part(A.void,o.x+sx*o.w*.27,o.h*(.3+i*.14),fz+front*.42,2.2,.3,.18);}
    part(A.void,o.x,.07,fz+front*3.4,o.w*.7,.08,.8);
    for(let i=0;i<5;i++)part(A.steel,o.x+(i-2)*o.w*.13,.13,fz+front*3.4,.5,.06,.7);
    for(const sx of [-1,1]){const fx=o.x+sx*o.w*.52;
     for(let i=0;i<3;i++)part(A.steel,fx+sx*i*2.6,1.1,fz+front*2.6,.14,2.2,.14);
     part(A.steel,fx+sx*2.6,2.15,fz+front*2.6,5.4,.1,.1);}
    part(A.rustSteel,o.x-o.w*.24,.65,fz+front*2.2,1.3,1.3,1.3,0,.4,0);
    part(A.rustSteel,o.x-o.w*.24,1.85,fz+front*2.2,1.05,1.05,1.05,0,-.25,0);
    for(const dx of [.24,.3])cyl(A.steel,o.x+o.w*dx,.55,fz+front*2.2,.42,1.1);}
  }
  // Stage 11. The horizon radar wall: a long sloped concrete block whose face is a grid of receiving panels, with a service gallery, ladders and a row of warning lights.
  function radarWall(o){
   const slope=o.d*.9,rows=Math.max(3,Math.round(o.h/7)),cols=Math.max(6,Math.round(o.w/9));
   part(A.concreteDark,o.x,2,o.z,o.w+10,4,o.d+14);
   // back buttresses
   for(let i=0;i<=cols;i+=2)part(A.concrete,o.x-o.w/2+i*o.w/cols,o.h*.42,o.z-o.d*.9,3.2,o.h*.84,o.d*.9);
   // the receiving face: a slab leaning back (rx -0.32), then dark panels set on its front in the slab's own frame
   const tilt=-.32,cy0=o.h*.5+2,cz0=o.z+2,cs=Math.cos(tilt),sn=Math.sin(tilt),span=o.h-6;
   part(A.concrete,o.x,cy0,cz0,o.w,o.h,6,tilt,0,0);
   const pw=o.w/cols,ph=span/rows;
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const v=-span/2+(j+.5)*ph,x=o.x-o.w/2+(i+.5)*pw,n=3.25,
     y=cy0+v*cs-n*sn,z=cz0+v*sn+n*cs;
     part((i*7+j*3)%11===0?A.steel:A.void,x,y,z,pw-1.1,ph-1.0,.5,tilt,0,0);
     // a lighter inner frame so the dark panels read as a grid of antenna elements from far away
     part(A.glass,x,y+.02,z+.12*cs,pw-2.6,ph-2.5,.25,tilt,0,0)}
   for(let i=0;i<=cols;i++)part(A.steelLight,o.x-o.w/2+i*pw,cy0+.4*cs-3.4*sn,cz0+.4*sn+3.4*cs,.5,span+1,.45,tilt,0,0);
   // service gallery with rail and lights across the top, and masts at both ends
   part(A.slab,o.x,o.h+3.4,o.z-1,o.w+6,.5,4);part(A.steel,o.x,o.h+4.4,o.z+.9,o.w+6,.14,.14);
   for(let i=0;i<=cols;i+=2)glow(o.x-o.w/2+i*o.w/cols,o.h+4.8,o.z+.9,.45,.45,.45,3);
   for(const s of [-1,1]){part(A.steel,o.x+s*(o.w/2+6),o.h*.7,o.z,.7,o.h*1.4,.7);glow(o.x+s*(o.w/2+6),o.h*1.4+.5,o.z,.6,.6,.6,3)}
   // Unit I batch 2 (thinned): base inspection doors + hazard band + end
   // plates, gallery rail posts/mid-rail, back ladders and cable tray,
   // lightning rods. The prototype's element-grid atlas is NOT taken: at
   // 170 m wide it reads only up close and would need a new material/batch;
   // the panel grid already in place carries the far reading.
   for(let i=0;i<4;i++){const x=o.x-o.w*.36+i*o.w*.24;
    part(A.void,x,2.1,o.z+o.d/2+6.2,3.4,3.6,.25);part(A.hazard,x,4.15,o.z+o.d/2+6.2,3.6,.4,.25);}
   for(const s of [-1,1])part(A.hazard,o.x+s*(o.w/2-2),6,o.z+o.d/2+6.2,3,2,.25);
   part(A.steel,o.x,o.h+4.05,o.z+.9,o.w+6,.09,.09);
   for(let i=0;i<=cols;i+=2)part(A.steel,o.x-o.w/2+i*pw,o.h+3.95,o.z+.9,.12,1.1,.12);
   for(const lx of [-.3,0,.3]){const x=o.x+lx*o.w;
    for(const s of [-1,1])part(A.steel,x+s*.55,o.h*.42,o.z-o.d*1.36,.14,o.h*.8,.14);
    for(let i=0;i<6;i++)part(A.steel,x,o.h*(.12+i*.13),o.z-o.d*1.36,1.1,.1,.1);}
   part(A.void,o.x,o.h*.3,o.z-o.d*1.34,o.w*.9,.5,.3);
   for(let i=0;i<3;i++)part(A.steel,o.x+(i-1)*o.w*.3,o.h*.3,o.z-o.d*1.42,2,1.6,.5);
   for(const s of [-1,1]){part(A.steel,o.x+s*(o.w/2-4),o.h+7,o.z-1,.18,7,.18);glow(o.x+s*(o.w/2-4),o.h+10.6,o.z-1,.4,.4,.4,3);}
  }
  function launchTower(o){
   // Square lattice tower: four chords, a ring every 5 m with X-bracing on each face, work decks and an elevator core.
   const w=o.w*.82,d=o.d*.82,levels=Math.floor(o.h/5),step=o.h/levels;
   part(A.concDarkW,o.x,.6,o.z,o.w,1.2,o.d);part(A.rustSteel,o.x,o.h/2,o.z,w*.3,o.h,d*.3);for(const f of faces(o.x,o.z,w*.3,d*.3))f.at(A.rustSteel,0,2.2,f.len,4.4,.06,.08);place(cylinder,A.groundStain,o.x,.06,o.z,o.w*.9,.03,o.d*.9);
   for(const a of [-1,1])for(const b of [-1,1])part(A.steel,o.x+a*w/2,o.h/2,o.z+b*d/2,.7,o.h,.7);
   for(let k=1;k<=levels;k++){const y=k*step;
    for(const f of faces(o.x,o.z,w,d)){f.at(A.steel,0,y,f.len,.45,0,.45);const diag=Math.hypot(f.len,step),ang=Math.atan2(step,f.len);
     for(const s of [-1,1])f.nx?part(A.steelLight,o.x+f.nx*w/2,y-step/2,o.z,.2,.2,diag,s*ang,0,0):part(A.steelLight,o.x,y-step/2,o.z+f.nz*d/2,diag,.2,.2,0,0,s*ang)}
    if(k%3===0){part(A.slab,o.x,y+.1,o.z,w+2,.25,d+2);for(const f of faces(o.x,o.z,w+2,d+2))f.at(A.hazard,0,y+.7,f.len,.08,0,.08)}}
   cyl(A.steel,o.x,o.h+4,o.z,.15,8);glow(o.x,o.h+8.1,o.z,.35,.35,.35,3);
   for(const a of [-1,1])for(const b of [-1,1])glow(o.x+a*w/2,o.h+.2,o.z+b*d/2,.35,.35,.35,3);
   // Unit I batch 2 (thinned): core window band + door + plate, deck rail
   // corner posts, cable runs with junction boxes, two swing arms, small
   // dish/antenna pair, base floodlights. Existing batches only.
   for(let k=1;k<levels;k+=2){const y=k*step+step*.45;
    part(A.steelLight,o.x,y,o.z+d*.165,w*.2,1.1,.12);part(A.steelLight,o.x+w*.165,y,o.z,.12,1.1,d*.2);}
   part(A.void,o.x,2.2,o.z+d*.165,2.2,4.4,.16);part(A.hazard,o.x+w*.14,5.6,o.z+d*.165,1.6,1,.12);
   for(let k=3;k<=levels;k+=3){const y=k*step;
    for(const a of [-1,1])for(const b of [-1,1])part(A.steel,o.x+a*(w/2+.85),y+.65,o.z+b*(d/2+.85),.12,1.1,.12);}
   for(const s of [-1,1]){part(A.void,o.x+s*w*.24,o.h/2,o.z+d*.18,.16,o.h*.92,.16);
    for(let i=0;i<2;i++)part(A.steel,o.x+s*w*.24,o.h*(.3+i*.4),o.z+d*.24,.7,1,.3);}
   for(const fy of [.55,.8]){const y=o.h*fy;
    part(A.steel,o.x+w*.75,y,o.z,w*.75,.35,.35);part(A.steel,o.x+w*.55,y-2.2,o.z,w*.7,.16,.16,0,0,.5);
    cyl(A.steel,o.x+w*1.05,y-1.6,o.z,.13,3.2);glow(o.x+w*1.05,y-.2,o.z,.3,.3,.3,0);}
   cyl(A.steel,o.x-w*.3,o.h+1.6,o.z-d*.3,1.15,.35,.7);
   for(const s of [-1,1]){cyl(A.steel,o.x+s*w*.36,o.h+2.2,o.z+d*.3,.07,4.4);glow(o.x+s*w*.36,o.h+4.5,o.z+d*.3,.28,.28,.28,3);}
   for(const s of [-1,1]){part(A.steel,o.x+s*(o.w/2-1),.8,o.z+o.d/2+.6,.8,1.2,.6);glow(o.x+s*(o.w/2-1),1.6,o.z+o.d/2+.75,.5,.4,.2,2);}
  }
  // Stage 12 (aktau design memo; reference: Aktau port photographs). A rail-mounted gantry crane: four legs on the quay
  // rails, twin girders cantilevered out over the water, a trolley with its cab, and a spreader hanging on its falls.
  // The Aktau cranes are yellow and blue; the yellow is the palette hazard tone, the legs blue-grey steel.
  function crane(o){
   // Port gantry crane (port-props.js, wave2 group1) fitted to the authored
   // obstacle: boom to sea (+X), leg span inside o.d, apex at o.h, trolley
   // and hanging container baked at their trial pose. The obstacle collider
   // is unchanged; the boom overhangs it as the old girder did.
   portProp('crane',o.x,0,o.z,-Math.PI/2,o.d/14,o.h/25.75,(o.w+13)/24.3);
  }
  // Stage 12. The breakwater: a long low concrete wall running north-south offshore, wave-dissipating blocks piled on
  // both faces, and a small beacon at the south end. The black squad lands on it, so its top is a clean flat walkway.
  function breakwater(o){
   part(A.concDarkW,o.x,o.h*.32,o.z,o.w,o.h*.64,o.d);
   part(A.concW,o.x,o.h+.25,o.z,o.w+1.6,.5,o.d);
   for(const s of [-1,1]){part(A.algae,o.x+s*(o.w/2+.06),-.6,o.z,.12,2.6,o.d*.98);
    part(A.rustSteel,o.x+s*(o.w/2+.05),o.h*.55,o.z,.1,o.h*.5,o.d*.9)}
   const r=rand(Math.round(o.x*3+o.z*7));
   for(let z=o.z-o.d/2+4;z<o.z+o.d/2-3;z+=4.6)for(const s of [-1,1]){part(A.concrete,o.x+s*(o.w/2+1.1),.4,z+(s>0?2.1:0),2.6,2.4,2.6,.5,r()*1.2,.45);if(r()>.4)part(A.concreteDark,o.x+s*(o.w/2+1.3),1.9,z+1,2,1.6,2,.3,r()*1.5,-.4)}
   const bz=o.z+o.d/2-6;part(A.steel,o.x,4.4,bz,.35,7.5,.35);part(A.concreteDark,o.x,8.5,bz,1.5,.8,1.5);glow(o.x,9.3,bz,.55,.55,.55,3);
   const nz=o.z-o.d/2+6;part(A.steel,o.x,4.4,nz,.35,7.5,.35);glow(o.x,8.6,nz,.55,.55,.55,3);
  }
  // Stage 12. The Steppe Ark mass driver: an equipment building at the base, then twin rails climbing away north-east
  // over the sea on braced bents, with accelerator coil rings at intervals. Only the base carries the obstacle's
  // collision box; the rails are far above the fight and out over the water.
  function massRail(o){
   part(A.concreteDark,o.x,.6,o.z,o.w+3,1.2,o.d+3);
   part(A.concrete,o.x,o.h/2,o.z,o.w,o.h,o.d);
   for(let x=-o.w/2+2.4;x<o.w/2-1;x+=3.1)part(A.rib,o.x+x,o.h/2,o.z+o.d/2+.06,.16,o.h-2,.1);
   part(A.void,o.x,o.h*.3,o.z+o.d/2+.1,4.4,o.h*.6,.2);part(A.hazard,o.x,o.h*.66,o.z+o.d/2+.16,5,.4,.1);
   for(const s of [-1,1]){glow(o.x+s*o.w*.3,o.h*.8,o.z+o.d/2+.14,.5,.5,.3,2);part(A.steel,o.x+s*(o.w/2+.08),o.h*.5,o.z,.14,o.h*.7,2.2)}
   for(let i=0;i<4;i++)cyl(A.steel,o.x-o.w/2+3+i*2.2,o.h+1,o.z-o.d*.2,.55,2);
   part(A.trim,o.x,o.h+.35,o.z,o.w+.6,.5,o.d+.6);
   // The rails leave the roof toward the sea: direction (+0.83, +0.30, -0.48), twin rails 4.4 apart.
   const dir=[.83,.30,-.48],side=[.5,0,.87],L=340,start=[o.x+2,o.h+1,o.z-3],mid=[start[0]+dir[0]*L/2,start[1]+dir[1]*L/2,start[2]+dir[2]*L/2];
   for(const s of [-1,1]){part(A.steelLight,mid[0]+side[0]*2.2*s,mid[1],mid[2]+side[2]*2.2*s,L,1,1.3,0,.52,.30);
    part(A.trim,mid[0]+side[0]*2.2*s,mid[1]-1,mid[2]+side[2]*2.2*s,L,.5,.7,0,.52,.30)}
   for(let i=1;i<=9;i++){const t=i/10,p=[start[0]+dir[0]*L*t,start[1]+dir[1]*L*t,start[2]+dir[2]*L*t];
    // coil ring: a short fat sleeve round both rails, leaning with the climb
    cyl(A.hazard,p[0],p[1],p[2],3.6,1.5,1.15);
    if(i%3===0){const h=p[1]+4;for(const s of [-1,1])part(A.steel,p[0]+side[0]*3.4*s,h/2-2,p[2]+side[2]*3.4*s,1,h,1);part(A.steel,p[0],p[1]-2.6,p[2],8.4,.8,1.2,0,.52,0)}}
   // Unit I batch 2 (thinned, near end only): base sign band/windows/
   // louvres/pipes/roof rail/equipment, door ribs + step, and insulator +
   // warning-light + coil-band detail on the first three coils only. The
   // prototype detailed all nine coils (+3,204 tris); coils 4-9 run far out
   // over the sea where that detail cannot be read, so they stay plain.
   part(A.hazard,o.x,o.h*.88,o.z+o.d/2+.08,o.w*.8,1.1,.14);
   for(let i=0;i<4;i++)part(A.void,o.x-o.w*.33+i*o.w*.22,o.h*.72,o.z+o.d/2+.08,2.4,1.5,.12);
   for(let i=0;i<5;i++)part(A.void,o.x+o.w/2+.08,o.h*(.3+i*.11),o.z-o.d*.18,.14,.5,o.d*.4);
   for(const s of [-1,1])cyl(A.steel,o.x+s*o.w*.38,o.h*.45,o.z+o.d/2+.3,.2,o.h*.85);
   for(let i=0;i<6;i++)part(A.steel,o.x-o.w/2+1+i*(o.w-2)/5,o.h+1.15,o.z+o.d/2-.4,.12,1.1,.12);
   part(A.steel,o.x,o.h+1.7,o.z+o.d/2-.4,o.w-.6,.09,.09);
   part(A.steel,o.x-o.w*.28,o.h+1.5,o.z-o.d*.22,3.4,1.8,2.6);part(A.rustSteel,o.x+o.w*.3,o.h+1.2,o.z-o.d*.25,2.4,1.2,2);
   for(let i=-1;i<=1;i++)part(A.steel,o.x+i*1.3,o.h*.3,o.z+o.d/2+.22,.24,o.h*.58,.14);
   part(A.concreteDark,o.x,.35,o.z+o.d/2+1.1,5.4,.7,2);
   {const dir2=[.83,.30,-.48],side2=[.5,0,.87],start2=[o.x+2,o.h+1,o.z-3];
    const trayT=1/6,tp=[start2[0]+dir2[0]*340*trayT,start2[1]+dir2[1]*340*trayT-1.9,start2[2]+dir2[2]*340*trayT];
    part(A.void,tp[0],tp[1],tp[2],340/3,.35,1.6,0,.52,.30);
    for(let i=1;i<=3;i++){const t=i/10,p=[start2[0]+dir2[0]*340*t,start2[1]+dir2[1]*340*t,start2[2]+dir2[2]*340*t];
     cyl(A.hazard,p[0],p[1],p[2],3.78,.5,1.15);
     for(const sd of [-1,1])cyl(A.steel,p[0]+side2[0]*3.1*sd,p[1]-1.4,p[2]+side2[2]*3.1*sd,.32,2.2);
     glow(p[0],p[1]+4.1,p[2],.45,.45,.45,3);}}
  }
  function faces(cx,cz,w,d){return [[0,1],[0,-1],[1,0],[-1,0]].map(([nx,nz])=>({nx,nz,len:nx?d:w,at:(m,u,y,l,h,out,t)=>nx?part(m,cx+nx*(w/2+out),y,cz+u,t,h,l):part(m,cx+u,y,cz+nz*(d/2+out),l,h,t)}))}
  function obstacle(o,index){
   const y=space?o.y:o.h/2,c={minX:o.x-o.w/2,maxX:o.x+o.w/2,minY:y-o.h/2,maxY:y+o.h/2,minZ:o.z-o.d/2,maxZ:o.z+o.d/2,height:y+o.h/2,kind:o.kind,walkable:!space,sourceObstacle:index};
   if(night&&!space&&(o.kind==='warehouse'||o.kind==='furnace')){foundryHall(o,c);return}
   if(night&&!space&&o.kind==='stack'){foundryStack(o,c);return}
   if(!space&&(o.kind==='warehouse'||o.kind==='furnace')){
    // Fit the existing gable instead of blocking empty air with its enclosing box.
    // Ordinary AABBs keep movement, projectiles, LOS and roof support in agreement.
    const eave=o.h*(o.kind==='furnace'?.7:.64),columns=24;
    for(let i=0;i<columns;i++){const left=-o.w/2+i*o.w/columns,right=-o.w/2+(i+1)*o.w/columns,near=Math.min(Math.abs(left),Math.abs(right)),height=eave+(o.h-eave)*(1-near/(o.w/2));colliders.push({...c,minX:o.x+left,maxX:o.x+right,maxY:height,height})}
   }else colliders.push(c);
   if(space){
    // Each collider owns one coherent mechanical assembly. A caller can hide
    // fallback and attach a cached GLB to slot without moving collision data.
    const slot=new T.Group(),fallback=new T.Group();slot.position.set(o.x,y,o.z);slot.name='orbital '+o.kind;fallback.name='replaceable structural fallback';slot.add(fallback);root.add(slot);
    slot.userData.bounds={w:o.w,h:o.h,d:o.d};slot.userData.kind=o.kind;slot.userData.fallback=fallback;
    (root.userData.spaceHardwareSlots||=[]).push(slot);
    const local=new Map(),dummy=new T.Object3D();
    function piece(geo,mat,p,size,q){const key=geo.uuid+mat.uuid;if(!local.has(key))local.set(key,{geo,mat,items:[]});dummy.position.set(...p);dummy.scale.set(...size);dummy.quaternion.copy(q||new T.Quaternion());dummy.updateMatrix();local.get(key).items.push(dummy.matrix.clone())}
    const bx=(p,size,m=0)=>piece(cube,typeof m==='number'?mats[m]:m,p,size);
    const axial=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2);
    const bar=(a,b,r=.3,m=2)=>{const from=new T.Vector3(...a),delta=new T.Vector3(...b).sub(from);piece(cylinder,typeof m==='number'?mats[m]:m,from.addScaledVector(delta,.5).toArray(),[r,delta.length(),r],new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()))};
    const w=o.w*.96,h=o.h*.96,d=o.d*.96;
    if(o.kind==='asteroid'){
     if(driftRock&&index%2===1)piece(driftRock.geo,driftRock.mat,[0,0,0],[o.w,o.h,o.d]);
     else piece(asteroidRocks[index%asteroidRocks.length],A.asteroidRock,[0,0,0],[o.w,o.h,o.d]);
     c.asteroid={slot,hp:280};
    }else if(/truss|beam/.test(o.kind)){
     // Four longitudinal chords with alternating diagonals and node collars.
     for(const sy of [-1,1])for(const sz of [-1,1])bar([-w/2,sy*h*.37,sz*d*.37],[w/2,sy*h*.37,sz*d*.37],Math.min(h,d)*.045,A.hullSlab);
     for(let i=0;i<=7;i++){const x=-w/2+w*i/7;for(const sy of [-1,1]){bar([x,sy*h*.37,-d*.37],[x,sy*h*.37,d*.37],.2,A.hullArmor);bx([x,sy*h*.37,0],[.45,.55,d*.88],A.hullDark)}if(i<7){const next=x+w/7;for(const sz of [-1,1])bar([x,-h*.37,sz*d*.37],[next,h*.37,sz*d*.37],.22,A.hullSlab)}}
     for(const x of [-w*.46,w*.46])bx([x,0,0],[w*.04,h*.95,d*.95],A.hullArmor);
     // Snapped end: a scorched stub and bent diagonal where the truss was torn (broken-truss only).
     if(/broken/.test(o.kind)){bx([w*.5,0,0],[w*.03,h*.8,d*.8],A.scorch);
      bar([w*.42,-h*.37,-d*.37],[w*.56,h*.1,d*.1],.2,A.hullDark);bar([w*.42,h*.37,d*.37],[w*.54,-h*.05,-d*.2],.18,A.hullDark)}
     // Unit I batch 2 (thinned): cable bundle along one chord, equipment
     // boxes, hazard plates and marker lights in the existing local batches.
     bar([-w*.46,h*.46,d*.37],[w*.46,h*.46,d*.37],.14,A.hullSlab);
     for(const ex of [-.3,0,.3])bx([ex*w,h*.5,0],[w*.07,h*.22,d*.3],A.hullDark);
     for(const ex of [-.44,.44]){bx([ex*w,0,d*.52],[w*.05,h*.3,.18],A.hullArmor);
      bx([ex*w,h*.52,d*.37],[.4,.4,.4],A.hullArmor);}
    }else if(/fortress-pylon|command-wing/.test(o.kind)){
     // Station sectors carry a common axial reactor spine and radial thermal
     // panels, rather than terrestrial floors, windows or roof silhouettes.
     const radius=Math.min(w,h)*.34;
     piece(cylinder,mats[0],[0,0,0],[radius,d*.92,radius],axial);
     for(const z of [-d*.39,-d*.13,d*.13,d*.39]){
      piece(cylinder,mats[2],[0,0,z],[radius*1.12,.65,radius*1.12],axial);
      for(const sy of [-1,1]){bar([0,sy*radius*.7,z],[0,sy*h*.43,z],.38,2);bx([0,sy*h*.34,z],[w*.76,h*.23,.32],4);for(let j=-3;j<=3;j++)bx([j*w*.11,sy*h*.34,z-.2],[.12,h*.23,.15],2);for(const edge of [-1,1])bx([0,sy*h*.34+edge*h*.115,z-.2],[w*.78,.18,.18],2)}
     }
     bx([0,0,-d*.48],[w*.36,h*.22,.5],1);bx([0,0,-d*.485],[w*.18,h*.08,.18],lights[1]);
     for(const sx of [-1,1])bar([sx*w*.35,-h*.34,-d*.42],[sx*w*.35,h*.34,d*.42],.45,0);
    }else{
     // Octagonal broken pressure hull: pale armor, recessed inner frame,
     // missing aft skin and exposed ribs make the damage legible at distance.
     const radius=Math.min(w,h)*.46,hr=rand(Math.round(o.x*37+o.z*19+index*101));
     piece(cylinder,A.hullArmor,[0,0,-d*.13],[radius,d*.68,radius],axial);
     piece(cylinder,A.hullDark,[0,0,d*.24],[radius*.72,d*.44,radius*.72],axial);
     for(const z of [-d*.43,-d*.21,d*.03,d*.3,d*.43]){
      for(let i=0;i<8;i++){const a=i*Math.PI/4,b=(i+1)*Math.PI/4;bar([Math.cos(a)*radius,Math.sin(a)*radius,z],[Math.cos(b)*radius,Math.sin(b)*radius,z],.3,A.hullSlab)}
     }
     for(let i=0;i<8;i++){const a=i*Math.PI/4;bar([Math.cos(a)*radius,Math.sin(a)*radius,-d*.44],[Math.cos(a)*radius,Math.sin(a)*radius,d*(i%3===0?.31:.45)],.35,A.hullDark)}
     for(const sy of [-1,1]){bx([0,sy*h*.39,-d*.13],[w*.77,h*.15,d*.58],A.hullSlab);for(let j=-2;j<=2;j++)bx([j*w*.12,sy*h*.475,-d*.13],[w*.08,.18,d*.48],A.hullDark)}
     // Dead engines: scorched nozzle throats instead of pale caps.
     for(const sx of [-1,1]){piece(cylinder,A.hullDark,[sx*radius*.48,0,d*.43],[radius*.28,d*.1,radius*.28],axial);
      piece(cylinder,A.scorch,[sx*radius*.48,0,d*.475],[radius*.24,d*.035,radius*.24],axial);
      piece(cylinder,A.hullSlab,[sx*radius*.48,0,d*.462],[radius*.3,d*.018,radius*.3],axial)}
     // Torn break at the aft end: dark interior, jagged skin petals of uneven length, exposed frames and
     // dangling cables, so the wreck reads as broken open rather than capped.
     piece(cylinder,A.scorch,[0,0,-d*.455],[radius*.92,d*.03,radius*.92],axial);
     piece(cylinder,A.hullDark,[0,0,-d*.44],[radius*.55,d*.05,radius*.55],axial);
     for(let i=0;i<14;i++){const a=i/14*Math.PI*2+hr()*.3,len=d*(.03+hr()*.07),tilt=.15+hr()*.4;
      const q=new T.Quaternion().setFromEuler(new T.Euler(Math.sin(a)*tilt,hr()*.5,-Math.cos(a)*tilt));
      piece(cube,i%3?A.hullDark:A.scorch,[Math.cos(a)*radius*.94,Math.sin(a)*radius*.94,-d*.47-len*.4],[radius*.3,.22,len],q)}
     for(let i=0;i<6;i++){const a=hr()*6.28;bar([Math.cos(a)*radius*.8,Math.sin(a)*radius*.8,-d*.45],
      [Math.cos(a+1.2)*radius*.45,Math.sin(a+1.2)*radius*.45,-d*(.52+hr()*.1)],.14,A.hullDark)}
     // Scorch blooms and a bent antenna on the skin.
     for(let i=0;i<7;i++){const a=hr()*6.28,z=-d*.4+hr()*d*.75;
      piece(cube,A.scorch,[Math.cos(a)*radius*1.005,Math.sin(a)*radius*1.005,z],[radius*(.3+hr()*.5),.16,d*(.06+hr()*.12)],
       new T.Quaternion().setFromEuler(new T.Euler(0,0,a+Math.PI/2)))}
     bar([radius*.5,radius*.8,-d*.3],[radius*1.15,radius*1.5,-d*.42],.09,A.hullSlab);
     bar([radius*1.15,radius*1.5,-d*.42],[radius*1.45,radius*1.35,-d*.5],.07,A.hullSlab);
     // Unit I batch 2 (thinned): hull plate, insulation-blanket patches,
     // three pipe runs, RCS blocks, marker lights, exposed tank in the
     // break. Existing local batches only; no new material.
     bx([radius*1.005,radius*.25,d*.05],[.16,radius*.5,d*.22],A.scorch);
     for(let i=0;i<4;i++)bx([radius*.99,-radius*.35+(i%2)*radius*.55,-d*.3+Math.floor(i/2)*d*.34],[.14,radius*.42,d*.26],A.hullSlab);
     for(const py of [-.55,0,.55])bar([radius*.92,py*radius,-d*.4],[radius*.92,py*radius,d*.38],.13,A.hullDark);
     for(const sx of [-1,1]){bx([sx*radius*.85,radius*.72,d*.3],[radius*.34,radius*.3,d*.1],A.hullSlab);
      bx([sx*radius*.85,radius*.95,d*.3],[.38,.38,.38],A.scorch);}
     piece(cylinder,A.hullArmor,[0,0,-d*.5],[radius*.42,d*.12,radius*.42],axial);
     bar([-radius*.4,-radius*.4,-d*.46],[radius*.4,radius*.4,-d*.52],.11,A.hullDark);
     bar([radius*.4,-radius*.4,-d*.46],[-radius*.4,radius*.4,-d*.52],.11,A.hullDark);
    }
    for(const batch of local.values()){const mesh=new T.InstancedMesh(batch.geo,batch.mat,batch.items.length);batch.items.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.name='connected '+o.kind+' hardware';fallback.add(mesh)}
    // Fit only visual hardware; fixed source XYZ collision bounds are unchanged.
    const bounds=new T.Box3().setFromObject(fallback),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
    fallback.scale.set(o.w/Math.max(o.w,size.x),o.h/Math.max(o.h,size.y),o.d/Math.max(o.d,size.z));fallback.position.copy(center).multiply(fallback.scale).multiplyScalar(-1);
   }else if(o.kind==='snow-rock')rockMass(o.x,o.z,o.w,o.h,o.d,Math.round(o.x*11+o.z*7),true);
   else if(o.kind==='cave-rock')rockMass(o.x,o.z,o.w,o.h,o.d,Math.round(o.x*13+o.z*5),false);
   else if(o.kind==='ridge-rock'){rockMass(o.x,o.z,o.w,o.h,o.d,Math.round(o.x*17+o.z*9),false);
    const r=rand(Math.round(o.x*29+o.z*13));place(cylinder,A.groundStain,o.x,.12,o.z,o.w*.62,.04,o.d*.62);
    for(let i=0;i<8;i++){const a=r()*6.28;place(rocks[i%3],A.rock,o.x+Math.cos(a)*o.w*(.42+r()*.22),.3,o.z+Math.sin(a)*o.d*(.42+r()*.22),1.8+r()*3,1+r()*1.6,1.8+r()*2.8,0,0,r()*6.28)}}
   else if(o.kind==='cave-pillar'){rockMass(o.x,o.z,o.w,o.h,o.d,Math.round(o.x*7+o.z*3),false);const top=(layout.ceiling||120);part(A.rockPlain,o.x,(o.h*.8+top)/2,o.z,o.w*.62,top-o.h*.8,o.d*.62,0,.4,0);
    // Foot grounding without reshaping: a damp contact stain and a few small fallen rocks at the base.
    const r=rand(Math.round(o.x*31+o.z*17));place(cylinder,A.groundStain,o.x,.13,o.z,o.w*1.05,.04,o.d*1.05);
    for(let i=0;i<10;i++){const a=r()*6.28,dist=o.w*(.5+r()*.42);place(rocks[i%3],A.rock,o.x+Math.cos(a)*dist,.35,o.z+Math.sin(a)*dist,1.6+r()*2.6,.9+r()*1.3,1.6+r()*2.4,0,0,r()*6.28)}}
   else if(o.kind==='container')containerYard(o);
   else if(o.kind==='launch-tower')launchTower(o);
   else if(o.kind==='bunker')bunker(o);
   else if(o.kind==='radar-wall')radarWall(o);
   else if(o.kind==='stack'){
    cyl(A.rustSteel,o.x,y,o.z,o.w/2,o.h);for(let i=1;i<5;i++)tube(o.x,o.h*i/5,o.z,o.w*.51,1,1);
    cyl(A.void,o.x,o.h-2,o.z,o.w*.505,3.4);glow(o.x,o.h-.1,o.z,o.w*.6,.1,o.d*.6,0);
    for(let yy=2;yy<o.h*.6;yy+=1.2)part(A.steel,o.x+o.w/2+.3,yy,o.z,.5,.07,.07);
   }else if(o.kind==='warehouse'||o.kind==='furnace')warehouse(o);
   else if(o.kind==='crane')crane(o);
   else if(o.kind==='breakwater')breakwater(o);
   else if(o.kind==='mass-rail')massRail(o);
   else building(o);
  }
  for(const [index,o] of (space?(layout.spaceObstacles||[]):(layout.obstacles||[])).entries())obstacle(o,index);
  if(!space){
   // Only surface markings; the existing game ground remains the physical floor. Positions follow the field scale (layout.scale).
   const k=layout.scale||1;
   if(layout.map==='river-city'){
    // Asphalt carriageway with worn centre dashes, kerbs and pavements, manholes and oil stains.
    box(0,.04,-75*k,42,.08,410*k+130,A.asphaltW);
    for(const side of [-1,1]){box(side*24.5,.16,-75*k,7,.32,410*k+130,A.sidewalkW);box(side*21.4,.2,-75*k,.8,.4,410*k+130,A.podiumW);
     box(side*27.6,.1,-75*k,.9,.06,410*k+130,A.void)}
    {const sr=rand(20261214);
     for(let z=90*k+60;z>-275*k;z-=20)if(sr()>.18)box((sr()-.5)*.5,.1,z,.7,.05,7,A.trim);
     for(const side of [-1,1])box(side*19.6,.09,-75*k,.45,.04,410*k+130,A.trim);
     for(let i=0;i<26;i++){const mx=(sr()-.5)*34,mz=120-sr()*560;place(cylinder,A.void,mx,.1,mz,1.5,.04,1.5);
      place(cylinder,A.groundStain,(sr()-.5)*36,.09,120-sr()*560,1.2+sr()*2,.025,.9+sr()*1.6,0,0,sr()*6.28)}
     for(const cz of [-50*k+22,-230*k+22])for(let i=-4;i<=4;i++)box(i*4.4,.1,cz,2.6,.045,5.5,A.trim)}
    const water=waterMat('#376c7b',3,44);box(-137*k,-.04,-65*k,64,.06,620*k+200,water);box(-137*k+35,.35,-65*k,3,.7,620*k+200,1);box(-137*k-35,.35,-65*k,3,.7,620*k+200,1);
    // Concrete revetment with an algae waterline and riprap stones along both banks.
    for(const side of [-1,1]){box(-137*k+side*33.4,.1,-65*k,1.6,1.1,620*k+200,A.concDarkW);
     box(-137*k+side*32.5,-.18,-65*k,.25,.55,620*k+200,A.algae);
     const br=rand(side>0?8181:9292);
     for(let i=0;i<46;i++)place(rocks[i%3],A.rock,-137*k+side*(31.2+br()*1.6),-.15,-65*k+(br()-.5)*(600*k),1.6+br()*2.6,.9+br()*1.2,1.6+br()*2.4,0,0,br()*6.28)}
    for(const z of [-50*k,-230*k,250]){box(-137*k,.45,z,80,.9,30,A.concW);for(const edge of [-1,1])box(-137*k,1.1,z+edge*14,80,1,1,2)}
    for(const x of [-24,24])for(let z=60*k+120;z>-260*k;z-=65){const dir=x<0?1:-1;box(x,5,z,.45,10,.45,1);box(x,1.1,z,.9,2.2,.9,1);box(x+dir*1.6,9.8,z,3.4,.3,.35,1);box(x+dir*3.1,9.55,z,1.5,.45,.8,1);glow(x+dir*3.1,9.3,z,1.3,.18,.65,2)}
   }else if(layout.map==='night-foundry'){
    foundryYard(k);
   }else if(layout.map==='snow-communications'){
    box(0,.03,-90*k+60,50,.06,425*k+250,A.snowRoad); // nopperi-13: packed-snow carriageway, not a white slab
    for(const x of [-14,-7,7,14])box(x,.075,-90*k+60,2.6,.03,420*k+250,A.snowTrack); // polished tyre tracks
    for(const side of [-1,1])box(side*24.2,.32,-90*k+60,3.2,.64,425*k+250,2); // ploughed snow banks
    {const sr=rand(424242);for(let z=120*k+60;z>-300*k;z-=18)if(sr()>.22)box((sr()-.5)*.6,.09,z,.8,.04,8,0)} // worn centre dashes
    for(const side of [-1,1])for(let i=-3;i<6;i++){const h=45+((i+3)%3)*28;rockMass(side*(175+(i+4)%2*25)*k,(-i*85+90)*k,70,h,80,(i+3)*31+(side>0?7:0),true)}
    for(const z of [40*k,-90*k,-220*k,300])for(const x of [-28,28]){box(x,2,z,.6,4,.6,1);glow(x,4,z,1,.3,1,1)}
   }else if(layout.map==='saryshagan-silos'){
    // A service road from the approach to the silo field, with cable runs and sand-blown paving; no lights (it is a dry plain).
    box(0,.04,-60*k,16,.08,520*k,3);for(let z=410;z>-300*k;z-=26)box(0,.1,z,.6,.05,8,2);
    for(const [x,z] of [[-72,-112],[68,-198],[0,-292]]){box(x*k,.05,z*k,34,.1,34,1);box(x*k*.5,.09,z*k,Math.abs(x*k)||2,.1,1.2,2)}
   }else if(layout.map==='baikonur-spaceport'){
    for(let z=390;z>-300;z-=28){for(const x of [-23,23]){box(x,.1,z,1.2,.15,4,1);glow(x,.19,z,.65,.03,2.8,1)}for(const side of [-1,1])place(cube,A.hazard,side*2,.1,z,4,.04,.6,0,0,side*.55)}
    // Inland semi-desert launch ground: concrete aprons, service rails and pad lighting; no coast or sea strip.
    box(0,.035,-130*k,200,.07,220*k,A.concPad);
    // 2026-11-16 audit: the apron read as a flat dark-green board. Poured concrete in 20 m bays: dark expansion joints, a few weathered/patched bays and burn scars near the pads.
    {const D=220*k,z0=-130*k;for(let x=-100;x<=100;x+=20)box(x,.075,z0,.3,.02,D,A.void);for(let z=-D/2;z<=D/2;z+=20)box(0,.075,z0+z,200,.02,.3,A.void);
     const pr=rand(905),patchA=std('#6b6c64',.95,.04),patchB=std('#4d504c',.97,.03);for(let i=0;i<14;i++){const bx=-90+Math.floor(pr()*10)*20,bz=z0-D/2+10+Math.floor(pr()*Math.floor(D/20))*20;box(bx,.072,bz,19.4,.01,19.4,pr()>.5?patchA:patchB)}}
for(const x of [-98,98])box(x*k,.08,-130*k,1.2,.08,210*k,2);
    {const br=rand(70707);for(let i=0;i<26;i++)place(cylinder,A.groundStain,(br()-.5)*180,.09,(-230+br()*200)*k,2.5+br()*5,.02,1.8+br()*3.4,0,0,br()*6.28);
     for(let i=0;i<10;i++){const tx=(br()-.5)*170,tz=(-220+br()*190)*k,a=(br()-.5)*.7;
      part(A.groundStain,tx,.09,tz,.55,.02,10+br()*16,0,a,0);part(A.groundStain,tx+3.1,.09,tz,.55,.02,10+br()*16,0,a,0)}
     box(88,.06,-130*k,.9,.05,214*k,A.void);for(let z=-20;z>=-240;z-=4)box(88,.11,z*k,.8,.04,.45,A.steel)}
    box(105*k,.12,-190*k,100,.24,170,3);for(const x of [-34,34])box(105*k+x,.3,-190*k,1,.1,156,2);for(const z of [-68,68])box(105*k,.3,-190*k+z,72,.1,1,2);
    for(let i=0;i<5;i++){box(-112*k+i*12,.04,45*k,5,.06,80,2);glow(-105*k+i*12,.12,-10*k,1,.1,1,0)}
   }else if(layout.map==='aktau-harbor'){
    // The quay (authored coordinates, x k): a lighter concrete apron along the water with the crane rails in it, the
    // quay wall dropping four metres to the sea, and the sea itself, one dark slab with a dusk sheen.
    box(38*k,.05,-140*k,36*k,.1,400*k,A.concQuay);
    for(const x of [44,60])box(x*k,.13,-140*k,1.1,.12,380*k,2);
    box(56.5*k,-2,-140*k,3,4.2,400*k,A.concDarkW);
    const water=waterMat('#2e5f6b',30,54);box(265*k,-4.05,-140*k,420*k,.1,760*k,water);
    // Quay weathering: expansion joints, oil stains, tyre arcs, drainage channel with grates,
    // bollards with caps, tyre fenders and an algae/rust waterline band on the quay wall.
    {const qr=rand(60606);
     for(let z=60;z>=-340;z-=20)box(38*k,.11,z*k,36*k,.02,.35,A.void);
     for(let i=0;i<34;i++)place(cylinder,A.groundStain,(24+qr()*28)*k,.115,(-330+qr()*380)*k,2.5+qr()*5,.025,1.8+qr()*3.4,0,0,qr()*6.28);
     for(let i=0;i<12;i++){const tx=(26+qr()*24)*k,tz=(-320+qr()*360)*k,a=(qr()-.5)*.6;
      part(A.groundStain,tx,.11,tz,.55,.02,10+qr()*16,0,a,0);part(A.groundStain,tx+3.1,.11,tz,.55,.02,10+qr()*16,0,a,0)}
     box(53.5*k,.07,-140*k,.9,.06,396*k,A.void);
     for(let z=56;z>=-336;z-=4)box(53.5*k,.12,z*k,.8,.04,.45,A.steel);
     box(58.06*k,-3.1,-140*k,.14,2.2,400*k,A.algae);
     box(58.05*k,-.7,-140*k,.12,1.6,400*k,A.rustSteel);
     for(let z=48;z>=-328;z-=24){cyl(A.fender,58.3*k,-1.7,z*k,1.05,.55,Math.PI/2);
      cyl(A.fender,58.3*k,-1.7,(z-12)*k,.85,.5,Math.PI/2)}}
    for(let z=40;z>=-320;z-=45){cyl(A.steel,52*k,.75,z*k,.55,1.5);cyl(A.steel,52*k,1.55,z*k,.78,.35);
     // Port light tower at the old lamp pole position, head to sea (+X).
     portProp('light',20*k,0,z*k,Math.PI/2,1,14/14.65,1);
     glow(20*k+.4,13.6,z*k,1.2,.25,2.2,2)}
    // Port set additions on existing open ground. Only the new props get
    // colliders; no existing placement or collider moves. Container stack
    // on the quay between the two east yards, fuel tank west of the
    // warehouses, fence run on the west edge of the south-east yard.
    portProp('stack',48,0,-132,Math.PI/2);
    colliders.push({minX:44.2,maxX:49.8,minY:0,maxY:7.8,minZ:-144.7,maxZ:-125.9,height:7.8,kind:'container-stack',walkable:true});
    portProp('tank',-175,0,-225,0);
    colliders.push({minX:-182.6,maxX:-168.2,minY:0,maxY:8,minZ:-231.8,maxZ:-218.2,height:8,kind:'fuel-tank',walkable:true});
    portProp('fence',40,0,-90,Math.PI/2);
    colliders.push({minX:39.9,maxX:40.5,minY:0,maxY:3,minZ:-102.1,maxZ:-77.9,height:3,kind:'fence',walkable:false});
   }else if(layout.map==='cave-hangar'){
    // Stage 13 (docs/design/2026-11-21-cave-hangar.md): the cavern. Rough rock walls along both sides, a rock ceiling at layout.ceiling
    // with a square-ish skylight over the carrier's circle, and work lamps on the walls (emissive strips, no real lights: OPPO budget).
    const H=layout.ceiling||120,sk=layout.skylight||{x:0,z:-375,r:105},X0=-260,X1=260,Z0=-520,Z1=500,T0=8;
    const ceil=std('#2a2622',.98,.02,{flatShading:true});
    // ceiling slab in four pieces around the hole
    box((X0+X1)/2,H+T0/2,(sk.z+sk.r+Z1)/2,X1-X0,T0,Z1-(sk.z+sk.r),ceil);box((X0+X1)/2,H+T0/2,(Z0+sk.z-sk.r)/2,X1-X0,T0,(sk.z-sk.r)-Z0,ceil);
    box((X0+sk.x-sk.r)/2,H+T0/2,sk.z,(sk.x-sk.r)-X0,T0,sk.r*2,ceil);box((sk.x+sk.r+X1)/2,H+T0/2,sk.z,X1-(sk.x+sk.r),T0,sk.r*2,ceil);
    // the shaft above the hole and daylight falling through it
    for(const [dx,dz,w,d] of [[-1,0,6,sk.r*2],[1,0,6,sk.r*2],[0,-1,sk.r*2,6],[0,1,sk.r*2,6]])box(sk.x+dx*sk.r,H+40,sk.z+dz*sk.r,w,80,d,ceil);
    const shaft=keepM(new T.MeshBasicMaterial({color:'#cfe2f2',transparent:true,opacity:.07,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));box(sk.x,H/2+4,sk.z,sk.r*1.5,H,sk.r*1.5,shaft);
    box(sk.x,H+79,sk.z,sk.r*2,1,sk.r*2,keepM(new T.MeshBasicMaterial({color:'#9fc0dc',toneMapped:false})));
    // walls: a row of rock masses each side, and hanging rocks under the ceiling
    for(let z=Z1-40;z>Z0;z-=70){for(const side of [-1,1]){const x=side*(X1-18);rockMass(x,z,46,H+10,72,Math.round(z*3+side*17),false)}}
    for(let z=Z0+40;z<Z1-40;z+=80){rockMass(z%160?-130:120,Z0+20,80,H+10,50,z,false)}
    // Wall-foot grounding only (original wall shapes unchanged): a damp stain strip along both feet and a
    // sparse scatter of small flat fallen stones, so the walls meet the floor instead of standing on it.
    {const r=rand(4711);for(const side of [-1,1]){box(side*(X1-44),.06,-10,34,.12,940,A.groundStain);
      for(let z=Z1-40;z>Z0+30;z-=13)if(r()>.35)
       place(rocks[Math.floor(r()*3)],A.rock,side*(X1-54-r()*16),.25,z+(r()-.5)*14,1.4+r()*2.2,.6+r()*.8,1.4+r()*2,0,0,r()*6.28)}}
    // Hangar floor: poured concrete apron down the middle with expansion joints, guide lines and oil stains,
    // so the working floor reads as built ground against the raw cavern rock at the edges.
    {const apron=std('#3b3d3f',.95,.05),joint=std('#26282a',.98,.02),stain=std('#100f0e',.9,0),wornLine=std('#7d6428',.9,.05),r=rand(1357);
     if(typeof document!=='undefined'){const cv=document.createElement('canvas');cv.width=cv.height=512;const g=cv.getContext('2d'),rr=rand(777);
      g.fillStyle='#4b4e52';g.fillRect(0,0,512,512);
      for(let i=0;i<9000;i++){const v=52+rr()*38;g.fillStyle=`rgb(${v},${v+2},${v+5})`;g.fillRect(rr()*512,rr()*512,2,2)}
      for(let i=0;i<12;i++){g.fillStyle=`rgba(18,17,15,${.06+rr()*.12})`;g.beginPath();g.ellipse(rr()*512,rr()*512,14+rr()*46,9+rr()*28,rr()*3,0,7);g.fill()}
      g.strokeStyle='rgba(20,20,22,.55)';for(let i=0;i<14;i++){g.beginPath();let x=rr()*512,y=rr()*512;g.moveTo(x,y);for(let k=0;k<6;k++){x+=(rr()-.5)*90;y+=(rr()-.5)*90;g.lineTo(x,y)}g.stroke()}
      const tex=keepTexture(new T.CanvasTexture(cv));tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(8,48);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;
      apron.map=tex;apron.color.set('#9aa0a4')} // no bump map: B71, see the caveFill note above
     box(0,.05,-40,150,.1,900,apron);
     for(const x of [-79,79])box(x,.04,-40,8,.08,900,std('#33302b',.98,.02));
     for(let z=-480;z<=420;z+=30)box(0,.11,z,150,.02,.5,joint);
     for(const x of [-50,0,50])box(x,.11,-40,.5,.02,900,joint);
     for(const x of [-38,38])for(let z=-470;z<400;z+=46)if(r()>.18)box(x,.12,z,.8,.02,40,wornLine);
     for(let i=0;i<26;i++){const x=(r()-.5)*130,z=-460+r()*860,s=3+r()*7;
      place(cylinder,stain,x,.115,z,s,.02,s*.7,0,0,r()*6.28)}
     for(let z=360;z>-460;z-=82)for(const x of [-66,66]){box(x,.16,z,3.2,.14,9,joint);for(let k=0;k<5;k++)box(x,.24,z-3.6+k*1.8,2.8,.04,.5,A.steel)}}
    // work lamps on both walls and a floor path of marker lights to the dock
    for(let z=Z1-60;z>Z0+40;z-=55){for(const side of [-1,1]){const x=side*(X1-44);box(x,10,z,.6,20,.6,1);
      box(x-side*.8,20.9,z,1.6,.5,6,A.steel);glow(x-side*1.2,20.4,z,1,1.2,5,2);
}}
    for(let z=380;z>-470;z-=30){glow(-34,.12,z,1.4,.08,1.4,0);glow(34,.12,z,1.4,.08,1.4,0)}
   }
  }else{
   // 2026-11-06: stage 8's fortress is an asteroid (asteroid-fortress.js; docs/design/2026-11-06-asteroid-fortress.md), replacing the old
   // frame of pylons, beams and sectors. It sits far behind the arena; its hangar, reactors and batteries are the stage's targets.
   if(layout.map==='orbital-fortress'&&globalThis.AsteroidFortress){
    fortress=globalThis.AsteroidFortress.create(T,{});const origin=new T.Vector3(0,60,-1180);fortress.root.position.copy(origin);root.add(fortress.root);fortress.root.updateMatrixWorld(true);
    root.userData.fortress={api:fortress,origin:origin.clone()};
    // Structural boxes (hangar walls, floor, roof, door, deck, control rooms) and the rock itself. The reactors and guns get their colliders from their own targets,
    // so they vanish when destroyed.
    for(const c of fortress.anchors.colliders){if(/^(OUTER-RELAY|FORT-GUN)/.test(c.id))continue;const b=c.box.clone().translate(origin);colliders.push({minX:b.min.x,maxX:b.max.x,minY:b.min.y,maxY:b.max.y,minZ:b.min.z,maxZ:b.max.z,height:b.max.y,kind:'orbital',id:c.id,walkable:false})}
    colliders.push({minX:-1100,maxX:1100,minY:origin.y-900,maxY:origin.y+900,minZ:origin.z-1000,maxZ:origin.z+fortress.planeZ-8,height:origin.y+900,kind:'orbital',id:'fortress-rock',walkable:false});
   }
   if(layout.map==='derelict-fleet'){
    const rng=rand(2511);
    // Distant belt rocks are scenery. Only the large foreground rock slots block flight.
    for(let i=0;i<62;i++){
     const x=(rng()-.5)*1120,z=-420-rng()*620,y=70+x*.18+(rng()-.5)*120,size=7+rng()*30;
     place(rocks[i%rocks.length],A.rock,x,y,z,size,size*(.6+rng()*.5),size*(.7+rng()*.4),rng(),rng()*6,rng());
    }
   }
   const starGeo=keepG(new T.BufferGeometry()),positions=[];for(let i=0;i<360;i++){const y=1-2*(i+.5)/360,r=Math.sqrt(1-y*y),a=i*2.3999632297;positions.push(Math.cos(a)*r*1600,y*1600,Math.sin(a)*r*1600)}starGeo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   const stars=new T.Points(starGeo,keepM(new T.PointsMaterial({color:'#d1e3f1',size:1.6,sizeAttenuation:false,fog:false})));stars.name='distant-stars';root.add(stars);
   // Procedural, stylized Earth; no externally sourced texture or canvas needed.
   const earthGeo=keepG(new T.SphereGeometry(720,64,40)),night=layout.map==='derelict-fleet';
   // nopperi-16: Earth night side lift v2 (land mask city lights, tint restored) + soft terminator + fresnel atmosphere (arasagashi 5)
   const earthMaterial=keepM(new T.ShaderMaterial({fog:false,
    uniforms:{map:{value:null},tint:{value:new T.Color(night?'#8299b5':'#adc6d8')},hasMap:{value:0}},
    vertexShader:'varying vec2 vUv;varying vec3 vN;varying vec3 vW;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:'uniform sampler2D map;uniform vec3 tint;uniform float hasMap;varying vec2 vUv;varying vec3 vN;varying vec3 vW;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}void main(){vec3 base=hasMap>0.5?texture2D(map,vUv).rgb:tint;vec3 N=normalize(vN);vec3 V=normalize(cameraPosition-vW);vec3 sun=normalize(vec3(0.55,0.75,0.35));float d=dot(N,sun);float day=smoothstep(-0.45,0.65,d);float lum=dot(base,vec3(0.299,0.587,0.114));float land=smoothstep(-0.02,0.06,max(base.r,base.g)-base.b);vec3 lifted=pow(base*tint*1.35,vec3(0.58));vec3 nightCol=lifted*vec3(0.62,0.82,1.18)+vec3(0.015,0.035,0.085)+land*vec3(0.045,0.055,0.045);vec3 col=mix(nightCol,base*tint*1.55,day);float cluster=smoothstep(0.30,0.80,hash(floor(vUv*vec2(90.0,45.0))+7.0));float city=step(0.945,hash(floor(vUv*vec2(720.0,360.0))))*land*cluster*smoothstep(0.30,-0.25,d);col+=vec3(1.0,0.72,0.38)*city*1.15;float fres=pow(1.0-max(dot(N,V),0.0),2.6);col+=vec3(0.25,0.55,1.0)*fres*(0.25+0.75*day)*0.85;gl_FragColor=vec4(col,1.0);}'}));
   {const useMap=t=>{if(disposed)return;earthMaterial.uniforms.map.value=t;earthMaterial.uniforms.hasMap.value=1};if(earthMap)useMap(earthMap);else if(typeof document!=='undefined'){earthWaiters.add(useMap);earthWaiter=useMap;prepareEarth(T)}}
   const earth=new T.Mesh(earthGeo,earthMaterial);earth.position.set(...(layout.map==='orbital-fortress'?[1500,-1300,-2700]:[650,-740,-1400]));earth.rotation.y=.7;earth.name='earth-limb';root.add(earth);
   const rim=new T.Mesh(keepG(new T.SphereGeometry(730,32,16)),keepM(new T.MeshBasicMaterial({color:'#6eb9e3',transparent:true,opacity:.2,side:T.BackSide,depthWrite:false,fog:false})));rim.position.copy(earth.position);rim.name='thin-atmosphere';root.add(rim);
  }
  // Batches that differ only in flat colour share one instanced draw: the colour moves to instanceColor
  // (applied in <color_fragment>, before weatherize), so the look is unchanged and each ground stage
  // draws (and shadows) fewer scenery meshes. Textured or custom-shader materials are left as they were.
  const plainSig=m=>{if(!m||m.map||m.bumpMap||m.normalMap||m.emissiveMap||m.alphaMap||m.roughnessMap||m.metalnessMap||m.vertexColors)return null;
   if(m.onBeforeCompile&&m.userData.weather===undefined&&m.onBeforeCompile!==T.Material.prototype.onBeforeCompile)return null;
   if(m.isMeshStandardMaterial&&m.type==='MeshStandardMaterial')return ['S',m.roughness,m.metalness,m.userData.weather||0,m.emissive.getHexString(),m.emissiveIntensity,m.transparent,m.opacity,m.side,m.depthWrite,m.fog,m.toneMapped,m.flatShading,m.blending].join();
   if(m.type==='MeshBasicMaterial')return ['B',m.transparent,m.opacity,m.side,m.depthWrite,m.fog,m.toneMapped,m.blending].join();return null};
  const merged=new Map();for(const b of batches.values()){const sig=plainSig(b.mat);const k=sig===null?'solo:'+b.geo.uuid+b.mat.uuid:b.geo.uuid+'|'+sig;let g=merged.get(k);if(!g)merged.set(k,g={geo:b.geo,parts:[]});g.parts.push(b)}
  const drawBatches=[];for(const g of merged.values()){if(g.parts.length===1){drawBatches.push(g.parts[0]);continue}
   const base=g.parts[0].mat,mat=keepM(base.isMeshStandardMaterial?new T.MeshStandardMaterial():new T.MeshBasicMaterial());mat.copy(base);mat.color.set(1,1,1);
   if(base.userData.weather)weatherize(mat,base.userData.weather);
   drawBatches.push({geo:g.geo,mat,items:g.parts.flatMap(p=>p.items),colors:g.parts.flatMap(p=>p.items.map(()=>p.mat.color))})}
  const dummy=new T.Object3D();for(const b of drawBatches){const mesh=new T.InstancedMesh(b.geo,b.mat,b.items.length);let i=0;for(const [x,y,z,w,h,d,rx,ry,rz] of b.items){if(b.colors)mesh.setColorAt(i,b.colors[i]);const terrainY=!space&&layout.terrain?.height(x,z)||0;dummy.position.set(x,y+terrainY,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i++,dummy.matrix)}mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.castShadow=!space;mesh.receiveShadow=!space;mesh.name='shared-scenery-batch';root.add(mesh)}
  // Reuse one material for each compatible authored texture family. Colour moves to instanceColor;
  // roughness and bump strength stay per source mesh in a vertex attribute. UV transforms are baked
  // into cloned geometry, so texture scale, surface response, geometry and draw-batch count stay put.
  // This keeps stages 2 and 5 under the material budget in both browser and headless Node checks.
  const imageIds=new WeakMap();let nextImageId=0;const imageId=image=>{if(!image)return 0;if(!imageIds.has(image))imageIds.set(image,++nextImageId);return imageIds.get(image)};
  const textureKey=(t,transformed=true)=>{if(!t)return null;return [imageId(t.image),t.mapping,t.channel,t.wrapS,t.wrapT,t.magFilter,t.minFilter,t.anisotropy,t.colorSpace,t.flipY,t.premultiplyAlpha,t.unpackAlignment,t.generateMipmaps,...(transformed?[...t.repeat.toArray(),...t.offset.toArray(),...t.center.toArray(),t.rotation]:[]) ]};
  const variantGroups=new Map();root.traverse(mesh=>{if(!mesh.isInstancedMesh)return;const m=mesh.material,family=m?.userData?.stageMaterialFamily;if(!family||m.vertexColors||m.map!==m.bumpMap)return;
   const key=JSON.stringify({geo:mesh.geometry.uuid,family,type:m.type,metalness:m.metalness,emissive:m.emissive?.getHexString(),emissiveIntensity:m.emissiveIntensity,transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest,side:m.side,depthWrite:m.depthWrite,depthTest:m.depthTest,colorWrite:m.colorWrite,fog:m.fog,toneMapped:m.toneMapped,blending:m.blending,flatShading:m.flatShading,normalScale:m.normalScale?.toArray(),aoMapIntensity:m.aoMapIntensity,envMapIntensity:m.envMapIntensity,weather:m.userData?.weather,shader:m.onBeforeCompile?.toString(),cacheKey:m.customProgramCacheKey?.(),textures:{map:textureKey(m.map,false),bump:textureKey(m.bumpMap,false),normal:textureKey(m.normalMap),emissive:textureKey(m.emissiveMap),alpha:textureKey(m.alphaMap),roughness:textureKey(m.roughnessMap),metalness:textureKey(m.metalnessMap),ao:textureKey(m.aoMap),light:textureKey(m.lightMap),env:textureKey(m.envMap)}});
   if(!variantGroups.has(key))variantGroups.set(key,[]);variantGroups.get(key).push({mesh,mat:m})});
  for(const group of variantGroups.values()){if(group.length<2)continue;const base=group[0].mat,shared=keepM(new T.MeshStandardMaterial().copy(base)),originalCompile=base.onBeforeCompile,originalCacheKey=base.customProgramCacheKey;shared.color.set(1,1,1);
   if(base.map){const sharedMap=base.map.clone();sharedMap.repeat.set(1,1);sharedMap.offset.set(0,0);sharedMap.center.set(0,0);sharedMap.rotation=0;sharedMap.updateMatrix();shared.map=sharedMap;shared.bumpMap=sharedMap;ownedTextures.add(sharedMap)}
   shared.onBeforeCompile=shader=>{originalCompile?.call(shared,shader);shader.vertexShader='attribute vec2 stageMaterialParams;\nvarying vec2 vStageMaterialParams;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvStageMaterialParams=stageMaterialParams;');shader.fragmentShader='varying vec2 vStageMaterialParams;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',T.ShaderChunk.roughnessmap_fragment.replace('float roughnessFactor = roughness;','float roughnessFactor = vStageMaterialParams.x;')).replace('#include <bumpmap_pars_fragment>',T.ShaderChunk.bumpmap_pars_fragment.replace('uniform float bumpScale;','').replaceAll('bumpScale * texture2D','vStageMaterialParams.y * texture2D'))};
   shared.customProgramCacheKey=()=>`${originalCacheKey?.call(base)||''}-stage-material-params-v1`;
   for(const {mesh,mat} of group){const geometry=mesh.geometry.clone();if(mat.map){mat.map.updateMatrix();const uv=geometry.attributes.uv;if(uv){for(let i=0;i<uv.count;i++){const point=new T.Vector3(uv.getX(i),uv.getY(i),1).applyMatrix3(mat.map.matrix);uv.setXY(i,point.x,point.y)}uv.needsUpdate=true}}geometries.add(geometry);mesh.geometry=geometry;
    const roughness=mat.roughness,bumpScale=mat.bumpScale||0,color=mat.color?.clone?.()||new T.Color(1,1,1),hadInstanceColor=!!mesh.instanceColor;if(!hadInstanceColor)mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(mesh.count*3),3);for(let i=0;i<mesh.count;i++){const value=new T.Color(1,1,1);if(hadInstanceColor){mesh.getColorAt(i,value);value.multiply(color)}else value.copy(color);mesh.setColorAt(i,value)}mesh.instanceColor.needsUpdate=true;
    const positions=mesh.geometry.attributes.position,values=new Float32Array(positions.count*2);for(let i=0;i<values.length;i+=2){values[i]=roughness;values[i+1]=bumpScale}mesh.geometry.setAttribute('stageMaterialParams',new T.BufferAttribute(values,2));mesh.material=shared}}
  // Aktau quay slab (2026-12-30, user adopted the Megascans-derived texture picture): the quay
  // instance (54 x 0.1 x 600 m) lives in the merged concrete-family mesh, so that mesh's
  // material is cloned and re-mapped (the UV repeats stay baked into the geometry) and the
  // quay instance colour goes back to white. The shared concrete material is untouched and no
  // draw call is added. Until the photo arrives the clone is neutral grey, never the old
  // canvas concrete (2026-12-21 user: no old-design insurance display); the sortie waits for
  // the photo in intermission-ui.js, direct demo entry swaps it in when it arrives.
  if(layout.map==='aktau-harbor'){
   let quayMesh=null,quayIndex=-1;const m4=new T.Matrix4(),pv=new T.Vector3(),qv=new T.Quaternion(),sv=new T.Vector3();
   root.traverse(mesh=>{if(quayMesh||!mesh.isInstancedMesh||mesh.material?.userData?.stageMaterialFamily!=='concrete')return;
    for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m4);m4.decompose(pv,qv,sv);
     if(Math.abs(sv.x-54)<.5&&Math.abs(sv.y-.1)<.05&&Math.abs(sv.z-600)<1){quayMesh=mesh;quayIndex=i;break}}});
   if(quayMesh){const mat=keepM(quayMesh.material.clone());quayMesh.material=mat;
    const whiteQuay=()=>{if(quayMesh.instanceColor){quayMesh.setColorAt(quayIndex,new T.Color(1,1,1));quayMesh.instanceColor.needsUpdate=true}};
    const applyQuay=tex=>{if(disposed)return;const t=keepTexture(tex.clone());t.repeat.set(1,1);t.needsUpdate=true;mat.map=t;mat.bumpMap=t;mat.color.set('#ffffff');mat.needsUpdate=true;whiteQuay()};
    const ready=globalThis.StageBackdrop?.aktauGroundTexture?.();
    if(ready)applyQuay(ready);
    else{const grey=keepTexture(new T.DataTexture(new Uint8Array([125,127,124,255]),1,1));grey.colorSpace=T.SRGBColorSpace;grey.needsUpdate=true;mat.map=grey;mat.bumpMap=grey;mat.color.set('#ffffff');mat.needsUpdate=true;whiteQuay();
     quayWaiter=globalThis.StageBackdrop?.onAktauGround?.(tex=>{quayWaiter=null;applyQuay(tex)})||null;
     globalThis.StageBackdrop?.prepareAktauGround?.(T)}}
  }
  if(!space&&layout.terrain)for(const c of colliders){const offset=layout.terrain.height((c.minX+c.maxX)/2,(c.minZ+c.maxZ)/2)||0;c.minY=(c.minY||0)+offset;c.maxY=(c.maxY||c.height)+offset;c.height=(c.height||c.maxY)+offset}
  root.userData.stageScenery={map:layout.map,environment:layout.environment,batches:drawBatches.length,colliders:colliders.length};
  function dispose(){if(disposed)return;disposed=true;if(quayWaiter){quayWaiter();quayWaiter=null}if(earthWaiter)earthWaiters.delete(earthWaiter);/* Beck 06:00: a disposed stage no longer waits for the Earth photo */fortress?.dispose();root.removeFromParent();root.traverse(o=>{if(o.isInstancedMesh)o.dispose()});for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of ownedTextures)t.dispose();root.clear();batches.clear()}
  const q=typeof location!=='undefined'&&/[?&]farParts=(\d+)(&|$)/.exec(location.search||''),v=q?+q[1]:250,farTick=typeof location!=='undefined'&&v>0?farParts(T,root,v===1?250:v):null;// 1 means 250
  return {root,colliders,dispose,fortress,farTick};
 }
 // The shared space rock loads shortly after the page starts so the first space stage already has it (about 0.6 MB; the stage never waits for it).
 // 2026-12-22: starts once the boot loading is done (same as RN-09), so it does not compete with the boot downloads.
 if(typeof document!=='undefined')setTimeout(function wait(n=0){const s=globalThis.gameState?.();if(globalThis.THREE&&((s&&s.modelReady&&['ready','failed'].includes(s.allyRigStatus))||n>=60))setTimeout(()=>loadDrift(globalThis.THREE),3000);else setTimeout(()=>wait(n+1),1000)},1000);
 return Object.freeze({create,farParts,preloadSpaceRock:T=>loadDrift(T),prepareDrift,driftReady:()=>!!drift,prepareEarth,earthReady:()=>!!earthMap,earthWaiting,needsDrift:layout=>layout?.environment==='space'&&(layout.spaceObstacles||[]).some(o=>o.kind==='asteroid')});
});
