import assert from 'node:assert/strict';
import test from 'node:test';
import {translationPairs} from '../alignment.js';
import {translateBatch} from '../translation.js';
const segments=[1,2,3].map(id=>({id,text:'source '+id}));
const reply=pairs=>({answer:JSON.stringify(pairs)});
const pair=id=>({id,zh:'译文'+id,kind:'body',paragraph:false});

test('numeric string IDs and reordered pairs match explicit source IDs',()=>{
  const map=translationPairs('```json\n'+JSON.stringify([pair('3'),pair('1')])+'\n```',segments);
  assert.equal(map.get(1).zh,'译文1');assert.equal(map.get(3).zh,'译文3');assert.equal(map.has(2),false);
  assert.equal(translationPairs(JSON.stringify([pair(1),pair('1'),pair(3)]),segments).has(1),false);
});

test('save the valid prefix immediately; repair only the missing ID and keep later valid pairs',async()=>{
  const requests=[],commits=[];
  await translateBatch(segments,{request:async batch=>{
    requests.push(batch.map(s=>s.id));
    return requests.length===1?reply([pair('3'),pair('1'),{id:2,zh:' '} ]):reply([pair(2)]);
  },onProgress:async(zh,hints)=>{commits.push(zh);assert.equal(zh.length,hints.length);}});
  assert.deepEqual(requests,[[1,2,3],[2]]);
  assert.deepEqual(commits,[['译文1'],['译文2','译文3']]);
});

test('malformed responses shrink the request and recover without discarding valid translations',async()=>{
  const requests=[],zh=[];
  await translateBatch(segments,{request:async batch=>{
    requests.push(batch.map(s=>s.id));return requests.length===1?{answer:'[{"id":1,"zh":"truncated'}:reply(batch.map(s=>pair(s.id)));
  },onProgress:async pieces=>zh.push(...pieces)});
  assert.deepEqual(requests,[[1,2,3],[1],[2,3]]);
  assert.deepEqual(zh,['译文1','译文2','译文3']);
});

test('persistent missing data stops after four calls and never guesses an alignment',async()=>{
  let calls=0;const zh=[];
  await assert.rejects(translateBatch(segments,{request:async()=>{
    calls++;return calls===1?reply([pair(1),pair(3)]):reply([{id:999,zh:'wrong source'}]);
  },onProgress:async pieces=>zh.push(...pieces)}),{name:'TranslationFormatError'});
  assert.equal(calls,4);assert.deepEqual(zh,['译文1']);
});

test('pause keeps the in-flight valid prefix without starting a repair',async()=>{
  let stop=false,calls=0;const zh=[];
  await translateBatch(segments,{shouldStop:()=>stop,request:async()=>{calls++;stop=true;return reply([pair(1)]);},onProgress:async pieces=>zh.push(...pieces)});
  assert.equal(calls,1);assert.deepEqual(zh,['译文1']);
});

test('transport and storage errors propagate without sending more paid requests',async()=>{
  let calls=0;
  await assert.rejects(translateBatch(segments,{request:async()=>{calls++;throw Error('network');},onProgress:async()=>{}}),/network/);
  assert.equal(calls,1);
  calls=0;
  await assert.rejects(translateBatch(segments,{request:async()=>{calls++;return reply(segments.map(s=>pair(s.id)));},onProgress:async()=>{throw Error('disk');}}),/disk/);
  assert.equal(calls,1);
});
