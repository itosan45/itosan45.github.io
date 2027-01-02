(function(root){
// Port set integrated 2026-12-29 (wave2 group1): gantry crane / warehouse /
// fuel tank / light tower / fence run / container stack for the Aktau harbour
// stage (stage12, aktau-harbor). Adapted from the approved 2026-12-28 trial
// (tool-trials-20261228/port-set/port-props.js): wrapped as a module, atlases
// halved to 512px like code-props, fence run centred on its origin. Geometry,
// pivots (trolley / shutter) and weathering are the trial's, unchanged.
// Code-made port set for robot-tps-3d (Caspian naval port stage).
// Extends the adopted code-props standard (2026-12-28): no mesh files, no
// external textures, canvas weathering atlas, seeded look, merged geometry
// so every part is 1-3 draw calls.
//
// Weathering follows physical reasons:
//  - rust at bottom edges / corners (splash, standing water, knocks)
//  - sun fade on top surfaces, drip streaks downward from fittings
//  - salt whitening bloom on seaward / upper faces (sea spray)
//  - stencil markings worn in speckles
'use strict';

// ---------- seeded rng ----------
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const clamp01=v=>Math.max(0,Math.min(1,v));

// ---------- canvas weathering atlas ----------
const REG={
  side:  {u:0.00,v:0.50,w:0.70,h:0.50},
  end:   {u:0.00,v:0.00,w:0.70,h:0.50},
  clean: {u:0.70,v:0.75,w:0.30,h:0.25},
  faded: {u:0.70,v:0.50,w:0.30,h:0.25},
  dark:  {u:0.70,v:0.25,w:0.30,h:0.25},
  steel: {u:0.70,v:0.00,w:0.30,h:0.25},
};
function rectPx(r,W,H){return{x:r.u*W,y:(1-r.v-r.h)*H,w:r.w*W,h:r.h*H};}
function shade(hex,f){const n=parseInt(hex.slice(1),16);
  const c=v=>Math.max(0,Math.min(255,Math.round(v*f)));
  return `rgb(${c(n>>16&255)},${c(n>>8&255)},${c(n&255)})`;}

function saltBloom(g,R,rnd,amount){
  // sea-spray salt: chalky white bloom, heavier toward the top / windward
  const n=Math.round(90*amount);
  for(let i=0;i<n;i++){
    const t=Math.pow(rnd(),1.4); // bias upward in canvas (y small = top)
    const x=R.x+rnd()*R.w, y=R.y+R.h*t*0.85, rad=14+rnd()*90;
    const gr=g.createRadialGradient(x,y,0,x,y,rad);
    gr.addColorStop(0,`rgba(240,244,238,${0.05+rnd()*0.10})`);
    gr.addColorStop(1,'rgba(240,244,238,0)');
    g.fillStyle=gr; g.fillRect(x-rad,y-rad,rad*2,rad*2);
  }
  // salt runnels: pale vertical trails where spray dried and ran
  for(let i=0;i<Math.round(20*amount);i++){
    const x=R.x+rnd()*R.w, y0=R.y+rnd()*R.h*0.3;
    g.fillStyle='rgba(235,240,232,0.10)';
    g.fillRect(x,y0,2+rnd()*5,R.h*(0.2+rnd()*0.45));
  }
}

function paintPanel(g,R,base,rnd,opt){
  opt=opt||{};
  g.save(); g.beginPath(); g.rect(R.x,R.y,R.w,R.h); g.clip();
  g.fillStyle=base; g.fillRect(R.x,R.y,R.w,R.h);
  for(let i=0;i<46;i++){ // soft colour mottle
    const x=R.x+rnd()*R.w,y=R.y+rnd()*R.h,rad=30+rnd()*150;
    const gr=g.createRadialGradient(x,y,0,x,y,rad);
    gr.addColorStop(0,rnd()<0.55?'rgba(255,255,240,0.10)':'rgba(10,14,8,0.12)');
    gr.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=gr; g.fillRect(x-rad,y-rad,rad*2,rad*2);
  }
  if(opt.seams){ g.fillStyle='rgba(0,0,0,0.28)';
    for(let i=1;i<opt.seams;i++){const x=R.x+R.w*i/opt.seams;g.fillRect(x-1,R.y,2,R.h);} }
  if(opt.hseams){ g.fillStyle='rgba(0,0,0,0.30)';
    for(let i=1;i<opt.hseams;i++){const y=R.y+R.h*i/opt.hseams;g.fillRect(R.x,y-1,R.w,2);} }
  let gr=g.createLinearGradient(0,R.y,0,R.y+R.h*0.45); // sun fade at top
  gr.addColorStop(0,'rgba(255,252,235,0.20)'); gr.addColorStop(1,'rgba(255,252,235,0)');
  g.fillStyle=gr; g.fillRect(R.x,R.y,R.w,R.h*0.45);
  if(opt.salt) saltBloom(g,R,rnd,opt.salt);
  for(let i=0;i<26;i++){ // drip streaks downward
    const x=R.x+rnd()*R.w,y0=R.y+rnd()*R.h*0.35,len=R.h*(0.15+rnd()*0.5);
    g.fillStyle=rnd()<0.5?'rgba(30,26,18,0.13)':'rgba(122,74,42,0.16)';
    g.fillRect(x,y0,1+rnd()*3,len);
  }
  for(let i=0;i<34;i++){ // scratches
    const x=R.x+rnd()*R.w,y=R.y+R.h*(0.25+rnd()*0.75);
    const a=(rnd()-0.5)*0.9,len=8+rnd()*70;
    g.strokeStyle=rnd()<0.6?'rgba(210,214,205,0.35)':'rgba(40,36,28,0.35)';
    g.lineWidth=1; g.beginPath(); g.moveTo(x,y);
    g.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len*0.4); g.stroke();
  }
  const chip=(cx,cy,s)=>{
    g.fillStyle=opt.concrete?'rgba(90,82,72,0.85)':'rgba(96,54,30,0.9)';
    g.beginPath(); const n=7;
    for(let i=0;i<n;i++){const a=i/n*Math.PI*2,r=s*(0.5+rnd()*0.7);
      const px=cx+Math.cos(a)*r,py=cy+Math.sin(a)*r*0.7;
      i?g.lineTo(px,py):g.moveTo(px,py);}
    g.closePath(); g.fill();
    g.fillStyle=opt.concrete?'rgba(120,110,96,0.5)':'rgba(150,88,44,0.55)';
    g.beginPath(); g.arc(cx,cy,s*0.45,0,7); g.fill();
  };
  for(let i=0;i<70;i++){const t=Math.pow(rnd(),1.8);
    chip(R.x+rnd()*R.w,R.y+R.h*(1-t*0.42),2+rnd()*7);}
  for(let i=0;i<16;i++){const left=rnd()<0.5;
    chip(R.x+(left?rnd()*R.w*0.05:R.w*(0.95+rnd()*0.05)),R.y+rnd()*R.h,2+rnd()*6);}
  for(let i=0;i<(opt.concrete?36:130);i++){ // rust bloom from bottom
    const t=Math.pow(rnd(),2.2);
    const x=R.x+rnd()*R.w,y=R.y+R.h*(1-t*0.30),r=3+rnd()*16*(1-t*0.6);
    g.fillStyle=`rgba(${110+rnd()*50|0},${58+rnd()*26|0},30,${0.10+rnd()*0.22})`;
    g.beginPath(); g.arc(x,y,r,0,7); g.fill();
  }
  gr=g.createLinearGradient(0,R.y+R.h*0.78,0,R.y+R.h); // bottom grime
  gr.addColorStop(0,'rgba(34,28,18,0)'); gr.addColorStop(1,'rgba(34,28,18,0.55)');
  g.fillStyle=gr; g.fillRect(R.x,R.y+R.h*0.78,R.w,R.h*0.22);
  if(opt.stencil){
    g.fillStyle='rgba(238,238,226,0.82)';
    g.font=`bold ${R.h*0.09*(opt.fontScale||1)|0}px monospace`;
    g.fillText(opt.stencil,R.x+R.w*0.06,R.y+R.h*0.24);
    if(opt.sub){g.font=`${R.h*0.05*(opt.fontScale||1)|0}px monospace`;
      g.fillText(opt.sub,R.x+R.w*0.06,R.y+R.h*0.35);}
    for(let i=0;i<130;i++){ g.fillStyle=base; g.globalAlpha=0.5+rnd()*0.5;
      g.fillRect(R.x+R.w*0.05+rnd()*R.w*0.5,R.y+R.h*0.10+rnd()*R.h*0.28,
                 1+rnd()*2.5,1+rnd()*2); }
    g.globalAlpha=1;
  }
  g.restore();
}

function paintSwatch(g,R,base,rnd,kind,opt){
  opt=opt||{};
  g.save(); g.beginPath(); g.rect(R.x,R.y,R.w,R.h); g.clip();
  g.fillStyle=base; g.fillRect(R.x,R.y,R.w,R.h);
  for(let i=0;i<900;i++){
    g.fillStyle=rnd()<0.5?'rgba(255,255,255,0.05)':'rgba(0,0,0,0.06)';
    g.fillRect(R.x+rnd()*R.w,R.y+rnd()*R.h,2,2);
  }
  if(kind==='faded'){
    g.fillStyle='rgba(255,252,235,0.22)'; g.fillRect(R.x,R.y,R.w,R.h);
    if(opt.salt) saltBloom(g,R,rnd,opt.salt);
    for(let i=0;i<26;i++){g.fillStyle='rgba(120,70,36,0.35)';
      g.beginPath(); g.arc(R.x+rnd()*R.w,R.y+rnd()*R.h,1+rnd()*4,0,7); g.fill();}
  }
  if(kind==='dark'){
    const gr=g.createLinearGradient(0,R.y+R.h*0.55,0,R.y+R.h);
    gr.addColorStop(0,'rgba(110,62,32,0)'); gr.addColorStop(1,'rgba(110,62,32,0.5)');
    g.fillStyle=gr; g.fillRect(R.x,R.y,R.w,R.h);
    for(let i=0;i<40;i++){const t=Math.pow(rnd(),1.6);
      g.fillStyle='rgba(140,80,40,0.4)';
      g.beginPath(); g.arc(R.x+rnd()*R.w,R.y+R.h*(1-t*0.4),2+rnd()*6,0,7); g.fill();}
  }
  if(kind==='steel'){
    for(let i=0;i<22;i++){g.fillStyle='rgba(122,74,42,0.28)';
      g.fillRect(R.x+rnd()*R.w,R.y+rnd()*R.h*0.5,1+rnd()*2,R.h*(0.2+rnd()*0.5));}
    if(opt.salt) saltBloom(g,R,rnd,opt.salt*0.7);
  }
  g.restore();
}

const _atlasCache={};
function makeAtlas(THREE,opt){
  if(typeof document==='undefined')return null; // geometry-only Node checks
  const key=JSON.stringify(opt);
  if(_atlasCache[key]) return _atlasCache[key];
  const W=1024,H=1024,cv=document.createElement('canvas');
  cv.width=W/2; cv.height=H/2;
  const g=cv.getContext('2d'),rnd=mulberry32(opt.seed||7);
  g.scale(.5,.5); // author in 1024 units, upload 512px atlases (code-props standard)
  paintPanel(g,rectPx(REG.side,W,H),opt.base,rnd,
    {stencil:opt.stencil,sub:opt.sub,fontScale:opt.fontScale,seams:opt.seams,hseams:opt.hseams,
     concrete:opt.concrete,salt:opt.salt});
  paintPanel(g,rectPx(REG.end,W,H),shade(opt.base,0.94),rnd,
    {seams:opt.endSeams||4,concrete:opt.concrete,salt:opt.salt,
     hseams:opt.endHseams});
  paintSwatch(g,rectPx(REG.clean,W,H),opt.base,rnd,'clean',opt);
  paintSwatch(g,rectPx(REG.faded,W,H),opt.base,rnd,'faded',opt);
  paintSwatch(g,rectPx(REG.dark,W,H),opt.dark||'#39412f',rnd,'dark',opt);
  paintSwatch(g,rectPx(REG.steel,W,H),'#7e8580',rnd,'steel',opt);
  const tex=new THREE.CanvasTexture(cv);
  tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=4;
  _atlasCache[key]=tex;
  return tex;
}

// ---------- geometry collector: many parts -> one merged mesh ----------
function mat4(THREE,x,y,z,rx,ry,rz){
  const m=new THREE.Matrix4();
  const q=new THREE.Quaternion().setFromEuler(
    new THREE.Euler(rx||0,ry||0,rz||0));
  m.compose(new THREE.Vector3(x||0,y||0,z||0),q,new THREE.Vector3(1,1,1));
  return m;
}
class Collector{
  constructor(THREE){this.T=THREE;this.pos=[];this.nor=[];this.uv=[];}
  // uvFn sees the vertex transformed by uvMatrix (default: matrix), so paint
  // can be projected in part-local space even when the part is placed far away
  add(geo,matrix,uvFn,uvMatrix){
    const T=this.T;
    let g=geo.index?geo.toNonIndexed():geo;
    g=g.clone(); g.applyMatrix4(matrix);
    const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;
    const src=geo.index?geo.toNonIndexed():geo;
    const sp=src.attributes.position;
    const v=new T.Vector3(),vp=new T.Vector3();
    const um=uvMatrix||matrix;
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i);
      this.pos.push(v.x,v.y,v.z);
      this.nor.push(n.getX(i),n.getY(i),n.getZ(i));
      vp.fromBufferAttribute(sp,i).applyMatrix4(um);
      const uv=uvFn(vp,[u?u.getX(i):0,u?u.getY(i):0],i);
      this.uv.push(uv[0],uv[1]);
    }
    return this;
  }
  box(w,h,d,x,y,z,uvFn,rx,ry,rz){
    return this.add(new this.T.BoxGeometry(w,h,d),
      mat4(this.T,x,y,z,rx,ry,rz),uvFn);
  }
  cyl(rt,rb,h,seg,x,y,z,uvFn,rx,ry,rz,open){
    return this.add(new this.T.CylinderGeometry(rt,rb,h,seg,1,!!open),
      mat4(this.T,x,y,z,rx,ry,rz),uvFn);
  }
  // box beam between two points (truss members, braces, cables as pipes)
  beam(x1,y1,z1,x2,y2,z2,t,uvFn){
    const T=this.T;
    const a=new T.Vector3(x1,y1,z1),b=new T.Vector3(x2,y2,z2);
    const dir=b.clone().sub(a),len=dir.length();
    const q=new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0,1,0),dir.normalize());
    const m=new T.Matrix4().compose(a.add(b).multiplyScalar(0.5),q,
      new T.Vector3(1,1,1));
    return this.add(new T.BoxGeometry(t,len,t),m,uvFn);
  }
  pipe(x1,y1,z1,x2,y2,z2,r,uvFn,seg){
    const T=this.T;
    const a=new T.Vector3(x1,y1,z1),b=new T.Vector3(x2,y2,z2);
    const dir=b.clone().sub(a),len=dir.length();
    const q=new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0,1,0),dir.normalize());
    const m=new T.Matrix4().compose(a.add(b).multiplyScalar(0.5),q,
      new T.Vector3(1,1,1));
    return this.add(new T.CylinderGeometry(r,r,len,seg||8,1,true),m,uvFn);
  }
  mesh(material,name){
    const T=this.T,g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(this.nor,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    const m=new T.Mesh(g,material);
    m.castShadow=m.receiveShadow=true; m.name=name||'prop';
    return m;
  }
}
const uvRect=r=>(p,uv)=>[r.u+uv[0]*r.w,r.v+uv[1]*r.h];
const uvSwatchV=(r,H)=>p=>[r.u+r.w/2,r.v+clamp01(p.y/H)*r.h];
const uvProjSide=(r,L,H)=>p=>[r.u+clamp01((p.x+L/2)/L)*r.w,r.v+clamp01(p.y/H)*r.h];
const uvProjEnd=(r,W,H)=>p=>[r.u+clamp01((p.z+W/2)/W)*r.w,r.v+clamp01(p.y/H)*r.h];
const uvBoxFaces=fns=>(p,uv,i)=>fns[Math.min(5,i/6|0)](p,uv,i);
function propMaterial(THREE,tex,rough,metal){
  return new THREE.MeshStandardMaterial({map:tex,roughness:rough??0.74,
    metalness:metal??0.32});
}

