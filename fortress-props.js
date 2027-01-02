(function(root){
// Unit C code-made fortress hardware (2026-12-28): battery / reactor /
// hangar doors / command tower, replacing the four fortress-*.glb files
// (957,804B total) on the orbital-fortress stage (作戦12 NEREID).
// Depends on code-props.js (Collector, makeAtlas, REG, uv*).
//
// Authored units, origins and pivots match the GLBs exactly (measured):
//  - battery: base origin at ring bottom; head pivot (0,17,0); barrels
//    pivot (±5,7,0) inside head, pointing +Y, length 32.1, muzzle y=56.1.
//    Bounds 17 x 56.1 x 17 (head 22.5 wide). Collider in game 24x26x26.
//  - reactor: base > vessel / vessel_wreck. Vessel bounds x±22, y0..67.4,
//    z±25; base platform x±32.5, y-30.8..4.7, z-66..29.5 (cantilever).
//  - doors: origin bottom centre of mouth; leaves doorL1/R1 at x∓21 z5.6,
//    doorL2/R2 at x∓63 z1.7; each 42 wide x 116 tall; total span 168.
//  - tower: origin at base, +Y up, windows +Z; bounds 69 x 159.4 x 51.
// Weathering is physical: rust runs from seams/rivets/bolts, scorch at
// muzzles and reactor core, salt/ice white bloom on exposed faces, paint
// chips on edges, grime and impact dust low, stencil markings worn.
'use strict';
const {Collector,makeAtlas,REG,propMaterial,uvRect,uvBoxFaces,uvProjSide,uvProjEnd,clamp01,mulberry32}=
  root.CodeProps||(typeof require==='function'&&require('./code-props.js'));
// rectPx is not exported by code-props.js; same 1024-unit authoring rect.
const rectPx=(r,W,H)=>({x:r.u*W,y:(1-r.v-r.h)*H,w:r.w*W,h:r.h*H});

function fBeam(c,THREE,p1,p2,t,uvFn,t2){
  const a=new THREE.Vector3(...p1), b=new THREE.Vector3(...p2);
  const d=b.clone().sub(a), len=d.length();
  const q=new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0,1,0), d.clone().normalize());
  const m=new THREE.Matrix4().compose(
    a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1,1,1));
  c.add(new THREE.BoxGeometry(t,len,t2||t),m,uvFn);
}
function fCyl(c,THREE,rt,rb,h,seg,x,y,z,uvFn,rot){
  const m=new THREE.Matrix4();
  if(rot) m.makeRotationFromEuler(new THREE.Euler(rot[0]||0,rot[1]||0,rot[2]||0));
  m.setPosition(x,y,z);
  c.add(new THREE.CylinderGeometry(rt,rb,h,seg),m,uvFn);
}
function fBoxR(c,THREE,w,h,d,x,y,z,uvFn,rot){
  const m=new THREE.Matrix4();
  if(rot) m.makeRotationFromEuler(new THREE.Euler(rot[0]||0,rot[1]||0,rot[2]||0));
  m.setPosition(x,y,z);
  c.add(new THREE.BoxGeometry(w,h,d),m,uvFn);
}
function fTorus(c,THREE,r,tube,x,y,z,uvFn,rot){
  const m=new THREE.Matrix4();
  if(rot) m.makeRotationFromEuler(new THREE.Euler(rot[0]||0,rot[1]||0,rot[2]||0));
  m.setPosition(x,y,z);
  c.add(new THREE.TorusGeometry(r,tube,8,28),m,uvFn);
}
const fUvV=(r,H,y0)=>(p,uv)=>[r.u+uv[0]*r.w, r.v+clamp01((p.y-(y0||0))/H)*r.h];

// sub-rects carved from swatches: sign / hazard / grating / vent plates
const FSUB={
  cleanLo:{u:0.70,v:0.75,w:0.30,h:0.165}, sign:{u:0.70,v:0.918,w:0.30,h:0.082},
  fadedLo:{u:0.70,v:0.50,w:0.30,h:0.165}, hazard:{u:0.70,v:0.668,w:0.30,h:0.082},
  darkLo:{u:0.70,v:0.25,w:0.30,h:0.165}, grating:{u:0.70,v:0.418,w:0.30,h:0.082},
  steelLo:{u:0.70,v:0.00,w:0.30,h:0.165}, vent:{u:0.70,v:0.168,w:0.30,h:0.082},
};

