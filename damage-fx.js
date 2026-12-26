/* Lingering damage on robots (2026-10-26 user): a crushed head or a lost arm keeps smoking and throwing crackling
   sparks while the robot fights on; a hull below a quarter of its armour smokes from the torso. Two instanced draws
   (smoke, sparks) serve every robot; only the nearest emitters to the camera run, so the cost stays flat. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DamageFx=api})(globalThis,function(){
 'use strict';
 const PARTS=['head','left','right'];
 // Emitters wanted for a unit: broken limbs, plus the torso once the hull is badly hurt.
 function emitters(u){const out=[];if(!u||u.dead||u.fx||!u.parts)return out;for(const k of PARTS)if(u.parts[k]&&u.parts[k].hp<=0)out.push(k);if(u.max&&u.hp/u.max<.25)out.push('torso');return out}
 function create(T,scene,{coarse=false,random=Math.random}={}){
  const caps=coarse?{smoke:44,spark:96,emitters:6}:{smoke:88,spark:200,emitters:10},banks={};
  for(const kind of ['smoke','spark']){
   const geometry=kind==='smoke'?new T.IcosahedronGeometry(1,1):new T.BoxGeometry(.07,.07,1),alpha=new T.InstancedBufferAttribute(new Float32Array(caps[kind]),1),tint=new T.InstancedBufferAttribute(new Float32Array(caps[kind]*3),3);
   geometry.setAttribute('fxAlpha',alpha);geometry.setAttribute('fxTint',tint);
   const material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:kind==='smoke'?T.NormalBlending:T.AdditiveBlending,
    vertexShader:'attribute float fxAlpha; attribute vec3 fxTint; varying float vA; varying vec3 vT; void main(){vA=fxAlpha;vT=fxTint;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying float vA; varying vec3 vT; void main(){gl_FragColor=vec4(vT,vA);}'});
   const mesh=new T.InstancedMesh(geometry,material,caps[kind]);mesh.name='damage '+kind;mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;scene.add(mesh);
   banks[kind]={mesh,geometry,material,alpha,tint,list:[],cap:caps[kind]};
  }
  const dummy=new T.Object3D(),color=new T.Color(),up=new T.Vector3(0,1,0),clocks=new WeakMap();let emitted=0,dropped=0,active=0;
  function add(kind,p){const b=banks[kind];if(b.list.length>=b.cap){dropped++;return}b.list.push(p);emitted++}
  function puff(at,space,heavy){const v=new T.Vector3((random()-.5)*1.2,space?(random()-.5)*1.2:2.2+random()*2.2,(random()-.5)*1.2);
   add('smoke',{pos:at.clone().add(new T.Vector3((random()-.5)*.6,(random()-.5)*.4,(random()-.5)*.6)),vel:v,life:1.4+random()*.8,max:0,r0:.45+random()*.25,r1:(heavy?2.2:1.7)+random()*.65,shade:.16+random()*.12});banks.smoke.list.at(-1).max=banks.smoke.list.at(-1).life}
  function crackle(at,space){const n=7+Math.floor(random()*6);for(let i=0;i<n;i++){const v=new T.Vector3(random()-.5,random()*.9-.1,random()-.5).normalize().multiplyScalar(8+random()*12);
   add('spark',{pos:at.clone(),vel:v,life:.12+random()*.1,max:0,g:space?0:22,hot:random()});banks.spark.list.at(-1).max=banks.spark.list.at(-1).life}}
  // units: robots to consider; locate(u,part) -> world point of the stump; eye: camera position; space: no gravity, no buoyancy.
  function tick(dt,units,locate,eye,space){dt=Math.max(0,Math.min(.08,+dt||0));
   const wants=[];for(const u of units){const parts=emitters(u);if(!parts.length)continue;const d=u.g.position.distanceToSquared(eye);if(d>160*160)continue;for(const part of parts)wants.push({u,part,d})}
   wants.sort((a,b)=>a.d-b.d);active=Math.min(wants.length,caps.emitters);
   for(let i=0;i<active;i++){const {u,part}=wants[i];let c=clocks.get(u);if(!c){c={};clocks.set(u,c)}const s=c[part]||(c[part]={smoke:random()*.2,spark:.2+random()*.6});
    s.smoke-=dt;s.spark-=dt;if(s.smoke>0&&s.spark>0)continue;const at=locate(u,part);if(!at)continue;
    if(s.smoke<=0){puff(at,space,part==='torso');s.smoke=(coarse?.32:.24)+random()*.08}
    if(s.spark<=0&&part!=='torso'){crackle(at,space);s.spark=.25+random()*.75}}
   for(const kind of ['smoke','spark']){const b=banks[kind],live=b.list;for(let i=live.length-1;i>=0;i--){const p=live[i];p.life-=dt;if(p.life<=0){live.splice(i,1);continue}
     if(kind==='spark')p.vel.y-=p.g*dt;else p.vel.multiplyScalar(Math.exp(-dt*.6));p.pos.addScaledVector(p.vel,dt)}
    b.mesh.count=live.length;b.mesh.visible=!!live.length;
    for(let i=0;i<live.length;i++){const p=live[i],age=1-p.life/p.max;dummy.position.copy(p.pos);
     if(kind==='smoke'){dummy.quaternion.identity();dummy.scale.setScalar(p.r0+(p.r1-p.r0)*Math.sqrt(age));b.alpha.setX(i,.38*Math.min(1,age*5)*(1-age));color.setRGB(p.shade,p.shade*.95,p.shade*.9)}
     else{const speed=p.vel.length();dummy.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),speed>1e-4?p.vel.clone().multiplyScalar(1/speed):up);dummy.scale.set(.75,.75,.18+speed*.035);b.alpha.setX(i,1-age);color.setRGB(1,.75+.25*p.hot,.35+.5*p.hot*(1-age))}
     dummy.updateMatrix();b.mesh.setMatrixAt(i,dummy.matrix);b.tint.setXYZ(i,color.r,color.g,color.b)}
    if(live.length){b.mesh.instanceMatrix.needsUpdate=true;b.alpha.needsUpdate=true;b.tint.needsUpdate=true}}
  }
  function reset(){for(const b of Object.values(banks)){b.list.length=0;b.mesh.count=0;b.mesh.visible=false}emitted=dropped=active=0}
  function stats(){return{emitters:active,smoke:banks.smoke.list.length,sparks:banks.spark.list.length,emitted,dropped,drawCalls:Object.values(banks).filter(b=>b.mesh.visible).length,maxEmitters:caps.emitters,smokeCapacity:banks.smoke.cap}}
  function dispose(){for(const b of Object.values(banks)){b.mesh.removeFromParent();b.geometry.dispose();b.material.dispose()}}
  return{tick,reset,stats,dispose};
 }
 return{create,emitters};
});
