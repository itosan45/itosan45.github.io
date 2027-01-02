(function(root){
'use strict';
// Code-made capital-ship props (wave 2 group 2, 2026-12-29): battleship main
// turret (unit A v2), air-carrier deck turret (unit G v2) and air-carrier
// body (unit G2 v2), approved 2026-12-28. Replaces battleship_turret.glb
// (3,175,140 B), carrier-turret.glb (479,364 B) and air-carrier.glb
// (2,548,272 B). Depends on code-props.js (Collector, makeAtlas, REG,
// propMaterial, uv*, paintPanel/paintSwatch, shade, rectPx).
// Orientation contracts (measured, see REPORT): battleship turret barrels
// -Z in GLB-local units (fleet-runtime scales 9.1248, mount->yaw->pitch);
// carrier turret barrels -Z, height 7.5, base y=0 (air-carrier SEATS);
// carrier body nose -X, 96 x 30.5 x 78.38, centre origin (SEATS/CORE/HATCH
// clear). The old GLB barrels actually faced +Z, opposite the -Z aim yaw;
// the code versions follow the aim convention, so visible barrels now agree
// with aim/fire direction.
// Templates are built once and cloned (shared geometry/material/atlas);
// shadows match the GLBs they replace (no cast; battleship turret receives).
const {Collector,makeAtlas,REG,propMaterial,uvRect,uvSwatchV,uvBoxFaces,clamp01,mulberry32,shade,rectPx,paintPanel,paintSwatch}=
  root.CodeProps||(typeof require==='function'&&require('./code-props.js'));

// ================= unit A: battleship main turret v2 =================
// Self-contained section (own REG layout / Collector / atlas), scoped so its
// helper names cannot collide with the shared base above.
const BattleshipTurret=(()=>{
// Code-made battleship main turret (unit A trial, 2026-12-28).
// Drop-in geometry for battleship_turret.glb (3,175,140B): same local units,
// same origins, same pivots, so fleet-runtime's scale 9.1248 and hierarchy
// (mount -> yaw -> pitch) work unchanged.
//   base origin  = deck contact point   (GLB TurretBase, bbox y 0..0.1597)
//   head origin  = cut plane            (GLB TurretHead, bbox y 0..0.9051)
//   pitch pivot  = 0.3629 above cut plane (trunnion centre)
//   barrels face -Z, 4 muzzles 2x2 at head-local
//     upper (+-0.145, 0.485, -0.94) / lower (+-0.150, 0.330, -0.70)
// Weathering follows physical reasons: heat tint + soot on barrels (firing),
// sun fade on top, rust + oil at the base ring (standing water, grease),
// salt whitening on upper/seaward faces, chips on edges (knocks).

function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const clamp01=v=>Math.max(0,Math.min(1,v));

// atlas regions (u,v,w,h), v measured from bottom
const REG={
  side: {u:0.00,v:0.50,w:0.62,h:0.50},  // hull side panel w/ stencil
  front:{u:0.00,v:0.00,w:0.62,h:0.50},  // mantlet / front plate
  top:  {u:0.62,v:0.75,w:0.38,h:0.25},  // sun-faded top
  dark: {u:0.62,v:0.50,w:0.38,h:0.25},  // shadowed / oily
  steel:{u:0.62,v:0.25,w:0.38,h:0.25},  // bare steel fittings
  heat: {u:0.62,v:0.00,w:0.38,h:0.25},  // barrel heat tint -> soot
};
function rectPx(r,W,H){return{x:r.u*W,y:(1-r.v-r.h)*H,w:r.w*W,h:r.h*H};}
function shade(hex,f){const n=parseInt(hex.slice(1),16);
  const c=v=>Math.max(0,Math.min(255,Math.round(v*f)));
  return `rgb(${c(n>>16&255)},${c(n>>8&255)},${c(n&255)})`;}

function saltBloom(g,R,rnd,amount){
  const n=Math.round(120*amount);
  for(let i=0;i<n;i++){
    const t=Math.pow(rnd(),1.4);
    const x=R.x+rnd()*R.w,y=R.y+R.h*t*0.85,rad=12+rnd()*80;
    const gr=g.createRadialGradient(x,y,0,x,y,rad);
    gr.addColorStop(0,`rgba(238,242,236,${0.08+rnd()*0.16})`);
    gr.addColorStop(1,'rgba(238,242,236,0)');
    g.fillStyle=gr;g.fillRect(x-rad,y-rad,rad*2,rad*2);
  }
  for(let i=0;i<Math.round(16*amount);i++){
    const x=R.x+rnd()*R.w,y0=R.y+rnd()*R.h*0.3;
    g.fillStyle='rgba(232,238,230,0.10)';
    g.fillRect(x,y0,2+rnd()*4,R.h*(0.2+rnd()*0.4));
  }
}
function chipsAndRust(g,R,rnd,base,opt){
  opt=opt||{};
  const chip=(cx,cy,s)=>{
    g.fillStyle='rgba(92,52,30,0.9)';g.beginPath();
    for(let i=0;i<7;i++){const a=i/7*Math.PI*2,r=s*(0.5+rnd()*0.7);
      const px=cx+Math.cos(a)*r,py=cy+Math.sin(a)*r*0.7;
      i?g.lineTo(px,py):g.moveTo(px,py);}
    g.closePath();g.fill();
    g.fillStyle='rgba(150,88,44,0.5)';g.beginPath();g.arc(cx,cy,s*0.45,0,7);g.fill();
  };
  for(let i=0;i<150;i++){const t=Math.pow(rnd(),1.8);
    chip(R.x+rnd()*R.w,R.y+R.h*(1-t*0.55),2+rnd()*9);}
  for(let i=0;i<14;i++){const left=rnd()<0.5;
    chip(R.x+(left?rnd()*R.w*0.04:R.w*(0.96+rnd()*0.04)),R.y+rnd()*R.h,2+rnd()*5);}
  for(let i=0;i<260;i++){const t=Math.pow(rnd(),2.2);
    const x=R.x+rnd()*R.w,y=R.y+R.h*(1-t*0.3),r=3+rnd()*14*(1-t*0.6);
    g.fillStyle=`rgba(${105+rnd()*50|0},${56+rnd()*24|0},30,${0.16+rnd()*0.30})`;
    g.beginPath();g.arc(x,y,r,0,7);g.fill();}
  let gr=g.createLinearGradient(0,R.y+R.h*0.8,0,R.y+R.h);
  gr.addColorStop(0,'rgba(30,26,18,0)');
  gr.addColorStop(1,`rgba(30,26,18,${opt.oil?0.75:0.5})`);
  g.fillStyle=gr;g.fillRect(R.x,R.y+R.h*0.8,R.w,R.h*0.2);
  if(opt.oil){ // grease weeping from the ring / trunnion seals
    for(let i=0;i<22;i++){const x=R.x+rnd()*R.w;
      g.fillStyle='rgba(16,15,12,0.35)';
      g.fillRect(x,R.y+R.h*(0.55+rnd()*0.3),2+rnd()*5,R.h*(0.15+rnd()*0.3));}
  }
}
function paintPanel(g,R,base,rnd,opt){
  opt=opt||{};
  g.save();g.beginPath();g.rect(R.x,R.y,R.w,R.h);g.clip();
  g.fillStyle=base;g.fillRect(R.x,R.y,R.w,R.h);
  for(let i=0;i<44;i++){
    const x=R.x+rnd()*R.w,y=R.y+rnd()*R.h,rad=28+rnd()*140;
    const gr=g.createRadialGradient(x,y,0,x,y,rad);
    gr.addColorStop(0,rnd()<0.4?'rgba(255,255,242,0.05)':'rgba(8,10,12,0.16)');
    gr.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=gr;g.fillRect(x-rad,y-rad,rad*2,rad*2);
  }
  if(opt.seams){g.fillStyle='rgba(0,0,0,0.30)';
    for(let i=1;i<opt.seams;i++){const x=R.x+R.w*i/opt.seams;g.fillRect(x-1,R.y,2,R.h);}}
  if(opt.hseams){g.fillStyle='rgba(0,0,0,0.32)';
    for(let i=1;i<opt.hseams;i++){const y=R.y+R.h*i/opt.hseams;g.fillRect(R.x,y-1,R.w,2);}}
  // rivet rows along panel seams
  g.fillStyle='rgba(0,0,0,0.35)';
  for(let i=0;i<opt.seams;i++){const x=R.x+R.w*i/opt.seams+7;
    for(let y=R.y+10;y<R.y+R.h-6;y+=26){g.beginPath();g.arc(x,y,2.2,0,7);g.fill();}}
  let gr=g.createLinearGradient(0,R.y,0,R.y+R.h*0.45);
  gr.addColorStop(0,'rgba(255,252,235,0.07)');gr.addColorStop(1,'rgba(255,252,235,0)');
  g.fillStyle=gr;g.fillRect(R.x,R.y,R.w,R.h*0.45);
  if(opt.salt)saltBloom(g,R,rnd,opt.salt);
  for(let i=0;i<60;i++){
    const x=R.x+rnd()*R.w,y0=R.y+rnd()*R.h*0.35;
    g.fillStyle=rnd()<0.5?'rgba(28,24,16,0.13)':'rgba(118,70,40,0.15)';
    g.fillRect(x,y0,1+rnd()*3,R.h*(0.15+rnd()*0.5));
  }
  for(let i=0;i<80;i++){
    const x=R.x+rnd()*R.w,y=R.y+R.h*(0.15+rnd()*0.75);
    const a=(rnd()-0.5)*0.9,len=8+rnd()*64;
    g.strokeStyle=rnd()<0.6?'rgba(205,210,202,0.32)':'rgba(36,32,26,0.32)';
    g.lineWidth=1;g.beginPath();g.moveTo(x,y);
    g.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len*0.4);g.stroke();
  }
  chipsAndRust(g,R,rnd,base,opt);
  if(opt.stencil){
    g.fillStyle='rgba(235,235,222,0.8)';
    g.font=`bold ${R.h*0.10|0}px monospace`;
    g.fillText(opt.stencil,R.x+R.w*0.07,R.y+R.h*0.26);
    if(opt.sub){g.font=`${R.h*0.055|0}px monospace`;
      g.fillText(opt.sub,R.x+R.w*0.07,R.y+R.h*0.37);}
    for(let i=0;i<120;i++){g.fillStyle=base;g.globalAlpha=0.5+rnd()*0.5;
      g.fillRect(R.x+R.w*0.06+rnd()*R.w*0.45,R.y+R.h*0.12+rnd()*R.h*0.28,
                 1+rnd()*2.5,1+rnd()*2);}
    g.globalAlpha=1;
  }
  g.restore();
}
function paintSwatch(g,R,base,rnd,kind,opt){
  opt=opt||{};
  g.save();g.beginPath();g.rect(R.x,R.y,R.w,R.h);g.clip();
  g.fillStyle=base;g.fillRect(R.x,R.y,R.w,R.h);
  for(let i=0;i<800;i++){
    g.fillStyle=rnd()<0.5?'rgba(255,255,255,0.05)':'rgba(0,0,0,0.06)';
    g.fillRect(R.x+rnd()*R.w,R.y+rnd()*R.h,2,2);
  }
  if(kind==='top'){ // sun fade + salt + rust freckles around fittings
    g.fillStyle='rgba(255,252,235,0.04)';g.fillRect(R.x,R.y,R.w,R.h);
    saltBloom(g,R,rnd,0.55);
    for(let i=0;i<40;i++){g.fillStyle='rgba(118,68,34,0.35)';
      g.beginPath();g.arc(R.x+rnd()*R.w,R.y+rnd()*R.h,1+rnd()*4,0,7);g.fill();}
  }
  if(kind==='dark'){
    const gr=g.createLinearGradient(0,R.y+R.h*0.5,0,R.y+R.h);
    gr.addColorStop(0,'rgba(104,58,30,0)');gr.addColorStop(1,'rgba(104,58,30,0.55)');
    g.fillStyle=gr;g.fillRect(R.x,R.y,R.w,R.h);
    chipsAndRust(g,R,rnd,base,{oil:true});
  }
  if(kind==='steel'){
    for(let i=0;i<20;i++){g.fillStyle='rgba(118,70,40,0.26)';
      g.fillRect(R.x+rnd()*R.w,R.y+rnd()*R.h*0.5,1+rnd()*2,R.h*(0.2+rnd()*0.5));}
    saltBloom(g,R,rnd,0.6);
  }
  if(kind==='heat'){ // barrel: breech paint -> heat blue/brown -> soot at muzzle
    const gr=g.createLinearGradient(R.x,0,R.x+R.w,0);
    gr.addColorStop(0,'rgba(0,0,0,0)');
    gr.addColorStop(0.45,'rgba(74,64,88,0.65)');   // heat tint band
    gr.addColorStop(0.75,'rgba(96,60,36,0.75)');     // oxidised brown
    gr.addColorStop(1,'rgba(12,11,10,0.92)');      // muzzle soot
    g.fillStyle=gr;g.fillRect(R.x,R.y,R.w,R.h);
    for(let i=0;i<130;i++){ // soot streaks blown back along the barrel
      const y=R.y+rnd()*R.h;
      g.fillStyle=`rgba(10,9,8,${0.12+rnd()*0.25})`;
      g.fillRect(R.x+R.w*(0.55+rnd()*0.3),y,R.w*(0.15+rnd()*0.3),1+rnd()*3);
    }
  }
  g.restore();
}
const _atlasCache={};
function makeTurretAtlas(THREE,seed){
  if(typeof document==='undefined')return null; // geometry-only Node checks
  const key='turret'+(seed||7);
  if(_atlasCache[key])return _atlasCache[key];
  const W=1024,H=1024,cv=document.createElement('canvas');
  cv.width=W;cv.height=H;
  const g=cv.getContext('2d'),rnd=mulberry32(seed||7);
  const hull='#20262d'; // dark naval grey, matches GLB render tone
  paintPanel(g,rectPx(REG.side,W,H),hull,rnd,
    {seams:6,hseams:3,salt:1.7,stencil:'01',oil:true});
  paintPanel(g,rectPx(REG.front,W,H),shade(hull,0.92),rnd,
    {seams:4,hseams:3,salt:0.8,oil:true});
  paintSwatch(g,rectPx(REG.top,W,H),shade(hull,0.9),rnd,'top');
  paintSwatch(g,rectPx(REG.dark,W,H),'#22262c',rnd,'dark');
  paintSwatch(g,rectPx(REG.steel,W,H),'#363e46',rnd,'steel');
  paintSwatch(g,rectPx(REG.heat,W,H),'#3d434a',rnd,'heat');
  const tex=new THREE.CanvasTexture(cv);
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  _atlasCache[key]=tex;
  return tex;
}

// ---------- geometry collector ----------
function mat4(THREE,x,y,z,rx,ry,rz,sx,sy,sz){
  const m=new THREE.Matrix4();
  const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0));
  m.compose(new THREE.Vector3(x||0,y||0,z||0),q,
            new THREE.Vector3(sx==null?1:sx,sy==null?1:sy,sz==null?1:sz));
  return m;
}
class Collector{
  constructor(THREE){this.T=THREE;this.pos=[];this.nor=[];this.uv=[];}
  add(geo,matrix,uvFn){
    const T=this.T;
    let g=geo.index?geo.toNonIndexed():geo.clone();
    const src=g.clone();
    g.applyMatrix4(matrix);
    const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;
    const sp=src.attributes.position,v=new T.Vector3(),vp=new T.Vector3();
    const nm=new T.Matrix3().getNormalMatrix(matrix);
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i);
      this.pos.push(v.x,v.y,v.z);
      vp.fromBufferAttribute(sp,i);
      const nv=new T.Vector3(n.getX(i),n.getY(i),n.getZ(i)).applyMatrix3(nm).normalize();
      this.nor.push(nv.x,nv.y,nv.z);
      const uv=uvFn(v,[u?u.getX(i):0,u?u.getY(i):0],nv);
      this.uv.push(uv[0],uv[1]);
    }
    return this;
  }
  box(w,h,d,x,y,z,uvFn,rx,ry,rz){
    return this.add(new this.T.BoxGeometry(w,h,d),mat4(this.T,x,y,z,rx,ry,rz),uvFn);}
  cyl(rt,rb,h,seg,x,y,z,uvFn,rx,ry,rz,open,sx,sz){
    return this.add(new this.T.CylinderGeometry(rt,rb,h,seg,1,!!open),
      mat4(this.T,x,y,z,rx,ry,rz,sx,1,sz),uvFn);}
  beam(x1,y1,z1,x2,y2,z2,t,uvFn){
    const T=this.T,a=new T.Vector3(x1,y1,z1),b=new T.Vector3(x2,y2,z2);
    const dir=b.clone().sub(a),len=dir.length();
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
    const m=new T.Matrix4().compose(a.add(b).multiplyScalar(0.5),q,new T.Vector3(1,1,1));
    return this.add(new T.BoxGeometry(t,len,t),m,uvFn);
  }

  // lofted hull: octagonal sections along z (tapered armour, hard edges)
  loft(sections,uvFn){
    const ring=sec=>{
      const [z,hw,yb,yt]=sec,c=Math.min(0.26,(yt-yb)*0.38),w=hw*0.56;
      return [[-w,yb,z],[w,yb,z],[hw,yb+c,z],[hw,yt-c,z],
              [w,yt,z],[-w,yt,z],[-hw,yt-c,z],[-hw,yb+c,z]];
    };
    const rings=sections.map(ring);
    const quad=(a,b,c2,d)=>{
      const T=this.T;
      const A=new T.Vector3(...a),B=new T.Vector3(...b),
            C=new T.Vector3(...c2),D=new T.Vector3(...d);
      const n=new T.Vector3().subVectors(B,A)
        .cross(new T.Vector3().subVectors(D,A)).normalize();
      for(const v of[A,B,C,A,C,D]){
        this.pos.push(v.x,v.y,v.z);this.nor.push(n.x,n.y,n.z);
        const uv=uvFn(v,[0,0],n);this.uv.push(uv[0],uv[1]);
      }
    };
    for(let i=0;i<rings.length-1;i++)
      for(let j=0;j<8;j++){
        const j2=(j+1)%8;
        quad(rings[i][j],rings[i][j2],rings[i+1][j2],rings[i+1][j]);
      }
    const cap=(r,flip)=>{
      const cen=[0,r.reduce((s,p)=>s+p[1],0)/8,r[0][2]];
      for(let j=0;j<8;j++){const j2=(j+1)%8;
        if(flip)quad(cen,r[j2],r[j],r[j]);else quad(cen,r[j],r[j2],r[j2]);}
    };
    cap(rings[0],true);cap(rings[rings.length-1],false);
    return this;
  }
  build(THREE,material,name){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(this.nor,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    const mesh=new THREE.Mesh(g,material);
    mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;
    return mesh;
  }
}
// uv helpers: project part-local coords into an atlas region
function uvSide(r){return v=>[r.u+clamp01((v.z+0.95)/1.9)*r.w,
                             r.v+clamp01(v.y/0.95)*r.h];}
