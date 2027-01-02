import {buildBeamSpearHead} from './beam-spear-profile.mjs';
import {buildPhotoMachete,photoMacheteMetadata,macheteWearMap} from './machete-profile.mjs';
import {buildLongAxeHead,axePhotoPoint} from './long-axe-profile.mjs';
// Source coordinates: long axis X, striking end -X. Mount using grip;
// never recenter the geometry without applying the same transform to metadata.
const definitions={
 pile_bunker:{id:'pile_bunker',displayName:'パイルバンカー',style:'drive',grip:[.65,-.55,0],forearmSupport:[1.25,.12,0],tip:[-2.5,0,0],contactBase:[-1.6,0,0],size:[4.15,1.66,.94],strokeLength:1.35,strokeNodeName:'strokeGroup',strokeAxis:[-1,0,0],strokeMax:1.35},
 long_axe:{id:'long_axe',displayName:'ロングアックス',style:'axe',grip:[5.45,0,0],supportGrip:[4.25,0,0],tip:[...axePhotoPoint([32,2]),0],contactBase:[...axePhotoPoint([163,560]),0],size:[12.6,3.06,.74]},
 machete:{id:'machete',displayName:'ナタ',style:'machete',...photoMacheteMetadata()},
};

export function meleeVariant(id){
 if(!Object.prototype.hasOwnProperty.call(definitions,id))throw new RangeError(`Unknown melee variant: ${id}`);
 const meta=definitions[id];
 return Object.fromEntries(Object.entries(meta).map(([key,value])=>[key,Array.isArray(value)?value.slice():value]));
}

