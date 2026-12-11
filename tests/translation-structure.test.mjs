import assert from 'node:assert/strict';
import test from 'node:test';
import {analyzeStructure,structureOutline,structureAnnotations,hasStructure,translationPriority,cleanLayoutHint} from '../translation-structure.js';
import {makeReadingPack,readReadingPack} from '../reading-pack.js';

const records=[
  {id:'2-1',source:'2. Related Work',zh:'2. 相关工作'},
  {id:'2-2',source:'Learning-Based 3D Reconstruction. Unlike tabula rasa reconstruction, many methods integrate data-driven priors.',zh:'基于学习的 3D 重建。与白板式重建不同，许多方法将数据驱动的先验融入 3D 重建。'},
  {id:'2-3',source:'Continuous Reconstruction Methods.',zh:'连续重建方法。'}
];
const sections=records.map((r,i)=>({id:r.id,text:i===1?'基于学习的 3D 重建。':r.zh,level:i===0?1:2}));
const annotated=records.map((r,i)=>({id:r.id,blocks:i===1?[
  {text:sections[i].text,kind:'heading',level:2,paragraph:true},
  {text:r.zh.slice(sections[i].text.length),kind:'body',paragraph:true}
]:[{text:r.zh,kind:'heading',level:sections[i].level,paragraph:true}]}));
const reply=value=>({answer:JSON.stringify(value)});
const pages=[{n:2,done:true,zh:records.map(r=>r.zh),segments:records.map(r=>({text:r.source})),lines:records.map(()=>({text:'source',height:10,bold:false}))}];

test('same-size run-in headings split from body without changing any translated character',()=>{
  const outline=structureOutline(JSON.stringify({sections}),records);
  const hints=structureAnnotations(JSON.stringify(annotated.toReversed()),records,outline);
  assert.deepEqual(hints.get('2-2').blocks.map(b=>[b.kind,b.level]),[['heading',2],['body',undefined]]);
  assert.equal(hints.get('2-2').blocks.map(b=>records[1].zh.slice(b.start,b.end)).join(''),records[1].zh);
  assert(hasStructure({...pages[0],layoutHints:records.map(r=>hints.get(r.id))}));
  assert.equal(structureAnnotations(JSON.stringify([{id:'2-2',kind:'body',paragraph:true}]),[records[1]],[]).get('2-2').blocks[0].end,records[1].zh.length);
});

test('reject missing or duplicate IDs, invented text, invalid roles and dropped text',()=>{
  for(const value of [annotated.slice(1),[annotated[0],annotated[0],annotated[2]],
    annotated.map((r,i)=>i===1?{...r,blocks:r.blocks.slice(0,1)}:r),
    annotated.map((r,i)=>i===0?{...r,blocks:[{...r.blocks[0],text:'新标题'}]}:r),
    annotated.map((r,i)=>i===1?{...r,blocks:[{text:records[i].zh,kind:'invalid',paragraph:true}]}:r)]){
    assert.throws(()=>structureAnnotations(JSON.stringify(value),records,sections),{name:'StructureFormatError'});
  }
  for(const list of [[{...sections[0],id:'99-1'}],[{...sections[0],text:'不存在'}],[{...sections[0],level:0}],
    [sections[0],{...sections[1],level:'wrong'}]]){
    assert.throws(()=>structureOutline(JSON.stringify({sections:list}),records),{name:'StructureFormatError'});
  }
  assert.equal(cleanLayoutHint({structureVersion:1,blocks:[{start:1,end:3,kind:'body',paragraph:true}]},'abc').blocks,undefined);
});

test('real CUT3R output may repeat a numbered heading without its numbering',()=>{
  const source=[{id:'3-31',zh:'3.1. 状态-输入交互机制'}];
  const result=structureOutline(JSON.stringify({sections:[
    {id:'3-31',text:'状态-输入交互机制',level:2},
    {id:'3-31',text:'3.1. 状态-输入交互机制',level:2},
    {id:'3-31',text:'3.1. 状态-输入交互机制',level:2}
  ]}),source);
  assert.equal(result.length,1);assert.equal(result[0].text,source[0].zh);
  assert.throws(()=>structureOutline(JSON.stringify({sections:[{id:'3-31',text:'状态-输入',level:2},{id:'3-31',text:'状态-输入交互机制',level:2}]}),source),{name:'StructureFormatError'});
});

