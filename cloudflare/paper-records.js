import {normalizeRecord} from '../paper-record.js';

export async function paperRecords(request,db,owner,paper,reply){
  if(request.method==='GET'){
    const params=new URL(request.url).searchParams;
    if(params.get('check')==='1'){
      const row=await db.prepare("SELECT count(*) AS n,coalesce(sum(priority),0) AS total FROM paper_records WHERE user_id=? AND paper=? AND key LIKE 't:%'").bind(owner,paper).first();
      return reply({signature:row.n+'-'+row.total});
    }
    const after=params.get('after') || '';
    const {results}=await db.prepare('SELECT key,payload FROM paper_records WHERE user_id=? AND paper=? AND key>? ORDER BY key LIMIT 8')
      .bind(owner,paper,after).all();
    return reply({records:results.map(r=>JSON.parse(r.payload)),next:results.length===8?results.at(-1).key:null});
  }
  if(request.method!=='PUT')return reply({error:'请求方法不支持。'},405);
  if(Number(request.headers.get('content-length'))>512*1024)return reply({error:'单条论文记录过大。'},413);
  const bytes=await request.arrayBuffer();
  if(bytes.byteLength>512*1024)return reply({error:'单条论文记录过大。'},413);
  let record;
  try{record=normalizeRecord(paper,JSON.parse(new TextDecoder().decode(bytes)));}
  catch{return reply({error:'论文记录格式不正确。'},400);}
  await db.prepare('INSERT INTO paper_records(user_id,paper,key,priority,payload) VALUES (?,?,?,?,?) ON CONFLICT(user_id,paper,key) DO UPDATE SET priority=excluded.priority,payload=excluded.payload WHERE excluded.priority>paper_records.priority')
    .bind(owner,paper,record.key,record.priority,JSON.stringify(record.value)).run();
  return reply({ok:true});
}
