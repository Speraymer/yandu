import assert from 'node:assert/strict';
import test from 'node:test';
import {reviewDocument} from '../translation-review.js';

test('review uses the document body size and separates margin material',()=>{
  const line=(text,height,extra={})=>({text,height,uniform:true,kind:'body',...extra});
  const pages=[1,2,3].map(n=>({n,lines:[
    line('Proceedings of Example 2026',8,{edge:'top'}),
    line(n===1?'Learning from Geometry':'We compare ordinary methods.',n===1?18:10),
    line('The method uses an ordinary paragraph with many source words.',10,{kind:'heading'}),
    line('2. Methods',12),line('Figure 1: Geometry',9),
    line('1 Corresponding author.',8,{edge:'bottom'}),
    line('1 We retain this observation.',10,{edge:'bottom'}),
    line(String(n),8,{edge:'bottom'})
  ]}));
  const result=reviewDocument(pages);
  assert.deepEqual(result[0],['margin','title','body','heading','caption','footnote','body','margin']);
  assert.equal(result[1][1],'body');
});
