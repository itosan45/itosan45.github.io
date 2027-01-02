// Imported hand coordinates: +Y runs from wrist to fingers, Z runs across
// the knuckles, and X is palm depth. Left/right geometry mirrors X.
export function gripBasisColumns(blade=false){
 return blade?[[0,-1,0],[0,0,1],[-1,0,0]]:[[0,0,-1],[-1,0,0],[0,1,0]];
}
export function curlFinger(point,{base,radius,center,sign}){
 if(point[1]<=base)return point.slice();
 const angle=Math.min(2.8,(point[1]-base)/radius),turn=-sign*angle,offset=point[0]-center;
 return[center+sign*radius*(1-Math.cos(angle))+offset*Math.cos(turn),base+radius*Math.sin(angle)+offset*Math.sin(turn),point[2]];
}
export function closeHandGeometry(T,skin){
 const geometry=skin.geometry;
 // glTF attributes can share an interleaved byte buffer with joint/weight data.
 // Detach every attribute that this edit writes before touching vertex positions.
 for(const name of ['position','normal','tangent']){const attr=geometry.getAttribute(name);if(!attr)continue;const values=new Float32Array(attr.count*attr.itemSize);for(let i=0;i<attr.count;i++)for(let k=0;k<attr.itemSize;k++)values[i*attr.itemSize+k]=attr[['getX','getY','getZ','getW'][k]](i);geometry.setAttribute(name,new T.Float32BufferAttribute(values,attr.itemSize));}
 const positions=geometry.getAttribute('position'),indices=geometry.getAttribute('skinIndex'),weights=geometry.getAttribute('skinWeight'),axes=['getX','getY','getZ','getW'],profiles={};
 for(const side of ['Right','Left']){
  const hand=skin.skeleton.getBoneByName(side+'Hand'),boneIndex=skin.skeleton.bones.indexOf(hand);
  const toHand=skin.skeleton.boneInverses[boneIndex].clone().multiply(skin.bindMatrix),toMesh=toHand.clone().invert(),vertices=[],bounds=new T.Box3();
  for(let i=0;i<positions.count;i++){
   let weight=0;for(let k=0;k<4;k++)if(indices[axes[k]](i)===boneIndex)weight+=weights[axes[k]](i);
   if(weight<=.65)continue;
   const p=new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(toHand);vertices.push({i,p});bounds.expandByPoint(p);
  }
  if(vertices.length<12)continue;
  const size=bounds.getSize(new T.Vector3()),mid=bounds.getCenter(new T.Vector3()),base=bounds.min.y+size.y*.58,radius=size.y*.16,sign=side==='Right'?-1:1;
  const knuckles=vertices.filter(v=>Math.abs(v.p.y-base)<size.y*.07);
  const center=knuckles.length?knuckles.reduce((sum,v)=>sum+v.p.x,0)/knuckles.length:mid.x;
  const profile={base,radius,center,sign};let changed=0;
  for(const {i,p}of vertices){if(p.y<=base)continue;const curled=curlFinger(p.toArray(),profile);p.fromArray(curled).applyMatrix4(toMesh);positions.setXYZ(i,p.x,p.y,p.z);changed++}
  profiles[side]={...profile,point:new T.Vector3(center+sign*radius,base,mid.z),vertices:changed,bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()}};
 }
 positions.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
 if(geometry.hasAttribute('tangent'))geometry.computeTangents();
 return profiles;
}
