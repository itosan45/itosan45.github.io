(function(root){
'use strict';
const {Collector,makeAtlas,REG,propMaterial,uvRect,uvSwatchV,uvBoxFaces,uvProjSide,uvProjEnd,clamp01,mulberry32}=
  root.CodeProps||(typeof require==='function'&&require('./code-props.js'));
// Unit D code-made gimmick props (2026-12-28): foundry searchlight /
// demolition charge / orbit debris / desert relay replacements.
// Depends on code-props.js (Collector, makeAtlas, REG, uv*).
// Game-fitted dimensions (stage-gimmicks.js / desert-scenery.js, main e4600e78):
//  - searchlight: fitted height 50m, 3 towers, light cone follows the lens.
//    Lamp head is a separate pivot (lampPivot, dish centre y=40.5) so it
//    can sweep; the cone/sprite in game code stay as they are.
//  - charge: max(x,z)=2.4m, blinking lamp is added by game code at y=2.54;
//    a socket post is provided under it. Target sphere r=2.6 unchanged.
//  - debris: geometry normalised to bounding radius 1 for InstancedMesh
//    (90 instances / 40 coarse), 1 draw call for the whole stream.
//  - relay: max dimension 38m (38 long x 18.5 wide x 19.3 high), placed
//    at (-205,-225) rotY 0.35 on a 28x40 foundation the game adds.
// Weathering is heavy and physical: rust from the ground up, soot at the
// lamp, mud on the crate, charred torn shell, sand drift against walls.
'use strict';

function beamD(c,THREE,p1,p2,t,uvFn,t2){
  const a=new THREE.Vector3(...p1), b=new THREE.Vector3(...p2);
  const d=b.clone().sub(a), len=d.length();
  const q=new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0,1,0), d.clone().normalize());
  const m=new THREE.Matrix4().compose(
    a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1,1,1));
  c.add(new THREE.BoxGeometry(t,len,t2||t),m,uvFn);
}
function tubeD(c,THREE,pts,r,uvFn,seg){
  for(let i=0;i<pts.length-1;i++){
    const a=new THREE.Vector3(...pts[i]), b=new THREE.Vector3(...pts[i+1]);
    const d=b.clone().sub(a), len=d.length();
    const q=new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0,1,0), d.clone().normalize());
    const m=new THREE.Matrix4().compose(
      a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1,1,1));
    c.add(new THREE.CylinderGeometry(r,r,len,seg||6,1,true),m,uvFn);
  }
}
function railD(c,THREE,x1,z1,x2,z2,y,h,uvFn){
  const len=Math.hypot(x2-x1,z2-z1), n=Math.max(2,Math.round(len/1.7));
  for(let i=0;i<=n;i++){const t=i/n;
    c.box(0.07,h,0.07,x1+(x2-x1)*t,y+h/2,z1+(z2-z1)*t,uvFn);}
  beamD(c,THREE,[x1,y+h,z1],[x2,y+h,z2],0.06,uvFn);
  beamD(c,THREE,[x1,y+h*0.55,z1],[x2,y+h*0.55,z2],0.05,uvFn);
}
function boltsD(c,THREE,cx,cy,cz,r,n,uvFn,axis){
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2;
    if(axis==='z')c.box(0.16,0.16,0.14,cx+Math.cos(a)*r,cy+Math.sin(a)*r,cz,uvFn);
    else c.box(0.14,0.14,0.14,cx+Math.cos(a)*r,cy,cz+Math.sin(a)*r,uvFn);}
}

