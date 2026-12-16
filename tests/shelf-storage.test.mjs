import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {shelfRequest} from '../cloudflare/shelf.js';

function database(schema){
  const db=new DatabaseSync(':memory:');
  db.exec("CREATE TABLE users (id TEXT PRIMARY KEY); INSERT INTO users VALUES ('a'),('b');");
  db.exec(readFileSync(new URL('../cloudflare/'+schema+'.sql',import.meta.url),'utf8'));
  return {prepare(sql){
    const query=db.prepare(sql);
    return {bind:(...args)=>({
      run:()=>query.run(...args.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v)), all:()=>({results:query.all(...args)}),
      first:key=>query.get(...args)?.[key]
    })};
  }};
}
test('cloud shelf supports old, new and mixed files, deduplication and account isolation',async()=>{
  const db=database('shelf'),files=database('files');
  const old=Buffer.from('legacy'),fresh=Buffer.from('new chunk');
  const digest=data=>createHash('sha256').update(data).digest('hex');
  const a=digest(old),b=digest(fresh);
  const reply=(data,status=200)=>({data,status});
  const call=(path,body,user='a')=>{
    const bytes=Buffer.isBuffer(body);
    const request=body?new Request('https://test/',{method:bytes?'PUT':'POST',body:bytes?body:JSON.stringify(body),
      headers:bytes?{'Content-Length':String(body.length)}:{}}):new Request('https://test/');
    return shelfRequest(request,db,user,'/api/shelf/'+path,reply,files);
  };
  db.prepare('INSERT INTO shelf_chunks VALUES (?,?,?)').bind('a',a,old).run();
  const parts=[a,b,a];
  assert.deepEqual((await call('missing',{parts})).data.missing,[b]);
  assert.equal((await call('course',{parts,name:'demo'})).status,409);
  assert.equal((await call('chunks/'+a,fresh)).status,400);
  assert.equal((await call('chunks/'+b,fresh)).status,200);
  assert.equal(files.prepare('SELECT count(*) n FROM shelf_chunks').bind().first('n'),1);
  assert.deepEqual((await call('missing',{parts})).data.missing,[]);
  assert.deepEqual((await call('missing',{parts},'b')).data.missing,[a,b]);
  assert.equal((await call('course',{parts,name:'demo'},'b')).status,409);
  for(let n=0;n<2;n++)assert.equal((await call('course',{parts,name:'demo'})).status,200);
  const saved=(await call('course')).data.files;
  assert.equal(saved.length,1);assert.equal(saved[0].size,old.length*2+fresh.length);
  assert.deepEqual(saved[0].parts,parts);
  // Reverting an edit to an earlier snapshot must make that version current.
  db.prepare('UPDATE shelf_files SET saved=1').bind().run();
  await call('course',{parts:[b],name:'demo'});
  assert.deepEqual((await call('course')).data.files[0].parts,[b]);
  await new Promise(resolve=>setTimeout(resolve,5));
  await call('course',{parts,name:'demo'});
  const reverted=(await call('course')).data.files;
  assert.equal(reverted.length,2);
  assert.deepEqual(reverted[0].parts,parts);
  for(const hash of parts){
    assert.equal(digest(Buffer.from(await (await call('chunks/'+hash)).arrayBuffer())),hash);
    assert.equal((await call('chunks/'+hash,undefined,'b')).status,404);
  }
});
