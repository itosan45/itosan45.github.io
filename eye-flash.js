/* Eye flare of a machine's face close-up (2026-12-12, benchmark gap "ボス登場の目の発光": in the reference the enemy's face fills the
   frame and its eye LIGHTS UP, which is the cue that the fight starts; here the visor was simply lit from the first frame).
   One shared part for every boss reveal: a story beat opts in with {flash:'eye'} (stage-story.js), the part draws a short flare at the
   machine's eye and takes itself away. It owns no scene state: dispose() puts everything back, and the story calls it when the scene ends. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.EyeFlash=api})(typeof window!=='undefined'?window:globalThis,()=>{
 'use strict';
 // Seconds: a hard ignite, a short hold, a fast fall, then one softer re-flicker on the way down (the camera shake of the same beat settles in about a second).
 const ATTACK=.09,HOLD=.16,DECAY=.85,TOTAL=ATTACK+HOLD+DECAY;
 const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
 // Intensity 0..1 `age` seconds after the flare was lit. Pure, so a check can measure the shape.
 function curve(age){
  if(!(age>0)||age>=TOTAL)return 0;
  if(age<ATTACK)return age/ATTACK;
  const a=age-ATTACK;if(a<HOLD)return 1;
  const d=(a-HOLD)/DECAY,fall=(1-d)*(1-d),flick=.2*Math.exp(-(((d-.55)/.1)**2));
  return clamp(fall+flick);
 }
 // Where the eye is, from the head bone point, the way the machine faces (flat, unit) and the scene height h (all in world units).
 // The visor of the ground ace (a red slot) sits 0.037 h above its head bone and a little in front. Measured on the real face-beat frames (flare off): the red pixels'
 // centre was 49 px above the head bone's screen point at 102 px per metre, h = 13 (2026-12-12). An earlier value, 0.055, came from the centre of the glowing texels and
 // put the flare on the helmet dome, 0.26 m above the eye. Other machines are not measured: they use the same value until a beat opts them in.
 const EYE_UP={default:.037,ground_ace:.037},EYE_FRONT={default:.035,ground_ace:.035};
 function anchor(head,facing,h,frame){
  const up=EYE_UP[frame]??EYE_UP.default,front=EYE_FRONT[frame]??EYE_FRONT.default;
  return [head[0]+facing[0]*h*front,head[1]+h*up+facing[1]*h*front,head[2]+facing[2]*h*front];
 }
 // Colour of the flare by machine: the visor colour (the ground ace's is red).
 const COLOR={default:0xff4a32,ground_ace:0xff3a2a};
 // Sizes as fractions of the scene height h: [core, halo, bloom] radius and the streak [half length, thickness].
 // Sized to the eye, not the head: at the first values (core .042) the white core was wider than the whole head (about 0.9 m) and the helmet washed out at the peak.
 const SIZE={core:.022,halo:.07,bloom:.2,streakLen:.8,streakThick:.012};
 function glowTexture(T,doc){
  const c=doc.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.2,'rgba(255,255,255,.72)');g.addColorStop(.5,'rgba(255,255,255,.2)');g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g;x.fillRect(0,0,64,64);return new T.CanvasTexture(c);
 }
 // create(): the sprites live in `scene` until dispose() or until the curve ends. getAnchor() returns {head:[x,y,z],facing:[x,y,z]} each frame
 // (the machine moves), or null to hold. update(dt,cameraPosition) returns false once the flare is gone.
 function create(T,scene,{doc=(typeof document!=='undefined'?document:null),h=13,frame='',getAnchor}={}){
  if(!T||!scene||!doc||typeof getAnchor!=='function')return null;
  const tex=glowTexture(T,doc),color=COLOR[frame]??COLOR.default,group=new T.Group();group.name='eye-flash';
  const sprite=(tint,depthTest)=>{const s=new T.Sprite(new T.SpriteMaterial({map:tex,color:tint,blending:T.AdditiveBlending,transparent:true,depthWrite:false,depthTest,toneMapped:false,opacity:0}));s.renderOrder=40;s.frustumCulled=false;group.add(s);return s};
  const bloom=sprite(color,true),halo=sprite(color,true),core=sprite(0xfff1e6,true),streak=sprite(0xffb59c,false);
  scene.add(group);
  let age=0,alive=true;
  const dispose=()=>{if(!alive)return;alive=false;group.removeFromParent();for(const s of group.children)s.material.dispose();tex.dispose()};
  const update=(dt,camera)=>{
   if(!alive)return false;age+=Math.max(0,dt);const k=curve(age);if(age>=TOTAL){dispose();return false}
   const a=getAnchor();if(!a?.head||!a.facing)return true;
   const eye=anchor(a.head,a.facing,h,frame),p=group.position.set(eye[0],eye[1],eye[2]);
   // In front of the face by a hand's breadth, toward the lens, so a plate in front of the eye hides the flare like it hides the eye.
   if(camera){const to=new T.Vector3(camera[0]-eye[0],camera[1]-eye[1],camera[2]-eye[2]),len=to.length();if(len>1e-3)p.addScaledVector(to,h*.045/len)}
   const grow=.6+.7*k;
   core.scale.setScalar(h*SIZE.core*grow);core.material.opacity=clamp(k*1.1);
   halo.scale.setScalar(h*SIZE.halo*(.55+.6*k));halo.material.opacity=k*.75;
   bloom.scale.setScalar(h*SIZE.bloom*(.5+.6*k));bloom.material.opacity=k*.3;
   streak.scale.set(h*SIZE.streakLen*(.4+.6*k),h*SIZE.streakThick,1);streak.material.opacity=k*.8;
   return true;
  };
  return {update,dispose,get alive(){return alive},get age(){return age},group};
 }
 return {curve,anchor,create,ATTACK,HOLD,DECAY,TOTAL,SIZE,COLOR};
});
