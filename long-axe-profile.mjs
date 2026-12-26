// Manually traced visible silhouette of user reference 1000002595.jpg (849x1280).
// These are projected photograph measurements, not recovered manufacturer CAD.
export const axePhotoTrace={
 imageSize:[849,1280],shaftOrigin:[191,190],shaftDirection:[82,430],top:[32,2],bottom:[163,560],bladeLength:6.3,
 outline:[['M',32,2],['C',10,20,2,140,2,245],['C',1,385,74,520,146,562],['Q',156,570,163,560],['L',183,523],['L',190,490],['C',157,444,143,394,138,350],['L',120,250],['L',113,187],['L',155,170],['L',149,128],['C',127,95,75,25,32,2]],
 // Cutting bevel follows the same outer curves, with its own inward boundary.
 bevel:[['M',32,2],['C',10,20,2,140,2,245],['C',1,385,74,520,146,562],['Q',156,570,163,560],['L',181,529],['C',130,488,94,426,75,350],['C',52,257,53,142,75,44],['Q',55,18,32,2]],
 landmarks:{tip:[32,2],upperBack:[149,128],upperShoulder:[155,170],notchTop:[113,187],notchBottom:[120,250],waist:[138,350],heel:[190,490],heelCorner:[183,523],lowerTip:[163,560],outerLower:[146,562]},
};
export function axePhotoPoint(point){const p=axePhotoTrace,d=Math.hypot(...p.shaftDirection),a=p.shaftDirection.map(v=>v/d),length=(p.bottom[0]-p.top[0])*a[0]+(p.bottom[1]-p.top[1])*a[1],scale=p.bladeLength/length;return[-6.6+((point[0]-p.top[0])*a[0]+(point[1]-p.top[1])*a[1])*scale,(-(point[0]-p.shaftOrigin[0])*a[1]+(point[1]-p.shaftOrigin[1])*a[0])*scale];}
export function tracedAxeShape(T,commands){const shape=new T.Shape();for(const [op,...raw]of commands){const p=[];for(let i=0;i<raw.length;i+=2)p.push(...axePhotoPoint(raw.slice(i,i+2)));if(op==='M')shape.moveTo(...p);else if(op==='L')shape.lineTo(...p);else if(op==='Q')shape.quadraticCurveTo(...p);else shape.bezierCurveTo(...p);}shape.closePath();return shape;}
export function buildLongAxeHead(T,axe){
 const jointX=-3.45,steel=axe.getObjectByName('axe-forged-head').material,dark=axe.getObjectByName('axe-socket').material,pinMat=new T.MeshStandardMaterial({color:0x718087,roughness:.56,metalness:.65});
 const geometry=(shape,depth)=>{const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:16,steps:1});g.translate(0,0,-depth/2);g.computeBoundingBox();g.computeBoundingSphere();return g;};
 for(const [name,path,depth]of [['axe-forged-head',axePhotoTrace.outline,.32],['axe-cutting-edge',axePhotoTrace.bevel,.34]]){const part=axe.getObjectByName(name);part.geometry.dispose();part.geometry=geometry(tracedAxeShape(T,path),depth);}
 // Central mounting tab: keep the user's requested 50% attachment position.
 const tab=new T.Shape();tab.moveTo(jointX-.546,.12);tab.lineTo(jointX+.546,.12);tab.lineTo(jointX+.546,1.35);tab.lineTo(jointX-.546,1.35);tab.closePath();const bridge=new T.Mesh(geometry(tab,.30),steel);bridge.name='axe-center-mounting-tab';axe.add(bridge);
 for(const part of [...axe.children])if(part.name==='axe-socket'||part.name==='axe-socket-pin')axe.remove(part);
 const box=(name,x,y,z,w,h,d,mat)=>{const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.name=name;mesh.position.set(x,y,z);axe.add(mesh);return mesh;};
 // A stepped split saddle and four round fasteners per face replace the flat
 // rectangular block/oval pin. The 1.092 width retains the user's 1.68x setting.
 box('axe-socket',jointX,.12,0,1.092,.64,.56,dark);
 box('axe-socket-step',jointX,.45,0,.86,.24,.52,dark);
 box('axe-socket-blade-clamp',jointX,.79,0,1.092,.92,.44,dark);
 for(const z of [-.27,.27])for(const x of [-.34,.34])for(const y of [.49,1.06]){const pin=new T.Mesh(new T.CylinderGeometry(.09,.09,.20,12),pinMat);pin.name='axe-socket-pin';pin.rotation.x=Math.PI/2;pin.position.set(jointX+x,y,z);axe.add(pin);}
 for(const x of [jointX-.61,jointX+.61]){const ring=new T.Mesh(new T.CylinderGeometry(.235,.235,.18,12),dark);ring.name='axe-socket-end-collar';ring.rotation.z=Math.PI/2;ring.position.set(x,0,0);axe.add(ring);}
 const cable=new T.CatmullRomCurve3([new T.Vector3(jointX-.43,-.22,0),new T.Vector3(jointX-.4,-.65,0),new T.Vector3(jointX+.08,-.75,0),new T.Vector3(jointX+.43,-.25,0)]);const tube=new T.Mesh(new T.TubeGeometry(cable,12,.055,6,false),dark);tube.name='axe-socket-cable';axe.add(tube);
 const cutCurves=tracedAxeShape(T,axePhotoTrace.outline).curves.slice(0,3),cutPoints=[];for(const curve of cutCurves){const points=curve.getPoints(4);cutPoints.push(...(cutPoints.length?points.slice(1):points));}axe.userData.meleeVariant.contactSegments=cutPoints.slice(1).map((p,i)=>[[cutPoints[i].x,cutPoints[i].y,0],[p.x,p.y,0]]);
 const tip=[...axePhotoPoint(axePhotoTrace.top),0],contact=[...axePhotoPoint(axePhotoTrace.bottom),0];for(const [key,value]of [['tip',tip],['contactBase',contact],['socket',[jointX,.12,0]]]){axe.userData[key]=value.slice();axe.userData.meleeVariant[key]=value.slice();}
 axe.userData.headProportions={reference:'1000002595.jpg',method:'projected-photo-cubic-trace',bladeLength:6.3,bodyHeight:9,bladeToBody:.7,socketX:jointX,socketAlongBlade:.5,hardwareWidth:1.092};
}
