/* Original procedural vernier sound. No recordings or network requests. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.ThrusterAudio=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function create(context,destinationSfxBus){
    if(!context||!destinationSfxBus)throw new TypeError('ThrusterAudio requires an AudioContext and SFX bus');
    var nodes=[],sources=[],graph=null,active=false,disposed=false,starts=0;
    var attackAt=-Infinity,releaseAt=-Infinity,releaseLevel=0;
    var PEAK=.24,SUSTAIN=.18,ATTACK=.025,SETTLE=.24,RELEASE=.20;
    function own(node){nodes.push(node);return node;}
    function gain(value){var n=own(context.createGain());n.gain.value=value;return n;}
    function levelAt(t){
      if(!active&&!releaseLevel)return 0;
      if(!active){return Math.max(0,releaseLevel*(1-(t-releaseAt)/RELEASE));}
      var elapsed=t-attackAt;
      if(elapsed<ATTACK)return releaseLevel+(PEAK-releaseLevel)*Math.max(0,elapsed/ATTACK);
      if(elapsed<SETTLE)return PEAK+(SUSTAIN-PEAK)*(elapsed-ATTACK)/(SETTLE-ATTACK);
      return SUSTAIN;
    }
    function hold(param,t,value){
      if(typeof param.cancelAndHoldAtTime==='function')param.cancelAndHoldAtTime(t);
      else {param.cancelScheduledValues(t);param.setValueAtTime(value,t);}
    }
    function sweep(param,value,t,duration){hold(param,t,param.value);param.linearRampToValueAtTime(value,t+duration);}
    function build(){
      var envelope=gain(0);envelope.connect(destinationSfxBus);
      var noise=own(context.createBufferSource());
      // A seeded, two-second noise bed avoids a separate asset, decoding or per-frame work.
      var buffer=context.createBuffer(1,Math.ceil(context.sampleRate*2),context.sampleRate);
      var samples=buffer.getChannelData(0),seed=0x726f6172;
      for(var i=0;i<samples.length;i++){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;samples[i]=(seed>>>0)/2147483648-1;}
      noise.buffer=buffer;noise.loop=true;
      var high=own(context.createBiquadFilter());high.type='highpass';high.frequency.value=48;high.Q.value=.5;
      var low=own(context.createBiquadFilter());low.type='lowpass';low.frequency.value=800;low.Q.value=.65;
      var body=gain(.68);noise.connect(high);high.connect(low);low.connect(body);body.connect(envelope);
      var air=own(context.createBiquadFilter());air.type='bandpass';air.frequency.value=1800;air.Q.value=.6;
      var airGain=gain(.18);noise.connect(air);air.connect(airGain);airGain.connect(envelope);
      var turbine=own(context.createOscillator());turbine.type='sawtooth';turbine.frequency.value=64;
      var turbineGain=gain(.075);turbine.connect(turbineGain);turbineGain.connect(envelope);
      var whine=own(context.createOscillator());whine.type='sine';whine.frequency.value=340;
      var whineGain=gain(.035);whine.connect(whineGain);whineGain.connect(envelope);
      sources=[noise,turbine,whine];sources.forEach(function(n){n.start();});
      graph={envelope:envelope,low:low,turbine:turbine,whine:whine};
    }
    // fan: the flight pack's lift fans (2026-11-22 user: the pack did not sound like a flight unit). Same envelope,
    // a higher turbine and a rising fan whine so the lift fans spool up audibly.
    var fanMode=false;
    function update(nextActive,fan){
      if(disposed)return;
      nextActive=!!nextActive;fan=!!fan;
      if(nextActive===active&&(!nextActive||fan===fanMode))return;
      fanMode=fan;
      if(nextActive&&!graph)build();
      var now=context.currentTime,current=levelAt(now);
      hold(graph.envelope.gain,now,current);
      if(nextActive){
        active=true;starts++;attackAt=now;releaseLevel=current;
        graph.envelope.gain.linearRampToValueAtTime(PEAK,now+ATTACK);
        graph.envelope.gain.linearRampToValueAtTime(SUSTAIN,now+SETTLE);
        sweep(graph.low.frequency,2400,now,.08);
        sweep(graph.turbine.frequency,fan?150:110,now,fan?.35:.18);
        sweep(graph.whine.frequency,fan?980:520,now,fan?.6:.22);
      }else{
        active=false;releaseAt=now;releaseLevel=current;
        graph.envelope.gain.linearRampToValueAtTime(0,now+RELEASE);
        sweep(graph.low.frequency,800,now,RELEASE);
        sweep(graph.turbine.frequency,64,now,RELEASE);
        sweep(graph.whine.frequency,340,now,RELEASE);
      }
    }
    function dispose(){
      if(disposed)return;
      disposed=true;active=false;releaseLevel=0;
      if(graph){graph.envelope.gain.cancelScheduledValues(context.currentTime);graph.envelope.gain.setValueAtTime(0,context.currentTime);}
      sources.forEach(function(n){n.stop();});
      nodes.forEach(function(n){n.disconnect();});
      nodes=[];sources=[];graph=null;
    }
    function state(){return {active:active,running:!disposed&&!!graph&&(active||context.currentTime<releaseAt+RELEASE),nodes:nodes.length,starts:starts};}
    return {update:update,dispose:dispose,state:state};
  }
  return {create:create};
});
