/* Weapon-bound melee trails. Cosmetic only; collision remains in the combat code. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MeleeEffects=api})(globalThis,function(){
 'use strict';
 const heat=Object.freeze({kind:'heat',color:0xf28b39,core:0xffd387,inner:.56,life:.2,alpha:.78,scale:.95,rays:8});
 const quick=Object.freeze({...heat,life:.16,alpha:.72});
 const heavy=Object.freeze({...heat,inner:.3,life:.16,alpha:.6,scale:1.1,rays:10});
 const saber=Object.freeze({kind:'saber',color:0xff58ba,core:0xffeafa,inner:.72,life:.12,alpha:.34,scale:1.2,rays:8});
 const heavySaber=Object.freeze({...saber,life:.14,alpha:.4,scale:1.42,rays:10});
 const thrust=Object.freeze({kind:'thrust',color:0xffbd73,core:0xfff4da,inner:0,life:.1,alpha:.8,scale:1.15,rays:10});
 function appearance(combo){return combo.bunker||combo.style==='drive'?thrust:combo.weapon===5?(combo.heavy?heavySaber:saber):combo.heavy?heavy:combo.style==='quick'?quick:heat}
 const contactStyles=new WeakMap();
 function contactStyle(combo,guarded=false){const base=appearance(combo);let variants=contactStyles.get(base);if(!variants){variants=[];contactStyles.set(base,variants)}const key=guarded?1:0;if(variants[key])return variants[key];return variants[key]=Object.freeze({...base,kind:guarded?'guard':base.kind,color:guarded?0xffb34d:base.color,core:guarded?0xfff2c1:0xf8fdff,life:guarded?.14:base.kind==='thrust'?.18:.3,alpha:guarded?.8:.96,rays:guarded?7:base.rays,cutLength:guarded||base.kind==='thrust'?0:combo.weapon===5?(combo.heavy?3.8:3.2):2.8,cutWidth:combo.weapon===5?.16:.13});}
 function create(T,scene,options={}){
  const capacity=Math.max(1,Math.min(32,Math.floor(options.capacity||12))),history=Math.max(4,Math.min(24,Math.floor(options.history||14)));
  const curvePoints=13,maxVertices=Math.max((history-1)*(curvePoints-1)*6,312),slots=[];let time=0,disposed=false;
  const axis=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(),reference=new T.Vector3();
  const colors=new Map();let streakMap=null,slashMap=null;
  // Effect art for the blade trails (2026-10-31 user); without it the trails stay plain colour ramps.
  function setTexture(map){streakMap=map||null;for(const s of slots){s.mesh.material.map=streakMap;s.mesh.material.needsUpdate=true}}
  // The slash sprite's texture runs along its +Y with the bright head at the top; rotation = screen angle of the blade's motion - 90deg puts the
  // head on the leading edge of the cut and the fading tail behind it.
  function setSlashTexture(map){slashMap=map||null;for(const s of slots)if(s.slash)s.slash.material.map=slashMap}
  function palette(style){let p=colors.get(style);if(!p){p={edge:new T.Color(style.color),core:new T.Color(style.core),spark:new T.Color(0xffb153)};colors.set(style,p)}return p}
  function acquire(kind,style){
   if(disposed)return null;let s=slots.find(s=>!s.active);
   if(!s){if(slots.length>=capacity)return null;
    const positions=new Float32Array(maxVertices*3),tints=new Float32Array(maxVertices*3),uvs=new Float32Array(maxVertices*2).fill(.5),geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));geometry.setAttribute('color',new T.BufferAttribute(tints,3).setUsage(T.DynamicDrawUsage));geometry.setAttribute('uv',new T.BufferAttribute(uvs,2).setUsage(T.DynamicDrawUsage));
    geometry.setDrawRange(0,0);
    const material=new T.MeshBasicMaterial({vertexColors:true,map:streakMap,transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
    const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;mesh.renderOrder=8;mesh.visible=false;scene.add(mesh);
    s={mesh,positions,tints,uvs,points:new Float32Array(history*6),paths:new Float32Array(history*curvePoints*3),pathCount:0,times:new Float64Array(history),active:false,slash:null};slots.push(s);
   }
   Object.assign(s,{active:true,kind,style,owner:null,strike:-1,count:0,pathCount:0,start:0,born:time,last:time});
   if(slashMap&&!s.slash){const material=new T.SpriteMaterial({map:slashMap,color:style.color,transparent:true,opacity:0,depthTest:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});s.slash=new T.Sprite(material);s.slash.visible=false;s.slash.frustumCulled=false;s.slash.renderOrder=9;s.slash.scale.set(1.9,5.4,1);scene.add(s.slash)}
   s.mesh.name='melee-'+style.kind+'-'+kind;s.mesh.position.set(0,0,0);s.mesh.quaternion.identity();s.mesh.scale.setScalar(1);s.mesh.material.opacity=style.alpha;s.mesh.visible=false;s.mesh.geometry.setDrawRange(0,0);return s;
  }
  // Build one hidden slot ahead of combat so the renderer can compile its shader before the first cut.
  function warm(){if(!slots.length){const s=acquire('trail',heat);if(s)release(s)}}
  function release(s){s.active=false;s.owner=null;s.mesh.visible=false;s.mesh.geometry.setDrawRange(0,0);if(s.slash)s.slash.visible=false}
  function vertex(s,i,x,y,z,color,light=1,u=.5,v=.5){const j=i*3;s.positions[j]=x;s.positions[j+1]=y;s.positions[j+2]=z;s.tints[j]=color.r*light;s.tints[j+1]=color.g*light;s.tints[j+2]=color.b*light;s.uvs[i*2]=u;s.uvs[i*2+1]=v}
  function upload(s,count){s.mesh.geometry.setDrawRange(0,count);s.mesh.geometry.attributes.position.needsUpdate=true;s.mesh.geometry.attributes.color.needsUpdate=true;s.mesh.geometry.attributes.uv.needsUpdate=true;s.mesh.visible=count>0}
  // One bounded mesh follows the actual segmented edge, rather than drawing
  // a straight chord through the empty center of a curved axe head.
  function curvedRibbon(s){
   const colors=palette(s.style);let written=0;
   for(let n=1;n<s.count;n++){
    const a=(s.start+n-1)%history,b=(s.start+n)%history,fa=Math.max(0,1-(time-s.times[a])/s.style.life),fb=Math.max(0,1-(time-s.times[b])/s.style.life);if(fa<=0&&fb<=0)continue;
    for(let j=1;j<s.pathCount;j++){
     const i0=(a*curvePoints+j-1)*3,i1=i0+3,i2=(b*curvePoints+j-1)*3,i3=i2+3;
     for(const [i,f,u,v]of [[i0,fa,(j-1)/(s.pathCount-1),0],[i1,fa,j/(s.pathCount-1),0],[i3,fb,j/(s.pathCount-1),1],[i0,fa,(j-1)/(s.pathCount-1),0],[i3,fb,j/(s.pathCount-1),1],[i2,fb,(j-1)/(s.pathCount-1),1]])vertex(s,written++,s.paths[i],s.paths[i+1],s.paths[i+2],colors.edge,f*.28,u,v);
    }
   }upload(s,written);
  }
  function ribbon(s){
   if(s.pathCount>2){curvedRibbon(s);return}
   const style=s.style,p=palette(style);let written=0;
   for(let n=1;n<s.count;n++){
    const a=(s.start+n-1)%history,b=(s.start+n)%history,ia=a*6,ib=b*6;
    const fadeA=Math.max(0,1-(time-s.times[a])/style.life),fadeB=Math.max(0,1-(time-s.times[b])/style.life);if(fadeA<=0&&fadeB<=0)continue;
    const ax=s.points[ia]+(s.points[ia+3]-s.points[ia])*style.inner,ay=s.points[ia+1]+(s.points[ia+4]-s.points[ia+1])*style.inner,az=s.points[ia+2]+(s.points[ia+5]-s.points[ia+2])*style.inner;
    const bx=s.points[ib]+(s.points[ib+3]-s.points[ib])*style.inner,by=s.points[ib+1]+(s.points[ib+4]-s.points[ib+1])*style.inner,bz=s.points[ib+2]+(s.points[ib+5]-s.points[ib+2])*style.inner;
    // With the streak art (fx-sprites.js) the texture runs along the cut: across the trail from the inner edge to the bright blade edge, along it from the blade to the fading tail.
    const va=1-.5*fadeA,vb=1-.5*fadeB;
    // Without the alpha artwork, retain the tip filament below. An untextured
    // blade-wide surface becomes an opaque fan over the robot's face and arms.
    if(streakMap){vertex(s,written++,ax,ay,az,p.edge,fadeA*.5,.12,va);vertex(s,written++,s.points[ia+3],s.points[ia+4],s.points[ia+5],p.core,fadeA,.5,va);vertex(s,written++,bx,by,bz,p.edge,fadeB*.5,.12,vb);
    vertex(s,written++,s.points[ia+3],s.points[ia+4],s.points[ia+5],p.core,fadeA,.5,va);vertex(s,written++,s.points[ib+3],s.points[ib+4],s.points[ib+5],p.core,fadeB,.5,vb);vertex(s,written++,bx,by,bz,p.edge,fadeB*.5,.12,vb);}
    // A narrow, bright filament follows the blade tip itself. The broad ribbon
    // above records the outer blade sweep; this centerline makes its direction
    // legible even against a dark or detailed model silhouette.
    axis.set(s.points[ib+3]-s.points[ia+3],s.points[ib+4]-s.points[ia+4],s.points[ib+5]-s.points[ia+5]);
    if(axis.lengthSq()>.000001){
     axis.normalize();const mx=(s.points[ia+3]+s.points[ib+3])*.5,my=(s.points[ia+4]+s.points[ib+4])*.5,mz=(s.points[ia+5]+s.points[ib+5])*.5;
     reference.copy(options.camera?options.camera.position:up.set(0,0,1)).sub(up.set(mx,my,mz)).normalize();
     side.crossVectors(axis,reference);if(side.lengthSq()<.000001)side.set(-axis.y,axis.x,0);side.normalize().multiplyScalar(.085*style.scale);
     const a0=s.points[ia+3]-side.x, a1=s.points[ia+4]-side.y, a2=s.points[ia+5]-side.z;
     const a3=s.points[ia+3]+side.x, a4=s.points[ia+4]+side.y, a5=s.points[ia+5]+side.z;
     const b0=s.points[ib+3]-side.x, b1=s.points[ib+4]-side.y, b2=s.points[ib+5]-side.z;
     const b3=s.points[ib+3]+side.x, b4=s.points[ib+4]+side.y, b5=s.points[ib+5]+side.z;
     vertex(s,written++,a0,a1,a2,p.edge,fadeA*.9,.5,va);vertex(s,written++,a3,a4,a5,p.core,fadeA*1.35,.5,va);vertex(s,written++,b0,b1,b2,p.edge,fadeB*.9,.5,vb);
     vertex(s,written++,a3,a4,a5,p.core,fadeA*1.35,.5,va);vertex(s,written++,b3,b4,b5,p.core,fadeB*1.35,.5,vb);vertex(s,written++,b0,b1,b2,p.edge,fadeB*.9,.5,vb);
    }
   }
   upload(s,written);
  }
  function thrustStrip(s){
   const i=((s.start+s.count-1)%history)*6,x=s.points[i],y=s.points[i+1],z=s.points[i+2],tx=s.points[i+3],ty=s.points[i+4],tz=s.points[i+5],p=palette(s.style);
   axis.set(tx-x,ty-y,tz-z).normalize();reference.set(Math.abs(axis.y)>.9?1:0,Math.abs(axis.y)>.9?0:1,0);side.crossVectors(axis,reference).normalize().multiplyScalar(.09);up.crossVectors(axis,side).normalize().multiplyScalar(.09);
   let n=0;for(const v of [side,up]){
    vertex(s,n++,x-v.x,y-v.y,z-v.z,p.edge,.12);vertex(s,n++,x+v.x,y+v.y,z+v.z,p.edge,.12);vertex(s,n++,tx-v.x,ty-v.y,tz-v.z,p.core);
    vertex(s,n++,x+v.x,y+v.y,z+v.z,p.edge,.12);vertex(s,n++,tx+v.x,ty+v.y,tz+v.z,p.core);vertex(s,n++,tx-v.x,ty-v.y,tz-v.z,p.core);
   }upload(s,n);
  }
  function trace(owner,strike,blade,combo){
   if(!blade||disposed)return false;const style=appearance(combo);let s=slots.find(s=>s.active&&s.kind==='trail'&&s.owner===owner&&s.strike===strike);
   if(!s){s=acquire('trail',style);if(!s)return false;s.owner=owner;s.strike=strike}
   const h=blade.hilt,t=blade.tip;
   if(s.slash&&blade.segments)s.slash.visible=false;
   if(s.slash&&!blade.segments){const center=side.copy(h).add(t).multiplyScalar(.5),direction=reference.copy(t).sub(h);if(s.count){const i=((s.start+s.count-1)%history)*6,last=up.set(s.points[i+3],s.points[i+4],s.points[i+5]),motion=axis.copy(t).sub(last);if(motion.lengthSq()>.0001){center.copy(t).add(last).multiplyScalar(.5);direction.copy(motion)}}s.slash.position.copy(center);s.slash.material.color.setHex(style.color);s.slash.material.opacity=style.alpha*.72;s.slash.scale.set(1.9,5.4,1);if(options.camera){const a=center.clone().project(options.camera),b=center.clone().add(direction).project(options.camera);s.slash.material.rotation=Math.atan2(b.y-a.y,(b.x-a.x)*(options.camera.aspect||1))-Math.PI/2}s.slash.visible=true}
   if(s.count){const i=((s.start+s.count-1)%history)*6,dx=t.x-s.points[i+3],dy=t.y-s.points[i+4],dz=t.z-s.points[i+5],hx=h.x-s.points[i],hy=h.y-s.points[i+1],hz=h.z-s.points[i+2],travel=dx*dx+dy*dy+dz*dz+hx*hx+hy*hy+hz*hz;
    if(travel<.0004&&!blade.segments){s.points[i]=h.x;s.points[i+1]=h.y;s.points[i+2]=h.z;s.points[i+3]=t.x;s.points[i+4]=t.y;s.points[i+5]=t.z;if(style.kind==='thrust')thrustStrip(s);else ribbon(s);return true}
    // A teleport must never create a long luminous bridge across the arena.
    if(travel>288){s.count=0;s.start=0}
   }
   let at=(s.start+s.count)%history;if(s.count===history){s.start=(s.start+1)%history;at=(s.start+s.count-1)%history}else s.count++;
   if(blade.segments?.length>1){const path=[blade.segments[0].hilt,...blade.segments.map(edge=>edge.tip)];s.pathCount=Math.min(curvePoints,path.length);for(let n=0;n<s.pathCount;n++)path[n].toArray(s.paths,(at*curvePoints+n)*3);}else s.pathCount=0;
   const i=at*6;s.points[i]=h.x;s.points[i+1]=h.y;s.points[i+2]=h.z;s.points[i+3]=t.x;s.points[i+4]=t.y;s.points[i+5]=t.z;s.times[at]=time;s.last=time;
   if(style.kind==='thrust')thrustStrip(s);else ribbon(s);return true;
  }
  function impact(position,forward,combo,contact={}){
   const style=contactStyle(combo,contact.guarded),s=acquire('impact',style);if(!s)return false;const p=palette(style);let n=0;
   axis.copy(contact.normal||forward).normalize();if(!contact.normal)axis.negate();if(axis.lengthSq()<.001)axis.set(0,0,1);s.mesh.position.copy(position).addScaledVector(axis,.08);reference.set(0,0,1);s.mesh.quaternion.setFromUnitVectors(reference,axis);
   if(s.slash){const tangent=contact.tangent||forward;s.slash.position.copy(position).addScaledVector(axis,.12);s.slash.material.color.setHex(style.color);s.slash.material.opacity=style.alpha*.88;s.slash.material.rotation=0;if(options.camera&&tangent){const a=position.clone().project(options.camera),b=position.clone().add(tangent).project(options.camera);s.slash.material.rotation=Math.atan2(b.y-a.y,(b.x-a.x)*(options.camera.aspect||1))-Math.PI/2}s.slash.scale.set(style.kind==='saber'?2.1:1.6,style.kind==='saber'?6:4.6,1);s.slash.visible=true}
   // The cut is centered on real armor contact and aligned with the actual blade's motion.
   side.copy(contact.tangent||reference).applyQuaternion(s.mesh.quaternion.clone().invert()).setZ(0);if(side.lengthSq()<.001)side.set(1,0,0);side.normalize();up.set(-side.y,side.x,0);
   if(style.cutLength){const length=style.cutLength*.5,width=style.cutWidth;
    for(const [t,w] of [[-length,0],[0,width],[length,0],[-length,0],[length,0],[0,-width]])vertex(s,n++,side.x*t+up.x*w,side.y*t+up.y*w,.035,p.core);
    for(const [t,w] of [[-length*1.12,0],[0,width*3],[length*1.12,0],[-length*1.12,0],[length*1.12,0],[0,-width*3]])vertex(s,n++,side.x*t+up.x*w,side.y*t+up.y*w,.02,p.edge,.35);
   }
   // The pressure ring belongs to a piston strike. Cutting weapons throw narrow
   // sparks from the actual contact; they do not paint a free-standing slash.
   if(style.kind==='thrust')for(let i=0;i<16;i++){
    const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
    for(const [angle,radius] of [[a,.72],[a,.84],[b,.72],[a,.84],[b,.84],[b,.72]])vertex(s,n++,Math.cos(angle)*radius,Math.sin(angle)*radius,0,p.edge,.55);
   }
   for(let i=0;i<style.rays;i++){
    const angle=i*Math.PI*2/style.rays+Math.atan2(side.y,side.x),c=Math.cos(angle),d=Math.sin(angle),length=(.85+(i%3)*.48)*style.scale,width=.04+(i%2)*.018,z=(i%3-1)*.22;
    vertex(s,n++,c*.14-d*width,d*.14+c*width,0,p.core);vertex(s,n++,c*.14+d*width,d*.14-c*width,0,p.core);vertex(s,n++,c*length-d*width*.25,d*length+c*width*.25,z,p.spark,.7);
    vertex(s,n++,c*.14+d*width,d*.14-c*width,0,p.core);vertex(s,n++,c*length+d*width*.25,d*length-c*width*.25,z,p.spark,.7);vertex(s,n++,c*length-d*width*.25,d*length+c*width*.25,z,p.spark,.7);
   }
   s.mesh.scale.setScalar(.5);upload(s,n);return true;
  }
  function update(dt){
   if(disposed)return;time+=Number.isFinite(dt)?Math.max(0,dt):0;
   for(const s of slots){if(!s.active)continue;const duration=s.style.life,age=time-(s.kind==='impact'?s.born:s.last);if(age>=duration){release(s);continue}
    if(s.kind==='impact'){const p=age/duration;s.mesh.scale.setScalar(.5+p*1.25);s.mesh.material.opacity=s.style.alpha*(1-p)*(1-p);if(s.slash)s.slash.material.opacity=s.style.alpha*.72*(1-p)}
    else if(s.style.kind==='thrust'){s.mesh.material.opacity=s.style.alpha*(1-age/duration);if(s.slash)s.slash.material.opacity=s.style.alpha*.48*(1-age/duration)}else{ribbon(s);if(s.slash)s.slash.material.opacity=s.style.alpha*.72*Math.max(0,1-age/duration)}
   }
  }
  function clear(){for(const s of slots)release(s)}
  function dispose(){clear();for(const s of slots){s.mesh.removeFromParent();s.mesh.geometry.dispose();s.mesh.material.dispose();if(s.slash){s.slash.removeFromParent();s.slash.material.dispose()}}slots.length=0;disposed=true;colors.clear()}
  function stats(){const active=slots.filter(s=>s.active);return{capacity,allocated:slots.length,active:active.length,visible:active.filter(s=>s.mesh.visible).length,trails:active.filter(s=>s.kind==='trail').length,impacts:active.filter(s=>s.kind==='impact').length,types:[...new Set(active.map(s=>s.style.kind))]}}
  return {trace,impact,update,clear,dispose,stats,warm,setTexture,setSlashTexture};
 }
 return Object.freeze({appearance,contactStyle,create});
});
