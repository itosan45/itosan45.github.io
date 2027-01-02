/* Wingman squad mind: spread out and split the enemies, or close up around the player and guard (2026-12-22 user: allies should
 think about formation vs. spreading out). Pure decisions on plain {x,z} points so tests can drive it; no HP, damage or speed change. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AllyFormation=api})(typeof window==='undefined'?globalThis:window,function(){
 const config={hold:5,nearRadius:40,nearCount:3,lowHp:.4,rearRadius:40,rearDistance:34,sideDistance:34};
 function createSquad(){return{mode:'spread',reason:'',clear:0,switches:0,stats:{spread:0,formation:0,sameTarget:0}}}
 // Formation when a boss is up, the player is at 40% armour or less, or 3+ enemies are within 40 m of the player.
 // It goes back to spread only after every trigger has been clear for 5 s, so the squad does not flicker between the two.
 function reasonFor(input){if(input.boss)return'boss';if(input.playerHp<=config.lowHp)return'low-hp';if(input.nearEnemies>=config.nearCount)return'crowded';return''}
 function update(squad,input,dt){const reason=reasonFor(input);let changed=false;
  if(reason){squad.clear=0;squad.reason=reason;if(squad.mode!=='formation'){squad.mode='formation';squad.switches++;changed=true}}
  else if(squad.mode==='formation'){squad.clear+=dt;if(squad.clear>=config.hold){squad.mode='spread';squad.reason='';squad.clear=0;squad.switches++;changed=true}}
  squad.stats[squad.mode]+=dt;return changed}
 function facingOf(player){return{x:-Math.sin(player.heading),z:-Math.cos(player.heading)}}
 // Guard slots sit 34 m out, just past the 30 m the wingmen already keep clear of the player (ALLY_ROOM_NEAR, so they never block the view).
 // Guard slots relative to where the player faces: the first wingman covers the back, the second the right flank (a third the left).
 function slot(index,player){const f=facingOf(player),right={x:-f.z,z:f.x};
  if(index===0)return{role:'rear',x:player.x-f.x*config.rearDistance,z:player.z-f.z*config.rearDistance};
  const s=index===1?1:-1;return{role:'side',x:player.x+right.x*config.sideDistance*s,z:player.z+right.z*config.sideDistance*s}}
 const dist2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
 function behind(player,t){const f=facingOf(player);return(t.x-player.x)*f.x+(t.z-player.z)*f.z<0}
 // candidates: [{id,x,z,mech}]. taken: ids other wingmen already aim at. Returns the chosen candidate or null.
 // In formation the guards take whatever is close to the player, tank or turret included (2026-12-23: preferring machines kept
 // both wingmen on one far machine while tanks sat behind the player). Spread still prefers machines.
 function pickTarget(index,squad,candidates,self,player,taken){if(!candidates.length)return null;const pool=squad.mode!=='formation'&&candidates.some(c=>c.mech)?candidates.filter(c=>c.mech):candidates;
  if(squad.mode==='formation'){const near=pool.filter(c=>dist2(c,player)<=config.nearRadius**2),list=near.length?near:pool;
   if(index===0){const rear=list.filter(c=>behind(player,c)&&dist2(c,player)<=config.rearRadius**2);return(rear.length?rear:list).slice().sort((a,b)=>dist2(a,player)-dist2(b,player))[0]}
   const free=list.filter(c=>!taken.includes(c.id));return(free.length?free:list).slice().sort((a,b)=>dist2(a,player)-dist2(b,player))[0]}
  const free=pool.filter(c=>!taken.includes(c.id));return(free.length?free:pool).slice().sort((a,b)=>dist2(a,self)-dist2(b,self))[0]}
 return{config,createSquad,reasonFor,update,slot,pickTarget,behind};
});
