/* Deterministic support planning; no renderer, storage or combat side effects. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.RavenSupport=factory()})(globalThis,function(){
 'use strict';
 const range=180,radius=14,cooldown=35;
 // 戦域を広げる前の既定の範囲。境界を渡さない呼び出し（と古い試験）のために残す。ゲームは戦域の実際の境界（arena()）を渡す（B57）。
 const legacy=Object.freeze({x:[-160,160],z:[-310,160]});
 const fresh=()=>({ammo:2,cooldown:0,serial:0});
 const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
 const area=b=>b&&Array.isArray(b.x)&&Array.isArray(b.z)&&[b.x[0],b.x[1],b.z[0],b.z[1]].every(Number.isFinite)&&b.x[0]<b.x[1]&&b.z[0]<b.z[1]?b:legacy;
 function plan(state,origin,point,bounds){
  const B=area(bounds);
  if(!valid(origin)||!valid(point)||point.x<B.x[0]||point.x>B.x[1]||point.z<B.z[0]||point.z>B.z[1])return {ok:false,error:'invalid_point'};
  if(Math.hypot(point.x-origin.x,point.z-origin.z)>range)return {ok:false,error:'out_of_range'};
  if(state.ammo<=0)return {ok:false,error:'empty'};
  if(state.cooldown>0)return {ok:false,error:'cooldown'};
  const impacts=Array.from({length:6},(_,i)=>{const angle=i*Math.PI/3;return {x:Math.max(B.x[0],Math.min(B.x[1],point.x+Math.cos(angle)*3.5)),z:Math.max(B.z[0],Math.min(B.z[1],point.z+Math.sin(angle)*3.5)),delay:.8+i*.14}});
  return {ok:true,next:{ammo:state.ammo-1,cooldown,serial:state.serial+1},impacts};
 }
 const advance=(s,dt)=>({...s,cooldown:Math.max(0,s.cooldown-(Number.isFinite(dt)?Math.max(0,dt):0))});
 return Object.freeze({fresh,plan,advance,range,radius});
});
