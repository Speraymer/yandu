const chunkSize = 512 * 1024;
const hashPattern = /^[a-f0-9]{64}$/;
async function digest(bytes) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
}
export async function shelfRequest(request, db, owner, path, reply) {
  const chunk = /^\/api\/shelf\/chunks\/([a-f0-9]{64})$/.exec(path);
  if (chunk) {
    const hash = chunk[1];
    if (request.method==='PUT') {
      const length=Number(request.headers.get('content-length'));
      if (!(length>0 && length<=chunkSize)) return reply({error:'文件分块大小无效。'},413);
      const bytes=await request.arrayBuffer();
      if (bytes.byteLength!==length || await digest(bytes)!==hash) return reply({error:'文件分块校验失败。'},400);
      await db.prepare('INSERT OR IGNORE INTO shelf_chunks VALUES (?,?,?)').bind(owner,hash,bytes).run();
      return reply({ok:true});
    }
    if (request.method==='GET') {
      const bytes=await db.prepare('SELECT bytes FROM shelf_chunks WHERE user_id=? AND hash=?').bind(owner,hash).first('bytes');
      return bytes ? new Response(new Uint8Array(bytes),{headers:{'Content-Type':'application/octet-stream','Cache-Control':'private, no-store'}}) : reply({error:'找不到文件分块。'},404);
    }
  }
  const match=/^\/api\/shelf\/(paper|course|source)$/.exec(path);
  if (!match) return reply({error:'接口不存在。'},404);
  const kind=match[1];
  if (request.method==='GET') {
    const {results}=await db.prepare('SELECT name,revision,parts,size,saved FROM shelf_files WHERE user_id=? AND kind=? ORDER BY saved DESC').bind(owner,kind).all();
    return reply({files:results.map(row=>({...row,parts:JSON.parse(row.parts)}))});
  }
  if (request.method==='POST') {
    if (Number(request.headers.get('content-length'))>65536) return reply({error:'文件清单过大。'},413);
    const {name,parts}=await request.json();
    if (typeof name!=='string' || !name.trim() || name.length>512 || !Array.isArray(parts) || !parts.length || parts.length>512 || !parts.every(p=>typeof p==='string' && hashPattern.test(p))) return reply({error:'文件清单无效。'},400);
    const manifest=JSON.stringify(parts);
    const info=await db.prepare('SELECT count(*) AS count,sum(length(bytes)) AS size FROM json_each(?) j JOIN shelf_chunks c ON c.user_id=? AND c.hash=j.value').bind(manifest,owner).first();
    if (info.count!==parts.length) return reply({error:'文件未传完，请重新保存。'},409);
    const revision=await digest(new TextEncoder().encode(manifest));
    await db.prepare('INSERT OR IGNORE INTO shelf_files VALUES (?,?,?,?,?,?,?)').bind(owner,kind,revision,name,manifest,info.size,Date.now()).run();
    return reply({ok:true,revision});
  }
  return reply({error:'请求方法不支持。'},405);
}
