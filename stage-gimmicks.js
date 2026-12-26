/* One gimmick per stage (2026-11-21, board task 5; candidates in docs/design/2026-11-01-squad-stage-tutorial-plan.md "案5").
   This file holds the ones that change how the battle reads rather than adding units:
   - stage 4 snow comms base: while the jammers (JAMMER-A/B) stand, the radar is noisy and the lock reaches only 140 m (one left: 240 m).
   - stage 1 desert: now and then a sandstorm rolls in for about 18 s: the view closes in and the lock reaches 160 m.
   - stage 3 night foundry: three searchlights sweep the yard; stepping into a lit circle sets off the alarm and a mortar round lands
     on that spot 2 s later (keep moving or stay in the dark).
   - stage 6 low orbit: every 55 s a debris stream (a 70 m wide band of tumbling scrap) sweeps through where the pilot is; a radio
     call 5 s before says from which side. Inside the band the machine is pelted (14 per hit). Get out of the band or behind a hulk.
   - stage 2 river city: from 35 s on, every 50 s enemy sappers leave a demolition charge 50 m ahead of the convoy. It blinks red and
     is a target (120 hp, not counted as a kill); if it is not shot within 15 s it blows and the convoy loses 220.
   - every ground stage (made for the ridge): an enemy sniper's scope glints while it aims at the pilot, so a far shot can be read and dodged.
   lockRange() is read by index.html lockable(); tick() is called every frame; the pure rules are exported for tests. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.StageGimmicks=factory()})(globalThis,function(){
 'use strict';
 const JAM_RANGE=[Infinity,240,140],STORM={every:75,first:40,length:18,ramp:3,range:160,fog:.32};
 // pure rules ------------------------------------------------------------------------------------------------------------
 function jamRange(jammersAlive){return JAM_RANGE[Math.max(0,Math.min(2,jammersAlive|0))]}
 // strength 0..1 of the storm at `t` seconds into the sortie
 function stormStrength(t){if(t<STORM.first)return 0;const p=(t-STORM.first)%STORM.every;if(p>STORM.length)return 0;
  const up=Math.min(1,p/STORM.ramp),down=Math.min(1,(STORM.length-p)/STORM.ramp);return Math.max(0,Math.min(up,down))}
 function stormRange(k){return k>.5?STORM.range:Infinity}
 // runtime ---------------------------------------------------------------------------------------------------------------
 let hooks={},run=null;
 function init(h){hooks=h||{}}
 function reset(){clearGlints();clearLights();clearDebris();clearCharges();clearCaveRocks();run=null;document.body?.classList.remove('radar-jammed','sandstorm')}
 function map(){try{return hooks.map?.()||''}catch(_){return ''}}
 function start(){const f=hooks.fog?.();run={map:map(),t:0,base:f?{near:f.near,far:f.far,color:f.color.clone()}:null,jamSeen:-1,stormOn:false,range:Infinity}}
 function tick(dt){const m=map();if(!run||run.map!==m)start();if(hooks.ground?.())tickGlints();else clearGlints();if(hooks.active&&!hooks.active())return;run.t+=dt;
  if(m==='snow-communications'){const alive=(hooks.targets?.()||[]).filter(t=>/^JAMMER-/.test(t.id)&&!t.dead).length;run.range=jamRange(alive);
   document.body.classList.toggle('radar-jammed',alive>0);
   if(alive!==run.jamSeen){if(run.jamSeen>=0||alive>0)hooks.radio?.('ROOST NINE',alive===2?'妨害電波を確認。ロックが届くのは百四十メートルまでです。妨害装置を壊すたびに戻ります。':alive===1?'妨害装置を一基破壊。ロック距離、二百四十メートルまで回復。':'妨害、消えました。ロックもレーダーも元に戻ります。');run.jamSeen=alive}}
  else if(m==='desert-outpost'){const k=stormStrength(run.t),f=hooks.fog?.();run.range=stormRange(k);document.body.classList.toggle('sandstorm',k>.05);
   if(f&&run.base){f.near=run.base.near*(1-k*(1-STORM.fog));f.far=run.base.far*(1-k*(1-STORM.fog));f.color.copy(run.base.color).lerp(hooks.sand||run.base.color,k*.7)}
   if(k>.5&&!run.stormOn){run.stormOn=true;hooks.radio?.('ROOST NINE','砂嵐です。視界とロック距離が落ちます。近づいて叩いてください。')}else if(k<.05&&run.stormOn){run.stormOn=false;hooks.radio?.('ROOST NINE','砂嵐、抜けました。')}}
  else run.range=Infinity;
  if(m==='night-foundry')tickLights(dt);else clearLights();
  if(m==='cave-hangar')caveRocks();else clearCaveRocks();
  if(m==='orbital-debris')tickDebris(dt);else clearDebris();
  if(m==='river-city')tickCharges(dt);else clearCharges()}
 // scope glint: one additive sprite per aiming sniper, kept about the same size on screen at any range
 const glints=new Map();let glintMat=null;
 function glintMaterial(){if(glintMat)return glintMat;const T=hooks.THREE,c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.18,'rgba(220,240,255,.9)');r.addColorStop(.45,'rgba(120,190,255,.25)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,64,64);
  g.globalCompositeOperation='lighter';g.fillStyle='rgba(255,255,255,.7)';g.fillRect(0,31,64,2);g.fillRect(31,0,2,64);
  return glintMat=new T.SpriteMaterial({map:new T.CanvasTexture(c),blending:T.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false})}
 function tickGlints(){const T=hooks.THREE,cam=hooks.camera?.(),P=hooks.player?.();if(!T||!cam||!P)return;const seen=new Set(),t=performance.now()/1000;
  for(const u of hooks.units?.()||[]){if(!u.enemy||u.dead||u.ai!=='sniper'||!(u.cd<1.1)||u.aimTarget!==P||!u.alert&&u.state!=='AIMING'||u.g.position.distanceTo(P.g.position)>300)continue;let s=glints.get(u);if(!s){s=new T.Sprite(glintMaterial());s.renderOrder=20;hooks.scene.add(s);glints.set(u,s)}
   const at=hooks.headPoint(u),d=at.distanceTo(cam.position);s.position.copy(at);s.scale.setScalar(Math.max(3,d*.06)*(.75+.35*Math.abs(Math.sin(t*9))));s.visible=true;seen.add(u)}
  for(const [u,s] of glints)if(!seen.has(u)){s.removeFromParent();glints.delete(u)}}
 function clearGlints(){for(const s of glints.values())s.removeFromParent();glints.clear()}
 // searchlights: [centre x, centre z, sweep radius, speed, phase]; light radius on the ground
 const LIGHTS=[[-60,-80,55,.32,0],[60,-170,60,.27,2.1],[0,-290,70,.22,4.2]],LIGHT_R=16,MORTAR_DELAY=2,MORTAR_DMG=60;
 function lightCentre(i,t,k=1){const [x,z,r,w,ph]=LIGHTS[i];return {x:(x+Math.cos(t*w+ph)*r)*k,z:(z+Math.sin(t*w*1.3+ph)*r*.6)*k}}
 function inLight(px,pz,t,k=1){for(let i=0;i<LIGHTS.length;i++){const c=lightCentre(i,t,k);if(Math.hypot(px-c.x,pz-c.z)<LIGHT_R)return i}return -1}
 // Meshy models shared by the gimmicks: loaded once, cloned per use
 const models={};
 // 2026-12-22 旧表示撤去⑨: a failed or stalled load is not kept; the frame callers try again after 4 s and prepare() lets the sortie wait for the model.
 // Beck 06:00: a file that parses but holds no mesh is a failure too (it used to count as ready and the gimmick drew nothing or an empty clone).
 const meshOf=sc=>{let m=null;sc?.traverse(o=>{if(o.isMesh&&!m)m=o});return m};
 function loadGltf(url){return Promise.all([import('./vendor/loaders/GLTFLoader.js'),import('./asset-stall-load.mjs?v=1')]).then(([{GLTFLoader},{stallLoad}])=>stallLoad(new GLTFLoader(),url))}
 function fetchModel(url){if(typeof document==='undefined')return Promise.resolve(null);const m=models[url]||(models[url]={scene:null,loading:null,failedAt:0});if(m.scene)return Promise.resolve(m.scene);if(!m.loading)m.loading=loadGltf(url).then(g=>{if(!meshOf(g.scene))throw new Error('no mesh in '+url);return m.scene=g.scene}).catch(e=>{m.failedAt=performance.now();console.warn('gimmick model',url,e);return null}).finally(()=>{m.loading=null});return m.loading}
 function model(url){if(typeof document==='undefined')return null;const m=models[url];if(m?.scene)return m.scene;if(!m?.loading&&!(m?.failedAt&&performance.now()-m.failedAt<4000))fetchModel(url);return null}
 function fitted(scene,height){const T=hooks.THREE,s=scene.clone(true),b=new T.Box3().setFromObject(s),z=b.getSize(new T.Vector3()),k=height/z.y;s.scale.setScalar(k);s.position.set(-b.getCenter(new T.Vector3()).x*k,-b.min.y*k,-b.getCenter(new T.Vector3()).z*k);return new T.Group().add(s)}
 let lights=null;
 function makeLights(){const T=hooks.THREE;if(!T||!hooks.scene)return null;const out=[];
  // Keep the hazard's 16 m radius, but feather the ground pool instead of a solid white disc.
  const n=128,pixels=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const dx=(x+.5)*2/n-1,dy=(y+.5)*2/n-1,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx),ramp=v=>Math.min(1,Math.max(0,v)),
    wob=1+.07*Math.sin(a*3+1.7)+.05*Math.sin(a*7+.4)+.03*Math.sin(a*13+2.9),rr=r/wob,
    grain=.9+.1*Math.sin(x*12.9898+y*78.233),
    core=.72*ramp((1-rr)/.62),ring=.34*ramp((rr-.8)/.1)*ramp((1-rr)/.08);
   const i=(y*n+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=Math.min(255,Math.round((core+ring)*grain*255));pixels[i+3]=255;
  }
  const mask=new T.DataTexture(pixels,n,n,T.RGBAFormat);mask.magFilter=T.LinearFilter;mask.minFilter=T.LinearFilter;mask.needsUpdate=true;
  const cone=new T.CylinderGeometry(1.2,LIGHT_R,1,24,6,true).translate(0,-.5,0),
   coneMat=new T.ShaderMaterial({uniforms:{uTime:{value:0},uColor:{value:new T.Color(0xbdd8e8)}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:'varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-mv.xyz;gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform float uTime;uniform vec3 uColor;varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){float along=pow(vUv.y,1.6);float edge=pow(abs(dot(normalize(vN),normalize(vV))),.75);float bands=.82+.18*sin(vUv.y*26.-uTime*1.7+sin(vUv.x*18.85)*1.3);float a=(.05+.2*along)*edge*bands;gl_FragColor=vec4(uColor,a);}'});
  const disc=new T.CircleGeometry(LIGHT_R,36).rotateX(-Math.PI/2),discMat=new T.MeshBasicMaterial({color:0xd4e6ec,alphaMap:mask,transparent:true,opacity:.5,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
  // source glow at the lamp head so the beam has a bright origin, not a floating cone tip
  const glowC=document.createElement('canvas');glowC.width=glowC.height=64;{const gg=glowC.getContext('2d'),gr=gg.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,252,240,1)');gr.addColorStop(.25,'rgba(220,238,248,.55)');gr.addColorStop(1,'rgba(180,210,230,0)');gg.fillStyle=gr;gg.fillRect(0,0,64,64)}
  const glowTex=new T.CanvasTexture(glowC),glowMat=new T.SpriteMaterial({map:glowTex,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,opacity:.9});
  for(let i=0;i<LIGHTS.length;i++){const g=new T.Group(),c=new T.Mesh(cone,coneMat),d=new T.Mesh(disc,discMat.clone()),s=new T.Sprite(glowMat);d.position.y=.2;s.scale.setScalar(7);g.add(c,d,s);hooks.scene.add(g);out.push({g,c,d,s})}
  return {items:out,towers:[],coneMat,dispose(){for(const o of out)o.g.removeFromParent();for(const t of this.towers)t.removeFromParent();cone.dispose();disc.dispose();coneMat.dispose();discMat.dispose();mask.dispose();glowTex.dispose();glowMat.dispose()},pending:[],cool:0}}
 function tickLights(dt){if(!lights)lights=makeLights();if(!lights)return;const P=hooks.player?.(),k=hooks.scale?.()||1,t=run.t,H=46;
  const tower=model(SEARCHLIGHT_URL);if(tower&&!lights.towers.length)LIGHTS.forEach((mast,i)=>{const g=fitted(tower,H+4);g.position.set(mast[0]*k+(i%2?30:-30),0,mast[1]*k+12);hooks.scene.add(g);lights.towers.push(g)});
  if(lights.coneMat)lights.coneMat.uniforms.uTime.value=t;
  lights.items.forEach((o,i)=>{const c=lightCentre(i,t,k),mast=LIGHTS[i];o.d.position.set(c.x,.2,c.z);const top={x:mast[0]*k+(i%2?30:-30),z:mast[1]*k+12};
   const T=hooks.THREE,dir=new T.Vector3(c.x-top.x,-H,c.z-top.z),len=dir.length();o.c.position.set(top.x,H,top.z);o.c.scale.set(1,len,1);o.c.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),dir.normalize());
   const flick=.92+.08*Math.sin(t*13+i*4.7)*Math.sin(t*3.1+i);o.d.material.opacity=.5*flick;if(o.s){o.s.position.set(top.x,H,top.z);o.s.scale.setScalar(6.4*flick+.8*Math.sin(t*7+i*2.3))}});
  if(!P||hooks.active&&!hooks.active())return;lights.cool-=dt;
  const hit=inLight(P.g.position.x,P.g.position.z,t,k);if(hit>=0&&lights.cool<=0){lights.cool=4;lights.pending.push({x:P.g.position.x,z:P.g.position.z,at:t+MORTAR_DELAY});hooks.radio?.('ROOST NINE','探照灯に捉まりました！ 砲撃が来ます、その場を離れて！');hooks.sfx?.('lock',null)}
  for(let j=lights.pending.length-1;j>=0;j--){const m=lights.pending[j];if(t<m.at)continue;lights.pending.splice(j,1);hooks.mortar?.(m.x,m.z,MORTAR_DMG)}}
 // debris stream: pure timing, then a runtime that draws the band and pelts a pilot inside it
 const DEBRIS={every:55,first:30,warn:5,cross:9,width:70,length:520,hit:14,hitEvery:.45};
 function debrisPhase(t){if(t<DEBRIS.first-DEBRIS.warn)return {state:'calm'};const p=(t-DEBRIS.first+DEBRIS.warn)%DEBRIS.every;if(p<DEBRIS.warn)return {state:'warn',k:p/DEBRIS.warn};if(p<DEBRIS.warn+DEBRIS.cross)return {state:'cross',k:(p-DEBRIS.warn)/DEBRIS.cross};return {state:'calm'}}
 // band centre offset along its travel axis: from -length/2 to +length/2 across the crossing
 function debrisOffset(k){return (k-.5)*DEBRIS.length}
 let debris=null,debrisModel=null,debrisLoading=null,debrisFailedAt=0;const DEBRIS_URL='./assets/models/orbit-debris.glb?v=meshy-1';
 function loadDebrisModel(){if(debrisModel||typeof document==='undefined')return Promise.resolve(!!debrisModel);if(debrisLoading)return debrisLoading;if(debrisFailedAt&&performance.now()-debrisFailedAt<4000)return Promise.resolve(false);debrisLoading=loadGltf(DEBRIS_URL).then(g=>{let m=null;g.scene.traverse(o=>{if(o.isMesh&&!m)m=o});if(!m)throw new Error('no mesh in orbit-debris.glb');const geo=m.geometry.clone();geo.applyMatrix4(m.matrixWorld);geo.computeBoundingSphere();geo.translate(-geo.boundingSphere.center.x,-geo.boundingSphere.center.y,-geo.boundingSphere.center.z);geo.scale(1/geo.boundingSphere.radius,1/geo.boundingSphere.radius,1/geo.boundingSphere.radius);debrisModel={geo,mat:m.material};return true}).catch(e=>{debrisFailedAt=performance.now();console.warn('debris model',e);return false}).finally(()=>{debrisLoading=null});return debrisLoading}
 function tickDebris(dt){const T=hooks.THREE,P=hooks.player?.();if(!T||!P||!hooks.scene)return;loadDebrisModel();if(debris&&debrisModel&&!debris.meshy){clearDebris()}const ph=debrisPhase(run.t);
  if(!debris){const meshy=!!debrisModel,geo=meshy?debrisModel.geo.clone():new T.IcosahedronGeometry(1,0),mat=meshy?debrisModel.mat:new T.MeshStandardMaterial({color:'#7d8288',roughness:.9,metalness:.3,flatShading:true}),n=hooks.coarse?.()?40:90,im=new T.InstancedMesh(geo,mat,n);im.frustumCulled=false;im.visible=false;hooks.scene.add(im);
   const seeds=[];for(let i=0;i<n;i++)seeds.push([Math.random()-.5,Math.random()-.5,Math.random()-.5,.8+Math.random()*3.2,Math.random()*6]);debris={meshy,im,geo,mat,seeds,said:-1,cool:0,axis:null,origin:null,dummy:new T.Object3D()}}
  const cycle=Math.floor((run.t-DEBRIS.first+DEBRIS.warn)/DEBRIS.every);
  if(ph.state==='warn'&&debris.said!==cycle){debris.said=cycle;const a=Math.random()*Math.PI*2;debris.axis=new T.Vector3(Math.cos(a),0,Math.sin(a));debris.origin=P.g.position.clone();
   const from=Math.abs(debris.axis.x)>Math.abs(debris.axis.z)?(debris.axis.x>0?'左':'右'):(debris.axis.z>0?'前方':'後方');hooks.radio?.('ROOST NINE','デブリ流、接近！ '+from+'から来ます。帯の外へ逃げるか、大きな残骸の陰へ！');hooks.sfx?.('lock',null)}
  if(ph.state!=='cross'||!debris.axis){debris.im.visible=false;return}
  const c=debris.origin.clone().addScaledVector(debris.axis,debrisOffset(ph.k)),side=new T.Vector3(-debris.axis.z,0,debris.axis.x),d=debris.dummy;debris.im.visible=true;
  debris.seeds.forEach(([a,b,e,s,r],i)=>{d.position.copy(c).addScaledVector(debris.axis,a*DEBRIS.width).addScaledVector(side,b*DEBRIS.length*.6).add(new T.Vector3(0,e*90,0));d.rotation.set(r+run.t*1.7,r*2+run.t,0);d.scale.setScalar(s);d.updateMatrix();debris.im.setMatrixAt(i,d.matrix)});debris.im.instanceMatrix.needsUpdate=true;
  debris.cool-=dt;const along=P.g.position.clone().sub(c).dot(debris.axis),up=Math.abs(P.g.position.y-debris.origin.y);
  if(Math.abs(along)<DEBRIS.width/2&&up<45&&debris.cool<=0&&!(hooks.sheltered?.(P.g.position,debris.axis))){debris.cool=DEBRIS.hitEvery;hooks.hit?.(DEBRIS.hit,P.g.position.clone().addScaledVector(debris.axis,-20))}}
 // river sappers' charges
 const CHARGE={first:35,every:50,ahead:50,fuse:15,hp:120,damage:220};
 function chargeDue(t,placed){return t>=CHARGE.first+placed*CHARGE.every}
 let charges=null,chargeModel=null,chargeLoading=null,chargeFailedAt=0;const CHARGE_URL='./assets/models/demolition-charge.glb?v=meshy-1';
 function loadChargeModel(){if(chargeModel||typeof document==='undefined')return Promise.resolve(!!chargeModel);if(chargeLoading)return chargeLoading;if(chargeFailedAt&&performance.now()-chargeFailedAt<4000)return Promise.resolve(false);chargeLoading=loadGltf(CHARGE_URL).then(g=>{if(!meshOf(g.scene))throw new Error('no mesh in demolition-charge.glb');const T=hooks.THREE,s=g.scene,b=new T.Box3().setFromObject(s),z=b.getSize(new T.Vector3()),k=2.4/Math.max(z.x,z.z);s.scale.setScalar(k);s.position.set(-b.getCenter(new T.Vector3()).x*k,-b.min.y*k,-b.getCenter(new T.Vector3()).z*k);chargeModel=s;return true}).catch(e=>{chargeFailedAt=performance.now();console.warn('charge model',e);return false}).finally(()=>{chargeLoading=null});return chargeLoading}
 function tickCharges(dt){const T=hooks.THREE,actor=hooks.convoy?.();if(!T||!hooks.scene)return;loadChargeModel();if(!charges)charges={placed:0,list:[]};
  if(actor&&chargeDue(run.t,charges.placed)){charges.placed++;const at=actor.g.position.clone().add(new T.Vector3((Math.random()<.5?-1:1)*(6+Math.random()*6),0,-CHARGE.ahead));
   const g=new T.Group();g.position.copy(at);const box=new T.Mesh(new T.BoxGeometry(2.2,1.2,1.6),new T.MeshStandardMaterial({color:'#4a4a3a',roughness:.8})),lamp=new T.Mesh(new T.SphereGeometry(.45,10,8),new T.MeshBasicMaterial({color:0xff2a1a,toneMapped:false}));box.position.y=.6;lamp.position.y=1.5;g.add(box,lamp);if(chargeModel){box.visible=false;g.add(chargeModel.clone(true));lamp.position.y=1.9}hooks.scene.add(g);
   const u={g,hp:CHARGE.hp,max:CHARGE.hp,type:'charge',enemy:true,id:'CHARGE-'+charges.placed,dead:false,cd:99,noCount:true,fixedSpheres:[[at.clone().add(new T.Vector3(0,1,0)),2.6]]};g.userData.targetCenter=new T.Vector3(0,1,0);hooks.targets().push(u);
   charges.list.push({u,g,lamp,left:CHARGE.fuse});hooks.radio?.('ROOST NINE','工兵が車列の先に爆薬を仕掛けました！ 赤い点滅です、十五秒以内に撃って！')}
  for(let i=charges.list.length-1;i>=0;i--){const c=charges.list[i];if(c.u.dead){hooks.burst?.(c.g.position.clone().add(new T.Vector3(0,1,0)),12,.8);c.g.removeFromParent();charges.list.splice(i,1);hooks.radio?.('ROOST NINE','爆薬、処理しました。');continue}
   c.left-=dt;const rate=c.left<5?10:4;c.lamp.visible=Math.sin(run.t*rate*Math.PI)>0;
   if(c.left<=0){c.u.dead=true;c.u.hp=0;hooks.blast?.(c.g.position.clone());hooks.damageConvoy?.(CHARGE.damage);c.g.removeFromParent();charges.list.splice(i,1);hooks.radio?.('ROOST NINE','爆薬が爆発！ 車列が損傷しました！')}}}
 function clearCharges(){if(charges){for(const c of charges.list){c.g.removeFromParent();c.u.dead=true}charges=null}}
 function clearDebris(){if(debris){debris.im.removeFromParent();debris.geo.dispose();if(!debris.meshy)debris.mat.dispose();debris=null}}
 // cave: Meshy rock clusters laid over the cavern's rock masses and walls (the procedural lumps stay under them as collision-true shapes)
 let cave=null;
 function caveRocks(){if(cave)return;const T=hooks.THREE,src=model(CAVE_URL);if(!T||!src||!hooks.scene)return;let mesh=null;src.traverse(o=>{if(o.isMesh&&!mesh)mesh=o});if(!mesh)return;
  const geo=mesh.geometry.clone();geo.applyMatrix4(mesh.matrixWorld);geo.computeBoundingBox();const bb=geo.boundingBox,sz=bb.getSize(new T.Vector3());geo.translate(-(bb.min.x+bb.max.x)/2,-bb.min.y,-(bb.min.z+bb.max.z)/2);geo.scale(1/sz.x,1/sz.y,1/sz.z);
  const spots=[];for(const o of hooks.obstacles?.()||[])if(o.kind==='cave-rock'||o.kind==='cave-pillar')spots.push([o.x,o.z,o.w*1.35,o.kind==='cave-pillar'?o.h*.9:o.h*1.2,o.d*1.35]);
  const H=hooks.ceiling?.()||120;for(let z=460;z>-520;z-=70)for(const s of [-1,1])spots.push([s*242,z,56,H*.55,80]);
  const mat=mesh.material.clone();mat.color=new T.Color('#86796a');const im=new T.InstancedMesh(geo,mat,spots.length),d=new T.Object3D();spots.forEach(([x,z,w,h,dd],i)=>{d.position.set(x,0,z);d.rotation.set(0,(i*2.39)%6.28,0);d.scale.set(w,h,dd);d.updateMatrix();im.setMatrixAt(i,d.matrix)});hooks.scene.add(im);cave={im,geo,mat}}
 function clearCaveRocks(){if(cave){cave.im.removeFromParent();cave.geo.dispose();cave.mat.dispose();cave=null}}
 function clearLights(){if(lights){lights.dispose();lights=null}}
 // The sortie waits for the stage's model (the gimmick otherwise shows its stand-in shape or nothing until it loads).
 const SEARCHLIGHT_URL='./assets/models/foundry-searchlight.glb?v=meshy-1',CAVE_URL='./assets/models/cave-rock.glb?v=meshy-1';
 function prepare(map){if(map==='night-foundry')return fetchModel(SEARCHLIGHT_URL).then(Boolean);if(map==='cave-hangar')return fetchModel(CAVE_URL).then(Boolean);if(map==='orbital-debris'){debrisFailedAt=0;return loadDebrisModel()}if(map==='river-city'){chargeFailedAt=0;return loadChargeModel()}return Promise.resolve(true)}
 function ready(map){if(map==='night-foundry')return !!models[SEARCHLIGHT_URL]?.scene;if(map==='cave-hangar')return !!models[CAVE_URL]?.scene;if(map==='orbital-debris')return !!debrisModel;if(map==='river-city')return !!chargeModel;return true}
 function lockRange(){return run?run.range:Infinity}
 function state(){return run?{map:run.map,t:run.t,range:run.range}:null}
 if(typeof document!=='undefined'){const st=document.createElement('style');st.textContent='body.radar-jammed #radar{animation:radarJam .23s steps(2) infinite}@keyframes radarJam{50%{opacity:.35;filter:contrast(1.8) hue-rotate(40deg)}}body.sandstorm::after{content:"";position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,#c8a87010,#b8935855);z-index:3}';document.head.appendChild(st)}
 return Object.freeze({init,reset,tick,prepare,ready,lockRange,state,jamRange,stormStrength,stormRange,STORM,inLight,lightCentre,LIGHTS,LIGHT_R,debrisPhase,debrisOffset,DEBRIS,chargeDue,CHARGE});
});
