(function(root){
 'use strict';
 function select(s){
  if(s.suppressed)return{mode:'hidden'};
  if(s.repair!==null&&s.repair!==undefined)return{mode:'repair',progress:Math.max(0,Math.min(100,Math.floor(s.repair*100)))};
  if(!Number.isFinite(s.distance))return{mode:'quiet'};
  const damaged=s.health<=s.maxHealth*.45||(s.parts||[]).some(p=>p.max>0&&p.hp<=p.max*.25);
  const ammo=s.ammo||[],lowAmmo=ammo.length>0&&ammo.every(m=>m.max>0&&m.n/m.max<=.2&&!m.reloading);
  if(s.distance<=(s.space?60:40))return{mode:'near',hint:s.cooldown>0?'補給準備中':s.space?(s.distance<45?'接近で補給':''):'着地で補給'};
  return{mode:damaged||lowAmmo?'edge':'quiet'};
 }
 function edge(p,width,height){
  let x=p.x,y=-p.y;
  if(p.z>1){x=-x;y=-y}
  const vertical=Math.abs(y)>Math.abs(x),arrow=vertical?(y<0?'↑':'↓'):(x<0?'←':'→');
  return{x:width*(x<0?.2:.8),y:Math.max(94,Math.min(height*.29,height-150)),arrow};
 }
 function createView({marker,notice,bar,fill,armor}){
  let repairKey='',lastText='',labelWidth=0,hidden=false;
  marker.classList.add('supply-guide');notice.classList.add('supply-progress');
  marker.setAttribute('role','status');marker.setAttribute('aria-live','off');
  return{update({policy,p,width,height,distance,dy=0,space=false}){
   if(policy.mode==='hidden'||policy.mode==='quiet'){if(!hidden){marker.hidden=true;marker.style.display='none';notice.hidden=true;notice.style.display='none';bar.style.display='none'}hidden=true;repairKey='';return}
   hidden=false;
   marker.hidden=true;marker.style.display='none';notice.hidden=true;notice.style.display='none';bar.style.display='none';
   if(policy.mode==='repair'){
    const key=width+':'+height;
    if(armor&&repairKey!==key){
     const r=armor.getBoundingClientRect();
     notice.style.setProperty('bottom',(height-r.top+12)+'px','important');
     notice.style.setProperty('left',r.left+'px','important');
     bar.style.bottom=(height-r.top+5)+'px';bar.style.left=r.left+'px';bar.style.width=r.width+'px';repairKey=key;
    }
    const text='補給中 '+policy.progress+'%';if(notice.textContent!==text)notice.textContent=text;
    notice.hidden=false;notice.style.display='block';bar.style.display='block';fill.style.width=policy.progress+'%';return;
   }
   repairKey='';
   if(policy.mode!=='near'&&policy.mode!=='edge')return;
   const x=(p.x*.5+.5)*width,y=(-p.y*.5+.5)*height;
   const inView=p.z>=-1&&p.z<=1&&x>28&&x<width-28&&y>90&&y<height-140;
   const central=x>width*.32&&x<width*.68&&y>height*.2&&y<height*.8;
   const near=policy.mode==='near'&&inView&&!central;
   const anchor=near?{x,y}:edge(p,width,height);
   const text=near?'✚'+(policy.hint?' '+policy.hint:''):anchor.arrow+' ✚ '+Math.round(distance*3)+'m'+(space&&Math.abs(dy)>4?(dy>0?' ↑':' ↓'):'');
   marker.dataset.mode=near?'near':'edge';
   if(marker.textContent!==text)marker.textContent=text;
   marker.hidden=false;marker.style.display='block';
   if(near){
    if(lastText!==text){labelWidth=marker.getBoundingClientRect().width;lastText=text}
    const margin=labelWidth/2+8;anchor.x=Math.max(margin,Math.min(width-margin,anchor.x));
   }
   marker.style.left=anchor.x+'px';marker.style.top=anchor.y+'px';
   marker.setAttribute('aria-label','補給 '+Math.round(distance*3)+'メートル'+(space&&Math.abs(dy)>4?(dy>0?' 上方':' 下方'):'')+(near&&policy.hint?' '+policy.hint:''));
  }};
 }
 const api={select,edge,createView};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SupplyGuidance=api;
})(typeof window!=='undefined'?window:globalThis);
