/* DOM for the campaign room. Combat stays in index.html. */
(function(){
 'use strict';
 let storage;try{storage=localStorage}catch(_){}const store=Campaign.createStore(storage),$=id=>document.getElementById(id);
 const names=Object.fromEntries(Campaign.items.map(i=>[i.id,i.name]));
 const notes={pile_bunker:'短い射程で杭を打ち込む。機体を踏ん張らせて射出し、回収する。重機体にも装備可能。',long_axe:'長柄を両手で支える格闘武器。袈裟斬りから薙ぎ払いへつなぐ。装備中はシールドを格納。',beam_spear:'柄の先からビームの刃を出す長柄の槍。ロングアックスと同じく両手で振り、間合いが長い。装備中はシールドを格納。',machete:'厚い片刃の大型実体剣。短く重い斬撃を繰り出す。使用中はシールドを格納。',none_secondary:'追加兵装を搭載しない。',shotgun:'近距離向け6散弾。近いほど複数弾が命中。8発装填。二丁持ち可・スコープ非対応。',stock_booster:'機体標準の推進器。',high_mobility_vernier:'加速中の最高速+25%、消費燃料-20%。背部の大型推進器へ換装。宇宙用の呼称は高機動パック。地上の飛行敵が使うフライトパックとは飛行制御が異なる。',reclaimed:'味方軍から強奪された軍用機。作戦2以降の対象機を撃破し、作戦成功で回収。耐久2600、機動力98%。肩砲非対応。',mg:'連射で装甲を削る初期武装。右腕へ接続。',shield:'左前腕に装着。左腕を失うと使用不能。',knife:'接近して踏み込み、刃が接触した時に命中。',bazooka:'爆風を持つ中距離の実弾兵器。',beamrifle:'遠距離の精密射撃とスコープに対応。',saber:'発光刃の近接武装。振りの接触で命中。',missile_launcher:'左肩ハードポイントに固定する装甲付き4連装。ロックオン対象へ誘導し、着弾時に広い爆風を発生。',missile_pod:'背面中央ハードポイントに固定する小型6連装。連射性を優先した誘導弾で、爆風は小さめ。',standard:'整備性と継戦能力を重視した通常機。',kestrel:'機動力115%、基礎耐久2100。軽快な強襲仕様。',bastion:'機動力85%、基礎耐久2800。大型盾を持つ防衛仕様。',support:'肩砲架を追加した通常機。キャノン本体は別途購入。',cannon:'自機：支援仕様・グレンデル。僚機：支援役。背部両肩2門。手武器併用可、ミサイル併用不可。腕なしでも撃てる。',stock:'機体本来の耐久値を使用する標準装甲。',reinforced:'最大耐久+400、機動力95%。胸部に追加装甲を取り付ける。'};
 const maintenance={grendel:'重装の近接強襲機だ。一撃は通常機より重い。踏み込みを合わせて振り抜け。振り戻しの隙には気を付けろ。',standard:'通常機は整備が早い。まずはこいつで戦場の癖をつかめ。',kestrel:'強襲機は足が速いぶん装甲が薄い。離脱する余力を残せ。',bastion:'防衛機の装甲は頼れるが、追撃には向かん。守る位置を決めて出ろ。',support:'肩の砲架を点検した。キャノンを積むなら射線を確保しろ。',reclaimed:'回収機の駆動部は再調整済みだ。癖を確かめてから出せ。',mg:'連射は効くが、弾倉は無限じゃない。撃ち切る前に遮蔽を探せ。',beamrifle:'精密射撃向けだ。遠くを狙うなら、先に射線を作れ。',cannon:'自機なら支援仕様かグレンデル、僚機は支援役だ。距離を取れ。',shield:'左腕の接続を締め直した。受ける方向を間違えるな。',high_mobility_vernier:'推進器の噴射試験は済んだ。加速中の燃料には気を配れ。',long_axe:'長柄は両手で支えろ。刃の届く間合いまで踏み込め。',beam_spear:'ビームランスか。間合いが一気に伸びる、掘り出し物だぜ。',machete:'ナタは重い一撃だ。振り抜いた後の隙を忘れるな。',pile_bunker:'杭は一発で決める武器だ。当てる間合いまで踏み込め。',saber:'発光刃は接触で焼き切る。振りの軌道を短く保て。',bazooka:'爆風で装甲を崩す。至近で撃つなよ。',shotgun:'近距離で散弾を叩き込む。間合いが命だ。',missile_launcher:'誘導弾はロックを切らすな。爆風も広い。',missile_pod:'小型ポッドは連射で押す。弾数は数えておけ。',reinforced:'追加装甲で耐久は上がる。機動が少し落ちるぞ。',flight_unit:'飛行ユニットだ。空中での燃料管理を忘れるな。',transformer:'可変機は癖が強い。変形のタイミングを掴め。'};
 const maintenanceText=id=>'整備主任：'+(maintenance[id]||'装着状態は確認した。出撃前に特性を確かめてくれ。');
 const talks=[['SHRIKE 1','救助車列が通る。先に基地の砲を黙らせよう。'],['SHRIKE 3','敵の応答がありません。停戦を知らないのか、聞く気がないのか……照準は外せませんね。'],['SHRIKE 2','弾倉を一つ余分に積んでおきます。帰り道で泣くより安いので。'],['SHRIKE 1','よし。現地図を確認したら、出るぞ。']];
 let commanderActor=null,roomWriter=null;
 const THUMBS=new Set(['missile_launcher','missile_pod','none_secondary','stock','reinforced','stock_booster','standard','reclaimed','mg','bazooka','beamrifle','shotgun','knife','machete','long_axe','beam_spear','pile_bunker','saber','shield','cannon','high_mobility_vernier','flight_unit','kestrel','bastion','lynx','support']);let equipSlot=null,hsView='front',hsStamp=null,shopFocus='mg',shopPage=0,shopListScroll=0,hangarPage=0,hangarView='top',hangarUnit='player',missionPage=0,tab='briefing',line=0,typeTimer=null,fullText='',typing=false;
 let prologuePlayback=null,prologueDispose=null,openingMode=false;
 const commSessions=new Map();let fieldReveal=null,fieldStarted=0;let returnFromHangar=null;let freeHangarScreen=null;
 const field=document.createElement('aside');field.id='ivFieldComms';field.setAttribute('role','status');field.hidden=true;field.innerHTML='<div class="iv-field-face iv-face" data-actor="operator" aria-hidden="true"></div><div class="iv-field-copy"><b></b><span></span></div>';document.body.appendChild(field);const fieldText=field.querySelector('.iv-field-copy span');let fieldRun=null,fieldUntil=0,fieldSeen=new Set(),fieldQueue=[];
 const room=document.createElement('section');room.id='intermission';room.setAttribute('aria-label','小隊作戦室');room.innerHTML=`<div class="iv-briefing-bg" aria-hidden="true"></div><header class="iv-header"><div class="iv-brand">作戦選択</div><details class="iv-nav-menu"><summary aria-label="作戦メニューを開く">MENU</summary><nav aria-label="作戦室の画面"><button data-room-tab="briefing">作戦</button><button data-room-tab="story">小隊記録</button><button data-room-tab="shop">ショップ</button><button data-room-tab="hangar">格納庫</button></nav><button id="ivClose">作戦室へ戻る</button><button id="ivTitle">タイトルのメニューへ</button></details><button id="ivSoundToggle" aria-label="効果音を有効化" aria-pressed="false">SE OFF</button><button data-bgm-toggle>BGM ON</button><span class="iv-points" id="ivPoints"></span></header><div class="iv-content" id="ivContent"></div><footer class="iv-footer"><div><p id="ivNotice" role="status" aria-live="polite"></p><p class="iv-muted" id="ivSaveStatus"></p></div><div class="iv-footer-actions"><span id="ivChosen"></span><button class="iv-primary" id="ivLaunch">この装備で出撃</button></div></footer>`;document.body.appendChild(room);$('ivSoundToggle').onclick=()=>GameAudio.toggle();let previousAudioTab=null;
 window.GameMusic?.refresh();
 const titleButton=document.createElement('button');titleButton.id='titleRoom';titleButton.className='utility';titleButton.textContent='作戦室 / ストーリー・装備';$('titleScreen').querySelector('.title-actions').appendChild(titleButton);titleButton.onclick=()=>{room.dataset.flow='menu';open('briefing')};
 const roomButton=document.createElement('button');roomButton.id='roomButton';roomButton.className='utility';roomButton.textContent='帰投して作戦室へ';$('systemMenu').insertBefore(roomButton,$('restart'));roomButton.onclick=()=>open('briefing');
 const resultButton=document.createElement('button');resultButton.className='utility';resultButton.textContent='作戦室へ';resultButton.onclick=()=>open('briefing');$('banner').appendChild(resultButton);
 const mission=()=>Campaign.missions.find(m=>m.id===store.read().selectedMission);
 const notify=text=>{$('ivNotice').textContent=text};
 /* 2026-12-26 22番: 通知欄が見えない画面（格納庫など）では画面下に短く出す */const WING_FIXED_MSG='僚機が変えられるのは 機体・主武装・副武装・格闘 だけです（装甲とバーニアは固定）';let hintText='';const clearHint=()=>{const o=$('ivHint');if(o){if(o.matches?.(':popover-open'))try{o.hidePopover()}catch(e){};o.remove()}if(hintText&&$('ivNotice').textContent===hintText)notify('');hintText=''};['pointerdown','click','keydown'].forEach(t=>document.addEventListener(t,()=>{if(hintText)clearHint()},true));const hint=text=>{notify(text);hintText=text;const n=$('ivNotice'),r=n&&n.getBoundingClientRect();if(r&&r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight)return;let o=$('ivHint');if(!o){o=document.createElement('div');o.id='ivHint';o.setAttribute('role','status');/* 2026-12-26 朝リサーチ②: Popover に対応していれば最前面（top layer）に出す。未対応なら今の帯のまま */if(typeof o.showPopover==='function')o.setAttribute('popover','manual');document.body.appendChild(o)}o.textContent=text;o.dataset.where=document.querySelector('#intermission .iv-hs-fit')?'fit':'garage';if(o.hasAttribute('popover')&&!o.matches(':popover-open')){try{o.showPopover()}catch(e){}/* 失敗・開かない時は今の帯へ戻す（ベック 08:52） */if(!o.matches(':popover-open'))o.removeAttribute('popover')}clearTimeout(o._t);o._t=setTimeout(()=>{if($('ivHint')===o){if(o.matches?.(':popover-open'))try{o.hidePopover()}catch(e){};o.remove()}},3200)};
 function missionMap(m,width=matchMedia('(orientation:landscape)').matches?640:320,height=matchMedia('(orientation:landscape)').matches?240:300,horizontal=width>=height*1.8,focusTarget=false){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.setAttribute('role','img');svg.classList.add('iv-map');
  const k=Math.min(1.6,Math.max(1,width/640));const add=(tag,attrs,text)=>{const node=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));if(text)node.textContent=text;svg.appendChild(node);return node};const addText=(x,y,fill,size,text,kind)=>{if(x<-4||y<-4||x>width+4||y>height+4)return;const node=add('text',{x,y,fill,'data-map-text':kind||'mark'},text);node.style.fontSize=(size*k)+'px';return node};
  const layout=window.StageLayout?.get(m.stage);svg.setAttribute('aria-label',m.title+'の実際の配置データに基づく上面図。宇宙の高度は文字で併記。進行中のナビゲーションではありません。');
  add('rect',{width,height,fill:m.environment==='space'?'#101d2d':m.stage===1?'#473f2d':'#16302e'});
  if(!layout){add('text',{x:12,y:30,fill:'#dbe4d6'},m.objective);return svg}
  const config=layout.objectiveConfig||{},points=config.points||[],obstacles=[...(layout.obstacles||[]),...(layout.spaceObstacles||[])],targets=new Set(config.targetIds||[]),spawn=layout.spawn||{x:-8,z:120};
  const targetObjects=(layout.structures||[]).filter(t=>targets.has(t.id));const focus=targetObjects[0]||((config.type==='eliminate'&&(layout.enemies||[])[0])||null)||(points[0]&&{x:points[0][0],z:points[0][2]});const allPositions=[spawn,...(layout.enemies||[]),...(layout.structures||[]),...obstacles,...points.map(p=>({x:p[0],z:p[2]}))];const positions=focusTarget&&focus?allPositions.filter(p=>Math.hypot(p.x-focus.x,p.z-focus.z)<38):allPositions;
  const minX=Math.min(...positions.map(p=>p.x-(p.w||0)/2))-16,maxX=Math.max(...positions.map(p=>p.x+(p.w||0)/2))+16,minZ=Math.min(...positions.map(p=>p.z-(p.d||0)/2))-16,maxZ=Math.max(...positions.map(p=>p.z+(p.d||0)/2))+16;
  svg.dataset.orientation=horizontal?'route-horizontal':'north-up';
  const spanX=horizontal?maxZ-minZ:maxX-minX,spanY=horizontal?maxX-minX:maxZ-minZ;
  const uniform=Math.min((width-36)/spanX,(height-52)/spanY),scaleX=horizontal?(width-36)/spanX:uniform,scaleY=horizontal?(height-52)/spanY:uniform;
  const offsetX=(width-spanX*scaleX)/2,offsetY=12+(horizontal?(height-52-spanY*scaleY)/2:0);
  const xy=p=>horizontal?[offsetX+(maxZ-p.z)*scaleX,offsetY+(maxX-p.x)*scaleY]:[offsetX+(p.x-minX)*scaleX,offsetY+(p.z-minZ)*scaleY];
  for(const o of obstacles){const [x,y]=xy(o);add('rect',{x:x-(horizontal?o.d*scaleX:o.w*scaleX)/2,y:y-(horizontal?o.w*scaleY:o.d*scaleY)/2,width:(horizontal?o.d:o.w)*scaleX,height:(horizontal?o.w:o.d)*scaleY,fill:'#53655e',stroke:'#819185','stroke-width':.6,opacity:.7})}
  if(focus){const [sx,sy]=xy(spawn),[tx,ty]=xy(focus);add('path',{d:`M${sx} ${sy} Q${(sx+tx)/2-12} ${(sy+ty)/2} ${tx} ${ty}`,fill:'none',stroke:'#5eead4','stroke-width':horizontal?2.6:1.7,'stroke-dasharray':'7 5','marker-end':'url(#iv-route-arrow)','data-route-arrow':'true'});for(let i=0;i<3;i++){const side=i-1,start=xy({x:spawn.x+side*5,z:spawn.z}),end=xy({x:focus.x+side*7,z:focus.z+side*4}),unit=add('path',{d:`M${start[0]-3} ${start[1]-4}l7 4-7 4z`,fill:['#7be2cf','#7faeff','#e4d28a'][i],stroke:'#082025','stroke-width':.7,'data-squad-unit':String(i+1)}),move=document.createElementNS(ns,'animateTransform');move.setAttribute('attributeName','transform');move.setAttribute('type','translate');move.setAttribute('from','0 0');move.setAttribute('to',`${end[0]-start[0]} ${end[1]-start[1]}`);move.setAttribute('dur','3s');move.setAttribute('begin',`${1.45+i*.45}s`);move.setAttribute('repeatCount','1');move.setAttribute('fill','freeze');unit.appendChild(move)}}const defs=document.createElementNS(ns,'defs'),marker=document.createElementNS(ns,'marker');marker.id='iv-route-arrow';marker.setAttribute('viewBox','0 0 10 10');marker.setAttribute('refX','8');marker.setAttribute('refY','5');marker.setAttribute('markerWidth','5');marker.setAttribute('markerHeight','5');marker.setAttribute('orient','auto-start-reverse');const arrow=document.createElementNS(ns,'path');arrow.setAttribute('d','M 0 0 L 10 5 L 0 10 z');arrow.setAttribute('fill','#5eead4');marker.appendChild(arrow);defs.appendChild(marker);svg.prepend(defs);
  if(config.type==='escort'&&points.length)add('polyline',{points:points.map(p=>xy({x:p[0],z:p[2]}).join(',')).join(' '),fill:'none',stroke:'#5eead4','stroke-width':2,'stroke-dasharray':'4 3'});
  for(const e of layout.enemies||[]){const [x,y]=xy(e);add('circle',{cx:x,cy:y,r:1.8*k,fill:'#ff7a45'})}
  for(const t of layout.structures||[]){const [x,y]=xy(t),primary=targets.has(t.id)||config.type==='eliminate';add('rect',{x:x-3*k,y:y-3*k,width:6*k,height:6*k,fill:primary?'#ffb25e':'#78918b'});if(targets.has(t.id))addText(x+5*k,y+3*k,'#f4d9a0',8,String([...targets].indexOf(t.id)+1)+(m.environment==='space'?' 高度'+(t.y||0):''))}
  points.forEach((p,i)=>{const [x,y]=xy({x:p[0],z:p[2]});add('path',{d:`M${x} ${y-5*k}l${5*k} ${5*k}l${-5*k} ${5*k}l${-5*k} ${-5*k}z`,fill:'#ffb25e'});addText(x+7*k,y+3*k,'#f4d9a0',8,(config.type==='defend'?'防衛':String(i+1))+(m.environment==='space'?' 高度'+p[1]:''))});
  for(const s of layout.supplies||[]){const [x,y]=xy(s);add('path',{d:`M${x-4} ${y}h8M${x} ${y-4}v8`,stroke:'#8ff0cf','stroke-width':2})}
  const [x,y]=xy(spawn);add('circle',{cx:x,cy:y,r:4*k,fill:'#5eead4'});addText(x+7*k,y+3*k,'#bfeedd',8,'出撃');
  if(horizontal){addText(width-52*k,14*k,'#dae2d3',8,'概略図','header');addText(10,14*k,'#b9d9ca',9,'進行方向 ▶ ／ 配置を拡大表示','header')}
  else{const bar=Math.min(500/3*scaleX,width-80);add('path',{d:`M${width-10-bar} 16h${bar}M${width-10-bar} 13v6M${width-10} 13v6`,stroke:'#dae2d3','stroke-width':1});addText(width-10-bar,11,'#dae2d3',8,'500 M','header')}
  if(width<420){addText(10,height-34,'#dae2d3',9,layout.label,'label');addText(10,height-20,'#b9c9be',9,'シアン：味方・出撃　橙：敵・目標','legend');addText(10,height-7,'#b9c9be',9,'灰：遮蔽　十：補給'+(m.environment==='space'?' ／ X-Z投影':''),'legend')}
  else{addText(10,height-24*k,'#dae2d3',9,layout.label,'label');addText(10,height-9*k,'#b9c9be',9,'シアン：味方・出撃　橙：敵・目標　灰：遮蔽　十：補給'+(m.environment==='space'?' ／ X-Z投影':''),'legend')}return svg;
 }
 const errors={already_owned:'購入済みです',item_locked:'作戦のクリア条件を満たしていません',insufficient_points:'ポイントが足りません',requires_support:'肩キャノンは支援仕様・グレンデルが使用できます',not_owned:'未購入の装備です',run_active:'出撃中の記録があります',incompatible_slot:'このスロットには装着できません'};
 function resultMessage(r){if(!r.ok){GameAudio.play('uiError');notify(errors[r.error]||'変更できませんでした')};return r.ok}
 function stopTyping(){roomWriter?.cancel();roomWriter=null;clearInterval(typeTimer);typeTimer=null;typing=false;prologuePlayback?.cancel();prologuePlayback=null;prologueDispose?.();prologueDispose=null}
 function typeRoomText(element,text,onComplete=()=>{},onText=()=>{}){
  if(!window.PrologueStory?.createWriter){element.textContent=text;typing=false;onComplete();return}
  const target={set textContent(value){element.textContent=value;onText(value)}};
  roomWriter=PrologueStory.createWriter({element:target,audio:GameAudio,onState:value=>{typing=value},onComplete});roomWriter.play(text);
 }
 function releaseRoomPreviews(){for(const frame of $('ivContent').querySelectorAll('iframe'))try{frame.contentWindow?.disposeModelPreview?.()}catch(_){}}
 // 作戦室のMENUは、開いている間だけ後ろ（本文や出撃ボタン）を触れなくする。open の変化を次の入力より先に受ける
 const navMenu=room.querySelector?.('.iv-nav-menu');
 if(navMenu&&window.MutationObserver)new window.MutationObserver(()=>{const g=window.menuFocusGuard;if(!g)return;
  if(!navMenu.open)return g.leave('room');
  g.enter('room',{root:navMenu,alive:()=>navMenu.open&&room.classList.contains('open'),fallback:()=>navMenu.querySelector('summary'),escape:()=>{if(tab==='prologue')$('ivPrologueSkip')?.click();else if(freeHangarScreen!==null)closeFreeHangar();else $('ivClose').click()}})}).observe(navMenu,{attributes:true,attributeFilter:['open']});
 function render(){
  commanderActor?.dispose();commanderActor=null;
  const free=freeHangarScreen!==null;
  room.classList.toggle('iv-free-hangar',free);
  $('ivFreeBack').hidden=$('ivFreeSave').hidden=!free;
  $('ivLaunch').textContent=['prologue','comms'].includes(tab)?'作戦概要・装備確認へ':'この装備で出撃';
  {const cm=mission(),chosen=$('ivChosen');chosen.hidden=['prologue','comms'].includes(tab)||!cm;chosen.textContent=cm?'出撃先 '+String(cm.order).padStart(2,'0')+' '+cm.title:''}
  stopTyping();GameAudio.refresh();window.GameMusic?.refresh();if(previousAudioTab!==tab){if(['comms','report'].includes(tab))GameAudio.play('radioOpen');else if(['comms','report'].includes(previousAudioTab))GameAudio.play('radioClose');else GameAudio.play('uiWindow');previousAudioTab=tab}room.dataset.view=tab;room.querySelector('.iv-brand').textContent=({briefing:'作戦選択',comms:'司令部通信',report:'帰還報告',story:'小隊記録',shop:'装備調達',hangar:'機体整備',prologue:'序章'})[tab]||'作戦室';room.querySelector('.iv-nav-menu').open=false;document.body.classList.toggle('prologue-playing',tab==='prologue');const s=free?FreeHangar.read():store.read();if(tab==='hangar')room.querySelector('.iv-brand').textContent=free?'格納庫 ／ デモ・自由プレイ':'格納庫 ／ 本編';$('ivPoints').textContent=free?'':s.points.toLocaleString()+' PT';$('ivSaveStatus').textContent=s.warning||'';$('ivSaveStatus').className='iv-muted'+(s.warning?' iv-warning':'');
  const briefingBg=room.querySelector('.iv-briefing-bg');if(briefingBg){briefingBg.replaceChildren();if(['briefing','comms','report'].includes(tab)){const bgMission=(tab==='report'&&s.lastResult)?Campaign.missions.find(m=>m.id===s.lastResult.missionId)||mission():mission();const bgMap=missionMap(bgMission,1280,720,true);bgMap.setAttribute('preserveAspectRatio',matchMedia('(orientation:portrait)').matches?'xMidYMid meet':'xMidYMid slice');bgMap.classList.add('iv-briefing-bg-map');briefingBg.appendChild(bgMap)}}room.querySelectorAll('[data-room-tab]').forEach(b=>{const active=b.dataset.roomTab===tab||(b.dataset.roomTab==='briefing'&&['comms','report'].includes(tab));b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});releaseRoomPreviews();$('ivContent').replaceChildren();
  if(tab==='briefing')briefing(s);else if(tab==='comms'||tab==='report')communication(s);else if(tab==='prologue')prologue();else if(tab==='story')story();else if(tab==='shop')shop(s);else hangar(s);hsThumbs(room);
  window.menuFocusGuard?.sync();
 }
 // 作戦札の1頁の件数。高さ350以下の横画面は、44px以上の札が4枚と頁送りでは縦に入らないので3件（568の02）。
 const missionPageSize=()=>!matchMedia('(max-width:900px) and (orientation:landscape)').matches?Campaign.missions.length:matchMedia('(max-height:350px)').matches?3:4;
 function briefing(s){
  const grid=document.createElement('div');grid.className='iv-grid';const list=document.createElement('aside');list.className='iv-list';list.setAttribute('aria-label','作戦一覧');
  const missionSize=missionPageSize();const missionCount=Math.ceil(Campaign.missions.length/missionSize);missionPage=Math.min(missionPage,missionCount-1);for(const m of Campaign.missions.slice(missionPage*missionSize,(missionPage+1)*missionSize)){const b=document.createElement('button');const unlocked=Campaign.unlockedMission(s,m.id);b.textContent=String(m.order).padStart(2,'0')+' '+m.title+(s.cleared.includes(m.id)?' ✓':unlocked?'':' 🔒');if(!unlocked){const need=Campaign.missions.find(x=>x.id===m.prerequisite),why=document.createElement('small');why.className='iv-lock-why';why.textContent=need?'作戦'+String(need.order).padStart(2,'0')+'クリアで解放':'前の作戦クリアで解放';b.appendChild(why)}b.disabled=!unlocked;b.dataset.mission=m.id;b.classList.toggle('active',m.id===s.selectedMission);b.onclick=()=>{const before=store.read().selectedMission;if(resultMessage(store.selectMission(m.id))){if(store.read().selectedMission!==before)dropStaleLaunch();render()}};list.appendChild(b)}if(missionCount>1){const pages=document.createElement('nav');pages.className='iv-mission-pages';const prev=document.createElement('button');prev.textContent='◀ 前';prev.disabled=missionPage===0;prev.onclick=()=>{missionPage--;render()};const count=document.createElement('span');count.textContent=(missionPage+1)+' / '+missionCount;const next=document.createElement('button');next.textContent='次 ▶';next.disabled=missionPage===missionCount-1;next.onclick=()=>{missionPage++;render()};pages.append(prev,count,next);list.appendChild(pages)}
  const m=mission(),stage=document.createElement('section');stage.className='iv-briefing-stage';stage.setAttribute('aria-label','作戦地図');
  const side=document.createElement('article');side.className='iv-panel iv-briefing-side';
  if(s.lastResult){const result=document.createElement('div');result.className='iv-result';result.id='ivResult';result.textContent=(s.lastResult.cleared?'作戦完了':'帰投／作戦未達')+'　獲得 '+s.lastResult.reward+' PT'+(s.lastResult.firstClear?' ／ 初回解放あり':'')+(s.lastResult.recoveredFrames?.length?' ／ 鹵獲機体を格納庫へ追加':'');side.appendChild(result);const reportButton=document.createElement('button');reportButton.id='ivReturnComms';reportButton.textContent='アンダーソン大佐への帰還報告';reportButton.onclick=()=>{tab='report';render()};side.appendChild(reportButton)}
  const layout=window.StageLayout?.get(m.stage),copy=document.createElement('div');copy.className='iv-mission-copy';copy.innerHTML=`<div class="iv-kicker">CONTRACT ${String(m.order).padStart(2,'0')} / ${m.environment==='space'?'ORBITAL':'GROUND'}</div><h2></h2><p class="iv-mission-story"></p><dl class="iv-orders"><div><dt>作戦目的</dt><dd>${m.objective}</dd></div><div><dt>作戦地域</dt><dd>${layout?.label||m.mapNote}</dd></div><div><dt>敵戦力</dt><dd>${layout?.enemies?.length??'—'} 機 ／ 増援を含む</dd></div><div><dt>基本報酬</dt><dd>800 PT ＋ 評価点</dd></div></dl><div class="iv-tags"><span>${m.environment==='space'?'宇宙・上下機動あり':'地上・遮蔽と小隊連携'}</span><span>初回クリア追加 400 PT</span></div><p class="iv-muted">${m.mapNote}</p>`;
  const mapFrame=document.createElement('div');mapFrame.className='iv-map-frame';mapFrame.appendChild(missionMap(m,matchMedia('(orientation:landscape)').matches?900:640,matchMedia('(orientation:landscape)').matches?560:400,true));
  const targetZoom=document.createElement('aside');targetZoom.className='iv-target-zoom';{targetZoom.innerHTML='<b>目標周辺 / RECON</b><span>配置拡大</span>';targetZoom.appendChild(missionMap(m,260,170,false,true))}
  const legend=document.createElement('div');legend.className='iv-map-legend';legend.innerHTML='<b></b><span>シアン：味方・出撃　橙：敵・目標　灰：遮蔽　十：補給</span>';legend.querySelector('b').textContent=layout?.label||'';
  stage.append(mapFrame,legend,targetZoom);
  if(m.stage>=2){const capture=document.createElement('p');capture.className='iv-warning';capture.textContent='回収対象：強奪された軍用機。対象撃破＋作戦成功で格納庫に追加。';side.appendChild(capture)}copy.querySelector('h2').textContent=m.title;copy.querySelector('.iv-mission-story').textContent=m.story;side.appendChild(copy);const actions=document.createElement('div');actions.className='iv-actions';{const b=document.createElement('button');b.id='ivOpenComms';const video=!!window.BriefingVideo?.srcFor(m.order),unwatched=video&&!BriefingVideo.seen(m.order);if(unwatched){b.className='iv-video-new';b.innerHTML='司令部と通信<span class="iv-video-badge">NEW</span>'}else b.textContent='司令部と通信';if(video)b.setAttribute('aria-label','司令部と通信（作戦映像を再生）'+(unwatched?'（未視聴）':''));b.onclick=()=>{if(video)playMissionVideo(m);else{tab='comms';render()}};actions.appendChild(b)}side.appendChild(actions);const command=CommanderComms.briefing(m).find(line=>line.speaker.includes('Lin Xue'))||CommanderComms.briefing(m)[1],brief=document.createElement('section');brief.className='iv-briefing-command';brief.appendChild(portrait());const commandCopy=document.createElement('div');commandCopy.innerHTML='<div class="iv-briefing-command-head"><img src="./assets/intermission/insignia/raven-company.svg" alt="シュライク小隊章"><div class="iv-kicker">SHRIKE FLIGHT / 作戦指示</div></div><p></p>';brief.appendChild(commandCopy);grid.append(list,stage,side,brief);$('ivContent').appendChild(grid);commanderActor?.showSpeaker(command.speaker);commanderActor?.speak(true);typeRoomText(commandCopy.querySelector('p'),command.text,()=>commanderActor?.speak(false));
 }
 function portrait(){
  const visual=document.createElement('div');visual.className='iv-comm-portrait iv-live-portrait';visual.setAttribute('role','img');visual.setAttribute('aria-label','軍帽を被ったJ・アンダーソン大佐との通信');
  visual.innerHTML='<div class="iv-comm-actor"><div class="iv-comm-mouth"></div><div class="iv-comm-eyes"></div></div><div class="iv-squad-portrait iv-face" aria-hidden="true"></div><span>● REMOTE LINK / 復興司令部</span>';visual.dataset.actor='commander';
  const fallback=document.createElement('img');fallback.src='./assets/intermission/commander-link.webp?v=anime-20261216';fallback.alt='';visual.prepend(fallback);const actor=visual.querySelector('.iv-comm-actor'),mouth=actor.firstElementChild,eyes=actor.lastElementChild,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;let speaking=false,char='',gesture=null,started=0,disposed=false;
  const frame=(el,i)=>el.style.backgroundPosition=`${i%3*50}% ${Math.floor(i/3)*100}%`;
  const loaded=new Set();for(const name of ['nod','salute']){const image=new Image();image.onload=()=>loaded.add(name);image.src=`./assets/intermission/commander/${name}.webp?v=anime-20261216`}
  const pose=(name)=>{if(loaded.has(name)){gesture=name;started=performance.now()}};
  actor.style.opacity='0';const ready=new Image();ready.onload=()=>{if(!disposed){fallback.hidden=true;actor.style.opacity='1'}};ready.src='./assets/intermission/commander/speech.webp?v=anime-20261216';
  const timer=setInterval(()=>{if(disposed||document.hidden||!visual.isConnected)return;const now=performance.now();let i=0;
   if(gesture&&!reduce){const times=gesture==='nod'?[0,110,220,350,500,650]:[0,130,260,1050,1200,1400],elapsed=now-started;while(i<5&&elapsed>=times[i+1])i++;if(elapsed>times[5]+180)gesture=null;}
   actor.style.marginTop=reduce?'0':`${Math.sin(now/1300)*.6}px`;actor.dataset.gesture=gesture||'';actor.style.backgroundImage=`url(./assets/intermission/commander/${gesture||'speech'}.webp?v=anime-20261216)`;frame(actor,gesture?i:0);mouth.hidden=eyes.hidden=!!gesture;
   frame(mouth,speaking&&!reduce&&!/[。、！？]/.test(char)?[0,1,2,1,0,3,1,2,1,0][Math.floor(now/95)%10]:0);const blink=now%4300;frame(eyes,!reduce?(blink<70?4:blink<150?5:blink<210?4:0):0);
  },65);
  commanderActor={showSpeaker(speaker){const actor=window.CommPortraits?.actorFor(speaker)||'signal';visual.dataset.actor=actor;visual.querySelector('.iv-squad-portrait').dataset.actor=actor;visual.setAttribute('aria-label',speaker+'との通信');visual.querySelector('span').textContent='● REMOTE LINK / '+speaker},speak(value,c=''){speaking=value;char=c},gesture:pose,dispose(){disposed=true;clearInterval(timer)}};
  return visual;
 }
 function prologue(){
  const entries=CommanderComms.prologue(),wrap=document.createElement('article');wrap.className='iv-prologue iv-prologue-cinematic';wrap.setAttribute('aria-label','序章');
  wrap.innerHTML='<img class="iv-prologue-background" alt="" decoding="async" draggable="false"><img class="iv-prologue-background" alt="" decoding="async" draggable="false"><video class="iv-prologue-background" muted playsinline preload="auto" aria-hidden="true"></video><video class="iv-prologue-background" muted playsinline preload="auto" aria-hidden="true"></video><div class="iv-prologue-shade" aria-hidden="true"></div><div class="iv-prologue-copy"><p id="ivPrologueText" aria-hidden="true"></p><p id="ivPrologueAccessible" class="iv-prologue-sr" aria-live="polite"></p></div><button id="ivPrologueSkip" type="button" aria-label="プロローグをスキップ">スキップ</button>';
  $('ivContent').appendChild(wrap);
  const layers=[...wrap.querySelectorAll('img.iv-prologue-background')],vidLayers=[...wrap.querySelectorAll('video.iv-prologue-background')],copy=wrap.querySelector('.iv-prologue-copy'),text=$('ivPrologueText');let current=-1,active=0,transition=null,serial=0;
  // Opening shots (muse/opening-animation, integrated 2026-11-11 with the user's approval): each story
  // entry plays its shot(s); the ASH ORDER entry carries three (the day, the winter, the order itself).
  // The prologue opens in orbit: shot-09 (asteroid belt of satellite wreckage, added at the user's
  // request) plays before the dried river, descending from space to the ground.
  // The shot videos do NOT loop: a shot that ends holds its last frame while its captions finish.
  // Looping rewound the sortie scene back to its start mid-entry (2026-11-11 user).
  const PLAYLISTS=[[9,'9b',1],[2],[3,4,6],[5],[7],[8]];
  // LEAD_MS: the first shot of an entry plays alone, with no caption, for this long before the rest of
  // the playlist and the captions start. The asteroid belt was cut after 3 s and the war caption was
  // typed over it; the user wanted it longer (2026-11-13), so it now plays its whole 7.9 s by itself.
  // 2026-11-13: Dora's 8.5 s extension (shot-09b) follows shot-09, so the belt now runs about 16 s before the river.
  const LEAD_MS={0:[7700,8300]};let vActive=0,vCurrent=0,vSerial=0,entryIndex=-1,swapTimer=null;
  const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finish=()=>{const opening=openingMode;openingMode=false;try{storage?.setItem('iron-verdict.prologue.v1','seen')}catch(_){}if(opening){close();window.TitleGate?.show()}else{tab='briefing';render()}};
  const showShot=(shot,index,ready)=>{
   const ticket=++vSerial,v=vidLayers[1-vActive];let committed=false;
   const commit=()=>{
    if(committed||ticket!==vSerial||!wrap.isConnected||tab!=='prologue')return;committed=true;
    for(const o of vidLayers)if(o!==v){o.classList.remove('is-visible');o.pause()}
    for(const o of layers)o.classList.remove('is-visible');
    v.classList.add('is-visible');vActive=vidLayers.indexOf(v);vCurrent=shot;v.play()?.catch(()=>{});
    const next=PLAYLISTS[index+1]?.[0];if(next){const pv=document.createElement('video');pv.preload='auto';pv.muted=true;pv.src='./assets/video/opening/shot-0'+next+'.mp4'}
    if(ready){const delay=reducedMotion()?0:850;transition=setTimeout(()=>{if(ticket===vSerial&&wrap.isConnected)ready()},delay)}
   };
   // No poster: the scene still as poster flashed the PREVIOUS graphic while the shot loaded —
   // at the opening it put the old river still in front of the asteroid shot (2026-11-11 user).
   // The still remains only as the load-error / reduced-motion fallback (showSceneStill).
   v.poster='';
   if(v.dataset.shot===String(shot)&&v.readyState>=2){commit();return}
   v.dataset.shot=String(shot);v.oncanplay=commit;v.onerror=()=>{if(ticket===vSerial)showSceneStill(index,ready||(()=>{}))};
   v.src='./assets/video/opening/shot-0'+shot+'.mp4';v.load();
   setTimeout(()=>{if(!committed&&ticket===vSerial)commit()},2600);
  };
  const showScene=(index,ready)=>{
   if(index===current){ready();return}
   entryIndex=index;clearTimeout(swapTimer);swapTimer=null;
   const playlist=PLAYLISTS[index]||[];
   if(playlist.length&&!reducedMotion()){copy.classList.remove('is-visible');text.textContent='';wrap.dataset.scene=String(index+1);current=index;
    const lead=LEAD_MS[index];
    if(lead&&playlist.length>lead.length){let step=0;const next=()=>{if(entryIndex!==index||!wrap.isConnected)return;const last=step===lead.length;showShot(playlist[step],index,last?ready:()=>{});if(!last){swapTimer=setTimeout(next,lead[step]);step++}};next();return}
    showShot(playlist[0],index,ready);
    if(playlist.length>1){let step=1;const tick=()=>{if(entryIndex!==index||!wrap.isConnected)return;showShot(playlist[step],index,null);step++;if(step<playlist.length)swapTimer=setTimeout(tick,3000)};swapTimer=setTimeout(tick,3000)}
    return}
   vSerial++;for(const v of vidLayers){v.pause();v.classList.remove('is-visible')}
   showSceneStill(index,ready);
  };
  const showSceneStill=(index,ready)=>{
   const ticket=++serial;clearTimeout(transition);
   if(index===current&&!PLAYLISTS[index]){ready();return}
   copy.classList.remove('is-visible');text.textContent='';wrap.dataset.scene=String(index+1);
   const scene=PrologueStory.scenes[index],image=layers[current<0?0:1-active];let committed=false;
   const commit=()=>{
    if(committed||ticket!==serial||!wrap.isConnected||tab!=='prologue')return;committed=true;
    layers[active].classList.remove('is-visible');layers[active].alt='';image.alt=scene.alt;image.classList.add('is-visible');active=layers.indexOf(image);current=index;
    const following=PrologueStory.scenes[index+1];if(following){const preload=new Image();preload.src='./'+following.image}
    const delay=matchMedia('(prefers-reduced-motion: reduce)').matches?0:850;
    transition=setTimeout(()=>{if(ticket===serial&&wrap.isConnected)ready()},delay);
   };
   image.onload=commit;image.onerror=commit;image.src='./'+scene.image;
   if(image.complete&&image.naturalWidth)commit();
  };
  prologueDispose=()=>{serial++;vSerial++;clearTimeout(transition);clearTimeout(swapTimer);for(const image of layers){image.onload=null;image.onerror=null}for(const v of vidLayers){v.oncanplay=null;v.onerror=null;v.pause();v.removeAttribute('src');v.load()}};
  prologuePlayback=PrologueStory.createPlayback({entries,element:text,audio:GameAudio,onScene:showScene,onCaption:caption=>{copy.classList.add('is-visible');$('ivPrologueAccessible').textContent=caption},onEnd:finish});
  $('ivPrologueSkip').onclick=()=>prologuePlayback?.skip();
  wrap.addEventListener('pointerdown',e=>GameAudio.unlock(e));
  prologuePlayback.start();if(document.hidden)prologuePlayback.pause();
 }

 function communication(s){const reportMode=tab==='report'&&s.lastResult,m=reportMode?Campaign.missions.find(m=>m.id===s.lastResult.missionId):mission(),key=reportMode?'report:'+s.lastResult.runId:m.id;if(!commSessions.has(key))commSessions.set(key,CommanderComms.createSession(reportMode?CommanderComms.report(s.lastResult):CommanderComms.briefing(m)));const session=commSessions.get(key),wrap=document.createElement('article');wrap.className='iv-comms';const upper=document.createElement('div');upper.className='iv-comm-upper';upper.appendChild(portrait());const info=document.createElement('div');info.className='iv-comm-info';const kicker=document.createElement('div');kicker.className='iv-kicker';kicker.textContent=reportMode?'DEBRIEF / 帰還報告':'MISSION '+String(m.stage).padStart(2,'0')+' / 作戦通信';const title=document.createElement('h2');title.textContent=m.title;info.append(kicker,title);const map=document.createElement('div');map.appendChild(missionMap(m,600,130));info.appendChild(map);const facts=document.createElement('p');facts.textContent=reportMode?(s.lastResult.cleared?'作戦完了':'作戦未達')+' ／ 精算済み '+s.lastResult.reward.toLocaleString()+' PT':'主目標：'+m.objective+' ／ 基本800 PT＋評価点';info.appendChild(facts);const note=document.createElement('p');note.className='iv-muted';note.textContent=m.mapNote;info.appendChild(note);const legend=document.createElement('div');legend.className='iv-map-legend';legend.innerHTML='<span>シアン：味方・出撃　橙：敵・目標　灰：遮蔽　十：補給</span>';info.appendChild(legend);upper.appendChild(info);wrap.appendChild(upper);
 const dialog=document.createElement('section');dialog.className='iv-comm-dialog';dialog.innerHTML='<div class="iv-kicker" id="ivCommSpeaker"></div><p id="ivCommText" aria-live="off"></p><details id="ivCommLog"><summary>会話ログ</summary><div></div></details><div class="iv-actions"><button id="ivCommBack">作戦概要へ</button><button id="ivCommHangar">格納庫</button><button id="ivCommSkip">会話をスキップ</button><button id="ivCommNext" class="iv-primary">全文表示</button></div>';wrap.appendChild(dialog);$('ivContent').appendChild(wrap);map.replaceChildren(missionMap(m,Math.max(200,Math.round(map.clientWidth)),Math.max(100,Math.round(map.clientHeight)),true));const current=session.current();$('ivCommSpeaker').textContent=current.speaker;fullText=current.text;const commanderSpeaking=current.speaker.includes('アンダーソン');commanderActor?.showSpeaker(current.speaker);let count=0;typing=true;commanderActor?.speak(commanderSpeaking);const complete=()=>{commanderActor?.speak(false);if(session.index()===session.history().length-1&&current.speaker.includes('隊長')&&current.text.includes('了解'))commanderActor?.gesture('salute');stopTyping();$('ivCommText').textContent=fullText;$('ivCommNext').textContent=session.done()?'作戦概要へ':'次の通信'};typeRoomText($('ivCommText'),fullText,complete,value=>commanderActor?.speak(commanderSpeaking,Array.from(value).at(-1)||''));if(session.done())complete();const log=dialog.querySelector('details div');for(const l of session.history()){const p=document.createElement('p');p.textContent=l.speaker+'：'+l.text;log.appendChild(p)}$('ivCommNext').onclick=()=>{if(typing){complete();return}if(session.done()){tab='briefing';render();firstSortie(reportMode);return}session.advance();render()};$('ivCommSkip').onclick=()=>{session.skip();tab='briefing';render();if(firstSortie(reportMode))return;notify('通信内容は「司令部と通信」の会話ログで確認できます')};$('ivCommBack').onclick=()=>{tab='briefing';render()};$('ivCommHangar').onclick=()=>{returnFromHangar=reportMode?'report':'comms';tab='hangar';hangarView='top';equipSlot=null;render()};
 }
 function updateFieldComms(){if(!campaignRun||paused||titleActive||isOpen()||window.Deployment?.active()){field.hidden=true;return}if(fieldRun!==campaignRun.id){fieldRun=campaignRun.id;fieldSeen=new Set();fieldQueue=[];fieldUntil=0}if(window.CarrierShowdown?.finishing?.()||window.SiloRuntime?.finishing?.()){fieldQueue=[];fieldUntil=0;if(!field.hidden){fieldReveal?.cancel();field.hidden=true}return}const add=(id,speaker,text)=>{if(!fieldSeen.has(id)){fieldSeen.add(id);fieldQueue.push({speaker,text})}},m=Campaign.missions.find(m=>m.id===campaignRun.missionId)||mission();if(time>.2)add('start','ROOST NINE',m.objective+'。補給位置も作戦図に表示しました。確認してくださいね。');if(m.environment==='space'&&time>5)add('space','SHRIKE 3 / 索敵','敵の高度がばらついています。ロック対象の上下に注意してください。');if(baseAlert)add('alert','SHRIKE 3 / 索敵','敵の警戒が上がりました。包囲される前に射線を取り直しましょう。');if(aceAwake&&m.stage===7)add('ace','ROOST NINE','大型重機動機が接近中です。小惑星の上下を使っています。単機で追わないでくださいね。');if(time>=fieldUntil){if(fieldQueue.length){GameAudio.play('radioOpen');const next=fieldQueue.shift(),text=next.speaker+'：'+next.text;field.querySelector('.iv-field-face').dataset.actor=window.CommPortraits?.actorFor(next.speaker)||'signal';field.querySelector('.iv-field-copy b').textContent=next.speaker+'：';fieldReveal?.cancel();fieldReveal=window.Typewriter?.createReveal({element:fieldText,audio:GameAudio});fieldStarted=time;if(fieldReveal)fieldReveal.set(next.text);else fieldText.textContent=next.text;fieldUntil=time+Math.max(6,(window.Typewriter?.seconds(text)||0)+1.5);field.hidden=false}else{if(!field.hidden)fieldReveal?.cancel();field.hidden=true}}else field.hidden=false;if(!field.hidden)fieldReveal?.seek(time-fieldStarted)}

 function story(){const wrap=document.createElement('article');wrap.className='iv-log';wrap.innerHTML='<img src="./assets/intermission/prologue/scene-01.webp" alt="戦闘後の作戦区域"><div class="iv-dialog"><div class="iv-story-face iv-face" aria-hidden="true"></div><div class="iv-kicker" id="ivSpeaker"></div><p id="ivDialogue"></p><button id="ivReadNext">読み進める</button><p class="iv-muted">格納庫の一場面 ／ 作戦前の記録</p></div>';$('ivContent').appendChild(wrap);$('ivReadNext').onclick=()=>{if(typing){stopTyping();$('ivDialogue').textContent=fullText;if(line===talks.length-1)$('ivReadNext').textContent='作戦ブリーフィングへ'}else if(line===talks.length-1){tab='briefing';render()}else{line++;writeLine()}};writeLine()}
 function writeLine(){stopTyping();const m=mission(),entry=line===0?['作戦記録 / '+m.title,m.story]:talks[line];$('ivSpeaker').textContent=entry[0];$('ivContent').querySelector('.iv-story-face').dataset.actor=window.CommPortraits?.actorFor(entry[0])||'signal';$('ivReadNext').textContent=line===talks.length-1?'作戦ブリーフィングへ':'読み進める';fullText=entry[1];typeRoomText($('ivDialogue'),fullText,stopTyping)}