export function createMeleeVariant(T,id,options={}){
 const meta=meleeVariant(id);if(id==='long_axe'&&options.wideGrip)meta.supportGrip=[.15,0,0];const g=new T.Group();g.name=`weapon_${id}`;g.userData={...meta,meleeVariant:{...meta,grip:meta.grip.slice(),...(meta.supportGrip?{supportGrip:meta.supportGrip.slice()}:{} )}};
 const steel=new T.MeshStandardMaterial({color:0x75838a,metalness:.6,roughness:.48}),edge=new T.MeshStandardMaterial({color:0xc3d0d2,metalness:.7,roughness:.3}),dark=new T.MeshStandardMaterial({color:0x38414a,metalness:.4,roughness:.6}),gripMat=new T.MeshStandardMaterial({color:0x443f31,metalness:.25,roughness:.85}),accent=new T.MeshStandardMaterial({color:0xb48749,metalness:.7,roughness:.5});
 const mesh=(parent,name,geometry,material,x=0,y=0,z=0)=>{const m=new T.Mesh(geometry,material);m.name=name;m.position.set(x,y,z);parent.add(m);return m};
 const tube=(parent,name,x,y,z,r,length,material)=>{const m=mesh(parent,name,new T.CylinderGeometry(r,r,length,10),material,x,y,z);m.rotation.z=Math.PI/2;return m};
 const box=(name,x,y,z,w,h,d,material,parent=g)=>mesh(parent,name,new T.BoxGeometry(w,h,d),material,x,y,z);
 const plate=(name,points,depth,material)=>{const shape=new T.Shape();shape.moveTo(...points[0]);for(const p of points.slice(1))shape.lineTo(...p);shape.closePath();const geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:1,steps:1});geometry.translate(0,0,-depth/2);return mesh(g,name,geometry,material)};
 if(options.beamHead){const wear=macheteWearMap(T);steel.map=wear;steel.roughness=.7;gripMat.map=wear;accent.map=wear;}
 if(id==='pile_bunker'){
  tube(g,'bunker-housing',0,0,0,.42,2,steel);
  tube(g,'bunker-front-collar',-1,0,0,.47,.22,dark);
  tube(g,'bunker-breech',.95,0,0,.47,.24,accent);
  for(const z of [-.35,.35])tube(g,'bunker-guide-rail',-.05,.24,z,.065,2.1,edge);
  plate('bunker-top-link',[[-.85,.31],[-.5,.31],[-.13,.7],[.73,.7],[.73,.56],[-.04,.56],[-.38,.2],[-.85,.2]],.18,steel);
  box('bunker-rear-lock',1,.5,0,.6,.18,.48,dark);
  const drum=mesh(g,'bunker-charge-drum',new T.CylinderGeometry(.38,.38,.7,12),dark,-.1,-.58,0);drum.rotation.x=Math.PI/2;
  for(const z of [-.36,.36]){const cap=mesh(g,'bunker-drum-cap',new T.CylinderGeometry(.32,.32,.04,12),steel,-.1,-.58,z);cap.rotation.x=Math.PI/2;}
  box('bunker-grip',.65,-.55,0,.25,.56,.28,gripMat);
  box('bunker-hand-guard',.65,-.79,0,.64,.08,.4,dark);
  // Open saddle makes forearm support readable; the wrist remains free.
  box('bunker-forearm-bed',1.25,.12,0,.8,.16,.65,dark);
  for(const z of [-.38,.38])box('bunker-forearm-side',1.25,.28,z,.8,.36,.12,steel);
  const stroke=new T.Group();stroke.name='strokeGroup';g.add(stroke);
  tube(stroke,'bunker-pile',-.75,0,0,.14,2.1,edge); // 2026-12-20: longer rod, hidden in the housing at rest, so the full 1.35 m shot never shows its back end
  const point=mesh(stroke,'bunker-point',new T.ConeGeometry(.14,.8,10),edge,-2.1);point.rotation.z=Math.PI/2;
  g.userData.stroke=0;
 }else if(id==='long_axe'){
  tube(g,'axe-shaft',options.beamHead?.7:-.175,0,0,.105,options.beamHead?10.4:12.15,steel);
  g.userData.mountReferenceLength=9.1;g.userData.sourceAsset='photo-traced-long-axe';
  tube(g,'axe-pommel',5.9,0,0,.16,.2,dark);
  for(const [i,x] of [[0,meta.grip[0]],[1,meta.supportGrip[0]]]){
   tube(g,`axe-grip-${i}`,x,0,0,.14,.72,gripMat);
   for(const dx of [-.36,.36])tube(g,'axe-grip-collar',x+dx,0,0,.16,.07,accent);
  }
  if(options.beamHead){
   buildBeamSpearHead(T,g);
  }else{
  plate('axe-forged-head',[[-2.8,-.1],[-2.15,-.16],[-1.82,.32],[-1.35,.62],[-1.45,1.5],[-2.05,1.44],[-2.65,1.12],[-3.1,.72],[-2.83,.48]],.32,steel);
  plate('axe-cutting-edge',[[-3.1,.72],[-2.65,1.12],[-2.05,1.44],[-1.45,1.5],[-1.43,1.28],[-2.0,1.23],[-2.52,.95],[-2.94,.58]],.34,edge);
  box('axe-socket',-2.15,.12,0,.65,.55,.4,dark);
  for(const z of [-.205,.205])mesh(g,'axe-socket-pin',new T.CylinderGeometry(.09,.09,.025,8),accent,-2.15,.14,z).rotation.x=Math.PI/2;
  buildLongAxeHead(T,g);
  }
 }else{
  buildPhotoMachete(T,g,{steel,edge,dark,gripMat});
 }
 return g;
}

// Absolute normalized stroke, so repeated updates never accumulate or rotate
// the housing. Call after cloning: getObjectByName resolves that clone's spike.
export function setMeleeStroke(group,amount){
 const stroke=group.getObjectByName('strokeGroup');if(!stroke)return;
 const t=Number.isFinite(amount)?Math.max(0,Math.min(1,amount)):0;
 stroke.position.x=t?-t*group.userData.strokeLength:0;group.userData.stroke=t;
}
