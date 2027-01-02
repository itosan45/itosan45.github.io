/* Six illustrated story scenes; keyboard clicks use the existing SE bus. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.PrologueStory=api})(typeof globalThis!=='undefined'?globalThis:this,function(root){
 'use strict';
 const descriptions=['干ばつで露出した河床と上流の発電施設。','既存機体が工業地帯で戦う七年戦争。片膝で支えるバスティオン、駆けるケストレル、遮蔽物から反撃するレギオン。','停戦後も暮らしと軍需を支える工場と給電網。','工業区の避難所で疲れ切って休む人々。','格納庫で出撃を待つケストレルとバスティオン、整備台のマシンガン。','砂漠の搬出路へ踏み出す機体を後方から見る。'];
 const scenes=Object.freeze(descriptions.map((alt,index)=>Object.freeze({image:`assets/intermission/prologue/scene-${String(index+1).padStart(2,'0')}.webp`,diagram:`assets/intermission/prologue/document-${String(index+1).padStart(2,'0')}.svg`,alt})));
 // Typing pace and key-click rule of the prologue, shared (typewriter.js) so every conversation types the same way.
 const charDelay=(character,index)=>/[。！？!?]/u.test(character)?300:/[、，]/u.test(character)?140:character==='\n'?220:38+(index%3)*4,
  clickable=character=>!/[\s、。，．！？!?…―—]/u.test(character);
 function createWriter({element,audio,onState=()=>{},onComplete=()=>{},schedule=setTimeout,unschedule=clearTimeout,now=()=>performance.now(),reducedMotion=()=>!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches}){
  let timer=null,token=0,characters=[],index=0,typing=false,lastClick=-Infinity;
  const stopSound=()=>audio?.stopEvent?.('prologueKey');
  function cancel(){token++;unschedule(timer);timer=null;typing=false;stopSound();onState(false)}
  function complete(){cancel();element.textContent=characters.join('');onComplete()}
  function play(text){
   cancel();characters=Array.from(text);index=0;lastClick=-Infinity;element.textContent='';
   if(!characters.length||reducedMotion()){complete();return}
   typing=true;onState(true);const ticket=token;
   const tick=()=>{
    if(ticket!==token||!typing)return;
    const character=characters[index++];element.textContent=characters.slice(0,index).join('');
    if(clickable(character)&&now()-lastClick>=68){if(audio?.play?.('prologueKey'))lastClick=now()}
    if(index>=characters.length){typing=false;timer=null;stopSound();onState(false);onComplete();return}
    const delay=charDelay(character,index);
    timer=schedule(tick,delay);
   };
   tick();
  }
  return {play,complete,cancel,get typing(){return typing}};
 }
 function splitCaptions(text){
  const result=[];
  for(const sentence of text.split(/(?<=[。！？!?])|\n+/u).map(s=>s.trim()).filter(Boolean)){
   let characters=Array.from(sentence);
   while(characters.length>48){let end=characters.slice(20,48).lastIndexOf('、');end=end<0?48:end+21;result.push(characters.slice(0,end).join(''));characters=characters.slice(end)}
   if(characters.length)result.push(characters.join(''));
  }
  return result;
 }
 function createPlayback(options){
  const {entries,onScene,onEnd=()=>{},onCaption=()=>{},schedule=setTimeout,unschedule=clearTimeout}=options;
  const reduced=options.reducedMotion||(()=>!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const captions=entries.map(entry=>splitCaptions(entry.text));let scene=0,caption=0,timer=null,token=0,active=false,paused=false;
  const writer=createWriter({...options,reducedMotion:reduced,onComplete:()=>{
   if(!active||paused)return;
   const length=Array.from(captions[scene][caption]||'').length;
   const hold=reduced()?Math.max(1800,length*80):1100+Math.min(1400,length*18);
   timer=schedule(()=>{timer=null;if(!active||paused)return;caption++;if(caption<captions[scene].length)write();else if(++scene<entries.length){caption=0;show()}else finish()},hold);
  }});
  function clear(){token++;unschedule(timer);timer=null;writer.cancel()}
  function write(){const text=captions[scene][caption]||'';onCaption(text);writer.play(text)}
  function show(){const ticket=++token;writer.cancel();onScene(scene,()=>{if(ticket===token&&active&&!paused)write()})}
  function cancel(){active=false;paused=false;clear()}
  function finish(){if(!active)return;cancel();onEnd()}
  function start(){cancel();scene=0;caption=0;active=true;if(entries.length)show();else finish()}
  function pause(){if(!active||paused)return;paused=true;clear()}
  function resume(){if(!active||!paused)return;paused=false;show()}
  return {start,cancel,skip:finish,pause,resume,state:()=>({scene,caption,active,paused})};
 }
 return Object.freeze({scenes,createWriter,splitCaptions,createPlayback,charDelay,clickable});
});