// Hangar/shop refresh (2026-12-16, approved mock): shared pieces. Real values only
// (frame durability/mobility from the existing table); no mock placeholder numbers.
const HS_STANDING={mg:'unit-mg',bazooka:'unit-bazooka',beamrifle:'unit-beamrifle',beam_spear:'unit-beam_spear'},HS_FRAMES=['support','reclaimed','kestrel','bastion','lynx','grendel'];
// 2026-12-17 (morning research, img.decode()): the hangar/shop centre picture is a new <img> on every render, so a switch to a
 // picture not yet decoded showed an empty centre for a moment (production, first switch to the back view: 0.35 s on a PC).
 // Switches now wait until the next picture is decoded (at most 0.45 s, then they go ahead anyway), and the other view of the
 // machine on show is decoded in the background. Only the one picture each switch needs is loaded, never the whole set.
 function hsDecode(url,ms=450){if(!url)return Promise.resolve();const im=new Image();im.decoding='async';im.src=url;return Promise.race([im.decode().catch(()=>{}),new Promise(r=>setTimeout(r,ms))])}
 function shopStanding(item,s){return item.type==='primary'||item.type==='frame'||item.id==='beam_spear'?hsStanding(item.type==='frame'?item.id:s.loadout.frame,item.type==='primary'?{...s.loadout,primary:item.id}:item.id==='beam_spear'?{...s.loadout,melee:item.id}:s.loadout,'front'):null}
 let hsSwitching=false;
 /* 2026-12-23 ベック監査: a still that fails to load (404, offline) showed a broken-image icon with no word on what to do. It now hides and says so. */
