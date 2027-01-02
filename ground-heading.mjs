// Chassis follows travel; the upper body keeps the independently selected firing line.
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function travelYaw(current,x,z,dt){
 if(x*x+z*z<.01)return current;
 const goal=Math.atan2(-x,-z),delta=wrap(goal-current);
 return current+Math.max(-dt*9,Math.min(dt*9,delta));
}
export function aimTwist(yaw){
 const total=Math.max(-1.8,Math.min(1.8,wrap(yaw)));
 const torso=Math.max(-1.3,Math.min(1.3,total*.78));
 return {torso,head:Math.max(-.65,Math.min(.65,total-torso))};
}
