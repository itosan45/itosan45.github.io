/* Triangle-aligned terrain queries. Pure numeric math; no Three or game state. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TerrainField=api})(globalThis,function(){
 'use strict';
 const EPS=1e-8,finite=Number.isFinite;
 function create(spec={}){
  const {columns,rows,width,depth,minX=0,minZ=0,heights}=spec;
  if(!Number.isInteger(columns)||columns<2||!Number.isInteger(rows)||rows<2||!finite(width)||width<=0||!finite(depth)||depth<=0||!finite(minX)||!finite(minZ)||heights?.length!==columns*rows||!Array.from(heights).every(finite))throw new RangeError('Invalid terrain grid');
  const data=Float64Array.from(heights),dx=width/(columns-1),dz=depth/(rows-1),maxX=minX+width,maxZ=minZ+depth;
  function cell(x,z){if(!finite(x)||!finite(z)||x<minX-EPS||x>maxX+EPS||z<minZ-EPS||z>maxZ+EPS)return null;const gx=Math.max(0,Math.min(columns-1,(x-minX)/dx)),gz=Math.max(0,Math.min(rows-1,(z-minZ)/dz)),i=Math.min(columns-2,Math.floor(gx)),j=Math.min(rows-2,Math.floor(gz));return{i,j,u:gx-i,v:gz-j}}
  function plane(i,j,upper){const k=j*columns+i,a=data[k],b=data[k+1],c=data[k+columns],d=data[k+columns+1],sx=(upper?d-c:b-a)/dx,sz=(upper?d-b:c-a)/dz;return{sx,sz,base:upper?b+c-d:a,x:minX+i*dx,z:minZ+j*dz}}
  function height(x,z){const q=cell(x,z);if(!q)return null;const p=plane(q.i,q.j,q.u+q.v>1);return p.base+p.sx*q.u*dx+p.sz*q.v*dz}
  function normal(x,z){const q=cell(x,z);if(!q)return null;const p=plane(q.i,q.j,q.u+q.v>1),n=Math.hypot(p.sx,1,p.sz);return[-p.sx/n,1/n,-p.sz/n]}
  function segment(a,b,pad=0){
   if(!a||!b||a.length<3||b.length<3||![...a,...b,pad].every(finite))return null;
   const vx=b[0]-a[0],vy=b[1]-a[1],vz=b[2]-a[2];let enter=0,leave=1;
   for(const [start,delta,low,high]of [[a[0],vx,minX,maxX],[a[2],vz,minZ,maxZ]]){if(Math.abs(delta)<EPS){if(start<low-EPS||start>high+EPS)return null;continue}let lo=(low-start)/delta,hi=(high-start)/delta;if(lo>hi)[lo,hi]=[hi,lo];enter=Math.max(enter,lo);leave=Math.min(leave,hi);if(enter>leave+EPS)return null}
   const q=cell(a[0]+vx*enter,a[2]+vz*enter);if(!q)return null;let i=q.i,j=q.j,at=enter;
   const stepX=Math.sign(vx),stepZ=Math.sign(vz),strideX=Math.abs(vx)>EPS?dx/Math.abs(vx):Infinity,strideZ=Math.abs(vz)>EPS?dz/Math.abs(vz):Infinity;
   let crossX=Math.abs(vx)>EPS?(minX+(stepX>0?i+1:i)*dx-a[0])/vx:Infinity,crossZ=Math.abs(vz)>EPS?(minZ+(stepZ>0?j+1:j)*dz-a[2])/vz:Infinity;
   for(let guard=0;guard<columns+rows+8&&i>=0&&i<columns-1&&j>=0&&j<rows-1;guard++){
    const end=Math.min(leave,crossX,crossZ);let first=null;
    for(const upper of [false,true]){
     const p=plane(i,j,upper),h=t=>p.base+p.sx*(a[0]+vx*t-p.x)+p.sz*(a[2]+vz*t-p.z)+Math.max(0,pad),inside=t=>{const u=(a[0]+vx*t-p.x)/dx,v=(a[2]+vz*t-p.z)/dz;return u>=-EPS&&u<=1+EPS&&v>=-EPS&&v<=1+EPS&&(upper?u+v>=1-EPS:u+v<=1+EPS)};
     let hit=null;if(inside(at)&&a[1]+vy*at<=h(at)+EPS)hit=at;
     else{const slope=vy-p.sx*vx-p.sz*vz;if(Math.abs(slope)>EPS){const t=(h(0)-a[1])/slope;if(t>=at-EPS&&t<=end+EPS&&inside(t))hit=Math.max(at,Math.min(end,t))}}
     if(hit!==null&&(!first||hit<first.t)){const n=Math.hypot(p.sx,1,p.sz);first={t:hit,point:[a[0]+vx*hit,a[1]+vy*hit,a[2]+vz*hit],normal:[-p.sx/n,1/n,-p.sz/n]}}
    }
    if(first)return first;if(end>=leave-EPS)return null;
    const throughX=crossX<=end+EPS,throughZ=crossZ<=end+EPS;if(!throughX&&!throughZ)return null;if(throughX){i+=stepX;crossX+=strideX}if(throughZ){j+=stepZ;crossZ+=strideZ}at=end;
   }
   return null;
  }
  function walkable(a,b,radius=0,maxSlopeDeg=38){
   if(!a||!b||![...a,...b,radius,maxSlopeDeg].every(finite))return false;
   const x=b[0]-a[0],z=b[2]-a[2],length=Math.hypot(x,z),steps=Math.max(1,Math.ceil(length/Math.min(dx,dz)*2)),limit=Math.cos(maxSlopeDeg*Math.PI/180),side=length>EPS?[-z/length*radius,x/length*radius]:[radius,0];
   // Side samples clamp to the grid edge: a unit standing on the terrain border (CAIRN spawns at z=400, the ridge
   // grid's south edge) otherwise samples outside the grid, normal() returns null, and every uphill step is vetoed,
   // leaving only a slow downhill creep along the edge (2026-12-30 user report: third wingman barely moves).
   for(let k=0;k<=steps;k++){const t=k/steps;for(const s of radius>0?[-1,0,1]:[0]){const n=normal(Math.max(minX,Math.min(maxX,a[0]+x*t+side[0]*s)),Math.max(minZ,Math.min(maxZ,a[2]+z*t+side[1]*s)));if(!n||n[1]<limit-EPS)return false}}
   return true;
  }
  function slide(next,previous,radius=2.8,maxSlopeDeg=38){
   const prev=previous?.length===3&&previous.every(finite)?previous.slice():[0,0,0];if(!next||next.length!==3||!next.every(finite))return prev;
   const floor=height(prev[0],prev[2]);if(floor===null||prev[1]>floor+.3)return next.slice();
   function legal(p){const h=height(p[0],p[2]);if(h===null)return false;return h<=floor+EPS||walkable(prev,p,Math.max(0,finite(radius)?radius:0),maxSlopeDeg)}
   if(legal(next))return next.slice();for(const p of [[next[0],next[1],prev[2]],[prev[0],next[1],next[2]]])if(legal(p))return p;return[prev[0],next[1],prev[2]];
  }
  return Object.freeze({columns,rows,width,depth,minX,minZ,maxX,maxZ,height,normal,segment,slide,walkable});
 }
 return{create};
});
