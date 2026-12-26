/* Local, static scenery only. No API calls, physics edits or per-frame work. */
/* 2026-12-22 旧表示撤去⑥⑦: every request goes through the shared stall guard (asset-stall-load.mjs), so a silent connection fails
   and is fetched again instead of leaving stage 1 on the old rocks and sky. Slow but moving downloads still wait. */
import {stallFetch,stallLoad} from './asset-stall-load.mjs?v=1';
export async function enhanceDesertWorld({THREE:T,world,ground,renderer,coarse}) {
  const tier=coarse?'low':'high';
  const base=new URL('./assets/environment/',import.meta.url);
  const loader=new T.TextureLoader();
  const ownedTextures=[];
  const textures={};
  let estimatedTextureBytes=0;
  const names=coarse?['sand','rock','boulder','sky']:['sand','rock','boulder','sky','sand-normal','rock-normal'];
  // Settle every request before cleanup so late completions cannot retain textures.
  const results=await Promise.allSettled(names.map(async name=>{
    const blob=URL.createObjectURL(new Blob([await stallFetch(new URL(`${tier}/${name}.webp`,base).href)],{type:'image/webp'}));
    let texture;try{texture=await loader.loadAsync(blob)}finally{URL.revokeObjectURL(blob)}
    ownedTextures.push(texture);
    texture.colorSpace=name.endsWith('-normal')?T.NoColorSpace:T.SRGBColorSpace;
    texture.wrapS=texture.wrapT=name==='sky'?T.ClampToEdgeWrapping:T.RepeatWrapping;
    texture.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),coarse?2:4);
    estimatedTextureBytes+=Math.ceil(texture.image.width*texture.image.height*4*4/3);
    textures[name]=texture;
  }));
  const failed=results.find(r=>r.status==='rejected');
  if(failed){ownedTextures.forEach(t=>t.dispose());throw failed.reason;}
  let rockAsset,relayAsset;
  try {
    const {GLTFLoader}=await import('./vendor/loaders/GLTFLoader.js');
    const gltf=new GLTFLoader();
    const models=await Promise.allSettled([
      stallLoad(gltf,new URL(coarse?'low/boulder.glb':'boulder.glb',base).href),
      stallLoad(gltf,new URL('desert-relay.glb',base).href)
    ]);
    const failure=models.find(r=>r.status==='rejected');
    if(failure){for(const result of models)if(result.status==='fulfilled')result.value.scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose()}});throw failure.reason;}
    [rockAsset,relayAsset]=models.map(r=>r.value);
  } catch(error) {ownedTextures.forEach(t=>t.dispose());throw error;}

  const worldUV=(geometry,spacing)=>{
    if(!geometry.attributes.normal)geometry.computeVertexNormals();
    const p=geometry.attributes.position,n=geometry.attributes.normal,uv=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(Math.abs(n.getY(i))>.5)uv.push(x/spacing,z/spacing);
      else if(Math.abs(n.getX(i))>Math.abs(n.getZ(i)))uv.push(z/spacing,y/spacing);
      else uv.push(x/spacing,y/spacing);
    }
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    return geometry;
  };
  const sandMaterial=new T.MeshStandardMaterial({map:textures.sand,color:0xc9b595,roughness:.96,metalness:0});
  const rockMaterial=new T.MeshStandardMaterial({map:textures.rock,color:0xc6b39a,roughness:.94,metalness:.02});
  if(!coarse){
    sandMaterial.normalMap=textures['sand-normal'];sandMaterial.normalScale.set(.28,.28);
    rockMaterial.normalMap=textures['rock-normal'];rockMaterial.normalScale.set(.32,.32);
  }
  const terrain=world.getObjectByName('Desert dune terrain');
  const terrainGeometry=worldUV(terrain.geometry.clone(),18);
  ground.updateMatrix();
  const groundGeometry=ground.geometry.clone().applyMatrix4(ground.matrix);
  // Bake the transform for UVs, then keep the existing object's transform and bounds.
  worldUV(groundGeometry,18);
  groundGeometry.applyMatrix4(ground.matrix.clone().invert());
  const apron=world.getObjectByName('Outpost apron');
  apron.updateMatrix();
  const apronGeometry=apron.geometry.clone().applyMatrix4(apron.matrix);
  worldUV(apronGeometry,18);apronGeometry.applyMatrix4(apron.matrix.clone().invert());
  const apronMaterial=sandMaterial.clone();apronMaterial.color.setHex(0x9e917b);

  const sky=world.getObjectByName('Desert sky');
  const skyMaterial=new T.MeshBasicMaterial({map:textures.sky,side:T.BackSide,depthWrite:false,fog:false,toneMapped:false});

  const rockSource=[];rockAsset.scene.updateMatrixWorld(true);
  rockAsset.scene.traverse(o=>{if(o.isMesh)rockSource.push(o)});
  if(rockSource.length!==1)throw new Error('Expected one prepared rock mesh');
  const rockGeometry=rockSource[0].geometry.clone().applyMatrix4(rockSource[0].matrixWorld);
  rockGeometry.computeBoundingBox();
  const bounds=rockGeometry.boundingBox,size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  rockGeometry.translate(-center.x,-bounds.min.y,-center.z).scale(1/size.x,1/size.y,1/size.z);
  // Preserve the exact playable terrace vertices that the existing collision tiers describe.
  const terraceSources=world.children.filter(o=>o.userData.sandstoneLayer);
  // 2026-12-06 Codex review of #132 ("stacked-block look remains: regular steps, straight outlines"): each terrace layer is subdivided and eroded INWARD only (never past the collision box, at most 1.6 m), with chipped rims and uneven walls.
  const hash3=(x,y,z)=>{let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(z|0,1274126177);h=Math.imul(h^(h>>>13),1103515245);return((h^(h>>>16))>>>0)/4294967296};
  const smooth=t=>t*t*(3-2*t);
  const vnoise=(x,y,z)=>{const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),fx=smooth(x-xi),fy=smooth(y-yi),fz=smooth(z-zi);const l=(a,b,t)=>a+(b-a)*t;
    return l(l(l(hash3(xi,yi,zi),hash3(xi+1,yi,zi),fx),l(hash3(xi,yi+1,zi),hash3(xi+1,yi+1,zi),fx),fy),l(l(hash3(xi,yi,zi+1),hash3(xi+1,yi,zi+1),fx),l(hash3(xi,yi+1,zi+1),hash3(xi+1,yi+1,zi+1),fx),fy),fz)};
  const erodeLayer=(geometry,level)=>{
    let pos=geometry.attributes.position.array;
    for(let n=0;n<level;n++){
      const out=new Float32Array(pos.length*4);let o=0;
      for(let i=0;i<pos.length;i+=9){
        const a=[pos[i],pos[i+1],pos[i+2]],b=[pos[i+3],pos[i+4],pos[i+5]],c=[pos[i+6],pos[i+7],pos[i+8]],m=(u,v)=>[(u[0]+v[0])/2,(u[1]+v[1])/2,(u[2]+v[2])/2],ab=m(a,b),bc=m(b,c),ca=m(c,a);
        for(const t of [[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]])for(const v of t){out[o++]=v[0];out[o++]=v[1];out[o++]=v[2]}
      }
      pos=out;
    }
    let minX=1e9,maxX=-1e9,minZ=1e9,maxZ=-1e9,minY=1e9,maxY=-1e9;
    for(let i=0;i<pos.length;i+=3){minX=Math.min(minX,pos[i]);maxX=Math.max(maxX,pos[i]);minY=Math.min(minY,pos[i+1]);maxY=Math.max(maxY,pos[i+1]);minZ=Math.min(minZ,pos[i+2]);maxZ=Math.max(maxZ,pos[i+2])}
    const cx=(minX+maxX)/2,cz=(minZ+maxZ)/2,ext=Math.max(maxX-minX,maxZ-minZ)/2,height=Math.max(.01,maxY-minY);
    for(let i=0;i<pos.length;i+=3){
      const x=pos[i],y=pos[i+1],z=pos[i+2],dx=x-cx,dz=z-cz,r=Math.hypot(dx,dz);if(r<1e-3)continue;
      const rim=Math.min(1,Math.max(0,(r/ext-.5)/.5)),t=(y-minY)/height;
      const ridge=1-Math.abs(vnoise(x/5,y/10,z/5)*2-1),soft=.35+1.2*vnoise(x/28+7.3,y/1.5,z/28+3.1);// soft beds weather back further than hard ones
      let m=(.1+1.1*ridge*ridge+.3*vnoise(x/1.8,y/1.2,z/1.8)-.2)*soft;
      m=Math.max(0,m)*smooth(rim);
      m+=.35*t*smooth(rim);// walls lean in a little toward the top
      m=Math.min(1.6,m);
      if(minY<1)m*=.3+.7*smooth(Math.min(1,t*3));// walls meet the collision box at foot level: keep the base of the ground layer close to it (Codex #134 review)
      pos[i]=x-dx/r*m;pos[i+2]=z-dz/r*m;
      const chip=Math.max(0,vnoise(x/2.2,3.1,z/2.2)-.42)*2.6*smooth(Math.max(0,(rim-.6)/.4))*smooth(Math.max(0,(t-.7)/.3));
      pos[i+1]=y-Math.min(.95,chip); // nopperi-9: rim chips break the flat mesa top edge
    }
    geometry.setAttribute('position',new T.BufferAttribute(pos,3));geometry.deleteAttribute('normal');geometry.computeVertexNormals();
    return geometry;
  };
  const terraceParts=terraceSources.map(mesh=>{
    mesh.updateMatrix();return worldUV(erodeLayer(mesh.geometry.clone().applyMatrix4(mesh.matrix),coarse?3:4),8);
  });
  const terraceGeometry=new T.BufferGeometry();
  for(const [name,stride] of [['position',3],['normal',3],['uv',2]]){
    const arrays=terraceParts.map(g=>g.attributes[name].array);
    const joined=new Float32Array(arrays.reduce((sum,a)=>sum+a.length,0));
    let offset=0;for(const array of arrays){joined.set(array,offset);offset+=array.length;}
    terraceGeometry.setAttribute(name,new T.BufferAttribute(joined,stride));
  }
  terraceParts.forEach(g=>g.dispose());
  // 2026-12-06 user ("cheap textures are not acceptable, stage graphics at PS2 level"): the terrace walls were one flat brown with faint noise. They now carry sandstone strata (wide tinted beds and thin dark seams that
  // follow the height), rain streaks running down the vertical faces and wind-blown sand on the upper faces, all in world space so the beds line up across neighbouring blocks. A few noise reads per pixel; fewer on phones.
  const terraceMaterial=rockMaterial.clone();
  terraceMaterial.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;varying vec3 vWn;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;vWn=normalize(mat3(modelMatrix)*normal);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vWp;varying vec3 vWn;
