(function(root){
'use strict';
const {Collector,makeAtlas,REG,propMaterial,uvRect,uvSwatchV,uvBoxFaces,uvProjSide,uvProjEnd,clamp01,mulberry32}=
  root.CodeProps||(typeof require==='function'&&require('./code-props.js'));
const rectPx=(r,W,H)=>({x:r.u*W,y:(1-r.v-r.h)*H,w:r.w*W,h:r.h*H});
// Ground towers integrated 2026-12-29 (wave2 group1): code replacements for
// generated_models/ground_tower.glb / ground_radar.glb, adapted from the
// approved 2026-12-28 v2 trial (tool-trials-20261228/unit-b-towers/
// towers-v2.js). Depends on code-props.js for the shared Collector/atlas
// base (the trial's base-props.js is that same code); overlay drawing is
// pinned to the 512px atlas transform. Dimensions, roofHeight (tower
// 21.95m / radar 19.8m) and radarPivot are the trial's, unchanged.
// Unit B code-made towers v2 (2026-12-28, user: もっと汚して細部を足して):
// heavier weathering (formwork marks, water streaks, cracks, moss, rust
// runs), more fittings (conduits, clamps, junction boxes, signs, hazard
// plates, vents), reflective cab glass, denser radar array grid.
// Dimensions / roofHeight / radarPivot unchanged from v1.
// ground_tower / ground_radar
// replacements. Depends on base-props.js (Collector, makeAtlas, REG, uv*).
// Same overall dimensions as the GLBs in game: height 31m both.
//  - tower: 12.0 x 11.5m footprint (roof), concrete control tower
//  - radar: 11.0 x 8.5m footprint, lattice mast, platform/roof collider at
//    0.64*31 = 19.8m (docs/design/2026-12-09-radar-tower.md)
// The GLBs are single-node single-mesh with no animation/pivot; the code
// radar adds a radarPivot (head+array) so it can sweep: +1 draw call.
'use strict';

function beam(c,THREE,p1,p2,t,uvFn,t2){
  const a=new THREE.Vector3(...p1), b=new THREE.Vector3(...p2);
  const d=b.clone().sub(a), len=d.length();
  const q=new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0,1,0), d.clone().normalize());
  const m=new THREE.Matrix4().compose(
    a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1,1,1));
  c.add(new THREE.BoxGeometry(t,len,t2||t),m,uvFn);
}
function railRun(c,THREE,x1,z1,x2,z2,y,h,uvFn){
  const len=Math.hypot(x2-x1,z2-z1), n=Math.max(2,Math.round(len/1.6));
  for(let i=0;i<=n;i++){
    const t=i/n;
    c.box(0.06,h,0.06,x1+(x2-x1)*t,y+h/2,z1+(z2-z1)*t,uvFn);
  }
  beam(c,THREE,[x1,y+h,z1],[x2,y+h,z2],0.055,uvFn);
  beam(c,THREE,[x1,y+h*0.55,z1],[x2,y+h*0.55,z2],0.045,uvFn);
}
function railing(c,THREE,hw,hd,y,h,uvFn){
  railRun(c,THREE,-hw,-hd,hw,-hd,y,h,uvFn);
  railRun(c,THREE,hw,-hd,hw,hd,y,h,uvFn);
  railRun(c,THREE,hw,hd,-hw,hd,y,h,uvFn);
  railRun(c,THREE,-hw,hd,-hw,-hd,y,h,uvFn);
}

// ---------- v2 atlas overlays ----------
// Sub-rects carved out of the swatch regions for sign / hazard / vent /
// grating plates. The swatches themselves shrink to the lower part.
const SUB={
  cleanLo:{u:0.70,v:0.75,w:0.30,h:0.165},
  sign:   {u:0.70,v:0.918,w:0.30,h:0.082},
  fadedLo:{u:0.70,v:0.50,w:0.30,h:0.165},
  hazard: {u:0.70,v:0.668,w:0.30,h:0.082},
  darkLo: {u:0.70,v:0.25,w:0.30,h:0.165},
  grating:{u:0.70,v:0.418,w:0.30,h:0.082},
  steelLo:{u:0.70,v:0.00,w:0.30,h:0.165},
  vent:   {u:0.70,v:0.168,w:0.30,h:0.082},
};
// swatch with horizontal variation (v1 sampled one column -> flat faces)
const uvSwatchUV=(r,H)=>(p,uv)=>[r.u+uv[0]*r.w, r.v+clamp01(p.y/H)*r.h];

