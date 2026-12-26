/* Three-unit squad is the standard formation (2026-11-19 user: always, the auto demo too).
   LYRA-02 and CAIRN-03 deploy with the player in campaign, free play and the demo alike.
   ?squad=2 keeps the former two-unit formation (player + LYRA-02) as an opt-out. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.SquadTrial=factory()})(globalThis,function(){
 'use strict';
 function enabled(search=''){return new URLSearchParams(search).get('squad')!=='2'}
 function roster(search=''){return enabled(search)?['LYRA-02','CAIRN-03']:['LYRA-02']}
 function spawnOffset(index,activeFleet=false){return activeFleet?[index===0?-18:18,8,15]:index===0?[16,0,8]:[48,0,20]}
 return{enabled,roster,spawnOffset};
});
