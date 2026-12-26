/* In-battle broadcasts (docs/design/2026-11-09-baikonur-broadcast.md).
   2026-11-09 user: "partway through a stage, a speech comes in over a radio-like sound, a declaration of war, and then something big happens";
   "English voice with Japanese subtitles is fine"; "the speech should be long"; "put it into Baikonur".
   Stage 5 (Baikonur): once the defence is under way the ASH COUNCIL cuts in on every frequency (1:45, English, Japanese subtitles).
   The broadcast pauses with the game (menu, event scenes, the hangar, a hidden tab) and picks up where it stopped.
   When it ends a large missile climbs from a launch site to the north-east and the squad reacts on the radio;
   the BASILISK waits for that before it wakes, so the boss fight never talks over the speech.
   index.html passes its state and helpers to init() (see `hooks`). */
(function(root){
 'use strict';
 const DIR='./assets/audio/broadcast/',VER='?v=kokoro-1';
 // One speech per stage (stage 12 added 2026-11-09, aktau design memo): the port's mid-battle relay of the ceasefire
 // conference, where the commander publishes the suppressed withdrawal record. Until the audio files exist the
 // subtitles run on the game clock (see tick()).
 // 2026-12-17 (user: replace the voice, free and fine for commercial use): both speeches are now read by Kokoro-82M
 // (Apache-2.0, voice am_michael) in place of the ElevenLabs takes; lengths follow the new audio (105.8 s and 94.2 s).
 const SPEECHES={
  5:{id:'ash-declaration',src:{mp3:DIR+'ash-council-declaration-long-radio.mp3'+VER,ogg:DIR+'ash-council-declaration-long-radio.ogg'+VER},subs:DIR+'ash-council-declaration-long.ja.json'+VER,length:106,
   header:'ASH COUNCIL ／ 全周波数放送 ── 傍受'},
  12:{id:'aktau-address',src:{mp3:DIR+'aktau-address-radio.mp3'+VER,ogg:DIR+'aktau-address-radio.ogg'+VER},subs:DIR+'aktau-address.ja.json'+VER,length:94.5,
   header:'停戦会議中継 ／ 全周波数放送 ── 傍受'}
 };
 let SPEECH=SPEECHES[5];
 const pickSpeech=()=>{const s=SPEECHES[env().stage];if(s&&s!==SPEECH){SPEECH=s;subs=null;subsLoading=null;if(audioEl){audioEl.pause();audioEl.src=audioEl.canPlayType('audio/mpeg')?SPEECH.src.mp3:SPEECH.src.ogg}}return SPEECH};
 // Fallback when the event scene cannot open: the same beats on the field radio. [seconds after the speech, speaker, line]
 const AFTER=[[1.2,'ROOST NINE / 警告','北東の発射場に熱源！　大型ミサイル、発射されました！'],[7.4,'SHRIKE 2','隊長……あれ、まさか核ですか……！？'],
  [12.4,'復興司令部 / J・アンダーソン大佐','ASH ORDER は本気だ。二度目の「アッシュ・デイ」を始めるつもりだ。'],[18.2,'SHRIKE 1','まずは目の前だ。退避船を上げる。この場所だけは渡さない。']];
 const LEAD=6,INTRO=3.2,IGNITE=.5,FALLBACK_END=23;// LEAD: seconds of fighting before the cut-in; INTRO: the operator's warning before the voice
 // The pad is placed relative to the squad when the launch starts (north-east, about 420 m out), so it is always in range and in the haze, not lost in fog.
 const PAD_DIR={x:.55,z:-.835},PAD_RANGE=420,PAD={x:270,z:-430};
 let gameClock=false,el=null,subs=null,subsLoading=null,audioEl=null,run=null,coarse=false,hooks={},lead=0;
 const env=()=>{try{return hooks.env?.()||{}}catch(_){return {}}};
 const call=(name,...a)=>{try{return hooks[name]?.(...a)}catch(e){console.warn('broadcast',name,e)}};
 function ui(){
  if(el)return el;
  const style=document.createElement('style');
  style.textContent='#ivBroadcast{position:absolute;left:50%;top:15%;transform:translateX(-50%);width:min(680px,84vw);text-align:center;pointer-events:none;z-index:6;opacity:0;transition:opacity .35s}'
   +'#ivBroadcast.on{opacity:1}#ivBroadcast b{display:inline-block;font:600 11px/1.2 sans-serif;letter-spacing:3px;color:#ffb46a;background:#2a0e08cc;border:1px solid #ff8a4a88;padding:4px 10px;margin-bottom:6px}'
   +'#ivBroadcast b i{display:inline-block;width:7px;height:7px;border-radius:50%;background:#ff4a2a;margin-right:7px;vertical-align:1px;animation:ivBcBlink 1s steps(2) infinite}'
   +'#ivBroadcast p{margin:0;font:600 17px/1.55 sans-serif;color:#fff2e4;text-shadow:0 0 3px #000,0 2px 6px #000c;white-space:pre-line;min-height:1.6em}'
   +'#ivBroadcast.noise p{animation:ivBcJitter .09s steps(2) infinite}'
   +'@keyframes ivBcBlink{50%{opacity:.15}}@keyframes ivBcJitter{50%{transform:translateX(1px);opacity:.82}}'
   +'@media (max-width:760px),(max-height:520px){#ivBroadcast{top:11%}#ivBroadcast b{font-size:9px;letter-spacing:2px}#ivBroadcast p{font-size:13px}}';
  document.head.appendChild(style);
  el=document.createElement('div');el.id='ivBroadcast';el.setAttribute('aria-live','polite');el.innerHTML='<b><i></i><span></span></b><p></p>';
  (document.getElementById('hud')||document.body).appendChild(el);return el;
 }
 function loadSubs(){if(subs)return Promise.resolve(subs);if(!subsLoading)subsLoading=fetch(SPEECH.subs).then(r=>r.ok?r.json():[]).catch(e=>{console.warn('broadcast subtitles',String(e));return []}).then(list=>{subs=Array.isArray(list)&&list.length?list:null;if(!subs)subsLoading=null;return subs||[]});return subsLoading}
 function volume(){const s=root.GameAudio?.state?.();if(!s||!s.sound||s.muted)return 0;return Math.max(0,Math.min(1,(s.volume??.7)*1.15))}
 function makeAudio(){
  if(audioEl)return audioEl;audioEl=new Audio();audioEl.preload='auto';
  audioEl.src=audioEl.canPlayType('audio/mpeg')?SPEECH.src.mp3:SPEECH.src.ogg;
  audioEl.addEventListener('error',()=>{if(run)run.audioFailed=true});return audioEl;
 }
 // The game is "holding" whenever the player is not actually fighting: the broadcast stops with it.
 function held(e=env()){return !!(e.paused||e.over||e.title||document.hidden||root.StageStory?.active?.()||root.Intermission?.isOpen?.()||root.Deployment?.active?.()||root.MissionClear?.active?.())}
 function eligible(e=env()){
  if(!SPEECHES[e.stage]||!(e.campaign||e.demo)||e.title)return false; // demo too (2026-11-22 user)
  // Stage 12's relay only goes out once the port defence settles (act 1 done) — AktauRuntime raises that gate.
  if(e.stage===12)return !!root.AktauRuntime?.broadcastReady?.();
  return true;
 }
 function begin(){
  pickSpeech();
  run={phase:'intro',t:0,line:-1,audioFailed:false,after:0,afterLine:0,missile:null,scene:false};
  loadSubs();makeAudio();try{audioEl.currentTime=0}catch(_){}audioEl.load?.();
  call('radio','ROOST NINE / 警告','全周波数に割り込み！　発信元不明……放送です！');
 }
 function enterSpeech(at){run.phase='speech';run.t=at;const s=ui();s.querySelector('span').textContent=SPEECH.header;s.querySelector('p').textContent='';s.classList.add('on');call('sfx','radioOpen');if(at>0&&audioEl){try{audioEl.currentTime=at}catch(_){}}}
 // Event preview (event-preview.js): start right away, optionally late into the speech or straight at the launch scene.
 function previewStart({from=0,launch=false}={}){stop();pickSpeech();if(launch){run={phase:'launch',t:0,line:-1,audioFailed:false,after:0,afterLine:0,missile:null};if(!startScene())run.phase='after';return true}
  begin();if(from>0)enterSpeech(Math.min(from,SPEECH.length-1));return true}
 function playAudio(){const a=audioEl;if(!a||run.audioFailed||!a.paused||run.playPending)return;a.volume=volume();const p=a.play();if(p?.catch){run.playPending=true;p.then(()=>{if(run)run.playPending=false}).catch(err=>{if(!run)return;run.playPending=false;
   // 2026-11-16 user: the speech never played on the phone. A blocked autoplay (NotAllowedError) is not a broken file: keep trying, it starts on the next tap.
   if(err?.name!=='NotAllowedError')run.audioFailed=true})}}
 // Mobile browsers only let an <audio> element play once a tap has started it: prime it on the first touch or key.
 function unlockOnGesture(){const go=()=>{const a=makeAudio();if(!a.paused)return;const v=a.volume;a.muted=true;const p=a.play();const done=()=>{a.pause();try{a.currentTime=0}catch(_){}a.muted=false;a.volume=v};if(p?.then)p.then(done).catch(()=>{a.muted=false});else done();
   root.removeEventListener?.('pointerdown',go,true);root.removeEventListener?.('keydown',go,true)};
  root.addEventListener?.('pointerdown',go,true);root.addEventListener?.('keydown',go,true)}
 unlockOnGesture();
 function pauseAudio(){if(audioEl&&!audioEl.paused)audioEl.pause()}
 function showLine(t){
  const list=subs||[];let idx=-1;for(let i=0;i<list.length;i++)if(t>=list[i].start&&t<list[i].end+.25){idx=i;break}
  if(idx!==run.line){run.line=idx;el.querySelector('p').textContent=idx>=0?list[idx].text:''}
 }
 // --- the launch: a large round climbing from a pad far to the north-east, with a smoke column that lingers ---
 function placePad(){const p=env().player?.g?.position;if(p){PAD.x=p.x+PAD_DIR.x*PAD_RANGE;PAD.z=p.z+PAD_DIR.z*PAD_RANGE}}
 function ignite(){
  const T=root.THREE,sc=hooks.scene;if(!T||!sc)return null;
  const m=root.MissileVisuals?.acquire?.(6,34);if(!m)return null;
  m.position.set(PAD.x,17,PAD.z);m.quaternion.identity();sc.add(m);
  call('sfx','warning');call('sfx','blast',new T.Vector3(PAD.x,0,PAD.z),1);
  root.Blasts?.explode?.({x:PAD.x,y:6,z:PAD.z},7,{linger:true,final:true});
  return {m,v:0,t:0,puff:0,boom:false,dir:new T.Vector3(0,1,0),tilt:new T.Vector3(.55,0,-.2).normalize()};
 }
 function tickMissile(s,dt){
  if(!s)return null;const T=root.THREE;s.t+=dt;s.v=Math.min(240,s.v+(s.t<2?3:11)*dt);
  // straight up off the pad, then a slow pitch-over toward the east as it gains speed
  const pitch=Math.min(.45,Math.max(0,(s.t-4)*.04));s.dir.set(s.tilt.x*pitch,1,s.tilt.z*pitch).normalize();
  s.m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),s.dir);s.m.position.addScaledVector(s.dir,s.v*dt);
  root.MissileVisuals?.trail?.({m:s.m},dt);
  s.puff-=dt;if(s.puff<=0&&root.Blasts?.plume){s.puff=coarse?.3:.16;const tail=s.dir.clone().multiplyScalar(-19).add(s.m.position);root.Blasts.plume(tail,s.t<3?7:5+Math.min(6,s.t*.35),s.t<3)}
  // the sound of the launch reaches the squad (about 500 m away) a beat and a half later, then rumbles off
  if(!s.boom&&s.t>1.5){s.boom=true;call('sfx','blast',null,.9);call('sfx','missile',null,1)}
  if(s.t>1.5&&s.t<8)call('shake',.34*(1-(s.t-1.5)/6.5));
  if(s.t>24||s.m.position.y>1550){root.MissileVisuals?.release?.(s.m);return null}
  return s;
 }
 // --- the event scene's cameras (StageStory 'icbm5', 22.7 s): the line cues are at 2.2, 6.0, 9.2, 13.6, 16.6, 20.8 ---
 function frame(dt){run.after+=dt;if(!run.missile&&!run.launched&&run.after>=IGNITE){run.launched=true;run.missile=ignite()}run.missile=tickMissile(run.missile,dt);root.MissileVisuals?.tick?.(dt);faceThePad(dt)}
 function faceThePad(dt){const e=env();for(const u of [e.player,...(e.allies||[])]){if(!u?.g)continue;const yaw=Math.atan2(PAD.x-u.g.position.x,PAD.z-u.g.position.z);let d=yaw-u.g.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));u.g.rotation.y+=d*Math.min(1,dt*1.6)}}
 function camera(){
  const T=root.THREE,e=env(),p=e.player?.g?.position;if(!T||!p)return null;
  const t=run.after,pad=new T.Vector3(PAD.x,0,PAD.z),d=pad.clone().sub(p).setY(0).normalize(),side=new T.Vector3(-d.z,0,d.x),mis=run.missile?.m.position||run.lastMissile||pad.clone().setY(40);
  if(run.missile)run.lastMissile=mis.clone();
  const V=(v)=>v.toArray();
  if(t<6){// low and wide behind the squad: the captain small at the left, the horizon and the pad's flash filling the frame (a slow push)
   const k=t/6,eye=p.clone().addScaledVector(d,-16+3*k).addScaledVector(side,-7).setY(p.y+3.2),look=pad.clone().setY(25+mis.y*.5*k);return {eye:V(eye),look:V(look),fov:40-5*k}}
  if(t<13.6){// a long lens from beside the pad (nothing between): the round climbing out of its own smoke, the frame riding up with it
   const k=(t-6)/7.6,eye=pad.clone().addScaledVector(side,-260).addScaledVector(d,-120).setY(14),look=mis.clone().addScaledVector(T.Object3D.DEFAULT_UP,-30*(1-k));return {eye:V(eye),look:V(look),fov:30-8*k}}
  if(t<16.6){// low among the squad, looking up past their heads at the climbing light
   const eye=p.clone().addScaledVector(d,-4).addScaledVector(side,3.2).setY(p.y+1.3),look=mis.clone().lerp(pad.clone().setY(mis.y*.5),.35);return {eye:V(eye),look:V(look),fov:62,roll:-.06}}
  // the captain against the column, low behind the machine (the line: "this place is not theirs")
  const k=Math.min(1,(t-16.6)/6),eye=p.clone().addScaledVector(d,-9+1.5*k).addScaledVector(side,-3.2).setY(p.y+2),look=p.clone().addScaledVector(d,80).setY(p.y+60-12*k);return {eye:V(eye),look:V(look),fov:56}
 }
 function startScene(){
  const e=env();if(!root.StageStory?.play||!e.player)return false;
  run.after=0;run.launched=false;placePad();
  // Enemy machines standing frozen beside the squad would sit in every shot: keep them out of the scene and put them back after.
  const hidden=(e.targets||[]).filter(t=>t?.enemy&&!t.dead&&t.g?.visible&&!t.landBoss);for(const t of hidden)t.g.visible=false;
  const restore=()=>{for(const t of hidden)if(!t.dead)t.g.visible=true};
  const ok=root.StageStory.play('icbm5',{unit:e.player,frame,camera,onEnd:()=>{restore();if(run){if(run.missile){root.MissileVisuals?.release?.(run.missile.m);run.missile=null}run.phase='done'}}});
  if(!ok)restore();return ok;
 }
 function tick(dt){
  const e=env();
  if(!run){
   if(!eligible(e)){lead=0;return}
   pickSpeech();loadSubs();// fetch the subtitles as soon as the stage is up, well before the cut-in
   // the cut-in comes a few seconds into the defence (after the arrival talk, out of the sortie)
   if(held(e))return;lead+=dt;if(lead<LEAD)return;lead=0;begin();return;
  }
  if(run.phase==='done')return;
  if(!eligible(e)||e.over||(root.MissionClear?.active?.()&&run.phase!=='launch')){stop();return}
  if(run.phase==='launch')return;// StageStory drives frame()/camera() until onEnd
  const hold=held(e);
  if(run.phase==='intro'){if(hold)return;run.t+=dt;if(run.t>=INTRO)enterSpeech(0);return}
  if(run.phase==='speech'){
   if(hold){pauseAudio();el.classList.remove('on');return}
   el.classList.add('on');
   const a=audioEl;let t;if(gameClock&&!run.audioFailed){run.audioFailed=true;pauseAudio()}
   if(a&&!run.audioFailed){playAudio();a.volume=volume();t=a.currentTime||0;
    // If the media never starts (blocked or still buffering for a long time) the subtitles carry on on the game clock.
    if(a.paused||a.readyState<3){run.t+=dt;if((run.t>5&&t<.05)||gameClock){run.audioFailed=true;pauseAudio();run.t=Math.max(run.t,t)}if(run.audioFailed)t=run.t}else run.t=t;
   }else{run.t+=dt;t=run.t}
   showLine(t);el.classList.toggle('noise',t<1||t>SPEECH.length-2.2);
   if((a&&a.ended)||t>=SPEECH.length){pauseAudio();el.querySelector('p').textContent='';el.classList.remove('on','noise');call('sfx','radioOpen');
    // Stage 5 rolls into the missile launch scene; the port's broadcast hands over to its stage runtime instead
    // (the escort ships leave, the black squad lands), which listens for the speechEnd hook.
    if(env().stage===12){run.phase='done';call('speechEnd')}else{run.phase=startScene()?'launch':'after';run.after=0}}
   return;
  }
  if(run.phase==='after'){// fallback: no event scene, the beats on the field radio
   if(hold)return;
   if(run.after===0)placePad();run.after+=dt;if(!run.launched&&run.after>=IGNITE){run.launched=true;run.missile=ignite()}
   run.missile=tickMissile(run.missile,dt);
   while(run.afterLine<AFTER.length&&run.after>=AFTER[run.afterLine][0]){const [,who,msg]=AFTER[run.afterLine++];call('radio',who,msg)}
   if(run.after>=FALLBACK_END&&!run.missile)run.phase='done';
  }
 }
 function stop(){pauseAudio();if(audioEl){try{audioEl.currentTime=0}catch(_){}}if(run?.missile)root.MissileVisuals?.release?.(run.missile.m);run=null;lead=0;if(el){el.classList.remove('on','noise');el.querySelector('p').textContent=''}}
 const active=()=>!!run&&(run.phase==='speech'||run.phase==='intro');
 // The BASILISK waits until the speech and the launch are over (it would otherwise talk over them).
 const holdsBoss=()=>env().stage===5&&eligible()&&(!run||run.phase!=='done');
 // hooks: {env:()=>({stage,campaign,demo,title,paused,over,player,allies}), scene, shake(k), radio(who,msg), sfx(type,source,gain)}
 function init(opts={}){coarse=!!opts.coarse;hooks=opts;ui()}
 function state(){return run?{phase:run.phase,t:run.phase==='speech'?(audioEl&&!run.audioFailed?audioEl.currentTime:run.t):run.phase==='intro'?run.t:run.after,line:run.line,text:el?.querySelector('p').textContent||'',audio:audioEl?{paused:audioEl.paused,src:audioEl.currentSrc,failed:run.audioFailed,volume:audioEl.volume,ready:audioEl.readyState}:null,subs:subs?.length||0,missile:run.missile?{y:+run.missile.m.position.y.toFixed(1),t:+run.missile.t.toFixed(2)}:null}:{phase:'idle',lead}}
 // For tests: jump the speech clock (seconds) without waiting for it.
 function seek(t){if(!run)return false;if(run.phase==='intro'){run.t=INTRO;return true}if(run.phase!=='speech')return false;if(audioEl&&!run.audioFailed){try{audioEl.currentTime=t}catch(_){}}run.t=t;return true}
 // For tests that are about something else: treat this run's broadcast as already heard.
 // For tests: drive the subtitles on the game clock (a synchronous test loop never lets the media advance).
 function useGameClock(on=true){gameClock=!!on}
 function finish(){stop();run={phase:'done'}}
 root.Broadcast={init,tick,stop,reset:stop,finish,useGameClock,previewStart,active,holdsBoss,state,seek,speech:SPEECHES[5],speeches:SPEECHES,current:()=>SPEECH};
})(typeof window!=='undefined'?window:globalThis);
