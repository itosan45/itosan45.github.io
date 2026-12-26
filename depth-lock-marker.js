// One camera-facing quad at the enemy's depth. The scene depth buffer masks
// individual frame pixels behind the player, rather than hiding the whole lock.
(function(root){
 'use strict';
 function create({THREE:T,scene,width=66,height=74}){
  const padding=8,logicalWidth=width+padding*2,logicalHeight=height+padding*2+28;
  const canvas=document.createElement('canvas'),density=2;
  canvas.width=logicalWidth*density;canvas.height=logicalHeight*density;
  const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;
  texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;
  const material=new T.ShaderMaterial({
   transparent:true,depthTest:true,depthWrite:false,toneMapped:false,
   uniforms:{image:{value:texture},viewport:{value:new T.Vector2(1,1)},
    extent:{value:new T.Vector2(logicalWidth,logicalHeight)},
    anchor:{value:new T.Vector2(logicalWidth/2,logicalHeight-(padding+height/2))},
    scale:{value:1},opacity:{value:1}},
   vertexShader:`varying vec2 markerUv;
    uniform vec2 viewport;uniform vec2 extent;uniform vec2 anchor;uniform float scale;
    void main(){
     markerUv=uv;
     vec4 clip=projectionMatrix*modelViewMatrix*vec4(0.0,0.0,0.0,1.0);
     clip.xy+=(uv*extent-anchor)*scale*2.0/viewport*clip.w;
     clip.z-=0.000001*clip.w;
     gl_Position=clip;
    }`,
   fragmentShader:`varying vec2 markerUv;uniform sampler2D image;uniform float opacity;
    void main(){
     gl_FragColor=texture2D(image,markerUv);
     gl_FragColor.a*=opacity;
     if(gl_FragColor.a<0.01)discard;
     #include <colorspace_fragment>
    }`
  });
  const geometry=new T.PlaneGeometry(1,1),mesh=new T.Mesh(geometry,material);
  mesh.name='enemy-lock-frame';mesh.frustumCulled=false;mesh.renderOrder=1000;mesh.visible=false;
  scene.add(mesh);
  // 2026-12-06 (user: adopt the AC VI lock ring, commercial quality): a ring with two side arcs. Left arc = the target's remaining HP (with a pale
  // trailing ghost of what was just lost), right arc = its stagger build-up (full and flashing while staggered). Text stays outside the ring.
  const cx=padding+width/2,cy=padding+height/2,ringR=Math.min(width,height)/2-2,arcR=ringR-5,SPAN=.87;
  let key='',ghost=1,lastTime=0,targetId=null,acquiredAt=-1e9;
  const hpColor=hp=>hp>.5?'#ffd3a0':hp>.25?'#ffa24a':'#ff4a35';
  function arcSegment(a0,a1,color,w){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.arc(cx,cy,arcR,a0,a1);ctx.stroke()}
  function paint(hp,gh,poise,flash){
   ctx.setTransform(density,0,0,density,0,0);ctx.clearRect(0,0,logicalWidth,logicalHeight);ctx.lineCap='butt';
   ctx.strokeStyle='#ffc28bcc';ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(cx,cy,ringR,0,Math.PI*2);ctx.stroke();
   ctx.strokeStyle='rgba(255,194,139,.2)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(cx,cy,ringR-11,0,Math.PI*2);ctx.stroke();
   // Cardinal ticks outside the ring, with a longer one at the bottom where the distance text hangs.
   ctx.strokeStyle='#ffc28b';ctx.lineWidth=1.6;ctx.beginPath();
   for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){const long=a===Math.PI/2?7:5;ctx.moveTo(cx+Math.cos(a)*(ringR+1),cy+Math.sin(a)*(ringR+1));ctx.lineTo(cx+Math.cos(a)*(ringR+1+long),cy+Math.sin(a)*(ringR+1+long))}
   ctx.stroke();
   const L0=Math.PI-SPAN,L1=Math.PI+SPAN,R0=-SPAN,R1=SPAN;
   // Left: HP.
   arcSegment(L0,L1,'rgba(8,22,27,.78)',6);
   if(gh>hp+.004)arcSegment(L0+hp*SPAN*2,L0+gh*SPAN*2,'rgba(255,255,255,.8)',3.4);
   if(hp>.004)arcSegment(L0,L0+hp*SPAN*2,hpColor(hp),3.4);
   // Right: stagger build-up (only for targets that can be staggered).
   if(poise!==null){
    arcSegment(R0,R1,'rgba(8,22,27,.78)',6);
    if(poise>.004)arcSegment(R1-poise*SPAN*2,R1,flash?'#ffffff':(poise>=1?'#ff6a3d':'#8fdcff'),3.4);
   }
   // Quarter marks across both arcs, and bright caps at their ends.
   ctx.strokeStyle='rgba(8,22,27,.95)';ctx.lineWidth=1.2;ctx.beginPath();
   for(const base of poise!==null?[L0,R0]:[L0])for(const q of [.25,.5,.75]){const a=base+q*SPAN*2;ctx.moveTo(cx+Math.cos(a)*(arcR-3.4),cy+Math.sin(a)*(arcR-3.4));ctx.lineTo(cx+Math.cos(a)*(arcR+3.4),cy+Math.sin(a)*(arcR+3.4))}
   ctx.stroke();
   ctx.strokeStyle='#ffe0aa';ctx.lineWidth=1.4;ctx.beginPath();
   for(const a of poise!==null?[L0,L1,R0,R1]:[L0,L1]){ctx.moveTo(cx+Math.cos(a)*(arcR-4.6),cy+Math.sin(a)*(arcR-4.6));ctx.lineTo(cx+Math.cos(a)*(arcR+4.6),cy+Math.sin(a)*(arcR+4.6))}
   ctx.stroke();
   texture.needsUpdate=true;
  }
  paint(1,1,null,false);
  return{mesh,update(point,{visible,viewportWidth,viewportHeight,hp=1,poise=null,staggered=false,id=null,now=performance.now()/1000}){
   mesh.visible=!!visible;if(!visible){targetId=null;return}
   mesh.position.copy(point);material.uniforms.viewport.value.set(viewportWidth,viewportHeight);
   const h=Math.max(0,Math.min(1,hp)),p=poise===null?null:Math.max(0,Math.min(1,poise)),dt=Math.max(0,Math.min(.1,now-lastTime));lastTime=now;
   if(id!==targetId){targetId=id;acquiredAt=id===null?-1e9:now;ghost=h}
   // The ghost of lost HP waits a moment, then drains.
   if(ghost>h)ghost=Math.max(h,ghost-dt*.35);else ghost=h;
   // Acquisition: the ring closes in from a wider size while fading up.
   const t=Math.min(1,(now-acquiredAt)/.2),e=1-Math.pow(1-t,3);
   material.uniforms.scale.value=1+.7*(1-e);material.uniforms.opacity.value=.25+.75*e;
   const flash=staggered&&Math.sin(now*20)>0,nextKey=Math.round(h*100)+'|'+Math.round(ghost*100)+'|'+(p===null?'-':Math.round(p*50))+'|'+flash;
   if(nextKey!==key){key=nextKey;paint(h,ghost,p,flash)}
  },dispose(){scene.remove(mesh);geometry.dispose();material.dispose();texture.dispose()}};
 }
 root.DepthLockMarker={create};
})(window);
