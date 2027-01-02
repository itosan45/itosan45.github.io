(function(root){
 'use strict';
 const duration=5;
 function create(){return {progress:0,complete:false}}
 function step(state,active,delta){
  const before=state.complete;
  if(!state.complete)state.progress=active?Math.min(duration,state.progress+Math.max(0,delta)):0;
  state.complete=state.progress>=duration-1e-9;
  if(state.complete)state.progress=duration;
  return {progress:state.progress/duration,complete:state.complete,completedNow:!before&&state.complete};
 }
 const api={create,step,duration};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.MissionObjective=api;
})(typeof window==='undefined'?globalThis:window);
