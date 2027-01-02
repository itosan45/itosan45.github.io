/* CPU-only contact with the equipped, deformed armor. No enlarged hit sphere. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MeleeContact=api})(typeof window!=='undefined'?window:globalThis,()=>{
 'use strict';
 // Only bind-space topology/bone boxes are shared. CPU-skinned positions and
 // query stamps below belong to each mesh, so moving one robot cannot move another's armor.
 const restTemplates=new WeakMap();
 function create(T,mesh,triangles,restKey){
  const geo=mesh.geometry,index=geo.index,count=index?index.count:geo.attributes.position.count;
  const cached=!triangles&&restKey?restTemplates.get(restKey):null;
  const faces=cached?.faces||triangles||Array.from({length:count},(_,i)=>index?index.getX(i):i);
  // Rest-space cells carry conservative bounds for every influencing bone.
  // Their union encloses linear skinning, so culling never substitutes a fake hitbox.
  if(!cached)geo.computeBoundingBox();const size=cached?null:geo.boundingBox.getSize(new T.Vector3()),cells=cached?.cells||new Map(),p=new T.Vector3(),center=new T.Vector3(),indices=geo.attributes.skinIndex,weights=geo.attributes.skinWeight;
  const component=(attr,i,k)=>attr[['getX','getY','getZ','getW'][k]](i);
  if(!cached)for(let f=0;f<faces.length;f+=3){center.set(0,0,0);for(let j=0;j<3;j++)center.add(p.fromBufferAttribute(geo.attributes.position,faces[f+j]));center.multiplyScalar(1/3).sub(geo.boundingBox.min);
   const key=[center.x,center.y,center.z].map((x,k)=>Math.min(7,Math.floor(x/Math.max(.001,[size.x,size.y,size.z][k])*8))).join(':');
   let cell=cells.get(key);if(!cell){cell={faces:[],materials:[],bones:new Map()};cells.set(key,cell)}
   const group=geo.groups.find(g=>f>=g.start&&f<g.start+g.count);cell.materials.push(group?.materialIndex||0);
   for(let j=0;j<3;j++){const v=faces[f+j];cell.faces.push(v);p.fromBufferAttribute(geo.attributes.position,v);
    if(mesh.isSkinnedMesh){for(let k=0;k<4;k++){if(component(weights,v,k)<=0)continue;const b=component(indices,v,k);let box=cell.bones.get(b);if(!box){box=new T.Box3();cell.bones.set(b,box)}box.expandByPoint(p.clone().applyMatrix4(mesh.bindMatrix).applyMatrix4(mesh.skeleton.boneInverses[b]))}}
    else{let box=cell.bones.get(-1);if(!box){box=new T.Box3();cell.bones.set(-1,box)}box.expandByPoint(p)}
   }
  }
  if(!cached&&!triangles&&restKey)restTemplates.set(restKey,{faces,cells});
  const worldBox=new T.Box3(),boneBox=new T.Box3(),boxPoint=new T.Vector3();
  const positions=new Float64Array(geo.attributes.position.count*3),stamps=new Uint32Array(geo.attributes.position.count);
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),point=new T.Vector3(),axis=new T.Vector3(),origin=new T.Vector3(),ray=new T.Ray(),crossings=[],surfaceSamples=[],edgeA=new T.Vector3(),edgeB=new T.Vector3(),surfaceNormal=new T.Vector3();let stamp=0;
  function vertex(i,out){if(stamps[i]!==stamp){mesh.getVertexPosition(i,out).applyMatrix4(mesh.matrixWorld);out.toArray(positions,i*3);stamps[i]=stamp}else out.fromArray(positions,i*3);return out}
  const sweepBlade={hilt:new T.Vector3(),tip:new T.Vector3()};
  function beginQuery(){stamp=(stamp+1)>>>0;if(!stamp){stamps.fill(0);stamp=1}mesh.updateWorldMatrix(true,false)}
  function intersect(blade,minimum=.28){beginQuery();return intersectBlade(blade,minimum)}
  function intersectBlade(blade,minimum){
   for(let node=mesh;node;node=node.parent)if(node.visible===false)return null;
   if(!Array.isArray(mesh.material)&&mesh.material?.visible===false)return null;
   const length=axis.copy(blade.tip).sub(blade.hilt).length();if(length<1e-6)return null;axis.multiplyScalar(1/length);
   // Begin outside this chassis so a hilt already inside armor still has paired crossings.
   const back=24;origin.copy(blade.hilt).addScaledVector(axis,-back);ray.set(origin,axis);crossings.length=0;surfaceSamples.length=0;
   for(const cell of cells.values()){
    worldBox.makeEmpty();for(const [bone,box] of cell.bones)worldBox.union(boneBox.copy(box).applyMatrix4(bone<0?mesh.matrixWorld:mesh.skeleton.bones[bone].matrixWorld));
    if(!ray.intersectBox(worldBox,boxPoint))continue;
    for(let i=0;i<cell.faces.length;i+=3){if(Array.isArray(mesh.material)&&mesh.material[cell.materials[i/3]]?.visible===false)continue;vertex(cell.faces[i],a);vertex(cell.faces[i+1],b);vertex(cell.faces[i+2],c);if(ray.intersectTriangle(a,b,c,false,point)){const distance=point.sub(origin).dot(axis);crossings.push(distance);surfaceNormal.crossVectors(edgeA.copy(b).sub(a),edgeB.copy(c).sub(a)).normalize();if(surfaceNormal.dot(axis)>0)surfaceNormal.negate();surfaceSamples.push(distance,surfaceNormal.x,surfaceNormal.y,surfaceNormal.z,cell.materials[i/3])}}
   }
   crossings.sort((a,b)=>a-b);let n=0;for(let i=0;i<crossings.length;i++)if(!n||crossings[i]-crossings[n-1]>.015)crossings[n++]=crossings[i];crossings.length=n;
   for(let i=0;i+1<n;i+=2){const start=Math.max(back,crossings[i]),end=Math.min(back+length,crossings[i+1]);if(end-start<minimum)continue;
    let nearest=Infinity,materialIndex=0;for(let j=0;j<surfaceSamples.length;j+=5){const delta=Math.abs(surfaceSamples[j]-crossings[i]);if(delta<nearest){nearest=delta;surfaceNormal.set(surfaceSamples[j+1],surfaceSamples[j+2],surfaceSamples[j+3]);materialIndex=surfaceSamples[j+4]}}
    return {entry:origin.clone().addScaledVector(axis,start),point:origin.clone().addScaledVector(axis,start+Math.min(.18,(end-start)*.5)),depth:end-start,normal:surfaceNormal.clone(),materialIndex};
   }return null;
  }
  function intersectSweep(previousBlade,currentBlade,minimum=.28){
   if(!previousBlade)return intersect(currentBlade,minimum);
   const hiltTravel=previousBlade.hilt.distanceTo(currentBlade.hilt),tipTravel=previousBlade.tip.distanceTo(currentBlade.tip);
   // Discontinuous movement must not cut everything between unrelated poses.
   if(hiltTravel+tipTravel>17)return intersect(currentBlade,minimum);
   // At most 33 actual triangle queries. Normal cuts sample every 16 cm;
   // capped long cuts trade temporal resolution for a bounded mobile workload.
   const steps=Math.min(32,Math.max(1,Math.ceil(Math.max(hiltTravel,tipTravel)/.16)));
   beginQuery();
   for(let i=0;i<=steps;i++){
    const t=i/steps;sweepBlade.hilt.lerpVectors(previousBlade.hilt,currentBlade.hilt,t);sweepBlade.tip.lerpVectors(previousBlade.tip,currentBlade.tip,t);
    // Reuse this pose's CPU-deformed vertex cache and conservative bone cells.
    const hit=intersectBlade(sweepBlade,minimum);if(hit){hit.fraction=t;return hit}
   }return null;
  }
  function intersectPath(blades,minimum=.28){
   beginQuery();for(let i=0;i<blades.length;i++){const hit=intersectBlade(blades[i],minimum);if(hit){hit.sampleIndex=i;return hit}}return null;
  }
  function intersectMany(blades,minimum=.28){beginQuery();return blades.map(blade=>intersectBlade(blade,minimum))}
  return {intersect,intersectSweep,intersectPath,intersectMany,triangles:faces.length/3};
 }
 // Turn the chassis so a forward thrust from its shoulder-side weapon lane
 // reaches the target; keep the arm outside the chest and retain real armor contact.
 function thrustFacingOffset(lane,distance){return Number.isFinite(lane)&&Number.isFinite(distance)&&distance>.1?Math.asin(Math.max(-.8,Math.min(.8,lane/distance))):0}
 return {create,thrustFacingOffset};
});
