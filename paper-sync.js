import {api,accountReady,paperSyncOwner} from './account.js?v=7';
import {normalizeRecord} from './paper-record.js?v=2';
import {mergePaperRecords} from './library.js?v=8';

let connection,job,timer;
function database(){
  if(!connection)connection=new Promise((resolve,reject)=>{
    const r=indexedDB.open('yandu-record-queue:'+new URL('.',import.meta.url).pathname,1);
    r.onupgradeneeded=()=>r.result.createObjectStore('pending',{keyPath:['owner','paper','key']}).createIndex('owner','owner');
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  }).catch(e=>{connection=null;throw e;});
  return connection;
}
async function transact(mode,fn){
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('pending',mode),req=fn(tx.objectStore('pending'));
    tx.oncomplete=()=>resolve(req?.result);
    tx.onabort=tx.onerror=()=>reject(tx.error||Error('无法保存待同步记录。'));
  });
}
function edit(entry,apply){
  return transact('readwrite',store=>{
    const key=[entry.owner,entry.paper,entry.key],read=store.get(key);
    read.onsuccess=()=>apply(store,key,read.result);
  });
}
export async function queueRecord(owner,kind,data){
  if(!owner)return;
  const record=normalizeRecord(data.paper,{kind,data});
  const entry={owner,paper:data.paper,...record,revision:crypto.randomUUID()};
  await edit(entry,(store,key,old)=>{if(!old||old.priority<entry.priority)store.put(entry);});
  clearTimeout(timer);timer=setTimeout(flush,350);
}
async function drain(){
  const owner=paperSyncOwner();
  if(!owner)return;
  const keys=await transact('readonly',s=>s.index('owner').getAllKeys(owner));
  for(const key of keys){
    const row=await transact('readonly',s=>s.get(key));
    if(owner!==paperSyncOwner())return;
    if(!row)continue;
    try{
      await api('/api/paper-records/'+row.paper,{method:'PUT',body:JSON.stringify(row.value)});
      await edit(row,(s,k,latest)=>{if(latest?.revision===row.revision)s.delete(k);});
    }catch(e){
      if(!e.status || e.status===401 || e.status>=500)throw e;
      window.dispatchEvent(new CustomEvent('yandu-record-sync-error',{detail:e.message}));
    }
  }
}
function flush(){
  if(!job)job=drain().catch(e=>{
    window.dispatchEvent(new CustomEvent('yandu-record-sync-error',{detail:e.message}));
  }).finally(()=>{job=null;});
  return job;
}
accountReady.then(flush);
window.addEventListener('online',flush);
setInterval(flush,30000);

export async function pullRecords(paper,pages){
  await accountReady;
  const owner=paperSyncOwner();
  if(!owner)return;
  let cursor='';
  do{
    if(paperSyncOwner()!==owner)return;
    const {records,next}=await api('/api/paper-records/'+paper+'?after='+encodeURIComponent(cursor));
    if(paperSyncOwner()!==owner)return;
    const translations=[],turns=[];
    for(const item of records){
      const {value}=normalizeRecord(paper,item,pages);
      (value.kind==='page'?translations:turns).push(value.data);
    }
    if(records.length)await mergePaperRecords(paper,translations,turns);
    if(next && next<=cursor)throw Error('云端记录分页异常。');
    cursor=next;
  }while(cursor);
}