// ---------- container (variant of the adopted prop; seed = colour/grime) ----------
const CONT={L:6.06,H:2.59,W:2.44};
function containerAtlas(THREE,v){
  return makeAtlas(THREE,{base:v.base,dark:v.dark||shade(v.base,0.62),
    seed:v.seed,stencil:v.stencil,sub:v.sub||'MAX 30480 KG',
    endSeams:4,salt:v.salt??0.8});
}
// add a fixed-door container body into collector c, placed by `place`
function addContainerBody(THREE,c,place){
  const {L,H,W}=CONT;
  const side=uvProjSide(REG.side,L,H),end=uvProjEnd(REG.end,W,H);
  const darkV=uvSwatchV(REG.dark,H),steel=uvRect(REG.steel);
  const darkTop=uvRect({u:0.70,v:0.40,w:0.30,h:0.10});
  const put=(geo,local,uvFn)=>c.add(geo,
    new THREE.Matrix4().multiplyMatrices(place,local),uvFn,local);
  put(new THREE.BoxGeometry(L-0.12,H-0.16,W-0.12),mat4(THREE,0,H/2,0),
    uvBoxFaces([end,end,uvRect(REG.faded),uvRect(REG.dark),side,side]));
  const nRib=22;
  for(const sz of[-1,1]) for(let k=0;k<nRib;k++){
    const x=-L/2+0.35+k*((L-0.7)/(nRib-1));
    put(new THREE.BoxGeometry(0.09,H-0.34,0.06),
      mat4(THREE,x,H/2,sz*(W/2-0.03)),side);
  }
  for(let k=0;k<nRib;k++){
    const x=-L/2+0.35+k*((L-0.7)/(nRib-1));
    put(new THREE.BoxGeometry(0.09,0.05,W-0.3),
      mat4(THREE,x,H+0.01,0),uvRect(REG.faded));
  }
  for(const sx of[-1,1]) for(const sz of[-1,1])
    put(new THREE.BoxGeometry(0.16,H,0.16),
      mat4(THREE,sx*(L/2-0.08),H/2,sz*(W/2-0.08)),darkV);
  for(const sz of[-1,1]){
    put(new THREE.BoxGeometry(L,0.14,0.1),mat4(THREE,0,H-0.07,sz*(W/2-0.05)),darkTop);
    put(new THREE.BoxGeometry(L,0.18,0.1),mat4(THREE,0,0.09,sz*(W/2-0.05)),darkTop);
  }
  // both doors fixed (stacked / hanging containers do not open)
  for(const sgn of[-1,1]){
    put(new THREE.BoxGeometry(0.06,H-0.3,W/2-0.14),
      mat4(THREE,L/2,H/2,sgn*W/4),end);
    for(const dz of[0.25,0.85]){
      put(new THREE.CylinderGeometry(0.025,0.025,H-0.4,8,1,true),
        mat4(THREE,L/2+0.06,H/2,sgn*(W/2-dz)),steel);
      put(new THREE.BoxGeometry(0.05,0.06,0.34),
        mat4(THREE,L/2+0.09,1.05,sgn*(W/2-dz)-sgn*0.12),steel);
    }
  }
}
function makeContainerVariant(THREE,v){
  v=v||{base:'#5a6b4a',seed:11,stencil:'SHRIKE 07'};
  const mat=propMaterial(THREE,containerAtlas(THREE,v));
  const c=new Collector(THREE);
  addContainerBody(THREE,c,new THREE.Matrix4());
  const root=new THREE.Group(); root.name='container';
  root.add(c.mesh(mat,'container-body'));
  root.userData={collider:{type:'box',size:[CONT.L,CONT.H,CONT.W]},
    dims:{...CONT}};
  return root;
}

