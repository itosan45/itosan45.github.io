/* Pose damper (2026-12-07 user: "the stage 3 boss twitches when it withdraws; the same mistake keeps coming back").
   A mode switch inside an event movie (lock pose -> idle, idle -> backing off, boost -> turn) used to swap the whole body pose in one frame: a twitch.
   Instead of finding every switch by hand, every robot shown while a story scene or a deployment plays is watched at the very end of the frame: when
   three or more of hips, head, hands and feet change their velocity by more than 0.7 m in one frame (the second difference of their position in the robot's own frame; ordinary motion stays under 0.35), the pose of the frame before
   is kept and cross-faded to the live pose over about a quarter of a second. Nothing else is changed; ordinary motion never reaches the threshold.
   tools/check/pose_pops.py runs every event movie and fails on any remaining pop. Classic script; renderGame() calls PoseDamper.run(). */
(function(root){
 'use strict';
 const KEYS=['Hips','Head','LeftHand','RightHand','LeftFoot','RightFoot'],JUMP=.7,NEED=3,DURATION=.26,MAX_GAP=3;
 const state=new Map(),stats={pops:0,maxJump:0,meleeFrames:0};let frame=0,last=0,meleeTail=0;const meleeSkeletons=new Set();
 const ease=n=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n)};
 function active(){return !!((root.StageStory?.active&&root.StageStory.active())||(root.Deployment?.active&&root.Deployment.active()))}
 // 2027-01-01 user (high-level top-3): pose crossfade for a melee swing, visual only. renderGame() runs this
 // after updateMeleeCombat has already decided contact from the unblended skeleton, and restore() puts the
 // rig's own pose back before the next frame, so timing/damage/blade geometry never see the blend.
 // Windup, cut entry and recovery blend strongly (alpha .55-.58 toward the live pose; the authored pose
 // pops hardest at contact, strikePhase about .42), cut follow-through weakly (.90) so the
 // slash stays sharp; a 6-frame tail ramps alpha back to 1 so the end of the swing does not pop.
 function meleeAlphas(now){
  const map=new Map();if(typeof units==='undefined')return map;
  for(const u of units){const a=u?.melee,sk=u?.g?.userData?.skinnedLegion?.skin?.skeleton;if(!a||!sk||u.dead)continue;
   let alpha=.58;try{const pose=root.MeleeMotion?.sample(a.combo,Math.min(1,a.elapsed/Math.max(.001,a.duration)));
    if(pose)alpha=pose.strikePhase<.45?.55:pose.strikePhase<.75?.90:.58}catch(e){}
   map.set(sk.uuid,alpha);meleeSkeletons.add(sk.uuid)}
  if(map.size)meleeTail=6;
  return map;
 }
 // The rig places equipment from its own pose; blending the bones alone left it behind (hand and sword over a metre
 // apart in a strike). Carry each item with the bone it rides (legion-rig heldItems).
 function carried(o){let g=o;while(g&&!g.userData?.skinnedLegion)g=g.parent;
  if(g)root.legionMarkSupport?.(g);
  return(g&&root.legionHeldItems?.(g.userData.skinnedLegion)||[]).map(([item,bone])=>({item,bone,rel:bone.matrixWorld.clone().invert().multiply(item.matrixWorld),p:item.position.clone(),q:item.quaternion.clone(),s:item.scale.clone()}))}
 function carry(top,items){top.updateMatrixWorld(true);const m=new THREE.Matrix4(),size=new THREE.Vector3(); /* the item keeps its own size */
  for(const k of items){m.copy(k.item.parent.matrixWorld).invert().multiply(k.bone.matrixWorld).multiply(k.rel);m.decompose(k.item.position,k.item.quaternion,size)}}
 function run(){
  if(typeof scene==='undefined'||typeof THREE==='undefined')return;
  const now=typeof performance!=='undefined'?performance.now():0;let dt=last?Math.max(1/90,Math.min(1/20,(now-last)/1000)):1/30;last=now;
  const story=active(),alphas=meleeAlphas(now);
  const tailAlpha=!alphas.size&&meleeTail>0?.58+.42*(1-meleeTail/6):null;
  if(!alphas.size&&meleeTail>0)meleeTail--;
  if(!story&&!alphas.size&&tailAlpha==null){state.clear();meleeSkeletons.clear();return}
  frame++;
  scene.traverse(o=>{
   if(!o.isSkinnedMesh||!o.visible)return;const sk=o.skeleton;
   const meleeAlpha=alphas.get(sk.uuid);
   if(!story&&meleeAlpha==null&&!(tailAlpha!=null&&meleeSkeletons.has(sk.uuid)))return;
   let s=state.get(sk.uuid);if(s&&s.frame===frame)return;
   let top=o;while(top.parent&&top.parent!==scene)top=top.parent;let shown=true;for(let p=top;p;p=p.parent)if(p.visible===false)shown=false;if(!shown)return;
   const bones0=sk.bones,named=n=>bones0.find(b=>b.name===n);if(!named('Hips'))return;let anc=[];for(let p=bones0[0].parent;p&&p!==top&&p!==scene;p=p.parent)if(!bones0.includes(p))anc.push(p);const bones=bones0.concat(anc); /* the robot's own wrapper groups (lean, turn) are part of the pose too */
   top.updateMatrixWorld(true);const inv=top.matrixWorld.clone().invert();
   const keys=KEYS.map(n=>named(n)).filter(Boolean),pos=keys.map(b=>b.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv));
   if(!s){s={prevKeys:null,prev2Keys:null,from:null,t:0,blending:false,prevQ:null,prevP:null,frame:0};state.set(sk.uuid,s)}
   const consecutive=s.frame>=frame-MAX_GAP;
   if(s.prevKeys&&s.prev2Keys&&consecutive&&s.frame>=frame-1){let n=0,mx=0;for(let i=0;i<pos.length;i++){const dj=pos[i].clone().sub(s.prevKeys[i].clone().multiplyScalar(2)).add(s.prev2Keys[i]).length();mx=Math.max(mx,dj);if(dj>JUMP)n++}
    if(n>=NEED&&s.prevQ){stats.pops++;stats.maxJump=Math.max(stats.maxJump,mx);s.dur=Math.max(DURATION,Math.min(.7,.18+.16*mx));s.blending=true;s.t=0;s.from={q:s.prevQ.map(q=>q.clone()),p:s.prevP.map(p=>p.clone())}}}
   const blendAlpha=meleeAlpha??(meleeSkeletons.has(sk.uuid)?tailAlpha:null);
   const items=blendAlpha!=null||s.blending?carried(o):[];
   if(blendAlpha!=null&&!s.blending&&s.prevQ&&consecutive){stats.meleeFrames++;
    s.live={bones,q:bones.map(b=>b.quaternion.clone()),e:bones.map(b=>b.rotation.clone()),p:bones.map(b=>b.position.clone())};
    for(let i=0;i<bones.length;i++){const b=bones[i];b.quaternion.copy(s.prevQ[i]).slerp(s.live.q[i],blendAlpha);b.position.copy(s.prevP[i]).lerp(s.live.p[i],blendAlpha)}}
   if(s.blending){s.t+=dt;const k=ease(s.t/s.dur);
    s.live={bones,q:bones.map(b=>b.quaternion.clone()),e:bones.map(b=>b.rotation.clone()),p:bones.map(b=>b.position.clone())}; /* the rig's own pose, put back by restore() before the next frame so the rig never feeds on the blend */
    for(let i=0;i<bones.length;i++){const b=bones[i];b.quaternion.copy(s.from.q[i]).slerp(s.live.q[i],k);b.position.copy(s.from.p[i]).lerp(s.live.p[i],k)}
    if(s.t>=s.dur){s.blending=false;s.from=null}}
   if(s.live&&items.length){carry(top,items);s.live.items=items}
   s.prev2Keys=s.prevKeys;s.prevKeys=pos;s.prevQ=bones.map(b=>b.quaternion.clone());s.prevP=bones.map(b=>b.position.clone());s.frame=frame});
 }
 function restore(){for(const s of state.values())if(s.live){const L=s.live;for(let i=0;i<L.bones.length;i++){L.bones[i].quaternion.copy(L.q[i]);L.bones[i].rotation.copy(L.e[i]);L.bones[i].position.copy(L.p[i])}
  for(const k of L.items||[]){k.item.position.copy(k.p);k.item.quaternion.copy(k.q);k.item.scale.copy(k.s)} /* the Euler angles too: writing only the quaternion re-derives them (a half-turn about Y becomes x=180,y=0,z=180) and the rig, which sets only rotation.x and .z on its wrapper groups, then lost the half-turn: the body stood 180 deg from its base */s.live=null}}
 root.PoseDamper={run,restore,stats,state,reset(){state.clear()}};
})(typeof globalThis!=='undefined'?globalThis:this);
