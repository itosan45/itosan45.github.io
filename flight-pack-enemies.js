/* Existing ranged enemies equipped for continuous ground-theatre flights. */
(function(){
 'use strict';
 function packPoint(u){const mount=u.g.userData.skinnedLegion?.equipment?.high_mobility_vernier;u.g.updateMatrixWorld(true);return mount?mount.getWorldPosition(new V()):u.g.localToWorld(new V(0,5,2.5))}
 function configure(u,record){if(!record.flightPack||isSpace()||u.isAce)return;u.flightPack=true;u.booster='high_mobility_vernier';u.dualWield=false;u.loadout=[0,4];u.parts.pack={hp:140,max:140,nodes:[]};legionRigModule.attachEquipment(u);const mount=u.g.userData.skinnedLegion?.equipment?.high_mobility_vernier;if(mount)u.parts.pack.nodes=[mount];const floor=RavenFlight.supportAt(u.g.position.x,u.g.position.z,Infinity,worldColliders);u.g.position.y=floor+EnemyFlight.config.height;u.flightState={...EnemyFlight.fresh({floor,altitude:u.g.position.y}),mode:'hover',powered:true};u.flightOrigin=u.anchor.clone();}
 function mobility(u,dt,allowed){
  const floor=RavenFlight.supportAt(u.g.position.x,u.g.position.z,u.g.position.y,worldColliders),previous=u.flightState||EnemyFlight.fresh({floor,altitude:u.g.position.y}),engaged=u.parts.pack.hp>0;
  const next=EnemyFlight.step({...previous,altitude:u.g.position.y},{engaged,sustained:true,disabled:u.parts.pack.hp<=0,floor},dt);u.flightState=next;u.g.position.y=next.altitude;
  if(next.powered&&!previous.powered)sfx('boost',u.g.position);if(next.grounded&&!previous.grounded)sfx('land',u.g.position);
  return {hover:!next.grounded,jumping:!next.grounded};
 }
 function guide(u,forward,side,dist,move){const cfg=EnemyFlight.config;if(dist>cfg.rangeMax)move.add(forward);if(dist<cfg.rangeMin)move.addScaledVector(forward,-1);if(!u.flightState?.grounded)move.addScaledVector(side,Math.sin(time*.7+u.phase)*.6);const home=u.flightOrigin.clone().sub(u.g.position).setY(0);if(home.length()>cfg.leash)move.copy(home.normalize());u.state=u.parts.pack.hp<=0?'PACK LOST':u.flightState?.mode==='grounded'?'RECHARGE':'AIR ATTACK';return u.flightState?.grounded?9:cfg.horizontalSpeed;}
 function rayHit(u,ray,maxDistance=Infinity){if(!u.flightPack||u.parts.pack.hp<=0)return null;const sphere=new THREE.Sphere(packPoint(u),1.8),point=sphere.containsPoint(ray.origin)?ray.origin.clone():ray.intersectSphere(sphere,new V());if(!point)return null;const distance=point.distanceTo(ray.origin);return distance<=maxDistance?{u,part:'pack',point,distance}:null;}
 window.FlightPackEnemies={configure,mobility,guide,packPoint,rayHit};
})();