/* 2026-12-23 ベック検査: an equipment-screen thumbnail that fails (404, offline) showed a broken-image icon. It turns into the same letter tile as an item with no picture. */
document.addEventListener('error',e=>{const im=e.target;if(im instanceof HTMLImageElement&&im.dataset.fallback!=null&&im.closest('#intermission')){const host=im.closest('#intermission'),i=document.createElement('i');i.textContent=im.dataset.fallback;i.dataset.failed='1';im.replaceWith(i);hsThumbNote(host,'装備の画像を読み込めませんでした。通信を確かめて、もう一度開いてください。')}},true);
/* 2026-12-23 ベック: the same thumbnails said nothing while loading or when the server never answered. Each one says 読込中 while it loads,
 and after 10 s with no answer one line above the bottom bar says what to do; a picture that arrives late still shows and the line goes. */
function hsThumbNote(host,text){const tray=host?.querySelector('.iv-fit-tray');if(!tray)return;let n=tray.querySelector(':scope > .iv-fit-picnote');
 if(!n){n=document.createElement('p');n.className='iv-fit-picnote';n.setAttribute('role','status');tray.prepend(n)}n.textContent=text}
function hsThumbs(host){for(const im of host.querySelectorAll('img[data-fallback]:not([data-watch])')){im.dataset.watch='1';if(im.closest('.iv-fit-slot,.iv-fit-card')&&!im.parentElement.classList.contains('iv-fit-thumb')){const w=document.createElement('b');w.className='iv-fit-thumb';im.replaceWith(w);w.appendChild(im)}if(im.complete&&im.naturalWidth)continue;im.dataset.loading='1';
 const slow=setTimeout(()=>{if(im.isConnected&&im.dataset.loading)hsThumbNote(host,'装備の画像の応答がありません。通信を確かめて、もう一度開いてください。')},10000);
 im.addEventListener('load',()=>{clearTimeout(slow);delete im.dataset.loading;if(host.querySelector('[data-failed]'))hsThumbNote(host,'装備の画像を読み込めませんでした。通信を確かめて、もう一度開いてください。');else if(!host.querySelector('img[data-fallback][data-loading]'))host.querySelector('.iv-fit-picnote')?.remove()},{once:true});
 im.addEventListener('error',()=>{clearTimeout(slow);delete im.dataset.loading},{once:true})}}
