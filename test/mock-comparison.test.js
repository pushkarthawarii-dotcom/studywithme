import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareMocks, groupMockResults } from '../public/mock-comparison.js';

const baseline={id:'a',exam:'JEE Main',year:2026,maxMarks:300,at:1000,marks:35,correct:10,incorrect:5,skipped:60};
const newest={...baseline,id:'b',at:2000,marks:40,correct:12,incorrect:8,skipped:55};

test('progress groups dated results by exam, year and score ceiling',()=>{
  const neet={...newest,id:'neet',exam:'NEET',maxMarks:720,at:4000};
  const olderPattern={...newest,id:'2024',year:2024,at:3000};
  const groups=groupMockResults([newest,baseline,olderPattern,neet,baseline]);
  assert.deepEqual(groups.map(group=>group.results.map(result=>result.id)),[['neet'],['2024'],['a','b']]);
  assert.deepEqual(compareMocks(baseline,olderPattern),[]);
  assert.deepEqual(compareMocks(baseline,neet),[]);
  assert.deepEqual(compareMocks(baseline,baseline),[]);
});

test('mock deltas use answered accuracy and preserve negative marks',()=>{
  const rows=Object.fromEntries(compareMocks(baseline,newest).map(row=>[row.key,row.change]));
  assert.equal(rows.marks,5);
  assert.equal(rows.answered,5);
  assert.equal(rows.skipped,-5);
  assert.equal(rows.accuracy.toFixed(1),'-6.7');
  const blank={...baseline,id:'empty',marks:0,correct:0,incorrect:0,skipped:75};
  const allWrong={...baseline,id:'wrong',marks:-75,correct:0,incorrect:75,skipped:0};
  assert.equal(compareMocks(blank,allWrong).find(row=>row.key==='accuracy').change,null);
  assert.equal(compareMocks(blank,allWrong).find(row=>row.key==='marks').change,-75);
});
