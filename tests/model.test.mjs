import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {complete, configureKey, tongjiModels, codexModels} from '../model-api.js';
import {modelEfforts} from '../model-choices.js';

test('paper and course pages permit the fixed local bridge in their connection policy', async()=>{
  const readme=await readFile(new URL('../README.md',import.meta.url),'utf8');
  const version=readme.match(/^# 研读 v([\d.]+)/)[1];
  for(const name of ['index.html','course.html']) {
    const html=await readFile(new URL('../'+name,import.meta.url),'utf8');
    const policy=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
    const connect=policy.split(';').find(part=>part.trim().startsWith('connect-src '));
    assert.ok(connect.split(/\s+/).includes('http://127.0.0.1:18771'));
    assert.ok(!connect.split(/\s+/).includes('*'));
    const entry=name==='index.html'?'reader':'course';
    assert.ok(html.includes('./'+entry+'.js?v='+version+'"'));
    assert.ok(policy.includes("frame-src 'self' http://127.0.0.1:18771;"));
    for(const field of ['codexModel','codexEffort','loadCodexModels'])assert.ok(html.includes('id="'+field+'"'));
  }
});

test('each provider receives only its own key and selected material', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({url, options});
    return Response.json({choices: [{message: {content: 'answer'}}]});
  });
  const request = {model:'example', question:'question', context:'selected text', history:[]};
  await assert.rejects(complete({...request, provider:'openai'}));
  await assert.rejects(configureKey('unknown', 'fake'));
  for (const provider of ['deepseek','openai','tongji']) {
    await configureKey(provider, 'test-only-' + provider);
    assert.deepEqual(await complete({...request, provider}), {answer:'answer'});
    const {url, options} = calls.at(-1);
    assert.equal(new URL(url).hostname, provider==='tongji' ? 'agi.tongji.edu.cn' : 'api.' + provider + '.com');
    assert.equal(options.headers.Authorization, 'Bearer test-only-' + provider);
    assert.equal(options.redirect, 'error');
    assert.equal(options.credentials, 'omit');
    const {messages} = JSON.parse(options.body);
    assert.equal(messages.at(-1).content, '论文材料\nselected text\n\n我的问题\nquestion');
  }
});

test('Tongji model discovery uses the entered key and the university endpoint', async t=>{
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    assert.equal(url,'https://agi.tongji.edu.cn/v1/models');
    assert.equal(opts.headers.Authorization,'Bearer test-only');
    return Response.json({data:[{id:'org/model'},{id:'org/model'}]});
  });
  assert.deepEqual(await tongjiModels('test-only'),['org/model']);
});

test('subscription bridge validates the local message source and sends text-only course context', async t=>{
  const previous={window:globalThis.window,document:globalThis.document,localStorage:globalThis.localStorage};
  let receive;
  const frame={hidden:false,contentWindow:{postMessage(data,origin){
    assert.equal(origin,'http://127.0.0.1:18771');
    assert.equal(data.token,'local-pairing-only');
    if(data.operation==='models') {
      receive({origin,source:frame.contentWindow,data:{type:'yandu-codex-response',id:data.id,status:200,body:{data:[{id:'test',supported_reasoning_efforts:['low','high']}]}}});
      return;
    }
    assert.equal(data.payload.reasoning_effort,'high');
    assert.equal(typeof data.payload.messages.at(-1).content,'string');
    receive({origin:'https://evil.test',source:frame.contentWindow,data:{type:'yandu-codex-response',id:data.id,status:200,body:{choices:[{message:{content:'untrusted'}}]}}});
    receive({origin,source:frame.contentWindow,data:{type:'yandu-codex-response',id:data.id,status:200,body:{choices:[{message:{content:'桥接成功'}}]}}});
  }},remove(){}};
  globalThis.window={addEventListener(type,fn){receive=fn;},removeEventListener(){}};
  globalThis.document={createElement(){return frame;},body:{append(){queueMicrotask(()=>frame.onload());}}};
  globalThis.localStorage={getItem(key){return key.endsWith('reader.reasoning.codex.default')?'high':null;}};
  t.mock.method(globalThis,'fetch',()=>assert.fail('parent page must not make a cross-origin fetch'));
  try {
    await configureKey('codex','local-pairing-only');
    assert.deepEqual(await codexModels(),[{id:'test',supported_reasoning_efforts:['low','high']}]);
    assert.deepEqual(await complete({provider:'codex',model:'default',question:'问题',context:'课件',course:true,image:'data:image/png;base64,AA=='}),{answer:'桥接成功'});
  } finally {globalThis.window=previous.window;globalThis.document=previous.document;globalThis.localStorage=previous.localStorage;}
});

test('reasoning options follow each model and the server default model alias',()=>{
  const catalog=[{id:'a',is_default:true,supported_reasoning_efforts:['low','high'],default_reasoning_effort:'low'},
    {id:'b',supported_reasoning_efforts:['medium'],default_reasoning_effort:'medium'}];
  assert.deepEqual(modelEfforts(catalog,'default'),{values:['low','high'],defaultValue:'low'});
  assert.deepEqual(modelEfforts(catalog,'b'),{values:['medium'],defaultValue:'medium'});
  assert.deepEqual(modelEfforts(catalog,'missing'),{values:[],defaultValue:''});
});
