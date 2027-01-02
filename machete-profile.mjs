// Middle weapon in user reference 1000002596.jpg. Manual projected-photo trace.
export const machetePhotoTrace={imageSize:[575,1280],crop:[110,480,535,638],scale:5.75/418,origin:[114,526],
 outline:[[114,486],[147,486],[148,519],[175,521],[175,509],[226,507],[229,521],[237,522],[237,521],[279,523],[282,533],[289,532],[289,508],[339,508],[339,520],[389,520],[519,502],[530,504],[532,526],[409,548],[404,560],[405,599],[433,605],[420,620],[403,633],[114,632]],
 grooves:[[[174,548],[230,585]],[[282,548],[336,585]]],bladeEdge:[[114,632],[403,633]],handleAxis:[[413,538],[521,515]],
};
export function machetePhotoPoint([x,y]){const p=machetePhotoTrace;return[-2.5+(x-p.origin[0])*p.scale,(y-p.origin[1])*p.scale];}
export function photoMacheteMetadata(){return{grip:[...machetePhotoPoint([510,517]),0],supportGrip:[...machetePhotoPoint([415,537]),0],tip:[...machetePhotoPoint([114,632]),0],contactBase:[...machetePhotoPoint([403,633]),0],contactSegments:[machetePhotoTrace.bladeEdge.map(p=>[...machetePhotoPoint(p),0]),[[...machetePhotoPoint([403,633]),0],[...machetePhotoPoint([433,605]),0]]],size:[5.75,147*machetePhotoTrace.scale,.44]};}
// One small deterministic texture shared by the blade, grip and clamps.
// Scratches are painted in surface coordinates; silhouette and collision stay rigid.
export function macheteWearMap(T){
 const width=256,height=128,data=new Uint8Array(width*height*4);
 const noise=(x,y)=>{let n=Math.imul(x+71,374761393)^Math.imul(y+19,668265263);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967295;};
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const sx=x/28,sy=y/28,ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy,lerp=(a,b,t)=>a+(b-a)*t,cloud=lerp(lerp(noise(ix,iy),noise(ix+1,iy),fx),lerp(noise(ix,iy+1),noise(ix+1,iy+1),fx),fy),grain=noise(x,y),scratch=noise(x>>3,y)>.982&&grain>.25;
  const grime=Math.max(0,.5-cloud)*.45+(y<12?.07:0),tone=.85+grain*.12-grime;
  const i=(y*width+x)*4;data[i]=Math.round(255*(scratch?1:tone));data[i+1]=Math.round(255*(scratch?1:tone-grime*.16));data[i+2]=Math.round(255*(scratch?1:tone-grime*.32));data[i+3]=255;
 }
 const map=new T.DataTexture(data,width,height,T.RGBAFormat);map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;return map;
}
export function buildPhotoMachete(T,g,materials){
 const {steel,dark}=materials,body=steel.clone(),edge=materials.edge.clone(),wear=macheteWearMap(T);body.color.setHex(0x8999a5);body.roughness=.72;body.map=wear;edge.map=wear;edge.roughness=.46;const clampMaterial=body.clone();clampMaterial.color.multiplyScalar(.72);
 const shape=points=>{const s=new T.Shape();points.map(machetePhotoPoint).forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s;};
 const plate=(name,points,depth,material)=>{const geo=new T.ExtrudeGeometry(shape(points),{depth,bevelEnabled:false,steps:1});geo.translate(0,0,-depth/2);const position=geo.attributes.position,uv=geo.attributes.uv;for(let i=0;i<position.count;i++)uv.setXY(i,(position.getX(i)+2.5)/5.75,(position.getY(i)+.56)/2.03);const mesh=new T.Mesh(geo,material);mesh.name=name;g.add(mesh);return mesh;};
 plate('machete-forged-blade',machetePhotoTrace.outline,.24,body);
 plate('machete-cutting-edge',[[114,606],[404,606],[433,605],[420,620],[403,633],[114,632]],.26,edge);
 const block=(name,rect,depth,mat)=>plate(name,[[rect[0],rect[1]],[rect[2],rect[1]],[rect[2],rect[3]],[rect[0],rect[3]]],depth,mat);
 for(const [i,rect]of [[0,[177,510,225,529]],[1,[239,523,278,535]],[2,[292,510,337,531]]])block('machete-spine-clamp-'+i,rect,.44,clampMaterial);
 // Recess-like dark slots with rounded metal lips, repeated on both faces.
 for(const [i,[a,b]]of machetePhotoTrace.grooves.entries()){
  const p=machetePhotoPoint(a),q=machetePhotoPoint(b),length=Math.hypot(q[0]-p[0],q[1]-p[1]),angle=Math.atan2(q[1]-p[1],q[0]-p[0]);
  for(const side of [-1,1])for(const [suffix,width,depth,z,mat]of [['lip',.15,.018,side*.129,edge],['slot',.066,.012,side*.144,dark]]){const r=width/2,s=new T.Shape();s.moveTo(-length/2,-r);s.lineTo(length/2,-r);s.absarc(length/2,0,r,-Math.PI/2,Math.PI/2,false);s.lineTo(-length/2,r);s.absarc(-length/2,0,r,Math.PI/2,Math.PI*1.5,false);const geo=new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:6});geo.translate(0,0,-depth/2);const mesh=new T.Mesh(geo,mat);mesh.name=`machete-groove-${i}-${suffix}`;mesh.position.set((p[0]+q[0])/2,(p[1]+q[1])/2,z);mesh.rotation.z=angle;g.add(mesh);}
 }
 plate('machete-grip',[[414,524],[516,509],[519,526],[416,544]],.30,body);
 plate('machete-pommel',[[518,503],[530,504],[532,526],[521,528]],.34,dark);
 // Three shallow index marks follow the slanted grip, rather than adding a guard.
 for(const x of [435,461,487]){const y=538+(x-413)*(515-538)/(521-413);plate('machete-grip-index',[[x-3,y-4],[x+3,y-5],[x+4,y+3],[x-2,y+4]],.315,dark);}
 g.userData.weathering={textureSize:[256,128],deterministic:true,geometryChanged:false};g.userData.sourceAsset='photo-traced-machete';g.userData.photoProfile={reference:'1000002596.jpg',region:'middle weapon',totalPixels:418,bladeBodyPixels:290,heightPixels:147,bladeToTotal:290/418,heightToTotal:147/418,handleAngleDegrees:Math.atan2(-23,108)*180/Math.PI,grooves:2};
}
