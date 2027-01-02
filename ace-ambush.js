/* Three prewarmed regular-army actors and fixed-size effects. No combat damage,
   score, enemy waves, particles or disposable GLB clones are spawned here. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AceAmbush=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const sequences={
  // `scale` stretches the whole ambush in time (slow, heavy kills; 2026-10-31 user: the part where the friendly machines are destroyed was too short). hits, camera and effects are authored in the unscaled time; the lines and the duration are returned scaled.
  // Stage 3 is a real fight, not an execution (2026-10-31 user: the grey friendlies' battle scene was far too short): the three open fire for several seconds while the ace weaves through the tracers, closing in; each then falls to a cut of its own.
  ace3:{scale:1,exchange:true,go:.9,duration:16,hits:[7.6,11,14.2],order:[1,2,0],lines:[[0,'正規軍 / グレイ1','十二時方向、何か来る！'],[1.5,'正規軍 / グレイ2','識別照合……データにない機体だ！'],[3,'正規軍 / グレイ1','全機、正面へ撃て！'],[4.4,'正規軍 / グレイ3','当たらない……！　なんだ、この動きは！'],[5.7,'正規軍 / グレイ2','速い！　照準が追いつかん！'],[6.6,'正規軍 / グレイ1','散開しろ、距離を取れ――！'],[7.5,'正規軍 / グレイ2','装甲が……持たん！　うわああっ！'],[8.6,'正規軍 / グレイ1','二番機！？　くそ、隊形を崩すな！'],[10,'正規軍 / グレイ3','右だ、回り込まれた！　来るな――！'],[12,'正規軍 / グレイ1','三番機、応答しろ！　誰か、援護を――！'],[15,'ROOST NINE','正規軍の反応、三機とも消失……！']]},
  // Stage 7 gets the same fight in orbit (2026-10-31 user: same quality as stage 3): the guards scatter on their thrusters in three dimensions, glide and boost round the ace while firing, then fall one by one.
  ace7:{scale:1,exchange:true,go:.9,duration:16,hits:[7.6,11,14.2],order:[2,0,1],lines:[[0,'正規軍 / ガード1','上方に熱源。接近してくるぞ！'],[1.4,'正規軍 / ガード2','所属信号なし。こんな大型機、資料にない！'],[2.8,'正規軍 / ガード1','散開！　射線を重ねろ！'],[4.2,'正規軍 / ガード3','弾幕を抜けてくる……なんて推力だ！'],[5.5,'正規軍 / ガード2','速い！　もう懐に入られた！'],[6.5,'正規軍 / ガード1','上下に散れ、的を絞らせるな――！'],[7.4,'正規軍 / ガード3','回避が……間に合わない！　うわああっ！'],[8.5,'正規軍 / ガード2','三番機！？　一番機、背中を合わせろ！'],[9.9,'正規軍 / ガード1','下だ！　下から来る――！'],[11.2,'正規軍 / ガード2','一番機……！　くそっ、どこだ！'],[12.4,'正規軍 / ガード2','反応が消えた……！'],[13.6,'正規軍 / ガード2','後ろ――！？'],[15,'ROOST NINE','正規軍の隊列が……一瞬で崩されました。']],
   // The last guard's death is seen from his own cockpit (2026-10-31 user: from the cockpit, firing, the ace vanishes, the wingman goes up, and a beam saber comes through from behind).
   pov:{victim:1,from:10.2,vanish:12.2,look:12.9,pierce:14.2}}
 };
 const clamp=n=>Math.max(0,Math.min(1,n)),ease=n=>{n=clamp(n);return n*n*(3-2*n)};
 function sequence(id){const s=sequences[id];if(!s)return null;const k=s.scale||1;return {...s,scale:k,duration:s.duration*k,hits:[...s.hits],order:[...s.order],lines:s.lines.map(l=>[l[0]*k,...l.slice(1)])}}
 let pool=null,active=null;
 function prepare(){if(pool)return pool;if(typeof legionRigModule==='undefined'||!legionRigModule)return null;const actors=legionRigModule.regularArmyActors?.()||[];if(actors.length!==3)return null;
  const T=THREE,root=new T.Group();root.name='ace-ambush-effects';const material=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
  const beams=new T.InstancedMesh(new T.CylinderGeometry(.13,.13,1,5),material,56),blasts=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),material,3),sparks=new T.InstancedMesh(new T.BoxGeometry(.22,.22,1),material,76),flashes=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),material,6);
  for(const mesh of [beams,blasts,sparks,flashes]){mesh.frustumCulled=false;for(let i=0;i<mesh.count;i++)mesh.setColorAt(i,new T.Color(mesh===beams?(i>=8?(((i-8)%16)<8?0xff7a22:0xffffff):0xffd88e):mesh===flashes?0xfff0b8:0xff9b40));root.add(mesh)}
  beams.setColorAt(4,new T.Color(0x6fe6ff));beams.setColorAt(7,new T.Color(0xffffff));
  const uncoloredWarm=new T.InstancedMesh(sparks.geometry,material,1);uncoloredWarm.name='ambush-uncolored-shader-preparation';uncoloredWarm.frustumCulled=false;
  const blast=root.userData.blast=globalThis.CinematicBlast?.create(T,{slots:3,coarse:typeof coarseDeviceGlobal!=='undefined'&&!!coarseDeviceGlobal,map:globalThis.Blasts?.tex||null});if(blast)root.add(blast.root);
  // Backpack thruster flames for the boost dashes (two per machine) and dust kicked up where they launch and land.
  const jetGeometry=globalThis.VernierFlame.geometry(T,.48);const jets=new T.InstancedMesh(jetGeometry,globalThis.VernierFlame.material(T,0xffffff,.85),10);
  const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({color:0x7a6c5a,transparent:true,opacity:.34,depthWrite:false}),24);
  for(const mesh of [jets,dust]){mesh.frustumCulled=false;for(let i=0;i<mesh.count;i++)mesh.setColorAt(i,new T.Color(mesh===jets?(i>=6?0xffb36b:0xa8dcff):0xffffff));root.add(mesh)}
  pool={actors,root,beams,blasts,sparks,flashes,blast,jets,dust,meshes:[beams,blasts,sparks,flashes,jets,dust],uncoloredWarm,dummy:new T.Object3D(),axis:new T.Vector3(0,1,0)};return pool;
 }
 function warmRoots(){const p=prepare();if(!p)return [];for(const u of p.actors)legionRigModule.updateLegionRig(u,0,true,campaignStage>=6,0,{space:campaignStage>=6,weapon:0,quickBoost:1});return [...p.actors.map(u=>u.g),p.root,p.uncoloredWarm]}
 function begin(id,boss){const sc=sequence(id),p=prepare();if(!sc||!p)return false;end();const space=id==='ace7',origin=boss.g.position.clone(),yaw=boss.g.rotation.y,d=player.g.position.clone().sub(origin).setY(0);if(d.lengthSq()<.01)d.set(0,0,1);else if(d.length()<90)d.negate();d.normalize();const side=new THREE.Vector3(d.z,0,-d.x);
  const occupied=pos=>worldColliders.some(c=>pos.x>c.minX-12&&pos.x<c.maxX+12&&pos.z>c.minZ-12&&pos.z<c.maxZ+12&&pos.y+14>(c.minY??0)&&pos.y<(c.maxY??c.height));
  const positions=[];for(let i=0;i<3;i++){let pos;for(const lateral of [0,40,-40,70,-70]){pos=origin.clone().addScaledVector(d,74+i*8).addScaledVector(side,(i-1)*34+lateral);if(space)pos.y+=[-5,4,0][i];if(!occupied(pos)&&!positions.some(q=>q.distanceTo(pos)<26))break}positions.push(pos)}
  // Lanes the grey machines run along while firing; shortened where a building would be in the way.
  const lane=[0,1,2].map(i=>{for(const k of [1,.65,.35,0]){const clear=[-1,0,1].every(w=>{const q=positions[i].clone().addScaledVector(side,(i-1)*13*k+w*7*k).addScaledVector(d,8*k);return !occupied(q)});if(clear)return k}return 0});
  // Each grey machine's own fight, authored as beats in the manner of the reference footage (GMs in Gundam Senki / Blue Destiny): planted bursts of fire, boost dashes
  // sideways on the backpack thrusters (feet off the ground, so no sliding feet), and runs on foot, all while keeping the rifle on the ace. Moves that would end in a
  // building, or too close to a neighbour, are flipped or shortened. (2026-10-31 user: they stood still and fired like statues.)
  // Where the ace will be (roughly) when each move ends: straight from one victim to the next, so no grey machine ever moves toward it.
  const bossEst=tt=>{const way=[[sc.go??2.45,origin],...sc.order.map((o,k)=>[sc.hits[k],positions[o]])];if(tt<=way[0][0])return way[0][1];for(let k=1;k<way.length;k++)if(tt<=way[k][0])return way[k-1][1].clone().lerp(way[k][1],(tt-way[k-1][0])/(way[k][0]-way[k-1][0]));return way[way.length-1][1]};
  const plan=[0,1,2].map(i=>{const hitAt=sc.hits[sc.order.indexOf(i)],segs=[];let p=positions[i].clone(),t=sc.exchange?sc.go-.9+i*.35:1e9,k=0,lateral=0,sign=i===1?1:i-1;
   segs.push({t0:-1,t1:t,type:'hold',from:p.clone(),to:p.clone()});
   const beats=((b)=>b.concat(b,b))([['fire','dash','fire','run','fire','dash','fire','run'],['dash','fire','run','fire','dash','fire','run','fire'],['run','fire','dash','fire','run','fire','dash','fire']][i]),range=[[-70,16],[-26,26],[-16,70]][i];
   // In orbit there is no running: a slower thruster glide takes its place, and every move also climbs or dives.
   if(space)for(let b=0;b<beats.length;b++)if(beats[b]==='run')beats[b]='glide';let vertical=[1,-1,1][i];
   for(const type of beats){if(t>=hitAt)break;const dur=type==='fire'?(i+k)%2?1.15:.95:type==='dash'?.8:1.05;let to=p.clone(),moveType=type;
    if(type!=='fire'){const dist=type==='dash'?22:24;let done=false;for(const sg of [sign,-sign])for(const f of [1,.55]){if(done)continue;const nl=lateral+sg*dist*f;if(nl<range[0]||nl>range[1])continue;const q=p.clone().addScaledVector(side,sg*dist*f).addScaledVector(d,dist*f*(type==='dash'?.55:.65));if(q.distanceTo(bossEst(t+dur))<p.distanceTo(bossEst(t))-.5)continue;// 2026-12-06 user: the grey machines charged the ace on their own; every dash and run now keeps or widens the distance from it, never closes it
    if(space){q.y+=vertical*dist*f*.45;if(Math.abs(q.y-positions[i].y)>16)q.y=p.y-vertical*dist*f*.3}if(occupied(q))continue;to=q;lateral=nl;sign=-sg;done=true}if(!done)moveType='fire';else if(space)vertical=-vertical}
    segs.push({t0:t,t1:t+dur,type:moveType,from:p.clone(),to:to.clone()});p=to;t+=dur;k++}
   segs.push({t0:t,t1:1e9,type:'fire',from:p.clone(),to:p.clone()});return segs});
  active={id,sc,boss,space,origin,yaw,boost:boss.heavyBoost,d,side,positions,plan,live:positions.map(q=>q.clone()),lane,heading:[null,null,null],kick:[null,null,null],aim:[null,null,null],bank:[0,0,0],nudge:new THREE.Vector3(),trail:[null,null,null],stride:[0,0,0],lastT:0,prevBoss:null,t:0,hit:new Set(),fired:-1};
  p.actors.forEach((u,i)=>{u.dead=false;u.g.visible=true;u.g.position.copy(positions[i]);u.g.rotation.set(0,Math.atan2(d.x,d.z),0);scene.add(u.g)});scene.add(p.root);tick(0);return true;
 }
 function matrix(mesh,i,pos,scale,dir,flat=0,spin=0,roll=0){const p=pool,o=p.dummy;o.position.copy(pos);o.quaternion.identity();if(dir)o.quaternion.setFromUnitVectors(p.axis,dir);else if(flat||spin||roll)o.rotation.set(flat+spin,roll,0);o.scale.set(...scale);o.updateMatrix();mesh.setMatrixAt(i,o.matrix)}
 function streak(i,a,b,width=.13){const delta=b.clone().sub(a),length=delta.length();matrix(pool.beams,i,a.clone().addScaledVector(delta,.5),[width/.13,length,width/.13],delta.normalize())}
 function end(cancel=true){if(!active)return;const a=active;active=null;hud(null,0);if(cancel){a.boss.g.position.copy(a.origin);a.boss.g.rotation.y=a.yaw}else{if(!a.space)a.boss.g.position.copy(a.live[a.sc.order[2]]).addScaledVector(a.d,-3.8).addScaledVector(a.side,3);a.boss.g.rotation.y=Math.atan2(a.boss.g.position.x-player.g.position.x,a.boss.g.position.z-player.g.position.z)}a.boss.heavyBoost=a.boost;legionRigModule.updateLegionRig(a.boss,0,a.space,a.space,0,{space:a.space,weapon:a.space?3:5});for(const u of pool.actors){u.g.removeFromParent();u.g.visible=false;u.dead=false}pool.blast?.hideAll();pool.root.removeFromParent()}
 const angleLerp=(from,to,k)=>{const diff=((to-from+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return from+diff*k};
 // Where regular-army machine i is, and what it is doing, at time t (see the beats authored in begin()).
const smoother=n=>{n=clamp(n);return n*n*n*(n*(n*6-15)+10)};
function armyBeat(a,i,t){const pov=a.sc.pov;if(pov&&i===pov.victim&&t>pov.from)t=pov.from;const segs=a.plan[i];let seg=segs[segs.length-1];for(const s of segs)if(t>=s.t0&&t<s.t1){seg=s;break}const u=clamp((t-seg.t0)/(seg.t1-seg.t0));
 const k=seg.type==='dash'?smoother(u):seg.type==='run'||seg.type==='glide'?clamp(u<.2?u*u/.4:u>.8?1-(1-u)*(1-u)/.4:(u-.1)/.8):0,pos=seg.from.clone().lerp(seg.to,k);if(seg.type==='dash'&&!a.space)pos.y+=Math.sin(u*Math.PI)*1.4;return {pos,seg,u}}
function armyAt(a,i,t){const pov=a.sc.pov;if(pov&&i===pov.victim&&t>pov.from)t=pov.from;return armyBeat(a,i,t).pos}
// The cockpit guard's eye: just in front of his head, looking down his line of aim.
function povEye(a){const pov=a.sc.pov,u=pool.actors[pov.victim],r=u.g.userData.skinnedLegion;u.g.updateMatrixWorld(true);const head=r.skin.skeleton.getBoneByName('Head').getWorldPosition(new THREE.Vector3()),aim=(a.aim[pov.victim]||head.clone().add(new THREE.Vector3(0,0,-10))).clone(),fwd=aim.sub(head).normalize();
 const eye=head.clone().addScaledVector(fwd,3.4).add(new THREE.Vector3(0,.7,0)),right=new THREE.Vector3().crossVectors(fwd,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,fwd).normalize();return {eye,fwd,right,up}}
// Cockpit display for the cockpit shot: frame, reticle, a status line; static and SIGNAL LOST when the blade goes through.
let hudEl=null;function hud(state,t){if(typeof document==='undefined')return;if(!hudEl){hudEl=document.createElement('div');hudEl.id='ambushCockpit';hudEl.setAttribute('aria-hidden','true');
  hudEl.innerHTML='<style>#ambushCockpit{position:fixed;inset:0;z-index:124;pointer-events:none;font:600 12px/1.2 ui-monospace,monospace;color:#9ff5c8;letter-spacing:.12em}#ambushCockpit[hidden]{display:none}#ambushCockpit .ac-frame{position:absolute;inset:4%;border:2px solid rgba(160,245,200,.35);border-radius:22px;box-shadow:inset 0 0 120px 40px rgba(0,0,0,.65)}#ambushCockpit .ac-ret{position:absolute;left:50%;top:50%;width:84px;height:84px;margin:-42px 0 0 -42px;border:2px solid rgba(160,245,200,.8);border-radius:50%}#ambushCockpit .ac-ret:before,#ambushCockpit .ac-ret:after{content:"";position:absolute;background:rgba(160,245,200,.8)}#ambushCockpit .ac-ret:before{left:50%;top:-14px;bottom:-14px;width:2px;margin-left:-1px}#ambushCockpit .ac-ret:after{top:50%;left:-14px;right:-14px;height:2px;margin-top:-1px}#ambushCockpit .ac-msg{position:absolute;left:50%;top:calc(50% + 62px);transform:translateX(-50%);padding:2px 10px;white-space:nowrap}#ambushCockpit .ac-id{position:absolute;left:7%;top:7%}#ambushCockpit .ac-ammo{position:absolute;right:7%;bottom:22%}#ambushCockpit.ac-warn .ac-msg{color:#ff5a4a;border:1px solid #ff5a4a;background:rgba(80,0,0,.35)}#ambushCockpit.ac-warn .ac-frame{border-color:rgba(255,90,74,.6)}#ambushCockpit .ac-static{position:absolute;inset:0;display:none;background:repeating-linear-gradient(0deg,rgba(255,255,255,.18) 0 2px,rgba(0,0,0,.55) 2px 4px),#111;color:#fff}#ambushCockpit.ac-lost .ac-static{display:flex;align-items:center;justify-content:center;font-size:22px;color:#ff6b5c}#ambushCockpit .ac-flash{position:absolute;inset:0;background:#eafcff;opacity:0}#ambushCockpit.ac-lost .ac-frame,#ambushCockpit.ac-lost .ac-ret,#ambushCockpit.ac-lost .ac-msg{display:none}</style><div class="ac-frame"></div><div class="ac-ret"></div><div class="ac-msg"></div><div class="ac-id">GUARD-2 / RGM</div><div class="ac-ammo"></div><div class="ac-static">SIGNAL LOST</div><div class="ac-flash"></div>';document.body.appendChild(hudEl)}
 hudEl.hidden=!state;if(!state)return;hudEl.classList.toggle('ac-warn',state==='warn');hudEl.classList.toggle('ac-lost',state==='lost');const blink=Math.floor(t*6)%2===0;
 hudEl.querySelector('.ac-msg').textContent=state==='lock'?'TARGET LOCK':state==='lost-target'?(blink?'TARGET LOST':''):state==='warn'?(blink?'⚠ REAR WARNING':'⚠'):'';hudEl.querySelector('.ac-ammo').textContent='AMMO '+String(Math.max(0,140-Math.floor(Math.max(0,t-8)*9))).padStart(3,'0');
 hudEl.querySelector('.ac-flash').style.opacity=state==='warn'||state==='lock'||state==='lost-target'?String(Math.max(0,Math.min(1,(t-hudEl.dataset.pierce)/.03+1))*Math.max(0,1-(t-hudEl.dataset.pierce)/.14)*.85):'0';
 hudEl.querySelector('.ac-static').style.backgroundPosition='0 '+Math.floor(t*240)%8+'px'}
// Hit-stop: the ace's cut pose is held for a moment on contact, then released (the slash lags a little behind the clock afterwards).
 const stopped=(t,h)=>t<h-.02?t:t<h+.1?h-.02+(t-h+.02)*.1:t-.108;

 // One machine's destruction, drawn by the shared cinematic blast (fireballs, shockwave, smoke, debris, sparks).
 function explode(a,i,center,age,space){pool.blastUsed=true;pool.blast?.draw(i,age,center,{scale:1.5,space,ground:a.positions[i].y,seed:i*3+1})}
 function tick(outer){if(!active)return;const a=active,p=pool,sc0=a.sc,t=outer/(sc0.scale||1),dt=Math.max(0,Math.min(.2,t-a.lastT));a.t=t;a.lastT=t;const {boss,sc,d,side,space}=a,zero=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  for(const mesh of p.meshes)for(let i=0;i<mesh.count;i++)matrix(mesh,i,zero,[0,0,0]);p.blast?.hideAll();p.blastUsed=false;
  for(let i=0;i<3;i++)a.live[i]=armyAt(a,i,Math.min(t,sc.hits[sc.order.indexOf(i)]));
  const go=sc.go??2.45,strike=sc.hits.findIndex(h=>t<h+.23),current=strike<0?2:strike,index=sc.order[current],targetPos=a.live[index],start=current===0?a.origin:a.live[sc.order[current-1]],from=current===0?go:sc.hits[current-1]+.18,to=sc.hits[current]-.05,progress=ease(Math.pow(clamp((t-from)/(to-from)),sc.exchange?.6:1));// the ace closes through the exchange of fire; 2026-11-08 user ("karate kata"): with a 1.9 curve it stood still ~3 s at the start and ~1.5 s after each kill
  // For the cockpit kill the ace swings wide (diving out of the guard's sights) and comes up behind him.
  const povKill=!!sc.pov&&index===sc.pov.victim,victimYaw=povKill?(a.heading[index]??0):0,behind=new THREE.Vector3(Math.sin(victimYaw),0,Math.cos(victimYaw));
  a.targetPos=targetPos;const approach=povKill?targetPos.clone().addScaledVector(behind,space?13.5:9):targetPos.clone().addScaledVector(d,-3.8).addScaledVector(side,current===1?-3:3),position=start.clone().lerp(approach,progress);
  if(t>from&&t<to)position.y+=Math.sin(progress*Math.PI)*(povKill?(space?-26:2):space?(current===1?-18:16):2.6);
  // The ace weaves from side to side through the tracers as it closes in.
  // It never stands still: right after a kill it is already swerving away (the envelope starts at .6 and fades to 0 at the next cut, so the blade still lands).
  if(sc.exchange&&!povKill&&t>from&&t<to)position.addScaledVector(side,Math.sin((t-from)*4.6+current*1.7)*(space?13:16)*Math.max(Math.sin(progress*Math.PI),.6*(1-progress)));
  // The blade must pass through the machine it cuts: the ace is shifted a little, frame by frame, toward whatever keeps the blade segment through the target's torso (see the measurement below).
  // Cut-through: after each kill the ace peels off sideways on its boost (out ~11 m and back over 1.5 s), so there is no standing pause between cuts.
  if(sc.exchange&&!povKill&&current>0){const since=t-sc.hits[current-1];if(since>0&&since<1.2)position.addScaledVector(side,(current%2?-1:1)*(space?16:20)*Math.sin(Math.PI*Math.pow(since/1.2,.7)))}
  if(t<go)position.copy(a.origin);
  // The two machines never pass through each other (2026-10-31 user: they overlapped): the ace keeps a body's width from the machine it attacks, and cuts from that range with its long blade.
  // Right at the cut it lunges in (closes the distance for a fraction of a second) so the blade really goes through, then stands off again.
  const lungeAt=sc.hits[current],lunge=Math.max(0,1-Math.abs(t-lungeAt)/.22);
  if(t>=go){const sep=(space?13.5:9)-(space?5.5:3.2)*lunge*lunge*(3-2*lunge),gap=position.clone().sub(targetPos);if(!space)gap.y=0;const len=gap.length();if(len<sep){if(len<1e-3)gap.copy(d).negate();gap.normalize();const keep=position.y;position.copy(targetPos).addScaledVector(gap,sep);if(!space)position.y=keep}}
  if(t>=go)position.add(a.nudge);
  // Start each new approach at the last displayed position. Its authored
  // origin is the previous target's centre, which can be far from the ace.
  // On the ground too (2026-12-06 user: the boss twitched): the ace jumped ~16 m in one frame when it switched to the next machine; the gap is now closed over half a second.
  {
   if(a.prevBoss&&a.approachIndex!==undefined&&a.approachIndex!==current){
    a.approachOffset=a.prevBoss.clone().sub(position);
    a.approachChangedAt=t;
   }
   a.approachIndex=current;
   if(a.approachOffset){
    const remaining=1-ease(clamp((t-a.approachChangedAt)/(space?.32:.5)));
    position.addScaledVector(a.approachOffset,remaining);
   }
  }
  boss.g.position.copy(position);
  const face=targetPos.clone().sub(position),tp=stopped(t,sc.hits[current]);let yawWant=Math.atan2(-face.x,-face.z);
  // Front first (2026-12-06 user: the boss moved with its back forward): while it is travelling fast, between cuts, its front turns toward the line of travel; only the cut itself is faced at the target.
  if(a.prevBoss&&dt>0){/* the travel direction is read from a smoothed velocity (2026-12-19: the raw one flips sign every frame while the ace stands off a machine, which turned the whole body +-40 deg each frame at t12.7 of stage 7) */const kv=1-Math.exp(-dt*9),sv=a.vSm||(a.vSm={x:0,z:0});sv.x+=((position.x-a.prevBoss.x)/dt-sv.x)*kv;sv.z+=((position.z-a.prevBoss.z)/dt-sv.z)*kv;const vx=sv.x*dt,vz=sv.z*dt,sp=Math.hypot(vx,vz)/dt,away=sp>30&&vx*face.x+vz*face.z<-.5*Math.hypot(vx,vz)*Math.hypot(face.x,face.z),off=Math.abs(tp-sc.hits[current])>.45||away;if(sp>12&&off)yawWant=angleLerp(yawWant,Math.atan2(-vx,-vz),Math.min(.95,(sp-12)/18))}
  a.bossYaw=a.bossYaw==null?yawWant:angleLerp(a.bossYaw,yawWant,dt>0?1-Math.exp(-dt*12):1);boss.g.rotation.y=a.bossYaw;const swingAt=tp-sc.hits[current],swing=swingAt>-.4&&swingAt<.4,attack=(current+clamp((swingAt+.4)/.8))/3;// the ace's own three-strike combo: one real cut per kill, contact at the middle of each
  boss.heavyBoost=t>go&&t<sc.hits[2]+1;legionRigModule.updateLegionRig(boss,0,boss.heavyBoost,space,dt,{space,weapon:5,cinematic:true,aceAmbush:true,meleePhase:swing?attack:null,quickBoost:boss.heavyBoost?1:0,aim:targetPos.clone().add(new THREE.Vector3(0,5,0))});
  // The blade's real path: its tip is sampled every frame (the arm is posed by the ace's own combo), and the slash light is drawn along that path.
  const blade=legionRigModule.meleeBlade?.(boss,5);
  if(blade&&sc.exchange){const k=swing?1:0,centre=targetPos.clone().add(new THREE.Vector3(0,5,0)),ab=blade.tip.clone().sub(blade.hilt),u=clamp(centre.clone().sub(blade.hilt).dot(ab)/ab.lengthSq()),near=blade.hilt.clone().addScaledVector(ab,u),err=centre.sub(near);err.y=Math.max(-2.5,Math.min(2.5,err.y));if(k){a.nudge.addScaledVector(err,.3);a.nudge.y=Math.max(-2.5,Math.min(2.5,a.nudge.y));const flat=Math.hypot(a.nudge.x,a.nudge.z);if(flat>4){a.nudge.x*=4/flat;a.nudge.z*=4/flat}}else a.nudge.multiplyScalar(.85)}
  if(blade){const key=Math.round(t/.04);a.trail[current]??=new Map();if(swing)a.trail[current].set(key,{time:t,tip:blade.tip.clone(),hilt:blade.hilt.clone()})}
  /* 2027-01-01 user: event movies get the same big arc ribbon as battle melee */
  if(blade&&swing&&typeof meleeEffects!=='undefined'&&meleeEffects)meleeEffects.trace(a.arcOwner??={},current,blade,{weapon:5,heavy:true});
  // Boost trail behind the ace while it dashes.
  const speedBoss=a.prevBoss&&dt>0?position.clone().sub(a.prevBoss).divideScalar(dt):new THREE.Vector3();a.prevBoss=position.clone();
  if(sc.exchange&&speedBoss.length()>14){const back=speedBoss.clone().normalize().negate();for(let k=0;k<8;k++){const q=position.clone().addScaledVector(back,1.6+k*1.5);q.y+=.8+Math.sin(t*50+k)*.3;const sz=1.1*(1-k/9);matrix(p.sparks,24+k,q,[sz,sz*14,sz*.22],back)}}
  // v2 2026-12-31 (faster/flashier, no time compression): the ace's own backpack flames, speed lines
  // round it at full dash, and a dust ring where it launches and where each cut lands.
  {const sp=speedBoss.length();
   if(sp>9){const power=Math.min(1,sp/45);for(const sx of [-1,1]){const at=boss.g.localToWorld(new THREE.Vector3(sx*1.4,8.6,2.4)),dir=new THREE.Vector3(sx*.18,-.4,1).normalize().applyQuaternion(boss.g.quaternion),len=(3.2+Math.sin(t*67+sx)*.8)*power+1.2;matrix(p.jets,6+(sx>0?1:0),at,[1.6,len,1.6],dir)}
    for(const sx of [-1,1]){const at=boss.g.localToWorld(new THREE.Vector3(sx*2.6,3.4,1.8)),dir=new THREE.Vector3(sx*.3,-.7,1).normalize().applyQuaternion(boss.g.quaternion),len=(2+Math.sin(t*73+sx*2)*.6)*power+.8;matrix(p.jets,8+(sx>0?1:0),at,[1.2,len,1.2],dir)}}
   if(sp>26&&!space){const back=speedBoss.clone().normalize().negate(),r1=new THREE.Vector3(-back.z,0,back.x).normalize(),r2=new THREE.Vector3().crossVectors(back,r1);
    for(let k=0;k<24;k++){const ang=k*2.399+t*3,rad=6+(k%5)*2.2,along=((k*7.3+t*sp*.9)%26)-4,q=position.clone().addScaledVector(r1,Math.cos(ang)*rad).addScaledVector(r2,Math.sin(ang)*rad*.7).addScaledVector(back,along);q.y+=5;matrix(p.sparks,52+k,q,[.3,15+(k%4)*4,.1],back)}}
   if(!space)for(const te of [go,...sc.hits]){const age=t-te;if(age<0||age>.9)continue;const at=te===go?a.origin:a.live[sc.order[sc.hits.indexOf(te)]];
    for(let k=0;k<6;k++){const ang=k*1.047+te,q=at.clone().add(new THREE.Vector3(Math.cos(ang)*(2.5+age*13),.7+age*2.6,Math.sin(ang)*(2.5+age*13))),sz=1.8+age*5.5;matrix(p.dust,18+k,q,[sz,sz*.55,sz])}}}
  
  p.actors.forEach((u,i)=>{const hitAt=sc.hits[sc.order.indexOf(i)],age=t-hitAt,tt=Math.min(t,hitAt),pos=armyAt(a,i,tt),before=armyAt(a,i,Math.max(0,tt-.06)),velocity=pos.clone().sub(before).divideScalar(.06),speed=velocity.length();u.g.position.copy(pos);
   const center=pos.clone().add(new THREE.Vector3(0,5,0));
   if(age<0){const beat=armyBeat(a,i,t),povOn=!!sc.pov&&i===sc.pov.victim&&t>sc.pov.from,type=povOn?'fire':sc.exchange?beat.seg.type:t>2.45?'fire':'hold',dash=type==='dash',run=type==='run',glide=type==='glide',thrust=dash||glide;
    // The cockpit guard: firing at the ace until it vanishes from his sights, then turning to the wingman's blast, then searching left and right (the ace is behind him).
    let lookAt=boss.g.position.clone().add(new THREE.Vector3(0,5,0));if(povOn&&t>sc.pov.vanish){const wing=a.live[sc.order[1]].clone().add(new THREE.Vector3(0,5,0));if(t<sc.pov.look)lookAt=wing;else{const base=wing.sub(pos),yaw=Math.atan2(base.x,base.z)+.42*Math.sin((t-sc.pov.look)*1.5),r=Math.hypot(base.x,base.z);lookAt=pos.clone().add(new THREE.Vector3(Math.sin(yaw)*r,base.y+5,Math.cos(yaw)*r))}}
    u.g.visible=true;const toBoss=lookAt.clone().sub(pos),faceYaw=Math.atan2(-toBoss.x,-toBoss.z),blend=dt>0?1-Math.exp(-dt*9):1;
    // The body turns smoothly: toward the line of travel when running on foot, toward the ace when firing or dashing on the thrusters.
    const retreat=age<-.6&&speed>6&&(velocity.x*toBoss.x+velocity.z*toBoss.z)<0,travelYaw=Math.atan2(-velocity.x,-velocity.z),away=angleLerp(0,travelYaw-faceYaw,1),want=retreat?faceYaw+Math.max(-1.75,Math.min(1.75,away)):run&&speed>2?angleLerp(faceYaw,Math.atan2(-velocity.x,-velocity.z),.45):faceYaw;a.heading[i]=a.heading[i]==null?want:angleLerp(a.heading[i],want,retreat&&dt>0?1-Math.exp(-dt*22):blend);u.g.rotation.y=a.heading[i];
    // Fire: about nine rounds a second in bursts, each round a smooth kick of the arms (not a random shake), a muzzle flash and a tracer.
    const shooting=povOn&&t>sc.pov.vanish?false:sc.exchange?t>go-.5&&type!=='hold'&&(type==='fire'||((t*1.3+i*.4)%1)<.55):type==='fire',shot=Math.floor(t*9+i*.37),phase=(t*9+i*.37)%1,pull=shooting?(type==='fire'?.62:.35)+.12*Math.sin(t*17+i):0;
    // The rifle is held into the recoil as a steady push with a slow shudder, low-passed, rather than a kick per round (nine a second is faster than the frames and read as jitter).
    a.kick[i]=a.kick[i]==null?pull:a.kick[i]+(pull-a.kick[i])*(dt>0?1-Math.exp(-dt*10):1);const kick=a.kick[i];
    u.g.userData.walkSpeed=run?beat.seg.from.distanceTo(beat.seg.to)/(beat.seg.t1-beat.seg.t0):0;// steady stride for the whole run (the frame-to-frame speed is noisy and made the gait stutter). 2026-11-07 user: the legs flapped far too fast; the steps now follow the real ground speed (no 1.25x boost, no 14 m/s floor) and the scene's real frame time instead of a fixed 1/30 s
    // The rifle tracks the ace with a little lag (a pilot following a fast target), so the arms never whip round in a single frame.
    const target=lookAt.clone();a.aim[i]=a.aim[i]?a.aim[i].lerp(target,dt>0?1-Math.exp(-dt*7):1):target;const aimPoint=a.aim[i].clone();
    const tuck=dash&&!space?smoother(Math.min(beat.u/.22,(1-beat.u)/.22)):0;
    legionRigModule.updateLegionRig(u,run?1:0,space,space,dt,{space,groundHeight:pos.y,tuck,weapon:0,rifleHold:true,resultIdle:t<1.3,quickBoost:thrust?Math.sin(beat.u*Math.PI)*(dash?.8:.45):0,aim:aimPoint,recoil:kick});
    // In orbit the machine banks into its sideways thrust and levels out again (AMBAC), instead of sliding upright.
    if(space){const right=new THREE.Vector3(Math.cos(u.g.rotation.y),0,-Math.sin(u.g.rotation.y)),want2=thrust?Math.max(-.45,Math.min(.45,-velocity.dot(right)*.03)):0;a.bank[i]=(a.bank[i]||0)+(want2-(a.bank[i]||0))*(dt>0?1-Math.exp(-dt*5):1);u.g.rotation.z=a.bank[i]}
    if(shooting&&phase<.45){const muzzle=legionRigModule.weaponMuzzle(u,0)||pos.clone().add(new THREE.Vector3(0,5,0)),h=Math.sin(shot*12.9898+i*78.233)*43758.5453,r1=h-Math.floor(h),r2=(h*7.13)%1;
     // Most rounds miss: the ace slips them and they fly on past its flank (2026-10-31 user: the guns looked as if they were hitting, against the lines "they don't hit").
     // About one in six does connect and glances off the armour in a spray of sparks, without effect (the squad later says the regular army's fire was all deflected).
     const centre=boss.g.position.clone().add(new THREE.Vector3(0,5,0)),line=centre.clone().sub(muzzle),dist=line.length();line.normalize();const across=new THREE.Vector3().crossVectors(line,up).normalize(),lift=new THREE.Vector3().crossVectors(across,line).normalize(),deflect=r1<.16;
     let end;if(deflect)end=centre.clone().addScaledVector(across,(r2-.5)*3.5).addScaledVector(lift,(r2*3.1%1-.5)*3).addScaledVector(line,-3);else{const ang=r2*Math.PI*2,miss=(space?10:7.5)+r1*5,past=centre.clone().addScaledVector(across,Math.cos(ang)*miss).addScaledVector(lift,Math.sin(ang)*miss*(space?.8:.45));end=muzzle.clone().add(past.sub(muzzle).normalize().multiplyScalar(dist+40))}
     const k1=Math.min(1,.12+phase*(deflect?2.6:2.2)),k0=Math.max(0,k1-(deflect?.55:.5));streak(i,muzzle.clone().lerp(end,k0),muzzle.clone().lerp(end,k1),.13);
     if(deflect&&k1>=1){const age3=phase-.88/2.6;for(let k=0;k<3;k++){const dir=line.clone().negate().addScaledVector(across,(k-1)*.9).addScaledVector(lift,.5+((r2*7+k)%1)*.6).normalize(),q=end.clone().addScaledVector(dir,.6+age3*14),sz=.5;matrix(p.sparks,i*8+5+k,q,[sz,sz*9,sz*.22],dir)}}
     if(phase<.22){if(p.blast){p.blastUsed=true;p.blast.flashAt(i,muzzle,.5+r1*.35,1-phase*3,shot)}else{const flash=.55+r1*.5;matrix(p.flashes,i,muzzle,[flash,flash,flash])}}
     if(a.fired!==shot&&i===[0,1,2].find(j=>!a.hit.has(j))){a.fired=shot;sfx('mg',null,.6)}}
    // Rounds that miss kick up sparks on the ground round the ace.
    if(shooting&&!space)for(let k=0;k<5;k++){const on=((t*6+k*.37+i*.21)%1)<.2;if(!on)continue;const ang=k*1.9+i*2.3+Math.floor(t*1.5),near=boss.g.position.clone().addScaledVector(side,Math.cos(ang)*(8+k*1.3)).addScaledVector(d,Math.sin(ang)*(8+k*1.3));near.y=boss.g.position.y+.2;const sz=.65;matrix(p.sparks,i*8+k,near,[sz,sz,sz*2.5])}
    // Thruster flames from the backpack while dashing, and dust where the dash starts and lands and where a run sets off.
    if(thrust){const power=(glide?.7:1)*Math.sin(Math.min(1,beat.u*1.25)*Math.PI*.5+.3)*(1-beat.u*.35);for(const sx of [-1,1]){const at=u.g.localToWorld(new THREE.Vector3(sx*.8,6.3,1.6)),dir=new THREE.Vector3(sx*.15,-.45,1).normalize().applyQuaternion(u.g.quaternion),len=(2.4+Math.sin(t*61+sx)*.5)*power;matrix(p.jets,i*2+(sx>0?1:0),at,[1,len,1],dir)}}
    const events=space?[]:a.plan[i].filter(s=>s.type!=='fire'&&s.type!=='hold').flatMap(s=>s.type==='dash'?[[s.t0,s.from],[s.t1,s.to]]:[[s.t0,s.from]]).filter(([te])=>t>=te&&t-te<1);
    const last=events[events.length-1];if(last){const [te,at]=last,ag=t-te;for(let k=0;k<6;k++){const ang=k*1.047+i,q=at.clone().add(new THREE.Vector3(Math.cos(ang)*(1.8+ag*6.5),.6+ag*1.8,Math.sin(ang)*(1.8+ag*6.5))),sz=1.3+ag*3.6,fade=.55*(1-smoother((ag-.3)/.7));if(p.blast){p.blastUsed=true;p.blast.puff(i,k,q,sz,fade)}else matrix(p.dust,i*6+k,q,[sz,sz*.6,sz])}
     const key=i+':'+te,snd=beat.seg.type==='dash'&&ag<.15?'boost':beat.seg.type==='run'?null:'land';if(!a.hit.has(key)){a.hit.add(key);if(snd)sfx(snd,pos.clone(),.7)}}
    if(space&&thrust){const key=i+'@'+beat.seg.t0;if(!a.hit.has(key)){a.hit.add(key);sfx('boost',pos.clone(),.7)}}
    if(run){a.stride[i]+=dt;if(a.stride[i]>=.3){a.stride[i]=0;sfx('foot',pos.clone(),.9)}}
   }else{
    if(!a.hit.has(i)){a.hit.add(i);sfx('saberHit',null,.9);sfx('blastHeavy',null,.9)}
    // A cut shows first: the machine reels with the slash burning across its body and sparks pouring from it, then goes up (2026-10-31 user: the ace's cuts were hard to see).
    const reel=clamp(age/.34),age2=Math.max(0,age-.3),fall=clamp(age2/.5),sign=[1,-1,1][sc.order.indexOf(i)];u.dead=true;
    u.g.position.addScaledVector(d,fall*5+reel*1.4);u.g.position.y+=space?fall*(i===1?-5:4):Math.sin(fall*Math.PI)*1.3;u.g.rotation.z=space?(i%2?1:-1)*fall*.8:0;
    legionRigModule.updateLegionRig(u,0,space,space,dt,{space,weapon:0,fx:{kneel:fall*.3+reel*.1,flail:Math.sin(reel*Math.PI)*.8+Math.sin(fall*Math.PI),tilt:reel*.55+fall*.7,lift:0}});u.g.visible=age2<.45;
    if(age<.34){const size=2.4*Math.pow(1-age/.34,1.4)+.25;if(p.blast){p.blastUsed=true;p.blast.flashAt(i,center,size*1.5,Math.min(1,age/.04+.2)*Math.pow(1-age/.34,.8))}else matrix(p.flashes,3+i,center,[size,size*.8,size]);
     for(let k=0;k<6;k++){const angle=(k-2.5)*.5,along=side.clone().multiplyScalar(sign*Math.cos(angle)).addScaledVector(up,Math.sin(angle)*.8+.25),q=center.clone().addScaledVector(along,age*(14+k*5)).addScaledVector(d,-age*3);q.y-=age*age*14;const sz=.85*(1-age/.34);matrix(p.sparks,32+i*6+k,q,[sz,sz*13,sz*.22],along)}}
    if(age2>0&&age2<3.3)explode(a,i,center,age2,space);
   }
  });
  // The ace's slash light follows the blade tip along the path the arm really took, and burns on a moment after contact.
  for(let slot=0;slot<3;slot++){const h=sc.hits[slot],samples=a.trail[slot]?[...a.trail[slot].values()].filter(q=>q.time<=t+1e-6&&q.time>h-.16&&q.time<h+.14).sort((x,y)=>x.time-y.time):[];if(samples.length<2||t-h>.7)continue;
   if(!a.hit.has('s'+slot)&&t>h-.4){a.hit.add('s'+slot);sfx('saberSwing',null,.8)}
   for(let j=0;j<8;j++){const i0=Math.floor(j/8*(samples.length-1)),i1=Math.max(i0+1,Math.floor((j+1)/8*(samples.length-1))),A=samples[i0],B=samples[Math.min(i1,samples.length-1)];if(!A||!B||A===B)continue;
    const age=t-(A.time+B.time)/2,fade=Math.max(0,1-ease(clamp((age-.1)/.45)));if(fade<=0)continue;const shape=.35+.65*Math.sin(Math.PI*(j+.5)/8),w=fade*shape;
    streak(8+slot*16+j,A.tip,B.tip,.34*w);streak(16+slot*16+j,A.tip,B.tip,.12*w)}}
  if(t>sc.hits[2]+.5){a.bossYaw=angleLerp(a.bossYaw,Math.atan2(position.x-player.g.position.x,position.z-player.g.position.z),dt>0?1-Math.exp(-dt*6):1);boss.g.rotation.y=a.bossYaw}
  // The cockpit kill: the beam saber comes through the guard's cockpit from behind, straight past the view.
  if(sc.pov){const pv=sc.pov,age=t-pv.pierce;if(t>pv.from&&age<.12){const v=povEye(a);if(age>-.03){const k=clamp((age+.03)/.08),A=v.eye.clone().addScaledVector(v.fwd,-4).addScaledVector(v.up,-1.7).addScaledVector(v.right,.25),B=v.eye.clone().addScaledVector(v.fwd,2+9*k).addScaledVector(v.up,-1.3-.7*k).addScaledVector(v.right,.15);streak(4,A,B,.55);streak(7,A,B,.2);
if(!a.hit.has('pierce')){a.hit.add('pierce');sfx('saberHit',null,1);sfx('blastHeavy',null,1)}}}
   if(hudEl)hudEl.dataset.pierce=pv.pierce;hud(t<pv.from||age>.5?null:age>.1?'lost':t<pv.vanish?'lock':t<pv.pierce-.55?'lost-target':'warn',t)}
  for(const mesh of p.meshes)mesh.instanceMatrix.needsUpdate=true;p.blast?.flush(!!p.blastUsed);if(outer>=sc.duration)end(false);
 }
 function camera(){if(!active)return null;const a=active,t=a.t,center=a.live.reduce((v,p)=>v.add(p),new THREE.Vector3()).multiplyScalar(1/3),focus=t<2.6?center.clone().lerp(a.origin,.45):a.boss.g.position.clone().lerp(a.targetPos,.55);focus.y+=5;let shotKey=t<2.6?'open':'base'+(t<4.4?0:1);
  let eye=t<2.6?center.clone().addScaledVector(a.d,32).addScaledVector(a.side,27):focus.clone().addScaledVector(a.d,a.space?44:31).addScaledVector(a.side,(t<4.4?-1:1)*(a.space?36:28));eye.y+=t<2.6?7:5.5;
  // Each grey machine gets its own close-up as it is struck (2026-10-31 user: the part where the grey friendly machines go down needs more room): a medium shot of it, alternating sides, easing in until it falls.
  let fov=t<2.6?58:66;
  // During the exchange of fire the grey machines carry the picture (2026-10-31 user: they read as statues; the reference footage keeps the camera on the MS in action).
  // A 5.8 s cycle of cuts: (A) low, alongside a grey machine as it dashes or runs; (B) a low medium shot of one firing, from in front and to the side; (C) over a grey
  // machine's shoulder, the whole machine in frame, at the ace; (D) low beside the ace as it weaves through the tracers.
  const inside=q=>worldColliders.some(c=>q.x>c.minX-1&&q.x<c.maxX+1&&q.z>c.minZ-1&&q.z<c.maxZ+1&&q.y>(c.minY??0)-1&&q.y<(c.maxY??c.height)+1);
  if(a.sc.exchange&&t>=a.sc.go&&t<a.sc.hits[2]-.8){const local=t-a.sc.go,m=Math.floor(local/3.8),c=local-m*3.8,first=c<1.2?0:c<2.1?1:c<3?2:3,bossPos=a.boss.g.position.clone(),sign=m%2?-1:1,
    alive=[0,1,2].filter(i=>a.sc.hits[a.sc.order.indexOf(i)]>t+.5),pickBy=k=>alive.length?alive[(m+k)%alive.length]:null;
   const shot=bin=>{if(bin===0){const pick=alive.find(i=>['dash','run','glide'].includes(armyBeat(a,i,t).seg.type))??pickBy(0);if(pick==null)return null;
     const g=a.live[pick],ahead=armyAt(a,pick,t+.3).sub(armyAt(a,pick,t-.3)).setY(0);if(ahead.lengthSq()<.5)ahead.copy(a.side);ahead.normalize();const across=new THREE.Vector3(-ahead.z,0,ahead.x);if(across.dot(bossPos.clone().sub(g))>0)across.negate();
     const e=g.clone().addScaledVector(across,20).addScaledVector(ahead,7);e.y=g.y+3;const f=g.clone().lerp(bossPos,.15);f.y=g.y+5;return {eye:e,focus:f,fov:54}}
    if(bin===1||bin===2){const pick=pickBy(bin);if(pick==null)return null;const g=a.live[pick],to=bossPos.clone().sub(g).setY(0).normalize(),perp=new THREE.Vector3(-to.z,0,to.x).multiplyScalar(sign);
     if(bin===1){const e=g.clone().addScaledVector(to,17).addScaledVector(perp,11);e.y=g.y+3.8;const f=g.clone();f.y=g.y+5.4;return {eye:e,focus:f,fov:50}}
     const e=g.clone().addScaledVector(to,-13).addScaledVector(perp,8);e.y=g.y+9;const f=g.clone().lerp(bossPos,.62);f.y=g.y+5;return {eye:e,focus:f,fov:56}}
    const f=bossPos.clone();f.y+=5;const e=bossPos.clone().addScaledVector(a.side,sign*21).addScaledVector(a.d,9);e.y=bossPos.y+3;return {eye:e,focus:f,fov:50}};
   // A planned shot that would look through (or start inside) a building is swapped for the next one in the cycle.
   for(const bin of [first,(first+1)%4,(first+2)%4,(first+3)%4]){const s2=shot(bin);if(s2&&!inside(s2.eye)&&!segmentWorldHit(s2.focus,s2.eye)){eye=s2.eye;focus.copy(s2.focus);fov=s2.fov;shotKey='x'+m+'_'+bin;break}}}
  const close=a.sc.hits.findIndex(h=>t>h-.8&&t<h+.4&&!(a.sc.pov&&t>a.sc.pov.from&&t<a.sc.pov.pierce+1.9));
  if(close>=0){shotKey='kill'+close;const idx=a.sc.order[close],target=a.live[idx].clone(),k=clamp((t-(a.sc.hits[close]-.8))/1.2),sign=close%2?-1:1;focus.copy(target);focus.y+=5.2;
   // Taken from the far side of the victim from the ace, so the ace (much bigger in orbit) never fills the lens or sits between camera and victim.
   const away=target.clone().sub(a.boss.g.position);if(!a.space)away.y=0;if(away.lengthSq()<.01)away.copy(a.d);away.normalize();const across=new THREE.Vector3(-away.z,0,away.x).normalize();eye=target.clone().addScaledVector(away,(a.space?14:8)-2*k).addScaledVector(across,sign*((a.space?27:17)-4*k));focus.lerp(a.boss.g.position.clone().add(new THREE.Vector3(0,5,0)),.35);/* from the side, so victim and ace stand apart in the frame instead of one behind the other */if(!a.space)eye.y=target.y+3;else eye.y+=2;fov=46-8*k}
  // The cockpit shot, then the guard seen from outside as the blade stands out of him and he goes up.
  const pv=a.sc.pov;
  if(pv&&t>pv.from&&t<pv.pierce+.5){const v=povEye(a),age=t-pv.pierce,e=v.eye.clone().addScaledVector(v.up,Math.sin(t*2.3)*.05).addScaledVector(v.right,Math.sin(t*1.7)*.04),hit=age>-.03?Math.max(0,1-age/.4)*.45:0;
   e.add(new THREE.Vector3(Math.sin(t*97)*hit,Math.cos(t*83)*hit*.8,Math.sin(t*71+1)*hit));const l=v.eye.clone().addScaledVector(v.fwd,20);return{eye:e.toArray(),look:l.toArray(),fov:age>-.03?70-8*clamp((age+.03)/.1):70}}
  if(pv&&t>=pv.pierce+.5&&t<pv.pierce+1.9){const g=a.live[pv.victim],away=g.clone().sub(a.boss.g.position);away.y=0;if(away.lengthSq()<.01)away.copy(a.d);away.normalize();const across=new THREE.Vector3(-away.z,0,away.x);
   eye=g.clone().addScaledVector(across,27).addScaledVector(away,8);eye.y=g.y+5;focus.copy(g).lerp(a.boss.g.position,.3);focus.y=g.y+5;fov=48}
  // Impact: the picture shakes and punches in on each cut.
  for(const h of a.sc.hits){const age=a.t-h;if(age>-.05&&age<.55){const amp=Math.max(0,1-age/.55)*1.1;eye.add(new THREE.Vector3(Math.sin(a.t*91)*amp,Math.cos(a.t*77)*amp*.7,Math.sin(a.t*63+1)*amp));if(age<.3)fov-=7*(1-age/.3)}}
  // Candidate 2026-12-31: the mirror flip below used to toggle every few frames as the focus moved (the eye
  // teleported 160-213 m in one frame, measured). Once a shot is mirrored it now stays mirrored until the shot
  // changes, and a shot change blends the eye/look/fov over .45 s instead of cutting in one frame.
  const mirrorOf=e=>e.clone().addScaledVector(a.side,-2*e.clone().sub(focus).dot(a.side));
  if(a.mirrored){const mirror=mirrorOf(eye);
   // 2026-12-31: release the mirror once the planned eye has been clear for .25 s, blending back
   // over .8 s instead of snapping (the mirror used to stick for the rest of the scene).
   if(!inside(eye)&&!segmentWorldHit(focus,eye)){a.safeFrames=(a.safeFrames||0)+1;
    if(a.safeFrames>=15){a.mirrored=false;a.mirrorKey=null;a.safeFrames=0;if(a.camPrev){a.blendFrom=a.camPrev;a.blendAt=t}}
    else eye=!inside(mirror)&&!segmentWorldHit(focus,mirror)?mirror:focus.clone().lerp(mirror,.45)}
   else{a.safeFrames=0;if(!inside(mirror)&&!segmentWorldHit(focus,mirror))eye=mirror;else{const high=mirror.clone().add(new THREE.Vector3(0,28,0));eye=!inside(high)&&!segmentWorldHit(focus,high)?high:focus.clone().lerp(mirror,.45)}}}
  if(inside(eye)||segmentWorldHit(focus,eye)){const mirror=mirrorOf(eye);if(!inside(mirror)&&!segmentWorldHit(focus,mirror)){eye=mirror;a.mirrored=true;a.mirrorKey=shotKey}else{const high=eye.clone().add(new THREE.Vector3(0,28,0));if(!inside(high)&&!segmentWorldHit(focus,high))eye=high;else{const hit=segmentWorldHit(focus,eye);eye=focus.clone().lerp(eye,Math.max(0,(hit.distance-1)/focus.distanceTo(eye)))}}}
  if(a.sc.exchange&&t>=a.sc.go){const rel=eye.clone().sub(focus),sw=Math.sin(t*.95)*.16;rel.applyAxisAngle(new THREE.Vector3(0,1,0),sw);eye=focus.clone().add(rel)}
  if(a.camKey!==undefined&&a.camKey!==shotKey&&a.camPrev){a.blendFrom=a.camPrev;a.blendAt=t}
  a.camKey=shotKey;
  if(a.blendFrom){const k=ease((t-a.blendAt)/.8);if(k>=1)a.blendFrom=null;else{eye=a.blendFrom.eye.clone().lerp(eye,k);focus.copy(a.blendFrom.look.clone().lerp(focus,k));fov=a.blendFrom.fov+(fov-a.blendFrom.fov)*k;
   // The blend path itself must not pass through a building (2026-12-31 user: never hide the subject).
   if(inside(eye)||segmentWorldHit(focus,eye)){for(const lift of [10,20,32,48]){const raised=eye.clone().add(new THREE.Vector3(0,lift,0));if(!inside(raised)&&!segmentWorldHit(focus,raised)){eye=raised;break}}}}}
  a.camPrev={eye:eye.clone(),look:focus.clone(),fov};
  return{eye:eye.toArray(),look:focus.toArray(),fov};
 }
 function state(){return active?{debug:active.debug||null,id:active.id,t:active.t,defeated:pool.actors.filter(u=>u.dead).length,visible:pool.actors.filter(u=>u.g.visible).length,regulars:pool.actors.map(u=>u.id),army:pool.actors.map(u=>u.g.position.toArray())}:null}
 return {sequence,warmRoots,begin,tick,end,camera,state};
});
