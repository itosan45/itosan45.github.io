/* Human-form ace locomotion: the player's fuel, flight/landing and quick-boost rules.
   Pure state; the runtime owns collision, targeting and the authored form changes. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./flight.js'),require('./quick-boost.js'));
 else root.TransformerMobility=factory(root.RavenFlight,root.QuickBoost);
})(globalThis,(Flight,Quick)=>{
 'use strict';
 const create=altitude=>({flight:{altitude,velocity:0,fuel:100,grounded:altitude<=.08},dash:Quick.create(),
  jumpReady:1.2,dashReady:0,burn:0,age:0,land:0,blocked:0});
 function step(s,input,dt,colliders=[]){
  dt=Math.max(0,Math.min(.08,dt));s.age+=dt;s.jumpReady=Math.max(0,s.jumpReady-dt);s.dashReady=Math.max(0,s.dashReady-dt);
  s.dash=Quick.step(s.dash,dt);s.land=Math.max(0,s.land-dt);
  const allowed=input.active&&!input.stunned&&!input.busy,dist=Math.hypot(input.dx,input.dz),
   forward={x:dist>1e-5?input.dx/dist:0,z:dist>1e-5?input.dz/dist:-1},side={x:-forward.z,z:forward.x};
  let direction={x:0,z:0},speed=0,jump=false,dashStarted=false;
  if(!allowed){s.dash={...s.dash,remaining:0};s.burn=0}
  else{
   const range=dist>26?1:dist<13?-1:0,strafe=range?0:Math.sin(s.age*.8)*.55;
   direction={x:forward.x*range+side.x*strafe,z:forward.z*range+side.z*strafe};
   const length=Math.hypot(direction.x,direction.z);if(length>0){direction.x/=length;direction.z/=length;speed=range?18:8}
   if(s.dashReady<=0&&(input.threat||dist>48)){
    const q=Quick.start(s.dash,s.flight.fuel,input.threat||forward);
    if(q.started){s.dash=q.state;s.flight.fuel=q.fuel;s.dashReady=input.threat?1.6:4.8;dashStarted=true}}
   if(s.flight.grounded&&s.jumpReady<=0&&s.flight.fuel>=38&&(dist>28||input.targetHeight>s.flight.altitude+6||s.blocked>.35)){
    jump=true;s.burn=.8;s.jumpReady=6.5}
  }
  const thrust=s.burn>0&&!input.stunned&&!input.busy;
  s.flight=Flight.step(s.flight,{x:input.x,z:input.z,jump,boost:thrust,repair:!!input.stunned},dt,colliders);
  s.burn=Math.max(0,s.burn-dt);if(s.flight.landed)s.land=.24;
  const dash=Quick.intensity(s.dash);if(dash>0){direction=s.dash.direction;speed=Quick.speed(s.dash)}
  const power=input.stunned?0:dash>0?1.3*dash:thrust?.95:!s.flight.grounded?.22:s.land>0?.4:0;
  return {direction,speed,dash,dashStarted,jump,power,airborne:!s.flight.grounded,land:s.land};
 }
 // Kestrel with standard armor/booster: player boost 45 x chassis 1.15.
 const flightSpeed=45*1.15*1.5;
 return {create,step,flightSpeed};
});
