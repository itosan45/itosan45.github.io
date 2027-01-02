// Frame passes: the ordered "last writers" before a frame is drawn (refactor stage 2, 2026-11-30).
// Several systems write the same bones / held weapons in one frame (rig update, melee, scenes, the pose fade). A pass
// registered here runs from renderGame after all of them, in ascending `order`, so who writes last is decided in one
// place instead of by script order. Known writers and their order (see docs/tasks/REFACTOR-HANDOFF.md):
//   100 presentPoses   legion-rig.js  pose fade, flicker guard, 30 deg cap; re-glues held equipment to the hands
//   200 aceDuel.late   ace-duel.js    turns the two sabers onto the lock's crossing point (stage 3 duel)
//   900 speedLines     speed-lines.js 2D overlay (reads, writes no bones)
// A pass takes ({time}) and must not throw; one that does is logged once and skipped for the rest of the session.
(function(){
 const passes=[];const failed=new Set();
 function register(name,order,fn){const i=passes.findIndex(p=>p.name===name);if(i>=0)passes.splice(i,1);passes.push({name,order,fn});passes.sort((a,b)=>a.order-b.order)}
 function runLate(ctx){for(const p of passes){if(failed.has(p.name))continue;try{p.fn(ctx)}catch(e){failed.add(p.name);console.warn('frame pass '+p.name+' failed and is skipped',e)}}}
 window.FramePasses={register,runLate,list:()=>passes.map(p=>p.name+'@'+p.order)};
})();
