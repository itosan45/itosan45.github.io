/* Ground enemy flight packs. Pure world-space foot height; scene/input ownership stays with the caller. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.EnemyFlight=factory()})(globalThis,function(){
 'use strict';
 const config=Object.freeze({height:20,minHeight:12,maxHeight:28,hoverSeconds:7,rechargeSeconds:4,launchFuel:90,maxFuel:100,rangeMin:70,rangeMax:120,horizontalSpeed:12,leash:160});
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),number=(v,fallback)=>Number.isFinite(v)?v:fallback;
 function fresh(options={}){
  const floor=number(options.floor,0),altitude=Math.max(floor,number(options.altitude,floor)),grounded=altitude<=floor+.001;
  return {altitude,velocity:0,fuel:clamp(number(options.fuel,100),0,100),mode:grounded?'grounded':'descent',powered:false,grounded,disabled:!!options.disabled,groundTime:grounded?config.rechargeSeconds:0,hoverTime:0};
 }
 function step(state,input={},dt=0){
  const s={...state},elapsed=clamp(number(dt,0),0,.08);if(!elapsed)return s;
  s.disabled=!!(s.disabled||input.disabled);
  const sustained=!!input.sustained&&!s.disabled;
  if(sustained)s.fuel=config.maxFuel;
  const engaged=!!input.engaged&&!input.inactive&&!s.disabled,height=clamp(number(input.height,config.height),config.minHeight,config.maxHeight);
  // Small bounded substeps preserve flight/landing timing across 30/60 Hz without a stored clock.
  for(let left=elapsed;left>1e-9;){const h=Math.min(left,1/120);left-=h;
   // A support surface above the current feet is a wall, never an elevator.
   const floor=Math.min(number(input.floor,0),s.altitude),before=s.altitude;
   s.powered=false;
   if(s.mode==='grounded'&&s.altitude>floor+.001){s.mode='descent';s.grounded=false;s.groundTime=0}
   if(s.mode==='grounded'){
    s.velocity=0;s.grounded=true;s.groundTime+=h;
    if(!s.disabled)s.fuel=Math.min(config.maxFuel,s.fuel+18*h);
    if(!engaged||(!sustained&&(s.groundTime+1e-9<config.rechargeSeconds||s.fuel+1e-9<config.launchFuel)))continue;
    s.mode='takeoff';s.grounded=false;s.hoverTime=0;
   }
   if(!engaged||s.fuel<=0)s.mode='descent';
   if(sustained&&engaged&&s.mode==='descent'){s.mode='takeoff';s.grounded=false}
   if(!sustained&&s.mode==='hover'){s.hoverTime+=h;if(s.hoverTime>=config.hoverSeconds)s.mode='descent'}
   const powered=engaged&&s.fuel>0;
   if(s.mode==='takeoff'||s.mode==='hover'){
    const desired=clamp((floor+height-s.altitude)*2.5,-6,12),change=clamp(desired-s.velocity,-18*h,18*h);
    s.velocity+=change;s.powered=powered;s.fuel=Math.max(0,s.fuel-(s.mode==='takeoff'?12:8)*h);
    if(s.mode==='takeoff'&&Math.abs(floor+height-s.altitude)<.6&&Math.abs(s.velocity)<2)s.mode='hover';
   }else if(powered){
    s.velocity+=clamp(-6-s.velocity,-12*h,12*h);s.powered=true;s.fuel=Math.max(0,s.fuel-3*h);
   }else s.velocity=Math.max(-24,s.velocity-18*h);
   s.altitude+=s.velocity*h;
   if(s.velocity<=0&&before>=floor&&s.altitude<=floor){s.altitude=floor;s.velocity=0;s.mode='grounded';s.grounded=true;s.powered=false;s.groundTime=0;s.hoverTime=0}
  }
  return s;
 }
 return Object.freeze({fresh,step,config});
});