function overlayFortressMetal(g,R,rnd){
  g.save(); g.beginPath(); g.rect(R.x,R.y,R.w,R.h); g.clip();
  // plate seams + rivet rows
  g.fillStyle='rgba(12,14,12,0.45)';
  for(let k=1;k<6;k++) g.fillRect(R.x+R.w*k/6-1,R.y,2.5,R.h);
  for(let i=1;i<5;i++) g.fillRect(R.x,R.y+R.h*i/5-1,R.w,2.5);
  g.fillStyle='rgba(16,18,16,0.7)';
  for(let k=0;k<=6;k++) for(let i=0;i<26;i++){
    g.beginPath(); g.arc(R.x+R.w*k/6+(k?5:-5),R.y+R.h*(i+0.5)/26,2.1,0,7); g.fill(); }
  for(let i=0;i<=5;i++) for(let k=0;k<30;k++){
    g.beginPath(); g.arc(R.x+R.w*(k+0.5)/30,R.y+R.h*i/5+(i?5:-5),1.9,0,7); g.fill(); }
  // rust runs from seams, rivets and fittings (downward, tapering)
  for(let i=0;i<110;i++){
    const x=R.x+rnd()*R.w, y0=R.y+rnd()*R.h*0.8, len=R.h*(0.10+rnd()*0.5);
    const gr=g.createLinearGradient(0,y0,0,y0+len);
    const rust=rnd()<0.62;
    gr.addColorStop(0,rust?'rgba(128,72,38,0.42)':'rgba(24,22,18,0.40)');
    gr.addColorStop(1,'rgba(24,22,18,0)');
    g.fillStyle=gr; g.fillRect(x,y0,1.5+rnd()*5,len);
  }
  // scorch blooms (blast / exhaust / core heat)
  for(let i=0;i<12;i++){
    const x=R.x+rnd()*R.w, y=R.y+rnd()*R.h, r=16+rnd()*58;
    const gr=g.createRadialGradient(x,y,2,x,y,r);
    gr.addColorStop(0,`rgba(16,14,12,${0.30+rnd()*0.30})`);
    gr.addColorStop(1,'rgba(16,14,12,0)');
    g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,7); g.fill();
  }
  // salt / ice white bloom on exposed faces, stronger high and at edges
  for(let i=0;i<150;i++){
    const t=Math.pow(rnd(),1.6);
    const x=R.x+rnd()*R.w, y=R.y+R.h*t*0.75, r=3+rnd()*17;
    g.fillStyle=`rgba(232,236,230,${0.05+rnd()*0.16})`;
    g.beginPath(); g.arc(x,y,r,0,7); g.fill();
  }
  // paint chips -> rust, concentrated low and on edges
  for(let i=0;i<150;i++){
    const t=Math.pow(rnd(),1.7);
    const x=R.x+rnd()*R.w, y=R.y+R.h*(1-t*0.55), s=1.5+rnd()*6;
    g.fillStyle=`rgba(${100+rnd()*50|0},${56+rnd()*26|0},30,${0.35+rnd()*0.5})`;
    g.beginPath(); g.arc(x,y,s,0,7); g.fill();
  }
  for(let i=0;i<40;i++){ // edge knocks
    const x=rnd()<0.5?R.x+rnd()*R.w*0.04:R.x+R.w*(0.96+rnd()*0.04);
    g.fillStyle='rgba(150,88,44,0.55)';
    g.beginPath(); g.arc(x,R.y+rnd()*R.h,1.5+rnd()*4.5,0,7); g.fill();
  }
  // scratches: bright metal through paint
  for(let i=0;i<44;i++){
    const x=R.x+rnd()*R.w, y=R.y+rnd()*R.h, a=(rnd()-0.5)*1.1, len=10+rnd()*80;
    g.strokeStyle=rnd()<0.6?'rgba(214,218,210,0.38)':'rgba(34,32,26,0.4)';
    g.lineWidth=1; g.beginPath(); g.moveTo(x,y);
    g.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len*0.4); g.stroke();
  }
  // impact dust / grime low, fade high
  let gr=g.createLinearGradient(0,R.y+R.h*0.66,0,R.y+R.h);
  gr.addColorStop(0,'rgba(28,24,18,0)'); gr.addColorStop(1,'rgba(28,24,18,0.60)');
  g.fillStyle=gr; g.fillRect(R.x,R.y+R.h*0.66,R.w,R.h*0.34);
  gr=g.createLinearGradient(0,R.y,0,R.y+R.h*0.4);
  gr.addColorStop(0,'rgba(255,252,235,0.18)'); gr.addColorStop(1,'rgba(255,252,235,0)');
  g.fillStyle=gr; g.fillRect(R.x,R.y,R.w,R.h*0.4);
  g.restore();
}
function overlayFortressPlates(g,rnd,signText){
  const plate=(key,fn)=>{ const R=rectPx(FSUB[key],1024,1024);
    g.save(); g.beginPath(); g.rect(R.x,R.y,R.w,R.h); g.clip(); fn(R); g.restore(); };
  plate('sign',R=>{ g.fillStyle='#2c312c'; g.fillRect(R.x,R.y,R.w,R.h);
    g.strokeStyle='rgba(230,228,210,0.8)'; g.lineWidth=3;
    g.strokeRect(R.x+5,R.y+5,R.w-10,R.h-10);
    g.fillStyle='rgba(238,236,220,0.92)';
    g.font=`bold ${R.h*0.42|0}px monospace`; g.textAlign='center';
    g.fillText(signText,R.x+R.w/2,R.y+R.h*0.66); g.textAlign='left';
    for(let i=0;i<160;i++){ g.fillStyle='#2c312c'; g.globalAlpha=0.4+rnd()*0.6;
      g.fillRect(R.x+rnd()*R.w,R.y+rnd()*R.h,1+rnd()*3,1+rnd()*2); }
    g.globalAlpha=1; });
  plate('hazard',R=>{ g.fillStyle='#8d6a32'; g.fillRect(R.x,R.y,R.w,R.h);
    g.fillStyle='rgba(24,22,18,0.88)';
    for(let x=-R.h;x<R.w+R.h;x+=R.h*0.62){
      g.beginPath(); g.moveTo(R.x+x,R.y+R.h); g.lineTo(R.x+x+R.h*0.31,R.y+R.h);
      g.lineTo(R.x+x+R.h*0.31+R.h,R.y); g.lineTo(R.x+x+R.h,R.y); g.closePath(); g.fill(); }
    for(let i=0;i<260;i++){ g.fillStyle='rgba(110,64,34,0.5)';
      g.fillRect(R.x+rnd()*R.w,R.y+rnd()*R.h,1+rnd()*4,1+rnd()*3); } });
  plate('grating',R=>{ g.fillStyle='#22261f'; g.fillRect(R.x,R.y,R.w,R.h);
    g.fillStyle='rgba(66,72,66,0.85)';
    for(let x=4;x<R.w;x+=13) g.fillRect(R.x+x,R.y+3,4,R.h-6);
    for(let y=4;y<R.h;y+=13) g.fillRect(R.x+3,R.y+y,R.w-6,3);
    for(let i=0;i<120;i++){ g.fillStyle='rgba(120,70,38,0.45)';
      g.fillRect(R.x+rnd()*R.w,R.y+rnd()*R.h,2,2); } });
  plate('vent',R=>{ g.fillStyle='#262a26'; g.fillRect(R.x,R.y,R.w,R.h);
    for(let y=5;y<R.h-4;y+=10){
      g.fillStyle='rgba(8,10,8,0.9)'; g.fillRect(R.x+6,R.y+y,R.w-12,5);
      g.fillStyle='rgba(190,196,188,0.5)'; g.fillRect(R.x+6,R.y+y,R.w-12,1.6); }
    for(let i=0;i<60;i++){ g.fillStyle='rgba(128,74,40,0.4)';
      g.fillRect(R.x+rnd()*R.w,R.y+rnd()*R.h,2,3+rnd()*8); } });
}
function makeFortressAtlas(THREE,opt){
  const tex=makeAtlas(THREE,opt);
  if(!tex||tex.userData.fortressDone) return tex; // null: geometry-only Node check
  tex.userData.fortressDone=true;
  const cv=tex.image, g=cv.getContext('2d'), rnd=mulberry32((opt.seed||7)*131+17);
  g.save(); g.scale(cv.width/1024,cv.height/1024); // overlays authored in 1024 units
  overlayFortressMetal(g,rectPx(REG.side,1024,1024),rnd);
  overlayFortressMetal(g,rectPx(REG.end,1024,1024),rnd);
  overlayFortressPlates(g,rnd,opt.sign||'NEREID');
  g.restore();
  tex.needsUpdate=true;
  return tex;
}
function lampMaterial(THREE,color){
  return new THREE.MeshBasicMaterial({color:color||0xff9a48,toneMapped:false});
}

