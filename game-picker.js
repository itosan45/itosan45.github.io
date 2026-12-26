/* In-game pickers that replace the browser's own form controls (2026-11-06 user: the equipment dropdown opened the phone's native list and
   "looked like a form on a homepage, not a game"; "ブラウザっぽさなくしたい").
   - GamePicker.cycler: ◀ [current item] ▶. Tapping the item opens an in-game list over the screen; ◀ ▶ step through the enabled items.
   - GamePicker.toggle: an on/off switch drawn in the game's style (role="checkbox", so keyboard and screen readers still work).
   Also turns off the browser behaviours that show through in play: long-press menus, text selection and image dragging. */
(function(root){
 'use strict';
 function cycler(doc,{id,label,options,value,onChange}){
  const box=doc.createElement('div');box.className='gp-cycler';if(id)box.id=id;box.setAttribute('role','group');box.setAttribute('aria-label',label||'');
  const prev=doc.createElement('button'),current=doc.createElement('button'),next=doc.createElement('button');
  prev.type=current.type=next.type='button';prev.className='gp-step gp-prev';next.className='gp-step gp-next';current.className='gp-value';
  prev.setAttribute('aria-label',(label||'')+' 前へ');next.setAttribute('aria-label',(label||'')+' 次へ');prev.textContent='◀';next.textContent='▶';
  let selected=value;
  const enabled=()=>options.filter(o=>!o.disabled);
  function paint(){const o=options.find(x=>x.value===selected);current.textContent=o?o.text:'—';current.setAttribute('aria-label',(label||'')+'：'+(o?o.text:''));box.dataset.value=selected??'';const list=enabled(),i=list.findIndex(x=>x.value===selected);prev.disabled=next.disabled=list.length<2||i<0&&!list.length}
  function choose(v){if(v===selected)return;selected=v;paint();onChange?.(v)}
  function step(d){const list=enabled();if(!list.length)return;let i=list.findIndex(x=>x.value===selected);i=i<0?0:(i+d+list.length)%list.length;choose(list[i].value)}
  prev.onclick=()=>step(-1);next.onclick=()=>step(1);
  current.onclick=()=>openMenu(doc,box,label,options,selected,choose);
  box.append(prev,current,next);paint();
  Object.defineProperty(box,'value',{get:()=>selected,set:v=>{selected=v;paint()}});
  return box}
 function openMenu(doc,anchor,label,options,selected,choose){
  closeMenus(doc);
  const host=anchor.closest('dialog,#intermission')||doc.body,shade=doc.createElement('div');shade.className='gp-shade';
  const menu=doc.createElement('div');menu.className='gp-menu';menu.setAttribute('role','listbox');menu.setAttribute('aria-label',label||'');
  const head=doc.createElement('div');head.className='gp-menu-head';head.textContent=label||'';menu.appendChild(head);
  for(const o of options){const b=doc.createElement('button');b.type='button';b.className='gp-option';b.dataset.value=o.value;b.setAttribute('role','option');b.setAttribute('aria-selected',String(o.value===selected));b.textContent=o.text;b.disabled=!!o.disabled;
   b.onclick=e=>{e.stopPropagation();shade.remove();choose(o.value)};menu.appendChild(b)}
  shade.onclick=e=>{if(e.target===shade)shade.remove()};shade.appendChild(menu);host.appendChild(shade);
  (menu.querySelector('[aria-selected="true"]:not(:disabled)')||menu.querySelector('.gp-option:not(:disabled)'))?.focus({preventScroll:true});
  shade.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();shade.remove();anchor.querySelector('.gp-value')?.focus()}})}
 function closeMenus(doc){for(const m of doc.querySelectorAll('.gp-shade'))m.remove()}
 function toggle(doc,{id,label,checked,onChange}){
  const b=doc.createElement('button');b.type='button';b.className='gp-toggle';if(id)b.id=id;b.setAttribute('role','checkbox');
  const lamp=doc.createElement('span');lamp.className='gp-lamp';lamp.setAttribute('aria-hidden','true');const text=doc.createElement('span');text.textContent=label||'';b.append(lamp,text);
  let on=!!checked;const paint=()=>{b.setAttribute('aria-checked',String(on));b.classList.toggle('on',on)};paint();
  b.onclick=()=>{on=!on;paint();onChange?.(on)};
  Object.defineProperty(b,'checked',{get:()=>on,set:v=>{on=!!v;paint()}});
  return b}
 // Browser behaviour that shows through in a game: long-press menus on images and buttons, and dragging images.
 if(root.document){root.document.addEventListener('contextmenu',e=>{if(!e.target.closest?.('input,textarea'))e.preventDefault()});root.document.addEventListener('dragstart',e=>{if(e.target.tagName==='IMG')e.preventDefault()})}
 // Replace a native <select> that is written in the page's HTML with a cycler that keeps its id, options, value and change events.
 function upgradeSelect(sel){if(!sel||sel.tagName!=='SELECT')return sel;const doc=sel.ownerDocument;
  const c=cycler(doc,{id:sel.id,label:sel.getAttribute('aria-label')||'',value:sel.value,options:[...sel.options].map(o=>({value:o.value,text:o.textContent,disabled:o.disabled})),onChange:()=>c.dispatchEvent(new Event('change',{bubbles:true}))});
  sel.replaceWith(c);return c}
 root.GamePicker={cycler,toggle,closeMenus,upgradeSelect};
 if(root.document){const up=()=>upgradeSelect(root.document.getElementById('frameSelect'));if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',up,{once:true});else up()}
})(typeof window==='undefined'?globalThis:window);
