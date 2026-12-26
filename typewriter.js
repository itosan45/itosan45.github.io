/* Typing for every conversation (2026-10-27 user: "the text types out like the prologue, everywhere there is talk").
   Same pace and key click as the prologue (prologue-runtime.js charDelay / clickable and the 'prologueKey' sound), but the text is a
   pure function of the elapsed time the caller passes (seek), so it follows the game clock: paused, slowed or stepped frame by
   frame it stays in step with the scene, and tests can drive it deterministically. */
(function(root,factory){const api=factory(()=>root.PrologueStory||(typeof require==='function'?require('./prologue-runtime.js'):null),root);if(typeof module==='object'&&module.exports)module.exports=api;else root.Typewriter=api})(typeof globalThis!=='undefined'?globalThis:this,function(prologue,root){
 'use strict';
 // The moment (in seconds) each character appears: the prologue shows a character, then waits charDelay(character, index after it).
 function schedule(text){const P=prologue(),chars=Array.from(String(text??'')),times=[];let ms=0;for(let i=0;i<chars.length;i++){times.push(ms/1000);ms+=P.charDelay(chars[i],i+1)}return {chars,times,duration:chars.length?times[chars.length-1]:0}}
 const visible=(sch,t)=>{let n=0;while(n<sch.times.length&&sch.times[n]<=t+1e-9)n++;return n};
 // Seconds a line takes to type, so callers can cue the next line after it (plus a pause to read).
 const seconds=text=>schedule(text).duration;
 const reducedMotion=()=>!!root?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 // element: where the text goes; audio: GameAudio or a function returning it (key clicks; it may not exist yet when this is created);
 // both optional so the maths can be used on its own.
 function createReveal({element=null,audio=null,reduced=reducedMotion}={}){
  let sch=schedule(''),shown=-1,lastClick=-Infinity;const sound=()=>typeof audio==='function'?audio():audio;
  function paint(n){if(element)element.textContent=sch.chars.slice(0,n).join('')}
  function seek(t){const n=reduced()?sch.chars.length:visible(sch,Math.max(0,t));if(n===shown)return n;
   if(n>shown&&t-lastClick>=.068&&sch.chars.slice(Math.max(0,shown),n).some(c=>prologue().clickable(c))){if(sound()?.play?.('prologueKey'))lastClick=t}
   shown=n;paint(n);if(n>=sch.chars.length)sound()?.stopEvent?.('prologueKey');return n}
  function set(text){sch=schedule(text);shown=-1;lastClick=-Infinity;paint(0);return seek(0)}
  return {set,seek,duration:()=>sch.duration,done:()=>shown>=sch.chars.length,shown:()=>Math.max(0,shown),text:()=>sch.chars.join(''),cancel:()=>{sound()?.stopEvent?.('prologueKey')}};
 }
 return Object.freeze({schedule,visible,seconds,createReveal});
});
