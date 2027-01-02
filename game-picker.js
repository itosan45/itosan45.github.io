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
 // MENUを開いている間、後ろを触れなくする共通の管理（作戦室のMENU・戦闘中のSYSTEM MENU・子画面の一覧）。
 // 自分で付けた inert だけを外す（他が付けた inert は触らない）。縦向きの案内と会話窓は常に触れる。
 function focusGuard(win,doc){
  const EXEMPT='#portraitGuide,dialog[open]',SEL='summary,button,a[href],input,select,textarea,[tabindex]';
  const layers=[],owned=new Set();let generation=0,watching=null;
  const shown=e=>!!e&&e.isConnected&&(!e.checkVisibility||e.checkVisibility({checkVisibilityCSS:true}));
  const top=()=>layers[layers.length-1];
  const keeps=l=>[l.root,...l.keep.map(f=>f()).filter(Boolean)];
  function apply(){
   for(const e of owned)e.inert=false;owned.clear();
   const l=top();if(!l)return;
   const stay=[...keeps(l),...doc.querySelectorAll(EXEMPT)],path=new Set([doc.body]);
   for(const k of stay)for(let n=k.parentElement;n&&n!==doc.body;n=n.parentElement)path.add(n);
   for(const p of path){if(stay.includes(p))continue;for(const c of p.children){if(path.has(c)||stay.includes(c)||c.inert||/^(SCRIPT|STYLE|LINK)$/.test(c.tagName))continue;c.inert=true;owned.add(c)}}
  }
  // 閉じた後は、決まった場所（MENUの見出し・MENUボタン・一覧を開いたボタン）へキーボードの印を戻す。別の画面に隠れた場所へは戻さない
  function restore(l){const gen=generation;setTimeout(()=>{
   if(gen!==generation)return;const a=doc.activeElement;if(a&&a!==doc.body&&a.isConnected&&!l.root.contains(a)&&shown(a))return;
   const e=l.fallback?.();if(!e||!shown(e)||e.closest('[inert]'))return;const r=e.getBoundingClientRect(),h=doc.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(h&&(h===e||e.contains(h)))e.focus({preventScroll:true})},0)}
  function sync(){for(let i=layers.length-1;i>=0;i--){const l=layers[i];if(!l.root.isConnected||!l.alive()){layers.splice(i,1);generation++;restore(l)}}apply();watch()}
  function watch(){
   if(!layers.length){watching?.disconnect();watching=null;return}
   if(watching||!win.MutationObserver)return;
   watching=new win.MutationObserver(list=>{if(list.some(m=>[...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1)))sync()});
   watching.observe(doc.body,{childList:true,subtree:true})}
  function enter(name,o){
   const i=layers.findIndex(l=>l.name===name);if(i>=0)layers.splice(i,1);
   layers.push({name,root:o.root,keep:o.keep||[],alive:o.alive||(()=>shown(o.root)),escape:o.escape,fallback:o.fallback});
   generation++;apply();watch();return generation}
  function leave(name){const i=layers.findIndex(l=>l.name===name);if(i<0)return;const l=layers.splice(i,1)[0];generation++;apply();watch();restore(l)}
  function handleKey(e){
   if(layers.some(l=>!l.root.isConnected||!l.alive()))sync();
   const l=top();if(!l)return;
   if(e.code==='Tab'){e.preventDefault();e.stopImmediatePropagation();
    const list=keeps(l).flatMap(k=>[...(k.matches(SEL)?[k]:[]),...k.querySelectorAll(SEL)]).filter(x=>!x.disabled&&x.tabIndex>=0&&shown(x)&&x.getClientRects().length);
    if(!list.length)return;const i=list.indexOf(doc.activeElement),d=e.shiftKey?-1:1;
    list[i<0?(d>0?0:list.length-1):(i+d+list.length)%list.length].focus()}
   else if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)l.escape?.()}
   else{e.stopPropagation();  // ゲーム側のキー（背後の近道）へは渡さない。MENU内の決定と音量の矢印はそのまま効く
    if(!keeps(l).some(k=>k.contains(e.target))&&/^(Space|Enter|Arrow)/.test(e.code))e.preventDefault()}
  }
  win.addEventListener('keydown',handleKey,true);
  return {enter,leave,sync,handleKey,active:()=>top()?.name||null}}
 function openMenu(doc,anchor,label,options,selected,choose){
  closeMenus(doc);
  const host=anchor.closest('dialog,#intermission')||doc.body,shade=doc.createElement('div');shade.className='gp-shade';
  const menu=doc.createElement('div');menu.className='gp-menu';menu.setAttribute('role','listbox');menu.setAttribute('aria-label',label||'');
  const head=doc.createElement('div');head.className='gp-menu-head';head.textContent=label||'';menu.appendChild(head);
  for(const o of options){const b=doc.createElement('button');b.type='button';b.className='gp-option';b.dataset.value=o.value;b.setAttribute('role','option');b.setAttribute('aria-selected',String(o.value===selected));b.textContent=o.text;b.disabled=!!o.disabled;
   b.onclick=e=>{e.stopPropagation();shade.remove();choose(o.value)};menu.appendChild(b)}
  shade.onclick=e=>{if(e.target===shade)shade.remove()};shade.appendChild(menu);host.appendChild(shade);
  root.menuFocusGuard?.enter('picker',{root:shade,escape:()=>{shade.remove();anchor.querySelector('.gp-value')?.focus()},fallback:()=>anchor.querySelector('.gp-value')});
  (menu.querySelector('[aria-selected="true"]:not(:disabled)')||menu.querySelector('.gp-option:not(:disabled)'))?.focus({preventScroll:true});
  // 一覧は選んでいる行が見える位置で開く（下の方を選ぶと、開き直した時に行が枠の外だった。568の12）。
  const chosen=menu.querySelector('[aria-selected="true"]');if(chosen)menu.scrollTop+=chosen.getBoundingClientRect().top-menu.getBoundingClientRect().top-(menu.clientHeight-chosen.offsetHeight)/2;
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
 if(root.document&&root.addEventListener)root.menuFocusGuard=focusGuard(root,root.document);
 root.GamePicker={cycler,toggle,closeMenus,upgradeSelect,isOpen:()=>!!root.document?.querySelector('.gp-shade')};
 if(root.document){const up=()=>upgradeSelect(root.document.getElementById('frameSelect'));if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',up,{once:true});else up()}
})(typeof window==='undefined'?globalThis:window);
