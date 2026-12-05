import test from 'node:test';
import assert from 'node:assert/strict';
import {mentionsPaper,shelfEvidence} from '../shelf-reference.js';

test('mentions match fullwidth shelf numbers and case-insensitive method names on token boundaries',()=>{
  for(const name of ['CUT3R 01.pdf','PINGS']) assert.ok(mentionsPaper('比较０１和pings',name));
  for(const question of ['0.01这个数','101号','spings','为什么这样建图']) {
    for(const name of ['CUT3R 01.pdf','PINGS']) assert.equal(mentionsPaper(question,name),false);
  }
});
test('even budgeted excerpts keep page attribution and unanswered questions',()=>{
  const evidence=shelfEvidence('PINGS',['First page','Second page'],[{question:'我问过什么？',time:3}],100);
  for(const part of ['PINGS','第1页 First page','第2页 Second page','问：我问过什么？'])assert.ok(evidence.includes(part));
});
