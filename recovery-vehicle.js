/* RN-09's fixed two-slot sortie. No battle or input state belongs here. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RecoveryVehicle=api})(globalThis,function(){
 'use strict';
 const duration=13.8,clamp=n=>Math.max(0,Math.min(1,n)),ease=n=>{n=clamp(n);return n*n*(3-2*n)},mix=(a,b,t)=>a+(b-a)*t;
 function sample(elapsed,index=0,config={}){
  const t=Math.max(0,Math.min(duration,Number.isFinite(elapsed)?elapsed:0)),slot=Number.isFinite(index)&&index>=1?1:0,side=slot?1:-1,footZ=slot?5:-9,deck=Number.isFinite(config.deckHeight)?config.deckHeight:3.2,destination=config.destination||[slot*16,0,-26+slot*8];
  // The two machines are not on one schedule (2026-10-31 user: "they move in lockstep, it is creepy"): the second one stands up later and slower, is released later,
  // turns more slowly, steps onto its ramp later and then walks the last leg a little faster, bowing outward as it goes. Slot 0 keeps the original timing.
  const k=slot,rise0=.9+k*.7,riseLen=2.6-k*.1,clamp0=3.9+k*.5,turn0=4.6+k*.6,turnLen=.7+k*.2,walk0=5.3+k*.7,walk1=8.8+k*.5,walkLen=walk1-walk0,gatherLen=duration-walk1;
  const support=ease(t/.8),rise=ease((t-rise0)/riseLen),clamps=ease((t-clamp0)/.7),ramp=ease((t-2.7)/1.2);
  const tilt=(1-rise)*Math.PI/2;
  let offset=[0,deck+2*Math.sin(tilt),footZ+2*(1-Math.cos(tilt))],yaw=side<0?Math.PI/2:-Math.PI/2,phase=t<.9?'stabilize':t<clamp0?'raise':t<turn0?'unclamp':t<walk0?'turn':t<walk1?'ramp':t<duration?'gather':'ready',moving=0;
  yaw*=ease((t-turn0)/turnLen);
  if(t>=walk0&&t<walk1){const p=ease((t-walk0)/walkLen),x=14*p;offset=[side*x,deck*(1-clamp((x-4.75)/9.25)),footZ];moving=p>0&&p<1?1:0}
  if(t>=walk1){const a=[side*14,0,footZ],b=destination[0]*side>=10?destination:[side*14,0,-25],d1=Math.abs(b[2]-a[2]),d2=Math.hypot(destination[0]-b[0],destination[1]-b[1],destination[2]-b[2]),whole=d1+d2,distance=ease((t-walk1)/gatherLen)*whole,part=distance<=d1?0:1,p=part?clamp((distance-d1)/Math.max(.001,d2)):clamp(distance/d1),from=part?b:a,to=part?destination:b;
   offset=from.map((v,i)=>mix(v,to[i],p));offset[0]+=k*1.6*Math.sin(Math.PI*clamp(distance/Math.max(.001,whole)));const firstYaw=Math.atan2(-(b[0]-a[0]),-(b[2]-a[2])),secondYaw=d2>.001?Math.atan2(-(destination[0]-b[0]),-(destination[2]-b[2])):firstYaw,dirYaw=mix(firstYaw,secondYaw,ease((distance-d1+3)/6));yaw=mix(side<0?Math.PI/2:-Math.PI/2,dirYaw,ease((t-walk1)/(.7+k*.3)));yaw=mix(yaw,0,ease((t-13)/.8));moving=t<duration?1:0;
  }
  if(t===duration){offset=destination.slice();yaw=0}
  return{phase,offset,tilt,yaw,support,rise,clamps,ramp,moving,progress:t/duration,done:t===duration};
 }

 function build(T,chassis,{deckHeight=3.2}={}){
  const root=new T.Group();root.name='RN-09 field recovery vehicle';root.add(chassis);
  const steel=new T.MeshStandardMaterial({color:0x535b55,metalness:.55,roughness:.65}),dark=new T.MeshStandardMaterial({color:0x242c2a,metalness:.5,roughness:.75}),yellow=new T.MeshStandardMaterial({color:0xb9984e,metalness:.35,roughness:.65}),materials={steel,dark,yellow};
  const groups=[],frames=[],clamps=[],ramps=[],rampEnds=[],supports=[],supportFeet=[],cylinders=[];
  function component(name,parent=root){const g=new T.Group();g.name=name;parent.add(g);groups.push(g);return g}
  function box(g,name,x,y,z,w,h,d,mat='steel'){const m=new T.Mesh(new T.BoxGeometry(w,h,d),materials[mat]);m.name=name;m.position.set(x,y,z);g.add(m);return m}
  function cylinder(g,name,a,b,r=.14,mat='steel'){const delta=new T.Vector3(...b).sub(new T.Vector3(...a)),m=new T.Mesh(new T.CylinderGeometry(r,r,1,8),materials[mat]);m.name=name;m.position.copy(new T.Vector3(...a).add(new T.Vector3(...b)).multiplyScalar(.5));m.scale.y=delta.length();m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());g.add(m);return m}
  const deck=component('RN-09 fixed fittings');
  for(const z of [-9,5]){
   for(const x of [-3.65,3.65]){box(deck,'rack pedestal',x,deckHeight-.12,z+2,.9,.5,1.25,'dark');cylinder(deck,'hinge pin',[x-.5,deckHeight+.1,z+2],[x+.5,deckHeight+.1,z+2],.23,'yellow')}
   box(deck,'anti-slip service bed',0,deckHeight-.08,z+6.5,7.6,.16,12.5,'dark');
  }
  for(let i=0;i<2;i++){
   const z=i?5:-9,frame=component('rn09-frame-'+i);frame.position.set(0,deckHeight,z+2);frames.push(frame);
   for(const x of [-3.45,3.45]){box(frame,'load bearing rack column',x,4.5,0,.5,9.5,.55);box(frame,'rack safety edge',x,4.4,-.31,.18,8.6,.1,'yellow');for(const y of [1.2,3.5,6.2,8.6])cylinder(frame,'rack cross fastener',[x-.33,y,-.3],[x+.33,y,-.3],.09,'dark')}
   for(const y of [.15,3,5.9,8.7]){box(frame,'rack cross member',0,y,0,7.1,.35,.45);box(frame,'back support pad',0,y,-.34,3.8,.7,.32,'dark')}
   box(frame,'boot support tray',0,.05,-1.1,7.1,.25,2.7,'dark');
   const pair=[];for(const side of [-1,1]){const clamp=component('rn09-boot-clamp-'+i+'-'+side,frame);clamp.position.set(side*1.8,.25,-2);box(clamp,'boot jaw',0,.25,0,.38,.55,1.6,'yellow');box(clamp,'boot jaw pad',-side*.22,.2,0,.12,.4,1.1,'dark');pair.push({group:clamp,side})}clamps.push(pair);
   for(const side of [-1,1]){const sleeve=new T.Mesh(new T.CylinderGeometry(.22,.22,1,8),steel),rod=new T.Mesh(new T.CylinderGeometry(.12,.12,1,8),yellow);root.add(sleeve,rod);cylinders.push({frame,side,z,sleeve,rod})}
   const side=i?1:-1,length=Math.hypot(9.25,deckHeight),angle=Math.atan2(deckHeight,9.25),ramp=component('rn09-ramp-'+i);ramp.position.set(side*4.75,deckHeight,z);ramps.push({group:ramp,side,angle});
   box(ramp,'load rated ramp deck',side*length/2,-.14,0,length,.28,3.9,'dark');
   for(const dz of [-1.85,1.85]){box(ramp,'ramp edge girder',side*length/2,-.26,dz,length,.5,.17);box(ramp,'ramp edge stripe',side*length/2,.025,dz,length,.045,.1,'yellow')}
   for(let x=.25;x<length;x+=.52)box(ramp,'anti slip bar',side*x,.025,0,.08,.05,3.55);
   cylinder(ramp,'ramp hinge',[-.1,0,-2.2],[-.1,0,2.2],.15,'yellow');
   const end=new T.Object3D();end.name='rn09-ramp-ground-contact-'+i;end.position.set(side*length,0,0);ramp.add(end);rampEnds.push(end);
  }
  for(const x of [-1,1])for(const z of [-12,13]){
   box(deck,'fixed stabilizer receiver',x*5.35,1.9,z,2.8,.7,.9);
   const support=component('rn09-stabilizer-'+x+'-'+z);support.position.set(x*5.2,0,z);supports.push({group:support,side:x});box(support,'outrigger beam',x*1.2,1.9,0,2.8,.5,.65,'dark');box(support,'outrigger collar',x*2.5,1.7,0,.7,.6,.9);
   const foot=component('rn09-stabilizer-foot',support);foot.position.set(x*2.5,.08,0);supportFeet.push(foot);box(foot,'ground pad',0,0,0,1.8,.16,1.45,'dark');box(foot,'ground pad flange',0,.15,0,1.35,.14,1.1,'yellow');cylinder(foot,'jack rod',[0,.2,0],[0,1.55,0],.14);supports.at(-1).foot=foot;
  }
  const crane=component('RN-09 recovery crane');crane.position.set(5.2,deckHeight,17.3);box(crane,'crane reinforced mount',0,.2,0,1.45,.6,1.7,'dark');cylinder(crane,'crane slew column',[0,.4,0],[0,2.3,0],.6);const boom=component('RN-09 stowed boom',crane);boom.position.y=2.1;
  box(boom,'telescoping boom case',0,.25,-3.2,.8,.8,6.8);box(boom,'telescoping inner boom',0,.25,-6.7,.5,.48,2.2,'dark');box(boom,'crane warning edge',-.43,.25,-3.2,.05,.3,6.5,'yellow');cylinder(boom,'crane lift cylinder',[.62,-1,-.5],[.62,.25,-4],.15,'yellow');cylinder(boom,'hook cable',[0,.25,-7.6],[0,-1.3,-7.6],.035,'dark');box(boom,'hook block',0,-1.4,-7.6,.35,.5,.3,'yellow');
  // Consolidate each rigid subassembly while preserving its independent pivot.
  for(const g of groups){const bins=new Map();for(const child of [...g.children]){if(!child.isMesh)continue;child.updateMatrix();const geometry=child.geometry.index?child.geometry.toNonIndexed():child.geometry.clone();geometry.applyMatrix4(child.matrix);if(!bins.has(child.material))bins.set(child.material,[]);bins.get(child.material).push(geometry);child.removeFromParent();child.geometry.dispose()}
   for(const [material,list]of bins){const merged=new T.BufferGeometry();for(const attr of ['position','normal','uv']){const length=list.reduce((n,geo)=>n+(geo.attributes[attr]?.array.length||0),0);if(!length)continue;const array=new Float32Array(length);let offset=0;for(const geo of list){const values=geo.attributes[attr].array;array.set(values,offset);offset+=values.length}merged.setAttribute(attr,new T.BufferAttribute(array,attr==='uv'?2:3))}const mesh=new T.Mesh(merged,material);mesh.castShadow=false;mesh.receiveShadow=true;g.add(mesh);list.forEach(geo=>geo.dispose())}
  }
  function span(mesh,a,b){const d=b.clone().sub(a);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.scale.y=Math.max(.001,d.length());mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())}
  const craft={root,deckHeight,frames,rampEnds,supportFeet,pose(t){for(let i=0;i<frames.length;i++){const p=sample(t,i,{deckHeight});frames[i].rotation.x=p.tilt;for(const c of clamps[i])c.group.position.x=c.side*(1.8+p.clamps*1.2);const r=ramps[i];r.group.rotation.set(0,-r.side*Math.PI/2*(1-p.ramp),-r.side*r.angle*p.ramp)}const p=sample(t,0,{deckHeight});for(const s of supports){s.group.position.x=s.side*(5.2+1.1*p.support);s.foot.position.y=mix(1.0,.08,p.support)}root.updateMatrixWorld(true);const inverse=root.matrixWorld.clone().invert();for(const c of cylinders){const a=new T.Vector3(c.side*3.65,deckHeight-.25,c.z+5.4),b=c.frame.localToWorld(new T.Vector3(c.side*3.45,5.1,.1)).applyMatrix4(inverse),mid=a.clone().lerp(b,.54);span(c.sleeve,a,mid);span(c.rod,mid,b)}},dispose(){root.removeFromParent()}};
  craft.pose(0);return craft;
 }

 let cached=null,preparing=null,status='idle',dimensions=null;
 async function prepare(){
  if(cached)return true;if(preparing)return preparing;status='loading';
  preparing=(async()=>{let timer;try{const T=globalThis.THREE,{GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js'),{stallLoad}=await import('./asset-stall-load.mjs?v=1');
   /* 2026-12-22 #568 (Beck): the 90 s limit now aborts the request itself (shared stall guard), so the next try makes a new request instead of
      joining the stuck one in the loader's cache. A slow download that keeps sending still waits. */
   const gltf=await stallLoad(new GLTFLoader(),'./generated_models/rn09_chassis_game.glb',globalThis.ASSET_STALL_MS||90000);
   const model=gltf.scene,holder=new T.Group();holder.name='RN-09 original chassis';holder.add(model);model.rotation.y=-Math.PI/2;model.updateMatrixWorld(true);const raw=new T.Box3().setFromObject(model),size=raw.getSize(new T.Vector3()),scale=36/Math.max(.001,size.z);holder.scale.set(scale,scale,scale*40/36);holder.updateMatrixWorld(true);let bounds=new T.Box3().setFromObject(holder),center=bounds.getCenter(new T.Vector3());holder.position.set(-center.x,-bounds.min.y,-center.z);holder.updateMatrixWorld(true);
   holder.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true}});
   const ray=new T.Raycaster(),heights=[];for(const z of [-5,0,9]){ray.set(new T.Vector3(0,20,z),new T.Vector3(0,-1,0));const hits=ray.intersectObject(holder,true);if(hits[0])heights.push(hits[0].point.y)}heights.sort((a,b)=>a-b);const deckHeight=heights.length?Math.max(1.5,Math.min(5,heights[Math.floor(heights.length/2)])):3.2;
   cached=build(T,holder,{deckHeight});bounds=new T.Box3().setFromObject(holder);dimensions={size:bounds.getSize(new T.Vector3()).toArray(),deckHeight};status='ready';return true;
  }catch(error){status='failed';console.warn('RN-09 chassis unavailable; original transport remains available',error.message);return false}finally{clearTimeout(timer);preparing=null}})();return preparing;
 }
 function ready(){return !!cached}
 function create(){if(!cached)return null;cached.pose(0);return cached}
 function warmRoot(){return cached?.root||null}
 function state(){return{status,...dimensions}}
 return{duration,sample,build,prepare,ready,create,warmRoot,state};
});
// 2026-11-16 user: the trailer sortie went missing. The chassis was only fetched on the sortie press, and a slow
// phone fell back to the transport aircraft without a word. Fetch it in the background once the page has loaded.
// 2026-12-22 (Claude Code, #612): the background fetch no longer competes with the boot downloads. It starts once the game reports its models
// ready (checked every second, at most 60 s), then 4 s later as before. The sortie still waits for it on stages 1-5 (#568).
globalThis.addEventListener?.('load',()=>{let tries=0;const go=()=>{if(globalThis.THREE&&!globalThis.RecoveryVehicle?.ready())globalThis.RecoveryVehicle?.prepare()};const wait=()=>{const s=globalThis.gameState?.();if((s&&s.modelReady&&['ready','failed'].includes(s.allyRigStatus))||++tries>=60)setTimeout(go,4000);else setTimeout(wait,1000)};setTimeout(wait,1000)});
