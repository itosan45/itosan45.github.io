// 応答しない読み込みで起動・出撃が止まらないための共通部品（2026-12-22、B86の掃き出し）。
// データが stallMs のあいだ1バイトも届かなければ要求を打ち切り、失敗として返す（遅くても送り続けていれば待つ）。
// 検査は window.ASSET_STALL_MS で短くできる。槍は従来どおり LANCE_STALL_MS を渡す。
const stallDefault=()=>globalThis.ASSET_STALL_MS||20000;
export async function stallFetch(url,stallMs=stallDefault()){
 const ctl=new AbortController();let timer=setTimeout(()=>ctl.abort(),stallMs);
 const kick=()=>{clearTimeout(timer);timer=setTimeout(()=>ctl.abort(),stallMs)};
 try{const res=await fetch(url,{signal:ctl.signal});if(!res.ok)throw new Error(url+' HTTP '+res.status);if(!res.body){kick();return await res.arrayBuffer()}
  const reader=res.body.getReader(),parts=[];let size=0;for(;;){kick();const {done,value}=await reader.read();if(done)break;parts.push(value);size+=value.length}
  const out=new Uint8Array(size);let at=0;for(const c of parts){out.set(c,at);at+=c.length}return out.buffer}finally{clearTimeout(timer)}}
// GLTFLoader.loadAsync の代わり。素材の基準パスは loadAsync と同じく URL のフォルダー。
export async function stallLoad(loader,url,stallMs){
 const path=url.split('?')[0];const base=path.slice(0,path.lastIndexOf('/')+1);
 return loader.parseAsync(await stallFetch(url,stallMs),base)}
