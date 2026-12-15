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
 assert.equal(progress.at(-1).text,'中文正文');assert.equal(progress.at(-1).phase,'answer');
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
  assert.deepEqual(await complete({provider:'tongji',model:'unchanged',context:'全文证据没有裁剪',question:'当前问题',history,chat:true,onProgress:p=>progress.push(p)}),{answer:'完整答复'});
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
 assert.deepEqual(await complete({provider:'tongji',model:'test',context:'材料',question:'问题',chat:true,onProgress:()=>{}}),{answer:'JSON答复'});
 assert.equal(calls,1);
});

test('paper and course chats never request or save generated scenes, including valid legacy data',async t=>{
 const frame=[0,0,0,1,1,1,1,0,0];
 const scene={title:'注意力分数怎么算',guide:'看球的位置',scope:'示意',control:'计算',low:'开始',high:'结束',
   items:[{label:'注意力',shape:'sphere',role:'output',start:frame,end:frame}]};
 const tag='<figure3d>'+JSON.stringify(scene)+'</figure3d>';
 const image='data:image/png;base64,AA==';
 const input={provider:'openai',model:'test',context:'Q 和 K',question:'注意力分数怎么算？',chat:true};
 const requests=[],progress=[];
 t.mock.method(globalThis,'fetch',async(_,options)=>{
   requests.push(JSON.parse(options.body));
   if(requests.length===1)return response(['先求点积。','<fig',tag.slice(4),'再缩放。'].map(content=>encode({choices:[{delta:{content}}]})).join('')+'data: [DONE]\n\n');
   return Response.json({choices:[{message:{content:requests.length===2?'文字解释'+tag:tag}}]});
 });
 await configureKey('openai','test-only');
 assert.deepEqual(await complete({...input,onProgress:p=>progress.push(p)}),{answer:'先求点积。再缩放。'});
 assert(progress.every(p=>p.phase==='answer'&&!/[<{]/.test(p.text)));
 assert.equal(progress.at(-1).text,'先求点积。再缩放。');
 assert.deepEqual(await complete({...input,course:true,image}),{answer:'文字解释'});
 assert.equal(requests[1].messages[1].content[1].image_url.url,image);
 await assert.rejects(complete(input),/未返回正文/);
 for(const {messages} of requests)assert.doesNotMatch(messages[0].content,/figure3d|Three\.js|pings-eq9/i);
 assert.equal(visibleAnswer('保留正文<figure3d>{"title":"截断').text,'保留正文');
});
