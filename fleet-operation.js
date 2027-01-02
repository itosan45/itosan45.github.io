/* Deterministic fleet progression; no scene, audio, or save side effects. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FleetOperation=api})(globalThis,function(){
 'use strict';
 const SINK_SECONDS=7.2;
 function create(){
  const ships=Array.from({length:3},()=>({sunk:false,age:0}));let phase='fleet';
  return {
   sink(i){if(!Number.isInteger(i)||!ships[i]||ships[i].sunk||phase!=='fleet'&&phase!=='sinking')return false;ships[i].sunk=true;ships[i].age=0;phase='sinking';return true},
   step(delta){const dt=Number.isFinite(delta)?Math.max(0,Math.min(.1,delta)):0;for(const s of ships)if(s.sunk)s.age+=dt;if(phase==='sinking'&&ships.every(s=>s.sunk&&s.age>=SINK_SECONDS)){phase='entrance';return ['entrance']}return []},
   entranceDone(){if(phase==='entrance')phase='boss'},
   defeatBoss(){if(phase!=='boss')return false;phase='death';return true},
   deathDone(){if(phase==='death')phase='complete'},
   state(){return {phase,ships:ships.map(s=>({...s})),sunk:ships.filter(s=>s.sunk).length}}
  };
 }
 return {create,SINK_SECONDS};
});
