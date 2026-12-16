import {splitCourse} from './course-backup.js?v=1';
import {api, accountReady, canSyncProgress, paperSyncOwner} from './account.js?v=7';

const chunkSize=512*1024;
async function hash(bytes) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
async function transfer(items, run, report) {
  const owner=localStorage.getItem('yandu.account.token');
  const result=[];
  for (let i=0;i<items.length;i+=3) {
    if (!owner || owner!==localStorage.getItem('yandu.account.token')) throw Error('账号已切换，请重新打开云端书架。');
    result.push(...await Promise.all(items.slice(i,i+3).map(run)));
    report?.(Math.round(100*result.length/items.length)+'%');
  }
  if (owner!==localStorage.getItem('yandu.account.token')) throw Error('账号已切换。');
  return result;
}
export async function courseParts(file){
  const {chunks,mediaStart}=await splitCourse(file);
  const parts=await transfer(chunks,async blob=>hash(await blob.arrayBuffer()));
  return {parts,chunks,mediaStart};
}
export async function uploadShelf(kind,name,file,report,expected=paperSyncOwner()) {
  await accountReady;
  if (!canSyncProgress()) throw Error('请先登录云端账号。');
  if (!file.size || file.size>256*1024*1024) throw Error('单个云端文件支持 1 字节至 256 MB。');
  const check=()=>{if(!expected || expected!==paperSyncOwner())throw Error('账号已切换，请重新打开云端书架。');};
  check();
  let chunks=[],parts;
  if(kind==='course')({chunks,parts}=await courseParts(file));
  else{
    for(let i=0;i<file.size;i+=chunkSize)chunks.push(file.slice(i,i+chunkSize));
    parts=await transfer(chunks,async blob=>hash(await blob.arrayBuffer()));
  }
  check();
  const {missing}=await api('/api/shelf/missing',{method:'POST',body:JSON.stringify({parts})});
  const indexes=new Map(parts.map((id,i)=>[id,i]));
  await transfer(missing,async id=>{
    check();
    if(!indexes.has(id))throw Error('云端返回了未知分块。');
    await api('/api/shelf/chunks/'+id,{method:'PUT',body:chunks[indexes.get(id)]});
  },report);
  check();
  return api('/api/shelf/'+kind,{method:'POST',body:JSON.stringify({name,parts})});
}
export async function downloadShelf(file,report) {
  const blobs=await transfer(file.parts,async id=>{
    const bytes=await api('/api/shelf/chunks/'+id);
    if (await hash(bytes)!==id) throw Error('云端文件校验失败，请重新打开。');
    return bytes;
  },report);
  return new File(blobs,file.name);
}
export async function shelfList(container,kind,open,report) {
  container.replaceChildren();
  await accountReady;
  if (!canSyncProgress()) return;
  const {files}=await api('/api/shelf/'+kind);
  const heading=document.createElement('p');
  heading.textContent=({paper:'云端论文',course:'云端课程',source:'课件原文件'})[kind]+'（'+files.length+'）';
  container.replaceChildren(heading);
  const shown=new Set(),history=document.createElement('details');
  history.append(document.createElement('summary'));
  for (const file of files) {
    const b=document.createElement('button');
    b.type='button'; b.className='shelf-book';
    b.textContent=file.name+'　'+new Date(file.saved).toLocaleString();
    b.onclick=async()=>{
      b.disabled=true;
      try {
        await open(await downloadShelf(file,p=>report('正在读取 '+p)),file);
        report('已读取「'+file.name+'」。');
      } catch(err) {report(err.message);}
      finally {b.disabled=false;}
    };
    if(kind==='course' && shown.has(file.name))history.append(b);
    else container.append(b);
    shown.add(file.name);
  }
  if(history.childElementCount>1){
    heading.textContent='云端课程（'+shown.size+'）';
    history.firstChild.textContent='历史备份（'+(history.childElementCount-1)+'）';
    container.append(history);
  }
}