// ---------- 1. foundry searchlight (50m, lampPivot) ----------
function makeSearchlight(THREE){
  const tex=makeAtlas(THREE,{base:'#74513a',dark:'#3a2a1e',seed:31,
    stencil:'SL-03',sub:'HIGH VOLTAGE',seams:6});
  const mat=propMaterial(THREE,tex,0.82,0.35);
  const clean=uvRect(REG.clean), faded=uvRect(REG.faded),
        steel=uvRect(REG.steel), dark=uvRect(REG.dark);
  const darkV=uvSwatchV(REG.dark,50), cleanV=uvSwatchV(REG.clean,50);
  // Only the tower's slender members terminate inside other members.
  class TowerCollector extends Collector {
    add(g,m,uv){
      if(g.type==='BoxGeometry'){
        const {width:w,height:h,depth:d}=g.parameters;
        const rung=w===1.15 && h===.09 && d===.09;
        const brace=w===d && w<=.3 && h>=1;
        if(rung || brace){
          // BoxGeometry groups are +/-X, +/-Y, +/-Z. Keep all long faces.
          const start=g.groups[rung?0:2].start;
          g.setIndex(Array.from(g.index.array).filter((_,i)=>i<start || i>=start+12));
        }
      }
      return super.add(g,m,uv);
    }
  }
  const c=new TowerCollector(THREE);
  const legAt=(sx,sz,y)=>{const t=y/31;
    return [sx*(6.2-3.0*t),y,sz*(4.6-2.0*t)];};
  for(const sx of[-1,1])for(const sz of[-1,1]){
    beamD(c,THREE,legAt(sx,sz,.25),legAt(sx,sz,31),0.55,darkV,0.4);
    const f=legAt(sx,sz,0);
    c.box(2.2,0.5,2.2,f[0],0.25,f[2],uvRect(REG.end));
    c.box(1.3,0.22,1.3,f[0],0.6,f[2],steel);
    boltsD(c,THREE,f[0],0.78,f[2],0.48,4,steel);
  }
  const levels=[0,6.2,12.4,18.6,24.8,31];
  for(let i=0;i<levels.length;i++){
    const y=i===0?0.25:levels[i];
    beamD(c,THREE,legAt(-1,-1,y),legAt(1,-1,y),0.3,cleanV);
    beamD(c,THREE,legAt(-1,1,y),legAt(1,1,y),0.3,cleanV);
    beamD(c,THREE,legAt(-1,-1,y),legAt(-1,1,y),0.3,cleanV);
    beamD(c,THREE,legAt(1,-1,y),legAt(1,1,y),0.3,cleanV);
    if(i<levels.length-1){const y2=levels[i+1];
      for(const sx of[-1,1]){
        beamD(c,THREE,legAt(sx,-1,y),legAt(sx,1,y2),0.2,darkV);
        beamD(c,THREE,legAt(sx,1,y),legAt(sx,-1,y2),0.2,darkV);}
      beamD(c,THREE,legAt(-1,-1,y),legAt(1,-1,y2),0.2,darkV);
      beamD(c,THREE,legAt(1,-1,y),legAt(-1,-1,y2),0.2,darkV);
      beamD(c,THREE,legAt(-1,1,y),legAt(1,1,y2),0.16,darkV);
    }
  }
  for(const sx of[-0.55,0.55])
    beamD(c,THREE,[sx,.01,5.6],[sx,31,3.4],0.12,steel);
  for(let i=0;i<=24;i++){const t=i/24;
    c.box(1.15,0.09,0.09,0,Math.max(.05,t*31),5.6-2.2*t,steel);}
  for(let i=0;i<7;i++){const y=8+i*3.4,z=5.6-2.2*(y/31);
    const hoop=new THREE.TorusGeometry(0.95,0.05,3,10,Math.PI);
    const m=new THREE.Matrix4(); m.setPosition(0,y,z+0.1); c.add(hoop,m,steel);}
  for(const y of[12.4,24.8]){
    const z=5.6-2.2*(y/31);
    c.box(2.6,0.16,1.7,0,y,z+0.5,dark);
    railD(c,THREE,-1.3,z+1.3,1.3,z+1.3,y,1.0,steel);
  }
  c.box(7.6,0.45,6.4,0,31.2,0,uvBoxFaces([clean,clean,faded,dark,clean,clean]));
  c.box(7.7,0.3,0.12,0,31.6,3.2,dark); c.box(7.7,0.3,0.12,0,31.6,-3.2,dark);
  railD(c,THREE,-3.7,-3.1,3.7,-3.1,31.45,1.15,steel);
  railD(c,THREE,-3.7,-3.1,-3.7,3.1,31.45,1.15,steel);
  railD(c,THREE,3.7,-3.1,3.7,3.1,31.45,1.15,steel);
  railD(c,THREE,-3.7,3.1,-0.9,3.1,31.45,1.15,steel);
  railD(c,THREE,0.9,3.1,3.7,3.1,31.45,1.15,steel);
  c.box(1.5,2.0,0.7,-2.8,32.45,-2.6,uvProjSide(REG.side,1.5,2));
  c.box(1.1,1.4,0.6,2.9,32.15,-2.7,clean);
  tubeD(c,THREE,[[-2.8,31.6,-2.6],[-3.4,26,-3.2],[-4.4,14,-3.8],[-5.6,2,-4.3],[-6.8,0.6,-4.6]],0.13,dark);
  tubeD(c,THREE,[[2.9,31.6,-2.7],[3.6,20,-3.4],[5.2,6,-4.2],[7.4,0.7,-4.8]],0.1,dark);
  c.cyl(1.7,2.1,2.2,14,0,32.55,0,darkV);
  c.cyl(2.3,2.3,0.5,18,0,31.7,0,steel);
  boltsD(c,THREE,0,32.0,0,2.05,12,steel);
  c.box(3.4,3.6,3.0,0,35.4,0,cleanV);
  c.box(4.6,2.7,3.2,8.6,1.35,-2.5,uvBoxFaces([
    uvProjEnd(REG.end,3.2,2.7),uvProjEnd(REG.end,3.2,2.7),faded,dark,
    uvProjSide(REG.side,4.6,2.7),uvProjSide(REG.side,4.6,2.7)]));
  c.box(4.9,0.22,3.5,8.6,2.82,-2.5,dark);
  c.box(0.08,1.5,2.4,10.95,1.5,-2.5,dark);
  tubeD(c,THREE,[[6.4,0.8,-2.5],[4.5,0.45,-3.4],[2.5,0.4,-4.2]],0.16,dark);
  for(const[dx,dz]of[[-8.4,2.8],[-7.3,3.6],[-8.9,4.4]]){
    c.cyl(0.55,0.55,1.7,8,dx,0.85,dz,cleanV);
    c.cyl(0.58,0.58,0.12,8,dx,1.45,dz,steel);
    c.cyl(0.58,0.58,0.12,8,dx,0.35,dz,dark);}
  c.box(2.4,1.7,0.12,0,3.4,5.15,uvProjSide(REG.side,2.4,1.7));
  const root=new THREE.Group(); root.name='foundry-searchlight';
  root.add(c.mesh(mat,'searchlight-tower'));

  const pivot=new THREE.Group(); pivot.name='lampPivot';
  pivot.position.set(0,40.5,0);
  const hc=new Collector(THREE);
  const dishTex=makeAtlas(THREE,{base:'#6b706e',dark:'#33302c',seed:47,seams:8});
  const dishMat=propMaterial(THREE,dishTex,0.6,0.55);
  for(const sx of[-1,1]){
    beamD(hc,THREE,[sx*2.6,-3.4,-0.4],[sx*3.4,0,0],0.55,darkV,0.4);
    hc.cyl(0.85,0.85,0.6,14,sx*3.55,0,0,steel,Math.PI/2);
    boltsD(hc,THREE,sx*3.9,0,0,0.55,6,steel,'z');
  }
  hc.box(6.4,0.7,1.4,0,-3.55,-0.4,dark);
  const shell=new THREE.CylinderGeometry(8.3,3.1,3.6,28,1,true);
  let m=new THREE.Matrix4().makeRotationX(Math.PI/2); m.setPosition(0,0,0.4);
  hc.add(shell,m,uvRect(REG.side));
  const rim=new THREE.TorusGeometry(8.3,0.34,4,36);
  m=new THREE.Matrix4(); m.setPosition(0,0,2.2); hc.add(rim,m,steel);
  // Retain the visible bolt faces, omitting the bodies buried in the rim.
  const cap=new THREE.PlaneGeometry(.16,.16);
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12;
    m.setPosition(8.3*Math.cos(a),8.3*Math.sin(a),2.52);
    hc.add(cap,m,steel);
  }
  const refl=new THREE.CylinderGeometry(7.9,1.6,3.0,28,1,true);
  m=new THREE.Matrix4().makeRotationX(-Math.PI/2); m.setPosition(0,0,0.55);
  hc.add(refl,m,uvRect(REG.dark));
  for(const r of[3.2,5.2,7.0]){
    const ring=new THREE.RingGeometry(r-.09,r+.09,32);
    m=new THREE.Matrix4(); m.setPosition(0,0,2.05-(7.9-r)*0.42);
    hc.add(ring,m,dark);}
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2;
    beamD(hc,THREE,[Math.cos(a)*0.9,Math.sin(a)*0.9,1.7],
      [Math.cos(a)*7.8,Math.sin(a)*7.8,2.1],0.13,dark);}
  hc.cyl(1.05,1.35,1.7,14,0,0,1.2,steel,Math.PI/2);
  hc.cyl(0.55,0.55,0.7,10,0,0,2.25,dark,Math.PI/2);
  hc.cyl(2.9,2.4,2.6,18,0,0,-2.2,darkV,Math.PI/2);
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2;
    hc.box(0.16,1.5,2.2,Math.cos(a)*2.75,Math.sin(a)*2.75,-2.2,dark,a);}
  hc.box(3.6,2.2,1.6,0,-4.6,-2.6,dark);
  tubeD(hc,THREE,[[1.8,-2.4,-2.8],[2.9,-4.2,-2.2],[2.4,-6.4,-1.2],[1.2,-8.2,-0.6]],0.14,dark);
  pivot.add(hc.mesh(dishMat,'searchlight-head'));
  const lens=new THREE.Mesh(new THREE.CircleGeometry(1.05,20),
    new THREE.MeshBasicMaterial({color:0xfff2cf,toneMapped:false}));
  lens.position.set(0,0,2.62); lens.name='searchlight-lens';
  pivot.add(lens);
  root.add(pivot);
  // Look up the pivot on each clone, never serialize a live Object3D into userData.
  return root;
}