test('real StreamVGGT output may attach an exact title to the next fragment; only one verified same-page match can correct it',()=>{
  const title='对噪声帧的定量重建性能。';
  const source=[{id:'15-59',zh:title},{id:'15-60',zh:'对于噪声帧，我们进一步通过随机掩蔽区域来破坏输入，以模拟传感器噪声。'}];
  const answer=JSON.stringify({sections:[{id:'15-60',text:title,level:3}]});
  assert.equal(structureOutline(answer,source)[0].id,'15-59');
  assert.throws(()=>structureOutline(answer,[...source,{id:'15-61',zh:title}]),{name:'StructureFormatError'});
  assert.throws(()=>structureOutline(answer,[{id:'14-59',zh:title},source[1]]),{name:'StructureFormatError'});
});

test('new local headings are checked against the global outline before publishing; figure symbols and captions stay out of the hierarchy',async()=>{
  const sample=[{n:1,zh:['3. 方法','3D 回归损失。计算误差。','……','状态更新分析。'],segments:[{text:'3. Method'},{text:'3D regression loss. Compute error.'},{text:'…'},{text:'State Update Analysis.'}],lines:[{kind:'heading'},{kind:'body'},{kind:'heading'},{kind:'caption'}]}];
  let calls=0,checkpoint;
  const result=await analyzeStructure(sample,{
    onCheckpoint:value=>{checkpoint=value;},
    request:async input=>{
      calls++;
      const context=JSON.parse(input.context);
      if(context.document)return reply({sections:[{id:'1-1',text:'3. 方法',level:1}]});
      if(context.targets)return reply(context.targets.map(record=>({id:record.id,kind:'heading',level:2,paragraph:true})));
      assert.deepEqual(context.candidates.map(record=>record.id),['1-2','1-3','1-4']);
      return reply({sections:[{id:'1-2',text:'3D 回归损失。',level:2}]});
    }
  });
  assert.equal(calls,3);
  assert.deepEqual(result[0].map(hint=>hint.blocks.map(b=>b.kind)),[['heading'],['heading','body'],['body'],['caption']]);
  for(let i=0;i<sample[0].zh.length;i++)assert.equal(result[0][i].blocks.map(b=>sample[0].zh[i].slice(b.start,b.end)).join(''),sample[0].zh[i]);
  assert.equal(checkpoint.headingsReviewed,true);
  assert.deepEqual(await analyzeStructure(sample,{checkpoint,request:()=>assert.fail('a verified checkpoint needs no model call')}),result);
});

test('first read the whole document, then annotate with its outline and publish only complete results',async()=>{
  const calls=[];
  const result=await analyzeStructure(pages,{request:async input=>{
    calls.push(input);return calls.length===1?reply({sections}):reply(annotated);
  }});
  assert.equal(calls.length,2);
  assert.equal(JSON.parse(calls[0].context).document.length,3);
  assert.deepEqual(JSON.parse(calls[1].context).sections.map(({id,text,level})=>({id,text,level})),sections);
  assert(hasStructure({...pages[0],layoutHints:result[0]}));
  assert.equal(pages[0].layoutHints,undefined);
});

test('normalize whitespace and heading punctuation, sort outline anchors and collapse skipped levels',()=>{
  const outline=structureOutline('结果如下：\n```json\n'+JSON.stringify({sections:[
    {...sections[2],level:'4'}, {...sections[0],level:2}, {...sections[1],text:'基于学习的3D重建',level:4}
  ]})+'\n```',records);
  assert.deepEqual(outline.map(s=>s.level),[1,2,2]);
  assert.equal(outline[1].text,'基于学习的 3D 重建。');
  const hints=structureAnnotations(JSON.stringify(records.map(r=>({id:r.id,kind:'body',paragraph:true}))),records,outline);
  assert.deepEqual(hints.get('2-2').blocks.map(b=>b.kind),['heading','body']);
  const spaced=structuredClone(annotated);spaced[1].blocks[0].text='基于学习的3D重建。';
  const split=structureAnnotations(JSON.stringify({annotations:spaced}),records,outline).get('2-2');
  assert.equal(split.blocks.map(b=>records[1].zh.slice(b.start,b.end)).join(''),records[1].zh);
});

