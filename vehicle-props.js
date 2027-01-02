(function(root){
// Code-made ground vehicles for robot-tps-3d (unit F trial 2026-12-28):
// tank (ground_tank.glb replacement, burnt-out wreck in stage 02) and
// rescue truck (ground_rescue.glb replacement). Dimensions/orientation match
// hero-models.js createGround(): nose = -Z, origin at centre x/z, bottom y=0,
// tank length 10m, rescue length 15m. GLBs are single-mesh, no animation;
// the tank turret is separated on a pivot anyway for future aiming.
'use strict';

const {Collector,makeAtlas,REG,propMaterial,uvRect,uvSwatchV,uvBoxFaces,clamp01}=
  root.CodeProps||(typeof require==='function'&&require('./code-props.js'));
// ----- local helpers on top of code-props.js Collector/atlas -----
function mat4(THREE,x,y,z,rx,ry,rz){
  const m=new THREE.Matrix4(),e=new THREE.Euler(rx||0,ry||0,rz||0);
  m.makeRotationFromEuler(e); m.setPosition(x,y,z); return m;
}
function B(c,THREE,w,h,d,x,y,z,uv,rx,ry,rz){
  return c.add(new THREE.BoxGeometry(w,h,d),mat4(THREE,x,y,z,rx,ry,rz),uv);
}
// cylinder along Y by default; axis 'x' or 'z' rotates it
function CY(c,THREE,rt,rb,h,seg,x,y,z,uv,axis,tilt){
  const rx=axis==='z'?Math.PI/2+(tilt||0):(tilt||0);
  const rz=axis==='x'?Math.PI/2:0;
  return c.add(new THREE.CylinderGeometry(rt,rb,h,seg),mat4(THREE,x,y,z,rx,0,rz),uv);
}
function SP(c,THREE,r,x,y,z,uv,sx,sy,sz){
  const m=mat4(THREE,x,y,z); m.multiply(new THREE.Matrix4().makeScale(sx||1,sy||1,sz||1));
  return c.add(new THREE.SphereGeometry(r,12,9),m,uv);
}
// tapered box: bottom w0xd0 at y=0, top w1xd1 at y=h, top shifted by dz
function tapered(THREE,w0,w1,h,d0,d1,dz){
  const g=new THREE.BoxGeometry(1,1,1),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const top=p.getY(i)>0;
    p.setX(i,p.getX(i)*(top?w1:w0));
    p.setZ(i,p.getZ(i)*(top?d1:d0)+(top?(dz||0):0));
    p.setY(i,(p.getY(i)+0.5)*h);
  }
  g.computeVertexNormals(); return g;
}
// side projection: u along vehicle length (z), v by height -> rust low, fade high
const projSide=(r,L,H)=>p=>[r.u+clamp01((p.z+L/2)/L)*r.w, r.v+clamp01(p.y/H)*r.h];
const projEnd=(r,W,H)=>p=>[r.u+clamp01((p.x+W/2)/W)*r.w, r.v+clamp01(p.y/H)*r.h];
const glassUV=()=>uvRect({u:0.70,v:0.42,w:0.30,h:0.07}); // dark swatch top, no rust
const tireUV=()=>uvRect({u:0.70,v:0.44,w:0.30,h:0.05});  // dark frame top, little rust

// ================= tank =================
// GLB fitted: 10.0 long (barrel tip z=-5) x 4.96 wide x 4.94 high.
function makeTank(THREE){
  const L=10,W=4.96,H=4.94;
  const tex=makeAtlas(THREE,{base:'#4b4e42',dark:'#2d3028',seed:41,
    stencil:'07',sub:'SHRIKE',seams:5,endSeams:3});
  const mat=propMaterial(THREE,tex,0.82,0.35);
  const side=projSide(REG.side,L,H), end=projEnd(REG.end,W,H);
  const darkV=uvSwatchV(REG.dark,H), steel=uvRect(REG.steel),
        faded=uvRect(REG.faded), clean=uvSwatchV(REG.clean,H), tire=tireUV();
  const c=new Collector(THREE);

  // ---- tracks: band + tread pads + road wheels, both sides ----
  for(const sx of[-1,1]){
    const tx=sx*1.92, tw=0.92; // track centre / width; outer edge 2.38 < W/2
    // band: bottom/top runs and sloped ends (dark steel, rust by height)
    B(c,THREE,tw,0.34,6.9,tx,0.30,0.35,tire);
    B(c,THREE,tw,0.30,6.1,tx,1.42,0.35,tire);
    B(c,THREE,tw,0.32,1.5,tx,0.92,-3.05,tire,-0.72);
    B(c,THREE,tw,0.32,1.5,tx,0.92,3.75,tire,0.72);
    CY(c,THREE,0.62,0.62,tw,14,tx,0.86,-3.28,tire,'x'); // idler
    CY(c,THREE,0.62,0.62,tw,14,tx,0.86,3.98,tire,'x');  // sprocket
    // tread pads around the loop (merged; chevron read via centre rib)
    const pads=[];
    for(let i=0;i<20;i++)pads.push([-2.95+i*0.35,0.10,0]);            // bottom
    for(let i=0;i<18;i++)pads.push([-2.6+i*0.35,1.62,0]);             // top
    for(let i=0;i<4;i++)pads.push([-3.28+i*0.20,0.38+i*0.36,-0.72]); // front slope
    for(let i=0;i<4;i++)pads.push([4.28-i*0.20,0.38+i*0.36,0.72]);   // rear slope
    for(const [pz,py,rx] of pads){
      B(c,THREE,tw+0.06,0.13,0.30,tx,py,pz,tire,rx);
      B(c,THREE,0.30,0.16,0.10,tx,py,pz,tire,rx); // guide tooth rib
    }
    // 6 road wheels with hub + bolts, return rollers
    for(let i=0;i<6;i++){
      const wz=-2.55+i*1.18;
      CY(c,THREE,0.56,0.56,0.34,18,sx*2.30,0.68,wz,tire,'x');
      CY(c,THREE,0.38,0.38,0.40,14,sx*2.32,0.68,wz,clean,'x');
      CY(c,THREE,0.17,0.17,0.48,10,sx*2.34,0.68,wz,steel,'x');
      for(let k=0;k<6;k++){const a=k/6*Math.PI*2;
        CY(c,THREE,0.035,0.035,0.5,6,sx*2.34,0.68+Math.sin(a)*0.25,wz+Math.cos(a)*0.25,steel,'x');}
    }
    for(let i=0;i<3;i++)CY(c,THREE,0.20,0.20,0.3,10,sx*2.28,1.38,-1.6+i*1.9,darkV,'x');
    // mud caked behind wheels / along track bottom
    for(let i=0;i<9;i++)
      SP(c,THREE,0.28,sx*(1.95+((i*37)%10)/50),0.15,-3+i*0.85,darkV,0.85,0.42,1.3);
  }

  // ---- hull ----
  B(c,THREE,3.5,1.15,7.3,0,1.45,0.35,uvBoxFaces([side,side,faded,darkV,end,end]));
  // sloped glacis (front, -Z) + lower nose plate
  B(c,THREE,3.5,0.24,2.2,0,1.95,-3.05,side,0.62);
  B(c,THREE,3.5,0.22,1.1,0,0.95,-3.55,end,-0.5);
  // side skirts over tracks, angled, with panel seams from side projection
  for(const sx of[-1,1]){
    B(c,THREE,0.10,0.85,7.0,sx*2.42,1.95,0.35,side,0,0,sx*0.10);
    B(c,THREE,1.05,0.10,7.3,sx*1.95,2.42,0.35,faded); // fender top, sun-faded
    // stowage boxes on fender + spare track links
    B(c,THREE,0.8,0.42,1.7,sx*1.95,2.68,2.5,side);
    B(c,THREE,0.8,0.36,1.2,sx*1.95,2.65,-1.9,side);
    for(let i=0;i<4;i++)B(c,THREE,0.14,0.5,0.34,sx*2.40,1.95,-0.6+i*0.42,tire);
    // tow cable along skirt: sagging segments
    for(let i=0;i<6;i++){
      const z0=-2.6+i*0.95, sag=Math.sin(i/5*Math.PI)*0.16;
      CY(c,THREE,0.035,0.035,0.98,6,sx*2.44,2.28-sag,z0+0.47,steel,'z',0);
    }
  }
  // engine deck: grilles, exhausts, rear plate + fuel drums
  B(c,THREE,3.3,0.16,2.4,0,2.55,2.9,faded);
  for(const sx of[-1,1]){
    B(c,THREE,1.25,0.10,1.9,sx*0.85,2.66,2.9,tire);
    for(let i=0;i<7;i++)B(c,THREE,1.25,0.06,0.10,sx*0.85,2.72,2.15+i*0.26,steel);
    CY(c,THREE,0.13,0.13,1.7,10,sx*1.55,2.5,3.1,darkV,'z'); // exhaust pipe
    CY(c,THREE,0.42,0.42,1.35,14,sx*0.85,2.15,4.35,side,'x'); // rear drum
    CY(c,THREE,0.44,0.44,0.08,14,sx*0.85,2.15,4.35,darkV,'x');
  }
  B(c,THREE,3.5,1.3,0.18,0,1.7,4.05,end); // rear plate
  // headlights with brush guards, tow hooks, driver hatch
  for(const sx of[-1,1]){
    CY(c,THREE,0.17,0.20,0.24,10,sx*1.35,2.35,-3.35,darkV,'z');
    CY(c,THREE,0.13,0.13,0.05,10,sx*1.35,2.35,-3.49,glassUV(),'z');
    for(let i=0;i<3;i++)B(c,THREE,0.05,0.5,0.05,sx*1.35+(i-1)*0.16,2.4,-3.55,steel);
    B(c,THREE,0.16,0.3,0.4,sx*1.2,0.95,-3.8,steel,0.4);
  }
  CY(c,THREE,0.42,0.42,0.10,14,-0.8,2.62,-1.7,clean);
  B(c,THREE,0.7,0.12,0.3,0.75,2.6,-1.75,darkV); // periscope block

  const root=new THREE.Group(); root.name='tank';
  root.add(c.mesh(mat,'tank-hull'));

  // ---- turret on pivot (yaw), barrel in turret space, nose -Z ----
  const t=new Collector(THREE);
  const tSide=p=>side({x:p.x,y:p.y+2.3,z:p.z+0.05});
  const tEnd=p=>end({x:p.x,y:p.y+2.3,z:p.z+0.05});
  // tapered turret shell: wide base, narrower roof, front raked back
  t.add(tapered(THREE,3.45,2.15,1.95,4.5,3.15,0.62),mat4(THREE,0,0,0),
    uvBoxFaces([tSide,tSide,faded,darkV,tEnd,tEnd]));
  // cheek armour + mantlet
  for(const sx of[-1,1])B(t,THREE,0.5,1.15,1.5,sx*1.35,0.85,-1.85,tSide,0,sx*0.25);
  CY(t,THREE,0.40,0.50,0.85,14,0,1.05,-2.15,darkV,'z');
  B(t,THREE,1.5,1.25,0.35,0,1.05,-1.95,tEnd);
  // barrel: stepped thermal sleeve to tip z=-5.55 local (= -5.0 world)
  CY(t,THREE,0.14,0.19,1.6,14,0,1.05,-3.15,clean,'z');
  CY(t,THREE,0.115,0.14,0.9,14,0,1.05,-4.35,clean,'z');
  CY(t,THREE,0.10,0.115,0.26,14,0,1.05,-4.92,darkV,'z');
  for(const bz of[-3.85,-4.65])CY(t,THREE,0.165,0.165,0.20,14,0,1.05,bz,darkV,'z');
  // muzzle brake: fat sleeve + slots (dark boxes) + sooty tip
  CY(t,THREE,0.19,0.19,0.5,14,0,1.05,-4.78,darkV,'z');
  for(let i=0;i<4;i++){const a=i*Math.PI/2+0.4;
    B(t,THREE,0.09,0.09,0.36,Math.cos(a)*0.18,1.05+Math.sin(a)*0.18,-4.78,tire);}
  CY(t,THREE,0.11,0.11,0.06,14,0,1.05,-5.04,tire,'z');
  // coaxial MG + roof gear: hatches, periscopes, AA MG, antenna, basket
  CY(t,THREE,0.05,0.05,1.1,8,0.62,1.12,-2.5,steel,'z');
  CY(t,THREE,0.46,0.46,0.12,16,-0.62,2.0,0.25,clean);
  CY(t,THREE,0.40,0.40,0.12,16,0.66,2.0,-0.35,clean);
  for(let i=0;i<3;i++)B(t,THREE,0.24,0.14,0.18,-0.7+i*0.7,2.02,-1.25,glassUV());
  B(t,THREE,0.3,0.34,0.5,0.66,2.2,0.55,darkV);           // AA MG receiver
  CY(t,THREE,0.035,0.035,1.15,6,0.66,2.42,-0.15,steel,'z',0.35);
  CY(t,THREE,0.02,0.03,0.9,6,-1.05,2.2,1.55,steel);     // antenna
  for(const sx of[-1,1]){ // rear stowage basket frame + crate
    B(t,THREE,0.07,0.8,0.07,sx*1.25,0.75,2.45,steel);
    B(t,THREE,0.07,0.07,0.85,sx*1.25,1.15,2.05,steel);
  }
  B(t,THREE,2.5,0.07,0.07,0,1.15,2.45,steel);
  B(t,THREE,2.3,0.62,0.75,0,0.72,2.1,tSide);
  for(const sx of[-1,1]){ // turret side stowage bins + spare links
    B(t,THREE,0.35,0.7,1.9,sx*1.62,0.75,0.9,tSide);
    for(let i=0;i<3;i++)B(t,THREE,0.12,0.45,0.32,sx*1.72,1.35,-0.9+i*0.45,tire);
  }
  // lifting eyes + grab rails
  for(const sx of[-1,1])for(const zz of[-1.5,1.4])
    B(t,THREE,0.09,0.3,0.09,sx*1.55,1.55,zz,steel);
  const turretPivot=new THREE.Group(); turretPivot.name='turretPivot';
  turretPivot.position.set(0,2.3,0.05);
  turretPivot.add(t.mesh(mat,'tank-turret'));
  root.add(turretPivot);
  root.userData={collider:{type:'box',size:[W,3.2,7.6]},
    dims:{L,H,W}};
  return root;
}

// ================= rescue truck =================
// GLB fitted: 15.0 long x 6.69 wide x 6.62 high, 6x6 armoured truck.
function makeRescue(THREE){
  const L=15,W=6.69,H=6.62;
  const tex=makeAtlas(THREE,{base:'#55603c',dark:'#333a28',seed:53,
    stencil:null,seams:6,endSeams:3});
  const mat=propMaterial(THREE,tex,0.78,0.3);
  const side=projSide(REG.side,L,H), end=projEnd(REG.end,W,H);
  const darkV=uvSwatchV(REG.dark,H), steel=uvRect(REG.steel),
        faded=uvRect(REG.faded), clean=uvSwatchV(REG.clean,H), tire=tireUV(),
        glass=glassUV();
  const c=new Collector(THREE);
  const axles=[-4.9,1.5,4.9], wheelR=1.28;

  // ---- wheels: tyre + tread blocks + hub, mudguards ----
  for(const sx of[-1,1])for(const az of axles){
    CY(c,THREE,wheelR,wheelR,0.85,22,sx*2.75,wheelR,az,tire,'x');
    for(let i=0;i<18;i++){const a=i/18*Math.PI*2;
      B(c,THREE,0.88,0.14,0.36,sx*2.75,wheelR+Math.sin(a)*(wheelR-0.02),
        az+Math.cos(a)*(wheelR-0.02),tire,Math.PI/2-a+(i%2?0.15:-0.15));}
    CY(c,THREE,0.60,0.60,0.92,16,sx*2.78,wheelR,az,darkV,'x');
    CY(c,THREE,0.28,0.28,1.0,12,sx*2.80,wheelR,az,clean,'x');
    for(let k=0;k<8;k++){const a=k/8*Math.PI*2;
      CY(c,THREE,0.06,0.06,1.02,6,sx*2.80,wheelR+Math.sin(a)*0.44,az+Math.cos(a)*0.44,steel,'x');}
    // mudguard: angled plates over wheel + mud flap behind
    B(c,THREE,1.05,0.14,2.9,sx*2.75,2.78,az,side);
    B(c,THREE,1.05,0.14,1.3,sx*2.75,2.45,az-1.75,side,-0.55);
    B(c,THREE,1.05,0.14,1.3,sx*2.75,2.45,az+1.75,side,0.55);
    B(c,THREE,0.9,0.8,0.08,sx*2.75,1.15,az+1.5,darkV,0.12);
  }
  // chassis rails + axles + driveshaft
  for(const sx of[-1,1])B(c,THREE,0.35,0.55,12.6,sx*1.15,1.75,0.2,darkV);
  for(const az of axles)CY(c,THREE,0.22,0.22,5.2,10,0,wheelR,az,darkV,'x');
  CY(c,THREE,0.16,0.16,9.5,8,0,1.55,0.2,steel,'z');

  // ---- body: cab (front -Z) + cargo box ----
  // cargo box z -1.6..7.1, cab z -7.1..-1.6
  B(c,THREE,5.9,3.9,8.7,0,4.05,2.75,uvBoxFaces([side,side,faded,darkV,end,end]));
  B(c,THREE,5.9,0.35,8.9,0,6.12,2.75,faded);                 // roof slab
  // cab lower + raked upper with windshield
  B(c,THREE,5.9,2.1,5.5,0,3.05,-4.35,uvBoxFaces([side,side,faded,darkV,end,end]));
  c.add(tapered(THREE,5.9,5.5,1.95,5.5,4.1,0.65),mat4(THREE,0,4.05,-4.35),
    uvBoxFaces([side,side,faded,darkV,end,end]));
  // windshield: two raked panes + centre pillar + wipers
  for(const sx of[-1,1]){
    B(c,THREE,2.55,1.55,0.10,sx*1.38,5.05,-6.62,glass,0.42);
    B(c,THREE,0.07,1.15,0.06,sx*1.1,4.95,-6.78,steel,0.42,0,sx*0.5);
    // side cab windows + door outline + handle + step ladder
    B(c,THREE,0.06,0.85,1.3,sx*2.94,5.25,-5.6,glass);
    B(c,THREE,0.08,2.9,0.10,sx*2.97,3.9,-4.35,darkV);
    B(c,THREE,0.08,2.9,0.10,sx*2.97,3.9,-6.15,darkV);
    B(c,THREE,0.12,0.10,0.55,sx*3.0,4.35,-4.7,steel);
    for(let i=0;i<3;i++)B(c,THREE,0.65,0.09,0.55,sx*2.98,1.15+i*0.62,-5.25,steel);
    B(c,THREE,0.08,1.9,0.08,sx*3.28,1.9,-5.0,steel);
    // mirrors on arms
    CY(c,THREE,0.04,0.04,0.6,6,sx*3.1,5.55,-6.5,steel,'x');
    B(c,THREE,0.10,0.85,0.5,sx*3.28,5.35,-6.5,darkV);
    B(c,THREE,0.05,0.72,0.4,sx*3.32,5.35,-6.5,glass);
  }
  B(c,THREE,0.22,1.6,0.12,0,5.05,-6.62,darkV,0.42);
  // grille, headlights, bumper + winch, tow hooks
  B(c,THREE,3.6,1.25,0.18,0,3.15,-7.18,tire);
  for(let i=0;i<6;i++)B(c,THREE,3.6,0.09,0.08,0,2.7+i*0.2,-7.3,steel);
  for(const sx of[-1,1]){
    CY(c,THREE,0.34,0.38,0.3,12,sx*2.45,3.5,-7.15,darkV,'z');
    CY(c,THREE,0.27,0.27,0.06,12,sx*2.45,3.5,-7.32,glass,'z');
    B(c,THREE,0.18,0.4,0.5,sx*1.9,1.85,-7.15,steel,0.35);
  }
  B(c,THREE,6.1,0.55,0.5,0,2.05,-7.25,darkV);
  CY(c,THREE,0.34,0.34,1.5,12,0,2.45,-7.12,steel,'x');       // winch drum
  for(let i=0;i<5;i++)CY(c,THREE,0.37,0.37,0.09,12,-0.55+i*0.28,2.45,-7.12,darkV,'x');

  // ---- cargo sides: window row, door seams, tool boxes, tanks ----
  for(const sx of[-1,1]){
    for(let i=0;i<4;i++){
      B(c,THREE,0.06,0.85,1.35,sx*2.98,4.95,-0.2+i*2.05,glass);
      B(c,THREE,0.06,1.0,1.5,sx*2.96,4.95,-0.2+i*2.05,darkV);
    }
    for(let i=0;i<5;i++)B(c,THREE,0.08,3.7,0.10,sx*2.97,4.05,-1.4+i*2.1,darkV);
    B(c,THREE,0.85,1.05,2.6,sx*2.85,2.35,3.2,side);          // tool box
    B(c,THREE,0.85,0.9,1.8,sx*2.85,2.3,-0.9,side);
    CY(c,THREE,0.52,0.52,2.4,14,sx*2.7,2.15,6.0,clean,'z'); // side tank
    // grab rails + tie-down rings
    CY(c,THREE,0.04,0.04,7.8,6,sx*3.08,3.55,2.75,steel,'z');
    for(let i=0;i<5;i++)CY(c,THREE,0.04,0.04,0.35,6,sx*3.02,3.55,-0.8+i*1.8,steel,'x');
  }
  // rear doors, ladder, spare wheel, lights
  B(c,THREE,5.9,3.9,0.22,0,4.05,7.2,end);
  B(c,THREE,0.14,3.9,0.12,0,4.05,7.34,darkV);
  for(const sx of[-1,1]){
    B(c,THREE,0.12,0.12,0.7,sx*0.55,4.1,7.4,steel);
    CY(c,THREE,0.20,0.20,0.14,10,sx*2.5,2.9,7.34,tire,'z');
    B(c,THREE,0.5,0.3,0.12,sx*2.5,2.45,7.34,darkV);
  }
  for(let i=0;i<6;i++)B(c,THREE,0.85,0.09,0.09,1.85,2.5+i*0.62,7.45,steel);
  for(const sx of[-1,1])B(c,THREE,0.09,3.5,0.09,1.85+sx*0.42,4.05,7.45,steel);
  CY(c,THREE,1.05,1.05,0.6,20,-1.7,4.3,7.18,tire,'z');       // spare wheel
  CY(c,THREE,0.5,0.5,0.62,14,-1.7,4.3,7.18,darkV,'z');
  // roof: crates, hatch, beacon, antennas, exhaust stack
  const crates=[[-1.5,-0.6,2.2,1.5],[1.4,-0.4,2.0,1.3],[-1.3,2.6,2.4,1.7],
                [1.5,2.8,2.1,1.4],[-0.2,5.6,2.8,1.6],[0,-4.6,2.6,1.5]];
  for(const [cx,cz,cw,cd] of crates){
    B(c,THREE,cw,0.55,cd,cx,6.34,cz,darkV);
    B(c,THREE,cw+0.08,0.10,0.16,cx,6.45,cz,darkV);
    B(c,THREE,0.16,0.10,cd+0.08,cx,6.45,cz,darkV);
  }
  CY(c,THREE,0.55,0.55,0.16,16,1.8,6.35,-3.4,clean);
  CY(c,THREE,0.16,0.20,0.24,10,-2.2,6.32,-5.6,tire);          // beacon base
  SP(c,THREE,0.15,-2.2,6.44,-5.6,uvRect({u:0.70,v:0.75,w:0.30,h:0.25}),1,0.8,1);
  CY(c,THREE,0.025,0.04,0.62,6,2.55,6.31,6.6,steel);          // short whip, tip at H
  CY(c,THREE,0.14,0.14,2.6,10,-3.05,4.6,-1.95,darkV);        // exhaust stack
  CY(c,THREE,0.17,0.14,0.35,10,-3.05,6.0,-1.95,tire);
  const root=new THREE.Group(); root.name='rescue';
  root.add(c.mesh(mat,'rescue-body'));
  root.userData={collider:{type:'box',size:[W,4.6,L]},dims:{L,H,W}};
  return root;
}

const api=Object.freeze({makeTank,makeRescue});
if(typeof module!=='undefined')module.exports=api;
else root.VehicleProps=api;
})(globalThis);