// ---------- 1. gun battery (10 instanced in game) ----------
function makeFortressBattery(THREE){
  const tex=makeFortressAtlas(THREE,{base:'#49523f',dark:'#333a30',seed:41,
    stencil:null,sub:null,sign:'FORT-GUN',seams:6,endSeams:4});
  const mat=propMaterial(THREE,tex,0.62,0.45);
  const side=uvProjSide(REG.side,23,17), end=uvProjEnd(REG.end,26,17);
  const darkV=fUvV(REG.dark,17), steelV=fUvV(REG.steel,17);
  const clean=fUvV(FSUB.cleanLo,17), faded=fUvV(FSUB.fadedLo,17);
  const hazard=uvRect(FSUB.hazard), sign=uvRect(FSUB.sign), vent=uvRect(FSUB.vent);
  const root=new THREE.Group(); root.name='fortress-battery';

  // base: octagonal plinth, slew ring with gear teeth, pedestal, fittings
  const b=new Collector(THREE);
  fCyl(b,THREE,8.5,8.5,2.2,8,0,1.1,0,darkV);
  fCyl(b,THREE,7.6,8.2,1.6,24,0,3.0,0,side);
  for(let i=0;i<28;i++){ const a=i/28*Math.PI*2; // slew gear teeth
    fBoxR(b,THREE,0.9,1.5,0.7,Math.cos(a)*7.9,3.0,Math.sin(a)*7.9,steelV,[0,-a,0]); }
  fCyl(b,THREE,6.2,7.0,3.4,24,0,5.5,0,side);
  fCyl(b,THREE,6.6,6.6,1.1,24,0,7.6,0,darkV);
  fCyl(b,THREE,5.2,6.0,3.2,8,0,9.6,0,end);
  for(let i=0;i<12;i++){ const a=i/12*Math.PI*2+0.13; // anchor bolts
    fCyl(b,THREE,0.34,0.34,0.7,6,Math.cos(a)*7.7,2.4,Math.sin(a)*7.7,steelV); }
  for(const s of[-1,1]){ // side machinery boxes, pipes, junction box
    b.box(3.4,4.6,5.2,s*6.4,5.6,-2.5,end);
    b.box(3.6,0.7,5.4,s*6.4,8.1,-2.5,darkV);
    fCyl(b,THREE,0.42,0.42,6.4,10,s*6.4,4.4,1.2,steelV,[Math.PI/2,0,0]);
    fCyl(b,THREE,0.3,0.3,5.2,8,s*7.6,6.8,0.8,steelV);
    b.box(0.5,2.2,2.6,s*8.25,6.2,-3.4,vent);
  }
  b.box(7.5,2.6,0.5,0,4.6,8.35,hazard);          // hazard plate, front
  b.box(6.4,2.0,0.5,0,8.6,-6.35,sign);           // stencil sign, rear
  for(const s of[-1,1]) fBeam(b,THREE,[s*5.4,2.2,5.8],[s*3.4,9.8,3.2],0.8,darkV);
  const baseMesh=b.mesh(mat,'base'); root.add(baseMesh);

  // head on pivot (0,17,0): armoured housing, sloped glacis, cheeks, roof kit
  const head=new THREE.Group(); head.name='head'; head.position.set(0,17,0);
  const h=new Collector(THREE);
  const hs=uvProjSide(REG.side,23,16), he=uvProjEnd(REG.end,26,16);
  const hDark=(p,uv)=>[REG.dark.u+uv[0]*REG.dark.w,REG.dark.v+clamp01((p.y+6)/16)*REG.dark.h];
  const hSteel=(p,uv)=>[REG.steel.u+uv[0]*REG.steel.w,REG.steel.v+clamp01((p.y+6)/16)*REG.steel.h];
  h.box(20.5,11.5,21,0,0.4,-1.5,uvBoxFaces([he,he,fUvV(FSUB.fadedLo,16,-6),hDark,hs,hs]));
  fBoxR(h,THREE,20.5,7.5,2.6,0,3.4,10.2,hs,[-0.34,0,0]);        // sloped glacis
  fBoxR(h,THREE,20.5,3.4,2.2,0,-4.8,9.6,hDark,[0.5,0,0]);       // lower slope
  for(const s of[-1,1]){
    fBoxR(h,THREE,2.2,12.5,19,s*10.6,0.2,-0.5,he);              // cheek plates
    fCyl(h,THREE,3.4,3.4,2.4,20,s*11.2,2.2,2.0,hDark,[0,0,Math.PI/2]); // trunnion
    fCyl(h,THREE,1.1,1.1,2.9,10,s*11.2,2.2,2.0,hDark,[0,0,Math.PI/2]);
    for(let i=0;i<6;i++){ const a=i/6*Math.PI*2;                 // trunnion bolts
      fCyl(h,THREE,0.3,0.3,2.7,6,s*11.2,2.2+Math.cos(a)*2.5,2.0+Math.sin(a)*2.5,hDark,[0,0,Math.PI/2]); }
    h.box(0.6,5.5,9,s*11.85,-1.5,-6.5,vent);                    // side vents
    fCyl(h,THREE,0.36,0.36,13,8,s*9.8,-3.4,-4,hSteel,[Math.PI/2,0,0]); // side pipe
  }
  h.box(15,2.4,14,0,7.2,-3,uvBoxFaces([he,he,fUvV(FSUB.fadedLo,16,-6),hDark,hs,hs])); // roof
  fCyl(h,THREE,2.6,2.9,1.6,16,-5.5,9.0,-5,hDark);               // hatch
  h.box(3.2,2.2,4.6,4.6,9.2,3.5,he);                             // sight housing
  h.box(1.6,1.0,0.5,4.6,9.4,5.9,hDark);
  for(const x of[-8.5,0,8.5]) h.box(1.1,3.2,1.1,x,9.6,-9.5,hDark); // roof posts
  fBeam(h,THREE,[-8.5,11.2,-9.5],[8.5,11.2,-9.5],0.5,hSteel);   // roof rail
  h.box(9,1.8,0.5,0,-1.2,11.9,hazard);
  for(let i=0;i<5;i++) h.box(2.6,0.8,0.6,-7.2+i*3.6,5.9,11.9,hDark); // glacis ribs
  head.add(h.mesh(mat,'head-body'));
  const hl=new Collector(THREE);                                  // sight lamp (GLB lamp prim)
  hl.box(1.2,0.6,1.2,4.5,8.0,8.0,uvRect(REG.clean));
  head.add(hl.mesh(lampMaterial(THREE,0xff4a36),'head-lamp'));

  // barrels on pivots (±5,7,0) in head, +Y, length 32.1
  for(const s of[-1,1]){
    const bp=new THREE.Group(); bp.name=s<0?'barrel_L':'barrel_R';
    bp.position.set(s*5,7,0);
    const c=new Collector(THREE);
    const bSteel=(p,uv)=>[REG.steel.u+uv[0]*REG.steel.w,REG.steel.v+clamp01(p.y/32)*REG.steel.h];
    const bDark=(p,uv)=>[REG.dark.u+uv[0]*REG.dark.w,REG.dark.v+clamp01(p.y/32)*REG.dark.h];
    const bSide=(p,uv)=>[REG.side.u+uv[0]*REG.side.w,REG.side.v+clamp01(p.y/32)*REG.side.h];
    fCyl(c,THREE,2.7,2.9,7,20,0,3.5,0,bSide);                    // recoil housing
    fCyl(c,THREE,2.15,2.45,9,20,0,11,0,bSide);                   // thermal sleeve
    for(const y of[7.6,11,14.4]) fCyl(c,THREE,2.5,2.5,1.1,20,0,y,0,bDark);
    fCyl(c,THREE,1.55,1.95,11,18,0,21,0,bSide);                  // chase
    fCyl(c,THREE,1.85,1.85,2.2,18,0,27.4,0,bDark);               // fume extractor
    fCyl(c,THREE,2.05,1.8,3.6,18,0,30.3,0,bDark);                // muzzle brake
    for(let i=0;i<6;i++){ const a=i/6*Math.PI*2;                 // brake slots
      fBoxR(c,THREE,0.8,2.6,0.8,Math.cos(a)*2.0,30.3,Math.sin(a)*2.0,bDark,[0,-a,0]); }
    fCyl(c,THREE,1.15,1.15,0.5,18,0,32.0,0,bDark);               // bore (soot-dark)
    fCyl(c,THREE,0.55,0.55,10,8,s*2.5,8,0,bSteel);               // recoil rod
    bp.add(c.mesh(mat,bp.name+'-body'));
    head.add(bp);
  }
  root.add(head);
  root.userData={dims:{W:22.5,H:56.1,D:26},collider:{type:'box',size:[24,26,26]}};
  return root;
}

