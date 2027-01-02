/* Orbit launch cinematic (2026-11-28 user: a story movie for the climb from the ground to space, and the ground boss —
 * the transforming ace — recovered and rebuilt for the squad to use in space).
 * Plays right after the first clear of stage 13 (the last ground mission), before the result/briefing room; a player who
 * cleared stage 13 before this movie existed sees it once on the next sortie to stage 6 (localStorage ivOrbitLaunchSeen).
 * Four cuts, ~52 s, built in-engine from the game's own models so the machines match what the player flies:
 *   A  the cave under Ustyurt: the ace's wreck under the recovery lights (cockpit empty — the pilot ejected)
 *   B  Baikonur hangar: the wreck rebuilt in the squad's colours, a new left arm from squad parts
 *   C  the Baikonur pad at dawn: the evacuation transport lifts off with the squad aboard
 *   D  low orbit: the rebuilt ace, in flight form, flies alongside the transport
 * Own overlay, canvas and renderer (the battle renderer and scene are left alone); everything is disposed at the end.
 * Skippable. Music follows the BGM mute/volume settings. */
(function(root){
 'use strict';
 const HQ='ROOST NINE',CMD='復興司令部 / J・アンダーソン大佐',CAPT='SHRIKE 1',LYRA='SHRIKE 3 / SQUAD LINK',CAIRN='SHRIKE 2';
 const DURATION=52;
 // [start s, speaker, text]
 const LINES=[
  [0.8,HQ,'可変機の残骸、炉の反応がまだ残っています。'],
  [4.8,CAIRN,'コクピットは空です。射出した跡があります。……あのパイロット、生きていますね。'],
  [9.2,CAPT,'機体は持ち帰る。宇宙なら、こいつの足が活きるかもしれない。'],
  [13.8,CAIRN,'装甲はうちの色に張り替えました。左腕はうちの部品です。変形機構は生きています。'],
  [18.6,LYRA,'推力は宇宙のほうが活きます。隊長、乗ってみませんか。'],
  [22.6,CAPT,'敵の機体で、敵の空へ行く、か。……悪くない。'],
  [27.4,HQ,'輸送船、避難者の搭乗完了。打ち上げ十秒前、全系統正常。'],
  [30.4,CMD,'シュライク小隊、行ってこい。地上はこちらで守る。'],
  // 2026-11-28 user: subtitles through the launch itself (ignition at 35 s)
  [33.7,HQ,'三、二、一……点火！'],
  [36.1,HQ,'リフトオフ。輸送船、離床を確認！'],
  [38.0,CAIRN,'上がれ……上がれ！'],
  [40.6,HQ,'軌道投入を確認。……ようこそ、宇宙へ。'],
  [45.2,CAPT,'中継ブイを押さえて、命令の出どころを追うぞ。']
 ];
 const CUTS=[{id:'cave',at:0},{id:'hangar',at:13.4},{id:'pad',at:27},{id:'orbit',at:39.6}];
 const FACE={raven:'./assets/intermission/portraits/raven-combat.webp?v=anime-20261216',cairn:'./assets/intermission/portraits/cairn-combat.webp?v=anime-20261216',lyra:'./assets/intermission/portraits/lyra-combat.webp?v=anime-20261216',operator:'./assets/intermission/portraits/operator-brief.webp?v=anime-20261216',commander:'./assets/intermission/commander/speech.webp?v=anime-20261216'};
 const MUSIC={mp3:'./music/original/space.mp3',ogg:'./music/original/space.ogg'};
 let run=null,assets=null,loading=null;

 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),sm=x=>{x=clamp(x,0,1);return x*x*(3-2*x)},lerp=(a,b,t)=>a+(b-a)*t;

 function load(){
  return loading||=(async()=>{
   const [{GLTFLoader}]=await Promise.all([import('./vendor/loaders/GLTFLoader.js')]);
   const {stallLoad}=await import('./asset-stall-load.mjs?v=1');
   const loader=new GLTFLoader(),[ms,ma]=await Promise.all([stallLoad(loader,'./assets/models/transformer-ace.glb'),stallLoad(loader,'./assets/models/transformer-ace-ma.glb')]);
   assets={ms,ma};return assets;
  })().catch(error=>{console.warn('OrbitLaunch load',error);loading=null;throw error});
 }

 function css(){
  if(document.getElementById('orbitLaunchCss'))return;
  const s=document.createElement('style');s.id='orbitLaunchCss';
  s.textContent=`#orbitLaunch{position:fixed;inset:0;z-index:310;background:#000;opacity:0;transition:opacity .6s ease;overflow:hidden}
#orbitLaunch canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#orbitLaunch .ol-bar{position:absolute;left:0;right:0;height:9vh;background:#000;z-index:2}#orbitLaunch .ol-bar.top{top:0}#orbitLaunch .ol-bar.bottom{bottom:0}
#orbitLaunch .ol-talk{position:absolute;left:50%;bottom:calc(9vh + 14px);transform:translateX(-50%);width:min(760px,calc(100% - 32px));box-sizing:border-box;padding:12px 16px;background:#08121acc;border:1px solid #6f8a8f55;color:#e6ece4;font:15px/1.6 "Noto Sans JP",sans-serif;z-index:3;opacity:0;transition:opacity .25s}
#orbitLaunch .ol-talk.on{opacity:1}#orbitLaunch .ol-face{float:left;width:64px;height:64px;margin:0 12px 2px 0;background:#162027 center/cover no-repeat;border:1px solid #6f8a8f66}
#orbitLaunch .ol-who{display:block;font-size:11px;letter-spacing:2px;color:#e8c27a;margin-bottom:2px}#orbitLaunch .ol-talk:after{content:'';display:block;clear:both}
#orbitLaunch .ol-cap{position:absolute;left:28px;top:calc(9vh + 18px);color:#e8c27a;font:13px "Noto Sans JP",sans-serif;letter-spacing:3px;z-index:3;opacity:0;transition:opacity .5s;text-shadow:0 1px 3px #000}
#orbitLaunch .ol-cap b{display:block;color:#d7e3dc;font-size:20px;letter-spacing:4px;font-weight:600}
#orbitLaunch .ol-skip{position:absolute;right:18px;bottom:16px;z-index:4;padding:9px 18px;background:#101d20cc;color:#d7e3dc;border:1px solid #76958888;font:12px Arial;letter-spacing:2px;cursor:pointer}
#orbitLaunch .ol-fade{position:absolute;inset:0;background:#000;z-index:1;pointer-events:none;opacity:0}
@media(max-height:480px){#orbitLaunch .ol-talk{font-size:13px;padding:8px 12px}#orbitLaunch .ol-face{width:48px;height:48px}}`;
  document.head.appendChild(s);
 }

 // ---------- scene helpers ----------
 function softTexture(T,inner,outer){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,inner);g.addColorStop(1,outer);x.fillStyle=g;x.fillRect(0,0,64,64);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
 function skyTexture(T,stops){const c=document.createElement('canvas');c.width=4;c.height=256;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);for(const [k,col] of stops)g.addColorStop(k,col);x.fillStyle=g;x.fillRect(0,0,4,256);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
 function earthTexture(T){const c=document.createElement('canvas');c.width=1024;c.height=512;const x=c.getContext('2d');x.fillStyle='#0c2b55';x.fillRect(0,0,1024,512);
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(let i=0;i<70;i++){const cx=rnd()*1024,cy=120+rnd()*280,r=20+rnd()*70;x.fillStyle=`rgba(${110+rnd()*40|0},${95+rnd()*30|0},${60+rnd()*20|0},.9)`;x.beginPath();x.ellipse(cx,cy,r*1.6,r,rnd()*3,0,7);x.fill()}
  for(let i=0;i<150;i++){const cx=rnd()*1024,cy=rnd()*512,r=8+rnd()*46;x.fillStyle=`rgba(255,255,255,${.05+rnd()*.18})`;x.beginPath();x.ellipse(cx,cy,r*2.4,r*.7,rnd()*.4,0,7);x.fill()}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}

 // Repaint the enemy red atlas: keep its shading (luminance), replace the hue with the squad's colours.
 function repaint(T,m,body,accent,amount=1){m.onBeforeCompile=sh=>{sh.uniforms.olBody={value:new T.Color(body)};sh.uniforms.olAccent={value:new T.Color(accent)};sh.uniforms.olAmt={value:amount};
   sh.fragmentShader='uniform vec3 olBody;uniform vec3 olAccent;uniform float olAmt;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    { float l=dot(diffuseColor.rgb,vec3(.299,.587,.114)); float red=clamp((diffuseColor.r-max(diffuseColor.g,diffuseColor.b))*3.,0.,1.);
      vec3 c=mix(olBody*(.35+l*1.9),olAccent*(.4+l*1.4),step(.85,red)*step(.42,l)); diffuseColor.rgb=mix(diffuseColor.rgb,c,olAmt); }`)};m.customProgramCacheKey=()=>'ol-'+body+'-'+accent+'-'+amount;m.needsUpdate=true}
 function prepModel(T,gltf,height,paint,{hide=[],newArm=false}={}){
  const {clone}=root.__olSkel;const model=clone(gltf.scene);
  model.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.material=o.material.clone();if(paint)paint(o.material,o);if(hide.some(n=>o.name===n))o.visible=false}});
  if(newArm)model.traverse(o=>{if(o.isMesh&&/part_Left(ForeArm|Hand)$/.test(o.name)){o.material=o.material.clone();repaint(T,o.material,0x8f979c,0x8f979c,1)}});
  // Skinned-mesh boxes are unreliable: size the machine by its head bone.
  model.updateMatrixWorld(true);const head=model.getObjectByName('head_end')||model.getObjectByName('Head'),hp=new T.Vector3();
  let top=0;if(head){head.getWorldPosition(hp);top=hp.y}if(!(top>0)){const box=new T.Box3().setFromObject(model);top=box.max.y-box.min.y||1}
  const foot=model.getObjectByName('LeftToeBase'),fp=new T.Vector3();let bottom=0;if(foot){foot.getWorldPosition(fp);bottom=Math.min(0,fp.y)}
  const k=height/(top-bottom);model.scale.multiplyScalar(k);model.position.y=-bottom*k;
  const g=new T.Group();g.add(model);return {g,model};
 }
 function buildCave(T,S){
  const set=new T.Group();
  S.scene.fog=null;
  const floor=new T.Mesh(new T.PlaneGeometry(400,400,30,30),new T.MeshStandardMaterial({color:0x3a332c,roughness:1}));floor.rotation.x=-Math.PI/2;
  const pos=floor.geometry.attributes.position;for(let i=0;i<pos.count;i++)pos.setZ(i,pos.getZ(i)+Math.sin(pos.getX(i)*.08)*.5+Math.cos(pos.getY(i)*.11)*.4);floor.geometry.computeVertexNormals();set.add(floor);
  const rock=new T.MeshStandardMaterial({color:0x2e2823,roughness:1,flatShading:true});
  for(let i=0;i<14;i++){const a=i/14*Math.PI*2,r=60+(i%3)*18,m=new T.Mesh(new T.ConeGeometry(6+(i%4)*3,40+(i%5)*14,6),rock);m.position.set(Math.cos(a)*r,10,Math.sin(a)*r);m.rotation.z=Math.PI;set.add(m)}
  // the hole in the roof: a faint shaft of daylight
  const shaft=new T.Mesh(new T.CylinderGeometry(9,16,120,24,1,true),new T.MeshBasicMaterial({color:0xbfd3e0,transparent:true,opacity:.08,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));shaft.position.set(-30,60,-40);shaft.rotation.z=.18;set.add(shaft);
  set.add(new T.AmbientLight(0x50586a,.55));
  const sun=new T.DirectionalLight(0x9fb2c8,.7);sun.position.set(-40,120,-60);set.add(sun);
  // two recovery vehicles with searchlights on the wreck
  const lamps=[];for(const [x,z] of [[22,18],[-20,22]]){const truck=new T.Mesh(new T.BoxGeometry(5,3,9),new T.MeshStandardMaterial({color:0x5b6150,roughness:.8}));truck.position.set(x,1.5,z);truck.lookAt(0,1.5,0);set.add(truck);
   const spot=new T.SpotLight(0xfff1d0,900,90,.42,.5,1.6);spot.position.set(x,6,z);spot.target.position.set(0,2,0);set.add(spot,spot.target);
   const lens=new T.Mesh(new T.CircleGeometry(.8,12),new T.MeshBasicMaterial({color:0xfff6dc}));lens.position.set(x,6,z);lens.lookAt(0,2,0);set.add(lens);lamps.push(spot)}
  const {g,model}=prepModel(T,assets.ms,15,m=>{m.color.set(0x6a5a52);m.roughness=1},{hide:['part_LeftForeArm','part_LeftHand']});
  // lying on its back, half turned
  g.rotation.set(-Math.PI/2+.12,0,.35);g.position.set(0,2.2,4);set.add(g);
  const bone=n=>model.getObjectByName(n);
  bone('RightArm')?.rotateZ(-.5);bone('LeftArm')?.rotateZ(.4);bone('RightUpLeg')?.rotateX(-.35);bone('LeftLeg')?.rotateX(.5);bone('Head')?.rotateY(.5);
  // smoke and embers
  const smokeTex=softTexture(T,'rgba(150,145,140,.55)','rgba(60,60,60,0)'),emberTex=softTexture(T,'rgba(255,170,80,1)','rgba(255,60,0,0)');
  const smoke=[],embers=[];
  for(let i=0;i<26;i++){const s=new T.Sprite(new T.SpriteMaterial({map:smokeTex,transparent:true,depthWrite:false,opacity:.5}));s.userData={seed:i*1.37,base:new T.Vector3((i%5-2)*1.6,1,(i%3-1)*2+2)};set.add(s);smoke.push(s)}
  for(let i=0;i<30;i++){const s=new T.Sprite(new T.SpriteMaterial({map:emberTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));s.scale.setScalar(.35);s.userData={seed:i*2.11};set.add(s);embers.push(s)}
  const fire=new T.PointLight(0xff7a30,40,30,1.5);fire.position.set(-1,3,3);set.add(fire);
  S.scene.add(set);
  return {set,update(t){const lt=t;
    for(const s of smoke){const u=s.userData,k=((lt*.12+u.seed)%1);s.position.set(u.base.x+Math.sin(u.seed+lt*.3)*k*2,u.base.y+k*18,u.base.z);s.scale.setScalar(3+k*9);s.material.opacity=.45*(1-k)}
    for(const s of embers){const u=s.userData,k=((lt*.5+u.seed)%1);s.position.set(Math.sin(u.seed*3)*3,1.5+k*9,3+Math.cos(u.seed*5)*3);s.material.opacity=1-k}
    fire.intensity=30+Math.sin(lt*23)*8+Math.sin(lt*7)*6;
    const p=sm(lt/13);S.camera.position.set(lerp(-44,-27,p),lerp(9,5.5,p),lerp(-20,20,p));S.camera.lookAt(lerp(-1,1,p),2.6,lerp(2,5,p));S.camera.fov=lerp(44,38,p);
   }};
 }

 function buildHangar(T,S){
  const set=new T.Group();
  const floor=new T.Mesh(new T.PlaneGeometry(160,160),new T.MeshStandardMaterial({color:0x4b5052,roughness:.55,metalness:.2}));floor.rotation.x=-Math.PI/2;set.add(floor);
  const lineMat=new T.MeshBasicMaterial({color:0xc99c4b});for(const x of [-10,10]){const l=new T.Mesh(new T.PlaneGeometry(.5,60),lineMat);l.rotation.x=-Math.PI/2;l.position.set(x,.02,0);set.add(l)}
  const wallMat=new T.MeshStandardMaterial({color:0x3a4146,roughness:.8});const wall=new T.Mesh(new T.BoxGeometry(120,50,1),wallMat);wall.position.set(0,25,-22);set.add(wall);
  for(let i=-5;i<=5;i++){const rib=new T.Mesh(new T.BoxGeometry(1.2,50,2),new T.MeshStandardMaterial({color:0x2c3236}));rib.position.set(i*11,25,-21);set.add(rib)}
  // service gantries either side of the machine
  const steel=new T.MeshStandardMaterial({color:0x7c8489,roughness:.6,metalness:.4}),warn=new T.MeshStandardMaterial({color:0xc99c4b,roughness:.6});
  for(const side of [-1,1]){for(const y of [6,11,16]){const deck=new T.Mesh(new T.BoxGeometry(5,.4,10),steel);deck.position.set(side*7.5,y,0);set.add(deck);const rail=new T.Mesh(new T.BoxGeometry(.2,1,10),warn);rail.position.set(side*5.1,y+.7,0);set.add(rail)}
   for(const z of [-4.6,4.6]){const post=new T.Mesh(new T.BoxGeometry(.5,18,.5),steel);post.position.set(side*9.8,9,z);set.add(post)}}
  for(let i=0;i<6;i++){const lamp=new T.Mesh(new T.BoxGeometry(6,.3,1.2),new T.MeshBasicMaterial({color:0xf2f0e6}));lamp.position.set((i%3-1)*14,30,(i<3?-6:8));set.add(lamp)}
  set.add(new T.AmbientLight(0x8a97a6,.9));const key=new T.DirectionalLight(0xfff4e2,1.6);key.position.set(20,40,30);set.add(key);const rim=new T.DirectionalLight(0x8fb4ff,1.1);rim.position.set(-30,20,-30);set.add(rim);
  // rebuilt in squad colours, left arm from squad parts
  const {g,model}=prepModel(T,assets.ms,15,m=>repaint(T,m,0x5d6d7c,0xd8892c),{newArm:true});set.add(g);
  const mixer=new T.AnimationMixer(model),idle=assets.ms.animations.find(a=>a.name==='ms_idle');if(idle)mixer.clipAction(idle).play();
  const eye=new T.PointLight(0x7fe3ff,0,8,2);set.add(eye);
  const sparkTex=softTexture(T,'rgba(255,240,200,1)','rgba(255,150,40,0)'),sparks=[];
  for(let i=0;i<40;i++){const s=new T.Sprite(new T.SpriteMaterial({map:sparkTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));s.scale.setScalar(.25);s.userData={seed:i*1.91,v:new T.Vector3()};set.add(s);sparks.push(s)}
  const weld=new T.PointLight(0x9fd8ff,0,10,2);set.add(weld);
  S.scene.add(set);
  const arm=model.getObjectByName('LeftForeArm'),head=model.getObjectByName('Head'),tmp=new T.Vector3();
  return {set,update(t,dt){const lt=t-13.4;mixer.update(dt);g.updateMatrixWorld(true);
    arm?.getWorldPosition(tmp);const on=(Math.sin(lt*9)>.1&&lt<8)?1:0;weld.position.copy(tmp);weld.intensity=on?18+Math.random()*10:0;
    for(const s of sparks){const u=s.userData,k=((lt*1.4+u.seed)%1);s.position.set(tmp.x+Math.sin(u.seed*4)*k*2.2,tmp.y-k*k*4+k*1.2,tmp.z+Math.cos(u.seed*7)*k*2.2);s.material.opacity=on*(1-k)}
    head?.getWorldPosition(tmp);eye.position.copy(tmp).add(new T.Vector3(0,0,.8));eye.intensity=lt>8.8?6+Math.sin(lt*3)*2:0;
    const p=sm(lt/13.6),a=lerp(-.9,.55,p),r=lerp(20,24,p);S.camera.position.set(Math.sin(a)*r,lerp(3,12,p),Math.cos(a)*r);S.camera.lookAt(0,lerp(6,10.5,p),0);S.camera.fov=lerp(50,36,p);
   }};
 }

 function buildPad(T,S){
  const set=new T.Group();
  const sky=new T.Mesh(new T.SphereGeometry(900,32,16),new T.MeshBasicMaterial({map:skyTexture(T,[[0,'#1b2a4a'],[.42,'#5b6f93'],[.5,'#e9a46b'],[.56,'#f4c98d'],[1,'#7a6a55']]),side:T.BackSide,fog:false}));set.add(sky);
  S.scene.fog=new T.Fog(0xd8b089,200,800);
  const ground=new T.Mesh(new T.PlaneGeometry(2000,2000),new T.MeshStandardMaterial({color:0x8a7a5c,roughness:1}));ground.rotation.x=-Math.PI/2;set.add(ground);
  const pad=new T.Mesh(new T.CylinderGeometry(24,26,3,32),new T.MeshStandardMaterial({color:0x8c8a84,roughness:.9}));pad.position.y=1.5;set.add(pad);
  const steel=new T.MeshStandardMaterial({color:0xa5402e,roughness:.7});
  // service tower (lattice)
  for(const [x,z] of [[14,-6],[20,-6],[14,0],[20,0]]){const p=new T.Mesh(new T.BoxGeometry(.8,90,.8),steel);p.position.set(x,45,z);set.add(p)}
  for(let y=6;y<90;y+=6){const b=new T.Mesh(new T.BoxGeometry(7,.5,7),steel);b.position.set(17,y,-3);set.add(b)}
  const armBeam=new T.Mesh(new T.BoxGeometry(12,1,1.5),steel);armBeam.position.set(8,62,-3);set.add(armBeam);
  set.add(new T.AmbientLight(0xd9c4a8,.9));const sun=new T.DirectionalLight(0xffd2a0,2.2);sun.position.set(-200,60,-300);set.add(sun);
  // the evacuation transport stands on a booster stack
  const stack=new T.Group();set.add(stack);
  const booster=new T.Mesh(new T.CylinderGeometry(4.6,5.2,46,24),new T.MeshStandardMaterial({color:0xe7e3da,roughness:.6}));booster.position.y=23+3;stack.add(booster);
  for(const a of [0,2.1,4.2]){const sb=new T.Mesh(new T.CylinderGeometry(2,2.2,30,16),new T.MeshStandardMaterial({color:0xd8d4ca,roughness:.6}));sb.position.set(Math.cos(a)*6.4,18,Math.sin(a)*6.4);stack.add(sb)}
  let craft=null;
  if(root.SortieCraft){craft=root.SortieCraft.create(T,'transport');const box=new T.Box3().setFromObject(craft.root),len=box.max.z-box.min.z||1,k=34/len;craft.root.scale.setScalar(k);craft.root.rotation.x=-Math.PI/2;craft.root.position.y=49+3+len*k/2-6;stack.add(craft.root)}
  else{const nose=new T.Mesh(new T.ConeGeometry(4.6,16,24),new T.MeshStandardMaterial({color:0x667059}));nose.position.y=57;stack.add(nose)}
  const flameTex=softTexture(T,'rgba(255,245,210,1)','rgba(255,120,30,0)'),smokeTex=softTexture(T,'rgba(235,225,210,.9)','rgba(200,190,175,0)');
  const flame=new T.Mesh(new T.ConeGeometry(5.2,40,20,1,true),new T.MeshBasicMaterial({color:0xffc47a,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));flame.rotation.x=Math.PI;flame.position.y=-17;stack.add(flame);
  const glow=new T.Sprite(new T.SpriteMaterial({map:flameTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0}));glow.scale.setScalar(40);glow.position.y=0;stack.add(glow);
  const blastLight=new T.PointLight(0xffb060,0,300,1.2);blastLight.position.y=2;stack.add(blastLight);
  const clouds=[];for(let i=0;i<46;i++){const s=new T.Sprite(new T.SpriteMaterial({map:smokeTex,transparent:true,depthWrite:false,opacity:0}));s.userData={a:i/46*Math.PI*2+(i%3)*.4,seed:i*1.3};set.add(s);clouds.push(s)}
  S.scene.add(set);
  const IGN=35;
  return {set,update(t){const lt=t-IGN,on=lt>-1.2;
    const lift=lt>0?3.2*lt*lt+3*lt:0;stack.position.y=lift;
    flame.material.opacity=on?clamp((lt+1.2)/1.2,0,1)*(.75+Math.random()*.25):0;flame.scale.set(1,on?1+Math.random()*.15+clamp(lt,0,3)*.3:1,1);
    glow.material.opacity=flame.material.opacity;blastLight.intensity=on?4e4*flame.material.opacity:0;
    for(const s of clouds){const u=s.userData,k=on?clamp((lt+1)/4.5,0,1):0,r=8+k*(60+(u.seed%7)*8);s.position.set(Math.cos(u.a)*r,3+k*6+(u.seed%3)*2,Math.sin(u.a)*r);s.scale.setScalar(10+k*30);s.material.opacity=k>0?.85*(1-k*.4):0}
    const shake=on&&lt<4?(Math.random()-.5)*.5*clamp(lt+1,0,1):0;
    if(t<IGN-1){const p=sm((t-27)/7);S.camera.position.set(lerp(-170,-140,p),lerp(9,7,p),lerp(150,118,p));S.camera.lookAt(0,lerp(34,30,p),0);S.camera.fov=lerp(44,40,p)}
    else{const p=sm((t-(IGN-1))/4.5);S.camera.position.set(-140+shake,7+shake,118);S.camera.lookAt(0,lerp(30,stack.position.y+28,p),0);S.camera.fov=lerp(40,26,p)}
   }};
 }

 function buildOrbit(T,S){
  const set=new T.Group();S.scene.fog=null;
  const starGeo=new T.BufferGeometry(),n=1600,arr=new Float32Array(n*3);let seed=3;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(let i=0;i<n;i++){const u=rnd()*2-1,a=rnd()*Math.PI*2,s=Math.sqrt(1-u*u);arr[i*3]=Math.cos(a)*s*800;arr[i*3+1]=u*800;arr[i*3+2]=Math.sin(a)*s*800}
  starGeo.setAttribute('position',new T.BufferAttribute(arr,3));set.add(new T.Points(starGeo,new T.PointsMaterial({color:0xffffff,size:1.4,sizeAttenuation:false})));
  const R=600,earth=new T.Mesh(new T.SphereGeometry(R,96,64),new T.MeshStandardMaterial({map:earthTexture(T),roughness:.9}));earth.position.set(0,-R-60,0);set.add(earth);
  const atmo=new T.Mesh(new T.SphereGeometry(R*1.012,96,64),new T.MeshBasicMaterial({color:0x4f9cff,transparent:true,opacity:.42,blending:T.AdditiveBlending,side:T.BackSide,depthWrite:false}));atmo.position.copy(earth.position);set.add(atmo);
  const sun=new T.DirectionalLight(0xffffff,2.8);sun.position.set(220,160,320);set.add(sun);set.add(new T.AmbientLight(0x3a4a66,1.3));const rim=new T.DirectionalLight(0x9fc4ff,1.2);rim.position.set(-200,80,-150);set.add(rim);
  let craft=null;if(root.SortieCraft){craft=root.SortieCraft.create(T,'transport');const box=new T.Box3().setFromObject(craft.root),len=box.max.z-box.min.z||1;craft.root.scale.setScalar(34/len);set.add(craft.root)}
  // the rebuilt ace in flight form, in squad colours
  const ma=assets.ma.scene.clone(true);ma.traverse(o=>{if(o.isMesh){o.material=o.material.clone();repaint(T,o.material,0x5d6d7c,0xd8892c);o.frustumCulled=false}});
  const box=new T.Box3().setFromObject(ma),len=Math.max(box.max.z-box.min.z,box.max.x-box.min.x)||1;ma.scale.setScalar(14/len);const maG=new T.Group();maG.add(ma);set.add(maG);
  const flameTex=softTexture(T,'rgba(200,240,255,1)','rgba(60,150,255,0)'),jets=[];
  for(const name of ['thrust_L','thrust_R']){const node=ma.getObjectByName(name)||ma;const s=new T.Sprite(new T.SpriteMaterial({map:flameTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));s.scale.setScalar(9);node.add(s);jets.push(s)}
  S.scene.add(set);
  return {set,update(t){const lt=t-39.6;
    const base=new T.Vector3(lt*2.2,0,-lt*6);
    if(craft){craft.root.position.copy(base);craft.root.rotation.set(0,0,Math.sin(lt*.3)*.05)}
    const p=sm((lt-1.5)/8);maG.position.set(base.x+lerp(-90,26,p),base.y+lerp(-16,8,p),base.z+lerp(130,10,p));maG.rotation.set(-.05,lerp(.5,-.1,p),lerp(.4,-.15,p));
    for(const s of jets)s.material.opacity=.8+Math.random()*.2;
    if(lt<6.5){const cp=sm(lt/6.5);S.camera.position.set(base.x+lerp(95,40,cp),base.y+lerp(22,24,cp),base.z+lerp(125,110,cp));S.camera.lookAt(base.clone().lerp(maG.position,.45));S.camera.fov=44}
    else{// close tracking shot on the rebuilt ace, the transport behind it
     const k=sm((lt-6.5)/6);S.camera.position.set(maG.position.x+lerp(-16,-9,k),maG.position.y+lerp(4,2.5,k),maG.position.z+lerp(20,15,k));S.camera.lookAt(maG.position.x+3,maG.position.y+.5,maG.position.z-6);S.camera.fov=40}
   }};
 }

 // ---------- player ----------
 function start(onEnd){
  const T=root.THREE;if(!T||!assets)return false;css();
  const box=document.createElement('div');box.id='orbitLaunch';
  box.innerHTML='<canvas></canvas><div class="ol-fade"></div><div class="ol-bar top"></div><div class="ol-bar bottom"></div><div class="ol-cap"></div><div class="ol-talk"><span class="ol-face"></span><span class="ol-who"></span><span class="ol-text"></span></div><button type="button" class="ol-skip" aria-label="ムービーをスキップ">スキップ</button>';
  document.body.appendChild(box);
  const canvas=box.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(root.devicePixelRatio||1,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  const S={scene:new T.Scene(),camera:new T.PerspectiveCamera(45,1,.5,4000)};S.scene.background=new T.Color(0x000000);
  const size=()=>{const w=box.clientWidth||innerWidth,h=box.clientHeight||innerHeight;renderer.setSize(w,h,false);S.camera.aspect=w/h;S.camera.updateProjectionMatrix()};size();addEventListener('resize',size);
  const builders={cave:buildCave,hangar:buildHangar,pad:buildPad,orbit:buildOrbit};
  const talk=box.querySelector('.ol-talk'),who=box.querySelector('.ol-who'),text=box.querySelector('.ol-text'),face=box.querySelector('.ol-face'),cap=box.querySelector('.ol-cap'),fade=box.querySelector('.ol-fade');
  const reveal=root.Typewriter?.createReveal?.({element:text,audio:()=>root.GameAudio})||null;
  let audio=null;try{const muted=localStorage.getItem('ivBgmMuted')==='1',v=localStorage.getItem('ivBgmVolume'),vol=v!==null&&Number.isFinite(+v)?Math.max(0,Math.min(1,+v)):.5;
   if(!muted&&vol>0){root.GameMusic?.stop?.();audio=new Audio();audio.src=audio.canPlayType('audio/ogg')?MUSIC.ogg:MUSIC.mp3;audio.volume=vol;audio.play()?.catch(()=>{})}}catch(_){}
  run={box,renderer,S,cut:null,cutId:null,t:0,line:-1,last:performance.now(),raf:0,onEnd,audio,talk,who,text,face,cap,fade,reveal,builders,size,ended:false};
  box.querySelector('.ol-skip').onclick=()=>end();
  requestAnimationFrame(()=>{box.style.opacity='1'});
  const loop=now=>{if(!run||run.ended)return;const dt=Math.min(.1,(now-run.last)/1000);run.last=now;step(dt);run.raf=requestAnimationFrame(loop)};
  run.raf=requestAnimationFrame(loop);
  return true;
 }
 function clearCut(r){if(!r.cut)return;r.S.scene.remove(r.cut.set);r.cut.set.traverse(o=>{o.geometry?.dispose?.();const m=o.material;if(m)(Array.isArray(m)?m:[m]).forEach(x=>{x.map?.dispose?.();x.dispose?.()})});r.cut=null}
 function step(dt){const r=run;r.t+=dt;const t=r.t;
  const cut=[...CUTS].reverse().find(c=>t>=c.at);if(cut&&cut.id!==r.cutId){clearCut(r);r.cutId=cut.id;r.cut=r.builders[cut.id](root.THREE,r.S);r.cutAt=cut.at;
   const caps={cave:['USTYURT / 地下空洞','回収'],hangar:['BAIKONUR / 第三格納庫','改修'],pad:['BAIKONUR / 発射台','打ち上げ'],orbit:['LOW ORBIT','地球周回軌道']}[cut.id];r.cap.innerHTML=`${caps[0]}<b>${caps[1]}</b>`;r.cap.style.opacity='1';r.capAt=t}
  if(r.capAt!==undefined&&t-r.capAt>3.4)r.cap.style.opacity='0';
  r.cut?.update(t,dt);
  // dip to black around each cut and at the end
  const edges=CUTS.slice(1).map(c=>c.at);let f=0;for(const e of edges)f=Math.max(f,1-Math.abs(t-e)/.45);f=Math.max(f,t<.6?1-t/.6:0,sm((t-(DURATION-1.4))/1.4));r.fade.style.opacity=String(clamp(f,0,1));
  const li=LINES.findLastIndex(l=>t>=l[0]);
  if(li!==r.line){r.line=li;const l=LINES[li];if(l){const actor=root.CommPortraits?.actorFor?.(l[1])||'signal';r.face.style.backgroundImage=FACE[actor]?`url(${FACE[actor]})`:'none';r.face.style.backgroundSize=actor==='commander'?'300% 200%':'cover';r.face.style.backgroundPosition=actor==='commander'?'0 0':'center';r.who.textContent=l[1];if(r.reveal)r.reveal.set(l[2]);else r.text.textContent=l[2];r.talk.classList.add('on');r.lineAt=t}}
  const l=LINES[r.line];if(l){r.reveal?.seek?.(t-r.lineAt);const next=LINES[r.line+1]?.[0]??DURATION,hold=l[0]+((root.Typewriter?.seconds?.(l[2]))??Array.from(l[2]).length*.06)+2.2;if(t>Math.min(next-.2,hold))r.talk.classList.remove('on')}
  r.renderer.render(r.S.scene,r.S.camera);
  if(t>=DURATION)end();
 }
 function end(){const r=run;if(!r||r.ended)return;r.ended=true;cancelAnimationFrame(r.raf);removeEventListener('resize',r.size);
  if(r.audio){const a=r.audio;let v=a.volume;const fadeOut=setInterval(()=>{v-=.06;if(v<=0){clearInterval(fadeOut);a.pause()}else a.volume=v},60)}
  r.box.style.opacity='0';
  setTimeout(()=>{clearCut(r);r.renderer.dispose();r.renderer.forceContextLoss?.();r.box.remove();run=null;root.GameMusic?.refresh?.();r.onEnd?.()},650);
 }
 const SEEN='ivOrbitLaunchSeen';
 function seen(){try{return localStorage.getItem(SEEN)==='1'}catch(_){return true}}
 async function play(onEnd){
  if(run)return false;try{localStorage.setItem(SEEN,'1')}catch(_){}
  try{if(!root.__olSkel)root.__olSkel=await import('./vendor/utils/SkeletonUtils.js');await load()}catch(_){onEnd?.();return false}
  if(!start(onEnd)){onEnd?.();return false}
  return true;
 }
 root.OrbitLaunch={play,load,end,seen,active:()=>!!run,state:()=>run?{t:run.t,cut:run.cutId,line:run.line}:null,
  // test hook: advance the movie by a fixed step without waiting for animation frames
  seek:target=>{if(!run)return;cancelAnimationFrame(run.raf);run.raf=0;while(run&&!run.ended&&run.t<target)step(Math.min(1/30,target-run.t+1e-6))},
  LINES,CUTS,DURATION};
})(window);