function uvFront(r){return v=>[r.u+clamp01((v.x+0.93)/1.86)*r.w,
                              r.v+clamp01(v.y/0.95)*r.h];}
function uvTop(r){return v=>[r.u+clamp01((v.x+0.93)/1.86)*r.w,
                            r.v+clamp01((v.z+0.95)/1.9)*r.h];}
function uvSwatch(r){return (v,uv)=>[r.u+clamp01(uv[0])*r.w,r.v+clamp01(uv[1])*r.h];}
function uvBarrel(r){return v=>[r.u+clamp01((-v.z-0.52)/0.46)*r.w,
                               r.v+clamp01((v.y-0.2)/0.5)*r.h];}

// ---------- turret factory ----------
const TURRET={
  scale:9.1248, baseH:0.1597, pitchH:0.3629,
  muzzles:[[-0.145,0.485,-0.94],[0.145,0.485,-0.94],
           [-0.150,0.330,-0.70],[0.150,0.330,-0.70]],
};
function turretMaterial(THREE,seed){
  return new THREE.MeshStandardMaterial({
    map:makeTurretAtlas(THREE,seed),color:0x98a0a8,roughness:0.78,metalness:0.35});
}
function buildTurretBase(THREE,seed){
  const c=new Collector(THREE);
  const dark=uvSwatch(REG.dark),steel=uvSwatch(REG.steel),side=uvSide(REG.side);
  // oval barbette disc: GLB bbox x +-0.675, z -0.888..0.467, y 0..0.1597
  c.cyl(0.66,0.675,0.10,36,0,0.05,0.21,dark,0,0,0,false,1,1.005);
  c.cyl(0.625,0.66,0.06,36,0,0.13,0.21,side,0,0,0,false,1,1.005);
  // race ring the head sits in + grease-dark inner lip
  c.cyl(0.60,0.625,0.035,36,0,0.145,0.21,steel,0,0,0,true,1,1.005);
  // ring bolts (knocks + rust collect here)
  for(let i=0;i<24;i++){const a=i/24*Math.PI*2;
    c.cyl(0.018,0.018,0.03,6,Math.cos(a)*0.635,0.165,0.21+Math.sin(a)*0.638,dark);}
  // front splash wedge + rear access step
  c.box(0.5,0.07,0.22,0,0.035,-0.42,side,0.35,0,0);
  c.box(0.44,0.05,0.18,0,0.025,0.82,dark);
  // v2 detail: traverse gear teeth, access panels, conduit, lifting lugs
  for(let i=0;i<40;i++){const a=i/40*Math.PI*2;
    c.box(0.045,0.05,0.045,Math.cos(a)*0.655,0.105,0.21+Math.sin(a)*0.66,dark,0,-a,0);}
  for(const sx of[-0.42,0,0.42])c.box(0.30,0.09,0.025,sx,0.075,-0.40,steel,0.18,0,0);
  c.beam(-0.55,0.16,0.55,0.55,0.16,0.55,0.028,steel);
  for(const sx of[-0.5,0.5])c.box(0.06,0.10,0.05,sx,0.17,0.62,dark);
  const mesh=c.build(THREE,turretMaterial(THREE,seed),'TurretBase');
  mesh.userData.collider={type:'cylinder',r:0.675,h:TURRET.baseH,center:[0,0.08,0.21]};
  return mesh;
}
function buildTurretHead(THREE,seed){
  const c=new Collector(THREE);
  const side=uvSide(REG.side),front=uvFront(REG.front),top=uvTop(REG.top);
  const dark=uvSwatch(REG.dark),steel=uvSwatch(REG.steel),heat=uvBarrel(REG.heat);
  // v2: hull sections mirrored from GLB z-slices (barrels +Z in GLB -> -Z here).
  // Front/mantlet face sits at z~-0.52 so barrels protrude like the GLB
  // (v1 hull reached z-0.80 and swallowed the lower barrels).
  c.loft([
    [-0.52,0.49,0.10,0.61],[-0.40,0.52,0.02,0.66],[-0.25,0.53,0.00,0.69],
    [-0.10,0.67,0.00,0.72],[0.05,0.70,0.00,0.90],[0.20,0.70,0.00,0.91],
    [0.35,0.68,0.00,0.83],[0.50,0.57,0.00,0.72],[0.65,0.50,0.00,0.67],
    [0.80,0.37,0.00,0.64],[0.95,0.23,0.11,0.56],
  ],(v,uv,n)=>Math.abs(n.y)>0.55?top(v):(Math.abs(n.x)>0.4?side(v):front(v)));
  // stepped armour bands / panel ribs around hull (GLB detail density)
  for(const [z,hw,yt] of [[-0.38,0.54,0.67],[-0.08,0.69,0.73],[0.22,0.72,0.92],[0.48,0.59,0.73],[0.72,0.44,0.66]]){
    c.box(hw*2+0.03,0.035,0.045,0,yt-0.02,z,steel);
    for(const sx of[-1,1])c.box(0.022,yt*0.60,0.035,sx*(hw+0.002),yt*0.38,z,steel);
  }
  // skirt ring + grease lip
  c.cyl(0.58,0.63,0.08,36,0,0.04,0.12,dark,0,0,0,false,1,1.18);
  c.cyl(0.63,0.65,0.03,36,0,0.015,0.12,steel,0,0,0,true,1,1.18);
  // rear bustle: vent slats, door outline, stowage, exhaust stacks
  for(let i=0;i<6;i++)c.box(0.36,0.028,0.035,0,0.36+i*0.05,0.93,dark);
  c.box(0.34,0.42,0.03,0,0.42,0.90,front);
  for(const sx of[-0.20,0.20]){c.cyl(0.045,0.055,0.20,12,sx,0.70,0.62,dark);
    c.cyl(0.06,0.06,0.035,12,sx,0.81,0.62,steel);}
  c.box(0.24,0.11,0.34,-0.18,0.70,0.58,side);
  c.box(0.22,0.10,0.30,0.20,0.68,0.60,side);
  // trunnion discs: mirrored centre z=+0.18, outer x +-0.93 (GLB width)
  for(const s of[-1,1]){
    c.cyl(0.21,0.32,0.16,32,s*0.78,0.36,0.18,steel,0,0,s*Math.PI/2);
    c.cyl(0.17,0.25,0.19,28,s*0.785,0.36,0.18,steel,0,0,s*Math.PI/2);
    c.cyl(0.15,0.15,0.22,24,s*0.79,0.36,0.18,dark,0,0,Math.PI/2);
    c.cyl(0.07,0.07,0.26,16,s*0.80,0.36,0.18,steel,0,0,Math.PI/2);
    for(let i=0;i<12;i++){const a=i/12*Math.PI*2;
      c.cyl(0.019,0.019,0.05,6,s*0.875,0.36+Math.sin(a)*0.255,0.18+Math.cos(a)*0.255,dark,0,0,Math.PI/2);}
    for(let i=0;i<8;i++){const a=i/8*Math.PI*2+0.4;
      c.cyl(0.016,0.016,0.05,6,s*0.89,0.36+Math.sin(a)*0.17,0.18+Math.cos(a)*0.17,steel,0,0,Math.PI/2);}
    // cheek armour: two stepped plates disc->mantlet, with bolts
    c.box(0.055,0.34,0.52,s*0.68,0.30,-0.08,side,0,0,s*0.10);
    c.box(0.045,0.30,0.36,s*0.60,0.32,-0.28,front,0,0,s*0.06);
    for(let i=0;i<5;i++)c.cyl(0.017,0.017,0.04,6,s*0.715,0.18+i*0.08,-0.30,dark,0,0,Math.PI/2);
    // side pipes / conduit runs + junction boxes (hydraulics)
    c.beam(s*0.71,0.18,0.42,s*0.66,0.24,-0.30,0.030,steel);
    c.beam(s*0.71,0.26,0.42,s*0.66,0.32,-0.30,0.022,dark);
    c.box(0.07,0.16,0.22,s*0.70,0.34,0.30,steel);
    c.box(0.06,0.12,0.16,s*0.68,0.52,-0.02,dark);
    // grab handles + lifting eyes
    c.beam(s*0.70,0.60,0.02,s*0.70,0.60,0.30,0.024,steel);
    c.beam(s*0.68,0.58,-0.34,s*0.68,0.58,-0.12,0.022,steel);
    c.box(0.04,0.09,0.10,s*0.42,0.94,0.28,dark);
  }
  // mantlet: stepped plates the barrels pass through, ribs + bolts
  c.box(0.62,0.52,0.16,0,0.42,-0.36,front,-0.06,0,0);
  c.box(0.54,0.44,0.14,0,0.42,-0.43,front,-0.06,0,0);
  c.box(0.66,0.09,0.20,0,0.68,-0.38,front,-0.10,0,0);
  c.box(0.66,0.08,0.18,0,0.16,-0.36,front,0.08,0,0);
  for(const y of[0.24,0.42,0.60])c.box(0.56,0.028,0.03,0,y,-0.51,steel);
  for(const sx of[-0.26,0.26])for(let i=0;i<4;i++)
    c.cyl(0.018,0.018,0.04,6,sx,0.24+i*0.12,-0.51,dark,Math.PI/2,0,0);
  c.box(0.10,0.30,0.10,0,0.42,-0.46,dark); // centre divider between barrel pairs
  // 4 barrels 2x2: stepped segments, collars, muzzle brake rings+slots.
  // Muzzles exactly at GLB measured tips; breech inside mantlet at z~-0.30.
  for(const [mx,my,mz] of TURRET.muzzles){
    const upper=my>0.4, r=upper?0.068:0.074, z0=-0.30;
    // recoil sleeve (fat, at mantlet) -> mid step -> muzzle step
    c.cyl(r*1.55,r*1.65,0.20,20,mx,my,z0-0.06,front,Math.PI/2,0,0);
    c.cyl(r*1.28,r*1.38,0.16,20,mx,my,z0-0.22,heat,Math.PI/2,0,0);
    const zMid=z0-0.30, len=zMid-mz;
    c.cyl(r*0.88,r*1.05,len,20,mx,my,(zMid+mz)/2,heat,Math.PI/2,0,0);
    // collar rings along barrel
    for(const f of[0.25,0.55,0.82]){
      const z=zMid+(mz-zMid)*f;
      c.cyl(r*1.18,r*1.18,0.035,20,mx,my,z,steel,Math.PI/2,0,0);}
    // muzzle brake: fat ring + slot boxes + bore
    c.cyl(r*1.35,r*1.35,0.10,20,mx,my,mz+0.07,heat,Math.PI/2,0,0);
    for(let i=0;i<6;i++){const a=i/6*Math.PI*2;
      c.box(0.030,0.030,0.07,mx+Math.cos(a)*r*1.32,my+Math.sin(a)*r*1.32,mz+0.07,dark);}
    c.cyl(r*0.60,r*0.60,0.014,16,mx,my,mz-0.004,dark,Math.PI/2,0,0);
    // fume extractor bulge mid-barrel
    c.cyl(r*1.22,r*1.22,0.12,20,mx,my,(zMid+mz)/2,heat,Math.PI/2,0,0);
  }
  // roof detail: hatch+hinge, sight housing+window, periscopes x3,
  // antenna, rails, cable conduit, roof ribs
  c.cyl(0.15,0.17,0.07,24,-0.27,0.93,0.10,top);
  c.cyl(0.11,0.11,0.035,20,-0.27,0.975,0.10,steel);
  c.box(0.16,0.04,0.06,-0.27,0.94,0.26,dark);
  c.box(0.24,0.10,0.36,0.25,0.92,-0.02,dark,0.04,0,0);
  c.box(0.18,0.06,0.05,0.25,0.93,-0.21,steel);
  c.box(0.16,0.03,0.24,0.25,0.985,-0.02,top);
  for(const px of[-0.34,-0.12,0.10]){c.box(0.09,0.07,0.12,px,0.90,-0.08,dark);
    c.box(0.07,0.035,0.02,px,0.915,-0.145,steel);}
  c.cyl(0.03,0.05,0.14,12,0.45,0.88,0.42,dark);
  c.beam(0.45,0.95,0.42,0.47,1.16,0.47,0.011,dark);
    c.beam(-0.34,0.94,0.34,0.34,0.94,0.34,0.026,steel);
    const mesh=c.build(THREE,turretMaterial(THREE,seed),'TurretHead');
  mesh.userData.collider={type:'box',size:[1.86,0.91,1.90],center:[0,0.45,0]};
  mesh.userData.muzzles=TURRET.muzzles;
  return mesh;
}
// Full assembly mirroring fleet-runtime hierarchy:
// mount (deck) -> yaw (at baseH) -> pitch (at pitchH) -> head (offset -pitchH)
// base sits on mount. Ports are Object3D at the 4 muzzle tips in pitch space.
function createBattleshipTurret(THREE,seed){
  const mount=new THREE.Group();mount.name='TurretMount';
  const base=buildTurretBase(THREE,seed);mount.add(base);
  const yaw=new THREE.Group();yaw.name='TurretYaw';yaw.position.y=TURRET.baseH;
  mount.add(yaw);
  const pitch=new THREE.Group();pitch.name='TurretPitch';
  pitch.position.y=TURRET.pitchH;yaw.add(pitch);
  const head=buildTurretHead(THREE,seed);
  head.position.y=-TURRET.pitchH;pitch.add(head);
  const ports=TURRET.muzzles.map(([x,y,z])=>{
    const o=new THREE.Object3D();
    o.position.set(x,y-TURRET.pitchH,z);pitch.add(o);return o;});
  return {mount,base,yaw,pitch,head,ports,
          pivotH:TURRET.baseH+TURRET.pitchH,scale:TURRET.scale};
}

