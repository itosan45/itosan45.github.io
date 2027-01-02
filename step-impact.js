/* Weight of a footstep and a landing (2026-11-21, board task 1 "踏み込みの揺れ"). One table for every frame so the player,
   wingmen and enemies feel the same weight. Pure numbers, no DOM: index.html reads them, tests/step-impact.cjs checks them.
   - weight: 0 light (kestrel, lynx), 1 standard, 2 heavy (support, bastion, grendel, black heavy, aces), 3 giant (mole).
   - step(): camera dip (m), screen shake and dust size for one stride, fading with distance (nothing past `reach`).
   - land(): camera shake and dip for the player's own landing from a fall speed. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.StepImpact=factory()})(globalThis,function(){
 'use strict';
 const WEIGHT={kestrel:0,lynx:0,standard:1,reclaimed:1,support:2,bastion:2,grendel:2,black_heavy:2,mole:3};
 const STEP=[{dip:0,shake:0,dust:0,volume:.8},{dip:.025,shake:0,dust:0,volume:1},{dip:.15,shake:.12,dust:1,volume:1.25},{dip:.22,shake:.22,dust:1.4,volume:1.5}];
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 function weight(u){if(!u)return 1;if(u.isAce||u.blackHeavy||u.g?.userData?.blackHeavy)return Math.max(2,WEIGHT[u.frame]??2);return WEIGHT[u.frame]??1}
 // own: the player's own step (full weight, a little less dip than a giant next to you); distance: metres to the player
 function step(w,own,distance=0){const s=STEP[clamp(w|0,0,3)],reach=w>=3?70:45,k=own?1:clamp(1-distance/reach,0,1);
  return {dip:s.dip*k*(own?.8:1),shake:s.shake*k*(own?.6:1),dust:s.dust,volume:s.volume,near:k>0}}
 // fallSpeed in m/s; heavier frames land harder
 function land(fallSpeed,w=1){const k=clamp((fallSpeed-12)/40,.3,1)*(1+.18*(clamp(w|0,0,3)-1));return {k,shake:.25+.45*k,dip:k}}
 return Object.freeze({WEIGHT,weight,step,land});
});
