/* Small deterministic helpers shared by missile combat and its contract tests. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.RavenMissiles=api;
}(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 function normalize(v){const m=Math.hypot(v[0],v[1],v[2]);return m>1e-9?v.map(x=>x/m):[0,0,-1]}
 function steer(current,desired,maxTurn){
  const a=normalize(current),b=normalize(desired),dot=Math.max(-1,Math.min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])),angle=Math.acos(dot);
  if(angle<=maxTurn||angle<1e-8)return b;
  const t=Math.max(0,maxTurn)/angle,s=Math.sin(angle);
  // Target straight behind (ChatGPT audit 2026-11-30): the lerp of opposite vectors kept the missile flying straight. Turn
  // maxTurn toward any perpendicular instead (up-biased so the choice is stable frame to frame).
  if(Math.abs(s)<1e-8){const ref=Math.abs(a[1])<.9?[0,1,0]:[1,0,0],d=ref[0]*a[0]+ref[1]*a[1]+ref[2]*a[2],p=normalize([ref[0]-a[0]*d,ref[1]-a[1]*d,ref[2]-a[2]*d]),c=Math.cos(maxTurn),n=Math.sin(maxTurn);return normalize([a[0]*c+p[0]*n,a[1]*c+p[1]*n,a[2]*c+p[2]*n])}
  const wa=Math.sin((1-t)*angle)/s,wb=Math.sin(t*angle)/s;
  return normalize([a[0]*wa+b[0]*wb,a[1]*wa+b[1]*wb,a[2]*wa+b[2]*wb]);
 }
 function blastDamage(damage,distance,radius){
  if(!(damage>0)||!(radius>0)||!(distance>=0)||distance>=radius)return 0;
  return Math.round(damage*(1-distance/radius));
 }
 return Object.freeze({steer,blastDamage});
}));