return {createBattleshipTurret,buildTurretBase,buildTurretHead,TURRET};
})();

// ================= unit G: carrier deck turret v2 =================
// Code-made carrier deck turret v2 for robot-tps-3d (unit G trial, 2026-12-28).
// v2 (user judgment on v1: "more weathering, more detail"): darker housing
// toward the near-black GLB, weathering density matched to approved units
// A/B v2 (chips/rust/drips/scratches/salt ~2.5x v1), smooth tapered barrels
// with flush rings instead of readable segment steps, recessed multi-ring
// sensor eye, denser fittings (ribs, bolts, pipes, junction boxes, ladder).
// Replaces assets/models/carrier-turret.glb (479,364 B) only; the carrier hull
// (air-carrier.glb) is a separate judgment and untouched.
//
// Contract from air-carrier.js (main 2e27b01f): the GLB is normalised to
// height 7.5 m, x/z centred, base at y=0, seated at SEATS y=9 on the deck,
// four turrets. The head group yaws only (rotation.y = atan2(-x,-z), so the
// aim convention is forward = -Z); there is no pitch drive, the barrels keep
// their built-in elevation. Hit ball r=5 at seat+2.5. This prop is built
// directly in that normalised space: height 7.5, footprint 6.54 x 6.53,
// origin at base centre, barrels toward -Z.
//
// Finding: the GLB's barrels actually face +Z (measured from the model), so
// in the current game the visible barrels point opposite the aim yaw. The
// code version follows the -Z aim convention; comparison renders rotate the
// GLB 180 degrees to line the barrels up.
//
// Weathering by physical reason: soot/heat tint at the muzzles, oil and rust
// weeping from the trunnions and ring gear, salt whitening and sun fade on
// top faces, worn orange hazard bands on the base flare and slew ring,
// paint chips on housing edges. Two draw calls: body + emissive sensor eye.

// extra heavy weathering pass (approved-unit density): salt whitening on
// upper faces, chips/rust concentrated low and on edges, long drip streaks,
// scratches, oil weeping. Physical reasons only.
function heavyWeather(g,R,rnd,opt){
  opt=opt||{};
  g.save();g.beginPath();g.rect(R.x,R.y,R.w,R.h);g.clip();
  for(let i=0;i<34;i++){ // salt bloom, stronger toward top/seaward
    const t=Math.pow(rnd(),1.4),x=R.x+rnd()*R.w,y=R.y+R.h*t*0.85,rad=12+rnd()*80;
    const gr=g.createRadialGradient(x,y,0,x,y,rad);
    gr.addColorStop(0,`rgba(238,242,236,${0.03+rnd()*0.07})`);
    gr.addColorStop(1,'rgba(238,242,236,0)');
    g.fillStyle=gr;g.fillRect(x-rad,y-rad,rad*2,rad*2);
  }
  for(let i=0;i<70;i++){ // drip streaks from fittings/top edge
    const x=R.x+rnd()*R.w,y0=R.y+rnd()*R.h*0.35,len=R.h*(0.15+rnd()*0.55);
    g.fillStyle=rnd()<0.5?'rgba(24,20,14,0.16)':'rgba(118,70,40,0.19)';
    g.fillRect(x,y0,1+rnd()*3,len);
  }
  for(let i=0;i<90;i++){ // scratches, bright metal / dark gouges
    const x=R.x+rnd()*R.w,y=R.y+R.h*(0.15+rnd()*0.8);
    const a=(rnd()-0.5)*0.9,len=8+rnd()*70;
    g.strokeStyle=rnd()<0.6?'rgba(205,210,202,0.34)':'rgba(30,26,20,0.36)';
    g.lineWidth=1;g.beginPath();g.moveTo(x,y);
    g.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len*0.4);g.stroke();
  }
  const chip=(cx,cy,s)=>{
    g.fillStyle='rgba(92,52,30,0.92)';g.beginPath();
    for(let i=0;i<7;i++){const a=i/7*Math.PI*2,r=s*(0.5+rnd()*0.7);
      const px=cx+Math.cos(a)*r,py=cy+Math.sin(a)*r*0.7;
      i?g.lineTo(px,py):g.moveTo(px,py);}
    g.closePath();g.fill();
    g.fillStyle='rgba(150,88,44,0.55)';g.beginPath();g.arc(cx,cy,s*0.45,0,7);g.fill();
  };
  for(let i=0;i<170;i++){const t=Math.pow(rnd(),1.8);
    chip(R.x+rnd()*R.w,R.y+R.h*(1-t*0.55),2+rnd()*9);}
  for(let i=0;i<26;i++){const left=rnd()<0.5;
    chip(R.x+(left?rnd()*R.w*0.04:R.w*(0.96+rnd()*0.04)),R.y+rnd()*R.h,2+rnd()*6);}
  for(let i=0;i<300;i++){const t=Math.pow(rnd(),2.2);
    const x=R.x+rnd()*R.w,y=R.y+R.h*(1-t*0.32),r=3+rnd()*15*(1-t*0.6);
    g.fillStyle=`rgba(${105+rnd()*50|0},${56+rnd()*24|0},30,${0.15+rnd()*0.30})`;
    g.beginPath();g.arc(x,y,r,0,7);g.fill();}
  let gr=g.createLinearGradient(0,R.y+R.h*0.78,0,R.y+R.h);
  gr.addColorStop(0,'rgba(26,22,15,0)');
  gr.addColorStop(1,`rgba(26,22,15,${opt.oil?0.78:0.58})`);
  g.fillStyle=gr;g.fillRect(R.x,R.y+R.h*0.78,R.w,R.h*0.22);
  if(opt.oil)for(let i=0;i<26;i++){const x=R.x+rnd()*R.w;
    g.fillStyle='rgba(14,13,10,0.38)';
    g.fillRect(x,R.y+R.h*(0.5+rnd()*0.3),2+rnd()*5,R.h*(0.15+rnd()*0.32));}
  g.restore();
}

