/* Battle call-outs (2026-11-01 user: short shouts in battle such as "そこだ！" and "隊長、援護します！", in the style of Gundam-series pilots).
   Text only, no audio. docs/design/2026-11-01-battle-voice-lines.md holds the line sets (types A-H). Lines are original wordings, not quotes.
   Quiet by design: one line at a time, a global gap, a gap per kind and a per-minute cap. Runs in classic-script scope with index.html. */
(function(){
 'use strict';
 const LEAD='隊長';
 // Per speaker style. SHRIKE 3 (LYRA-02) is calm and quick, SHRIKE 2 (CAIRN-03) is the heavy gunner: gruff and loud.
 const STYLES={
  calm:{tag:'SHRIKE 3',attack:['捉えた！','仕留める！','そこだ、もらった！'],hitLight:['くっ、邪魔をするな！','被弾しました、まだやれます！'],hitHeavy:['ここで落ちるわけにはいかない！','被弾が大きい、下がります！'],kill:['撃墜、次！','一機、撃墜しました！'],leaderHit:[LEAD+'、下がってください！','させない、こちらで引き受けます！'],support:[LEAD+'、援護します！']},
  gruff:{tag:'SHRIKE 2',attack:['落ちろ！','当たれぇっ！','撃ち抜く！'],hitLight:['被弾！　まだ動けます！','こいつ、やりやがったな！'],hitHeavy:['くそっ、装甲が持ちません！','これ以上は無理です、下がります！'],kill:['よし、撃墜です！','次はどいつだ！'],leaderHit:[LEAD+'、下がってください！','させない、'+LEAD+'には触らせない！'],support:['援護します、前に出すぎないでください！']}
 };
 // Enemies: rough grunts; named pilots keep their own lines in the stage story.
 const ENEMY={attack:['そこだ、撃て！','逃がすな！','いただきだ！'],hit:['くそっ、やられた！','被弾した！'],down:['隊長、助けてくれ……！','動け、動けってんだ！']};
 const gap={all:2.8,attack:9,hitLight:6,hitHeavy:7,kill:6,leaderHit:7,support:14,enemyAttack:8,enemyHit:6,enemyDown:7};
 let el=null,hideAt=0,lastAny=-1e9,last={},stamp=[];
 const gameNow=()=>typeof time==='number'?time*1000:performance.now();
 const pick=a=>a[Math.floor(Math.random()*a.length)];
 function node(){if(el)return el;el=document.createElement('div');el.id='callout';el.setAttribute('aria-live','polite');
  Object.assign(el.style,{position:'absolute',left:'50%',top:'31%',transform:'translateX(-50%)',maxWidth:'70%',padding:'3px 10px',font:'700 13px/1.4 "Noto Sans JP",Arial,sans-serif',letterSpacing:'.5px',color:'#f3f7ee',background:'#0b242bb0',border:'1px solid #8ed6bf55',borderRadius:'3px',pointerEvents:'none',opacity:'0',transition:'opacity .18s',zIndex:'3',whiteSpace:'nowrap',textShadow:'0 1px 2px #000'});
  const host=document.getElementById('hud')||document.body;host.appendChild(el);return el}
 function blocked(){return typeof over!=='undefined'&&over||typeof paused!=='undefined'&&paused||typeof titleActive!=='undefined'&&titleActive||window.Deployment?.active?.()||window.StageStory?.active?.()||document.body.dataset.screen&&document.body.dataset.screen!=='battle'}
 function show(tag,text,rank){const e=node();e.textContent=tag+'：'+text;e.style.borderColor=rank==='enemy'?'#ff8a5c88':'#8ed6bf55';e.style.opacity='1';hideAt=performance.now()+1900}
 function allowed(kind,chance,now){if(blocked()||Math.random()>chance)return false;if(now-lastAny<gap.all*1000||now-(last[kind]||0)<(gap[kind]||6)*1000)return false;
  stamp=stamp.filter(t=>now-t<60000);if(stamp.length>=7)return false;return true}
 function mark(kind,now){lastAny=now;last[kind]=now;stamp.push(now)}
 function styleOf(u){if(!u||u===window.player)return null;const id=String(u.id||'');return /^LYRA/.test(id)?STYLES.calm:/^CAIRN/.test(id)?STYLES.gruff:STYLES.calm}
 function squadmate(){const list=(window.allies||[]).filter(a=>a&&!a.dead&&a.g?.visible!==false);return list.length?list[Math.floor(Math.random()*list.length)]:null}
 // kind: attack | hitLight | hitHeavy | kill | leaderHit | support (unit is the speaker, except kill/leaderHit/support where any squadmate speaks)
 const CHANCE={attack:.12,hitLight:.45,hitHeavy:.7,kill:.4,leaderHit:.6,support:.5};
 function say(kind,unit){const now=gameNow();if(!(kind in CHANCE)||!allowed(kind,CHANCE[kind],now))return false;
  const speaker=kind==='attack'||kind==='hitLight'||kind==='hitHeavy'?unit:squadmate();if(!speaker||speaker===window.player||speaker.dead)return false;
  const st=styleOf(speaker);if(!st||!st[kind])return false;show(st.tag,pick(st[kind]));mark(kind,now);return true}
 function sayEnemy(kind,unit){const now=gameNow();const key='enemy'+kind[0].toUpperCase()+kind.slice(1);
  if(!unit||unit.drone||unit.isAce||unit.mobileBoss||unit.landBoss||unit.type!=='mech'||!allowed(key,{attack:.05,hit:.2,down:.35}[kind]||0,now))return false;
  const lines=ENEMY[kind];if(!lines)return false;show(String(unit.id||'ENEMY'),pick(lines),'enemy');mark(key,now);return true}
 function tick(){if(el&&hideAt&&performance.now()>hideAt){el.style.opacity='0';hideAt=0}}
 setInterval(tick,250);
 window.BattleVoice={say,sayEnemy,state:()=>({recent:stamp.length,visible:!!(el&&el.style.opacity==='1')}),reset:()=>{lastAny=-1e9;last={};stamp=[];if(el){el.style.opacity='0'}}};
})();