// container stack: many containers, merged per colour variant (1 call each)
const STACK_VARIANTS=[
  {base:'#5a6b4a',seed:11,stencil:'SHRIKE 07',salt:0.8},
  {base:'#7a4a38',seed:41,stencil:'KASPI 12',salt:1.1},
  {base:'#4a5d6e',seed:67,stencil:'NORD 03',salt:0.6},
  {base:'#6e6248',seed:83,stencil:'SHRIKE 21',salt:1.3},
];
function makeContainerStack(THREE,layout){
  layout=layout||defaultStackLayout();
  const byVariant=new Map();
  const colliders=[];
  layout.forEach((it,i)=>{
    const vi=it.variant??(i%STACK_VARIANTS.length);
    if(!byVariant.has(vi)) byVariant.set(vi,new Collector(THREE));
    addContainerBody(THREE,byVariant.get(vi),
      mat4(THREE,it.x,it.y,it.z,0,it.rotY||0,0));
    colliders.push({type:'box',size:[CONT.L,CONT.H,CONT.W],
      at:[it.x,it.y+CONT.H/2,it.z],rotY:it.rotY||0});
  });
  const root=new THREE.Group(); root.name='container-stack';
  for(const [vi,c] of byVariant){
    const mat=propMaterial(THREE,containerAtlas(THREE,STACK_VARIANTS[vi]));
    root.add(c.mesh(mat,'stack-variant-'+vi));
  }
  root.userData={colliders,count:layout.length,
    variants:[...byVariant.keys()].length};
  return root;
}
function defaultStackLayout(){
  const {L,H,W}=CONT,out=[];
  // front row (z=0): 2 wide x 2 high + 1 on top; back row offset
  const put=(x,level,z,variant,rotY)=>out.push({x,y:level*H,z,variant,rotY});
  put(-L/2-0.06,0,0,0); put(L/2+0.06,0,0,1);
  put(-L/2-0.06,1,0,2); put(L/2+0.06,1,0,3);
  put(-L/2-0.06,2,0,1);
  put(-L/2+0.4,0,-W-0.15,3); put(L/2+0.5,0,-W-0.15,0);
  put(L/2+0.5,1,-W-0.15,2);
  put(L+3.4,0,0.4,2,0.06); // one waiting aside, slightly askew
  return out;
}

