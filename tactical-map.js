/* Whole-field tactical map for the pause screen, after the squad order map of the Gaiden games (docs/design/2026-10-23-map-scale.md).
   Advance runs left to right; enemies appear only once alerted or inside sensor range. */
(function(){
 'use strict';
 const ns='http://www.w3.org/2000/svg',SENSOR=260;
 function render(container){
  if(typeof mapLayout==='undefined'||!player)return;
  const A=mapLayout.bounds||{x:[-160,160],z:[-310,160]},W=A.x[1]-A.x[0],D=A.z[1]-A.z[0],pad=10,s=(600-2*pad)/D,height=W*s+2*pad;
  const svg=document.createElementNS(ns,'svg');svg.id='tacticalMap';svg.setAttribute('viewBox',`0 0 600 ${height}`);svg.setAttribute('role','img');
  svg.setAttribute('aria-label','戦域全体図。左が出撃地点側、右が進行方向。緑が自機、青が僚機、赤が発見済みの敵、橙が目標、十字が補給拠点');
  svg.style.cssText='display:block;width:100%;max-height:min(230px,34vh);margin:4px 0 10px;background:'+(isSpace()?'#0b1724':'#10231f')+';border:1px solid #607b6a';
  const add=(tag,attrs,text)=>{const node=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));if(text)node.textContent=text;svg.appendChild(node);return node},
   xy=p=>[pad+(A.z[1]-p.z)*s,pad+(p.x-A.x[0])*s],ids=new Set(targets.map(t=>t.id));
  add('rect',{x:pad,y:pad,width:D*s,height:W*s,fill:'none',stroke:'#8fa79c','stroke-width':1,'stroke-dasharray':'4 4',opacity:.6});
  for(const c of worldColliders){if(c.id&&ids.has(c.id))continue;const [x0,y0]=xy({x:c.minX,z:c.maxZ}),[x1,y1]=xy({x:c.maxX,z:c.minZ});add('rect',{x:x0,y:y0,width:Math.max(1,x1-x0),height:Math.max(1,y1-y0),fill:'#4d5f58',opacity:.75})}
  for(const b of supplyBases){if(!b.g.visible)continue;const [x,y]=xy(b.g.position);add('path',{d:`M${x-5} ${y}h10M${x} ${y-5}v10`,stroke:'#8ff0cf','stroke-width':2.4})}
  for(const p of mapLayout.objectiveConfig?.points||[]){const [x,y]=xy({x:p[0],z:p[2]});add('path',{d:`M${x} ${y-6}l6 6-6 6-6-6z`,fill:'none',stroke:'#edbd77','stroke-width':1.6})}
  for(const u of targets){if(u.dormant)continue;const [x,y]=xy(u.g.position);
   if(u.type!=='mech'&&!u.mobileBoss&&!u.landBoss){add(u.dead?'path':'rect',u.dead?{d:`M${x-3} ${y-3}l6 6M${x+3} ${y-3}l-6 6`,stroke:'#78918b','stroke-width':1.4}:{x:x-4,y:y-4,width:8,height:8,fill:'#edbd77'});continue}
   if(u.dead||u.dormant||!(u.mobileBoss||u.landBoss||u.alert||baseAlert||u.g.position.distanceTo(player.g.position)<SENSOR))continue;
   add('circle',u.mobileBoss||u.landBoss?{cx:x,cy:y,r:9,fill:'none',stroke:'#ff6b57','stroke-width':2.4}:{cx:x,cy:y,r:3.2,fill:u.isAce?'#7fb2ff':'#ff7a62'})}
  for(const u of allies){if(u.dead)continue;const [x,y]=xy(u.g.position);add('circle',{cx:x,cy:y,r:3.4,fill:'#6fb8ff'});add('text',{x:x+6,y:y-5,fill:'#a9d3ff','font-size':10},u.id)}
  const [px,py]=xy(player.g.position),r=player.g.rotation.y,fx=Math.cos(r),fy=-Math.sin(r);
  add('path',{d:`M${px+fx*9} ${py+fy*9}L${px-fx*5-fy*5} ${py-fy*5+fx*5}L${px-fx*5+fy*5} ${py-fy*5-fx*5}Z`,fill:'#83f0b6',stroke:'#08140f','stroke-width':1});
  const bar=500/3*s;add('path',{d:`M${600-pad-bar} ${height-pad-4}h${bar}M${600-pad-bar} ${height-pad-7}v6M${600-pad} ${height-pad-7}v6`,stroke:'#dae2d3','stroke-width':1.2});
  add('text',{x:600-pad-bar,y:height-pad-10,fill:'#dae2d3','font-size':10},'500 M');add('text',{x:pad+4,y:pad+12,fill:'#b9c9be','font-size':10},'出撃側');add('text',{x:600-pad-4,y:pad+12,fill:'#b9c9be','font-size':10,'text-anchor':'end'},'進行方向 →');
  container.appendChild(svg);return svg}
 window.TacticalMap={render};
})();