function carrierTurretAtlas(THREE){
  if(typeof document==='undefined')return null; // geometry-only Node checks
  const W=1024,H=1024,cv=document.createElement('canvas');
  cv.width=W;cv.height=H;
  const g=cv.getContext('2d'),rnd=mulberry32(97);
  const base='#272c31'; // v2: toward the near-black GLB (v1 was too bright)
  paintPanel(g,rectPx(REG.side,W,H),base,rnd,
    {seams:5});
  paintPanel(g,rectPx(REG.end,W,H),shade(base,0.92),rnd,{seams:4});
  paintSwatch(g,rectPx(REG.clean,W,H),base,rnd,'clean');
  paintSwatch(g,rectPx(REG.faded,W,H),base,rnd,'faded');
  paintSwatch(g,rectPx(REG.dark,W,H),'#22262a',rnd,'dark');
  heavyWeather(g,rectPx(REG.side,W,H),rnd,{oil:true});
  heavyWeather(g,rectPx(REG.end,W,H),rnd,{oil:true});
  heavyWeather(g,rectPx(REG.faded,W,H),rnd,{});
  // REG.steel region repainted as worn orange/black hazard band
  const R=rectPx(REG.steel,W,H);
  g.save();g.beginPath();g.rect(R.x,R.y,R.w,R.h);g.clip();
  g.fillStyle='#23262a';g.fillRect(R.x,R.y,R.w,R.h);
  g.fillStyle='rgba(206,104,34,0.92)';
  for(let x=0;x<R.w;x+=64) g.fillRect(R.x+x,R.y,34,R.h);
  // wear: chips, rust bloom from the bottom, grime
  for(let i=0;i<1200;i++){
    g.fillStyle=rnd()<0.6?'rgba(35,32,28,0.55)':'rgba(120,66,32,0.5)';
    const t=Math.pow(rnd(),1.7);
    g.fillRect(R.x+rnd()*R.w,R.y+R.h*(1-t*0.75),1+rnd()*5,1+rnd()*3);
  }
  const gr=g.createLinearGradient(0,R.y+R.h*0.6,0,R.y+R.h);
  gr.addColorStop(0,'rgba(30,24,16,0)');gr.addColorStop(1,'rgba(30,24,16,0.6)');
  g.fillStyle=gr;g.fillRect(R.x,R.y,R.w,R.h);
  g.restore();
  const tex=new THREE.CanvasTexture(cv);
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

function makeCarrierTurret(THREE){
  const H=7.5;
  const tex=carrierTurretAtlas(THREE);
  const mat=propMaterial(THREE,tex,0.68,0.42);
  const c=new Collector(THREE);
  const M=()=>new THREE.Matrix4();
  const side=p=>[REG.side.u+clamp01((p.z+1.8)/3.6)*REG.side.w,
                  REG.side.v+clamp01((p.y-2.85)/2.9)*REG.side.h];
  const endP=p=>[REG.end.u+clamp01((p.x+1.8)/3.6)*REG.end.w,
                  REG.end.v+clamp01((p.y-2.85)/2.9)*REG.end.h];
  const darkV=uvSwatchV(REG.dark,H);
  const dark=uvRect(REG.dark), clean=uvRect(REG.clean),
        faded=uvRect(REG.faded), hazard=uvRect(REG.steel);
  const hazardWrap=(p,uv)=>[REG.steel.u+((uv[0]*3)%1)*REG.steel.w,
                            REG.steel.v+uv[1]*REG.steel.h];
  const cap=(r,x,y,z,uvFn,flip)=>{
    const geo=new THREE.CircleGeometry(r,24);
    const m=M().makeRotationX(flip?Math.PI/2:-Math.PI/2);m.setPosition(x,y,z);
    c.add(geo,m,uvFn);
  };
  const cylAt=(rt,rb,h,seg,x,y,z,uvFn,rx,rz)=>{
    const m=M();
    if(rx)m.multiply(M().makeRotationX(rx));
    if(rz)m.multiply(M().makeRotationZ(rz));
    m.setPosition(x,y,z);
    c.add(new THREE.CylinderGeometry(rt,rb,h,seg,1,false),m,uvFn);
  };

  // ---- base flare (hazard band) + deck ring ----
  cylAt(3.27,3.27,0.20,36,0,0.10,0,darkV);
  cylAt(2.88,3.22,0.78,36,0,0.58,0,hazardWrap);
  cylAt(2.92,2.92,0.20,36,0,1.05,0,darkV);
  cap(2.92,0,1.15,0,dark);
  for(let i=0;i<14;i++){ // base anchor bolts
    const a=i/14*Math.PI*2;
    c.box(0.20,0.16,0.20,Math.cos(a)*3.02,0.86,Math.sin(a)*3.02,dark,a);
  }
  // neck + slew ring with hazard band and gear teeth
  cylAt(2.18,2.35,0.62,28,0,1.42,0,darkV);
  cylAt(2.80,2.80,0.52,36,0,1.96,0,hazardWrap);
  cylAt(2.84,2.84,0.30,36,0,2.36,0,darkV);
  for(let i=0;i<40;i++){
    const a=i/40*Math.PI*2;
    c.box(0.16,0.22,0.12,Math.cos(a)*2.86,2.36,Math.sin(a)*2.86,dark,a);
  }
  // deck plate the housing sits on (12-sided, worn top)
  cylAt(2.48,2.58,0.34,12,0,2.68,0,(p,uv)=>uv[1]>0.9?uvRect(REG.faded)(p,uv):darkV(p,uv));
  cap(2.48,0,2.85,0,dark);
  for(let i=0;i<12;i++){
    const a=i/12*Math.PI*2+0.13;
    c.box(0.16,0.12,0.16,Math.cos(a)*2.30,2.90,Math.sin(a)*2.30,dark,a);
  }

  // ---- housing (front face toward -Z) ----
  const hy=4.28; // housing centre height; top 5.63, bottom 2.93
  c.box(3.35,2.70,3.45,0,hy,0.55,uvBoxFaces(
    [side,side,faded,dark,endP,endP]));
  // sloped front plate + lower glacis
  const slope=M().makeRotationX(0.42);slope.setPosition(0,5.18,-1.28);
  c.add(new THREE.BoxGeometry(3.35,1.15,0.22),slope,endP);
  const glacis=M().makeRotationX(-0.55);glacis.setPosition(0,3.30,-1.30);
  c.add(new THREE.BoxGeometry(3.35,0.95,0.20),glacis,endP);
  // cheek plates + trunnion housings (oil weeps from these)
  for(const sx of[-1,1]){
    c.box(0.30,2.30,3.10,sx*1.78,4.18,0.45,side);
    cylAt(0.88,0.88,0.62,20,sx*1.95,4.35,-0.15,darkV,0,Math.PI/2);
    cylAt(0.58,0.58,0.72,16,sx*1.98,4.35,-0.15,clean,0,Math.PI/2);
    cylAt(0.30,0.30,0.80,12,sx*2.00,4.35,-0.15,dark,0,Math.PI/2);
    for(let i=0;i<6;i++){ // trunnion cap bolts
      const a=i/6*Math.PI*2;
      c.box(0.10,0.10,0.10,sx*2.36,4.35+Math.cos(a)*0.44,-0.15+Math.sin(a)*0.44,dark);
    }
    // side ammo / equipment boxes with latches
    c.box(0.42,1.05,1.55,sx*1.95,3.62,1.45,side);
    c.box(0.08,0.30,0.12,sx*2.18,3.85,1.05,dark);
    c.box(0.08,0.30,0.12,sx*2.18,3.85,1.85,dark);
    // hydraulic pipe run along the cheek
    cylAt(0.07,0.07,2.6,8,sx*1.96,3.25,0.35,dark,Math.PI/2);
    cylAt(0.07,0.07,1.1,8,sx*1.96,3.75,-0.95,dark);
  }
  // roof: hatch, sight, periscopes, antenna, lifting eyes
  c.box(1.15,0.16,1.15,-0.75,5.70,1.15,faded);
  c.box(0.55,0.42,0.85,0.85,5.84,0.15,clean);
  c.box(0.40,0.22,0.30,0.85,6.12,-0.12,dark);
  for(const x of[-1.25,-0.15,0.95])
    c.box(0.34,0.26,0.30,x,5.76,-0.85,dark);
  cylAt(0.025,0.04,1.55,6,1.45,6.35,1.95,dark);
  cylAt(0.09,0.12,0.30,10,1.45,5.72,1.95,dark);
  for(const sx of[-1,1]){
    const eye=new THREE.TorusGeometry(0.14,0.035,6,14,Math.PI);
    const m=M();m.setPosition(sx*1.35,5.64,2.05);c.add(eye,m,dark);
  }
  // rear: exhaust stacks, vent slats, access hatch + handle
  for(const sx of[-1,1]){
    cylAt(0.20,0.24,0.85,12,sx*1.05,5.95,2.05,darkV);
    cylAt(0.26,0.26,0.14,12,sx*1.05,6.40,2.05,dark);
  }
  for(let i=0;i<5;i++)
    c.box(1.70,0.10,0.08,0,4.95-i*0.24,2.32,dark);
  c.box(1.25,1.55,0.10,0,3.85,2.31,endP);
  c.box(0.55,0.08,0.10,0,3.85,2.42,dark);
  // rivet rows on housing edges
  for(const sx of[-1,1])for(let i=0;i<7;i++)
    c.box(0.09,0.09,0.09,sx*1.60,3.15+i*0.38,-1.20,dark);

  // ---- v2 extra fittings: break up the boxy housing ----
  // horizontal stiffener ribs around housing + vertical corner angles
  for(const yy of[3.45,4.28,5.10]){
    c.box(3.45,0.12,0.10,0,yy,-1.22,side);
    c.box(3.45,0.12,0.10,0,yy,2.32,side);
    for(const sx of[-1,1]) c.box(0.10,0.12,3.55,sx*1.72,yy,0.55,side);
  }
  for(const sx of[-1,1])for(const sz of[-1,1])
    c.box(0.16,2.70,0.16,sx*1.66,hy,sz<0?-1.14:2.24,darkV);
  // front mantlet surround frame + bolts (barrels leave through the top)
  c.box(3.10,0.18,0.14,0,5.52,-1.20,clean);
  c.box(3.10,0.18,0.14,0,3.10,-1.20,clean);
  for(let i=0;i<9;i++){
    c.box(0.09,0.09,0.09,-1.36+i*0.34,5.52,-1.30,dark);
    c.box(0.09,0.09,0.09,-1.36+i*0.34,3.10,-1.30,dark);
  }
  // side detail: vent grille, junction boxes, conduit runs, ladder, steps
  for(const sx of[-1,1]){
    for(let i=0;i<6;i++) // vent slats high on the cheek
      c.box(0.08,0.09,1.15,sx*1.96,5.05-i*0.17,1.15,dark);
    c.box(0.30,0.70,0.55,sx*1.92,4.55,-0.75,side);      // junction box
    c.box(0.10,0.16,0.16,sx*2.08,4.75,-0.75,dark);      // its latch
    cylAt(0.055,0.055,2.9,8,sx*1.94,4.95,0.55,dark,Math.PI/2); // conduit
    cylAt(0.055,0.055,2.9,8,sx*1.94,4.78,0.55,dark,Math.PI/2);
    for(const zz of[-0.6,0.55,1.7])                     // conduit clamps
      c.box(0.12,0.34,0.12,sx*1.94,4.86,zz,dark);
    // grease nipples + oil sight glass on trunnion
    cylAt(0.05,0.05,0.22,8,sx*2.05,5.05,-0.15,dark,0,Math.PI/2);
    cylAt(0.09,0.09,0.10,10,sx*2.38,4.05,-0.15,clean,0,Math.PI/2);
  }
  // rear ladder up to the roof hatch + grab rails
  for(const sx of[-1,1]) cylAt(0.035,0.035,2.55,8,sx*0.95,4.25,2.48,dark);
  for(let i=0;i<7;i++) cylAt(0.03,0.03,1.90,8,0,3.25+i*0.36,2.48,dark,0,Math.PI/2);
  for(const sx of[-1,1]){
    cylAt(0.035,0.035,1.15,8,sx*1.45,5.95,1.55,dark,Math.PI/2);
    cylAt(0.035,0.035,0.42,8,sx*1.45,5.78,2.08,dark);
    cylAt(0.035,0.035,0.42,8,sx*1.45,5.78,1.02,dark);
  }
  // roof extra: second hatch, cable drum, stowage boxes, warning light base
  c.box(0.85,0.14,0.85,0.95,5.68,1.55,faded);
  cylAt(0.34,0.34,0.30,16,-1.15,5.82,0.35,darkV,0,Math.PI/2);
  cylAt(0.42,0.42,0.07,16,-1.32,5.82,0.35,clean,0,Math.PI/2);
  cylAt(0.42,0.42,0.07,16,-0.98,5.82,0.35,clean,0,Math.PI/2);
  c.box(0.70,0.34,0.50,-0.15,5.80,1.95,side);
  c.box(0.55,0.28,0.45,1.30,5.77,-0.75,side);
  cylAt(0.09,0.11,0.20,10,-1.45,5.72,-0.95,dark);
  // base extra: access panels + bolts around the flare, deck tie-downs
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2+0.39;
    const px=Math.cos(a)*3.03,pz=Math.sin(a)*3.03;
    c.box(0.50,0.40,0.04,px,0.60,pz,darkV,-a+Math.PI/2);
    for(const dy of[-0.18,0.18])for(const dx of[-0.22,0.22]){
      const bx=px+Math.cos(a+Math.PI/2)*dx,bz=pz-Math.sin(a+Math.PI/2)*dx;
      c.box(0.08,0.08,0.08,bx,0.60+dy,bz,dark);
    }
  }
  for(let i=0;i<10;i++){
    const a=i/10*Math.PI*2;
    const eye=new THREE.TorusGeometry(0.11,0.03,5,10,Math.PI);
    const m=M().makeRotationY(-a);m.setPosition(Math.cos(a)*2.62,1.16,Math.sin(a)*2.62);
    c.add(eye,m,dark);
  }
  // slew ring grease line + ring bolts
  for(let i=0;i<16;i++){
    const a=i/16*Math.PI*2;
    c.box(0.11,0.11,0.11,Math.cos(a)*2.82,1.72,Math.sin(a)*2.82,dark,a);
  }

  // ---- central sensor eye housing (lens is the emissive mesh) ----
  // v2: recessed multi-ring eye with real depth instead of a flat disc:
  // outer drum -> stepped rings -> inward cone -> recessed lens + pupil.
  const cylOpen=(rt,rb,h,seg,x,y,z,uvFn)=>{
    const m=M().makeRotationX(Math.PI/2);m.setPosition(x,y,z);
    c.add(new THREE.CylinderGeometry(rt,rb,h,seg,1,true),m,uvFn);};
  cylOpen(0.98,1.05,0.62,24,0,4.38,-1.42,darkV);
  cylOpen(0.84,0.92,0.26,24,0,4.38,-1.78,clean);
  cylOpen(0.72,0.80,0.20,24,0,4.38,-1.92,darkV);
  // inward cone (open frustum narrowing toward the lens)
  const coneM=M().makeRotationX(-Math.PI/2);coneM.setPosition(0,4.38,-1.98);
  c.add(new THREE.CylinderGeometry(0.66,0.46,0.30,24,1,true),coneM,dark);
  // ring ribs around the drum
  for(const zz of[-1.60,-1.86]){
    const tor=new THREE.TorusGeometry(zz===-1.60?0.99:0.83,0.045,6,20);
    const tm=M();tm.setPosition(0,4.38,zz);c.add(tor,tm,dark);
  }
  for(let i=0;i<12;i++){ // housing bolts, two rows
    const a=i/12*Math.PI*2;
    c.box(0.10,0.10,0.10,Math.cos(a)*0.92,4.38+Math.sin(a)*0.92,-1.70,dark);
    const a2=a+Math.PI/12;
    c.box(0.08,0.08,0.08,Math.cos(a2)*0.76,4.38+Math.sin(a2)*0.76,-1.98,dark);
  }
  // brow shade over the eye + side sensor pods
  const brow=M().makeRotationX(0.5);brow.setPosition(0,5.42,-1.72);
  c.add(new THREE.BoxGeometry(1.90,0.10,0.55),brow,clean);
  for(const sx of[-1,1]){
    cylAt(0.20,0.24,0.34,14,sx*1.28,4.95,-1.45,darkV,Math.PI/2);
    cylAt(0.13,0.16,0.16,12,sx*1.28,4.95,-1.68,dark,Math.PI/2);
  }

  // ---- twin barrels, built-in elevation, toward -Z ----
  const elev=27*Math.PI/180, bl=4.4;
  const dir=new THREE.Vector3(0,Math.sin(elev),-Math.cos(elev));
  for(const sx of[-1,1]){
    const pivot=new THREE.Vector3(sx*1.30,5.45,0.75);
    // mantlet block where the barrel leaves the housing
    const mm=M().makeRotationX(elev);mm.setPosition(sx*1.30,5.55,-0.55);
    c.add(new THREE.BoxGeometry(0.74,0.74,1.05),mm,clean);
    const seg=(t0,t1,r0,r1,uvFn)=>{
      const len=(t1-t0)*bl, mid=pivot.clone().addScaledVector(dir,(t0+t1)/2*bl);
      const m=M().makeRotationX(Math.PI/2-elev);m.setPosition(mid.x,mid.y,mid.z);
      c.add(new THREE.CylinderGeometry(r1,r0,len,14,1,false),m,uvFn);
    };
    // v2: one smooth taper (radii interpolate, rings nearly flush) so the
    // segment steps no longer read; muzzle position/length unchanged.
    seg(0.00,0.16,0.45,0.42,darkV);          // breech sleeve
    seg(0.16,0.185,0.435,0.435,dark);         // flush ring
    seg(0.185,0.55,0.40,0.35,darkV);        // main tube taper
    seg(0.55,0.575,0.365,0.365,dark);         // flush ring
    seg(0.575,0.88,0.34,0.30,darkV);       // fore tube taper
    seg(0.88,0.905,0.318,0.318,dark);       // flush ring
    seg(0.905,1.00,0.365,0.35,darkV);        // muzzle brake, slimmer
    // soot sleeves blown back from the muzzle (thin, flush)
    seg(0.80,0.905,0.322,0.308,dark);
    seg(0.94,1.00,0.358,0.354,dark);
    const muzzle=pivot.clone().addScaledVector(dir,bl);
    const bore=M().makeRotationX(-Math.PI/2+elev);
    bore.setPosition(muzzle.x,muzzle.y,muzzle.z);
    c.add(new THREE.CircleGeometry(0.24,14),bore,dark);
    // recoil cylinders under each barrel
    const rp=pivot.clone().add(new THREE.Vector3(0,-0.62,0.25));
    const rm=M().makeRotationX(Math.PI/2-elev);
    const rmid=rp.clone().addScaledVector(dir,bl*0.30);
    rm.setPosition(rmid.x,rmid.y,rmid.z);
    c.add(new THREE.CylinderGeometry(0.10,0.10,bl*0.55,10,1,false),rm,darkV);
  }
  // cable from housing down to the deck ring
  cylAt(0.06,0.06,1.9,8,-1.72,3.55,2.15,dark,0.35);
  cylAt(0.06,0.06,1.2,8,-1.45,2.85,2.45,dark,Math.PI/2);

  const root=new THREE.Group();root.name='carrier-turret';
  root.add(c.mesh(mat,'carrier-turret-body'));
  // emissive sensor lens + warning light (second draw call)
  const lensMat=new THREE.MeshBasicMaterial({color:0x8a2f16,toneMapped:false});
  // recessed lens + raised pupil + glow ring, merged: still one draw call
  const lc=new Collector(THREE);
  const disc=(r,z)=>{const m=M().makeRotationY(Math.PI);m.setPosition(0,4.38,z);
    lc.add(new THREE.CircleGeometry(r,24),m,uvRect(REG.dark));};
  disc(0.34,-1.88);            // lens at the back of the cone
  disc(0.15,-1.94);            // pupil, proud of the lens
  const glow=new THREE.TorusGeometry(0.38,0.03,6,20);
  const gm=M();gm.setPosition(0,4.38,-1.90);lc.add(glow,gm,uvRect(REG.dark));
  const lens=lc.mesh(lensMat,'sensor-eye');
  lens.castShadow=lens.receiveShadow=false;
  root.add(lens);
  root.userData={
    dims:{L:6.54,H:7.5,W:6.53},
    seats:'SEATS y=9, four turrets, yaw-only head, forward -Z',
    hitBall:{r:5,dy:2.5},
    muzzleY:5.45+4.4*Math.sin(elev),
  };
  return root;
}