// ---------- 2. reactor (base > vessel / vessel_wreck) ----------
function makeFortressReactor(THREE){
  const tex=makeFortressAtlas(THREE,{base:'#4b5344',dark:'#343b31',seed:53,
    stencil:null,sub:null,sign:'REACTOR',seams:6,endSeams:4});
  const mat=propMaterial(THREE,tex,0.6,0.45);
  const side=uvProjSide(REG.side,65,68), end=uvProjEnd(REG.end,52,68);
  const darkV=fUvV(REG.dark,68,-31), steelV=fUvV(REG.steel,68,-31);
  const hazard=uvRect(FSUB.hazard), sign=uvRect(FSUB.sign),
        vent=uvRect(FSUB.vent), grating=uvRect(FSUB.grating);
  const root=new THREE.Group(); root.name='fortress-reactor';
  const base=new THREE.Group(); base.name='base'; root.add(base);

  // cantilever platform back into the rock (z-66), deck, struts, pipes
  const b=new Collector(THREE);
  b.box(65,5,58,0,1.5,0.5,uvBoxFaces([end,end,grating,darkV,side,side]));
  b.box(65,3.5,10,0,-1,-26,darkV);
  for(const sx of[-24,24]){
    fBeam(b,THREE,[sx,-2,-24],[sx,-29,-62],3.4,darkV);
    fBeam(b,THREE,[sx,-2,24],[sx,-16,-30],2.6,darkV);
    b.box(7,10,7,sx,-27,-60,end);                                // rock anchors
    fCyl(b,THREE,1.5,1.5,40,12,sx*0.42,2.5,-46,steelV,[Math.PI/2,0,0]); // coolant pipes
    fCyl(b,THREE,1.0,1.0,40,10,sx*0.62,2.5,-46,steelV,[Math.PI/2,0,0]);
  }
  fBeam(b,THREE,[-24,-18,-48],[24,-18,-48],2.2,darkV);
  b.box(65,2.2,1.2,0,3.2,29.2,hazard);                           // deck edge hazard
  for(const sx of[-1,1]){                                        // deck fittings
    b.box(9,6,12,sx*26,7,-14,end); b.box(9.4,1,12.4,sx*26,10.4,-14,darkV);
    b.box(0.6,4,8,sx*30.8,7,-14,vent);
    fCyl(b,THREE,2.2,2.2,7,14,sx*26,7.5,10,side);
    fCyl(b,THREE,2.5,2.5,1,14,sx*26,11.2,10,darkV);
  }
  b.box(11,3.4,0.6,-18,7.5,28.6,sign);
  // railing around deck front and sides
  const rail=(x1,z1,x2,z2)=>{ const n=Math.max(2,Math.round(Math.hypot(x2-x1,z2-z1)/7));
    for(let i=0;i<=n;i++) b.box(0.35,4.6,0.35,x1+(x2-x1)*i/n,6.3,z1+(z2-z1)*i/n,steelV);
    fBeam(b,THREE,[x1,8.6,z1],[x2,8.6,z2],0.3,steelV);
    fBeam(b,THREE,[x1,6.4,z1],[x2,6.4,z2],0.24,steelV); };
  rail(-31,28,31,28); rail(-31,28,-31,-24); rail(31,28,31,-24);
  base.add(b.mesh(mat,'base-body'));

  // vessel: ribbed pressure vessel, glowing core band, radiator fins, crown
  const vessel=new THREE.Group(); vessel.name='vessel'; base.add(vessel);
  const v=new Collector(THREE);
  const vSide=(p,uv)=>[REG.side.u+uv[0]*REG.side.w,REG.side.v+clamp01(p.y/68)*REG.side.h];
  const vDark=fUvV(REG.dark,68), vSteel=fUvV(REG.steel,68);
  fCyl(v,THREE,19,21,7,24,0,3.5,0,vDark);                        // skirt
  fCyl(v,THREE,16.5,18.5,6,24,0,9,0,vSide);
  fCyl(v,THREE,15,15.8,42,28,0,33,0,vSide);                      // pressure shell
  for(const y of[15,23,44,52]) fCyl(v,THREE,16.4,16.4,2.8,28,0,y,0,vDark);
  for(let i=0;i<16;i++){ const a=i/16*Math.PI*2;                 // shell stiffeners
    fBoxR(v,THREE,1.1,38,1.6,Math.cos(a)*15.6,33,Math.sin(a)*15.6,vDark,[0,-a,0]); }
  fCyl(v,THREE,10.5,14.5,7,24,0,57.5,0,vSide);                   // crown cone
  fCyl(v,THREE,9,10.5,4,20,0,62.5,0,vDark);
  const domeM=new THREE.Matrix4(); domeM.setPosition(0,63.5,0);
  v.add(new THREE.SphereGeometry(7.2,20,10,0,Math.PI*2,0,Math.PI/2),domeM,vDark);
  fCyl(v,THREE,0.5,1.4,5.5,10,0,66.5,0,vSteel);                  // emitter spike -> 67.4+*
  for(let i=0;i<6;i++){ const a=i/6*Math.PI*2+0.5;               // radiator fins
    fBoxR(v,THREE,15,34,1.7,Math.cos(a)*21.5,32,Math.sin(a)*21.5,
      uvBoxFaces([vDark,vDark,vDark,vDark,vSide,vSide]),[0,-a,0]);
    fBoxR(v,THREE,15,2.2,2.6,Math.cos(a)*21.5,49.5,Math.sin(a)*21.5,vDark,[0,-a,0]);
    fBoxR(v,THREE,15,2.2,2.6,Math.cos(a)*21.5,14.5,Math.sin(a)*21.5,vDark,[0,-a,0]);
    for(let k=0;k<5;k++)                                          // fin ribs
      fBoxR(v,THREE,1.2,32,2.3,Math.cos(a)*(15.5+k*3),32,Math.sin(a)*(15.5+k*3),vDark,[0,-a,0]);
    fBeam(v,THREE,[Math.cos(a)*14,50,Math.sin(a)*14],[Math.cos(a)*27,44,Math.sin(a)*27],1.1,vSteel);
  }
  for(const s of[-1,1]){                                         // coolant risers + valves
    fCyl(v,THREE,1.7,1.7,44,12,s*16.8,30,-6,vSteel);
    fCyl(v,THREE,2.6,2.6,3,12,s*16.8,18,-6,vDark);
    fTorus(v,THREE,2.0,0.35,s*18.6,24,-6,vDark,[0,Math.PI/2,0]);
    v.box(4.5,6,5,s*17.5,8,7,end);
  }
  // ladder up the front
  for(const s of[-1,1]) fBeam(v,THREE,[s*2.2,4,16.4],[s*2.2,50,15.2],0.4,vSteel);
  for(let i=0;i<13;i++) fBeam(v,THREE,[-2.2,7+i*3.4,16.3-i*0.09],[2.2,7+i*3.4,16.3-i*0.09],0.3,vSteel);
  v.box(10,3,0.6,0,20,16.4,sign);
  vessel.add(v.mesh(mat,'vessel-body'));
  const vl=new Collector(THREE);                                 // core band + crown ring
  fCyl(vl,THREE,15.7,15.7,5.2,28,0,35,0,uvRect(REG.clean));
  fTorus(vl,THREE,10.8,0.7,0,59.8,0,uvRect(REG.clean),[Math.PI/2,0,0]);
  for(let i=0;i<8;i++){ const a=i/8*Math.PI*2;
    vl.box(1.6,3.4,1.6,Math.cos(a)*14.6,47,Math.sin(a)*14.6,uvRect(REG.clean)); }
  vessel.add(vl.mesh(lampMaterial(THREE,0xff9a48),'vessel-lamp'));

  // wreck: blown stump, jagged rim, bent fins, debris (bounds y<15.4)
  const wreck=new THREE.Group(); wreck.name='vessel_wreck'; base.add(wreck);
  const w=new Collector(THREE);
  fCyl(w,THREE,19,21,6,24,0,3,0,vDark);
  fCyl(w,THREE,15.5,17.5,9,24,0,9,0,vSide);
  for(let i=0;i<14;i++){ const a=i/14*Math.PI*2, hh=1+((i*37)%3); // torn rim shards
    fBoxR(w,THREE,4.2,hh+1.6,1.2,Math.cos(a)*15.2,12.4+hh*0.3,Math.sin(a)*15.2,
      vDark,[Math.sin(a)*0.55,-a,-Math.cos(a)*0.55]); }
  fCyl(w,THREE,13.5,13.5,1.6,24,0,12.6,0,vDark);                 // dark interior floor
  for(let i=0;i<6;i++){ const a=i/6*Math.PI*2+0.5, bend=(i%3-1)*0.5; // bent fins
    fBoxR(w,THREE,14,11,1.6,Math.cos(a)*20,7.5,Math.sin(a)*20,vSide,[bend*0.4,-a,bend]); }
  for(let i=0;i<9;i++){ const a=i/9*Math.PI*2+0.3;               // debris on deck
    fBoxR(w,THREE,3+(i%3),1.4,2.2,Math.cos(a)*(19+(i%4)*2.4),4.8,Math.sin(a)*(19+(i%4)*2.4),
      vDark,[0.2*(i%3-1),a,0.15*(i%2?1:-1)]); }
  fBeam(w,THREE,[-14,13,6],[-20,5,12],1.2,vSteel);               // fallen pipe
  fBeam(w,THREE,[12,14,-8],[19,4.6,-14],1.0,vSteel);
  wreck.add(w.mesh(mat,'wreck-body'));
  wreck.visible=false;
  root.userData={dims:{W:65,H:67.4,D:95.5},collider:{type:'box',size:[70,96,86]}};
  return root;
}

