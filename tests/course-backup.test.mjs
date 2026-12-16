import assert from 'node:assert/strict';
import test from 'node:test';
import {courseBackups,cloudOnly,splitCourse,sameStudyData} from '../course-backup.js';
import {setTimeout as wait} from 'node:timers/promises';

test('cloud-only projects expose the newest snapshot once without replacing a local course',()=>{
 const files=[{name:'a',saved:3},{name:'b',saved:2},{name:'a',saved:1}];
 assert.deepEqual(cloudOnly([{name:'b'}],files),[files[0]]);
 assert.deepEqual(cloudOnly([],files),files.slice(0,2));
});

test('changing JSON size keeps page chunk boundaries stable',async()=>{
 const pages=new Uint8Array(730000);pages[600000]=123;
 const split=async n=>{
   const head=new Uint8Array(44);new DataView(head.buffer).setUint32(8,n);
   const {chunks,mediaStart}=await splitCourse(new Blob([head,new Uint8Array(n),pages]));
   assert(chunks.every(b=>b.size<=524288));
   return Promise.all(chunks.slice(mediaStart).map(b=>b.arrayBuffer()));
 };
 assert.deepEqual(await split(123),await split(625000));
});

test('a 256 MiB file still fits the manifest when the header is unaligned',async()=>{
 const file={size:256*1024*1024,slice:(start,end)=>({size:end-start,arrayBuffer:async()=>new ArrayBuffer(44)})};
 const {chunks,mediaStart}=await splitCourse(file);
 assert.equal(chunks.length,512);
 assert.equal(mediaStart,chunks.length);
 assert.equal(chunks.reduce((total,c)=>total+c.size,0),file.size);
 await assert.rejects(splitCourse({...file,size:file.size+1}));
});

function fixture(upload){
 const storage=new Map();
 let user='alice';
 const open=()=>courseBackups({owner:()=>user,read:k=>storage.get(k),write:(k,v)=>storage.set(k,v),
   notify:()=>{},upload,delay:20,retry:50});
 return {open,login:u=>user=u};
}
test('a change made while the first upload runs is saved separately',async()=>{
 let n=0;
 const queue=fixture(async()=>{if(++n===1)queue.changed('course');return n;}).open();
 queue.bind('course','alice',100);queue.changed('course');
 await queue.flush('course');
 assert.equal(n,2);
 assert.deepEqual(queue.state('course'),{owner:'alice',saved:2});
});
test('a failed upload persists and can resume after reload, only with the original account',async()=>{
 let n=0;
 const f=fixture(async()=>{if(++n===1)throw Object.assign(Error('offline'),{status:507});return 77;});
 const queue=f.open();queue.bind('id','alice',1);
 queue.changed('id');await assert.rejects(queue.flush('id'),/offline/);
 assert.ok(queue.state('id').dirty);
 const fresh=f.open();f.login('bob');
 assert.throws(()=>fresh.bind('id','bob'),/其他账号/);
 fresh.changed('id');await fresh.flush('id');assert.equal(n,1);
 f.login('alice');fresh.resume([{id:'id'}]);await wait(30);
 assert.equal(n,2);assert.equal(fresh.state('id').saved,77);
});
test('unbound local projects and signed-out edits never start an upload',async()=>{
 const f=fixture(()=>assert.fail('unexpected upload')),queue=f.open();
 queue.changed('local');await queue.flush('local');
 queue.bind('linked','alice',1);f.login(null);
 queue.changed('linked');await queue.flush('linked');
 assert.equal(queue.state('linked').saved,1);
});

test('matching slides cannot associate unrelated conversations or notes',()=>{
 const header=(id,answer,writing='notes')=>{
   const json=new TextEncoder().encode(JSON.stringify({turns:[{id,question:'q',answer,time:1}],clips:[],writing}));
   const result=new Uint8Array(44+json.length);
   new DataView(result.buffer).setUint32(8,json.length);result.set(json,44);
   return result.buffer;
 };
 assert(sameStudyData(header('local','a'),header('restored','a')));
 assert(!sameStudyData(header('local','a'),header('restored','private')));
 assert(!sameStudyData(header('local','a'),header('restored','a','private')));
});