// ================= unit G2: air carrier body v2 =================
// Unit G2 v2: air carrier body code-made prototype, 2026-12-28.
// v2 user feedback: glow toned down (darker colour, thinner rings/panes)
// and ventral armament added (twin main turret + 4 MG mounts underneath).
// Space matches air-carrier.js load(): LENGTH=96 on max(x,z), centred origin,
// nose -X, bbox 96 x 30.54 x 78.38. Deck turret SEATS y=9, belly CORE
// (0,-15,0), HATCH (14,-13,0), missile origins (-6,-12,+-14) are kept clear
// and given supporting structure. Original design; thickness / armament /
// weathering / integrated bridge follow the approved sortie-ship v8 standard.
// Hull mesh (canvas weathering atlas) + accent mesh + glow mesh = 3 draw calls.
function shipAtlas(THREE,base,dark,seed,stencil,sub){
  const tex=makeAtlas(THREE,{base,dark,seed,stencil:'',sub:'',seams:7,endSeams:5});
  if(!tex)return null; // geometry-only Node checks
  // v7 heavy weathering pass. Physical reasons only, no regular stripes or
  // polka dots: gravity drip streaks taper downward from seams/fittings,
  // rust blooms low (splash) and at corners (knocks), soot aft/top (exhaust
  // and gun blast), sun bleach on top, salt whitening in wind-blown smears,
  // paint chips cluster at edges. Swatch regions (turrets, ribs, fittings)
  // get the same treatment so no part reads as flat clean paint.
  const cv=tex.image,g=cv.getContext('2d'),rnd=mulberry32(seed*13+5);
  const RND=(a,b)=>a+rnd()*(b-a);
  // tapered downward streak: dark/rust head fading as it runs down
  const streak=(x,y0,len,w,rgb,a0)=>{
    const gr=g.createLinearGradient(0,y0,0,y0+len);
    gr.addColorStop(0,`rgba(${rgb},${a0})`);
    gr.addColorStop(0.55,`rgba(${rgb},${a0*0.45})`);
    gr.addColorStop(1,`rgba(${rgb},0)`);
    g.fillStyle=gr; g.globalAlpha=0.35; // soft halo so edges never rule-straight
    g.fillRect(x-w*1.6,y0,w*3.2,len); g.globalAlpha=1;
    g.beginPath(); // slight wobble so it never reads as a ruled line
    g.moveTo(x-w/2,y0); g.lineTo(x+w/2,y0);
    g.lineTo(x+w*0.18+RND(-2,2),y0+len); g.lineTo(x-w*0.18+RND(-2,2),y0+len);
    g.closePath(); g.fill();
  };
  const blob=(x,y,r,rgb,a,squash)=>{
    const gr=g.createRadialGradient(x,y,0,x,y,r);
    gr.addColorStop(0,`rgba(${rgb},${a})`); gr.addColorStop(1,`rgba(${rgb},0)`);
    g.save(); g.translate(x,y); g.scale(1,squash||0.55); g.translate(-x,-y);
    g.fillStyle=gr; g.fillRect(x-r,y-r*1.6,r*2,r*3.2); g.restore();
  };
  const chip=(x,y,s)=>{
    g.fillStyle='rgba(58,36,22,0.9)'; g.beginPath();
    const n=7; for(let i=0;i<n;i++){const a=i/n*Math.PI*2,r=s*(0.45+rnd()*0.8);
      const px=x+Math.cos(a)*r*1.5,py=y+Math.sin(a)*r*0.65;
      i?g.lineTo(px,py):g.moveTo(px,py);}
    g.closePath(); g.fill();
    g.fillStyle='rgba(158,92,46,0.6)'; g.beginPath();
    g.ellipse(x,y,s*0.55,s*0.3,RND(-0.4,0.4),0,7); g.fill();
    g.fillStyle='rgba(205,210,200,0.5)'; // bright scraped lip on top edge
    g.fillRect(x-s*1.2,y-s*0.75,s*2.2,1.2);
  };
  const weatherPanel=(R,opts)=>{
    g.save(); g.beginPath(); g.rect(R.x,R.y,R.w,R.h); g.clip();
    // large uneven mottle: faded and grimy patches, stronger contrast
    for(let i=0;i<70;i++){
      const x=R.x+rnd()*R.w,y=R.y+rnd()*R.h,r=RND(40,190);
      blob(x,y,r,rnd()<0.5?'255,250,232':'12,16,12',RND(0.05,0.16),RND(0.35,0.8));
    }
    // sun bleach: top band + bleached smears dragged aft (wind)
    let gr=g.createLinearGradient(0,R.y,0,R.y+R.h*0.5);
    gr.addColorStop(0,'rgba(255,252,235,0.15)'); gr.addColorStop(1,'rgba(255,252,235,0)');
    g.fillStyle=gr; g.fillRect(R.x,R.y,R.w,R.h*0.5);
    for(let i=0;i<46;i++) blob(R.x+rnd()*R.w,R.y+rnd()*R.h*0.45,RND(18,80),
      '240,238,222',RND(0.03,0.09),0.28);
    // horizontal strakes with grime sitting on the ledge + weep below
    const strakes=opts.strakes||6;
    for(let i=1;i<strakes;i++){
      const y=R.y+R.h*i/strakes+RND(-4,4);
      g.fillStyle='rgba(0,0,0,0.20)'; g.fillRect(R.x,y-1.5,R.w,3);
      g.fillStyle='rgba(255,255,245,0.13)'; g.fillRect(R.x,y+1.5,R.w,2.5);
      for(let j=0;j<9;j++) // rust weeps from random points on the ledge
        if(rnd()<0.75) streak(R.x+rnd()*R.w,y,R.h*RND(0.08,0.4),RND(2,7),
          rnd()<0.6?'110,62,34':'26,22,16',RND(0.12,0.26));
    }
    // vertical seams: dark joint, rust bleeding down from joint crossings
    const seams=opts.seams||7;
    for(let i=1;i<seams;i++){
      const x=R.x+R.w*i/seams+RND(-3,3);
      g.fillStyle='rgba(0,0,0,0.34)'; g.fillRect(x-1.2,R.y,2.4,R.h);
      g.fillStyle='rgba(255,255,245,0.10)'; g.fillRect(x+1.2,R.y,1.6,R.h);
      for(let j=0;j<4;j++)
        streak(x+RND(-9,9),R.y+rnd()*R.h*0.6,R.h*RND(0.15,0.55),RND(2.5,8),
          rnd()<0.65?'116,66,36':'24,20,14',RND(0.14,0.3));
      // rivet row along the seam, half of them rusted
      for(let y=R.y+8;y<R.y+R.h-6;y+=RND(13,20)){
        g.fillStyle=rnd()<0.5?'rgba(120,68,38,0.75)':'rgba(20,20,18,0.55)';
        g.beginPath(); g.arc(x+RND(-5,5),y,RND(1.2,2.2),0,7); g.fill();
      }
    }
    // free drip streaks from fittings anywhere in upper 2/3
    for(let i=0;i<85;i++)
      streak(R.x+rnd()*R.w,R.y+rnd()*R.h*0.62,R.h*RND(0.12,0.65),RND(1.5,6),
        rnd()<0.5?'24,20,14':'122,70,38',RND(0.10,0.24));
    // soot: exhaust/gun-blast smudge toward stern (right) and top-aft
    for(let i=0;i<60;i++){
      const t=Math.pow(rnd(),1.6);
      blob(R.x+R.w*(1-t*0.55),R.y+rnd()*R.h*0.6,RND(26,110),'16,14,12',RND(0.08,0.24),0.5);
    }
    for(let i=0;i<36;i++) // soot dragged aft in horizontal smears
      blob(R.x+R.w*RND(0.45,1),R.y+rnd()*R.h*0.5,RND(30,90),'18,16,14',RND(0.06,0.16),0.16);
    // rust bloom: heavy low (splash zone), creeping up in tongues
    for(let i=0;i<320;i++){
      const t=Math.pow(rnd(),2.4);
      blob(R.x+rnd()*R.w,R.y+R.h*(1-t*0.5),RND(8,44)*(1-t*0.45),
        `${105+rnd()*55|0},${54+rnd()*28|0},28`,RND(0.10,0.30),RND(0.3,0.6));
    }
    for(let i=0;i<70;i++) // rust tongues climbing from bottom edge
      streak(R.x+rnd()*R.w,R.y+R.h*RND(0.55,0.85),R.h*RND(0.15,0.45),RND(3,10),
        '112,64,34',RND(0.2,0.4));
    // salt whitening: wind-blown horizontal smears, heavier low/mid
    for(let i=0;i<150;i++)
      blob(R.x+rnd()*R.w,R.y+R.h*(0.25+rnd()*0.75),RND(10,52),
        '232,236,228',RND(0.05,0.16),0.22);
    // paint chips: clustered low, at corners, along strake ledges
    for(let i=0;i<170;i++){
      const t=Math.pow(rnd(),1.9);
      chip(R.x+rnd()*R.w,R.y+R.h*(1-t*0.55),RND(2,8));
    }
    for(let i=0;i<44;i++){
      const left=rnd()<0.5;
      chip(R.x+(left?rnd()*R.w*0.06:R.w*(0.94+rnd()*0.06)),R.y+rnd()*R.h,RND(2,7));
    }
    for(let i=0;i<60;i++) chip(R.x+rnd()*R.w,
      R.y+R.h*(1+ (rnd()*strakes|0))/strakes+RND(-3,3),RND(1.5,5));
    // scratches: scraped bright metal, mostly low and diagonal
    for(let i=0;i<70;i++){
      const x=R.x+rnd()*R.w,y=R.y+R.h*(0.3+rnd()*0.7),a=RND(-0.5,0.5),len=RND(10,90);
      g.strokeStyle=rnd()<0.6?'rgba(214,218,208,0.4)':'rgba(38,34,26,0.45)';
      g.lineWidth=RND(0.8,2); g.beginPath(); g.moveTo(x,y);
      g.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len*0.45); g.stroke();
    }
    // bottom grime band, deeper and darker
    gr=g.createLinearGradient(0,R.y+R.h*0.62,0,R.y+R.h);
    gr.addColorStop(0,'rgba(26,22,14,0)'); gr.addColorStop(1,'rgba(26,22,14,0.66)');
    g.fillStyle=gr; g.fillRect(R.x,R.y+R.h*0.62,R.w,R.h*0.38);
    // corner darkening (grime collects where faces meet)
    for(const cx of[R.x,R.x+R.w]) blob(cx,R.y+R.h,R.w*0.22,'20,18,12',0.4,0.8);
    g.restore();
  };
  weatherPanel(rectPx(REG.side,1024,1024),{strakes:6,seams:7});
  weatherPanel(rectPx(REG.end,1024,1024),{strakes:5,seams:5});
  // swatches: turrets / ribs / fittings must not read as clean flat paint
  const weatherSwatch=(reg,kind)=>{
    const R=rectPx(reg,1024,1024);
    g.save(); g.beginPath(); g.rect(R.x,R.y,R.w,R.h); g.clip();
    for(let i=0;i<34;i++) blob(R.x+rnd()*R.w,R.y+rnd()*R.h,RND(20,90),
      rnd()<0.5?'255,250,232':'12,16,12',RND(0.06,0.18),RND(0.35,0.75));
    if(kind==='faded'){ // sun-bleached top paint: bleach + rust freckles + soot dust
      g.fillStyle='rgba(255,252,235,0.07)'; g.fillRect(R.x,R.y,R.w,R.h);
      for(let i=0;i<90;i++) blob(R.x+rnd()*R.w,R.y+rnd()*R.h,RND(4,20),
        '122,70,36',RND(0.12,0.32),0.6);
      for(let i=0;i<40;i++) blob(R.x+rnd()*R.w,R.y+rnd()*R.h,RND(14,50),
        '20,18,14',RND(0.05,0.14),0.4);
    }
    if(kind==='dark'){ // frame steel: rust takes bottom and edges first
      const gr=g.createLinearGradient(0,R.y+R.h*0.35,0,R.y+R.h);
      gr.addColorStop(0,'rgba(110,62,32,0)'); gr.addColorStop(1,'rgba(110,62,32,0.72)');
      g.fillStyle=gr; g.fillRect(R.x,R.y,R.w,R.h);
      for(let i=0;i<110;i++){const t=Math.pow(rnd(),1.7);
        blob(R.x+rnd()*R.w,R.y+R.h*(1-t*0.6),RND(4,22),'140,80,40',RND(0.15,0.4),0.55);}
    }
    if(kind==='steel'){ // bare steel: rust weeps + soot, gun-barrel grime
      for(let i=0;i<80;i++)
        streak(R.x+rnd()*R.w,R.y+rnd()*R.h*0.5,R.h*RND(0.2,0.7),RND(1.5,5),
          rnd()<0.6?'122,74,42':'22,20,16',RND(0.2,0.45));
      for(let i=0;i<50;i++) blob(R.x+rnd()*R.w,R.y+rnd()*R.h,RND(8,36),
        '18,16,14',RND(0.08,0.22),0.5);
    }
    if(kind==='clean'){ // ribs/boxes: mottle, chips, drip grime like hull
      for(let i=0;i<60;i++)
        streak(R.x+rnd()*R.w,R.y+rnd()*R.h*0.55,R.h*RND(0.15,0.6),RND(1.5,5),
          rnd()<0.5?'24,20,14':'122,70,38',RND(0.16,0.36));
      for(let i=0;i<70;i++){const t=Math.pow(rnd(),1.8);
        chip(R.x+rnd()*R.w,R.y+R.h*(1-t*0.6),RND(1.5,5));}
      for(let i=0;i<60;i++) blob(R.x+rnd()*R.w,R.y+R.h*(0.3+rnd()*0.7),RND(6,30),
        '232,236,228',RND(0.04,0.12),0.25);
    }
    // every swatch: bottom grime + edge chips so part boundaries look worn
    const gr=g.createLinearGradient(0,R.y+R.h*0.7,0,R.y+R.h);
    gr.addColorStop(0,'rgba(26,22,14,0)'); gr.addColorStop(1,'rgba(26,22,14,0.5)');
    g.fillStyle=gr; g.fillRect(R.x,R.y+R.h*0.7,R.w,R.h*0.3);
    for(let i=0;i<36;i++) chip(R.x+rnd()*R.w,R.y+R.h*RND(0.75,1),RND(1.5,4.5));
    g.restore();
  };
  weatherSwatch(REG.clean,'clean'); weatherSwatch(REG.faded,'faded');
  weatherSwatch(REG.dark,'dark'); weatherSwatch(REG.steel,'steel');
  tex.needsUpdate=true;
  return tex;
}
// uv projected in ship space: side panel along length/height, so panel seams,
// rust and stencil flow continuously over lofted hull and ribs alike.
const uvShip=(L,y0,y1)=>p=>[REG.side.u+clamp01((p.z+L/2)/L)*REG.side.w,
                            REG.side.v+clamp01((p.y-y0)/(y1-y0))*REG.side.h];
