// Stage world: desert build, stage world application, static batching, world collision and ray hits.
// Moved verbatim from index.html's inline script (refactor stage 3, 2026-11-30). Classic script loaded just
// before it, so these stay global functions and read the inline script's top-level state at call time.
function resolveWorldCollision(p,radius=2.8,previous=null){if(isSpace()){p.fromArray(RavenSpace.resolve(p.toArray(),(previous||p).toArray(),worldColliders,radius));return p}if(previous){p.fromArray(RavenFlight.slide(p.toArray(),previous.toArray(),worldColliders,radius,RavenSpace.resolve));return p}for(const c of worldColliders){if(p.y>=c.height-.05)continue;const x=THREE.MathUtils.clamp(p.x,c.minX,c.maxX),z=THREE.MathUtils.clamp(p.z,c.minZ,c.maxZ);let dx=p.x-x,dz=p.z-z,d2=dx*dx+dz*dz;if(d2>=radius*radius)continue;if(d2<1e-7){const edges=[{d:p.x-c.minX,axis:'x',sign:-1},{d:c.maxX-p.x,axis:'x',sign:1},{d:p.z-c.minZ,axis:'z',sign:-1},{d:c.maxZ-p.z,axis:'z',sign:1}].sort((a,b)=>a.d-b.d);const e=edges[0];if(e.axis==='x')p.x=e.sign<0?c.minX-radius-.02:c.maxX+radius+.02;else p.z=e.sign<0?c.minZ-radius-.02:c.maxZ+radius+.02;continue}const d=Math.sqrt(d2),push=(radius-d+.02)/d;p.x+=dx*push;p.z+=dz*push}return p}
function warshipRayHit(u,ray,length=Infinity){
 if(!u?.g.visible)return null;u.g.updateWorldMatrix(true,true);const meshes=[];
 u.g.traverseVisible(o=>{if(o.isMesh&&(Array.isArray(o.material)?o.material.some(m=>m.visible):o.material?.visible))meshes.push(o)});
 const cast=new THREE.Raycaster(ray.origin,ray.direction,0,length),hit=cast.intersectObjects(meshes,false)[0];
 return hit?{u,part:hit.object.userData.warshipPart||'hull',point:hit.point,distance:hit.distance}:null;
}
function segmentWorldHit(start,end,ignoreId=null){
 const delta=end.clone().sub(start),length=delta.length();if(length<1e-8)return null;
 const ray=new THREE.Ray(start,delta.multiplyScalar(1/length));let nearest=null;const terrain=worldColliders.terrain?.segment(start.toArray(),end.toArray());if(terrain)nearest={point:new V(...terrain.point),distance:new V(...terrain.point).distanceTo(start),collider:{terrain:true,kind:'ridge-terrain'}};
 const minX=Math.min(start.x,end.x),maxX=Math.max(start.x,end.x),minY=Math.min(start.y,end.y),maxY=Math.max(start.y,end.y),minZ=Math.min(start.z,end.z),maxZ=Math.max(start.z,end.z);
 for(const c of worldColliders){if(ignoreId&&c.id===ignoreId)continue;
  // Fine roof hulls must not create temporary intersection objects for distant shots.
  if(maxX<c.minX||minX>c.maxX||maxY<(c.minY??0)||minY>(c.maxY??c.height)||maxZ<c.minZ||minZ>c.maxZ)continue;
  if(c.kind==='warship'){const hit=warshipRayHit(c.unit||targets.find(u=>u.id===c.id),ray,length);if(hit&&(!nearest||hit.distance<nearest.distance))nearest={point:hit.point,distance:hit.distance,collider:c,part:hit.part};continue}
  const bounds=new THREE.Box3(new V(c.minX,c.minY??0,c.minZ),new V(c.maxX,c.maxY??c.height,c.maxZ));
  const point=bounds.containsPoint(start)?start.clone():ray.intersectBox(bounds,new V());
  if(!point)continue;const distance=point.distanceTo(start);
  if(distance<=length&&(!nearest||distance<nearest.distance))nearest={point,distance,collider:c};
 }return nearest;
}
function batchStaticWorld(){const groups=new Map();for(let m of [...cityWorld.children]){if(!m.isMesh||m.isInstancedMesh||alarmBeacons.includes(m)||m.material.map||m.material.transparent)continue;m.updateMatrix();let g=m.geometry.clone();if(g.index){let n=g.toNonIndexed();g.dispose();g=n}g.applyMatrix4(m.matrix);let bucket=groups.get(m.material.uuid);if(!bucket){bucket={material:m.material,p:[],n:[],meshes:[]};groups.set(m.material.uuid,bucket)}bucket.p.push(g.attributes.position.array.slice());bucket.n.push(g.attributes.normal.array.slice());bucket.meshes.push(m);g.dispose()}for(let bucket of groups.values()){if(bucket.meshes.length<2)continue;const join=a=>{let size=a.reduce((n,x)=>n+x.length,0),out=new Float32Array(size),off=0;for(let x of a){out.set(x,off);off+=x.length}return out};let geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(join(bucket.p),3));geo.setAttribute('normal',new THREE.BufferAttribute(join(bucket.n),3));const m=createGameMesh(geo,bucket.material);m.castShadow=true;m.receiveShadow=true;cityWorld.add(m);bucket.meshes.forEach(x=>cityWorld.remove(x))}}
function makeSandstoneLayer(o,scale,bottom,thickness,index){
 const outline=[[-.36,-.5],[.32,-.5],[.5,-.32],[.48,.25],[.30,.5],[-.32,.47],[-.5,.26],[-.48,-.3]],positions=[];
 const point=(p,y)=>[o.x+p[0]*o.w*scale,y,o.z+p[1]*o.d*scale],base=o.h*bottom,top=o.h*(bottom+thickness),center=[o.x,top,o.z];
 for(let i=0;i<outline.length;i++){const p=outline[i],q=outline[(i+1)%outline.length],a=point(p,base),b=point(q,base),c=point(q,top),d=point(p,top);positions.push(...a,...c,...b,...a,...d,...c,...center,...point(q,top),...point(p,top))}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.computeVertexNormals();
 {const pp=geo.attributes.position,cc=new Float32Array(pp.count*3); // strata + foot darkening (nopperi-8)
  for(let vi=0;vi<pp.count;vi++){const vy=pp.getY(vi),v=(.78+.22*Math.sin(vy*1.9+index*2.1))*(vy<1.2?.8:1);
   cc[vi*3]=v;cc[vi*3+1]=v*.95;cc[vi*3+2]=v*.88}
  geo.setAttribute('color',new THREE.BufferAttribute(cc,3))}
 const sm=mat(['#987956','#aa8a62','#b79a72'][index],.02,.95).clone();sm.vertexColors=true;
 const mesh=createGameMesh(geo,sm);mesh.castShadow=true;mesh.receiveShadow=true;mesh.name='Weathered sandstone terrace';mesh.userData.sandstoneLayer=true;return mesh;
}
let desertSandMapShared=null,desertPlaceholderMaterial=null;
let wallMats12=null;
function wallMaterials12(){
 if(wallMats12)return wallMats12;
 const make=(color,top)=>{
  const m=new THREE.MeshStandardMaterial({color,roughness:.94,metalness:.02});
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
     { vec3 wp=vWpos; vec3 wn=normalize(vWnorm);
       float wall=1.0-smoothstep(0.45,0.75,abs(wn.y));
       float along=abs(wn.x)>abs(wn.z)?wp.z:wp.x;
       float blotch=wNoise(wp.xz*0.09+wp.y*0.05)*0.6+wNoise(vec2(along*0.35,wp.y*0.5))*0.4;
       float grain=wNoise(vec2(along*3.1,wp.y*3.1));
       gBlotch=blotch;
       diffuseColor.rgb*=1.0+((blotch-0.5)*0.95+(grain-0.5)*0.26);
       float panelTone=wHash(vec2(floor(along/3.0),floor(wp.y/1.25)));
       diffuseColor.rgb*=0.92+panelTone*0.16;
       float seamV=smoothstep(0.045,0.0,min(fract(along/3.0),1.0-fract(along/3.0))*3.0);
       float seamH=smoothstep(0.04,0.0,min(fract(wp.y/1.25),1.0-fract(wp.y/1.25))*1.25);
       float seamT=max(smoothstep(0.05,0.0,min(fract(wp.x/3.0),1.0-fract(wp.x/3.0))*3.0),
                       smoothstep(0.05,0.0,min(fract(wp.z/3.0),1.0-fract(wp.z/3.0))*3.0));
       diffuseColor.rgb*=1.0-0.42*clamp(wall*max(seamV,seamH)+(1.0-wall)*seamT,0.0,1.0);
       vec2 tie=vec2(fract(along/1.5)-0.5,(fract(wp.y/1.25+0.5)-0.5)*0.83);
       float tieHole=smoothstep(0.055,0.02,length(tie*vec2(1.5,1.5)));
       diffuseColor.rgb*=1.0-tieHole*wall*0.45;
       float streak=wNoise(vec2(along*2.3,wp.y*0.07));
       float rain=smoothstep(0.62,0.92,streak)*wall*smoothstep(0.8,3.2,wp.y);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.24,0.19,0.13),rain*0.5);
       float rust=smoothstep(0.78,0.97,wNoise(vec2(along*3.7+9.0,wp.y*0.12)))*wall;
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.32,0.18,0.09),rust*0.4);
       float topShade=smoothstep(${top.toFixed(2)}-0.55,${top.toFixed(2)}-0.05,wp.y)*wall;
       diffuseColor.rgb*=1.0-topShade*0.30;
       float foot=smoothstep(1.7,0.0,wp.y);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.42,0.31,0.19),foot*(0.35+0.3*blotch));
       diffuseColor.rgb*=1.0-smoothstep(0.3,0.0,wp.y)*0.35;
     }`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+(gBlotch-0.5)*0.3,0.05,1.0);');
  };
  m.customProgramCacheKey=()=>'gw-wall12-'+top;
  return m};
 wallMats12={base4:make('#8d7d64',4),base5:make('#8d7d64',5),coping:make('#66583f',5.5),pilaster:make('#77694f',5)};
 return wallMats12;
}

function desertPlaceholderGround(){if(!desertPlaceholderMaterial&&desertSandMapShared){const t=desertSandMapShared.clone();t.needsUpdate=true;t.repeat.set(1600/30,1600/30);desertPlaceholderMaterial=mat('#b48d63',.02,.94);desertPlaceholderMaterial.map=t}return desertPlaceholderMaterial||ground.material}
function proceduralSandMap(){
 const N=256,cv=document.createElement('canvas');cv.width=cv.height=N;const cx=cv.getContext('2d'),img=cx.createImageData(N,N),d=img.data;
 let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 const lat=(per)=>{const a=[];for(let i=0;i<per*per;i++)a.push(rnd());return a};
 const L1=lat(4),L2=lat(16),sm=t=>t*t*(3-2*t);
 const vn=(L,per,x,y)=>{const fx=x*per,fy=y*per,x0=Math.floor(fx),y0=Math.floor(fy),tx=sm(fx-x0),ty=sm(fy-y0),g=(i,j)=>L[((j%per+per)%per)*per+((i%per+per)%per)],a=g(x0,y0)+(g(x0+1,y0)-g(x0,y0))*tx,b=g(x0,y0+1)+(g(x0+1,y0+1)-g(x0,y0+1))*tx;return a+(b-a)*ty};
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const u=x/N,v=y/N,big=vn(L1,4,u,v),mid=vn(L2,16,u,v),warp=(mid-.5)*.9;
  const ripple=Math.sin((3*u+v)*Math.PI*2*3+warp*9)*.5+.5;
  let c=.82+.13*(big-.5)*2+.08*(mid-.5)*2+.028*(ripple-.5)*2+(rnd()-.5)*.1;
  if(rnd()<.012)c-=.14;
  c=Math.max(.5,Math.min(1,c));const i=(y*N+x)*4;d[i]=c*255;d[i+1]=c*246;d[i+2]=c*232;d[i+3]=255}
 cx.putImageData(img,0,0);
 const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
function buildDesertWorld()
{
const g=new THREE.Group();
g.name='DESERT-OUTPOST';
const layout=StageLayout.get(1),terrain=new THREE.PlaneGeometry(1500,1500,96,96);
terrain.rotateX(-Math.PI/2);
const p=terrain.attributes.position;
for(
let i=0
;i<p.count;i++)
{
const x=p.getX(i),z=p.getZ(i),edge=Math.max(Math.abs(x)-155,Math.abs(z-60)-430),blend=THREE.MathUtils.smoothstep(edge,0,95);
p.setY(i,-.08+blend*(20+10*Math.sin(x*.022+z*.008)+7*Math.cos(z*.026-x*.006)))
}
terrain.computeVertexNormals();
const dunesMat=mat('#b48d63',.02,.94),sandMap=desertSandMapShared=proceduralSandMap();sandMap.repeat.set(1500/30,1500/30);dunesMat.map=sandMap;const dunes=createGameMesh(terrain,dunesMat);
dunes.name='Desert dune terrain';
dunes.castShadow=false;
dunes.receiveShadow=true;
g.add(dunes);
const skyGeo=new THREE.SphereGeometry(900,32,16),skyColors=[],skyP=skyGeo.attributes.position,blue=new THREE.Color('#7894a4'),haze=new THREE.Color('#e2bd94');
for(
let i=0
;i<skyP.count;i++)
{
const c=haze.clone().lerp(blue,THREE.MathUtils.clamp(skyP.getY(i)/700,0,1));
skyColors.push(c.r,c.g,c.b)
}
skyGeo.setAttribute('color',new THREE.Float32BufferAttribute(skyColors,3));
const sky=createGameMesh(skyGeo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,depthWrite:false,fog:false}));
sky.name='Desert sky';
sky.renderOrder=-100;
sky.castShadow=false;
g.add(sky);
const disc=createGameMesh(new THREE.SphereGeometry(19,16,8),new THREE.MeshBasicMaterial({color:'#ffe5b7',fog:false}));
disc.name='Desert sun disc';
disc.position.set(-365,190,-680);
g.add(disc);
const driftXforms=[],streakXforms=[];
{const apronMesh=box(g,0,.01,-174,211,.04,183,'#a08b70');apronMesh.name='Outpost apron';const am=sandMap.clone();am.needsUpdate=true;am.repeat.set(211/30,183/30);apronMesh.material.map=am;
 // Poured-slab joints, oil stains and tyre tracks on the apron; sand drifted over its edges.
 for(let x=-100;x<=100;x+=25)box(g,x,.045,-174,.35,.02,183,'#6e5f4b');
 for(let z=-260;z<=-90;z+=24)box(g,0,.045,z,211,.02,.35,'#6e5f4b');
 let sd=987654;const srnd=()=>{sd=(Math.imul(sd,1664525)+1013904223)>>>0;return sd/4294967296};
 const stainMat=new THREE.MeshStandardMaterial({color:0x3a3126,roughness:1,transparent:true,opacity:.5,depthWrite:false});
 for(let i=0;i<12;i++){const st=new THREE.Mesh(new THREE.CircleGeometry(2+srnd()*4.5,14),stainMat);
  st.rotation.x=-Math.PI/2;st.position.set((srnd()-.5)*190,.05,-174+(srnd()-.5)*160);st.scale.y=.55+srnd()*.5;st.receiveShadow=true;g.add(st)}
 for(let i=0;i<6;i++){const tx=(srnd()-.5)*170,tz=-174+(srnd()-.5)*150,a=(srnd()-.5)*.8;
  for(const off of[-1.6,1.6]){const tr=box(g,tx+Math.cos(a)*off,.04,tz-Math.sin(a)*off,.6,.02,16+srnd()*22,'#7d6a50');tr.rotation.y=a}}
 for(let i=0;i<26;i++){const edge=i%4,dx=edge<2?(srnd()-.5)*200:(edge===2?-104:104),dz=edge<2?(i%2?-264:-84):-174+(srnd()-.5)*170;
  driftXforms.push([dx,dz,8+srnd()*13,.55+srnd()*.7,5+srnd()*8,srnd()*3])}}
{ // nopperi-13: worn guide strips, paint mostly sanded over, not two cream ribbons
 const stripMat=new THREE.MeshStandardMaterial({color:'#c9b48c',roughness:.96,metalness:.02});
 if(typeof document!=='undefined'){const cv=document.createElement('canvas');cv.width=128;cv.height=512;const g2=cv.getContext('2d');
  let sd2=13579;const rr=()=>{sd2=(Math.imul(sd2,1664525)+1013904223)>>>0;return sd2/4294967296};
  g2.fillStyle='#d8c9a4';g2.fillRect(0,0,128,512);
  for(let i=0;i<260;i++){const v=150+rr()*60;g2.fillStyle=`rgba(${v|0},${v*.86|0},${v*.62|0},${.25+rr()*.5})`;
   g2.beginPath();g2.ellipse(rr()*128,rr()*512,6+rr()*30,10+rr()*46,0,0,7);g2.fill()}
  for(let i=0;i<40;i++){g2.fillStyle=`rgba(90,74,52,${.2+rr()*.35})`;g2.fillRect(rr()*128,rr()*512,2+rr()*8,6+rr()*30)}
  const eg=g2.createLinearGradient(0,0,128,0);eg.addColorStop(0,'rgba(166,140,98,.95)');eg.addColorStop(.22,'rgba(166,140,98,0)');
  eg.addColorStop(.78,'rgba(166,140,98,0)');eg.addColorStop(1,'rgba(166,140,98,.95)');g2.fillStyle=eg;g2.fillRect(0,0,128,512);
  const tex=new THREE.CanvasTexture(cv);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(1,9);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  stripMat.map=tex;stripMat.bumpMap=tex;stripMat.bumpScale=.4}
 for(const x of [-7,7])box(g,x,.025,20,1.4,.04,190,stripMat)}
for(
const o
of layout.obstacles)
{
if(o.kind==='rock')
{
rockLayers.forEach(([scale,y,h],i)=>g.add(makeSandstoneLayer(o,scale,y,h,i)))
}
else if(o.kind==='wreck')
{
// Burnt-out tank (stage-2 G): the existing tank model, scorched, tilted and sunk into the sand; a dark mound if the model is not ready.
const wreck=new THREE.Group();wreck.name='Tank wreck';wreck.position.set(o.x,0,o.z);wreck.rotation.set(.16,(o.x*.53+o.z*.29)%Math.PI,-.32);
const model=window.HeroModels?.create?.('tank',o.w);
if(model){model.traverse(m=>{if(!m.isMesh)return;m.material=(Array.isArray(m.material)?m.material:[m.material]).map(x=>{const c=x.clone();c.color?.multiplyScalar(.32);if(c.emissive)c.emissive.setHex(0);c.roughness=1;c.metalness=.2;return c});if(m.material.length===1)m.material=m.material[0];m.castShadow=m.receiveShadow=true});model.position.y=-o.h*.48;wreck.add(model)}
else{const mound=new THREE.Mesh(new THREE.IcosahedronGeometry(.5,1),new THREE.MeshStandardMaterial({color:0x2c2723,roughness:1,flatShading:true}));mound.scale.set(o.w,o.h*1.4,o.d);mound.castShadow=mound.receiveShadow=true;wreck.add(mound)}
const scorch=new THREE.Mesh(new THREE.CircleGeometry(o.w*.85,20),new THREE.MeshBasicMaterial({color:0x14100c,transparent:true,opacity:.4,depthWrite:false}));scorch.rotation.x=-Math.PI/2;scorch.position.set(o.x,.06,o.z);scorch.name='Wreck scorch';g.add(scorch);
const plateMaterial=new THREE.MeshStandardMaterial({color:0x3a3530,roughness:.9,metalness:.35});for(let i=0;i<4;i++){const a=i*1.7+o.x*.1,r=o.w*(.75+.18*i),plate=new THREE.Mesh(new THREE.BoxGeometry(3.2-.4*i,.22,2.2-.3*i),plateMaterial);plate.position.set(o.x+Math.cos(a)*r,.14,o.z+Math.sin(a)*r);plate.rotation.set(.12*(i%2?1:-1),a*2.3,.18*(i%2?-1:1));plate.castShadow=plate.receiveShadow=true;plate.name='Armor plate debris';g.add(plate)} // G #10: scattered armour plates, low enough to step over
g.add(wreck)
}
else if(o.kind==='outpost-hangar'||o.kind==='outpost-fuel')
{
// Forward outpost buildings (stage-2 G #12/#13): the existing hangar / fuel models scaled down, scenery only (not targets). The layout box is the collider.
const kind=o.kind==='outpost-hangar'?'hangar':'fuel',hw=GroundStructures.create(THREE,kind),b=new THREE.Group();b.name='Outpost '+kind;b.add(hw.root);
const box3=new THREE.Box3().setFromObject(hw.root),sz=box3.getSize(new THREE.Vector3()),k=Math.min(o.w/Math.max(sz.x,.1),o.d/Math.max(sz.z,.1));
b.scale.setScalar(k);b.position.set(o.x,0,o.z);b.rotation.y=o.x<0?Math.PI/2:-Math.PI/2;hw.root.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true});g.add(b)
}
else if(o.kind==='boulder')
{
// Irregular stand-in until desert-scenery.js swaps in the photogrammetry boulder (also the fallback if that fails).
const rock=new THREE.Mesh(new THREE.IcosahedronGeometry(.5,2),new THREE.MeshStandardMaterial({color:0x96795a,roughness:.97,vertexColors:true}));
const q=rock.geometry.attributes.position,cols=new Float32Array(q.count*3),cache=new Map();
for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),z=q.getZ(i),l=Math.hypot(x,y,z)||1,dx=x/l,dy=y/l,dz=z/l;
 const key=[dx,dy,dz].map(v=>Math.round(v*1e4)).join();
 if(!cache.has(key)){let w=0,amp=.5,f=2.4;for(let k2=0;k2<4;k2++){w+=amp*Math.sin(dx*f+o.x*.31+k2*1.7)*Math.sin(dy*f+o.z*.23+k2)*Math.sin(dz*f+k2*2.3);amp*=.55;f*=2.1}
  cache.set(key,1+.4*w-.12*Math.abs(Math.sin(dx*4.2+o.x)*Math.sin(dz*3.6)))}
 const k=cache.get(key);q.setXYZ(i,x*k,Math.max(-.14,y)*k*(y>0?.92:1),z*k);
 const v=.72+.34*Math.max(0,dy)+.1*Math.sin(dx*9+dz*7);cols[i*3]=v;cols[i*3+1]=v*.92;cols[i*3+2]=v*.8}
rock.geometry.setAttribute('color',new THREE.BufferAttribute(cols,3));rock.geometry.computeVertexNormals();
{const n=rock.geometry.attributes.normal,acc=new Map();
 for(let i=0;i<q.count;i++){const key=[q.getX(i),q.getY(i),q.getZ(i)].map(v=>Math.round(v*1e4)).join();
  const a=acc.get(key)||[0,0,0];a[0]+=n.getX(i);a[1]+=n.getY(i);a[2]+=n.getZ(i);acc.set(key,a)}
 for(let i=0;i<q.count;i++){const key=[q.getX(i),q.getY(i),q.getZ(i)].map(v=>Math.round(v*1e4)).join();
  const a=acc.get(key),l=Math.hypot(...a)||1;n.setXYZ(i,a[0]/l,a[1]/l,a[2]/l)}}
rock.scale.set(o.w,o.h*1.9,o.d);rock.position.set(o.x,o.h*.2,o.z);rock.rotation.y=(o.x*.37+o.z*.11)%Math.PI;rock.castShadow=rock.receiveShadow=true;rock.name='Boulder stand-in';rock.userData.boulder={x:o.x,z:o.z,w:o.w,h:o.h,d:o.d,rotation:rock.rotation.y};g.add(rock)
}
else
{
const wm12=wallMaterials12();
const base=box(g,o.x,o.h/2,o.z,o.w,o.h,o.d,o.h>4.5?wm12.base5:wm12.base4);
base.name='Outpost perimeter wall';
box(g,o.x,o.h+.22,o.z,o.w+.7,.45,o.d+.7,wm12.coping);
{let wd=Math.round(o.x*131+o.z*57);const wrnd=()=>{wd=(Math.imul(wd,1664525)+1013904223)>>>0;return wd/4294967296};
 const horiz=o.w>o.d,len=Math.max(o.w,o.d);
 for(let i=0;i<Math.floor(len/6);i++){const at=(wrnd()-.5)*(len-4),side=wrnd()>.5?1:-1;
  // rain / dust streaks down both faces
  streakXforms.push([o.x+(horiz?at:side*(o.w/2+.06)),o.h*.55,o.z+(horiz?side*(o.d/2+.06):at),horiz?.45+wrnd()*.8:.12,o.h*.8,horiz?.12:.45+wrnd()*.8]);
  // sand drifted against the foot, burying the contact line
  const off=(horiz?o.d:o.w)/2+1.0+wrnd()*1.6;
  driftXforms.push([o.x+(horiz?at:side*off),o.z+(horiz?side*off:at),horiz?7+wrnd()*10:3.5+wrnd()*3,.8+wrnd()*1.1,horiz?3.5+wrnd()*3:7+wrnd()*10,wrnd()*3])}
 // angled outrigger posts on the outer face
 for(let i=0;i<Math.floor(len/30);i++){const at=(i+.5)*30-len/2,side=o.z>-100?1:-1;
  const post=box(g,o.x+(horiz?at:side*(o.w/2+1.4)),o.h*.42,o.z+(horiz?side*(o.d/2+1.4):at),.45,o.h*1.05,.45,wm12.pilaster);
  post.rotation[horiz?'x':'z']=side*.5}}
const length=Math.max(o.w,o.d),count=Math.floor(length/15);
for(
let i=0
;i<count;i++)
{
const at=(i-(count-1)/2)*15;
box(g,o.x+(o.w>o.d?at:0),o.h/2,o.z+(o.d>o.w?at:0),o.w>o.d?2.2:o.w+.5,o.h,o.d>o.w?2.2:o.d+.5,wm12.pilaster)
}
}
}
{ // Instanced sand drifts (sand-textured, flattened, irregular) and wall streaks: 2 draw calls total.
 const driftMat=mat('#b99068',.02,.97);driftMat.map=sandMap;
 const drifts=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.5,2),driftMat,driftXforms.length);
 const dummy=new THREE.Object3D();
 driftXforms.forEach(([x,z,w,h,d,ry],i)=>{dummy.position.set(x,-h*.32,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,ry,0);dummy.updateMatrix();drifts.setMatrixAt(i,dummy.matrix)});
 drifts.receiveShadow=true;drifts.name='Sand drifts';g.add(drifts);
 const streaks=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat('#6e5a40',.02,.97),streakXforms.length);
 streakXforms.forEach(([x,y,z,w,h,d],i)=>{dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,0,0);dummy.updateMatrix();streaks.setMatrixAt(i,dummy.matrix)});
 streaks.name='Wall streaks';g.add(streaks)}
for(
const [x,z]
of layout.beacons)
{
box(g,x,5.5,z,.7,11,.7,'#6c6556');
box(g,x,11,z,2.5,.5,2.5,'#595c54')
}
// Distant mesa silhouettes stay outside the playable bounds, preserving a flat navigable approach.
for(
let i=0
;i<14;i++)
{
const x=(i%2?1:-1)*(230+(i%4)*38),z=120-Math.floor(i/2)*85,h=18+(i%3)*12;
const mg=new THREE.CylinderGeometry(17+(i%3)*4,28+(i%3)*4,h,26,6),mp=mg.attributes.position,mc=new Float32Array(mp.count*3);
for(let vi=0;vi<mp.count;vi++){const vx=mp.getX(vi),vz=mp.getZ(vi),vy=mp.getY(vi),ang=Math.atan2(vz,vx),rr=Math.hypot(vx,vz);
 if(rr>.1){const k=1+.12*Math.sin(ang*3+i*2.1+vy*.14)+.08*Math.sin(ang*7-i*1.3-vy*.3)+.04*Math.sin(ang*13+i);mp.setX(vi,vx*k);mp.setZ(vi,vz*k)} // nopperi-9: no clean trapezoid
 if(vy>h*.49)mp.setY(vi,vy-1.6*(.5+.5*Math.sin(ang*5+i*3.7)))}mg.computeVertexNormals();
for(let vi=0;vi<mp.count;vi++){const vy=mp.getY(vi)/h+.5,vx=mp.getX(vi),vz=mp.getZ(vi),
 band=.8+.2*Math.sin(vy*22+i*2.7+Math.sin(Math.atan2(vz,vx)*3+i)*1.4), // sedimentary strata (nopperi-8)
 foot=.72+.28*Math.min(1,vy*3),top=vy>.93?1.08:1,v=band*foot*top;
 mc[vi*3]=v;mc[vi*3+1]=v*.96;mc[vi*3+2]=v*.9}
mg.setAttribute('color',new THREE.BufferAttribute(mc,3));
const mm=mat(i%2?'#a58b6a':'#937c61',.02,.95).clone();mm.vertexColors=true;
const m=createGameMesh(mg,mm);
m.position.set(x,h/2,z);
m.userData.distantMesa=true;
m.receiveShadow=true;
g.add(m)
}
scene.add(g);
return g;
}
function applyStageWorld(){
 /* 2026-12-22 (Beck #689 same pattern): effect images whose retries ran out are asked again when a stage is entered. Absent methods are skipped. */
 window.Fx?.retryArt?.();window.Blasts?.retryArt?.();window.SlashArt?.retry?.();
 const desert=mapLayout.map==='desert-outpost';stageScene?.dispose();stageScene=null;stageBackdrop?.dispose();stageBackdrop=null;RidgeTerrain?.deactivate(scene);if(!desertWorld)desertWorld=buildDesertWorld();cityWorld.visible=false;desertWorld.visible=desert;
 worldColliders.length=0;worldColliders.terrain=null;if(mapLayout.terrain){RidgeTerrain.activate(THREE,scene);worldColliders.terrain=mapLayout.terrain}const obstacles=desert?mapLayout.obstacles.flatMap(o=>(o.kind==='rock'?rockLayers:[[1,0,1]]).map(([scale,y,h])=>({minX:o.x-o.w*scale/2,maxX:o.x+o.w*scale/2,minZ:o.z-o.d*scale/2,maxZ:o.z+o.d*scale/2,height:o.h*(y+h),kind:o.kind}))):cityColliders.map(c=>({...c}));if(desert)worldColliders.push(...obstacles);else if(window.StageScenery){stageScene=StageScenery.create(THREE,mapLayout);scene.add(stageScene.root);worldColliders.push(...stageScene.colliders)}
 ground.material=desert?(desertGroundMaterial||desertPlaceholderGround()):(stageGroundMaterial||(stageGroundMaterial=mat('#8f7a5c')));scene.background.set(desert?'#d7b690':'#9e8876');scene.fog.color.copy(scene.background);scene.fog.near=desert?180:100;scene.fog.far=desert?900:800;sun.position.copy(desert?desertSunOffset:urbanSunOffset);sun.intensity=desert?2.7:3.1;sun.color.set(desert?'#ffe2b5':'#ffd19b');ambientLight.color.set(desert?'#d8e6ee':'#c6d3de');ambientLight.groundColor.set(desert?'#a78966':'#73604d');renderer.shadowMap.needsUpdate=true;
 renderer.shadowMap.enabled=!isSpace();sun.castShadow=!isSpace();if(coarseDeviceGlobal)renderer.setPixelRatio(Math.min(devicePixelRatio,1));spaceQualityElapsed=spaceQualityCost=spaceQualityFrames=0;
 ambientLight.intensity=isSpace()?1.3:1.15;ground.visible=!isSpace()&&!mapLayout.terrainSource;if(mapLayout.visual){const v=mapLayout.visual;scene.background.set(v.sky);scene.fog.color.set(v.sky);scene.fog.near=v.fogNear;scene.fog.far=v.fogFar;camera.far=v.far||1700;camera.updateProjectionMatrix();sun.color.set(v.sun);sun.intensity=v.sunIntensity;if(!desert){if(!stageGroundMaterial)stageGroundMaterial=mat(v.ground);stageGroundMaterial.color.set(v.ground);ground.material=stageGroundMaterial}}
 // Ground stages 2-5: generated sky dome, horizon silhouettes and textured ground replace the flat clear colour and slab (docs/design/2026-10-26-backdrop.md).
 if(!desert&&!isSpace()&&window.StageBackdrop){try{stageBackdrop=StageBackdrop.create(THREE,mapLayout,{coarse:coarseDeviceGlobal,sunDir:urbanSunOffset});if(stageBackdrop){scene.add(stageBackdrop.root);stageBackdrop.ground.visible=true;stageBackdrop.ground.position.y=mapLayout.terrainSource?-2:0;ground.visible=false}}catch(error){console.warn('Stage backdrop unavailable; keeping the flat ground',error);stageBackdrop=null}}
 supplyBases.forEach((b,i)=>{const p=mapLayout.supplies[i];b.g.visible=!!p;if(p)b.g.position.set(p.x,p.y??(mapLayout.terrain?.height(p.x,p.z)??0),p.z)});alarmBeacons.forEach((b,i)=>{const p=mapLayout.beacons[i];b.visible=!!p&&!isSpace();if(p)b.position.set(p[0],(mapLayout.terrain?.height(p[0],p[1])??0)+12,p[1])});
 window.SpaceRuntime?.controls();window.OrbitalRuntime?.supplies();if(isSpace())window.OrbitalRuntime?.backdrop();else window.OrbitalRuntime?.evacuation();document.querySelector('.mission>b').textContent=mapLayout.objective;document.querySelector('.mission>span').textContent='OP. '+String(campaignRun?(window.Campaign?.missions?.find(m=>m.id===campaignRun.missionId)?.order||campaignStage):(window.Campaign?.missions?.find(m=>m.stage===demoStage)?.order||demoStage)).padStart(2,'0')+' // '+(isSpace()?'ORBITAL OPERATION':desert?'DESERT ASSAULT':'GROUND OPERATION');document.querySelector('.topright .muted').textContent=mapLayout.label;
}
/* 2026-12-22 旧表示撤去⑥⑦: a failed desert texture or GLB no longer leaves stage 1 on the old rocks, ground and sky for good. The failure is
 not cached: prepare() is asked again by the sortie (which waits for it) and retried in the background, so the same tab recovers. */
let desertPreparing=null,desertRetryTimer=null,desertRetries=0;
function prepareDesertScenery(){if(desertSceneryState.status==='ready')return Promise.resolve(true);if(desertPreparing)return desertPreparing;clearTimeout(desertRetryTimer);desertRetryTimer=null;desertSceneryState={status:'loading'};
 desertPreparing=(async()=>{try{const {enhanceDesertWorld}=await import('./desert-scenery.js?v=required-1');const result=await enhanceDesertWorld({THREE,world:desertWorld,ground,renderer,coarse:coarseDeviceGlobal});desertGroundMaterial=result.groundMaterial;desertSceneryState=result.state;desertRetries=0;if(mapLayout.map==='desert-outpost')ground.material=desertGroundMaterial;return true}
 catch(error){desertSceneryState={status:'failed',error:String(error?.message||error)};console.warn('Desert scenery not loaded yet; it will be fetched again',error);const wait=[3,9,20,30][desertRetries++];if(wait)desertRetryTimer=setTimeout(()=>{desertRetryTimer=null;prepareDesertScenery()},wait*1000);return false}
 finally{desertPreparing=null}})();return desertPreparing}
window.DesertScenery={prepare:prepareDesertScenery,ready:()=>desertSceneryState.status==='ready',state:()=>desertSceneryState};
