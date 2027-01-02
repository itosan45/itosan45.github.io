(function(root){
// Code-made props for robot-tps-3d (adopted 2026-12-28): container / jersey
// barrier / drum. No mesh files, no external textures. Each prop is ONE merged
// mesh (container: +1 door-pivot mesh) with a canvas-generated weathering
// atlas, so draw calls per prop are 1-2 instead of ~24.
//
// Weathering follows physical reasons, not random noise:
//  - rust starts at the bottom edge (splash / standing water) and corners
//  - paint chips on edges and around fittings, showing rust underneath
//  - top surfaces fade from sun; vertical faces get drip streaks downward
//  - stencil markings wear away in speckles
'use strict';

// ---------- seeded rng (same look every run) ----------
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const clamp01=v=>Math.max(0,Math.min(1,v));

// ---------- canvas weathering atlas ----------
// Regions are in UV space (u right, v up). Canvas y is flipped on draw.
const REG = {
  side:  {u:0.00, v:0.50, w:0.70, h:0.50},  // long side panel (stencil here)
  end:   {u:0.00, v:0.00, w:0.70, h:0.50},  // end / door panel
  clean: {u:0.70, v:0.75, w:0.30, h:0.25},  // clean paint swatch (ribs etc.)
  faded: {u:0.70, v:0.50, w:0.30, h:0.25},  // sun-faded top swatch
  dark:  {u:0.70, v:0.25, w:0.30, h:0.25},  // dark frame, rust at bottom
  steel: {u:0.70, v:0.00, w:0.30, h:0.25},  // bare steel swatch
};
function rectPx(r,W,H){return {x:r.u*W, y:(1-r.v-r.h)*H, w:r.w*W, h:r.h*H};}

function shade(hex,f){const n=parseInt(hex.slice(1),16);
  const c=v=>Math.max(0,Math.min(255,Math.round(v*f)));
  return `rgb(${c(n>>16&255)},${c(n>>8&255)},${c(n&255)})`;}

function paintPanel(g,R,base,rnd,opt){
  opt=opt||{};
  g.save(); g.beginPath(); g.rect(R.x,R.y,R.w,R.h); g.clip();
  g.fillStyle=base; g.fillRect(R.x,R.y,R.w,R.h);
  // large soft colour mottle (uneven paint / fading patches)
  for(let i=0;i<46;i++){
    const x=R.x+rnd()*R.w, y=R.y+rnd()*R.h, rad=30+rnd()*150;
    const gr=g.createRadialGradient(x,y,0,x,y,rad);
    const light=rnd()<0.55;
    gr.addColorStop(0, light?'rgba(255,255,240,0.10)':'rgba(10,14,8,0.12)');
    gr.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=gr; g.fillRect(x-rad,y-rad,rad*2,rad*2);
  }
  // panel seams
  if(opt.seams){ g.fillStyle='rgba(0,0,0,0.28)';
    for(let i=1;i<opt.seams;i++){const x=R.x+R.w*i/opt.seams; g.fillRect(x-1,R.y,2,R.h);} }
  // sun fade toward the top edge
  let gr=g.createLinearGradient(0,R.y,0,R.y+R.h*0.45);
  gr.addColorStop(0,'rgba(255,252,235,0.20)'); gr.addColorStop(1,'rgba(255,252,235,0)');
  g.fillStyle=gr; g.fillRect(R.x,R.y,R.w,R.h*0.45);
  // drip streaks running downward from fittings / top edge
  for(let i=0;i<26;i++){
    const x=R.x+rnd()*R.w, y0=R.y+rnd()*R.h*0.35, len=R.h*(0.15+rnd()*0.5);
    g.fillStyle=rnd()<0.5?'rgba(30,26,18,0.13)':'rgba(122,74,42,0.16)';
    g.fillRect(x,y0,1+rnd()*3,len);
  }
  // scratches: bright metal showing through, mostly diagonal scrapes
  for(let i=0;i<34;i++){
    const x=R.x+rnd()*R.w, y=R.y+R.h*(0.25+rnd()*0.75);
    const a=(rnd()-0.5)*0.9, len=8+rnd()*70;
    g.strokeStyle=rnd()<0.6?'rgba(210,214,205,0.35)':'rgba(40,36,28,0.35)';
    g.lineWidth=1; g.beginPath(); g.moveTo(x,y);
    g.lineTo(x+Math.cos(a)*len, y+Math.sin(a)*len*0.4); g.stroke();
  }
  // paint chips near bottom edge and corners -> rust underneath
  const chip=(cx,cy,s)=>{
    g.fillStyle=opt.concrete?'rgba(90,82,72,0.85)':'rgba(96,54,30,0.9)'; g.beginPath();
    const n=7; for(let i=0;i<n;i++){const a=i/n*Math.PI*2, r=s*(0.5+rnd()*0.7);
      const px=cx+Math.cos(a)*r, py=cy+Math.sin(a)*r*0.7;
      i?g.lineTo(px,py):g.moveTo(px,py);} g.closePath(); g.fill();
    g.fillStyle=opt.concrete?'rgba(120,110,96,0.5)':'rgba(150,88,44,0.55)'; g.beginPath();
    g.arc(cx,cy,s*0.45,0,7); g.fill();
  };
  for(let i=0;i<70;i++){ // concentrated low: splash zone
    const t=Math.pow(rnd(),1.8);
    chip(R.x+rnd()*R.w, R.y+R.h*(1-t*0.42), 2+rnd()*7);
  }
  for(let i=0;i<16;i++){ // corners / edges take knocks
    const left=rnd()<0.5;
    chip(R.x+(left?rnd()*R.w*0.05:R.w*(0.95+rnd()*0.05)), R.y+rnd()*R.h, 2+rnd()*6);
  }
  // rust bloom creeping up from the bottom edge
  for(let i=0;i<(opt.concrete?36:130);i++){
    const t=Math.pow(rnd(),2.2);
    const x=R.x+rnd()*R.w, y=R.y+R.h*(1-t*0.30), r=3+rnd()*16*(1-t*0.6);
    g.fillStyle=`rgba(${110+rnd()*50|0},${58+rnd()*26|0},30,${0.10+rnd()*0.22})`;
    g.beginPath(); g.arc(x,y,r,0,7); g.fill();
  }
  // bottom grime band (mud splash / standing water line)
  gr=g.createLinearGradient(0,R.y+R.h*0.78,0,R.y+R.h);
  gr.addColorStop(0,'rgba(34,28,18,0)'); gr.addColorStop(1,'rgba(34,28,18,0.55)');
  g.fillStyle=gr; g.fillRect(R.x,R.y+R.h*0.78,R.w,R.h*0.22);
  if(opt.ribs){
    for(let i=0;i<22;i++){
      const x=R.x+R.w*(.03+.94*i/21);
      g.fillStyle='rgba(18,16,12,.32)';g.fillRect(x-3,R.y+8,5,R.h-16);
      g.fillStyle='rgba(255,239,195,.2)';g.fillRect(x+2,R.y+8,3,R.h-16);
    }
  }
  // stencil marking, worn
  if(opt.stencil){
    g.fillStyle='rgba(238,238,226,0.82)';
    g.font=`bold ${R.h*0.09|0}px monospace`;
    g.fillText(opt.stencil, R.x+R.w*0.06, R.y+R.h*0.24);
    if(opt.sub){ g.font=`${R.h*0.05|0}px monospace`;
      g.fillText(opt.sub, R.x+R.w*0.06, R.y+R.h*0.35); }
    // wear speckles knock the paint back off the letters
    for(let i=0;i<130;i++){
      g.fillStyle=base; g.globalAlpha=0.5+rnd()*0.5;
      g.fillRect(R.x+R.w*0.05+rnd()*R.w*0.5, R.y+R.h*0.10+rnd()*R.h*0.28,
                 1+rnd()*2.5, 1+rnd()*2);
    }
    g.globalAlpha=1;
  }
  g.restore();
}

function paintSwatch(g,R,base,rnd,kind){
  g.save(); g.beginPath(); g.rect(R.x,R.y,R.w,R.h); g.clip();
  g.fillStyle=base; g.fillRect(R.x,R.y,R.w,R.h);
  for(let i=0;i<900;i++){ // fine grain
    g.fillStyle=rnd()<0.5?'rgba(255,255,255,0.05)':'rgba(0,0,0,0.06)';
    g.fillRect(R.x+rnd()*R.w, R.y+rnd()*R.h, 2, 2);
  }
  if(kind==='faded'){ // sun-bleached, a few rust freckles
    g.fillStyle='rgba(255,252,235,0.22)'; g.fillRect(R.x,R.y,R.w,R.h);
    for(let i=0;i<26;i++){ g.fillStyle='rgba(120,70,36,0.35)';
      g.beginPath(); g.arc(R.x+rnd()*R.w,R.y+rnd()*R.h,1+rnd()*4,0,7); g.fill(); }
  }
  if(kind==='dark'){ // frame steel: rust takes the bottom first
    const gr=g.createLinearGradient(0,R.y+R.h*0.55,0,R.y+R.h);
    gr.addColorStop(0,'rgba(110,62,32,0)'); gr.addColorStop(1,'rgba(110,62,32,0.5)');
    g.fillStyle=gr; g.fillRect(R.x,R.y,R.w,R.h);
    for(let i=0;i<40;i++){ const t=Math.pow(rnd(),1.6);
      g.fillStyle='rgba(140,80,40,0.4)';
      g.beginPath(); g.arc(R.x+rnd()*R.w,R.y+R.h*(1-t*0.4),2+rnd()*6,0,7); g.fill(); }
  }
  if(kind==='steel'){
    for(let i=0;i<22;i++){ g.fillStyle='rgba(122,74,42,0.28)';
      g.fillRect(R.x+rnd()*R.w, R.y+rnd()*R.h*0.5, 1+rnd()*2, R.h*(0.2+rnd()*0.5)); }
  }
  g.restore();
}

const _atlasCache={};
function makeAtlas(THREE,opt){
  if(typeof document==='undefined')return null; // geometry-only Node checks
  const key=JSON.stringify(opt);
  if(_atlasCache[key]) return _atlasCache[key];
  const W=1024,H=1024, cv=document.createElement('canvas');
  cv.width=W/2; cv.height=H/2;
  const g=cv.getContext('2d'), rnd=mulberry32(opt.seed||7);
  g.scale(.5,.5); // author in 1024 units, upload 512px atlases
  paintPanel(g,rectPx(REG.side,W,H),opt.base,rnd,
    {ribs:opt.ribs,stencil:opt.stencil, sub:opt.sub, seams:opt.seams, concrete:opt.concrete});
  paintPanel(g,rectPx(REG.end,W,H),shade(opt.base,0.94),rnd,
    {seams:opt.endSeams||4, concrete:opt.concrete});
  paintSwatch(g,rectPx(REG.clean,W,H),opt.base,rnd,'clean');
  paintSwatch(g,rectPx(REG.faded,W,H),opt.base,rnd,'faded');
  paintSwatch(g,rectPx(REG.dark,W,H),opt.dark||'#39412f',rnd,'dark');
  paintSwatch(g,rectPx(REG.steel,W,H),'#7e8580',rnd,'steel');
  if(opt.stripe){ // worn reflective band (barrier)
    const R=rectPx(REG.side,W,H);
    g.save(); g.beginPath(); g.rect(R.x,R.y,R.w,R.h); g.clip();
    g.fillStyle='rgba(214,120,40,0.85)';
    g.fillRect(R.x,R.y+R.h*0.34,R.w,R.h*0.16);
    g.fillStyle='rgba(238,238,230,0.8)';
    g.fillRect(R.x,R.y+R.h*0.34,R.w,R.h*0.045);
    for(let i=0;i<420;i++){ g.fillStyle=opt.base; g.globalAlpha=0.4+rnd()*0.6;
      g.fillRect(R.x+rnd()*R.w,R.y+R.h*(0.32+rnd()*0.2),1+rnd()*5,1+rnd()*3); }
    g.globalAlpha=1;
    g.strokeStyle='rgba(40,40,38,0.5)'; g.lineWidth=1;
    for(let i=0;i<9;i++){ let x=R.x+rnd()*R.w,y=R.y;
      g.beginPath(); g.moveTo(x,y);
      while(y<R.y+R.h*(0.4+rnd()*0.5)){ x+=(rnd()-0.5)*14; y+=14+rnd()*22;
        g.lineTo(x,y); } g.stroke(); }
    g.restore();
  }
  const tex=new THREE.CanvasTexture(cv);
  tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=4;
  _atlasCache[key]=tex;
  return tex;
}

// ---------- geometry collector: many parts -> one merged mesh ----------
// uvFn(pos, uv, index) -> [u,v]; pos is the vertex AFTER the part transform,
// so painting can be projected in prop space (continuous across ribs).
class Collector{
  constructor(THREE){ this.T=THREE; this.pos=[]; this.nor=[]; this.uv=[]; }
  add(geo,matrix,uvFn){
    const T=this.T;
    let g=geo.index?geo.toNonIndexed():geo;
    g=g.clone(); g.applyMatrix4(matrix);
    const p=g.attributes.position, n=g.attributes.normal, u=g.attributes.uv;
    const v=new T.Vector3();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i);
      this.pos.push(v.x,v.y,v.z);
      this.nor.push(n.getX(i),n.getY(i),n.getZ(i));
      const uv=uvFn(v,[u?u.getX(i):0,u?u.getY(i):0],i);
      this.uv.push(uv[0],uv[1]);
    }
    return this;
  }
  box(w,h,d,x,y,z,uvFn,rotY){
    const T=this.T, m=new T.Matrix4();
    if(rotY) m.makeRotationY(rotY);
    m.setPosition(x,y,z);
    return this.add(new T.BoxGeometry(w,h,d),m,uvFn);
  }
  cyl(rt,rb,h,seg,x,y,z,uvFn,rotZ){
    const T=this.T, m=new T.Matrix4();
    if(rotZ) m.makeRotationZ(rotZ);
    m.setPosition(x,y,z);
    return this.add(new T.CylinderGeometry(rt,rb,h,seg,1,true),m,uvFn);
  }
  mesh(material,name){
    const T=this.T, g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(this.nor,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    const m=new T.Mesh(g,material);
    m.castShadow=m.receiveShadow=true; m.name=name||'prop';
    return m;
  }
}
// uv helpers
const uvRect=r=>(p,uv)=>[r.u+uv[0]*r.w, r.v+uv[1]*r.h];
const uvSwatchV=(r,H)=>p=>[r.u+r.w/2, r.v+clamp01(p.y/H)*r.h]; // rust by height
const uvProjSide=(r,L,H)=>p=>[r.u+clamp01((p.x+L/2)/L)*r.w, r.v+clamp01(p.y/H)*r.h];
const uvProjEnd=(r,W,H)=>p=>[r.u+clamp01((p.z+W/2)/W)*r.w, r.v+clamp01(p.y/H)*r.h];
// box face chunks (non-indexed): px,nx,py,ny,pz,nz, 6 verts each
const uvBoxFaces=fns=>(p,uv,i)=>fns[Math.min(5,i/6|0)](p,uv,i);

function propMaterial(THREE,tex,rough,metal){
  return new THREE.MeshStandardMaterial({map:tex,roughness:rough??0.74,
    metalness:metal??0.32});
}

// ---------- 1. 20ft container (2 draw calls: body + door pivot) ----------
function makeContainer(THREE,L=6.06,yardVariant=null){
  const H=yardVariant===null?2.59:2.62,W=2.44;
  const [base,dark,stencil,seed]=[
    ['#5a6b4a','#39412f','SHRIKE 07',11],
    ['#925136','#462e29','FREIGHT 26',73],
    ['#416782','#253748','PORT 53',91]
  ][yardVariant??0];
  const tex=makeAtlas(THREE,{base,dark,seed,stencil,ribs:yardVariant!==null,
    sub:'MAX 30480 KG',endSeams:4});
  const mat=propMaterial(THREE,tex);
  const side=uvProjSide(REG.side,L,H), end=uvProjEnd(REG.end,W,H);
  const c=new Collector(THREE);
  // shell: sides/ends projected (paint continuous), roof faded, floor dark
  c.box(L-0.12,H-0.16,W-0.12,0,H/2,0,uvBoxFaces(
    [end,end,uvRect(REG.faded),uvRect(REG.dark),side,side]));
  // corrugated ribs: same side projection, so stencil/rust flow over them
  const nRib=yardVariant===null?22:0;
  for(const sz of[-1,1]) for(let k=0;k<nRib;k++){
    const x=-L/2+0.35+k*((L-0.7)/(nRib-1));
    c.box(0.09,H-0.34,0.06,x,H/2,sz*(W/2-0.03),side);
  }
  for(let k=0;k<nRib;k++){ // roof ribs, sun-faded
    const x=-L/2+0.35+k*((L-0.7)/(nRib-1));
    c.box(0.09,0.05,W-0.3,x,H+0.01,0,uvRect(REG.faded));
  }
  // corner posts + rails: dark frame, rust by height
  const darkV=uvSwatchV(REG.dark,H);
  for(const sx of[-1,1]) for(const sz of[-1,1])
    c.box(0.16,H,0.16,sx*(L/2-0.08),H/2,sz*(W/2-0.08),darkV);
  const darkTop=uvRect({u:0.70,v:0.40,w:0.30,h:0.10});
  for(const sz of[-1,1]){
    c.box(L,0.14,0.1,0,H-0.07,sz*(W/2-0.05),darkTop);
    c.box(L,0.18,0.1,0,0.09,sz*(W/2-0.05),darkTop);
  }
  // fixed door (+X, far half) + its locking rods/handles
  c.box(0.06,H-0.3,W/2-0.14,L/2,H/2,W/4,end);
  const steel=uvRect(REG.steel);
  for(const dz of[0.25,0.85]){
    c.cyl(0.025,0.025,H-0.4,8,L/2+0.06,H/2,W/2-dz,steel);
    c.box(0.05,0.06,0.34,L/2+0.09,1.05,W/2-dz-0.12,steel);
  }
  const root=new THREE.Group(); root.name='container';
  root.add(c.mesh(mat,'container-body'));
  // opening door on a pivot (separate mesh so it can swing: +1 draw call)
  const dc=new Collector(THREE);
  dc.box(0.06,H-0.3,W/2-0.14,0,H/2,(W/2-0.14)/2,
    (p,uv,i)=>uvProjEnd(REG.end,W,H)({x:p.x,y:p.y,z:p.z-W/2+0.1},uv,i));
  for(const dz of[0.25,0.85]){
    dc.cyl(0.025,0.025,H-0.4,8,0.06,H/2,dz-0.1,steel);
    dc.box(0.05,0.06,0.34,0.09,1.05,dz+0.02,steel);
  }
  // Static stacks never open. Bake the door into the shell for one batch per paint.
  if(yardVariant!==null){
    const shell=root.children[0];
    const door=dc.mesh(mat,'container-door');
    c.add(door.geometry,new THREE.Matrix4().makeTranslation(L/2,0,-W/2+.1),(p,uv)=>uv);
    shell.geometry.dispose();door.geometry.dispose();root.remove(shell);
    root.add(c.mesh(mat,'container-body'));
    root.userData={dims:{L,H,W},collider:{type:'box',size:[L,H,W]}};
    return root;
  }
  const doorPivot=new THREE.Group(); doorPivot.name='door-pivot';
  doorPivot.position.set(L/2,0,-W/2+0.1);
  doorPivot.add(dc.mesh(mat,'container-door'));
  root.add(doorPivot);
  root.userData={sockets:{doorPivot},collider:{type:'box',size:[L,H,W]},
    dims:{L,H,W}};
  return root;
}

// ---------- 2. jersey barrier / 防壁 (1 draw call) ----------
function makeBarrier(THREE){
  const L=2.0,H=0.81,W=0.60;
  const tex=makeAtlas(THREE,{base:'#8d8d88',dark:'#5c5c58',seed:23,
    stencil:null,endSeams:2,concrete:true,stripe:true});
  const mat=propMaterial(THREE,tex,0.95,0.0);
  // jersey profile (x = length, shape plane = depth/height), extruded along L
  const s=new THREE.Shape();
  const prof=[[-0.30,0],[0.30,0],[0.30,0.10],[0.14,0.34],[0.11,0.72],
              [0.09,0.81],[-0.09,0.81],[-0.11,0.72],[-0.14,0.34],[-0.30,0.10]];
  prof.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));
  s.closePath();
  const geo=new THREE.ExtrudeGeometry(s,{depth:L,bevelEnabled:false});
  geo.rotateY(Math.PI/2); geo.translate(-L/2,0,0); // length -> X, profile -> ZY
  const c=new Collector(THREE);
  const side=uvProjSide(REG.side,L,H);
  c.add(geo,new THREE.Matrix4(),side);
  // steel lifting loops on top
  const steel=uvRect(REG.steel);
  for(const x of[-0.65,0.65]){
    const loop=new THREE.TorusGeometry(0.07,0.016,6,14,Math.PI);
    const m=new THREE.Matrix4(); m.setPosition(x,H-0.01,0);
    c.add(loop,m,steel);
  }
  const root=new THREE.Group(); root.name='barrier';
  root.add(c.mesh(mat,'barrier-body'));
  root.userData={collider:{type:'box',size:[L,H,W]},dims:{L,H,W}};
  return root;
}