const uvEndShip=(W,y0,y1)=>p=>[REG.end.u+clamp01((p.x+W/2)/W)*REG.end.w,
                               REG.end.v+clamp01((p.y-y0)/(y1-y0))*REG.end.h];
const uvGlow=()=>[0.5,0.5];

// Lofted hull: sections = [{z, pts:[[x,y],...]}] same point count, closed loop.
// Indexed + computeVertexNormals => smooth curved reading, no flat facets.
function loftGeo(THREE,sections,openEnd){
  const n=sections[0].pts.length, pos=[], idx=[];
  for(const s of sections) for(const p of s.pts) pos.push(p[0],p[1],s.z);
  for(let i=0;i<sections.length-1;i++) for(let j=0;j<n;j++){
    const a=i*n+j, b=i*n+(j+1)%n, c=(i+1)*n+j, d=(i+1)*n+(j+1)%n;
    idx.push(a,c,b, b,c,d);
  }
  // end caps as fans around centroid
  const cap=(si,flip)=>{
    const s=sections[si]; let cx=0,cy=0;
    for(const p of s.pts){cx+=p[0];cy+=p[1];}
    const ci=pos.length/3; pos.push(cx/n,cy/n,s.z);
    for(let j=0;j<n;j++){const a=si*n+j,b=si*n+(j+1)%n;
      if(flip)idx.push(ci,b,a);else idx.push(ci,a,b);}
  };
  cap(0,true); if(!openEnd)cap(sections.length-1,false);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));
  return g;
}
// rounded-rectangle cross section points (counter-clockwise seen from +Z)
function sectionPts(cx,cy,w,h,r,seg){
  seg=seg||3; const pts=[];
  const corners=[[cx+w/2-r,cy+h/2-r,0],[cx-w/2+r,cy+h/2-r,Math.PI/2],
                 [cx-w/2+r,cy-h/2+r,Math.PI],[cx+w/2-r,cy-h/2+r,Math.PI*1.5]];
  for(const [ccx,ccy,a0] of corners)
    for(let i=0;i<=seg;i++){const a=a0+i/seg*Math.PI/2;
      pts.push([ccx+Math.cos(a)*r,ccy+Math.sin(a)*r]);}
  return pts;
}
// flat prism from XZ polygon extruded in Y (wings, fins, deck plates)
function prismGeo(THREE,poly,y0,y1){
  const pos=[],idx=[],n=poly.length;
  for(const p of poly)pos.push(p[0],y0,p[1]);
  for(const p of poly)pos.push(p[0],y1,p[1]);
  for(let i=1;i<n-1;i++){idx.push(0,i,i+1);idx.push(n,n+i+1,n+i);}
  for(let i=0;i<n;i++){const j=(i+1)%n;idx.push(i,j,n+j, i,n+j,n+i);}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(idx);g.computeVertexNormals();
  g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));
  return g;
}
function addGeo(c,THREE,geo,x,y,z,uvFn,rx,ry,rz){
  const m=new THREE.Matrix4(),e=new THREE.Euler(rx||0,ry||0,rz||0);
  m.makeRotationFromEuler(e); m.setPosition(x||0,y||0,z||0);
  return c.add(geo,m,uvFn);
}
const I4=THREE=>new THREE.Matrix4();
// small repeated fittings merged into hull collector
function fittings(c,THREE,uv,opts){
  const dark=uvRect(REG.dark),steel=uvRect(REG.steel),faded=uvRect(REG.faded);
  for(const [x,y,z] of opts.vents||[]) c.box(2.2,0.5,3.2,x,y,z,dark);
  for(const [x,y,z] of opts.hatches||[]) c.box(3,0.45,3,x,y,z,faded);
  for(const [x,y,z,len] of opts.pipes||[])
    addGeo(c,THREE,new THREE.CylinderGeometry(0.32,0.32,len,10),x,y,z,steel,Math.PI/2,0,0);
  for(const [x,y,z] of opts.boxes||[]) c.box(2.6,1.6,2.6,x,y,z,uv);
}

// ---- armament hierarchy (v5): main twin turret > AA turret > MG mount ----
// Merged into the hull collector, so draw calls stay 2 per ship.
// Barrel axis: cylinder +Y rotated to -Z with slight elevation.
function barrel(c,THREE,x,y,zF,len,r,steel,dark,elev){
  elev=elev??0.055;
  const cy=y+Math.sin(elev)*len/2, cz=zF-Math.cos(elev)*len/2;
  addGeo(c,THREE,new THREE.CylinderGeometry(r*0.72,r,len,8,1,true),x,cy,cz,steel,-Math.PI/2+elev,0,0);
  const bl=Math.min(2.0,Math.max(0.7,r*3.2));
  const my=y+Math.sin(elev)*(len-bl/2), mz=zF-Math.cos(elev)*(len-bl/2);
  addGeo(c,THREE,new THREE.CylinderGeometry(r*1.35,r*1.35,bl,8,1,true),x,my,mz,dark,-Math.PI/2+elev,0,0);
  if(r>0.25) addGeo(c,THREE,new THREE.CylinderGeometry(r*1.7,r*1.9,1.6,8,1,true),x,y+Math.sin(elev)*0.4,zF+0.3,steel,-Math.PI/2+elev,0,0);
}
// twin main turret: barbette + tapered housing + roof + rangefinder + 2 barrels
function mainTurret(c,THREE,U,x,yB,z,sc){
  const {uv,steel,dark,faded}=U, w=9.2*sc, d=11*sc, bh=2.4*sc, hh=4.3*sc;
  addGeo(c,THREE,new THREE.CylinderGeometry(5.6*sc,6.1*sc,bh,16,1,true),x,yB+bh/2,z,uv);
  addGeo(c,THREE,new THREE.CylinderGeometry(5.85*sc,5.85*sc,0.7*sc,16,1,true),x,yB+bh-0.2*sc,z,dark);
  const hous=[[-w/2,d/2],[w/2,d/2],[w/2,-d*0.18],[w*0.34,-d/2],[-w*0.34,-d/2],[-w/2,-d*0.18]]
    .map(([px,pz])=>[x+px,z+pz]);
  addGeo(c,THREE,prismGeo(THREE,hous,yB+bh,yB+bh+hh),0,0,0,uv);
  const roof=hous.map(([px,pz])=>[x+(px-x)*0.82,z+(pz-z)*0.86]);
  addGeo(c,THREE,prismGeo(THREE,roof,yB+bh+hh,yB+bh+hh+1.1*sc),0,0,0,faded);
  c.box(5.6*sc,1.1*sc,1.7*sc,x,yB+bh+hh+1.6*sc,z+1.2*sc,steel); // rangefinder
  for(const sx of[-1,1]){
    c.box(1.5*sc,2.2*sc,4.6*sc,x+sx*(w/2+0.4*sc),yB+bh+hh*0.45,z+1.6*sc,faded); // cheek box
    barrel(c,THREE,x+sx*2.15*sc,yB+bh+hh*0.62,z-d/2+0.6*sc,21*sc,0.92*sc,steel,dark,0.05);
  }
  c.box(3.4*sc,1.8*sc,2.6*sc,x,yB+bh+hh*0.5,z+d/2+0.9*sc,uv); // rear bustle
  c.box(2.2*sc,0.7*sc,2.2*sc,x-2.4*sc,yB+bh+hh+1.35*sc,z-2.4*sc,dark); // hatch
}
// AA turret: smaller housing, twin or quad thin barrels, higher elevation
function aaTurret(c,THREE,U,x,yB,z,sc,quad){
  const {uv,steel,dark,faded}=U, w=4.6*sc, d=5.4*sc, bh=1.5*sc, hh=2.5*sc;
  addGeo(c,THREE,new THREE.CylinderGeometry(2.9*sc,3.3*sc,bh,14,1,true),x,yB+bh/2,z,uv);
  const hous=[[-w/2,d/2],[w/2,d/2],[w/2,-d*0.15],[w*0.36,-d/2],[-w*0.36,-d/2],[-w/2,-d*0.15]]
    .map(([px,pz])=>[x+px,z+pz]);
  addGeo(c,THREE,prismGeo(THREE,hous,yB+bh,yB+bh+hh),0,0,0,uv);
  c.box(w*0.8,0.8*sc,d*0.7,x,yB+bh+hh+0.4*sc,z+0.3*sc,faded);
  const offs=quad?[-1.35,-0.45,0.45,1.35]:[-0.85,0.85];
  for(const ox of offs)
    barrel(c,THREE,x+ox*sc,yB+bh+hh*0.66,z-d/2+0.4*sc,9.5*sc,0.30*sc,steel,dark,0.16);
  c.box(1.8*sc,1.2*sc,1.6*sc,x,yB+bh+hh*0.45,z+d/2+0.6*sc,faded);
}
// MG mount: pedestal + shield plate + twin thin barrels + ammo box
function mgMount(c,THREE,U,x,yB,z,sc){
  const {uv,steel,dark,faded}=U;
  addGeo(c,THREE,new THREE.CylinderGeometry(0.85*sc,1.15*sc,1.7*sc,10,1,true),x,yB+0.85*sc,z,steel);
  c.box(2.9*sc,2.3*sc,0.45*sc,x,yB+2.2*sc,z-0.9*sc,uv); // shield
  c.box(1.7*sc,1.1*sc,2.2*sc,x,yB+1.95*sc,z+0.5*sc,dark); // receiver/ammo
  for(const sx of[-1,1])
    barrel(c,THREE,x+sx*0.42*sc,yB+2.45*sc,z-1.1*sc,5.2*sc,0.15*sc,steel,dark,0.10);
  c.box(1.3*sc,0.9*sc,1.7*sc,x+1.35*sc,yB+1.5*sc,z+0.4*sc,faded);
}

