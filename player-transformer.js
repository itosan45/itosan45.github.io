// The rebuilt transforming ace as a player frame (2026-12-01, user request #10: the squad recovers the ground ace's wreck
// and rebuilds it for space). Frame id 'transformer' (campaign.js). Underneath it is the standard player unit; this module
// puts the transforming ace's visual and transformation on it (TransformerAce.attach), ticks it once per frame, and gives
// the flight form (MA) more speed. B transforms. In the flight form melee is off (game-melee.js checks flightForm()).
(function(){
 const FRAME='transformer',MA_MOBILITY=1.6,CRUISE=14; /* m/s, the fighter form's idle drift */let baseMobility=null,owner=null;
 const wanted=()=>typeof selectedFrame!=='undefined'&&selectedFrame===FRAME;
 function ensure(){const TA=window.TransformerAce;if(!wanted()||typeof player==='undefined'||!player?.g||!TA)return null;
  if(player.transformerAce)return player.transformerAce;
  if(TA.status()!=='ready'){if(TA.status()==='pending')TA.load();return null}
  if(!player.g.userData.skinnedLegion)return null; // wait for the player's rig, then replace it
  player.playerTransformer=true;const inst=TA.attach(player);if(!inst)return null;repaint(inst);buildLance(inst);buildArmGatlings(inst);trackPlayerResources(inst);
  if(Array.isArray(player.loadout)&&!player.loadout.includes(2)){const i=player.loadout.indexOf(0);player.loadout.splice(i<0?0:i+1,0,2)} /* the binder beam as its own weapon next to the hand guns */
  baseMobility=typeof campaignMobility==='number'?campaignMobility:1;owner=player;return inst}
 // Controls hint and a touch button (same look as the other action buttons), only while flying the rebuilt ace.
 function ui(on){const hint=document.getElementById('hint');if(hint&&on&&!hint.textContent.includes('B 変形'))hint.textContent+=' · B 変形 · 飛行中 J 上昇／K 下降';
  let btn=document.getElementById('transformTouch');
  if(on&&!btn){const jump=document.getElementById('jumpTouch');if(!jump)return;btn=document.createElement('button');btn.className='action';btn.id='transformTouch';btn.textContent='変形';
   btn.style.cssText='right:26%;bottom:40%;width:54px;height:54px;font-size:12px';btn.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(toggle()&&typeof takeControl==='function')takeControl()});jump.insertAdjacentElement('afterend',btn)}
  if(!btn)return;const jump=document.getElementById('jumpTouch'),show=on&&getComputedStyle(jump).display!=='none';btn.style.display=show?'':'none';
  // sit just left of the jump button, on its row (the fixed spot overlapped it on phones, 2026-12-01)
  if(show){const box=btn.offsetParent?.getBoundingClientRect(),j=jump.getBoundingClientRect();if(box&&j.width){btn.style.right=Math.round(box.right-j.left+10)+'px';btn.style.bottom=Math.round(box.bottom-j.bottom)+'px';btn.style.width=btn.style.height=Math.round(j.width)+'px'}}
  // The 下降 button is SpaceRuntime's (same id, used in space). Over the ground the flight form borrows it: listen to it
  // as well, and show it only there; in space SpaceRuntime.controls owns its visibility (issue #54: a second button with
  // the same id was never created, and hiding it here removed the space one too).
  const down=document.getElementById('descendTouch');if(!down)return;
  if(!down.dataset.ptxHooked){down.dataset.ptxHooked='1';down.addEventListener('pointerdown',()=>{downHeld=true});for(const ev of ['pointerup','pointercancel','lostpointercapture'])down.addEventListener(ev,()=>{downHeld=false})}
  if(typeof isSpace==='function'&&isSpace())return;const fly=show&&flightForm(player);down.style.display=fly?'':'none';if(!fly){downHeld=false;return}
  {const box=down.offsetParent?.getBoundingClientRect(),j=jump.getBoundingClientRect();if(box&&j.width){down.style.right=Math.round(box.right-j.right)+'px';down.style.bottom=Math.round(box.bottom-j.top+10)+'px';down.style.width=down.style.height=Math.round(j.width)+'px'}}}
 // Squad colours for the rebuilt ace (2026-12-01 user: "change the colours", with a navy / white / yellow reference
 // sheet; colours only, no markings): the enemy ace's red paint is swapped per part, its dark frame and shading kept.
 // Same colours as the Raven (2026-12-01 user: the red read like blood - "make it the same as the Raven"): its pale sage
 // armour and near-black frame, measured from the rendered Raven under the same light. No red or yellow accents.
 const {LIGHT,NAVY,DEEP,DARK,MID,GREY,PART}=window.GrimoirePaint; /* the table lives in grimoire-paint.js (shared with the garage preview) */
 function paintMaterial(m,spec,invH=1,mud=0,box=null){const C=h=>new THREE.Color(h),tintDark=spec.p===GREY?0:1;m.userData.squadPaint=spec;
  const u={uPaint:{value:C(spec.p)},uPaint2:{value:C(spec.s??spec.p)},uLowC:{value:C(spec.low?.c??spec.p)},uTopC:{value:C(spec.top?.c??spec.p)},uLowF:{value:spec.low?.f??-1},uTopF:{value:spec.top?.f??2},uTipC:{value:C(spec.tip?.c??spec.p)},uTipF:{value:spec.tip?.f??-1},
   uMinY:{value:box?box.min.y:0},uInvPH:{value:box?1/Math.max(1e-6,box.max.y-box.min.y):1},uTintDark:{value:tintDark},uTex:{value:window.GrimoirePaint.TEXTURE?1:0},uWInvH:{value:invH},uWMud:{value:mud}};
  // matte paint, no gloss (2026-12-01 user)
  window.GrimoirePaint.applyPlayerFinish(m);
  m.customProgramCacheKey=()=>'squad-paint-v18';
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSqPos;').replace('#include <begin_vertex>','#include <begin_vertex>\nvSqPos=position;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform vec3 uPaint,uPaint2,uLowC,uTopC,uTipC;uniform float uTex,uLowF,uTopF,uTipF,uMinY,uInvPH,uTintDark,uWInvH,uWMud;varying vec3 vSqPos;
float sqHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float sqNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(sqHash(i),sqHash(i+vec3(1,0,0)),f.x),mix(sqHash(i+vec3(0,1,0)),sqHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(sqHash(i+vec3(0,0,1)),sqHash(i+vec3(1,0,1)),f.x),mix(sqHash(i+vec3(0,1,1)),sqHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
${window.GrimoirePaint.NAVY_GLSL}
${window.GrimoirePaint.TIP_GLSL}
float sqFbm(vec3 p){float a=.5,s=0.;for(int k=0;k<4;k++){s+=a*sqNoise(p);p*=2.03;a*=.5;}return s;}`)
   .replace('#include <map_fragment>',`#include <map_fragment>
{vec3 c=diffuseColor.rgb;float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b));float sat=(mx-mn)/(mx+1e-4);
 /* Raven-style: one flat colour per part, the texture only shades it; its darkest lines (frame, seams) take the second colour.
    The earlier light/dark split by texture brightness made blotchy camouflage (2026-12-01). */
 float h=clamp((vSqPos.y-uMinY)*uInvPH,0.,1.);
 vec3 col=mix(uPaint,uPaint2,(1.0-smoothstep(.02,.07,mx))*uTintDark*.5); /* only the very darkest texels take the second colour: the old wider split drew torn-looking black shards on the shoulders and arms (2026-12-02 user) */
 col=mix(col,uLowC,1.-step(uLowF,h));col=mix(col,uTopC,step(uTopF,h)); /* end bands */
 diffuseColor.rgb=col*clamp(.78+.3*mx,.78,1.06);
 diffuseColor.rgb=mix(diffuseColor.rgb,gpNavy(c),uTex); /* the Meshy-repainted texture carries the plate-by-plate paint itself (2026-12-04); gpNavy: grimoire-paint.js */
 diffuseColor.rgb=gpTip(c,diffuseColor.rgb,uTipC,uTipF,h); /* binder tips: the lowest 36 % of the leaf goes dark, as on the orange machine (2026-12-11 user); after the texture, which would override it */
 vec3 p=vSqPos*uWInvH;diffuseColor.rgb*=mix(.8,1.03,sqFbm(p*3.+1.7));
 float chip=smoothstep(.84,.87,sqFbm(p*7.+7.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.59,.64),chip*.3);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.29,.35),uWMud*(.3+.3*sqFbm(p*4.)));}`)};m.needsUpdate=true}
 function repaint(inst){let H=1e-6;inst.msVisual?.traverse(o=>{if(o.isMesh&&o.name.startsWith('part_')){o.geometry.computeBoundingBox();const z=o.geometry.boundingBox.getSize(new THREE.Vector3());H=Math.max(H,z.x,z.y,z.z)}});const invH=1/(H*2.5);
  for(const root of [inst.msVisual,inst.maVisual])root?.traverse(o=>{if(!o.isMesh||!o.name.startsWith('part_')&&root===inst.msVisual)return;
   const key=o.name.replace(/^part_/,''),spec=root===inst.maVisual?{p:LIGHT,s:NAVY,low:{f:.38,c:NAVY}}:PART[key];if(!spec)return;o.geometry.computeBoundingBox();const box=o.geometry.boundingBox;const mud=/Foot|ToeBase/.test(key)?1:0;
   o.material=Array.isArray(o.material)?o.material.map(m=>{const c=m.clone();paintMaterial(c,spec,invH,mud,box);return c}):(()=>{const c=o.material.clone();paintMaterial(c,spec,invH,mud,box);return c})()})}
 // Fixed armament (2026-12-01 user: "only the built-in weapons, no hand-held ones"; then "machine guns in the backs of the
 // hands, binder beam"): hand guns (1), binder beam (2, chargeable), missiles and the beam lance. addUnit reads the player's loadout through this.
 function loadoutFor(id,enemy){const base=campaignLoadoutNow();if(enemy||id!=='A-01'||!wanted()||!base)return base;
  return {...base,primary:'mg',secondary:'missile_launcher',melee:'beam_spear',dualWield:false,dualGuns:false}}
 // Where the player's shots leave: the beams from the binder-tip guns, left and right in turn; missiles from the back; the flight
 // form fires from its nose. null for anyone else (the caller keeps its own muzzle rule).
 let side=0;
 function muzzle(u,wi){const inst=u&&u===player&&u.playerTransformer?u.transformerAce:null;if(!inst||wi===4||wi===5)return null;
  u.g.updateMatrixWorld(true);const fwd=new THREE.Vector3(0,0,-1).applyQuaternion(u.g.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
  if(inst.form==='ma'){u.g.updateMatrixWorld(true);inst.msVisual.updateMatrixWorld(true);side^=1;const tip=window.TransformerAce.binderTip(u,side?'L':'R');if(tip)return tip} /* the flight form fires from the binder tips, which lead its nose */
  if(inst.form!=='ms'){const v=inst.root;v.updateWorldMatrix(true,false);return v.getWorldPosition(new THREE.Vector3()).addScaledVector(fwd,5)}
  if(wi===6||wi===7){const b=inst.msVisual.getObjectByName('Spine02');if(b)return b.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,2.2,0))}
  if(typeof time!=='undefined')inst.lastShotAt=time;side^=1;
  if(wi===0&&u.parts?.[side?'left':'right']?.hp<=0)side^=1;
  if(wi!==2){const hand=side?inst.bones.leftHand:inst.bones.rightHand;if(!hand)return null; /* machine guns in the backs of the hands */
   const mouth=inst.gatlings?.[side?'L':'R']?.mouth;if(mouth){mouth.updateWorldMatrix(true,false);return mouth.getWorldPosition(new THREE.Vector3())} /* the gatling's mouth */
   return hand.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,.5,0)).addScaledVector(fwd,1)}
  const tip=window.TransformerAce.binderTip(u,side?'L':'R'); /* the guns at the tips of the shoulder binders, left and right in turn (2026-12-01 user) */
  if(tip)return tip;const hand=side?inst.bones.leftHand:inst.bones.rightHand;return hand?hand.getWorldPosition(new THREE.Vector3()).addScaledVector(fwd,1.2):null}
 // Flight form over the ground: it stays up (2026-12-01 user: "a transformed machine keeps flying"). J / JUMP held climbs,
 // K / the 下降 button descends; it never sinks below 6 m over the ground and rises there after transforming on the ground.
 let downHeld=false;
 function hold(dt,alt){const p=player.g.position,floor=RavenFlight.supportAt(p.x,p.z,alt+1,worldColliders);
  const up=!!(keys.KeyJ||(typeof jumpHeld!=='undefined'&&jumpHeld)),down=!!(keys.KeyK||downHeld),min=floor+6,max=floor+140;
  let a=alt+((up?1:0)-(down?1:0))*16*dt;if(a<min)a=Math.min(min,alt+14*dt);return {altitude:Math.min(max,Math.max(a,Math.min(alt,min))),floor}}
 // Beam lance: a dark shaft with a green beam head, mounted like the ace's axe (grip at the origin, head toward +X) and
 // sized from it. Shown only while the player swings.
 function buildLance(inst){const ag=inst.weapons?.axe;if(!ag||inst.lance)return;ag.updateMatrixWorld(true);const inv=ag.matrixWorld.clone().invert(),box=new THREE.Box3();
  ag.traverse(o=>{if(o.isMesh){o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)))}});
  const L=Math.max(1,box.max.x),g=new THREE.Group();g.name='beam lance';
  g.position.copy(ag.position);g.quaternion.copy(ag.quaternion);g.visible=false;ag.parent.add(g);inst.lance=g;inst.lanceLen=L;
  /* 2026-12-21 user: the Grimoire alone still showed the old lance. Draw the same Meshy beam-lance.glb as the other frames (legion-rig.js loadBeamLance)
     once it has loaded. 2026-12-21 user (via Dora): no fallback lance; read the GLB for sure. Until it is in, the lance is simply not drawn. Fitted, never reshaped: one uniform scale puts the GLB's
     butt ball (x -0.777, the main hand in legion-rig) on the fist and its beam tip (x 0.951) where the old beam ended (1.55 L); the shaft axis sits at
     GLB y 0.228. Reach, contact and the swing (lanceLen, sampleLance) are unchanged. The GLB's geometry stays the shared template's, so it is not
     added to the player-owned resources. */
  attachLance(inst)}
 // #562 (2026-12-21 user via Dora: the official GLB only, never the old design). One shared template promise; every instance that
 // is current when it resolves gets exactly one clone. A released instance never gets one.
 // #583: asking again while the lance loads (attack or guard pressed again, another sortie) must not add a subscription. Each load is
 // waited for once, and the lance goes to whatever machine the asking unit is flying when it arrives, so no old instance is held.
 function attachLance(inst){if(!inst?.lance||inst.lanceModel)return;
  const p=lanceModel();lanceUnit=inst.unit;if(lanceAwaited===p)return;lanceAwaited=p;
  p.then(scene=>{lanceAwaited=null;const now=lanceUnit?.transformerAce,g=now?.lance;lanceUnit=null;if(!g||now.lanceModel)return;
   const L=now.lanceLen,k=L*1.55/(.951+.777),v=scene.clone(true);v.name='beam lance model';v.scale.setScalar(k);v.position.set(.777*k,-.228*k,0);
   v.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.userData.sharedLanceModel=true;if(o.name==='beam_blade')o.userData.energyBlade=true}});g.add(v);now.lanceModel=v;
   if(lanceNoticeShown&&typeof radio==='function')radio('SYSTEM / BEAM LANCE','ビームランスの読み込みが完了。格闘が使えます。');lanceNoticeShown=false})
   .catch(()=>{if(lanceAwaited===p){lanceAwaited=null;lanceUnit=null}})}
 let lanceTemplate=null,lanceFailed=false,lanceNoticeShown=false,lanceRetryAt=0,lanceAwaited=null,lanceUnit=null,lancePrefetch=null;
 // beam-lance.glb is fetched ahead (prefetch, at the hangar) and at every sortie. A failed fetch is tried again after 1, 3, 9, 20, 20,
 // 20 and 30 s while the sortie goes on, so a connection that comes back is picked up without a new sortie. Only after all eight tries
 // fail is it marked failed: the lance attack then says so and asks for it once more (at most every 5 s). Nothing retries per frame.
 const LANCE_URL='./assets/models/beam-lance.glb?v=beam-lance-20261213',LANCE_RETRY_MS=[1000,3000,9000,20000,20000,20000,30000];
 // #583: a fetch that never answers (neither data nor an error) must not hold the lance forever. Each try is our own fetch that is
 // aborted when no bytes arrive for LANCE_STALL_MS (a slow line that keeps sending is not cut), then parsed; the abort counts as a
 // failed try, so the normal retries and the final failure notice follow. Only one request is in flight at a time.
 const LANCE_STALL_MS=20000;
 async function lanceBytes(){const ctl=new AbortController(),stall=()=>(window.LANCE_STALL_MS||LANCE_STALL_MS);let timer=setTimeout(()=>ctl.abort(),stall());
  const kick=()=>{clearTimeout(timer);timer=setTimeout(()=>ctl.abort(),stall())};
  try{const res=await fetch(LANCE_URL,{signal:ctl.signal});if(!res.ok)throw new Error('beam lance HTTP '+res.status);
   if(!res.body){kick();return await res.arrayBuffer()}
   const reader=res.body.getReader(),parts=[];let size=0;for(;;){kick();const {done,value}=await reader.read();if(done)break;parts.push(value);size+=value.length}
   const out=new Uint8Array(size);let at=0;for(const c of parts){out.set(c,at);at+=c.length}return out.buffer}
  finally{clearTimeout(timer)}}
 // GLTFLoader can resolve with missing textures after an embedded JPEG fails.
 // Only cache a complete official lance. A rejected scene has never been shared.
 function checkedLance(scene){
  const slots=['map','normalMap','roughnessMap','metalnessMap','emissiveMap'];
  if(['beam_body','beam_blade'].every(name=>{
   const mesh=scene.getObjectByName(name);
   return mesh?.isMesh&&slots.every(key=>mesh.material?.[key]?.isTexture);
  }))return scene;
  const bitmaps=new Set();
  scene.traverse(o=>{
   if(o.isMesh)for(const key of slots){
    const image=o.material?.[key]?.image;
    if(image?.close)bitmaps.add(image);
   }
  });
  for(const image of bitmaps)image.close();
  throw new Error('Incomplete beam-lance.glb: mesh or texture missing');
 }
 function lanceModel(){if(lanceTemplate)return lanceTemplate;lanceFailed=false;const p=(async()=>{const {GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js');
   for(let i=0;;i++){try{return checkedLance((await new GLTFLoader().parseAsync(await lanceBytes(),'./assets/models/')).scene)}catch(error){if(i>=LANCE_RETRY_MS.length)throw error;await new Promise(r=>setTimeout(r,LANCE_RETRY_MS[i]*(window.LANCE_RETRY_SCALE||1)))/* the scale is for the browser test only */}}})();
  lanceTemplate=p;p.catch(error=>{if(lanceTemplate===p){lanceTemplate=null;lanceFailed=true;lanceNoticeShown=false}console.warn('Grimoire beam lance could not be read:',error)});return p}
 // Asked when the player's lance attack would start: no lance drawn means no lance attack (never an invisible blade).
 function lanceReady(unit){const inst=unit?.transformerAce;if(!unit?.playerTransformer||!inst)return true;if(inst.lanceModel)return true;
  const now=performance.now(),failed=lanceFailed;if(!failed||now>=lanceRetryAt){if(failed)lanceRetryAt=now+5000;attachLance(inst)}
  if(typeof radio==='function'&&!lanceNoticeShown){lanceNoticeShown=true;radio('SYSTEM / BEAM LANCE',failed?'ビームランスを読み込めません。もう一度読み込みます。':'ビームランスを読み込み中。読み込みが終わるまで格闘は使えません。')}
  return false}
 // Fetched ahead at the hangar. While one request is still running, applying the loadout again gets the same promise (#583).
 function prefetchLance(){if(!(wanted()&&window.TransformerAce))return Promise.resolve();
  return lancePrefetch??=Promise.all([window.TransformerAce.load().catch(()=>null),lanceModel().catch(()=>null)]).finally(()=>{lancePrefetch=null})}
 // Arm gatlings (2026-12-08 user: "the machine guns fire from the backs of the hands, an arm gatling like the Alex's"). Built from
 // real parts, not a slab: a bevelled housing with stepped cover plates, vent slits and bolts along the forearm and the back of the
 // hand, a rear motor drum with an ammo belt, and a six-barrel cluster with clamp rings that spins while firing. Each rides its hand
 // bone (hand axes: Y toward the fingers, X is the back of the hand -- up for the left, down for the right when the fist is palm-down,
 // so the back side is +X on the left and -X on the right). The hand-gun shot leaves the mouth marker. It folds back while the
 // lance is out so the fist can hold the shaft.
 function slab(w,d,h,r,bev){const sh=new THREE.Shape(),x=-w/2,y=-d/2;sh.moveTo(x+r,y);sh.lineTo(x+w-r,y);sh.quadraticCurveTo(x+w,y,x+w,y+r);sh.lineTo(x+w,y+d-r);sh.quadraticCurveTo(x+w,y+d,x+w-r,y+d);sh.lineTo(x+r,y+d);sh.quadraticCurveTo(x,y+d,x,y+d-r);sh.lineTo(x,y+r);sh.quadraticCurveTo(x,y,x+r,y);
  const g=new THREE.ExtrudeGeometry(sh,{depth:h,bevelEnabled:true,bevelSize:bev,bevelThickness:bev,bevelSegments:2,curveSegments:5});g.rotateX(-Math.PI/2);return g}
 function buildArmGatlings(inst){if(inst.gatlings||!inst.bones)return;inst.gatlings={};
  const steel=new THREE.MeshStandardMaterial({color:0x8d96a1,roughness:.34,metalness:.55}),dark=new THREE.MeshStandardMaterial({color:0x23282f,roughness:.5,metalness:.55}),
   plate=new THREE.MeshStandardMaterial({color:0x3d4757,roughness:.5,metalness:.35}),cover=new THREE.MeshStandardMaterial({color:0x566175,roughness:.45,metalness:.3}),
   brass=new THREE.MeshStandardMaterial({color:0xb08a3c,roughness:.35,metalness:.7}),accent=new THREE.MeshStandardMaterial({color:0xd9822b,roughness:.5,metalness:.2}),bore=new THREE.MeshBasicMaterial({color:0x04060a});
  for(const side of ['L','R']){const hand=side==='L'?inst.bones.leftHand:inst.bones.rightHand;if(!hand)continue;
   const s=side==='L'?1:-1,root=new THREE.Group();root.name='arm gatling '+side;root.position.set(s*GAT.back,0,0);hand.add(root);
   const add=(parent,geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.frustumCulled=false;m.userData.gatling=true;parent.add(m);return m};
   const body=new THREE.Group();body.name='housing';root.add(body);
   const white=new THREE.MeshStandardMaterial({color:0xc9cdd4,roughness:.5,metalness:.15}),navy=new THREE.MeshStandardMaterial({color:0x1f2f58,roughness:.5,metalness:.25});
   // frame: a dark bevelled core, then armour that steps down toward the muzzle (rear cover, mid cover, front nose), like a gun pod
   add(body,slab(.8,.96,2.6,.14,.05),plate,0,-1.9,0);
   const rear=add(body,slab(.74,.9,1.0,.12,.07),white,s*.12,-1.85,0);const mid=add(body,slab(.6,.8,.8,.1,.06),navy,s*.16,-.88,0);const nose=add(body,slab(.5,.7,.5,.1,.05),white,s*.1,-.1,0);
   const rib=add(body,slab(.34,.5,2.0,.08,.04),steel,s*.34,-1.6,0); /* raised spine rib along the back */
   for(let i=0;i<4;i++)add(body,new THREE.BoxGeometry(.26,.07,.5),dark,s*.46,-1.55+i*.3,0); /* vent slits across the rib */
   for(const z of [.42,-.42]){add(body,new THREE.BoxGeometry(.14,1.5,.16),plate,s*.02,-1.1,z*1.05); /* side rails */
    for(let i=0;i<3;i++)add(body,new THREE.BoxGeometry(.5,.06,.1),dark,s*.02,-.7-i*.35,z*1.12)}
   for(const z of [.5,-.5]){ /* side armour: a pale panel stepping over a navy one, with a stripe and panel seams, so the flanks are not bare */
    add(body,new THREE.BoxGeometry(.8,1.5,.08),white,0,-1.4,z);add(body,new THREE.BoxGeometry(.66,.9,.1),navy,0,-.5,z);add(body,new THREE.BoxGeometry(.7,.06,.12),accent,0,-.8,z);
    add(body,new THREE.BoxGeometry(.7,.03,.1),dark,0,-1.15,z);add(body,new THREE.BoxGeometry(.7,.03,.1),dark,0,-1.75,z);add(body,new THREE.BoxGeometry(.03,1.3,.1),dark,s*.18,-1.45,z)}
   // motor drum at the rear, a drum magazine underneath, a hydraulic piston along the outer side
   add(body,new THREE.CylinderGeometry(.38,.38,.55,18),dark,0,-2.25,0);for(const y of [-2.0,-2.5])add(body,new THREE.CylinderGeometry(.42,.42,.1,18),steel,0,y,0);add(body,new THREE.CylinderGeometry(.14,.14,.12,12),accent,s*.0,-2.52,0);
   const mag=add(body,new THREE.CylinderGeometry(.34,.34,.7,16),plate,-s*.55,-1.7,0);mag.rotation.z=Math.PI/2;add(body,new THREE.CylinderGeometry(.36,.36,.08,16),steel,-s*.88,-1.7,0).rotation.z=Math.PI/2;
   const pis=add(body,new THREE.CylinderGeometry(.05,.05,1.1,8),steel,s*.0,-.9,.55);add(body,new THREE.CylinderGeometry(.09,.09,.55,8),dark,s*.0,-1.35,.55);void pis;
   add(body,new THREE.BoxGeometry(.5,.12,.06),accent,s*.2,-.62,.42).rotation.y=0; add(body,new THREE.BoxGeometry(.5,.12,.06),accent,s*.2,-.62,-.42);
   add(body,new THREE.CylinderGeometry(.43,.5,.3,18),steel,0,.12,0); /* front collar where the cluster leaves the pod */
   for(const [bx,by,bz] of [[.46,-2.1,.3],[.46,-2.1,-.3],[.46,-.45,.25],[.46,-.45,-.25]])add(body,new THREE.CylinderGeometry(.05,.05,.05,8),steel,s*bx,by,bz);
   // ammo belt: brass rounds in a dark link chain curving from the motor drum up over the forearm's outer side
   const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(s*.15,-1.95,.38),new THREE.Vector3(s*.1,-2.1,.7),new THREE.Vector3(s*-.1,-1.6,.85),new THREE.Vector3(s*-.15,-1.1,.62)]);
   add(body,new THREE.TubeGeometry(curve,14,.06,6),dark,0,0,0);
   for(let i=0;i<9;i++){const pt=curve.getPoint((i+.5)/9),r=add(body,new THREE.CylinderGeometry(.05,.05,.16,8),brass,pt.x,pt.y,pt.z);r.rotation.x=Math.PI/2}
   // barrel cluster: hub, six barrels, three clamp rings, front muzzle disc with bores; the spin group turns while firing
   const clusterBase=new THREE.Group();clusterBase.name='barrel base';clusterBase.position.set(0,.8,0);root.add(clusterBase);const spin=new THREE.Group();spin.name='barrel spin';clusterBase.add(spin);
   add(spin,new THREE.CylinderGeometry(.17,.17,2.2,12),dark,0,.9,0);
   for(let i=0;i<6;i++){const a=i/6*Math.PI*2,bx=Math.cos(a)*.27,bz=Math.sin(a)*.27;
    add(spin,new THREE.CylinderGeometry(.075,.085,2.3,10),steel,bx,1.0,bz);add(spin,new THREE.CylinderGeometry(.095,.095,.14,10),dark,bx,2.18,bz);
    const h=add(spin,new THREE.CircleGeometry(.05,8),bore,bx,2.26,bz);h.rotation.x=-Math.PI/2}
   for(const y of [.1,1.0,1.95]){const ring=add(spin,new THREE.CylinderGeometry(.42,.42,.12,6),plate,0,y,0);ring.rotation.y=Math.PI/6}
   add(spin,new THREE.CylinderGeometry(.4,.4,.08,6),steel,0,2.2,0);add(spin,new THREE.CylinderGeometry(.34,.34,.5,6,1,true),dark,0,.45,0);
   const mouth=new THREE.Object3D();mouth.name='gatling mouth';mouth.position.set(0,2.4,0);spin.add(mouth);
   inst.gatlings[side]={root,spin,base:clusterBase,mouth,spinV:0}}}
 const GAT={back:.62};
 let swinging=false;

 function trackPlayerResources(inst){
  const owned=new Set(),addPainted=root=>root?.traverse(o=>{if(!o.isMesh)return;
   for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m?.userData?.squadPaint)owned.add(m)});
  const addPrivateTree=root=>root?.traverse(o=>{if(!o.isMesh||o.userData.sharedLanceModel)return;if(o.geometry)owned.add(o.geometry);
   for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m)owned.add(m)});
  // GLB geometry and textures belong to the shared templates. Only the squad-paint clones are player-owned.
  addPainted(inst.msVisual);addPainted(inst.maVisual);
  // The lance and arm gatlings are built for this player instance, so their geometry and materials are exclusive.
  addPrivateTree(inst.lance);for(const g of Object.values(inst.gatlings||{}))addPrivateTree(g.root);
  inst.playerOwnedResources=owned;
 }

 function tick(dt){const inst=ensure();ui(!!inst);if(!inst)return;if(owner!==player){baseMobility=campaignMobility;owner=player}
  inst.playerBoost=typeof boost!=='undefined'&&(((keys.ShiftLeft||keys.ShiftRight||(typeof boostHeld!=='undefined'&&boostHeld))&&boost>1&&boostHot<=0)||(typeof QuickBoost!=='undefined'&&QuickBoost.speed(quickBoostState)>0))||!!player.g.userData.gameBoosting;
  inst.playerEvade=inst.form==='ms'&&!isSpace()&&flightGrounded?QuickBoost.groundPose(quickBoostState):null;
  if(inst.playerEvade){
   const v=quickBoostState.direction,yaw=player.g.rotation.y;
   inst.playerEvade.lateral=v.x*Math.cos(yaw)-v.z*Math.sin(yaw);
   inst.playerEvade.depth=v.x*Math.sin(yaw)+v.z*Math.cos(yaw);
  }
  inst.playerAir=typeof altitude!=='undefined'&&typeof flightGroundHeight!=='undefined'&&altitude>flightGroundHeight+.3;
  // Scenes and melee locks are for the humanoid form (2026-12-02 user: the lock must not happen in the fighter form):
  // in the flight form, a boss scene, a duel lock or an enemy melee link first turns the ace back into the humanoid.
  if(inst.form==='ma'&&((window.StageStory?.active?.())||player.melee||(typeof meleeLinkOwner==='function'&&meleeLinkOwner(player))))window.TransformerAce.startTransform(player);
  // The fighter form cannot hover: with no input it cruises slowly ahead along its heading (2026-12-02 user).
  if(inst.form==='ma'&&typeof isSpace==='function'&&!isSpace()&&!player.dead&&!(typeof paused!=='undefined'&&paused)&&!(typeof over!=='undefined'&&over)){
   const held=keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD||keys.ArrowUp||keys.ArrowDown||keys.ArrowLeft||keys.ArrowRight||(typeof stick!=='undefined'&&Math.hypot(stick.x,stick.y)>.12);
   if(!held){const prev=player.g.position.clone(),r=player.g.rotation.y,sp=CRUISE*dt;player.g.position.x+=-Math.sin(r)*sp;player.g.position.z+=-Math.cos(r)*sp;
    if(typeof resolveWorldCollision==='function')resolveWorldCollision(player.g.position,player.collisionRadius||2.8,prev);
    const b=typeof mapLayout!=='undefined'?mapLayout.bounds:null;if(b?.x&&b?.z){player.g.position.x=Math.min(b.x[1]-15,Math.max(b.x[0]+15,player.g.position.x));player.g.position.z=Math.min(b.z[1]-15,Math.max(b.z[0]+15,player.g.position.z))}}}
  const swing=!!player.melee&&inst.form==='ms';if(swing!==swinging){swinging=swing;window.TransformerAce.playerSwing(player,swing)}
  driveGatlings(inst,dt,swing);
  // binders stay aimed while the binder beam is selected, so the first shot already leaves from a forward-facing gun
  const firing=typeof weapon!=='undefined'&&weapon===2&&!player.melee;
  // Landing crouch, hit flinch (what the standard machines show). landDipAt / landDipK are the game's landing record; a drop in
  // armour is a hit. Both decay on their own.
  {const t=typeof time!=='undefined'?time:0,since=t-(typeof landDipAt!=='undefined'?landDipAt:-9),dur=.32+.36*(typeof landDipK!=='undefined'?landDipK:0);
   inst.landK=since>=0&&since<dur?(typeof landDipK!=='undefined'?landDipK:.5)*Math.sin(Math.PI*Math.min(1,since/dur)):0;
   const hp=typeof health!=='undefined'?health:null;if(hp!==null){if(inst.lastHealth!==undefined&&hp<inst.lastHealth-15)inst.flinchAt=t;inst.lastHealth=hp}
   const fs=t-(inst.flinchAt??-9);inst.flinchK=fs>=0&&fs<.45?Math.sin(Math.PI*fs/.45)*.7:0}
  // the hand machine guns: both arms reach out while firing
  inst.playerAim=inst.playerAim||{k:0,at:new THREE.Vector3()};
  inst.playerAim.armK=(typeof weapon!=='undefined'&&weapon===0&&inst.form==='ms'&&!player.melee&&((typeof fireHeld!=='undefined'&&fireHeld)||keys.Space||(typeof recoilKick!=='undefined'&&recoilKick>.025)||(typeof time!=='undefined'&&time-(inst.lastShotAt??-9)<.7)))?1:0;
  const aimAt=(typeof target!=='undefined'&&target&&!target.dead&&typeof partPoint==='function')?partPoint(target,'torso'):player.g.localToWorld(new THREE.Vector3(0,6,-200));
  inst.playerAim=inst.playerAim||{k:0,at:new THREE.Vector3()};inst.playerAim.k=firing&&inst.form==='ms'?1:0;inst.playerAim.at.copy(aimAt);
  // Standing shots plant the feet and lower the hips like the other machines (2026-12-09 benchmark: firing stance); off while a movement key is held or in the air.
  {const stand=(inst.playerAim.armK||inst.playerAim.k)&&inst.form==='ms'&&!player.melee&&!(typeof keys!=='undefined'&&(keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD))?.6:0;inst.fireSink=(inst.fireSink||0)+(stand-(inst.fireSink||0))*Math.min(1,dt*8);inst.landK=Math.max(inst.landK||0,inst.fireSink)}
    /* lance guard: G holds the beam lance sideways across the chest; it ends when the player fires, swings, or the ace leaves the humanoid form */
  if(typeof guardActive!=='undefined'&&guardActive&&(player.melee||inst.form!=='ms'||(typeof fireHeld!=='undefined'&&fireHeld))){guardActive=false;if(typeof refreshGuardHud==='function')refreshGuardHud()}
  inst.playerGuard=typeof guardActive!=='undefined'&&guardActive&&inst.form==='ms'&&!player.melee;
  window.TransformerAce.tickOne(player,dt);
  placeLance(inst,swing);
  if(typeof campaignMobility==='number')campaignMobility=baseMobility*(inst.form==='ma'?MA_MOBILITY:1)}

 // The arm gatlings: barrels spin up while the hand guns fire and wind down after; they fold back while the lance is out. (Moved out of tick() unchanged so a movie can drive them too, B78.)
 function driveGatlings(inst,dt,swing){
  if(inst.gatlings){const lanceOut=swing||(inst.guardK||0)>.2,firing=typeof time!=='undefined'&&inst.lastShotAt!=null&&time-inst.lastShotAt<.28&&time>=inst.lastShotAt; /* barrels spin up while the hand guns fire and wind down after; they fold back while the lance is out */
   for(const k in inst.gatlings){const gt=inst.gatlings[k];gt.spinV+=((firing?38:0)-gt.spinV)*Math.min(1,dt*(firing?9:3.5));gt.spin.rotation.y+=gt.spinV*dt;
    gt.ret=(gt.ret||0)+((lanceOut?1:0)-(gt.ret||0))*Math.min(1,dt*9);gt.base.scale.y=1-.78*gt.ret;gt.root.visible=inst.form==='ms'&&(player.parts?.[k==='L'?'left':'right']?.hp??1)>0}} /* an arm gatling rides the hand bone, which hitPart does not hide: follow the arm's hp so a destroyed arm takes its gun with it (2026-12-10) */
 }
 // The beam lance rides the right hand: shown while swung or guarded, and in the guard it slides along the shaft so it lies across the chest. The rifle and the axe model stay hidden.
 function placeLance(inst,swing){
  if(inst.lance){const gk=inst.guardK||0;inst.lance.visible=!!inst.lanceModel&&(swing||gk>.2)&&(player.parts?.right?.hp??1)>0;const ag=inst.weapons?.axe;
   if(ag){const back=swing?0:gk*(inst.lanceLen||8)*.4; /* guarded: the fists grip the shaft a little behind its middle, so it lies across the chest */
    const fist=inst.pose?.guardTarget?.fistLocal?.Right; /* guarded: the shaft runs through the right fist, which sits a little behind the shaft's middle */
    const axis=new THREE.Vector3(1,0,0).applyQuaternion(inst.lance.quaternion);
    if(!swing&&fist&&gk>0)inst.lance.position.copy(ag.position).lerp(fist,gk).addScaledVector(axis,-back);else inst.lance.position.copy(ag.position)}}
  if(inst.weapons){if(inst.weapons.rifle)inst.weapons.rifle.visible=false;if(inst.weapons.axe)inst.weapons.axe.visible=false}
 }

 // ---- story movies (2026-12-19, B78) ----
 // A movie holds the battle, so tick() never runs in it. The Grimoire's clock stood still: it was a statue in every boss movie, however the movie moved it and fought with it
 // (the standard machines are posed by the movie through updateLegionRig, which does not reach this rig). A movie now drives the humanoid through scene(unit,dt,ctx):
 // ctx = {guard, swing 0..1, boost}. swing holds or plays the lance swing at that phase (the same pose the blade samples draw in battle), guard puts the lance across the chest,
 // boost is the dash pose. A movie that asks for nothing is still ticked (sceneEnd, from the main loop): the machine breathes, and walks when the movie moves it.
 let sceneDriven=false,sceneAt=-9;
 function scene(unit,dt,ctx={}){
  const inst=unit?.transformerAce;if(!inst||!unit.playerTransformer||inst.form!=='ms'||!window.TransformerAce)return false;
  dt=Math.min(.1,Math.max(0,dt||0));
  const now=performance.now();if(now-sceneAt>300){inst.lastPos.copy(unit.g.position);inst.speed=0;inst.moveVel={x:0,z:0};inst.airK=0} /* the movie's first frame: the machine was put here, it did not run here. The battle's smoothed speed and air pose must not carry in either: a flight-form start ran in place and leaned for the first half second (B78) */
  sceneAt=now;sceneDriven=true;
  // what the battle left in the inputs (a held guard, a boost, the aim) does not belong to the movie
  inst.playerBoost=!!ctx.boost;inst.playerEvade=null;inst.playerAir=false;inst.playerGuard=!!ctx.guard;
  if(inst.playerAim){inst.playerAim.k=0;inst.playerAim.armK=0}
  inst.landK=0;inst.flinchK=0;inst.fireSink=0;
  const swing=ctx.swing!=null;if(swing!==swinging){swinging=swing;window.TransformerAce.playerSwing(unit,swing)}
  driveGatlings(inst,dt,swing);
  window.TransformerAce.tickOne(unit,dt);
  if(swing){const duration=1,at=Math.min(1,Math.max(0,ctx.swing))*duration;unit.melee={elapsed:at,duration,combo:{strikes:1},wi:5}; /* the swing pose reads the attack record; it exists only for this one sample */
   try{window.TransformerAce.sampleLance(unit,at)}finally{unit.melee=null}}
  placeLance(inst,swing);unit.g.updateMatrixWorld(true);
  return true}
 function sceneEnd(dt){if(!sceneDriven&&typeof player!=='undefined'&&player?.playerTransformer)scene(player,dt,{});sceneDriven=false}
 // The lance's beam as drawn now (hilt = where the beam begins, tip = its end), for a movie that crosses blades with it (ace-duel.js); null while the lance is not out.
 function lanceBlade(unit){const inst=unit?.transformerAce,lance=inst?.lance;if(!lance?.visible)return null;lance.updateWorldMatrix(true,false);const L=inst.lanceLen;
  return {hilt:lance.localToWorld(new THREE.Vector3(L,0,0)),tip:lance.localToWorld(new THREE.Vector3(L*1.55,0,0))}}
 function handPoint(unit){const h=unit?.transformerAce?.poseBones?.armR?.h;if(!h)return null;h.updateWorldMatrix(true,false);return h.getWorldPosition(new THREE.Vector3())}
 function toggle(){if(!player?.transformerAce)return false;return window.TransformerAce.startTransform(player)}
 function meleeBlade(unit,elapsed){
  const inst=unit.transformerAce,axe=inst?.weapons?.axe;
  if(!axe||!inst.lance||!window.TransformerAce.sampleLance(unit,elapsed))return null;
  inst.lance.position.copy(axe.position);
  const length=inst.lanceLen;
  return {hilt:inst.lance.localToWorld(new THREE.Vector3(length,0,0)),
   tip:inst.lance.localToWorld(new THREE.Vector3(length*1.55,0,0))};
 }
 const flightForm=u=>!!(u&&u.playerTransformer&&u.transformerAce&&u.transformerAce.form!=='ms');
 window.PlayerTransformer={FRAME,guardCapable:u=>!!(u&&u.playerTransformer&&u.transformerAce&&u.transformerAce.form==='ms'),tick,scene,sceneEnd,lanceBlade,handPoint,toggle,flightForm,ensure,lanceReady,owns:u=>!!u&&u===player&&(wanted()||!!u.playerTransformer),guardReady:u=>!!(u&&u.playerTransformer&&u.transformerAce&&u.transformerAce.form==='ms'&&u.transformerAce.lanceModel&&(u.parts?.right?.hp??1)>0&&(u.parts?.left?.hp??1)>0),prefetch:prefetchLance,waiting:()=>wanted()&&!player?.transformerAce,loadoutFor,muzzle,meleeBlade,hold,toHuman:()=>flightForm(player)&&window.TransformerAce.snapHuman(player),setDown:v=>{downHeld=!!v}};
})();
