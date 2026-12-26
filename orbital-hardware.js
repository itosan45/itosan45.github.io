/* Original orbital utility hardware. Pressure shells, docking collars and connected
 * thermal/power arrays follow inspected ISS structure; carrier palette follows
 * docs/concepts/2026-10-21-sortie-craft.png. Hero hulls are replaceable fallbacks. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.OrbitalHardware=api})(typeof window==='undefined'?globalThis:window,function(){
 function create(T,kind){
  if(!['supply','relay','transport','core'].includes(kind))throw Error('Unknown orbital hardware kind: '+kind);
  const root=new T.Group();root.name='Orbital '+kind+(kind==='transport'||kind==='core'?' fallback':'');root.userData.systems=['pressure','docking','radiator','power','attitude-control'];root.userData.heroFallback=kind==='transport'||kind==='core';
  const gs=new Set(),ms=new Set(),batches=new Map();
  const g=x=>(gs.add(x),x),m=(color,metalness=.3)=>{const x=new T.MeshStandardMaterial({color,metalness,roughness:.62});ms.add(x);return x};
  const box=g(new T.BoxGeometry(1,1,1)),cyl=g(new T.CylinderGeometry(1,1,1,12)),ring=g(new T.TorusGeometry(1,.12,5,16)),bell=g(new T.CylinderGeometry(.55,1,1,12,1,true)),sphere=g(new T.SphereGeometry(1,12,8));
  const mat={shell:m(0xa6b3bd),armor:m(0x51677a),dark:m(0x263d50),edge:m(0xd2d9d8),gold:m(0xd0a459),solar:m(0x294969,.1),thermal:m(0x909eaa,.15)};
  const amber=new T.MeshBasicMaterial({color:0xffbe6e});ms.add(amber);mat.amber=amber;
  const dummy=new T.Object3D();
  function part(geo,material,p,s,q){const key=geo.uuid+material.uuid;if(!batches.has(key))batches.set(key,{geo,material,items:[]});dummy.position.set(...p);dummy.scale.set(...s);dummy.quaternion.copy(q||new T.Quaternion());dummy.updateMatrix();batches.get(key).items.push(dummy.matrix.clone())}
  const b=(p,s,material='armor')=>part(box,mat[material],p,s);
  const axis=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2);
  const tube=(p,r,length,material='shell')=>part(cyl,mat[material],p,[r,length,r],axis);
  const collar=(z,r)=>{part(ring,mat.edge,[0,0,z],[r,r,r]);part(ring,mat.dark,[0,0,z+.15],[r*.8,r*.8,r*.8]);for(let i=0;i<8;i++){const a=i*Math.PI/4;b([Math.cos(a)*r,Math.sin(a)*r,z],[.3,.3,.55],'gold')}};
  function bar(a,c,r=.1,material='edge'){const av=new T.Vector3(...a),cv=new T.Vector3(...c),d=cv.sub(av);part(cyl,mat[material],av.addScaledVector(d,.5).toArray(),[r,d.length(),r],new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()))}
  function array(x,z,width,height,solar=false){
   bar([0,0,z],[x,0,z],.16,'dark');
   b([x,0,z],[width,height,.18],solar?'solar':'thermal');
   for(const s of [-1,1]){b([x+s*width/2,0,z-.12],[.12,height,.22],'edge');b([x,s*height/2,z-.12],[width,.12,.22],'edge')}
   for(let i=1;i<5;i++)b([x-width/2+width*i/5,0,z-.14],[.045,height,.08],solar?'gold':'dark');
   for(let i=1;i<4;i++)b([x,-height/2+height*i/4,z-.14],[width,.04,.08],solar?'edge':'dark');
   bar([Math.sign(x)*1.1,-1,z],[x,-height*.35,z],.08,'gold');
  }
  if(kind==='supply'||kind==='relay'){
   const supply=kind==='supply',length=supply?7:4,r=supply?2.1:1.4;
   tube([0,0,0],r,length);part(sphere,mat.shell,[0,0,-length/2],[r,r,.6]);
   for(const z of [-length/2+.4,0,length/2-.4]){part(ring,mat.dark,[0,0,z],[r*1.02,r*1.02,.7]);for(const s of [-1,1])b([s*r*.85,0,z],[.4,1.7,.7],'armor')}
   tube([0,0,-length/2-.6],1.1,.9,'dark');collar(-length/2-1.2,1.25);
   // Dark recessed docking aperture remains visibly open; never a medical awning.
   tube([0,0,-length/2-.7],.87,.15,'dark');
   for(const s of [-1,1])array(s*(supply?5:4.8),0,supply?3.6:3.9,supply?5:7,!supply);
   for(const s of [-1,1]){tube([s*r*.72,s*r*.72,length/2+.3],.32,.9,'dark');b([s*r*.72,s*r*.72,length/2+.78],[.25,.25,.1],'amber')}
   if(!supply){
    bar([0,1,0],[0,4,0],.12,'gold');part(ring,mat.edge,[0,4,-.4],[1.3,1.3,.5]);bar([-1,4,-.4],[1,4,-.4],.06);bar([0,3,-.4],[0,5,-.4],.06);bar([0,4,-.4],[0,4,-1.5],.08,'gold');part(sphere,mat.amber,[0,4,-1.5],[.17,.17,.17]);
    b([0,-1.6,0],[1.7,.7,2],'dark');
   }else{for(const x of [-.9,.9])b([x,1.8,0],[.6,.6,4],'gold');}
  }else{
   const core=kind==='core',r=core?5.2:3.2,length=core?16:22;
   tube([0,0,0],r,length,'armor');tube([0,0,0],r*.82,length+.5,'shell');
   for(const z of [-length*.42,-length*.14,length*.14,length*.42]){part(ring,mat.edge,[0,0,z],[r,r,.8]);for(let i=0;i<8;i++){const a=i*Math.PI/4;b([Math.cos(a)*r*.95,Math.sin(a)*r*.95,z],[1,.7,2],'armor')}}
   tube([0,0,-length/2-.7],r*.6,1.4,'dark');collar(-length/2-1.5,r*.55);
   for(const s of [-1,1]){
    array(s*(core?10:7),0,core?7:5,core?13:9,false);
    if(core)array(s*10,7,7,8,true);
    for(const y of [-1.9,1.9]){tube([s*r*.55,y,length/2+.5],core?1.1:.9,1.5,'dark');part(bell,mat.edge,[s*r*.55,y,length/2+1.5],[core?1.2:1,2,core?1.2:1],axis)}
    for(const z of [-5,5])b([s*r,0,z],[.7,1.8,.8],'gold');
   }
   if(core){tube([0,0,0],r*.5,length+5,'shell');collar(-length/2-3,r*.45);bar([0,r,3],[0,r+5,3],.15,'dark');part(ring,mat.edge,[0,r+4,3],[2,2,.6]);}
  }
  for(const batch of batches.values()){const mesh=new T.InstancedMesh(batch.geo,batch.material,batch.items.length);batch.items.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.name='connected orbital '+kind+' assembly';root.add(mesh)}
  const center=new T.Box3().setFromObject(root).getCenter(new T.Vector3());for(const child of root.children)child.position.sub(center);
  let disposed=false;return {root,dispose(){if(disposed)return;disposed=true;root.removeFromParent();root.traverse(o=>{if(o.isInstancedMesh)o.dispose()});for(const x of gs)x.dispose();for(const x of ms)x.dispose();root.clear();batches.clear()}};
 }
 return {create};
});
