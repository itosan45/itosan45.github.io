/* Deterministic world-space movement and swept hull collision, independent of THREE. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RavenSpace=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),finite=(n,f=0)=>Number.isFinite(n)?n:f;
 const vec=v=>[0,1,2].map(i=>finite(v?.[i]));
 const add=(a,b,t=1)=>a.map((v,i)=>v+b[i]*t),sub=(a,b)=>a.map((v,i)=>v-b[i]);
 const axes=['X','Y','Z'];
 const STANDARD_BOOST_SPEED=75,RESPONSE_TIME=.08;
 function step(state={},input={},dt=0){
  dt=clamp(finite(dt),0,.08);const position=vec(state.position),velocity=vec(state.velocity),direction=vec(input.direction);
  let fuel=clamp(finite(state.fuel),0,100);const magnitude=Math.hypot(...direction),boost=!!input.boost&&!input.repair&&fuel>0&&magnitude>0;
  const speed=boost?STANDARD_BOOST_SPEED*clamp(finite(input.boostScale,1),.25,3):30*clamp(finite(input.moveScale,1),.25,3),blend=1-Math.exp(-dt/RESPONSE_TIME);
  for(let i=0;i<3;i++){const desired=!input.repair&&magnitude>0?direction[i]/magnitude*speed:0;velocity[i]+=(desired-velocity[i])*blend;position[i]+=velocity[i]*dt}
  fuel=clamp(fuel+(boost?-18*clamp(finite(input.fuelScale,1),.25,2):22)*dt,0,100);
  const limits=Array.isArray(input.limits)?input.limits:[[-155,155],[-80,160],[-300,150]];
  for(let i=0;i<3;i++){const bounded=clamp(position[i],...limits[i]);if(bounded!==position[i])velocity[i]=0;position[i]=bounded}
  return {position,velocity,fuel};
 }
 function intersection(from,to,box,pad=0){
  const delta=sub(to,from);let enter=0,exit=1,normal=[0,0,0],inside=true;
  for(let i=0;i<3;i++){
   const lo=box['min'+axes[i]]-pad,hi=box['max'+axes[i]]+pad;
   if(from[i]<lo||from[i]>hi)inside=false;
   if(Math.abs(delta[i])<1e-12){if(from[i]<lo||from[i]>hi)return null;continue}
   let near=(lo-from[i])/delta[i],far=(hi-from[i])/delta[i],sign=-1;
   if(near>far){[near,far]=[far,near];sign=1}
   if(near>=enter){enter=near;normal=[0,0,0];normal[i]=sign}
   exit=Math.min(exit,far);if(enter>exit)return null;
  }
  if(exit<0||enter>1)return null;
  return {t:enter,point:add(from,delta,enter),distance:Math.hypot(...delta)*enter,normal,inside};
 }
 function segmentBox(from,to,box,pad=0){const hit=intersection(vec(from),vec(to),box,Math.max(0,finite(pad)));return hit?{t:hit.t,point:hit.point,distance:hit.distance}:null}
 function resolve(position,previous,boxes=[],radius=3.3){
  radius=Math.max(0,finite(radius,3.3));let start=vec(previous),remaining=sub(vec(position),start);const epsilon=1e-4;
  // Recover spawn/reset positions inside hulls before sweeping the requested motion.
  for(let pass=0;pass<8;pass++){
   let pushed=false;
   for(const box of boxes){
    if(!axes.every((a,i)=>start[i]>box['min'+a]-radius&&start[i]<box['max'+a]+radius))continue;
    let best=Infinity,axis=0,value=0;
    axes.forEach((a,i)=>{for(const boundary of [box['min'+a]-radius-epsilon,box['max'+a]+radius+epsilon]){const distance=Math.abs(start[i]-boundary);if(distance<best){best=distance;axis=i;value=boundary}}});
    start[axis]=value;pushed=true;
   }
   if(!pushed)break;
  }
  for(let pass=0;pass<8&&Math.hypot(...remaining)>1e-9;pass++){
   const end=add(start,remaining);let nearest=null;
   for(const box of boxes){const hit=intersection(start,end,box,radius);if(hit&&hit.normal.some(Boolean)&&(!nearest||hit.t<nearest.t))nearest=hit}
   if(!nearest){start=end;remaining=[0,0,0];break}
   const normal=nearest.normal;if(!normal.some(Boolean))break;
   start=add(nearest.point,normal,epsilon);remaining=remaining.map(v=>v*(1-nearest.t));
   const into=remaining.reduce((n,v,i)=>n+v*normal[i],0);if(into<0)remaining=add(remaining,normal,-into);
  }
  return start;
 }
 return Object.freeze({step,segmentBox,resolve,STANDARD_BOOST_SPEED,RESPONSE_TIME});
});
