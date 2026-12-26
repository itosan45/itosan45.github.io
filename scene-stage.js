// Scene staging: what a boss scene does to the play space and gives back afterwards (refactor stage 4, 2026-12-01).
// Moved verbatim from stage-story.js. On entry the squad (player and wingmen, not the boss) is saved and lined up in
// front of the boss; on exit every one still alive goes back to where it stood and the play space's shots and effects are
// cleared (clearCombatEffectsForScene, game-combat.js), so nothing from the movie stays in play and nothing from play
// shows in the movie. Callers: stage-story.js play() / end() / tickCharge().
(function(){
 const win=window;
  function groundAt(x,z,fallback){const terrain=typeof mapLayout!=='undefined'?mapLayout.terrain:null;return terrain?terrain.height(x,z):fallback}
  // B78: a movie runs with the flight code stopped, so a machine that was in the air when it began (a jump, a boost, the Grimoire's flight form) hung there for the whole
  // movie. The player goes back to the floor the battle last measured under it (a roof it stood on counts), on the cut that opens the movie. Not in space.
  function landPlayer(){if(typeof isSpace==='function'&&isSpace()||typeof player==='undefined'||!player?.g)return false;
   const p=player.g.position,sup=win.RavenFlight?.supportAt&&typeof worldColliders!=='undefined'?win.RavenFlight.supportAt(p.x,p.z,p.y,worldColliders):null,t=sup??groundAt(p.x,p.z,null),floor=t!==null?t:typeof flightGroundHeight==='number'?flightGroundHeight:0; /* the support under where the machine stands now (terrain, or a roof or rock it stands over, as the flight code finds it); a boss movie has already staged it in front of the boss */if(p.y<=floor+.05)return false;p.y=floor;player.g.updateMatrixWorld(true);return true}
  function stageSquad(sc,unit){const squad=[player,...(allies||[])].filter(u=>u?.g&&!u.dead&&u!==unit);if(!squad.length||!unit?.g)return null;
   const saved=squad.map(u=>({u,position:u.g.position.clone(),rotation:u.g.rotation.clone(),visible:u.g.visible,vel:u.vel?.clone?.()}));
   const space=typeof isSpace==='function'&&isSpace(),b=unit.g.position,f=win.BodyFrame.shoulderFront(unit,sc.front??-1),fx=f[0],fz=f[2],n=Math.hypot(fx,fz)||1,dx=fx/n,dz=fz/n,sx=-dz,sz=dx;
   const dist=Math.max(30,Math.min(64,(Number(sc.height)||10)*3.4));
   squad.forEach((u,i)=>{const lane=i===0?0:(i%2?1:-1)*Math.ceil(i/2),back=i===0?0:7,x=b.x+dx*(dist+back)+sx*lane*15,z=b.z+dz*(dist+back)+sz*lane*15;
    const y=space?b.y:groundAt(x,z,u.g.position.y);u.g.position.set(x,y,z);u.g.rotation.set(0,Math.atan2(x-b.x,z-b.z),0);u.vel?.set?.(0,0,0);u.g.updateMatrixWorld(true)});
   return {saved,leadIn:Number(sc.leadIn)||0}}
  function squadShown(space,show){if(!space)return;for(const s of space.saved)s.u.g.visible=show&&s.visible}
  function restoreSquad(space){if(!space)return;for(const s of space.saved){if(s.u.dead)continue;s.u.g.position.copy(s.position);s.u.g.rotation.copy(s.rotation);s.u.g.visible=s.visible;if(s.vel&&s.u.vel?.copy)s.u.vel.copy(s.vel);s.u.g.updateMatrixWorld(true)}
   win.clearCombatEffectsForScene?.()}
 // The opening half of every scene: clear what the play space left behind (dead machines on request, shots and effects) and
 // drop held controls. Used by boss scenes (with wrecks) and arrival scenes. The closing half is restoreSquad.
 /* 2026-12-06 user: the stage-3 withdrawal movie played with the ace's arms already shot off in the fight, so the sabers never appeared and
    both machines just stood there; "no stage damage or effects carry into an event movie". A movie is its own space: its machines are shown
    whole (every part at full health, nothing hidden, weapons back in hand) and, when it ends, the fight's damage is put back exactly as it was
    (the scene's own breaking of a part, e.g. the ace's arm, is done by the scene itself and is re-applied by its onEnd). */
 let held=null;
 function whole(units){held=[];for(const u of new Set(units)){if(!u?.g||!u.parts)continue;
   held.push({u,parts:Object.values(u.parts).map(p=>({p,hp:p.hp,vis:p.nodes.map(n=>n.visible)})),hitReact:u.hitReact});
   for(const p of Object.values(u.parts)){p.hp=p.max;p.nodes.forEach(n=>{n.visible=true})}u.hitReact=null;
   try{legionRigModule?.setEquipmentWeapon?.(u,u===player?weapon:u.g.userData.selectedWeapon??0)}catch(e){}}}
 function restoreDamage(){if(!held)return;const list=held;held=null;for(const h of list){for(const q of h.parts){q.p.hp=q.hp;q.p.nodes.forEach((n,i)=>{n.visible=q.vis[i]!==false})}
   try{legionRigModule?.setEquipmentWeapon?.(h.u,h.u===player?weapon:h.u.g.userData.selectedWeapon??0)}catch(e){}}
  if(typeof win.refreshPartHud==='function')try{win.refreshPartHud()}catch(e){}}
 function enter({wrecks=false,units=[]}={}){win.PlayerTransformer?.toHuman?.(); /* the rebuilt ace takes part in scenes as the humanoid (duels and locks are not for the fighter form) */landPlayer();
  if(wrecks)win.clearWrecksForScene?.();win.clearCombatEffectsForScene?.();if(typeof win.clearCombatInput==='function')win.clearCombatInput();
  restoreDamage();whole([...units,player,...(allies||[])])}
 /* The closing half of a scene's staging (refactor stage 4, 2026-12-02): the one exit for what enter() and stageSquad() took.
    For now it is only the squad (and the play space's shots and effects, which restoreSquad clears). What each scene puts
    back on its own machine (finishCharge, finishOutro, finishDeath, restoreBossPose) stays with the scene: they differ
    per scene. See docs/design/scene-exit-table.md. Called once from stage-story.js end(), after those scene-specific steps. */
 function exit(space){restoreSquad(space);restoreDamage()}
 win.SceneStage={landPlayer,stageSquad,squadShown,restoreSquad,enter,exit,whole,restoreDamage,held:()=>held};
})();
