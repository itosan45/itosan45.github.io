/* Entrance cutscenes (2026-11-11 user direction): boss entrances are shown as Google Flow videos
 * so what the operator announces is literally what the player sees — the black trio surfacing
 * from the sea, the transforming ace streaking in and changing form. The in-game landing
 * animation read as three units standing in a row twitching, and the ace's approach did not
 * match the "fast object over the sea — it transformed" callout.
 * The overlay is a plain DOM layer: it does NOT hold the battle update, so the steered
 * approach/landing underneath keeps moving; the Aktau runtime only waits for the video before
 * opening the conversation scene that follows each entrance. Videos are muted and skippable;
 * a load error ends the cutscene immediately and the stage flow continues without it. */
(function(root){
 'use strict';
 const SRC={ace:'./assets/video/entrance/ace-arrival.mp4',carlo:'./assets/video/entrance/carlo-arrival.mp4'};
 let box=null,video=null,current=null;
 function build(){
  box=document.createElement('div');box.id='entranceCutscene';
  box.style.cssText='position:fixed;inset:0;background:#000;z-index:300;display:none;opacity:0;transition:opacity .45s ease';
  video=document.createElement('video');
  video.style.cssText='width:100%;height:100%;object-fit:cover;display:block';
  video.muted=false;video.playsInline=true;video.preload='auto';
  const skip=document.createElement('button');skip.type='button';skip.textContent='スキップ';
  skip.setAttribute('aria-label','登場シーンをスキップ');
  skip.style.cssText='position:absolute;right:18px;bottom:16px;padding:9px 18px;background:#101d20cc;color:#d7e3dc;border:1px solid #76958888;font:12px Arial;letter-spacing:2px;cursor:pointer';
  skip.onclick=()=>end();
  video.addEventListener('ended',()=>end());
  video.addEventListener('error',()=>end());
  box.append(video,skip);document.body.appendChild(box);
 }
 function play(name){
  const src=SRC[name];if(!src)return false;
  if(!box)build();
  current=name;box.style.display='block';
  // Carlo's movie runs UNDER the story scene layer (z 125) so the conversation
  // text and letterbox bars stay visible over it; the ace movie has no dialogue
  // of its own and keeps the top layer.
  box.style.zIndex=name==='carlo'?'120':'300';
  requestAnimationFrame(()=>{box.style.opacity='1'});
  video.src=src;video.currentTime=0;
  video.play()?.catch(()=>{video.muted=true;video.play()?.catch(()=>end())});
  return true;
 }
 function end(){
  if(!box||!current)return;current=null;
  box.style.opacity='0';
  setTimeout(()=>{if(!current){box.style.display='none';video.pause();video.removeAttribute('src');video.load()}},480);
 }
 function active(){return !!current}
 function warm(){for(const k in SRC){const v=document.createElement('video');v.preload='auto';v.muted=true;v.src=SRC[k]}}
 root.EntranceCutscene={play,end,active,warm};
})(window);
