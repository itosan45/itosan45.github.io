// Original armored missile pod. Geometry is baked into material batches: housing, cells, latches, the loaded missiles (vertex colours) and the lid.
// 2026-10-30 user: the Double Zeta Gundam's launchers sit behind a lid that opens and then the missiles are in plain view. So the muzzle face is closed by a
// hinged lid (opened by legion-rig.js while the pod fires) and every cell holds a white missile with a red band and a dark nose that shows when it is open.
export function createMissilePod(T,count=3){
 const root=new T.Group(),batches=[[],[],[],[],[]];
 const add=(geometry,material,position=[0,0,0],rotation=[0,0,0],color=null)=>{
  const matrix=new T.Matrix4().compose(new T.Vector3(...position),new T.Quaternion().setFromEuler(new T.Euler(...rotation)),new T.Vector3(1,1,1));
  const g=geometry.index?geometry.toNonIndexed():geometry.clone();g.applyMatrix4(matrix);
  if(color){const n=g.getAttribute('position').count,c=new Float32Array(n*3);for(let i=0;i<n;i++){c[i*3]=color[0];c[i*3+1]=color[1];c[i*3+2]=color[2]}g.setAttribute('color',new T.BufferAttribute(c,3))}
  batches[material].push(g);geometry.dispose();
 };
 const outline=(w,h,c)=>{const s=new T.Shape(),points=[[-w/2+c,-h/2],[w/2-c,-h/2],[w/2,-h/2+c],[w/2,h/2-c],[w/2-c,h/2],[-w/2+c,h/2],[-w/2,h/2-c],[-w/2,-h/2+c]];points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s;};
 const ports=[];
 if(count===5){for(const x of [-.38,.38])ports.push(new T.Vector3(x,.27,-1.25));for(const x of [-.46,0,.46])ports.push(new T.Vector3(x,-.22,-1.25));}
 else for(const x of (count===2?[-.38,.38]:[-.46,0,.46]))ports.push(new T.Vector3(x,0,-1.25));
 const shell=outline(1.72,count===5?1.18:.64,.12);
 for(const p of ports){const hole=new T.Path();hole.absarc(p.x,p.y,(count===2||count===5&&p.y>0)?.225:.175,0,Math.PI*2,true);shell.holes.push(hole);}
 add(new T.ExtrudeGeometry(shell,{depth:2.4,bevelEnabled:true,bevelSize:.035,bevelThickness:.035,bevelSegments:1,steps:1,curveSegments:10}),0,[0,0,-1.2]);
 // Closed rear plate and a raised inspection cover, separate from the launch face.
 add(new T.ExtrudeGeometry(outline(1.63,count===5?1.1:.57,.1),{depth:.08,bevelEnabled:false}),0,[0,0,1.16]);
 add(new T.BoxGeometry(1.16,.37,.045),1,[0,0,1.26]);
 for(const p of ports){
  add(new T.CylinderGeometry((count===2||count===5&&p.y>0)?.215:.165,(count===2||count===5&&p.y>0)?.215:.165,2.28,10,1,true),1,[p.x,p.y,0],[Math.PI/2,0,0]);
  // the missile sitting in this cell: white round, red band, dark nose reaching the muzzle plane (linear colours)
  const r=((count===2||count===5&&p.y>0)?.215:.165)*.86;
  add(new T.CylinderGeometry(r,r,.7,10,1,true),3,[p.x,p.y,-.75],[Math.PI/2,0,0],[.8,.82,.78]);
  add(new T.CylinderGeometry(r*1.06,r*1.06,.2,10,1,true),3,[p.x,p.y,-1.14],[Math.PI/2,0,0],[.75,.035,.02]);
  add(new T.ConeGeometry(r,.3,10),3,[p.x,p.y,-1.39],[-Math.PI/2,0,0],[.07,.075,.085]);
 }
 // Saddle, rail, and two structural cheeks carry the load into a dorsal hardpoint.
 add(new T.BoxGeometry(.85,.13,1.45),1,[0,count===5?-.67:-.4,.1]);
 for(const x of [-.32,.32]){
  add(new T.BoxGeometry(.14,.56,.75),1,[x,count===5?-.95:-.68,.45]);
  add(new T.CylinderGeometry(.14,.14,.055,10),3,[x+(x>0?.09:-.09),(count===5?-.75:-.48),.42],[0,0,Math.PI/2],[.2,.21,.23]);
 }
 add(new T.ExtrudeGeometry(outline(.92,.29,.06),{depth:.9,bevelEnabled:false}),0,[0,count===5?-1.23:-.96,.06]);
 for(const x of [-.58,.58])add(new T.BoxGeometry(.07,.015,.4),3,[x,count===5?.625:.355,.35],[0,0,0],[.2,.21,.23]);
 // The lid: a chamfered plate hanging from a hinge along the top edge of the muzzle face; legion-rig.js swings it up and forward while the pod fires.
 const lh=count===5?1.18:.64,lidH=lh+.08,hinge=new T.Group();hinge.name='pod lid hinge';hinge.position.set(0,lh/2+.04,-1.6);
 add(new T.ExtrudeGeometry(outline(1.8,lidH,.13),{depth:.07,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:1,steps:1,curveSegments:8}),4,[0,-lidH/2,-.07]);
 for(const x of [-.5,.5])add(new T.BoxGeometry(.07,lidH*.78,.035),4,[x,-lidH/2,-.095]);
 add(new T.BoxGeometry(1.1,.07,.03),4,[0,-lidH+.1,-.09]);
 root.add(hinge);
 const materials=[new T.MeshStandardMaterial({color:0x41535e,metalness:.65,roughness:.48}),new T.MeshStandardMaterial({color:0x152129,metalness:.7,roughness:.5}),new T.MeshStandardMaterial({color:0x617078,metalness:.6,roughness:.48}),new T.MeshStandardMaterial({vertexColors:true,metalness:.15,roughness:.5,emissive:0x383838})];
 materials[4]=materials[0];
 batches.forEach((geometries,index)=>{
  if(!geometries.length)return;
  const values=index===3?{position:[],normal:[],color:[]}:{position:[],normal:[]};
  for(const geometry of geometries){for(const key of Object.keys(values)){const a=geometry.getAttribute(key);for(let i=0;i<a.array.length;i++)values[key].push(a.array[i]);}geometry.dispose();}
  const geometry=new T.BufferGeometry();for(const key of Object.keys(values))geometry.setAttribute(key,new T.Float32BufferAttribute(values[key],3));
  geometry.computeBoundingBox();geometry.computeBoundingSphere();const mesh=new T.Mesh(geometry,materials[index]);mesh.name=['pod armored chamfered housing','pod cells and hardpoint saddle','pod unused','pod loaded missiles and latches','pod lid'][index];(index===4?hinge:root).add(mesh);
 });
 root.name='dorsal-three-cell-missile-pod';root.userData.lidOpenAngle=1.75;root.userData.missileCount=count;root.userData.muzzlePorts=(count===5?ports.slice(2):ports).map(p=>p.toArray());if(count===5)root.userData.launcherPorts=ports.slice(0,2).map(p=>p.toArray());root.userData.sourceAsset='original shoulder pod geometry';return root;
}
