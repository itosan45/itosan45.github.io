/* Charge shot for the LYNX sniper's beam rifle (2026-10-31 user: a sniper's own charged shot, beam rifle only; a thick beam, thinner than the final
   boss's mega-beam, that goes through what it hits).
   Hold fire to charge (about 1.4 s to full), release to fire. A short tap stays an ordinary shot.
   The visuals are pooled and created once: a glow that gathers at the muzzle with motes drawn into it, then a beam of a white core
   inside a green glow, a muzzle flare and a fading afterimage. No lights are added. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ChargeBeam=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const FULL=1.4,MIN=.35;
 const clamp=n=>Math.max(0,Math.min(1,n));
 // Charge level 0..1 after `held` seconds; a release below MIN is an ordinary shot.
 const level=held=>clamp(held/FULL);
 // Damage of a charged shot: well above an ordinary beam (125) and growing with the charge; applied to every machine the beam passes through.
 const damage=(k,base=125)=>Math.round(base*(1.4+2.2*clamp(k)));
 // Beam radii: the core and the glow. The final boss's beam is 2.2 / 5.5; this one tops out at about a third of it.
 const radii=k=>({core:.22+.5*clamp(k),glow:.6+1.25*clamp(k)});
 // Which of the given points lie within `reach` of the segment a-b (each with its own extra radius), ordered along the beam.
 function pierce(a,b,points){const ab=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],len2=ab[0]*ab[0]+ab[1]*ab[1]+ab[2]*ab[2]||1,out=[];
  for(const p of points){const ap=[p.at[0]-a[0],p.at[1]-a[1],p.at[2]-a[2]],t=(ap[0]*ab[0]+ap[1]*ab[1]+ap[2]*ab[2])/len2;if(t<0||t>1)continue;const c=[a[0]+ab[0]*t-p.at[0],a[1]+ab[1]*t-p.at[1],a[2]+ab[2]*t-p.at[2]];if(Math.hypot(...c)<=p.radius)out.push({...p,t})}
  return out.sort((x,y)=>x.t-y.t)}
 // A soft horizontal streak (bright centre fading to the ends) for the glint, drawn once.
 function streakTexture(T){if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=128;c.height=16;const g=c.getContext('2d'),h=g.createLinearGradient(0,0,128,0);h.addColorStop(0,'rgba(255,255,255,0)');h.addColorStop(.5,'rgba(255,255,255,1)');h.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=h;g.fillRect(0,0,128,16);const v=g.getImageData(0,0,128,16);for(let y=0;y<16;y++){const f=1-Math.abs(y-7.5)/8;for(let x=0;x<128;x++)v.data[(y*128+x)*4+3]*=f*f}g.putImageData(v,0,0);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
 // opts (2026-11-09, beam tiers): {colors:{core,glow,after,orb,halo,motes,mouth,ribbon:[a,b]}, scale (beam thickness), life (seconds the beam burns)}.
 // Default = the player's green sniper charge; enemy snipers use a red set, warships and bosses a large gold set.
 function create(T,scene,fx=null,opts={}){const C={core:0xf4fff8,glow:0x63ffb0,after:0x3ad99a,orb:0xd9ffe9,halo:0x5cffae,motes:0xdfffee,mouth:0xd6ffea,ribbon:[0x7dffbe,0xeafff6],...(opts.colors||{})},SCALE=opts.scale||1,LIFE=opts.life||.55;
  let fleetTube=null;
  const tube=new T.CylinderGeometry(1,1,1,14,1,true);tube.translate(0,.5,0);const ball=new T.IcosahedronGeometry(1,2);
  const additive=color=>new T.MeshBasicMaterial({color,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
  const core=new T.Mesh(tube,additive(C.core)),glow=new T.Mesh(tube,additive(C.glow)),after=new T.Mesh(tube,additive(C.after)),orb=new T.Mesh(ball,additive(C.orb)),halo=new T.Mesh(ball,additive(C.halo)),flare=new T.Mesh(ball,additive(0xffffff));
  const motes=new T.InstancedMesh(new T.IcosahedronGeometry(.045,0),additive(C.motes),28),star=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,side:T.DoubleSide,map:fx?.tex?.star_07||streakTexture(T)})),star2=star.clone(),dummy=new T.Object3D(),zero=new T.Matrix4().makeScale(0,0,0),UP=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);
  for(const m of [core,glow,after,orb,halo,flare,motes,star,star2]){m.visible=false;m.frustumCulled=false;m.renderOrder=3;scene.add(m)}motes.material.opacity=.9;
  // With the effect art (fx-sprites.js): two crackling lightning ribbons wound along the charged beam, scrolling as it burns.
  const ribbons=[];if(fx?.tex?.spark_07){for(let i=0;i<2;i++){const map=fx.tex.spark_07.clone();map.center.set(.5,.5);map.rotation=Math.PI/2;map.wrapS=map.wrapT=T.RepeatWrapping;map.needsUpdate=true;const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map,color:i?C.ribbon[1]:C.ribbon[0],transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,side:T.DoubleSide}));m.visible=false;m.frustumCulled=false;m.renderOrder=4;scene.add(m);ribbons.push(m)}}
  // With the effect art: a soft glow over the muzzle end of the beam while it burns, so the beam does not start as a hard disc of light.
  const mouth=fx?.tex?.star_05?new T.Sprite(new T.SpriteMaterial({map:fx.tex.star_05,color:C.mouth,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false})):null;if(mouth){mouth.visible=false;mouth.frustumCulled=false;mouth.renderOrder=5;scene.add(mouth)}
  let shot=null,charging=0,clock=0;
  function stretch(m,a,b,r){const d=b.clone().sub(a),len=d.length();if(len<1e-4){m.visible=false;return}m.visible=true;m.position.copy(a);m.quaternion.setFromUnitVectors(UP,d.multiplyScalar(1/len));m.scale.set(r,len,r)}
  return {
   // Called every frame while charging (k 0..1) with the muzzle and the aim direction; k<=0 hides the charge.
   charge(muzzle,dir,k,dt){clock+=dt||0;charging=k;if(!(k>0)||!muzzle){orb.visible=halo.visible=motes.visible=star.visible=star2.visible=false;return}
    // A compact, bright core with a soft halo; fine sparks of light drawn in along curving paths; at full charge a thin cross-shaped glint that turns slowly.
    const pulse=1+.06*Math.sin(clock*34),full=k>=1;orb.visible=halo.visible=motes.visible=true;orb.position.copy(muzzle);halo.position.copy(muzzle);
    orb.scale.setScalar((.08+.26*k)*pulse*SCALE);orb.material.opacity=.7+.3*k;halo.scale.setScalar(SCALE*(.3+.75*k)*(full?1+.1*Math.sin(clock*22):pulse));halo.material.opacity=(.08+.22*k)*(full?.85+.15*Math.sin(clock*22):1);
    const side=new T.Vector3().crossVectors(dir,UP);if(side.lengthSq()<1e-4)side.set(1,0,0);side.normalize();const up=new T.Vector3().crossVectors(side,dir).normalize();
    for(let i=0;i<motes.count;i++){const ph=((clock*(.9+.8*k)+i*.0713)%1),ang=i*2.399+ph*2.2,r=(1-ph)*(1-ph)*(1.2+1.4*k)*SCALE,p=muzzle.clone().addScaledVector(side,Math.cos(ang)*r).addScaledVector(up,Math.sin(ang)*r).addScaledVector(dir,-(1-ph)*.35);
     dummy.position.copy(p);dummy.quaternion.identity();dummy.scale.setScalar(ph<.04?0:(.5+.9*k)*(.4+.6*ph));dummy.updateMatrix();motes.setMatrixAt(i,dummy.matrix)}motes.instanceMatrix.needsUpdate=true;
    const glint=full?1:Math.max(0,(k-.7)/.3);star.visible=star2.visible=glint>0;if(glint>0){for(const [m,a] of [[star,0],[star2,Math.PI/2]]){m.position.copy(muzzle);m.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),dir.clone().negate());m.rotateZ(a+clock*.6);m.scale.set(SCALE*2.6*glint*(full?1+.08*Math.sin(clock*22):1),.09,1);m.material.opacity=.9*glint}}},
   // Fire: the beam from `a` to `b` at charge k.
   fire(a,b,k,fleet=false){
    if(fleet&&!fleetTube){
     fleetTube=new T.CylinderGeometry(.72,1,1,14,1,true);
     fleetTube.translate(0,.5,0);
    }
    core.geometry=glow.geometry=after.geometry=fleet?fleetTube:tube;
    shot={fleet,a:a.clone(),b:b.clone(),k,age:0};orb.visible=halo.visible=motes.visible=star.visible=star2.visible=false;charging=0},
   tick(dt){clock+=0;if(!shot){core.visible=glow.visible=after.visible=flare.visible=false;for(const m of ribbons)m.visible=false;if(mouth)mouth.visible=false;return}shot.age+=dt;const {a,b,k}=shot,r0=radii(k),r={core:r0.core*SCALE,glow:r0.glow*SCALE},age=shot.age,life=LIFE;
    if(age>life+.35){shot=null;core.visible=glow.visible=after.visible=flare.visible=false;for(const m of ribbons)m.visible=false;if(mouth)mouth.visible=false;return}
    const fade=age<.05?age/.05:Math.max(0,1-(age-.05)/(life-.05)),swell=1+.25*Math.sin(Math.min(1,age/.12)*Math.PI);
    // Limit additive overlap when looking along both parallel beams.
    let gain=1;
    if(shot.fleet&&typeof camera!=='undefined'){
     const axis=b.clone().sub(a).normalize(),eye=camera.position.clone().sub(a).normalize();
     gain=.78-.53*Math.pow(Math.abs(axis.dot(eye)),6);
     r.core*=.74;r.glow*=.87;
    }
    if(fade>0){stretch(core,a,b,r.core*swell*(.35+.65*fade));stretch(glow,a,b,r.glow*swell*(.5+.5*fade));core.material.opacity=gain*fade;glow.material.opacity=.55*gain*fade*(.85+.15*Math.sin(age*90))}else core.visible=glow.visible=false;
    const ghost=Math.max(0,1-age/(life+.35));stretch(after,a,b,r.glow*.55);after.material.opacity=.18*ghost*gain;
    if(ribbons.length){const len=a.distanceTo(b),dir=b.clone().sub(a).normalize(),mid=a.clone().lerp(b,.5);ribbons.forEach((m,i)=>{m.visible=fade>0;if(!m.visible)return;fx.along(m,mid,dir,len,r.glow*(i?3:5)*swell);m.material.map.repeat.set(1,Math.max(1,len/18));m.material.map.offset.y=-age*(i?9:6)+i*.37;m.material.opacity=(i?.9:.7)*fade*gain})}
    if(mouth){mouth.visible=fade>0;if(fade>0){mouth.position.copy(a);const sz=r.glow*5.5*swell+(age<.18?(5+9*k)*(1-age/.18):0);mouth.scale.set(sz,sz,1);mouth.material.opacity=fade}}
    flare.visible=age<.18;flare.position.copy(a);flare.scale.setScalar(SCALE*(mouth?.35+.7*k:1.2+3*k)*(1-age/.18));flare.material.opacity=1-age/.18},
   active:()=>!!shot,charging:()=>charging,
   reset(){shot=null;charging=0;for(const m of [core,glow,after,orb,halo,flare,motes,star,star2,...ribbons])m.visible=false;if(mouth)mouth.visible=false},
   meshes:[core,glow,after,orb,halo,flare,motes,star,star2]
  };
 }
 return {FULL,MIN,level,damage,radii,pierce,create};
});
