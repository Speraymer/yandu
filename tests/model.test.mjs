import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {complete, configureKey, tongjiModels} from '../model-api.js';

test('paper and course pages permit the fixed local bridge in their connection policy', async()=>{
  for(const name of ['index.html','course.html']) {
    const html=await readFile(new URL('../'+name,import.meta.url),'utf8');
    const policy=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
    const connect=policy.split(';').find(part=>part.trim().startsWith('connect-src '));
    assert.ok(connect.split(/\s+/).includes('http://127.0.0.1:18771'));
    assert.ok(!connect.split(/\s+/).includes('*'));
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

test('subscription bridge uses the local pairing code and text-only course context', async t=>{
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    assert.equal(url,'http://127.0.0.1:18771/v1/chat/completions');
    assert.equal(opts.headers.Authorization,'Bearer local-pairing-only');
    const payload=JSON.parse(opts.body);
    assert.equal(payload.model,'default');
    assert.equal(typeof payload.messages.at(-1).content,'string');
    return Response.json({choices:[{message:{content:'桥接成功'}}]});
  });
  await configureKey('codex','local-pairing-only');
  assert.deepEqual(await complete({provider:'codex',model:'default',question:'问题',context:'课件',course:true,image:'data:image/png;base64,AA=='}),{answer:'桥接成功'});
});
