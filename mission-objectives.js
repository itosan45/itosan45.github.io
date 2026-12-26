/* Deterministic mission rules; scene objects, combat and persistence stay outside. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.RavenObjectives=api;
})(typeof globalThis==='undefined'?this:globalThis,function(){
 'use strict';
 const types=new Set(['eliminate','destroy','capture','escort','defend','guard']);
 const labels={eliminate:'敵戦力を排除',destroy:'指定目標を破壊',capture:'指定地点を確保',escort:'救助車列を護送',defend:'防衛対象を守れ',guard:'守る対象を守れ'};
 const validPoint=value=>Array.isArray(value)&&value.length===3&&value.every(Number.isFinite);
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 const clamp=value=>Math.min(1,Math.max(0,value));
 function create(config={}){
  const type=config.type||'eliminate';
  if(!types.has(type))throw new TypeError('Unsupported objective type: '+type);
  const points=(config.points||[]).map(point=>{if(!validPoint(point))throw new TypeError('Objective points must contain finite XYZ coordinates');return point.slice()});
  if(config.start!==undefined&&!validPoint(config.start))throw new TypeError('Objective start must contain finite XYZ coordinates');
  const targetIds=[...new Set(config.targetIds||[])];
  // Defence can be held short of completion until named targets fall (stage 5: the BASILISK boss).
  const holdIds=[...new Set(config.holdIds||[])],holdLabel=typeof config.holdLabel==='string'?config.holdLabel:null;
  const customLabel=typeof config.label==='string'?config.label:null;
  // Optional countdown (stage 11, the second launch): when it reaches zero before the objective is met the mission fails.
  const timeLimit=Number.isFinite(config.timeLimit)&&config.timeLimit>0?config.timeLimit:null;let clock=0;
  const duration=Number.isFinite(config.duration)&&config.duration>0?config.duration:type==='defend'?60:4;
  const position=config.start?.slice()||points[0]?.slice()||[0,0,0];
  let routeLength=0,previous=position;
  for(const point of points){routeLength+=distance(previous,point);previous=point}
  let status='active',progress=0,protectedHealth=Number.isFinite(config.protectedHealth)?Math.max(0,config.protectedHealth):1000;
  let phase=type==='capture'&&targetIds.length?'destroy':type;
  let waypoint=0,elapsed=0,traveled=0,enemyTotal=null,guardLost=0;
  let liveHoldLabel=null,liveLabel=null;// the runtime may name what the hold waits for (stage 5: grunts first, then the boss) or the step the mission is on (stage 8: fleet, relays, core)
  const label=()=>liveLabel&&status==='active'?liveLabel:phase==='hold'&&(liveHoldLabel||holdLabel)?liveHoldLabel||holdLabel:customLabel||labels[phase]||labels[type];
  function state(){return Object.freeze({status,progress,label:label(),protectedHealth,position:Object.freeze(position.slice()),phase,...(timeLimit?{timeLimit,timeLeft:Math.max(0,timeLimit-clock)}:{}),...(type==='guard'?{guardLeft:targetIds.length-guardLost,guardTotal:targetIds.length}:{})})}
  function succeed(){status='success';progress=1}
  function step(delta,world={}){
   if(status!=='active')return state();
   const dt=Number.isFinite(delta)?Math.min(.08,Math.max(0,delta)):0;
   if(Number.isFinite(world.protectedHealth))protectedHealth=Math.max(0,world.protectedHealth);
   liveHoldLabel=typeof world.holdLabel==='string'?world.holdLabel:null;liveLabel=typeof world.liveLabel==='string'?world.liveLabel:null;
   // Failure is checked before timers, arrivals and enemy counts, including ties.
   if(protectedHealth<=0){status='failure';return state()}
   if(timeLimit&&!world.noClock){clock+=dt;if(clock>=timeLimit&&!(type==='destroy'&&targetIds.length&&targetIds.every(id=>(world.destroyedIds||[]).includes(id)))){status='failure';return state()}}
   if(type==='eliminate'){
    if(Number.isFinite(world.enemyCount)){
     const count=Math.max(0,world.enemyCount);enemyTotal=Math.max(enemyTotal||0,count);
     progress=enemyTotal?clamp(1-count/enemyTotal):0;
     if(count===0)succeed();
    }
   }else if(type==='destroy'||type==='capture'){
    const destroyed=new Set(world.destroyedIds||[]),count=targetIds.filter(id=>destroyed.has(id)).length;
    if(type==='destroy'){progress=targetIds.length?count/targetIds.length:1;if(count===targetIds.length){if(world.completionHold){phase='hold';progress=.95}else succeed()}}
    else{
     const tasks=targetIds.length+points.length;
     if(count<targetIds.length){phase='destroy';progress=tasks?count/tasks:0;return state()}
     phase='capture';
     if(waypoint<points.length){
      position.splice(0,3,...points[waypoint]);
      if(validPoint(world.player)&&!world.enemyNear&&distance(world.player,position)<=18)elapsed+=dt;
      if(elapsed+1e-9>=duration){waypoint++;elapsed=0;if(waypoint<points.length)position.splice(0,3,...points[waypoint])}
     }
     progress=tasks?clamp((count+waypoint+elapsed/duration)/tasks):1;
     if(waypoint>=points.length){if(holdIds.some(id=>!destroyed.has(id))){phase='hold';progress=.95}else succeed();}
    }
   }else if(type==='defend'){
    const destroyed=new Set(world.destroyedIds||[]),holding=holdIds.some(id=>!destroyed.has(id));
    elapsed=Math.min(elapsed+dt,holding?duration*.95:duration);progress=clamp(elapsed/duration);phase=holding&&elapsed>=duration*.95?'hold':'defend';
    // The hold target is the climax (stage 5: the boss): destroying it completes the defence on the spot, whatever the timer says,
    // so the victory finale plays on the kill instead of after a leftover countdown.
    if(!holding&&(holdIds.length||elapsed+1e-9>=duration))succeed();
   }else if(type==='guard'){
    // Stage 12 (the Caspian port): the named structures must not all fall. There is no timer and no capture point;
    // the stage runtime raises world.guardClear when its own clear event lands (the ace withdraws), and the loss of
    // every guarded target fails the mission on the spot. Progress reads as the share still standing.
    const destroyed=new Set(world.destroyedIds||[]);guardLost=targetIds.filter(id=>destroyed.has(id)).length;
    progress=targetIds.length?1-guardLost/targetIds.length:0;
    if(targetIds.length&&guardLost>=targetIds.length)status='failure';
    else if(world.guardClear)succeed();
   }else if(type==='escort'){
    let budget=validPoint(world.player)&&!world.enemyNear&&distance(world.player,position)<=55?6*dt:0;
    while(waypoint<points.length){
     const goal=points[waypoint],remaining=distance(position,goal);
     if(remaining<=1e-9){position.splice(0,3,...goal);waypoint++;continue}
     if(budget<=0)break;
     const travel=Math.min(budget,remaining),ratio=travel/remaining;
     for(let axis=0;axis<3;axis++)position[axis]+=(goal[axis]-position[axis])*ratio;
     traveled+=travel;budget-=travel;
     if(remaining-travel<=1e-9){position.splice(0,3,...goal);waypoint++}else break;
    }
    progress=routeLength?clamp(traveled/routeLength):0;
    if(waypoint>=points.length)succeed();
   }
   return state();
  }
  return Object.freeze({step,state});
 }
 return Object.freeze({create});
});