function overlayConcrete(g,R,rnd){
  g.save(); g.beginPath(); g.rect(R.x,R.y,R.w,R.h); g.clip();
  // formwork board lines + shadow under each lift
  const lift=R.h/7;
  for(let i=1;i<7;i++){ const y=R.y+lift*i;
    g.fillStyle='rgba(20,18,14,0.38)'; g.fillRect(R.x,y,R.w,2.5);
    g.fillStyle='rgba(255,255,246,0.16)'; g.fillRect(R.x,y+2.5,R.w,2);
    const gr=g.createLinearGradient(0,y,0,y+lift*0.4);
    gr.addColorStop(0,'rgba(28,26,20,0.20)'); gr.addColorStop(1,'rgba(28,26,20,0)');
    g.fillStyle=gr; g.fillRect(R.x,y,R.w,lift*0.4);
  }
  // vertical form joints, offset per lift
  g.fillStyle='rgba(20,18,14,0.30)';
  for(let i=0;i<7;i++){ const off=(i%2)*0.5;
    for(let k=0;k<3;k++){ const x=R.x+R.w*((k+off)/3);
      g.fillRect(x,R.y+lift*i,2,lift); } }
  // tie holes with rust weep below each
  for(let i=0;i<7;i++) for(let k=0;k<6;k++){
    const x=R.x+R.w*(k+0.5)/6, y=R.y+lift*(i+0.5);
    g.fillStyle='rgba(24,20,16,0.75)';
    g.beginPath(); g.arc(x,y,3.2,0,7); g.fill();
    g.fillStyle='rgba(130,76,40,0.35)';
    g.fillRect(x-1.5,y+3,3,lift*(0.4+rnd()*0.5));
  }
  // rain streaks from the top and from form lines
  for(let i=0;i<90;i++){
    const x=R.x+rnd()*R.w, y0=R.y+Math.floor(rnd()*7)*lift;
    const len=lift*(0.5+rnd()*2.2), w=2+rnd()*9;
    const gr=g.createLinearGradient(0,y0,0,y0+len);
    const dark=rnd()<0.72;
    gr.addColorStop(0,dark?'rgba(30,28,22,0.30)':'rgba(238,236,224,0.26)');
    gr.addColorStop(1,'rgba(30,28,22,0)');
    g.fillStyle=gr; g.fillRect(x,y0,w,len);
  }
  // cracks: jagged dark polylines, some with white efflorescence beside
  for(let i=0;i<16;i++){
    let x=R.x+rnd()*R.w, y=R.y+rnd()*R.h*0.7;
    g.strokeStyle='rgba(26,24,20,0.55)'; g.lineWidth=1.1;
    g.beginPath(); g.moveTo(x,y);
    const n=4+(rnd()*6|0);
    for(let s=0;s<n;s++){ x+=(rnd()-0.5)*36; y+=16+rnd()*40; g.lineTo(x,y); }
    g.stroke();
    if(rnd()<0.5){ g.strokeStyle='rgba(240,238,228,0.35)';
      g.beginPath(); g.moveTo(x+3,y); g.lineTo(x+3,y-40-rnd()*60); g.stroke(); }
  }
  // spalls: pale patch with aggregate speckle
  for(let i=0;i<14;i++){
    const x=R.x+rnd()*R.w, y=R.y+R.h*(0.3+rnd()*0.7), r=4+rnd()*11;
    g.fillStyle='rgba(186,178,160,0.28)';
    g.beginPath(); g.arc(x,y,r,0,7); g.fill();
    for(let s=0;s<26;s++){ g.fillStyle=rnd()<0.5?'rgba(90,82,70,0.6)':'rgba(150,140,124,0.6)';
      g.fillRect(x+(rnd()-0.5)*r*1.6,y+(rnd()-0.5)*r*1.6,2,2); }
  }
  // moss / algae: green-black blotches low and in damp corners
  for(let i=0;i<170;i++){
    const t=Math.pow(rnd(),1.7);
    const x=R.x+rnd()*R.w, y=R.y+R.h*(1-t*0.38), r=3+rnd()*13;
    g.fillStyle=`rgba(${52+rnd()*30|0},${78+rnd()*34|0},44,${0.06+rnd()*0.15})`;
    g.beginPath(); g.arc(x,y,r,0,7); g.fill();
  }
  for(let i=0;i<40;i++){ // moss creeping up form lines
    const x=R.x+rnd()*R.w, y=R.y+Math.floor(rnd()*7)*lift+(rnd()-0.5)*8;
    g.fillStyle=`rgba(62,92,50,${0.12+rnd()*0.2})`;
    g.beginPath(); g.arc(x,y,3+rnd()*10,0,7); g.fill();
  }
  // damp bottom band, much stronger than v1
  let gr=g.createLinearGradient(0,R.y+R.h*0.68,0,R.y+R.h);
  gr.addColorStop(0,'rgba(26,26,20,0)'); gr.addColorStop(1,'rgba(26,26,20,0.62)');
  g.fillStyle=gr; g.fillRect(R.x,R.y+R.h*0.68,R.w,R.h*0.32);
  g.restore();
}

function overlayMetal(g,R,rnd){
  g.save(); g.beginPath(); g.rect(R.x,R.y,R.w,R.h); g.clip();
  // panel seams + rivet rows
  g.fillStyle='rgba(14,16,12,0.42)';
  for(let k=1;k<6;k++) g.fillRect(R.x+R.w*k/6-1,R.y,2.5,R.h);
  for(let i=1;i<4;i++) g.fillRect(R.x,R.y+R.h*i/4-1,R.w,2.5);
  g.fillStyle='rgba(20,22,18,0.65)';
  for(let k=0;k<=6;k++) for(let i=0;i<22;i++){
    g.beginPath(); g.arc(R.x+R.w*k/6+(k?5:-5),R.y+R.h*(i+0.5)/22,2,0,7); g.fill(); }
  // rust runs from seams and rivets
  for(let i=0;i<70;i++){
    const x=R.x+rnd()*R.w, y0=R.y+rnd()*R.h*0.75, len=R.h*(0.12+rnd()*0.45);
    const gr=g.createLinearGradient(0,y0,0,y0+len);
    gr.addColorStop(0,`rgba(${118+rnd()*40|0},${64+rnd()*22|0},32,${0.14+rnd()*0.18})`);
    gr.addColorStop(1,'rgba(118,64,32,0)');
    g.fillStyle=gr; g.fillRect(x,y0,1.5+rnd()*5,len);
  }
  // salt whitening patches (coastal)
  for(let i=0;i<44;i++){
    const x=R.x+rnd()*R.w, y=R.y+rnd()*R.h, r=10+rnd()*46;
    const gr=g.createRadialGradient(x,y,0,x,y,r);
    gr.addColorStop(0,'rgba(232,234,222,0.12)'); gr.addColorStop(1,'rgba(232,234,222,0)');
    g.fillStyle=gr; g.fillRect(x-r,y-r,r*2,r*2);
  }
  // chipped paint to bare metal / primer
  for(let i=0;i<90;i++){
    const x=R.x+rnd()*R.w, y=R.y+R.h*(0.2+rnd()*0.8), s=1+rnd()*3.5;
    g.fillStyle=rnd()<0.55?'rgba(168,172,164,0.45)':'rgba(122,84,52,0.55)';
    g.beginPath(); g.arc(x,y,s,0,7); g.fill();
  }
  const gr=g.createLinearGradient(0,R.y+R.h*0.72,0,R.y+R.h);
  gr.addColorStop(0,'rgba(24,22,16,0)'); gr.addColorStop(1,'rgba(24,22,16,0.58)');
  g.fillStyle=gr; g.fillRect(R.x,R.y+R.h*0.72,R.w,R.h*0.28);
  g.restore();
}