float th(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float tn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(th(i),th(i+vec2(1,0)),f.x),mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
{
  float along=vWp.x*.7+vWp.z*.7;
  float vertical=1.-smoothstep(.35,.7,abs(vWn.y));
  float bed=tn(vec2(vWp.y*.9,along*.03));
  float thin=tn(vec2(vWp.y*3.4+tn(vec2(along*.1,vWp.y*.5))*2.,along*.05));
  vec3 tint=mix(vec3(1.05,.78,.6),vec3(1.75,1.4,1.02),bed)*(.8+.4*thin);
  float seam=smoothstep(.72,.97,sin(vWp.y*2.1+tn(vec2(along*.07,vWp.y*.8))*4.)*.5+.5);
  float streak=tn(vec2(along*.5,vWp.y*.05));
  float joint=smoothstep(.86,.97,tn(vec2(along*.3,vWp.y*.07)));
  #ifndef TERRACE_COARSE
  vec2 q=vec2(along*1.2+vWp.y*.3,vWp.y*1.2);
  float grain=tn(q*3.)*.6+tn(q*9.)*.4;
  #else
  float grain=.5;
  #endif
  vec3 rock=diffuseColor.rgb*tint*(1.-.58*seam)*(1.-.52*smoothstep(.4,.85,streak)*vertical)*(1.-.62*joint*vertical)*(.62+.76*grain); // nopperi-9: stronger strata
  rock*=mix(.55,1.,smoothstep(0.,7.,vWp.y)); // talus shadow at the foot
  vec3 sand=vec3(.6,.46,.32)*(.85+.3*tn(vWp.xz*.3));
  float drift=smoothstep(.5,.9,vWn.y);
  diffuseColor.rgb=mix(rock,sand,drift*.6);
}`);
    if(coarse)shader.fragmentShader='#define TERRACE_COARSE\n'+shader.fragmentShader;
  };
  terraceMaterial.customProgramCacheKey=()=>coarse?'terrace-strata-coarse':'terrace-strata';
  const terraces=new T.Mesh(terraceGeometry,terraceMaterial);
  terraces.name='Textured sandstone terraces';terraces.castShadow=true;terraces.receiveShadow=true;
  const placements=[];
  // The other instances are outside playable bounds; no new invisible obstacles.
  for(let i=0;i<14;i++)placements.push({x:(i%2?1:-1)*(245+(i%4)*38),z:120-Math.floor(i/2)*85,w:48+(i%3)*16,h:25+(i%3)*17,d:44+(i%4)*12,rotation:i*.73});
  for(let i=0;i<6;i++)placements.push({x:-225+i*90,z:-370-(i%2)*30,w:80,h:35+(i%3)*12,d:60,rotation:i*.54});
  // Cover boulders inside the play area (stage-layout 'boulder' obstacles): the same photogrammetry rock, sized to its collision box.
  const standIns=[];world.traverse(o=>{if(o.userData?.boulder)standIns.push(o)});
  for(const o of standIns){const b=o.userData.boulder;placements.push({x:b.x,z:b.z,w:b.w*1.08,h:b.h*1.12,d:b.d*1.08,rotation:b.rotation,near:true});o.visible=false}
  // Keep the landmark's silhouette clear of the decorative rock instances.
  for(const p of placements)if(!p.near&&Math.hypot(p.x+205,p.z+225)<Math.hypot(p.w,p.d)/2+35)p.x-=120;
  const boulderMaterial=new T.MeshStandardMaterial({map:textures.boulder,color:0xd4ba97,roughness:.96,metalness:0});
  const rocks=new T.InstancedMesh(rockGeometry,boulderMaterial,placements.length);
  rocks.name='Photogrammetry distant rocks';rocks.castShadow=!coarse;rocks.receiveShadow=true;
  const dummy=new T.Object3D();
  placements.forEach((p,i)=>{dummy.position.set(p.x,-.12,p.z);dummy.rotation.set(0,p.rotation,0);dummy.scale.set(p.w,p.h,p.d);dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix)});
  rocks.instanceMatrix.needsUpdate=true;rocks.computeBoundingSphere();

  rockAsset.scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose()}});

  const relay=new T.Group();relay.name='Meshy desert relay';
  const concrete=rockMaterial.clone();concrete.color.setHex(0x9a978d);
  const metal=new T.MeshStandardMaterial({color:0x4b5a5d,roughness:.65,metalness:.68});
  relayAsset.scene.updateMatrixWorld(true);
  let landmarkTriangles=0;
  relayAsset.scene.traverse(o=>{
    if(!o.isMesh)return;
    const geometry=o.geometry.clone().applyMatrix4(o.matrixWorld);
    geometry.computeBoundingBox();
    const box=geometry.boundingBox,threshold=box.min.y+(box.max.y-box.min.y)*.38;
    const p=geometry.attributes.position,indices=geometry.index;
    const bottom=[],top=[];
    for(let i=0;i<(indices?indices.count:p.count);i+=3){
      const a=indices?indices.getX(i):i,b=indices?indices.getX(i+1):i+1,c=indices?indices.getX(i+2):i+2;
      ((p.getY(a)+p.getY(b)+p.getY(c))/3>threshold?top:bottom).push(a,b,c);
      landmarkTriangles++;
    }
    geometry.setIndex([...bottom,...top]);geometry.clearGroups();
    if(bottom.length)geometry.addGroup(0,bottom.length,0);
    if(top.length)geometry.addGroup(bottom.length,top.length,1);
    worldUV(geometry,.35);
    const mesh=new T.Mesh(geometry,[concrete,metal]);mesh.castShadow=!coarse;mesh.receiveShadow=true;relay.add(mesh);
  });
  const relayBounds=new T.Box3().setFromObject(relay),relaySize=relayBounds.getSize(new T.Vector3()),relayCenter=relayBounds.getCenter(new T.Vector3());
  const fit=38/Math.max(relaySize.x,relaySize.z,relaySize.y);
  for(const child of relay.children){child.geometry.translate(-relayCenter.x,-relayBounds.min.y,-relayCenter.z).scale(fit,fit,fit)}
  const relayX=-205,relayZ=-225,supportHeights=[];
  terrain.updateWorldMatrix(true,false);
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for(const [dx,dz] of [[0,0],[-21,-21],[-21,21],[21,-21],[21,21]]){
    ray.ray.origin.set(relayX+dx*Math.cos(.35)+dz*Math.sin(.35),200,relayZ-dx*Math.sin(.35)+dz*Math.cos(.35));
    supportHeights.push(ray.intersectObject(terrain)[0]?.point.y||0);
  }
  const top=Math.max(...supportHeights)+.25,bottom=Math.min(...supportHeights)-1;
  const foundationGeometry=worldUV(new T.BoxGeometry(42,top-bottom,42),8);
  const foundation=new T.Mesh(foundationGeometry,concrete);
  foundation.name='Relay foundation';foundation.position.y=-(top-bottom)/2;
  foundation.castShadow=!coarse;foundation.receiveShadow=true;relay.add(foundation);landmarkTriangles+=12;
  relay.position.set(relayX,top,relayZ);relay.rotation.y=.35;
  relayAsset.scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose()}});
  // Commit only fully prepared assets. The base world remains usable on load errors.
  terrain.geometry.dispose();terrain.geometry=terrainGeometry;terrain.material=sandMaterial;
  ground.geometry=groundGeometry;
  apron.geometry=apronGeometry;apron.material=apronMaterial;
  sky.material.dispose();sky.material=skyMaterial;sky.geometry.deleteAttribute('color');sky.rotation.y=.65;
  world.getObjectByName('Desert sun disc').visible=false;
  for(const mesh of [...world.children])if(mesh.userData.sandstoneLayer||mesh.userData.distantMesa){world.remove(mesh);mesh.geometry.dispose();}
  world.add(terraces,rocks,relay);
  renderer.shadowMap.needsUpdate=true;
  return {groundMaterial:sandMaterial,state:{status:'ready',tier,rockInstances:placements.length,rockTriangles:rockGeometry.index?rockGeometry.index.count/3:rockGeometry.attributes.position.count/3,landmarkTriangles,estimatedTextureBytes,textureCount:names.length,source:'Poly Haven CC0 + Meshy single preview'}};
}
