/* Ending staff roll (task #85). Plays once after the first clear of the final mission (stage 8), before the
   result screen, over the user-supplied ending song (music/ending). Credits text follows the asset inventory
   artifacts/credits-inventory (muse/credits-inventory): required notices (OpenStreetMap / OpenMapTiles,
   SIL OFL font, MIT three.js) are always shown. Skippable; window.StaffRoll.play(onEnd) for previews. */
(function(){
 'use strict';
 const SECTIONS=[
  ['','IRON VERDICT'],
  ['STAFF',['企画・監督・制作 ─ WISE FACTORY','ディレクション・実装 ─ Claude Code','精密実装 ─ Codex','資料調査・3D制作 ─ Muse（ドラ）']],
  ['MUSIC',['音楽 ─ Suno で制作（有料プラン）','エンディング曲 ─「エンディングスタッフロール」']],
  ['THIRD-PARTY ASSETS',['Three.js ─ © 2010-2023 three.js authors (MIT License)','効果音 ─ 効果音ラボ (soundeffect-lab.info)','地図 ─ どこでもロケハン · © OpenStreetMap contributors · © OpenMapTiles','フォント ─ Rajdhani (SIL Open Font License 1.1)','地球の画像 ─ NASA Blue Marble (NASA Goddard Space Flight Center)','演奏音源 ─ GeneralUser GS / S. Christian Collins']],
  ['SPECIAL THANKS (CC0)',['Kenney ─ Particle Pack / Impact Sounds / Sci-Fi Sounds (kenney.nl)','Poly Haven ─ Aerial Sand / Rock 01 / Namaqualand Boulder 02 / Quarry 04 PureSky (polyhaven.com)','3D モデル生成 ─ Meshy AI']],
  ['','そして、ここまで戦ってくれたあなたへ。'],
  ['','THANK YOU FOR PLAYING']
 ];
 const SRC={ogg:'./music/ending/credits.ogg',mp3:'./music/ending/credits.mp3'};
 let box=null,audio=null,raf=0,done=null,t0=0,dur=0;
 function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
 function build(){
  box=document.createElement('section');box.id='staffRoll';box.hidden=true;box.setAttribute('aria-label','スタッフロール');
  const html=SECTIONS.map(([head,body])=>{const lines=Array.isArray(body)?body:[body];
   return '<div class="sr-sec">'+(head?'<h3>'+esc(head)+'</h3>':'')+lines.map(l=>head?'<p>'+esc(l)+'</p>':'<p class="sr-big">'+esc(l)+'</p>').join('')+'</div>'}).join('');
  box.innerHTML='<div class="sr-track">'+html+'</div><button type="button" id="staffRollSkip">スキップ</button>';
  const st=document.createElement('style');
  st.textContent='#staffRoll{position:fixed;inset:0;z-index:400;background:#000;color:#e9eef0;overflow:hidden;font-family:sans-serif}'
   +'#staffRoll .sr-track{position:absolute;left:0;right:0;top:100%;text-align:center;will-change:transform}'
   +'#staffRoll .sr-sec{margin:0 0 18vh}#staffRoll h3{font-size:13px;letter-spacing:.3em;color:#c9a96a;margin:0 0 14px;font-weight:600}'
   +'#staffRoll p{margin:0 0 10px;font-size:clamp(13px,2.4vw,18px);line-height:1.5;padding:0 16px}'
   +'#staffRoll .sr-big{font-size:clamp(20px,4.4vw,34px);letter-spacing:.12em}'
   +'#staffRollSkip{position:absolute;right:18px;bottom:16px;padding:9px 18px;background:#101d20cc;color:#d7e3dc;border:1px solid #76958888;font:12px Arial;letter-spacing:2px;cursor:pointer}';
  document.head.appendChild(st);document.body.appendChild(box);
  box.querySelector('#staffRollSkip').onclick=()=>end();
 }
 function frame(now){
  if(!box||box.hidden)return;
  const track=box.firstElementChild,h=track.offsetHeight+box.clientHeight,t=Math.min(1,(now-t0)/1000/dur);
  track.style.transform='translateY('+(-t*h)+'px)';
  if(t>=1){end();return}
  raf=requestAnimationFrame(frame);
 }
 function play(onEnd){
  if(!box)build();
  done=typeof onEnd==='function'?onEnd:null;
  window.GameMusic?.stop?.();
  audio=new Audio();audio.src=audio.canPlayType('audio/ogg')?SRC.ogg:SRC.mp3;audio.volume=.9;
  audio.play()?.catch(()=>{});
  dur=150; // seconds of scroll; the song (≈197 s) fades out at the end
  box.hidden=false;box.firstElementChild.style.transform='translateY(0)';t0=performance.now();
  cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);
  return true;
 }
 function end(){
  if(!box||box.hidden)return;
  cancelAnimationFrame(raf);box.hidden=true;
  if(audio){const a=audio;audio=null;let v=a.volume;const fade=setInterval(()=>{v-=.08;if(v<=0){clearInterval(fade);a.pause()}else a.volume=v},60)}
  const cb=done;done=null;cb?.();
 }
 window.StaffRoll={play,end,active:()=>!!box&&!box.hidden};
})();