function overlaySwatches(g,rnd,concrete){
  for(const key of['clean','faded','dark','steel']){
    const R=rectPx(REG[key],1024,1024);
    g.save(); g.beginPath(); g.rect(R.x,R.y,R.w,R.h); g.clip();
    for(let i=0;i<18;i++){ // streaks so no face reads flat
      const x=R.x+rnd()*R.w, y0=R.y+rnd()*R.h*0.5, len=R.h*(0.3+rnd()*0.7);
      const gr=g.createLinearGradient(0,y0,0,y0+len);
      gr.addColorStop(0,rnd()<0.6?'rgba(28,26,20,0.18)':'rgba(126,76,42,0.18)');
      gr.addColorStop(1,'rgba(28,26,20,0)');
      g.fillStyle=gr; g.fillRect(x,y0,2+rnd()*7,len);
    }
    for(let i=0;i<34;i++){
      const t=Math.pow(rnd(),1.8);
      const x=R.x+rnd()*R.w, y=R.y+R.h*(1-t*0.5), r=2+rnd()*9;
      g.fillStyle=concrete&&rnd()<0.4
        ?`rgba(62,92,50,${0.14+rnd()*0.22})`
        :`rgba(${112+rnd()*40|0},${62+rnd()*22|0},30,${0.08+rnd()*0.16})`;
      g.beginPath(); g.arc(x,y,r,0,7); g.fill();
    }
    const gr=g.createLinearGradient(0,R.y+R.h*0.6,0,R.y+R.h);
    gr.addColorStop(0,'rgba(24,22,16,0)'); gr.addColorStop(1,'rgba(24,22,16,0.5)');
    g.fillStyle=gr; g.fillRect(R.x,R.y,R.w,R.h);
    g.restore();
  }
  // sign plate
  let R=rectPx(SUB.sign,1024,1024);
  g.fillStyle='#3d4438'; g.fillRect(R.x,R.y,R.w,R.h);
  g.strokeStyle='rgba(232,230,216,0.75)'; g.lineWidth=3;
  g.strokeRect(R.x+5,R.y+5,R.w-10,R.h-10);
  g.fillStyle='rgba(238,238,226,0.92)';
  g.font=`bold ${R.h*0.42|0}px monospace`;
  g.fillText(g._signText||'TOWER 03',R.x+R.w*0.07,R.y+R.h*0.62);
  for(let i=0;i<160;i++){ g.fillStyle='#3d4438'; g.globalAlpha=0.4+rnd()*0.6;
    g.fillRect(R.x+rnd()*R.w,R.y+rnd()*R.h,1+rnd()*3,1+rnd()*2); }
  g.globalAlpha=1;
  // hazard stripes, worn
  R=rectPx(SUB.hazard,1024,1024);
  g.save(); g.beginPath(); g.rect(R.x,R.y,R.w,R.h); g.clip();
  g.fillStyle='#c8c4b4'; g.fillRect(R.x,R.y,R.w,R.h);
  g.fillStyle='rgba(214,110,32,0.92)';
  for(let x=-R.h;x<R.w+R.h;x+=R.h*0.9){
    g.beginPath(); g.moveTo(R.x+x,R.y+R.h); g.lineTo(R.x+x+R.h*0.45,R.y+R.h);
    g.lineTo(R.x+x+R.h*0.45+R.h,R.y); g.lineTo(R.x+x+R.h,R.y);
    g.closePath(); g.fill(); }
  for(let i=0;i<300;i++){ g.fillStyle='rgba(70,64,54,0.55)';
    g.fillRect(R.x+rnd()*R.w,R.y+rnd()*R.h,1+rnd()*4,1+rnd()*3); }
  const hg=g.createLinearGradient(0,R.y,0,R.y+R.h);
  hg.addColorStop(0,'rgba(30,28,22,0.08)'); hg.addColorStop(1,'rgba(30,28,22,0.45)');
  g.fillStyle=hg; g.fillRect(R.x,R.y,R.w,R.h);
  g.restore();
  // vent louvers
  R=rectPx(SUB.vent,1024,1024);
  g.fillStyle='#2c302c'; g.fillRect(R.x,R.y,R.w,R.h);
  for(let i=0;i<7;i++){ const y=R.y+R.h*(i+0.5)/7;
    g.fillStyle='rgba(190,196,188,0.55)'; g.fillRect(R.x+4,y-2,R.w-8,3);
    g.fillStyle='rgba(0,0,0,0.65)'; g.fillRect(R.x+4,y+1,R.w-8,3); }
  for(let i=0;i<60;i++){ g.fillStyle='rgba(126,76,42,0.4)';
    g.fillRect(R.x+rnd()*R.w,R.y+rnd()*R.h,1+rnd()*3,2+rnd()*8); }
  // deck grating
  R=rectPx(SUB.grating,1024,1024);
  g.fillStyle='#3a3e3a'; g.fillRect(R.x,R.y,R.w,R.h);
  g.fillStyle='rgba(12,14,12,0.85)';
  for(let x=R.x+4;x<R.x+R.w-4;x+=13) g.fillRect(x,R.y+3,6,R.h-6);
  g.fillStyle='rgba(200,204,196,0.28)';
  for(let x=R.x+4;x<R.x+R.w-4;x+=13) g.fillRect(x,R.y+3,1.6,R.h-6);
  for(let i=0;i<50;i++){ g.fillStyle='rgba(126,76,42,0.25)';
    g.beginPath(); g.arc(R.x+rnd()*R.w,R.y+rnd()*R.h,1+rnd()*4,0,7); g.fill(); }
}

function makeTowerAtlas(THREE,opt){
  const tex=makeAtlas(THREE,opt);
  if(!tex||tex.userData.v2) return tex;
  tex.userData.v2=true;
  const g=tex.image.getContext('2d');
  // code-props atlases are 512px authored in 1024 units; pin the transform
  // instead of relying on the one makeAtlas left on the context.
  g.setTransform(tex.image.width/1024,0,0,tex.image.height/1024,0,0);
  g._signText=opt.signText;
  const rnd=mulberry32((opt.seed||7)*7919+13);
  const fn=opt.concrete?overlayConcrete:overlayMetal;
  fn(g,rectPx(REG.side,1024,1024),rnd);
  fn(g,rectPx(REG.end,1024,1024),rnd);
  overlaySwatches(g,rnd,opt.concrete);
  tex.needsUpdate=true;
  return tex;
}

// reflective cab glass: painted sky gradient + diagonal sheen + dirt,
// on its own low-roughness material (one extra draw call)
function makeGlassMaterial(THREE){
  if(typeof document==='undefined')
    return new THREE.MeshStandardMaterial({color:0x22333c,roughness:0.22,metalness:0.65});
  const cv=document.createElement('canvas'); cv.width=512; cv.height=256;
  const g=cv.getContext('2d'), rnd=mulberry32(97);
  const gr=g.createLinearGradient(0,0,0,256);
  gr.addColorStop(0,'#9db4be'); gr.addColorStop(0.38,'#42565f');
  gr.addColorStop(0.72,'#141e24'); gr.addColorStop(1,'#0c1216');
  g.fillStyle=gr; g.fillRect(0,0,512,256);
  for(let i=0;i<5;i++){ // diagonal sky sheen bands
    g.save(); g.translate(i*150-60,0); g.rotate(0.42);
    const sg=g.createLinearGradient(0,0,90,0);
    sg.addColorStop(0,'rgba(230,242,248,0)');
    sg.addColorStop(0.5,`rgba(235,246,250,${0.34+rnd()*0.2})`);
    sg.addColorStop(1,'rgba(230,242,248,0)');
    g.fillStyle=sg; g.fillRect(0,-160,90,620); g.restore();
  }
  for(let i=0;i<8;i++){ // pane divisions baked faintly
    g.fillStyle='rgba(8,12,14,0.55)'; g.fillRect(i*64-2,0,4,256); }
  for(let i=0;i<70;i++){ // dirt / salt film, heavier low
    const t=Math.pow(rnd(),1.6);
    g.fillStyle=`rgba(190,196,186,${0.05+rnd()*0.10})`;
    g.beginPath(); g.arc(rnd()*512,256-t*200,4+rnd()*26,0,7); g.fill(); }
  const dg=g.createLinearGradient(0,190,0,256);
  dg.addColorStop(0,'rgba(20,22,18,0)'); dg.addColorStop(1,'rgba(20,22,18,0.55)');
  g.fillStyle=dg; g.fillRect(0,190,512,66);
  const tex=new THREE.CanvasTexture(cv);
  tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=4;
  return new THREE.MeshStandardMaterial({map:tex,roughness:0.22,metalness:0.65,
    emissive:0x101a20,emissiveIntensity:0.55});
}

