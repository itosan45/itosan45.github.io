/* Shared framing math: no allocation of scene objects or changes to combat timing. */
(function(root){
 'use strict';
 function frame(a,b,aspect,side=1){
  const dx=b.x-a.x,dz=b.z-a.z,separation=Math.hypot(dx,dz),tx=separation>.001?dx/separation:0,tz=separation>.001?dz/separation:-1;
  const focus={x:(a.x+b.x)/2,y:(a.y+b.y)/2+4.5,z:(a.z+b.z)/2};
  const tan=Math.tan(50*Math.PI/360),halfHeight=(Math.abs(b.y-a.y)+10)/2+1;
  const distance=Math.max(19,halfHeight/tan+3,(separation/2+5)/(tan*Math.max(.35,aspect))+3);
  return {focus,eye:{x:focus.x+tz*side*distance-tx*2.5,y:focus.y+2.5,z:focus.z-tx*side*distance-tz*2.5},fov:50,distance};
 }
 const api={frame};if(typeof module==='object'&&module.exports)module.exports=api;else root.MeleeCamera=api;
})(typeof globalThis==='undefined'?this:globalThis);
