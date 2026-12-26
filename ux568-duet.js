/* 568初見監査 13番（やっさん許可 2026-12-26「おすすめの分」）：装備の候補の列が描き直されて先頭に戻った時、
   選ばれている札が列からはみ出していれば、その札が見える所まで列を送る。効くのは高さ340px以下の横画面だけ。 */
(()=>{const mq=window.matchMedia('(max-height:340px) and (orientation:landscape)');
 const fix=()=>{if(!mq.matches)return;const t=document.querySelector('.iv-fit-tray.open');if(!t||t.__ux568)return;t.__ux568=1;
  const on=t.querySelector('.iv-fit-card.on');if(!on)return;const tr=t.getBoundingClientRect(),r=on.getBoundingClientRect();
  if(r.right>tr.right-2||r.left<tr.left+2)t.scrollLeft+=r.right-tr.right+8};
 const start=()=>{new MutationObserver(fix).observe(document.body,{childList:true,subtree:true});fix()};
 if(document.body)start();else document.addEventListener('DOMContentLoaded',start)})();
