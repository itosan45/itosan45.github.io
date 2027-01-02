/* Meshy originals are loaded once; instances share immutable geometry/textures.
 * Unit H (2026-12-29): the sortie carrier / transport / orbital hulls are the
 * code-made ship-props.js v8 ships (same create() space: carrier 170 m deck
 * y=0 bow -Z, transport span 55 floor y=0, orbital 60 m centred), so
 * sortie_transport.glb and sortie_orbital.glb are no longer fetched at all.
 * The one exception is the active-fleet warship, which still asks for the GLB
 * carrier explicitly (create('carrier',165,{glb:true})): its bridge shell,
 * turret seats and stern exhausts are measured on the GLB hull (exhausts at
 * z=80.4, the code stern is z=99.5 and it already carries a bridge/turrets),
 * so that swap needs its own seating pass and picture check. * Tank/rescue (vehicle-props.js) and tower/radar (ground-towers.js) are
 * likewise code-made; only the fleet carrier GLB is still fetched.
 */
(function(){
 'use strict';const launchTemplates=new Map(),templates=new Map(),states={carrier:'pending',transport:'ready',orbital:'ready',rescue:'pending',tower:'ready',radar:'ready',tank:'pending',fleetTurret:'ready'};let promise=null;
 // Battleship main-gun turret: code-made since 2026-12-29 (unit A v2,
 // fleet-props.js), replacing battleship_turret.glb (3,175,140 B). Same local
 // units/origins/pivots as the GLB (base origin = deck contact, head origin =
 // cut plane), barrels -Z matching the aim convention (the GLB barrels faced
 // +Z). No file load: turretReady() is true as soon as fleet-props.js ran, so
 // the intermission launch gate never waits on it.
 function turretPart(part){if(!window.FleetProps)return null;return part==='head'?FleetProps.buildTurretHead(THREE):FleetProps.buildTurretBase(THREE)}
 function turretReady(){return !!window.FleetProps}
 function loadFleetTurret(){return Promise.resolve(turretReady())}
 async function loadTemplate(kind,url,loader){
  if(templates.has(kind))return; // a retry reloads only what failed
  try{
   const {stallLoad}=await import('./asset-stall-load.mjs?v=1');
   const gltf=await stallLoad(loader,url);
   gltf.scene.traverse(o=>{if(o.isMesh){if(!o.geometry.attributes.normal)o.geometry.computeVertexNormals();o.castShadow=false;o.receiveShadow=true}});
   templates.set(kind,gltf.scene);states[kind]='ready';
  }catch(error){states[kind]='failed';console.warn('Original asset unavailable: '+kind)}
 }
 // Code-made ground vehicles: built once, synchronously, into the same template map the GLBs used, so
 // create()/createGround() and every caller (enemy tanks, the stage-2 wreck, the escort rescue truck)
 // keep their placement, scaling and collider-from-bounds behaviour. No GLB fallback is kept: if
 // vehicle-props.js is missing the kinds stay 'failed' and callers see no model rather than an old one.
 function loadCodeVehicles(){
  const VP=globalThis.VehicleProps||(typeof require==='function'?require('./vehicle-props.js'):null);
  if(!VP||!globalThis.THREE){states.tank=states.rescue='failed';console.warn('Vehicle code props unavailable');return}
  try{
   if(!templates.has('tank'))templates.set('tank',VP.makeTank(THREE));
   if(!templates.has('rescue'))templates.set('rescue',VP.makeRescue(THREE));
   for(const kind of ['tank','rescue']){templates.get(kind).traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true}});states[kind]='ready'}
  }catch(error){states.tank=states.rescue='failed';console.warn('Vehicle code props failed',error)}
 }
 async function load(){
  if(!promise)promise=(async()=>{
   loadCodeVehicles();
   const {GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js');
   const loader=new GLTFLoader();
   const startupKinds=Object.keys(states).filter(kind=>kind!=='fleetTurret');
   // Everything but the fleet carrier is code-made now (towers/radar group1,
   // tank/rescue group3, transport/orbital group4): the only startup GLB
   // fetch left is sortie_carrier.glb for the active-fleet warship.
   const glbKinds=startupKinds.filter(kind=>!['tank','rescue','tower','radar','transport','orbital'].includes(kind));
   await Promise.all(glbKinds.map(kind=>loadTemplate(kind,'./generated_models/sortie_'+kind+'.glb',loader)));
   // A failed file is retried by the next load() call instead of staying failed for the session (ChatGPT audit 2026-11-30).
   if(startupKinds.some(kind=>states[kind]==='failed'))promise=null;
   return state();
  })();
  return promise;
 }
 const CODE_SHIPS={carrier:['makeSortieCarrier',170],transport:['makeSortieTransport',55],orbital:['makeSortieOrbital',60]},codeShips=new Map();
 function createCodeShip(kind,length){
  const maker=window.ShipProps?.[CODE_SHIPS[kind][0]];if(!maker)return null;
  // Built once and cloned: clones share geometry/material/atlas, and the
  // launch-corridor cut in craft() replaces geometry on the clone's meshes
  // only, so the cached hull (and every other caller) stays uncut.
  if(!codeShips.has(kind)){const ship=maker(THREE);ship.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true}});codeShips.set(kind,ship)}
  const holder=new THREE.Group();holder.name='CODE / '+kind;holder.userData.originalAsset=kind;holder.userData.codeShip=true;
  const model=codeShips.get(kind).clone(true);holder.add(model);
  const scale=(length||CODE_SHIPS[kind][1])/CODE_SHIPS[kind][1];if(scale!==1)model.scale.setScalar(scale);
  return holder;
 }
 function create(kind,length,opts){if(kind==='tower'||kind==='radar')return createCodeTower(kind,length);if(CODE_SHIPS[kind]&&!opts?.glb)return createCodeShip(kind,length);const source=templates.get(kind);if(!source)return null;if(['tank','rescue'].includes(kind))return createGround(kind,source,length);const model=source.clone(true),holder=new THREE.Group();holder.name=(kind==='rescue'?'ORIGINAL / ':'MESHY / ')+kind;holder.userData.originalAsset=kind;holder.add(model);
  let bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
  // Meshy may return an X-major hull; orient longitudinal spacecraft to game -Z.
  if(kind==='transport'){model.rotation.y=-Math.PI/2;model.updateMatrixWorld(true);bounds=new THREE.Box3().setFromObject(model);size=bounds.getSize(new THREE.Vector3())}
  if(kind!=='transport'&&size.x>size.z){model.rotation.y=Math.PI/2;model.updateMatrixWorld(true);bounds=new THREE.Box3().setFromObject(model);size=bounds.getSize(new THREE.Vector3())}
  if(kind==='carrier'){model.rotation.y+=Math.PI;model.updateMatrixWorld(true);bounds=new THREE.Box3().setFromObject(model);size=bounds.getSize(new THREE.Vector3())}
  const target=length||({carrier:170,transport:55,orbital:60,rescue:14}[kind]),span=kind==='transport'?Math.max(size.x,size.z):size.z,scale=target/Math.max(.001,span);model.scale.setScalar(scale);model.updateMatrixWorld(true);bounds=new THREE.Box3().setFromObject(model);const center=bounds.getCenter(new THREE.Vector3());model.position.x-=center.x;model.position.z-=center.z;model.position.y-=bounds.min.y+(kind==='carrier'?14:kind==='transport'?3:kind==='rescue'?0:bounds.getSize(new THREE.Vector3()).y/2);
  if(kind==='carrier'){holder.updateMatrixWorld(true);const ray=new THREE.Raycaster(),heights=[];for(const z of [-35,-50,-65]){ray.set(new THREE.Vector3(-14,120,z),new THREE.Vector3(0,-1,0));const hit=ray.intersectObject(model,true)[0];if(hit)heights.push(hit.point.y)}if(heights.length)model.position.y-=Math.min(...heights)}
  return holder;
 }
 // Code-made ground towers (ground-towers.js): authored at the GLBs' game
 // height of 31 m, so length only rescales uniformly. roofHeight and the
 // radar pivot come from the prop itself (tower 21.95 m, radar deck 19.8 m).
 function createCodeTower(kind,length){
  const api=globalThis.GroundTowers||(typeof require==='function'&&require('./ground-towers.js'));
  if(!api)return null;
  const model=kind==='tower'?api.makeGroundTower(THREE):api.makeGroundRadar(THREE);
  const holder=new THREE.Group();holder.name='CODE / '+kind;holder.userData.originalAsset=kind;holder.add(model);
  if(length&&length!==31)model.scale.setScalar(length/31);
  holder.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(holder);
  holder.userData.roofHeight=(model.userData.roofHeight||bounds.max.y)*(length?length/31:1);
  if(model.userData.sockets)holder.userData.sockets=model.userData.sockets;
  holder.userData.assetBounds={min:bounds.min.toArray(),max:bounds.max.toArray(),size:bounds.getSize(new THREE.Vector3()).toArray()};
  return holder;
 }
 function createGround(kind,source,length){
  const model=source.clone(true),holder=new THREE.Group();holder.name='MESHY / '+kind;holder.userData.originalAsset=kind;holder.add(model);
  // Code-made tank/rescue are authored nose -Z already (the GLBs needed a
  // half turn, and X-major hulls a quarter turn); do not rotate them.
  model.rotation.y=0;model.updateMatrixWorld(true);
  let bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
  const target=length||({tank:10,rescue:15}[kind]),scale=target/Math.max(.001,size.z);model.scale.setScalar(scale);model.updateMatrixWorld(true);bounds=new THREE.Box3().setFromObject(model);const center=bounds.getCenter(new THREE.Vector3());model.position.x-=center.x;model.position.z-=center.z;model.position.y-=bounds.min.y;holder.updateMatrixWorld(true);
  bounds=new THREE.Box3().setFromObject(holder);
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
