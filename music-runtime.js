/* Game BGM: two streaming decks, independent of the sound-effects bus. */
(function(root){
 'use strict';
 // Cue provenance is recorded per track in music/original/tracks.json.
 // end is the playable file length; looping cues use a 0.65 s crossfade.
 const src=name=>({mp3:'./music/original/'+name+'.mp3',ogg:'./music/original/'+name+'.ogg'});
 const tracks={
  title:{sources:{mp3:'./music/original/title.mp3?v=user-20261106-1',ogg:'./music/original/title.ogg?v=user-20261106-1'},start:0,end:128.64},
  prologue:{sources:{mp3:'./music/original/prologue.mp3?v=user-20261106-prologue-1',ogg:'./music/original/prologue.ogg?v=user-20261106-prologue-1'},start:0,end:198.264},
  briefing:{sources:{mp3:'./music/original/briefing.mp3?v=user-20261028-1',ogg:'./music/original/briefing.ogg?v=user-20261028-1'},start:0,end:194.174},
  stage1:{sources:{mp3:'./music/original/stage1.mp3?v=user-20261028-1',ogg:'./music/original/stage1.ogg?v=user-20261028-1'},start:0,end:188.934},
  stage2:{sources:{mp3:'./music/original/stage2.mp3?v=user-20261101-1',ogg:'./music/original/stage2.ogg?v=user-20261101-1'},start:0,end:154.008},
  stage3:{sources:{mp3:'./music/original/stage3.mp3?v=user-20261101-1',ogg:'./music/original/stage3.ogg?v=user-20261101-1'},start:0,end:184.728},
  result:{sources:{mp3:'./music/original/result.mp3?v=suno-20261110-1',ogg:'./music/original/result.ogg?v=suno-20261110-1'},start:0,end:73.36,once:true},
  defeat:{sources:src('defeat'),start:0,end:28.16},
  sortie:{sources:src('sortie'),start:0,end:28.16},
  space:{sources:{mp3:'./music/original/space.mp3?v=user-20261101-1',ogg:'./music/original/space.ogg?v=user-20261101-1'},start:0,end:175.56},
  boss:{sources:{mp3:'./music/original/boss.mp3?v=scavengers-toll-1',ogg:'./music/original/boss.ogg?v=scavengers-toll-1'},start:0,end:159.42525},
  finalBoss:{sources:{mp3:'./music/original/final-boss.mp3?v=user-20261028-1',ogg:'./music/original/final-boss.ogg?v=user-20261028-1'},start:0,end:239.174},
  hangar:{sources:src('hangar'),start:0,end:63.347},
 };
 function policy(c){
  // 2026-11-06 user: the supplied title song belongs to the title and the menu screen opened from it (the 作戦室 button, flow 'menu'); the operations meeting and the
  // briefing of a sortie (and the return report) keep their original briefing music, which had been replaced by mistake.
  // Briefing movie (2026-12-16 user): the briefing track keeps playing under the
  // (muted) movie, ducked to the same level as the text comms.
  if(c.room)return {track:c.view==='prologue'?'prologue':c.flow==='menu'?'title':'briefing',audible:true,duck:['comms','report'].includes(c.view)||!!c.briefingVideo};
  if(c.title)return {track:c.titleIntro?null:'title',audible:!c.titleIntro,duck:false};
  // The final kill goes quiet and the conversation plays in silence; the result music starts when the result opens (2026-10-27 user).
  if(['impact','hero'].includes(c.victory))return {track:null,audible:false,duck:false};
  if(c.victory==='result')return {track:'result',audible:!c.paused,duck:false};
  if(c.over)return {track:'defeat',audible:true,duck:false};
  // No separate launch cue: the stage's own music plays from the start of the sortie (2026-10-31 user).
  return {track:c.boss?(c.stage===8?'finalBoss':'boss'):c.space?'space':c.stage===3?'stage3':c.stage>=2?'stage2':'stage1',audible:!c.paused,duck:!!c.radio};
 }
 if(typeof module==='object'&&module.exports){module.exports={tracks,policy};return}
 let muted=false,volume=.5,unlocked=false,graph=null,bus=null,active=-1,pending=false,requested=null,scene=null,serial=0,transitions=0,loops=0,lastError='',suspended=false,activateMusicClick=false;
 try{muted=localStorage.getItem('ivBgmMuted')==='1';const v=localStorage.getItem('ivBgmVolume');if(v!==null&&Number.isFinite(+v))volume=Math.max(0,Math.min(1,+v))}catch(_){}
 const decks=[];
 function setup(){
  if(graph)return;
  const g=root.musicAudioGraph();graph=g.context;bus=graph.createGain();bus.gain.value=0;bus.connect(g.destination);
  for(let i=0;i<2;i++){
   const media=new Audio();media.preload='none';const gain=graph.createGain();gain.gain.value=0;
   graph.createMediaElementSource(media).connect(gain);gain.connect(bus);
   decks.push({media,gain,track:null,token:0,stopAt:0,format:media.canPlayType('audio/mpeg')?'mp3':'ogg',primed:false,priming:false});
  }
 }
 // Authorize both persistent media elements during the opening gesture (including the later title deck).
 const silence='data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQIAAAAAAA==';
 function primeDecks(){for(const d of decks){if(d.primed||d.track)continue;d.primed=true;d.priming=true;const token=++d.token;d.media.src=silence;d.media.play().then(()=>{if(d.token===token){d.media.pause();d.priming=false}}).catch(()=>{if(d.token===token){d.primed=false;d.priming=false}})}}
 function ramp(param,value,seconds=.35){const now=graph.currentTime;param.cancelScheduledValues(now);param.setValueAtTime(param.value,now);param.linearRampToValueAtTime(value,now+seconds)}
 function stopAll(){serial++;pending=false;for(const d of decks){d.token++;d.priming=false;d.stopAt=0;d.media.pause();d.gain.gain.cancelScheduledValues(graph.currentTime);d.gain.gain.value=0}}
 function fadePrologue(){serial++;pending=false;const until=performance.now()+1000;for(const d of decks)if(d.track==='prologue'&&!d.media.paused&&!d.media.ended&&!d.priming){ramp(d.gain.gain,0,1);d.stopAt=until}}
 function allowed(p){return unlocked&&!muted&&volume>0&&!suspended&&!document.hidden&&p.audible&&!!p.track}
 async function start(track,offset=0,isLoop=false){
  const ticket=++serial;pending=true;requested=track;const previous=active,index=previous===0?1:0,d=decks[index];d.token++;const deckToken=d.token;d.priming=false;d.stopAt=0;d.media.pause();d.gain.gain.cancelScheduledValues(graph.currentTime);d.gain.gain.value=0;d.track=track;
  // 2026-11-20 user: in the unattended demo the result music ran on into the next sortie, because the old deck only faded once the new
  // one had started playing (slow on a phone). Fade the outgoing deck as soon as the scene changes instead of waiting for the new deck.
  if(previous>=0&&previous!==index){const old=decks[previous];if(old.track!==track&&!(old.track==='prologue'&&old.stopAt>performance.now())&&!old.media.paused){ramp(old.gain.gain,0,.65);old.stopAt=performance.now()+700}}
  const valid=()=>ticket===serial&&allowed(policy(root.musicContext()))&&scene===track;
  try{
   for(let attempt=0;attempt<2;attempt++){
    d.media.src=tracks[track].sources[d.format];d.media.currentTime=offset;
    try{await d.media.play();break}catch(error){if(!valid())return;if(error.name==='NotAllowedError'||attempt===1)throw error;d.format=d.format==='mp3'?'ogg':'mp3'}
   }
   if(!valid()){if(d.token===deckToken)d.media.pause();return}
   active=index;pending=false;transitions++;if(isLoop)loops++;lastError='';ramp(d.gain.gain,1,track==='result'?.04:.65);
   if(previous>=0&&previous!==index){const old=decks[previous],now=performance.now(),fading=old.track==='prologue'&&old.stopAt>now,remaining=fading?old.stopAt-now:700;ramp(old.gain.gain,0,fading?remaining/1000:.65);old.stopAt=now+remaining}
  }catch(error){if(ticket===serial){stopAll();lastError=error.name+': '+error.message;}}
 }
 function refresh(){
  for(const b of document.querySelectorAll('[data-bgm-toggle]')){const audible=!muted&&volume>0;b.textContent=audible?unlocked?'BGM ON':'BGM 再生':'BGM OFF';b.setAttribute('aria-pressed',String(audible));b.setAttribute('aria-label',audible?'BGMを消音':'BGMを有効化')}
  for(const slider of document.querySelectorAll('[data-bgm-volume]'))slider.value=String(Math.round(volume*100));
 }
 // 2026-12-17 (user: more impact): a heavy blast or a machine going down dips the battle music for a moment (k is the
 // depth, 0..0.6, recovering over about a second), so the blast has room. Called from sfx() in game-audio.js.
 let impactK=0,impactAt=0;
 function impact(k=.35){const now=performance.now(),left=impactK*Math.exp(-(now-impactAt)/380);impactK=Math.max(left,Math.min(.6,k));impactAt=now;update()}
 function update(){
  // 2026-12-22 Beck: if the main script stopped before it set musicContext (no WebGL), this 100 ms tick threw every time. Wait for it.
  if(typeof root.musicContext!=='function')return;
  const p=policy(root.musicContext()),previous=scene;if(scene!==p.track)lastError='';scene=p.track;
  if(graph&&previous==='prologue'&&scene!=='prologue'&&unlocked&&!muted&&volume>0&&!suspended&&!document.hidden)fadePrologue();
  if(pending&&requested!==scene)stopAll();
  const now=performance.now();for(const d of decks)if(d.stopAt&&now>=d.stopAt){d.media.pause();d.gain.gain.value=0;d.stopAt=0}
  if(!graph||!allowed(p)){const fading=graph&&!p.track&&unlocked&&!muted&&volume>0&&!suspended&&!document.hidden&&decks.some(d=>d.track==='prologue'&&!d.media.paused&&d.stopAt>now);if(fading){bus.gain.setTargetAtTime(volume,graph.currentTime,.12);return}if(graph&&(decks.some(d=>!d.media.paused&&!d.priming)||pending))stopAll();return}
  const dip=impactK*Math.exp(-(performance.now()-impactAt)/380),desired=volume*(p.duck?.35:1)*(1-dip);if(Math.abs(bus.gain.value-desired)>.002)bus.gain.setTargetAtTime(desired,graph.currentTime,dip>.02?.035:.12);
  if(pending||lastError)return;
  const d=decks[active];
  if(!d||d.track!==scene){start(scene);return}
  if(scene==='prologue'&&d.stopAt){d.stopAt=0;ramp(d.gain.gain,1,.25)}
  const end=Number.isFinite(d.media.duration)&&d.media.duration>0?d.media.duration:tracks[scene].end;
  if(tracks[scene].once&&(d.media.ended||d.media.currentTime>=end-.05)){d.media.pause();d.gain.gain.value=0;return}
  if(!tracks[scene].once&&(d.media.ended||d.media.currentTime>=end-.65)){start(scene,tracks[scene].start,true);return}
  if(d.media.paused){d.gain.gain.value=1;const ticket=serial,token=d.token;d.media.play().then(()=>{if(token===d.token&&(ticket!==serial||!allowed(policy(root.musicContext()))))d.media.pause()}).catch(e=>{if(ticket===serial&&token===d.token)lastError=e.name+': '+e.message});return}
 }
 function unlock(e){if(!e.isTrusted)return;if(!unlocked&&!muted&&volume>0&&e.target.closest?.('[data-bgm-toggle]'))activateMusicClick=true;try{setup();if(!unlocked||lastError.startsWith('NotAllowedError'))lastError='';unlocked=true;suspended=false;primeDecks();graph.resume().then(update).catch(()=>{});refresh();update()}catch(error){lastError=error.message}}
 document.addEventListener('pointerdown',unlock,true);document.addEventListener('keydown',unlock,true);
 document.addEventListener('click',e=>{if(!e.target.closest('[data-bgm-toggle]'))return;if(activateMusicClick){activateMusicClick=false;refresh();update();return}muted=!muted&&volume>0;if(!muted&&volume<=0){volume=.5;try{localStorage.setItem('ivBgmVolume',String(volume))}catch(_){}}lastError='';try{localStorage.setItem('ivBgmMuted',muted?'1':'0')}catch(_){}refresh();update()});
 document.addEventListener('input',e=>{if(!e.target.matches('[data-bgm-volume]'))return;volume=Math.max(0,Math.min(1,+e.target.value/100));lastError='';try{localStorage.setItem('ivBgmVolume',String(volume))}catch(_){}refresh();update()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(graph)stopAll()}else{suspended=false;update()}});
 window.addEventListener('pagehide',()=>{suspended=true;if(graph)stopAll()});window.addEventListener('pageshow',()=>{suspended=false;update()});
 root.GameMusic={update,refresh,unlock,impact,state:()=>({track:scene,activeTrack:decks[active]?.track||null,source:decks[active]?.media.currentSrc||null,format:decks[active]?.format||null,playing:decks.some(d=>!d.media.paused&&d.gain.gain.value>0),muted,volume,unlocked,currentTime:decks[active]?.media.currentTime||0,duration:tracks[scene]?.end||0,streams:decks.filter(d=>!d.media.paused).length,transitions,loops,duck:policy(root.musicContext()).duck,effectiveGain:bus?.gain.value||0,error:lastError})};
 refresh();setInterval(update,100);
})(typeof window==='undefined'?globalThis:window);