// ---------- gantry crane (body + trolley/load pivot) ----------
function makeCrane(THREE){
  const tex=makeAtlas(THREE,{base:'#4e6a6e',dark:'#3d5254',seed:101,
    stencil:'PORT 03',sub:'SWL 40T',seams:8,salt:1.4});
  const mat=propMaterial(THREE,tex,0.68,0.45);
  const c=new Collector(THREE);
  const legX=7,legZ=3.4,topY=18;
  const darkV=uvSwatchV(REG.dark,topY),clean=uvRect(REG.clean),
        steel=uvRect(REG.steel),faded=uvRect(REG.faded);
  const sidePanel=uvProjSide(REG.side,16,topY);
  // legs (box columns) + feet on rail bogies
  for(const sx of[-1,1]) for(const sz of[-1,1]){
    c.box(0.85,topY,0.85,sx*legX,topY/2,sz*legZ,darkV);
    c.box(2.6,0.75,1.0,sx*legX,0.62,sz*legZ,darkV);          // bogie
    for(const dx of[-0.9,0.9])
      c.cyl(0.34,0.34,0.24,14,sx*legX+dx,0.34,sz*legZ+sz*0.55,
        uvRect({u:0.70,v:0.42,w:0.30,h:0.08}),Math.PI/2,0,0);
  }
  // portal beams across X at both leg pairs + sill beams along Z
  for(const sz of[-1,1])
    c.box(legX*2+0.9,1.1,0.8,0,topY-0.4,sz*legZ,clean);
  for(const sx of[-1,1]){
    c.box(0.7,0.9,legZ*2+0.8,sx*legX,topY-0.5,0,clean);
    c.box(0.5,0.6,legZ*2,sx*legX,6.5,0,darkV);
    // X-bracing on the side frames (the part that reads as "crane")
    c.beam(sx*legX,1.2,-legZ,sx*legX,topY-1.4,legZ,0.30,darkV);
    c.beam(sx*legX,1.2,legZ,sx*legX,topY-1.4,-legZ,0.30,darkV);
  }
  // main girder: truss along Z, seaward boom to z=-16, backreach to z=+8
  const gY=topY+1.6,gX=1.35,zA=-16,zB=8;
  for(const sx of[-1,1]){
    c.box(0.42,0.42,zB-zA,sx*gX,gY,(zA+zB)/2,clean);          // bottom chord
    c.box(0.36,0.36,zB-zA,sx*gX,gY+2.0,(zA+zB)/2,clean);      // top chord
    const n=12;
    for(let k=0;k<n;k++){ // truss diagonals + verticals
      const za=zA+(zB-zA)*k/n,zb=zA+(zB-zA)*(k+1)/n;
      c.beam(sx*gX,gY,za,sx*gX,gY+2.0,zb,0.20,darkV);
      c.beam(sx*gX,gY,za,sx*gX,gY+2.0,za,0.20,darkV);
    }
  }
  for(let k=0;k<=8;k++){ // cross frames over the girder
    const z=zA+(zB-zA)*k/8;
    c.box(gX*2+0.4,0.3,0.3,0,gY+2.0,z,darkV);
  }
  // tie rods from apex tower to boom tip / backreach
  const apexY=topY+7.5;
  for(const sx of[-1,1]){
    c.beam(sx*legX*0.55,topY,0,sx*0.8,apexY,0,0.4,darkV);
    c.pipe(sx*0.8,apexY,0,sx*gX,gY+2.0,zA+0.6,0.055,steel,6);
    c.pipe(sx*0.8,apexY,0,sx*gX,gY+2.0,zB-0.6,0.055,steel,6);
  }
  c.box(2.2,0.5,0.8,0,apexY,0,darkV);
  // machinery house + operator cab (hanging, glass band = dark swatch)
  c.box(4.4,2.2,3.8,0,gY+3.1,4.8,uvBoxFaces(
    [clean,clean,faded,uvRect(REG.dark),clean,clean]));
  c.box(1.7,1.9,1.7,-gX-0.4,gY-1.6,-5.5,uvBoxFaces(
    [uvRect(REG.dark),uvRect(REG.dark),faded,uvRect(REG.dark),
     uvRect(REG.dark),clean]));
  c.beam(-gX-0.4,gY-0.6,-5.5,-gX,gY+0.4,-5.5,0.16,darkV);
  // stairs tower on one leg: stringers + landings (reads at distance)
  for(let k=0;k<5;k++){
    const ly=3.2+k*3.4,lz=(k%2?1:-1)*1.4;
    c.box(0.95,0.12,2.2,legX+0.85,ly,lz,steel);
    c.beam(legX+0.4,ly-0.9,lz,legX+1.25,ly-0.05,lz,0.09,darkV);
  }
  c.beam(legX+0.95,1.0,-2.6,legX+0.95,topY-1,2.6,0.14,steel);
  const root=new THREE.Group(); root.name='crane';
  root.add(c.mesh(mat,'crane-body'));
  // trolley + cables + spreader + hanging container on one pivot
  const trolley=new THREE.Group(); trolley.name='trolley-pivot';
  trolley.position.set(0,gY-0.3,-9.5);
  const tc=new Collector(THREE);
  tc.box(3.1,0.7,2.6,0,0,0,clean);
  const loadY=-8.6; // spreader height below trolley
  for(const sx of[-1,1]) for(const sz of[-1,1])
    tc.pipe(sx*1.3,-0.3,sz*1.0,sx*2.7,loadY,sz*1.05,0.035,steel,6);
  tc.box(6.2,0.45,2.5,0,loadY-0.22,0,darkV); // spreader
  trolley.add(tc.mesh(mat,'trolley'));
  const lc=new Collector(THREE);
  addContainerBody(THREE,lc,mat4(THREE,0,loadY-0.45-CONT.H,0));
  const loadMat=propMaterial(THREE,containerAtlas(THREE,
    {base:'#7a4a38',seed:41,stencil:'KASPI 12',salt:1.1}));
  trolley.add(lc.mesh(loadMat,'hanging-container'));
  root.add(trolley);
  root.userData={sockets:{trolleyPivot:trolley},
    colliders:[
      ...[-1,1].flatMap(sx=>[-1,1].map(sz=>({type:'box',
        size:[0.85,topY,0.85],at:[sx*legX,topY/2,sz*legZ]}))),
      {type:'box',size:[3.4,2.6,24],at:[0,gY+1,-4]}],
    dims:{span:legX*2,height:apexY,boom:16}};
  return root;
}

