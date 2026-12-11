import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {paperRecords} from '../cloudflare/paper-records.js';

test('paper records merge independently by owner, paper and record completeness',async()=>{
  const sql=new DatabaseSync(':memory:');
  sql.exec('CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES ("a"),("b");'.replaceAll('"',"'"));
  sql.exec(readFileSync(new URL('../cloudflare/paper-records.sql',import.meta.url),'utf8'));
  const db={prepare(query){const stmt=sql.prepare(query);return {bind(...args){return {
    all:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args)
  };}};}};
  const paper='a'.repeat(64),url='https://example.org/api/paper-records/'+paper;
  const reply=(body,status=200)=>Response.json(body,{status});
  const put=(value)=>paperRecords(new Request(url,{method:'PUT',body:JSON.stringify(value)}),db,'a',paper,reply);
  const list=async(owner,after='')=>(await paperRecords(new Request(url+'?after='+encodeURIComponent(after)),db,owner,paper,reply)).json();
  const page={paper,page:1,zh:['完整翻译'],done:true};
  const turn={paper,id:'t',thread:'main',time:1,question:'问题',answer:'答复'};
  await put({kind:'page',data:page});
  await put({kind:'turn',data:turn});
  await put({kind:'page',data:{...page,done:false,zh:[]}});
  await put({kind:'turn',data:{...turn,answer:''}});
  assert.equal((await list('a')).records[0].data.done,true);
  assert.equal((await list('a')).records[1].data.answer,'答复');
  const structured={...page,layoutHints:[{structureVersion:1,blocks:[{start:0,end:4,kind:'heading',level:1,paragraph:true}]}]};
  await put({kind:'page',data:structured});
  await put({kind:'page',data:page});
  assert.deepEqual((await list('a')).records[0].data.layoutHints,structured.layoutHints);
  const verified={...structured,layoutHints:[{...structured.layoutHints[0],structureVersion:2}]};
  await put({kind:'page',data:verified});
  await put({kind:'page',data:structured});
  assert.deepEqual((await list('a')).records[0].data.layoutHints,verified.layoutHints);
  assert.deepEqual((await list('b')).records,[]);
  assert.equal((await put({kind:'turn',data:{...turn,paper:'b'.repeat(64)}})).status,400);
  for(let n=2;n<=9;n++)await put({kind:'page',data:{...page,page:n}});
  const first=await list('a'),last=await list('a',first.next);
  assert.equal(first.records.length,8);assert.equal(last.records.length,2);assert.equal(last.next,null);
  sql.close();
});