// ---------- 3. drum can (1 draw call) ----------
function makeDrum(THREE){
  const R=0.30,H=0.90;
  const tex=makeAtlas(THREE,{base:'#4d5f63',dark:'#33403f',seed:37,
    stencil:'FUEL',sub:'200L',endSeams:1});
  const mat=propMaterial(THREE,tex,0.66,0.4);
  const c=new Collector(THREE);
  // side wall: wrap the side panel around (rust at bottom, stencil worn)
  c.cyl(R,R,H,28,0,H/2,0,uvRect(REG.side));
  // rolling ribs
  for(const y of[H*0.32,H*0.68])
    c.cyl(R+0.016,R+0.016,0.045,28,0,y,0,uvSwatchV(REG.clean,H));
  // top lid (faded, rust freckles) + rim + bung cap
  const lid=new THREE.CircleGeometry(R,28);
  const lm=new THREE.Matrix4().makeRotationX(-Math.PI/2); lm.setPosition(0,H,0);
  c.add(lid,lm,uvRect(REG.faded));
  const rim=new THREE.TorusGeometry(R-0.008,0.014,6,28);
  const rm=new THREE.Matrix4().makeRotationX(Math.PI/2); rm.setPosition(0,H-0.005,0);
  c.add(rim,rm,uvSwatchV(REG.dark,H));
  c.cyl(0.035,0.035,0.03,12,0.16,H+0.012,0.08,uvRect(REG.steel));
  // bottom rim takes the knocks and the rust
  const brim=new THREE.TorusGeometry(R-0.008,0.016,6,28);
  const bm=new THREE.Matrix4().makeRotationX(Math.PI/2); bm.setPosition(0,0.02,0);
  c.add(brim,bm,uvSwatchV(REG.dark,H));
  const root=new THREE.Group(); root.name='drum';
  root.add(c.mesh(mat,'drum-body'));
  root.userData={collider:{type:'cylinder',radius:R,height:H},
    dims:{L:R*2,H,W:R*2}};
  return root;
}

const api=Object.freeze({makeContainer,makeBarrier,makeDrum,Collector,makeAtlas,REG,propMaterial,uvRect,uvSwatchV,uvBoxFaces,uvProjSide,uvProjEnd,clamp01,mulberry32,shade,rectPx,paintPanel,paintSwatch});
if(typeof module!=='undefined')module.exports=api;
else root.CodeProps=api;
})(globalThis);