// ---------- warehouse (body + shutter pivot) ----------
function makeWarehouse(THREE){
  const L=24,W=14,wallH=7,peakH=9.6;
  const tex=makeAtlas(THREE,{base:'#5f6459',dark:'#3d4038',seed:131,
    stencil:'WAREHOUSE 2',sub:'KASPI PORT',seams:12,endSeams:6,salt:0.7});
  const mat=propMaterial(THREE,tex,0.85,0.18);
  const c=new Collector(THREE);
  const side=uvProjSide(REG.side,L,wallH),end=uvProjEnd(REG.end,W,wallH);
  const darkV=uvSwatchV(REG.dark,wallH),steel=uvRect(REG.steel),
        faded=uvRect(REG.faded),clean=uvRect(REG.clean);
  // walls
  c.box(L,wallH,W,0,wallH/2,0,uvBoxFaces(
    [end,end,faded,uvRect(REG.dark),side,side]));
  // gable ends (triangles) + sloped roof sheets with ribs
  const gable=new THREE.Shape();
  gable.moveTo(-W/2,wallH); gable.lineTo(W/2,wallH); gable.lineTo(0,peakH);
  gable.closePath();
  for(const sx of[-1,1]){
    const geo=new THREE.ExtrudeGeometry(gable,{depth:0.18,bevelEnabled:false});
    geo.rotateY(Math.PI/2);
    c.add(geo,mat4(THREE,sx*(L/2)-0.09,0,0),end);
  }
  const slope=Math.atan2(peakH-wallH,W/2),slopeLen=Math.hypot(W/2,peakH-wallH)+0.5;
  for(const sz of[-1,1]){
    c.box(L+0.7,0.14,slopeLen,0,(wallH+peakH)/2+0.08,sz*W/4,
      clean,sz*slope,0,0);
    for(let k=0;k<24;k++){ // roof ribs running down the slope
      const x=-L/2+0.5+k*((L-1)/23);
      c.box(0.09,0.07,slopeLen-0.3,x,(wallH+peakH)/2+0.17,sz*W/4,
        steel,sz*slope,0,0);
    }
  }
  c.box(L+0.7,0.22,0.5,0,peakH+0.12,0,darkV); // ridge cap
  // corner posts, eaves gutter, vents
  for(const sx of[-1,1]) for(const sz of[-1,1])
    c.box(0.34,wallH,0.34,sx*(L/2-0.1),wallH/2,sz*(W/2-0.1),darkV);
  for(const sz of[-1,1])
    c.pipe(-L/2,wallH-0.15,sz*(W/2+0.18),L/2,wallH-0.15,sz*(W/2+0.18),
      0.09,steel,8);
  for(const x of[-8,0,8]){ // roof vents
    c.cyl(0.42,0.5,0.9,12,x,peakH+0.45,0,steel);
    c.cyl(0.05,0.62,0.5,12,x,peakH+1.1,0,darkV);
  }
  // high window strip on the front (dark glass band + mullions)
  c.box(L-3,1.1,0.08,0,5.9,W/2+0.03,uvRect({u:0.70,v:0.46,w:0.30,h:0.04}));
  for(let k=0;k<=14;k++)
    c.box(0.09,1.1,0.1,-(L-3)/2+k*((L-3)/14),5.9,W/2+0.04,steel);
  // loading dock + bollards
  c.box(L-4,1.1,2.6,0,0.55,W/2+1.3,uvBoxFaces(
    [end,end,clean,uvRect(REG.dark),side,side]));
  // sign board carrying the stencil (wall projection would hide it)
  c.box(7.5,0.9,0.12,0,6.28,W/2+0.10,uvBoxFaces(
    [darkV,darkV,darkV,darkV,
     uvRect({u:0.02,v:0.74,w:0.36,h:0.22}),darkV]));
  for(const x of[-9,-4.5,4.5,9])
    c.cyl(0.14,0.16,0.95,10,x,0.48,W/2+3.1,uvRect({u:0.70,v:0.42,w:0.30,h:0.08}));
  // fixed shutters (left/right): panel + horizontal slats
  const shutter=(cc,cx,cy,cz)=>{
    cc.box(4.2,4.6,0.1,cx,cy,cz,clean);
    for(let k=0;k<9;k++)
      cc.box(4.2,0.09,0.05,cx,cy-2.05+k*0.51,cz+0.06,
        uvRect({u:0.70,v:0.42,w:0.30,h:0.08}));
    cc.box(4.5,0.35,0.3,cx,cy+2.45,cz+0.05,darkV); // roller housing
  };
  shutter(c,-7.5,3.4,W/2+0.06);
  shutter(c, 7.5,3.4,W/2+0.06);
  const root=new THREE.Group(); root.name='warehouse';
  root.add(c.mesh(mat,'warehouse-body'));
  // centre shutter on a pivot at its top (roll up: raise + squash)
  const sc=new Collector(THREE);
  shutter(sc,0,-2.3,0);
  const shutterPivot=new THREE.Group(); shutterPivot.name='shutter-pivot';
  shutterPivot.position.set(0,5.7,W/2+0.06);
  shutterPivot.add(sc.mesh(mat,'warehouse-shutter'));
  root.add(shutterPivot);
  root.userData={sockets:{shutterPivot},
    colliders:[{type:'box',size:[L,peakH,W],at:[0,peakH/2,0]},
               {type:'box',size:[L-4,1.1,2.6],at:[0,0.55,W/2+1.3]}],
    dims:{L,H:peakH,W}};
  return root;
}

