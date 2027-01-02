import {macheteWearMap} from './machete-profile.mjs';
// User photo 1000002597.jpg, projected manual trace of the flaming spear head.
export const beamSpearPhoto={imageSize:[1280,1280],tip:[29,286],base:[492,472],
 flame:[[29,286],[66,291],[85,303],[120,300],[139,315],[164,312],[181,327],[207,322],[225,337],[247,332],[261,349],[280,343],[295,364],[311,352],[324,374],[344,363],[358,389],[376,363],[388,392],[405,377],[417,406],[434,386],[447,414],[463,393],[474,422],[490,411],[501,446],[494,473],[468,486],[451,505],[430,504],[414,520],[395,522],[378,503],[358,499],[341,482],[324,480],[304,461],[281,457],[260,442],[239,438],[215,419],[194,416],[174,399],[153,395],[132,378],[109,374],[91,357],[69,349],[51,329],[35,312]],
 core:[[178,351],[489,448],[497,472],[458,493]],ridge:[[178,351],[474,461],[497,472],[463,478]]};
export function spearPhotoPoint([x,y]){const [tx,ty]=beamSpearPhoto.tip,[bx,by]=beamSpearPhoto.base,dx=bx-tx,dy=by-ty,l=Math.hypot(dx,dy),k=6.3/l;return[-6.6+((x-tx)*dx+(y-ty)*dy)/l*k,(-(x-tx)*dy+(y-ty)*dx)/l*k];}
function flameTexture(T){
 const w=128,h=64,pixels=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=x*Math.PI*2/w,v=y*Math.PI*2/h,streak=.5+.22*Math.sin(u*4+Math.sin(v*2)*2)+.16*Math.sin(u*9-v*2)+.1*Math.sin(u*18+v*4),value=Math.round(175+80*Math.max(0,Math.min(1,streak))),i=(y*w+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=value;pixels[i+3]=255;}
 const texture=new T.DataTexture(pixels,w,h,T.RGBAFormat);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.minFilter=texture.magFilter=T.LinearFilter;texture.needsUpdate=true;return texture;
}
export function buildBeamSpearHead(T,g){
 const plate=(name,points,depth,material)=>{const shape=new T.Shape();points.map(spearPhotoPoint).forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();const geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,steps:1});geometry.translate(0,0,-depth/2);const positions=geometry.attributes.position,uv=geometry.attributes.uv;for(let i=0;i<positions.count;i++)uv.setXY(i,(positions.getX(i)+6.6)/6.3,(positions.getY(i)+1)/2);const mesh=new T.Mesh(geometry,material);mesh.name=name;g.add(mesh);return mesh;};
 const wear=macheteWearMap(T),flow=flameTexture(T);
 const flame=new T.MeshBasicMaterial({color:0xffb51e,transparent:true,opacity:.88,side:T.DoubleSide,depthWrite:false,toneMapped:false}),hot=new T.MeshBasicMaterial({color:0xffef66,side:T.DoubleSide,toneMapped:false}),core=new T.MeshStandardMaterial({color:0x10161c,metalness:.35,roughness:.7}),ridge=new T.MeshStandardMaterial({color:0x26313a,metalness:.45,roughness:.6});
 core.map=wear;ridge.map=wear;flame.map=flow;hot.map=flow;
 const outer=plate('beam-spear-flame',beamSpearPhoto.flame,.13,flame);outer.userData.energyBlade=true;outer.castShadow=false;outer.onBeforeRender=()=>{const time=performance.now()*.001;flow.offset.x=time*.7;flame.opacity=.84+.06*Math.sin(time*9);};
 const inner=beamSpearPhoto.flame.map(([x,y])=>{const [tx,ty]=beamSpearPhoto.tip,[bx,by]=beamSpearPhoto.base,dx=bx-tx,dy=by-ty,l=Math.hypot(dx,dy),t=((x-tx)*dx+(y-ty)*dy)/(l*l),cx=tx+t*dx,cy=ty+t*dy;return[cx+(x-cx)*.67,cy+(y-cy)*.67];});
 const light=plate('beam-spear-hot-core',inner,.145,hot);light.userData.energyBlade=true;light.castShadow=false;
 plate('beam-spear-metal-core',beamSpearPhoto.core,.23,core);plate('beam-spear-metal-ridge',beamSpearPhoto.ridge,.29,ridge);
 const collar=new T.Mesh(new T.CylinderGeometry(.23,.23,.5,10),core);collar.rotation.z=Math.PI/2;collar.position.set(-.3,0,0);collar.name='beam-spear-emitter';g.add(collar);
 const points=beamSpearPhoto.flame.map(p=>[...spearPhotoPoint(p),0]),tip=[...spearPhotoPoint(beamSpearPhoto.tip),0],base=[...spearPhotoPoint(beamSpearPhoto.base),0];
 Object.assign(g.userData,{sourceAsset:'shared-haft-beam-spear',tip,contactBase:base,socket:base.slice(),weathering:{metalOnly:true,textureSize:[256,128]},energyEffect:{textureSize:[128,64],flow:true},photoProfile:{reference:'1000002597.jpg',method:'manual projected-photo trace',headPixels:Math.hypot(463,186),coreToHead:Math.hypot(319,121)/Math.hypot(463,186),flamePoints:points.length}});
 const contactSegments=[];for(let x=-6.45;x<-.3;x+=.45){const crossings=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];if((a[0]<=x&&b[0]>x)||(b[0]<=x&&a[0]>x))crossings.push(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]));}crossings.sort((a,b)=>a-b);for(let i=0;i+1<crossings.length;i+=2)contactSegments.push([[x,crossings[i],0],[x,crossings[i+1],0]]);}
 Object.assign(g.userData.meleeVariant,{tip:tip.slice(),contactBase:base.slice(),socket:base.slice(),edgeAim:[...spearPhotoPoint([395,522]),0],contactSegments});
}
