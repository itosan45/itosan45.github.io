/* Startup comfort notice (2026-10-26 user): when the phone looks short of headroom, ask the player to close background
   apps before playing. Shown on the "touch to begin" gate (or the title), never during a sortie. The check samples
   ~3 s of frame pacing once the game has loaded; a phone with 4 GB or less also gets the advice once on first launch. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PerfNotice=api.install(root)})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const KEY='iron-verdict.perf-notice.v1',SAMPLE_MS=3000,SLOW_MEDIAN=34,HITCH_MS=100,HITCH_SHARE=.08,LOW_MEMORY_GB=4;
 // intervals: frame-to-frame milliseconds. memory: navigator.deviceMemory (GB, may be undefined). stored: saved state.
 function decide({intervals=[],memory,stored={}}={}){
  if(stored.never)return {show:false,reason:'never'};
  const sorted=[...intervals].sort((a,b)=>a-b),median=sorted.length?sorted[Math.floor(sorted.length/2)]:0,hitches=intervals.filter(ms=>ms>=HITCH_MS).length,share=intervals.length?hitches/intervals.length:0;
  const slow=intervals.length>=10&&(median>SLOW_MEDIAN||share>=HITCH_SHARE);
  if(slow)return {show:true,reason:'slow',median,share};
  if(!stored.seen&&Number.isFinite(memory)&&memory<=LOW_MEMORY_GB)return {show:true,reason:'low-memory',median,share};
  return {show:false,reason:'ok',median,share};
 }
 function install(win){
  const doc=win.document;let stored={};try{stored=JSON.parse(win.localStorage.getItem(KEY)||'{}')||{}}catch(_){stored={}}
  const save=()=>{try{win.localStorage.setItem(KEY,JSON.stringify(stored))}catch(_){}};
  let card=null,result=null,shown=false;
  const style=doc.createElement('style');style.textContent='#perfNotice{position:fixed;z-index:300;left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);width:min(440px,calc(100% - 24px));box-sizing:border-box;padding:14px 16px;background:#0b1f24;border:1px solid #c9a86a;border-radius:8px;color:#e6eee8;font:13px/1.6 Arial,sans-serif;box-shadow:0 6px 24px #000a}#perfNotice h2{margin:0 0 6px;font-size:15px;letter-spacing:.08em;color:#e8c58c}#perfNotice p{margin:0 0 6px}#perfNotice ul{margin:0 0 10px;padding-left:18px;color:#b9cdc2;font-size:12px}#perfNotice .pn-actions{display:flex;gap:8px;justify-content:flex-end}#perfNotice button{min-height:40px;padding:8px 14px;border:1px solid #6f8f86;background:#1b383d;color:#edf4ee;font:inherit;cursor:pointer;border-radius:4px}#perfNotice #perfNoticeOk{background:#d3b17d;color:#102328;border-color:#d3b17d}';
  // Only before or between sorties: the touch-to-begin gate, the prologue/title, never manual battle.
  // Only at the touch-to-begin gate and on the title menu: never over the prologue, whose subtitles it would cover (2026-10-31 user, after a data reset on a 4 GB phone), nor in the briefing room or a sortie.
  const calm=()=>doc.body.classList.contains('opening-wait')||doc.body.dataset.screen==='title';
  function close(never){if(!card)return;card.remove();card=null;stored.seen=true;if(never)stored.never=true;save()}
  function show(reason){if(card||!calm())return false;if(!style.isConnected)doc.head.appendChild(style);card=doc.createElement('section');card.id='perfNotice';card.setAttribute('role','dialog');card.setAttribute('aria-labelledby','perfNoticeTitle');card.dataset.reason=reason;
   card.innerHTML='<h2 id="perfNoticeTitle">快適に遊ぶために</h2><p>'+(reason==='slow'?'この端末は今、動作に余裕がないようです。':'この端末では、ほかのアプリの影響で動作が重くなることがあります。')+'バックグラウンドのアプリを閉じてから遊ぶと、戦闘中に固まりにくくなります。</p><ul><li>最近使ったアプリを閉じる</li><li>Chrome のほかのタブを閉じる</li><li>省電力モードをオフにする・充電しながら遊ばない</li></ul><div class="pn-actions"><button id="perfNoticeNever" type="button">今後表示しない</button><button id="perfNoticeOk" type="button">OK</button></div>';
   // The card sits over the touch-to-begin gate; its taps must not start the game underneath.
   for(const type of ['pointerdown','pointerup','click','touchstart'])card.addEventListener(type,e=>e.stopPropagation());
   card.querySelector('#perfNoticeOk').onclick=()=>close(false);card.querySelector('#perfNoticeNever').onclick=()=>close(true);doc.body.appendChild(card);return true}
  function measure(){const intervals=[];let last=null,start=null;return new Promise(resolve=>{const step=now=>{if(doc.hidden){last=null;win.requestAnimationFrame(step);return}if(start===null)start=now;if(last!==null)intervals.push(now-last);last=now;if(now-start<SAMPLE_MS)win.requestAnimationFrame(step);else resolve(intervals)};win.requestAnimationFrame(step)})}
  // Automated browsers (tests) render in software and would always look slow; only the notice's own test opts in.
  async function run(){if(stored.never||(win.navigator.webdriver&&!win.PERF_NOTICE_TEST))return;const ready=()=>{try{return win.gameState?.().modelReady}catch(_){return false}};
   for(let i=0;i<240&&!ready();i++)await new Promise(r=>win.setTimeout(r,500));
   const intervals=await measure();result=decide({intervals,memory:win.navigator.deviceMemory,stored});
   // When the measurement ends while the prologue is playing, the notice waits for the title menu instead of covering the subtitles.
   if(result.show)for(let i=0;i<720&&!card&&!shown;i++){if(show(result.reason)){shown=true;break}await new Promise(r=>win.setTimeout(r,500))}}
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',()=>run());else run();
  return {show,close,decide,state:()=>({open:!!card,stored:{...stored},result:result&&{...result}})};
 }
 return {install,decide,KEY};
});