// ---------- fuel tank (1 draw call) ----------
function makeFuelTank(THREE){
  const R=5,H=8;
  const tex=makeAtlas(THREE,{base:'#8a8d84',dark:'#55584f',seed:149,
    stencil:'FUEL 03',sub:'NO SMOKING',fontScale:0.6,seams:10,salt:1.2});
  const mat=propMaterial(THREE,tex,0.62,0.42);
  const c=new Collector(THREE);
  const steel=uvRect(REG.steel),darkV=uvSwatchV(REG.dark,H),
        faded=uvRect(REG.faded);
  c.cyl(R,R,H,36,0,H/2,0,(p,uv)=>[REG.side.u+((uv[0]*3)%1)*REG.side.w,
    REG.side.v+uv[1]*REG.side.h],0,0,0,true);
  // shell course rings (horizontal stiffeners)
  for(const y of[H*0.30,H*0.62])
    c.cyl(R+0.05,R+0.05,0.16,36,0,y,0,darkV,0,0,0,true);
  // shallow cone roof + rim + centre vent
  c.cyl(0.4,R+0.12,1.15,36,0,H+0.57,0,faded,0,0,0,true);
  const rim=new THREE.TorusGeometry(R+0.02,0.07,6,36);
  c.add(rim,mat4(THREE,0,H,0,Math.PI/2,0,0),darkV);
  c.cyl(0.34,0.4,0.8,12,0,H+1.35,0,steel);
  c.cyl(0.04,0.55,0.45,12,0,H+1.95,0,darkV);
  // roof-edge railing: posts + two rails
  for(let k=0;k<18;k++){
    const a=k/18*Math.PI*2;
    c.pipe(Math.cos(a)*(R-0.25),H+0.15,Math.sin(a)*(R-0.25),
           Math.cos(a)*(R-0.25),H+1.15,Math.sin(a)*(R-0.25),0.03,steel,6);
  }
  for(const y of[H+0.65,H+1.15]){
    const rail=new THREE.TorusGeometry(R-0.25,0.03,5,36);
    c.add(rail,mat4(THREE,0,y,0,Math.PI/2,0,0),steel);
  }
  // ladder up the front with safety hoops
  const lz=R+0.28;
  for(const dx of[-0.24,0.24]) c.pipe(dx,0.2,lz,dx,H+0.4,lz,0.035,steel,6);
  for(let y=0.55;y<H+0.2;y+=0.42) c.pipe(-0.24,y,lz,0.24,y,lz,0.025,steel,5);
  for(let y=2.6;y<H;y+=1.5){
    const hoop=new THREE.TorusGeometry(0.42,0.025,5,12,Math.PI);
    c.add(hoop,mat4(THREE,0,y,lz-0.05,Math.PI/2,0,0),steel);
  }
  // inlet pipe run at the base + valve wheel
  c.pipe(-R-2.6,1.3,1.8,-R+0.4,1.3,1.8,0.21,steel,12);
  c.pipe(-R-2.2,0,-0+1.8,-R-2.2,1.3,1.8,0.09,darkV,8);
  c.pipe(-R-0.6,0.55,1.8,-R-0.6,2.2,1.8,0.17,steel,12);
  const wheel=new THREE.TorusGeometry(0.3,0.04,6,16);
  c.add(wheel,mat4(THREE,-R-0.6,1.5,2.25,0,0,0),darkV);
  for(let k=0;k<3;k++){
    const a=k/3*Math.PI;
    c.pipe(-R-0.6-Math.cos(a)*0.28,1.5-Math.sin(a)*0.28,2.25,
           -R-0.6+Math.cos(a)*0.28,1.5+Math.sin(a)*0.28,2.25,0.025,darkV,5);
  }
  // bund (containment) ring wall, concrete-dark, gap at the pipe run
  c.cyl(R+1.7,R+1.7,1.05,36,0,0.52,0,
    uvSwatchV(REG.dark,1.05),0,0,0,true);
  const bundRim=new THREE.TorusGeometry(R+1.7,0.07,6,36);
  c.add(bundRim,mat4(THREE,0,1.05,0,Math.PI/2,0,0),darkV);
  const root=new THREE.Group(); root.name='fuel-tank';
  root.add(c.mesh(mat,'tank-body'));
  root.userData={collider:{type:'cylinder',radius:R+1.7,height:H},
    dims:{L:(R+1.7)*2,H:H+2.2,W:(R+1.7)*2}};
  return root;
}

