/* Meshy originals are loaded once; instances share immutable geometry/textures. */
(function(){
 'use strict';const launchTemplates=new Map(),templates=new Map(),states={carrier:'pending',transport:'pending',orbital:'pending',rescue:'pending',tower:'pending',radar:'pending',tank:'pending',fleetTurret:'pending'};let promise=null,turretPromise=null;
 function turretUrl(){return './generated_models/battleship_turret.glb'}
 // Battleship main-gun turret (Meshy, remesh 23,614 tris, single GLB 3.03 MB,
 // textures 1024^2). The file holds two nodes, TurretBase and TurretHead,
 // sharing one material. Returned as a plain clone: no recentring or rescaling
 // here — the base origin is the deck contact point and the head origin is the
 // cut plane, and the caller (fleet-runtime) places them on the mount -> yaw
 // -> pitch hierarchy at the measured heights.
 function turretPart(part){const tpl=templates.get('fleetTurret');if(!tpl)return null;const node=tpl.getObjectByName(part==='head'?'TurretHead':'TurretBase');return node?node.clone(true):null}
 async function loadTemplate(kind,url,loader){
  if(templates.has(kind))return; // a retry reloads only what failed
  try{
   const {stallLoad}=await import('./asset-stall-load.mjs?v=1');
   const gltf=await stallLoad(loader,url);
   gltf.scene.traverse(o=>{if(o.isMesh){if(!o.geometry.attributes.normal)o.geometry.computeVertexNormals();o.castShadow=false;o.receiveShadow=true}});
   templates.set(kind,gltf.scene);states[kind]='ready';
  }catch(error){states[kind]='failed';console.warn('Original asset unavailable: '+kind)}
 }
 async function load(){
  if(!promise)promise=(async()=>{
   const {GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js');
   const loader=new GLTFLoader();
   const startupKinds=Object.keys(states).filter(kind=>kind!=='fleetTurret');
   await Promise.all(startupKinds.map(kind=>loadTemplate(kind,['rescue','tank','tower','radar'].includes(kind)?'./generated_models/ground_'+kind+'.glb':'./generated_models/sortie_'+kind+'.glb',loader)));
   // A failed file is retried by the next load() call instead of staying failed for the session (ChatGPT audit 2026-11-30).
   if(startupKinds.some(kind=>states[kind]==='failed'))promise=null;
   return state();
  })();
  return promise;
 }
 // 2026-12-22 旧表示撤去⑪: the turret goes through the stall guard, and a file without both parts (TurretBase and TurretHead with meshes) is a
 // failure rather than a template, so the warship never keeps the primitive 2-barrel gun for want of a node; the sortie to the fleet battle waits for it.
 const turretNodeOk=(tpl,name)=>{const n=tpl?.getObjectByName(name);let mesh=false;n?.traverse(o=>{if(o.isMesh)mesh=true});return mesh};
 function turretReady(){const tpl=templates.get('fleetTurret');return !!tpl&&turretNodeOk(tpl,'TurretBase')&&turretNodeOk(tpl,'TurretHead')}
 function loadFleetTurret(){
  if(!turretPromise)turretPromise=(async()=>{
   const {GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js');
   const loader=new GLTFLoader(); // loadTemplate applies the stall guard itself
   // One file, two nodes (TurretBase / TurretHead); both share the single
   // material baked into the GLB, so no runtime material sharing is needed.
   await loadTemplate('fleetTurret',turretUrl(),loader);
   if(templates.has('fleetTurret')&&!turretReady()){templates.delete('fleetTurret');states.fleetTurret='failed';console.warn('Fleet turret GLB lacks TurretBase/TurretHead; will load again')}
   return turretReady();
  })().catch(error=>{console.warn('Fleet turret unavailable',error);return false}).then(ok=>{if(!ok)turretPromise=null;return ok});
  return turretPromise;
 }
 function create(kind,length){const source=templates.get(kind);if(!source)return null;if(['tank','tower','rescue','radar'].includes(kind))return createGround(kind,source,length);const model=source.clone(true),holder=new THREE.Group();holder.name=(kind==='rescue'?'ORIGINAL / ':'MESHY / ')+kind;holder.userData.originalAsset=kind;holder.add(model);
  let bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
  // Meshy may return an X-major hull; orient longitudinal spacecraft to game -Z.
  if(kind==='transport'){model.rotation.y=-Math.PI/2;model.updateMatrixWorld(true);bounds=new THREE.Box3().setFromObject(model);size=bounds.getSize(new THREE.Vector3())}
  if(kind!=='transport'&&size.x>size.z){model.rotation.y=Math.PI/2;model.updateMatrixWorld(true);bounds=new THREE.Box3().setFromObject(model);size=bounds.getSize(new THREE.Vector3())}
  if(kind==='carrier'){model.rotation.y+=Math.PI;model.updateMatrixWorld(true);bounds=new THREE.Box3().setFromObject(model);size=bounds.getSize(new THREE.Vector3())}
  const target=length||({carrier:170,transport:55,orbital:60,rescue:14}[kind]),span=kind==='transport'?Math.max(size.x,size.z):size.z,scale=target/Math.max(.001,span);model.scale.setScalar(scale);model.updateMatrixWorld(true);bounds=new THREE.Box3().setFromObject(model);const center=bounds.getCenter(new THREE.Vector3());model.position.x-=center.x;model.position.z-=center.z;model.position.y-=bounds.min.y+(kind==='carrier'?14:kind==='transport'?3:kind==='rescue'?0:bounds.getSize(new THREE.Vector3()).y/2);
  if(kind==='carrier'){holder.updateMatrixWorld(true);const ray=new THREE.Raycaster(),heights=[];for(const z of [-35,-50,-65]){ray.set(new THREE.Vector3(-14,120,z),new THREE.Vector3(0,-1,0));const hit=ray.intersectObject(model,true)[0];if(hit)heights.push(hit.point.y)}if(heights.length)model.position.y-=Math.min(...heights)}
  return holder;
 }
 function createGround(kind,source,length){
  const model=source.clone(true),holder=new THREE.Group();holder.name='MESHY / '+kind;holder.userData.originalAsset=kind;holder.add(model);
  // Ground assets retain their proportions; each GLB is oriented once to the game -Z nose.
  const isTower=kind==='tower'||kind==='radar';model.rotation.y=({tower:0,radar:0,tank:Math.PI,rescue:Math.PI}[kind]);model.updateMatrixWorld(true);
  let bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
  if(!isTower&&size.x>size.z){model.rotation.y+=Math.PI/2;model.updateMatrixWorld(true);bounds=new THREE.Box3().setFromObject(model);size=bounds.getSize(new THREE.Vector3())}
  const target=length||({tower:31,radar:31,tank:10,rescue:15}[kind]),scale=target/Math.max(.001,isTower?size.y:size.z);model.scale.setScalar(scale);model.updateMatrixWorld(true);bounds=new THREE.Box3().setFromObject(model);const center=bounds.getCenter(new THREE.Vector3());model.position.x-=center.x;model.position.z-=center.z;model.position.y-=bounds.min.y;holder.updateMatrixWorld(true);
  bounds=new THREE.Box3().setFromObject(holder);if(kind==='tower'){const spans=bounds.getSize(new THREE.Vector3()),ray=new THREE.Raycaster(),ys=[];for(const x of [-.24,.24])for(const z of [-.24,.24]){ray.set(new THREE.Vector3(spans.x*x,bounds.max.y+5,spans.z*z),new THREE.Vector3(0,-1,0));const hit=ray.intersectObject(holder,true)[0];if(hit)ys.push(hit.point.y)}ys.sort((a,b)=>a-b);holder.userData.roofHeight=ys.length?ys[Math.floor(ys.length/2)]:bounds.max.y}if(kind==='radar')holder.userData.roofHeight=bounds.min.y+(bounds.max.y-bounds.min.y)*.64; // the lattice deck under the dish, measured by raycast (0.64 of the height)
  holder.userData.assetBounds={min:bounds.min.toArray(),max:bounds.max.toArray(),size:bounds.getSize(new THREE.Vector3()).toArray()};return holder;
 }
 // 2026-11-06 user: the launch tube looked like a square box laid on the ship ("サイズの問題では? 戦艦をでかくしてカタパルト二本").
 // The carrier is now about twice as large and placed so that both launch corridors (craft x -14 and +30, floor y 0, z -90..44) run inside the
 // two bow prongs of the hull and come out of their noses; only the launch mouths show from outside. Measured by raycasts:
 // docs/design/2026-11-06-carrier-twin-catapults.md.
 const CARRIER_FIT={scale:2,offset:[8,19,50],bays:[-14,30]};
 function craft(kind,base){let prototype=launchTemplates.get(kind);if(!prototype){prototype=create(kind);if(!prototype)return false;if(kind==='carrier'){const shell=new THREE.Group();shell.name='carrier hull (scaled, catapults through both bow prongs)';prototype.scale.setScalar(CARRIER_FIT.scale);prototype.position.set(...CARRIER_FIT.offset);shell.add(prototype);shell.updateMatrixWorld(true);for(const x of CARRIER_FIT.bays)LaunchHardware.open(THREE,shell,{minX:x-7,maxX:x+7,minY:.01,maxY:13,minZ:-126,maxZ:44});prototype=shell}
 if(kind==='transport'){const ray=new THREE.Raycaster();prototype.updateMatrixWorld(true);ray.set(new THREE.Vector3(0,8,3),new THREE.Vector3(0,-1,0));const floor=ray.intersectObject(prototype,true)[0]?.point.y||0;prototype.position.y-=floor;prototype.updateMatrixWorld(true);const floors=[];for(let z=-8;z<=28;z++){ray.set(new THREE.Vector3(0,8,z),new THREE.Vector3(0,-1,0));const hit=ray.intersectObject(prototype,true)[0];floors.push([z,hit?hit.point.y:(floors.at(-1)?.[1]||0)])}prototype.userData.deckFloors=floors;LaunchHardware.open(THREE,prototype,{minX:-4.5,maxX:4.5,minY:floor+.1,maxY:floor+10.2,minZ:-8,maxZ:18})}launchTemplates.set(kind,prototype)}const model=prototype.clone(true);for(const child of base.root.children)if(child!==base.carriage&&child!==base.carriage2&&child!==base.deckHardware&&child!==base.deckHardware2&&child!==base.ramp&&!base.jets.includes(child))child.visible=false;if(base.ramp)base.ramp.visible=false;base.root.add(model);base.root.userData.originalAsset=kind;base.root.userData.launchModel=model;
 // The transport's plumes were left where the old block engines were (15 m forward of the real engines, pointing straight down). The model's four
 // engine pods sit on the wings (two a side) with their nozzles on the rear face; measured by casting rays at the model (2026-11-01 user: fix the
 // transport's thrusters). The plumes now come out of those nozzles, backward and a little down, drawn with the same flame image as the machines.
 if(kind==='transport'&&base.jets?.length===4)fitTransportPlumes(base);if(kind==='transport'){const floors=prototype.userData.deckFloors;base.deckFloor=z=>{const i=Math.max(0,Math.min(floors.length-2,Math.floor(z+8))),a=floors[i],b=floors[i+1];return z<=17?0:THREE.MathUtils.lerp(0,floors.at(-2)[1],Math.max(0,Math.min(1,(z-17)/10)))}}return true}

 const TRANSPORT_NOZZLES=[[-12,6.8,18.1],[-20.5,6.8,15.6],[12,6.8,18.1],[20.5,6.8,15.6]];
 let plumeGeometry=null,plumeMaterial=null;
 function fitTransportPlumes(base){const flame=window.Fx?.tex?.flame_05;
  if(flame&&!plumeGeometry){const parts=[0,1,2,3].map(i=>{const g=new THREE.PlaneGeometry(1,1,1,4);g.translate(0,.5,0);const pa=g.attributes.position;for(let v=0;v<pa.count;v++){const y=pa.getY(v);pa.setX(v,pa.getX(v)*(1-.38*y*y))}g.rotateY(i*Math.PI/4);return g}),pos=[],uv=[],index=[];let n=0;for(const g of parts){pos.push(...g.attributes.position.array);uv.push(...g.attributes.uv.array);index.push(...Array.from(g.index.array,v=>v+n));n+=g.attributes.position.count;g.dispose()}
   plumeGeometry=new THREE.BufferGeometry();plumeGeometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));plumeGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));plumeGeometry.setIndex(index);
   plumeMaterial=new THREE.MeshBasicMaterial({color:0x5fa8ff,map:flame,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,side:THREE.DoubleSide})}
  const dir=new THREE.Vector3(0,-.32,1).normalize(),up=new THREE.Vector3(0,1,0);
  base.jets.forEach((jet,i)=>{const [x,y,z]=TRANSPORT_NOZZLES[i];jet.position.set(x,y,z-.2);jet.quaternion.setFromUnitVectors(up,dir);if(plumeGeometry){jet.geometry=plumeGeometry;jet.material=plumeMaterial;jet.scale.set(3.4,12,3.4)}else jet.scale.set(1.4,7,1.4);jet.renderOrder=4;jet.castShadow=false;jet.userData.plumeLength=jet.scale.y});
  base.root.userData.plumesFitted=true}
 function state(){return{...states}}
 window.HeroModels={load,create,craft,state,CARRIER_FIT,turretPart,loadFleetTurret,turretReady};
})();
