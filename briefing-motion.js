/* Briefing refresh stage 2 (motion): scramble-settle for titles/kickers.
   Observes #ivContent re-renders; never touches typewriter text. */
(function(){
 'use strict';
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const GLYPHS='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/<>+*';
 const done=new WeakSet();
 function scramble(el){
  if(done.has(el))return;done.add(el);
  const final=el.textContent;if(!final||final.length>60)return;
  const chars=Array.from(final);let frame=0;const total=18;
  const tick=()=>{
   frame++;
   const settled=Math.floor(chars.length*frame/total);
   el.textContent=chars.map((c,i)=>i<settled||c===' '||c==='　'?c:GLYPHS[Math.floor(Math.random()*GLYPHS.length)]).join('');
   if(frame<total)requestAnimationFrame(tick);else el.textContent=final;
  };
  requestAnimationFrame(tick);
 }
 function scan(){
  const room=document.getElementById('intermission');
  if(!room||!['briefing','comms','report'].includes(room.dataset.view))return;
  room.querySelectorAll('.iv-mission-copy h2,.iv-comm-info h2,.iv-kicker:not(#ivCommSpeaker)').forEach(scramble);
 }
 const start=()=>{
  const content=document.getElementById('ivContent');
  if(!content){setTimeout(start,300);return}
  new MutationObserver(()=>requestAnimationFrame(scan)).observe(content,{childList:true});
  scan();
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
