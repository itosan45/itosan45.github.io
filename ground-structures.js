/* Original industrial facilities. Repeated beams/panels are instanced.
   Nopperi-7: every facility material gets a world-space weathering shader
   (blotches, rain/rust streaks, panel seams, foot grime) so the plain
   command/hangar/fuel/silo/capacitor shells stop reading as flat colour.
   World coordinates keep the scale even across boxes, cylinders and the
   extruded hangar arch, whose UVs differ wildly. No textures, no new draws. */
(function(){'use strict';
 function weatherize(m,strength){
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
       diffuseColor.rgb*=1.0+W*((blotch-0.5)*0.95+(grain-0.5)*0.28);
       // rain / rust streaks running down walls
       float streak=wNoise(vec2((wp.x+wp.z)*1.35,wp.y*0.10));
       float rust=smoothstep(0.62,0.92,streak)*wall*smoothstep(0.3,0.7,blotch);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.28,0.15,0.07),rust*0.55*W);
       float soot=smoothstep(0.6,0.92,wNoise(vec2((wp.x-wp.z)*0.8+7.0,wp.y*0.07)))*wall;
       diffuseColor.rgb*=1.0-soot*0.42*W;
       // panel seams: horizontal courses + vertical joints on walls, slab joints on flat tops
       float seamY=smoothstep(0.06,0.0,abs(fract(wp.y/1.8)-0.5)-0.43);
       float seamV=smoothstep(0.05,0.0,abs(fract((wp.x+wp.z)/2.6)-0.5)-0.44);
       float seamT=smoothstep(0.05,0.0,abs(fract(wp.x/4.2)-0.5)-0.45)+smoothstep(0.05,0.0,abs(fract(wp.z/4.2)-0.5)-0.45);
       diffuseColor.rgb*=1.0-W*0.4*clamp(wall*max(seamY,seamV)+(1.0-wall)*clamp(seamT,0.0,1.0),0.0,1.0);
       // grime and damp at the foot of every structure
       float foot=smoothstep(2.9,0.0,wp.y);
       diffuseColor.rgb*=1.0-foot*(0.38+0.3*blotch)*W;
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.3,0.23,0.14),foot*0.45*W);
       diffuseColor.rgb*=1.0-smoothstep(0.35,0.0,wp.y)*0.3*W;
     }`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+(gBlotch-0.5)*0.35,0.05,1.0);');
  };
  m.customProgramCacheKey=()=>'gs-weather-'+strength;
  return m;
 }
 function create(T,type){const root=new T.Group();root.name='INDUSTRIAL / '+type;const ownedG=new Set(),ownedM=new Set(),batches=new Map(),dummy=new T.Object3D();
 const material=(color,metalness=.35,roughness=.8,weather=1)=>{const m=weatherize(new T.MeshStandardMaterial({color,metalness,roughness}),weather);ownedM.add(m);return m},shell=material(0x8f9280,.35,.8,1.7),steel=material(0x3d5051,.7,.8,1.5),trim=material(0x59686a,.6,.8,1.5),glass=material(0x17383d,.6,.3,.25),mark=material(0xc09b59,.45,.8,1.1),dark=material(0x263437,.4,.8,1.45);
 const own=g=>(ownedG.add(g),g),cube=own(new T.BoxGeometry(1,1,1)),cylinder=own(new T.CylinderGeometry(1,1,1,14)),pipe=own(new T.TorusGeometry(1,.09,5,16));
 function part(g,m,p,s=[1,1,1],rot=[0,0,0]){const key=g.uuid+m.uuid;if(!batches.has(key))batches.set(key,{g,m,items:[]});dummy.position.set(...p);dummy.scale.set(...s);dummy.rotation.set(...rot);dummy.updateMatrix();batches.get(key).items.push(dummy.matrix.clone())}
 const box=(p,s,m=steel,r)=>part(cube,m,p,s,r),cy=(p,s,m=trim,r)=>part(cylinder,m,p,s,r);
 function bevel(w,h,d,r=.5){const shape=new T.Shape();[[-w/2+r,-h/2],[w/2-r,-h/2],[w/2,-h/2+r],[w/2,h/2-r],[w/2-r,h/2],[-w/2+r,h/2],[-w/2,h/2-r],[-w/2,-h/2+r]].forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();const g=own(new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.13,bevelThickness:.13,curveSegments:1}));g.translate(0,0,-d/2);return g}
 function beam(a,b,width=.15,m=steel){const start=new T.Vector3(...a),delta=new T.Vector3(...b).sub(start),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize()),e=new T.Euler().setFromQuaternion(q);part(cube,m,start.addScaledVector(delta,.5).toArray(),[width,delta.length(),width],[e.x,e.y,e.z])}
 function ladder(x,y,z,h){for(const side of [-.65,.65])box([x+side,y+h/2,z],[.11,h,.15]);for(let k=0;k<h;k+=.55)box([x,y+k,z],[1.4,.10,.25],trim)}
 if(type==='command'){
  part(bevel(29,7.6,19,1.1),shell,[0,3.9,0]);part(bevel(31,1.0,21,1.5),trim,[0,8.2,0]);
  // Faceted observation gallery, recessed windows and projecting sun baffles.
  part(bevel(18,3.2,10,1.2),shell,[-2,10.2,-1]);part(bevel(19.3,.55,11.3,1.4),steel,[-2,12.0,-1]);
  for(let i=-3;i<=3;i++){box([i*2.25-2,10.4,4.13],[1.85,1.15,.12],glass);box([i*2.25-2,11.14,4.5],[2.15,.16,.8],steel)}
  for(let x=-11;x<=11;x+=3){box([x,5.45,9.55],[2.15,1.25,.16],glass);box([x,6.25,9.9],[2.6,.18,1.1]);box([x,2.5,-9.6],[.22,4.7,.22],trim)}
  box([7,2.5,9.7],[3.4,4.8,.2],dark);box([7,5,10.6],[4.4,.35,2.6],trim);
  for(let i=0;i<4;i++)box([7,.15+i*.22,12.3-i*.43],[4,.3+i*.35,1.4],shell);
  for(let x of [-12,12]){cy([x,9.35,-6],[1.2,1.6,1.2]);for(let j=0;j<6;j++)box([x-1+j*.4,10.2,-6],[.13,.1,2.3],steel)}
  cy([10,12.8,-6],[.12,8,.12],steel);for(let y of [12.5,14.5,16])beam([9.3,y,-6],[10.7,y,-6],.08,trim);ladder(-12,0,-10,8.5);root.userData.roofHeight=8.8;
 }else if(type==='hangar'){
  const section=new T.Shape();section.moveTo(-12,0);section.lineTo(-12,5.2);for(let i=0;i<=12;i++){const a=Math.PI-i*Math.PI/12;section.lineTo(12*Math.cos(a),5.2+6.8*Math.sin(a))}section.lineTo(12,0);section.lineTo(10.9,0);section.lineTo(10.9,5.2);for(let i=12;i>=0;i--){const a=Math.PI-i*Math.PI/12;section.lineTo(10.9*Math.cos(a),5.2+5.7*Math.sin(a))}section.lineTo(-10.9,0);section.closePath();const arch=own(new T.ExtrudeGeometry(section,{depth:19,bevelEnabled:false,curveSegments:1}));arch.translate(0,0,-9.5);part(arch,shell,[0,0,0]);
  // A real open service mouth: no solid box behind the entrance.
  box([0,.15,0],[24.8,.3,20],trim);box([0,4.8,-9.35],[21.7,9.5,.25],dark);
  for(let z=-9.6;z<=9.6;z+=2.4)for(let i=0;i<12;i++){const a=Math.PI-i*Math.PI/12,b=Math.PI-(i+1)*Math.PI/12;beam([12.18*Math.cos(a),5.2+6.95*Math.sin(a),z],[12.18*Math.cos(b),5.2+6.95*Math.sin(b),z],.18,steel)}
  for(const x of [-10.8,10.8]){box([x,3,9.7],[.5,6,.6]);for(let y=1;y<5.5;y+=.7)box([x,y,10.05],[.5,.22,.1],mark)}
  for(let x=-8;x<=8;x+=4)box([x,7.8,9.65],[2.8,1.0,.12],glass);box([0,6.3,10],[21.5,.35,1.0],trim);root.userData.roofHeight=12;
 }else if(type==='fuel'){
  for(const x of [-3.5,3.5]){cy([x,5,0],[2.65,9.8,2.65],shell);const cap=own(new T.SphereGeometry(1,16,8,0,Math.PI*2,0,Math.PI/2));part(cap,trim,[x,9.9,0],[2.65,.7,2.65]);
   for(let y of [1.3,4.5,8.1])part(pipe,steel,[x,y,0],[2.7,2.7,1],[Math.PI/2,0,0]);ladder(x,0,2.8,10);cy([x,1.2,4],[.28,4,.28],trim,[Math.PI/2,0,0]);part(pipe,mark,[x,1.2,5.6],[.65,.65,.65]);beam([x,10.1,-1.5],[x,10.1,1.5],.12);}
  box([0,10.1,0],[4.4,.16,1.8],steel);for(let x=-2;x<=2;x+=.8)box([x,10.2,0],[.14,.1,1.8],trim);cy([0,.8,4],[.28,7,.28],trim,[0,0,Math.PI/2]);root.userData.roofHeight=10.6;
 }else if(type==='silo'){
  // Underground missile silo (docs/design/2026-11-09-silo-stage.md; reference: Soviet-style silos with a round armoured cover that slides aside on rails).
  // The pad, collar, rails, vents and lamps are batched; the cover, the shaft glow and the warning beacon are real meshes the runtime moves (silo-runtime.js).
  const concrete=material(0x777a6e,.12,.95),collar=material(0x4a4d47,.2,.9),rail=material(0x2c3234,.75,.5),hazard=material(0xb88a2e,.3,.7,.7),void_=material(0x07090a,0,1,0),cover=material(0x5a6264,.62,.55),coverDark=material(0x2b3234,.7,.5);
  box([0,.6,0],[26,1.2,26],concrete);box([0,.3,0],[28,.6,28],collar);
  cy([0,1.45,0],[7.6,.5,7.6],collar);cy([0,1.76,0],[5.7,.12,5.7],void_);part(pipe,hazard,[0,1.72,0],[7.2,7.2,2.2],[Math.PI/2,0,0]);
  for(const z of [-3.2,3.2])box([8,1.55,z],[30,.28,.55],rail);
  for(const x of [-7.2,22.5])for(const z of [-3.2,3.2])box([x,1.75,z],[.9,.7,1.1],coverDark);
  for(const [x,z] of [[-11,-11],[11,-11],[-11,11],[11,11]]){cy([x,2.7,z],[.55,3.2,.55],shell);cy([x,4.4,z],[.82,.28,.82],trim);box([x,.7,z],[1.6,.4,1.6],collar)}
  for(let i=0;i<8;i++){const a=i*Math.PI/4+Math.PI/8;box([Math.cos(a)*7.9,1.8,Math.sin(a)*7.9],[.7,.55,.7],hazard,[0,-a,0])}
  for(const x of [-10,-6]){box([x,.5,12.8],[2.4,.2,.7],collar)}box([-8,.85,13.8],[7,.18,.18],rail);
  box([-6,1.25,-14],[4,.1,12],rail);// buried conduit
  const lid=new T.Group();lid.name='silo cover';
  const disc=new T.Mesh(cylinder,cover);disc.scale.set(6.5,1.5,6.5);disc.position.y=2.0;lid.add(disc);
  const top=new T.Mesh(cylinder,coverDark);top.scale.set(5.2,.14,5.2);top.position.y=2.82;lid.add(top);
  for(const a of [0,Math.PI/3,2*Math.PI/3]){const bar=new T.Mesh(cube,hazard);bar.scale.set(11.5,.1,.7);bar.position.y=2.9;bar.rotation.y=a;lid.add(bar)}
  const hatch=new T.Mesh(cube,coverDark);hatch.scale.set(2.2,.2,1.6);hatch.position.set(1.6,2.96,-1.2);lid.add(hatch);
  const lidRim=new T.Mesh(own(new T.TorusGeometry(6.5,.22,6,22)),collar);lidRim.rotation.x=Math.PI/2;lidRim.position.y=2.74;lid.add(lidRim);
  root.add(lid);root.userData.lid=lid;root.userData.lidTravel=17;
  const glowMat=new T.MeshBasicMaterial({color:0xff8a3a,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});ownedM.add(glowMat);
  const glow=new T.Mesh(own(new T.CircleGeometry(5.4,24)),glowMat);glow.rotation.x=-Math.PI/2;glow.position.y=1.84;root.add(glow);root.userData.glow=glow;
  const lampMat=new T.MeshBasicMaterial({color:0x5a2a24,toneMapped:false});ownedM.add(lampMat);
  // floodlight towers at the four corners (a lit launch site is visible from far across a dark plain) and a tall beacon mast with the warning lamp on top
  for(const [x,z] of [[-12.6,12.6],[12.6,12.6],[12.6,-12.6]]){for(const [dx,dz] of [[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]])cy([x+dx,5.2,z+dz],[.11,10.4,.11],steel);
   for(let y=2;y<10;y+=2.6)box([x,y,z],[1.3,.1,1.3],steel);box([x,10.6,z],[2.4,.7,1.1],dark);box([x,10.6,z],[2.2,.3,.1],mark)}
  cy([-12.5,8,-12.5],[.22,16,.22],steel);for(const y of [3,7,11])box([-12.5,y,-12.5],[1.1,.1,1.1],steel);
  const lamp=new T.Mesh(cube,lampMat);lamp.scale.set(1.5,1.5,1.5);lamp.position.set(-12.5,16.6,-12.5);root.add(lamp);root.userData.beacon=lamp;
  root.userData.roofHeight=4.6;
 }else if(type==='capacitor'){
  // Stage 12 (aktau design memo): a mass-driver capacitor bank, from photographs of substation capacitor banks: a fenced
  // concrete plinth, racks of cylindrical cans standing on ribbed insulator legs, bus bars tying the racks together and a
  // control cabinet. The charge state is a real emissive band round the plinth (userData.glowStrip) plus a cabinet lamp
  // (userData.lamp); aktau-runtime.js drives their colour and brightness (charging, hit, destroyed).
  const concrete=material(0x777a6e,.12,.95),can=material(0x9aa39b,.55,.45,.8),ceramic=material(0xb9b2a4,.05,.6,.5),busbar=material(0x8a6f3c,.8,.35);
  box([0,.5,0],[19,1,19],concrete);box([0,.16,0],[21,.32,21],trim);
  // Perimeter fence: posts and two rails, with a gate gap on the south side.
  for(let a=-9;a<=9;a+=3){for(const [x,z] of [[a,-9.4],[a,9.4],[-9.4,a],[9.4,a]]){if(z===9.4&&Math.abs(x)<2.2)continue;box([x,1.6,z],[.14,2.6,.14],steel)}}
  for(const s of [-1,1]){box([0,2.6,s*9.4],[19,.09,.09],steel);box([0,1.5,s*9.4],[19,.07,.07],steel);box([s*9.4,2.6,0],[.09,.09,19],steel);box([s*9.4,1.5,0],[.09,.07,19],steel)}
  // Three racks of cans. Each can stands on a ribbed insulator stack; tiers are tied by side frames and top bus bars.
  for(const rz of [-5.4,0,5.4]){
   for(const fx of [-6.4,6.4])for(let t=0;t<3;t++)box([fx,1+1.6+t*3.2,rz],[.3,3.2,.3],steel);
   for(let t=0;t<3;t++){const y=1+t*3.2;box([-0,y+.15,rz],[13.4,.3,1.6],trim);
    for(const cx of [-4.8,-1.6,1.6,4.8]){
     for(let rib=0;rib<3;rib++)cy([cx,y+.45+rib*.22,rz],[.52-rib*.05,.2,.52-rib*.05],ceramic);
     cy([cx,y+1.95,rz],[.88,1.9,.88],can);part(pipe,steel,[cx,y+2.95,rz],[.9,.9,1],[Math.PI/2,0,0]);
     cy([cx,y+3.05,rz],[.16,.35,.16],busbar);
    }}
   beam([-6.4,10.6,rz],[6.4,10.6,rz],.14,busbar);
  }
  beam([-6.4,10.6,-5.4],[-6.4,10.6,5.4],.12,busbar);beam([6.4,10.6,-5.4],[6.4,10.6,5.4],.12,busbar);
  // Control cabinet with a conduit run to the middle rack.
  box([7.6,1.9,7.8],[2.2,2.8,1.1],trim);box([7.6,3.05,7.8],[2.4,.3,1.3],steel);box([7.6,2.2,8.4],[1.5,1.1,.06],glass);
  cy([7.6,1.1,6.6],[.12,2.4,.12],steel,[Math.PI/2,0,0]);ladder(-8.6,0,9.2,3.2);
  // The charge band: four thin emissive strips round the plinth edge, one shared material the runtime drives.
  const stripMat=new T.MeshStandardMaterial({color:0x1a4a44,emissive:0x1d8f83,emissiveIntensity:1,toneMapped:false,roughness:.4,metalness:.1});ownedM.add(stripMat);
  const stripGeo=own(new T.BoxGeometry(1,1,1)),stripGroup=new T.Group();stripGroup.name='capacitor charge band';
  for(const [p,s] of [[[0,1.32,-9.62],[19.4,.5,.18]],[[0,1.32,9.62],[19.4,.5,.18]],[[-9.62,1.32,0],[.18,.5,19.4]],[[9.62,1.32,0],[.18,.5,19.4]]]){const m=new T.Mesh(stripGeo,stripMat);m.position.set(...p);m.scale.set(...s);stripGroup.add(m)}
  root.add(stripGroup);root.userData.glowStrip=stripGroup;root.userData.glowMaterial=stripMat;
  const lampMat=new T.MeshStandardMaterial({color:0x1a4a44,emissive:0x2fe8cd,emissiveIntensity:1.6,toneMapped:false,roughness:.4,metalness:.1});ownedM.add(lampMat);
  const lamp=new T.Mesh(cube,lampMat);lamp.scale.set(.5,.5,.5);lamp.position.set(7.6,3.65,7.8);root.add(lamp);root.userData.lamp=lamp;
  root.userData.roofHeight=11;
 }else throw Error('Unsupported facility '+type);
 for(const {g,m,items} of batches.values()){const mesh=new T.InstancedMesh(g,m,items.length);for(let i=0;i<items.length;i++)mesh.setMatrixAt(i,items[i]);mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.castShadow=false;mesh.receiveShadow=true;root.add(mesh)}
 root.updateMatrixWorld(true);root.userData.facilityType=type;root.userData.drawBatches=batches.size;
 return{root,dispose(){root.removeFromParent();ownedG.forEach(g=>g.dispose());ownedM.forEach(m=>m.dispose())}};
 }
 window.GroundStructures={create};
})();