function hsMissing(img,what='立ち姿の画像'){/* 2026-12-23: while the still is on its way the panel says so; with no answer for 10 s it says what to do, and the still still replaces the notice if it arrives late. */
 const note=text=>{img.parentElement?.querySelector(':scope > .iv-hs-missing')?.remove();const p=document.createElement('p');p.className='iv-hs-missing';p.setAttribute('role','status');p.textContent=text;img.after(p)};
 img.dataset.loading='1';const slow=setTimeout(()=>{if(img.dataset.loading&&img.isConnected)note(what+'の応答がありません。通信を確かめて、もう一度開いてください。')},10000);
 img.addEventListener('load',()=>{clearTimeout(slow);delete img.dataset.loading;img.parentElement?.querySelector(':scope > .iv-hs-missing')?.remove()},{once:true});
 img.addEventListener('error',()=>{clearTimeout(slow);delete img.dataset.loading;if(img.dataset.missing)return;img.dataset.missing='1';img.style.display='none';note(what+'を読み込めませんでした。通信を確かめて、もう一度開いてください。')},{once:true});
 if(img.complete&&img.naturalWidth){clearTimeout(slow);delete img.dataset.loading}}
function hsHasBack(frame,kit){const f=hsStanding(frame,kit,'front'),b=hsStanding(frame,kit,'back');return !!b&&b!==f}
function hsStanding(frame,kit,view){/* 2026-12-22 (やっさん 22:30: 格納庫が3Dのまま): every frame and the wingmen get a pre-rendered still, drawn from the game's own 3D model on the hangar background. The standard frame keeps its earlier stills; a frame or weapon without its own still shows the nearest one, never the 3D viewer. */const prim=['mg','bazooka','beamrifle','shotgun'].includes(kit?.primary)?kit.primary:'mg',back=view==='back';if(frame==='transformer')return './assets/intermission/hangar-shop/unit-transformer'+(back?'-back':'')+'.webp';/* Grimoire's own stills (2026-12-22), not the standard frame's */
 if(frame==='standard'||!HS_FRAMES.includes(frame)){const key=kit?.melee==='beam_spear'?'beam_spear':prim,base=HS_STANDING[key];if(back&&kit?.booster==='flight_unit'&&key==='mg')return './assets/intermission/hangar-shop/unit-mg-flight-back.webp';if(base)return './assets/intermission/hangar-shop/'+base+(back&&['mg','beam_spear','bazooka','beamrifle'].includes(key)?'-back':'')+'.webp';return './assets/intermission/hangar-shop/unit-standard-shotgun'+(back?'-back':'')+'.webp'}return './assets/intermission/hangar-shop/unit-'+frame+'-'+prim+(back?'-back':'')+'.webp'}