test('repair missing annotations only and retain the valid first response',async()=>{
  const calls=[];
  const result=await analyzeStructure(pages,{request:async input=>{
    const context=JSON.parse(input.context);calls.push(context);
    if(context.document)return reply({sections});
    return reply(context.targets.filter((r,i)=>calls.length!==2||i===0).map(r=>({id:r.id,kind:'body',paragraph:true})));
  }});
  assert.deepEqual(calls[2].targets.map(r=>r.id),['2-2','2-3']);
  assert(hasStructure({...pages[0],layoutHints:result[0]}));
});

test('resume after a service failure without repeating the whole-document read or completed batches',async()=>{
  const doc=[{n:1,done:true,zh:Array.from({length:40},(_,i)=>'译文'+i),
    segments:Array.from({length:40},(_,i)=>({text:'Source '+i})),lines:Array.from({length:40},()=>({}))}];
  let checkpoint,calls=0;
  await assert.rejects(analyzeStructure(doc,{onCheckpoint:value=>{checkpoint=structuredClone(value);},request:async input=>{
    calls++;const context=JSON.parse(input.context);
    if(context.document)return reply({sections:[]});
    if(calls===3)throw Error('service failed');
    return reply(context.targets.map(r=>({id:r.id,kind:'body',paragraph:true})));
  }}),/service failed/);
  assert.equal(calls,3);assert.equal(checkpoint.annotations.length,16);
  const completed=new Set(checkpoint.annotations.map(([id])=>id));
  const result=await analyzeStructure(doc,{checkpoint,request:async input=>{
    const context=JSON.parse(input.context);assert.equal(context.document,undefined);
    assert(context.targets.every(r=>!completed.has(r.id)));
    return reply(context.targets.map(r=>({id:r.id,kind:'body',paragraph:true})));
  }});
  assert(hasStructure({...doc[0],layoutHints:result[0]}));
  const changed=structuredClone(doc);changed[0].zh[0]='更新的译文';let overview=false;
  await analyzeStructure(changed,{checkpoint,request:async input=>{
    const context=JSON.parse(input.context);
    if(context.document){overview=true;return reply({sections:[]});}
    return reply(context.targets.map(r=>({id:r.id,kind:'body',paragraph:true})));
  }});
  assert(overview);
});

test('repeated invalid data is bounded and reports the source location without publishing a layout',async()=>{
  let calls=0;
  await assert.rejects(analyzeStructure(pages,{request:async()=>{
    calls++;return calls===1?reply({sections}):reply([]);
  }}),error=>error.name==='StructureFormatError'&&error.message.includes('第 2 页，片段 1'));
  assert.equal(calls,4);assert.equal(pages[0].layoutHints,undefined);
});

test('multi-batch failure or pause never publishes partial annotations and never retries a model request',async()=>{
  const many=Array.from({length:5},(_,i)=>({id:'1-'+(i+1),source:'source',zh:'文'.repeat(9000)}));
  const document=[{n:1,zh:many.map(r=>r.zh),segments:many.map(r=>({text:r.source})),lines:many.map(()=>({}))}];
  let calls=0;
  await assert.rejects(analyzeStructure(document,{request:async input=>{
    calls++;
    if(calls===1)return reply({sections:[]});
    if(calls===3)throw Error('network');
    return reply(JSON.parse(input.context).targets.map(r=>({id:r.id,blocks:[{text:r.zh,kind:'body',paragraph:true}]})));
  }}),/network/);
  assert.equal(calls,3);assert.equal(document[0].layoutHints,undefined);
  let stop=false;calls=0;
  const stopped=await analyzeStructure(pages,{shouldStop:()=>stop,request:async()=>{calls++;stop=true;return reply({sections});}});
  assert.equal(stopped,null);assert.equal(calls,1);
});

test('annotations survive reading pack export; malformed marks cannot outrank complete structure',async()=>{
  const hints=structureAnnotations(JSON.stringify(annotated),records,sections);
  const paper='b'.repeat(64),page={paper,page:2,done:true,zh:records.map(r=>r.zh),layoutHints:records.map(r=>hints.get(r.id))};
  const pack=await makeReadingPack({id:paper,name:'论文',pages:2,page:2,position:0,bilingual:true,notes:'',translations:[page],turns:[]},new Blob(['PDF']));
  const restored=(await readReadingPack(pack)).data.translations[0];
  assert.deepEqual(restored,page);assert(hasStructure(restored));
  assert(translationPriority(restored)>translationPriority({...page,layoutHints:[]}));
  assert.equal(hasStructure({...page,layoutHints:page.layoutHints.slice(1)}),false);
});