// ---------- ground_tower: concrete control tower, 31m ----------
function buildGroundTower(THREE){
  const H=31;
  const tex=makeTowerAtlas(THREE,{base:'#96917f',dark:'#33383a',seed:141,
    stencil:null,concrete:true,endSeams:3,signText:'TOWER 03'});
  const mat=propMaterial(THREE,tex,0.94,0.04);
  const c=new Collector(THREE);
  const side=uvProjSide(REG.side,12,H), end=uvProjEnd(REG.end,11.5,H);
  const darkV=uvSwatchUV(SUB.darkLo,H), steel=uvRect(SUB.steelLo);
  const faded=uvRect(SUB.fadedLo), clean=uvSwatchUV(SUB.cleanLo,H);
  const darkTop=uvRect({u:0.70,v:0.355,w:0.30,h:0.055});
  const signUv=uvRect(SUB.sign), hazardUv=uvRect(SUB.hazard);
  const ventUv=uvRect(SUB.vent), gratingUv=uvRect(SUB.grating);
  const shaftHalf=y=>2.8-(y/21.5)*0.64; // front face z at height y

  const shaft=new THREE.CylinderGeometry(3.05,3.95,21.5,4,1);
  shaft.rotateY(Math.PI/4);
  // wrap the concrete panel around all four faces (v1 sampled a clean band)
  c.add(shaft,new THREE.Matrix4().setPosition(0,10.75,0),
    (p)=>[REG.side.u+(((Math.atan2(p.z,p.x)/(Math.PI*2))+0.625)%1)*REG.side.w,
          REG.side.v+clamp01(p.y/21.5)*REG.side.h]);
  for(const sx of[-1,1]) for(const sz of[-1,1])
    beam(c,THREE,[sx*2.8,0,sz*2.8],[sx*2.16,21.5,sz*2.16],0.5,clean,0.5);
  for(const y of[5.4,10.8,16.2]){
    const w=5.6-(y/21.5)*1.25;
    c.box(w,0.22,w,0,y,0,darkTop);
    c.box(w+0.06,0.07,w+0.06,0,y-0.16,0,steel); // drip ledge under each band
  }
  for(const sx of[-1,1]) for(const sz of[-1,1]){
    beam(c,THREE,[sx*4.35,0.3,sz*4.05],[sx*2.45,7.6,sz*2.45],1.9,clean,1.7);
    c.box(2.7,1.1,2.7,sx*4.35,0.55,sz*4.05,
      uvBoxFaces([end,end,faded,darkV,side,side]));
    c.box(2.95,0.34,2.95,sx*4.35,0.17,sz*4.05,
      uvBoxFaces([end,end,faded,darkV,side,side])); // stepped plinth foot
    c.box(2.2,0.3,2.2,sx*4.35,1.22,sz*4.05,
      uvBoxFaces([end,end,faded,darkV,side,side])); // plinth cap ledge
    for(const bx of[-0.85,0.85]) for(const bz of[-0.85,0.85])
      c.cyl(0.055,0.055,0.16,6,sx*4.35+bx,1.42,sz*4.05+bz,steel); // anchor bolts
    if(sz>0) c.box(1.7,0.62,0.07,sx*4.35,0.62,5.43,hazardUv); // warning plate
    for(const t of[0.32,0.58,0.82]){
      const bx=sx*(4.35-1.9*t), by=0.3+7.3*t, bz=sz*(4.05-1.6*t);
      c.box(2.0,0.2,1.85,bx,by,bz,uvBoxFaces([end,end,faded,darkV,side,side]));
    }
  }
  // door with frame, lintel, hinges, handle, kick plate, steps + handrail
  c.box(1.62,2.95,0.22,0,1.95,2.82,clean);
  c.box(1.3,2.6,0.18,0,1.75,2.90,darkTop);
  c.box(1.78,0.24,0.42,0,3.52,2.86,clean);
  c.box(1.24,0.5,0.05,0,0.72,3.01,steel);
  for(const y of[1.0,1.9,2.8]) c.box(0.09,0.3,0.07,-0.62,y,3.0,steel);
  beam(c,THREE,[0.42,1.55,3.06],[0.42,1.55,3.22],0.05,steel);
  c.box(0.05,0.05,0.3,0.42,1.55,3.13,steel);
  for(let i=0;i<4;i++)
    c.box(1.7,0.18,0.42,0,0.62-i*0.17,3.28+i*0.34,clean);
  for(const sx of[-1,1]){
    beam(c,THREE,[sx*0.92,1.55,3.05],[sx*0.92,0.75,4.45],0.055,steel);
    c.box(0.06,0.95,0.06,sx*0.92,1.05,3.1,steel);
    c.box(0.06,0.8,0.06,sx*0.92,0.55,4.4,steel);
  }
  c.box(0.85,0.5,0.06,1.55,2.6,2.86,signUv); // small plate by the door
  // windows with frames, sills and drip ledges (front + both sides)
  const win=(x,y,z,ry)=>{
    const m=new THREE.Matrix4().makeRotationY(ry); m.setPosition(x,y,z);
    c.add(new THREE.BoxGeometry(0.92,1.14,0.16),m,clean);
    const m2=new THREE.Matrix4().makeRotationY(ry);
    m2.setPosition(x+Math.sin(ry)*0.06,y,z+Math.cos(ry)*0.06);
    c.add(new THREE.BoxGeometry(0.72,0.94,0.1),m2,darkTop);
    const m3=new THREE.Matrix4().makeRotationY(ry);
    m3.setPosition(x+Math.sin(ry)*0.1,y-0.62,z+Math.cos(ry)*0.1);
    c.add(new THREE.BoxGeometry(1.06,0.1,0.3),m3,clean);
    const m4=new THREE.Matrix4().makeRotationY(ry);
    m4.setPosition(x+Math.sin(ry)*0.08,y+0.62,z+Math.cos(ry)*0.08);
    c.add(new THREE.BoxGeometry(1.02,0.09,0.24),m4,steel);
  };
  for(const y of[8.5,13.5,18.5]){
    win(-1.15,y,shaftHalf(y)+0.02,0);
    win(shaftHalf(y)+0.02,y+1.6,0.4,Math.PI/2);
    win(-shaftHalf(y)-0.02,y-1.6,-0.4,-Math.PI/2);
  }
  // vents and an AC box with fan ring
  for(const [x,y] of [[1.25,6.4],[1.25,15.8]])
    c.box(0.95,0.8,0.14,x,y,shaftHalf(y)+0.05,ventUv);
  c.box(1.05,0.85,0.5,-1.5,11.2,shaftHalf(11.2)+0.28,clean);
  const fan=new THREE.TorusGeometry(0.3,0.035,6,20);
  const fm=new THREE.Matrix4(); fm.setPosition(-1.5,11.2,shaftHalf(11.2)+0.55);
  c.add(fan,fm,steel);
  for(let i=0;i<3;i++)
    beam(c,THREE,[-1.5,11.2,shaftHalf(11.2)+0.55],
      [-1.5+Math.cos(i*2.1)*0.28,11.2+Math.sin(i*2.1)*0.28,shaftHalf(11.2)+0.55],0.045,steel);
  // conduit bundle up the front-right corner, clamped, into junction boxes
  for(const [dx,r] of [[0,0.085],[0.22,0.06],[0.4,0.045]])
    beam(c,THREE,[1.72+dx,0.5,2.78],[1.42+dx,21.35,2.2],r*2,darkTop);
  for(let y=1.6;y<21;y+=2.7){
    const t=y/21.5;
    c.box(0.72,0.11,0.16,1.92-0.3*t,y,2.8-0.58*t,steel);
  }
  for(const y of[4.2,11.0,17.6]){
    const z=shaftHalf(y)+0.12;
    c.box(0.62,0.88,0.26,1.86-(y/21.5)*0.3,y,z,darkV);
    c.box(0.66,0.08,0.3,1.86-(y/21.5)*0.3,y+0.48,z,steel);
    c.box(0.05,0.22,0.05,2.08-(y/21.5)*0.3,y,z+0.15,steel);
  }
  beam(c,THREE,[1.72,0.5,2.78],[2.6,0.35,3.6],0.15,darkTop); // elbow to ground
  c.box(0.7,0.9,0.5,2.75,0.45,3.75,darkV);
  // cable tray up the front-left corner with rungs and two cables
  beam(c,THREE,[-1.95,0.6,2.62],[-1.62,21.3,2.06],0.07,steel);
  beam(c,THREE,[-1.55,0.6,2.78],[-1.28,21.3,2.2],0.07,steel);
  for(let y=1.0;y<21.2;y+=0.85){
    const t=y/21.5;
    c.box(0.44,0.05,0.05,-1.75+0.31*t,y,2.7-0.57*t,steel);
  }
  beam(c,THREE,[-1.82,0.6,2.72],[-1.5,21.3,2.15],0.09,darkTop);
  beam(c,THREE,[-1.68,0.6,2.78],[-1.38,21.3,2.2],0.07,darkTop);

  c.box(3.0,1.05,0.1,-0.95,17.8,shaftHalf(17.8)+0.06,signUv); // sign plate
  c.box(1.15,0.55,0.07,1.35,19.6,shaftHalf(19.6)+0.05,hazardUv);
  for(const sx of[-1,0,1]) for(const sz of[-1,1])
    beam(c,THREE,[sx*2.1,19.2,sz*2.1],[sx*3.4,21.5,sz*4.3],0.5,darkV);
  for(const sz of[-1,0,1]) for(const sx of[-1,1])
    beam(c,THREE,[sx*2.1,19.2,sz*2.1],[sx*4.5,21.5,sz*3.2],0.5,darkV);
  c.box(9.2,0.5,8.8,0,21.72,0,
    uvBoxFaces([end,end,gratingUv,darkV,side,side]));
  // balcony kick plates + floodlights under the slab edge
  for(const sz of[-1,1]) c.box(9.0,0.22,0.06,0,22.08,sz*4.32,steel);
  for(const sx of[-1,1]) c.box(0.06,0.22,8.6,sx*4.52,22.08,0,steel);
  for(const [x,z] of [[-3.6,4.35],[0,4.45],[3.6,4.35],[-4.55,0],[4.55,0]]){
    c.box(0.42,0.3,0.3,x,21.32,z,darkV);
    c.box(0.34,0.22,0.06,x,21.28,z+(z>4?0.17:0),faded);
  }
  railing(c,THREE,4.45,4.25,21.97,1.05,steel);

  // cab: dark interior core + consoles behind reflective glass
  const core=new THREE.CylinderGeometry(3.55,3.9,2.3,8,1);
  core.rotateY(Math.PI/8);
  c.add(core,new THREE.Matrix4().setPosition(0,23.62,0),darkTop);
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2;
    c.box(1.5,0.75,0.5,Math.sin(a)*3.35,22.95,Math.cos(a)*3.35,darkV,a);
  }
  c.box(9.2,0.35,8.8,0,22.35,0,darkV);
  c.box(8.6,0.22,8.2,0,24.92,0,darkV); // cab head frame
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2+Math.PI/8;
    beam(c,THREE,[Math.sin(a)*4.42,22.5,Math.cos(a)*4.42],
                 [Math.sin(a)*4.02,24.85,Math.cos(a)*4.02],0.2,steel);
    const a2=i/8*Math.PI*2;
    beam(c,THREE,[Math.sin(a2)*4.5,22.5,Math.cos(a2)*4.5],
                 [Math.sin(a2)*4.1,24.85,Math.cos(a2)*4.1],0.09,steel);
  }
  const roof=new THREE.CylinderGeometry(1.1,6.35,2.3,8,1);
  roof.rotateY(Math.PI/8);
  c.add(roof,new THREE.Matrix4().setPosition(0,26.1,0),darkV);
  for(let i=0;i<8;i++){ // radial roof seams / ribs
    const a=i/8*Math.PI*2+Math.PI/8;
    beam(c,THREE,[Math.sin(a)*1.25,27.22,Math.cos(a)*1.25],
                 [Math.sin(a)*6.15,25.08,Math.cos(a)*6.15],0.09,steel);
  }
  const rim=new THREE.CylinderGeometry(6.45,6.45,0.28,8,1);
  rim.rotateY(Math.PI/8);
  c.add(rim,new THREE.Matrix4().setPosition(0,25.0,0),darkTop);
  const gutter=new THREE.CylinderGeometry(6.52,6.52,0.14,8,1,true);
  gutter.rotateY(Math.PI/8);
  c.add(gutter,new THREE.Matrix4().setPosition(0,24.86,0),steel);
  c.box(1.6,0.9,1.2,0.6,27.55,0.4,darkV);
  c.box(1.0,0.65,0.8,-1.15,27.42,0.95,clean);
  c.box(0.8,0.5,0.14,-1.15,27.42,1.38,ventUv);
  beam(c,THREE,[0.6,27.2,0.4],[1.9,26.35,1.7],0.07,darkTop); // roof cable run
  beam(c,THREE,[-1.15,27.2,0.95],[-2.2,26.3,1.9],0.06,darkTop);
  for(const [x,z,ry] of [[-0.9,-0.6,0.4],[0.2,-1.1,-0.3],[1.3,0.9,0.9]]){
    c.cyl(0.05,0.05,2.2,6,x,28.4,z,steel);
    c.box(0.55,1.5,0.12,x,29.2,z,clean,ry);
    beam(c,THREE,[x,27.45,z],[x+Math.sin(ry)*0.7,26.9,z+Math.cos(ry)*0.7],0.045,steel);
  }
  for(const [x,z,h] of [[-1.8,0.8,3.1],[2.0,-0.9,2.6],[-0.4,1.9,2.2]]){
    c.cyl(0.025,0.035,h,5,x,27.7+h/2,z,steel);
    c.cyl(0.09,0.12,0.3,8,x,27.85,z,darkV);
  }
  // small dish + red beacon (hazard-region orange reads as beacon paint)
  const dome=new THREE.SphereGeometry(0.55,14,8,0,Math.PI*2,0,Math.PI/2);
  const dm=new THREE.Matrix4(); dm.setPosition(2.15,27.32,-1.35);
  c.add(dome,dm,clean);
  c.cyl(0.58,0.62,0.22,14,2.15,27.24,-1.35,darkV);
  c.cyl(0.1,0.13,0.3,8,0.6,28.15,0.4,hazardUv);

  const root=new THREE.Group(); root.name='ground-tower-code-v2';
  root.add(c.mesh(mat,'ground-tower-body'));
  const gc=new Collector(THREE);
  const cab=new THREE.CylinderGeometry(4.15,4.55,2.35,8,1,true);
  cab.rotateY(Math.PI/8);
  gc.add(cab,new THREE.Matrix4().setPosition(0,23.65,0),
    (p,uv)=>[uv[0],uv[1]]);
  root.add(gc.mesh(makeGlassMaterial(THREE),'ground-tower-glass'));
  root.userData={collider:{type:'box',size:[12.0,H,11.5]},
    dims:{W:12.0,H,D:11.5},roofHeight:21.95};
  return root;
}