function glowMesh(THREE,c,name,color){
  const m=c.mesh(new THREE.MeshBasicMaterial({color:color||0xffc37a}),name);
  m.castShadow=false; return m;
}

// ---------------- carrier: KEEL-01, 170 x 70, deck y=0, bow -Z ----------------

// uv projected in carrier space: length along X, height Y
const uvCarrier=p=>[REG.side.u+clamp01((p.x+48)/96)*REG.side.w,
                    REG.side.v+clamp01((p.y+15.3)/30.6)*REG.side.h];
const uvCarrierEnd=p=>[REG.end.u+clamp01((p.z+39.2)/78.4)*REG.end.w,
                       REG.end.v+clamp01((p.y+15.3)/30.6)*REG.end.h];

function barrelX(c,THREE,x,y,z,len,r,steel,dark,elev){
  elev=elev??0.06;
  const cx=x-Math.cos(elev)*len/2, cy=y+Math.sin(elev)*len/2;
  addGeo(c,THREE,new THREE.CylinderGeometry(r*0.72,r,len,10,1,true),cx,cy,z,steel,0,0,Math.PI/2-elev);
  const bl=Math.min(2.2,Math.max(0.8,r*3.2));
  addGeo(c,THREE,new THREE.CylinderGeometry(r*1.35,r*1.35,bl,10,1,true),
    x-Math.cos(elev)*(len-bl/2),y+Math.sin(elev)*(len-bl/2),z,dark,0,0,Math.PI/2-elev);
  addGeo(c,THREE,new THREE.CylinderGeometry(r*1.7,r*1.9,1.8,10,1,true),x+0.3,y,z,steel,0,0,Math.PI/2-elev);
}
function aaMountX(c,THREE,U,x,y,z,sc,quad){
  const {uv,steel,dark,faded}=U;
  addGeo(c,THREE,new THREE.CylinderGeometry(2.6*sc,3.1*sc,1.6*sc,14,1,true),x,y+0.8*sc,z,uv);
  const hous=[[3.2,-2.6],[3.2,2.6],[-0.8,2.6],[-3.0,1.2],[-3.0,-1.2],[-0.8,-2.6]]
    .map(([px,pz])=>[x+px*sc,z+pz*sc]);
  addGeo(c,THREE,prismGeo(THREE,hous,y+1.6*sc,y+4.1*sc),0,0,0,uv);
  c.box(4.6*sc,0.8*sc,3.8*sc,x+0.2*sc,y+4.5*sc,z,faded);
  const offs=quad?[-1.5,-0.5,0.5,1.5]:[-0.9,0.9];
  for(const oz of offs) barrelX(c,THREE,x-2.6*sc,y+3.4*sc,z+oz*sc,10*sc,0.30*sc,steel,dark,0.16);
  c.box(1.8*sc,1.3*sc,2.0*sc,x+3.6*sc,y+2.6*sc,z,dark);
}
function mgMountX(c,THREE,U,x,y,z,sc){
  const {uv,steel,dark,faded}=U;
  addGeo(c,THREE,new THREE.CylinderGeometry(0.9*sc,1.2*sc,1.8*sc,10,1,true),x,y+0.9*sc,z,steel);
  c.box(0.5*sc,2.4*sc,3.0*sc,x-1.0*sc,y+2.3*sc,z,uv);
  c.box(2.2*sc,1.1*sc,1.8*sc,x+0.4*sc,y+2.0*sc,z,dark);
  for(const sz of[-1,1]) barrelX(c,THREE,x-1.2*sc,y+2.5*sc,z+sz*0.45*sc,5.5*sc,0.15*sc,steel,dark,0.10);
  c.box(1.6*sc,0.9*sc,1.3*sc,x+0.6*sc,y+1.5*sc,z+1.5*sc,faded);
}

