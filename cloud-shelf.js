import {api, accountReady, canSyncProgress} from './account.js?v=6';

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
export async function uploadShelf(kind,name,file,report) {
  await accountReady;
  if (!canSyncProgress()) throw Error('请先登录云端账号。');
  if (!file.size || file.size>256*1024*1024) throw Error('单个云端文件支持 1 字节至 256 MB。');
  const blobs=[];
  for (let i=0;i<file.size;i+=chunkSize) blobs.push(file.slice(i,i+chunkSize));
  const parts=await transfer(blobs,async blob=>{
    const id=await hash(await blob.arrayBuffer());
    await api('/api/shelf/chunks/'+id,{method:'PUT',body:blob});
    return id;
  },report);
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
  for (const file of files) {
    const b=document.createElement('button');
    b.type='button'; b.className='shelf-book';
    b.textContent=file.name+'　'+new Date(file.saved).toLocaleString();
    b.onclick=async()=>{
      b.disabled=true;
      try {
        await open(await downloadShelf(file,p=>report('正在读取 '+p)));
        report('已读取「'+file.name+'」。');
      } catch(err) {report(err.message);}
      finally {b.disabled=false;}
    };
    container.append(b);
  }
}
