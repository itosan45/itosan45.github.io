export class EffectPool{
 constructor(capacity=160,limits={}){this.limits=limits;this.counts=new Map();this.capacity=Math.max(1,Math.floor(capacity));this.buckets=new Map();this.keys=new WeakMap();this.allocated=0;this.active=new Set()}
 acquire(key,factory){const bucket=this.buckets.get(key)||[];this.buckets.set(key,bucket);let item=bucket.pop();if(!item){if(this.allocated>=this.capacity||(this.counts.get(key)||0)>=(this.limits[key]??Infinity))return null;item=factory();this.counts.set(key,(this.counts.get(key)||0)+1);this.keys.set(item,key);this.allocated++}item.visible=true;this.active.add(item);return item}
 release(item){if(!this.active.delete(item))return false;item.visible=false;const key=this.keys.get(item);if(!this.buckets.has(key))this.buckets.set(key,[]);this.buckets.get(key).push(item);return true}
 releaseAll(){for(const item of this.active)this.release(item)}
 stats(){return{capacity:this.capacity,allocated:this.allocated,active:this.active.size,free:this.allocated-this.active.size}}
}
