/* Shared world-relative sortie motion, in seconds. +Z is the rear of the craft. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.RavenDeployment=factory()})(globalThis,function(){
 'use strict';const clamp=n=>Math.max(0,Math.min(1,n)),ease=n=>{n=clamp(n);return n*n*(3-2*n)};
 const release=2.1,run=1.3,rail=92,launchSpeed=2*rail/run,cruise=30,tau=.42,flight=8,spaceDuration=release+flight,transportExit=3,transportDuration=9;
 const coast=t=>cruise*t+(launchSpeed-cruise)*tau*(1-Math.exp(-t/tau)),freeDistance=coast(flight),carrierZ=80+freeDistance;
 const duration=kind=>kind==='carrier'?spaceDuration:transportDuration;
 function sample(kind,elapsed,index=0){const t=Math.max(0,Number.isFinite(elapsed)?elapsed:0);
  if(kind==='carrier'){const q=clamp((t-.8)/run),air=t>=release,f=Math.max(0,t-release),railZ=12-rail*q*q,z=air?freeDistance-coast(f):carrierZ+railZ,speed=air?cruise+(launchSpeed-cruise)*Math.exp(-f/tau):t<.8?0:launchSpeed*q;
   return{signal:t<.4?'red':t<.8?'amber':'green',phase:t>=spaceDuration?'ready':air?'release':t<.8?'lock':'accelerate',offset:[0,0,z],railZ,craftZ:carrierZ,speed,jet:air?1:.12,brace:air?.2:t<.8?.1:.6,progress:clamp(t/spaceDuration),done:t>=spaceDuration};
  }
  const exit=transportExit+index*.8,localZ=(3-index*5)+(24+index*5)*ease((t-.8)/(exit-.8)),craftZ=61.2-18*t,f=Math.max(0,t-exit),p=clamp(f/3.8),takeoffZ=61.2-18*exit+27;
  let z=craftZ+localZ,y=50,phase=t<.8?'standby':'exit',jet=0,brace=.12,spread=0;
  if(t>=exit){const h00=2*p*p*p-3*p*p+1,h10=p*p*p-2*p*p+p;z=Math.max(0,h00*takeoffZ+h10*3.8*(-18));y=50*(1-ease(p));spread=ease(p);phase=p>=1?(t>=transportDuration?'ready':'land'):p>.63?'brake':'fall';jet=p>=1?0:p>.63?1:.12;brace=p>=1?Math.sin(clamp((f-3.8)/.5)*Math.PI)*.55:.3}
  return{phase,offset:[0,y,z],localZ,craftZ,spread,jet,brace,speed:t<exit?18:0,progress:clamp(t/transportDuration),done:t>=transportDuration};
 }
 return{sample,duration,constants:{release,transportExit,carrierZ,launchSpeed,cruise}};
});