// ---------- light tower (1 draw call) ----------
function makeLightTower(THREE){
  const H=14;
  const tex=makeAtlas(THREE,{base:'#5d6660',dark:'#3a403c',seed:167,
    salt:1.2});
  const mat=propMaterial(THREE,tex,0.6,0.5);
  const c=new Collector(THREE);
  const steel=uvRect(REG.steel),darkV=uvSwatchV(REG.dark,H),
        faded=uvRect(REG.faded);
  c.box(1.5,0.7,1.5,0,0.35,0,darkV);                 // concrete-ish base block
  c.cyl(0.17,0.30,H,12,0,H/2+0.5,0,uvSwatchV(REG.clean,H),0,0,0,true);
  // climbing pegs + safety rail up one side
  for(let y=1.6;y<H-0.6;y+=0.55) c.pipe(-0.3,y,0,0.3,y,0,0.025,steel,5);
  c.pipe(0.34,1.4,0,0.34,H-0.4,0,0.03,steel,6);
  // head frame + 4 floodlight boxes angled down toward +Z
  c.box(2.5,0.18,0.18,0,H+0.55,0,steel);
  c.box(0.18,0.9,0.18,0,H+0.15,0,steel);
  for(const dx of[-0.95,-0.32,0.32,0.95]){
    c.box(0.52,0.36,0.3,dx,H+0.42,0.12,uvBoxFaces(
      [darkV,darkV,darkV,darkV,faded,darkV]),0.5,0,0);
    c.pipe(dx,H+0.55,0,dx,H+0.5,0.1,0.03,steel,5);
  }
  // junction box + cable conduit down the pole
  c.box(0.5,0.7,0.24,0,1.5,0.32,darkV);
  c.pipe(0.22,H+0.4,-0.1,0.22,1.8,-0.1,0.035,darkV,6);
  const root=new THREE.Group(); root.name='light-tower';
  root.add(c.mesh(mat,'tower-body'));
  root.userData={collider:{type:'cylinder',radius:0.75,height:H+0.8},
    dims:{L:2.5,H:H+0.8,W:1.5}};
  return root;
}

