/* Optional on-device pacing diagnostics. No sampling, DOM, timers or storage without ?perf=1.
   Frame interval includes browser/GPU waits. CPU sections measure JS/submission only, not GPU execution. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GamePerf=api.install(root)})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const KEY='iron-verdict.performance.v1';
 function createMeter(){
  let last=null,start=null,stamp=0,checkpoint=0,context={},current=false,done=false,frames=0,total=0,worst=0,slow=0,cpu=0,cpuN=0,sections={},windowData=null,heavy=[],latest=null;
  function section(name,ms){const s=sections[name]||(sections[name]={total:0,count:0,max:0});s.total+=ms;s.count++;s.max=Math.max(s.max,ms)}
  function flush(){if(!windowData?.frames)return;const w=windowData;latest={...w,fps:1000*w.frames/w.total,meanMs:w.total/w.frames};const old=heavy.findIndex(x=>x.label===w.label);if(old<0||heavy[old].meanMs<latest.meanMs){if(old>=0)heavy.splice(old,1);heavy.push(latest);heavy.sort((a,b)=>b.meanMs-a.meanMs);heavy=heavy.slice(0,3)}windowData=null;}
  function report(){return{stage:context.stage??null,frames,fps:total?frames*1000/total:0,meanMs:frames?total/frames:0,worstMs:worst,slowFrames:slow,cpuMeanMs:cpuN?cpu/cpuN:0,seconds:total/1000,sections:Object.fromEntries(Object.entries(sections).map(([k,s])=>[k,{meanMs:s.total/s.count,maxMs:s.max}])),latest:latest?{...latest}:null,heavyWindows:heavy.map(w=>({...w})),outcome:done||null}}
  return{
   begin(now,c){context=c;current=!!c.active&&!done;stamp=checkpoint=now;if(!current){last=null;return}if(start===null)start=now;
    if(last!==null){const ms=now-last;if(ms>0&&Number.isFinite(ms)){frames++;total+=ms;worst=Math.max(worst,ms);if(ms>1000/30+.01)slow++;if(windowData&&windowData.label!==c.label)flush();windowData??={label:c.label,frames:0,total:0,worstMs:0,drawCalls:0,triangles:0};windowData.frames++;windowData.total+=ms;windowData.worstMs=Math.max(windowData.worstMs,ms);windowData.drawCalls=Math.max(windowData.drawCalls,c.drawCalls||0);windowData.triangles=Math.max(windowData.triangles,c.triangles||0);if(windowData.total>=1000)flush()}}last=now;
   },
   mark(name,now){if(!current)return;section(name,Math.max(0,now-checkpoint));checkpoint=now},
   end(now){if(!current)return;cpu+=Math.max(0,now-stamp);cpuN++;current=false},
   flush,report,
   finish(outcome){flush();done=outcome||'ended';last=null;return report()},
   reset(){last=start=null;frames=total=worst=slow=cpu=cpuN=0;sections={};windowData=latest=null;heavy=[];done=false;current=false}
  }
 }
 function install(win){
  if(new URLSearchParams(win.location.search).get('perf')!=='1')return null;
  const meter=createMeter(),doc=win.document;let panel=null,lastPaint=-Infinity,pending=false,stage=null,lastSummary=null;
  function store(outcome){const r=meter.finish(outcome);if(!r.frames||pending)return;pending=true;lastSummary={...r,at:new Date().toISOString(),userAgent:win.navigator.userAgent,viewport:[win.innerWidth,win.innerHeight],devicePixelRatio:win.devicePixelRatio};try{let history=JSON.parse(win.localStorage.getItem(KEY)||'[]');if(!Array.isArray(history))history=[];win.localStorage.setItem(KEY,JSON.stringify([...history.slice(-4),lastSummary]))}catch(_){}paint(performance.now(),true);}
  function paint(now,force=false){if(!force&&now-lastPaint<1000)return;lastPaint=now;const r=meter.report(),w=r.outcome?r:(r.latest||r);if(!r.frames)return;
   if(!panel){panel=doc.createElement('output');panel.id='performanceReadout';panel.setAttribute('aria-label','フレームレート計測');panel.style.cssText='position:fixed;z-index:220;left:max(8px,env(safe-area-inset-left));top:max(4px,env(safe-area-inset-top));max-width:calc(100vw - 24px);padding:4px 7px;background:#061216e8;color:#e7f7ef;font:12px/1.4 monospace;white-space:pre-line;pointer-events:none';doc.body.appendChild(panel)}
   panel.textContent=(r.outcome?'計測終了 / ':'')+'FPS '+(w.fps||0).toFixed(1)+' / 平均 '+(w.meanMs||0).toFixed(1)+'ms / 最悪 '+(w.worstMs||0).toFixed(1)+'ms\n'+'CPU '+r.cpuMeanMs.toFixed(1)+'ms / 30fps未満 '+r.slowFrames+'コマ'+(r.outcome?'\n'+r.heavyWindows.map((x,i)=>(i+1)+'. '+x.label+' '+x.meanMs.toFixed(1)+'ms').join('\n'):'');
  }
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){meter.begin(performance.now(),{active:false,stage});}});
  win.addEventListener('pagehide',()=>store('pagehide'));
  win.addEventListener('pageshow',e=>{if(e.persisted){meter.reset();pending=false;lastSummary=null;lastPaint=-Infinity}});
  return{
   begin(c){if(stage!==c.stage){if(stage!==null)store('stage-change');meter.reset();pending=false;stage=c.stage;lastSummary=null}meter.begin(performance.now(),c)},
   mark(name){meter.mark(name,performance.now())},
   end(outcome){meter.end(performance.now());if(outcome&&!pending)store(outcome);paint(performance.now())},
   reset(){store('restart');meter.reset();pending=false;lastSummary=null;lastPaint=-Infinity;if(panel)panel.textContent=''},
   report:()=>meter.report(),summary:()=>lastSummary,finish:store
  }
 }
 return{createMeter,install,KEY};
});