function hsStats(frame,armor){const base=frame==='grendel'?2700:frame==='bastion'?2800:frame==='kestrel'?2100:frame==='reclaimed'?2600:2400;const mob=(frame==='grendel'?.9:frame==='kestrel'?1.15:frame==='bastion'?.85:frame==='reclaimed'?.98:1)*(armor==='reinforced'?.95:1);return{hp:base+(armor==='reinforced'?400:0),mob:Math.round(mob*100)}}
function hsBar(label,val,max,txt,hot,diff){return '<div class="iv-hs-bar"><span>'+label+'</span><i><em class="'+(hot?'hot':'')+'" style="width:'+Math.max(0,Math.min(100,Math.round(val/max*100)))+'%"></em></i><b>'+txt+(diff?' <span class="'+(diff>0?'up':'down')+'">'+(diff>0?'▲+':'▼')+Math.abs(diff)+'</span>':'')+'</b></div>'}
function hsFace(img,name,line){const d=document.createElement('div');d.className='iv-hs-face';d.innerHTML='<img src="./assets/intermission/hangar-shop/'+img+'.webp" alt=""><div><b></b><span></span></div>';d.querySelector('b').textContent=name;d.querySelector('span').textContent=line;return d}
function hsNav(active){const nav=document.createElement('nav');nav.className='iv-hs-nav';for(const [id,label] of [['hangar','格納庫'],['shop','ショップ'],['launch','出撃'],['title','タイトルメニュー']]){const b=document.createElement('button');b.type='button';b.textContent=label;if(id===active)b.className='on';b.onclick=()=>{if(id==='launch'){$('ivLaunch').click()}else if(id==='title'){$('ivTitle').click()}else{tab=id;hangarView='top';render()}};nav.appendChild(b)}return nav}
// Shop categories (approved mock 2026-12-16): tabs filter the list; shield sits
// with the secondary weapons. Weapon numbers are the real combat values:
// index.html `weapons` (rate/dmg/splash/ammo) and `weaponEffectiveRanges`,
// melee damage overrides from game-units.js (knife 350 / machete 380 /
// long_axe 440 / pile_bunker 520 / beam_spear 460). No placeholder numbers.
const HS_CATS=[['primary','主武装'],['melee','格闘'],['secondary','副武装'],['armor','装甲'],['booster','バーニア'],['frame','機体']];
const HS_WEAPON={mg:{dmg:24,rate:.11,range:125},bazooka:{dmg:210,rate:1.5,range:190,splash:19},beamrifle:{dmg:125,rate:.65,range:260},shotgun:{dmg:34,pellets:6,rate:.8,range:85},knife:{dmg:350,rate:.85,range:22},machete:{dmg:380,rate:.85,range:22},long_axe:{dmg:440,rate:.85,range:22},pile_bunker:{dmg:520,rate:.85,range:22},beam_spear:{dmg:460,rate:.85,range:22},saber:{dmg:390,rate:.85,range:25},cannon:{dmg:280,rate:1.85,range:290,splash:24},missile_launcher:{dmg:205,rate:.65,range:240,splash:23,ammo:4},missile_pod:{dmg:86,rate:.24,range:205,splash:13,ammo:6}};
let shopCat=null,hsConfirm=null;
const hsCatOf=item=>item.type==='shield'?'secondary':item.type;
function hsShopBars(s,item){
 const curId=s.loadout[item.type==='shield'?'secondary':item.type];
 if(HS_WEAPON[item.id]){
  const w=HS_WEAPON[item.id],c=HS_WEAPON[curId]&&curId!==item.id?HS_WEAPON[curId]:null;
  const dps=x=>Math.round(x.dmg*(x.pellets||1)/x.rate);
  let html=hsBar('威力',w.dmg*(w.pellets||1),520,w.pellets?w.dmg+'×'+w.pellets:String(w.dmg),false,c?w.dmg*(w.pellets||1)-c.dmg*(c.pellets||1):0);
  html+=hsBar('連射',Math.round(10/w.rate)/10,9.1,(Math.round(10/w.rate)/10)+'/秒',false,c?Math.round((1/w.rate-1/c.rate)*10)/10:0);
  html+=hsBar('射程',w.range,290,w.range+'m',false,c?w.range-c.range:0);
  if(w.splash||c?.splash)html+=hsBar('爆風',w.splash||0,24,String(w.splash||0),false,c?(w.splash||0)-(c.splash||0):0);
  if(w.ammo)html+=hsBar('弾数',w.ammo,6,String(w.ammo),false,c?.ammo?w.ammo-c.ammo:0);
  html+=hsBar('火力/秒',dps(w),650,String(dps(w)),false,c?dps(w)-dps(c):0);
  return html;
 }
 if(item.type==='frame'||item.type==='armor'||item.type==='shield'){
  const cur=hsStats(s.loadout.frame,s.loadout.armor),nxt=hsStats(item.type==='frame'?item.id:s.loadout.frame,item.type==='armor'?item.id:s.loadout.armor);
  return hsBar('耐久',nxt.hp,3200,String(nxt.hp),false,nxt.hp-cur.hp)+hsBar('機動',nxt.mob,115,nxt.mob+'%',nxt.mob<cur.mob,nxt.mob-cur.mob);
 }
 if(item.type==='booster'){
  const spd={stock_booster:100,high_mobility_vernier:125};
  if(spd[item.id]){const cur=spd[s.loadout.booster];return hsBar('加速最高速',spd[item.id],125,spd[item.id]+'%',false,cur&&s.loadout.booster!==item.id?spd[item.id]-cur:0)}
 }
 return '';
}
 function shop(s){
  const all=Campaign.items.filter(i=>i.id!=='none_secondary');
  if(!shopCat||!all.some(i=>i.id===shopFocus&&hsCatOf(i)===shopCat))shopCat=hsCatOf(all.find(i=>i.id===shopFocus)||all[0]);
  const items=all.filter(i=>hsCatOf(i)===shopCat);
  const pageSize=6;
  const pageCount=Math.max(1,Math.ceil(items.length/pageSize));shopPage=Math.min(shopPage,pageCount-1);
  const shell=document.createElement('div');shell.className='iv-shop-shell iv-hs-shop';
  const left=document.createElement('section');left.className='iv-shop-left';
  const lh=document.createElement('h3');lh.className='iv-hs-shop-h';lh.textContent='商品リスト';left.appendChild(lh);
  const cats=document.createElement('nav');cats.className='iv-hs-cats';cats.setAttribute('aria-label','商品カテゴリ');
  for(const [id,label] of HS_CATS){const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.shopCat=id;b.className=shopCat===id?'on':'';b.setAttribute('aria-pressed',String(shopCat===id));b.onclick=()=>{shopCat=id;shopPage=0;hsConfirm=null;shopFocus=all.find(i=>hsCatOf(i)===id).id;render()};cats.appendChild(b)}
  left.appendChild(cats);
  const list=document.createElement('div');list.className='iv-shop';list.setAttribute('aria-label','装備一覧');
  for(const item of items.slice(shopPage*pageSize,(shopPage+1)*pageSize)){
   const owned=s.owned.includes(item.id),unlocked=store.isUnlocked(item);
   const row=document.createElement('button');row.type='button';row.className='iv-shop-row'+(shopFocus===item.id?' active':'');row.dataset.inspect=item.id;
   row.setAttribute('aria-pressed',String(shopFocus===item.id));row.innerHTML='<span class="iv-shop-row-main"><span class="iv-shop-row-name"></span><small class="iv-shop-row-sub"></small></span><span class="iv-shop-row-price"></span>';
   row.querySelector('.iv-shop-row-name').textContent=item.name;const equipped=Object.values(s.loadout).includes(item.id);const badge=equipped?'装備中':owned?'所有済み':!unlocked?'未解放':(item.stage&&s.cleared?.includes(item.stage))?'NEW':null;if(badge){const bs=document.createElement('span');bs.className='iv-hs-badge'+(badge==='NEW'?' new':badge==='未解放'?' lock':'');bs.textContent=badge;row.querySelector('.iv-shop-row-name').appendChild(bs)}
   const priceEl=row.querySelector('.iv-shop-row-price'),sub=row.querySelector('.iv-shop-row-sub');
   if(owned){priceEl.textContent='所有'}
   else if(item.captureOnly){priceEl.textContent='回収';sub.textContent='作戦中に回収する機体'}
   else{priceEl.textContent=item.price.toLocaleString()+' PT';if(!unlocked){priceEl.classList.add('lock');sub.textContent='作戦'+item.stage+'クリアで解放'}else if(s.points<item.price){priceEl.classList.add('lock');sub.textContent='残高不足'}}
   row.onclick=async()=>{if(hsSwitching)return;hsSwitching=true;try{await hsDecode(shopStanding(item,s))}finally{hsSwitching=false}shopFocus=item.id;hsConfirm=null;render()};list.appendChild(row);
  }
  const pager=document.createElement('nav');pager.className='iv-shop-pages';
  const prev=document.createElement('button');prev.type='button';prev.textContent='◀ 前へ';prev.disabled=shopPage===0;prev.onclick=()=>{shopPage--;shopFocus=items[shopPage*pageSize].id;render()};
  const count=document.createElement('span');count.textContent=(shopPage+1)+' / '+pageCount;count.setAttribute('aria-label','装備一覧のページ');
  const next=document.createElement('button');next.type='button';next.textContent='次へ ▶';next.disabled=shopPage>=pageCount-1;next.onclick=()=>{shopPage++;shopFocus=items[shopPage*pageSize].id;render()};
  pager.append(prev,count,next);left.append(list,pager);
   /* 2026-12-23 (shop plan A, Beck #728 ③): the list scrolls now, and every render builds it anew. Keep the scroll where it was and bring the chosen row into view, so a pick near the end does not jump back to the top. */
   list.addEventListener('scroll',()=>{shopListScroll=list.scrollTop},{passive:true});requestAnimationFrame(()=>{if(!list.isConnected)return;list.scrollTop=shopListScroll;const a=list.querySelector('.iv-shop-row.active');if(!a)return;const r=a.getBoundingClientRect(),q=list.getBoundingClientRect();if(r.bottom>q.bottom)list.scrollTop+=r.bottom-q.bottom;else if(r.top<q.top)list.scrollTop-=q.top-r.top;shopListScroll=list.scrollTop});
  const item=items.find(i=>i.id===shopFocus)||items[0];
  const preview=document.createElement('section');preview.className='iv-panel iv-shop-preview';
  const kick=document.createElement('div');kick.className='iv-hs-shop-kick';kick.textContent=({primary:'PRIMARY ／ 主武装',melee:'MELEE ／ 格闘武器',secondary:'SECONDARY ／ 副武装',armor:'ARMOR ／ 装甲',booster:'BOOSTER ／ バーニア',frame:'FRAME ／ 機体'})[shopCat];
  const h=document.createElement('h3');h.textContent=item.name;preview.append(kick,h);
  // Shop centre is a still picture only (2026-12-17 user: the old 3D viewer
  // is heavy). Standing picture when one exists, otherwise the item
  // thumbnail webp; items with neither (grendel, transformer) get a symbol.
  // No 3D preview frame is created from the shop any more.
  const standing=shopStanding(item,s);
  if(standing){const img=document.createElement('img');img.className='iv-hs-standing';img.src=standing;hsMissing(img);img.alt=item.name+'装備時の立ち姿';preview.appendChild(img)}
  else if(THUMBS.has(item.id)){const img=document.createElement('img');img.className='iv-hs-itempic';img.src='./assets/intermission/items/'+item.id+'.webp?v=2';hsMissing(img,'装備の画像');img.alt=item.name;preview.appendChild(img)}
  else{const diagram=document.createElement('div');diagram.className='iv-part-symbol iv-hs-symbol';diagram.textContent='⬡';diagram.setAttribute('aria-hidden','true');preview.appendChild(diagram)}
  const details=document.createElement('aside');details.className='iv-panel iv-shop-details';
  const title=document.createElement('h3');title.textContent='性能 ／ 現在装備との差分';
  const bars=document.createElement('div');bars.className='iv-hs-shop-bars';bars.innerHTML=hsShopBars(s,item)||'<p class="iv-muted">数値で比べられる性能はありません。説明を確認してください。</p>';
  const desc=document.createElement('p');desc.className='iv-hs-shop-desc';desc.textContent=notes[item.id];
  const priceRow=document.createElement('div');priceRow.className='iv-hs-price-row';
  const priceLabel=document.createElement('span');priceLabel.textContent='価格';
  const price=document.createElement('p');price.className='iv-price';price.textContent=item.captureOnly?'回収限定':item.price.toLocaleString()+' PT';
  priceRow.append(priceLabel,price);
  const owned=s.owned.includes(item.id),unlocked=store.isUnlocked(item);
  const buy=document.createElement('button');buy.dataset.buy=item.id;buy.className='iv-hs-buy';
  buy.disabled=owned||item.captureOnly||!unlocked||s.points<item.price;
  buy.textContent=owned?'所有済み':item.captureOnly?'作戦中に回収':!unlocked?'作戦'+item.stage+'クリアで解放':s.points<item.price?'残高不足':'購入する';
  buy.onclick=()=>{hsConfirm=item.id;render()};
  const scroll=document.createElement('div');scroll.className='iv-hs-shop-scroll';scroll.append(bars,desc);
  details.append(title,scroll,priceRow,buy);
  if(hsConfirm===item.id&&!buy.disabled){
   const conf=document.createElement('div');conf.className='iv-hs-confirm';
   const ct=document.createElement('p');ct.textContent=item.name+'を '+item.price.toLocaleString()+' PT で購入しますか？（所持 '+s.points.toLocaleString()+' PT）';
   const ok=document.createElement('button');ok.type='button';ok.className='iv-primary';ok.dataset.buyConfirm=item.id;ok.textContent='購入を確定する';
   ok.onclick=()=>{hsConfirm=null;if(resultMessage(store.purchase(item.id))){hsStamp=item.id;GameAudio.play('uiPurchase');render();notify(item.name+'を購入しました。格納庫で装着できます。')}};
   const ng=document.createElement('button');ng.type='button';ng.textContent='やめる';ng.onclick=()=>{hsConfirm=null;render()};
   conf.append(ct,ok,ng);details.appendChild(conf);
  }
  if(hsStamp===item.id){const st=document.createElement('div');st.className='iv-hs-stamp';st.textContent='納品完了';preview.appendChild(st);const go=document.createElement('button');go.type='button';go.className='iv-primary iv-hs-go-hangar';go.textContent='格納庫で装着しますか？';go.onclick=()=>{hsStamp=null;tab='hangar';hangarView='equip';equipSlot=item.type;render()};details.appendChild(go)}
  const face=hsFace('mechanic','整備班長',maintenanceText(item.id).replace(/^整備主任：/,''));
  face.classList.add('iv-hs-shop-face');
  shell.append(left,preview,details,face);
  const bottom=document.createElement('div');bottom.className='iv-hs-shop-bottom';bottom.appendChild(hsNav('shop'));shell.appendChild(bottom);$('ivContent').appendChild(shell)
 }
