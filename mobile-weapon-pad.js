(function(root){
 'use strict';
 function createInput({canStart,isSecondary,attempt,onHeld=()=>{}}){
  const owners=new Map(),intents=new Map();let primary=null;
  const notify=()=>onHeld(primary!==null&&!!intents.get(primary)?.held.size);
  function remove(id){const q=intents.get(id);if(q)for(const p of q.held)owners.delete(p);intents.delete(id);if(primary===id)primary=null}
  return{
   press(pointer,id,now){
    if(owners.has(pointer)||!canStart(id))return false;
    if(!isSecondary(id)&&primary!==null&&primary!==id)remove(primary);
    let q=intents.get(id);if(!q){q={id,held:new Set(),pending:true,expires:now+3};intents.set(id,q)}
    q.held.add(pointer);q.pending=true;q.expires=now+3;owners.set(pointer,id);
    if(!isSecondary(id))primary=id;notify();return true;
   },
   release(pointer){const id=owners.get(pointer);if(id===undefined)return;owners.delete(pointer);const q=intents.get(id);q?.held.delete(pointer);if(q&&!q.held.size&&!q.pending)remove(id);notify()},
   cancel(pointer){const id=owners.get(pointer);if(id===undefined)return;owners.delete(pointer);const q=intents.get(id);q?.held.delete(pointer);if(q&&!q.held.size)remove(id);notify()},
   clear(){owners.clear();intents.clear();primary=null;notify()},
   ownsAttack(){return primary!==null},
   tick(now){
    for(const [id,q]of intents){
     if(!q.held.size&&(!q.pending||now>q.expires)){remove(id);continue}
     const result=attempt(id);
     if(result==='blocked'){remove(id);continue}
     if(result==='fired'){q.pending=false;if(!q.held.size)remove(id)}
    }
    notify();
   }
  };
 }
 const names=['マシンガン','バズーカ','ビームライフル','キャノン砲','ナイフ','サーベル','ミサイル','小型ミサイル','ショットガン'];
 const icons=['mg','bazooka','beamrifle','cannon','dagger','saber','missile_launcher','missile_pod','shotgun'];
 function createView({document:doc,parent,input,read,onPress,auxiliary}){
  const panel=doc.createElement('div');panel.id='mobileWeaponPad';panel.setAttribute('aria-label','装備武器を直接攻撃');
  const grid=doc.createElement('div');grid.className='mobile-weapon-grid';panel.append(grid);
  const buttons=names.map((name,id)=>{
   const b=doc.createElement('button');b.type='button';b.className='direct-weapon'+([4,5].includes(id)?' melee':'');b.dataset.weapon=String(id);
   b.innerHTML='<svg class="weapon-ring" viewBox="0 0 100 100" aria-hidden="true"><circle class="ring-track" cx="50" cy="50" r="46"/><circle class="ring-value" cx="50" cy="50" r="46" pathLength="100"/></svg><img draggable="false" alt="" src="./assets/hud/weapons/'+icons[id]+'.webp"><span class="weapon-name">'+name+'</span><span class="weapon-count"></span>';
   b.setAttribute('aria-label',name+'で攻撃');
    b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(onPress(e.pointerId,id)){b.classList.add('pressed');b.setPointerCapture(e.pointerId);input.tick(read().time)}});
    b.addEventListener('pointerup',e=>{e.preventDefault();b.classList.remove('pressed');input.release(e.pointerId)});
    for(const event of ['pointercancel','lostpointercapture'])b.addEventListener(event,e=>{b.classList.remove('pressed');input.cancel(e.pointerId)});
   b.addEventListener('click',e=>{if(e.detail===0&&onPress('accessible-'+id,id)){input.release('accessible-'+id);input.tick(read().time)}});
   grid.append(b);return b;
  });
  const aux=doc.createElement('div');aux.className='mobile-pad-aux';
  const flight=doc.createElement('div');flight.className='mobile-pad-flight';panel.append(flight,aux);parent.append(panel);
  let lastLayout='';
  const auxHtml=(image,label)=>'<img draggable="false" alt="" src="./assets/hud/weapons/'+image+'.webp"><span>'+label+'</span>';
  function refresh(){
   const state=read();let count=0;
   buttons.forEach((b,id)=>{
    const s=state.weapons[id];b.hidden=!s?.equipped;if(b.hidden)return;count++;
    const fraction=Math.max(0,Math.min(1,s.fraction));
    const stamp=[id===state.weapon,s.usable,s.acceptsInput,s.reloading,s.lost,s.text,s.name,s.icon,fraction.toFixed(3)].join(':');
    if(b.dataset.stamp===stamp)return;b.dataset.stamp=stamp;
    b.classList.toggle('selected',id===state.weapon);b.classList.toggle('unavailable',!s.usable);b.classList.toggle('reloading',s.reloading);
    b.disabled=!!s.lost;b.setAttribute('aria-disabled',String(!s.acceptsInput));
    b.setAttribute('aria-label',(s.name||names[id])+'で攻撃 '+s.text);
    b.querySelector('.weapon-name').textContent=s.name||names[id];
    const icon=s.icon||icons[id];b.querySelector('img').setAttribute('src','./assets/hud/weapons/'+icon+'.webp');
    const text=b.querySelector('.weapon-count');if(text.textContent!==s.text)text.textContent=s.text;
    b.style.setProperty('--fill',String(fraction*100));
    b.querySelector('.ring-value').style.strokeDasharray=(fraction*100)+' 100';
   });
   const layout=count+':'+state.space+':'+!!state.groundFlight;
   if(lastLayout!==layout){grid.dataset.count=String(count);panel.dataset.space=String(state.space);lastLayout=layout}
   for(const [id,kind,label]of [['guardButton','shield','防御'],['boostTouch','boost','回避<br>長押しBOOST'],['lockTouch',null,'目標']]){
    const b=doc.getElementById(id);if(!b)continue;
    if(b.parentElement!==aux)aux.append(b);
    if(!b.dataset.directAux||(kind?!b.querySelector('img'):!b.querySelector('.pad-lock-icon'))){b.classList.add('pad-aux-button');b.innerHTML=kind?auxHtml(kind,label):'<span class="pad-lock-icon">◎</span><span>目標</span>';b.dataset.directAux='true'}
    if(id==='boostTouch')b.setAttribute('aria-label','短く押すと回避、長押しでブースト');
   }
   for(const [id,arrow,label]of [['jumpTouch','▲',state.space?'上昇':'ジャンプ'],['descendTouch','▼','下降']]){
    const b=doc.getElementById(id);if(!b)continue;if(b.parentElement!==flight)flight.append(b);
    const key=arrow+label;if(b.dataset.directLabel!==key||!b.querySelector('.flight-label')){b.innerHTML='<span class="flight-arrow">'+arrow+'</span><span class="flight-label">'+label+'</span>';b.dataset.directLabel=key}
    b.classList.add('pad-flight-button');b.hidden=id==='descendTouch'&&!state.space&&!state.groundFlight;
   }
   const reload=doc.getElementById('reloadTouch'),toolbar=doc.getElementById('buttons');
   if(reload&&toolbar){
    if(reload.parentElement!==toolbar){toolbar.insertBefore(reload,doc.getElementById('menuButton'));reload.classList.remove('action');reload.classList.add('utility')}
    if(!reload.querySelector('.pad-reload-label'))reload.innerHTML='<span class="pad-reload-icon">↻</span><span class="pad-reload-label">装填</span>';
    reload.dataset.controlHidden=String(!state.canReload);reload.disabled=!state.canReload;reload.setAttribute('aria-disabled',String(!state.canReload));
   }
   auxiliary?.(state);
  }
  refresh();return{refresh,input,panel,buttons,clear:()=>{input.clear();for(const b of buttons)b.classList.remove('pressed')}};
 }
 const api={createInput,createView,names,icons};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MobileWeaponPad=api;
})(typeof window!=='undefined'?window:globalThis);
