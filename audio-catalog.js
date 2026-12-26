/* Local game audio. Provenance: sfx/selab/, sfx/user/sources.json and sfx/original/. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AudioCatalog=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{
const assets={
  "typing-1": "sfx/original/prologue/key-1.wav",
  "typing-2": "sfx/original/prologue/key-2.wav",
  "typing-3": "sfx/original/prologue/key-3.wav",
  "typing-4": "sfx/original/prologue/key-4.wav",
  "typing-5": "sfx/original/prologue/key-5.wav",

  "mg": "sfx/user/mg.ogg",
  "beam": "sfx/user/beam.ogg",
  "charge": "sfx/selab/charge.ogg",
  "cannon": "sfx/selab/cannon.ogg",
  "bazooka": "sfx/user/bazooka.ogg",
  "missile": "sfx/user/missile.ogg",
  "explosion-clear-1": "sfx/original/explosion-clear-1.ogg",
  "explosion-clear-2": "sfx/original/explosion-clear-2.ogg",
  "explosion-heavy-clear": "sfx/original/explosion-heavy-clear.ogg",
  "explosion-small": "sfx/selab/explosion-small.ogg",
  "explosion-metal": "sfx/selab/explosion-metal.ogg",
  "explosion-large": "sfx/selab/explosion-large.ogg",
  "blade-swing": "sfx/selab/blade-swing.ogg",
  "blade-cut": "sfx/selab/blade-cut.ogg",
  "saber-swing": "sfx/selab/saber-swing.ogg",
  "saber-hit": "sfx/selab/saber-hit.ogg",
  "shield": "sfx/selab/shield.ogg",
  "metal-light": "sfx/selab/metal-light.ogg",
  "metal-hit": "sfx/selab/metal-hit.ogg",
  "metal-hard": "sfx/selab/metal-hard.ogg",
  "metal-heavy": "sfx/selab/metal-heavy.ogg",
  "foot-a": "sfx/selab/foot-a.ogg",
  "foot-b": "sfx/selab/foot-b.ogg",
  "land": "sfx/original/landing-heavy-v1.ogg",
  "roller-dash": "sfx/selab/roller-dash.ogg",
  "roller-motor-start": "sfx/selab/roller-motor-start.ogg",
  "boost": "sfx/selab/boost.ogg",
  "engine": "sfx/selab/engine.ogg",
  "servo": "sfx/selab/servo.ogg",
  "servo-giant1": "sfx/selab/servo-giant1.ogg",
  "servo-giant2": "sfx/selab/servo-giant2.ogg",
  "reload-a": "sfx/selab/reload-a.ogg",
  "reload-b": "sfx/selab/reload-b.ogg",
  "empty": "sfx/selab/empty.ogg",
  "startup": "sfx/selab/startup.ogg",
  "lock": "sfx/selab/lock-soft.ogg",
  "radio-open": "sfx/selab/radio-open.ogg",
  "radio-close": "sfx/selab/radio-close.ogg",
  "data": "sfx/selab/data.ogg",
  "confirm": "sfx/selab/confirm.ogg",
  "cursor": "sfx/selab/cursor.ogg",
  "cancel": "sfx/selab/cancel.ogg",
  "warning": "sfx/selab/warning.ogg",
  "alarm": "sfx/selab/alarm.ogg",
  "success": "sfx/original/mission-clear-v1.ogg",
  "equip": "sfx/selab/equip.ogg",
  "purchase": "sfx/selab/purchase.ogg",
  "window": "sfx/selab/window.ogg",
  "page": "sfx/selab/page.ogg",
  "repair": "sfx/selab/repair.ogg"
};
const events={
  "titleImpact": {"files":["metal-hard"],"gain":0.48,"interval":0.12,"priority":6,"limit":3,"fallback":"land"},
  "mg": {
    "files": [
      "mg"
    ],
    "gain": 0.27,
    "interval": 0.05,
    "priority": 2,
    "limit": 6,
    "fallback": "mg"
  },
  "beam": {
    "files": [
      "beam"
    ],
    "retrigger": true,
    "gain": 0.34,
    "interval": 0.08,
    "priority": 3,
    "limit": 4,
    "fallback": "beam"
  },
  "cannon": {
    "files": [
      "cannon"
    ],
    "gain": 0.5,
    "interval": 0.16,
    "priority": 3,
    "limit": 3,
    "fallback": "cannon"
  },
  "bazooka": {
    "files": [
      "bazooka"
    ],
    "retrigger": true,
    "gain": 0.46,
    "interval": 0.16,
    "priority": 3,
    "limit": 3,
    "fallback": "cannon"
  },
  "missile": {
    "files": [
      "missile"
    ],
    "retrigger": true,
    "gain": 0.3,
    "interval": 0.1,
    "priority": 2,
    "limit": 3,
    "fallback": "cannon"
  },
  "blast": {
    "files": ["explosion-clear-1", "explosion-clear-2"],
    "gain": 0.6,
    "rolloff": 0.012,
    "interval": 0.12,
    "priority": 3,
    "limit": 4,
    "fallback": "blast"
  },
  "blastHeavy": {
    "files": ["explosion-heavy-clear"],
    "gain": 0.68,
    "rolloff": 0.012,
    "interval": 0.3,
    "priority": 5,
    "limit": 2,
    "fallback": "blast"
  },
  "blade": {
    "files": [
      "blade-swing"
    ],
    "gain": 0.3,
    "interval": 0.15,
    "priority": 3,
    "limit": 2,
    "fallback": "blade"
  },
  "bladeHit": {
    "files": [
      "metal-hit"
    ],
    "gain": 0.35,
    "interval": 0.12,
    "priority": 3,
    "limit": 3,
    "fallback": "land"
  },
  "heavyBladeHit": {"files":["metal-hard"],"gain":0.48,"interval":0.12,"priority":4,"limit":3,"fallback":"land"},
  "pileHit": {"files":["metal-heavy"],"gain":0.55,"interval":0.15,"priority":5,"limit":2,"fallback":"land"},
  "pileDrive": {"files":["servo"],"gain":0.25,"interval":0.2,"priority":3,"limit":2,"fallback":"land"},
  "saberSwing": {
    "files": [
      "saber-swing"
    ],
    "gain": 0.34,
    "interval": 0.15,
    "priority": 3,
    "limit": 2,
    "fallback": "blade"
  },
  "saberHit": {
    "files": [
      "saber-hit"
    ],
    "gain": 0.45,
    "interval": 0.12,
    "priority": 4,
    "limit": 3,
    "fallback": "blade"
  },
  "saberOn": {
    "files": [
      "charge"
    ],
    "gain": 0.2,
    "interval": 0.25,
    "priority": 4,
    "limit": 1,
    "fallback": "beam"
  },
  "shieldHit": {
    "files": [
      "shield"
    ],
    "gain": 0.3,
    "interval": 0.15,
    "priority": 3,
    "limit": 2,
    "fallback": "land"
  },
  "thud": {
    "files": [
      "metal-light"
    ],
    "gain": 0.25,
    "interval": 0.12,
    "priority": 2,
    "limit": 3,
    "fallback": "land"
  },
  "partBreak": {
    "files": [
      "metal-hard"
    ],
    "gain": 0.38,
    "interval": 0.25,
    "priority": 4,
    "limit": 2,
    "fallback": "land"
  },
  "unitDown": {
    "files": [
      "metal-heavy"
    ],
    "gain": 0.4,
    "interval": 0.3,
    "priority": 4,
    "limit": 2,
    "fallback": "land"
  },
  "foot": {
    "files": [
      "foot-a",
      "foot-b"
    ],
    "gain": 0.34,
    "interval": 0.1,
    "priority": 1,
    "limit": 4,
    "fallback": "foot"
  },
  "land": {
    "files": [
      "land"
    ],
    "gain": 0.35,
    "interval": 0.25,
    "priority": 2,
    "limit": 1,
    "fallback": "land"
  },
  "rollerDash": {"files":["roller-dash"],"gain":0.22,"interval":0.3,"priority":2,"limit":1,"retrigger":true,"fallback":"boost"},
  "rollerMotorStart": {"files":["roller-motor-start"],"gain":0.09,"interval":0.3,"priority":1,"limit":1,"retrigger":true,"fallback":"engine"},
  "boost": {
    "files": [
      "boost"
    ],
    "gain": 0.28,
    "interval": 0.25,
    "priority": 2,
    "limit": 2,
    "fallback": "boost"
  },
  "engine": {
    "files": [
      "engine"
    ],
    "gain": 0.14,
    "interval": 0.2,
    "priority": 1,
    "limit": 1,
    "fallback": "engine"
  },
  "servoGiant1": {"files":["servo-giant1"],"gain":0.3,"interval":0.4,"priority":3,"limit":1,"fallback":"reload"},
  "servoGiant2": {"files":["servo-giant2"],"gain":0.3,"interval":0.4,"priority":3,"limit":1,"fallback":"reload"},
  "servo": {
    "files": [
      "servo"
    ],
    "gain": 0.18,
    "interval": 0.25,
    "priority": 2,
    "limit": 2,
    "fallback": "reload"
  },
  "reload": {
    "files": [
      "reload-a"
    ],
    "gain": 0.24,
    "interval": 0.2,
    "priority": 4,
    "limit": 2,
    "fallback": "reload"
  },
  "reloadComplete": {
    "files": [
      "reload-b"
    ],
    "gain": 0.22,
    "interval": 0.2,
    "priority": 4,
    "limit": 2,
    "fallback": "reload"
  },
  "empty": {
    "files": [
      "empty"
    ],
    "gain": 0.2,
    "interval": 0.4,
    "priority": 4,
    "limit": 1,
    "fallback": "reload"
  },
  "sortie": {
    "files": [
      "startup"
    ],
    "gain": 0.25,
    "interval": 1,
    "priority": 6,
    "limit": 1,
    "fallback": "beam"
  },
  "lock": {
    "files": [
      "lock"
    ],
    "gain": 0.035,
    "interval": 0.85,
    "priority": 5,
    "limit": 1,
    "fallback": "uiTone"
  },
  "scope": {
    "files": [
      "data"
    ],
    "gain": 0.13,
    "interval": 0.25,
    "priority": 4,
    "limit": 1,
    "fallback": "reload"
  },
  "radioOpen": {
    "files": [
      "radio-open"
    ],
    "gain": 0.16,
    "interval": 0.4,
    "priority": 8,
    "limit": 1,
    "fallback": "radioNoise"
  },
  "radioClose": {
    "files": [
      "radio-close"
    ],
    "gain": 0.14,
    "interval": 0.4,
    "priority": 8,
    "limit": 1,
    "fallback": "radioNoise"
  },
  "radioPage": {
    "files": [
      "data"
    ],
    "gain": 0.12,
    "interval": 0.12,
    "priority": 7,
    "limit": 1,
    "fallback": "uiTone"
  },
  "uiConfirm": {
    "files": [
      "confirm"
    ],
    "gain": 0.14,
    "interval": 0.09,
    "priority": 6,
    "limit": 2,
    "fallback": "uiTone"
  },
  "uiCursor": {
    "files": [
      "cursor"
    ],
    "gain": 0.09,
    "interval": 0.1,
    "priority": 5,
    "limit": 1,
    "fallback": "uiTone"
  },
  "prologueKey": {"files": ["typing-1","typing-2","typing-3","typing-4","typing-5"], "gain": 0.22, "interval": 0.068, "priority": 5, "limit": 2, "fallback": "keyboardClick"},
  "uiText": {
    "files": [
      "cursor"
    ],
    "gain": 0.022,
    "interval": 0.1,
    "priority": 5,
    "limit": 1,
    "fallback": "uiTone"
  },
  "uiCancel": {
    "files": [
      "cancel"
    ],
    "gain": 0.13,
    "interval": 0.12,
    "priority": 6,
    "limit": 1,
    "fallback": "cancelTone"
  },
  "uiError": {
    "files": [
      "warning"
    ],
    "gain": 0.18,
    "interval": 0.4,
    "priority": 7,
    "limit": 1,
    "fallback": "cancelTone"
  },
  "warning": {
    "files": [
      "warning"
    ],
    "gain": 0.16,
    "interval": 0.4,
    "priority": 8,
    "limit": 1,
    "fallback": "cancelTone"
  },
  "alarm": {
    "files": [
      "alarm"
    ],
    "gain": 0.2,
    "interval": 1,
    "priority": 8,
    "limit": 1,
    "fallback": "cancelTone"
  },
  "missionSuccess": {
    "files": [
      "success"
    ],
    "gain": 0.16,
    "interval": 2,
    "priority": 9,
    "limit": 1,
    "fallback": "uiTone"
  },
  "missionFail": {
    "files": [
      "alarm"
    ],
    "gain": 0.2,
    "interval": 2,
    "priority": 9,
    "limit": 1,
    "fallback": "cancelTone"
  },
  "uiEquip": {
    "files": [
      "equip"
    ],
    "gain": 0.15,
    "interval": 0.15,
    "priority": 6,
    "limit": 1,
    "fallback": "reload"
  },
  "uiPurchase": {
    "files": [
      "purchase"
    ],
    "gain": 0.18,
    "interval": 0.2,
    "priority": 7,
    "limit": 1,
    "fallback": "uiTone"
  },
  "uiWindow": {
    "files": [
      "window"
    ],
    "gain": 0.13,
    "interval": 0.15,
    "priority": 6,
    "limit": 1,
    "fallback": "uiTone"
  },
  "storyPage": {
    "files": [
      "page"
    ],
    "gain": 0.13,
    "interval": 0.15,
    "priority": 6,
    "limit": 1,
    "fallback": "uiTone"
  },
  "supplyStart": {
    "files": [
      "servo"
    ],
    "gain": 0.18,
    "interval": 0.4,
    "priority": 4,
    "limit": 1,
    "fallback": "reload"
  },
  "supplyComplete": {
    "files": [
      "repair"
    ],
    "gain": 0.2,
    "interval": 0.5,
    "priority": 5,
    "limit": 1,
    "fallback": "uiTone"
  },
  "order": {
    "files": [
      "confirm"
    ],
    "gain": 0.15,
    "interval": 0.2,
    "priority": 6,
    "limit": 1,
    "fallback": "uiTone"
  }
};
function meleeHit({weapon,style,guarded=false}){return guarded?'shieldHit':weapon===5?'saberHit':style==='drive'?'pileHit':style==='axe'||style==='machete'?'heavyBladeHit':'bladeHit'}
function attenuation(name,distance=0){return 1/(1+Math.max(0,Number(distance)||0)*(events[name]?.rolloff??.035))}
function canStart(name,now,last=-100){return !!events[name]&&now-last>=events[name].interval}
function victim(voices,priority){let index=-1,lowest=Infinity;voices.forEach((v,i)=>{if(v.priority<=priority&&v.priority<lowest){index=i;lowest=v.priority}});return index}
function control(c){if(c.buy||c.weapon||['sound','ivSoundToggle','titleAudio','fireTouch','subFireTouch','boostTouch','jumpTouch','descendTouch','reloadTouch','lockTouch','scopeButton','guardButton'].includes(c.id))return null;if(c.roomTab)return 'uiCursor';if(c.id==='ivCommNext')return 'radioPage';if(/Cancel|Close|Back|Skip|closeMenu|resume|returnTitle/i.test(c.id||''))return 'uiCancel';if(/Story|Prologue/i.test(c.id||''))return 'storyPage';return 'uiConfirm'}
return {assets,events,canStart,victim,control,meleeHit,attenuation};
});
