/* Separate title-demo and free-play loadouts for the shared hangar. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./campaign.js'):root.Campaign);if(typeof module==='object'&&module.exports)module.exports=api;else root.FreeHangar=api.install(root)})(typeof window==='undefined'?globalThis:window,function(Campaign){
 'use strict';
 const KEY='iron-verdict.free-hangar.v1',SLOTS=[['frame','機体'],['primary','射撃装備'],['secondary','副武装'],['melee','格闘'],['armor','装甲'],['booster','バーニア']];
 const DEFAULT={frame:'standard',primary:'mg',secondary:'missile_launcher',melee:'knife',armor:'stock',booster:'stock_booster',dualWield:false,dualGuns:false,wingman:'skirmish',wingmanKit:{...Campaign.WING_DEFAULT},squadKits:{}};
 // Wingman (LYRA-02) for the demo (2026-11-17 user: 「自動デモの時も格納庫で両機の機体や装備を選択したい」): role + hand weapon, shoulder, melee.
 const WING_ROLES=[['skirmish','突撃'],['support','支援'],['close','近接'],['guard','護衛']];
 // A loadout is valid when every slot names an item of that slot's type; the backpack shoulder cannons (a secondary) need the support frame.
 function normalize(raw,items){const byId=new Map(items.map(i=>[i.id,i])),out={...DEFAULT};if(!raw||typeof raw!=='object')return out;
  for(const [slot] of SLOTS)if(byId.get(raw[slot])?.type===slot)out[slot]=raw[slot];out.dualWield=raw.dualWield===true;out.dualGuns=raw.dualGuns===undefined?raw.dualWield===true:raw.dualGuns===true;
  if(raw.primary==='cannon')out.secondary='cannon';// old saves: the cannons were a primary
  if(out.secondary==='cannon'&&!['support','grendel'].includes(out.frame))out.secondary='none_secondary';
  out.wingman=WING_ROLES.some(r=>r[0]===raw.wingman)?raw.wingman:'skirmish';out.wingmanKit=Campaign.normalizeWingman(raw.wingmanKit,out.wingman);out.squadKits=Campaign.normalizeSquadKits(raw.squadKits);return out}
 function stats(l){const base=l.frame==='grendel'?2700:l.frame==='bastion'?2800:l.frame==='kestrel'?2100:l.frame==='reclaimed'?2600:2400,mobility=(l.frame==='grendel'?.9:l.frame==='kestrel'?1.15:l.frame==='bastion'?.85:l.frame==='reclaimed'?.98:1)*(l.armor==='reinforced'?.95:1);
  return {armor:base+(l.armor==='reinforced'?400:0),mobility:Math.round(mobility*100)}}
 function install(win){
  const doc=win.document,items=()=>win.Campaign?.items||[];
  let saved=null;try{const raw=win.localStorage.getItem(KEY);if(raw)saved=normalize(JSON.parse(raw),items())}catch(_){saved=null}
  let draft=null;
  const ready=frame=>!['kestrel','bastion','lynx','grendel'].includes(frame)||expansionRigStatus?.[frame]==='ready';
  // Game state lives in index.html's script-scope lets (shared by classic scripts), so it is read by name here.
  function save(){saved=normalize(draft,items());try{win.localStorage.setItem(KEY,JSON.stringify(saved))}catch(_){}return saved}
  function open(){if(campaignRun){showToast('作戦中の装備変更は、帰投後に作戦室の格納庫で行います');return false}
   if(!win.Intermission||win.Intermission.isOpen())return false;
   draft=normalize(saved||DEFAULT,items());return win.Intermission.openFreeHangar()}
  function close(){if(win.Intermission?.isFreeHangar())win.Intermission.closeFreeHangar()}
  function launch(){if(campaignRun||!win.Intermission?.isFreeHangar())return false;
   if(![draft.frame,...(win.SquadTrial?.roster(win.location.search)||['LYRA-02']).map(id=>Campaign.allyConfig(draft,id).kit.frame)].every(ready))return false;
   save();close();
   if(titleActive||demoBattle||auto)startDemoBattleAtStage(demoStage||1);else{apply();reset();paused=false}
   return true}
  function read(){return {...draft,loadout:draft,owned:items().map(i=>i.id),points:0}}
  function update(next){draft=normalize(next,items());return {ok:true}}
  const editor={
   equip:(slot,id)=>update({...draft,[slot]:id}),
   equipWingman:(slot,id,unit)=>update(Campaign.withAlly(draft,unit,{kit:{[slot]:id}})),
   setWingman:(role,unit)=>update(Campaign.withAlly(draft,unit,{role})),
   setDualWield:dualWield=>update({...draft,dualWield}),
   setDualGuns:dualGuns=>update({...draft,dualGuns})
  };
  // The loadout the demo / free play sortie should use, or null when the player never saved one (classic demo kit).
  function loadout(){return saved?{...saved}:null}
  function apply(){const l=loadout();if(!l)return null;const frame=ready(l.frame)?l.frame:'standard';selectedFrame=frame;if(frame==='transformer')window.PlayerTransformer?.prefetch();const squadKits={};for(const [id,c] of Object.entries(l.squadKits||{}))squadKits[id]={...c,kit:{...c.kit,frame:ready(c.kit.frame)?c.kit.frame:'standard'}};campaignLoadout={...l,frame,wingmanKit:{...l.wingmanKit,frame:ready(l.wingmanKit.frame)?l.wingmanKit.frame:'standard'},squadKits};return campaignLoadout}
  const button=(id,text,parent,before)=>{if(!parent||doc.getElementById(id))return null;const b=doc.createElement('button');b.id=id;b.className='utility';b.type='button';b.textContent=text;b.onclick=()=>open();parent.insertBefore(b,before||null);return b};
  // Title screen and in-battle system menu.
  const wire=()=>{const t=button('titleHangar','格納庫',doc.querySelector('.title-actions'));if(t){const s=doc.createElement('small');s.textContent='デモ・自由プレイ用';t.appendChild(s)}
    button('menuHangar','格納庫（デモ・自由プレイ用）',doc.getElementById('systemMenu'),doc.getElementById('restart'));
};
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',wire);else wire();win.addEventListener('load',wire);
  const isOpen=()=>!!win.Intermission?.isFreeHangar();
  return {open,close,launch,loadout,apply,save,read,editor,isOpen,state:()=>({open:isOpen(),saved:loadout(),draft:draft?{...draft}:null})};
 }
 return {install,normalize,stats,DEFAULT,KEY};
});
