/* Weapon-bound melee trails. Cosmetic only; collision remains in the combat code. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MeleeEffects=api})(globalThis,function(){
 'use strict';
 /* 2027-01-01 user: every melee swing, every machine, must draw one big arc
    (reference: a white elliptical ribbon wrapping the whole body). The old
    ribbon lived .12-.22 s, so its tail died before the swing finished and
    only a short straight streak was left. Now the trail keeps the whole
    strike (life .36-.48 s), the outer edge is extrapolated past the blade
    tip (arc = hilt->outer / hilt->tip) so the arc wraps the body, the core
    is near-white, and samples are Catmull-Rom subdivided so the ribbon is
    a smooth curve, never chords. Cosmetic only; contact is unchanged. */
 const heat=Object.freeze({kind:'heat',color:0xf28b39,core:0xfff6e8,inner:.66,life:.34,alpha:.22,scale:1.15,rays:8,arc:1.26});
 const quick=Object.freeze({...heat,life:.3,alpha:.21,arc:1.2});
 const heavy=Object.freeze({...heat,inner:.62,life:.4,alpha:.24,scale:1.25,rays:10,arc:1.34});
 const saber=Object.freeze({kind:'saber',color:0xff58ba,core:0xffffff,inner:.62,life:.36,alpha:.22,scale:1.4,rays:8,arc:1.26});
 const heavySaber=Object.freeze({...saber,inner:.6,life:.42,alpha:.25,scale:1.6,rays:10,arc:1.4});
 /* 2027-01-02 user: Carlo's arc read thin/small on his slim frame. Carlo-only
    style: wider band (inner .48 -> arc 1.36, 1.375x the saber band), brighter
    and longer-lived, outer rim kept at 1.36x the tip so it does not promise
    reach the blade does not have. Only carlo-runtime passes style 'carlo'. */
 const carloSaber=Object.freeze({...saber,inner:.48,life:.46,alpha:.34,scale:1.5,arc:1.36});
 /* 2027-01-02 user: Carlo's somersault kick also gets an arc, in light blue
    so it reads apart from the white saber arcs. Same band/brightness system
    as carloSaber; shorter life (.26 s) because the flip turns a full
    circle in ~.6 s, so a saber-length trail would close into a disc.
    No flame on the foot (standing user rule). */
 const carloKick=Object.freeze({...carloSaber,kind:'kick',color:0x2fb2ff,core:0xbfe9ff,alpha:.4,life:.26});
 const thrust=Object.freeze({kind:'thrust',color:0xffbd73,core:0xfffaf0,inner:.7,life:.3,alpha:.24,scale:1.2,rays:10,arc:1.18});
 function appearance(combo){return combo.bunker||combo.style==='drive'?thrust:combo.style==='carlo-kick'?carloKick:combo.style==='carlo'?carloSaber:combo.weapon===5?(combo.heavy?heavySaber:saber):combo.heavy?heavy:combo.style==='quick'?quick:heat}
 const contactStyles=new WeakMap();
 function contactStyle(combo,guarded=false){const base=appearance(combo);let variants=contactStyles.get(base);if(!variants){variants=[];contactStyles.set(base,variants)}const key=guarded?1:0;if(variants[key])return variants[key];return variants[key]=Object.freeze({...base,kind:guarded?'guard':base.kind,color:guarded?0xffb34d:base.color,core:guarded?0xfff2c1:base.core,life:guarded?.14:base.kind==='thrust'?.18:.22,alpha:guarded?.8:.88,rays:guarded?7:base.rays,cutLength:guarded||base.kind==='thrust'?0:combo.weapon===5?(combo.heavy?3.8:3.2):2.8,cutWidth:combo.weapon===5?.16:.13});}
 function create(T,scene,options={}){
  const capacity=Math.max(1,Math.min(32,Math.floor(options.capacity||12))),history=Math.max(4,Math.min(96,Math.floor(options.history||56)));
  const curvePoints=13,rows=5,maxVertices=Math.max(4*history*(rows-1)*6,4*history*(curvePoints-1)*6,624),slots=[];let time=0,disposed=false;
  const axis=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(),reference=new T.Vector3();
  const colors=new Map();let streakMap=null,slashMap=null;
  // Effect art for the blade trails (2026-10-31 user); without it the trails stay plain colour ramps.
  function setTexture(map){streakMap=map||null;/* arc ribbon is a plain colour ramp: the streak alpha art multiplied in erased it (2027-01-01) */}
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
    const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
    const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;mesh.renderOrder=8;mesh.visible=false;scene.add(mesh);
    s={mesh,positions,tints,uvs,points:new Float32Array(history*6),paths:new Float32Array(history*curvePoints*3),pathCount:0,times:new Float64Array(history),active:false,slash:null};slots.push(s);
   }
   Object.assign(s,{active:true,kind,style,owner:null,strike:-1,count:0,pathCount:0,start:0,born:time,last:time});
   if(slashMap&&!s.slash){const material=new T.SpriteMaterial({map:slashMap,color:style.color,transparent:true,opacity:0,depthTest:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});s.slash=new T.Sprite(material);s.slash.visible=false;s.slash.frustumCulled=false;s.slash.renderOrder=9;s.slash.scale.set(2.3,6.2,1);scene.add(s.slash)}
   s.mesh.name='melee-'+style.kind+'-'+kind;s.mesh.position.set(0,0,0);s.mesh.quaternion.identity();s.mesh.scale.setScalar(1);s.mesh.material.opacity=style.alpha;s.mesh.visible=false;s.mesh.geometry.setDrawRange(0,0);return s;
  }
  // Build one hidden slot ahead of combat so the renderer can compile its shader before the first cut.
  function warm(){if(!slots.length){const s=acquire('trail',heat);if(s)release(s)}}
  function release(s){s.active=false;s.owner=null;s.mesh.visible=false;s.mesh.geometry.setDrawRange(0,0);if(s.slash)s.slash.visible=false}
  function vertex(s,i,x,y,z,color,light=1,u=.5,v=.5){const j=i*3;s.positions[j]=x;s.positions[j+1]=y;s.positions[j+2]=z;s.tints[j]=color.r*light;s.tints[j+1]=color.g*light;s.tints[j+2]=color.b*light;s.uvs[i*2]=u;s.uvs[i*2+1]=v}
  function upload(s,count){s.mesh.geometry.setDrawRange(0,count);s.mesh.geometry.attributes.position.needsUpdate=true;s.mesh.geometry.attributes.color.needsUpdate=true;s.mesh.geometry.attributes.uv.needsUpdate=true;s.mesh.visible=count>0}
  // 2027-01-01 v2 (user: the trail looked like a waved penlight, segmented
  // and kinked; a real swing cannot kink). Causes in v1: a narrow band
  // (inner .9 -> arc 1.25) hugging the tip, one hard-edged filament strip,
  // only 3 subdivisions between 60fps samples, and per-segment linear fade,
  // so every sample boundary showed as a joint. v2: a wide crescent
  // (inner ~.5 -> arc ~1.32) with 5 radial rows whose brightness rises and
  // falls smoothly to zero at both rims (no hard edge anywhere), Chaikin
  // corner-cutting x2 on the sample polyline (rounds the velocity kinks the
  // pose keyframes leave in the tip path, at any frame rate), smoothstep
  // fade, and width taper at tail and head so the crescent ends in points,
  // like the reference ellipse. Cosmetic only; contact is unchanged.
  const rowT=[0,.3,.55,.8,1],rowB=[0,.42,.78,.85,.1];
  const smooth01=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
  // Chaikin corner cutting on [x,y,z,fade] points; endpoints kept.
  function chaikin(pts){
   for(let it=0;it<2&&pts.length>2;it++){
    const out=[pts[0]];
    for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];
     out.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25,a[2]*.75+b[2]*.25,a[3]*.75+b[3]*.25]);
     out.push([a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75,a[2]*.25+b[2]*.75,a[3]*.25+b[3]*.75]);}
    out.push(pts[pts.length-1]);pts=out;
   }
   return pts;
  }
  function ribbon(s){
   if(s.pathCount>2){curvedRibbon(s);return}
   const style=s.style,p=palette(style);let written=0;
   if(s.count<2){upload(s,0);return}
   // Sample polylines: centre line of the crescent + radial direction.
   const centres=[],radials=[];
   for(let n=0;n<s.count;n++){
    const i=((s.start+n)%history)*6,age=time-s.times[(s.start+n)%history];
    const fade=smooth01(1-age/style.life);if(fade<=0&&n<s.count-1)continue;
    const hx=s.points[i],hy=s.points[i+1],hz=s.points[i+2];
    const dx=s.points[i+3]-hx,dy=s.points[i+4]-hy,dz=s.points[i+5]-hz;
    const c=(style.inner+style.arc)/2;
    centres.push([hx+dx*c,hy+dy*c,hz+dz*c,fade]);
    radials.push([dx*(style.arc-style.inner)/2,dy*(style.arc-style.inner)/2,dz*(style.arc-style.inner)/2,fade]);
   }
   if(centres.length<2){upload(s,0);return}
   const C=chaikin(centres),R=chaikin(radials);
   // Vertex grid: dense points x radial rows, soft brightness profile.
   const grid=[];
   for(let n=0;n<C.length;n++){
    const fade=C[n][3],head=smooth01(n/Math.max(1,C.length-1)*6),tail=Math.pow(fade,.4);
    const w=Math.min(1,tail*1.15)*(.25+.75*head),bright=Math.pow(fade,.75);
    const row=[];
    for(let r=0;r<rows;r++){
     const k=(rowT[r]*2-1)*w;
     row.push([C[n][0]+R[n][0]*k,C[n][1]+R[n][1]*k,C[n][2]+R[n][2]*k,bright*rowB[r],rowT[r]]);
    }
    grid.push(row);
   }
   const col={r:0,g:0,b:0};
   for(let n=1;n<grid.length;n++)for(let r=1;r<rows;r++){
    const quad=[grid[n-1][r-1],grid[n-1][r],grid[n][r],grid[n-1][r-1],grid[n][r],grid[n][r-1]];
    for(const v of quad){
     col.r=p.edge.r+(p.core.r-p.edge.r)*v[4];col.g=p.edge.g+(p.core.g-p.edge.g)*v[4];col.b=p.edge.b+(p.core.b-p.edge.b)*v[4];
     vertex(s,written++,v[0],v[1],v[2],col,v[3]*.95,v[4],v[3]);
    }
   }
   upload(s,written);
  }
  // Curved (segmented) blades: same smoothing along time, soft profile
  // across the edge, so the axe arc does not kink either.
  function curvedRibbon(s){
   const style=s.style,p=palette(style);let written=0;
   if(s.count<2){upload(s,0);return}
   const cols=[];
   for(let j=0;j<s.pathCount;j++){
    const pts=[];
    for(let n=0;n<s.count;n++){
     const a=(s.start+n)%history,age=time-s.times[a],fade=smooth01(1-age/style.life);
     if(fade<=0&&n<s.count-1)continue;
     const i=(a*curvePoints+j)*3;pts.push([s.paths[i],s.paths[i+1],s.paths[i+2],fade]);
    }
    cols.push(chaikin(pts));
   }
   const len=Math.min(...cols.map(c=>c.length));
   const col={r:0,g:0,b:0};
   for(let n=1;n<len;n++)for(let j=1;j<s.pathCount;j++){
    const t0=(j-1)/(s.pathCount-1),t1=j/(s.pathCount-1);
    const b0=Math.sin(Math.PI*Math.min(1,t0*.85+.08)),b1=Math.sin(Math.PI*Math.min(1,t1*.85+.08));
    const quad=[[cols[j-1][n-1],b0,t0],[cols[j][n-1],b1,t1],[cols[j][n],b1,t1],[cols[j-1][n-1],b0,t0],[cols[j][n],b1,t1],[cols[j-1][n],b0,t0]];
    for(const [v,b,t] of quad){
     col.r=p.edge.r+(p.core.r-p.edge.r)*t;col.g=p.edge.g+(p.core.g-p.edge.g)*t;col.b=p.edge.b+(p.core.b-p.edge.b)*t;
     vertex(s,written++,v[0],v[1],v[2],col,Math.pow(v[3],.75)*b*1.2,t,v[3]);
    }
   }
   upload(s,written);
  }
  function trace(owner,strike,blade,combo){
   if(!blade||disposed)return false;const style=appearance(combo);let s=slots.find(s=>s.active&&s.kind==='trail'&&s.owner===owner&&s.strike===strike);
   if(!s){s=acquire('trail',style);if(!s)return false;s.owner=owner;s.strike=strike}
   const h=blade.hilt,t=blade.tip;
   if(s.slash&&blade.segments)s.slash.visible=false;
   if(s.slash)s.slash.visible=false; /* arc ribbon replaces the straight slash sprite on trails (2027-01-01) */
   if(s.count){const i=((s.start+s.count-1)%history)*6,dx=t.x-s.points[i+3],dy=t.y-s.points[i+4],dz=t.z-s.points[i+5],hx=h.x-s.points[i],hy=h.y-s.points[i+1],hz=h.z-s.points[i+2],travel=dx*dx+dy*dy+dz*dz+hx*hx+hy*hy+hz*hz;
    if(travel<.0004&&!blade.segments){s.points[i]=h.x;s.points[i+1]=h.y;s.points[i+2]=h.z;s.points[i+3]=t.x;s.points[i+4]=t.y;s.points[i+5]=t.z;ribbon(s);return true}
    // A teleport must never create a long luminous bridge across the arena.
    if(travel>288){s.count=0;s.start=0}
   }
   let at=(s.start+s.count)%history;if(s.count===history){s.start=(s.start+1)%history;at=(s.start+s.count-1)%history}else s.count++;
   if(blade.segments?.length>1){const path=[blade.segments[0].hilt,...blade.segments.map(edge=>edge.tip)];s.pathCount=Math.min(curvePoints,path.length);for(let n=0;n<s.pathCount;n++)path[n].toArray(s.paths,(at*curvePoints+n)*3);}else s.pathCount=0;
   const i=at*6;s.points[i]=h.x;s.points[i+1]=h.y;s.points[i+2]=h.z;s.points[i+3]=t.x;s.points[i+4]=t.y;s.points[i+5]=t.z;s.times[at]=time;s.last=time;
   ribbon(s);return true;
  }
  function impact(position,forward,combo,contact={}){
   const style=contactStyle(combo,contact.guarded),s=acquire('impact',style);if(!s)return false;const p=palette(style);let n=0;
   axis.copy(contact.normal||forward).normalize();if(!contact.normal)axis.negate();if(axis.lengthSq()<.001)axis.set(0,0,1);s.mesh.position.copy(position).addScaledVector(axis,.08);reference.set(0,0,1);s.mesh.quaternion.setFromUnitVectors(reference,axis);
   if(s.slash){const tangent=contact.tangent||forward;s.slash.position.copy(position).addScaledVector(axis,.12);s.slash.material.color.setHex(style.color);s.slash.material.opacity=style.alpha*.88;s.slash.material.rotation=0;if(options.camera&&tangent){const a=position.clone().project(options.camera),b=position.clone().add(tangent).project(options.camera);s.slash.material.rotation=Math.atan2(b.y-a.y,(b.x-a.x)*(options.camera.aspect||1))-Math.PI/2}s.slash.scale.set(style.kind==='saber'?2.4:1.8,style.kind==='saber'?6.6:5.2,1);s.slash.visible=true}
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
   s.mesh.scale.setScalar(.65);upload(s,n);return true;
  }
  function update(dt){
   if(disposed)return;time+=Number.isFinite(dt)?Math.max(0,dt):0;
   for(const s of slots){if(!s.active)continue;const duration=s.style.life,age=time-(s.kind==='impact'?s.born:s.last);if(age>=duration){release(s);continue}
    if(s.kind==='impact'){const p=age/duration;s.mesh.scale.setScalar(.65+p*1.1);s.mesh.material.opacity=s.style.alpha*(1-p)*(1-p);if(s.slash)s.slash.material.opacity=s.style.alpha*.72*(1-p)}
    else{ribbon(s);if(s.slash)s.slash.material.opacity=s.style.alpha*.72*Math.max(0,1-age/duration)}
   }
  }
  function clear(){for(const s of slots)release(s)}
  function dispose(){clear();for(const s of slots){s.mesh.removeFromParent();s.mesh.geometry.dispose();s.mesh.material.dispose();if(s.slash){s.slash.removeFromParent();s.slash.material.dispose()}}slots.length=0;disposed=true;colors.clear()}
  function stats(){const active=slots.filter(s=>s.active);return{capacity,allocated:slots.length,active:active.length,visible:active.filter(s=>s.mesh.visible).length,trails:active.filter(s=>s.kind==='trail').length,impacts:active.filter(s=>s.kind==='impact').length,types:[...new Set(active.map(s=>s.style.kind))]}}
  return {trace,impact,update,clear,dispose,stats,warm,setTexture,setSlashTexture};
 }
 return Object.freeze({appearance,contactStyle,create});
});
