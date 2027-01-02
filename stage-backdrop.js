/* Sky, horizon and ground for the ground stages 2-5 (2026-10-26 user: "the background sky and ground look like a toy-block world").
   Until now these stages drew a flat clear colour for the sky and one flat-coloured slab for the ground; only the desert (stage 1)
   had a dome, dunes and sand. Everything here is generated at load from code (no network assets): a gradient sky dome with a sun
   glow, drifting clouds and (at night) stars; a ring of distant silhouettes; and a textured, mottled ground. Four draws in all,
   and nothing runs per frame except moving the dome with the camera and one clock uniform. docs/design/2026-10-26-backdrop.md */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.StageBackdrop=Object.assign({},api,api.install(root))})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 // Per-stage look. `horizon` always comes from the layout's fog colour so the ground fades into the sky without a seam.
 const THEMES={
  'river-city':{zenith:'#6a92ad',mid:'#93b2c4',sun:'#fff0d6',glow:.5,clouds:{cover:.5,light:'#ffffff',shade:'#a9bac5',speed:.006,scale:1.1},silhouette:'city',ground:'city',skyline:'#5d707c'},
  'night-foundry':{zenith:'#050b18',mid:'#122233',sun:'#efac6e',glow:.3,stars:true,furnace:'#b35624',soft:true,clouds:{cover:.42,light:'#2c3d52',shade:'#0a111c',speed:.004,scale:1.6},silhouette:'foundry',ground:'soot',skyline:'#070d14'}, // nopperi-10
  'snow-communications':{zenith:'#7ea6c6',mid:'#a9c6d8',sun:'#ffffff',glow:.45,clouds:{cover:.35,light:'#ffffff',shade:'#bdd0dc',speed:.005,scale:1.4},silhouette:'peaks',ground:'snow',skyline:'#8fa8b8'},
  'baikonur-spaceport':{zenith:'#4f708c',mid:'#a8b4ac',sun:'#ffe0aa',glow:.85,clouds:{cover:.3,light:'#fff3dd',shade:'#7e8b94',speed:.004,scale:1.2},silhouette:'launch',ground:'asphalt',skyline:'#6b5f4e'}, // nopperi-10 deeper steppe sky
  'saryshagan-silos':{zenith:'#8a98a3',mid:'#c2b79f',sun:'#ffd9a6',glow:.7,clouds:{cover:.18,light:'#efe3cf',shade:'#9b9a90',speed:.003,scale:1.2},silhouette:'launch',ground:'steppe',skyline:'#8a8272'},
  'ridge-relay':{zenith:'#68849a',mid:'#aab8b7',sun:'#ffe0b0',glow:.62,clouds:{cover:.32,light:'#e6e7df',shade:'#85939a',speed:.003,scale:1.25},silhouette:'peaks',ground:'rock',skyline:'#46545c'},
  'cave-hangar':{zenith:'#07090c',mid:'#141618',sun:'#9fb8d8',glow:.1,soft:true,clouds:{cover:0,light:'#202428',shade:'#0a0c0e',speed:.002,scale:1.6},silhouette:'peaks',ground:'rock',skyline:'#0d0f11'},
  'aktau-harbor':{zenith:'#3d3670',mid:'#b06a4a',sun:'#ffb37a',glow:.6,clouds:{cover:.34,light:'#f7d9c0',shade:'#55455e',speed:.004,scale:1.2},silhouette:'coast',ground:'apron',skyline:'#3e343e'} // nopperi-10
 };
 // --- deterministic periodic noise (tileable) -----------------------------------------------------------------------------
 function rng(seed){let s=seed>>>0||1;return()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296}
 function lattice(cells,rand){const a=new Float32Array(cells*cells);for(let i=0;i<a.length;i++)a[i]=rand();return a}
 const smooth=t=>t*t*(3-2*t);
 function sample(a,cells,u,v){const x=u*cells,y=v*cells,x0=Math.floor(x),y0=Math.floor(y),fx=smooth(x-x0),fy=smooth(y-y0),X0=((x0%cells)+cells)%cells,Y0=((y0%cells)+cells)%cells,X1=(X0+1)%cells,Y1=(Y0+1)%cells;
  return (a[Y0*cells+X0]*(1-fx)+a[Y0*cells+X1]*fx)*(1-fy)+(a[Y1*cells+X0]*(1-fx)+a[Y1*cells+X1]*fx)*fy}
 // Periodic fractal noise in 0..1, size x size.
 function fbm(size,octaves,seed){const rand=rng(seed),layers=octaves.map(([cells,weight])=>({cells,weight,a:lattice(cells,rand)})),total=layers.reduce((s,l)=>s+l.weight,0),out=new Float32Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){let v=0;for(const l of layers)v+=sample(l.a,l.cells,x/size,y/size)*l.weight;out[y*size+x]=v/total}return out}
 const hex=c=>{const n=parseInt(c.slice(1),16);return[(n>>16)&255,(n>>8)&255,n&255]};
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
 // --- ground texture --------------------------------------------------------------------------------------------------------
 const GROUNDS={
  // base dark/light colours, aggregate speckle, mottling strength, crack count, joint spacing (0 = none)
  asphalt:{dark:'#3c4448',light:'#6f777a',stain:'#232a2d',speck:.5,mottle:.55,cracks:7,joints:2,wet:.18,blocks:true},
  city:{dark:'#41484c',light:'#767c7e',stain:'#262c2f',speck:.5,mottle:.62,cracks:11,joints:4,wet:.12,blocks:true},
  soot:{dark:'#232a30',light:'#4b545a',stain:'#141a1e',rust:'#45362a',speck:.48,mottle:.66,cracks:10,joints:2,wet:.14}, // nopperi-10
  snow:{dark:'#aabdcc',light:'#f2f8fb',stain:'#8fa9bc',speck:.38,mottle:.85,cracks:0,joints:0,wet:0,sparkle:true,ripples:70},
  steppe:{dark:'#6b6453',light:'#a39b86',stain:'#4a4538',salt:'#cfc8b3',speck:.45,mottle:.8,cracks:12,joints:0,wet:0},
  apron:{dark:'#676c66',light:'#a09d8e',stain:'#484c48',salt:'#c9c4b2',speck:.45,mottle:.78,cracks:9,joints:3,wet:.1}, // nopperi-11: aktau apron was pale empty slabs
  rock:{dark:'#55483a',light:'#857355',stain:'#3a3023',salt:'#a8946f',speck:.32,mottle:.45,cracks:5,joints:0,wet:0} // nopperi-9: ridge/cave ground was falling back to blue-grey asphalt
 };
 function groundCanvas(kind,size,seed){const g=GROUNDS[kind]||GROUNDS.asphalt,dark=hex(g.dark),light=hex(g.light),stain=hex(g.stain),rust=g.rust&&hex(g.rust),salt=g.salt&&hex(g.salt),
   macro=fbm(size,[[3,1],[6,.7],[12,.5]],seed),mid=fbm(size,[[16,1],[32,.6]],seed+1),fine=fbm(size,[[96,1],[192,.8]],seed+2),blot=fbm(size,[[5,1],[9,.8]],seed+3);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;const ctx=canvas.getContext('2d'),img=ctx.createImageData(size,size),rand=rng(seed+9);
  for(let i=0;i<size*size;i++){const m=macro[i],t=Math.min(1,Math.max(0,(m*.55+mid[i]*.3+fine[i]*.15-.3)*(1+g.mottle)+.08)),grain=(fine[i]-.5)*g.speck*60;
   let c=mix(dark,light,t);const s=Math.max(0,blot[i]-.62)*3.2;if(s>0)c=mix(c,stain,Math.min(.75,s));
   if(rust&&blot[(i+size*7+13)%(size*size)]>.74)c=mix(c,rust,.34); // nopperi-10: rust patches less regularif(salt&&mid[i]>.66)c=mix(c,salt,.35);
   img.data[i*4]=c[0]+grain;img.data[i*4+1]=c[1]+grain;img.data[i*4+2]=c[2]+grain;img.data[i*4+3]=255}
  ctx.putImageData(img,0,0);
  const wrapDraw=fn=>{for(const dx of [-size,0,size])for(const dy of [-size,0,size]){ctx.save();ctx.translate(dx,dy);fn();ctx.restore()}};
  if(g.ripples){// wind-packed drifts: faint long ridges, one light edge and one shadow edge
   for(let r=0;r<g.ripples;r++){const x=rand()*size,y=rand()*size,len=size*(.08+rand()*.18),a=(rand()-.5)*.5,dx=Math.cos(a)*len,dy=Math.sin(a)*len;wrapDraw(()=>{ctx.lineCap='round';ctx.lineWidth=size/90;ctx.strokeStyle='rgba(120,150,175,.2)';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y+dy);ctx.stroke();ctx.lineWidth=size/220;ctx.strokeStyle='rgba(255,255,255,.35)';ctx.beginPath();ctx.moveTo(x,y-size/130);ctx.lineTo(x+dx,y+dy-size/130);ctx.stroke()})}}
  if(g.sparkle){ctx.fillStyle='#ffffff';for(let i=0;i<size*1.2;i++){ctx.globalAlpha=.25+rand()*.5;ctx.fillRect(rand()*size,rand()*size,1,1)}ctx.globalAlpha=1}
  // Hairline cracks and expansion joints are drawn wrapped so the tile stays seamless.
  for(let c=0;c<g.cracks;c++){let x=rand()*size,y=rand()*size,a=rand()*Math.PI*2;const pts=[[x,y]];for(let k=0;k<26;k++){a+=(rand()-.5)*.9;x+=Math.cos(a)*size*.014;y+=Math.sin(a)*size*.014;pts.push([x,y])}
   wrapDraw(()=>{ctx.strokeStyle='rgba(8,10,12,.55)';ctx.lineWidth=size/380+.5;ctx.beginPath();pts.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.stroke()})}
  if(g.blocks){// nopperi-9: city block paving - slab tone steps, drain grates and patch rectangles break the plain sheet
   const bs=size/8;for(let by=0;by<8;by++)for(let bx=0;bx<8;bx++){const v=(rand()-.5)*22;
    ctx.fillStyle=`rgba(${v>0?255:0},${v>0?255:0},${v>0?250:5},${Math.abs(v)/340})`;ctx.fillRect(bx*bs,by*bs,bs,bs)}
   for(let i=0;i<26;i++){const x=rand()*size,y=rand()*size,w=size*(.05+rand()*.12),h=size*(.04+rand()*.09);
    wrapDraw(()=>{ctx.fillStyle=`rgba(28,30,32,${.06+rand()*.10})`;ctx.fillRect(x,y,w,h);
     ctx.strokeStyle='rgba(15,16,17,.2)';ctx.lineWidth=1.4;ctx.strokeRect(x,y,w,h)})}
   for(let i=0;i<10;i++){const x=rand()*size,y=rand()*size;
    wrapDraw(()=>{ctx.fillStyle='rgba(18,19,20,.75)';ctx.fillRect(x,y,size*.045,size*.03);
     ctx.fillStyle='rgba(190,196,198,.5)';for(let s=1;s<5;s++)ctx.fillRect(x+s*size*.009,y+2,1.6,size*.03-4)})}}
  if(g.joints){const step=size/g.joints;ctx.fillStyle='rgba(20,22,22,.34)';for(let k=0;k<g.joints;k++){const p=Math.round(k*step);ctx.fillRect(p,0,Math.max(2,size/200),size);ctx.fillRect(0,p,size,Math.max(2,size/200))}
   ctx.fillStyle='rgba(255,255,255,.08)';for(let k=0;k<g.joints;k++){const p=Math.round(k*step)+Math.max(2,size/200);ctx.fillRect(p,0,1,size);ctx.fillRect(0,p,size,1)}}
  return canvas}
 // --- horizon silhouettes ---------------------------------------------------------------------------------------------------
 function silhouetteCanvas(kind,color,haze,seed,snowcap=true){const W=1024,H=160,canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const ctx=canvas.getContext('2d'),rand=rng(seed),base=H-6;
  const body=ctx.createLinearGradient(0,0,0,H);body.addColorStop(0,color);if(kind==='peaks')body.addColorStop(.55,color);body.addColorStop(1,haze);ctx.fillStyle=body;ctx.beginPath();ctx.moveTo(0,H);
  const ridge=(amp,cells,sharp)=>{const a=lattice(cells,rand);return x=>{const v=sample(a,cells,x/W,.37);return base-amp*(sharp?Math.pow(1-Math.abs(v*2-1),.8):v)}};
  const closeUp=()=>{ctx.lineTo(W,H);ctx.closePath();ctx.fill()};
  if(kind==='peaks'){ // nopperi-13: three depth layers, slope shading and gullies, not one paper band
   const rgb=hex(color),hz=hex(haze),lum=(rgb[0]+rgb[1]+rgb[2])/765,dark=lum<.09;
   const css=(c,a=1)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
   const layer=(amp,cells,baseY,fill)=>{const r=ridge(amp,cells,true),det=lattice(cells*4,rand),top=x=>r(x)+(baseY-base)-sample(det,cells*4,x/W,.61)*7+3.5;
    const path=new Path2D();path.moveTo(0,H);for(let x=0;x<=W;x+=2)path.lineTo(x,top(x));path.lineTo(W,H);path.closePath();
    ctx.fillStyle=fill;ctx.fill(path);return {top,path}};
   const slopeShade=(lay,strength)=>{ctx.save();ctx.clip(lay.path);
    for(let x=0;x<W;x+=2){const sl=(lay.top(x+10)-lay.top(x-10))/20; // canvas y is down: sl>0 = face falling to the right
     const a=Math.min(.30,Math.abs(sl)*strength)*(dark?.45:1);
     if(a>.012){ctx.fillStyle=sl>0?`rgba(16,24,34,${a})`:`rgba(255,255,255,${a*.8})`;
      ctx.fillRect(x,lay.top(x)-2,2,H-lay.top(x)+2)}}
    ctx.restore()};
   const speckle=(lay,n)=>{ctx.save();ctx.clip(lay.path);
    for(let i=0;i<n;i++){const x=rand()*W,y=lay.top(x)+rand()*(H-lay.top(x));
     ctx.fillStyle=rand()<.55?'rgba(16,24,34,.08)':'rgba(255,255,255,.055)';ctx.fillRect(x,y,1.7,1.7)}
    ctx.restore()};
   layer(118,17,base-12,css(mix(rgb,hz,dark?.12:.42))); // far range: mostly haze, crest only
   const midRgb=mix(rgb,hz,dark?.03:.10),mid=layer(104,21,base-4,css([midRgb[0]*.82,midRgb[1]*.85,midRgb[2]*.9]));
   slopeShade(mid,.55);speckle(mid,1300);
   ctx.save();ctx.clip(mid.path);
   for(let i=0;i<110;i++){const x=rand()*W,y0=mid.top(x)+4+rand()*16,len=22+rand()*64; // gully streaks
    ctx.strokeStyle=rand()<.72?`rgba(18,26,36,${.05+rand()*.10})`:`rgba(255,255,255,${.04+rand()*.07})`;
    ctx.lineWidth=1+rand()*2.6;ctx.beginPath();ctx.moveTo(x,y0);
    ctx.quadraticCurveTo(x+(rand()-.5)*14,y0+len*.55,x+(rand()-.5)*22,y0+len);ctx.stroke()}
   const grad=ctx.createLinearGradient(0,20,0,H);grad.addColorStop(0,'rgba(255,255,255,0)');
   grad.addColorStop(1,css(hz,dark?.16:.28));ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
   ctx.restore();
   if(snowcap){ // snow on the mid crest: soft double pass, blue shadow on right faces, tongues down gullies
    const depth=x=>{const hgt=Math.max(0,(base-46-mid.top(x))/86);
     return 2+hgt*7.5+Math.max(0,Math.sin(x*.021+1.7))*Math.max(0,Math.sin(x*.0053))*16+Math.sin(x*.11)*2};
    for(const [extra,alpha] of [[7,.26],[0,.6]]){
     ctx.fillStyle=`rgba(255,255,255,${alpha})`;ctx.beginPath();
     for(let x=0;x<=W;x+=3){const y=mid.top(x)+depth(x)+extra;x?ctx.lineTo(x,y):ctx.moveTo(x,y)}
     for(let x=W;x>=0;x-=3)ctx.lineTo(x,mid.top(x));ctx.closePath();ctx.fill()}
    ctx.save();ctx.clip(mid.path);
    for(let x=0;x<W;x+=3){const sl=(mid.top(x+4)-mid.top(x-4))/8;
     if(sl>.06){ctx.fillStyle=`rgba(118,148,180,${Math.min(.30,sl*.5)})`;
      ctx.fillRect(x,mid.top(x)-2,3,depth(x)+10)}}
    ctx.lineCap='round';
    for(let i=0;i<46;i++){const x=rand()*W,y0=mid.top(x)+depth(x)*.7,len=10+rand()*30;
     ctx.strokeStyle=`rgba(255,255,255,${.15+rand()*.22})`;ctx.lineWidth=1.6+rand()*3.4;
     ctx.beginPath();ctx.moveTo(x,y0);ctx.quadraticCurveTo(x+(rand()-.5)*8,y0+len*.6,x+(rand()-.5)*13,y0+len);ctx.stroke()}
    ctx.restore()}
   const nearRgb=mix(rgb,hz,dark?.05:.10),near=layer(50,34,base+16,css([nearRgb[0]*(dark?.8:.64),nearRgb[1]*(dark?.8:.66),nearRgb[2]*(dark?.85:.72)]));
   slopeShade(near,.45);speckle(near,650);
   ctx.save();ctx.clip(near.path);
   const melt=ctx.createLinearGradient(0,H-52,0,H);melt.addColorStop(0,css(hz,0));melt.addColorStop(1,css(hz,dark?.28:.6));
   ctx.fillStyle=melt;ctx.fillRect(0,H-52,W,52);ctx.restore()}
  else if(kind==='city'){const layer=(alpha,scale,win)=>{ctx.globalAlpha=alpha;ctx.fillStyle=body;
     for(let x=-10;x<W+10;){const w=12+rand()*30,h=(16+Math.pow(rand(),2.1)*104)*scale;ctx.fillRect(x,base-h,w,h+8);
      if(rand()<.3)ctx.fillRect(x+w*.25,base-h-5-rand()*7,w*.45,7);
      if(rand()<.2)ctx.fillRect(x+w*.48,base-h-16-rand()*22,2,20);
      if(rand()<.12){ctx.beginPath();ctx.arc(x+w*.5,base-h-6,5+rand()*4,Math.PI,0);ctx.fill()}
      if(win){for(let wy=base-h+7;wy<base-8;wy+=8)for(let wx=x+3;wx<x+w-3;wx+=6){
        const v=rand();ctx.fillStyle=v<.14?'rgba(255,214,150,.85)':v<.62?'rgba(24,34,42,.5)':'rgba(210,224,232,.34)';
        ctx.fillRect(wx,wy,3,4.4)}ctx.fillStyle=body}
      x+=w+rand()*14}ctx.globalAlpha=1};
    layer(.45,1.18,true);layer(1,.88,true);
    ctx.fillStyle=haze;ctx.globalAlpha=.5;ctx.fillRect(0,base-13,W,30);ctx.globalAlpha=1}
  else if(kind==='foundry'){const stacks=[];
   for(let x=0;x<W;){const w=24+rand()*70,h=20+rand()*46;ctx.fillRect(x,base-h,w,h+8);
    if(rand()<.5)ctx.fillRect(x+w*.3,base-h-12,w*.4,12);
    // nopperi-11: sawtooth roof, pilasters, rust plinth so halls are not blue boxes
    ctx.beginPath();for(let sx=x;sx<x+w-6;sx+=12){ctx.moveTo(sx,base-h);ctx.lineTo(sx+6,base-h-6);ctx.lineTo(sx+12,base-h)}ctx.fill();
    ctx.fillStyle='rgba(12,16,20,.35)';for(let px=x+6;px<x+w-3;px+=13)ctx.fillRect(px,base-h+3,2.4,h-3);
    ctx.fillStyle='rgba(122,72,44,.5)';ctx.fillRect(x,base-7,w,7);
    ctx.fillStyle='rgba(0,0,0,.28)';ctx.fillRect(x,base-2,w,10);
    for(let wy=base-h+8;wy<base-11;wy+=9)for(let wx=x+4;wx<x+w-4;wx+=8){const v=rand(); // lit / dark works windows (nopperi-8)
     ctx.fillStyle=v<.24?'rgba(255,178,96,.95)':v<.58?'rgba(8,12,18,.62)':'rgba(165,185,198,.36)';ctx.fillRect(wx,wy,3.8,5)}
    ctx.fillStyle=body;x+=w+rand()*18}
   for(let k=0;k<7;k++){const x=rand()*W,w=7+rand()*7,h=70+rand()*60;ctx.fillRect(x,base-h,w,h+8);
    ctx.fillStyle='rgba(10,12,14,.55)';ctx.fillRect(x,base-h,w,7); // soot cap (nopperi-11)
    ctx.fillStyle='rgba(183,115,81,.55)';for(let by=base-h+16;by<base-10;by+=22)ctx.fillRect(x,by,w,2.6); // stack bands
    ctx.fillStyle='rgba(20,18,16,.30)';ctx.fillRect(x+w*.3,base-h+7,w*.4,26); // soot streak
    ctx.fillStyle='#b77351';ctx.globalAlpha=.67;ctx.fillRect(x+1,base-h-2,w-2,2);ctx.globalAlpha=1;ctx.fillStyle=body;stacks.push([x+w/2,base-h])}
   for(const [sx,sy] of stacks){for(let p=0;p<7;p++){const t=p/7; // smoke plume drifting sideways, thinning out
     ctx.fillStyle=`rgba(150,156,164,${.10*(1-t)})`;ctx.beginPath(); // nopperi-10: smoke, not discs
     ctx.ellipse(sx+t*44,sy-6-t*34,7+t*26,4+t*10,-.18,0,7);ctx.fill()}}}
  else if(kind==='launch'){// flat semi-desert horizon and launch gantries; no sea line
   const r=ridge(15,4,false);for(let x=0;x<=W;x+=4)ctx.lineTo(x,r(x)+8);closeUp();ctx.fillStyle=color;
   for(let x=0;x<W;){const w=24+rand()*60,h=5+rand()*11;ctx.fillRect(x,base-h,w,h+8);x+=w+rand()*46} // low range buildings (nopperi-10)
   for(const gx of [180,640]){ // lattice gantry at range scale, not a looming stick figure (nopperi-10)
    ctx.fillRect(gx-6,base-72,3,78);ctx.fillRect(gx+6,base-72,3,78);ctx.fillRect(gx-9,base-75,21,4);
    for(let y=base-69;y<base-8;y+=12){ctx.fillRect(gx-6,y,15,2.4);ctx.beginPath();ctx.moveTo(gx-5,y+10);ctx.lineTo(gx+8,y+2);ctx.lineWidth=1.8;ctx.strokeStyle=color;ctx.stroke()}
    ctx.fillRect(gx+9,base-64,14,2.4);ctx.fillRect(gx+9,base-46,11,2.4);ctx.fillRect(gx+20,base-64,2.4,34);
    ctx.fillRect(gx-18,base-7,40,4);ctx.fillRect(gx-14,base-24,9,18);ctx.fillRect(gx+24,base-16,16,12)}
  }
  else{// coast: low headland hills with a pale sea band
   const r=ridge(40,6,false);for(let x=0;x<=W;x+=4)ctx.lineTo(x,r(x)+30);closeUp();ctx.fillStyle=haze;ctx.globalAlpha=.7;ctx.fillRect(0,base-4,W,12);ctx.globalAlpha=1;ctx.fillStyle=color;
   for(const gx of [180,640]){ctx.fillRect(gx-5,base-60,2.6,66);ctx.fillRect(gx+5,base-60,2.6,66);ctx.fillRect(gx-8,base-63,18,3.4); // nopperi-10: harbour crane at scale
    for(let y=base-57;y<base-8;y+=11){ctx.fillRect(gx-5,y,13,2);ctx.beginPath();ctx.moveTo(gx-4,y+9);ctx.lineTo(gx+7,y+2);ctx.lineWidth=1.6;ctx.strokeStyle=color;ctx.stroke()}
    ctx.fillRect(gx+8,base-54,11,2.4);ctx.fillRect(gx+17,base-54,2.2,28);ctx.fillRect(gx-13,base-6,30,3.4);ctx.fillRect(gx-22,base-13,12,9)}}
  return canvas}
 // --- sky dome --------------------------------------------------------------------------------------------------------------
 // Drawn after the opaque scene (renderOrder 100), pinned exactly to the far plane, depth-tested and writing no depth: the depth buffer rejects every pixel that terrain, buildings or machines
 // already cover, so the sky shader (5 texture reads) runs only where the sky is visible. The image is unchanged (2026-12-18, docs/design/2026-12-18-stage-weight-ranking.md).
 const SKY_VERT='varying vec3 vDir;void main(){vDir=normalize(position);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_Position.z=gl_Position.w;}';
 const SKY_FRAG=`varying vec3 vDir;uniform vec3 horizon,mid,zenith,sunColor,sunDir,cloudLight,cloudShade,furnace;uniform float time,glow,cover,scale,stars,soft;uniform sampler2D cloudTex;
  float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  void main(){vec3 d=normalize(vDir);float h=clamp(d.y,0.,1.);
   vec3 col=mix(horizon,mid,smoothstep(0.,.06,h));col=mix(col,zenith,smoothstep(.03,.28,h)); // nopperi-10: zenith actually reached in normal view
   float sd=max(dot(d,normalize(sunDir)),0.);col+=sunColor*(pow(sd,6.)*.22+pow(sd,90.)*.9)*glow;
   col+=furnace*pow(1.-h,6.)*.34*step(.5,stars); // nopperi-10: foundry glow band
   if(stars>.5){vec3 q=floor(d*160.);float s=step(.9972,hash(q))*smoothstep(.12,.5,d.y);col+=vec3(.85,.9,1.)*s*(.6+.4*sin(time*2.+hash(q+3.)*20.));}
   if(d.y>.015){vec2 uv=d.xz/(d.y+.22)*scale*.55+vec2(time*.012,time*.004);float warp=texture2D(cloudTex,uv*.5+.71).r;uv+=(warp-.5)*.22; // nopperi-14: domain warp breaks the flat ellipse stain
    float n=texture2D(cloudTex,uv).r,n2=texture2D(cloudTex,uv*2.3+.37).r,n3=texture2D(cloudTex,uv*5.1+.83).r;
    float field=n*.58+n2*.27+n3*.15;float dens=smoothstep(.88-cover,.88-cover+.3+soft*.34,field)*(1.-soft*.45);
    dens*=smoothstep(.015,.2,d.y);dens=pow(dens,1.15);
    float toward=texture2D(cloudTex,uv+normalize(sunDir.xz+vec2(.001))*.045).r; // sample toward the sun for self-shadowing
    float lit=clamp(.32+(n-toward)*2.4+n3*.35+sd*.45,0.,1.);lit=mix(lit,.5,soft*.55);
    vec3 cc=mix(cloudShade,cloudLight,lit);cc*= .82+.18*dens; // dense cores read darker underneath
    cc=mix(cc,sunColor,pow(sd,5.)*.35+pow(sd,24.)*(1.-dens)*.3);col=mix(col,cc,dens*.94);}
   col+=(hash(vec3(gl_FragCoord.xy,7.))-.5)*.009; // nopperi-14: dither against sky banding
   gl_FragColor=vec4(col,1.);}`;
 // Aktau (operation 06) ground photo texture (2026-12-30 user adopted the Megascans-derived
 // grey-shifted pavement with the current joint lines baked in; assets/environment/LICENSES.md).
 // Loaded once per tab, only when the port is entered (the sortie waits for it in
 // intermission-ui.js). A failed load is not cached and never falls back to the old canvas
 // apron (2026-12-21 user: no old-design insurance display): until the photo arrives the
 // ground is a neutral grey, then the real texture takes over in the same tab.
 let aktauGroundMap=null,aktauGroundLoading=null;const aktauGroundWaiters=new Set();
 function prepareAktauGround(T){if(aktauGroundMap)return Promise.resolve(true);if(aktauGroundLoading)return aktauGroundLoading;if(typeof document==='undefined')return Promise.resolve(false);
  aktauGroundLoading=(async()=>{let url=null;try{const {stallFetch}=await import('./asset-stall-load.mjs?v=1');url=URL.createObjectURL(new Blob([await stallFetch('./assets/environment/aktau-ground_1024.jpg?v=megascans-1')],{type:'image/jpeg'}));
   const t=await new T.TextureLoader().loadAsync(url);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;aktauGroundMap=t;for(const f of aktauGroundWaiters)f(t);aktauGroundWaiters.clear();return true}
  catch(e){console.warn('Aktau ground texture not loaded yet; it will be fetched again',e);return false}finally{if(url)URL.revokeObjectURL(url);aktauGroundLoading=null}})();return aktauGroundLoading}
 function install(win){
  const doc=win.document;let T=null;
  function create(THREE,layout,options={}){
   T=THREE;const theme=THEMES[layout.map];if(!theme)return null;const coarse=!!options.coarse,seed=layout.stage?layout.stage*97:[...layout.map].reduce((s,c)=>s+c.charCodeAt(0),0),
    horizon=new T.Color(layout.visual?.sky||'#9e8876'),owned={geometries:[],materials:[],textures:[]},keep=(list,x)=>(list.push(x),x);
   const root=new T.Group();root.name='BACKDROP-'+layout.map;
   // Clouds: one tileable noise texture shared by every sky of the session.
   const cloudSize=coarse?128:256,cloudData=new Uint8Array(cloudSize*cloudSize*4),cn=fbm(cloudSize,[[4,1],[8,.6],[16,.3]],seed+5);
   for(let i=0;i<cloudSize*cloudSize;i++){const v=Math.min(1,Math.max(0,(cn[i]-.3)*2.1))*255;cloudData[i*4]=cloudData[i*4+1]=cloudData[i*4+2]=v;cloudData[i*4+3]=255}
   const cloudTex=keep(owned.textures,new T.DataTexture(cloudData,cloudSize,cloudSize,T.RGBAFormat));cloudTex.wrapS=cloudTex.wrapT=T.RepeatWrapping;cloudTex.magFilter=T.LinearFilter;cloudTex.minFilter=T.LinearMipmapLinearFilter;cloudTex.generateMipmaps=true;cloudTex.needsUpdate=true;
   const sunDir=(options.sunDir||new T.Vector3(-100,180,50)).clone().normalize(),c=theme.clouds,
    skyMat=keep(owned.materials,new T.ShaderMaterial({vertexShader:SKY_VERT,fragmentShader:SKY_FRAG,side:T.BackSide,depthWrite:false,depthTest:true,fog:false,
     uniforms:{horizon:{value:horizon.clone()},mid:{value:new T.Color(horizon).lerp(new T.Color(theme.mid),.85)},zenith:{value:new T.Color(theme.zenith)},sunColor:{value:new T.Color(theme.sun)},sunDir:{value:sunDir},
      cloudLight:{value:new T.Color(c.light)},cloudShade:{value:new T.Color(c.shade)},furnace:{value:new T.Color(theme.furnace||'#000000')},soft:{value:theme.soft?1:0},time:{value:0},glow:{value:theme.glow},cover:{value:c.cover},scale:{value:c.scale},stars:{value:theme.stars?1:0},cloudTex:{value:cloudTex}}}));
   const dome=new T.Mesh(keep(owned.geometries,new T.SphereGeometry(1400,coarse?20:28,coarse?10:14)),skyMat);dome.name='Backdrop sky';dome.renderOrder=100;dome.frustumCulled=false;dome.castShadow=false;dome.receiveShadow=false;root.add(dome);
   // Distant silhouettes: one ring, fogged toward the horizon colour so it reads as far away.
   const skyline=new T.Color(theme.skyline),haze=horizon.clone(),sil=silhouetteCanvas(theme.silhouette,'#'+skyline.getHexString(),'#'+haze.getHexString(),seed+11,theme.ground==='snow'),silTex=keep(owned.textures,new T.CanvasTexture(sil));
   silTex.colorSpace=T.SRGBColorSpace;silTex.wrapS=T.RepeatWrapping;silTex.repeat.set(2,1);silTex.anisotropy=coarse?1:4;
   const ringMat=keep(owned.materials,new T.MeshBasicMaterial({map:silTex,transparent:true,depthWrite:false,fog:false,side:T.BackSide,toneMapped:false}));
   const ring=new T.Mesh(keep(owned.geometries,new T.CylinderGeometry(1100,1100,230,48,1,true)),ringMat);ring.name='Backdrop horizon';ring.position.y=100;ring.renderOrder=-90;ring.frustumCulled=false;ring.castShadow=false;ring.receiveShadow=false;root.add(ring);
   // Ground: a subdivided plane (vertex-colour mottling breaks the tiling) with a seamless procedural texture.
   const tile=(layout.map==='snow-communications'?44:layout.map==='ridge-relay'?95:35),size=coarse?256:512,aktau=layout.map==='aktau-harbor';
   // Aktau only: the adopted photo texture at repeat 3 (11.67 m tile = the old joint spacing).
   // Before it arrives a neutral grey stands in (never the old canvas apron); the waiter below
   // swaps the real texture in without a re-sortie. Other stages keep the canvas ground.
   const aktauTex=()=>{const t=aktauGroundMap.clone();t.repeat.set(3,3);t.anisotropy=coarse?2:4;t.needsUpdate=true;return keep(owned.textures,t)};
   let gTex;
   if(aktau&&aktauGroundMap)gTex=aktauTex();
   else if(aktau){gTex=keep(owned.textures,new T.DataTexture(new Uint8Array([125,127,124,255]),1,1));gTex.colorSpace=T.SRGBColorSpace;gTex.needsUpdate=true}
   else{gTex=keep(owned.textures,new T.CanvasTexture(groundCanvas(theme.ground,size,seed)));gTex.colorSpace=T.SRGBColorSpace;gTex.wrapS=gTex.wrapT=T.RepeatWrapping;gTex.anisotropy=coarse?2:4}
   const span=1600,seg=coarse?24:56;let floorGeometry; // nopperi-13: finer vertex macro
   if(layout.map==='river-city'){
    const half=span/2,k=layout.scale||1,cx=-137*k,cz=-65*k,reach=(620*k+200)/2,shape=new T.Shape();
    shape.moveTo(-half,-half);shape.lineTo(half,-half);shape.lineTo(half,half);shape.lineTo(-half,half);shape.closePath();
    const channel=new T.Path();channel.moveTo(cx-32,-cz-reach);channel.lineTo(cx-32,-cz+reach);channel.lineTo(cx+32,-cz+reach);channel.lineTo(cx+32,-cz-reach);channel.closePath();shape.holes.push(channel);
    floorGeometry=new T.ShapeGeometry(shape);
   }else if(layout.map==='aktau-harbor'){
    // The sea is a real drop east of the quay wall (stage-scenery draws it at y=-4), so the floor ends at the quay
    // edge (authored x=+55) instead of paving over the water. Shape Y maps to world -Z after the rotation below.
    const half=span/2,k=layout.scale||1,edge=55*k,shape=new T.Shape();
    shape.moveTo(-half,-half);shape.lineTo(half,-half);shape.lineTo(half,half);shape.lineTo(-half,half);shape.closePath();
    const sea=new T.Path();sea.moveTo(edge,-half);sea.lineTo(half,-half);sea.lineTo(half,half);sea.lineTo(edge,half);sea.closePath();shape.holes.push(sea);
    floorGeometry=new T.ShapeGeometry(shape);
   }else floorGeometry=new T.PlaneGeometry(span,span,seg,seg);
   const geo=keep(owned.geometries,floorGeometry);geo.rotateX(-Math.PI/2);
   const uv=geo.attributes.uv,pos=geo.attributes.position,colors=new Float32Array(pos.count*3),macro=fbm(64,[[3,1],[6,.8],[12,.6]],seed+21),lowTone=theme.ground==='snow'?.86:.58; // nopperi-13: stronger macro tone
   for(let i=0;i<pos.count;i++){uv.setXY(i,pos.getX(i)/tile,-pos.getZ(i)/tile);const m=sample(macro,64,(pos.getX(i)/span+.5)*.98,(pos.getZ(i)/span+.5)*.98),v=lowTone+(1-lowTone)*Math.min(1,m*1.5),w=sample(macro,64,(pos.getX(i)/span+.5)*.61+.37,(pos.getZ(i)/span+.5)*.61+.11);colors[i*3]=v*(.95+.09*w);colors[i*3+1]=v;colors[i*3+2]=v*(1.05-.09*w)}
   geo.setAttribute('color',new T.BufferAttribute(colors,3));
   const groundMat=keep(owned.materials,new T.MeshStandardMaterial({map:gTex,vertexColors:true,roughness:theme.ground==='snow'?.82:.9,metalness:.02}));
   // nopperi-13: sample the ground texture twice (second read rotated and rescaled) and blend by
   // world-space noise, plus a low-frequency macro tone and warm/cool drift, so the 35 m tile
   // period (joints, drain grates, checker patches) stops reading as a grid to the horizon.
   // No new textures or draw calls; two texture reads and a few noise taps per pixel.
   groundMat.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vGW;')
     .replace('#include <project_vertex>','#include <project_vertex>\nvGW=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
     varying vec3 vGW;
     float gHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
     float gNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(gHash(i),gHash(i+vec2(1,0)),f.x),mix(gHash(i+vec2(0,1)),gHash(i+vec2(1,1)),f.x),f.y);}`)
     .replace('#include <map_fragment>',`{ vec2 uv2=mat2(.80,-.60,.60,.80)*(vMapUv*.37)+vec2(.37,.71);
      float gBlend=smoothstep(.32,.68,gNoise(vGW.xz*.011)+.22*gNoise(vGW.xz*.043+5.));
      diffuseColor*=mix(texture2D(map,vMapUv),texture2D(map,uv2),gBlend*.88);
      float gMacro=gNoise(vGW.xz*.0055+3.7)*.62+gNoise(vGW.xz*.019+9.1)*.38;
      diffuseColor.rgb*=.80+.40*gMacro;
      float gWarm=gNoise(vGW.xz*.0085+17.3);
      diffuseColor.rgb*=mix(vec3(.93,.97,1.04),vec3(1.06,1.,.92),gWarm); }`);};
   groundMat.customProgramCacheKey=()=>'backdrop-ground-13';
   const ground=new T.Mesh(geo,groundMat);ground.name='Backdrop ground';ground.receiveShadow=true;ground.castShadow=false;ground.position.y=0;root.add(ground);
   let groundWaiter=null;
   if(aktau&&!aktauGroundMap){groundWaiter=()=>{groundWaiter=null;groundMat.map=aktauTex();groundMat.needsUpdate=true};aktauGroundWaiters.add(groundWaiter);prepareAktauGround(T)}
   let clock=0;
   return {root,theme,dome,ring,ground,
    // Dome and ring ride with the camera so they sit at infinity; the ground stays in the world.
    follow(camera){dome.position.copy(camera.position);ring.position.set(camera.position.x,100,camera.position.z)},
    tick(dt){clock+=dt;skyMat.uniforms.time.value=clock},
    stats:()=>({drawCalls:3,textures:owned.textures.length,triangles:(geo.index?geo.index.count:0)/3+dome.geometry.index.count/3+ring.geometry.index.count/3}),
    dispose(){if(groundWaiter){aktauGroundWaiters.delete(groundWaiter);groundWaiter=null}root.removeFromParent();for(const g of owned.geometries)g.dispose();for(const m of owned.materials)m.dispose();for(const t of owned.textures)t.dispose()}}
  }
  return {create,themes:THEMES,groundCanvas,silhouetteCanvas,fbm,prepareAktauGround,aktauGroundReady:()=>!!aktauGroundMap,aktauGroundTexture:()=>aktauGroundMap,aktauGroundWaiting:()=>aktauGroundWaiters.size,onAktauGround:f=>{if(aktauGroundMap){f(aktauGroundMap);return()=>{}}aktauGroundWaiters.add(f);return()=>aktauGroundWaiters.delete(f)}}
 }
 return Object.assign({install},{THEMES,fbm,rng,hex,mix,GROUNDS})
});