// ---------- 2. demolition charge (2.4m wide) ----------
function makeDemolitionCharge(THREE){
  const tex=makeAtlas(THREE,{base:'#5c5c42',dark:'#33331f',seed:53,
    stencil:'EXPLOSIVE',sub:'DEMOLITION 15s',seams:3});
  const mat=propMaterial(THREE,tex,0.85,0.2);
  const clean=uvRect(REG.clean), faded=uvRect(REG.faded),
        steel=uvRect(REG.steel), dark=uvRect(REG.dark);
  const c=new Collector(THREE);
  const side=uvProjSide(REG.side,2.4,1.25), end=uvProjEnd(REG.end,1.18,1.25);
  c.box(2.4,1.18,1.18,0,0.66,0,uvBoxFaces([end,end,faded,dark,side,side]));
  c.box(2.5,0.16,1.28,0,1.33,0,uvBoxFaces([clean,clean,faded,dark,clean,clean]));
  for(const x of[-1.05,-0.35,0.35,1.05]){
    c.box(0.17,1.3,0.07,x,0.68,0.62,dark);
    c.box(0.17,1.3,0.07,x,0.68,-0.62,dark);}
  for(const sx of[-1,1])for(const sz of[-1,1])
    c.box(0.14,1.34,0.14,sx*1.18,0.68,sz*0.57,steel);
  for(const x of[-0.72,0.72]){
    c.box(0.2,0.07,1.34,x,1.44,0,dark);
    c.box(0.2,1.36,0.07,x,0.7,0.63,dark);
    c.box(0.2,1.36,0.07,x,0.7,-0.63,dark);
    c.box(0.22,0.16,0.08,x,1.02,0.65,dark);}
  for(const sx of[-1,1]){
    tubeD(c,THREE,[[sx*1.24,0.95,-0.32],[sx*1.44,0.8,0],[sx*1.24,0.95,0.32]],0.045,steel,6);
    c.box(0.08,0.3,0.24,sx*1.23,0.95,-0.32,steel);
    c.box(0.08,0.3,0.24,sx*1.23,0.95,0.32,steel);}
  c.box(2.56,0.14,1.34,0,0.07,0,dark);
  for(let i=0;i<9;i++){const x=-1.1+i*0.27;
    c.box(0.24,0.1+((i*37)%3)*0.05,0.16,x,(0.1+((i*37)%3)*0.05)/2,0.68,dark);}
  const dynTex=makeAtlas(THREE,{base:'#a08b62',dark:'#5e4c30',seed:59,seams:4});
  const dc=new Collector(THREE);
  for(const[dy,dz]of[[1.58,-0.17],[1.58,0.17],[1.84,0]]){
    dc.cyl(0.16,0.16,1.55,10,0,dy,dz,uvRect(REG.side),Math.PI/2);
    dc.cyl(0.17,0.17,0.1,10,-0.8,dy,dz,steel,Math.PI/2);
    dc.cyl(0.17,0.17,0.1,10,0.8,dy,dz,steel,Math.PI/2);}
  for(const x of[-0.5,0.5])dc.box(0.14,0.62,0.62,x,1.7,0,dark);
  dc.box(0.55,0.42,0.45,0.95,1.62,0.28,clean);
  dc.box(0.6,0.09,0.5,0.95,1.87,0.28,dark);
  dc.cyl(0.07,0.09,0.34,8,-0.95,1.72,-0.35,steel);
  dc.cyl(0.16,0.2,0.12,10,-0.95,1.55,-0.35,dark);
  tubeD(dc,THREE,[[0.72,1.84,0],[0.9,1.9,0.2],[0.95,1.84,0.28]],0.035,dark,5);
  // Fold the leads back under the handles; no trailing wire beyond the hit volume.
  tubeD(dc,THREE,[[-.8,1.7,.1],[-1.12,1.45,.4],[-1.23,.9,.66],[-1,.35,.74],[-.6,.15,.73]],.018,dark,5);
  tubeD(dc,THREE,[[1.1,1.5,.45],[1.23,1,.65],[1.12,.4,.71],[.82,.2,.74],[.4,.12,.72]],.016,dark,5);
  tubeD(dc,THREE,[[-0.95,1.6,-0.35],[-0.6,1.48,-0.2],[-0.2,1.6,-0.1]],0.03,steel,5);
  // Raise the beacon above the dynamite. Keep it centred over the target.
  dc.cyl(.12,.16,.42,10,0,2.18,0,dark);
  const root=new THREE.Group(); root.name='demolition-charge';
  root.add(c.mesh(mat,'charge-crate'));
  root.add(dc.mesh(propMaterial(THREE,dynTex,0.9,0.1),'charge-dynamite'));
  const bounds=new THREE.Box3().setFromObject(root,true);
  const size=bounds.getSize(new THREE.Vector3()),centre=bounds.getCenter(new THREE.Vector3());
  // Leave one micrometre for Float32 conversion at the 2.4 m limit.
  const fit=2.399999/Math.max(size.x,size.z);
  for(const child of root.children)child.geometry.translate(-centre.x,0,-centre.z).scale(fit,1,fit);
  return root;
}