// ---------- ground_radar: lattice mast + planar array, 31m ----------
function buildGroundRadar(THREE){
  const H=31, PLAT=19.8;
  const tex=makeTowerAtlas(THREE,{base:'#666b5c',dark:'#3a3f38',seed:153,
    stencil:null,endSeams:3,signText:'RADAR 02'});
  const mat=propMaterial(THREE,tex,0.78,0.38);
  const c=new Collector(THREE);
  const darkV=(p,uv)=>[SUB.darkLo.u+uv[0]*SUB.darkLo.w,
    0.345+clamp01(p.y/H)*0.065];
  const steel=uvRect(SUB.steelLo);
  const clean=uvSwatchUV(SUB.cleanLo,H), faded=uvRect(SUB.fadedLo);
  const side=uvProjSide(REG.side,11,H);
  const darkTop=uvRect({u:0.70,v:0.355,w:0.30,h:0.055});
  const signUv=uvRect(SUB.sign), hazardUv=uvRect(SUB.hazard);
  const ventUv=uvRect(SUB.vent), gratingUv=uvRect(SUB.grating);

  const legAt=(sx,sz,y)=>[sx*(3.7-1.0*y/PLAT),y,sz*(2.95-0.75*y/PLAT)];
  for(const sx of[-1,1]) for(const sz of[-1,1]){
    beam(c,THREE,legAt(sx,sz,0),legAt(sx,sz,PLAT),0.42,darkV);
    c.box(1.5,0.7,1.5,sx*3.7,0.35,sz*2.95,
      uvBoxFaces([side,side,faded,darkV,side,side]));
    c.box(1.78,0.3,1.78,sx*3.7,0.15,sz*2.95,
      uvBoxFaces([side,side,faded,darkV,side,side])); // footing step
    c.box(0.8,0.18,0.8,sx*3.7,0.79,sz*2.95,steel);
    for(const bx of[-0.28,0.28]) for(const bz of[-0.28,0.28])
      c.cyl(0.05,0.05,0.22,6,sx*3.7+bx,0.92,sz*2.95+bz,steel);
    beam(c,THREE,[sx*3.7,0.85,sz*2.95],[sx*3.05,2.3,sz*2.42],0.14,darkTop);
    if(sz>0) c.box(1.25,0.5,0.06,sx*3.7,0.42,3.73,hazardUv);
  }
  c.box(1.35,0.62,0.07,0,1.55,3.02,signUv); // base sign between front legs
  beam(c,THREE,[-0.55,0.1,2.98],[-0.55,1.28,3.0],0.07,steel);
  beam(c,THREE,[0.55,0.1,2.98],[0.55,1.28,3.0],0.07,steel);
  const tiers=[0,4.95,9.9,14.85,PLAT];
  for(let i=0;i<tiers.length-1;i++){
    const y0=tiers[i], y1=tiers[i+1];
    for(const sz of[-1,1]){
      beam(c,THREE,legAt(-1,sz,y0),legAt(1,sz,y0),0.2,darkTop);
      beam(c,THREE,legAt(-1,sz,y0),legAt(1,sz,y1),0.17,darkTop);
      beam(c,THREE,legAt(1,sz,y0),legAt(-1,sz,y1),0.17,darkTop);
    }
    for(const sx of[-1,1]){
      beam(c,THREE,legAt(sx,-1,y0),legAt(sx,1,y0),0.2,darkTop);
      beam(c,THREE,legAt(sx,-1,y0),legAt(sx,1,y1),0.17,darkTop);
      beam(c,THREE,legAt(sx,1,y0),legAt(sx,-1,y1),0.17,darkTop);
    }
  }
  // gusset plates + bolts where braces meet the legs, every tier joint
  for(const y of tiers.slice(1,-1)) for(const sx of[-1,1]) for(const sz of[-1,1]){
    const p=legAt(sx,sz,y);
    c.box(0.62,0.85,0.09,p[0],y,p[2]+sz*0.24,darkV);
    c.box(0.09,0.85,0.62,p[0]+sx*0.24,y,p[2],darkV);
    for(const dy of[-0.28,0.28]){
      c.cyl(0.045,0.045,0.1,6,p[0],y+dy,p[2]+sz*0.31,steel);
      c.cyl(0.045,0.045,0.1,6,p[0]+sx*0.31,y+dy,p[2],steel);
    }
  }
  // mid-tier horizontal on the wide faces (denser lattice read)
  for(let i=0;i<tiers.length-1;i++){
    const ym=(tiers[i]+tiers[i+1])/2;
    for(const sz of[-1,1])
      beam(c,THREE,legAt(-1,sz,ym),legAt(1,sz,ym),0.13,darkTop);
    for(const sx of[-1,1])
      beam(c,THREE,legAt(sx,-1,ym),legAt(sx,1,ym),0.13,darkTop);
  }
  for(let y=0.6;y<PLAT;y+=0.55){
    const p=legAt(1,0,y);
    c.box(0.06,0.06,0.55,p[0]+0.32,y,0,steel);
  }
  beam(c,THREE,[4.02,0.4,-0.28],[3.02,PLAT,-0.28],0.07,steel);
  beam(c,THREE,[4.02,0.4,0.28],[3.02,PLAT,0.28],0.07,steel);
  // ladder safety hoops + vertical straps
  for(let y=3.2;y<PLAT-0.4;y+=1.45){
    const p=legAt(1,0,y);
    const hoop=new THREE.TorusGeometry(0.52,0.03,4,8,Math.PI);
    const m=new THREE.Matrix4().makeRotationY(Math.PI/2);
    m.multiply(new THREE.Matrix4().makeRotationZ(0));
    m.setPosition(p[0]+0.32,y,0);
    c.add(hoop,m,steel);
  }
  for(const dz of[-0.52,0,0.52])
    beam(c,THREE,[4.28,3.2,dz],[3.42,PLAT-0.6,dz],0.045,steel);
  // cable bundle + conduit down the back-left leg, clamped, junction boxes
  beam(c,THREE,[-3.45,0.5,2.7],[-2.5,PLAT,2.0],0.13,darkTop);
  beam(c,THREE,[-3.28,0.5,2.86],[-2.36,PLAT,2.14],0.09,darkTop);
  beam(c,THREE,[-3.6,0.5,2.52],[-2.64,PLAT,1.86],0.07,steel);
  for(let y=2.2;y<PLAT;y+=3.1){
    const p=legAt(-1,1,y);
    c.box(0.55,0.1,0.55,p[0]+0.18,y,p[2]-0.1,steel);
  }
  for(const y of[7.5,13.8]){
    const p=legAt(-1,1,y);
    c.box(0.72,1.05,0.38,p[0]+0.3,y,p[2]-0.18,darkV);
    c.box(0.76,0.09,0.42,p[0]+0.3,y+0.57,p[2]-0.18,steel);
    c.box(0.55,0.42,0.05,p[0]+0.3,y+0.12,p[2]+0.03,ventUv);
  }
  c.box(0.85,1.15,0.55,-3.15,0.85,3.35,darkV); // ground cabinet
  c.box(0.7,0.5,0.05,-3.15,1.05,3.65,ventUv);
  c.box(0.62,0.34,0.05,-3.15,0.55,3.65,signUv);

  c.box(8.8,0.32,7.0,0,PLAT+0.16,0,
    uvBoxFaces([side,side,gratingUv,darkV,side,side]));
  for(const sz of[-1,1]) c.box(8.8,0.24,0.06,0,PLAT+0.44,sz*3.47,steel);
  for(const sx of[-1,1]) c.box(0.06,0.24,7.0,sx*4.37,PLAT+0.44,0,steel);
  for(const sx of[-1,1]) for(const sz of[-1,1])
    beam(c,THREE,[sx*2.7,PLAT-1.5,sz*2.2],[sx*4.25,PLAT,sz*3.35],0.16,darkTop);
  railing(c,THREE,4.25,3.35,PLAT+0.32,1.05,steel);
  // equipment cabinets with doors, vents, handles, cable entries
  const cabinet=(x,z,w,h,d,ry)=>{
    const m=new THREE.Matrix4().makeRotationY(ry); m.setPosition(x,PLAT+0.32+h/2,z);
    c.add(new THREE.BoxGeometry(w,h,d),m,
      uvBoxFaces([clean,clean,faded,darkV,clean,clean]));
    const fx=x+Math.sin(ry)*(d/2+0.03), fz=z+Math.cos(ry)*(d/2+0.03);
    const mv=new THREE.Matrix4().makeRotationY(ry);
    mv.setPosition(fx,PLAT+0.32+h*0.68,fz);
    c.add(new THREE.BoxGeometry(w*0.72,h*0.34,0.05),mv,ventUv);
    const mh=new THREE.Matrix4().makeRotationY(ry);
    mh.setPosition(x+Math.cos(ry)*w*0.36+Math.sin(ry)*(d/2+0.07),
      PLAT+0.32+h*0.45,z-Math.sin(ry)*w*0.36+Math.cos(ry)*(d/2+0.07));
    c.add(new THREE.BoxGeometry(0.06,0.34,0.06),mh,steel);
    beam(c,THREE,[x,PLAT+0.32+h,z],[x*0.45,PLAT+0.5,z*0.45],0.07,darkTop);
  };
  cabinet(-3.6,-2.4,1.7,1.5,0.9,0);
  cabinet(3.7,2.5,1.3,1.1,0.8,Math.PI);
  cabinet(-3.85,0.6,0.95,1.25,0.75,Math.PI/2);
  c.cyl(0.55,0.55,1.5,14,-3.7,PLAT+1.07,2.3,clean);
  c.cyl(0.58,0.58,0.1,14,-3.7,PLAT+1.62,2.3,steel);
  c.cyl(0.58,0.58,0.1,14,-3.7,PLAT+0.62,2.3,darkV);
  c.cyl(0.42,0.42,1.15,14,3.85,PLAT+0.9,-2.5,clean);
  c.cyl(0.45,0.45,0.09,14,3.85,PLAT+1.28,-2.5,steel);
  const valve=new THREE.TorusGeometry(0.19,0.03,6,16);
  const vm=new THREE.Matrix4(); vm.setPosition(-3.05,PLAT+1.25,2.3);
  c.add(valve,vm,hazardUv);
  beam(c,THREE,[-3.35,PLAT+1.25,2.3],[-3.05,PLAT+1.25,2.3],0.06,steel);
  beam(c,THREE,[-3.7,PLAT+0.45,2.3],[-1.4,PLAT+0.4,1.2],0.09,darkTop);
  beam(c,THREE,[3.85,PLAT+0.45,-2.5],[1.5,PLAT+0.4,-1.3],0.08,darkTop);
  c.cyl(0.02,0.04,H-PLAT-0.3,5,4.05,PLAT+0.3+(H-PLAT-0.3)/2,-3.05,steel);
  c.box(0.4,0.7,0.4,4.05,PLAT+0.65,-3.05,darkV);

  const root=new THREE.Group(); root.name='ground-radar-code-v2';
  root.add(c.mesh(mat,'ground-radar-mast'));

  const hc=new Collector(THREE);
  hc.cyl(1.45,1.65,1.1,18,0,0.55,0,darkTop);
  hc.cyl(1.68,1.68,0.16,18,0,0.1,0,steel); // slew ring
  for(let i=0;i<16;i++){ const a=i/16*Math.PI*2;
    hc.cyl(0.05,0.05,0.14,6,Math.sin(a)*1.55,0.22,Math.cos(a)*1.55,steel); }
  hc.cyl(0.95,1.1,0.8,18,0,1.5,0,clean);
  hc.cyl(1.13,1.13,0.12,18,0,1.14,0,darkV);
  hc.box(2.7,2.3,2.3,0,2.95,0.15,uvBoxFaces([clean,clean,faded,darkV,clean,clean]));
  // motor housing: cooling fins, access panel, vents, lifting eyes
  for(let i=0;i<7;i++)
    hc.box(2.78,0.07,2.38,0,2.15+i*0.27,0.15,darkTop);
  hc.box(1.5,1.5,0.07,0,2.95,1.34,clean);
  hc.box(1.15,0.55,0.05,0,3.35,1.39,ventUv);
  hc.box(0.95,0.42,0.05,0,2.45,1.39,signUv);
  for(const sx of[-1,1]) for(const sy of[-1,1])
    hc.cyl(0.045,0.045,0.09,6,sx*0.62,2.95+sy*0.62,1.4,steel);
  for(const sx of[-1,1]){
    const eye=new THREE.TorusGeometry(0.16,0.035,6,14,Math.PI);
    const m=new THREE.Matrix4(); m.setPosition(sx*0.9,4.12,0.15);
    hc.add(eye,m,steel);
    const m2=new THREE.Matrix4(); m2.makeRotationZ(Math.PI/2);
    m2.setPosition(sx*1.15,2.75,0.15);
    hc.add(new THREE.CylinderGeometry(0.52,0.52,0.5,16),m2,darkV);
    const m3=new THREE.Matrix4(); m3.makeRotationZ(Math.PI/2);
    m3.setPosition(sx*1.42,2.75,0.15);
    hc.add(new THREE.CylinderGeometry(0.34,0.34,0.12,16),m3,steel);
    for(let i=0;i<6;i++){ const a=i/6*Math.PI*2;
      hc.cyl(0.04,0.04,0.1,6,sx*1.5,2.75+Math.sin(a)*0.26,0.15+Math.cos(a)*0.26,steel); }
  }
  // elevation gear arc + hydraulic ram + counterweight
  const gear=new THREE.TorusGeometry(1.25,0.11,6,20,1.5);
  const gm=new THREE.Matrix4().makeRotationY(Math.PI/2);
  gm.multiply(new THREE.Matrix4().makeRotationZ(2.2));
  gm.setPosition(1.32,2.75,0.15);
  hc.add(gear,gm,darkV);
  beam(hc,THREE,[0,1.7,-0.75],[0,3.9,0.55],0.3,steel);
  beam(hc,THREE,[0,2.6,-0.28],[0,3.9,0.55],0.19,darkTop);
  hc.box(2.2,1.5,0.7,0,2.6,-1.35,darkV);
  hc.box(2.3,0.16,0.78,0,3.4,-1.35,steel);
  // cable loop from pedestal to head (segmented catenary)
  let prev=[1.25,0.7,-0.9];
  for(let i=1;i<=6;i++){
    const t=i/6, p=[1.25+0.35*Math.sin(t*Math.PI),0.7+t*2.1,
      -0.9+0.75*t-0.35*Math.sin(t*Math.PI)];
    beam(hc,THREE,prev,p,0.09,darkTop); prev=p;
  }
  beam(hc,THREE,[-0.8,3.3,0.5],[-2.6,4.6,0.95],0.22,darkV);
  beam(hc,THREE,[0.8,3.3,0.5],[2.6,4.6,0.95],0.22,darkV);
  beam(hc,THREE,[0,3.55,0.5],[0,4.9,0.95],0.26,darkV);
  beam(hc,THREE,[-2.6,4.6,0.95],[-4.3,5.6,0.9],0.16,darkV);
  beam(hc,THREE,[2.6,4.6,0.95],[4.3,5.6,0.9],0.16,darkV);
  beam(hc,THREE,[-2.6,4.6,0.95],[2.6,4.6,0.95],0.14,darkV);
  const tilt=-0.10, ay=6.15, az=1.05;
  const panel=new THREE.BoxGeometry(9.6,3.8,0.28);
  const pm=new THREE.Matrix4().makeRotationX(tilt); pm.setPosition(0,ay,az);
  hc.add(panel,pm,uvBoxFaces([clean,clean,faded,darkV,(p)=>[REG.side.u+clamp01((p.x+4.8)/9.6)*REG.side.w,REG.side.v+clamp01((p.y-4.25)/3.8)*REG.side.h],clean]));
  // dense front grid: horizontal slats + vertical ribs + dipole stubs
  const frontZ=y=>az+0.17-(y-ay)*Math.sin(tilt);
  for(let i=0;i<17;i++){
    const y=ay-1.76+i*0.22;
    beam(hc,THREE,[-4.72,y,frontZ(y)],[4.72,y,frontZ(y)],0.075,darkTop);
  }
  for(let i=0;i<19;i++){
    const x=-4.68+i*0.52;
    beam(hc,THREE,[x,ay-1.84,frontZ(ay-1.84)+0.05],
                   [x,ay+1.84,frontZ(ay+1.84)+0.05],0.07,darkV);
  }
  for(let i=0;i<18;i++) for(let k=0;k<3;k++){
    const x=-4.42+i*0.52, y=ay-1.1+k*1.1;
    beam(hc,THREE,[x,y,frontZ(y)+0.04],[x,y,frontZ(y)+0.3],0.05,steel);
    hc.box(0.3,0.05,0.05,x,y,frontZ(y)+0.32,steel);
  }
  // back truss diagonals + edge frame + top rail with small antennas
  for(let i=0;i<8;i++){
    const x0=-4.6+i*1.15;
    beam(hc,THREE,[x0,ay-1.8,az-0.22],[x0+1.15,ay+1.8,az-0.22+3.6*Math.sin(tilt)],0.09,darkV);
    beam(hc,THREE,[x0,ay+1.8,az-0.22+3.6*Math.sin(tilt)],[x0+1.15,ay-1.8,az-0.22],0.09,darkV);
  }
  hc.box(9.8,0.22,0.4,0,ay+1.98,az-0.18,darkV);
  hc.box(9.8,0.2,0.38,0,ay-1.98,az+0.18,darkV);
  for(const sx of[-1,1])
    beam(hc,THREE,[sx*4.82,ay-1.95,az+0.18],[sx*4.82,ay+1.95,az-0.18],0.18,darkV);
  for(const x of[-3.6,0,3.6]){
    hc.cyl(0.02,0.03,0.85,5,x,ay+2.45,az-0.18,steel);
    hc.box(0.3,0.42,0.09,x,ay+2.35,az-0.1,clean);
  }
  hc.cyl(0.09,0.12,0.26,8,4.55,ay+2.2,az-0.18,hazardUv);
  const pivot=new THREE.Group(); pivot.name='radar-pivot';
  pivot.position.set(0,PLAT+0.32,0);
  pivot.add(hc.mesh(mat,'ground-radar-head'));
  root.add(pivot);

  root.userData={sockets:{radarPivot:pivot},
    collider:{type:'box',size:[11.0,H,8.5]},dims:{W:11.0,H,D:8.5},
    roofHeight:PLAT};
  return root;
}

// Cached templates: instances clone the template and share geometry/material
// (like the GLB templates they replace), so stage restarts do not leak
// geometry. The two atlases + glass texture stay resident for the session.
const _templates={};
function fromTemplate(THREE,kind,build){
  if(!_templates[kind])_templates[kind]=build(THREE);
  const tpl=_templates[kind],root=tpl.clone(true);
  root.userData={...tpl.userData};
  if(tpl.userData.sockets?.radarPivot)
    root.userData.sockets={radarPivot:root.getObjectByName('radar-pivot')};
  return root;
}
function makeGroundTower(THREE){return fromTemplate(THREE,'tower',buildGroundTower)}
function makeGroundRadar(THREE){return fromTemplate(THREE,'radar',buildGroundRadar)}

const api=Object.freeze({makeGroundTower,makeGroundRadar});
if(typeof module!=='undefined')module.exports=api;
else root.GroundTowers=api;
})(globalThis);
