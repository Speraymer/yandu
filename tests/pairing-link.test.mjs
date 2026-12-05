import test from 'node:test';
import assert from 'node:assert/strict';
import {takePairingLink} from '../pairing-link.js';

test('installer pairing is taken from the fragment and immediately removed from history',()=>{
  let replacement;
  const token='a'.repeat(43), history={state:{test:true},replaceState(...args){replacement=args;}};
  assert.equal(takePairingLink('https://speraymer.github.io/yandu/?x=1#codex-pair='+token,history),token);
  assert.deepEqual(replacement,[{test:true},'','/yandu/?x=1']);
  assert.equal(takePairingLink('https://speraymer.github.io/yandu/#codex-pair=bad',history),'');
  replacement=null;
  assert.equal(takePairingLink('https://speraymer.github.io/yandu/#other',history),'');
  assert.equal(replacement,null);
});