// ---------- fence panel / run (1 draw call per run) ----------
function addFencePanel(THREE,c,ox,oz,rotY){
  const L=6,H=2.6;
  const steel=uvRect(REG.steel),darkV=uvSwatchV(REG.dark,H);
  const cos=Math.cos(rotY||0),sin=Math.sin(rotY||0);
  const P=(x,y,z)=>[ox+x*cos+z*sin,y,oz-x*sin+z*cos];
  for(const x of[-L/2,0,L/2]){
    const [px,,pz]=P(x,0,0);
    c.cyl(0.055,0.055,H,8,px,H/2,pz,darkV,0,0,0,true);
    const [ax,ay,az]=P(x,H,0),[bx,by,bz]=P(x,H+0.42,0.42);
    c.pipe(ax,ay,az,bx,by,bz,0.03,steel,5); // angled barbed arm
  }
  for(const y of[0.25,H-0.12]){ // top/bottom rails
    const [ax,ay,az]=P(-L/2,y,0),[bx,by,bz]=P(L/2,y,0);
    c.pipe(ax,ay,az,bx,by,bz,0.035,steel,6);
  }
  // chain-link suggestion: two diagonal families, sparse enough to read
  const step=0.5;
  for(let x=-L/2;x<L/2;x+=step){
    let [ax,ay,az]=P(x,0.25,0),[bx,by,bz]=P(x+step,H-0.12,0);
    c.pipe(ax,ay,az,bx,by,bz,0.012,steel,4);
    [ax,ay,az]=P(x,H-0.12,0);[bx,by,bz]=P(x+step,0.25,0);
    c.pipe(ax,ay,az,bx,by,bz,0.012,steel,4);
  }
  for(let k=0;k<3;k++){ // barbed strands on the arms
    const y=H+0.14+k*0.14,z=0.14+k*0.14;
    const [ax,ay,az]=P(-L/2,y,z),[bx,by,bz]=P(L/2,y,z);
    c.pipe(ax,ay,az,bx,by,bz,0.014,darkV,4);
  }
}
function makeFenceRun(THREE,panels){
  panels=panels||4;
  const tex=makeAtlas(THREE,{base:'#6a7168',dark:'#454a44',seed:181,
    salt:1.3});
  const mat=propMaterial(THREE,tex,0.55,0.55);
  const c=new Collector(THREE);
  for(let i=0;i<panels;i++) addFencePanel(THREE,c,(i-(panels-1)/2)*6,0,0); // centred on origin for placement
  const root=new THREE.Group(); root.name='fence-run';
  root.add(c.mesh(mat,'fence-body'));
  root.userData={collider:{type:'box',size:[panels*6,3.0,0.5],
    at:[0,1.5,0]},dims:{L:panels*6,H:3.0,W:0.5},panels};
  return root;
}

const api=Object.freeze({makeCrane,makeWarehouse,makeFuelTank,makeLightTower,
  makeFenceRun,makeContainerStack,makeContainerVariant,STACK_VARIANTS});
if(typeof module!=='undefined')module.exports=api;
else root.PortProps=api;
})(globalThis);
