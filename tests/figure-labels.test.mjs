import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const context={window:{}};vm.runInNewContext(readFileSync(new URL('../figures/labels.js',import.meta.url),'utf8'),context);
const layout=context.window.layoutYanduLabels;
const intersect=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
test('nearby annotations remain in the viewport and separate from one another and the object',()=>{
 const anchors=Array.from({length:9},(_,i)=>({x:210+i*3,y:145+i*2,width:85,height:24}));
 const obstacle={x:180,y:120,width:100,height:80,weight:10};
 const result=layout(anchors,460,320,[obstacle]);
 for(let i=0;i<result.length;i++){
  const r=result[i];assert(r.x>=0&&r.y>=0&&r.x+r.width<=460&&r.y+r.height<=320);
  assert(!intersect(r,obstacle));
  for(let j=0;j<i;j++)assert(!intersect(r,result[j]));
 }
});
test('anchors at screen edges produce finite, bounded label rectangles',()=>{
 const anchors=[{x:-20,y:0,width:110,height:24},{x:500,y:240,width:90,height:24}];
 for(const r of layout(anchors,360,240))assert(Number.isFinite(r.x)&&r.x>=0&&r.x+r.width<=360&&r.y>=0&&r.y+r.height<=240);
});

test('animated anchors keep fixed labels until explicit arrangement or a viewport resize',()=>{
 const fixed=context.window.createYanduLabelLayout();
 const a=[{x:100,y:100,width:85,height:24}],b=[{x:600,y:250,width:85,height:24}];
 const first=fixed(a,760,400),moving=fixed(b,760,400);
 assert.equal(first,moving);
 const arranged=fixed(b,760,400,[],true);
 assert.notEqual(arranged,first);assert.notEqual(arranged[0].x,first[0].x);
 const resized=fixed(b,360,240);
 assert.notEqual(resized,arranged);assert(resized[0].x+resized[0].width<=360);
});
