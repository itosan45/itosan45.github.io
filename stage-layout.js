/* Mission layout data shared by the scene, enemy waves and tests. No GLB/API generation. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.StageLayout=factory()})(globalThis,function(){
 const waveSize=2;
 const urbanEnemies=[[-24,-10],[24,-10],[-36,-38],[36,-42],[-32,-70],[30,-75],[-40,-105],[-18,-108],[18,-130],[40,-140],[-36,-165],[10,-170],[-40,-208],[38,-212],[-24,-220],[34,-247],[-32,-265],[0,-270]];
 function enemyRecords(points,ace=false){return points.map(([x,z],i)=>({x,z,id:ace&&i===17?'AZURE-01':'KARST-'+String(i+1).padStart(2,'0')}))}
 const desert={map:'desert-outpost',label:'DESERT / FORWARD OUTPOST',objective:'敵前進拠点を強襲・制圧せよ',waves:['外周哨戒隊','基地防衛隊','格納庫からの増援'],enemies:enemyRecords([[-42,-100],[42,-100],[0,-145],[-72,-252],[96,-228],[-72,-172],[0,-220],[64,-164],[-96,-100]]),structures:[{x:0,z:-105,type:'tank',id:'ARMOR-1'},{x:70,z:-142,type:'tank',id:'ARMOR-2'},{x:-24,z:-210,type:'tank',id:'ARMOR-3'},{x:-58,z:-145,type:'hangar',id:'HANGAR-01'},{x:55,z:-194,type:'hangar',id:'HANGAR-02'},{x:-70,z:-222,type:'fuel',id:'FUEL-01'},{x:75,z:-235,type:'tower',id:'RADAR'},{x:0,z:-244,type:'command',id:'COMMAND'}],supplies:[{x:-97,z:-22,id:'SUPPLY-01'},{x:96,z:-98,id:'SUPPLY-02'}],beacons:[[-96,-78],[96,-78],[-110,-204],[110,-204],[0,-264]],obstacles:[{x:-65,z:42,w:24,d:20,h:9,kind:'boulder'},{x:68,z:20,w:28,d:18,h:12,kind:'boulder'},{x:-60,z:-24,w:26,d:20,h:10,kind:'boulder'},{x:77,z:-40,w:24,d:18,h:8,kind:'boulder'},{x:-65,z:-78,w:90,d:6,h:5,kind:'wall'},{x:65,z:-78,w:90,d:6,h:5,kind:'wall'},{x:-113,z:-174,w:6,d:186,h:4,kind:'wall'},{x:113,z:-174,w:6,d:186,h:4,kind:'wall'},{x:0,z:-270,w:228,d:6,h:4,kind:'wall'}]};
 // Stage one above intentionally retains its original targets, scenery and supplies.
 function objective(type,label,points=[],targetIds=[],duration=4,protectedHealth){return {type,label,points,targetIds,duration,...(protectedHealth?{protectedHealth}:{})}}
 const structure=(x,z,type,id,y)=>({x,z,type,id,...(y==null?{}:{y})});
 const block=(x,z,w,h,d,kind='building')=>({x,z,w,h,d,kind});
 const hull=(x,y,z,w,h,d,kind='hull')=>({x,y,z,w,h,d,kind});
 // Supply sites sit at the edge of the fighting, off the enemy lanes and behind cover (docs/design/2026-10-23-supply-sites.md).
 const pads=([x1,y1,z1],[x2,y2,z2])=>({supplies:[{x:x1,y:y1,z:z1,id:'SUPPLY-01'},{x:x2,y:y2,z:z2,id:'SUPPLY-02'}]});
 function operation(map,label,environment,enemies,structures,obstacles,objectiveConfig,extras={}){
  return {map,label,environment,objective:objectiveConfig.label,objectiveConfig,spawn:{x:-8,y:environment==='space'?25:0,z:120},
   waves:Array.from({length:Math.ceil(enemies.length/waveSize)},(_,i)=>['前衛部隊','迎撃部隊','側面部隊','増援部隊','守備部隊','指揮機編隊'][i]),enemies,structures,obstacles,spaceObstacles:[],
   supplies:[{x:-30,y:environment==='space'?25:0,z:75,id:'SUPPLY-01'},{x:30,y:environment==='space'?55:0,z:-150,id:'SUPPLY-02'}],beacons:[[-95,40],[95,-45],[-95,-140],[95,-235],[0,-270]],...extras};
 }
 const river=operation('river-city','RIVER / CIVILIAN CORRIDOR','ground',enemyRecords([[-30,0],[35,-20],[-28,-55],[32,-90],[-30,-120],[32,-150],[-30,-185],[30,-210],[-18,-245],[76,-120],[-84,-170],[42,-265]]),
  [structure(-35,-30,'tank','ROADBLOCK-A'),structure(35,-120,'tank','ROADBLOCK-B'),structure(82,-240,'tower','RIVER-RADAR')],
  [block(-62,30,32,24,36),block(65,20,36,31,40),block(-62,-80,32,18,40),block(66,-75,38,26,38),block(-64,-185,34,29,42),block(67,-210,36,20,42),block(114,-115,28,38,44)],
  objective('escort','救助車列を河川沿いの出口へ護送せよ',[[0,0,75],[0,0,-50],[0,0,-230]],[],4,1200),pads([-88,0,-20],[-89,0,-128]));
 const factory=operation('night-foundry','NIGHT / INDUSTRIAL FOUNDRY','ground',enemyRecords([[-25,10],[30,-10],[0,-45],[-25,-85],[30,-105],[0,-130],[-30,-170],[30,-185],[0,-210],[-40,-245],[40,-255],[0,-270]]),
  [structure(-30,-65,'fuel','PRODUCTION-A'),structure(30,-150,'fuel','PRODUCTION-B'),structure(0,-235,'command','PRODUCTION-C'),structure(100,-110,'tower','FACTORY-RADAR')],
  [block(-67,20,42,24,40,'warehouse'),block(68,15,40,20,45,'warehouse'),block(-68,-105,44,27,40,'warehouse'),block(68,-85,42,32,40,'furnace'),block(-70,-220,42,22,45,'warehouse'),block(75,-220,40,25,48,'warehouse'),block(-110,-130,16,48,16,'stack')],
  objective('destroy','兵器生産ノード3か所を停止せよ',[],['PRODUCTION-A','PRODUCTION-B','PRODUCTION-C']),pads([-72,0,-42],[76,0,-152]));
 const snow=operation('snow-communications','SNOW / MOUNTAIN RELAY','ground',enemyRecords([[-25,5],[25,-12],[0,-40],[-35,-75],[35,-105],[0,-130],[-30,-165],[32,-200],[0,-220],[-35,-250],[35,-260],[0,-280]]),
  [structure(-38,-95,'tower','JAMMER-A'),structure(38,-175,'tower','JAMMER-B'),structure(-45,-250,'hangar','RELAY-SHELTER')],
  [block(-80,20,40,18,45,'snow-rock'),block(82,15,38,24,50,'snow-rock'),block(-95,-115,35,32,105,'snow-rock'),block(100,-115,40,38,110,'snow-rock'),block(-82,-215,42,22,45,'snow-rock'),block(85,-245,40,28,48,'snow-rock')],
  objective('capture','妨害装置2基を破壊し撤回記録を回収せよ',[[0,0,-235]],['JAMMER-A','JAMMER-B'],4),pads([-66,0,-35],[-90,0,-180]));
 const baikonur=operation('baikonur-spaceport','DAWN / BAIKONUR LAUNCH COMPLEX','ground',enemyRecords([[-28,5],[28,-15],[0,-40],[-25,-75],[35,-95],[-30,-125],[-28,-160],[28,-185],[0,-210],[-35,-240],[35,-260],[0,-275],[-95,-80],[90,-130],[100,-245]]),
  [structure(-32,-100,'fuel','GUARD-TURRET-A'),structure(32,-100,'fuel','GUARD-TURRET-B'),structure(-105,-220,'hangar','EVAC-HANGAR'),structure(0,-285,'landboss','BASILISK')],
  [block(-65,30,35,9,42,'container'),block(65,25,35,12,42,'container'),block(-65,-60,35,12,42,'container'),block(65,-50,35,9,42,'container'),block(-65,-160,35,9,42,'container'),block(70,-230,35,12,42,'container'),block(115,-175,16,65,20,'launch-tower')],
  {...objective('defend','電源を守り退避船の発進準備を完了せよ',[[0,0,-90]],[],60,1800),holdIds:['BASILISK'],holdLabel:'陸戦重機動兵器 スラオシャ を撃破せよ'},pads([-75,0,-12],[-88,0,-124]));
 // Stage 5 boss (docs/design/2026-10-26-land-boss.md): BASILISK wakes at 40% of the defence; launch prep holds at 95% until it falls.
 const orbit=operation('orbital-debris','ORBIT / EARTHLIMB TRANSIT','space',enemyRecords([[-30,-15],[30,-35],[0,-65],[-30,-110],[30,-145],[0,-180],[-35,-210],[35,-245],[0,-275]]).map((e,i)=>({...e,y:[25,25,25,80,-20,55,105,-30,45][i]})),
  [structure(-100,-185,'tower','ORBIT-RELAY',30)],[],
  objective('capture','輸送船を守り中継ブイ3基を確保せよ',[[-25,25,-30],[30,75,-120],[-20,-15,-220]],[],4,1800),
  {spaceObstacles:[hull(-90,22,-30,36,18,90,'debris-hull'),hull(92,65,-110,40,24,85,'debris-hull'),hull(-85,-25,-190,38,20,70,'debris-hull'),hull(75,100,-240,45,18,65,'debris-hull'),hull(0,110,-80,85,8,8,'truss')],...pads([-126,22,-30],[132,64,-112])});
 const fleet=operation('derelict-fleet','NIGHTSIDE / ASTEROID BELT','space',enemyRecords(urbanEnemies,true).map((e,i)=>({...e,y:[25,65,-25,100,15,55,-20,90,30,110,-30,60,20,100,-15,75,35,45][i]})),
  [structure(-115,-180,'tower','FLEET-FIREPOINT-A',60),structure(110,-255,'tower','FLEET-FIREPOINT-B',-15)],[],
  objective('eliminate','小惑星帯の火点と青い守備隊長機を撃破せよ'),
  {spaceObstacles:[hull(-85,25,-40,42,30,65,'asteroid'),hull(90,75,-165,45,35,55,'asteroid'),hull(-100,-30,-230,46,28,49,'asteroid'),hull(0,115,-210,100,10,10,'broken-truss'),hull(60,-40,-45,55,9,9,'broken-truss')],...pads([-124,24,-20],[130,72,-150])});
 const fortress=operation('orbital-fortress','NEREID / ORBITAL COMMAND','space',enemyRecords([[-30,0],[30,-15],[0,-45],[-30,-75],[30,-95],[0,-120],[-35,-155],[35,-180],[0,-210],[-30,-240],[30,-260],[0,-285],[-60,-205],[60,-235],[0,-315]]).map((e,i)=>({...e,z:Math.round(e.z*.55),y:[25,65,-20,100,10,45,-25,80,25,110,-30,55,75,0,45][i]})),
  // 2026-11-06: the fortress is an asteroid (asteroid-fortress.js). The structure positions below are placeholders: the two reactors, the dormant boss
  // and the gun batteries take their places from the rock (orbital-runtime.js / fortress-runtime.js). The defence fleet is kept in front of the hangar deck.
  [structure(-45,-160,'tower','OUTER-RELAY-A',75),structure(45,-220,'tower','OUTER-RELAY-B',-15),structure(0,-300,'command','NEREID-CORE',45)],[],
  objective('destroy','要塞の動力炉2基を破壊し、指揮コアを停止せよ',[],['OUTER-RELAY-A','OUTER-RELAY-B','NEREID-CORE']),
  {spaceObstacles:[],...pads([136,40,-60],[-136,45,-100])});
 const ridge=operation('ridge-relay','ALMATY NORTH / RIDGE RELAY','ground',enemyRecords([[-74,-110],[68,-140],[-16,-190],[116,-248],[-98,-288],[35,-332]]),
  [structure(-12, -278,'tower','RIDGE-RELAY-A',34),structure(82,-328,'tower','RIDGE-RELAY-B',48)],
  [block(-125,-140,34,16,42,'ridge-rock'),block(112,-188,42,24,54,'ridge-rock'),block(-74,-242,38,18,44,'ridge-rock'),block(4,-326,42,21,48,'ridge-rock'),block(130,-288,34,18,42,'ridge-rock')],
  objective('destroy','中継器2基を破壊し、カルロを撃退せよ',[],['RIDGE-RELAY-A','RIDGE-RELAY-B']),
  {...pads([-132,0,-64],[138,0,-218]),spawn:{x:-12,y:0,z:390},beacons:[[-160,80],[160,-10],[-130,-180],[130,-300],[0,-370]],bounds:{x:[-320,320],y:[0,100],z:[-400,440]},terrainSource:'ridge-relief-study.json'});
 ridge.enemies.push({x:-120,z:-352,y:48,id:'AZURE-01'});ridge.objectiveConfig.targetIds.push('AZURE-01');ridge.objectiveConfig.label=ridge.objective='中継器2基を破壊し、カルロを撃退せよ';
 orbit.enemies.push({x:0,y:65,z:-285,id:'AZURE-01'});orbit.objectiveConfig.holdIds=['AZURE-01'];orbit.objectiveConfig.holdLabel='輸送船を守り、カルロを撃破せよ';
 Object.assign(desert,{environment:'ground',spawn:{x:-8,y:0,z:120},objectiveConfig:objective('eliminate',desert.objective),spaceObstacles:[]});
 factory.enemies[factory.enemies.length-1].id='AZURE-01';factory.objectiveConfig.targetIds.push('AZURE-01');factory.objectiveConfig.label=factory.objective='生産ノードを破壊し、カーバンクルを撃退せよ';
 fleet.objectiveConfig.label=fleet.objective='小惑星帯の火点と大型重機動機を撃破せよ';
 const activeFleet=operation('active-fleet','ORBIT / ACTIVE FLEET ENCIRCLEMENT','space',[
  {x:-110,y:15,z:-40,id:'FLEET-01'},{x:110,y:95,z:-50,id:'FLEET-02'},
  {x:-90,y:110,z:-140,id:'FLEET-03'},{x:95,y:-25,z:-150,id:'FLEET-04'},
  {x:-50,y:55,z:-220,id:'FLEET-05'},{x:55,y:40,z:-230,id:'FLEET-06'},
  {x:0,y:65,z:-260,id:'AZURE-01'}],
  [structure(-105,-80,'warship','FLEET-A',20),structure(105,-155,'warship','FLEET-B',95),structure(0,-280,'warship','FLEET-C',-15)],[],
  objective('destroy','戦艦3隻を撃沈し、護衛隊長ボルクを撃破せよ',[],['FLEET-A','FLEET-B','FLEET-C','AZURE-01']),
  {...pads([-140,10,70],[140,90,-270]),spawn:{x:0,y:55,z:390}});
 // Stage 11 (docs/design/2026-11-09-silo-stage.md): three buried launch silos on a dry plain, a huge radar wall on the horizon, a launch countdown.
 const silos=operation('saryshagan-silos','SARYSHAGAN / SILO FIELD','ground',enemyRecords([[-30,8],[30,-12],[-8,-42],[-44,-66],[40,-88],[-12,-132],[44,-150],[-38,-172],[8,-208],[-48,-226],[38,-248],[-18,-268],[42,-282],[-62,-284]]),
  [structure(-72,-112,'silo','SILO-A'),structure(68,-198,'silo','SILO-B'),structure(0,-292,'silo','SILO-C')],
  [block(-112,-52,34,7,22,'bunker'),block(108,-118,30,7,24,'bunker'),block(-104,-176,36,7,22,'bunker'),block(-30,-228,40,9,16,'bunker'),block(34,-60,38,10,40,'container'),block(-50,-130,34,9,40,'container'),block(104,-246,34,11,40,'container'),block(-118,-250,16,44,16,'launch-tower'),block(0,-320,170,48,16,'radar-wall')],
  {...objective('destroy','発射までにサイロ3基を破壊せよ',[],['SILO-A','SILO-B','SILO-C']),timeLimit:270,failText:'発射を許した。二発目が上がった。作戦室から再出撃できます。',failHold:6},
  pads([-84,0,-22],[96,0,-150]));
 // Stage 12 (aktau design memo): the Caspian naval port. Sea to the east (+X), the port stretched north-south; three capacitor
 // banks keep the Steppe Ark's power, and losing all three loses the mission (objective type 'guard', mission-objectives.js).
 const aktau=operation('aktau-harbor','AKTAU / CASPIAN NAVAL PORT','ground',enemyRecords([[-30,8],[-60,-70],[42,-150],[30,-255]]),
  [structure(-52,-88,'capacitor','CAP-A'),structure(30,-185,'capacitor','CAP-B'),structure(-8,-282,'capacitor','CAP-C'),structure(-88,-150,'fuel','FUEL-01'),structure(-92,-245,'fuel','FUEL-02'),structure(-70,-305,'hangar','HANGAR-01')],
  [block(-65,30,35,12,42,'container'),block(-68,-40,35,9,42,'container'),block(-66,-130,35,12,42,'container'),block(38,-60,30,10,36,'container'),block(-64,-190,35,9,42,'container'),block(40,-120,30,12,36,'container'),block(-62,-262,35,10,42,'container'),
   block(-95,-95,40,20,45,'warehouse'),block(-95,-205,40,24,45,'warehouse'),
   block(52,-140,15,34,13,'crane'),block(52,-232,15,34,13,'crane'),
   block(78,-185,10,5,300,'breakwater'),
   block(-8,-282,22,16,26,'mass-rail'),
   block(-40,-300,36,20,30,'building')],
  {...objective('guard','ステップ・アークのコンデンサー3基を守れ',[],['CAP-A','CAP-B','CAP-C']),failText:'ステップ・アークは沈黙した。停戦の象徴は、守れなかった。',failHold:5},
  pads([-88,0,-24],[-92,0,-210]));
 // Stage 13 (docs/design/2026-11-21-cave-hangar.md): the underground hangar under the Ustyurt plateau. A long cavern with rock pillars,
 // a 120 m ceiling (index.html keeps the camera and fliers under it) and a skylight shaft over the far end where the air carrier circles.
 const cave=operation('cave-hangar','USTYURT / UNDERGROUND HANGAR','ground',enemyRecords([[-28,10],[30,-15],[-40,-70],[36,-95],[-20,-130],[44,-160],[-46,-190],[16,-215],[-30,-245],[38,-262]]),
  [structure(0,-250,'aircarrier','NIMBUS'),structure(-78,-120,'fuel','CAVE-FUEL-1'),structure(80,-205,'fuel','CAVE-FUEL-2'),structure(-70,-300,'hangar','CAVE-DOCK')],
  [block(-60,-40,18,44,18,'cave-pillar'),block(62,-60,20,52,20,'cave-pillar'),block(-14,-112,16,38,16,'cave-pillar'),block(58,-150,18,46,18,'cave-pillar'),block(-62,-176,20,50,20,'cave-pillar'),
   block(-92,20,30,16,40,'cave-rock'),block(96,-8,32,14,36,'cave-rock'),block(-96,-232,34,18,40,'cave-rock'),block(100,-275,30,14,38,'cave-rock'),
   block(-40,-150,30,9,24,'container'),block(30,-238,30,9,24,'container')],
  {...objective('destroy','空中空母ニンバスを撃墜せよ',[],['NIMBUS']),timeLimit:480,timeLabel:'空母脱出まで',failText:'空母は大穴から空へ逃げた。作戦室から再出撃できます。',failHold:5},
  {...pads([-88,0,-60],[90,0,-180]),ceiling:120,skylight:{x:0,z:-250,r:70}});
 const stages=[desert,river,factory,snow,baikonur,orbit,fleet,fortress,ridge,activeFleet,silos,aktau,cave];
 const visuals=[
  {sky:'#d7b690',ground:'#b69a73',sun:'#ffe2b5',sunIntensity:2.7,fogNear:230,fogFar:1050},
  {sky:'#a3bdc7',ground:'#77847f',sun:'#ffe8cd',sunIntensity:2.4,fogNear:220,fogFar:850},
  {sky:'#111c2b',ground:'#303b42',sun:'#92afc6',sunIntensity:1.6,fogNear:170,fogFar:650},
  {sky:'#c5d7df',ground:'#dce7e8',sun:'#f0f9ff',sunIntensity:2.2,fogNear:220,fogFar:900},
  {sky:'#c3b29c',ground:'#9a8b72',sun:'#ffe0b8',sunIntensity:2.3,fogNear:240,fogFar:1000},
  {sky:'#030811',ground:'#050a14',sun:'#e2edff',sunIntensity:2.3,fogNear:700,fogFar:1800},
  {sky:'#02040a',ground:'#050a14',sun:'#b8d4ff',sunIntensity:1.7,fogNear:650,fogFar:1800},
  {sky:'#040914',ground:'#050a14',sun:'#e6f3ff',sunIntensity:2.5,fogNear:700,fogFar:1800},
  {sky:'#9fb2bf',ground:'#776f63',sun:'#fff0d4',sunIntensity:2.5,fogNear:300,fogFar:1300}
 ];visuals.push({...visuals[5]});visuals.push({sky:'#aeaaa0',ground:'#8f8b7e',sun:'#ffd8a6',sunIntensity:2.3,fogNear:260,fogFar:1150});visuals.push({sky:'#a8704f',ground:'#7a7268',sun:'#ffb37a',sunIntensity:2.2,fogNear:260,fogFar:1150});visuals.push({sky:'#0b0e12',ground:'#3a3530',sun:'#9fb8d8',sunIntensity:.9,fogNear:120,fogFar:620,cave:true});stages.forEach((s,i)=>s.visual=visuals[i]);
 // Field scale (docs/design/2026-10-23-map-scale.md). The Gaiden benchmarks open on wide terrain where the first enemies are
 // distant silhouettes or radar blips; here the sortie used to land 110 m from the front line. Operations 2-8 spread their
 // authored layout by SCALE (space height by SPACE_Y), the sortie lands at APPROACH, and the open approach gets sparse cover.
 const SCALE=1.5,SPACE_Y=1.3,APPROACH=430;
 const approach={
  'desert-outpost':[[-92,220,26,10,20,'rock'],[88,285,28,12,18,'rock'],[-80,365,24,9,20,'rock'],
  // 2026-11-15 stage-2 G (Dora's plan): break up the flat 140 m x 120 m between the insertion point (z=65) and the outer wall (z=-78).
  // Photogrammetry boulders (desert-scenery.js), not stacked terraces; the centre lane stays open.
  [-58,52,20,7.5,16,'boulder'],[44,16,22,8.5,18,'boulder'],[-36,-18,19,7,15,'boulder'],[46,-50,16,5.5,13,'boulder'],[-92,-58,24,9,18,'boulder'],[-32,-66,22,2.6,8,'boulder'],
  // Burnt-out tanks from an earlier push (G #8, #9): the existing tank model, darkened, tilted and half buried.
  [52,52,10,3.2,6,'wreck'],[-66,-44,10,3.2,6,'wreck'],[-100,12,15,12,7,'outpost-hangar'],[96,34,14,12,9,'outpost-fuel']],
  'river-city':[[-100,180,32,22,36,'building'],[104,225,36,28,40,'building'],[-112,322,30,18,34,'building'],[100,352,34,24,38,'building']],
  'night-foundry':[[-104,190,40,20,40,'warehouse'],[108,252,42,24,44,'warehouse'],[-100,342,40,22,40,'warehouse']],
  'snow-communications':[[-112,170,40,22,48,'snow-rock'],[118,240,44,30,56,'snow-rock'],[-122,332,42,26,50,'snow-rock'],[104,362,36,20,40,'snow-rock']],
  'baikonur-spaceport':[[-98,182,35,9,42,'container'],[102,232,35,12,42,'container'],[-102,332,35,9,42,'container']],
  'cave-hangar':[[-110,180,34,30,40,'cave-rock'],[112,240,30,36,36,'cave-pillar'],[-100,330,36,24,40,'cave-rock']],
  'saryshagan-silos':[[-104,190,34,7,22,'bunker'],[108,246,30,7,24,'bunker'],[-100,336,36,7,22,'bunker']],
  'orbital-debris':[[-140,30,200,36,18,90,'debris-hull'],[150,80,300,40,22,80,'debris-hull']],
  'derelict-fleet':[[-150,30,240,42,30,52,'asteroid'],[110,120,310,80,9,9,'broken-truss']]};
 function widen(s){const space=s.environment==='space',k=s.map==='desert-outpost'||s.map==='ridge-relay'?1:SCALE,ky=space?SPACE_Y:1,xz=o=>{o.x*=k;o.z*=k;if(space&&Number.isFinite(o.y))o.y*=ky;return o};
  if(k!==1){for(const list of [s.enemies,s.structures,s.obstacles,s.spaceObstacles,s.supplies])for(const o of list||[])xz(o);s.beacons=s.beacons.map(([x,z])=>[x*k,z*k]);s.objectiveConfig.points=s.objectiveConfig.points.map(([x,y,z])=>[x*k,space?y*ky:y,z*k])}
  for(const a of approach[s.map]||[]){if(space){const [x,y,z,w,h,d,kind]=a;s.spaceObstacles.push({x,y,z,w,h,d,kind})}else{const [x,z,w,h,d,kind]=a;s.obstacles.push({x,z,w,h,d,kind})}}
  s.spawn={...s.spawn,z:APPROACH-(k===1?50:0)};s.scale=k;s.scaleY=ky;
  s.bounds=s.terrainSource?{x:[-320,320],y:[0,100],z:[-400,440]}:{x:[-160*k,160*k],y:space?[-80*ky,160*ky]:[0,200],z:[(space?-330:-310)*k,s.spawn.z+40]};
  // The asteroid fortress is far larger than the arena: the flight box widens to reach both reactors and the whole gun ring, and the view reaches the rock.
  if(s.map==='orbital-fortress'){s.bounds={x:[-470,470],y:[-220,380],z:[-560,s.spawn.z+40]};s.visual={...s.visual,fogNear:1500,fogFar:4200,far:4400}}
  // The quay edge is a hard stop: east of it is open sea at y=-4, so the arena ends at the authored x=+50 line.
  if(s.map==='cave-hangar'){s.bounds={...s.bounds,y:[0,s.ceiling-14]};s.skylight={...s.skylight,x:s.skylight.x*k,z:s.skylight.z*k,r:s.skylight.r*k}}
  if(s.map==='aktau-harbor'){s.bounds={x:[-160*k,50*k],y:[0,200],z:[-310*k,s.spawn.z+40]}}
  if(!space)s.visual={...s.visual,fogNear:s.visual.fogNear*1.4,fogFar:s.visual.fogFar*1.4};return s}
 function get(stage){const n=Math.max(1,Math.min(13,Math.floor(Number(stage)||1)));const s=JSON.parse(JSON.stringify(stages[n-1]));// Flying enemy machines (high-mobility pack, hovering in the air) were retired on 2026-11-01 (user: the scout drones now take the air). Their code stays; mark an enemy record with flightPack:true to bring one back.
  s.waveSize=s.map==='active-fleet'?s.enemies.length:s.map==='orbital-fortress'?1:waveSize;s.waves=Array.from({length:Math.ceil(s.enemies.length/s.waveSize)},(_,i)=>s.waves[i]||'第'+(i+1)+'増援');s.stage=n;return widen(s)}
 function totalTargets(layout){return layout.enemies.length+layout.structures.length}
 return Object.freeze({get,totalTargets,waveSize,ids:Object.freeze([1,2,3,9,4,12,5,11,13,6,10,7,8])});
});
