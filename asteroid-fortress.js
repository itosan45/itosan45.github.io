/* NEREID asteroid fortress (2026-11-06 user: "the fortress does not look like a space fortress - Solomon, A Baoa Qu, Axis"; "destroy the
   asteroid's devices and the boss comes out"; "bigger, I want it to loom"). UC fortresses are mined asteroids turned into bases: a cratered
   rock with armour plating, a large mobile-suit port, a command tower on top and gun batteries on the surface (A Baoa Qu: two joined
   asteroids, a central tower on top). Decisions: docs/design/2026-11-06-asteroid-fortress.md.
   Everything is generated once. The rock is one smooth-shaded mesh (noise + craters, vertex colour); the hardware is instanced per
   geometry/material pair and the lights are one instanced emissive mesh, so the whole fortress is ~16 draw calls. Hardware instances are
   addressable by tag: a tag can be hidden (a destroyed device or gun), moved (the hangar doors slide open) or turned about a pivot (a gun
   head tracks the pilot) by rewriting its instance matrices, with no extra meshes.
   Model space: metres, the hangar port faces +Z (toward the arena), +Y up. The hardware is authored for a 400 m rock and scales with `size`. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.AsteroidFortress=api})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 function rng(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
 function hash(x,y,z,seed){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,2147483647)^Math.imul(seed,1274126177);h=Math.imul(h^h>>>13,1103515245);return((h^h>>>16)>>>0)/4294967296}
 function vnoise(x,y,z,seed){const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),xf=x-xi,yf=y-yi,zf=z-zi,s=t=>t*t*(3-2*t),u=s(xf),v=s(yf),w=s(zf);let r=0;
  for(let dx=0;dx<2;dx++)for(let dy=0;dy<2;dy++)for(let dz=0;dz<2;dz++)r+=hash(xi+dx,yi+dy,zi+dz,seed)*(dx?u:1-u)*(dy?v:1-v)*(dz?w:1-w);return r*2-1}
 function fbm(x,y,z,seed,oct=5){let a=.5,f=1,r=0;for(let i=0;i<oct;i++){r+=a*vnoise(x*f,y*f,z*f,seed+i*17);a*=.5;f*=2.03}return r}
 // Where the hardware sits on the front shelf, as (x, y) in metres at the 800 m size (the shelf plane is at 0.78 of the size from the centre).
 // Devices flank the port; batteries ring them. All of it is inside the stage's flight bounds (|x| < 470) so every target can be reached.
 // The battery GLB is loaded once per page and shared by every fortress built from it (its geometry and materials are never disposed).
 // 2026-12-22 旧表示撤去⑧: a failed or stalled load is not kept, so the next sortie loads it again; prepare() lets the sortie wait for all four.
 const FORTRESS_GLBS=['./assets/models/fortress-battery.glb','./assets/models/fortress-reactor.glb','./assets/models/fortress-hangar-doors.glb','./assets/models/fortress-tower.glb'];
 const glbCache=new Map(),glbReady=new Set(),loadGlb=path=>{if(!glbCache.has(path))glbCache.set(path,typeof window==='undefined'?Promise.resolve(null):Promise.all([import('./vendor/loaders/GLTFLoader.js'),import('./asset-stall-load.mjs?v=1')]).then(([{GLTFLoader},{stallLoad}])=>stallLoad(new GLTFLoader(),path)).then(g=>{const miss=missingParts(path,g);if(miss.length)throw new Error('missing parts: '+miss.join(', '));glbReady.add(path);return g}).catch(e=>{glbCache.delete(path);console.warn('Fortress GLB unavailable; will load again: '+path,e);return null}));return glbCache.get(path)};
 // Beck 05:53: a GLB that parses but lacks a part create() needs (a battery barrel, the reactor wreck, a door leaf, any tower mesh) used to count as ready
 // and the fortress kept the built-in part. Each file is checked for exactly what create() reads before it is kept; a short file is a failure.
 const hasMesh=o=>{let m=false;o?.traverse(c=>{if(c.isMesh)m=true});return m};
 const GUN_NODES=['base','head','barrel_L','barrel_R'],DOOR_NODES=['doorL1','doorL2','doorR1','doorR2'];
 function missingParts(path,g){const sc=g?.scene;if(!sc)return ['scene'];const need=n=>sc.getObjectByName(n);
  if(/fortress-battery/.test(path))return GUN_NODES.filter(n=>{const o=need(n);return !o||!(o.isMesh||o.children.some(c=>c.isMesh&&!GUN_NODES.includes(c.name)))});
  if(/fortress-reactor/.test(path))return ['vessel','vessel_wreck'].filter(n=>!hasMesh(need(n)));
  if(/fortress-hangar-doors/.test(path))return DOOR_NODES.filter(n=>!hasMesh(need(n)));
  if(/fortress-tower/.test(path))return hasMesh(sc)?[]:['mesh'];return []}
 const prepare=()=>Promise.all(FORTRESS_GLBS.map(loadGlb)).then(r=>r.every(Boolean)),ready=()=>FORTRESS_GLBS.every(p=>glbReady.has(p));
 const AsteroidFortressGun={load:()=>loadGlb('./assets/models/fortress-battery.glb')};
 const DEVICE_XY=[[-330,40],[330,40]],GUN_XY=[[-455,175],[455,185],[-195,250],[200,245],[-440,-150],[430,-155],[-70,300],[110,-245],[-300,-215],[305,-205]];
 function create(T,{seed=7,size=800}={}){
  const rootGroup=new T.Group();rootGroup.name='NEREID asteroid fortress';
  const gs=new Set(),ms=new Set(),g=x=>(gs.add(x),x),m=x=>(ms.add(x),x),rand=rng(seed),V=(x,y,z)=>new T.Vector3(x,y,z);
  const HK=size/400,PK=.56,PLANE=.78*size;
  // --- the rock ---------------------------------------------------------------------------------------------------------------
  // Two lobes like A Baoa Qu (a broad upper mass and a narrower lower cone), lumpy noise at two scales, impact craters with raised rims,
  // and a flattened front shelf where the hardware is built in.
  const AX=[1.25,.82,.92],LOWER={dir:V(0,-1,.15).normalize(),a:.55},craters=[];
  for(let i=0;i<26;i++){const d=V(rand()*2-1,rand()*2-1,rand()*2-1).normalize();if(d.z>.62&&Math.abs(d.y)<.45)continue;craters.push({d,r:.06+rand()*.17,depth:.03+rand()*.05})}
  function radius(d){
   let e=1/Math.sqrt((d.x/AX[0])**2+(d.y/AX[1])**2+(d.z/AX[2])**2);
   const low=d.dot(LOWER.dir);if(low>.3)e+=LOWER.a*Math.pow((low-.3)/.7,1.6);
   e*=1+.16*fbm(d.x*1.7+3,d.y*1.7,d.z*1.7,seed)+.055*fbm(d.x*5.1,d.y*5.1,d.z*5.1+9,seed+5,4)+.028*fbm(d.x*14,d.y*14,d.z*14,seed+9,3)+.014*fbm(d.x*34,d.y*34,d.z*34,seed+13,2)+.006*fbm(d.x*72,d.y*72,d.z*72,seed+17,2); // nopperi-10: rougher surface
   for(const c of craters){const a=Math.acos(Math.min(1,d.dot(c.d)));if(a<c.r*1.5){const t=a/c.r;e+=t<1?-c.depth*(1-t*t):c.depth*.45*Math.exp(-(((t-1.12)/.18)**2))}}
   if(d.z>.55){const plane=.78/d.z,k=Math.min(1,(d.z-.55)/.2);e=e*(1-k)+Math.min(e,plane+.025*fbm(d.x*9,d.y*9,0,seed+3,3))*k}
   return e*size}
  const surf=d=>d.clone().normalize().multiplyScalar(radius(d.clone().normalize()));
  function normalAt(d){d=d.clone().normalize();const t1=Math.abs(d.y)<.9?V(0,1,0).cross(d).normalize():V(1,0,0).cross(d).normalize(),t2=d.clone().cross(t1),e=.004,p=surf(d),a=surf(d.clone().addScaledVector(t1,e)).sub(p),b=surf(d.clone().addScaledVector(t2,e)).sub(p);return a.cross(b).normalize()}
  const rock=g(new T.IcosahedronGeometry(1,48)),pos=rock.attributes.position,col=new Float32Array(pos.count*3),nrm=new Float32Array(pos.count*3),tmp=V(0,0,0),cache=new Map();
  // Shared directions are evaluated once (the mesh is non-indexed: each corner appears in up to six triangles). Normals come from the
  // shape itself, so the rock is smooth-shaded; colour carries the rock detail.
  for(let i=0;i<pos.count;i++){tmp.fromBufferAttribute(pos,i).normalize();const key=tmp.x.toFixed(5)+','+tmp.y.toFixed(5)+','+tmp.z.toFixed(5);let c=cache.get(key);
   if(!c){const r=radius(tmp),n=normalAt(tmp),shade=.5+.5*fbm(tmp.x*7,tmp.y*7,tmp.z*7,seed+21,4),streak=.5+.5*fbm(tmp.x*2.5+4,tmp.y*9,tmp.z*2.5,seed+33,3),pit=Math.max(0,1-r/(size*.97)),up=Math.max(0,n.dot(tmp));
    const grain=.5+.5*fbm(tmp.x*58,tmp.y*58,tmp.z*58,seed+61,3),grain2=.5+.5*fbm(tmp.x*13+6,tmp.y*13,tmp.z*13,seed+67,3),dark=.5+.5*fbm(tmp.x*4.4+12,tmp.y*4.4,tmp.z*4.4,seed+71,3),
    k=.008+.15*shade+.08*streak+.14*grain+.09*grain2-.19*pit-.09*(1-up)-.14*Math.max(0,dark-.55)*2.2,warm=.5+.5*fbm(tmp.x*3.1+8,tmp.y*3.1,tmp.z*3.1,seed+47,3);
   c={r,n,k:Math.max(.014,k),warm};cache.set(key,c)}
   pos.setXYZ(i,tmp.x*c.r,tmp.y*c.r,tmp.z*c.r);nrm.set([c.n.x,c.n.y,c.n.z],i*3);col[i*3]=c.k*.46*(.78+.52*c.warm);col[i*3+1]=c.k*.46*(.88+.1*c.warm);col[i*3+2]=c.k*.46*(1.16-.5*c.warm)} // nopperi-11: darker rock, rust vs blue-grey patches
  rock.setAttribute('color',new T.BufferAttribute(col,3));rock.setAttribute('normal',new T.BufferAttribute(nrm,3));
  // Nopperi-10: spherical UVs + procedural bump so close views have rock grain, not clay. Canvas only.
  {const uv=new Float32Array(pos.count*2);for(let i=0;i<pos.count;i++){tmp.fromBufferAttribute(pos,i).normalize();
    uv[i*2]=Math.atan2(tmp.z,tmp.x)/(Math.PI*2)+.5;uv[i*2+1]=Math.acos(Math.min(1,Math.max(-1,tmp.y)))/Math.PI}
   rock.setAttribute('uv',new T.BufferAttribute(uv,2))}
  const rockMat=m(new T.MeshStandardMaterial({vertexColors:true,roughness:.97,metalness:.02}));
  if(typeof document!=='undefined'){const cv=document.createElement('canvas');cv.width=cv.height=512;const g=cv.getContext('2d'),rr=rng(4242);
   g.fillStyle='#808080';g.fillRect(0,0,512,512);
   for(let i=0;i<900;i++){const v=70+rr()*120,x=rr()*512,y=rr()*512,r=3+rr()*26; // wrapped in x for the uv seam
    for(const dx of [-512,0,512]){g.fillStyle=`rgba(${v},${v},${v},${.16+rr()*.3})`;g.beginPath();g.ellipse(x+dx,y,r,r*(.5+rr()*.7),rr()*3,0,7);g.fill()}}
   for(let i=0;i<160;i++){const x=rr()*512,y=rr()*512;for(const dx of [-512,0,512]){ // pits with a lit rim
     g.fillStyle='rgba(40,40,40,.5)';g.beginPath();g.ellipse(x+dx,y,2+rr()*7,1.5+rr()*5,0,0,7);g.fill();
     g.strokeStyle='rgba(210,210,210,.35)';g.lineWidth=1.2;g.beginPath();g.ellipse(x+dx,y+2,3+rr()*7,2+rr()*5,0,0,Math.PI);g.stroke()}}
   for(let i=0;i<26000;i++){const v=60+rr()*140;g.fillStyle=`rgba(${v},${v},${v},.55)`;g.fillRect(rr()*512,rr()*512,1.6,1.6)}
   const bt=new T.CanvasTexture(cv);bt.wrapS=bt.wrapT=T.RepeatWrapping;bt.repeat.set(10,5);bt.anisotropy=4;
   rockMat.bumpMap=bt;rockMat.bumpScale=6}
  const rockMesh=new T.Mesh(rock,rockMat);rockMesh.name='fortress rock';rootGroup.add(rockMesh);
  // --- hardware, instanced and addressable by tag ----------------------------------------------------------------------------
  const box=g(new T.BoxGeometry(1,1,1)),cyl=g(new T.CylinderGeometry(1,1,1,16)),cyl8=g(new T.CylinderGeometry(1,1,1,8)),torus=g(new T.TorusGeometry(1,.08,8,32)),dome=g(new T.SphereGeometry(1,16,8,0,Math.PI*2,0,Math.PI/2));
  // Plate weathering (2026-12-14 nopperi 3): one shared procedural texture (panel seams, rivets, grime
  // streaks, scorch blooms) on the built-in hardware so port walls, deck and platforms stop reading as
  // flat slabs. GLB parts keep their own materials. Canvas only, no transfer cost.
  const plateTex=(()=>{if(typeof document==='undefined')return null;const cv=document.createElement('canvas');cv.width=cv.height=512;
   const g=cv.getContext('2d'),rr=rng(13579);g.fillStyle='#b4b8ba';g.fillRect(0,0,512,512);
   for(let i=0;i<240;i++){const v=138+rr()*72;g.fillStyle=`rgba(${v},${v+2},${v+4},${.1+rr()*.22})`;
    g.beginPath();g.ellipse(rr()*512,rr()*512,10+rr()*74,6+rr()*36,rr()*3,0,7);g.fill()}
   for(let i=0;i<40;i++){g.fillStyle=`rgba(${98+rr()*34|0},${68+rr()*22|0},${42+rr()*16|0},${.07+rr()*.18})`;
    g.beginPath();g.ellipse(rr()*512,rr()*512,4+rr()*24,10+rr()*48,0,0,7);g.fill()}
   for(let i=0;i<30;i++){const x=rr()*512,y=rr()*320,len=70+rr()*180;const gr=g.createLinearGradient(0,y,0,y+len);
    gr.addColorStop(0,`rgba(26,24,22,${.07+rr()*.09})`);gr.addColorStop(1,'rgba(26,24,22,0)');g.fillStyle=gr;g.fillRect(x,y,3+rr()*15,len)}
   for(let i=0;i<9;i++){const x=rr()*512,y=rr()*512,r=18+rr()*52;const gr=g.createRadialGradient(x,y,2,x,y,r);
    gr.addColorStop(0,`rgba(20,18,16,${.3+rr()*.26})`);gr.addColorStop(1,'rgba(20,18,16,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
   g.strokeStyle='rgba(40,44,48,.55)';g.lineWidth=2;
   for(let x=0;x<=512;x+=86){g.beginPath();g.moveTo(x,0);g.lineTo(x,512);g.stroke()}
   for(let y=0;y<=512;y+=128){g.beginPath();g.moveTo(0,y);g.lineTo(512,y);g.stroke()}
   g.fillStyle='rgba(54,58,62,.8)';
   for(let x=0;x<=512;x+=86)for(let y=10;y<512;y+=26){g.beginPath();g.arc(x+6,y,2.2,0,7);g.fill();g.beginPath();g.arc(x-6,y,2.2,0,7);g.fill()}
   for(let i=0;i<7000;i++){const v=98+rr()*108;g.fillStyle=`rgba(${v},${v+2},${v+4},.5)`;g.fillRect(rr()*512,rr()*512,2,2)}
   const tex=new T.CanvasTexture(cv);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(6,6);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex})();
  const plated=(color,metalness,roughness)=>{const mm=m(new T.MeshStandardMaterial({color,metalness,roughness}));
   if(plateTex){mm.map=plateTex;mm.bumpMap=plateTex;mm.bumpScale=.9}return mm};
  const mat={steel:plated(0x79828a,.55,.52),dark:plated(0x363e44,.5,.62),
   armor:plated(0x5a655c,.45,.64),hazard:plated(0x9a7438,.4,.62),
   void:m(new T.MeshBasicMaterial({color:0x040506})),core:m(new T.MeshBasicMaterial({color:0xff9a48,toneMapped:false}))};
  const batches=new Map(),tags=new Map(),dummy=new T.Object3D(),lights=[],lightBase=[];let curTag=null;
  const note=(item)=>{if(curTag){if(!tags.has(curTag))tags.set(curTag,[]);tags.get(curTag).push(item)}};
  function put(geo,mt,frame,p,s,q){const key=geo.uuid+mt.uuid;if(!batches.has(key))batches.set(key,{geo,mt,items:[]});dummy.position.copy(p).applyMatrix4(frame);dummy.quaternion.setFromRotationMatrix(frame).multiply(q||new T.Quaternion());dummy.scale.set(...s);dummy.updateMatrix();const b=batches.get(key);b.items.push(dummy.matrix.clone());note({key,i:b.items.length-1})}
  const tag=(name,fn)=>{const prev=curTag;curTag=name;fn();curTag=prev};
  // A local frame on the rock at direction d: origin on the surface (sunk by `sink`), +Y along the surface normal, +Z toward `facing`.
  function frameAt(d,sink=2,facing=V(0,0,1)){const n=normalAt(d),p=surf(d).addScaledVector(n,-sink*HK),z=facing.clone().addScaledVector(n,-facing.dot(n));if(z.lengthSq()<1e-4)z.set(1,0,0);z.normalize();const x=n.clone().cross(z).normalize();return new T.Matrix4().makeBasis(x,n,z).setPosition(p)}
  const flatFrame=p=>new T.Matrix4().makeBasis(V(1,0,0),V(0,1,0),V(0,0,1)).setPosition(p);
  const at=(geo,mt,f,x,y,z,sx,sy,sz,q)=>put(geo,mt,f,V(x*HK,y*HK,z*HK),[sx*HK,sy*HK,sz*HK],q),Qx=a=>new T.Quaternion().setFromAxisAngle(V(1,0,0),a),Qz=a=>new T.Quaternion().setFromAxisAngle(V(0,0,1),a),Qy=a=>new T.Quaternion().setFromAxisAngle(V(0,1,0),a);
  const light=(f,x,y,z,s=1.6,red=false)=>{const p=V(x*HK,y*HK,z*HK).applyMatrix4(f);const k=lights.length;lights.push({p,s:s*HK,red});note({light:true,i:k})};
  // A bar between two local points (unscaled), r thick.
  function bar(mt,f,a,b,r){const A=V(...a),B=V(...b),d=B.clone().sub(A),L=d.length();if(L<1e-6)return;const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()),mid=A.clone().add(B).multiplyScalar(.5);at(cyl8,mt,f,mid.x,mid.y,mid.z,r,L,r,q)}
  const colliders=[];
  // Axis-aligned bounds of a local box, for collision (the boss and the rest of the stage use plain boxes).
  function solid(id,f,x,y,z,sx,sy,sz){const b=new T.Box3();for(const ax of [-.5,.5])for(const ay of [-.5,.5])for(const az of [-.5,.5])b.expandByPoint(V((x+ax*sx)*HK,(y+ay*sy)*HK,(z+az*sz)*HK).applyMatrix4(f));colliders.push({id,box:b});return b}
  const anchors={devices:[],batteries:[],colliders};
  // Port: a mobile-suit hangar built out from the shelf. Walls, roof and floor slabs make a real cavity (150 wide, 104 tall, 150 deep at the
  // authoring size) with the rock as its back wall; two telescoping door leaves per side close the mouth; a landing deck sticks out in
  // front; the boss waits inside on launch rails. Port dimensions carry a further PK factor, so the whole port is about 280 m wide.
  const DEPTH=150,P=PK;
  {const d=V(0,-.1,1).normalize(),p=surf(d).clone(),pf=flatFrame(p),ap=(geo,mt,x,y,z,sx,sy,sz,q)=>at(geo,mt,pf,x*P,y*P,z*P,sx*P,sy*P,sz*P,q),lp=(x,y,z,s,red)=>light(pf,x*P,y*P,z*P,s,red),sp=(id,x,y,z,sx,sy,sz)=>solid(id,pf,x*P,y*P,z*P,sx*P,sy*P,sz*P);
   // shell: side walls, roof and floor slabs around the cavity, back wall
   for(const s of [-1,1])ap(box,mat.armor,s*100,0,DEPTH/2,50,168,DEPTH);
   ap(box,mat.armor,0,66,DEPTH/2,150,36,DEPTH);ap(box,mat.armor,0,-66,DEPTH/2,150,36,DEPTH);
   ap(box,mat.void,0,0,-1,150,104,2);// the back wall: a deep recess
   ap(box,mat.dark,0,88,DEPTH/2,260,8,DEPTH+6);// roof girder
   sp('port-wall-l',-100,0,DEPTH/2,50,168,DEPTH);sp('port-wall-r',100,0,DEPTH/2,50,168,DEPTH);sp('port-roof',0,66,DEPTH/2,150,36,DEPTH);sp('port-floor',0,-66,DEPTH/2,150,36,DEPTH);sp('port-back',0,0,-4,150,104,8);
   // interior: launch rails, ceiling light strips, wall pilasters with lights, gantry arches
   for(const x of [-26,26])ap(box,mat.steel,x,-50,DEPTH/2,5,3,DEPTH-8);
   for(let i=0;i<11;i++){lp(-60+i*12,-30,4,1.6,i%5===2);lp(-60+i*12,34,4,1.4)}for(const x of [-26,26])for(let i=0;i<10;i++)lp(x,-47.5,12+i*14,1.2)
   for(let i=0;i<14;i++){const z=14+i*10;for(const x of [-52,52])lp(x,50,z,1.8);ap(box,mat.dark,0,50,z,150,1.6,1.6)}
   for(let i=0;i<6;i++){const z=18+i*24;for(const s of [-1,1]){ap(box,mat.steel,s*73,0,z,4,100,5);lp(s*70,-30,z,1.4,i%3===0)}}
   for(const z of [48,112]){ap(box,mat.dark,0,46,z,150,4,6);for(const s of [-1,1])ap(box,mat.dark,s*71,0,z,8,100,6)}
   // front: pillars and lip frame around the mouth (shallow, so the door leaves can pass in front of them), buttresses on the outer wall
   ap(box,mat.armor,0,58,DEPTH+6,170,14,12);ap(box,mat.armor,0,-58,DEPTH+6,170,14,12);
   for(const s of [-1,1]){ap(box,mat.steel,s*80,0,DEPTH+3,10,116,6);ap(box,mat.steel,s*122,0,DEPTH+8,8,168,16);for(let i=0;i<7;i++)lp(s*80,-48+i*16,DEPTH+6.5,1.3,i%3===0)}
   for(let i=0;i<9;i++)lp(-64+i*16,64,DEPTH+13,1.9);
   // door leaves: inner pair travels 75, outer pair 37.5, so they stack at |x| 75..112 and clear the 150 mouth
   const leaf=(name,cx,z)=>tag(name,()=>{ap(box,mat.steel,cx,0,z,37.5,100,3);for(let i=-3;i<=3;i++)ap(box,mat.armor,cx+i*5,0,z+1.8,1.2,96,1.2);ap(box,mat.hazard,cx,-47,z+1.8,36,3,.8);ap(box,mat.hazard,cx,47,z+1.8,36,3,.8);ap(box,mat.dark,cx,0,z+1.8,37.5,1.2,.6)});
   leaf('doorL2',-56.25,DEPTH+1.5);leaf('doorL1',-18.75,DEPTH+5);leaf('doorR2',56.25,DEPTH+1.5);leaf('doorR1',18.75,DEPTH+5);
   sp('port-door',0,0,DEPTH+3,150,104,8);
   // landing deck out in front, with underside brackets back to the floor slab, edge lights and deck stripes
   ap(box,mat.steel,0,-62,DEPTH+50,150,6,100);sp('port-deck',0,-62,DEPTH+50,150,6,100);
   for(const x of [-70,-23,23,70])bar(mat.dark,pf,[x*P,-66*P,(DEPTH+90)*P],[x*P,-96*P,(DEPTH+10)*P],1.6*P);
   for(let i=0;i<12;i++)for(const s of [-1,1])lp(s*72,-58.5,DEPTH+8+i*8,1.5,i%4===0);
   for(const x of [-30,30])ap(box,mat.hazard,x,-58.8,DEPTH+58,3,.4,80);
   // control rooms bolted to the outer walls
   for(const s of [-1,1]){ap(box,mat.armor,s*147,-40,DEPTH-36,44,30,44);ap(box,mat.dark,s*147,-24,DEPTH-36,36,3,36);for(let i=0;i<6;i++)lp(s*147+(i-2.5)*6,-34,DEPTH-13.4,1.3);sp('port-room-'+(s<0?'l':'r'),s*147,-40,DEPTH-36,44,30,44)}
   anchors.port={matrix:pf.clone(),origin:p.clone(),
    // rest position of the boss inside (a little way in from the back wall), where it flies out to (past the deck), and the mouth plane
    bossRest:V(0,0,DEPTH*.4*P*HK).applyMatrix4(pf),bossOut:V(0,-4*HK,(DEPTH+110)*P*HK).applyMatrix4(pf),mouth:V(0,0,(DEPTH+3)*P*HK).applyMatrix4(pf),
    doorTravel:{doorL1:-75*P*HK,doorL2:-37.5*P*HK,doorR1:75*P*HK,doorR2:37.5*P*HK},cavity:{w:150*P*HK,h:104*P*HK,d:DEPTH*P*HK}}}
  // Command tower on the summit (A Baoa Qu's central tower): a stepped base, a tall shaft, the bridge with window strips, masts and a dish.
  tag('tower',()=>{const d=V(.05,1,.25).normalize(),f=frameAt(d,10,V(0,0,1));
   at(cyl8,mat.armor,f,0,8,0,46,20,46);at(cyl8,mat.dark,f,0,22,0,30,10,30);at(cyl,mat.steel,f,0,60,0,12,70,12);
   at(box,mat.armor,f,0,104,0,58,20,30);at(box,mat.dark,f,0,118,0,40,8,22);for(let i=0;i<9;i++){light(f,-24+i*6,106,15.3,1.3);light(f,-24+i*6,100,15.3,1.1)}
   for(const s of [-1,1]){at(cyl8,mat.steel,f,s*22,138,0,.9,40,.9);light(f,s*22,158,0,2.2,true)}at(dome,mat.steel,f,0,124,-4,10,6,10,Qx(-.5));
   for(let i=0;i<4;i++){const a=i*Math.PI/2+.4;at(box,mat.steel,f,Math.cos(a)*30,30,Math.sin(a)*30,6,40,6,Qz(.18*Math.cos(a)))}
   anchors.tower={matrix:f.clone()}});
  // Main devices (the targets that bring the boss out): two reactors standing upright on platforms cantilevered from the shelf. A ribbed
  // pressure vessel with a glowing core band, six radial radiator fins, a crown emitter, struts and coolant pipes back into the rock.
  DEVICE_XY.forEach(([x,y],k)=>{const d=V(x*size/800,y*size/800,PLANE).normalize(),p=surf(d),f=flatFrame(p.clone().add(V(0,-6*HK,60*HK))),sgn=Math.sign(x)||1;
   tag('dev'+k+'-base',()=>{at(box,mat.armor,f,0,0,0,64,6,58);at(box,mat.dark,f,0,-4,-26,64,4,10);
    for(const bx of [-24,24])bar(mat.dark,f,[bx,-3,-26],[bx,-30,-62],2.2);bar(mat.hazard,f,[-10,3,-29],[-10,3,-66],1.3);bar(mat.hazard,f,[10,3,-29],[10,3,-66],1.3)});
   tag('dev'+k+'-vessel',()=>{at(cyl8,mat.dark,f,0,7,0,24,8,24);at(cyl,mat.steel,f,0,34,0,15,46,15);for(const y2 of [16,26,44,54])at(cyl,mat.armor,f,0,y2,0,16.4,2.6,16.4);
    at(cyl,mat.core,f,0,35,0,15.6,5,15.6);at(cyl,mat.dark,f,0,60,0,10,6,10);at(torus,mat.core,f,0,64,0,12,12,12,Qx(Math.PI/2));at(dome,mat.steel,f,0,64,0,9,6,9);
    for(let i=0;i<6;i++){const a=i*Math.PI/3+.5,q=Qy(-a);at(box,mat.steel,f,Math.cos(a)*25,32,Math.sin(a)*25,16,36,1.6,q);at(box,mat.dark,f,Math.cos(a)*17,14,Math.sin(a)*17,4,4,4,q)}
    for(let i=0;i<6;i++)light(f,Math.cos(i*1.05)*16,70,Math.sin(i*1.05)*16,1.6,true)});
   const c=V(0,34*HK,0).applyMatrix4(f),radiusH=24*HK,id='OUTER-RELAY-'+(k?'B':'A'),box3=solid(id,f,0,25,-8,70,96,86);
   anchors.devices.push({id,index:k,side:sgn,position:c,matrix:f.clone(),
    spheres:[[V(0,22*HK,0).applyMatrix4(f),radiusH*.95],[V(0,38*HK,0).applyMatrix4(f),radiusH*.95],[V(0,54*HK,0).applyMatrix4(f),radiusH*.8]],box:box3,tags:['dev'+k+'-vessel','dev'+k+'-base'],top:V(0,64*HK,0).applyMatrix4(f)})});
  // Gun batteries across the near shelf: a turret ring and mount (fixed) and a head with twin barrels that turns toward the pilot.
  // Frames sit on the shelf: +Y is the outward normal (toward the arena), +Z world up.
  GUN_XY.forEach(([x,y],k)=>{const d=V(x*size/800,y*size/800,PLANE).normalize(),f=frameAt(d,2,V(0,1,0));
   tag('gun'+k+'-base',()=>{at(cyl8,mat.dark,f,0,3,0,17,6,17);at(cyl,mat.armor,f,0,9,0,12,6,12)});
   tag('gun'+k+'-head',()=>{at(box,mat.armor,f,0,17,0,20,10,22);at(box,mat.dark,f,0,23,-3,15,2.4,14);for(const s of [-1,1]){at(cyl8,mat.steel,f,s*5,38,2,1.8,32,1.8);at(cyl8,mat.dark,f,s*5,54,2,2.4,3,2.4)}at(box,mat.hazard,f,0,15,-9,12,5,3);light(f,0,23.4,-9,1.7,true)});
   const pivot=V(0,17*HK,0).applyMatrix4(f),rest=V(0,1,0).transformDirection(f).normalize();
   solid('FORT-GUN-'+k,f,0,12,0,24,26,26);
   anchors.batteries.push({id:'FORT-GUN-'+k,index:k,matrix:f.clone(),pivot,rest,muzzles:[-1,1].map(s=>V(s*5*HK,56*HK,2*HK).applyMatrix4(f)),sphere:[V(0,18*HK,0).applyMatrix4(f),16*HK],tags:['gun'+k+'-base','gun'+k+'-head'],head:'gun'+k+'-head'})});
  // Masts with beacons scattered over the near shelf.
  for(let i=0;i<14;i++){const d=V(rand()*2-1,rand()*1.6-.8,.3+rand()*.8).normalize(),f=frameAt(d,1,V(0,1,0));at(cyl8,mat.steel,f,0,11,0,.8,22,.8);at(box,mat.dark,f,0,1,0,5,3,5);light(f,0,22.5,0,1.6,true)}
  // build the instanced meshes
  const meshOf=new Map();
  for(const [key,b] of batches){const mesh=new T.InstancedMesh(b.geo,b.mt,b.items.length);b.items.forEach((x,i)=>mesh.setMatrixAt(i,x));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.frustumCulled=false;mesh.name='fortress hardware';rootGroup.add(mesh);meshOf.set(key,mesh)}
  const lightMat=m(new T.MeshBasicMaterial({color:0xffffff,toneMapped:false})),lightMesh=new T.InstancedMesh(g(new T.BoxGeometry(1,1,1)),lightMat,lights.length);
  lights.forEach((L,i)=>{dummy.position.copy(L.p);dummy.quaternion.identity();dummy.scale.setScalar(L.s);dummy.updateMatrix();lightBase.push(dummy.matrix.clone());lightMesh.setMatrixAt(i,dummy.matrix);lightMesh.setColorAt(i,new T.Color(L.red?0xff4a36:0xffc070))});
  lightMesh.instanceMatrix.needsUpdate=true;lightMesh.instanceColor.needsUpdate=true;lightMesh.computeBoundingSphere();lightMesh.frustumCulled=false;lightMesh.name='fortress lights';rootGroup.add(lightMesh);
  // Tag operations: hide (matrix null), or move/turn (a matrix applied on top of the authored one, in the fortress's own space).
  const ZERO=new T.Matrix4().makeScale(0,0,0),work=new T.Matrix4(),touched=new Set();
  function setTag(name,M){const items=tags.get(name);if(!items)return;touched.clear();
   for(const it of items){if(it.light){lightMesh.setMatrixAt(it.i,M?work.copy(M).multiply(lightBase[it.i]):ZERO);touched.add(lightMesh)}
    else{const mesh=meshOf.get(it.key),base=batches.get(it.key).items[it.i];mesh.setMatrixAt(it.i,M?work.copy(M).multiply(base):ZERO);touched.add(mesh)}}
   for(const mesh of touched)mesh.instanceMatrix.needsUpdate=true}
  const GUN_HEAD=/^gun(\d+)-head$/,gunHook=(name,hidden)=>{const k=GUN_HEAD.exec(name);if(k){gunModel.headHidden[+k[1]]=hidden;placeGun(+k[1])}const v=DEV_VESSEL.exec(name);if(v){reactorWrecked[+v[1]]=hidden;showReactor(+v[1])}};
  // Reactors from the Meta Muse Code GLB (accepted 2026-11-07 in round 2: docs/tasks/2026-11-06-muse-fortress-reactor-glb.md): base > vessel and
  // vessel_wreck. Destroying a reactor hides its vessel tag (fortress-runtime), which here swaps the GLB vessel for the wreck.
  const DEV_VESSEL=/^dev(\d+)-vessel$/,reactorWrecked=[false,false],reactorModels=[];
  function showReactor(k){const r=reactorModels[k];if(!r)return;r.vessel.visible=!reactorWrecked[k];r.wreck.visible=reactorWrecked[k]}
  const hide=name=>{setTag(name,null);gunHook(name,true)},show=name=>{setTag(name,new T.Matrix4());gunHook(name,false)},slide=new T.Matrix4();
  // Gun batteries from the Meta Muse Code GLB (accepted 2026-11-06 after three reviews: docs/tasks/2026-11-06-muse-fortress-battery-glb.md).
  // Parts base > head > barrel_L / barrel_R; the head origin is the pivot (0,17,0), barrels point +Y at rest. One InstancedMesh per part
  // primitive serves all ten guns (5 draws). Until the GLB has loaded, or if it fails, the instanced placeholder above stays in use.
  const batteries=anchors.batteries,gunModel={ready:false,parts:[],aim:batteries.map(()=>new T.Quaternion()),kick:batteries.map(()=>[0,0]),headHidden:batteries.map(()=>false)};
  const gunFrameQ=batteries.map(b=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(b.matrix))),gunScale=new T.Matrix4().makeScale(HK,HK,HK);
  const gW=new T.Matrix4(),gH=new T.Matrix4(),gB=new T.Matrix4(),gT=new T.Matrix4(),gQ=new T.Quaternion(),gOne=new T.Vector3(1,1,1),gP=new T.Vector3();
  function placeGun(k){if(!gunModel.ready)return;gW.copy(batteries[k].matrix).multiply(gunScale);
   gQ.copy(gunFrameQ[k]).invert().multiply(gunModel.aim[k]).multiply(gunFrameQ[k]);gH.copy(gW).multiply(gT.compose(gP.set(0,17,0),gQ,gOne));
   for(const part of gunModel.parts){let M;if(part.node==='base')M=gW;else if(gunModel.headHidden[k])M=ZERO;else if(part.node==='head')M=gH;
     else{const side=part.node==='barrel_L'?0:1;M=gB.copy(gH).multiply(gT.makeTranslation(side?5:-5,7-gunModel.kick[k][side],0))}
    part.mesh.setMatrixAt(k,M);part.mesh.instanceMatrix.needsUpdate=true}}
  function recoil(b,side){gunModel.kick[b.index][side]=1.4;placeGun(b.index)}
  let disposed=false;
  AsteroidFortressGun.load().then(gltf=>{if(!gltf||disposed)return;
   for(const node of ['base','head','barrel_L','barrel_R']){const o=gltf.scene.getObjectByName(node);if(!o)return;
    for(const mesh of o.isMesh?[o]:o.children.filter(c=>c.isMesh&&!['base','head','barrel_L','barrel_R'].includes(c.name))){const im=new T.InstancedMesh(mesh.geometry,mesh.material,batteries.length);im.name='fortress battery '+node;im.frustumCulled=false;rootGroup.add(im);gunModel.parts.push({node,mesh:im})}}
   batteries.forEach((b,k)=>{for(const t of b.tags)setTag(t,null)});gunModel.ready=true;batteries.forEach((b,k)=>placeGun(k))});
  // Command tower from the Meta Muse Code GLB (accepted 2026-11-07 after three reviews: docs/tasks/2026-11-06-muse-fortress-tower-glb.md).
  // Origin at the base, +Y up, windows toward +Z (the arena); placed on the summit frame at the hardware scale. Built-in tower until it loads.
  loadGlb('./assets/models/fortress-reactor.glb').then(gltf=>{if(!gltf||disposed)return;
   anchors.devices.forEach((dv,k)=>{const r=gltf.scene.clone(true);r.name='fortress reactor (GLB) '+dv.id;r.matrixAutoUpdate=false;
    r.matrix.copy(dv.matrix).multiply(new T.Matrix4().makeScale(HK,HK,HK)).multiply(new T.Matrix4().makeTranslation(0,3,0));r.traverse(o=>{if(o.isMesh)o.frustumCulled=false});
    const vessel=r.getObjectByName('vessel'),wreck=r.getObjectByName('vessel_wreck');if(!vessel||!wreck)return;rootGroup.add(r);reactorModels[k]={vessel,wreck};
    for(const t of dv.tags)setTag(t,null);showReactor(k)})});
  loadGlb('./assets/models/fortress-hangar-doors.glb').then(gltf=>{if(!gltf||disposed)return;const g=gltf.scene.clone(true);g.name='fortress hangar doors (GLB)';g.matrixAutoUpdate=false;
   g.matrix.copy(anchors.port.matrix).multiply(new T.Matrix4().makeTranslation(0,-58,168));g.traverse(o=>{if(o.isMesh)o.frustumCulled=false});
   for(const name of Object.keys(anchors.port.doorTravel)){const n=g.getObjectByName(name);if(!n)return;doorNodes[name]={node:n,x:n.position.x}}
   rootGroup.add(g);doorsGlb=true;portOpen(doorK)});
  let towerReady=false;
  loadGlb('./assets/models/fortress-tower.glb').then(gltf=>{if(!gltf||disposed||!anchors.tower)return;const t=gltf.scene.clone(true);t.name='fortress command tower (GLB)';t.matrixAutoUpdate=false;
   t.matrix.copy(anchors.tower.matrix).multiply(new T.Matrix4().makeScale(HK,HK,HK));t.traverse(o=>{if(o.isMesh)o.frustumCulled=false});rootGroup.add(t);setTag('tower',null);towerReady=true});
  // The hangar doors: k = 0 closed .. 1 open.
  // Hangar door leaves from the Meta Muse Code GLB (accepted 2026-11-07: docs/tasks/2026-11-07-muse-fortress-hangar-doors-glb.md). Authored in final
  // metres with the origin at the bottom centre of the mouth; the port frame's mouth plane is at z = 168 and the leaves are centred on y = 0.
  const doorNodes={};let doorK=0,doorsGlb=false;
  function portOpen(k){k=Math.max(0,Math.min(1,k));doorK=k;for(const [name,dx] of Object.entries(anchors.port.doorTravel)){setTag(name,doorsGlb?null:slide.makeTranslation(dx*k,0,0));const d=doorNodes[name];if(d)d.node.position.x=d.x+dx*k}}
  // Turn a gun head about its pivot so its barrels (rest direction = the surface normal) point at `target` (fortress space), within ~75 degrees.
  const aimQ=new T.Quaternion(),aimM=new T.Matrix4(),aimD=new T.Vector3(),aimR=new T.Matrix4(),aimA=new T.Matrix4(),aimB=new T.Matrix4();
  function aimGun(b,target){aimD.copy(target).sub(b.pivot).normalize();const ang=Math.acos(Math.max(-1,Math.min(1,aimD.dot(b.rest))));if(ang>1.3)aimD.copy(b.rest).lerp(aimD,1.3/ang).normalize();
   aimQ.setFromUnitVectors(b.rest,aimD);if(gunModel.ready){const k=b.index;gunModel.aim[k].copy(aimQ);for(const i of [0,1])gunModel.kick[k][i]*=.8;placeGun(k);return {q:aimQ.clone(),dir:aimD.clone()}}aimR.makeRotationFromQuaternion(aimQ);aimA.makeTranslation(b.pivot.x,b.pivot.y,b.pivot.z);aimB.makeTranslation(-b.pivot.x,-b.pivot.y,-b.pivot.z);aimM.copy(aimA).multiply(aimR).multiply(aimB);setTag(b.head,aimM);return {q:aimQ.clone(),dir:aimD.clone()}}
  let draws=0,tris=0;rootGroup.traverse(o=>{if(o.isMesh){draws++;const n=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3;tris+=n*(o.isInstancedMesh?o.count:1)}});
  const stats={draws,tris:Math.round(tris),lights:lights.length,size,planeZ:PLANE};
  return {root:rootGroup,anchors,surface:surf,normal:normalAt,stats,hide,show,setTag,portOpen,aimGun,recoil,batteryModel:()=>gunModel.ready,doorModel:()=>doorsGlb,towerModel:()=>towerReady,planeZ:PLANE,
   dispose(){if(disposed)return;disposed=true;rootGroup.removeFromParent();rootGroup.traverse(o=>{if(o.isInstancedMesh)o.dispose()});for(const x of gs)x.dispose();for(const x of ms)x.dispose();
    // These two canvas textures belong to this fortress. Plate materials share one map.
    rockMat.bumpMap?.dispose();plateTex?.dispose();rootGroup.clear()}};
 }
 return {create,prepare,ready,missingParts,DEVICE_XY,GUN_XY};
});
