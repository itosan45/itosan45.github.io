/* Unlock only on user gestures; gameplay/outcome sounds are emitted by their actions. */
(function(){
 const mutedButton=e=>e.target.closest?.('#sound,#ivSoundToggle,#titleAudio');
 for(const type of ['pointerdown','keydown'])document.addEventListener(type,e=>{if(!mutedButton(e))window.GameAudio?.unlock(e)},true);
 document.addEventListener('click',e=>{const b=e.target.closest?.('button,summary,a.utility');if(!b||b.disabled)return;const event=AudioCatalog.control({id:b.id,buy:b.dataset.buy,weapon:b.classList.contains('weapon')||b.classList.contains('direct-weapon'),roomTab:b.dataset.roomTab});if(event)window.GameAudio?.play(event)},true);
 document.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;const b=e.target.closest?.('#intermission button,#systemMenu button');if(b&&!b.disabled&&!b.contains(e.relatedTarget))window.GameAudio?.play('uiCursor')});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)window.GameAudio?.stop()});
 window.addEventListener('pagehide',()=>window.GameAudio?.stop());
})();