// ---------- 3. orbit debris (radius 1, instanced) ----------
function debrisGeometry(THREE){
  const tex=makeAtlas(THREE,{base:'#7e858a',dark:'#2b2926',seed:61,seams:5});
  const c=new Collector(THREE);
  const clean=uvRect(REG.clean), faded=uvRect(REG.faded),
        steel=uvRect(REG.steel), dark=uvRect(REG.dark);
  const side=uvRect(REG.side);
  const patches=[[0,0.4,2.2,1.7],[2.4,0.2,1.9,2.0],[4.4,0.7,1.6,1.4],
                 [1.1,2.0,2.0,1.1],[3.6,2.2,1.7,0.95],[5.4,1.9,1.2,1.2]];
  for(const[phi,th,pl,tl]of patches){
    const g=new THREE.SphereGeometry(0.88,8,5,phi,pl,th,tl);
    c.add(g,new THREE.Matrix4(),side);}
  const core=new THREE.SphereGeometry(0.6,10,7);
  c.add(core,new THREE.Matrix4(),dark);
  for(const[rx,rz]of[[0.4,0.2],[1.5,0.9],[2.6,1.8]]){
    const g=new THREE.TorusGeometry(0.8,0.045,5,16,4.2);
    const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,0,rz));
    c.add(g,m,steel);}
  const plate=(w,h,x,y,z,rx,ry,rz,uv)=>{
    const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz));
    m.setPosition(x,y,z); c.add(new THREE.BoxGeometry(w,h,0.05),m,uv);};
  plate(0.85,0.6,0.72,0.42,0.42,0.5,0.7,0.3,side);
  plate(0.7,0.5,-0.78,0.3,-0.3,-0.4,-0.8,0.5,side);
  plate(0.6,0.85,0.25,-0.8,0.45,1.1,0.3,-0.4,faded);
  plate(0.55,0.4,-0.4,-0.72,-0.55,0.8,-0.5,0.9,clean);
  plate(0.9,0.35,0.1,0.88,-0.35,-0.7,0.2,0.15,side);
  for(let i=0;i<5;i++)plate(0.06,0.55,0.72+(i-2)*0.13,0.42,0.47,0.5,0.7,0.3,dark);
  tubeD(c,THREE,[[0.3,0.2,0.75],[0.55,0.45,1.05]],0.09,steel,8);
  tubeD(c,THREE,[[-0.65,-0.25,0.5],[-0.95,-0.5,0.8]],0.07,dark,8);
  tubeD(c,THREE,[[0.15,-0.55,-0.7],[0.3,-0.85,-1.0]],0.06,steel,7);
  beamD(c,THREE,[-0.8,0.65,0.25],[-0.2,1.0,0.6],0.07,steel);
  beamD(c,THREE,[0.85,-0.4,-0.35],[0.45,-0.95,-0.15],0.07,dark);
  c.box(0.42,0.34,0.34,-0.55,0.62,0.5,clean,0.6);
  c.cyl(0.2,0.2,0.55,10,0.62,-0.55,-0.5,steel,0.8);
  const mesh=c.mesh(propMaterial(THREE,tex,0.78,0.45),'orbit-debris');
  mesh.geometry.computeBoundingSphere();
  const bs=mesh.geometry.boundingSphere;
  mesh.geometry.translate(-bs.center.x,-bs.center.y,-bs.center.z);
  mesh.geometry.scale(1/bs.radius,1/bs.radius,1/bs.radius);
  mesh.geometry.computeBoundingSphere();
  return mesh;
}
function makeDebris(THREE){
  const root=new THREE.Group(); root.name='orbit-debris';
  root.add(debrisGeometry(THREE)); return root;
}
function makeDebrisStream(THREE,n){
  const one=debrisGeometry(THREE);
  const im=new THREE.InstancedMesh(one.geometry,one.material,n||90);
  const rnd=mulberry32(97), d=new THREE.Object3D();
  for(let i=0;i<(n||90);i++){
    d.position.set((rnd()-0.5)*86,(rnd()-0.5)*26+4,(rnd()-0.5)*44);
    d.rotation.set(rnd()*6.28,rnd()*6.28,rnd()*6.28);
    d.scale.setScalar(0.8+rnd()*3.2); d.updateMatrix();
    im.setMatrixAt(i,d.matrix);}
  im.instanceMatrix.needsUpdate=true; im.frustumCulled=false;
  im.name='orbit-debris-stream'; return im;
}

