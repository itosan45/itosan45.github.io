// Original units use the existing mission/ace lifecycle, with separate models.
export function specialEnemyProfile(stage){
 if(stage===9||stage===6)return{frame:'carlo',scale:1.08,hp:stage===9?5200:6800,label:'CARLO / カルロ中尉'};
 if(stage===10)return{frame:'juggernaut',scale:1.35,hp:10000,label:'BORK / 護衛隊長ボルク'};
 if(stage===3)return{frame:'ground_ace',scale:1.12,hp:4800,label:'CARBUNCLE / カーバンクル'};
 if(stage===7)return{frame:'space_heavy',scale:1.5,hp:8600,label:'SPACE BOSS / 大型重機動機'};
 return null;
}
export const HEAVY_MOBILITY_RATE=1.5;
export function heavyBoostState(clock){return clock%4.2<1.1;}
export function heavyFlight(position,target,clock,phase=1,charging=false,boosting=heavyBoostState(clock)){
 const d=target.map((v,i)=>v-position[i]),horizontal=Math.hypot(d[0],d[2])||1;
 const radial=horizontal>120?1:horizontal<78?-.65:0,strafe=boosting?(Math.floor(clock/4.2)%2?-1:1)*.85:Math.sin(clock*.28)*.8;
 const speed=boosting?50+phase*3:charging?8:25+phase*3;
 const v=[(d[0]/horizontal*radial-d[2]/horizontal*strafe)*speed,Math.max(-22,Math.min(22,d[1]*.5)),(d[2]/horizontal*radial+d[0]/horizontal*strafe)*speed];
 const length=Math.hypot(...v),limit=60,magnitude=boosting?Math.max(speed,Math.min(limit,length)):Math.min(limit,length);return length>0?v.map(n=>n/length*magnitude*HEAVY_MOBILITY_RATE):v;
}

export function advanceHeavyVelocity(current,desired,dt,boosting,playerBoostSpeed=75,responseTime=.08){
 const delta=desired.map((v,i)=>v-current[i]),length=Math.hypot(...delta),acceleration=boosting?playerBoostSpeed/responseTime*1.3:360,step=Math.min(.08,Math.max(0,dt))*acceleration;
 return current.map((v,i)=>v+delta[i]*(length>step?step/length:1));
}

// A curved approach still converges on target height. Recovery opens distance
// along the same 3D vector, with alternating lateral thrust to avoid a hover loop.
export function heavyAssaultVelocity(position,target,clock,phase=1,retreat=false){
 const delta=target.map((v,i)=>v-position[i]),length=Math.hypot(...delta)||1,horizontal=Math.hypot(delta[0],delta[2])||1;
 const side=[-delta[2]/horizontal,0,delta[0]/horizontal],curve=(Math.floor(clock/4.2)%2?-1:1)*(retreat?.7:Math.min(.35,length/200)),sign=retreat?-1:1;
 const v=delta.map((n,i)=>n/length*sign+side[i]*curve),magnitude=Math.hypot(...v)||1,speed=Math.min(90,(50+phase*3)*HEAVY_MOBILITY_RATE);
 return v.map(n=>n/magnitude*speed);
}

export function groundAceJump(elapsed,duration=1.35,height=10){
 const t=Math.max(0,Math.min(1,elapsed/duration));return{height:4*height*t*(1-t),velocity:elapsed>=duration?0:4*height/duration*(1-2*t),airborne:elapsed<duration};
}
