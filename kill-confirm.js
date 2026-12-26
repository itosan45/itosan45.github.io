/* "DESTROYED" kill confirmation (2026-11-16 user, after OMEGA PHENEX): a short tag pinned to the wreck for ~0.9 s,
   with a quick ring flash. DOM only, so it costs nothing on the GPU. */
(function(){
 'use strict';
 const pool=[];
 const st=document.createElement('style');
 st.textContent='.kc-tag{position:fixed;left:0;top:0;z-index:30;pointer-events:none;transform:translate(-50%,-150%);font:700 13px/1 Arial,sans-serif;letter-spacing:.22em;color:#071012;background:#7fe7f0;padding:4px 8px 4px 10px;box-shadow:0 0 12px #7fe7f099;opacity:0;white-space:nowrap}'
  +'.kc-tag.on{animation:kcIn .9s ease-out forwards}.kc-ring{position:fixed;left:0;top:0;z-index:29;pointer-events:none;width:64px;height:64px;margin:-32px 0 0 -32px;border:2px solid #fff;border-radius:50%;opacity:0}'
  +'.kc-ring.on{animation:kcRing .45s ease-out forwards}'
  +'@keyframes kcIn{0%{opacity:0;transform:translate(-50%,-110%) scale(1.25)}12%{opacity:1;transform:translate(-50%,-150%) scale(1)}75%{opacity:1}100%{opacity:0;transform:translate(-50%,-175%)}}'
  +'@keyframes kcRing{0%{opacity:.9;transform:scale(.3)}100%{opacity:0;transform:scale(1.8)}}'
  +'@media (max-height:520px){.kc-tag{font-size:11px}}';
 document.head.appendChild(st);
 function item(){let it=pool.find(p=>!p.busy);if(!it){if(pool.length>=4)return null;const tag=document.createElement('div');tag.className='kc-tag';tag.textContent='DESTROYED';const ring=document.createElement('div');ring.className='kc-ring';document.body.append(ring,tag);it={tag,ring,busy:false};pool.push(it)}return it}
 function show(pos,offsetY=6){
  if(!pos||typeof camera==='undefined'||!window.THREE)return;
  const v=new THREE.Vector3(pos.x,pos.y+offsetY,pos.z).project(camera);if(v.z>1||v.z<-1||Math.abs(v.x)>1.1||Math.abs(v.y)>1.1)return;
  const it=item();if(!it)return;it.busy=true;const x=(v.x+1)/2*innerWidth,y=(1-v.y)/2*innerHeight;
  for(const el of [it.tag,it.ring]){el.style.left=x+'px';el.style.top=y+'px';el.classList.remove('on');void el.offsetWidth;el.classList.add('on')}
  setTimeout(()=>{it.busy=false},950);
 }
 window.KillConfirm={show};
})();
