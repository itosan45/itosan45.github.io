/* Campaign state only: no DOM, networking, or combat side effects. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Campaign = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const KEY = 'iron-verdict.campaign.v1';
  const copy = value => JSON.parse(JSON.stringify(value));
  const missionRows = [
    ['灰の入口', 'カザフスタン南部、クズロルダ州の半砂漠地帯。守備隊と軍事目標を排除し、救助車列がシルダリヤ流域へ進む道を開け。', 'desert-outpost', '敵前進拠点を強襲・制圧せよ', 'クズロルダ州の夕陽に染まる半砂漠前進基地。哨戒3機→防衛3機→格納庫増援3機。岩場と防壁を使い、基地設備・戦闘車両も排除する。'],
    ['封鎖線の向こう', 'シルダリヤ沿いの市街地には、退避完了とされた人たちが残っていた。LYRAと救助車列を守り、封鎖線の出口へ送り届ける。', 'river-city', '救助車列を河川沿いの出口へ護送せよ', 'シルダリヤ流域の大通りと脇道。救助車列を3区画先へ護送する。近くの敵を排除し、車列から離れすぎないこと。車列の破壊は作戦失敗。'],
    ['鉄を鋳る街', 'カラガンダ工業地帯の製鉄設備が無人兵器を造り続けていた。3か所の生産ノードを停止し、アッシュ・オーダーを支える生産系統を断つ。', 'night-foundry', '生産ノードを破壊し、カーバンクルを撃退せよ', 'カラガンダの製鉄工場。通路と作業場を使い分け、PRODUCTION-A・B・Cを破壊する。生産ノードを破壊し守備隊を排除すると、カーバンクルが出現する。エースは損傷すると撤退する。撃退して生産系統を断つ。'],
    ['届かなかった撤回', 'アルマトイ北側、天山山麓の通信基地に停戦後の撤回記録が残る。妨害装置を止め、誰が命令を届かなくしたのかを確かめる。', 'snow-communications', '妨害装置2基を破壊し撤回記録を回収せよ', '天山山麓の雪に覆われた通信基地。JAMMER-A・Bを破壊後、記録端末の近くで4秒間確保する。敵が近い間は回収が停止する。'],
    ['電源を残せ', 'バイコヌール宇宙基地で最後の退避船が発進準備に入る。発進設備を守る間に、アッシュ・オーダーが軌道上から再送されていると判明する。', 'baikonur-spaceport', '電源を守り退避船の発進準備を完了せよ', 'バイコヌールの夜明け。発進設備の電源を60秒間守る。設備を狙う敵を優先し、退避船の準備を完了させる。防衛対象の破壊は作戦失敗。'],
    ['夜明けを待つ人々', '避難した人たちを運ぶ輸送船とともに軌道へ上がる。残骸の間に置かれた中継ブイを確保し、再送される命令の経路を追う。', 'orbital-debris', '輸送船を守り中継ブイ3基を確保せよ', '地球の縁を望む軌道上。輸送船を守り、高度の異なるブイ3基の近くで各4秒間確保する。敵が近い間は確保停止。輸送船の破壊は作戦失敗。'],
    ['軌道の防壁', '夜側の小惑星帯で、大型重機動機が進路を塞ぐ。火点と隊長機を排除し、指揮システムNEREIDへの道を開く。', 'derelict-fleet', '小惑星帯の火点と大型重機動機を撃破せよ', '地球の夜側の小惑星帯。岩の上下へ回り込み、火点と全敵戦力を排除する。大型重機動機はNEREIDを守る機体であり、指揮システム本体ではない。'],
    ['ASH ORDER 停止', '地球を背にした小惑星要塞NEREIDへ突入する。要塞の動力炉を止め、港口の奥に控える巨大機動兵器セラフを引きずり出して停止する。復興の電源と、人々が帰る街を残すために。', 'orbital-fortress', '要塞の動力炉2基を破壊し、指揮コアを停止せよ', '小惑星要塞NEREID。表面の砲台が迎撃してくる。動力炉2基(OUTER-RELAY-A・B)を破壊すると港口が開き、NEREID-COREを内蔵した巨大機動兵器が出てくる。砲台は個別に破壊でき、機動で射線を外せる。']
  ];
  const ridgeMission = ['丘陵の中継器', 'アルマトイ北方の丘陵で、停戦後も命令を流し続ける中継器を見つけた。守備の無人機を排除し、中継器2基を破壊する。', 'ridge-relay', '中継器2基を破壊し、カルロを撃退せよ', '丘陵の中継器2基を破壊する。岩を遮蔽に使え。砲撃型の照準の光が見えたら動け。'];
  const missions = missionRows.map(([title, story, map, objective, mapNote], index) => Object.freeze({
    id: 'stage' + (index + 1), stage: index + 1, order: index < 3 ? index + 1 : index >= 6 ? index + 3 : index + 2, title, story, objective, map, mapNote,
    environment: index >= 5 ? 'space' : 'ground', prerequisite: index===0?null:index===3?'stage9':index===6?'stage10':'stage'+index
  }));
  missions.splice(3, 0, Object.freeze({id:'stage9',stage:9,order:4,title:ridgeMission[0],story:ridgeMission[1],map:ridgeMission[2],objective:ridgeMission[3],mapNote:ridgeMission[4],environment:'ground',prerequisite:'stage3'}));
  missions.splice(7,0,Object.freeze({id:'stage10',stage:10,order:8,title:'艦隊の包囲網',story:'中継ブイが示した航路を、稼働中の艦隊が封鎖していた。護衛隊長ボルクが率いる包囲網を突破し、小惑星帯の先にある指揮要塞への道を開く。',map:'active-fleet',objective:'戦艦3隻を撃沈し、護衛隊長ボルクを撃破せよ',mapNote:'上下に展開する戦艦3隻と護衛部隊。主砲の射線を船体で切り、対空弾幕を抜けて艦を沈める。全艦撃沈後も護衛隊長との戦闘が続く。',environment:'space',prerequisite:'stage6'}));
  // Stage 11 (2026-11-09, docs/design/2026-11-09-silo-stage.md): the second launch. It sits right after Baikonur in the story;
  // the space stages after it move down one place. Players who already cleared Baikonur are not locked out of the space stages.
  missions.splice(6,0,Object.freeze({id:'stage11',stage:11,order:7,title:'二度目を止めろ',story:'バイコヌールで一発目が上がった。管制が軌道を追うと、発射元はもう一か所あった。バルハシ湖の西、旧サリシャガン試験場の地下サイロ群で、二発目の準備が進んでいる。発射まで四分三十秒。サイロ三基の装甲ふたを破壊して、二度目を止めろ。',map:'saryshagan-silos',objective:'発射までにサイロ3基を破壊せよ',mapNote:'乾いた平原に並ぶ地下サイロ3基と、遠くの巨大レーダー壁。時間切れで発射を許すと作戦は失敗する。最後の1基はふたが開き、せり上がるミサイル本体を撃ち抜けば止まる。',environment:'ground',prerequisite:'stage5'}));
  // Stage 12 (2026-11-09, aktau design memo): the Caspian naval port, story order 6, between the recovered withdrawal record (stage4)
  // and Baikonur. Baikonur's prerequisite moves to stage12 and every later order shifts down one. Players who already cleared
  // stage4 keep the road to Baikonur open through aktauGateWaived below, so an old save is never locked out of the space stages.
  missions.splice(5,0,Object.freeze({id:'stage12',stage:12,order:6,title:'カスピ海の軍港',story:'撤回記録が示した次の場所は、カスピ海アクタウ港。停戦の象徴「ステップ・アーク」の電力は、港のコンデンサー3基に支えられている。停戦会議の見直しが進むその港へ、破壊工作の影が伸びる。働く人々と、帰る場所を守れ。',map:'aktau-harbor',objective:'ステップ・アークのコンデンサー3基を守れ',mapNote:'カスピ海東岸の軍港。南北に細長い岸壁とコンテナヤード、北の奥にマスドライバーのレール基部。コンデンサーはA（ヤード西）・B（岸壁）・C（レール基部）の3基。敵はプレイヤーより設備を狙う。3基すべてを失えば作戦失敗。',environment:'ground',prerequisite:'stage4'}));
  // Stage 13 (2026-11-21, docs/design/2026-11-21-cave-hangar.md): the underground hangar under the Ustyurt plateau, story order 9, between the
  // second launch (stage11) and the climb to orbit (stage6). The air carrier that guarded the launch is docked there and is the boss.
  // stage6's prerequisite moves to stage13; a save that already cleared stage11 keeps the road to orbit open through caveGateWaived.
  missions.splice(8,0,Object.freeze({id:'stage13',stage:13,order:9,title:'地の底の空母',story:'二発目は止めた。だが、発射を空から守っていた空中空母ニンバスは、ウスチュルト台地の地下にある旧軍の格納空洞へ戻っていった。天井の大穴が開けば、空母は空へ逃げる。闇の中で守備隊を抜け、砲台を潰し、腹の炉心を撃ち抜け。',map:'cave-hangar',objective:'空中空母ニンバスを撃墜せよ',mapNote:'台地の下に広がる巨大な地下空洞。天井の高さは約百二十メートル。奥の天井には空へ抜ける大穴が開いている。空母は砲台が2基以上残っている間、炉心のシャッターを閉じている。砲台を先に潰せ。',environment:'ground',prerequisite:'stage11'}));
  for(const [id,order] of Object.entries({stage5:7,stage11:8,stage6:10,stage10:11,stage7:12,stage8:13})){const i=missions.findIndex(m=>m.id===id);missions[i]=Object.freeze({...missions[i],order,...(id==='stage5'?{prerequisite:'stage12'}:{}),...(id==='stage6'?{prerequisite:'stage13'}:{})})}
  const items = [
    ['none_secondary', 'secondary', 0, 0, '副武装なし'],
    ['mg', 'primary', 0, 0, 'マシンガン'],
    ['shield', 'shield', 0, 0, 'シールド'],
    ['knife', 'melee', 0, 0, 'ヒートナイフ'],
    ['machete', 'melee', 1, 650, 'ナタ'],
    ['long_axe', 'melee', 2, 900, 'ロングアックス'],
    ['beam_spear', 'melee', 3, 1100, 'ビームランス'],
    ['pile_bunker', 'melee', 2, 900, 'パイルバンカー'],
    ['standard', 'frame', 0, 0, 'レイヴン通常機'],
    ['grendel', 'frame', 0, 0, 'グレンデル／重装近接強襲機'],
    ['stock', 'armor', 0, 0, '標準装甲'],
    ['reclaimed', 'frame', 0, 0, '鹵獲軍用機・アイアンバック'],
    ['bazooka', 'primary', 1, 500, 'バズーカ'],
    ['beamrifle', 'primary', 3, 900, 'ビームライフル'],
    ['saber', 'melee', 4, 1000, 'ビームサーベル'],
    ['kestrel', 'frame', 2, 1200, 'ケストレル'],
    ['bastion', 'frame', 3, 1400, 'バスティオン'],
    ['lynx', 'frame', 5, 1600, 'LYNX S-04／狙撃機'],
    ['support', 'frame', 1, 900, '通常機・肩砲支援仕様'],
    ['cannon', 'secondary', 1, 600, '両肩キャノン(背部2門)'],
    ['missile_launcher', 'secondary', 1, 750, '4連装ミサイルランチャー'],
    ['missile_pod', 'secondary', 1, 450, '小型6連装ミサイルポッド'],
    ['reinforced', 'armor', 2, 700, '強化装甲'],
    ['stock_booster','booster',0,0,'標準バーニア'],
    ['high_mobility_vernier','booster',2,1100,'高機動パック'],
    ['flight_unit','booster',2,1400,'フライトユニット'],
    ['shotgun','primary',1,650,'重機関ショットガン'],
    // The ground ace's wreck, recovered and rebuilt for space (2026-12-01): transforms with B, flies faster in its flight form.
    ['transformer','frame',13,1800,'改修可変機・グリモア']
  ].map(([id, type, stage, price, name]) => Object.freeze({id, type, stage, price, name, captureOnly:id==='reclaimed'}));
  Object.freeze(missions); Object.freeze(items);
  const byItem = new Map(items.map(item => [item.id, item]));
  const byMission = new Map(missions.map(mission => [mission.id, mission]));
  const initialOwned = ['mg', 'shield', 'knife', 'standard', 'grendel', 'stock', 'stock_booster', 'none_secondary'];
  const slots = ['frame', 'primary', 'melee', 'armor', 'booster', 'secondary'];
  const fresh = () => ({version: 1, points: 0, owned: initialOwned.slice(), cleared: [], best: {},
    selectedMission: 'stage1', ridgeGateWaived:false, fleetGateWaived:false, siloGateWaived:false, aktauGateWaived:false, caveGateWaived:false, loadout: {frame: 'standard', primary: 'mg', secondary:'none_secondary', melee: 'knife', armor: 'stock',booster:'stock_booster'},
    activeRun: null, lastResult: null, dualWield: false, dualGuns: false, wingman: 'skirmish', wingmanKit: {...WING_DEFAULT}, squadKits: {}});
  const WINGMAN_ROLES = ['skirmish', 'support', 'close', 'guard']; // wingman (LYRA-02) role picked in the hangar, 2026-11-16
  // Shared with the free hangar: LYRA's kit is independent of the player's inventory.
  const WING_FRAMES = Object.freeze(['standard','kestrel','bastion','lynx','support']);
  const WING_SLOTS = Object.freeze(['frame','primary','secondary','melee']);
  const WING_DEFAULT = Object.freeze({frame:'kestrel',primary:'mg',secondary:'none_secondary',melee:'knife'});
  // Squad roster shared by every mode (campaign hangar, free / demo hangar, the battle itself). 2026-11-20 user: one place decides
  // the wingmen, so a change here reaches the campaign, the auto demo and free play alike. LYRA keeps her original wingman/wingmanKit
  // fields; any later machine (CAIRN-03) lives in squadKits[id] = {role, kit}.
  const SQUAD = Object.freeze([
    Object.freeze({id:'LYRA-02', name:'LYRA-02', role:'skirmish', kit:WING_DEFAULT}),
    Object.freeze({id:'CAIRN-03', name:'CAIRN-03', role:'support', kit:Object.freeze({frame:'support',primary:'mg',secondary:'cannon',melee:'knife'})})
  ]);
  const squadEntry = id => SQUAD.find(e=>e.id===id) || SQUAD[0];
  function normalizeWingman(kit,role,base=WING_DEFAULT) {
    const out={...base};
    for(const slot of WING_SLOTS)if(byItem.get(kit?.[slot])?.type===slot)out[slot]=kit[slot];
    if(!WING_FRAMES.includes(out.frame))out.frame=WING_FRAMES.includes(base.frame)?base.frame:'kestrel';
    if(out.secondary==='cannon'&&role!=='support')out.secondary='none_secondary';
    return out;
  }

  function allyConfig(loadout,id) {
    const e=squadEntry(id),l=loadout||{};
    if(e.id==='LYRA-02'){const role=WINGMAN_ROLES.includes(l.wingman)?l.wingman:e.role;return {role,kit:normalizeWingman(l.wingmanKit,role,e.kit)}}
    const raw=l.squadKits?.[e.id]||{},role=WINGMAN_ROLES.includes(raw.role)?raw.role:e.role;return {role,kit:normalizeWingman(raw.kit,role,e.kit)};
  }
  function withAlly(loadout,id,change) {
    const e=squadEntry(id),cur=allyConfig(loadout,e.id),role=WINGMAN_ROLES.includes(change?.role)?change.role:cur.role,kit=normalizeWingman({...cur.kit,...(change?.kit||{})},role,e.kit),out={...(loadout||{})};
    if(e.id==='LYRA-02'){out.wingman=role;out.wingmanKit=kit}else out.squadKits={...(out.squadKits||{}),[e.id]:{role,kit}};
    return out;
  }
  function normalizeSquadKits(raw) {
    const out={};for(const e of SQUAD)if(e.id!=='LYRA-02'){const c=allyConfig({squadKits:raw},e.id);out[e.id]={role:c.role,kit:c.kit}}return out;
  }
  // Battle values of a wingman (shared by the hangars' bars and addUnit).
  function allyStats(role,kit) { return {hp:role==='support'?1000:kit?.frame==='kestrel'?720:850, speed:kit?.frame==='kestrel'?23:19}; }
  const integer = n => Number.isSafeInteger(n) && n >= 0;
  const scoreValue = n => typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(2000, Math.floor(n))) : 0;
  const unlockedMission = (state, id) => {
    const mission = byMission.get(id);
    return !!mission && (!mission.prerequisite || state.cleared.includes(mission.prerequisite) || (mission.prerequisite==='stage9'&&state.ridgeGateWaived) || (mission.prerequisite==='stage10'&&state.fleetGateWaived) || (mission.prerequisite==='stage11'&&state.siloGateWaived) || (mission.prerequisite==='stage12'&&state.aktauGateWaived) || (mission.prerequisite==='stage13'&&state.caveGateWaived));
  };
  const unlockedItem = (state, id) => {
    const item = byItem.get(id);
    return !!item && (item.captureOnly ? state.owned.includes(id) : item.stage === 0 || state.cleared.includes('stage' + item.stage));
  };
  const validRun = run => run && typeof run.id === 'string' && run.id.length > 0 && byMission.has(run.missionId);
  function valid(state) {
    if (!state || state.version !== 1 || !integer(state.points) || typeof state.dualWield !== 'boolean' || typeof state.dualGuns !== 'boolean' || typeof state.ridgeGateWaived!=='boolean' || typeof state.fleetGateWaived!=='boolean' || typeof state.siloGateWaived!=='boolean' || typeof state.aktauGateWaived!=='boolean' || typeof state.caveGateWaived!=='boolean') return false;
    for (const [field, registry] of [['owned', byItem], ['cleared', byMission]]) {
      if (!Array.isArray(state[field]) || new Set(state[field]).size !== state[field].length ||
          state[field].some(id => !registry.has(id))) return false;
    }
    if (!initialOwned.every(id => state.owned.includes(id)) || !unlockedMission(state, state.selectedMission)) return false;
    if (state.cleared.some(id => !unlockedMission(state, id))) return false;
    if (state.owned.some(id => !unlockedItem(state, id))) return false;
    if (!state.best || typeof state.best !== 'object' || Array.isArray(state.best) ||
        Object.entries(state.best).some(([id, n]) => !byMission.has(id) || !state.cleared.includes(id) || !integer(n) || n > 2000)) return false;
    if (!state.loadout || Object.keys(state.loadout).length !== slots.length || slots.some(slot =>
      !state.owned.includes(state.loadout[slot]) || byItem.get(state.loadout[slot])?.type !== slot)) return false;
    if (state.loadout.secondary === 'cannon' && !['support','grendel'].includes(state.loadout.frame)) return false;
    if (state.activeRun !== null && (!validRun(state.activeRun) || !unlockedMission(state, state.activeRun.missionId))) return false;
    if (state.lastResult !== null) {
      const r = state.lastResult;
      if (!r || typeof r.runId !== 'string' || !byMission.has(r.missionId) || typeof r.cleared !== 'boolean' ||
          !integer(r.score) || r.score > 2000 || !integer(r.reward) || r.reward > 3200 ||
          (!r.cleared && r.reward !== 0) || (r.cleared && !state.cleared.includes(r.missionId))) return false;
      if (r.recoveredFrames !== undefined && (!Array.isArray(r.recoveredFrames) || new Set(r.recoveredFrames).size!==r.recoveredFrames.length || r.recoveredFrames.some(id=>id!=='reclaimed'||!state.owned.includes(id)) || (!r.cleared&&r.recoveredFrames.length))) return false;
      if (state.activeRun?.id === r.runId) return false;
    }
    return true;
  }
  let sequence = 0;
  function runId() {
    sequence += 1;
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return Date.now().toString(36) + '-' + sequence.toString(36) + '-' + Math.random().toString(36).slice(2);
  }
  function createStore(storage) {
    let state = fresh(), writable = !!storage;
    const warn = () => { state.warning = '保存できません。このセッションではメモリ上で進行します。'; };
    if (!storage) warn();
    else {
      try {
        const raw = storage.getItem(KEY);
        if (raw !== null && raw !== undefined) {
          const parsed = JSON.parse(raw);
          if(parsed?.version===1&&Array.isArray(parsed.owned)&&!parsed.owned.includes('grendel'))parsed.owned.push('grendel');
          if (parsed && parsed.version === 1 && parsed.dualWield === undefined) parsed.dualWield = false;
          // dualWield is now the dual-blade option; dual guns became their own option (2026-10-31 user). An older save that paired weapons keeps both.
          if (parsed && parsed.version === 1 && parsed.dualGuns === undefined) parsed.dualGuns = parsed.dualWield === true;
          if (parsed && parsed.version === 1 && !WINGMAN_ROLES.includes(parsed.wingman)) parsed.wingman = 'skirmish';
          if (parsed && parsed.version === 1 && parsed.fleetGateWaived === undefined) parsed.fleetGateWaived = (parsed.cleared||[]).includes('stage6');
          if (parsed && parsed.version === 1 && parsed.siloGateWaived === undefined) parsed.siloGateWaived = (parsed.cleared||[]).includes('stage5');
          if (parsed && parsed.version === 1 && parsed.caveGateWaived === undefined) parsed.caveGateWaived = ['stage11','stage5','stage6'].some(id=>(parsed.cleared||[]).includes(id));
          if (parsed && parsed.version === 1 && parsed.aktauGateWaived === undefined) parsed.aktauGateWaived = (parsed.cleared||[]).includes('stage4');
          if (parsed && parsed.version === 1 && parsed.ridgeGateWaived === undefined) parsed.ridgeGateWaived = (parsed.cleared||[]).includes('stage3');
          if(parsed?.version===1&&parsed.loadout?.booster===undefined&&Array.isArray(parsed.owned)){parsed.loadout.booster='stock_booster';if(!parsed.owned.includes('stock_booster'))parsed.owned.push('stock_booster')}
          if(parsed?.version===1&&parsed.loadout&&Array.isArray(parsed.owned)){
            if(!parsed.owned.includes('none_secondary'))parsed.owned.push('none_secondary');
            if(parsed.loadout.secondary===undefined)parsed.loadout.secondary='none_secondary';
            if(['missile_launcher','missile_pod'].includes(parsed.loadout.primary)){
              parsed.loadout.secondary=parsed.loadout.primary;parsed.loadout.primary='mg';
            }
            // The shoulder cannons moved to the secondary slot (they sit on the backpack, the hands keep their own weapon; 2026-10-31 user).
            if(parsed.loadout.primary==='cannon'){parsed.loadout.primary='mg';parsed.loadout.secondary='cannon';if(!parsed.owned.includes('mg'))parsed.owned.push('mg')}
          }
          if(parsed?.version===1)parsed.wingmanKit=normalizeWingman(parsed.wingmanKit,parsed.wingman);
          if(parsed?.version===1)parsed.squadKits=normalizeSquadKits(parsed.squadKits);
          if (!valid(parsed)) throw new Error('Invalid campaign save');
          // Retain only supported schema fields; never expose storage's object directly.
          for (const field of Object.keys(state)) state[field] = copy(parsed[field]);
        }
      } catch (_) {
        state = fresh();
        state.warning = '保存データを読み込めないため、初期状態で開始しました。';
      }
    }
    function persist() {
      if (!writable) return;
      try {
        const saved = copy(state); delete saved.warning;
        storage.setItem(KEY, JSON.stringify(saved));
      } catch (_) { writable = false; warn(); }
    }
    const fail = error => ({ok: false, error});
    return {
      read() { return copy(state); },
      isUnlocked(item) { return unlockedItem(state, typeof item === 'string' ? item : item?.id); },
      selectMission(id) {
        if (!unlockedMission(state, id)) return fail('mission_locked');
        state.selectedMission = id; persist(); return {ok: true};
      },
      purchase(itemId) {
        const item = byItem.get(itemId);
        if (!item) return fail('unknown_item');
        if (item.captureOnly) return fail('capture_only');
        if (state.owned.includes(itemId)) return fail('already_owned');
        if (!unlockedItem(state, itemId)) return fail('item_locked');
        if (state.points < item.price) return fail('insufficient_points');
        state.points -= item.price; state.owned.push(itemId); persist(); return {ok: true};
      },
      equip(slot, itemId) {
        const item = byItem.get(itemId);
        if (!slots.includes(slot)) return fail('invalid_slot');
        if (!item || item.type !== slot) return fail('incompatible_slot');
        if (!state.owned.includes(itemId)) return fail('not_owned');
        if (!unlockedItem(state, itemId)) return fail('item_locked');
        if (itemId === 'cannon' && !['support','grendel'].includes(state.loadout.frame)) return fail('requires_support');
        state.loadout[slot] = itemId;
        if (slot === 'frame' && !['support','grendel'].includes(itemId) && state.loadout.secondary === 'cannon') state.loadout.secondary = 'none_secondary';
        persist(); return {ok: true};
      },
      setDualWield(enabled) {
        if (typeof enabled !== 'boolean') return fail('invalid_option');
        state.dualWield = enabled; persist(); return {ok: true};
      },
      setWingman(role,unit='LYRA-02') {
        if (!WINGMAN_ROLES.includes(role)||!SQUAD.some(e=>e.id===unit)) return fail('invalid_option');
        Object.assign(state,withAlly(state,unit,{role})); persist(); return {ok: true};
      },
      equipWingman(slot,itemId,unit='LYRA-02') {
        if(!WING_SLOTS.includes(slot)||!SQUAD.some(e=>e.id===unit))return fail('invalid_slot');
        if(byItem.get(itemId)?.type!==slot)return fail('incompatible_slot');
        if(slot==='frame'&&!WING_FRAMES.includes(itemId))return fail('incompatible_slot');
        if(itemId==='cannon'&&allyConfig(state,unit).role!=='support')return fail('requires_support');
        Object.assign(state,withAlly(state,unit,{kit:{[slot]:itemId}}));
        persist(); return {ok:true};
      },
      setDualGuns(enabled) {
        if (typeof enabled !== 'boolean') return fail('invalid_option');
        state.dualGuns = enabled; persist(); return {ok: true};
      },
      startRun() {
        if (state.activeRun) return fail('run_active');
        let id;
        do { id = runId(); } while (id === state.lastResult?.runId);
        state.activeRun = {id, missionId: state.selectedMission}; persist(); return copy(state.activeRun);
      },
      finishRun(input) {
        const {runId: id, cleared, score} = input || {};
        if (!state.activeRun || state.activeRun.id !== id) return fail('run_not_active');
        if (typeof cleared !== 'boolean') return fail('invalid_result');
        const missionId = state.activeRun.missionId, bounded = scoreValue(score);
        const firstClear = cleared && !state.cleared.includes(missionId);
        const reward = cleared ? 800 + bounded + (firstClear ? 400 : 0) : 0;
        if (!Number.isSafeInteger(state.points + reward)) return fail('points_overflow');
        if (cleared) {
          if (firstClear) state.cleared.push(missionId);
          state.best[missionId] = Math.max(state.best[missionId] || 0, bounded);
        }
        const recoveredFrames = cleared && byMission.get(missionId).stage>=2 && Array.isArray(input.recoveredFrames) && input.recoveredFrames.includes('reclaimed') && !state.owned.includes('reclaimed') ? ['reclaimed'] : [];
        state.owned.push(...recoveredFrames);
        state.points += reward; state.activeRun = null;
        state.lastResult = {runId: id, missionId, cleared, score: bounded, reward, firstClear, recoveredFrames};
        persist(); return {ok: true, reward, result: copy(state.lastResult)};
      }
    };
  }
  return Object.freeze({missions, items, createStore, unlockedMission, WING_FRAMES, WING_SLOTS, WING_DEFAULT, WINGMAN_ROLES, SQUAD, normalizeWingman, allyConfig, withAlly, normalizeSquadKits, allyStats});
}));
