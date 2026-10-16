const { test } = require('node:test');
const assert = require('node:assert/strict');
let G = {};
try { G = require('../assets/core.js'); } catch(e) { if(e.code !== 'MODULE_NOT_FOUND') throw e; }
const exists = name => assert.equal(typeof G[name], 'function', name + ' must be implemented');
function random(seed) { return () => { seed = (Math.imul(seed,1664525)+1013904223) >>> 0; return seed/4294967296; }; }

test('choice tasks contain exactly one correct choice and no duplicates', () => {
  exists('question');
  for (const mode of ['color','shape','animal','count','pattern']) for(const age of ['2-4','4-6']) {
    const rng = random(4821);
    for(let i=0;i<150;i++) {
      const q = G.question(mode,age,rng);
      assert.ok(q.prompt.length > 0);
      assert.equal(q.choices.filter(c=>c.id===q.answer).length,1);
      assert.equal(new Set(q.choices.map(c=>c.id)).size,q.choices.length);
      assert.ok(q.choices.length >= 2 && q.choices.length <= 4);
      if(mode==='count') {
        assert.equal(q.answer,String(q.display.count));
        assert.ok(q.display.count>=1 && q.display.count<=(age==='2-4'?5:10));
      }
      if(mode==='pattern') {
        assert.equal(q.answer,q.display.unit[q.display.sequence.length%q.display.unit.length]);
        q.display.sequence.forEach((v,j)=>assert.equal(v,q.display.unit[j%q.display.unit.length]));
      }
    }
  }
});
test('memory blocks duplicate taps and a third card during mismatch', () => {
  exists('createMemory'); exists('reveal'); exists('resolveMemory');
  const s=G.createMemory(['cat','dog','cat','dog']);
  assert.equal(G.reveal(s,0),'first');
  assert.equal(G.reveal(s,0),'ignore');
  assert.equal(G.reveal(s,1),'miss');
  assert.equal(G.reveal(s,2),'ignore');
  assert.deepEqual(s.open,[0,1]);
  G.resolveMemory(s);
  assert.deepEqual(s.open,[]);
  assert.equal(G.reveal(s,0),'first');
  assert.equal(G.reveal(s,2),'match');
  assert.equal(G.reveal(s,0),'ignore');
  assert.equal(G.reveal(s,1),'first');
  assert.equal(G.reveal(s,3),'complete');
  assert.equal(s.matched.length,4);
});
test('memory deck always includes exactly two of each animal', () => {
  exists('memoryDeck');
  for(const n of [2,3,4,6]) {
    const d=G.memoryDeck(n,random(n));
    assert.equal(d.length,n*2);
    for(const key of new Set(d)) assert.equal(d.filter(v=>v===key).length,2);
  }
});
test('puzzles start shuffled and can be solved by swapping any two tiles', () => {
  exists('shuffledPuzzle'); exists('swapPuzzle'); exists('isSolved');
  for(const n of [2,3]) for(let seed=0;seed<50;seed++) {
    const p=G.shuffledPuzzle(n,random(seed));
    assert.equal(new Set(p).size,n*n);
    assert.equal(G.isSolved(p),false);
    for(let i=0;i<p.length;i++) G.swapPuzzle(p,i,p.indexOf(i));
    assert.equal(G.isSolved(p),true);
  }
});
test('broken or hostile saved state falls back to safe settings', () => {
  exists('readState');
  for(const value of ['{','null','[]','"bad"','{"age":"oops","minutes":-1,"usedMs":null,"stats":{"solved":-4}}']) {
    const s=G.readState(value);
    assert.equal(s.age,'2-4'); assert.equal(s.minutes,5);
    assert.equal(s.usedMs,0); assert.equal(s.stats.solved,0);
    assert.equal(s.resting,false);
  }
  assert.equal(G.readState('{"voice":"false"}').voice,true);
});
test('time limit persists through reload and cannot be bypassed by shorter settings', () => {
  exists('tickSession'); exists('readState');
  let s=G.readState(null);
  s=G.tickSession(s,299000);
  assert.equal(s.resting,false);
  s=G.tickSession(s,1000);
  assert.equal(s.resting,true);
  assert.equal(G.readState(JSON.stringify(s)).resting,true);
  assert.equal(G.readState('{"minutes":3,"usedMs":200000}').resting,true);
  assert.equal(G.tickSession(s,-1000).usedMs,s.usedMs);
});
test('parent gate asks two digit addition and provides exact result', () => {
  exists('gateQuestion');
  for(let i=0;i<100;i++) {
    const q=G.gateQuestion(random(i));
    assert.ok(q.a>=10 && q.a<=89); assert.ok(q.b>=10 && q.b<=39);
    assert.equal(q.answer,q.a+q.b);
  }
});