// ---------- 3. hangar doors (4 leaves, slide in x) ----------
function makeFortressDoors(THREE){
  const tex=makeFortressAtlas(THREE,{base:'#49523f',dark:'#333a30',seed:67,
    stencil:null,sub:null,sign:'PORT-01',seams:5,endSeams:3});
  const mat=propMaterial(THREE,tex,0.64,0.42);
  const root=new THREE.Group(); root.name='fortress-hangar-doors';
  const leaves=[['doorL1',-21,5.6,-1,true],['doorR1',21,5.6,1,true],
                ['doorL2',-63,1.7,-1,false],['doorR2',63,1.7,1,false]];
  for(const [name,x,z,s,inner] of leaves){
    const leaf=new THREE.Group(); leaf.name=name; leaf.position.set(x,0,z);
    const c=new Collector(THREE);
    const face=uvProjSide(REG.side,42,116), back=uvProjSide(REG.end,42,116);
    const darkV=fUvV(REG.dark,116), steelV=fUvV(REG.steel,116);
    c.box(42,116,2.2,0,58,0,uvBoxFaces([darkV,darkV,darkV,darkV,face,back]));
    for(let i=0;i<7;i++) c.box(1.7,112,1.5,-18+i*6,58,1.7,darkV);   // vertical ribs
    for(const y of[8,38,68,98,112]) c.box(42,3.2,1.8,0,y,1.8,darkV); // girders
    fBeam(c,THREE,[-19,10,2.2],[19,66,2.2],1.4,darkV);              // diagonal braces
    fBeam(c,THREE,[19,10,2.2],[-19,66,2.2],1.4,darkV);
    fBeam(c,THREE,[-19,70,2.2],[19,110,2.2],1.3,darkV);
    c.box(42,7,1.2,0,4.5,2.0,uvRect(FSUB.hazard));                  // hazard foot
    c.box(42,4,1.2,0,113.5,2.0,uvRect(FSUB.hazard));
    c.box(15,5,0.8,s*-9,88,2.3,uvRect(FSUB.sign));
    c.box(10,14,0.9,s*13,52,2.2,uvRect(FSUB.vent));
    c.box(12,9,1.6,s*12,24,2.2,back);                               // machinery box
    fCyl(c,THREE,0.8,0.8,90,10,s*19.5,58,2.4,steelV);               // edge conduit
    for(const y of[18,58,98]) c.box(2.6,3,2.6,s*19.5,y,2.4,darkV);
    if(inner) c.box(2.4,116,3.4,s*21.6,58,0.4,darkV);               // meeting lip
    for(const gx of[-15,0,15]){                                     // guide rollers
      fCyl(c,THREE,2.2,2.2,2.0,16,gx,117.2,0,darkV,[Math.PI/2,0,0]);
      fCyl(c,THREE,2.2,2.2,2.0,16,gx,-0.5,0,darkV,[Math.PI/2,0,0]);
      c.box(3,4,3,gx,114.5,0,darkV);
    }
    leaf.add(c.mesh(mat,name+'-body'));
    const l=new Collector(THREE);                                   // warning lamp
    l.box(3,3,0.5,s*-14,100,1.6,uvRect(REG.clean));
    l.box(2,2,0.5,s*16,14,2.6,uvRect(REG.clean));
    leaf.add(l.mesh(lampMaterial(THREE,0xff4a36),name+'-lamp'));
    root.add(leaf);
  }
  root.userData={dims:{W:168,H:116,D:7.2},collider:{type:'box',size:[150,104,8]}};
  return root;
}

