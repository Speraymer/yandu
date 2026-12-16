// Keep the page bytes aligned when the note or chat length changes.
const chunkSize=512*1024;
export async function splitCourse(file) {
  const head=new DataView(await file.slice(0,44).arrayBuffer());
  const boundary=44+head.getUint32(8);
  if(boundary>file.size)throw Error('课程数据包长度异常。');
  // Near 256 MiB a separate header can exceed the server's 512-part limit by one.
  const separate=Math.ceil(boundary/chunkSize)+Math.ceil((file.size-boundary)/chunkSize)<=512;
  const chunks=[];
  for(const [start,end] of separate?[[0,boundary],[boundary,file.size]]:[[0,file.size]]){
    for(let i=start;i<end;i+=chunkSize)chunks.push(file.slice(i,Math.min(end,i+chunkSize)));
  }
  if(chunks.length>512)throw Error('课程数据包太大，请分成两门课程保存。');
  return {chunks,mediaStart:separate?Math.ceil(boundary/chunkSize):chunks.length};
}

export function cloudOnly(local,files){
  const names=new Set(local.map(p=>p.name));
  return files.filter(file=>{
    if(names.has(file.name))return false;
    names.add(file.name);
    return true;
  });
}

// Import assigns fresh IDs. Compare study content independently of IDs and current page.
export function sameStudyData(local,remote){
  function study(bytes){
    const length=new DataView(bytes).getUint32(8);
    if(length!==bytes.byteLength-44)throw Error('课程清单长度异常。');
    const data=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,44)));
    const turns=data.turns.map(t=>JSON.stringify([t.time,t.page,t.model,t.question,t.quote??null,t.answer,t.error])).sort();
    const clips=data.clips.map(c=>JSON.stringify([c.page,c.role,c.offset,c.text])).sort();
    const writing=data.writing.replace(/\[\[课件图:source\/[^/]+\//g,'[[课件图:source/');
    return JSON.stringify([turns,clips,writing]);
  }
  return study(local)===study(remote);
}

// A project is bound to one account. Persist a dirty generation before starting slow I/O.
export function courseBackups({owner,read,write,upload,notify,delay=4000,retry=60000}){
  const timers=new Map(),running=new Map();
  const key=id=>'course.backup.'+id;
  function state(id){
    try{return JSON.parse(read(key(id)) || 'null');}catch{return null;}
  }
  function put(id,record){
    if(!write(key(id),JSON.stringify(record)))throw Error('无法记录云端备份状态，请检查本机存储空间。');
    notify(id);
  }
  function schedule(id,ms){
    clearTimeout(timers.get(id));
    timers.set(id,setTimeout(()=>{timers.delete(id);flush(id).catch(()=>{});},ms));
  }
  function bind(id,user,saved){
    if(!user || user!==owner())return;
    const current=state(id);
    if(current && current.owner!==user)throw Error('这门课已关联其他账号，请切回原账号。');
    if(!current)put(id,{owner:user,saved});
  }
  function changed(id,expected=owner()){
    const current=state(id);
    if(!expected || !current || current.owner!==expected)return;
    put(id,{...current,dirty:crypto.randomUUID(),error:''});
    schedule(id,delay);
  }
  async function flush(id){
    clearTimeout(timers.get(id));timers.delete(id);
    if(running.has(id))return running.get(id);
    const task=async()=>{
      while(true){
        const before=state(id);
        if(!before?.dirty || !owner() || before.owner!==owner())return;
        try{
          const saved=await upload(id,before.owner);
          if(before.owner!==owner())return;
          const after=state(id);
          if(after?.owner!==before.owner || !after.dirty)return;
          if(after.dirty===before.dirty){put(id,{owner:before.owner,saved});return;}
        }catch(e){
          const after=state(id);
          if(after?.owner===before.owner && after.dirty && owner()===before.owner){
            put(id,{...after,error:e.message});
            if(![401,403,413,507].includes(e.status))schedule(id,retry);
          }
          throw e;
        }
      }
    };
    const job=Promise.resolve().then(task).finally(()=>{running.delete(id);notify(id);});
    running.set(id,job);notify(id);return job;
  }
  function resume(projects){
    for(const {id} of projects){
      const item=state(id);
      if(item?.dirty && item.owner===owner())schedule(id,0);
    }
  }
  return {bind,changed,flush,state,resume,busy:id=>running.has(id)};
}
