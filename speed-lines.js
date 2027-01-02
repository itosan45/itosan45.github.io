/* Boost speed lines and edge vignette (2026-11-29, learned from same-genre gameplay: Missing Link's boost dashes add
 * radial streaks at the screen edges and a dark vignette that deepens with thruster output; camera grammar only, no
 * art copied). A half-resolution 2D overlay under the HUD: streaks are redrawn at random angles every frame between
 * 55% and 100% of the way from the centre to the corners, so the middle of the screen (the target) stays clear.
 * update(level, dt) is called from the battle frame; present() from every drawn frame hides the overlay when the
 * battle frame did not run (story scenes, menus, pause). */
(function(root){
 'use strict';
 let cv=null,ctx=null,k=0,last=-1e9;
 function ensure(){if(cv||!root.document?.body)return!!cv;cv=document.createElement('canvas');cv.id='speedLines';cv.setAttribute('aria-hidden','true');
  cv.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;display:none';const hud=document.getElementById('hud');if(hud?.parentNode)hud.parentNode.insertBefore(cv,hud);else document.body.appendChild(cv);ctx=cv.getContext('2d');return true} // before the HUD, so it paints under it
 function update(level,dt){if(!ensure())return;last=performance.now();const target=Math.max(0,Math.min(1,Number(level)||0));dt=Math.max(0,Math.min(.1,Number(dt)||0));
  k+=(target-k)*(1-Math.exp(-(target>k?12:5)*dt));
  if(k<.02){cv.style.display='none';return}
  const w=Math.max(1,Math.round(innerWidth/2)),h=Math.max(1,Math.round(innerHeight/2));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  cv.style.display='block';ctx.clearRect(0,0,w,h);const cx=w/2,cy=h/2,R=Math.hypot(cx,cy);
  const g=ctx.createRadialGradient(cx,cy,R*.42,cx,cy,R);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${(.55*k).toFixed(3)})`);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  ctx.lineCap='round';const n=Math.round(14+34*k);
  for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,r0=R*(.55+Math.random()*.28),len=R*(.12+.32*k*Math.random());
   ctx.strokeStyle=`rgba(226,240,255,${((.18+.4*Math.random())*k).toFixed(3)})`;ctx.lineWidth=.8+1.4*Math.random();
   ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0);ctx.lineTo(cx+Math.cos(a)*(r0+len),cy+Math.sin(a)*(r0+len));ctx.stroke()}}
 function hide(){k=0;if(cv)cv.style.display='none'}
 function present(){if(cv&&cv.style.display!=='none'&&performance.now()-last>120)hide()}
 root.SpeedLines={update,hide,present,level:()=>k};root.FramePasses?.register('speedLines',900,()=>present());
})(typeof window!=='undefined'?window:globalThis);
