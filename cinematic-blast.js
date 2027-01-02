/* Realistic blasts for event movies and the clear finale (2026-10-31 user: the explosions in the event movies and at the clear should be realistic and powerful;
   play-time effects may stay light). One shared pool of instanced meshes, a handful of draw calls:
   - ragged fireballs (noise-carved, soft-edged shaders) that cool white -> orange -> red -> black
   - a white flash, a glow on the ground, a shockwave ring and a dark scorch mark
   - rolling smoke that rises and darkens, tumbling debris that falls and settles, streaking sparks
   `draw(slot,age,center,opts)` is stateless (scrubbable, for scripted scenes); `spawn/tick` keep time themselves (for the clear finale). No lights are added. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CinematicBlast=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const clamp=n=>Math.max(0,Math.min(1,n)),ease=n=>{n=clamp(n);return n*n*(3-2*n)};
 const STOPS=[[1,.96,.74],[1,.6,.18],[.5,.1,.02],[0,0,0]];
 function fireColor(n,out){const f=clamp(n)*3,k=Math.min(2,Math.floor(f)),m=f-k,A=STOPS[k],B=STOPS[k+1];out[0]=A[0]+(B[0]-A[0])*m;out[1]=A[1]+(B[1]-A[1])*m;out[2]=A[2]+(B[2]-A[2])*m;return out}
 const rand=(seed,j)=>{const x=Math.sin(seed*127.1+j*311.7+j*j*.37)*43758.5453;return x-Math.floor(x)};
 const NOISE='float bh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float bn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z);}';
 const VERTEX='attribute vec3 bTint;attribute vec2 bData;varying vec3 vTint;varying vec2 vData;varying vec3 vN;varying vec3 vView;varying vec3 vObj;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix*instanceMatrix)*normalize(position));vView=cameraPosition-w.xyz;vObj=position;vTint=bTint;vData=bData;gl_Position=projectionMatrix*viewMatrix*w;}';
 const HEAD='varying vec3 vTint;varying vec2 vData;varying vec3 vN;varying vec3 vView;varying vec3 vObj;'+NOISE;
 const FIRE=HEAD+'void main(){float face=max(0.,dot(normalize(vN),normalize(vView)));float n=bn(vObj*2.6+vData.y*7.3)*.62+bn(vObj*6.1+vData.y*3.1)*.38;float a=vData.x*pow(face,.9)*smoothstep(.16,.58,n+face*.5);vec3 c=mix(vTint,vec3(1.,.93,.66),pow(face,3.)*.55*vData.x);gl_FragColor=vec4(c*(.75+n*.5),a);}';
 const SMOKE=HEAD+'void main(){float face=max(0.,dot(normalize(vN),normalize(vView)));float n=bn(vObj*2.2+vData.y*5.7)*.6+bn(vObj*5.3+vData.y*2.3)*.4;float a=vData.x*pow(face,.7)*smoothstep(.34,.66,n+face*.4);float lit=.55+.45*(normalize(vN).y*.5+.5);gl_FragColor=vec4(vTint*lit*(.7+n*.6),a);}';
 const DISC=mode=>HEAD+'void main(){float r=length(vObj.xz);if(r>1.)discard;float a=vData.x*'+(mode===0?'pow(1.-r,2.)':mode===1?'smoothstep(.7,.9,r)*(1.-smoothstep(.94,1.,r))':'(1.-smoothstep(.55,1.,r))*(.55+bn(vec3(vObj.xz*5.,vData.y))*.5)')+';gl_FragColor=vec4(vTint,a);}';
 // With the effect art (explosion-sprites.js, 2026-10-31 user: make the event-movie and finale blasts match the in-game ones): fireballs, flashes and smoke
 // become camera-facing quads cut from the same image atlas, keeping this module's timeline (positions, sizes, colours, alpha) exactly as before.
 const BILLBOARD=cell=>'attribute vec3 bTint;attribute vec2 bData;varying vec3 vTint;varying vec2 vData;varying vec2 vUv;varying float vNear;void main(){vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float sx=length(instanceMatrix[0].xyz),sy=length(instanceMatrix[1].xyz);vNear=smoothstep(sx*.3,sx*1.2+.5,-c.z);float r=fract(bData.y*.6180339)*6.2832;vec2 p=mat2(cos(r),sin(r),-sin(r),cos(r))*position.xy;c.xy+=p*vec2(sx,sy);'+cell+'vUv=(vec2(mod(cell,4.),3.-floor(cell/4.))+uv)/4.;vTint=bTint;vData=bData;gl_Position=projectionMatrix*c;}';
 const CELL={fire:'float cell=floor(fract(bData.y*.7311)*1.999);',flash:'float cell=0.;',smoke:'float k=floor(fract(bData.y*.513)*6.999);float cell=k<6.?4.+k:15.;'};
 // The fire image is a loose, cloudy puff (low average opacity), so it is drawn denser than its alpha; a flash at a cut is never faded for being close to the camera.
 const ART_FIRE=near=>'uniform sampler2D map;varying vec3 vTint;varying vec2 vData;varying vec2 vUv;varying float vNear;void main(){vec4 t=texture2D(map,vUv);float a=min(1.,t.a*vData.x*1.9'+(near?'*vNear':'')+');if(a<.004)discard;gl_FragColor=vec4(vTint*(.5+.9*t.r),a);}';
 const ART_SMOKE='uniform sampler2D map;varying vec3 vTint;varying vec2 vData;varying vec2 vUv;varying float vNear;void main(){vec4 t=texture2D(map,vUv);float a=t.a*vData.x*1.9*vNear;if(a<.004)discard;gl_FragColor=vec4(vTint*(.8+1.*t.r),min(1.,a));}';
 function create(T,{slots=3,coarse=false,map=null}={}){
  const NF=coarse?7:10,NS=coarse?3:5,ND=coarse?6:10,NP=coarse?8:14,life=3.4,root=new T.Group(),dummy=new T.Object3D(),zero=new T.Matrix4().makeScale(0,0,0),up=new T.Vector3(0,1,0),zAxis=new T.Vector3(0,0,1),col=[0,0,0],tmp=new T.Vector3(),tmp2=new T.Vector3();root.name='cinematic-blast';
  const shaded=(geometry,count,fragment,{additive=true,flat=false,art=null}={})=>{if(art)geometry=new T.PlaneGeometry(art==='flash'?2.4:2.8,art==='flash'?2.4:2.8);if(flat)geometry.rotateX(-Math.PI/2);geometry.setAttribute('bTint',new T.InstancedBufferAttribute(new Float32Array(count*3),3));geometry.setAttribute('bData',new T.InstancedBufferAttribute(new Float32Array(count*2),2));
   const material=art?new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,blending:additive?T.AdditiveBlending:T.NormalBlending,uniforms:{map:{value:map}},vertexShader:BILLBOARD(CELL[art]),fragmentShader:additive?ART_FIRE(art!=='flash'):ART_SMOKE})
    :new T.ShaderMaterial({transparent:true,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending,vertexShader:VERTEX,fragmentShader:fragment}),mesh=new T.InstancedMesh(geometry,material,count);mesh.frustumCulled=false;mesh.visible=false;for(let i=0;i<count;i++)mesh.setMatrixAt(i,zero);root.add(mesh);return mesh};
  const art=k=>map?k:null,fire=shaded(new T.IcosahedronGeometry(1,2),slots*NF,FIRE,{art:art('fire')}),flash=shaded(new T.IcosahedronGeometry(1,2),slots,FIRE,{art:art('flash')}),smoke=shaded(new T.IcosahedronGeometry(1,2),slots*NS,SMOKE,{additive:false,art:art('smoke')}),
   glow=shaded(new T.CircleGeometry(1,28),slots,DISC(0),{flat:true}),ring=shaded(new T.CircleGeometry(1,40),slots,DISC(1),{flat:true}),scorch=shaded(new T.CircleGeometry(1,28),slots,DISC(2),{additive:false,flat:true});
  const debris=new T.InstancedMesh(new T.BoxGeometry(.5,.32,.42),new T.MeshBasicMaterial({color:0xffffff}),slots*ND),sparks=new T.InstancedMesh(new T.BoxGeometry(.16,.16,1),new T.MeshBasicMaterial({color:0xffffff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}),slots*NP);
  for(const m of [debris,sparks]){m.frustumCulled=false;m.visible=false;for(let i=0;i<m.count;i++){m.setMatrixAt(i,zero);m.setColorAt(i,new T.Color(m===debris?0x25272a:0xffc070))}root.add(m)}
  const meshes=[fire,smoke,glow,ring,scorch,debris,sparks,flash],state=Array.from({length:slots},()=>null);
  function put(mesh,i,position,scale,r,g,b,alpha,seed,rx=0,ry=0){dummy.position.copy(position);dummy.rotation.set(rx,ry,0);dummy.scale.set(scale[0],scale[1],scale[2]);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);const t=mesh.geometry.attributes.bTint,d=mesh.geometry.attributes.bData;t.setXYZ(i,r,g,b);d.setXY(i,alpha,seed)}
  function hide(mesh,i){mesh.setMatrixAt(i,zero)}
  /* slot: 0..slots-1; age: seconds since the blast; center: world position of the hull; opts: scale (1 = one machine), space (no ground, no gravity), ground (floor height), seed. */
  function draw(slot,age,center,{scale=1,space=false,ground=0,seed=slot+1}={}){
   const k=scale,gravity=space?0:26*Math.sqrt(k);
   for(let j=0;j<NF;j++){const i=slot*NF+j;
    if(j===NF-1){if(age<0||age>.32){hide(fire,i);continue}const p=age/.32,s=k*(1.5+age*8);put(fire,i,center,[s,s,s],1,.95,.78,(1-p)*.95,seed);continue}
    const n=(age-j*.045)/1.15;if(n<=0||n>1){hide(fire,i);continue}
    const dx=rand(seed,j)-.5,dy=rand(seed,j+9)*.7,dz=rand(seed,j+19)-.5,len=Math.hypot(dx,dy,dz)||1,reach=(.35+rand(seed,j+3))*3.4*k*ease(n*2.6),rise=n*2.4*k;
    tmp.set(center.x+dx/len*reach,center.y+dy/len*reach+rise,center.z+dz/len*reach);
    const size=k*(1.5+rand(seed,j+5)*1.5)*Math.min(1,.22+n*1.9)*(1-ease((n-.55)/.45)*.75);fireColor(n*(.8+rand(seed,j+7)*.3),col);put(fire,i,tmp,[size,size*.92,size],col[0],col[1],col[2],(1-n*n*n)*.95,seed+j,j,j*.7)}
   for(let j=0;j<NS;j++){const i=slot*NS+j,n=(age-.45-j*.1)/2.6;if(n<=0||n>1){hide(smoke,i);continue}
    const dx=(rand(seed,j+30)-.5)*6*k,dz=(rand(seed,j+40)-.5)*6*k,size=k*(1.5+rand(seed,j+2)*1.3)*(.45+n*1.7),dark=.3-n*.14;
    tmp.set(center.x+dx*n,center.y+1+n*(space?1.5:5.2)*k*.85,center.z+dz*n);put(smoke,i,tmp,[size,size*.85,size],dark,dark,dark+.01,.42*Math.min(1,n*6)*(1-n*n),seed+j*1.7,j*.5,j)}
   for(let j=0;j<ND;j++){const i=slot*ND+j;if(age<0||age>3){hide(debris,i);continue}
    const ang=j*2.399+seed,speed=(8+rand(seed,j+60)*16)*Math.sqrt(k),vy=(10+rand(seed,j+70)*18)*Math.sqrt(k),size=(.5+rand(seed,j+80)*.8)*Math.sqrt(k),land=space?9:(vy+Math.sqrt(vy*vy+2*gravity*Math.max(0,center.y-ground)))/gravity,t=Math.min(age,land);
    tmp.set(center.x+Math.cos(ang)*speed*t,space?center.y+vy*.3*age:Math.max(ground+size*.3,center.y+vy*t-.5*gravity*t*t),center.z+Math.sin(ang)*speed*t);const fade=age>2.6?clamp((3-age)/.4):1;
    dummy.position.copy(tmp);dummy.rotation.set(Math.min(age,land)*(5+j),Math.min(age,land)*(3+j*.6),0);dummy.scale.setScalar(size*fade);dummy.updateMatrix();debris.setMatrixAt(i,dummy.matrix)}
   for(let j=0;j<NP;j++){const i=slot*NP+j;const n=(age-rand(seed,j+90)*.08)/(.55+rand(seed,j+100)*.8);if(n<=0||n>1){hide(sparks,i);continue}
    const ang=j*2.399*1.7+seed,pitch=(rand(seed,j+110)-.2)*1.2,speed=(22+rand(seed,j+120)*34)*Math.sqrt(k),t=n*(.55+rand(seed,j+100)*.8);
    tmp.set(center.x+Math.cos(ang)*Math.cos(pitch)*speed*t,center.y+Math.sin(pitch)*speed*t-.5*gravity*.6*t*t,center.z+Math.sin(ang)*Math.cos(pitch)*speed*t);
    tmp2.set(Math.cos(ang)*Math.cos(pitch)*speed,Math.sin(pitch)*speed-gravity*.6*t,Math.sin(ang)*Math.cos(pitch)*speed).normalize();dummy.position.copy(tmp);dummy.quaternion.setFromUnitVectors(zAxis,tmp2);const len=(1.6+rand(seed,j+130)*2.2)*(1-n)*Math.sqrt(k);dummy.scale.set(1,1,len);dummy.updateMatrix();sparks.setMatrixAt(i,dummy.matrix)}
   const ringCenter=tmp.set(center.x,ground+.2,center.z);
   if(space||age<0||age>.95){hide(glow,slot);hide(ring,slot)}else{const p=age/.9,g=k*(9+age*16);put(glow,slot,ringCenter,[g,g,g],1,.5,.16,(1-p)*.75,seed);const r=k*(2+34*(1-Math.pow(1-clamp(p),2)));put(ring,slot,ringCenter,[r,r,r],1,.86,.62,(1-clamp(p))*.7,seed)}
   if(space||age<.1||age>life)hide(scorch,slot);else{const fade=age>life-.8?(life-age)/.8:1;const r=k*7.5;put(scorch,slot,tmp.set(center.x,ground+.12,center.z),[r,r,r],.03,.03,.035,.55*Math.min(1,(age-.1)*3)*fade,seed)}
  }
  function flush(force=false){let any=force;for(const m of meshes){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;if(m.geometry.attributes.bTint){m.geometry.attributes.bTint.needsUpdate=true;m.geometry.attributes.bData.needsUpdate=true}}
   for(const s of state)if(s)any=true;for(const m of meshes)m.visible=any;return any}
  function clearSlot(slot){for(const [m,n] of [[fire,NF],[smoke,NS],[debris,ND],[sparks,NP]])for(let j=0;j<n;j++)hide(m,slot*n+j);for(const m of [glow,ring,scorch,flash])hide(m,slot)}
  // A soft white flash at a cut or a hit (before the machine goes up).
  function flashAt(slot,center,size,alpha,seed=slot+3){put(flash,slot,center,[size,size*.9,size],1,.93,.72,alpha,seed)}
  // A soft puff of dust or smoke (one of the slot's smoke instances), for footfalls, launches and landings.
  function puff(slot,j,center,size,alpha,shade=[.42,.37,.3],seed=slot*7+j){put(smoke,slot*NS+(j%NS),center,[size,size*.7,size],shade[0],shade[1],shade[2],alpha,seed,j*.7,j)}
  return {root,slots,life,meshes,draw,flush,flashAt,puff,
   hideAll(){for(let s=0;s<slots;s++)clearSlot(s);for(const m of meshes)m.visible=false;state.fill(null);flush()},
   // Self-timed blasts for the clear finale. delay: seconds before it starts. Returns the slot used.
   spawn(center,opts={}){let slot=state.findIndex(s=>!s);if(slot<0){let oldest=0;for(let s=1;s<slots;s++)if(state[s].age>state[oldest].age)oldest=s;slot=oldest;clearSlot(slot)}state[slot]={center:center.clone(),opts,age:-(opts.delay||0)};return slot},
   tick(dt){for(let s=0;s<slots;s++){const b=state[s];if(!b)continue;b.age+=dt;if(b.age>life){state[s]=null;clearSlot(s);continue}if(b.age>=0)draw(s,b.age,b.center,b.opts)}flush()},
   // True while a fireball is still burning (smoke and debris may carry on).
   active(){return state.some(s=>s&&s.age<1.45)},busy(){return state.some(Boolean)},
   dispose(){root.removeFromParent();for(const m of meshes){m.geometry.dispose();m.material.dispose()}}};
 }
 return {create,fireColor,rand};
});