function makeAirCarrierBody(THREE){
  const tex=shipAtlas(THREE,'#3d4852','#2e363d',47,'NIMBUS','AIR CARRIER');
  const mat=propMaterial(THREE,tex,0.72,0.38); mat.side=THREE.DoubleSide;
  const uv=uvCarrier, uvE=uvCarrierEnd;
  const dark=uvRect(REG.dark),steel=uvRect(REG.steel),faded=uvRect(REG.faded),clean=uvRect(REG.clean);
  const U={uv,steel,dark,faded};
  const c=new Collector(THREE), a=new Collector(THREE), g=new Collector(THREE);
  const loftX=(secs,uvFn)=>addGeo(c,THREE,loftGeo(THREE,secs),0,0,0,uvFn||uv,0,Math.PI/2,0);
  // sections: builder z = ship x (nose -48 .. stern +48), pts = [ship -z, y]
  const sec=(x,cy,w,h,r)=>({z:x,pts:sectionPts(0,cy,w,h,r,4)});

  // ---- main hull: thick loft, deep belly, blunt stern, tapered nose ----
  loftX([sec(-48,-2,13,11,5),sec(-43,-3,19,17,7),sec(-34,-2.5,30,20,8),
         sec(-22,-1.5,42,23,9),sec(-10,-0.5,48,25,10),sec(4,-0.5,50,25,10),
         sec(18,-0.5,50,25,10),sec(32,-0.5,46,24,9),sec(43,-1,38,21,8),
         sec(48,-1.5,28,17,6)]);
  // armour belts (3 strakes) following hull sides
  for(const [y,w] of [[5.5,50.6],[0.5,51.4],[-4.5,50.2]])
    loftX([sec(-20,y,w*0.86,2.2,1),sec(-6,y,w,2.4,1),sec(14,y,w,2.4,1),sec(34,y,w*0.94,2.2,1)],dark);
  // keel spine down to belly line y=-15.2 (core/hatch housings hang from it)
  loftX([sec(-30,-10.8,16,6.6,3),sec(-12,-11.8,20,6.6,3),sec(6,-12.1,21,6.0,3),
         sec(22,-11.8,19,6.4,3),sec(38,-10.5,15,6,2.6)]);
  // nose deck plate + orange nose band (accent collector)
  addGeo(a,THREE,prismGeo(THREE,[[-47,-5],[-36,-8],[-28,-7],[-28,7],[-36,8],[-47,5]],5.2,5.9),0,0,0,uvRect(REG.clean));
  // bow main twin turret (decorative; game turrets sit on the 4 seats)
  addGeo(c,THREE,new THREE.CylinderGeometry(5.2,5.8,2.2,16,1,true),-34,5.4,0,uv);
  addGeo(c,THREE,prismGeo(THREE,[[-28.5,-4.6],[-28.5,4.6],[-36,4.6],[-40,2],[-40,-2],[-36,-4.6]],6.5,10.2),0,0,0,uv);
  c.box(7,1.0,6.4,-33,10.7,0,faded);
  for(const sz of[-1,1]) barrelX(c,THREE,-39,9.0,sz*2.0,8.5,0.85,steel,dark,0.05);
  c.box(4.5,1.0,1.6,-31,11.6,0,steel);

  // ---- low swept wings (thick, to z=+-39.2) + tip fins ----
  for(const sz of[-1,1]){
    const wing=[[-16,sz*14],[24,sz*14],[34,sz*37],[18,sz*39.2],[-2,sz*38],[-14,sz*26]];
    addGeo(c,THREE,prismGeo(THREE,wing,-6.4,-3.2),0,0,0,uv);
    const wing2=[[-12,sz*16],[20,sz*16],[28,sz*34],[14,sz*36],[-4,sz*34]];
    addGeo(c,THREE,prismGeo(THREE,wing2,-3.2,-1.8),0,0,0,faded);
    // downward tip fin + nav light
    addGeo(c,THREE,prismGeo(THREE,[[16,sz*36.5],[30,sz*36.5],[26,sz*39.0],[18,sz*39.0]],-11,-3.4),0,0,0,dark);
    g.box(1.6,0.4,0.4,20,-2.4,sz*38.6,uvGlow);
    // wing root fairing loft into hull
    loftX([sec(-14,-4,30,8,3.5),sec(2,-4.4,40,8.6,3.5),sec(20,-4.2,38,8.2,3.5)],uv);
    // hazard stripes on wing trailing edge (accent)
    for(let i=0;i<5;i++) addGeo(a,THREE,prismGeo(THREE,
      [[24+i*2.2,sz*30],[26+i*2.2,sz*30],[30+i*1.4,sz*37.5],[28+i*1.4,sz*37.5]],-3.15,-2.9),0,0,0,uvRect(REG.clean));
  }

  // ---- lift fan pods x4 (drums axis X, top y=15.2) ----
  const fan=(x,z)=>{
    // nacelle drum + tapered tail cone
    addGeo(c,THREE,new THREE.CylinderGeometry(10.6,10.6,13,24,1,true),x,4.6,z,uv,0,0,Math.PI/2);
    addGeo(c,THREE,new THREE.CylinderGeometry(6.5,10.4,6,24,1,true),x+9.5,4.6,z,uv,0,0,Math.PI/2);
    addGeo(c,THREE,new THREE.CylinderGeometry(10.6,10.6,1.6,24,1,true),x-6.2,4.6,z,dark,0,0,Math.PI/2);
    addGeo(c,THREE,new THREE.CylinderGeometry(10.55,10.55,1.2,24,1,true),x+2,4.6,z,dark,0,0,Math.PI/2);
    // intake face: dark disc, hub, 7 blades, cyan glow ring
    addGeo(c,THREE,new THREE.CircleGeometry(9.8,24),x-6.9,4.6,z,dark,0,-Math.PI/2,0);
    addGeo(c,THREE,new THREE.SphereGeometry(2.6,14,10),x-7.4,4.6,z,steel);
    for(let i=0;i<7;i++){const an=i/7*Math.PI*2;
      addGeo(c,THREE,new THREE.BoxGeometry(0.5,7.6,2.0),x-7.1,4.6+Math.cos(an)*4.6,z+Math.sin(an)*4.6,steel,an,0,0);}
    addGeo(g,THREE,new THREE.TorusGeometry(8.6,0.14,6,24),x-7.0,4.6,z,uvGlow,0,Math.PI/2,0);
    // exhaust glow at tail
    addGeo(c,THREE,new THREE.CircleGeometry(6.4,20),x+12.4,4.6,z,dark,0,Math.PI/2,0);
    addGeo(g,THREE,new THREE.TorusGeometry(4.6,0.18,6,18),x+12.5,4.6,z,uvGlow,0,Math.PI/2,0);
    // support pylon + struts into hull/wing (no floating pods)
    c.box(9,9,5,x+1,-3.5,z*0.82,uv);
    addGeo(c,THREE,new THREE.CylinderGeometry(1.1,1.4,15,10),x-3,-2,z*0.86,steel,Math.sign(z)*0.5,0,0.35);
    addGeo(c,THREE,new THREE.CylinderGeometry(1.1,1.4,15,10),x+5,-2,z*0.86,steel,Math.sign(z)*0.5,0,-0.35);
    // small AA mount on nacelle shoulder
    mgMountX(c,THREE,U,x-2,9.0,z-Math.sign(z)*13,0.9);
  };
  fan(-8,-27); fan(-8,27); fan(35,-27); fan(35,27);

  // ---- deck sponsons under the 4 game turret seats (deck top y=9.0) ----
  const SEATS=[[-30,9,-20],[-30,9,20],[22,9,-22],[22,9,22]];
  for(const [sx,sy,sz] of SEATS){
    const sgn=Math.sign(sz);
    addGeo(c,THREE,prismGeo(THREE,[[sx-7,sz-7*sgn],[sx+7,sz-7*sgn],[sx+8.5,sz+5*sgn],[sx+5,sz+8*sgn],[sx-5,sz+8*sgn],[sx-8.5,sz+5*sgn]],7.6,9.0),0,0,0,uv);
    // support wedge down to hull side
    loftX([sec(sx-7,3.5,Math.abs(sz)*2+6,9,3.5),sec(sx,3.0,Math.abs(sz)*2+10,10,3.5),sec(sx+7,3.5,Math.abs(sz)*2+6,9,3.5)],uv);
    // seat ring + deck markings + edge lights
    addGeo(c,THREE,new THREE.CylinderGeometry(5.4,5.9,0.9,20,1,true),sx,8.6,sz,dark);
    addGeo(a,THREE,new THREE.TorusGeometry(6.4,0.28,6,28),sx,9.05,sz,uvRect(REG.clean),Math.PI/2,0,0);
    for(const dx of[-7,7]) g.box(1.1,0.3,0.3,sx+dx,9.15,sz+7.4*sgn,uvGlow);
    // railing posts on outer edge
    for(let i=-3;i<=3;i++) c.box(0.28,1.7,0.28,sx+i*2.4,9.85,sz+7.6*sgn,steel);
    c.box(15,0.28,0.28,sx,10.65,sz+7.6*sgn,steel);
  }

  // ---- integrated bridge tower (lofted, raked front, no stacked boxes) ----
  loftX([sec(-26,10.2,20,6.4,3),sec(-18,10.8,27,7.6,3.6),sec(-8,11.0,29,8,3.8),sec(2,10.6,24,7,3.2)]);
  loftX([sec(-22,12.6,16,3.6,1.8),sec(-14,13.0,20,4.2,2.0),sec(-4,12.9,18,4.0,1.9),sec(2,12.4,13,3.2,1.6)]);
  // window band: glow panes wrapping front (-X) and cheeks
  for(let i=-2;i<=2;i++) g.box(0.5,0.85,2.2,-26.3,12.8,i*3.1,uvGlow);
  for(const sz of[-1,1]) for(let i=0;i<4;i++) g.box(2.4,0.8,0.5,-19+i*4.4,12.8,sz*13.4,uvGlow);
  // sensor dome, mast, radar bar, whip antennas (top y=15.27 bbox)
  addGeo(c,THREE,new THREE.CylinderGeometry(3.2,4.0,1.2,16,1,true),-12,14.2,0,uv);
  addGeo(c,THREE,new THREE.SphereGeometry(1.5,16,10,0,Math.PI*2,0,Math.PI/2),-12,13.8,0,faded);
  addGeo(c,THREE,new THREE.CylinderGeometry(0.22,0.4,2.2,8),-4,14.2,0,steel);
  c.box(0.5,0.5,7.5,-4,15.0,0,steel);
  for(const sz of[-1,1]) addGeo(c,THREE,new THREE.CylinderGeometry(0.08,0.16,2.6,6),0,13.9,sz*6,steel,sz*0.18,0,0);
  g.box(0.4,0.4,0.4,-4,14.95,0,uvGlow);
  // funnel casings behind bridge (lofted, soot-dark tops)
  for(const sz of[-1,1]){
    addGeo(c,THREE,loftGeo(THREE,[{z:6,pts:sectionPts(-sz*10.5,10.6,11,5.2,2.4,4)},
      {z:13,pts:sectionPts(-sz*10.5,11.2,13,6.4,2.8,4)},
      {z:20,pts:sectionPts(-sz*10.5,10.8,11,5.6,2.4,4)}]),0,0,0,uv,0,Math.PI/2,0);
    addGeo(c,THREE,new THREE.CylinderGeometry(2.4,2.9,2.2,14,1,true),13,14.1,sz*10.5,dark);
    addGeo(c,THREE,new THREE.CircleGeometry(2.3,14),13,15.2,sz*10.5,dark,-Math.PI/2,0,0);
  }
  // AA mounts flanking bridge + stern MGs
  aaMountX(c,THREE,U,-16,9.2,-15.5,1.0,true);
  aaMountX(c,THREE,U,-16,9.2,15.5,1.0,true);
  mgMountX(c,THREE,U,42,8.6,-13,1.1);
  mgMountX(c,THREE,U,42,8.6,13,1.1);

  // ---- stern hangar mouth (+X face) + engine nozzles ----
  c.box(1.2,12.5,19,47.3,0.5,0,dark);
  for(let i=0;i<5;i++) c.box(0.7,1.1,17.5,47.55,-4.2+i*2.4,0,dark);
  c.box(1.6,1.8,21,47.2,7.2,0,uv); c.box(1.6,1.8,21,47.2,-6.2,0,uv);
  for(const sz of[-1,1]){
    c.box(1.6,13,1.8,47.2,0.5,sz*10.2,uv);
    g.box(0.3,10.5,0.3,47.75,0.5,sz*8.8,uvGlow);
    addGeo(c,THREE,new THREE.CylinderGeometry(3.4,4.4,5,16,1,true),45.5,3.5,sz*15.5,steel,0,0,Math.PI/2);
    addGeo(c,THREE,new THREE.CircleGeometry(3.3,16),47.9,3.5,sz*15.5,dark,0,Math.PI/2,0);
    addGeo(g,THREE,new THREE.TorusGeometry(2.2,0.18,6,16),47.5,3.5,sz*15.5,uvGlow,0,Math.PI/2,0);
  }
  addGeo(c,THREE,prismGeo(THREE,[[-2,-13],[38,-13],[42,-8],[42,8],[38,13],[-2,13],[-6,8],[-6,-8]],9.7,10.25),0,0,0,faded);
  for(const sz of[-1,1]) c.box(32,0.35,1.4,15,12.25,sz*8.5,dark);
  for(let i=0;i<6;i++) c.box(1.2,0.35,19,1+i*6,12.25,0,dark);
  // bridge brow + cheek fins
  c.box(2.2,1.0,19,-25.4,14.0,0,dark);
  for(const sz of[-1,1]) addGeo(c,THREE,prismGeo(THREE,[[-22,sz*12],[-6,sz*12],[-10,sz*16.5],[-20,sz*16]],10.2,11.4),0,0,0,uv);
  // deck spine pipe + crates + vents (fittings, merged)
  addGeo(c,THREE,new THREE.CylinderGeometry(1.15,1.15,44,12,1,true),14,10.6,0,steel,0,0,Math.PI/2);
  fittings(c,THREE,uv,{vents:[[6,10.2,-14],[6,10.2,14],[28,10.0,-12],[28,10.0,12]],
    hatches:[[0,10.1,-9],[0,10.1,9],[36,9.8,0]],
    boxes:[[10,10.4,-17],[10,10.4,17],[-2,10.4,-18],[-2,10.4,18],[38,9.6,-8],[38,9.6,8]]});
  // side pipes along hull
  for(const sz of[-1,1]){
    addGeo(c,THREE,new THREE.CylinderGeometry(0.55,0.55,58,10,1,true),4,2.5,sz*25.2,steel,0,0,Math.PI/2);
    addGeo(c,THREE,new THREE.CylinderGeometry(0.4,0.4,48,10,1,true),2,-1.5,sz*25.6,dark,0,0,Math.PI/2);
    for(let i=0;i<6;i++) c.box(1.0,3.4,1.0,-20+i*10,0.5,sz*25.3,dark);
  }

  // ---- belly: core housing ring (CORE 0,-15,0 stays exposed), hatch, missiles ----
  addGeo(c,THREE,new THREE.CylinderGeometry(9.5,11,5.5,20,1,true),0,-12.2,0,uv);
  addGeo(c,THREE,new THREE.TorusGeometry(8.2,1.0,10,28),0,-14.2,0,dark,Math.PI/2,0,0);
  addGeo(g,THREE,new THREE.TorusGeometry(6.6,0.16,6,20),0,-14.7,0,uvGlow,Math.PI/2,0,0);
  for(let i=0;i<8;i++){const an=i/8*Math.PI*2;
    c.box(2.2,4.6,2.2,Math.cos(an)*10.2,-12.4,Math.sin(an)*10.2,dark,-an);}
  // drop hatch frame at (14,-13,0): open mouth, doors folded to sides
  c.box(13,1.4,11,14,-12.6,0,dark);
  c.box(11,0.8,8.6,14,-13.5,0,steel);
  for(const sz of[-1,1]){
    c.box(11.5,2.2,0.7,14,-13.9,sz*5.2,uv);
    g.box(9,0.25,0.25,14,-13.1,sz*4.6,uvGlow);
  }
  // missile bays at (-6,-12,+-14): pod + 3 tubes each, mouths clear
  for(const sz of[-1,1]){
    loftX([sec(-13,-10.5,10,6,2.4),sec(-6,-11,12,7,2.6),sec(1,-10.5,10,6,2.4)],uv);
    c.box(12,5.5,7,-6,-11,sz*14,uv);
    for(let i=-1;i<=1;i++){
      addGeo(c,THREE,new THREE.CylinderGeometry(1.55,1.55,3.2,12,1,true),-6+i*3.6,-13.0,sz*14,steel);
      addGeo(c,THREE,new THREE.CircleGeometry(1.45,12),-6+i*3.6,-14.6,sz*14,dark,Math.PI/2,0,0);
    }
    g.box(10,0.28,0.28,-6,-13.6,sz*17.6,uvGlow);
  }
  // belly keel fins + sensor blister
  addGeo(c,THREE,prismGeo(THREE,[[24,-3],[40,-3],[36,3],[26,3]],-14.5,-9),0,0,0,dark);
  addGeo(c,THREE,new THREE.SphereGeometry(3.0,14,10),-17,-11.2,0,uv);
  g.box(0.7,0.7,0.7,-19.6,-12.3,0,uvGlow);

  // ---- anti-flat detail pass (v2): ribs / seams / steps so dimming the
  // glow does not leave deck and bridge reading as plain smooth slabs ----
  // deck plate: longitudinal ribs (split around funnel casings) + cross seams
  for(const sz of[-1,1]) for(const zz of[4.5,9.0]){
    c.box(9,0.32,0.55,0,10.42,sz*zz,dark);
    c.box(17,0.32,0.55,30,10.42,sz*zz,dark);
  }
  for(let i=0;i<7;i++) c.box(0.55,0.3,23,-3+i*6.5,10.4,0,dark);
  for(const sz of[-1,1]){ // deck edge step + tie-down rows
    c.box(44,0.7,0.8,16,10.1,sz*12.8,steel);
    for(let i=0;i<9;i++) c.box(1.1,0.35,1.1,-2+i*5,10.45,sz*11.2,dark);
  }
  // seat sponson decks: plate seams clear of the seat rings (r5.4)
  for(const [sx,sy,sz] of SEATS){
    for(const dx of[-6.8,6.8]) c.box(0.5,0.16,12.5,sx+dx,9.08,sz,dark);
    c.box(13,0.16,0.5,sx,9.08,sz+6.6*Math.sign(sz),dark);
  }
  // bridge: window mullions, cheek strakes, roof ribs, front step
  for(let i=-2;i<=3;i++) c.box(0.7,2.0,0.55,-26.45,12.8,-7.75+i*3.1,dark);
  c.box(0.8,0.7,17,-26.4,11.55,0,dark);
  for(const sz of[-1,1]){
    c.box(15,0.55,0.6,-13,11.55,sz*13.9,dark);
    c.box(15,0.55,0.6,-13,13.95,sz*13.2,dark);
    for(let i=0;i<5;i++) c.box(0.55,2.9,0.6,-19.5+i*3.4,12.75,sz*13.75,steel);
    c.box(10,0.35,0.55,-16,14.95,sz*5.2,dark);
    c.box(7,0.35,0.55,0,14.75,sz*4.2,dark);
  }
  // fan drums: circumferential stiffening ribs so the big cylinders break up
  for(const [fx,fz] of [[-8,-27],[-8,27],[35,-27],[35,27]])
    for(const dx of[-3.5,0.5,4.5])
      addGeo(c,THREE,new THREE.CylinderGeometry(10.68,10.68,0.7,24,1,true),fx+dx,4.6,fz,dark,0,0,Math.PI/2);
  for(const rx of[-20,-12,-4]) c.box(0.55,0.3,9.5,rx,14.92,0,dark); // bridge roof seams
  for(const sz of[-1,1]) for(const px of[-1,24,32])
    c.box(5.2,0.34,3.4,px,10.45,sz*6.7,faded); // raised deck panels between ribs
  // hull sides: vertical frame ribs between the side pipes
  for(const sz of[-1,1]) for(let i=0;i<7;i++)
    c.box(0.8,7.5,0.7,-24+i*9,0.2,sz*25.5,dark);

  // ---- ventral armament (v2): twin main turret + 4 MG mounts underneath ----
  // Clear of CORE (0,-15,0), HATCH (14,-13,0), missile bays (-6,-12,+-14)
  // and the deck seats. Barrels point forward (-X) with slight depression.
  addGeo(c,THREE,new THREE.CylinderGeometry(5.6,5.0,2.8,16,1,true),-28,-11.2,0,uv); // barbette into keel
  addGeo(c,THREE,prismGeo(THREE,[[-23,-4.6],[-23,4.6],[-31,4.6],[-35,2.0],[-35,-2.0],[-31,-4.6]],-15.0,-12.4),0,0,0,uv);
  addGeo(c,THREE,prismGeo(THREE,[[-24.5,-3.6],[-24.5,3.6],[-30.5,3.6],[-33.5,1.6],[-33.5,-1.6],[-30.5,-3.6]],-15.2,-15.0),0,0,0,faded);
  c.box(1.6,1.8,4.4,-22.6,-13.7,0,dark); // rear bustle / ammo feed
  for(const sz of[-1,1]){
    c.box(3.6,1.9,1.3,-33.2,-13.5,sz*3.4,faded); // cheek boxes
    barrelX(c,THREE,-34,-13.35,sz*2.0,11,0.82,steel,dark,-0.06);
  }
  const mgDown=(x,z)=>{
    addGeo(c,THREE,new THREE.CylinderGeometry(1.25,0.95,2.6,10,1,true),x,-11.0,z,steel); // hanging pedestal
    c.box(0.5,2.3,3.0,x-1.1,-13.2,z,uv); // shield plate
    c.box(2.3,1.15,1.8,x+0.4,-12.9,z,dark); // receiver / ammo
    c.box(1.7,0.9,1.3,x+0.7,-12.2,z+1.5,faded);
    for(const sz of[-1,1]) barrelX(c,THREE,x-1.3,-13.4,z+sz*0.45,6.0,0.15,steel,dark,-0.16);
  };
  mgDown(-20,-16); mgDown(-20,16); mgDown(30,-16); mgDown(30,16);

  const grp=new THREE.Group(); grp.name='air-carrier-body-code';
  grp.add(c.mesh(mat,'carrier-hull'));
  const accent=a.mesh(new THREE.MeshStandardMaterial({color:0xb85a20,roughness:0.68,metalness:0.3}),'carrier-accent');
  grp.add(accent);
  grp.add(glowMesh(THREE,g,'carrier-glow',0x1c4653));
  return grp;
}

// ---- cached templates: build once, hand out clones ----
const _tpl={};
function cloneOf(key,build,cast,receive){
  if(!_tpl[key]){const t=build();t.traverse(o=>{if(o.isMesh){o.castShadow=cast;o.receiveShadow=receive}});_tpl[key]=t}
  return _tpl[key].clone(true);
}
const api=Object.freeze({
  TURRET:BattleshipTurret.TURRET,
  buildTurretBase:THREE=>cloneOf('turretBase',()=>BattleshipTurret.buildTurretBase(THREE),false,true),
  buildTurretHead:THREE=>cloneOf('turretHead',()=>BattleshipTurret.buildTurretHead(THREE),false,true),
  createBattleshipTurret:BattleshipTurret.createBattleshipTurret,
  makeCarrierTurret:THREE=>cloneOf('carrierTurret',()=>makeCarrierTurret(THREE),false,false),
  makeAirCarrierBody:THREE=>cloneOf('carrierBody',()=>makeAirCarrierBody(THREE),false,false),
});
if(typeof module!=='undefined')module.exports=api;
else root.FleetProps=api;
})(globalThis);
