/* Speaker-to-portrait routing only. Dialogue and combat logic stay in their owners. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CommPortraits=api})(typeof window!=='undefined'?window:globalThis,()=>{
 'use strict';
 function actorFor(speaker=''){
  if(speaker.includes('アンダーソン'))return 'commander';
  if(speaker.includes('HQ / 管制')||speaker.includes('オペレーター')||speaker.includes('通信曹長')||speaker.includes('通信軍曹')||speaker.includes('ROOST NINE')||speaker.includes('Lin Xue'))return 'operator';
  if(speaker.includes('LYRA')||speaker.includes('SHRIKE 3')||speaker.includes('James Reid'))return 'lyra';
  if(speaker.includes('CAIRN')||speaker.includes('SHRIKE 2')||speaker.includes('Kwame Mensah'))return 'cairn';
  // Named enemy pilots (docs/design/2026-11-01-enemy-pilots.md). Their portraits are dropped into assets/intermission/portraits/ as julia.webp, bork.webp and carlo.webp;
  // until the image exists the face falls back to the NO IMAGE signal card.
  if(speaker.includes('ジュリア')||speaker.includes('Julia'))return 'julia';
  if(speaker.includes('ボルク')||speaker.includes('Bork'))return 'bork';
  if(speaker.includes('カルロ')||speaker.includes('Carlo'))return 'carlo';
  if(speaker.includes('RAVEN')||speaker.includes('SHRIKE 1')||speaker.includes('Owen Ward')||speaker.includes('隊長'))return 'raven';
  return 'signal';
 }
 return Object.freeze({actorFor});
});