// ---------- 4. command tower ----------
function makeFortressTower(THREE){
  const tex=makeFortressAtlas(THREE,{base:'#4a5242',dark:'#343b31',seed:79,
    stencil:null,sub:null,sign:'NEREID',seams:6,endSeams:4});
  const mat=propMaterial(THREE,tex,0.62,0.42);
  const side=uvProjSide(REG.side,69,160), end=uvProjEnd(REG.end,51,160);
  const darkV=fUvV(REG.dark,160), steelV=fUvV(REG.steel,160);
  const root=new THREE.Group(); root.name='fortress-tower';
  const c=new Collector(THREE);
  // stepped base + buttresses
  fCyl(c,THREE,24,28,10,8,0,5,0,end);
  fCyl(c,THREE,19,23,10,8,0,14,0,side);
  for(let i=0;i<4;i++){ const a=i*Math.PI/2+Math.PI/4;
    fBoxR(c,THREE,5.5,34,7,Math.cos(a)*19,20,Math.sin(a)*15,side,[0,-a,0.22]); }
  for(let i=0;i<16;i++){ const a=i/16*Math.PI*2;
    fCyl(c,THREE,0.7,0.7,1.6,6,Math.cos(a)*25,10.4,Math.sin(a)*25,steelV); }
  // tapered shaft with ribs, pipes, ladder, vents
  fCyl(c,THREE,10,14.5,72,8,0,55,0,side);
  for(let i=0;i<8;i++){ const a=i/8*Math.PI*2+0.2;
    fBeam(c,THREE,[Math.cos(a)*14.2,20,Math.sin(a)*14.2],
                  [Math.cos(a)*10.4,90,Math.sin(a)*10.4],1.5,darkV); }
  for(const y of[32,52,72,88]) fCyl(c,THREE,13.8-(y-32)*0.07,13.8-(y-32)*0.07,2.4,8,0,y,0,darkV);
  for(const s of[-1,1]){
    fCyl(c,THREE,1.1,1.1,66,10,s*12,54,5.5,steelV);
    c.box(5,8,4,s*12.5,34,-6,end); c.box(0.6,5,6,s*15.3,34,-6,uvRect(FSUB.vent));
  }
  for(const s of[-1,1]) fBeam(c,THREE,[s*2.4,20,14.2],[s*2.4,88,10.6],0.45,steelV);
  for(let i=0;i<18;i++) fBeam(c,THREE,[-2.4,24+i*3.6,14-i*0.19],[2.4,24+i*3.6,14-i*0.19],0.34,steelV);
  c.box(13,4,0.7,0,44,12.4,uvRect(FSUB.sign));
  // bridge block: wide head, sloped window band front (+Z), side wings
  c.box(56,21,40,0,104,0,uvBoxFaces([end,end,fUvV(FSUB.fadedLo,160),darkV,side,side]));
  fBoxR(c,THREE,58,5,42,0,117.5,0,darkV);
  fBoxR(c,THREE,50,15,3,0,104,20.8,side,[-0.14,0,0]);            // window frame slope
  for(const s of[-1,1]){
    c.box(13,18,30,s*27.5,100,-2,end);                            // side wings, x to ±34
    c.box(13,3,32,s*27.5,110.5,-2,darkV);
    c.box(0.7,9,16,s*34.2,101,2,uvRect(FSUB.vent));
    fBeam(c,THREE,[s*20,92,10],[s*33,97,8],2.2,darkV);           // wing struts
    fBeam(c,THREE,[s*14,78,0],[s*30,93,-2],2.0,darkV);
  }
  for(let i=0;i<9;i++) c.box(1.1,13.5,1.0,-22+i*5.5,104,22.3,darkV); // window mullions
  c.box(52,2.0,1.8,0,112,21.9,darkV); c.box(52,2.0,1.8,0,96.5,22.2,darkV);
  c.box(50,1.6,1.6,0,104.2,22.4,darkV);
  // balcony under bridge + railing
  c.box(62,2.4,46,0,89.5,0,uvBoxFaces([end,end,uvRect(FSUB.grating),darkV,side,side]));
  const rail=(x1,z1,x2,z2)=>{ const n=Math.max(2,Math.round(Math.hypot(x2-x1,z2-z1)/8));
    for(let i=0;i<=n;i++) c.box(0.4,5,0.4,x1+(x2-x1)*i/n,93.2,z1+(z2-z1)*i/n,steelV);
    fBeam(c,THREE,[x1,95.7,z1],[x2,95.7,z2],0.34,steelV); };
  rail(-30,22,30,22); rail(-30,22,-30,-22); rail(30,22,30,-22);
  // roof: block, dish, masts to 159.4, antennas, beacon posts
  c.box(36,9,26,0,127,-2,uvBoxFaces([end,end,fUvV(FSUB.fadedLo,160),darkV,side,side]));
  fCyl(c,THREE,7,8.5,4,16,-12,133,-6,darkV);
  const dishM=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(1.15,0,0.35));
  dishM.setPosition(-12,139,-6);
  c.add(new THREE.SphereGeometry(8,20,8,0,Math.PI*2,0,Math.PI/2.6),dishM,side);
  fBeam(c,THREE,[-12,136,-6],[-8,143,-1],0.7,steelV);
  for(const [x,z,hh] of[[14,-8,27],[20,4,20],[-20,8,17],[6,10,13]]){
    fCyl(c,THREE,0.45,0.9,hh,8,x,131+hh/2,z,steelV);
    c.box(4.5,3,3,x,133,z,end);
  }
  fBeam(c,THREE,[14,152,-8],[20,146,4],0.35,steelV);
  fBeam(c,THREE,[14,144,-8],[-20,140,8],0.3,steelV);
  c.box(16,3.6,0.7,0,124,18.4,uvRect(FSUB.sign));
  root.add(c.mesh(mat,'tower-body'));
  const l=new Collector(THREE);                                   // window band + beacons
  for(let i=0;i<6;i++) for(const wy of[100,108.5])
    l.box(5.6,4.6,0.9,-18.5+i*7.4,wy,22.55,uvRect(REG.clean)); // window panes
  for(const s of[-1,1]) l.box(1.2,7,14,s*34.3,102,2,uvRect(REG.clean));
  l.box(2.2,2.2,2.2,14,159.4,-8,uvRect(REG.clean));
  l.box(1.8,1.8,1.8,20,152,4,uvRect(REG.clean));
  for(let i=0;i<7;i++) l.box(2,1.6,0.8,-24+i*8,91.5,23.2,uvRect(REG.clean));
  root.add(l.mesh(lampMaterial(THREE,0xffc070),'tower-lamp'));
  root.userData={dims:{W:69,H:159.4,D:51},
    collider:null};
  return root;
}

const api=Object.freeze({makeFortressBattery,makeFortressReactor,
  makeFortressDoors,makeFortressTower});
if(typeof module!=='undefined')module.exports=api;
else root.FortressProps=api;
})(globalThis);