// Garage top (2026-11-16 user, after OMEGA PHENEX's garage): the machine is the screen, a few large commands, one line of help.
// Slide left/right (or the arrows) between your machine and the wingman; detail screens open from here.
const WINGMAN_ROLES=[['skirmish','突撃','前に出て撃ち合う。標準の僚機'],['support','支援','肩の砲で後ろから援護する'],['close','近接','間合いを詰めて格闘を狙う'],['guard','護衛','盾を構えて隊長機の近くを守る']];
// Every wingman of the shared roster (Campaign.SQUAD via SquadTrial.roster: LYRA-02, CAIRN-03) gets the same garage (2026-11-20 user).
function hangarUnits(){return ['player',...(window.SquadTrial?.roster(location.search)||['LYRA-02'])]}
function hangarAlly(){const u=hangarUnit==='wingman'?'LYRA-02':hangarUnit;return u==='player'||!hangarUnits().includes(u)?null:u}
const hangarEditor=()=>freeHangarScreen!==null?FreeHangar.editor:store;
function hangarTop(s){
 const wrap=document.createElement('div');wrap.className='iv-garage iv-hs';wrap.dataset.unit=hangarUnit;
 const visual=document.createElement('div');visual.className='iv-garage-visual iv-hs-center';
 const ally=hangarAlly(),mine=!ally,cfg=ally?Campaign.allyConfig(s,ally):null,kit=mine?s.loadout:cfg.kit,frame=kit.frame;
 const model=['kestrel','bastion','lynx','grendel'].includes(frame)?frame+'_rigged_game':'ally_rigged_game';
 const hasBack=hsHasBack(frame,kit),viewNow=hsView==='back'&&hasBack?'back':'front';/* 2026-12-22 ベック監査: the view was shared and the wingman's buttons were disabled, so a wingman opened after the player's back view stayed on its back. Every unit with a real back still can switch; a unit without one shows its front. */
 const standing=hsStanding(frame,kit,viewNow);if(standing){if(hasBack)hsDecode(hsStanding(frame,kit,viewNow==='back'?'front':'back'));const img=document.createElement('img');img.className='iv-hs-standing';img.src=standing;hsMissing(img);img.alt=names[frame]+'の立ち姿（'+(viewNow==='back'?'バックビュー':'フロントビュー')+'）';visual.appendChild(img)}
 const role=WINGMAN_ROLES.find(r=>r[0]===(cfg?.role||'skirmish'))||WINGMAN_ROLES[0];
 const head=document.createElement('div');head.className='iv-garage-head';
 head.innerHTML='<button type="button" class="iv-garage-arrow" data-dir="-1" aria-label="前の機体">◀</button><div class="iv-garage-name"><small>'+(mine?'SHRIKE 1 ／ 自機':ally+' ／ 僚機')+'</small><b>'+(mine?names[frame]:names[frame]+' ／ '+role[1])+'</b></div><button type="button" class="iv-garage-arrow" data-dir="1" aria-label="次の機体">▶</button>';
 const dots=document.createElement('div');dots.className='iv-garage-dots';dots.innerHTML=hangarUnits().map(u=>'<i'+(u===(ally||'player')?' class="on"':'')+'></i>').join('');
 const menu=document.createElement('nav');menu.className='iv-garage-menu';
 const add=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;menu.appendChild(b)};
 add('装備を変える',()=>{hangarView='equip';equipSlot=null;render()});
 if(!mine){for(const r of WINGMAN_ROLES){const b=document.createElement('button');b.type='button';b.className='iv-garage-role'+(r[0]===role[0]?' on':'');b.innerHTML='<b>'+r[1]+'</b><span>'+r[2]+'</span>';b.onclick=()=>{if(resultMessage(hangarEditor().setWingman(r[0],ally))){GameAudio.play('uiEquip');render()}};menu.appendChild(b)}}
 const help=document.createElement('p');help.className='iv-garage-help';help.textContent=mine?'左右にスライドで僚機へ。':'機体・装備と役割を選びます。';
 const flip=d=>{const list=hangarUnits(),at=Math.max(0,list.indexOf(ally||'player'));hangarUnit=list[(at+(d<0?-1:1)+list.length)%list.length];GameAudio.play('uiEquip');render()};
 head.querySelectorAll('.iv-garage-arrow').forEach(b=>b.onclick=()=>flip(+b.dataset.dir));
 let x0=null;wrap.addEventListener('pointerdown',e=>{if(e.target.closest('button,iframe'))return;x0=e.clientX},{passive:true});wrap.addEventListener('pointerup',e=>{if(x0!==null&&Math.abs(e.clientX-x0)>48)flip(Math.sign(x0-e.clientX));x0=null},{passive:true});
 const nameOf=id=>(Campaign.items.find(i=>i.id===id)?.name)||'なし';
 const slots=document.createElement('div');slots.className='iv-hs-slots';
 for(const [slot,label] of [['frame','機体'],['primary','主武装'],['melee','格闘'],['secondary','副武装'],['armor','装甲'],['booster','バーニア']]){const b=document.createElement('button');b.type='button';b.className='iv-hs-slot';b.dataset.slot=slot;b.innerHTML='<small>'+label+'</small>';b.appendChild(document.createTextNode(nameOf(kit[slot])));/* 2026-12-22 ベック監査: wingmen change only frame / weapons / melee (Campaign.WING_SLOTS); armour and vernier opened an empty list. */if(!mine&&!Campaign.WING_SLOTS.includes(slot)){/* 2026-12-26 22番: 押すと理由を出す（読み取り専用のまま、一覧は開かない） */b.classList.add('iv-hs-slot-fixed');b.setAttribute('aria-disabled','true');b.title=WING_FIXED_MSG;const tag=document.createElement('em');tag.textContent='固定';b.appendChild(tag);b.onclick=()=>hint(WING_FIXED_MSG)}else b.onclick=()=>{hangarView='equip';equipSlot=slot;render()};slots.appendChild(b)}requestAnimationFrame(()=>{const more=()=>slots.classList.toggle('iv-hs-more',slots.scrollHeight>slots.clientHeight+1&&slots.scrollTop+slots.clientHeight<slots.scrollHeight-2);more();slots.addEventListener('scroll',more,{passive:true})});
 if(mine){for(const [label,on,fn] of [['二刀流',s.dualWield,()=>hangarEditor().setDualWield(!s.dualWield)],['二丁持ち',!!s.dualGuns,()=>hangarEditor().setDualGuns(!s.dualGuns)]]){const b=document.createElement('button');b.type='button';b.className='iv-hs-slot'+(on?' on':'');b.textContent=label+(on?'：ON':'：OFF');b.onclick=()=>{if(resultMessage(fn())){GameAudio.play('uiEquip');render()}};slots.appendChild(b)}}
 const right=document.createElement('aside');right.className='iv-hs-right';
 const st=mine?hsStats(frame,kit.armor):null;
 right.innerHTML='<h3>機体性能</h3>'+(mine?hsBar('耐久',st.hp,3200,String(st.hp))+hsBar('機動',st.mob,115,st.mob+'%',st.mob<100):'')+'<div class="iv-hs-bar iv-hs-kv"><span>主武装</span><b>'+nameOf(kit.primary)+'</b></div><div class="iv-hs-bar iv-hs-kv"><span>格闘</span><b>'+nameOf(kit.melee)+'</b></div>'+(freeHangarScreen!==null?'':'<div class="iv-hs-bar iv-hs-kv"><span>所持</span><b>'+s.points.toLocaleString()+' PT</b></div>');
 const view=document.createElement('div');view.className='iv-hs-view';
 for(const [v,label] of [['front','フロントビュー'],['back','バックビュー']]){const b=document.createElement('button');b.type='button';b.textContent=label;b.className=viewNow===v?'on':'';b.disabled=v==='back'&&!hasBack;if(b.disabled)b.title='この装備の背面画像はまだありません';b.onclick=async()=>{if(hsSwitching)return;hsSwitching=true;try{await hsDecode(hsStanding(frame,kit,v))}finally{hsSwitching=false}hsView=v;render()};view.appendChild(b)}
 right.appendChild(view);
 const bottom=document.createElement('div');bottom.className='iv-hs-bottom';
 const faces=document.createElement('div');faces.className='iv-hs-faces';
 faces.append(hsFace('owen','SHRIKE 1 / Owen Ward',mine?'この装備で出る。':'僚機の装備も頼む。'),hsFace('mechanic','整備班長',maintenanceText(frame)));
 bottom.append(faces,menu,help);
 wrap.append(head,slots,visual,right,bottom,hsNav('hangar'));$('ivContent').appendChild(wrap)
}
// Equipment screen without boxes (2026-11-16 user: 「四角いウインドウだらけ」): the machine fills the screen, the six
// slots float at its sides as bare pictures with a label, and the chosen slot's items slide in as a strip at the bottom.
function hangarEquip(s){
 const ally=hangarAlly(),mine=!ally,cfg=ally?Campaign.allyConfig(s,ally):null,kit=mine?s.loadout:cfg.kit,frame=kit.frame,wrap=document.createElement('div');wrap.className='iv-fit';wrap.dataset.unit=hangarUnit;
 const equip=(slot,id)=>mine?hangarEditor().equip(slot,id):hangarEditor().equipWingman(slot,id,ally);
 const allowed=item=>mine?s.owned.includes(item.id):(Campaign.WING_SLOTS.includes(item.type)&&(item.type!=='frame'||Campaign.WING_FRAMES.includes(item.id)));
 const unavailable=item=>(item.id==='cannon'&&(mine?!['support','grendel'].includes(frame):cfg.role!=='support'))||(item.type==='frame'&&['kestrel','bastion','lynx','grendel'].includes(item.id)&&expansionRigStatus[item.id]!=='ready');
 const unavailableWhy=item=>item.id==='cannon'?(mine?'支援仕様・グレンデルのみ':'支援役の僚機のみ'):'機体を読み込めていません';
 const model=['kestrel','bastion','lynx','grendel'].includes(frame)?frame+'_rigged_game':'ally_rigged_game';
 wrap.classList.add('iv-hs-fit');{const img=document.createElement('img');img.className='iv-hs-standing iv-fit-standing';img.src=hsStanding(frame,kit,'front');hsMissing(img);img.alt=names[frame]+'の立ち姿';wrap.appendChild(img)}
 const nameOf=id=>(Campaign.items.find(i=>i.id===id)?.name)||'なし';
 const pic=id=>THUMBS.has(id)?'<img src="./assets/intermission/items/'+id+'.webp?v=2" alt="" loading="lazy" data-fallback="'+(nameOf(id).charAt(0)||'').replace(/"/g,'')+'">':'<i>'+(nameOf(id).charAt(0)||'')+'</i>';
 const top=document.createElement('header');top.className='iv-fit-top';
 const back=document.createElement('button');back.type='button';back.className='iv-fit-back';back.textContent='◀ ガレージ';back.onclick=()=>{hangarView='top';equipSlot=null;render()};
 const statBar=(label,val,txt,max)=>'<span class="iv-fit-stat"><i>'+label+'</i><span class="iv-fit-bar"><span style="width:'+Math.max(0,Math.min(100,Math.round(val/max*100)))+'%"></span></span><b>'+txt+'</b></span>';
 // Performance bars (garage-look 2026-11-18): the player shows its frame durability/mobility; LYRA shows its own battle values from addUnit (hp: support role 1000, kestrel frame 720, else 850; ground speed 23/19 m/s) — never the player's frame table.
 let statsHtml;
 if(mine){const base=frame==='grendel'?2700:frame==='bastion'?2800:frame==='kestrel'?2100:frame==='reclaimed'?2600:2400,mob=(frame==='grendel'?.9:frame==='kestrel'?1.15:frame==='bastion'?.85:frame==='reclaimed'?.98:1)*(kit.armor==='reinforced'?.95:1),armor=base+(kit.armor==='reinforced'?400:0);
  statsHtml=statBar('耐久',armor,String(armor),3200)+statBar('機動',Math.round(mob*100),Math.round(mob*100)+'%',115)}
 else{const {hp,speed}=Campaign.allyStats(cfg.role,kit);
  statsHtml=statBar('耐久',hp,String(hp),1000)+statBar('地上速度',speed,speed+'m/s',23)}
 const title=document.createElement('div');title.className='iv-fit-title';title.innerHTML='<b>'+(mine?'':ally+' ／ ')+names[frame]+'</b><span class="iv-fit-stats">'+statsHtml+'</span>'+(mine||freeHangarScreen!==null?'':'<span class="iv-fit-autosave">変更は自動保存</span>');
 top.append(back,title);wrap.appendChild(top);
 const sides=mine?{left:[['primary','主武装'],['melee','格闘'],['secondary','副武装']],right:[['frame','機体'],['armor','装甲'],['booster','バーニア']]}:{left:[['primary','主武装'],['melee','格闘']],right:[['frame','機体'],['secondary','副武装']]};
 for(const [side,list] of Object.entries(sides)){const col=document.createElement('div');col.className='iv-fit-side '+side;
  for(const [slot,label] of list){const b=document.createElement('button');b.type='button';b.className='iv-fit-slot'+(equipSlot===slot?' on':'');b.dataset.slot=slot;b.innerHTML=pic(kit[slot])+'<span><small>'+label+'</small>'+nameOf(kit[slot])+'</span>';b.onclick=()=>{equipSlot=equipSlot===slot?null:slot;GameAudio.play('uiEquip');render()};col.appendChild(b)}
  wrap.appendChild(col)}
 if(equipSlot){const slotLabels={primary:'主武装',melee:'格闘',secondary:'副武装',frame:'機体',armor:'装甲',booster:'バーニア'},id=kit[equipSlot],note=document.createElement('div');note.className='iv-fit-note';note.innerHTML='<b>'+slotLabels[equipSlot]+' ／ '+nameOf(id)+'</b><span>'+(notes[id]||maintenance[id]||'装着状態は確認した。出撃前に特性を確かめてくれ。')+'</span>';wrap.appendChild(note)}
 const tray=document.createElement('div');tray.className='iv-fit-tray'+(equipSlot?' open':'');
 if(equipSlot){for(const item of Campaign.items.filter(i=>i.type===equipSlot&&allowed(i))){const off=unavailable(item),c=document.createElement('button');c.type='button';c.className='iv-fit-card'+(kit[equipSlot]===item.id?' on':'');if(off)c.setAttribute('aria-disabled','true');c.dataset.item=item.id;c.innerHTML=pic(item.id)+'<span>'+item.name+(off?'<small>'+unavailableWhy(item)+'</small>':'')+'</span>';c.onclick=()=>{if(off){hint(item.name+'：'+unavailableWhy(item));return}if(resultMessage(equip(equipSlot,item.id))){GameAudio.play('uiEquip');render();notify('')}};tray.appendChild(c)}}
 else{const hint=document.createElement('p');hint.textContent='変えたい場所をタップ';tray.appendChild(hint)}
 wrap.appendChild(tray);
 const opts=document.createElement('div');opts.className='iv-fit-opts';
 const chip=(label,on,fn)=>{const b=document.createElement('button');b.type='button';b.className='iv-fit-chip'+(on?' on':'');b.textContent=label;b.onclick=fn;opts.appendChild(b)};
 if(mine){chip('二刀流',s.dualWield,()=>{if(resultMessage(hangarEditor().setDualWield(!s.dualWield))){GameAudio.play('uiEquip');render();notify('')}});
 chip('二丁持ち',!!s.dualGuns,()=>{if(resultMessage(hangarEditor().setDualGuns(!s.dualGuns))){GameAudio.play('uiEquip');render();notify('')}});
 }wrap.appendChild(opts);
 // Text pickers kept off-screen for keyboard use and the existing browser checks.
 const legacy=document.createElement('div');legacy.className='iv-equip-legacy';
 for(const [slot,label] of (mine?[['frame','機体'],['primary','主武装'],['secondary','副武装'],['melee','格闘'],['armor','装甲'],['booster','バーニア']]:[['frame','機体'],['primary','主武装'],['secondary','副武装'],['melee','格闘']])){const options=Campaign.items.filter(i=>i.type===slot&&allowed(i)).map(item=>({value:item.id,text:item.name,disabled:unavailable(item)}));const sel=GamePicker.cycler(document,{id:(mine?'ivEquip-':'ivWingEquip-')+slot,label,options,value:kit[slot],onChange:v=>{if(resultMessage(equip(slot,v))){GameAudio.play('uiEquip');render();notify('')}else sel.value=kit[slot]}});legacy.appendChild(sel)}
 wrap.appendChild(legacy);
 $('ivContent').appendChild(wrap)
}
function hangar(s){
 /* 2026-12-22: the old 3D hangar page below is no longer reachable; any view other than equip opens the new top page. */
 if(hangarView==='equip'){hangarEquip(s);return}
 hangarTop(s);return;
 const wrap=document.createElement('div');wrap.className='iv-hangar';wrap.dataset.page=String(hangarPage);
 const visual=document.createElement('div');visual.className='iv-hangar-visual';
 const frame=s.loadout.frame;const model=['kestrel','bastion','grendel'].includes(frame)?frame+'_rigged_game':'ally_rigged_game';
 const iframe=document.createElement('iframe');iframe.title='装備後の機体3Dプレビュー';iframe.src='./model-preview.html?v=pod-float-2-scale-1&model='+model+'&embed=1&loadout='+encodeURIComponent(JSON.stringify({...s.loadout,dualWield:s.dualWield,dualGuns:!!s.dualGuns}));visual.appendChild(iframe);
 const panel=document.createElement('article');panel.className='iv-panel iv-form';
 if(returnFromHangar){const back=document.createElement('button');back.id='ivBackToComms';back.textContent='通信へ戻る';back.onclick=()=>{tab=returnFromHangar;returnFromHangar=null;render()};panel.appendChild(back)}
 {const back=document.createElement('button');back.type='button';back.className='iv-garage-back';back.textContent='◀ ガレージへ';back.onclick=()=>{hangarView='top';render()};panel.appendChild(back)}const h=document.createElement('h2');h.textContent=names[frame];panel.appendChild(h);
 const slots=[['frame','機体'],['primary','主武装'],['secondary','副武装'],['melee','格闘'],['armor','装甲'],['booster','バーニア']];
 // Picture cards (2026-11-16 user, after Metal Storm): the slots line up as tiles with the item's picture; tapping one
 // opens that slot's owned items as cards. The text cyclers stay below for keyboard and existing checks.
 {const tiles=document.createElement('div');tiles.className='iv-slot-tiles';const pic=id=>THUMBS.has(id)?'<img src="./assets/intermission/items/'+id+'.webp?v=2" alt="" loading="lazy" data-fallback="'+((Campaign.items.find(i=>i.id===id)?.name)||'―').slice(0,4).replace(/"/g,'')+'">':'<i>'+((Campaign.items.find(i=>i.id===id)?.name)||'―').slice(0,4)+'</i>';
  for(const [slot,label] of slots){const id=s.loadout[slot],b=document.createElement('button');b.type='button';b.className='iv-slot-tile'+(equipSlot===slot?' on':'');b.dataset.slot=slot;b.innerHTML=pic(id)+'<small>'+label+'</small><b>'+((Campaign.items.find(i=>i.id===id)?.name)||'なし')+'</b>';b.onclick=()=>{equipSlot=equipSlot===slot?null:slot;GameAudio.play('uiEquip');render()};tiles.appendChild(b)}
  panel.appendChild(tiles);
  if(equipSlot){const grid=document.createElement('div');grid.className='iv-item-cards';grid.dataset.slot=equipSlot;
   for(const item of Campaign.items.filter(i=>i.type===equipSlot&&s.owned.includes(i.id))){const off=item.id==='cannon'&&!['support','grendel'].includes(frame),c=document.createElement('button');c.type='button';c.className='iv-item-card'+(s.loadout[equipSlot]===item.id?' on':'');c.disabled=off;c.dataset.item=item.id;c.innerHTML=pic(item.id)+'<b>'+item.name+'</b>'+(off?'<small>この機体は不可</small>':'');c.onclick=()=>{if(resultMessage(store.equip(equipSlot,item.id))){GameAudio.play('uiEquip');render();notify('')}};grid.appendChild(c)}
   panel.appendChild(grid)}}
 const legacy=document.createElement('div');legacy.className='iv-equip-legacy';panel.appendChild(legacy);
 slots.forEach(([slot,label],index)=>{
  const row=document.createElement('div');row.className='iv-equip-row';row.dataset.mobilePage=String(Math.floor(index/3));const name=document.createElement('span');name.className='iv-equip-label';name.textContent=label;
  const options=Campaign.items.filter(i=>i.type===slot&&s.owned.includes(i.id)).map(item=>({value:item.id,text:item.name,disabled:item.id==='cannon'&&!['support','grendel'].includes(frame)}));
  const sel=GamePicker.cycler(document,{id:'ivEquip-'+slot,label,options,value:s.loadout[slot],onChange:v=>{if(resultMessage(store.equip(slot,v))){GameAudio.play('uiEquip');render();notify('')}else sel.value=s.loadout[slot]}});
  row.append(name,sel);legacy.appendChild(row)
 });
 const dualLabel=GamePicker.toggle(document,{id:'ivDualWield',label:'二刀流(ナイフ・サーベル)',checked:s.dualWield,onChange:v=>{if(resultMessage(store.setDualWield(v))){GameAudio.play('uiEquip');render();notify('')}else dualLabel.checked=s.dualWield}});dualLabel.classList.add('iv-dual-label');dualLabel.dataset.mobilePage='1';panel.appendChild(dualLabel);
 // Dual guns are a separate choice from dual blades (2026-10-31 user): only the machine gun and the shotgun pair.
 const gunLabel=GamePicker.toggle(document,{id:'ivDualGuns',label:'二丁持ち(マシンガン・ショットガン)',checked:!!s.dualGuns,onChange:v=>{if(resultMessage(store.setDualGuns(v))){GameAudio.play('uiEquip');render();notify('')}else gunLabel.checked=!!s.dualGuns}});gunLabel.classList.add('iv-dual-label');gunLabel.dataset.mobilePage='0';panel.appendChild(gunLabel);
 const nav=document.createElement('nav');nav.className='iv-equip-pages';const prev=document.createElement('button');prev.textContent='◀ 前の装備';prev.disabled=hangarPage===0;prev.onclick=()=>{hangarPage--;render()};const page=document.createElement('span');page.textContent=(hangarPage+1)+' / 2';const next=document.createElement('button');next.textContent='次の装備 ▶';next.disabled=hangarPage===1;next.onclick=()=>{hangarPage++;render()};nav.append(prev,page,next);panel.appendChild(nav);const pilot=document.createElement('div');pilot.className='iv-pilot-card';pilot.innerHTML='<img src="./assets/intermission/portraits/raven-brief.webp?v=anime-20261216" alt=""><div><b>SHRIKE 1 / Owen Ward</b><span>機体・武装の整備記録</span></div>';panel.appendChild(pilot);
 const vernier=s.loadout.booster==='high_mobility_vernier',base=frame==='grendel'?2700:frame==='bastion'?2800:frame==='kestrel'?2100:frame==='reclaimed'?2600:2400,mobility=(frame==='grendel'?.9:frame==='kestrel'?1.15:frame==='bastion'?.85:frame==='reclaimed'?.98:1)*(s.loadout.armor==='reinforced'?.95:1);
 const stats=document.createElement('aside');stats.className='iv-panel iv-hangar-stats';stats.innerHTML='<h3>機体性能</h3><div class="iv-stat"><span>最大耐久</span><b>'+(base+(s.loadout.armor==='reinforced'?400:0))+'</b></div><div class="iv-stat"><span>機動力</span><b>'+Math.round(mobility*100)+'%</b></div><div class="iv-stat"><span>肩キャノン</span><b>'+(['support','grendel'].includes(frame)?'対応砲架あり':'非搭載')+'</b></div><div class="iv-stat"><span>バーニア</span><b>'+(vernier?'高機動':'標準')+'</b></div>';
 const note=document.createElement('p');note.className='iv-muted';note.textContent=maintenanceText(frame);stats.appendChild(note);
 wrap.append(panel,visual,stats);$('ivContent').appendChild(wrap)
}
 const freeBack=document.createElement('button'),freeSave=document.createElement('button');
 freeBack.id='ivFreeBack';freeBack.textContent='閉じる';freeBack.hidden=true;
 freeSave.id='ivFreeSave';freeSave.textContent='保存';freeSave.hidden=true;
 $('ivLaunch').before(freeBack,freeSave);
 /* 2026-12-22 #568: when RN-09 cannot be loaded, the sortie is not committed. The old transport is used only when the player picks it here. */
 const transportLaunch=document.createElement('button');transportLaunch.id='ivTransportLaunch';transportLaunch.textContent='輸送機で出撃';transportLaunch.hidden=true;$('ivLaunch').before(transportLaunch);let chooseTransport=false;
 transportLaunch.onclick=()=>{chooseTransport=true;transportLaunch.hidden=true;$('ivLaunch').click()};
 freeBack.onclick=()=>closeFreeHangar();
 freeSave.onclick=()=>{FreeHangar.save();closeFreeHangar();showToast('格納庫の装備を保存しました')};
 function openFreeHangar(){
  if(!player||campaignRun||isOpen())return false;
  const elapsed=titleElapsed;
  window.DemoStages?.cancel();titleElapsed=elapsed;
  clearTimeout(demoStartTimer);demoStartTimer=null;
  const from=document.body.dataset.screen;
  clearCombatInput();toggleMenu(false);
  freeHangarScreen=from==='pause'?(document.body.dataset.screen||'battle'):(from||'battle');
  paused=true;tab='hangar';hangarView='top';hangarUnit='player';equipSlot=null;
  document.body.classList.add('intermission-open');document.body.dataset.screen='intermission';
  room.classList.add('open');render();notify('');return true
 }
 function closeFreeHangar(){
  if(freeHangarScreen===null)return;
  const screen=freeHangarScreen;close();titleElapsed=0;paused=false;
  document.body.dataset.screen=screen;
  if(titleActive)$('titleCountdown').textContent=window.DemoStages?.ready()?DemoStages.countdown():DEMO_TITLE_DELAY+'秒後に地上デモ開始'
 }
 function isOpen(){return room.classList.contains('open')}
 let launchEpoch=0,activeLaunch=0; /* activeLaunch: the ticket of the sortie whose data is still being prepared (Beck 12/22 09:42) */
 function dropStaleLaunch(){if(!activeLaunch)return;launchEpoch++;activeLaunch=0;const b=$('ivLaunch');if(b)b.disabled=false} /* the player picked another mission while one was preparing: the old request no longer speaks or locks the button */

 function abandon(){launchEpoch++;field.hidden=true;const active=store.read().activeRun;if(active)store.finishRun({runId:active.id,cleared:false,score:0});campaignRun=null;campaignLoadout=null}
 function open(next='briefing',settled=false){transportLaunch.hidden=true;if(!player)return;window.DemoStages?.cancel();window.Deployment?.reset();clearTimeout(demoStartTimer);demoStartTimer=null;clearCombatInput();if(!settled)abandon();toggleMenu(false);paused=true;if(engineAudio)engineAudio.gain.gain.setTargetAtTime(0,audio.currentTime,.04);tab=next;if(next!=='prologue')openingMode=false;line=0;document.body.classList.add('intermission-open');document.body.dataset.screen='intermission';room.classList.add('open');render();notify('')}
 function close(){transportLaunch.hidden=true;freeHangarScreen=null;commanderActor?.dispose();commanderActor=null;launchEpoch++;if(['comms','report'].includes(previousAudioTab))GameAudio.play('radioClose');previousAudioTab=null;field.hidden=true;stopTyping();releaseRoomPreviews();$('ivContent').replaceChildren();room.classList.remove('open');delete room.dataset.flow;document.body.classList.remove('intermission-open','prologue-playing')}
 // Sortie doors (2026-12-09 user: make the briefing -> sortie hand-off look good): two shutters cover the screen at the instant the room closes and slide apart onto the sortie scene.
 // Transform and opacity only, removed when done; skipped when the player asks for reduced motion.
 function sortieDoors(){try{if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;document.getElementById('ivSortieDoors')?.remove();const d=document.createElement('div');d.id='ivSortieDoors';d.setAttribute('aria-hidden','true');d.innerHTML='<i class="iv-door iv-door-top"></i><i class="iv-door iv-door-bottom"></i><b class="iv-door-line"></b>';document.body.appendChild(d);d.querySelector('.iv-door-top').addEventListener('animationend',()=>d.remove());setTimeout(()=>d.remove(),3000)}catch(e){}}
 window.SortieDoors={play:sortieDoors};
 async function launch(){if(activeLaunch&&$('ivLaunch').disabled)return;if(['prologue','comms'].includes(tab)){tab='briefing';render();return}if(mission().id==='stage6'&&window.OrbitLaunch&&!OrbitLaunch.seen()){OrbitLaunch.play(()=>launch());return}const s=store.read(),frame=s.loadout.frame;if(['kestrel','bastion','grendel'].includes(frame)&&expansionRigStatus[frame]!=='ready'){notify('機体モデルを読み込めませんでした。別の機体を選択してください。');return}if(['kestrel','bastion','lynx'].includes(s.wingmanKit.frame)&&expansionRigStatus[s.wingmanKit.frame]!=='ready'){notify('僚機モデルを読み込めませんでした。別の機体を選択してください。');return}const transportPicked=chooseTransport;chooseTransport=false;if(frame==='transformer'&&window.PlayerTransformer){/* Beck 12/22 10:15: the ticket was taken only after this wait, so switching missions during it sorties the new mission unasked */const ticket=++launchEpoch,from=mission().id,fromTab=tab,fromOpen=room.classList.contains('open');activeLaunch=ticket;await Promise.race([PlayerTransformer.prefetch(),new Promise(r=>setTimeout(r,8000))]);if(ticket!==launchEpoch||mission().id!==from||tab!==fromTab||room.classList.contains('open')!==fromOpen){if(activeLaunch===ticket)activeLaunch=0;return}activeLaunch=0} /* the Grimoire's model is ready before the sortie scene starts (2026-12-03 user: the sortie showed the Raven) */
const launchTicket=++launchEpoch,missionId=mission().id,startTab=tab,startedOpen=room.classList.contains('open');const special=legionRigModule?.specialEnemyProfile(mission().stage);transportLaunch.hidden=true;const recovery=mission().stage<=5&&window.RecoveryVehicle&&!RecoveryVehicle.ready()&&!transportPicked;const desertScenery=window.StageLayout?.get(mission().stage)?.map==='desert-outpost'&&window.DesertScenery&&!DesertScenery.ready();const spaceRock=!!window.StageScenery?.needsDrift?.(window.StageLayout?.get(mission().stage))&&!StageScenery.driftReady();const fortressKit=window.StageLayout?.get(mission().stage)?.map==='orbital-fortress'&&!!window.AsteroidFortress?.prepare&&!AsteroidFortress.ready();const earthPhoto=window.StageLayout?.get(mission().stage)?.environment==='space'&&!!window.StageScenery?.prepareEarth&&!StageScenery.earthReady();const gimmickMap=window.StageLayout?.get(mission().stage)?.map,gimmickModel=!!window.StageGimmicks?.prepare&&!StageGimmicks.ready(gimmickMap);const fleetTurret=window.StageLayout?.get(mission().stage)?.map==='active-fleet'&&!!window.HeroModels?.turretReady&&!HeroModels.turretReady();const longShield=!!legionRigModule?.prepareLongShield&&!legionRigModule.longShieldReady();const grimoireAce=(frame==='transformer'||['saryshagan-silos','aktau-harbor','cave-hangar'].includes(window.StageLayout?.get(mission().stage)?.map))&&!!window.TransformerAce?.load&&TransformerAce.status?.()!=='ready';const aktauGround=window.StageLayout?.get(mission().stage)?.map==='aktau-harbor'&&!!window.StageBackdrop?.prepareAktauGround&&!StageBackdrop.aktauGroundReady(); /* 2026-12-30: operation 06 ground/quay photo texture; the sortie waits for it, never the old canvas ground */if(special||recovery||desertScenery||spaceRock||fortressKit||gimmickModel||earthPhoto||fleetTurret||grimoireAce||longShield||aktauGround){const b=$('ivLaunch');if(b.disabled)return;b.disabled=true;activeLaunch=launchTicket;releaseRoomPreviews();notify('作戦データを準備中…');try{/* 2026-12-22 旧表示撤去⑥⑦ + Beck 04:40: stage 1 never sorties on the old desert, even on the transport; a desert failure gives the button back at once, without waiting for RN-09 */
  const scenery=[desertScenery?DesertScenery.prepare():null,spaceRock?StageScenery.prepareDrift(THREE):null,fortressKit?AsteroidFortress.prepare():null,gimmickModel?StageGimmicks.prepare(gimmickMap):null,earthPhoto?StageScenery.prepareEarth(THREE):null,fleetTurret?HeroModels.loadFleetTurret():null,grimoireAce?TransformerAce.load().then(()=>TransformerAce.status()==='ready'):null,longShield?legionRigModule.prepareLongShield():null,aktauGround?StageBackdrop.prepareAktauGround(THREE):null],failedFirst=new Promise(res=>scenery.forEach((p,k)=>p?.then(ok=>{if(ok===false)res(k)})));
  const settled=await Promise.race([Promise.all([special?legionRigModule.loadSpecialEnemyRig(special.frame):null,recovery?RecoveryVehicle.prepare():null,...scenery]).then(r=>({r})),failedFirst.then(k=>({k}))]);
  const current=launchTicket===launchEpoch&&room.classList.contains('open')===startedOpen&&startedOpen&&mission().id===missionId&&tab===startTab;
  if(settled.k===0||(desertScenery&&settled.r?.[2]===false)){if(current)notify('砂漠の地形と背景を読み込めませんでした。「この装備で出撃」でもう一度読み込みます。');return}
  if(settled.k===1||(spaceRock&&settled.r?.[3]===false)){if(current)notify('宇宙の岩を読み込めませんでした。「この装備で出撃」でもう一度読み込みます。');return} /* 2026-12-22 旧表示撤去⑤ */
  if(settled.k===2||(fortressKit&&settled.r?.[4]===false)){if(current)notify('宇宙要塞の設備を読み込めませんでした。「この装備で出撃」でもう一度読み込みます。');return} /* 2026-12-22 旧表示撤去⑧ */
  if(settled.k===3||(gimmickModel&&settled.r?.[5]===false)){if(current)notify('作戦の仕掛けのモデルを読み込めませんでした。「この装備で出撃」でもう一度読み込みます。');return} /* 2026-12-22 旧表示撤去⑨ */
  if(settled.k===4||(earthPhoto&&settled.r?.[6]===false)){if(current)notify('地球の画像を読み込めませんでした。「この装備で出撃」でもう一度読み込みます。');return} /* 2026-12-22 旧表示撤去⑩ */
  if(settled.k===5||(fleetTurret&&settled.r?.[7]===false)){if(current)notify('戦艦の主砲塔を読み込めませんでした。「この装備で出撃」でもう一度読み込みます。');return} /* 2026-12-22 旧表示撤去⑪ */
  if(settled.k===6||(grimoireAce&&settled.r?.[8]===false)){if(current)notify('グリモアの機体データを読み込めませんでした。「この装備で出撃」でもう一度読み込みます。');return} /* 2026-12-22 旧表示撤去⑫ */
  if(settled.k===7||(longShield&&settled.r?.[9]===false)){if(current)notify('味方のシールドを読み込めませんでした。「この装備で出撃」でもう一度読み込みます。');return} /* 2026-12-22 旧表示撤去⑬ */
  if(settled.k===8||(aktauGround&&settled.r?.[10]===false)){if(current)notify('港の地面の画像を読み込めませんでした。「この装備で出撃」でもう一度読み込みます。');return} /* 2026-12-30 Megascans ground: failure is not cached, the next sortie press fetches again */
  const recoveryReady=settled.r?.[1];if(recovery&&recoveryReady===false){if(current){notify('回収車RN-09を読み込めませんでした。「この装備で出撃」でもう一度読み込むか、「輸送機で出撃」を選べます。');transportLaunch.hidden=false}return}}catch(error){/* Beck 12/22 09:30 同型①: a request from a mission the player already left threw, and its notice landed on the new mission. Same check as the false/ok paths. */if(launchTicket===launchEpoch&&room.classList.contains('open')===startedOpen&&startedOpen&&mission().id===missionId&&tab===startTab)notify('作戦データを読み込めませんでした。もう一度出撃してください。');return}finally{if(activeLaunch===launchTicket){activeLaunch=0;b.disabled=false}}if(launchTicket!==launchEpoch||room.classList.contains('open')!==startedOpen||mission().id!==missionId||tab!==startTab||JSON.stringify(store.read().loadout)!==JSON.stringify(s.loadout)||!!store.read().dualWield!==!!s.dualWield||!!store.read().dualGuns!==!!s.dualGuns||store.read().wingman!==s.wingman||JSON.stringify(store.read().wingmanKit)!==JSON.stringify(s.wingmanKit)||JSON.stringify(store.read().squadKits||{})!==JSON.stringify(s.squadKits||{}))return;}const run=store.startRun();if(!run.id){resultMessage(run);return}campaignRun=run;campaignLoadout={...s.loadout,dualWield:s.dualWield,dualGuns:!!s.dualGuns,wingman:s.wingman||'skirmish',wingmanKit:{...s.wingmanKit},squadKits:JSON.parse(JSON.stringify(s.squadKits||{}))};campaignStage=mission().stage;selectedFrame=frame;sortieDoors();toggleMenu(false);close();reset();auto=false;manualYaw=player.g.rotation.y;select(({mg:0,bazooka:1,beamrifle:2,cannon:3,missile_launcher:6,missile_pod:7,shotgun:8})[s.loadout.primary]??0);updateMode();enableSound();GameAudio.play('sortie');enterAndroidFullscreen();window.Deployment?.begin(mapLayout.environment==='space'?'carrier':'transport',campaignStage,{prelude:true,transport:transportPicked})}
 let outcome=null;
 function settleVictory(){if(outcome)return outcome;if(!campaignRun)return {ok:true,reward:0,demo:true};const run=campaignRun;const cleared=health>0&&(missionOutcome==='success'||(!missionObjective&&kills>=missionTotal));const score=Math.max(0,Math.floor(kills*20+health/12-Math.min(time,1200)/3));outcome=store.finishRun({runId:run.id,cleared,score,recoveredFrames:targets.filter(u=>u.dead&&u.captureFrame).map(u=>u.captureFrame)});campaignRun=null;campaignLoadout=null;return outcome}
 let lossRun=null,lossAt=0,lossHeld=false; /* show the UNIT LOST / MISSION FAILED banner before the hangar covers it (2026-12-27). Its buttons stay hidden meanwhile: retrying there would drop the run unsettled. */
 const holdLoss=on=>{if(lossHeld===on)return;lossHeld=on;for(const b of document.querySelectorAll('#banner button'))b.style.visibility=on?'hidden':''};
 function observe(){if(window.MissionClear?.active()||window.Deployment?.active())return;updateFieldComms();if(!campaignRun||!over){holdLoss(false);return}if(health<=0||missionOutcome==='failure'){if(lossRun!==campaignRun.id){lossRun=campaignRun.id;lossAt=performance.now()}if(performance.now()-lossAt<2200){holdLoss(true);return}}holdLoss(false);const cleared=health>0&&(missionOutcome==='success'||(!missionObjective&&kills>=missionTotal));const result=settleVictory();const after=()=>{openAfterResult();if(result.ok)notify(cleared?'作戦完了。報酬を受領しました。':'機体を回収。未達成のため報酬はありません。')};
  // Ending staff roll (#85): the first clear of the final mission rolls the credits before the result screen.
  if(cleared&&result.result?.missionId==='stage8'&&result.result?.firstClear&&window.StaffRoll){window.StaffRoll.play(after);return}
  // 2026-11-28 user: the climb from the ground to space gets its own story movie, after the last ground mission (stage 13) is first cleared.
  if(cleared&&result.result?.missionId==='stage13'&&result.result?.firstClear&&window.OrbitLaunch){window.OrbitLaunch.play(after);return}after()}
 // 出撃 telop first (2026-12-16 user), then the existing sortie flow. Internal
 // launch() calls (first sortie, retry, OrbitLaunch hand-off) stay telop-free.
 function launchWithTelop(){if(['prologue','comms'].includes(tab)||!window.BriefingVideo?.launchTelop)return launch();BriefingVideo.launchTelop(mission(),()=>launch())}
 room.querySelectorAll('[data-room-tab]').forEach(b=>b.onclick=()=>{transportLaunch.hidden=true;tab=b.dataset.roomTab;if(tab==='hangar'){hangarView='top';equipSlot=null}render();notify('')});$('ivLaunch').onclick=()=>{
  if(freeHangarScreen===null)return launchWithTelop();
  if(!FreeHangar.launch())notify('機体モデルを読み込めませんでした。別の機体を選択してください。')
 };$('ivTitle').onclick=()=>{launchEpoch++;room.querySelector('.iv-nav-menu').open=false;window.returnToTitleMenu?.()};$('ivClose').onclick=()=>{launchEpoch++;tab='briefing';render();notify('');room.querySelector('.iv-nav-menu').open=false};
 // 2026-11-15 stage-2 audit: a player who has cleared nothing goes from the first briefing call straight into stage 1 (the mission list comes after the first clear).
 function firstSortie(report){if(room.dataset.flow!=='sortie'||report||store.read().cleared.length)return false;launch();return true}
 // Clear -> next mission briefing direct (2026-12-17 user: 「クリア後は次作戦の
 // ブリーフィングへ直行、終わったらメニューで選択」). The mission-select screen
 // stays as the re-select entry (title room / skip destination / return report /
 // comms NEW badge); it is no longer a mandatory stop after a clear. Final
 // mission, a failed run, or a still-locked next mission land on the select
 // screen as before. Skipping the movie also lands there (next mission already
 // selected, result + return-report button visible); a movie that cannot load
 // falls back to the text comms, same as the comms button.
 function openAfterResult(){
  const s=store.read(),r=s.lastResult;
  const clearedMission=r?.cleared?Campaign.missions.find(m=>m.id===r.missionId):null;
  const next=clearedMission?Campaign.missions.find(m=>m.order===clearedMission.order+1):null;
  if(next&&store.selectMission(next.id).ok){
   missionPage=Math.floor((next.order-1)/missionPageSize());
   if(window.BriefingVideo?.srcFor(next.order)){open('briefing',true);playMissionVideo(next)}
   else open('comms',true);
   return true;
  }
  open('briefing',true);return false;
 }
 // Briefing movie (2026-12-16 user): on the way to a sortie the mission's movie plays in place of the
 // text comms, and the 司令部と通信 button plays it too (one movie, no separate button). Skip or the end
 // screen land on the mission briefing as the comms did; only if the movie cannot load do the text comms open.
 function playMissionVideo(m){stopTyping();BriefingVideo.play(m,{onSkip:()=>{tab='briefing';render();notify('')},onError:()=>{tab='comms';render();notify('作戦映像を読み込めませんでした。文字通信で確認してください')},onNavigate:action=>{if(action==='hangar'||action==='shop'){tab=action;hangarView='top';equipSlot=null;render();notify('')}else if(action==='comms'){tab='comms';render();notify('')}else if(action==='launch'){tab='briefing';render();launchWithTelop()}else if(action==='title')$('ivTitle').click();else{tab='briefing';render();notify('')}}})}
 function start(){enableSound();enterAndroidFullscreen();room.dataset.flow='sortie';const m=mission();if(window.BriefingVideo?.srcFor(m.order)){open('briefing');playMissionVideo(m)}else open('comms')}
 function playOpening(){
  // Warm the first shot during the start-gate wait, so the opening commits straight to the
  // asteroid shot instead of sitting on a placeholder while it loads (2026-11-11 user).
  if(!playOpening.warmed){playOpening.warmed=true;const pv=document.createElement('video');pv.preload='auto';pv.muted=true;pv.src='./assets/video/opening/shot-09.mp4'}
  if(!player||$('openingStart'))return;
  /* 2026-12-24 user (1 tap to start): the first tap asks for full screen and landscape, but the phone turns a moment after
     that tap, so begin() used to stop and wait for a second tap. Now, when the first tap could not finish, we watch for the
     phone to become landscape + full screen and start then, once. "began" keeps a tap and the automatic start from both
     opening the prologue. If nothing changes within 8 seconds we stop watching and the gate stays tappable as before. */
  /* Beck (2026-12-24 08:57): once the 8-second watch ran out, a phone that turned later still read "turn the phone" and
     "starts by itself", so the player could not tell that one more tap was needed. After the watch ends the gate keeps
     following the phone's state, only to change its words (it never starts by itself then): ready → "tap to start",
     not ready → what is missing, with "then tap to start". "busy" ignores taps while the first tap still waits for
     the full-screen request, so full screen is not asked twice. */
  let began=false,busy=false,watching=null,after=null;
  const offAll=(fn,mq)=>{mq.removeEventListener?.('change',fn);window.removeEventListener('orientationchange',fn);window.removeEventListener('resize',fn);document.removeEventListener('fullscreenchange',fn)};
  const onAll=(fn,mq)=>{mq.addEventListener?.('change',fn);window.addEventListener('orientationchange',fn);window.addEventListener('resize',fn);document.addEventListener('fullscreenchange',fn)};
  const stopAfter=()=>{if(!after)return;offAll(after.fn,after.mq);after=null};
  const gateWords=()=>{const gate=$('openingStart');if(!gate){stopAfter();return}const label=gate.querySelector('span'),hint=gate.querySelector('small');
   if(window.mobilePlayReady?.()){if(label)label.textContent='タッチして開始';if(hint)hint.textContent='タップするとゲームが始まります'}
   else{if(label)label.textContent=document.fullscreenElement?'端末を横向きにしてください':'全画面表示を許可してください';if(hint)hint.textContent='横向き・全画面にしてから、もう一度タップしてください'}};
  const followAfter=()=>{if(after||began)return;const mq=matchMedia('(orientation:landscape)');after={fn:gateWords,mq};onAll(gateWords,mq);gateWords()};
  const stopWatch=(expired)=>{if(!watching)return;const w=watching;watching=null;clearTimeout(w.timer);offAll(w.check,w.mq);if(expired===true)followAfter()};
  const watchReady=()=>{if(watching||began)return;stopAfter();const check=()=>{if(!$('openingStart')){stopWatch();return}if(window.mobilePlayReady?.()){stopWatch();begin()}};const mq=matchMedia('(orientation:landscape)');watching={check,mq,timer:setTimeout(()=>stopWatch(true),8000)};onAll(check,mq);check()};
  const begin=async event=>{if(event&&!event.isTrusted)return;if(event){event.preventDefault();event.stopPropagation();if(began||busy)return;enableSound();GameAudio.unlock(event);window.GameMusic?.unlock(event);busy=true;try{await window.enterAndroidFullscreen?.()}finally{busy=false}if(began)return;if(matchMedia('(pointer:coarse)').matches&&!window.mobilePlayReady?.()){const label=$('openingStart')?.querySelector('span'),hint=$('openingStart')?.querySelector('small');if(label)label.textContent=document.fullscreenElement?'端末を横向きにしてください':'全画面表示を許可してください';if(hint)hint.textContent='横向き・全画面になると自動で開始できます';watchReady();return}}if(began)return;began=true;stopWatch();stopAfter();$('openingStart')?.remove();document.body.classList.remove('opening-wait');enableSound();// 2026-11-16 user: the opening must play on every launch (skippable), not only the first.
openingMode=true;open('prologue');if(!event)window.GameMusic?.update()};
  if(window.GameMusic?.state().unlocked&&(!matchMedia('(pointer:coarse)').matches||window.mobilePlayReady?.())){begin();return}
  const gate=document.createElement('section');gate.id='openingStart';gate.setAttribute('aria-label','ゲームを開始');
  gate.innerHTML='<button type="button"><span>タッチして開始</span><small>TOUCH TO BEGIN</small></button>';
  document.body.classList.add('opening-wait');document.body.appendChild(gate);
  const button=gate.querySelector('button');button.onclick=begin;button.onkeydown=event=>{if(['Enter','Space'].includes(event.code)&&!event.repeat)begin(event)};button.focus({preventScroll:true});
 }
 window.Intermission={close,openFreeHangar,closeFreeHangar,isFreeHangar:()=>freeHangarScreen!==null,playOpening,settleVictory,resetOutcome:()=>{outcome=null},start,open,openAfterResult,isOpen,observe,abandon,retry:()=>{abandon();launch()},read:()=>store.read()};
 document.addEventListener('visibilitychange',()=>{if(tab==='prologue'&&isOpen()){if(document.hidden)prologuePlayback?.pause();else prologuePlayback?.resume()}});
 document.addEventListener('keydown',e=>{if(isOpen()){if(tab==='prologue'){GameAudio.unlock(e);if(e.code==='Escape')$('ivPrologueSkip')?.click();if(e.code==='Space')e.preventDefault();e.stopImmediatePropagation();return}if(e.code==='Escape'){e.stopImmediatePropagation();if(freeHangarScreen!==null)closeFreeHangar();else $('ivClose').click()}else if(['Space','Tab','KeyC'].includes(e.code))e.stopImmediatePropagation()}},true);
})();
