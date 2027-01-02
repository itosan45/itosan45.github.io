/* Shared absolute key poses for the skeleton, blade contact and cockpit weapon. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MeleeMotion=api})(typeof window!=='undefined'?window:globalThis,()=>{
 'use strict';
 const choreography=typeof module==='object'&&module.exports?require('./melee-choreography.js'):globalThis.MeleeChoreography;
 const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t,vector=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
 const chassisCadence={grendel:{4:.48,5:.58},standard:{4:.38,5:.48},support:{4:.43,5:.5},kestrel:{4:.32,5:.34},bastion:{4:.55,5:.62},lynx:{4:.36,5:.44},reclaimed:{4:.4,5:.46},legion:{4:.42,5:.45},ace:{5:.46},ground_ace:{5:.5},space_heavy:{5:.62},carlo:{5:.4}};
 const guardTargets={mole:[-2.8,6.3,-1.8],juggernaut:[-2.6,6.4,-1.8],ace:[-2.65,6.4,-1.8],standard:[-2.2,5.6,-1.1],kestrel:[-1.9,7.0,-.8],support:[-1.65,6.15,-1.5],bastion:[-2.8,6.3,-1.8],lynx:[-1.45,6.3,-1.35],reclaimed:[-2.25,5.6,-1.1],legion:[-1.8,5.8,-1.2]};
 function motionIdentity(unit){return unit.motionIdentity||(unit.frame==='standard'&&unit.enemy?(unit.isAce?'ace':'legion'):unit.frame)}
 // Hand-tuning layer used by the action viewer's editor: per frame:weapon overrides of the numbers that decide reach and pace.
 const tuning={},TUNABLE=['spacing','followSpacing','duration','penetration','followHold'];
 function profile(frame,weapon,variant=null,paired=false){const p=baseProfile(frame,weapon,variant,paired),o=tuning[frame+':'+weapon];return o?Object.assign({},p,o):p}
 function setTuning(key,values){const o={};for(const k of TUNABLE)if(Number.isFinite(values?.[k]))o[k]=values[k];if(Object.keys(o).length)tuning[key]=o;else delete tuning[key]}
 function getTuning(){return JSON.parse(JSON.stringify(tuning))}
 function clearTuning(key){if(key)delete tuning[key];else for(const k of Object.keys(tuning))delete tuning[k]}
 function baseProfile(frame,weapon,variant=null,paired=false){
  if(weapon!==4)variant=null;
  // 2026-11-08 user: "槍だから腰を落として3発目は突き刺す→のけぞる ダウン". The beam lance shares the long axe's two-hand grip and its first
  // two cuts, crouches lower throughout, and adds a third strike: a low lunging thrust that arches the enemy back before it goes down.
  const lance=variant==='beam_spear';if(lance)variant='long_axe';
  const aceFrame=['ace','ground_ace','space_heavy','juggernaut','carlo'].includes(frame),dual=!!paired&&[4,5].includes(weapon)&&!['long_axe','machete','pile_bunker'].includes(variant),grendelAxe=frame==='grendel'&&variant==='long_axe',strikes=lance||dual||frame==='kestrel'||aceFrame||grendelAxe?3:2;
  const style=variant==='pile_bunker'?'drive':variant==='long_axe'?'axe':variant==='machete'?'machete':['bastion','grendel'].includes(frame)?'heavy':frame==='mole'&&weapon===4?'drive':weapon===5?'saber':frame==='kestrel'?'quick':aceFrame?'ace':'knife';

  const baseInterval=style==='quick'?.32:style==='heavy'?.55:style==='drive'?(frame==='bastion'?.66:.55):style==='axe'?.76:style==='machete'?.42:weapon===5?.48:.38;
  const interval=['axe','machete','drive'].includes(style)?baseInterval:(chassisCadence[frame]?.[weapon]??baseInterval);
  // An offset axial weapon needs room to enter the armor during its active
  // stroke; closing to knife spacing puts the stake behind a floating target.
  const driveSpacing=frame==='grendel'?5.55:['mole','kestrel','lynx'].includes(frame)?4.4:4.1;
  // Keep the compact Kestrel inside its shorter third-cut reach. Heavy rigs
  // need the larger gap so the offset head crosses armor instead of passing behind it.
  // Visible long axes are sized to 65% of fitted body height; keep approach
  // consistent with the shortened blade. Beam spears retain their own spacing.
  const axeSpacing=6,lanceSpacing=8.8,knife=weapon===4&&(!variant||variant==='knife');
  return {frame,strikes,dual,weapon,variant,lance,style,airFollowDrop:frame==='kestrel'&&weapon===4&&dual?1.75:0,braced:frame==='bastion',spacing:lance?lanceSpacing:style==='drive'?driveSpacing:style==='axe'?axeSpacing:weapon===5?5.5:style==='machete'?3.5:knife?(style==='quick'?5.3:5.8):style==='quick'?4.6:5.5/* knife-lengthen: approach spacing follows the longer blade (was quick 4.6 / others 5.5) */,followHold:style==='axe'?.72:.66,followSpacing:lance?lanceSpacing:grendelAxe?axeSpacing:frame==='grendel'&&knife?(dual?4.85:5.1):lance?axeSpacing:weapon===5?5.2:style==='machete'?3.5:style==='drive'?driveSpacing:style==='axe'?axeSpacing:knife?5.1:4/* knife-lengthen: stop 4.0->5.1m = the 5.03-5.28m lower bound for a large-radius target, reached by the lengthened blade instead of sinking the hand into the torso */,penetration:style==='drive'?.18:style==='axe'||style==='machete'?.25:weapon===5?.7:.55,duration:(lance?.60:interval)*strikes*(dual?.88:1)+(style==='heavy'?.14:0),heavy:style==='heavy',bunker:style==='drive'}
 }
 // Spherical interpolation avoids a near-zero vector flipping a blade mid-cut.
 const normalize=a=>{const length=Math.hypot(...a)||1;return a.map(v=>v/length)};
 function direction(a,b,t){a=normalize(a);b=normalize(b);const dot=Math.max(-1,Math.min(1,a.reduce((v,n,i)=>v+n*b[i],0)));if(dot>.999)return normalize(vector(a,b,t));const angle=Math.acos(dot),sin=Math.sin(angle);return a.map((v,i)=>(v*Math.sin((1-t)*angle)+b[i]*Math.sin(t*angle))/sin)}
 const guard={hand:[1.45,6.65,-2],direction:[.12,.8,-.6],twist:0,lean:0,plant:0};
 function sample(profile,t){
  t=clamp(t);const strike=Math.min(profile.strikes-1,Math.floor(t*profile.strikes)),p=t===1?1:t*profile.strikes-strike,reverse=!profile.dual&&strike%2===1,overhead=strike===2,style=profile.style||'knife';
  let ready=guard,wind,cut,end=null,follow=null,windEnd=.32,cutEnd=null,activeStart=.36,activeEnd=.76,recoverStart=.74;
  if(style==='drive'){
   // Reference mechanism stays on one axis; all timing here is original game design.
   // The hand drives the housing, while stroke animates only the independent stake.
   ready={hand:[.9,6.05,-1.7],direction:[0,0,-1],twist:0,lean:0,plant:0};
   wind={hand:[.9,5.8,-.55],direction:[0,0,-1],twist:-.08,lean:-.16,plant:.65};
   cut={hand:[.9,5.9,profile.braced?-3.3:-3.55],direction:[0,0,-1],twist:.10,lean:profile.braced?.32:.42,plant:1};windEnd=.38;activeStart=.43;activeEnd=.72;recoverStart=.70;
  }else if(style==='axe'){
   // First: descending diagonal from the right shoulder to the opposite hip.
   // Second: regrip at waist height and sweep the blade across the full front arc.
   ready={hand:[1.5,5.8,-.7],direction:[-.1,.85,-.5],twist:0,lean:0,plant:0};
   wind=reverse?{hand:[-2.5,5.65,-.65],direction:[-.9,.12,-.4],twist:-.9,lean:-.12,plant:.55}:{hand:[2.25,8,-.75],direction:[.45,.85,-.25],twist:.7,lean:-.18,plant:.55};
   cut=reverse?{hand:[.4,5.45,-2.3],direction:[.95,-.08,-.3],twist:.25,lean:.24,plant:1}:{hand:[-.45,5.45,-2.3],direction:[-.4,-.72,-.55],twist:-.7,lean:.3,plant:1};
   follow=reverse?{hand:[2.45,5.2,-1.7],direction:[.88,-.12,-.46],twist:.85,lean:.3,plant:1}:{hand:[-1.5,4.05,-1.8],direction:[-.65,-.65,-.4],twist:-.85,lean:.36,plant:1};
   windEnd=.56;cutEnd=.72;activeStart=.59;activeEnd=reverse?.75:.69;recoverStart=.81;
  }else if(style==='machete'){
   wind={hand:reverse?[-1.75,7.6,.2]:[2.1,7.8,.3],direction:reverse?[-.55,.78,.15]:[.55,.78,.15],twist:reverse?-.42:.42,lean:-.1,plant:.4};
   cut={hand:reverse?[1.3,4.8,-2.85]:[-.95,4.7,-2.85],direction:reverse?[.35,-.72,-.6]:[-.35,-.72,-.6],twist:reverse?.55:-.55,lean:.28,plant:1};windEnd=.35;activeStart=.40;activeEnd=.70;recoverStart=.68;
  }else if(style==='knife'){
   // Short combat knives work from a compact low guard. Each cut is driven by a
   // planted forward step and hip turn; the hand never winds up like a saber.
   ready={hand:[1.18,4.72,-.35],direction:[-.18,.10,.98],twist:0,lean:.04,plant:0};
   wind=reverse
    ?{hand:[-1.42,6.35,.32],direction:[-.62,.28,.68],twist:-.38,lean:-.06,plant:.42}
    :{hand:[2.05,7.7,.5],direction:[.5,.75,.45],twist:.55,lean:-.12,plant:.42};
   cut=reverse
    ?{hand:[1.08,6.15,profile.dual?-2.75:-3.25],direction:[.62,.02,-.78],twist:.52,lean:-.24,plant:1}
    :{hand:[-1.05,5.75,profile.dual?-2.75:-3.3],direction:[-.66,-.42,-.62],twist:-.75,lean:-.28,plant:1};
   follow=reverse
    ?{hand:[1.34,5.85,-2.15],direction:[.28,-.22,-.93],twist:.22,lean:-.12,plant:.78}
    :{hand:[-.34,5.85,-2.15],direction:[-.32,-.18,-.93],twist:-.24,lean:-.12,plant:.78};
   windEnd=.22;cutEnd=.72;activeStart=.28;activeEnd=.78;recoverStart=.82;
  }else if(style==='heavy'){
   // Bastion commits its mass to a high, planted overhead cleave.
   wind={hand:[1.15,9.4,.85],direction:[.08,.98,.22],twist:.38,lean:-.24,plant:.55};
   cut={hand:[1.05,3.7,-3.8],direction:[-.28,-.72,-.69],twist:-.78,lean:.38,plant:1};windEnd=.40;activeStart=.44;activeEnd=.70;recoverStart=.68;
  }else{
   const wide=style==='saber'?1.05:style==='ace'?.62:style==='quick'?.12:0;
   wind={hand:overhead?[.8,9,.45]:reverse?[-1.4-wide,4.9,.3]:[2.6+wide,8.1,.65],direction:overhead?[.1,.92,.4]:reverse?[-.85,-.3,.4]:[.8,.55,.3],twist:reverse?-.52:.55,lean:-.08,plant:.28};
   cut={hand:overhead?[.6,5.6,-3.1]:reverse?[2.6+wide,6.2,-3.1]:[-1.4-wide,5.4,-3.1],direction:overhead?[-.12,-.7,-.72]:reverse?[.7,.1,-1]:[-.7,-.5,-.8],twist:reverse?.62:-.62,lean:.18,plant:1};
   if(style==='saber'){windEnd=.30;activeStart=.34;activeEnd=.78;recoverStart=.75;cut.twist*=1.25;wind.twist*=1.2}
   if(style==='quick'){windEnd=.24;activeStart=.30;activeEnd=.70;recoverStart=.68;cut.lean=.24}
   if(style==='ace'){windEnd=.28;activeStart=.33;activeEnd=.75;recoverStart=.72;cut.twist*=1.12}
  }
  // The finisher opens outside, then draws both blades inward in front of the chest.
  if(profile.dual&&overhead){
   ready={...ready,hand:[1.6,6.1,-1.4]};
   wind={hand:[2.25,7.15,-1.6],direction:[.7,.65,-.3],twist:.12,lean:-.04,plant:.45};
   cut={hand:[1.05,6.05,-3.0],direction:[-.9,-.3,-.3],twist:0,lean:style==='knife'?-.22:.18,plant:1};
   follow={hand:[.95,5.65,-2.8],direction:[-.9,-.3,-.3],twist:0,lean:style==='knife'?-.16:.12,plant:.8};
   windEnd=.30;cutEnd=.64;recoverStart=.82;
  }
  const authored=choreography?.resolve(profile.frame,profile.weapon,profile.variant,profile.dual,strike);
  if(authored){({ready,wind,cut,end,follow,windEnd,cutEnd,recoverStart,activeStart,activeEnd}=authored)}
  // 2026-12-13 user: ためはいのまま、ふりははやく (keep the wind-up, speed only the cut).
  // Lance strikes run 0.60s (was 0.66s): wind stays 0.330s, cut 0.132s -> 0.073s (-45%),
  // follow/recover keep their old lengths. Fractions below are those seconds / 0.60.
  // The active window tracks the faster cut (0.360-0.470s); spacing/damage are unchanged.
  if(profile.lance&&strike<2){windEnd=.55;cutEnd=.6717;recoverStart=.8477;activeStart=.60;activeEnd=.7833}
  const recoveryMid=recoverStart+(1-recoverStart)*.55,recovery=authored?.recover;
  const phase=p<windEnd?[ready,wind,smooth(p/windEnd)]:follow&&p<cutEnd?[wind,cut,smooth((p-windEnd)/(cutEnd-windEnd))]:p<recoverStart?follow?[cut,follow,smooth((p-cutEnd)/(recoverStart-cutEnd))]:[wind,cut,smooth((p-windEnd)/(recoverStart-windEnd))]:recovery?(p<recoveryMid?[follow||cut,recovery,smooth((p-recoverStart)/(recoveryMid-recoverStart))]:[recovery,end||ready,smooth((p-recoveryMid)/(1-recoveryMid))]):[follow||cut,end||ready,smooth((p-recoverStart)/(1-recoverStart))];
  const [a,b,w]=phase,plant=mix(a.plant,b.plant,w),lead=reverse?-1:1,heavy=style==='heavy'||style==='axe',drive=style==='drive',shortBlade=style==='knife';
  // Keep each kneecap tracking the planted foot: lateral hip splay and yaw are
  // small, so the knee does not turn across the toe line during the lunge.
  const front=[-(heavy?.62:drive?.50:shortBlade?.52:.43)*plant,-lead*.018*plant,-lead*(shortBlade?.035:.07)*plant],rear=[(heavy?.12:shortBlade?.38:.26)*plant,lead*.018*plant,lead*(shortBlade?.035:.07)*plant];
  const stepLanding=Math.min(cutEnd??recoverStart,.64),stepLift=p<stepLanding?Math.sin(Math.PI*p/stepLanding):p>recoverStart&&p<1?Math.sin(Math.PI*(p-recoverStart)/(1-recoverStart)):0;
  const leadAnkle=mix(0,.035,plant)-.14*stepLift,rearAnkle=mix(0,-.16,plant)+.10*stepLift,leadToe=mix(0,-.06,plant)+.10*stepLift,rearToe=.035*plant;
  const stance={leftHip:lead>0?front:rear,rightHip:lead>0?rear:front,leftKnee:(lead>0?(shortBlade?.96:.55):(shortBlade?.06:.28))*plant+(lead>0?stepLift*1.35:0),rightKnee:(lead>0?(shortBlade?.06:.28):(shortBlade?.96:.55))*plant+(lead<0?stepLift*1.35:0),leftAnkle:lead>0?leadAnkle:rearAnkle,rightAnkle:lead>0?rearAnkle:leadAnkle,leftToe:lead>0?leadToe:rearToe,rightToe:lead>0?rearToe:leadToe,leadLift:stepLift,counterArm:drive?-.40*plant:lead*(heavy?.30:.18)*plant};
  const stroke=drive&&p>=.52&&p<=.92?(.55*smooth((p-.52)/.05)+.45*smooth((p-.66)/.05))*(1-smooth((p-.80)/.12)):0;

  const counterGuard=(!['long_axe','machete'].includes(profile.variant)||profile.frame==='juggernaut')&&guardTargets[profile.frame]?{guardPose:true,hand:guardTargets[profile.frame].slice(),elbowPole:[-1,-.2,0],direction:[-.2,.75,-.6]}:null;
  const armExtension=profile.weapon===5?(p<windEnd?(!profile.dual&&strike===1?1:smooth((p-windEnd*.6)/(windEnd*.4))):p>Math.max(recoverStart,activeEnd)&&!(strike===0&&!profile.dual)?1-smooth((p-Math.max(recoverStart,activeEnd))/(1-Math.max(recoverStart,activeEnd))):1):0;
  const result={guardBlend:profile.weapon===5&&profile.frame!=='grendel'?smooth((p-recoverStart)/(1-recoverStart)):0,airElbowPole:authored?.airElbowPole?.slice(),airArmLane:authored?.airArmLane,elbowPole:authored?.elbowPole?.slice(),armLane:authored?.armLane,armExtension,strike,strikePhase:p,stroke,style,attackPhase:p<windEnd?'wind':p<(cutEnd??recoverStart)?'cut':p<recoverStart?'follow':'recovery',counterGuard,footwork:authored?.stance,offhandDepth:authored?.leftReach?-authored.leftReach*plant:authored?.channels?-.3*plant:0,cutType:authored?.cutType||(style==='axe'?(reverse?'horizontal':'diagonal'):drive?'thrust':heavy||overhead?'overhead':reverse?'rising':'diagonal'),stance,bodyDrop:authored?authored.stance.drop*plant:style==='knife'?.55*plant:0,active:p>=activeStart&&p<=activeEnd,hand:vector(a.hand,b.hand,w),direction:drive?[0,0,-1]:direction(a.direction,b.direction,w),twist:mix(a.twist,b.twist,w),lean:mix(a.lean,b.lean,w),plant:mix(a.plant,b.plant,w),pole:vector([1,1,.3],style==='drive'?[0,1,0]:reverse?[-1,1,0]:[1,1,.3],p<windEnd?smooth(p/windEnd):p>recoverStart?1-smooth((p-recoverStart)/(1-recoverStart)):1)};
  if(authored?.shaftEnvelope){const [minX,maxX,minY,maxY,depth]=authored.shaftEnvelope;result.hand[0]=Math.max(minX,Math.min(maxX,result.hand[0]));result.hand[1]=Math.max(minY,Math.min(maxY,result.hand[1]));result.hand[2]=Math.min(result.hand[2],-depth);result.twist=Math.max(-.25,Math.min(.25,result.twist));result.supportPole=authored.supportPole.slice();result.airGripLift=authored.airGripLift||0;}
  // Move the rigid grip clear before the return sweep turns its shaft across the chest.
  if(profile.variant==='long_axe'&&strike===1){
   if(profile.frame==='bastion')result.hand[0]-=1.5*smooth(Math.max(0,-result.direction[0])/.6);
   if(profile.frame==='mole'){const setup=smooth(p/.12)*(1-smooth((p-.5)/.2));result.hand[0]-=2*setup;result.hand[1]+=(7.4-result.hand[1])*setup;}
  }
  if(authored?.channels){const key=p=>p===ready?'ready':p===wind?'wind':p===cut?'cut':p===end?'end':p===recovery?'recover':'follow',left=authored.channels.left,la=left[key(a)],lb=left[key(b)];result.authoredLeft={...result,hand:vector(la.hand,lb.hand,w),direction:direction(la.direction,lb.direction,w),twist:mix(la.twist,lb.twist,w),offhandDepth:0};}
  // The torso follows the active left shoulder on the second paired cut.
  // Hand mirroring alone leaves that shoulder behind the chest.
  if(profile.dual&&strike===1)result.twist*=-1;
  if(profile.lance)lanceStrike(result,strike,p,profile.frame);
  if(style==='knife'&&profile.frame==='standard'&&!profile.dual&&strike===1)knifeThrust(result,p);
  return result;
 }
 // Lance: every strike sinks the hips; the third pulls the shaft back low beside the hip and drives it straight forward at chest height.
 function lanceStrike(result,strike,p,frame){
  result.bodyDrop=Math.max(result.bodyDrop||0,.75*result.plant);result.lean=Math.max(result.lean,.18*result.plant);
  if(strike!==2){if(frame==='reclaimed'&&strike===0&&p>=.5&&p<=.7){const cut=choreography.resolve(frame,4,'long_axe',false,0);result.direction=direction(cut.wind.direction,cut.cut.direction,smooth((p-.5)/.14));}if(frame==='mole'&&strike===1)result.hand[1]-=1.2*smooth(p/.35)*(1-smooth((p-.82)/.18));return;}
  // Same rule for the thrust: pull-back stays 0.224s, drive 0.106s -> 0.058s (-45%),
  // hold keeps its length. Fractions are those seconds / 0.60s per strike.
  const wind=.374,drive=.4708,hold=.7348,back=smooth(p/wind)*(1-smooth((p-wind)/(drive-wind))),thrust=smooth((p-wind)/(drive-wind))*(1-smooth((p-hold)/(1-hold)));
  const rest=frame==='grendel'?[3.645,4.455,.689]:[1.5,5.8,-.7],pulled=frame==='grendel'?[3.7,5.8,-.6]:[1.35,5.0,.4],lunge=frame==='grendel'?[2.6,6,-3.3]:[.55,5.75,-4.6],base=vector(rest,pulled,back),hand=vector(base,lunge,thrust);
  const plant=Math.max(smooth(p/.2)*(1-smooth((p-.86)/.14)),0);
  Object.assign(result,{hand,direction:normalize(vector(frame==='grendel'?[.66,-.68,-.3]:[.1,.55,-.83],[0,-.04,-1],Math.max(back,thrust))),twist:.25*back-.15*thrust,lean:-.12*back+.5*thrust,plant,bodyDrop:1.15*plant,cutType:'thrust',active:p>=wind+.04&&p<=hold,attackPhase:p<wind?'wind':p<hold?'cut':'recovery',lanceThrust:thrust});
 }
 // 2026-12-19 user (actions were too plain; clear thrusts and big swings, impact first): the standard knife's second strike
 // is a lance-style thrust. The knife is pulled back low beside the hip and held, driven straight out at chest height,
 // and held out before the recovery. The active window is this profile's own drive-and-hold, not a remapped phase.
 function knifeThrust(result,p){
  const wind=.40,drive=.48,hold=.72,back=smooth(p/(wind-.08))*(1-smooth((p-wind)/(drive-wind))),thrust=smooth((p-wind)/(drive-wind))*(1-smooth((p-hold)/(1-hold)));
  const rest=[2.2,5.6,-1.1],pulled=[1.45,4.85,.55],lunge=[.35,6.05,-4.3],hand=vector(vector(rest,pulled,back),lunge,thrust);
  const plant=Math.max(smooth(p/.22)*(1-smooth((p-.86)/.14)),0);
  Object.assign(result,{hand,direction:normalize(vector([.12,.3,-.95],[0,-.03,-1],thrust)),twist:.42*back-.22*thrust,lean:-.16*back+.55*thrust,plant,bodyDrop:Math.max(result.bodyDrop||0,.95*plant),cutType:'thrust',active:p>=wind+.04&&p<=hold+.02,attackPhase:p<wind?'wind':p<hold?'cut':'recovery',knifeThrust:thrust});
 }
 // The idle hand returns to the same ready grip before roles exchange.
 // A fixed low guard used to teleport the forearm at each paired strike boundary.
 function pairedGuard(profile,t){
  const ready=sample(profile,0),authored=choreography?.resolve(profile.frame,profile.weapon,profile.variant,true,0)?.guard;
  const result={...ready,...(authored||{hand:[1.8,5.5,-1.1],direction:[.2,.75,-.63]}),guardPose:true,armExtension:0,plant:0,bodyDrop:0,twist:0,lean:0,offhandDepth:0};
  if(profile.frame==='grendel'){const w=smooth(t*profile.strikes/.3);result.guardPose=false;result.guardBlend=w;result.hand=vector([3.645,4.455,.689],result.hand,w);result.direction=direction(profile.weapon===4?[.24,-.97,-.05]:[.66,-.68,-.3],result.direction,w)}
  return result;
 }
 function pairedArmPose(profile,t,side='Right'){
  const swing=sample(profile,t);if(!profile.dual)return side==='Left'?mirrorPose(swing):swing;
  if(side==='Right')return swing.strike===1?pairedGuard(profile,t):swing;
  return swing.strike===0?mirrorPose(pairedGuard(profile,t)):(swing.authoredLeft||mirrorPose(swing));
 }
 // A wide, short-armed chassis presents its striking shoulder to the target
 // rather than stretching the wrist across the cockpit. Blend the waist yaw
 // during windup, exchange shoulders for the left cut, and recover to centre.
 function waistYaw(profile,t){
  if(profile.frame!=='grendel'||profile.weapon!==4||!['knife',null,undefined].includes(profile.variant))return 0;
  const f=clamp(t)*profile.strikes,strike=Math.min(profile.strikes-1,Math.floor(f)),p=t===1?1:f-strike,want=profile.dual&&strike===1?-.3:.3,previous=strike===0?0:profile.dual&&strike===2?-.3:.3;
  return mix(previous,want,smooth(p/.32))*(strike===profile.strikes-1?1-smooth((p-.82)/.18):1);
 }
 function openingProgress(profile,t){return clamp(clamp(t)*profile.strikes/.32)}
 function openingBoost(profile,t){const p=clamp(t)*profile.strikes;const span=profile.bunker?.55:.4;return p<span?Math.sin(Math.PI*p/span):0}
 function driveDistance(profile,t){
  if(profile.frame!=='kestrel'||profile.weapon!==4||profile.dual||['long_axe','machete','pile_bunker'].includes(profile.variant))return 0;
  return 1.3*smooth((clamp(t)*profile.strikes-2-.18)/.42);
 }
 function strikeHands(profile,strike){return !profile.dual||strike===0?['right']:strike===1?['left']:['right','left']}
 function mirrorPose(pose){return {...pose,hand:[-pose.hand[0],pose.hand[1],pose.hand[2]+(pose.offhandDepth||0)],offhandDepth:-(pose.offhandDepth||0),direction:[-pose.direction[0],pose.direction[1],pose.direction[2]],pole:[-pose.pole[0],pose.pole[1],pose.pole[2]],twist:-pose.twist,stance:pose.stance?{...pose.stance,leftAnkle:pose.stance.rightAnkle,rightAnkle:pose.stance.leftAnkle,leftToe:pose.stance.rightToe,rightToe:pose.stance.leftToe,leftHip:[...pose.stance.rightHip],rightHip:[...pose.stance.leftHip],leftKnee:pose.stance.rightKnee,rightKnee:pose.stance.leftKnee,counterArm:-pose.stance.counterArm}:undefined}}
 // Low knife carry and an outward high saber guard are distinct from attack keyframes.
 // Hands are staggered, elbows stay outside the torso, and gait sway remains small.
 function travel(frame,weapon,input={}){
  const heavy=['bastion','grendel'].includes(frame),quick=frame==='kestrel',saber=weapon===5,variant=input.variant,twoHanded=['long_axe','machete'].includes(variant),boost=clamp(input.boost||0),forward=Math.max(-1,Math.min(1,input.forward||0)),strafe=Math.max(-1,Math.min(1,input.strafe||0)),sway=Math.sin((input.phase||0)*6)*.065*(1-boost),width=heavy?2.55:quick?2.05:2.25;
  // A full-length axe cannot use the tip-down knife carry: its head would be
  // several metres below the feet. Carry across the left side with the head up;
  // the weapon mount derives the actual second grip from the rigid shaft.
  if(variant==='long_axe'&&frame!=='grendel'){
   const hand=[1.55+(heavy?.1:0)+strafe*.06,4.9+sway,-.95-forward*.12+boost*.12],direction=normalize([-.86,.42-boost*.14,-.28-boost*.08]);
   return{Right:{hand,direction,pole:[1,-.4,.1],supportPole:[.7,-.8,-.35],carryElbowBlend:1,twist:0,lean:0,plant:0},Left:{hand:[-.05,5.4-sway,-1.3],direction,pole:[-1,-.4,.1],twist:0,lean:0,plant:0}};
  }
  const result={};for(const [side,sign] of [['Right',1],['Left',-1]]){
   const hand=twoHanded
    ?side==='Right'?[1.28+Math.max(-.08,strafe*.06),5.05+sway,-.82-forward*.16+boost*.35]:[-.08-Math.max(-.08,strafe*.06),5.42-sway,-.68-forward*.12+boost*.35]
    :[sign*(width+Math.abs(strafe)*.12),(saber?5.8:4.7)+(sign===1?.18:-.12)+sway*sign,-.85-forward*.3+(sign===1?-.25:.3)+boost*.45];
   result[side]={hand,direction:normalize(saber?[sign*.5,.78,-.32-boost*.25]:[sign*.28,-.64,-.72+boost*.2]),pole:[sign,.25,.55],twist:0,lean:0,plant:0};
  }return result;
 }
 function spaceAim(pose,pitch=0){const c=Math.cos(pitch),s=Math.sin(pitch),rotate=v=>[v[0],v[1]*c-v[2]*s,v[1]*s+v[2]*c],hand=pose.hand.slice();hand[1]-=5.4;const aimed=rotate(hand);aimed[1]+=5.4;return {...pose,hand:aimed,direction:rotate(pose.direction)};}
 // A quick recoil peak followed by a smooth recovery; offsets never accumulate.
 function reaction(hit,localDirection=[0,0,1]){
  const p=clamp((hit.elapsed||0)/Math.max(.001,hit.duration||.4)),rise=smooth(p/.18),fall=1-smooth((p-.18)/.82),weight=rise*fall*Math.max(0,Math.min(1.3,hit.strength||0))*(hit.guarded?.28:1),dir=normalize(localDirection),side=dir[0],back=dir[2],overhead=hit.cutType==='overhead',rising=hit.cutType==='rising',thrust=hit.cutType==='thrust';
  return {weight,bodyPitch:hit.space?-dir[1]*.34*weight:0,bodyRoll:hit.space?-side*.18*weight:0,pitch:(overhead?.43:rising?-.32:thrust?-.46*back:-.18*back)*(hit.space?.5:1)*weight,roll:-side*.34*weight,yaw:-side*.30*weight,hipsYaw:side*.16*weight,headPitch:(overhead?.20:-.16)*weight,leftKnee:(hit.space?.18:1)*(overhead?.48:.12+Math.max(0,-side)*.30)*weight,rightKnee:(hit.space?.18:1)*(overhead?.38:.12+Math.max(0,side)*.30)*weight,leftArm:(.18+Math.max(0,-side)*.24)*weight,rightArm:(.18+Math.max(0,side)*.24)*weight};
 }
 // Called only after contact has been confirmed. Durations are this game's tuning,
 // not measurements from reference footage; stop is action lock time, in seconds.
 function impactResponse({cutType='diagonal',finalStrike=false,guarded=false,space=false,boss=false,style='knife'}={}){
  const data={cutType,finalStrike:!!finalStrike,guarded:!!guarded,space:!!space,boss:!!boss,style};
  if(guarded)return {...data,kind:'guard',duration:.18,stop:.08,strength:.35};
  if(boss)return {...data,kind:'stagger',duration:.6,stop:.22,strength:1.25};
  if(finalStrike)return {...data,kind:'knockdown',duration:(space?1.4:1.7)+(cutType==='thrust'&&style==='axe'&&!space?.32:0),stop:.9,strength:1.3};
  return {...data,kind:'stagger',duration:.55,stop:.25,strength:1};
 }
 // Absolute pose offsets: positive tilt tips the whole body backward. Ground lift
 // is a negative pelvis drop; space lift is a local floating offset, never a floor.
 // impactNow describes the short landing window; consumers must edge-trigger FX.
 // A lance thrust lifts the chest and arches the machine back on its heels for a beat before it topples (のけぞる→ダウン).
 function knockdownPose(elapsed,space=false,opts=null){
  const arch=opts?.cutType==='thrust'&&opts?.style==='axe'&&!space?.32:0;
  if(arch){const t=elapsed||0;if(t<arch){const a=smooth(t/.12);return {tilt:.62*a,kneel:0,flail:.55*a,lift:0,done:false,impactNow:false,arching:true}}
   const rest=baseKnockdown(t-arch,space);rest.tilt=Math.max(rest.tilt,.62*(1-smooth((t-arch)/.5)));return rest}
  return baseKnockdown(elapsed,space);
 }
 function baseKnockdown(elapsed,space=false){
  if(!space){const t=Math.max(0,Math.min(2.25,elapsed||0));
   const fall=smooth(t/.48),roll=smooth((t-1.0)/.45),kneelP=smooth((t-1.15)/.5),stand=smooth((t-1.8)/.45);
   return {tilt:1.25*fall*(1-smooth((t-1.15)/.65)),roll:.85*roll*(1-kneelP),kneel:Math.max(.68*smooth(t/.15)*(1-.55*smooth((t-.18)/.30))*(1-roll),kneelP*(1-stand)),getup:kneelP*(1-stand),flail:.8*smooth(t/.20)*(1-roll),lift:-.95*smooth(t/.22)*(1-kneelP),done:t>=2.25,impactNow:t>=.43&&t<.49}}
  const duration=space?1.4:1.7,t=Math.max(0,Math.min(duration,elapsed||0));
  const fall=smooth(t/(space?.43:.48)),recover=smooth((t-(space?.83:1.05))/(space?.57:.65)),weight=fall*(1-recover);
  const kneel=space?0:.68*smooth(t/.15)*(1-.55*smooth((t-.18)/.30))*(1-recover)+.24*recover*(1-recover);
  return {tilt:(space?1.35:1.25)*weight,kneel,flail:.8*smooth(t/.20)*(1-recover),lift:(space?.8*weight:-.95*smooth(t/.22)*(1-recover))||0,done:t>=duration,impactNow:!space&&t>=.43&&t<.49};
 }
 function wreckPose(elapsed){const t=smooth((elapsed||0)/.18);return {tilt:.08+.16*t,roll:1.18*t,kneel:0,flail:.35+.4*t,sprawl:t,lift:0,done:t>=1}}
 return {motionIdentity,profile,setTuning,getTuning,clearTuning,TUNABLE,sample,pairedGuard,pairedArmPose,waistYaw,openingProgress,openingBoost,driveDistance,strikeHands,mirrorPose,travel,reaction,spaceAim,impactResponse,knockdownPose,wreckPose};
});
