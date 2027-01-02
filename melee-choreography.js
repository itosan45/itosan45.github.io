/* Proposed authored targets, not visually accepted animation. References and limits:
 * docs/design/2026-11-05-melee-reference-matrix.md. Visual acceptance is recorded separately. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MeleeChoreography=api;})(typeof globalThis==='undefined'?this:globalThis,()=>{
 'use strict';
 const pose=(hand,direction,twist=0,lean=0,plant=0)=>({hand:hand.slice(),direction:direction.slice(),twist,lean,plant});
 const copy=p=>pose(p.hand,p.direction,p.twist,p.lean,p.plant);
 // Each row is independently authored ready / wind / contact / follow hand targets.
 // Weapon rows deliberately change the trajectory plane, guard and follow endpoint.
 const blades={
 grendel:{knife:[[3.55,5.7,-1.7],[3.9,6.15,-2.2],[2.1,5.7,-3.25],[3.1,5.55,-2.8]],saber:[[3.5,6.5,-1.5],[4.15,8.1,-.2],[1.9,6.1,-2.7],[1.5,5.8,-2.1]]},
 standard:{knife:[[2.2,5.6,-1.1],[3.6,8.6,.7],[-1.4,5,-3.4],[-2.5,3.9,-1.6]],saber:[[1.7,6.4,-1.2],[3,8,.35],[-1.8,5.2,-3],[1.65,5.65,-3.1]]},
 support:{knife:[[2.35,6.2,-1.6],[2.4,6.3,-1.6],[.9,6.1,-3.25],[1.1,6,-2]],saber:[[1.5,6.6,-1.3],[2,7,.05],[.4,6,-3.5],[1.8,6.35,-3]]},
 kestrel:{knife:[[2.25,5.55,-1.2],[2.8,6.1,-2.4],[-.65,5.9,-3],[-.9,5.3,-2.3]],saber:[[2.65,6.4,-1.6],[2.5,5.2,-1.8],[-1,7,-3],[-1.7,7.7,-1.9]]},
 bastion:{knife:[[2.85,6.3,-2.1],[3.1,7.1,-2.3],[1.2,5.6,-3.2],[2.25,5.9,-3]],saber:[[2.85,6.7,-2.1],[2.8,8.1,-2.4],[.8,4.4,-3.3],[1.5,5.3,-3.1]]},
 lynx:{knife:[[2.45,6.45,-2],[3.3,6.8,-2.8],[-.5,6.3,-2.9],[-1.1,6.2,-1.9]],saber:[[1.3,6.5,-1.7],[1.5,6.7,-.3],[1.1,6.6,-3.6],[.5,6.5,-2.7]]},
 reclaimed:{knife:[[2.4,5.8,-1.7],[2.8,5.1,-1.7],[-.45,6.8,-3.1],[-1.1,7.2,-2]],saber:[[2.75,6.2,-1.7],[2.9,4.9,-1.4],[-1.3,7.1,-3.2],[-2,7.6,-1.9]]},
 legion:{knife:[[2.4,5.9,-1.7],[2.6,6.8,-1.8],[.1,5.9,-3.3],[-.6,5.7,-2]],saber:[[2.6,6.7,-2],[2.8,7.7,-1.6],[-1.1,5.9,-3.2],[1.7,6,-3]]},
 ace:{saber:[[2.85,7.1,-2],[3,8.1,-1.7],[-1.5,5.7,-3.3],[1.9,6.15,-3.2]]},
 ground_ace:{saber:[[2.8,6.8,-3],[2.9,7.7,-3],[2,6.3,-2.9],[2.1,6.25,-3.1]]},
 space_heavy:{saber:[[2.2,6.7,-1.6],[3.3,7.3,.2],[-1.8,6.2,-3.6],[-2.7,6,-2.1]]},
 carlo:{saber:[[1.7,6.7,-1.4],[2.5,7.5,-.25],[-.9,6,-3.25],[-1.4,5.7,-2.3]]}
 };
 // Chassis-specific two-grip routes and axial drive positions, not blade scaling.
 const tools={
 grendel:{long_axe:[[3.5,6.2,-1.5],[4,7.9,-.2],[2.1,6.2,-2.5],[2.2,5.9,-2.6]],machete:[[3.5,6,-1.7],[3.9,7.5,-.4],[2.1,5.9,-3.1],[2.5,5.6,-2.8]],pile_bunker:[[3.5,6.1,-1.7],[3.8,6.2,-1.2],[3.5,6.1,-3],[3.5,6.1,-2.4]]},
 standard:{long_axe:[[1.5,5.8,-.7],[2.25,8,-.75],[-.45,5.45,-2.3],[-1.5,4.05,-1.8]],machete:[[1.4,5.9,-.7],[2.1,7.8,.3],[-.95,4.7,-2.85],[-1.4,4.1,-1.8]],pile_bunker:[[.9,6,-1.7],[1.15,5.35,.35],[.9,5.7,-4.05],[.9,5.8,-2.2]]},
 support:{long_axe:[[1.4,6,-.8],[1.8,7.6,-.4],[-.5,5.8,-2.5],[-1.1,5,-2]],machete:[[1.3,6.1,-1],[1.7,7,-.1],[.1,5.3,-2.9],[-.7,5,-2.3]],pile_bunker:[[1.1,6.2,-1.6],[1.1,6.15,-.65],[1.1,6.2,-3.1],[1.1,6.2,-2.1]]},
 kestrel:{long_axe:[[1.6,5.4,-.8],[2.2,7.4,-.25],[-.7,5.3,-2.8],[-1.5,4.6,-2]],machete:[[1.5,5,-.7],[1.9,6.7,.1],[-.7,5.1,-3.1],[-1.1,4.6,-2.1]],pile_bunker:[[.85,5.6,-1.8],[.85,5.3,-.7],[.85,5.7,-3.65],[.85,5.6,-2.3]]},
 bastion:{long_axe:[[1.7,6.2,-.6],[1.5,9,.4],[.4,4.4,-2.8],[.2,3.6,-2]],machete:[[1.6,6,-.6],[1.9,8.3,.2],[.4,4.8,-3],[0,4.2,-2.1]],pile_bunker:[[1.2,5.9,-1.6],[1.2,5.65,-.5],[1.2,5.9,-3.1],[1.2,5.9,-1.9]]},
 lynx:{long_axe:[[1.3,6.3,-.9],[2,7.6,-.1],[-.3,5.7,-2.7],[-1,5.3,-1.9]],machete:[[1.2,6.3,-.9],[1.7,7.3,.1],[-.2,5.6,-3],[ -.8,5.4,-2]],pile_bunker:[[1,6.6,-1.7],[1,6.5,-.7],[1,6.6,-3.2],[1,6.6,-2.4]]},
 reclaimed:{long_axe:[[1.6,5.2,-.7],[2.6,7.7,.15],[-.7,5,-2.8],[-1.7,4,-1.7]],machete:[[1.5,5.4,-.7],[2.2,7.2,.3],[-.6,4.9,-3.1],[-1.5,4.4,-2]],pile_bunker:[[.8,5.8,-1.5],[.8,5.45,-.4],[.8,5.8,-3.5],[.8,5.7,-2]]},
 mole:{long_axe:[[1.4,5,-.7],[2.3,7.3,.1],[-.6,4.9,-2.8],[-1.5,3.8,-1.9]],machete:[[1.2,5.2,-.8],[1.9,7,.1],[-.4,4.5,-3],[ -1.1,3.9,-2]],pile_bunker:[[2.5,6,-2],[2.6,6.15,-1.9],[2.4,5.75,-3.4],[2.45,5.8,-2.9]]},
 juggernaut:{long_axe:[[1.8,6.4,-2.3],[2.1,7.5,-2.5],[1.8,5.8,-2.8],[1.8,5.4,-2.5]]}
 };
 const weight={grendel:[.45,.75,1.25,.36,.24],standard:[.45,1,2,.5,.23],support:[.22,.55,1.3,.24,.12],kestrel:[.65,1.65,2.15,.64,.3],bastion:[.35,.55,1.6,.33,.22],lynx:[.18,.65,1.5,.27,.08],reclaimed:[.48,1.1,2.2,.59,.24],mole:[.7,1.2,2.4,.46,.32],legion:[.35,.85,1.8,.4,.18],ace:[.28,1.3,1.9,.7,.18],ground_ace:[.5,1.4,2.2,.75,.25],space_heavy:[0,0,0,.54,.12],carlo:[.45,1.8,2.2,.48,.2],juggernaut:[0,0,0,.8,.3]};
 // Explicit follow-up routes: wind / contact / follow, plus cut classification.
 // Fixed local grip metadata is unchanged; directions describe the blade axis
 // rotating with the wrist/forearm, never a remount from reverse to forward grip.
 const returns={
 grendel:{knife:[[3.1,5.55,-2.8],[2.05,6.0,-3.2],[3.8,5.8,-2.0],'horizontal'],saber:[[1.5,5.8,-2.1],[3.7,6.15,-2.8],[4.25,6.25,-1.4],'horizontal'],long_axe:[[2.2,5.9,-2.6],[3.7,6.2,-2.7],[4,6.3,-1.4],'horizontal'],machete:[[2.5,5.6,-2.8],[1.6,4.8,-3.5],[3.8,4.9,-2],'horizontal'],pile_bunker:[[3.5,6.1,-2.4],[3.5,6.1,-3],[3.6,6,-2.2],'thrust']},
 standard:{knife:[[2.6,5.8,-2.1],[1.1,6.4,-3],[1.6,6.7,-2],'rising'],saber:[[2.7,4.8,-1.5],[1.8,5.7,-3.1],[2.3,6.2,-1.8],'rising'],long_axe:[[-2.1,5.4,-.5],[.5,5.5,-2.7],[2.3,5.2,-1.8],'horizontal'],machete:[[-1.3,4.8,-.3],[1.2,6.1,-2.9],[1.8,6.5,-1.6],'rising'],pile_bunker:[[.9,5.65,-.65],[.9,6.15,-3.2],[.9,6.1,-1.9],'thrust']},
 support:{knife:[[1.15,6.2,-.5],[-.35,6.3,-2.8],[-.7,6.1,-1.8],'horizontal'],saber:[[1.8,7.1,-.1],[-.5,5.9,-3],[ -.9,5.5,-2.1],'diagonal'],long_axe:[[-1.2,5.9,-.5],[.25,6.15,-2.5],[1.6,6.3,-1.8],'horizontal'],machete:[[1.45,6.6,-.2],[.25,5.1,-2.8],[-.4,4.8,-2.1],'diagonal'],pile_bunker:[[1.1,6.4,-.8],[1.1,6.45,-3],[1.1,6.35,-2],'thrust']},
 kestrel:{knife:[[2.15,5.9,-1],[.95,5.7,-3.2],[1.65,5.65,-3],'diagonal'],saber:[[2.5,7.4,-2.3],[1.5,6.2,-3.25],[2.2,6,-3.1],'diagonal'],long_axe:[[-1.7,4.9,-.4],[.7,5.9,-2.9],[1.9,6.5,-1.9],'rising'],machete:[[-1.2,5.2,-.25],[1.1,5.9,-3],[1.65,6.2,-2.2],'rising'],pile_bunker:[[.85,5.6,-.6],[.85,6.05,-3.45],[.85,5.9,-2.2],'thrust']},
 bastion:{knife:[[2.8,6.1,-1.8],[.1,5.9,-2.9],[-.5,5.8,-2],'horizontal'],saber:[[3.1,6.1,-2.5],[-.65,6.1,-3.1],[-1.2,6.7,-2.3],'rising'],long_axe:[[-1.9,4.7,-.4],[.7,4.9,-2.6],[2.5,4.7,-1.7],'horizontal'],machete:[[1.8,7.5,-.1],[.3,4.6,-2.9],[.1,4,-2.2],'diagonal'],pile_bunker:[[1.2,5.4,-.65],[1.2,5.5,-3.25],[1.2,5.55,-1.85],'thrust']},
 lynx:{knife:[[1.7,6.6,-.25],[.25,5.7,-2.7],[-.45,5.4,-1.75],'diagonal'],saber:[[1.8,6.9,-.3],[-.6,6.65,-3.1],[-1.25,6.5,-2.2],'horizontal'],long_axe:[[-1.1,5.8,-.2],[.8,6.6,-2.55],[1.5,7,-1.8],'rising'],machete:[[1.6,7,-.2],[-.3,5.8,-2.6],[-.8,5.45,-1.85],'diagonal'],pile_bunker:[[1,6.2,-.9],[1,6.3,-3.05],[1,6.35,-2.2],'thrust']},
 reclaimed:{knife:[[2.75,6.85,-2.3],[.5,5.3,-3.2],[1.1,4.7,-2.2],'diagonal'],saber:[[-2.1,7.7,.1],[1.2,5.1,-3.3],[1.9,4.5,-1.9],'diagonal'],long_axe:[[-2,4.5,-.3],[.45,5.1,-3],[2.2,5.8,-1.9],'rising'],machete:[[-1.6,5.1,-.2],[.8,6.6,-2.85],[1.6,7,-1.9],'rising'],pile_bunker:[[.8,5.9,-.55],[.8,6.3,-3.3],[.8,6.15,-1.8],'thrust']},
 mole:{long_axe:[[-1.8,4.4,-.4],[.6,4.8,-2.85],[2.1,4.9,-1.7],'horizontal'],machete:[[-1.2,4.1,-.15],[.7,5.5,-3.2],[1.3,5.9,-2.1],'rising'],pile_bunker:[[2.6,6,-2.1],[2.5,5.9,-3.45],[2.5,5.9,-2.9],'thrust']},
 legion:{knife:[[2.55,6.5,-2],[-.3,5.4,-2.95],[-.75,5,-1.9],'diagonal'],saber:[[2.65,5.9,-1.8],[1.4,6.4,-3.15],[2,6.7,-1.9],'rising']},
 ace:{saber:[[2.9,5.8,-2],[2.1,6.5,-3.4],[2.8,7,-2],'rising']},
 ground_ace:{saber:[[-2.2,5,-.2],[1.8,7.1,-3.45],[2.5,7.6,-2.1],'rising']},
 space_heavy:{saber:[[-2.8,6.1,.1],[2.3,6.3,-3.8],[3,6.4,-2.3],'horizontal']},
 carlo:{saber:[[-1.6,5.6,-.25],[1.2,6.9,-3.35],[1.8,7.2,-2.2],'rising']},
 juggernaut:{long_axe:[[2.3,6.4,-2.5],[1.7,6.5,-2.6],[2.1,6.6,-2.5],'horizontal']}
 };
 const thirds={
 grendel:{long_axe:[[2.25,7.95,-.25],[1.7,5.35,-3.35],[1.9,5.0,-3.0],'overhead']},
 kestrel:{knife:[[2.15,5.65,-1.2],[1.3,5.2,-2.65],[1.4,5.15,-2.3],'thrust'],saber:[[2.1,7.6,-.2],[.5,5.1,-3.5],[-.4,4.5,-2.4],'diagonal'],long_axe:[[2,8.1,-.15],[-.35,4.9,-3],[ -1,4.2,-2.2],'diagonal'],machete:[[1.7,7.3,-.1],[.4,4.7,-3.15],[.1,4.1,-2.2],'overhead'],pile_bunker:[[.85,5.15,-.5],[.85,5.45,-3.8],[.85,5.5,-2.25],'thrust']},
 ace:{saber:[[2.3,8,-1.9],[.4,5,-3.45],[.2,4.3,-2.2],'overhead']},
 ground_ace:{saber:[[2.6,7.8,-.1],[-1.05,5.4,-3.6],[-1.9,4.6,-2.35],'diagonal']},
 space_heavy:{saber:[[1.8,8.2,.1],[-.7,5.8,-3.9],[-1.6,5.1,-2.5],'diagonal']},
 carlo:{saber:[[1.6,8.25,-.2],[.65,5.6,-3.4],[.5,5,-2.3],'overhead']},
 juggernaut:{long_axe:[[1.8,7.9,-2.4],[1.8,5.3,-3],[1.8,5.2,-2.6],'overhead']}
 };
 const finishers={grendel:[5.85,2.05,-3.3,3.9],standard:[5.9,1.1,-2.6,2.15],support:[6.0,.75,-2.65,1.95],kestrel:[5.65,.6,-3.05,2.3],bastion:[6.1,1,-2.7,2.55],lynx:[6.3,.7,-2.9,2.05],reclaimed:[5.7,.8,-3,2.4],legion:[5.9,.75,-2.95,2.2],ace:[6.1,.85,-3.1,2.6],ground_ace:[6.55,.9,-3.15,2.7],space_heavy:[6.2,1.05,-3.4,3],carlo:[6.4,.85,-2.7,2.35]};
 const crossWinds={grendel:[3.9,6.5,-2],standard:[2.15,7,-1.3],support:[1.95,6.4,-1],kestrel:[2.3,6.7,-.6],bastion:[2.55,8,-.8],lynx:[2.05,6.9,-1.6],reclaimed:[2.4,5,-.5],legion:[2.2,6.8,-2.5],ace:[2.6,7.9,-2.7],ground_ace:[2.8,7.8,-3],space_heavy:[3,7.7,-.8],carlo:[2.35,6.8,-1.4]};
 const crossFollows={grendel:[2.3,5.65,-3.1],standard:[.6,5.7,-2.7],support:[.65,6.1,-2.3],kestrel:[.5,5.5,-3.05],bastion:[.9,5.3,-2.4],lynx:[.65,6,-2.5],reclaimed:[.7,6.3,-2.8],legion:[.65,5.6,-2.2],ace:[.75,5.9,-2.6],ground_ace:[.85,6.1,-2.9],space_heavy:[1.25,5.8,-3.1],carlo:[.8,5.65,-2.75]};
 const contactAxes={
 grendel:{knife:[[-.9,-.1,-.55],[-.8,.05,-.6]],machete:[[-.9,-.2,-.4],[-.8,.1,-.6]]},
 standard:{knife:[[-.65,-.2,-.73],[.6,.35,-.72]],saber:[[-.65,-.55,-.65],[-.55,.55,-.63]],long_axe:[[-.45,-.75,-.48],[.9,-.05,-.4]],machete:[[-.4,-.75,-.52],[.45,.65,-.6]]},
 support:{knife:[[.05,.05,-1],[-.75,.02,-.65]],saber:[[-.35,-.15,-.92],[-.4,-.55,-.72]],long_axe:[[-.45,-.55,-.7],[.75,.12,-.65]],machete:[[-.15,-.7,-.7],[-.2,-.8,-.56]]},
 kestrel:{knife:[[-.7,-.12,-.7],[.65,-.35,-.65],[.05,.08,-1]],saber:[[-.55,.6,-.58],[.65,-.5,-.57],[-.55,-.6,-.58]],long_axe:[[-.55,-.6,-.58],[.6,.45,-.65],[-.35,-.8,-.48]],machete:[[-.6,-.45,-.65],[.65,.35,-.67],[-.1,-.85,-.52]]},
 bastion:{knife:[[-.15,-.65,-.74],[-.75,.02,-.65]],saber:[[-.1,-.85,-.52],[-.5,.6,-.62]],long_axe:[[-.15,-.85,-.5],[.92,-.08,-.38]],machete:[[-.2,-.8,-.56],[-.1,-.88,-.46]]},
 lynx:{knife:[[-.8,-.05,-.6],[-.5,-.4,-.76]],saber:[[.02,-.05,-1],[-.8,-.08,-.58]],long_axe:[[-.5,-.5,-.7],[.55,.55,-.62]],machete:[[-.35,-.6,-.72],[-.55,-.45,-.7]]},
 reclaimed:{knife:[[-.5,.55,-.67],[.45,-.6,-.66]],saber:[[-.6,.6,-.53],[.65,-.55,-.52]],long_axe:[[-.6,-.6,-.52],[.7,.2,-.68]],machete:[[-.45,-.6,-.66],[.5,.6,-.62]]},
 legion:{knife:[[-.35,-.2,-.92],[-.65,-.4,-.65]],saber:[[-.65,-.4,-.65],[.65,.35,-.67]]},
 ace:{saber:[[-.7,-.45,-.55],[.75,.4,-.52],[-.1,-.85,-.52]]},ground_ace:{saber:[[-.6,-.6,-.53],[.65,.55,-.52],[-.65,-.55,-.52]]},space_heavy:{saber:[[-.85,-.15,-.5],[.85,.05,-.52],[-.45,-.6,-.65]]},carlo:{saber:[[-.75,-.25,-.61],[.55,.65,-.52],[-.15,-.8,-.58]]},
 mole:{long_axe:[[-.5,-.7,-.5],[.9,.05,-.43]],machete:[[-.3,-.8,-.52],[.5,.6,-.62]]},juggernaut:{long_axe:[[-.5,-.75,-.43],[.9,.1,-.42],[-.05,-.9,-.43]]}
 };
 const normalize=a=>{const n=Math.hypot(...a);return a.map(x=>x/n)};
 const directions={knife:[[.2,.1,.98],[.45,.3,.84],[-.65,-.2,-.73],[-.4,-.35,-.84]],saber:[[.2,.8,-.5],[.65,.75,.15],[-.7,-.5,-.8],[-.65,-.65,-.4]],long_axe:[[.1,.8,-.5],[.45,.85,-.25],[-.4,-.72,-.55],[-.65,-.65,-.4]],machete:[[.1,.7,-.6],[.5,.78,.15],[-.35,-.72,-.6],[-.5,-.65,-.5]],pile_bunker:[[0,0,-1],[0,0,-1],[0,0,-1],[0,0,-1]]};
 // [windEnd,cutEnd,recoverStart,activeStart,activeEnd]. 2026-11-20 reference study (BowlRoll VMD fight/polearm sets,
// analysed only for timing): the cut itself snaps in ~15-20% of a strike and the follow-through is held longer.
// Wind and active windows are unchanged so hit timing stays the same; only the visible swing is faster.
const timings={knife:[.24,.44,.82,.3,.75],saber:[.3,.48,.83,.36,.76],long_axe:[.5,.7,.86,.56,.75],machete:[.35,.52,.82,.4,.73],pile_bunker:[.40,.56,.86,.52,.74]};
 function resolve(frame,weapon,variant=null,dual=false,strike=0){
  const identity=frame==='bork_user_design'?'juggernaut':frame;
  if(!weight[identity]||![4,5].includes(weapon)||!Number.isInteger(strike)||strike<0)return null;
  let kind=weapon===5?'saber':variant|| (identity==='mole'?'pile_bunker':identity==='juggernaut'?'long_axe':'knife');
  if(weapon===4&&kind==='saber')return null;
  if(dual&&!['knife','saber'].includes(kind))return null;
  const row=(kind==='knife'||kind==='saber'?blades:tools)[identity]?.[kind];if(!row)return null;
  const twoHanded=!['juggernaut'].includes(identity)&&!(identity==='grendel'&&kind==='machete')&&['long_axe','machete'].includes(kind),threeHitGrendelAxe=identity==='grendel'&&kind==='long_axe';
  const strikes=dual||threeHitGrendelAxe||['kestrel','ace','ground_ace','space_heavy','carlo','juggernaut'].includes(identity)?3:2;if(strike>=strikes)return null;
  const [drop,frontStep,rearStep,turn,lean]=weight[identity],hands=twoHanded?['right','left']:!dual||strike===0?['right']:strike===1?['left']:['right','left'];
  const points=row.map(v=>v.slice()),dirs=directions[kind].map(normalize);let cutType=kind==='pile_bunker'?'thrust':({kestrel:{saber:'rising'},reclaimed:{knife:'rising',saber:'rising'},bastion:{knife:'overhead',saber:'overhead'},lynx:{saber:'thrust'},support:{knife:'thrust',saber:'horizontal'},carlo:{saber:'horizontal'}})[identity]?.[kind]||'diagonal';
  // Paired strike 1 uses the first inward canonical path unchanged; its
  // left-hand consumer mirrors exactly once. Single follow-ups are authored rows.
  if(!dual&&strike>0){
   const authored=(strike===1?returns:thirds)[identity]?.[kind];if(!authored)return null;
   for(let n=1;n<4;n++)points[n]=authored[n-1].slice();cutType=authored[3];
   if(kind!=='pile_bunker'){
    const axes=cutType==='horizontal'?[[.8,.1,.3],[-.8,.05,-.6],[-.7,-.1,-.7]]:cutType==='rising'?[[.6,-.5,.4],[-.55,.55,-.65],[-.4,.7,-.55]]:cutType==='overhead'?[[.1,.95,.2],[-.1,-.75,-.65],[-.1,-.85,-.4]]:[[.65,.65,.2],[-.6,-.5,-.65],[-.55,-.7,-.4]];
    for(let n=1;n<4;n++)dirs[n]=normalize(axes[n-1]);
   }
  }
  const contact=contactAxes[identity]?.[kind]?.[dual?0:strike];if(contact)dirs[2]=normalize(contact);
  if(identity==='kestrel'&&kind==='knife'&&!dual&&strike===2){dirs[1]=normalize([.25,.15,-.95]);dirs[2]=normalize([.05,.08,-1]);dirs[3]=normalize([.1,-.1,-1]);}
  if(identity==='ace'&&kind==='saber'&&!dual&&strike===2){points[1]=[2.6,9.3,-1.6];dirs[1]=normalize([.35,.9,.1]);points[2][1]-=.5;} // finisher: blade raised high over the head, then a full drop
  if(identity==='ace'&&kind==='saber'&&dual&&strike<2){points[1][2]-=.6;dirs[1]=normalize([.45,.8,-.4]);}
  if(identity==='kestrel'&&kind==='saber'&&dual&&strike<2){points[1][2]=Math.min(-2.2,points[1][2]);dirs[1]=normalize([.75,.55,-.35]);}
  // 2026-12-19 user (big swings): the standard knife's first strike is a full shoulder-to-hip diagonal, high wind over the right shoulder to a low follow-through on the left.
  const bigKnife=identity==='standard'&&kind==='knife'&&!dual&&strike===0;if(bigKnife){dirs[1]=normalize([.42,.42,.8]);dirs[2]=normalize([-.7,-.5,-.5]);dirs[3]=normalize([-.55,-.75,-.35]);}
  if(identity==='space_heavy'&&kind==='saber'&&strike===0)dirs[3]=normalize([-.78,-.12,-.61]);
  // 2026-12-20 user (match commercial mech-action melee; big, readable swings): every single-handed saber cut winds the
  // blade higher and further behind the shoulder, drives deeper through the target and holds the follow-through.
  const bigSaber=kind==='saber'&&!dual;if(bigSaber){const w=points[1];points[1]=[w[0]*1.12,Math.min(Math.max(w[1]+.75,7.9),9.6),Math.min(w[2]+.9,1.2)];points[2][2]-=.35;dirs[1]=normalize([dirs[1][0]*.8,Math.max(dirs[1][1],.55)+.25,Math.max(dirs[1][2],0)+.35]);}
  // 2026-12-20 user (commercial-level melee): the machete's and the long axe's opening cut is raised higher and further
  // back, held a beat longer, and driven deeper through the target. Grendel and Juggernaut keep their own two-hand routes.
  const bigTool=['machete','long_axe'].includes(kind)&&!dual&&strike===0&&!['grendel','juggernaut'].includes(identity);
  if(bigTool){const w=points[1];points[1]=[w[0]*1.1,Math.min(w[1]+.8,9.4),Math.min(w[2]+.7,.9)];if(kind==='long_axe')points[2][2]-=.25;}
  // 2026-12-20 user (commercial-level melee): the pile bunker is a drive, not a poke. The arm is cocked far back, the machine
  // lunges in with a deep step, the stake is driven past the target's surface and the arm kicks back on the recoil.
  const bigDrive=kind==='pile_bunker'&&!dual&&strike===0;
  if(bigDrive){points[1][2]+=.45;points[1][1]+=.2;points[3][2]+=.55;} // the follow pose is the recoil: the arm is thrown back by the shot // the follow pose is the recoil: the arm is thrown back by the shot
  const weaponTurn=identity==='grendel'&&['long_axe','machete'].includes(kind)?.18:kind==='long_axe'?(identity==='juggernaut'?.25:turn*1.6):kind==='pile_bunker'?turn*.2:turn;
  const make=()=>({ready:pose(points[0],dirs[0]),wind:pose(points[1],dirs[1],-weaponTurn,-lean*.5,.45),cut:pose(points[2],dirs[2],weaponTurn,lean,1),follow:pose(points[3],dirs[3],weaponTurn*.7,lean*.7,.8)});
  const swing=bigKnife?1.7:1;
  const result={frame,identity,weapon,variant:kind,dual:!!dual,strike,strikes,hands,leftReach:identity==='lynx'&&kind==='knife'&&dual&&strike===1?.65:kind==='saber'&&dual&&strike===1?({standard:.8,kestrel:.2,lynx:.5,reclaimed:.5,legion:.6,ace:.3,space_heavy:.5,carlo:.6}[identity]||0):0,canonicalHand:'right',twoHanded,cutType,...make(),stance:{drop,frontStep,rearStep},windEnd:timings[kind][0],cutEnd:timings[kind][1],recoverStart:timings[kind][2],activeStart:timings[kind][3],activeEnd:timings[kind][4]};
  // 2026-12-20 user (commercial-level heavy melee): Bastion's knife commits its whole mass to the first cut. The blade is
  // raised high over the head, held a beat longer, then dropped through the target to a low finish with a deeper step.
  const bigHeavy=identity==='bastion'&&kind==='knife'&&!dual&&strike===0;
  if(bigHeavy){result.wind=pose([1.6,9.2,.4],normalize([.15,.6,.78]),-weaponTurn*1.3,-lean*.8,.45);result.cut=pose([1.05,5,-3.5],normalize([-.15,-.65,-.74]),weaponTurn*1.3,lean*1.45,1);result.follow=pose([.7,4.2,-2.7],normalize([-.2,-.8,-.56]),weaponTurn,lean*1.2,.85);result.cutType='overhead';result.stance={drop:drop*1.35,frontStep:frontStep*1.4,rearStep};Object.assign(result,{windEnd:.42,cutEnd:.52,activeStart:.43,activeEnd:.72})}
  if(bigDrive){result.cut.lean*=1.45;result.stance={drop:drop*1.2,frontStep:frontStep*1.6,rearStep}}
  if(bigTool&&kind==='long_axe'){result.windEnd+=.03;result.activeStart=Math.max(result.activeStart,result.windEnd+.02);}if(bigTool)result.cut.lean*=1.3;
  if(bigSaber){result.wind.twist*=1.5;result.cut.twist*=1.45;result.follow.twist*=1.3;result.cut.lean*=1.3;result.follow.lean*=1.2;Object.assign(result,{windEnd:.36,cutEnd:.54,recoverStart:.84,activeStart:.365,activeEnd:.74})} // long wind-up, snap cut, held follow-through
  if(bigKnife){for(const k of ['wind','cut','follow'])result[k].twist*=swing;result.cut.lean*=1.3;Object.assign(result,{windEnd:.34,cutEnd:.46,activeStart:.37,activeEnd:.70})} // longer wind-up, fast cut, held follow-through
  // With a rigid two-handed shaft the torso follows the side carrying both
  // grips. A fixed negative wind twist previously put the right shoulder behind
  // the chest while that hand was already on the left side of the body.
  if(result.twoHanded&&strike===1&&result.cutType==='rising')result.wind.direction=normalize([-.45,-.4,-.8]);
  // A horizontal return starts on the opposite side of its contact vector.
  // The old generic wind and the authored cut both pointed right, so the
  // axe head never crossed the target during the active interval.
  if(kind==='long_axe'&&strike===1&&result.cutType==='horizontal'){result.wind.direction=normalize([-Math.abs(result.cut.direction[0]),result.cut.direction[1],result.cut.direction[2]]);result.follow.direction=normalize([Math.abs(result.cut.direction[0]),result.cut.direction[1]-.08,result.cut.direction[2]]);}
  if(identity==='grendel'&&kind==='long_axe'&&strike===1)result.wind.direction=normalize([.05,.97,-.24]);
  if(result.twoHanded){for(const key of ['wind','cut','follow']){const p=result[key];p.twist=-Math.tanh(p.hand[0]/1.6)*weaponTurn*(kind==='machete'?.45:.6);}}
  // A Wanzer's heavy cut is driven by the torso as well as the arms. Apply
  // this after the shared two-hand twist so its chassis motion is not erased.
  if(identity==='grendel'&&kind==='long_axe'){
   const side=strike===1?-1:1;
   // Keep the broad shoulders nearly square to the target so a two-hand grip
   // remains reachable. The old 0.7–0.85 rad waist turns pulled the shoulders
   // several metres apart in depth and forced both arms straight across the chest.
   result.ready.twist=0;result.wind.twist=-side*.08;result.cut.twist=side*.08;result.follow.twist=0;
  }
  // Bulky chest shells need a centered, chest-height shaft. The support hand
  // must not be carried across the belly as the blade returns upright.
  const shaft={bastion:{long_axe:[1.3,1.7,5.4,6.6,2.8,2,0]},mole:{long_axe:[1.3,1.3,6.2,6.6,2.4,2,.5],machete:[1.3,100,5.8,6.6,2.4,.5,0]}}[identity]?.[kind];
  if(result.twoHanded&&shaft){result.shaftEnvelope=shaft.slice(0,5);result.supportPole=[shaft[5],-.3,-1];result.airGripLift=shaft[6];}
  if(kind==='pile_bunker'){
   const rules={standard:[[.3,-1,-.2],.6],support:[[-.3,-.5,-.8],1.2],kestrel:[[.3,-1,-.2],.6],bastion:[[-.7,-1,.6],.6],lynx:[[.3,-1,-.2],.6],reclaimed:[[-.7,-.5,-.8],1.2],mole:[[.3,-1,-.2],.6]}[identity];
   if(rules){result.elbowPole=rules[0].slice();result.armLane=rules[1];}
   const air={support:[[-.7,-1,0],1.2],kestrel:[[-.7,-1,-.8],1.2],lynx:[[-.7,-.5,-.8],.9],reclaimed:[[-.7,-.5,0],1.2],mole:[[-.3,-.5,.6],.9]}[identity]||rules;
   if(air){result.airElbowPole=air[0].slice();result.airArmLane=air[1];}
  }
  // The low reverse-grip ready pose belongs to Grendel's knife. A long axe
  // starts from its own chest-high two-hand route; reusing the knife target
  // put the axe grip below the shoulders and dragged both arms through the hull.
  if(identity==='grendel'&&kind!=='long_axe')result.ready=pose([3.645,4.455,.689],normalize(kind==='knife'?[.24,-.97,-.05]:[.66,-.68,-.3]));
  const originalReady=copy(result.ready),guardHands={grendel:[3.5,5.7,-1.7],bastion:[3,6.5,-1.9],legion:[2.5,6.1,-1.6],ace:[2.65,6.4,-1.8],standard:[2.2,5.6,-1.1],kestrel:[1.9,7,-.8],ground_ace:[2.7,6.6,-3],space_heavy:[2.3,6.7,-1.7],carlo:[2.3,6.2,-1.8]};
  result.guard=pose(guardHands[identity]||[2.15,5.8,-1.1],normalize(kind==='knife'?[.65,-.2,.7]:[.2,.75,-.63]));
  if(identity==='grendel'&&kind==='knife')result.guard.direction=normalize([.25,-.1,-1]);
  if(identity==='grendel'&&kind==='knife'){result.wind.direction=normalize(strike===1&&!dual?[.8,.1,-.6]:[.55,.45,-.7]);}
  if(dual&&strike>0)result.ready=copy(result.guard);
  if(dual&&strike===2){
   const [height,width,z,outside]=finishers[identity],h=height+(kind==='knife'?.15:0),x=width+(kind==='saber'?.15:0);
   // 2026-12-21 user (commercial-level melee, 第7段): the dual finisher is a full X-slash. Both blades are raised high and wide behind
   // the shoulders, held a beat, then each drives down through the centre line and past the other to a low finish on the far side,
   // so the two cuts cross in the target's chest. The old pose only held the blades crossed in front of the chest at shoulder
   // height, and in the real game loop the finisher missed in most frames (2026-12-21 measure: 9 of 28 frame x weapon x target cases).
   const W=[1,2.5,1.8,2.4,.4,4];const cw=crossWinds[identity];
   result.wind=pose([cw[0]+W[0],h+W[1],Math.min(cw[2]+1.5,.4)],normalize([.35,.85,.4]),-turn*1.2,-lean*.5,.45);
   result.cut=pose([-W[4],h-W[2],z-W[5]+2.6],normalize([-.6,-.55,-.58]),turn*.9,lean*1.4,1);
   result.follow=pose([-W[4]-.7,h-W[3],z-.2],normalize([-.62,-.62,-.48]),turn*.6,lean*1.15,.85);
   Object.assign(result,{windEnd:.38,cutEnd:.55,recoverStart:.84,activeStart:.385,activeEnd:.76});result.stance={drop:drop*1.25,frontStep:frontStep*1.5,rearStep};
   result.cutType='cross';result.channels={right:{ready:copy(result.ready),wind:copy(result.wind),cut:copy(result.cut),follow:copy(result.follow)}};
   result.channels.left={};for(const key of ['ready','wind','cut','follow']){const p=copy(result[key]);p.hand[0]*=-1;p.direction[0]*=-1;p.twist*=-1;if(key==='cut'||key==='follow')p.hand[2]-=.3;if(identity==='space_heavy'&&key!=='ready'){p.hand[1]+=key==='wind'?.5:key==='follow'?-.3:-.1;if(key==='wind')p.hand[2]-=.2;}if(identity==='ground_ace'&&key==='wind')p.hand[1]-=.3;if(identity==='carlo'&&key==='wind')p.hand[1]+=.2;if(identity==='kestrel'&&key==='wind')p.hand[2]+=.3;result.channels.left[key]=p;}
   result.channels.left.ready=copy(result.guard);result.channels.left.ready.hand[0]*=-1;result.channels.left.ready.direction[0]*=-1;
   result.channels.left.end=copy(result.guard);result.channels.left.end.hand[0]*=-1;result.channels.left.end.direction[0]*=-1;
  }
  if(identity==='kestrel'&&kind==='knife'&&!dual&&strike===2){result.stance={drop:.75,frontStep:1.9,rearStep:2.4};result.windEnd=.34;result.cutEnd=.6;result.activeStart=.39;result.activeEnd=.73;}
  const recoveryHands={grendel:[3.9,6.8,-3.4],kestrel:[2.9,6.6,-2.7],ground_ace:[3,6.8,-3.5],standard:[2.7,6.25,-2.3],support:[2.8,6.5,-2.6],bastion:[3.1,6.4,-2.7],lynx:[2.65,6.65,-2.5],reclaimed:[2.85,6.3,-2.45],legion:[2.8,6.2,-2.6],ace:[2.95,6.6,-2.75]};
  if(recoveryHands[identity]&&(kind==='knife'||['standard','support','kestrel','bastion','reclaimed','legion','ace','ground_ace','grendel'].includes(identity)&&kind==='saber')){
   result.recover=pose(recoveryHands[identity],normalize([.7,.25,-.67]),0,.03,.25);
   if(identity==='lynx'&&kind==='saber'&&dual&&strike===2)result.recover=pose([2.9,6.5,-3.1],normalize([.15,-.2,-.97]),0,.03,.25);
   if(result.channels){result.channels.right.recover=copy(result.recover);const p=copy(result.recover);p.hand[0]*=-1;p.hand[2]-=.3;p.direction[0]*=-1;result.channels.left.recover=p;}
  }
  // 2026-12-21 user (commercial-level melee): the paired sabers' first and second cuts (right, then the mirrored left) take the
  // one-handed saber's shoulder-to-hip diagonal. The old paired path passed over the target's shoulders like the single saber's
  // once did, and in the real game loop the second cut missed in most frames (2026-12-21 measure: 3 of 28 dual combos lost it).
  if(kind==='saber'&&dual&&strike<2&&!['space_heavy','lynx'].includes(identity)){
   const offset=(row[0][1]-6.4)*.35,width=(row[1][0]-2)*.2+(identity==='bastion'?.25:identity==='lynx'?-.15:0);
   result.wind=pose([3.3+width,8.9+offset,identity==='lynx'?-1:.2],normalize([.4,.85,.35]),-turn*1.5,-lean*.6,.45);
   result.cut=pose([-.6,4.05+offset,-3.9],normalize([-.55,-.62,-.56]),turn*1.45,lean*1.3,1);
   result.follow=pose([-1.9-width,3.55+offset,-3.4],normalize([-.62,-.62,-.48]),turn*1.15,lean*1.25,1);result.cutType='diagonal';
  }
  // One-handed saber: shoulder-led descending diagonal, then a level sweep
  // from that same low finish. Never retract the elbow between these cuts.
  if(kind==='saber'&&!dual&&strike<2){
   const offset=(row[0][1]-6.4)*.35,width=(row[1][0]-2)*.2+(identity==='bastion'?.25:identity==='lynx'?-.15:0);
   // 2026-12-20 user (commercial-level melee, big readable swings): the first cut winds high behind the right shoulder and
   // drives through the chest to a low finish beside the left hip (the old path passed over the target's shoulders).
   const low=pose([-1.9-width,3.85+offset,-3.4],normalize([-.62,-.62,-.48]),turn*1.15,lean*1.25,1);
   if(strike===0){
    result.wind=pose([3.3+width,8.9+offset,['lynx','kestrel'].includes(identity)?-1:.2],normalize([.4,.85,.35]),-turn*1.5,-lean*.6,.45);
    result.cut=pose([-.6,4.35+offset,-3.9],normalize([-.55,-.62,-.56]),turn*1.45,lean*1.3,1);
    result.follow=copy(low);result.recover=copy(low);result.end=copy(low);result.cutType='diagonal';
    if(identity==='reclaimed'){result.wind.hand[0]+=.2;result.wind.hand[2]-=.6;}if(identity==='ace'){result.wind.hand[2]=-1.2;result.wind.direction=normalize([.45,.85,-.1]);}
   }else{
    // 2026-12-22 Dora (saber-extended-cut): the first cut now ends low by the left hip, so the return lifts the blade to the chest in the
    // wind-up (no hit there) and sweeps level at chest height; the cut used to rise 1.2 m from the hip while it was live.
    result.ready=copy(low);result.wind=pose([-1.7-width,5.05+offset,-3.3],normalize([-.8,.08,-.6]),turn*.9,lean,.7);
    result.cut=pose([.7,5.05+offset,-3.6],normalize([-.7,0,-.71]),turn*.6,lean,1);
    result.follow=pose([3.6+width,5.05+offset,-2.9],normalize([.7,0,-.71]),-turn*.8,lean*.7,.8);
    result.cutType='horizontal';
   }
  }
  if(identity==='grendel'){result.recoverStart=Math.max(result.cutEnd+.02,result.activeEnd+.01);if(kind==='knife')delete result.recover;}
  result.end=copy(kind==='saber'&&!dual&&strike===0?result.follow:kind==='saber'&&!dual&&strike===1?originalReady:dual?(strike<2?result.guard:originalReady):result.ready);if(result.channels){result.channels.right.end=copy(result.end);if(identity==='grendel'&&strike===2){const end=copy(originalReady);end.hand[0]*=-1;end.direction[0]*=-1;result.channels.left.end=end}}return result;
 }
 return {resolve};
});
