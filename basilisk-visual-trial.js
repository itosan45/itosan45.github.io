// Meshy output has one continuous surface. Keep that surface intact while testing
// authored pivots. Only the feet are fully rigid, which lets the shared gait pin
// the exact sole vertices it samples.
export function prepareBasiliskTrial(T, root) {
 const mesh=root.getObjectByProperty('isMesh',true);
 if(!mesh?.geometry.attributes.position || !mesh.material.map)throw new Error('Basilisk trial asset is incomplete');
 const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone(), positions=geometry.attributes.position;
 geometry.applyMatrix4(new T.Matrix4().makeTranslation(-.12,.4804501,0).premultiply(new T.Matrix4().makeScale(4.9,5.4,4.5)));
 const minimum=-.4804501;
 const map=(x,y,z)=>new T.Vector3((x-.12)*4.9,(y-minimum)*5.4,z*4.5);
 const pivots=[];
 for(const [name,front,sign] of [['FL',true,-1],['FR',true,1],['RL',false,-1],['RR',false,1]]){
  const hip=map(front?-.20:.51,-.07,.46*sign);
  const knee=map(front?-.46:.77,-.252,.68*sign);
  const foot=map(front?-.44:.75,-.395,.69*sign);
  pivots.push([name+'_thigh',hip,-1],[name+'_shin',knee.clone().sub(hip),pivots.length],[name+'_foot',foot.clone().sub(knee),pivots.length+1]);
 }
 const turret=map(.19,.135,.067),breech=map(-.33,.26,.107),tip=map(-.947,.261,.108);
 pivots.push(['hullVisual',new T.Vector3(),-1],['turretVisual',turret,-1],['cannonVisual',breech.clone().sub(turret),13]);
 const modelPoint=i=>new T.Vector3(positions.getX(i)/4.9+.12,positions.getY(i)/5.4+minimum,positions.getZ(i)/4.5);
 const shellGroup=({x,y,z})=>{
  if(y>.207&&x<-.32&&Math.abs(z-.106)<.095)return 14;
  const ring=((x-.20)/.62)**2+((z-.067)/.55)**2;
  return y>.15&&(ring<1||y>.25)?13:12;
 };
 const index=new Uint16Array(positions.count*4),weight=new Float32Array(positions.count*4);
 for(let i=0;i<positions.count;i+=3){
  const corners=[modelPoint(i),modelPoint(i+1),modelPoint(i+2)];
  const center=new T.Vector3().add(corners[0]).add(corners[1]).add(corners[2]).divideScalar(3);
  const group=shellGroup(center);
  for(let j=0;j<3;j++){
   const {x,y,z}=corners[j],offset=(i+j)*4;
  let a=12,b=12,k=1;
  const side=Math.abs(z);
  if(group!==12){a=group}
  else if(side>.38&&y<-.057){
   const leg=(x<.12?0:2)+(z<0?0:1);
   const j=leg*3;
   if(y<-.385){a=j+2}
   else if(y<-.247){a=j+1;b=j+2;k=T.MathUtils.smoothstep(y,-.38,-.31)}
   else if(y<-.17){a=j;b=j+1;k=T.MathUtils.smoothstep(y,-.25,-.17)}
   else{a=j;b=12;k=(1-T.MathUtils.smoothstep(y,-.17,-.057))*T.MathUtils.smoothstep(side,.38,.53)}
  }
  index[offset]=a;index[offset+1]=b;weight[offset]=k;weight[offset+1]=1-k;
  }
 }
 geometry.computeBoundingBox();
 geometry.setAttribute('skinIndex',new T.BufferAttribute(index,4));
 geometry.setAttribute('skinWeight',new T.BufferAttribute(weight,4));
 const deckGeometry=new T.CylinderGeometry(1,1,.18,24);
 deckGeometry.scale(2.95,1,2.18);
 const deckMaterial=new T.MeshStandardMaterial({color:0x534735,roughness:.88,metalness:.35});
 return {geometry,pivots,material:mesh.material,turret,breech,tip,deckGeometry,deckMaterial,
  cannonDir:tip.clone().sub(breech).normalize(), steam:map(.68,.19,0),
  racks:[-1,1].map(sign=>({at:map(-.455,.07,sign*.45),sign})),
  guns:[-1,1].map(sign=>map(-.57,-.118,sign*.19)),rotary:map(-.56,-.18,0),
  core:new T.Box3(map(-.57,minimum,-.85),map(.89,.43,.85))};
}
