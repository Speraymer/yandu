import assert from 'node:assert/strict';
import test from 'node:test';
import {createCloudTransport} from '../cloud-transport.js';

const roots=['https://primary.test','https://backup.test'];
const json=(value,status=200)=>Response.json(value,{status});
const stalled=signal=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));

test('a stalled primary read switches to backup, cancels the loser and remembers the working route',async()=>{
  const calls=[],signals=[];
  const send=createCloudTransport(roots,{hedgeDelay:10,timeout:100,fetch:async(url,options)=>{
    calls.push(url);signals.push(options.signal);
    assert.equal(options.headers.Authorization,'Bearer fixture');
    if(url.startsWith(roots[0]))return stalled(options.signal);
    return json({data:{page:9},updatedAt:42});
  }});
  const options={headers:{Authorization:'Bearer fixture'}};
  assert.equal((await send('/api/progress/paper/doc',options)).value.data.page,9);
  assert.equal(signals[0].aborted,true);
  await send('/api/session',options);
  assert.deepEqual(calls,[roots[0]+'/api/progress/paper/doc',roots[1]+'/api/progress/paper/doc',roots[1]+'/api/session']);
});

test('an initially successful route can fail later without breaking subsequent reads',async()=>{
  let broken=false;
  const send=createCloudTransport(roots,{fetch:async url=>{
    if(broken && url.startsWith(roots[0]))throw TypeError('offline');
    return json({route:url.split('/')[2]});
  }});
  assert.equal((await send('/api/session')).value.route,'primary.test');
  broken=true;
  assert.equal((await send('/api/session')).value.route,'backup.test');
});

test('HTML gateways, malformed JSON and server errors fall back to the other read endpoint',async()=>{
  for(const bad of [()=>new Response('<html>blocked</html>',{status:403}),()=>new Response('{',{headers:{'Content-Type':'application/json'}}),()=>json({error:'temporarily unavailable'},503)]){
    const send=createCloudTransport(roots,{fetch:async url=>url.startsWith(roots[0])?bad():json({ok:true})});
    assert.equal((await send('/api/health')).value.ok,true);
  }
});

test('JSON authentication, permission, missing-progress and revision errors keep their original HTTP status',async()=>{
  for(const status of [401,403,404,409,429]){
    let calls=0;
    const send=createCloudTransport(roots,{fetch:async()=>{calls++;return json({error:'specific failure'},status);}});
    const result=await send('/api/session');
    assert.equal(result.response.status,status);
    assert.equal(result.value.error,'specific failure');
    assert.equal(calls,1);
  }
});

test('binary cloud files remain byte-for-byte intact',async()=>{
  const bytes=new Uint8Array([0,255,23,0]);
  const send=createCloudTransport(roots,{fetch:async()=>new Response(bytes,{headers:{'Content-Type':'application/octet-stream'}})});
  assert.deepEqual(new Uint8Array((await send('/api/shelf/chunks/hash')).value),bytes);
});

test('both routes timing out reject within a bound and later calls can recover',async()=>{
  let broken=true;
  const send=createCloudTransport(roots,{hedgeDelay:5,timeout:20,fetch:async(url,{signal})=>broken?stalled(signal):json({ok:true})});
  await assert.rejects(send('/api/session'),/本机进度已保留/);
  broken=false;
  assert.equal((await send('/api/session')).value.ok,true);
});

test('an uncertain write is sent once, preserving its body and revision, and a later read recovers',async()=>{
  const calls=[];
  let primaryBroken=false;
  const send=createCloudTransport(roots,{fetch:async(url,options)=>{
    calls.push({url,...options});
    if(options.method==='PUT'){
      primaryBroken=true;
      throw TypeError('response lost after commit');
    }
    if(primaryBroken && url.startsWith(roots[0]))throw TypeError('offline');
    return json({ok:true,data:{page:9},updatedAt:43});
  }});
  const body=JSON.stringify({data:{page:9},base:42});
  await assert.rejects(send('/api/progress/paper/doc',{method:'PUT',body}),/连接云端/);
  const writes=calls.filter(call=>call.method==='PUT');
  assert.equal(writes.length,1);
  assert.equal(writes[0].body,body);
  assert.equal((await send('/api/progress/paper/doc')).value.updatedAt,43);
});

test('write validation and conflict responses are returned without replaying writes',async()=>{
  let writes=0;
  const send=createCloudTransport(roots,{fetch:async(url,options)=>{
    if(!options.method)return json({ok:true});
    writes++;return json({error:'newer revision exists'},409);
  }});
  assert.equal((await send('/api/progress/paper/doc',{method:'PUT',body:'{}'})).response.status,409);
  assert.equal(writes,1);
});
