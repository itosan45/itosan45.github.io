/* Short evasive boost state shared by keyboard, touch and deterministic tests. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.QuickBoost=api})(globalThis,()=>{
 'use strict';
 const duration=.30,cooldown=.78,cost=18,peakSpeed=88;
 const frameScale={kestrel:1.2,lynx:1.08,transformer:1,support:.91,reclaimed:.90,bastion:.76,grendel:.70,ground_ace:1.13,carlo:.83,mole:.82,juggernaut:.72,space_heavy:.78,black_heavy:.74,caspian_b14:.72};
 const braceLead=2/30,braceRelease=.21;
 const create=()=>({remaining:0,cooldown:0,direction:{x:0,z:-1}});
 function start(state,fuel,direction,{hot=false,repair=false,groundBrace=false,frame}={}){
  state=state||create();const length=Math.hypot(direction?.x||0,direction?.z||0);
  if(state.remaining>0||state.cooldown>0||fuel<cost||hot||repair||length<1e-6)return {state,fuel,started:false};
  return {state:{remaining:duration,cooldown,...(groundBrace?{braceAge:0}:{}),...(frame?{braceScale:frameScale[frame]??1}:{}),direction:{x:direction.x/length,z:direction.z/length}},fuel:fuel-cost,started:true};
 }
 function step(state,dt){
  dt=Math.max(0,Math.min(.1,dt));
  const age=state.braceAge;
  const movingTime=age==null?dt:dt-Math.min(dt,Math.max(0,braceLead-age));
  const remaining=Math.max(0,state.remaining-movingTime);
  return {...state,remaining:remaining<1e-9?0:remaining,cooldown:Math.max(0,state.cooldown-dt),
   ...(age==null?{}:{braceAge:age+dt})};
 }
 const preparing=state=>state?.braceAge!=null&&state.braceAge<braceLead;
 function groundPose(state){
  const age=state?.braceAge;
  if(age==null||age>=braceLead+duration+braceRelease)return null;
  if(age<braceLead)return {sink:age/braceLead,lift:0,lean:.35*age/braceLead,jet:0};
  const burst=(age-braceLead)/duration;
  const leanIn=Math.min(1,Math.max(0,burst*6));
  if(burst<1)return {sink:Math.max(0,1-5*burst),lift:.55*Math.sin(Math.PI*burst),
   lean:.35+.65*leanIn*leanIn*(3-2*leanIn)-.35*burst,jet:intensity(state)};
  const settle=(age-braceLead-duration)/braceRelease;
  return {sink:.95*Math.sin(Math.PI*settle),lift:0,lean:.65*(1-settle),jet:0,plant:Math.min(1,settle*8,(1-settle)*6)};
 }
 function intensity(state){if(!state?.remaining||preparing(state))return 0;const progress=1-state.remaining/duration;return Math.cos(Math.PI*.5*Math.max(0,Math.min(1,progress)))}
 const speed=state=>peakSpeed*(state?.braceScale??1)*intensity(state);
 return {create,start,step,intensity,speed,groundPose,preparing,constants:{duration,cooldown,cost,peakSpeed}};
});
