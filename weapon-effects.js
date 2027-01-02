/* Shared brass ejection used by the game and the standalone weapon QA viewer. */
(function(root){
 'use strict';
 function eject(THREE,scene,effects,origin,forward,right){
  while(effects.filter(e=>e.casing).length>=18){const i=effects.findIndex(e=>e.casing);if(i<0)break;const old=effects.splice(i,1)[0];scene.remove(old.m);old.m.geometry.dispose();old.m.material.dispose()}
  const material=new THREE.MeshStandardMaterial({color:0xc69a45,metalness:.82,roughness:.28,transparent:true,opacity:1});
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.14,7),material);mesh.name='ejected-brass-casing';
  const up=new THREE.Vector3(0,1,0),axis=right.clone().multiplyScalar(.76).addScaledVector(up,.28).normalize();
  mesh.position.copy(origin).addScaledVector(forward,-.65).addScaledVector(right,.18).addScaledVector(up,.22);mesh.quaternion.setFromUnitVectors(up,axis);scene.add(mesh);
  effects.push({m:mesh,v:right.clone().multiplyScalar(3.2).addScaledVector(up,2.5).addScaledVector(forward,-.65),life:.95,max:.95,casing:true,spin:8+Math.random()*7,bounce:true});
  return mesh;
 }
 function advance(e,dt){
  e.v.y-=12*dt;e.m.position.addScaledVector(e.v,dt);e.m.rotation.x+=dt*e.spin;e.m.rotation.z+=dt*e.spin*.73;
  if(e.m.position.y<.08){e.m.position.y=.08;if(e.bounce&&Math.abs(e.v.y)>.75){e.v.y=Math.abs(e.v.y)*.26;e.v.x*=.68;e.v.z*=.68;e.bounce=false}else e.v.y=0}
  e.m.material.opacity=Math.min(1,e.life/.2);
 }
 root.WeaponEffects={eject,advance};
})(globalThis);
