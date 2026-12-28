const el = name => document.getElementById(name);
const meter=el("meter");
const detail=el("detail");
const retry=el("retry");
retry.onclick=()=>location.reload();
window.onhashchange=()=>location.reload();
function notice(text,info,canRetry=false){
  el("message").textContent=text;
  detail.textContent=info;
  meter.hidden=true;
  retry.hidden=!canRetry;
}
async function load() {
  const fragment=location.hash.slice(1);
  if(!/^[A-Za-z0-9_-]{43}$/.test(fragment)){
    notice("模拟医院 · 独立试玩","请使用完整的试玩链接打开，包含 # 后的部分。");
    return;
  }
  if(!window.crypto?.subtle || !window.WebAssembly || !window.DecompressionStream){
    notice("浏览器暂不支持此游戏","请使用新版 Chrome、Edge 或 Safari 打开完整链接。");
    return;
  }
  const token=Uint8Array.from(atob(fragment.replaceAll("-","+").replaceAll("_","/")+"="),x=>x.charCodeAt(0));
  const secret=await crypto.subtle.importKey("raw",token,"AES-GCM",false,["decrypt"]);
  token.fill(0);
  const response=await fetch("./session.bin?v=faed8122126d95ab",{credentials:"omit",redirect:"error"});
  if(!response.ok)throw Error("load");
  const length=Number(response.headers.get("content-length"))||11000000;
  const parts=[];
  let received=0,reader=response.body.getReader();
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    received+=value.byteLength;
    if(received>16000000)throw Error("size");
    parts.push(value);
    meter.value=Math.min(93,received/length*93);
    detail.textContent="正在加载院区图集 · "+(received/1048576).toFixed(1)+" MB";
  }
  const payload=new Uint8Array(await new Blob(parts).arrayBuffer());
  let data;
  try {
    data=await crypto.subtle.decrypt({name:"AES-GCM",iv:payload.slice(0,12)},secret,payload.subarray(12));
  }catch{
    notice("试玩链接无效或资源未完整加载","请用原始完整链接重新打开。",true);
    return;
  }
  meter.value=98;
  detail.textContent="正在准备院区…";
  const files={},header=new DataView(data);
  let pos=16;
  for(const [i,name] of ["client","lua55.wasm","game.gz","campus.gz"].entries()){
    const count=header.getUint32(i*4,true);
    files[name]=new Uint8Array(data,pos,count);
    pos+=count;
  }
  if(pos!==data.byteLength)throw Error("size");
  const url=URL.createObjectURL(new Blob([files.client],{type:"text/javascript"}));
  try {
    const module=await import(url);
    delete files.client;
    await module.start(files);
  }finally{URL.revokeObjectURL(url);}
}
load().catch(()=>notice("医院暂时无法打开","请检查网络，或换用新版浏览器重试。",true));
