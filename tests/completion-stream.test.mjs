import test from 'node:test';
import assert from 'node:assert/strict';
import {readCompletionStream,visibleAnswer} from '../completion-stream.js';
import {complete,configureKey} from '../model-api.js';
const encode=value=>'data: '+JSON.stringify(value)+'\r\n\r\n';
function response(text){const bytes=new TextEncoder().encode(text);return new Response(new ReadableStream({start(c){for(let i=0;i<bytes.length;i+=3)c.enqueue(bytes.slice(i,i+3));c.close();}}),{headers:{'content-type':'text/event-stream'}});}
test('parse split UTF-8 and CRLF events, keep hidden reasoning private and hide figure JSON',async()=>{
 const progress=[];
 const text=encode({choices:[{delta:{reasoning_content:'hidden reasoning'}}]})+encode({choices:[{delta:{content:'中文正文'}}]})+encode({choices:[{delta:{content:'<fig'}}]})+encode({choices:[{delta:{content:'ure3d>{"title":"图"}</figure3d>'}}]})+encode({choices:[{delta:{},finish_reason:'stop'}]})+'data: [DONE]\r\n\r\n';
 const result=await readCompletionStream(response(text),value=>progress.push(value));
 assert.equal(result.answer,'中文正文<figure3d>{"title":"图"}</figure3d>');
 assert(progress.every(p=>!p.text.includes('hidden')&&!p.text.includes('<fig')&&!p.text.includes('title')));
 assert.equal(progress.at(-1).text,'中文正文');assert.equal(progress.at(-1).phase,'figure');
 assert.equal(visibleAnswer('a<fig').text,'a');
});
test('reject interrupted and truncated streams, never treat them as a completed answer',async()=>{
 await assert.rejects(readCompletionStream(response(encode({choices:[{delta:{content:'partial'}}]}))),/连接中断/);
 await assert.rejects(readCompletionStream(response(encode({choices:[{delta:{content:'partial'},finish_reason:'length'}]}))),/长度上限/);
});
test('Tongji chat retains all evidence and history, streams one request and records only counts',async t=>{
 const calls=[],progress=[],storage=new Map();
 const old=globalThis.localStorage;globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  calls.push({url,body:JSON.parse(options.body)});
  return response(encode({choices:[{delta:{content:'完整答复'},finish_reason:'stop'}],usage:{prompt_tokens:100,prompt_tokens_details:{cached_tokens:80},completion_tokens:5}})+'data: [DONE]\n\n');
 });
 try{
  await configureKey('tongji','test-key');
  const history=[{role:'user',content:'上一问完整文本'},{role:'assistant',content:'上一答完整文本'}];
  assert.deepEqual(await complete({provider:'tongji',model:'unchanged',context:'全文证据没有裁剪',question:'当前问题',history,figures:true,onProgress:p=>progress.push(p)}),{answer:'完整答复'});
  assert.equal(calls.length,1);assert.equal(calls[0].body.stream,true);assert.equal(calls[0].body.model,'unchanged');
  const messages=calls[0].body.messages;
  assert.equal(messages[1].content,'论文材料\n全文证据没有裁剪');assert.deepEqual(messages.slice(2,-1),history);assert.equal(messages.at(-1).content,'读者提问\n当前问题');
  assert.equal(progress.at(-1).text,'完整答复');
  const saved=[...storage.values()].join('');assert(!saved.includes('test-key'));assert(!saved.includes('全文证据'));assert(!saved.includes('上一问'));
  assert(saved.includes('"cachedTokens":80'));
 }finally{globalThis.localStorage=old;}
});
test('a service returning JSON to a streaming request is consumed without a retry',async t=>{
 let calls=0;t.mock.method(globalThis,'fetch',async()=>{calls++;return Response.json({choices:[{message:{content:'JSON答复'}}]});});
 await configureKey('tongji','test');
 assert.deepEqual(await complete({provider:'tongji',model:'test',context:'材料',question:'问题',figures:true,onProgress:()=>{}}),{answer:'JSON答复'});
 assert.equal(calls,1);
});
