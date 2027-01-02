/* Grimoire (the rebuilt transformer) paint table: one place for the game (player-transformer.js) and the garage preview (model-preview.html).
   Colours as the Raven's pale sage armour and near-black frame (2026-12-01 user); keys are the model's part names without "part_". */
window.GrimoirePaint=(function(){
 /* 2026-12-04 user: "the colouring is far too unnatural; take the L-Gaim Mk-II scheme, mix navy in and arrange it cool". Reference (text only; the page images could not be fetched): the Mk-II is a light-grey body
    with red-orange and dark-blue accents (MechaCatalogue HG L-Gaim Mk-II build log). Arrangement: cool white-grey armour, a red-orange chest block, navy hips / backpack / forearms / feet, a deep navy-black
    frame for the waist and neck. One flat colour per part; the texture only shades it. */
 const LIGHT=0xdfe3ea,NAVY=0x28447f,DEEP=0x172036,RED=0xcf4a22,DARK=DEEP,MID=0x4a4f52,GREY=0x4a5160;
 /* The white player machine's body finish, used by both the game shader and the garage preview (2026-12-11 audit: keep appearance routes on one value). */
 const PLAYER_FINISH=Object.freeze({roughness:.95,metalness:0,envMapIntensity:.25});
 /* Binder tips (2026-12-11 user: 「白グリモアもバインダーの先端はオレンジと同じ黒いほうがいいだろう（もしくはネイビー）」). The orange enemy takes the lowest 36 % of each binder to near-black
    (repaintOriginal below); the white machine's colours come from its texture, which has no dark tip, so the same band is laid over the texture afterwards: spec.tip = {f: share of the
    part's height counted from its lower end, c: the dark colour}. Read by the game's squad paint (player-transformer.js) and by the garage preview (previewMaterial). */
 const TIP={f:.36,c:0x35383f}; /* the orange machine's tip: linear (.035,.04,.05) = sRGB 0x35383f. A deep navy (DEEP) and the table's navy were tried beside it (docs/design/benchmark/img/2026-12-11-tip-colours.jpg); the user asked for black like the orange, or navy */
 const TIP_GLSL='vec3 gpTip(vec3 tex,vec3 col,vec3 tipC,float tipF,float h){float l=dot(tex,vec3(.3,.59,.11));return mix(tipC*(.55+.9*l),col,smoothstep(tipF-.03,tipF+.03,h));}';
 const PART={Backpack:{p:NAVY,s:DEEP},BinderL:{p:LIGHT,s:NAVY,tip:TIP},BinderR:{p:LIGHT,s:NAVY,tip:TIP},Hips:{p:NAVY,s:LIGHT},Spine:{p:DEEP},Spine02:{p:RED,s:DEEP},neck:{p:DEEP},
  LeftShoulder:{p:LIGHT,s:NAVY},RightShoulder:{p:LIGHT,s:NAVY},Spine01:{p:NAVY,s:DEEP},Head:{p:LIGHT,s:NAVY},
  LeftArm:{p:LIGHT,s:NAVY},RightArm:{p:LIGHT,s:NAVY},LeftForeArm:{p:NAVY,s:LIGHT},RightForeArm:{p:NAVY,s:LIGHT},
  LeftUpLeg:{p:LIGHT,s:NAVY},RightUpLeg:{p:LIGHT,s:NAVY},LeftLeg:{p:LIGHT,s:NAVY,low:{f:.25,c:NAVY}},RightLeg:{p:LIGHT,s:NAVY,low:{f:.25,c:NAVY}},
  LeftFoot:{p:NAVY,s:LIGHT},RightFoot:{p:NAVY,s:LIGHT},LeftToeBase:{p:DEEP},RightToeBase:{p:DEEP},LeftHand:{p:GREY},RightHand:{p:GREY}};

 /* Plate-by-plate repaint (2026-12-04 user: "redo the paint from the fine parts"): a Meshy retexture of the model with new UVs; scripts/grimoire_uv_transfer.py carried those
    UVs back onto each skinned part, one per triangle corner. prepare() swaps them in (the part goes non-indexed) before the leg flip; the GLB carries the new texture. */
 /* The retexture's dark plates read black: turn only them to navy (2026-12-04 user: the Mk-II's white with navy). GLSL, shared by the game shader and the garage preview. */
 const NAVY_GLSL='vec3 gpNavy(vec3 c){float l=dot(c,vec3(.3,.59,.11));return mix(c,vec3(.085,.14,.32)*(.65+2.*l),(1.0-smoothstep(.12,.30,l))*.85);}';
 /* spec / box (the part's PART entry and its geometry's bounding box) are optional: with them the binder tips get the dark band (the garage shows the white machine) */
 function applyPlayerFinish(m){const f=PLAYER_FINISH;m.roughness=f.roughness;m.metalness=f.metalness;m.envMapIntensity=f.envMapIntensity;m.roughnessMap=null;m.metalnessMap=null;m.needsUpdate=true;return m}
 function previewMaterial(m,spec,box,THREE=window.THREE){const c=applyPlayerFinish(m.clone());c.customProgramCacheKey=()=>'gp-preview-3';
  const tip=spec&&spec.tip,span=box?box.max.y-box.min.y:0;
  c.onBeforeCompile=sh=>{sh.uniforms.uTipC={value:new THREE.Color(tip?tip.c:0)};sh.uniforms.uTipF={value:tip&&span>1e-6?tip.f:-1};sh.uniforms.uTipMin={value:box?box.min.y:0};sh.uniforms.uTipInv={value:span>1e-6?1/span:1};
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vGpTipY;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGpTipY=position.y;');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+NAVY_GLSL+'\n'+TIP_GLSL+'\nvarying float vGpTipY;uniform vec3 uTipC;uniform float uTipF,uTipMin,uTipInv;')
    .replace('#include <map_fragment>','#include <map_fragment>\n{vec3 t0=diffuseColor.rgb;diffuseColor.rgb=gpTip(t0,gpNavy(t0),uTipC,uTipF,(vGpTipY-uTipMin)*uTipInv);}')};return c}
 /* Original enemy paint (2026-12-08 user: the Caspian boss must wear the colour it had before the capture
    repaint — the orange of the entrance movie and the original GLB). The v2 model's own texture is the white
    repaint source, so enemy instances get the same plate shader treatment as the player's repaint, with the
    original colours: light plates become orange armour, dark plates stay a near-black frame, saturated red
    details pass through. Player instances are untouched here; player-transformer.js repaints them after attach. */
 const ORANGE=0xd96a1e,FRAME=0x23262b;
 /* Colour by part, as in the arrival movie (2026-12-10): armour parts orange with a burnt-orange shade, the chest/waist/back frame and the hands/toes dark grey, the red accent kept.
   The first version made every part orange with BLACK for the dark texture pixels, which showed up as black blotches all over the armour. */
 const BURNT=0x9b4512,FRAME_LIGHT=0x353a41,FRAME_DEEP=0x181a1e,FRAME_PARTS=['Backpack','Hips','Spine','Spine01','neck','LeftFoot','RightFoot','LeftToeBase','RightToeBase','LeftHand','RightHand'];
 const ORIGINAL_PART={};for(const k of Object.keys(PART))ORIGINAL_PART[k]=FRAME_PARTS.includes(k)?{p:FRAME_LIGHT,s:FRAME_DEEP,soft:.35}:k==='Spine02'?{p:RED,s:FRAME_DEEP,soft:.35}:{p:ORANGE,s:BURNT,soft:.5};
 /* The nose shield stowed on the back, one table for both machines (2026-12-11 user: the shield's colour did not match the body and it looked too wide; photo of a kit whose back shield
    wears the body's colours: pale upper part, navy lower part). upper / lower: the armour colour and the machine's dark colour (both from the tables above); rough / metal / env: the body's
    own finish. The player's squad paint is matte (.95 / 0, env .25, player-transformer.js paintMaterial); the enemy's glTF body is glossy plastic (its metallic-roughness texture averages
    .335 / .007). Read by transformer-ace-runtime.js buildFlightShield; tools/check/grimoire_paint_match.py measures all of it. */
 const SHIELD={player:{upper:LIGHT,lower:NAVY,groove:0x8a93a6,rough:.95,metal:0,env:.25},enemy:{upper:ORANGE,lower:FRAME_LIGHT,groove:BURNT,rough:.35,metal:0}};
 function repaintOriginal(root,THREE=window.THREE){root.traverse(o=>{if(!o.isMesh||o.userData?.muzzle)return;const key=(o.name||'').replace(/^part_/,'');const part=ORIGINAL_PART[key]||{p:ORANGE,s:FRAME};
  for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m||m.userData.aceOriginal)continue;m.userData.aceOriginal=true;
  m.onBeforeCompile=sh=>{sh.uniforms.uPartColor={value:new THREE.Color(part.p)};sh.uniforms.uSecondColor={value:new THREE.Color(part.s)};sh.uniforms.uSoft={value:part.soft??.5};if(o.name.endsWith('BinderL')||o.name.endsWith('BinderR')){o.geometry.computeBoundingBox();const bb=o.geometry.boundingBox;sh.uniforms.uTipY={value:bb.min.y+(bb.max.y-bb.min.y)*TIP.f}}else sh.uniforms.uTipY={value:-1e9};sh.uniforms.uTipC={value:new THREE.Color(TIP.c)};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vGpUv;varying float vGpY;').replace('#include <uv_vertex>','#include <uv_vertex>\nvGpUv=uv;vGpY=position.y;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vGpUv;varying float vGpY;uniform float uTipY;uniform vec3 uTipC;uniform vec3 uPartColor;uniform vec3 uSecondColor;uniform float uSoft;')
     .replace('#include <map_fragment>',`#include <map_fragment>
     {vec4 tex=texture2D(map,vGpUv);float lum=dot(tex.rgb,vec3(.299,.587,.114));
       float darkMask=1.0-smoothstep(.30,.52,lum);float redMask=smoothstep(.16,.30,tex.r-tex.g)*smoothstep(.10,.22,tex.r-tex.b);
       vec3 painted=mix(uPartColor*(.55+.75*lum),uSecondColor,darkMask*uSoft);
       diffuseColor.rgb=mix(painted,tex.rgb,redMask*.85);diffuseColor.rgb=mix(uTipC,diffuseColor.rgb,smoothstep(uTipY-.35,uTipY+.35,vGpY));}`)};
   m.customProgramCacheKey=()=>'ace-original-6';m.needsUpdate=true}})}
 /* 2026-12-22 旧表示撤去⑫ (Beck 06:45): both JSON files go through the stall guard, a failure is not kept (the next call fetches again), and calls
    made while one fetch is running share it. transformer-ace-runtime.js does not mark the ace ready unless both applied. */
 function sharedJson(url){let data=null,running=null;const get=()=>{if(data)return Promise.resolve(data);if(running)return running;
  running=import('./asset-stall-load.mjs?v=1').then(({stallFetch})=>stallFetch(url)).then(buf=>{const d=JSON.parse(new TextDecoder().decode(buf));if(!d||typeof d!=='object'||!Object.keys(d).length)throw new Error('empty '+url);return data=d})
   .catch(e=>{console.warn('Grimoire paint data not loaded yet; it will be fetched again: '+url,e);return null}).finally(()=>{running=null});return running};get.ready=()=>!!data;get.drop=()=>{data=null};return get}
 const UV_URL='./assets/models/transformer-ace-paint-uv.json',uvJson=sharedJson(UV_URL);
 /* 2026-12-22 ベックの残件: data that does not fit the model (other part names, short arrays) is not "ready". Everything is checked before any mesh is
    touched; unfit data is dropped so the next call fetches it again. */
 async function prepare(scene,THREE=window.THREE){const data=await uvJson();if(!data)return false;const jobs=[];let meshes=0,unfit=0;
  scene.traverse(o=>{if(!o.isMesh)return;meshes++;if(o.geometry.userData.paintUV||o.geometry.userData.v2)return;try{const by=b64(data[o.name],Uint8Array),g=o.geometry,n=g.index?g.index.count:g.attributes.position.count;if(by.length!==n*4)throw 0;jobs.push([o,by])}catch(e){unfit++}});
  if(!meshes||unfit){console.warn('Grimoire UV data does not fit the model: '+UV_URL);uvJson.drop();return false}
  for(const [o,by] of jobs){const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry;g.setAttribute("uv",new THREE.BufferAttribute(new Uint16Array(by.buffer),2,true));g.userData.paintUV=true;o.geometry=g}return true}
 /* Part rebuild (2026-12-04 user: the cut edges were jagged shards): the part meshes are replaced by the clean Meshy model cut with exact planar cuts (scripts/grimoire_carve + grimoire_pack_parts.py),
    each rigidly bound to the bone of the same name. The skeleton, bind pose and animation code are untouched. */
 const V2_URL='./assets/models/transformer-ace-v2-parts.json',v2Json=sharedJson(V2_URL);
 const b64=(s,T)=>{const r=atob(s),by=new Uint8Array(r.length);for(let i=0;i<r.length;i++)by[i]=r.charCodeAt(i);return new T(by.buffer)};
 async function prepareV2(scene,THREE=window.THREE){const data=await v2Json();if(!data)return false;const jobs=[];let parts=0,unfit=0;
  scene.traverse(o=>{if(!o.isSkinnedMesh||!o.name.startsWith('part_'))return;parts++;if(o.geometry.userData.v2)return;try{const d=data[o.name],pos=b64(d.v,Float32Array),nor=b64(d.n,Int8Array),uv=b64(d.uv,Uint16Array),ix=b64(d.i,Uint16Array),n=pos.length/3;
    if(!n||!Number.isInteger(n)||nor.length!==n*3||uv.length!==n*2||!ix.length||ix.length%3||ix.some(v=>v>=n))throw 0;jobs.push([o,pos,nor,uv,ix,n])}catch(e){unfit++}});
  if(!parts||unfit){console.warn('Grimoire part data does not fit the model: '+V2_URL);v2Json.drop();return false}
  for(const [o,pos,nor,uv,ix,n] of jobs){const old=o.geometry,si=old.attributes.skinIndex,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
   g.setAttribute('normal',new THREE.BufferAttribute(nor,3,true));g.setAttribute('uv',new THREE.BufferAttribute(uv,2,true));
   const idx=new Uint16Array(n*4),w=new Float32Array(n*4),bi=si.getX(0);for(let i=0;i<n;i++){idx[4*i]=bi;w[4*i]=1}
   g.setAttribute('skinIndex',new THREE.BufferAttribute(idx,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(w,4));g.setIndex(new THREE.BufferAttribute(ix,1));
   g.userData.v2=true;g.computeBoundingBox();g.computeBoundingSphere();old.dispose();o.geometry=g}return true}
 /* Front-to-back mirror of the two leg shells in bind space (they came in reversed); once per loaded template, weights untouched. Moved from transformer-ace-runtime.js. */
 function flipLegShells(scene,THREE){scene.updateMatrixWorld(true);if(scene.getObjectByName('part_Head')?.geometry.userData.v2)return; /* rebuilt parts face the right way */
  for(const side of ['Left','Right']){const meshes=['UpLeg','Leg'].map(n=>scene.getObjectByName('part_'+side+n)).filter(m=>m?.isSkinnedMesh);if(!meshes.length)continue;
   for(const mesh of meshes){const g=mesh.geometry;if(g.userData.legFlipped)continue;g.computeBoundingBox();const z=(g.boundingBox.min.z+g.boundingBox.max.z)/2;
    g.applyMatrix4(new THREE.Matrix4().makeTranslation(0,0,z).multiply(new THREE.Matrix4().makeScale(1,1,-1)).multiply(new THREE.Matrix4().makeTranslation(0,0,-z)));
    const idx=g.index;if(idx){for(let i=0;i<idx.count;i+=3){const t=idx.getX(i+1);idx.setX(i+1,idx.getX(i+2));idx.setX(i+2,t)}idx.needsUpdate=true} /* a mirror turns the faces inside out; restore the winding */
    else for(const a of Object.values(g.attributes)){const n=a.itemSize,arr=a.array;for(let i=0;i<a.count;i+=3)for(let c=0;c<n;c++){const x=arr[(i+1)*n+c];arr[(i+1)*n+c]=arr[(i+2)*n+c];arr[(i+2)*n+c]=x}a.needsUpdate=true} /* non-indexed (repainted UVs): swap the 2nd and 3rd corner of every attribute */
    g.userData.legFlipped=true;g.computeBoundingBox();g.computeBoundingSphere()}}}
 /* Neck collar (2026-12-03 user: 「可変機の首のギザギザは一体なんでしょう」). The head's lower edge and the neck/chest top are cut edges of the split shell and show as
    thin spikes; there is no gorget. A short dark frustum on the neck bone (bind-space up, so it turns with the neck) covers the cut. Once per template; size in model units
    (the game form is the model at 0.7). */
 function addCollar(scene,THREE){scene.updateMatrixWorld(true);if(scene.getObjectByName('part_Head')?.geometry.userData.v2)return; /* the rebuilt neck has no cut edge */const neck=scene.getObjectByName('neck');if(!neck||neck.userData.collar)return;
  const ws=(neck.getWorldScale(new THREE.Vector3()).x||1)/(scene.parent?scene.parent.getWorldScale(new THREE.Vector3()).x||1:1), /* the garage preview scales the model's parent to 8 m: size the collar in the model's own units (2026-12-04, it covered the head there) */wq=neck.getWorldQuaternion(new THREE.Quaternion()).invert();
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(1.5,1.95,1.5,28,1,true),new THREE.MeshStandardMaterial({color:0x2c323a,roughness:.55,metalness:.55,side:THREE.DoubleSide}));
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.95,.12,8,28),new THREE.MeshStandardMaterial({color:0x14171b,roughness:.5,metalness:.6}));ring.rotation.x=Math.PI/2;ring.position.y=-.75;mesh.add(ring);
  mesh.name='neck_collar';mesh.frustumCulled=false;mesh.quaternion.copy(wq);mesh.position.copy(new THREE.Vector3(0,.35,0).applyQuaternion(wq)).divideScalar(ws);mesh.scale.setScalar(1/ws);
  neck.add(mesh);neck.userData.collar=true;flattenHeadTeeth(scene)}
 /* The white teeth are the zig-zag lower edge of the head shell: lift only its lowest 9% to one straight line (bind space of the part; once per geometry) so the rim is straight where it meets the collar. */
 function flattenHeadTeeth(scene){const m=scene.getObjectByName('part_Head');if(!m?.isSkinnedMesh||m.geometry.userData.teeth)return;const g=m.geometry,P=g.attributes.position;g.computeBoundingBox();
  const lo=g.boundingBox.min.y,line=lo+.09*(g.boundingBox.max.y-lo);for(let i=0;i<P.count;i++)if(P.getY(i)<line)P.setY(i,line);
  P.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();g.userData.teeth=true}
 return {TEXTURE:true,NAVY_GLSL,TIP_GLSL,TIP,SHIELD,PLAYER_FINISH,applyPlayerFinish,previewMaterial,prepare,prepareV2,dataReady:()=>uvJson.ready()&&v2Json.ready(),repaintOriginal,LIGHT,NAVY,DEEP,RED,DARK,MID,GREY,PART,flipLegShells,addCollar}})();
