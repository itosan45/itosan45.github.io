/* Missile bodies and their smoke (2026-10-30 user: "the missiles that fly out of the pods are barely visible, I want the Double Zeta Gundam's
   look: the launcher sits behind a lid that opens and the missiles are in plain view"). Before this, a missile in flight was a glowing cone
   1 m long with no smoke at all. Now a missile is a slim white round with a red band, a dark nose and four tail fins, as long as a rifle
   is tall so its shape reads on a phone, and it drags a wide white smoke ribbon. Each is one shared geometry (vertex colours, about 220
   triangles) plus one flame cone, and the ribbon is one small mesh per missile from a pool (a ring of samples laid out as a strip, so a
   whole salvo costs a few dozen draws and no per-puff objects). The pod's opening lid is in missile-pod.mjs / legion-rig.js.
   Reasoning and the references that were and were not confirmed: docs/design/2026-10-30-missile-design.md. */
(function(root){
 'use strict';
 const LENGTH=2.8,V=THREE.Vector3;
 let geometry=null,material=null,flameGeometry=null,flameMaterial=null,ribbonMaterial=null,triangles=0;
 const free=[],ribbons=[],tmp=new V(),dir=new V(),side=new V(),view=new V(),prev=new V(),next=new V();
 const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
 // --- the body: one geometry, painted with vertex colours (linear units), nose along +Y, centred on the middle of the round ---
 function build(){
  const R=.22,parts=[],WHITE=[.62,.64,.6],RED=[.5,.018,.012],DARK=[.03,.034,.04],GREY=[.13,.135,.15],FIN=[.2,.2,.22];
  // a part is placed along the axis (y), optionally pushed out and turned about it (the fins)
  const add=(g,color,y=0,turn=0,out=0)=>{const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();if(out)n.translate(out,0,0);if(turn)n.rotateY(turn);n.translate(0,y,0);parts.push({g:n,color})};
  add(new THREE.CylinderGeometry(R,R,1.7,12,1,true),WHITE,-.1);                    // main round
  add(new THREE.CylinderGeometry(R*1.04,R*1.04,.17,12,1,true),RED,.52);             // red band behind the nose
  add(new THREE.CylinderGeometry(R*1.04,R*1.04,.07,12,1,true),RED,-.5);              // thin band at the rear
  add(new THREE.CylinderGeometry(.045,R,.62,12),DARK,1.06);                          // blunt dark nose
  add(new THREE.CylinderGeometry(R*.97,R*.97,.3,12,1,true),GREY,-1.1);               // tail section
  add(new THREE.CylinderGeometry(R*.76,R*.9,.14,12),[.01,.01,.012],-1.33);           // nozzle
  // four swept tail fins (a flat trapezoid, thickness along z), standing out from the round
  const fin=new THREE.Shape();fin.moveTo(0,.24);fin.lineTo(.34,-.04);fin.lineTo(.34,-.24);fin.lineTo(0,-.24);fin.closePath();
  for(let i=0;i<4;i++)add(new THREE.ExtrudeGeometry(fin,{depth:.04,bevelEnabled:false}).translate(0,0,-.02),FIN,-1.02,i*Math.PI/2,R*.9);
  let n=0;for(const p of parts)n+=p.g.attributes.position.count;
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3);let o=0;
  for(const p of parts){const a=p.g.attributes;for(let k=0;k<a.position.count;k++,o++){pos[o*3]=a.position.getX(k);pos[o*3+1]=a.position.getY(k);pos[o*3+2]=a.position.getZ(k);nor[o*3]=a.normal.getX(k);nor[o*3+1]=a.normal.getY(k);nor[o*3+2]=a.normal.getZ(k);col[o*3]=p.color[0];col[o*3+1]=p.color[1];col[o*3+2]=p.color[2]}p.g.dispose()}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.computeBoundingSphere();triangles=n/3;return g}
 function prepare(){
  if(geometry)return;
  geometry=build();
  material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.15,emissive:0x2a2a2a});
  flameGeometry=new THREE.ConeGeometry(.17,.8,7).rotateX(Math.PI).translate(0,-.4,0);
  flameMaterial=new THREE.MeshBasicMaterial({color:0xffc477,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  ribbonMaterial=new THREE.MeshBasicMaterial({map:softEdge(),vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide});
 }
 // a soft-edged smoke profile across the strip (bright in the middle, a few lumps, nothing at the edges)
 function softEdge(){const c=document.createElement('canvas');c.width=64;c.height=32;const x=c.getContext('2d'),img=x.createImageData(64,32);for(let j=0;j<32;j++)for(let i=0;i<64;i++){const u=Math.abs(i/31.5-1),lump=.82+.18*Math.sin(j*1.7+i*.35)*Math.sin(i*.21+j*.9),a=Math.pow(Math.max(0,1-u*u),1.3)*lump;const k=(j*64+i)*4;img.data[k]=img.data[k+1]=img.data[k+2]=255;img.data[k+3]=Math.round(255*Math.min(1,a))}x.putImageData(img,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
 function load(){prepare();return Promise.resolve()}
 // wi 6 = launcher, 7 = pod; `length` (metres) overrides the size (the bosses scale the legacy 1.5 m round up themselves)
 function acquire(wi,length){
  prepare();
  let g=free.pop();
  if(!g){g=new THREE.Group();const body=new THREE.Mesh(geometry,material),flame=new THREE.Mesh(flameGeometry,flameMaterial);body.castShadow=body.receiveShadow=false;flame.position.y=-1.4;flame.renderOrder=4;g.add(body,flame);g.userData={missileVisual:true,body,flame,version:'zz-round',bodyLength:1.5,ribbon:null,clock:0}}
  const len=length||(wi===6?1.5:.9);g.userData.bodyLength=len;g.userData.ribbon=null;g.userData.clock=0;g.scale.setScalar(len/LENGTH);g.quaternion.identity();g.visible=true;return g;
 }
 // Returns true when the group was one of ours (so callers can skip their own disposal).
 function release(g){
  if(!g?.userData?.missileVisual)return false;
  endRibbon(g);g.removeFromParent();g.visible=false;if(free.length<40)free.push(g);return true;
 }
 // --- smoke ribbon: samples of the tail position, drawn as a camera-facing strip that widens and fades with age ---
 // 2026-11-21 (board task 2): longer and slower to fade. The sample ring now covers the whole life (n x every >= life; before, 30 x .05 s
 // cut a 1.8 s trail at 1.5 s), the far end spreads wider, and the first tenth of a second glows hot orange at the nozzle.
 const config=()=>coarseDeviceGlobal?{n:26,life:1.8,every:.07,width:.5,max:8}:{n:46,life:2.6,every:.057,width:.6,max:16};
 function makeRibbon(n){
  const g=new THREE.BufferGeometry(),idx=[];g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*2*3),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(n*2*4),4));
  const uv=new Float32Array(n*2*2);for(let i=0;i<n;i++){uv[i*4]=0;uv[i*4+1]=i%2;uv[i*4+2]=1;uv[i*4+3]=i%2}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  for(let i=0;i<n-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}g.setIndex(idx);g.setDrawRange(0,0);
  const mesh=new THREE.Mesh(g,ribbonMaterial);mesh.frustumCulled=false;mesh.renderOrder=3;
  return {mesh,n,p:new Float32Array(n*3),age:new Float32Array(n),count:0,clock:0,active:false,ghost:false,width:.6,life:1.6}
 }
 function takeRibbon(width){
  const c=config();let r=ribbons.find(r=>!r.active&&!r.ghost&&r.n===c.n);
  if(!r){if(ribbons.length<c.max){r=makeRibbon(c.n);ribbons.push(r)}else{r=ribbons.filter(r=>r.ghost).sort((a,b)=>b.age[0]-a.age[0])[0];if(!r)return null}}
  if(!r.mesh.parent&&typeof scene!=='undefined')scene.add(r.mesh);
  r.count=0;r.clock=0;r.active=true;r.ghost=false;r.width=width*c.width;r.life=c.life;r.every=c.every;r.mesh.visible=true;r.mesh.geometry.setDrawRange(0,0);return r;
 }
 function endRibbon(g){const r=g.userData.ribbon;if(r){r.active=false;r.ghost=r.count>1;if(!r.ghost){r.mesh.visible=false}}g.userData.ribbon=null}
 // Call once per frame for each flying missile (shot.m is the group). The tail position is sampled at a fixed rate.
 function trail(shot,dt){
  const g=shot.m,u=g?.userData;if(!u?.missileVisual)return;
  prepare();u.clock+=dt;u.flame.scale.y=1+.3*Math.sin(u.clock*55);
  if(typeof isSpace==='function'&&isSpace())return;
  let r=u.ribbon;if(!r){r=u.ribbon=takeRibbon(u.bodyLength);if(!r)return}
  r.clock+=dt;if(r.count>0&&r.clock<r.every)return;r.clock=0;
  tmp.set(0,-1,0).applyQuaternion(g.quaternion).multiplyScalar(u.bodyLength*.5).add(g.position);
  if(r.count>=r.n){r.p.copyWithin(0,3);r.age.copyWithin(0,1);r.count=r.n-1}
  r.p[r.count*3]=tmp.x;r.p[r.count*3+1]=tmp.y;r.p[r.count*3+2]=tmp.z;r.age[r.count]=0;r.count++;
 }
 // Ages every ribbon and rebuilds its strip. Call once per frame (the main loop).
 function tick(dt){
  if(!ribbons.length)return;
  const cam=typeof camera!=='undefined'?camera.position:null;
  for(const r of ribbons){
   if(!r.active&&!r.ghost)continue;
   for(let i=0;i<r.count;i++)r.age[i]+=dt;
   while(r.count>0&&r.age[0]>r.life){r.p.copyWithin(0,3);r.age.copyWithin(0,1);r.count--}
   if(r.count<2){if(!r.active){r.ghost=false;r.mesh.visible=false}r.mesh.geometry.setDrawRange(0,0);continue}
   const pa=r.mesh.geometry.attributes.position,ca=r.mesh.geometry.attributes.color;
   for(let i=0;i<r.count;i++){
    const a=Math.max(0,i-1),b=Math.min(r.count-1,i+1);
    prev.set(r.p[a*3],r.p[a*3+1],r.p[a*3+2]);next.set(r.p[b*3],r.p[b*3+1],r.p[b*3+2]);dir.subVectors(next,prev);
    const k=r.age[i]/r.life,rise=r.age[i]*.7;
    tmp.set(r.p[i*3],r.p[i*3+1]+rise,r.p[i*3+2]);
    if(cam){view.subVectors(cam,tmp);side.crossVectors(dir,view)}else side.set(1,0,0);
    if(side.lengthSq()<1e-8)side.set(0,1,0);side.normalize();
    // thin right behind the missile, wide and soft as it ages
    const w=r.width*(.2+1.25*Math.pow(smooth(k*1.3),.85)),alpha=.9*(1-Math.pow(k,1.7))*smooth(r.age[i]*14),shade=.97-.24*k,hot=Math.max(0,1-r.age[i]/.12);
    pa.setXYZ(i*2,tmp.x+side.x*w,tmp.y+side.y*w,tmp.z+side.z*w);pa.setXYZ(i*2+1,tmp.x-side.x*w,tmp.y-side.y*w,tmp.z-side.z*w);
    const cr=shade+.03*hot,cg=shade-.35*hot,cb=shade+.02-.6*hot;ca.setXYZW(i*2,cr,cg,cb,alpha);ca.setXYZW(i*2+1,cr,cg,cb,alpha);
   }
   pa.needsUpdate=ca.needsUpdate=true;r.mesh.geometry.setDrawRange(0,(r.count-1)*6);
  }
 }
 // Drop every ribbon and cached round (a stage reset removes the scene's contents).
 function clear(){for(const r of ribbons){r.active=r.ghost=false;r.count=0;r.mesh.visible=false;r.mesh.geometry.setDrawRange(0,0)}}
 // A missile leaves its cell slowly and picks up speed over its first second, so its shape can be seen against the sky before it streaks away.
 const launchFactor=age=>.2+.8*smooth(age/.8);
 root.MissileVisuals={load,acquire,release,trail,tick,clear,launchFactor,state:()=>({status:'ready',triangles,cached:free.length,ribbons:ribbons.filter(r=>r.active||r.ghost).length,pooled:ribbons.length})};
})(window);