// ---------- 4. desert relay (38m long) ----------
function makeDesertRelay(THREE){
  const tex=makeAtlas(THREE,{base:'#897965',dark:'#364247',seed:67,
    stencil:'RELAY-01',sub:'DESERT UPLINK',seams:7,concrete:true});
  const mat=propMaterial(THREE,tex,0.92,0.12);
  const clean=uvRect(REG.clean), faded=uvRect(REG.faded),
        steel=uvRect(REG.steel), dark=uvRect(REG.dark);
  const c=new Collector(THREE);
  mat.color.setHex(0xd2c6af);
  mat.bumpMap=tex;mat.bumpScale=.12;
  const wallSide=p=>[REG.side.u+clamp01((p.z+17)/30)*REG.side.w,REG.side.v+clamp01(p.y/8.5)*REG.side.h], wallEnd=uvProjEnd(REG.end,17,8.5);
  c.box(17,8.5,30,0,4.25,-2,uvBoxFaces([wallSide,wallSide,faded,dark,wallEnd,wallEnd]));
  c.box(11,6.2,9,1.5,3.1,15.5,uvBoxFaces([p=>[REG.side.u+clamp01((p.z-11)/9)*REG.side.w,REG.side.v+clamp01(p.y/6.2)*REG.side.h],clean,faded,dark,uvProjEnd(REG.end,11,6.2),clean]));
  c.box(17.7,0.7,30.7,0,8.85,-2,uvBoxFaces([clean,clean,p=>[REG.side.u+clamp01((p.z+17)/30)*REG.side.w,REG.side.v+clamp01((p.x+8.5)/17)*REG.side.h],dark,clean,clean]));
  c.box(19,.36,38,0,.18,0,uvRect(REG.end));
  // Recessed service panels and projecting lintels on the blank facade.
  for(const x of [-5.5,0,5.5]){
    c.box(4.4,2.9,.16,x,4.6,-17.04,dark);
    for(let j=0;j<5;j++)c.box(4.1,.14,.32,x,3.6+j*.5,-17.2,steel);
    c.box(4.9,.22,.72,x,6.25,-17.27,clean);
  }
  for(const z of [-12,-4,4,12])c.box(13,.13,.24,0,9.23,z,dark);
  for(const sx of[-1,1])for(let i=0;i<6;i++)
    c.box(0.9,8.5,1.3,sx*8.75,4.25,-15+i*5.4,clean);
  for(let i=0;i<5;i++){const z=-13+i*6;
    c.box(0.18,1.5,2.6,8.56,5.9,z,dark);
    c.box(0.3,0.22,3.0,8.6,5.05,z,steel);
    c.box(0.3,0.22,3.0,8.6,6.75,z,steel);}
  for(let i=0;i<3;i++)c.box(0.18,1.2,2.0,-8.56,5.9,-10+i*8,dark);
  c.box(0.2,3.4,1.9,8.58,2.3,10.5,dark);
  c.box(1.6,0.24,3.2,9.3,4.35,10.5,steel);
  for(let i=0;i<5;i++)c.box(1.5-i*0.02,0.42,3.0,9.6+i*0.85,1.9-i*0.42,10.5,clean);
  railD(c,THREE,10.2,8.9,13.6,8.9,0.4,1.0,steel);
  for(let i=0;i<4;i++){const z=-12+i*7.5;
    c.box(0.5,1.3,1.8,-8.8,6.8,z,steel);
    for(let j=0;j<4;j++)c.box(0.1,0.14,1.6,-9.08,6.35+j*0.3,z,dark);}
  for(const[dx,dz]of[[8.9,-6],[8.9,2],[-8.9,8]]){
    c.box(0.9,1.5,2.2,dx,1.6,dz,clean);
    c.cyl(0.55,0.55,0.16,14,dx+(dx>0?0.5:-0.5),1.75,dz,dark,Math.PI/2);}
  tubeD(c,THREE,[[8.75,8.2,-16],[8.75,8.2,8],[8.75,4.6,10.2]],0.12,dark);
  tubeD(c,THREE,[[-8.75,7.6,-14],[-8.75,7.6,12],[-8.75,2,14]],0.1,steel);
  for(const z of[-9,0,7])tubeD(c,THREE,[[8.7,8.4,z],[8.7,0.6,z]],0.09,dark);
  c.box(7,3.0,9,-3.5,10.7,-9,clean);
  c.box(7.5,0.35,9.5,-3.5,12.35,-9,dark);
  c.cyl(1.5,1.9,2.4,14,3.8,10.4,-6,dark);
  c.box(4.6,2.6,1.4,3.8,13.0,-6,uvProjSide(REG.side,4.6,2.6));
  for(let i=0;i<6;i++)c.box(0.12,2.2,0.1,1.9+i*0.76,13.0,-6.76,steel);
  const dish=new THREE.CylinderGeometry(2.6,0.7,1.1,18,1,true);
  let m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.9,0.4,0));
  m.setPosition(-4.5,13.6,4); c.add(dish,m,faded);
  tubeD(c,THREE,[[-4.5,12.2,4],[-4.5,13.4,4.3]],0.22,steel);
  tubeD(c,THREE,[[-4.5,13.6,4.6],[-4.2,14.6,5.6]],0.07,dark);
  for(const[dx,dz,h]of[[6.5,10,10.2],[5.6,12,8.6],[-7,12.5,7.4],[7,-15,6.8]]){
    tubeD(c,THREE,[[dx,9.2,dz],[dx,9.2+h,dz]],0.055,steel,5);
    c.box(0.5,0.8,0.5,dx,9.6,dz,dark);}
  tubeD(c,THREE,[[0,9.2,-15.5],[0,17.8,-15.5]],0.14,steel,7);
  for(const y of[14.5,16.2,17.6]){
    beamD(c,THREE,[-1.7,y,-15.5],[1.7,y,-15.5],0.09,steel);
    for(const sx of[-1.5,1.5])c.box(0.55,1.5,0.22,sx,y-0.6,-15.5,clean);}
  tubeD(c,THREE,[[0,17.8,-15.5],[6.5,19.3,10]],0.03,dark,4);
  tubeD(c,THREE,[[0,17.8,-15.5],[-7,16.6,12.5]],0.03,dark,4);
  railD(c,THREE,-8.2,-16.7,8.2,-16.7,9.2,1.05,steel);
  railD(c,THREE,8.2,-16.7,8.2,6,9.2,1.05,steel);
  tubeD(c,THREE,[[-3.5,12.6,-9],[1,11.5,-7],[3.8,11.8,-6]],0.09,dark);
  tubeD(c,THREE,[[3.8,11.8,-6],[6.5,10,2],[6.5,9.4,10]],0.08,dark);
  for(const[dx,dz]of[[-6,0],[2,8],[6,-12]]){
    c.cyl(0.55,0.7,1.5,10,dx,9.95,dz,steel);
    c.cyl(0.85,0.85,0.18,12,dx,10.8,dz,dark);}
  const sand=uvRect(REG.faded);
  for(let i=0;i<7;i++){const z=-15+i*4.6;
    const mm=new THREE.Matrix4().makeRotationZ(0.5);
    mm.setPosition(-9.6,0.55,z); c.add(new THREE.BoxGeometry(2.6,1.3,4.4),mm,sand);}
  for(let i=0;i<4;i++){const z=-10+i*7;
    const mm=new THREE.Matrix4().makeRotationZ(-0.42);
    mm.setPosition(9.4,0.4,z); c.add(new THREE.BoxGeometry(2.0,1.0,3.6),mm,sand);}
  c.box(1.8,1.4,1.8,10.6,0.7,-9,clean,0.3);
  c.box(1.4,1.1,1.4,10.4,0.55,-6.8,clean,-0.2);
  c.cyl(0.55,0.55,1.7,12,-10.3,0.85,14,dark);
  const root=new THREE.Group(); root.name='desert-relay';
  root.add(c.mesh(mat,'desert-relay-body'));
  return root;
}

const api=Object.freeze({makeSearchlight,makeDemolitionCharge,makeDebris,makeDebrisStream,makeDesertRelay});
if(typeof module!=='undefined')module.exports=api;
else root.GimmickProps=api;
})(globalThis);
