import test from 'node:test';
import assert from 'node:assert/strict';
import {appendSavedFigure} from '../figures/attach.js';
import {validFigure} from '../figures/spec.js';
import {makeReadingPack,readReadingPack} from '../reading-pack.js';
const frame=[0,0,0,1,1,1,.2,.5,.7];
const item=shape=>({label:shape,role:'input',shape,start:frame,end:frame});
const spec={title:'相机观测',control:'基线',low:'近',high:'远',guide:'观察射线夹角',scope:'几何示意',items:[item('camera'),{...item('points'),points:[[0,0,0],[1,1,1]]}],links:[{from:0,to:1,label:'观测射线',kind:'arrow'}]};
test('rich scenes and old geometric scenes are accepted; unsafe or unbounded data is rejected',()=>{
 assert(validFigure(spec));assert(validFigure({...spec,items:[item('sphere')],links:[]}));
 for(const changes of [{links:[{from:0,to:3,label:'错',kind:'arrow'}]},{links:[{from:0,to:0,label:'错',kind:'line'}]},{items:[item('script')]},{items:[{...item('camera'),lookAt:[NaN,0,0]}]},{items:[{...item('points'),points:Array(257).fill([0,0,0])}]}])assert(!validFigure({...spec,...changes}));
});
test('rich diagram semantics survive paper export and import',async()=>{
 const id='a'.repeat(64),turn={paper:id,id:'t',thread:'main',time:1,question:'说明相机',answer:'答复',figure:spec};
 const pack=await makeReadingPack({id,name:'示例',pages:1,page:1,position:0,bilingual:false,notes:'',translations:[],turns:[turn]},new Blob(['PDF']));
 assert.deepEqual((await readReadingPack(pack)).data.turns[0].figure,spec);
});

test('a saved scene only adds a link, without loading a 3D viewer in the conversation',()=>{
 const before=globalThis.document,children=[];
 globalThis.document={createElement:tag=>({tag})};
 try{
  const target={append:(...nodes)=>children.push(...nodes)};
  appendSavedFigure(target,undefined);
  appendSavedFigure(target,{items:[]});
  appendSavedFigure(target,spec);
  assert.deepEqual(children.map(node=>node.tag),['a']);
  const url=new URL(children[0].href);
  assert.equal(children[0].target,'_blank');
  assert(url.pathname.endsWith('/figures/viewer.html'));
  assert.deepEqual(JSON.parse(decodeURIComponent(url.hash.slice(1))),spec);
 }finally{globalThis.document=before;}
});
