/* Shared vernier / thruster flame for every machine (2026-12-30 user: the nozzle fire looked polygonal,
   and it must be fixed on all machines, not just the player's).
   Variant B, chosen by the user from a three-way comparison: six crossed planes carrying a soft
   procedural teardrop texture, so the edges dissolve instead of ending in a hard silhouette.
   One place owns the shape and the material; legion-rig (standard / Grendel / heavy / legacy hover),
   the transformer ace, the B14 jump exhaust, the sortie jets, the ambush guards and the boss
   plumes all build their flames here. Ships and missiles keep their own exhausts.
   Geometry: base at the origin, tip at y=+1 (dir=1) or y=-1 (dir=-1, the transformer convention). */
(function(root){
 'use strict';
 let softTex=null;
 function texture(T){
  if(softTex)return softTex;
  const c=document.createElement('canvas');c.width=128;c.height=256;const g=c.getContext('2d');
  for(let i=0;i<26;i++){const t=i/25,y=246-t*232,
   r=34*(1-t*.72)*(.55+.45*Math.sin(Math.PI*Math.min(1,t*1.15))),
   grad=g.createRadialGradient(64,y,0,64,y,r);
   grad.addColorStop(0,'rgba(255,255,255,'+(.34*(1-t*.7))+')');
   grad.addColorStop(1,'rgba(255,255,255,0)');
   g.fillStyle=grad;g.beginPath();g.arc(64,y,r,0,7);g.fill()}
  softTex=new T.CanvasTexture(c);return softTex;
 }
 function geometry(T,width=1,dir=1){
  const pos=[],uv=[],index=[];let base=0;
  for(let i=0;i<6;i++){
   const g=new T.PlaneGeometry(width*1.25,1,1,4);g.translate(0,.5*dir,0);
   const pa=g.attributes.position,ua=g.attributes.uv;
   for(let v=0;v<pa.count;v++){const y=Math.abs(pa.getY(v));pa.setX(v,pa.getX(v)*(1-.3*y*y));
    if(dir<0)ua.setY(v,1-ua.getY(v))}
   g.rotateY(i*Math.PI/6);
   pos.push(...g.attributes.position.array);uv.push(...g.attributes.uv.array);
   index.push(...Array.from(g.index.array,v=>v+base));base+=g.attributes.position.count;g.dispose();
  }
  const out=new T.BufferGeometry();
  out.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  out.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  out.setIndex(index);return out;
 }
 function material(T,color=0xffffff,opacity=.9){
  return new T.MeshBasicMaterial({color,map:texture(T),transparent:true,opacity,
   blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,side:T.DoubleSide});
 }
 function mesh(T,{width=1,dir=1,color=0xffffff,opacity=.9}={}){
  const m=new T.Mesh(geometry(T,width,dir),material(T,color,opacity));
  m.frustumCulled=false;m.renderOrder=3;return m;
 }
 root.VernierFlame={geometry,material,mesh,texture};
})(typeof globalThis!=='undefined'?globalThis:this);
