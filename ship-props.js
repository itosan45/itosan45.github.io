/* Unit H sortie ships v8 (2026-12-28, approved picture): carrier / transport /
 * orbital code-made hulls, replacing sortie_*.glb in the sortie scene.
 * Spaces match the old hero-models create() output: carrier length 170
 * (deck y=0, bow -Z, launch prongs centred x=+-11), transport span 55
 * (cargo floor y=0, nose -Z, engine glow discs exactly on the fixed
 * TRANSPORT_NOZZLES), orbital length 60 centred on y=0. Interference was
 * re-measured in VERIFY-SORTIE.md / REPORT-v8.md: corridor triangles 0 in
 * both carrier bays and the transport cargo box, portal top y=19.38,
 * ramp mouth open, nozzle rear z exact. Base collector/atlas helpers come
 * from code-props.js (CodeProps), which must load first. */
(function(root){
'use strict';
const CP=root.CodeProps||(typeof require==='function'&&require('./code-props.js'));
if(!CP)throw new Error('ship-props.js needs code-props.js (CodeProps) loaded first');
const {Collector,makeAtlas,REG,propMaterial,uvRect,clamp01,mulberry32}=CP;
// rectPx is not exported by CodeProps; same definition as base-props.js.
function rectPx(r,W,H){return {x:r.u*W, y:(1-r.v-r.h)*H, w:r.w*W, h:r.h*H};}
// Unit H v8: bridge/superstructure rebuilt as lofted integrated towers (no stacked boxes);
// v7 weathering, v6 thickness, v5 armament, v2 interference fixes kept.
// original design) + v5 armament, v2 interference fixes kept.
// All barrels point forward -Z; nothing sits in the launch corridors
// (carrier local corridor x=+-11+-3.5, y0..6.5, z-88..-3) or cargo exit.
// Unit H: sortie ships (carrier / transport / orbital) code-made prototypes.
// Spaces match hero-models.js create(): carrier length 170 (deck y=0, bow -Z),
// transport span 55 (floor y=0, nose -Z), orbital length 60 (centred y=0).
// Each ship: 1 hull mesh (canvas weathering atlas) + 1 glow mesh (windows /
// nav lights / engine glow). Lofted hull sections give the curved reading;
// detail parts are merged into the same collector.

function shipAtlas(THREE,base,dark,seed,stencil,sub){
  const tex=makeAtlas(THREE,{base,dark,seed,stencil:'',sub:'',seams:7,endSeams:5});
  if(!tex)return null; // geometry-only Node checks (no canvas), as in fleet-props.js
  // makeAtlas caches by options and this pass paints into that canvas, so a
  // second build of the same ship must not weather the shared atlas twice.
  if(tex.userData.shipWeathered)return tex;tex.userData.shipWeathered=true;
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
function makeSortieCarrier(THREE){
  const tex=shipAtlas(THREE,'#4f5a64','#39434c',31,'KEEL-01','RAVEN CARRIER');
  const mat=propMaterial(THREE,tex,0.72,0.38); mat.side=THREE.DoubleSide;
  const uv=uvShip(170,-52,40), uvE=uvEndShip(96,-52,40);
  const dark=uvRect(REG.dark),steel=uvRect(REG.steel),faded=uvRect(REG.faded),clean=uvRect(REG.clean);
  const c=new Collector(THREE), g=new Collector(THREE);
  // main hull loft (stern z=85 .. bow root z=-25), keel deep below deck
  const hullSec=[ // v6: bold mass, width 92 / height 62, deep belly to y=-49
    {z:85,pts:sectionPts(0,-16,76,56,9)},{z:70,pts:sectionPts(0,-17.5,88,61,10)},
    {z:40,pts:sectionPts(0,-18,92,62,10)},{z:5,pts:sectionPts(0,-17.5,91,61,10)},
    {z:-18,pts:sectionPts(0,-16,84,55,9)},{z:-30,pts:sectionPts(0,-14,70,44,8)}];
  // sloped side armour belts (overlap hull flank, stepped relief)
  for(const sx of[-1,1]){
    addGeo(c,THREE,prismGeo(THREE,[[sx*26,-26],[sx*45.5,0],[sx*45.5,60],[sx*30,84]],-7,1.5),0,0,0,faded);
    addGeo(c,THREE,prismGeo(THREE,[[sx*28,-16],[sx*46.5,14],[sx*46.5,50],[sx*32,74]],-18,-9),0,0,0,uv);
    addGeo(c,THREE,prismGeo(THREE,[[sx*27,-6],[sx*44.5,22],[sx*44.5,44],[sx*31,66]],-29,-19),0,0,0,faded);
    addGeo(c,THREE,prismGeo(THREE,[[sx*24,4],[sx*42,30],[sx*42,40],[sx*28,58]],-39,-30),0,0,0,uv);
    for(let i=0;i<8;i++) c.box(3.6,26,4.6,sx*46,-14,-4+i*11,steel); // flank ribs
    c.box(4,4.5,86,sx*45.5,-34,32,dark); // keel strake shadow line
  }
  c.add(loftGeo(THREE,hullSec),I4(THREE),uv);
  // twin bow prongs (launch corridors inside), tips at z=-85
  for(const sx of[-1,1]){
    const cx=sx*11; // corridor centre: craft x=-14/+30 after 2x + offset 8
    const prong=[ // centre +-11 kept; v6 meat: tip 20x24, root 52x40, deck y~0
      {z:-85,pts:sectionPts(cx,-12,20,24,4)},{z:-72,pts:sectionPts(cx,-13,30,27,5)},
      {z:-48,pts:sectionPts(cx,-15,40,31,6)},{z:-24,pts:sectionPts(cx,-17,48,36,7)},
      {z:-8,pts:sectionPts(cx,-19,52,40,8)}];
    // thick deck slab + stepped shoulders + bulwarks + groove ribs (relief, not paint)
    addGeo(c,THREE,prismGeo(THREE,[[cx-7,-84],[cx+7,-84],[cx+19,-14],[cx-19,-14]],-5.5,0.12),0,0,0,faded);
    for(const ex of[-1,1]){
      addGeo(c,THREE,prismGeo(THREE,[[cx+ex*4.6,-82],[cx+ex*10.5,-82],[cx+ex*22,-16],[cx+ex*14,-16]],-2.5,4.8),0,0,0,uv);
      for(let i=0;i<11;i++) c.box(2.4,3.6,3.8,cx+ex*(7+i*1.15),2.6,-78+i*6,steel);
    }
    for(const gx of[-3.9,3.9]) c.box(1.6,1.8,62,cx+gx,1.0,-48,steel); // raised deck rails flanking corridor
    for(const gx of[-2.2,2.2]) c.box(0.9,0.35,60,cx+gx,0.2,-47,dark); // dark deck grooves
    c.add(loftGeo(THREE,prong),I4(THREE),uv);
    // deck plate + centre launch rail + dense transverse ribs + hatch grid
    c.box(2.4,0.7,58,cx,0.45,-46,dark);
    for(let i=0;i<16;i++) c.box(9,1.1,1.9,cx,0.65,-79+i*4.1,dark);
    for(let i=0;i<8;i++) for(const hx of[-7.5,7.5])
      c.box(3.6,0.9,4.4,cx+hx,0.55,-74+i*8.2,i%2?faded:steel);
    // hangar housing astride prong root: walls + thick roof + recessed dark
    // mouth facing bow (above deck, clear of the corridor cut)
    for(const ex of[-1,1]) c.box(3.6,16,20,cx+ex*10,7.5,-17,uv);
    c.box(23.6,3.8,21,cx,17,-17,faded); c.box(18,2.6,16,cx,20,-16,uv);
    c.box(17,14.5,1.6,cx,7.2,-25.6,dark); // recessed mouth
    c.box(21,2.8,2.4,cx,15,-26.3,steel); c.box(21,2,2.4,cx,0.2,-26.3,steel);
    for(const ex of[-1,1]) c.box(3,16,2.4,cx+ex*10,7.5,-26.3,steel);
    for(let i=0;i<5;i++) g.box(0.8,0.8,0.4,cx-7.2+i*3.6,13.4,-26.7,uvGlow);
    g.box(13,0.9,0.4,cx,1.8,-26.4,uvGlow);
    // side sponsons fore/aft + pipes along hull side (turrets added below)
    c.box(10,14,42,sx*43,-11,26,uv);
    c.box(10,14,34,sx*43,-11,54,uv);
    fittings(c,THREE,uv,{pipes:[[sx*41,5,32,22],[sx*41,2.6,32,22]],
      vents:[[sx*35,7,58],[sx*35,7,30]]});
    // nav light at prong tip
    g.box(1.1,1.1,1.1,cx,-4.5,-84.6,uvGlow);
  }
  // centre deck spine between prongs + bow sensor
  c.add(loftGeo(THREE,[{z:-72,pts:sectionPts(0,2,7,9,3)},{z:-58,pts:sectionPts(0,4,11,13,4)},
    {z:-38,pts:sectionPts(0,4.5,12,14,4.5)},{z:-18,pts:sectionPts(0,5,13,15,5)},
    {z:-8,pts:sectionPts(0,6,16,16,5.5)}]),I4(THREE),uv);
  for(let i=0;i<7;i++)c.box(12.6,1.6,2.2,0,9.6,-66+i*8.5,steel); // spine ribs hugging the fairing
  addGeo(c,THREE,new THREE.SphereGeometry(4.6,18,12),0,10.5,-58,steel);
  addGeo(c,THREE,new THREE.CylinderGeometry(3.4,4.6,4,14),0,7,-58,uv);
  g.box(2.4,1.3,0.6,0,8,-62.2,uvGlow);
  // v8 superstructure: lofted deck fairing + integrated bridge tower.
  // No stacked boxes: every mass is a lofted section run with sloped
  // ends and rounded shoulders, faired into the hull and each other.
  // main deck fairing (turret/AA/MG bases sit embedded in its shoulders)
  c.add(loftGeo(THREE,[{z:-16,pts:sectionPts(0,9,54,17,7)},{z:-2,pts:sectionPts(0,10.5,70,18,8)},
    {z:18,pts:sectionPts(0,11,76,19,8.5)},{z:40,pts:sectionPts(0,11.5,74,20,8.5)},
    {z:58,pts:sectionPts(0,11.5,70,20,8)},{z:74,pts:sectionPts(0,10.5,62,18,7.5)},
    {z:87,pts:sectionPts(0,8.5,46,14,6)}]),I4(THREE),uv);
  // raised central spine fairing, sloped nose, tapering aft
  c.add(loftGeo(THREE,[{z:6,pts:sectionPts(0,16,30,10,4.5)},{z:22,pts:sectionPts(0,17.5,42,13,5.5)},
    {z:42,pts:sectionPts(0,18,44,14,6)},{z:62,pts:sectionPts(0,17.5,40,13,5.5)},
    {z:80,pts:sectionPts(0,15.5,30,11,5)}]),I4(THREE),faded);
  // bridge tower: one loft, raked front, curved cheeks, domed roof line
  c.add(loftGeo(THREE,[{z:42,pts:sectionPts(0,19,18,13,5)},{z:50,pts:sectionPts(0,22,29,20,6.5)},
    {z:60,pts:sectionPts(0,23,32,22,7)},{z:70,pts:sectionPts(0,22.5,29,21,6.5)},
    {z:79,pts:sectionPts(0,20,21,16,5.5)},{z:84,pts:sectionPts(0,17.5,14,11,4.5)}]),I4(THREE),uv);
  // roof cap fairing + sensor dome pedestal merged into tower top
  c.add(loftGeo(THREE,[{z:52,pts:sectionPts(0,32.5,20,5,2.4)},{z:62,pts:sectionPts(0,33.5,23,6,2.8)},
    {z:73,pts:sectionPts(0,32,18,5,2.4)}]),I4(THREE),faded);
  // side towers: tapered lofts leaning into the bridge cheeks
  for(const sx of[-1,1]){
    c.add(loftGeo(THREE,[{z:46,pts:sectionPts(sx*20,15,11,15,4)},{z:56,pts:sectionPts(sx*21,17,13,20,4.5)},
      {z:66,pts:sectionPts(sx*21,17.5,12.5,21,4.5)},{z:76,pts:sectionPts(sx*19,15.5,10,16,4)}]),I4(THREE),uv);
    // funnel in a sloped casing faired to the side tower
    c.add(loftGeo(THREE,[{z:70,pts:sectionPts(sx*15,24,11,13,4)},{z:77,pts:sectionPts(sx*15,26,12,17,4.5)},
      {z:83,pts:sectionPts(sx*14,23,9,12,3.5)}]),I4(THREE),faded);
    addGeo(c,THREE,new THREE.CylinderGeometry(4.2,5.2,13,16),sx*15,33,77,steel);
    addGeo(c,THREE,new THREE.TorusGeometry(4.4,0.8,8,20),sx*15,39.4,77,dark,Math.PI/2,0,0);
    // cheek sensor dome on a curved pedestal + side window band
    addGeo(c,THREE,new THREE.CylinderGeometry(2.2,3.2,3.4,12),sx*15.5,28.5,54,steel);
    addGeo(c,THREE,new THREE.SphereGeometry(2.7,16,12),sx*15.5,31.2,54,faded);
    addGeo(g,THREE,new THREE.BoxGeometry(0.4,2,10),sx*16.05,29.4,61,uvGlow,0,0,sx*0.08);
    g.box(6,1.5,0.5,sx*20,21.5,50.6,uvGlow);
  }
  // bridge window band wrapped on the raked front (two angled panes + centre)
  addGeo(g,THREE,new THREE.BoxGeometry(11,2.5,0.5),0,30.1,47.9,uvGlow,-0.42,0,0);
  for(const sx of[-1,1]) addGeo(g,THREE,new THREE.BoxGeometry(9.5,2.5,0.5),sx*9.8,29.7,49.6,uvGlow,-0.42,sx*0.5,0);
  // centre ridge along spine fairing + bridge roof so tops are not flat slabs
  c.add(loftGeo(THREE,[{z:12,pts:sectionPts(0,23.5,15,6,2.8)},{z:34,pts:sectionPts(0,24.8,19,7.5,3.4)},
    {z:52,pts:sectionPts(0,24.2,17,7,3.2)},{z:66,pts:sectionPts(0,23,13,6,2.8)}]),I4(THREE),uv);
  c.add(loftGeo(THREE,[{z:54,pts:sectionPts(0,35.2,11,4,1.9)},{z:63,pts:sectionPts(0,36,13,4.6,2.1)},
    {z:71,pts:sectionPts(0,34.8,10,3.8,1.8)}]),I4(THREE),uv);
  for(let i=0;i<7;i++) g.box(2,1.5,0.4,-13.5+i*4.5,20.6,24.5,uvGlow); // spine portholes
  // mast grown from the roof cap: tapered post, yard, radar bar, whips
  addGeo(c,THREE,new THREE.CylinderGeometry(1.6,3,5,12),0,37,64,uv);
  addGeo(c,THREE,new THREE.CylinderGeometry(0.45,0.95,11,10),0,43.5,64,steel);
  c.box(14,0.9,2.4,0,47.6,64,steel);
  addGeo(c,THREE,new THREE.CylinderGeometry(0.3,0.5,6,8),0,45.5,64,steel,0,0,Math.PI/2);
  for(const sx of[-1,1]){
    addGeo(c,THREE,new THREE.CylinderGeometry(0.14,0.3,14,6),sx*7.5,40,70,steel,0,0,sx*0.13);
    addGeo(c,THREE,new THREE.SphereGeometry(1.1,10,8),sx*6.6,46.8,70,steel);
  }
  // stern main engine: big nozzle + side pods, glow inside
  addGeo(c,THREE,new THREE.CylinderGeometry(13,16.5,18,24,1,true),0,-14,89,uv,Math.PI/2,0,0);
  addGeo(c,THREE,new THREE.TorusGeometry(15,2,10,28),0,-14,97.6,steel);
  addGeo(g,THREE,new THREE.CircleGeometry(12,24),0,-14,96.8,uvGlow);
  for(const sx of[-1,1]){
    addGeo(c,THREE,new THREE.CylinderGeometry(5.2,6.4,14,18,1,true),sx*26,-16,87,uv,Math.PI/2,0,0);
    addGeo(g,THREE,new THREE.CircleGeometry(4.6,18),sx*26,-16,93.6,uvGlow);
    // stern fins
    addGeo(c,THREE,prismGeo(THREE,[[sx*18,62],[sx*46,84],[sx*41,89],[sx*16,80]],-3,0.5),0,0,0,uv);
  }
  fittings(c,THREE,uv,{hatches:[[-18,21.5,44],[18,21.5,44],[0,24.5,30]],
    vents:[[-27,9,74],[27,9,74]],boxes:[[-32,10.5,18],[32,10.5,18],[-32,10.5,66],[32,10.5,66]]});

  // deck detail on the fairing: transverse ribs, longitudinal pipes,
  // cylindrical tanks/vents -- relief that follows the curved surface
  for(let i=0;i<11;i++){const z=-8+i*8.4;
    c.box(72-i*1.1,1.7,2.2,0,17.6-Math.abs(i-5)*0.32,z,steel);
    for(const sx of[-1,1]) c.box(3,15,3.2,sx*42.5,-8,z,uv);}
  for(const sx of[-1,1]){
    addGeo(c,THREE,new THREE.CylinderGeometry(1.15,1.15,66,10),sx*31,19.4,26,steel,Math.PI/2,0,0);
    addGeo(c,THREE,new THREE.CylinderGeometry(0.85,0.85,46,8),sx*24,22.6,40,faded,Math.PI/2,0,0);
    for(let i=0;i<5;i++){ // deck tanks on saddles, not boxes
      addGeo(c,THREE,new THREE.CylinderGeometry(2.5,2.5,8.5,14),sx*27,20.2,6+i*13,i%2?faded:uv,Math.PI/2,0,0);
      c.box(4.6,1.6,3,sx*27,18.2,6+i*13,steel);}
    for(let i=0;i<4;i++) // vent stacks with flared caps
      { addGeo(c,THREE,new THREE.CylinderGeometry(1.3,1.9,5,12),sx*35,19.5,0+i*16,steel);
        addGeo(c,THREE,new THREE.CylinderGeometry(2.2,1.4,1.6,12),sx*35,22.6,0+i*16,dark); }
    addGeo(c,THREE,prismGeo(THREE,[[sx*13,-26],[sx*40,-18],[sx*44,4],[sx*18,2]],5,12),0,0,0,uv);
  }
  for(let i=0;i<12;i++) g.box(0.9,0.9,0.9,-33+i*6,18.6,-2,uvGlow); // deck edge lights
  // stern crane (tapered post + jib) + cylindrical cargo pods aft
  addGeo(c,THREE,new THREE.CylinderGeometry(0.9,1.7,17,10),-26,20,72,steel);
  addGeo(c,THREE,new THREE.CylinderGeometry(0.55,0.85,27,8),-26,28.2,60,steel,Math.PI/2-0.1,0,0);
  for(const [px,py] of[[24,17.5],[24,22.5]])
    addGeo(c,THREE,new THREE.CylinderGeometry(2.9,2.9,13,14),px,py,72,faded,0,0,Math.PI/2);
  // ---- armament (v5): main twin x4 / AA x6 / MG x8, barrels -Z ----
  // fore main pair elevated on tier-1 deck flanking the hangar housings
  // (barrels pass above hangar roofs, clear of corridors x=+-11+-3.5)
  for(const sx of[-1,1]) mainTurret(c,THREE,{uv,steel,dark,faded},sx*26,17.5,7,1.45);
  // aft main pair on broadside sponsons
  for(const sx of[-1,1]) mainTurret(c,THREE,{uv,steel,dark,faded},sx*43,-4.2,54,1.4);
  // AA: fore sponson quad pair, hangar-roof outer pair, aft deck pair
  for(const sx of[-1,1]){
    aaTurret(c,THREE,{uv,steel,dark,faded},sx*43,-4.2,13,1.6,true);
    aaTurret(c,THREE,{uv,steel,dark,faded},sx*22,20.8,-14,1.3,false);
    aaTurret(c,THREE,{uv,steel,dark,faded},sx*33,17.8,62,1.45,true);
  }
  // MG: outer bulwarks along prongs (outside corridors), superstructure
  // shoulders, stern deck corners
  for(const sx of[-1,1]){
    mgMount(c,THREE,{uv,steel,dark,faded},sx*27,4.5,-44,1.5);
    mgMount(c,THREE,{uv,steel,dark,faded},sx*24,4.5,-64,1.5);
    mgMount(c,THREE,{uv,steel,dark,faded},sx*27,18.5,47,1.5);
    mgMount(c,THREE,{uv,steel,dark,faded},sx*35,13,76,1.5);
  }
  const root=new THREE.Group(); root.name='sortie-carrier-code';
  root.add(c.mesh(mat,'carrier-hull')); root.add(glowMesh(THREE,g,'carrier-glow',0xffb45e));
  root.userData={dims:{L:170,W:96,deckY:0},collider:{type:'box',size:[96,92,170]}};
  return root;
}

// ---------------- transport: ROOK-04, span 55, floor y=0, nose -Z ----------------
function makeSortieTransport(THREE){
  const tex=shipAtlas(THREE,'#5d604c','#434636',47,'ROOK-04','ASSAULT TRANSPORT');
  const mat=propMaterial(THREE,tex,0.76,0.3); mat.side=THREE.DoubleSide;
  const uv=uvShip(55,-3,26), uvE=uvEndShip(55,-3,26);
  const dark=uvRect(REG.dark),steel=uvRect(REG.steel),faded=uvRect(REG.faded),clean=uvRect(REG.clean);
  const c=new Collector(THREE), g=new Collector(THREE);
  // fuselage loft: blunt nose -Z, tall cargo body, upswept tail
  const fus=[ // v6: width 26 / height 21, floor line and rear mouth kept
    {z:-27,pts:sectionPts(0,8.5,13,11,4)},{z:-23,pts:sectionPts(0,9.5,21,16,6)},
    {z:-15,pts:sectionPts(0,10.5,25,19,7)},{z:-4,pts:sectionPts(0,11,26,20.5,7.5)},
    {z:8,pts:sectionPts(0,11.4,26,21,7.5)},{z:15,pts:sectionPts(0,11.8,24,19.5,7)},
    {z:20.5,pts:sectionPts(0,11.5,15,14,5)}];
  for(const sx of[-1,1]){ // cheek / sponson bulges along flank
    const sp=[{z:-18,pts:sectionPts(sx*11.5,6.5,7,9.5,3)},{z:-4,pts:sectionPts(sx*12.8,6.2,8.5,12,3.4)},
              {z:10,pts:sectionPts(sx*12.8,6.4,8.5,12,3.4)},{z:17,pts:sectionPts(sx*11.2,6.8,6,9.5,3)}];
    c.add(loftGeo(THREE,sp),I4(THREE),faded);
  }
  c.add(loftGeo(THREE,fus,true),I4(THREE),uv); // rear cap open: cargo mouth
  // cockpit glass band + nose sensor + chin gun
  addGeo(c,THREE,prismGeo(THREE,[[-5.6,-23.6],[5.6,-23.6],[6.8,-18],[-6.8,-18]],14.6,16.1),0,0,0,dark);
  for(const sx of[-1,1]) g.box(3.8,1.3,0.5,sx*2.6,15.3,-23.2,uvGlow);
  addGeo(c,THREE,new THREE.SphereGeometry(2.1,14,10),0,6,-26.2,steel);
  addGeo(c,THREE,new THREE.CylinderGeometry(0.34,0.42,6.5,8),3.4,6.2,-26.5,steel,Math.PI/2-0.1,0,0);
  // dorsal spine, hatches, vents
  c.add(loftGeo(THREE,[{z:-19,pts:sectionPts(0,19.5,8,6,2.8)},{z:-10,pts:sectionPts(0,21.5,12.5,8.5,3.6)},
    {z:2,pts:sectionPts(0,22.2,13,9.5,4)},{z:13,pts:sectionPts(0,21.8,12,8.5,3.6)},
    {z:20,pts:sectionPts(0,20.5,9,6.5,3)}]),I4(THREE),uv); // dorsal fairing, no boxes
  for(let i=0;i<7;i++)c.box(13.4,1.2,1.8,0,24.6,-12+i*4.6,steel); // spine ribs
  fittings(c,THREE,uv,{hatches:[[0,22,-8],[0,22,6]],vents:[[-5,21.4,14],[5,21.4,14]]});
  // swept wing (span 55) + 4 engine pods, nozzles aft
  for(const sx of[-1,1]){
    addGeo(c,THREE,prismGeo(THREE,[[sx*6,-4],[sx*27.5,9],[sx*24,17],[sx*6,11]],14.5,18.8),0,0,0,uv);
    addGeo(c,THREE,prismGeo(THREE,[[sx*6,-1],[sx*21,7],[sx*19,13.5],[sx*6,9.5]],18.8,20.8),0,0,0,faded);
  }
  // pods on body-fixed TRANSPORT_NOZZLES (+-12,6.8,18.1)/(+-20.5,6.8,15.6) in fit
  // space; create space y = 6.8+floor(0.84)=7.64, glow disc exactly at nozzle z
  for(const sx of[-1,1]) for(const [px,nz] of[[12,18.1],[20.5,15.6]]){
    const x=sx*px, py=7.64;
    const pod=[{z:nz-21,pts:sectionPts(x,py,5,5,2.4)},{z:nz-12,pts:sectionPts(x,py,6.4,6.4,3)},
               {z:nz-5,pts:sectionPts(x,py,6,6,2.8)},{z:nz-3.2,pts:sectionPts(x,py,4.6,4.6,2.2)}];
    c.add(loftGeo(THREE,pod),I4(THREE),uv);
    addGeo(c,THREE,new THREE.CylinderGeometry(2.1,2.8,3.2,16,1,true),x,py,nz-1.6,steel,Math.PI/2,0,0);
    addGeo(g,THREE,new THREE.CircleGeometry(2,16),x,py,nz,uvGlow);
    c.box(2,7,8.5,x,12.6,nz-9,uv); // pylon wing->pod
    g.box(1,1,1,sx*26.1,15.8,11,uvGlow); // wingtip light
  }
  // twin vertical tails + connecting spar + tailplanes
  for(const sx of[-1,1]){
    c.add(loftGeo(THREE,[{z:6,pts:sectionPts(sx*9.5,18.5,5.5,7,2.4)},{z:11,pts:sectionPts(sx*9.5,21.5,4.8,13,2.2)},
      {z:17,pts:sectionPts(sx*9.5,22.5,4.4,15,2)},{z:22.5,pts:sectionPts(sx*9.5,21,4.8,11,2.2)}]),I4(THREE),uv); // swept fin, raked leading edge
    addGeo(c,THREE,new THREE.CylinderGeometry(1.5,1.5,15,10),sx*9.5,29.6,16,steel,Math.PI/2,0,0); // rounded fin cap
    addGeo(c,THREE,prismGeo(THREE,[[sx*9,15],[sx*21,20.5],[sx*19,23],[sx*9,21.5]],16,18.4),0,0,0,uv);
  }
  c.box(22,1.2,2,0,24.6,18,steel);
  // side doors, windows, steps, cargo rails
  for(const sx of[-1,1]){
    c.box(0.7,9,5.5,sx*12.2,8,-6,uv);
    c.box(0.9,7,11,sx*12.4,9,8,uv);
    for(let i=0;i<4;i++) g.box(0.4,1.2,1.8,sx*12.6,14,-14.8+i*6.5,uvGlow);
    fittings(c,THREE,uv,{pipes:[[sx*13.4,4.6,4,26]]});
    // landing struts + skids (floor y=0)
    for(const zz of[-14,12]){
      addGeo(c,THREE,new THREE.CylinderGeometry(0.65,0.65,7,8),sx*8.5,2.6,zz,steel,0,0,sx*0.5);
      c.box(2.2,0.9,9,sx*10.4,0.45,zz,dark);
    }
  }
  // rear cargo mouth OPEN: frame posts/top beam + ramp plate lowered aft,
  // clear of the cargo cut box (x+-4.5, z-8..18); nothing plugs the exit
  for(const sx of[-1,1]) c.box(2,14.5,2,sx*6.2,11.5,20.5,steel);
  c.box(14.4,2,2,0,18.8,20.5,steel);
  c.box(14.4,1.6,2,0,2.9,20.5,steel);
  addGeo(c,THREE,new THREE.BoxGeometry(11,0.8,11),0,2.1,25.4,faded,0.34,0,0);
  for(const sx of[-1,1]) c.box(1,1.3,10.4,sx*5.2,2.5,25.4,steel);
  for(let i=0;i<4;i++) g.box(0.9,0.9,0.4,-4.5+i*3,17.6,21.6,uvGlow);

  // hull ribs, roof equipment, side armour skirts
  for(let i=0;i<8;i++){const z=-19+i*5.2;
    c.box(23,1.4,1.6,0,20.8,z,steel);
    for(const sx of[-1,1]) c.box(1.2,12.5,1.8,sx*13,9.4,z,uv);}
  for(const sx of[-1,1]){ // roof tanks in saddles instead of boxes
    addGeo(c,THREE,new THREE.CylinderGeometry(2.2,2.2,9,14),sx*5.5,22.6,16,faded,Math.PI/2,0,0);
    addGeo(c,THREE,new THREE.CylinderGeometry(1.8,1.8,9,12),sx*7,21.6,-2,steel,Math.PI/2,0,0); }
  // ---- self-defense armament (v5): dorsal AA + side/nose MG, barrels -Z,
  // clear of cargo exit (x+-4.5, z-8..18) and nozzle positions ----
  aaTurret(c,THREE,{uv,steel,dark,faded},0,26.2,-4,1.25,true);
  for(const sx of[-1,1]){
    mgMount(c,THREE,{uv,steel,dark,faded},sx*13.4,10.5,-12,1.25);
    mgMount(c,THREE,{uv,steel,dark,faded},sx*9.5,15.5,-19,1.1);
    aaTurret(c,THREE,{uv,steel,dark,faded},sx*9.5,27.6,15,1.05,false);
  }
  const root=new THREE.Group(); root.name='sortie-transport-code';
  root.add(c.mesh(mat,'transport-hull')); root.add(glowMesh(THREE,g,'transport-glow',0xffc37a));
  root.userData={dims:{L:57,span:55,floorY:0},collider:{type:'box',size:[55,32,57]}};
  return root;
}

// ---------------- orbital: length 60, centred y=0, bow -Z ----------------
function makeSortieOrbital(THREE){
  const tex=shipAtlas(THREE,'#5f6973','#3d444b',59,'NEREID','ORBITAL RELAY');
  const mat=propMaterial(THREE,tex,0.7,0.42); mat.side=THREE.DoubleSide;
  const uv=uvShip(60,-16,16);
  const dark=uvRect(REG.dark),steel=uvRect(REG.steel),faded=uvRect(REG.faded),clean=uvRect(REG.clean);
  const c=new Collector(THREE), g=new Collector(THREE);
  // central spine: segmented modules along Z
  const spine=[ // v6: width 25 / height 20
    {z:-30,pts:sectionPts(0,0,12,12,4.5)},{z:-24,pts:sectionPts(0,0,20,17.5,6.5)},
    {z:-12,pts:sectionPts(0,0,24,19.5,7)},{z:2,pts:sectionPts(0,0,25,20,7.5)},
    {z:16,pts:sectionPts(0,0,24,19.5,7)},{z:26,pts:sectionPts(0,0,20,17.5,6.5)},
    {z:30,pts:sectionPts(0,0,14.5,13,5)}];
  c.add(loftGeo(THREE,spine),I4(THREE),uv);
  // module rings + keel rail
  for(const z of[-18,-5,9,21]) // module collar rings following the spine curve
    c.add(loftGeo(THREE,[{z:z-1.3,pts:sectionPts(0,0,25.7,20.7,8)},{z:z+1.3,pts:sectionPts(0,0,25.7,20.7,8)}]),I4(THREE),uv);
  c.add(loftGeo(THREE,[{z:-24,pts:sectionPts(0,-9.5,6,5,2.4)},{z:0,pts:sectionPts(0,-10.6,7.5,6,2.8)},
    {z:24,pts:sectionPts(0,-9.5,6,5,2.4)}]),I4(THREE),dark); // keel fairing
  c.add(loftGeo(THREE,[{z:-17,pts:sectionPts(0,9.3,8,4.5,2.2)},{z:0,pts:sectionPts(0,10.2,10,5.5,2.6)},
    {z:17,pts:sectionPts(0,9.3,8,4.5,2.2)}]),I4(THREE),faded); // dorsal saddle
  // bow sensor dome + lights
  addGeo(c,THREE,new THREE.SphereGeometry(4.2,18,12),0,1,-29.5,steel);
  g.box(2.2,1,0.6,0,0.8,-32.4,uvGlow);
  // two dish antennas on masts (GLB has two dishes)
  const dish=(x,y,z,r,tilt)=>{
    addGeo(c,THREE,new THREE.CylinderGeometry(0.5,0.8,y-4.5,8),x,(y+4.5)/2,z,steel);
    addGeo(c,THREE,new THREE.CylinderGeometry(1.7,2.6,3.6,12),x,6,z,uv); // tapered dish pedestal
    const pts=[]; for(let i=0;i<=8;i++){const t=i/8;pts.push(new THREE.Vector2(t*r,t*t*r*0.32));}
    addGeo(c,THREE,new THREE.LatheGeometry(pts,24),x,y,z,faded,tilt,0,0);
    addGeo(c,THREE,new THREE.TorusGeometry(r,0.34,8,28),x,y+Math.cos(tilt)*r*0.32,z+Math.sin(tilt)*r*0.32,steel,tilt-Math.PI/2,0,0);
    addGeo(c,THREE,new THREE.CylinderGeometry(1.1,1.7,2.4,12),x,y-Math.cos(tilt)*1.1,z-Math.sin(tilt)*1.1,uv,tilt,0,0);
    addGeo(c,THREE,new THREE.CylinderGeometry(0.14,0.14,r*0.95,6),x,y+Math.cos(tilt)*r*0.4,z+Math.sin(tilt)*r*0.4,steel,tilt,0,0);
  };
  dish(0,13.5,-13,5.6,-1.15); dish(0,14.4,13,6.8,-0.95);
  // side pods CONNECTED by truss arms (GLB pods float detached)
  for(const sx of[-1,1]){
    for(const zz of[-8,10]){
      addGeo(c,THREE,new THREE.CylinderGeometry(1.9,1.9,19,10),sx*16,2,zz,steel,0,0,Math.PI/2);
      addGeo(c,THREE,new THREE.CylinderGeometry(0.95,0.95,19.5,8),sx*16,-1.6,zz+2.5,steel,0.16,0,Math.PI/2);
    }
    const pod=[{z:-14,pts:sectionPts(sx*26,0,14,16,5.5)},{z:-4,pts:sectionPts(sx*26,0,17,19,6.5)},
               {z:9,pts:sectionPts(sx*26,0,17,19,6.5)},{z:17,pts:sectionPts(sx*26,0,13.5,15,5.5)}];
    for(const rz of[-8,2,12]) c.add(loftGeo(THREE,[{z:rz-0.9,pts:sectionPts(sx*26,0,17.4,19.4,7)},{z:rz+0.9,pts:sectionPts(sx*26,0,17.4,19.4,7)}]),I4(THREE),uv); // pod collar rings
    c.add(loftGeo(THREE,pod),I4(THREE),uv);
    // radiator / solar panels on pods, angled, framed
    for(const zz of[-7,7]){
      addGeo(c,THREE,prismGeo(THREE,[[sx*20,zz-6.5],[sx*32,zz-6.5],[sx*32,zz+6.5],[sx*20,zz+6.5]],8.6,10.6),0,0,0,dark);
      c.box(12.4,1.2,1.2,sx*26,10.4,zz,steel);
      for(const px of[21.5,26,30.5]) c.box(1.1,1,12.8,sx*px,10.45,zz,steel);
    }
    // pod tanks + engine bell + lights
    addGeo(c,THREE,new THREE.SphereGeometry(4.6,18,12),sx*26,-8.8,2,faded);
    addGeo(c,THREE,new THREE.CylinderGeometry(2.7,3.8,5.5,16,1,true),sx*26,0,18.8,steel,Math.PI/2,0,0);
    addGeo(g,THREE,new THREE.CircleGeometry(2.6,16),sx*26,0,21.3,uvGlow);
    for(let i=0;i<3;i++) g.box(0.6,1.5,2.2,sx*33.9,2.8,-8+i*8,uvGlow);
    fittings(c,THREE,uv,{vents:[[sx*26,7.2,-11]],boxes:[[sx*26,7.4,13]]});
  }
  // stern main bells x2 + glow
  for(const sx of[-1,1]){
    addGeo(c,THREE,new THREE.CylinderGeometry(3.4,4.8,7,18,1,true),sx*4.8,0,32.5,steel,Math.PI/2,0,0);
    addGeo(g,THREE,new THREE.CircleGeometry(3.3,18),sx*4.8,0,35.8,uvGlow);
  }
  fittings(c,THREE,uv,{hatches:[[-4.5,7.6,-2],[4.5,7.6,18]],vents:[[0,7.7,-20]],
    pipes:[[-8.8,4,2,36],[8.8,4,2,36]]});

  // spine greebles: tanks, boxes, antenna farm
  for(let i=0;i<6;i++){const z=-22+i*8.5; // saddle tanks + whip antennas
    addGeo(c,THREE,new THREE.CylinderGeometry(2,2,6.5,14),(i%2?4.4:-4.4),9.2,z,i%2?faded:uv,Math.PI/2,0,0);
    addGeo(c,THREE,new THREE.CylinderGeometry(0.14,0.22,8,6),(i%2?-6.5:6.5),11.5,z+2,steel,0,0,(i%2?0.15:-0.15));}
  for(const sx of[-1,1]) addGeo(c,THREE,new THREE.CylinderGeometry(3.1,3.1,15,14),sx*7.6,-4.4,20,faded,Math.PI/2,0,0);
  // ---- self-defense armament (v5): pod AA pair + spine MG, barrels -Z ----
  for(const sx of[-1,1]){
    aaTurret(c,THREE,{uv,steel,dark,faded},sx*26,8.6,13.5,1.35,true);
    mgMount(c,THREE,{uv,steel,dark,faded},sx*13.2,2,-18,1.35);
    mgMount(c,THREE,{uv,steel,dark,faded},sx*13.2,2,18,1.35);
  }
  aaTurret(c,THREE,{uv,steel,dark,faded},0,8.8,-24,1.2,false);
  const root=new THREE.Group(); root.name='sortie-orbital-code';
  root.add(c.mesh(mat,'orbital-hull')); root.add(glowMesh(THREE,g,'orbital-glow',0x9fd8ff));
  root.userData={dims:{L:60,W:68,H:32},collider:{type:'box',size:[68,32,60]}};
  return root;
}

const api=Object.freeze({makeSortieCarrier,makeSortieTransport,makeSortieOrbital});
if(typeof module!=='undefined')module.exports=api;else root.ShipProps=api;
})(globalThis);
