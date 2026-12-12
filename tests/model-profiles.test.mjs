import assert from 'node:assert/strict';
import test from 'node:test';
import {modelProfiles,saveModelProfiles,normalizeProfile,modelLabel} from '../model-profiles.js';
import {configureKey,complete,apiModels,defaultModel,selectedProvider,supportsCourseImage} from '../model-api.js';

globalThis.localStorage=undefined;
globalThis.sessionStorage=undefined;

function storage(){const values=new Map();return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key),values};}
const profile=(name,baseUrl,model)=>({id:'model-'+crypto.randomUUID(),name,provider:'openai',baseUrl,model});

test('two named models from the same provider keep independent endpoints, model IDs and credentials',async t=>{
  t.mock.property(globalThis,'localStorage',storage());
  t.mock.property(globalThis,'sessionStorage',storage());
  const first=profile('日常快问','https://first.example/v1','shared-model');
  const second=profile('私人深入模型','https://second.example/api/v1','shared-model');
  saveModelProfiles([first,second]);
  await configureKey(first.id,'fixture-first-key');await configureKey(second.id,'fixture-second-key');
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{calls.push({url,options});return Response.json({choices:[{message:{content:'checked answer'}}]});});
  for(const current of [first,second,first]){
    assert.equal(selectedProvider(current.id),current.id);
    assert.equal(defaultModel(current.id),current.model);
    assert.equal(supportsCourseImage(current.id,current.model),true);
    await complete({provider:current.id,model:current.model,question:'question',context:'full paper',history:[]});
    const call=calls.at(-1);
    assert.equal(call.url,current.baseUrl+'/chat/completions');
    assert.equal(call.options.headers.Authorization,'Bearer fixture-'+(current.id===first.id?'first':'second')+'-key');
    assert.equal(JSON.parse(call.options.body).model,current.model);
    assert.equal(call.options.redirect,'error');
  }
  assert.equal(modelProfiles().length,2);
  assert.equal(modelLabel(modelProfiles()[0]),'日常快问 — OpenAI 兼容 API — shared-model');
  assert.ok(![...localStorage.values.values()].join('').includes('fixture-first-key'));
});

test('model discovery uses the edited API address and its credential without touching another source',async t=>{
  t.mock.property(globalThis,'localStorage',storage());
  t.mock.property(globalThis,'sessionStorage',storage());
  const current=profile('测试来源','https://catalog.example/v1','model-a');saveModelProfiles([current]);
  await configureKey(current.id,'catalog-fixture');
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{calls.push({url,options});return Response.json({data:[{id:'model-a'},{id:'model-b'}]});});
  assert.deepEqual(await apiModels('openai','',{scope:current.id,baseUrl:current.baseUrl}),['model-a','model-b']);
  assert.equal(calls[0].url,'https://catalog.example/v1/models');
  assert.equal(calls[0].options.headers.Authorization,'Bearer catalog-fixture');
  await assert.rejects(apiModels('openai','',{scope:null,baseUrl:'https://other.example/v1'}),/密钥/);
  assert.equal(calls.length,1);
});

test('profiles validate addresses, escape through text rendering, strip unrelated fields, and preserve stored metadata on failure',t=>{
  t.mock.property(globalThis,'localStorage',storage());
  const current=profile('<img src=x onerror=alert(1)>','https://valid.example/v1/chat/completions/','model-a');
  const normalized=normalizeProfile({...current,key:'must-not-save'});
  assert.equal(normalized.baseUrl,'https://valid.example/v1');
  assert.equal(Object.hasOwn(normalized,'key'),false);
  saveModelProfiles([normalized]);
  for(const url of ['http://unsafe.example/v1','https://user:secret@host.example/v1','https://host.example/v1?key=secret','javascript:alert(1)'])assert.throws(()=>normalizeProfile({...current,baseUrl:url}));
  assert.throws(()=>saveModelProfiles([current,current]),/重复/);
  assert.equal(modelProfiles().length,1);
  t.mock.method(localStorage,'setItem',()=>{throw new Error('quota');});
  assert.throws(()=>saveModelProfiles([]),/未保存/);
  assert.equal(modelProfiles().length,1);
});

test('subscription profiles keep their own pairing code and reasoning choice while sending text through the bridge',async t=>{
  t.mock.property(globalThis,'localStorage',storage());t.mock.property(globalThis,'sessionStorage',storage());
  const previous={window:globalThis.window,document:globalThis.document};let receive;
  const calls=[];
  const frame={contentWindow:{postMessage(data,origin){
    calls.push(data);
    receive({origin,source:frame.contentWindow,data:{type:'yandu-codex-response',id:data.id,status:200,body:{choices:[{message:{content:'桥接测试成功'}}]}}});
  }},remove(){}};
  globalThis.window={addEventListener(type,fn){receive=fn;},removeEventListener(){}};
  globalThis.document={createElement(){return frame;},body:{append(){queueMicrotask(()=>frame.onload());}}};
  t.after(()=>{globalThis.window=previous.window;globalThis.document=previous.document;});
  t.mock.method(globalThis,'fetch',()=>assert.fail('subscription requests must use the paired bridge'));
  const high={...profile('订阅深入','','default'),provider:'codex',effort:'high'};
  const normal={...profile('订阅默认','','default'),provider:'codex',effort:''};
  saveModelProfiles([high,normal]);
  for(const p of [high,normal]){
    await configureKey(p.id,'pair-'+p.id);
    await complete({provider:p.id,model:p.model,question:'问题',context:'课件',course:true,image:'data:image/png;base64,AA=='});
    assert.equal(calls.at(-1).token,'pair-'+p.id);
    assert.equal(calls.at(-1).payload.reasoning_effort,p.effort || undefined);
    assert.equal(typeof calls.at(-1).payload.messages.at(-1).content,'string');
  }
});
