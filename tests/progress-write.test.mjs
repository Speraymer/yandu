import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {commitProgress} from '../cloudflare/progress-write.js';

test('two devices, an offline queue and a legacy tab cannot roll back accepted progress',async()=>{
  const sql=new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../cloudflare/schema.sql',import.meta.url),'utf8'));
  sql.prepare('INSERT INTO users VALUES (?,?,?,?,?)').run('u','user','fixture',1,0);
  const db={prepare:q=>({bind:(...args)=>({first:()=>sql.prepare(q).get(...args)})})};
  for(const kind of ['paper','course']){
    const save=(page,base,now=100)=>commitProgress(db,'u',kind,'doc',{page},base,now);
    const first=await save(2,0);
    const newer=await save(9,first.updated_at);
    assert.ok(newer.updated_at>first.updated_at);
    assert.equal(await save(2,first.updated_at,9999),undefined);
    assert.equal(await save(2,undefined,9999),undefined);
    assert.equal(await save(1,0),undefined);
    const latest=sql.prepare('SELECT data FROM progress WHERE kind=?').get(kind);
    assert.equal(JSON.parse(latest.data).page,9);
    assert.ok((await save(3,newer.updated_at,50)).updated_at>newer.updated_at);
  }
  sql.close();
});
