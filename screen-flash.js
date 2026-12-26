/* Full-screen flash of an event movie (2026-12-12, benchmark gap "鍔迫り合い：離れる時の白飛び・全画面の閃光", docs/design/benchmark/2026-12-09-clash-diff.md:
   in the reference the whole picture whites out for an instant when the blades part and then settles back; here the burst that takes the ace's arm had sparks, a shock
   ring and a shake, but the picture itself never flared).
   One shared part: a movie calls ScreenFlash.fire() at a beat, the story's frame step calls update(dt), and the end of the scene calls clear(). It keeps one overlay element
   and nothing else. Safety, built in: one flash at a time, at least GAP seconds between two (never a strobe), never fully opaque (the machines stay readable through the
   peak), and half as strong when the viewer asks for reduced motion. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ScreenFlash=api})(typeof window!=='undefined'?window:globalThis,()=>{
 'use strict';
 // Seconds: a hard rise, a very short hold at the peak, then a soft fall (a squared ease-out, so the first half of the fall is quick and the tail lingers).
 const RISE=.05,HOLD=.06,FALL=.36,TOTAL=RISE+HOLD+FALL,GAP=1.2;
 const PEAK=.92,MAX_PEAK=.95,REDUCED=.5;    // opacity of the warm white at the peak (at the burst; the edges of the picture stay dimmer); the hard ceiling; the factor for reduced motion
 const COLOR='#fff8ec',Z=120;               // under the story bars and captions (z-index 125), over the picture, the HUD and the cockpit frame
 const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
 // Intensity 0..1 `age` seconds after the flash was fired. Pure, so a check can measure the shape.
 function curve(age){
  if(!(age>0)||age>=TOTAL)return 0;
  if(age<RISE)return age/RISE;
  if(age<RISE+HOLD)return 1;
  const d=(age-RISE-HOLD)/FALL;return (1-d)*(1-d);
 }
 let el=null,age=Infinity,gap=0,peak=PEAK,fired=0,seenMax=0,projector=null;
 const doc=()=>typeof document!=='undefined'?document:null;
 const host=typeof window!=='undefined'?window:globalThis;   // (the wrapper's `root` is not visible inside the factory)
 const reduced=()=>{try{return !!(host.matchMedia&&host.matchMedia('(prefers-reduced-motion: reduce)').matches)}catch(e){return false}};
 function ensure(){
  const d=doc();if(!d)return null;
  if(el&&el.isConnected!==false&&el.parentNode)return el;
  el=d.createElement('div');el.id='sceneFlash';el.setAttribute('aria-hidden','true');
  el.style.cssText='position:fixed;left:0;top:0;right:0;bottom:0;background:'+COLOR+';opacity:0;pointer-events:none;z-index:'+Z;
  (d.body||d.documentElement).appendChild(el);return el;
 }
 function apply(){
  const o=age<TOTAL?peak*curve(age):0;seenMax=Math.max(seenMax,o);
  if(el)el.style.opacity=String(o<.004?0:Math.round(o*1000)/1000);
 }
 // The light comes from the burst: the picture is whitest at its screen position (`at`, fractions from the top left, or `world`, a [x,y,z] point projected with the
 // projector the story hands in every frame) and stays dimmer toward the edges, so it reads as a flash of light and not as a grey veil (the first version was a flat 0.8 white).
 const spot=at=>'radial-gradient(circle at '+(clamp(at[0],-1,2)*100).toFixed(1)+'% '+(clamp(at[1],-1,2)*100).toFixed(1)+'%,rgba(255,252,244,1) 0,rgba(255,249,238,.62) 26%,rgba(255,246,230,.3) 100%)';
 // Fire one flash. Returns false when it was refused (one is burning, the last one was less than GAP seconds ago, or there is no page).
 function fire(opts={}){
  if(age<TOTAL||gap>0||!ensure())return false;
  let at=Array.isArray(opts.at)?opts.at:null;
  if(!at&&Array.isArray(opts.world)&&projector){try{at=projector(opts.world)}catch(e){at=null}}
  el.style.background=at&&Number.isFinite(at[0])&&Number.isFinite(at[1])?spot(at):COLOR;
  age=0;peak=clamp(Number.isFinite(opts.peak)?opts.peak:PEAK,0,MAX_PEAK)*(reduced()?REDUCED:1);fired++;apply();return true;
 }
 // Advance by dt seconds (the story's frame step; the game clock stands still in a paused frame, so a pause does not eat the flash). `project` maps a world point to the screen.
 function update(dt,project){
  if(typeof project==='function')projector=project;
  if(!(dt>0))return;
  if(age<Infinity){age+=dt;if(age>=TOTAL){age=Infinity;gap=GAP}apply();return}
  if(gap>0)gap=Math.max(0,gap-dt);
 }
 // Put everything back: no overlay, no pending gap. The story calls it when the scene ends (also when it is skipped).
 function clear(){age=Infinity;gap=0;if(el){el.style.opacity='0';if(el.parentNode)el.parentNode.removeChild(el);el=null}}
 // The counters (flashes fired, highest opacity drawn) outlive clear() so a check can read them after the scene has ended; resetStats() is for tests.
 const state=()=>({opacity:el?+(+el.style.opacity||0):0,active:age<TOTAL,age:age<Infinity?age:null,gap,fired,seenMax});
 const resetStats=()=>{fired=0;seenMax=0};
 return {curve,fire,update,clear,state,resetStats,RISE,HOLD,FALL,TOTAL,GAP,PEAK,MAX_PEAK,REDUCED};
});
