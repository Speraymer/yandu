import {localGet,localSet} from './reader-storage.js';
const key='reader.request-stats.1';
export function requestStats(){try{const v=JSON.parse(localGet(key));return Array.isArray(v)?v.slice(-20):[];}catch{return [];}}
export function recordRequest(value){
  localSet(key,JSON.stringify([...requestStats(),value].slice(-20)));
  globalThis.window?.dispatchEvent?.(new Event('yandu-request-stats'));
}
export function bindRequestStats(target){
  if(!target)return;
  const draw=()=>{
    target.replaceChildren();const rows=requestStats().toReversed();
    const note=document.createElement('p');note.textContent='本机最近 20 次请求。耗时包含网络与模型服务，无法单独归因于思考。只记录用量和耗时，不记录密钥、问题或材料。';target.append(note);
    if(!rows.length){note.textContent+=' 尚无记录，发送下一条问题后可查看。';return;}
    for(const row of rows){
      const p=document.createElement('p'),sec=v=>Number.isFinite(v)?(v/1000).toFixed(1)+' 秒':'未提供';
      p.textContent=new Date(row.time).toLocaleTimeString()+' '+row.provider+' / '+row.model+'：材料 '+row.contextChars+' 字符，历史 '+row.historyChars+' 字符；首字 '+sec(row.firstTextMs)+'，总耗时 '+sec(row.elapsedMs)+(row.ok?'':'（失败）')+(row.inputTokens!=null?'；输入 '+row.inputTokens+' token':'')+(row.cachedTokens!=null?'，缓存 '+row.cachedTokens+' token':'');target.append(p);
    }
  };draw();window.addEventListener('yandu-request-stats',draw);
}
