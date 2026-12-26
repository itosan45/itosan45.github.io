// Forward supply station (2026-12-06, user: "make the supply station and other low-poly-dependent objects as cool as you can").
// The old one was a flat slab, two posts and boxes. This builds a service pad with an overhead gantry crane, articulated fuel/ammo arms,
// propellant tanks, containers, a missile rack, a control shed and floodlights, merged into one mesh per material (about 10 draw calls).
// References: only text could be read (docs/design/2026-12-06-supply-station.md); no design sheet image was confirmed.
(function(root){
 'use strict';
 const cache=new WeakMap();
 function canvasTexture(T,size,paint,repeat){const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d');paint(x,size);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;if(repeat)t.repeat.set(repeat[0],repeat[1]);return t}
 function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
 function assets(T){
  if(cache.has(T))return cache.get(T);
  const r=rng(11);
  const noise=(x,n,a,w=1)=>{for(let i=0;i<n;i++){x.fillStyle=`rgba(${r()<.5?0:255},${r()<.5?0:255},${r()<.5?0:255},${a*r()})`;x.fillRect(r()*256,r()*256,w+r()*2,w+r()*2)}};
  const concrete=canvasTexture(T,256,(x,s)=>{x.fillStyle='#b9b6ac';x.fillRect(0,0,s,s);noise(x,2600,.10);
   for(let i=0;i<16;i++){const g=x.createRadialGradient(r()*s,r()*s,2,r()*s,r()*s,24+r()*34);g.addColorStop(0,'rgba(40,36,30,.16)');g.addColorStop(1,'rgba(40,36,30,0)');x.fillStyle=g;x.fillRect(0,0,s,s)}
   x.strokeStyle='rgba(30,28,24,.45)';x.lineWidth=1;for(let i=0;i<6;i++){x.beginPath();let px=r()*s,py=r()*s;x.moveTo(px,py);for(let k=0;k<7;k++){px+=(r()-.5)*40;py+=(r()-.5)*40;x.lineTo(px,py)}x.stroke()}
   x.strokeStyle='rgba(20,20,18,.35)';x.lineWidth=2;x.beginPath();x.moveTo(0,128);x.lineTo(s,128);x.moveTo(128,0);x.lineTo(128,s);x.stroke()});
  const hazard=canvasTexture(T,128,(x,s)=>{x.fillStyle='#d7a928';x.fillRect(0,0,s,s);x.fillStyle='#1c1d1c';for(let i=-2;i<6;i++){x.beginPath();x.moveTo(i*32,s);x.lineTo(i*32+16,s);x.lineTo(i*32+16+s,0);x.lineTo(i*32+s,0);x.fill()}noise(x,300,.08)});
  const steel=canvasTexture(T,256,(x,s)=>{x.fillStyle='#d8ddd8';x.fillRect(0,0,s,s);noise(x,1800,.08);
   x.strokeStyle='rgba(20,28,24,.55)';x.lineWidth=2;for(let i=0;i<=4;i++){x.beginPath();x.moveTo(0,i*64);x.lineTo(s,i*64);x.moveTo(i*64,0);x.lineTo(i*64,s);x.stroke()}
   x.fillStyle='rgba(15,20,18,.5)';for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(const [dx,dy] of [[6,6],[58,6],[6,58],[58,58]]){x.beginPath();x.arc(i*64+dx,j*64+dy,1.8,0,7);x.fill()}
   for(let i=0;i<22;i++){const px=r()*s,g=x.createLinearGradient(px,0,px+3,s);g.addColorStop(0,'rgba(35,26,18,0)');g.addColorStop(.5,'rgba(35,26,18,.12)');g.addColorStop(1,'rgba(35,26,18,0)');x.fillStyle=g;x.fillRect(px,0,3,s)}});
  const corrugated=canvasTexture(T,256,(x,s)=>{for(let i=0;i<32;i++){const g=x.createLinearGradient(i*8,0,i*8+8,0);g.addColorStop(0,'#cfd3cf');g.addColorStop(.5,'#ffffff');g.addColorStop(1,'#a9aea9');x.fillStyle=g;x.fillRect(i*8,0,8,s)}
   noise(x,1400,.09);x.fillStyle='rgba(120,70,40,.14)';for(let i=0;i<14;i++)x.fillRect(r()*s,0,2+r()*5,s*r());x.fillStyle='rgba(20,20,20,.5)';x.fillRect(0,0,s,6);x.fillRect(0,s-6,s,6)});
  const oil=canvasTexture(T,256,(x,s)=>{x.clearRect(0,0,s,s);for(let i=0;i<26;i++){const px=r()*s,py=r()*s,rad=6+r()*(i<4?30:12),g=x.createRadialGradient(px,py,1,px,py,rad);g.addColorStop(0,'rgba(12,10,8,.22)');g.addColorStop(1,'rgba(12,10,8,0)');x.fillStyle=g;x.fillRect(0,0,s,s)}
   x.strokeStyle='rgba(10,10,10,.16)';x.lineWidth=5;for(const yy of [70,96,170,196]){x.beginPath();x.moveTo(0,yy+r()*6);for(let k=1;k<=8;k++)x.lineTo(k*32,yy+(r()-.5)*8);x.stroke()}});
  const std=(o,tex)=>new T.MeshStandardMaterial({roughness:.8,metalness:.1,...o,map:tex||null});
  const a={
   concrete:std({color:0xc9c5b8,roughness:.97,metalness:0},concrete),
   earth:std({color:0x9a8663,roughness:1,metalness:0},concrete), // nopperi-9: sand-toned berm, not a dark ellipse
   hazard:std({color:0xffffff,roughness:.7,metalness:.05},hazard),
   steel:std({color:0x5f7066,roughness:.5,metalness:.55},steel),
   steelDark:std({color:0x2d3834,roughness:.55,metalness:.65},steel),
   steelLight:std({color:0x9aa79c,roughness:.45,metalness:.6},steel),
   containerA:std({color:0x56705e,roughness:.6,metalness:.45},corrugated),
   containerB:std({color:0xb29a64,roughness:.6,metalness:.4},corrugated),
   containerC:std({color:0x56707f,roughness:.6,metalness:.45},corrugated),
   tank:std({color:0xcfc6a3,roughness:.5,metalness:.35},steel),
   paintRed:std({color:0xb83a2a,roughness:.55,metalness:.2},null),
   rubber:std({color:0x15191a,roughness:.9,metalness:.05},null),
   olive:std({color:0x62704c,roughness:.7,metalness:.25},steel),
   lampGlow:new T.MeshStandardMaterial({color:0x000000,emissive:0xfff0c8,emissiveIntensity:1.6}),
   amber:new T.MeshStandardMaterial({color:0x000000,emissive:0xffa63d,emissiveIntensity:1.5}),
   green:new T.MeshStandardMaterial({color:0x000000,emissive:0x8cffc8,emissiveIntensity:1.5}),
   window:new T.MeshStandardMaterial({color:0x0b1c20,emissive:0xcfe6c0,emissiveIntensity:.8,roughness:.2,metalness:.6}),
   oil:new T.MeshBasicMaterial({map:oil,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,color:0xffffff}),
   ringMat:null
  };
  cache.set(T,a);return a;
 }
 function create({THREE:T,box,standard}){
  const A=assets(T),parts={};
  const m4=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),vp=new T.Vector3(),vs=new T.Vector3(),Y=new T.Vector3(0,1,0);
  const add=(geo,mat,pos,rot,scl,uv)=>{e.set(rot?.[0]||0,rot?.[1]||0,rot?.[2]||0);q.setFromEuler(e);return addQ(geo,mat,pos,q,scl,uv)};
  const addQ=(geo,mat,pos,quat,scl,uv)=>{
   const g=geo.index?geo.toNonIndexed():geo.clone();
   if(uv){const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*uv[0],u.getY(i)*uv[1])}
   m4.compose(vp.set(pos[0],pos[1],pos[2]),quat,vs.set(scl?.[0]??1,scl?.[1]??1,scl?.[2]??1));g.applyMatrix4(m4);
   (parts[mat.uuid]||(parts[mat.uuid]={mat,list:[]})).list.push(g);
  };
  const bx=(w,h,d,mat,pos,rot,uv)=>add(new T.BoxGeometry(w,h,d),mat,pos,rot,null,uv);
  const cyl=(rt,rb,h,mat,pos,rot,seg=12,uv)=>add(new T.CylinderGeometry(rt,rb,h,seg),mat,pos,rot,null,uv);
  // A rod or beam between two points.
  const link=(a,b,r,mat,seg=6,square=false)=>{const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=d.length();if(len<1e-4)return;q.setFromUnitVectors(Y,d.normalize());
   addQ(square?new T.BoxGeometry(r*2,len,r*2):new T.CylinderGeometry(r,r,len,Math.min(seg,r>.2?8:r>.09?5:4),1,true),mat,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],q.clone())};
  const tube=(points,r,mat,segs=24,radial=6)=>{const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));add(new T.TubeGeometry(curve,segs,r,radial,false),mat,[0,0,0])};
  const sph=(r,mat,pos,scl)=>add(new T.SphereGeometry(r,12,8),mat,pos,null,scl);
  const g=new T.Group();

  // --- Earth berm and the service pad (the old slab floated on dunes) ---
  cyl(11.5,16.5,1.6,A.earth,[0,-.6,0],null,36,[6,1]);
  {const dr=rng(4242);for(let i=0;i<14;i++){const a=dr()*6.283,rr2=13.5+dr()*3.5; // wind-blown sand drifts against the berm foot
   sph(1,A.earth,[Math.sin(a)*rr2,-.25,Math.cos(a)*rr2],[2.2+dr()*2.4,.55+dr()*.4,1.4+dr()*1.4])}}
  cyl(11.2,11.2,.34,A.concrete,[0,.05,0],[0,Math.PI/8,0],8,[4,1]);
  cyl(10.6,10.8,.18,A.concrete,[0,.3,0],[0,Math.PI/8,0],8,[4,1]);
  for(let i=0;i<8;i++){const a=Math.PI/8+i*Math.PI/4+Math.PI/8,r=10.45,len=2*r*Math.tan(Math.PI/8)*.92;
   bx(len,.1,.8,A.hazard,[Math.sin(a)*r*.995,.42,Math.cos(a)*r*.995],[0,a,0],[len/1.6,1])}
  // Painted bay: circle, cross, centre plate and grating strips.
  add(new T.RingGeometry(4.6,5,40),A.hazard,[0,.41,0],[-Math.PI/2,0,0],null,[8,1]);
  bx(2.6,.06,.7,A.green,[0,.42,0]);bx(.7,.06,2.6,A.green,[0,.42,0]);
  for(const s of [-1,1])bx(1.6,.08,8.5,A.steelDark,[s*7.2,.4,1]);
  for(const s of [-1,1]){bx(.5,.1,8.5,A.steelLight,[s*7.2-.9,.41,1]);bx(.5,.1,8.5,A.steelLight,[s*7.2+.9,.41,1])}
  // Oil stains and skid marks around the pad, laid flat and transparent.
  add(new T.PlaneGeometry(26,26),A.oil,[0,.44,0],[-Math.PI/2,0,0.5]);

  // --- Gantry: two lattice towers, a crane girder, trolley, hook and a slung crate ---
  const towerZ=-8.5,towerX=9.6,H=13;
  for(const s of [-1,1]){
   const cx=s*towerX;
   bx(4.2,.9,4.2,A.concrete,[cx,.7,towerZ],null,[3,1]);bx(4.4,.28,4.4,A.hazard,[cx,.42,towerZ],null,[3,.4]);
   const corners=[[-1,-1],[1,-1],[1,1],[-1,1]],at=(c,y)=>{const k=1.55-.75*(y/H);return[cx+c[0]*k,y+1.1,towerZ+c[1]*k]};
   for(const c of corners)link(at(c,0),at(c,H-1.1),.27,A.steel,8);
   const lv=[0,3.2,6.4,9.6,H-1.1];
   for(let i=0;i<lv.length;i++)for(let k=0;k<4;k++)link(at(corners[k],lv[i]),at(corners[(k+1)%4],lv[i]),.11,A.steelDark,5);
   for(let i=0;i<lv.length-1;i++)for(let k=0;k<4;k++){const a=corners[k],b=corners[(k+1)%4];link(at(a,lv[i]),at(b,lv[i+1]),.07,A.steelDark,4);if(i%2)link(at(b,lv[i]),at(a,lv[i+1]),.07,A.steelDark,4)}
   bx(3.2,.3,3.2,A.steelDark,[cx,H+1.1,towerZ],null,[2,2]);
   for(const c of corners)bx(.12,1,.12,A.steelLight,[cx+c[0]*1.5,H+1.7,towerZ+c[1]*1.5]);
   for(const k of [0,1,2,3]){const a=corners[k],b=corners[(k+1)%4];link([cx+a[0]*1.5,H+2.15,towerZ+a[1]*1.5],[cx+b[0]*1.5,H+2.15,towerZ+b[1]*1.5],.05,A.steelLight,4)}
   // Ladder on the outer face and a lamp head on top.
   const lx=cx+s*1.2;link([lx-.25,.8,towerZ+1.9],[lx-.25,H+1.2,towerZ+1.2],.04,A.steelLight,4);link([lx+.25,.8,towerZ+1.9],[lx+.25,H+1.2,towerZ+1.2],.04,A.steelLight,4);
   for(let i=0;i<20;i++){const f=i/19;link([lx-.25,1.1+f*(H-.2),towerZ+1.85-f*.65],[lx+.25,1.1+f*(H-.2),towerZ+1.85-f*.65],.025,A.steelLight,4)}
   bx(1.1,.5,.7,A.steelDark,[cx,H+1.5,towerZ+1.8]);bx(.9,.34,.08,A.lampGlow,[cx,H+1.5,towerZ+2.18]);
   cyl(.18,.18,2.4,A.steelDark,[cx,H+3.5,towerZ],null,6);sph(.22,A.amber,[cx,H+4.8,towerZ]);
  }
  // Girder: chords, web and the rail on top.
  const gy=H+.4,gx0=-towerX,gx1=towerX;
  link([gx0-.9,gy+.9,towerZ],[gx1+.9,gy+.9,towerZ],.2,A.steel,8);link([gx0-.9,gy-.9,towerZ],[gx1+.9,gy-.9,towerZ],.2,A.steel,8);
  for(const dz of [-.7,.7]){link([gx0,gy+.9,towerZ+dz],[gx1,gy+.9,towerZ+dz],.1,A.steelDark,5);link([gx0,gy-.9,towerZ+dz],[gx1,gy-.9,towerZ+dz],.1,A.steelDark,5)}
  const bays=12;for(let i=0;i<bays;i++){const x0=gx0+(gx1-gx0)*i/bays,x1=gx0+(gx1-gx0)*(i+1)/bays;link([x0,gy-.9,towerZ],[x0,gy+.9,towerZ],.08,A.steelDark,4);link([i%2?x0:x1,gy-.9,towerZ],[i%2?x1:x0,gy+.9,towerZ],.08,A.steelDark,4)}
  bx(2.4,1.2,1.8,A.steelDark,[gx0-1.2,gy,towerZ]);bx(2.4,1.2,1.8,A.steelDark,[gx1+1.2,gy,towerZ]);
  // Trolley and hook.
  const tx=-1.8;bx(2.6,.7,1.7,A.steel,[tx,gy-1.5,towerZ],null,[2,1]);bx(1.1,.4,1.1,A.hazard,[tx,gy-1.1,towerZ],null,[1,.4]);
  for(const dx of [-1,1])for(const dz of [-.6,.6])cyl(.28,.28,.2,A.steelDark,[tx+dx*.9,gy-1.1,towerZ+dz],[Math.PI/2,0,0],10);
  const hookY=H-7.4;for(const dz of [-.18,.18])link([tx,gy-1.8,towerZ+dz],[tx,hookY+.5,towerZ+dz*.4],.03,A.rubber,4);
  bx(.9,.7,.6,A.hazard,[tx,hookY+.2,towerZ],null,[1,.5]);add(new T.TorusGeometry(.32,.07,6,12,Math.PI*1.4),A.steelLight,[tx,hookY-.45,towerZ],[0,0,Math.PI*.2]);
  // Slung ammunition crate.
  for(const [dx,dz] of [[-1,-.6],[1,-.6],[-1,.6],[1,.6]])link([tx,hookY-.3,towerZ],[tx+dx*1.05,hookY-1.7,towerZ+dz*.55],.025,A.rubber,4);
  bx(2.4,1.4,1.4,A.olive,[tx,hookY-2.45,towerZ],null,[2,1.2]);for(const dx of [-.7,.7])bx(.14,1.5,1.5,A.steelDark,[tx+dx,hookY-2.45,towerZ]);

  // --- Articulated service arms (fuel and rearm), each with ram cylinders, joints and a coupling nozzle ---
  for(const s of [-1,1]){
   const bx0=s*5.8,by0=gy-1.1,bz0=towerZ+.1;
   cyl(.8,.9,.5,A.steelDark,[bx0,by0,bz0],null,12);cyl(.55,.55,.5,A.steel,[bx0,by0-.45,bz0],null,12);
   const elbow=[bx0-s*.6,by0-4.3,bz0+3.2],wrist=[bx0-s*2.1,by0-6.0,bz0+6.2],tip=[bx0-s*2.7,by0-6.4,bz0+7.4];
   link([bx0,by0-.6,bz0],elbow,.36,A.steel,8);link([bx0+s*.35,by0-.6,bz0-.1],[elbow[0]+s*.35,elbow[1]+1.2,elbow[2]-.2],.12,A.steelLight,6);
   sph(.52,A.steelDark,elbow);link(elbow,wrist,.28,A.steel,8);sph(.38,A.steelDark,wrist);
   link([elbow[0],elbow[1]+.4,elbow[2]+.6],[wrist[0],wrist[1]+.7,wrist[2]-.6],.1,A.steelLight,6);
   link(wrist,tip,.22,A.steelLight,8);cyl(.3,.18,.9,A.paintRed,[tip[0]-s*.1,tip[1]-.1,tip[2]+.2],[Math.PI/2.6,0,0],10);
   tube([[bx0,by0-.2,bz0-.5],[bx0+s*1.2,by0-1.2,bz0-1.5],[elbow[0]+s*.7,elbow[1]+.4,elbow[2]-.8],[wrist[0]+s*.5,wrist[1]+.3,wrist[2]-.2],[tip[0],tip[1]+.3,tip[2]-.3]],.09,A.rubber,30,6);
  }

  // --- Propellant tanks: squat vertical drums with flat decks, ribbed bands and inset panels, plus slim lattice masts ---
  // (Shape taken from the base of THE BLUE DESTINY stage 1-4 in the official setting book: wide low cylinders with panelled
  // sides and flat tops, thin scaffold towers between them. See docs/design/2026-12-06-supply-station.md.)
  const drum=(cx,cz,R,Hh,mat)=>{
   cyl(R+.5,R+.6,.7,A.concrete,[cx,.55,cz],null,20,[3,.4]);
   cyl(R,R,Hh,mat,[cx,.9+Hh/2,cz],null,24,[4,Hh/3]);
   cyl(R+.14,R+.14,.28,A.steelDark,[cx,.9+.28,cz],null,24);cyl(R+.14,R+.14,.28,A.steelDark,[cx,.9+Hh-.2,cz],null,24);
   cyl(R+.1,R+.1,.2,A.steelDark,[cx,.9+Hh*.5,cz],null,24);
   cyl(R+.05,R-.15,.45,A.steelLight,[cx,.9+Hh+.2,cz],null,24);
   cyl(R-.3,R-.3,.12,A.steelDark,[cx,.9+Hh+.46,cz],null,24);
   // Inset panels in two rows around the shell, alternating light and dark.
   const n=Math.round(R*5);for(let row=0;row<2;row++)for(let i=0;i<n;i++){const a=(i+row*.5)/n*Math.PI*2,py=.9+Hh*(row?.72:.3),pw=1.25,ph=Hh*.2;
    bx(pw,ph,.16,(i+row)%3?A.steelLight:A.steelDark,[cx+Math.sin(a)*(R+.04),py,cz+Math.cos(a)*(R+.04)],[0,a,0])}
   // Roof hatch, vent stack and a safety rail around the deck.
   cyl(.7,.7,.25,A.steelDark,[cx+R*.35,.9+Hh+.65,cz+R*.2],null,12);cyl(.18,.18,1.6,A.steelDark,[cx-R*.35,.9+Hh+1.4,cz-R*.2],null,8);cyl(.3,.3,.15,A.paintRed,[cx-R*.35,.9+Hh+2.2,cz-R*.2],null,8);
   for(let i=0;i<14;i++){const a=i/14*Math.PI*2,x1=cx+Math.sin(a)*(R-.35),z1=cz+Math.cos(a)*(R-.35);link([x1,.9+Hh+.5,z1],[x1,.9+Hh+1.5,z1],.04,A.steelLight,4)}
   tube(Array.from({length:15},(_,i)=>{const a=i/14*Math.PI*2;return[cx+Math.sin(a)*(R-.35),.9+Hh+1.5,cz+Math.cos(a)*(R-.35)]}),.04,A.steelLight,28,4);
   // Ladder up the shell and a pipe off the lower side.
   const la=Math.PI*.5*(cx>0?1:-1)*-1;
   for(const k of [-.28,.28])link([cx+Math.sin(la)*(R+.35)+k,.9,cz+Math.cos(la)*(R+.35)],[cx+Math.sin(la)*(R+.35)+k,.9+Hh+.9,cz+Math.cos(la)*(R+.35)],.04,A.steelLight,4);
   for(let i=0;i<Math.floor(Hh/.45);i++)link([cx+Math.sin(la)*(R+.35)-.28,1.1+i*.45,cz+Math.cos(la)*(R+.35)],[cx+Math.sin(la)*(R+.35)+.28,1.1+i*.45,cz+Math.cos(la)*(R+.35)],.025,A.steelLight,4);
  };
  const mast=(mx,mz,Hm)=>{const k=.85,c=[[-1,-1],[1,-1],[1,1],[-1,1]],at=(q,y)=>[mx+q[0]*k*(1-y/Hm*.35),y,mz+q[1]*k*(1-y/Hm*.35)];
   for(const q of c)link(at(q,0),at(q,Hm),.07,A.steel,5);
   for(let y=0;y<Hm;y+=2.4){for(let i=0;i<4;i++){link(at(c[i],y),at(c[(i+1)%4],y),.045,A.steelDark,4);link(at(c[i],y),at(c[(i+1)%4],y+2.4),.035,A.steelDark,4)}}
   bx(1.4,.2,1.4,A.steelDark,[mx,Hm+.1,mz]);sph(.14,A.amber,[mx,Hm+.4,mz])};
  for(const s of [-1,1]){
   drum(s*16,-5.5,3,6.5,A.tank);drum(s*15.5,3.2,2.3,4.8,A.tank);
   mast(s*12.6,-10,12);mast(s*12.2,.3,9);
   // Deck-level pipe bridge between the two drums and a header running down to the pad edge with a valve wheel.
   link([s*16,6.5,-2.4],[s*15.5,5.2,.9],.2,A.steelDark,8);
   link([s*15.5,1.6,3.2+2.3],[s*15.5,.9,3.2+3.4],.2,A.steelDark,8);link([s*15.5,.9,3.2+3.4],[s*11.8,.9,3.2+3.4],.2,A.steelDark,8);
   add(new T.TorusGeometry(.4,.06,6,14),A.paintRed,[s*13.6,1.55,3.2+3.4],[0,Math.PI/2,0]);link([s*13.6,.9,3.2+3.4],[s*13.6,1.5,3.2+3.4],.06,A.steelLight,4);
   for(const fx of [12.6,14.8])cyl(.3,.3,.14,A.steelLight,[s*fx,.9,3.2+3.4],[0,0,Math.PI/2],10);
   tube([[s*11.8,.8,6.6],[s*10.7,.6,7.8],[s*9.4,.5,8.8],[s*8.2,.5,9.1]],.16,A.rubber,20,7);
  }

  // --- Containers (corrugated, stacked, one open), ammo crates and the missile rack ---
  const container=(mat,x,y,z,ry,open)=>{const w=6.1,h=2.6,d=2.5;bx(w,h,d,mat,[x,y,z],[0,ry,0],[w/2,1]);
   for(let i=0;i<4;i++){const ox=(i<2?-1:1)*(w/2-.1),oz=(i%2?-1:1)*(d/2-.1);cyl(.1,.1,h,A.steelDark,[x+Math.cos(ry)*ox+Math.sin(ry)*oz,y,z-Math.sin(ry)*ox+Math.cos(ry)*oz],null,6)}
   const endX=w/2+.03,dx=Math.cos(ry),dz=-Math.sin(ry);
   if(open){bx(.08,h-.2,d/2-.05,A.steelDark,[x+dx*(endX+.9),y,z+dz*(endX+.9)+Math.cos(ry)*.6],[0,ry+1.2,0]);bx(.12,h-.3,d-.3,A.rubber,[x+dx*(endX-.1),y,z+dz*(endX-.1)],[0,ry,0])}
   else for(const k of [-.45,.45])link([x+dx*endX-Math.sin(ry)*0+dz*0,y-h*.42,z+dz*endX+Math.cos(ry)*k],[x+dx*endX,y+h*.42,z+dz*endX+Math.cos(ry)*k],.035,A.steelDark,4)};
  container(A.containerA,-14.5,1.55,9.6,.12,false);container(A.containerB,-14.2,4.15,9.2,-.05,false);container(A.containerC,-14.5,1.55,13.4,-.08,true);
  container(A.containerB,14.4,1.55,15,3.2,false);
  for(let i=0;i<3;i++)for(let j=0;j<2;j++)bx(1.3,.9,2.2,A.olive,[-11.2+i*1.45,.9+j*.95,1.5],[0,.05*i,0],[1,1]);
  for(let i=0;i<3;i++)bx(1.35,.12,2.25,A.steelDark,[-11.2+i*1.45,1.4,1.5]);
  // Missile rack: frame, two tiers of three missiles with nose cones, fins and a red band.
  const rx=14.6,rz=10;for(const dx of [-2.3,2.3])for(const dz of [-1.1,1.1])link([rx+dx,0,rz+dz],[rx+dx,3.4,rz+dz],.1,A.steel,6);
  for(const y of [1.2,2.6])for(const dz of [-1.1,1.1])link([rx-2.3,y,rz+dz],[rx+2.3,y,rz+dz],.1,A.steel,6);
  for(const y of [1.5,2.9])for(const k of [-1,0,1]){const mz=rz+k*.8;cyl(.28,.28,4.1,A.olive,[rx,y,mz],[0,0,Math.PI/2],10);cyl(0,.28,.9,A.steelLight,[rx+2.5,y,mz],[0,0,-Math.PI/2],10);cyl(.29,.29,.25,A.paintRed,[rx+1.1,y,mz],[0,0,Math.PI/2],10);
   for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5])bx(.7,.04,.4,A.steelDark,[rx-1.7,y+Math.sin(a)*.3,mz+Math.cos(a)*.3],[a,0,0])}

  // --- Control shed with pitched roof, door, lit windows, air units and an antenna mast ---
  const sx=0,sz=-17,SW=8.6,SD=5.2,SH=3.3;
  bx(SW,SH,SD,A.steel,[sx,SH/2+.2,sz],null,[3,1.2]);bx(SW+.3,.35,SD+.3,A.concrete,[sx,.3,sz]);
  const roof=new T.BufferGeometry(),hw=SW/2+.5,hd=SD/2+.5,y0=SH+.2,y1=SH+1.5;
  const rp=[[-hw,y0,-hd],[hw,y0,-hd],[hw,y0,hd],[-hw,y0,hd],[-hw,y1,0],[hw,y1,0]];
  const ri=[[0,1,5],[0,5,4],[3,5,2],[3,4,5],[2,5,1],[2,1,0],[0,4,3],[0,3,2],[1,2,5]];
  // Only the two slopes and gables matter visually; build them as a list of triangles.
  const tris=[[3,2,5],[3,5,4],[0,4,5],[0,5,1],[0,3,4],[1,5,2]],pos=[],uvs=[];
  for(const t of tris)for(const k of t){pos.push(...rp[k]);uvs.push(rp[k][0]/4,rp[k][2]/4)}
  roof.setAttribute('position',new T.Float32BufferAttribute(pos,3));roof.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));roof.computeVertexNormals();add(roof,A.steelDark,[sx,0,sz]);
  bx(1.5,2.4,.12,A.steelDark,[sx-1.8,1.4,sz+SD/2+.07]);bx(.1,.5,.14,A.steelLight,[sx-1.3,1.4,sz+SD/2+.12]);
  for(const wx of [.8,2.6]){bx(1.5,1,.1,A.window,[sx+wx,2.1,sz+SD/2+.06]);bx(1.6,.1,.14,A.steelDark,[sx+wx,2.65,sz+SD/2+.08]);bx(1.6,.1,.14,A.steelDark,[sx+wx,1.55,sz+SD/2+.08])}
  bx(2.4,.9,1.1,A.steelLight,[sx+2.2,SH+.9,sz-1],null,[2,1]);cyl(.38,.38,.12,A.steelDark,[sx+1.8,SH+1.4,sz-1],null,12);cyl(.38,.38,.12,A.steelDark,[sx+2.7,SH+1.4,sz-1],null,12);
  link([sx+3.5,SH+1.4,sz-1.5],[sx+3.5,SH+7.4,sz-1.5],.07,A.steelDark,6);add(new T.SphereGeometry(.8,10,6,0,Math.PI*2,0,Math.PI/2),A.steelLight,[sx+3.5,SH+5.4,sz-1.5],[-1.1,.4,0],[1,.5,1]);sph(.2,A.amber,[sx+3.5,SH+7.5,sz-1.5]);
  // Cables from the shed to the nearest tower, laid along the pad edge.
  tube([[sx+1,.45,sz+SD/2+.2],[3,.4,-13],[7,.4,-11.4],[towerX-1.1,.5,towerZ+1.6]],.14,A.rubber,24,6);

  // --- Floodlight poles ---
  for(const [px,pz] of [[-12.2,5.6],[12.2,3]]){cyl(.16,.2,7,A.steelDark,[px,3.6,pz],null,8);bx(1.5,.7,.5,A.steelDark,[px,7.2,pz],[0,0,0]);for(let i=-1;i<=1;i++)bx(.4,.4,.08,A.lampGlow,[px+i*.45,7.2,pz+.28])}

  // --- Bake: one merged mesh per material ---
  for(const {mat,list} of Object.values(parts)){
   let n=0;for(const gm of list)n+=gm.attributes.position.count;
   const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;
   for(const gm of list){const c=gm.attributes.position.count;P.set(gm.attributes.position.array,o*3);if(gm.attributes.normal)N.set(gm.attributes.normal.array,o*3);if(gm.attributes.uv)U.set(gm.attributes.uv.array,o*2);o+=c;gm.dispose()}
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(P,3));geo.setAttribute('normal',new T.BufferAttribute(N,3));geo.setAttribute('uv',new T.BufferAttribute(U,2));
   const mesh=new T.Mesh(geo,mat);mesh.castShadow=mat!==A.oil;mesh.receiveShadow=true;mesh.name='Supply station '+(mat.name||'part');g.add(mesh);
  }
  // Animated parts the gameplay code drives: the capture ring and the emblem above the gantry.
  const ring=new T.Mesh(new T.RingGeometry(11.6,12,48),new T.MeshStandardMaterial({color:0x8fffd4,emissive:0x2f8a6c,emissiveIntensity:.6,transparent:true,opacity:.5,side:T.DoubleSide,depthWrite:false}));
  ring.rotation.x=-Math.PI/2;ring.position.y=.55;g.add(ring);
  const holo=new T.Group();holo.position.set(0,7.2,towerZ+3.2);
  const hm=new T.MeshStandardMaterial({color:0x000000,emissive:0xa4ffdc,emissiveIntensity:1.4,transparent:true,opacity:.95});
  holo.add(new T.Mesh(new T.BoxGeometry(2.2,.55,.55),hm),new T.Mesh(new T.BoxGeometry(.55,2.2,.55),hm),new T.Mesh(new T.TorusGeometry(1.7,.06,6,32),hm));
  g.add(holo);
  return{group:g,ring,holo};
 }
 root.SupplyStation={create};
})(window);
