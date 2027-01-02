/* Weight of being hit (2026-11-21, board task B "被弾したときの手応え"). One table for every frame so a hit on a
   heavy machine shakes harder than a hit on a light one, and a part that breaks throws sparks and debris.
   Pure numbers, no DOM: index.html reads them, tests/hit-feedback.cjs checks them.
   - weight: 0 light (kestrel, lynx), 1 standard, 2 heavy (support, bastion, grendel, black heavy, aces), 3 giant (mole).
     The table is identical to StepImpact.WEIGHT; tests assert the two never drift apart.
   - hit(): camera shake and hit-stop for a follow-up hit on a downed / broken machine (damage() in index.html).
     Standard (w1) keeps today's values exactly; heavier victims shake harder and stop play a beat longer.
   - partBreak(): the instant a part breaks (hitPart() in index.html). Sparks come from the effect-pool burst,
     debris from Blasts.explode: blastSize is 0.8 or more for every weight so ExplosionSprites.plan() always
     yields at least 2 debris chunks. Standard (w1) keeps today's burst (12 sparks, scale 0.4) and adds the blast. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.HitFeedback=factory()})(globalThis,function(){
 'use strict';
 const WEIGHT={kestrel:0,lynx:0,standard:1,reclaimed:1,support:2,bastion:2,grendel:2,black_heavy:2,mole:3};
 const SHAKE_K=[0.55,1,1.45,1.6],STOP_K=[0.8,1,1.2,1.35];
 const BREAK_N=[10,12,18,24],BREAK_SCALE=[0.35,0.4,0.55,0.7],BREAK_BLAST=[0.8,0.8,1,1.2],BREAK_SHAKE=[0.1,0.12,0.3,0.45];
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),w0=w=>clamp(w|0,0,3);
 function weight(u){if(!u)return 1;if(u.isAce||u.blackHeavy||u.g?.userData?.blackHeavy)return Math.max(2,WEIGHT[u.frame]??2);return WEIGHT[u.frame]??1}
 // melee: a melee follow-up hit; ranged: a ranged follow-up hit. Returns the camera shake and hit-stop to apply.
 function hit(w,{melee=false}={}){const k=SHAKE_K[w0(w)],s=STOP_K[w0(w)];
  return melee?{shake:0.75*k,hitStop:0.12*s,burstN:14,burstScale:0.7}:{shake:0.45*k,hitStop:0.07*s,burstN:6,burstScale:0.45}}
 // The instant a part breaks. burstN/burstScale feed burst() (effect-pool sparks); blastSize feeds Blasts.explode()
 // (flash + fire + sparks + at least 2 debris); shake is the floor to set before burst() adds its own +0.3*scale.
 function partBreak(w){const i=w0(w);
  return {shake:BREAK_SHAKE[i],burstN:BREAK_N[i],burstScale:BREAK_SCALE[i],blastSize:BREAK_BLAST[i]}}
 // 2026-12-17 (user: more impact): a direct hit from a heavy round (bazooka, cannon, missile) on a machine. Until now only
 // follow-ups, part breaks, kills and melee stopped play; a plain bazooka hit gave no beat. A short stop and a jolt, scaled
 // by the victim's weight like hit(); missiles get less because a pod lands several at once.
 function heavyHit(w,{missile=false}={}){const k=SHAKE_K[w0(w)],s=STOP_K[w0(w)];
  return missile?{shake:0.22*k,hitStop:0.03*s}:{shake:0.32*k,hitStop:0.05*s}}
 return Object.freeze({WEIGHT,weight,hit,partBreak,heavyHit});
});
