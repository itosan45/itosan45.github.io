/* Player flight uses world-space foot height. No rendering or input dependencies. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.RavenFlight=factory()})(globalThis,function(){
 const gravity=30,thrust=44,maxRise=28,maxHeight=100;
 const landingKinds=new Set(['city','rock','wall','hangar','command','fuel','tower']);
 // A collider may carry a sloped top (slopePerZ: height change per unit z, anchored at slopeAtZ/slopeHeight),
 // e.g. the tilted foundry skylights. height/maxY stay the highest point for other consumers.
 function heightAt(c,z){return c.slopePerZ?c.slopeHeight+c.slopePerZ*(Math.max(c.minZ,Math.min(c.maxZ,z))-c.slopeAtZ):c.height}
 function supportAt(x,z,maxY,colliders){let h=colliders?.terrain?.height(x,z)??0;for(const c of colliders){if(c.terrain||c.walkable===false||!(c.walkable===true||landingKinds.has(c.kind))||x<c.minX||x>c.maxX||z<c.minZ||z>c.maxZ)continue;const top=heightAt(c,z);if(top<=maxY+.08)h=Math.max(h,top)}return h}
 function step(state,input,dt,colliders=[]){
  dt=Math.max(0,Math.min(dt,.08));let y=state.altitude,v=state.velocity,fuel=state.fuel;const floor=supportAt(input.x,input.z,y,colliders);let grounded=y<=floor+.08&&v<=0,landed=false;
  if(grounded){y=floor;v=0}
  if(input.jump&&grounded&&!input.repair){v=fuel>15&&!input.hot?23:18;if(fuel>15&&!input.hot)fuel-=15;grounded=false}
  const powered=!!input.boost&&!input.hot&&!input.repair&&fuel>1;
  // 2026-11-07 user (air combat, option B): with the flight unit the machine holds its height. Boosting climbs, letting go hovers on the
  // fans (slow fuel drain, a gentle sink), and only an empty tank brings it down; the ceiling is higher.
  const unit=!!input.flightUnit,ceiling=unit?160:maxHeight;
  if(!grounded&&unit){const burnRate=13*(input.fuelScale||1),burn=powered?Math.min(fuel,burnRate*dt):0;fuel-=burn;const hovering=!powered&&fuel>.5;if(hovering)fuel=Math.max(0,fuel-3.5*dt);
   v=hovering?v+(-1.6-v)*Math.min(1,dt*3):Math.max(-55,Math.min(maxRise,v-gravity*.55*dt+thrust*1.15*(dt?burn/burnRate:0)));const previous=y;y=Math.max(0,Math.min(ceiling,y+v*dt));if(y>=ceiling&&v>0)v=0;
   const landing=supportAt(input.x,input.z,previous,colliders);if(v<=0&&y<=landing){y=landing;v=0;grounded=true;landed=true}}
  else if(!grounded){const burnRate=24*(input.fuelScale||1),burn=powered?Math.min(fuel,burnRate*dt):0;fuel-=burn;v=Math.max(-55,Math.min(maxRise,v-gravity*dt+thrust*(dt?burn/burnRate:0)));const previous=y;y=Math.max(0,Math.min(maxHeight,y+v*dt));if(y>=maxHeight&&v>0)v=0;
   const landing=supportAt(input.x,input.z,previous,colliders);if(v<=0&&y<=landing){y=landing;v=0;grounded=true;landed=true}
  }else{fuel=Math.max(0,Math.min(100,fuel+(powered?-28*(input.fuelScale||1):18)*dt))}
  return {altitude:y,velocity:v,fuel,grounded,groundHeight:grounded?y:floor,landed,powered};
 }
 function slide(position,previous,colliders,radius,resolve){
  if(colliders?.terrain){const p=colliders.terrain.slide(position,previous,radius);position=[p[0],position[1],p[2]]}
  const boxes=[],pad=Math.max(0,Number.isFinite(radius)?radius:3.3),margin=pad+.01;
  const minX=Math.min(position[0],previous[0])-margin,maxX=Math.max(position[0],previous[0])+margin,minZ=Math.min(position[2],previous[2])-margin,maxZ=Math.max(position[2],previous[2])+margin;
  // Inside recovery can move farther than the requested segment. Keep every hull
  // in that case; otherwise sliding along axis-aligned faces stays in this envelope.
  let recover=false;for(const c of colliders)if(position[1]<heightAt(c,position[2])-.05&&previous[0]>c.minX-pad&&previous[0]<c.maxX+pad&&previous[2]>c.minZ-pad&&previous[2]<c.maxZ+pad){recover=true;break}
  for(const c of colliders){if(c.terrain||position[1]>=heightAt(c,position[2])-.05)continue;if(!recover&&(maxX<c.minX||minX>c.maxX||maxZ<c.minZ||minZ>c.maxZ))continue;boxes.push({minX:c.minX,maxX:c.maxX,minZ:c.minZ,maxZ:c.maxZ,minY:-10000,maxY:10000})}
  const p=resolve([position[0],0,position[2]],[previous[0],0,previous[2]],boxes,radius);return [p[0],position[1],p[2]];
 }

 // Sweep a padded camera from the player's shoulder to its desired position.
 // Slab intersection uses numbers only; no geometry/raycast allocations per hull.
 function cameraPosition(pivot,desired,colliders,pad=.7){
  const delta=desired.map((v,i)=>v-pivot[i]);let limit=1;
  for(const c of colliders){
   const bottom=(c.minY??0)-pad,top=(c.maxY??c.height)+pad;
   if(pivot[0]>=c.minX-pad&&pivot[0]<=c.maxX+pad&&pivot[1]>=bottom&&pivot[1]<=top&&pivot[2]>=c.minZ-pad&&pivot[2]<=c.maxZ+pad)continue;
   let near=0,far=limit;
   for(let i=0;i<3&&near<=far;i++){const low=i===0?c.minX-pad:i===1?bottom:c.minZ-pad,high=i===0?c.maxX+pad:i===1?top:c.maxZ+pad;if(Math.abs(delta[i])<1e-9){if(pivot[i]<low||pivot[i]>high)far=-1;continue}let a=(low-pivot[i])/delta[i],b=(high-pivot[i])/delta[i];if(a>b){const swap=a;a=b;b=swap}near=Math.max(near,a);far=Math.min(far,b)}
   if(near<=far&&near>=0&&near<=limit)limit=Math.max(0,near-.005);
  }
  return pivot.map((v,i)=>v+delta[i]*limit);
 }
 return {step,supportAt,heightAt,slide,cameraPosition,constants:{gravity,thrust,maxRise,maxHeight}};
});
