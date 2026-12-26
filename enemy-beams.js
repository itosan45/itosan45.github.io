/* Enemy beam tiers (2026-11-09 user: "beams in three tiers: the ordinary beam-rifle shot, a charged shot, and the large beam bosses fire";
   enemy snipers should fire charged shots and the warships' main guns should look at least as big as the player's charged beam).
   Tier 1 (ordinary) stays in enemy-weapons.js. This module runs tier 2 (charge: enemy snipers) and tier 3 (heavy: warship main guns and
   other large guns) with ChargeBeam visuals in enemy colours, created once and pooled (no per-shot geometry).
   A shot: the light gathers at the muzzle for `duration` seconds while the gun tracks its target; the aim locks `lock` seconds before it
   fires (that is the window to dodge); then the beam burns from the muzzle to the first obstacle and hits whoever is inside its radius. */
(function(root){
 'use strict';
 const PALETTES={
  charge:{colors:{core:0xfff0f2,glow:0xff4060,after:0xd82a48,orb:0xffd0d8,halo:0xff5070,motes:0xffd0dc,mouth:0xffc8d0,ribbon:[0xff5a78,0xffe8ee]},scale:1,life:.5},
  heavy:{colors:{core:0xfff6e6,glow:0xff9a3c,after:0xff6a28,orb:0xffe2b8,halo:0xffa040,motes:0xffdcaa,mouth:0xffd2a0,ribbon:[0xffb060,0xfff2dc]},scale:2.0,life:.95}
 };
 let pools=null,active=[];
 function init(T,scene,fx){
  if(pools||!root.ChargeBeam)return !!pools;
  const coarse=typeof coarseDeviceGlobal!=='undefined'&&!!coarseDeviceGlobal;
  pools={charge:[],heavy:[]};
  for(const [tier,n] of [['charge',coarse?2:3],['heavy',coarse?2:3]])for(let i=0;i<n;i++)pools[tier].push({fx:root.ChargeBeam.create(T,scene,fx,PALETTES[tier]),busy:false});
  return true;
 }
 // Start a shot. spec: {tier, owner, muzzle:()=>Vector3|null, aim:()=>Vector3|null, duration, lock, damage, radius, range, ignoreId, onFire(a,b), onHit(victimPoint segment test is done by the caller via hits())}
 function start(spec){
  if(!pools)return false;const slot=pools[spec.tier]?.find(s=>!s.busy);if(!slot)return false;
  slot.busy=true;const shot={...spec,slot,t:0,fired:false,aimPoint:null,dir:null};active.push(shot);return true;
 }
 const busy=owner=>active.some(s=>s.owner===owner&&!s.fired);
 function cancel(shot){shot.slot.fx.charge(null,null,0,0);shot.cancelled=true}
 function tick(dt){
  if(!pools)return;
  for(const tier in pools)for(const s of pools[tier])s.fx.tick(dt);
  for(let i=active.length-1;i>=0;i--){const s=active[i];
   if(s.fired){if(!s.slot.fx.active()){s.slot.busy=false;active.splice(i,1)}continue}
   if(s.owner&&(s.owner.dead||s.owner.disabledGun?.())){cancel(s);s.slot.busy=false;active.splice(i,1);continue}
   const muzzle=s.muzzle();if(!muzzle){cancel(s);s.slot.busy=false;active.splice(i,1);continue}
   s.t+=dt;const k=Math.min(1,s.t/s.duration);
   if(!s.aimPoint||s.t<s.duration-(s.lock??.35)){const p=s.aim();if(p)s.aimPoint=p.clone()}
   if(!s.aimPoint){cancel(s);s.slot.busy=false;active.splice(i,1);continue}
   const dir=s.aimPoint.clone().sub(muzzle);if(dir.lengthSq()<1e-6)dir.set(0,0,-1);dir.normalize();
   s.slot.fx.charge(muzzle,dir,k,dt);s.onCharge?.(muzzle,dir,k,s.t>=s.duration-(s.lock??.35));
   if(s.t>=s.duration){let end=muzzle.clone().addScaledVector(dir,s.range||600);end=s.clip?.(muzzle,end)||end;s.fired=true;s.slot.fx.fire(muzzle,end,1,s.fleet===true);s.onFire?.(muzzle,end,dir)}
  }
 }
 function reset(){if(!pools)return;for(const tier in pools)for(const s of pools[tier]){s.busy=false;s.fx.reset()}active=[]}
 function state(){return {ready:!!pools,active:active.length,charging:active.filter(s=>!s.fired).length,pool:pools?{charge:pools.charge.length,heavy:pools.heavy.length}:null}}
 // Closest distance from point p to segment a-b (all Vector3).
 function distanceToSegment(p,a,b){const ab=b.clone().sub(a),t=Math.max(0,Math.min(1,p.clone().sub(a).dot(ab)/(ab.lengthSq()||1)));return a.clone().addScaledVector(ab,t).distanceTo(p)}
 root.EnemyBeams={PALETTES,init,start,busy,tick,reset,state,distanceToSegment};
})(typeof window!=='undefined'?window:globalThis);
