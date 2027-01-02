/* Original title reveal: metal letter impacts, sensor activation, then music. */
(function(){'use strict';
 const splash=document.createElement('section');splash.id='titleSplash';splash.hidden=true;splash.setAttribute('aria-label','IRON VERDICT タイトル');
 const letters=word=>Array.from(word).map(c=>'<i class="splashLetter" aria-hidden="true">'+c+'</i>').join('');
 // Keep essential image sizing on the elements for cached older stylesheets.
 splash.innerHTML='<img class="splashArt splashArtOff" alt="" aria-hidden="true" decoding="async" style="width:100%;height:100%;object-fit:contain"><img class="splashArt splashArtOn" alt="" aria-hidden="true" decoding="async" style="width:100%;height:100%;object-fit:contain"><p class="splashStatus" role="status" hidden></p><h1 class="splashLogo" aria-label="IRON VERDICT 灰燼の小隊"><span>'+letters('IRON')+'</span> <strong>'+letters('VERDICT')+'</strong><small>灰燼の小隊</small></h1><button id="enterMenu" type="button" aria-label="メニューを開く" hidden disabled><span>TOUCH START</span></button>';document.body.appendChild(splash);
 const back=document.createElement('button');back.id='titleBack';back.type='button';back.className='utility';back.textContent='タイトル演出を再生';document.querySelector('.title-actions').appendChild(back);
 // Developer tools stay out of the player's title screen; ?dev=1 brings them back (2026-11-15 stage-2 audit).
 if(!/[?&]dev=1/.test(globalThis.location?.search||'')){for(const e of [back,document.getElementById('titleActionViewer'),document.getElementById('musicTrialLink')])if(e){e.hidden=true;e.style.setProperty('display','none','important')}}
 let artReady=false,artwork='loading',artEpoch=0;
 const art=[...splash.querySelectorAll('.splashArt')],status=splash.querySelector('.splashStatus');
 function artworkUI(){
  if(!isSplash())return;
  status.hidden=artReady;button.setAttribute('aria-label',artwork==='error'?'背景を再読み込み':'メニューを開く');status.textContent=artwork==='error'?'タイトル背景を読み込めませんでした。':'タイトル背景を読み込み中…';
  if(!artReady){button.hidden=artwork!=='error';button.disabled=artwork!=='error';button.querySelector('span').textContent='背景を再読み込み'}
  else{button.querySelector('span').textContent='TOUCH START';button.hidden=phase!=='ready';button.disabled=phase!=='ready'}
 }
 async function loadArt(image,file,ticket){
  for(let attempt=0;attempt<3&&ticket===artEpoch;attempt++){
   if(attempt)await new Promise(resolve=>setTimeout(resolve,attempt*250));
   if(ticket!==artEpoch)return false;
   const ok=await new Promise(resolve=>{
    let done=false;const finish=value=>{if(done)return;done=true;clearTimeout(timer);image.onload=image.onerror=null;resolve(value&&ticket===artEpoch)};
    const timer=setTimeout(()=>finish(false),8000);
    image.onerror=()=>finish(false);
    image.onload=async()=>{try{if(image.decode)await image.decode();finish(image.naturalWidth>0)}catch(_){finish(false)}};
    image.src='./assets/intermission/'+file+(attempt?'?title-retry='+ticket+'-'+attempt:'');
   });
   if(ok)return true;
  }
  return false;
 }
 function loadArtwork(){
  const ticket=++artEpoch;artReady=false;artwork='loading';artworkUI();
  Promise.all(art.map((image,i)=>loadArt(image,['kestrel-title-dark.webp','kestrel-title-front.webp'][i],ticket))).then(loaded=>{
   if(ticket!==artEpoch)return;artReady=loaded.every(Boolean);artwork=artReady?'ready':'error';
   if(artReady)document.getElementById('titleScreen').style.setProperty('--title-art','url("'+art[1].src+'")');
   artworkUI();
  });
 }
 const glyphs=[...splash.querySelectorAll('.splashLetter')],button=splash.querySelector('button'),reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 let phase='hidden',frame=0,last=null,elapsed=0,letterIndex=0,contactIndex=0;
 const isSplash=()=>document.body.dataset.screen==='splash';
 function cancel(){cancelAnimationFrame(frame);frame=0;last=null;window.GameAudio?.stopEvent('titleImpact')}
 function music(){window.GameMusic?.update();window.GameMusic?.refresh()}
 function step(now){
  if(!isSplash()||splash.hidden){cancel();phase='hidden';return}
  if(document.hidden||!artReady){last=null;frame=requestAnimationFrame(step);return}
  if(last!==null)elapsed+=Math.min(100,now-last);last=now;
  const spacing=reduced()?180:280,lead=350,contact=reduced()?0:65;
  while(letterIndex<glyphs.length&&elapsed>=lead+letterIndex*spacing){
   glyphs[letterIndex++].classList.add('is-struck');
  }
  while(contactIndex<glyphs.length&&elapsed>=lead+contactIndex*spacing+contact){
   contactIndex++;window.GameAudio?.play('titleImpact');
   if(!reduced()){splash.classList.remove('is-impact');void splash.offsetWidth;splash.classList.add('is-impact')}
  }
  const eyesAt=lead+(glyphs.length-1)*spacing+520;
  if(phase==='striking'&&elapsed>=eyesAt){phase='eyes';splash.classList.add('eyes-on');splash.dataset.phase=phase;music()}
  if(phase==='eyes'&&elapsed>=eyesAt+650){phase='ready';splash.dataset.phase=phase;button.hidden=false;button.disabled=false;splash.classList.add('is-ready');frame=0;return}
  frame=requestAnimationFrame(step);
 }
 function show(){
  window.DemoStages?.cancel();cancel();titleActive=true;titleElapsed=0;paused=false;phase='striking';elapsed=0;letterIndex=0;contactIndex=0;
  splash.classList.remove('eyes-on','is-impact','is-ready');glyphs.forEach(g=>g.classList.remove('is-struck'));button.hidden=true;button.disabled=true;splash.dataset.phase=phase;
  document.body.dataset.screen='splash';document.getElementById('hud').style.visibility='hidden';splash.hidden=false;document.getElementById('titleScreen').style.display='none';clock.getDelta();artworkUI();music();frame=requestAnimationFrame(step);
 }
 function enter(){if(isSplash()&&!artReady){if(artwork==='error')loadArtwork();return}if(!player||!isSplash()||phase!=='ready')return;if(matchMedia('(pointer:coarse)').matches)window.enterAndroidFullscreen?.();cancel();phase='hidden';titleActive=true;titleElapsed=0;paused=false;document.body.dataset.screen='title';splash.hidden=true;document.getElementById('titleScreen').style.display='flex';window.DemoStages?.init();enableSound();music();clock.getDelta();document.getElementById('sortie').focus({preventScroll:true})}
 button.onclick=enter;back.onclick=show;
 document.addEventListener('keydown',e=>{if(isSplash()&&['Enter','Space'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)enter()}else if(e.code==='Escape'&&document.body.dataset.screen==='title'&&titleActive/* read last: it throws if 3D setup stopped the boot */){e.preventDefault();e.stopImmediatePropagation();show()}},true);
 document.addEventListener('visibilitychange',()=>{last=null;splash.classList.toggle('is-paused',document.hidden)});
 window.addEventListener('pagehide',cancel);
 window.addEventListener('pageshow',()=>{if(isSplash()&&phase!=='ready'&&!frame){last=null;frame=requestAnimationFrame(step)}});
 window.TitleGate={show,enter,isSplash,holdsMusic:()=>document.body.dataset.screen==='loading'||(isSplash()&&phase==='striking'),isRevealing:()=>isSplash()&&phase!=='ready',state:()=>({phase,letters:letterIndex,impacts:contactIndex,elapsed,artwork})};
 loadArtwork();
})();
