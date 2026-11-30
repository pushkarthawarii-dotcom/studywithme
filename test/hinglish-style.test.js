import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simplifyHinglish, simplifyHinglishMarkup, simplifyHinglishOptions, simplifyPlainHinglish } from '../scripts/hinglish-style.mjs';

test('formal transliteration becomes common exam Hinglish and keeps quantities',()=>{
  assert.equal(simplifyHinglish('lambaaee L tathaa samay T ke padon mein vimaaen jnyaat karne ke lie'),
    'length L aur time T ke terms mein dimensions nikaalne ke liye');
  assert.equal(simplifyHinglish('Chalo radius 7 cm, force −3 N aur v² ka use karo.'),
    'Chalo radius 7 cm, force −3 N aur v² ka use karo.');
  assert.equal(simplifyHinglish('is prakaar 10 m/s praapt hotaa hai.'),'is tarah 10 m/s milta hai.');
});

test('rewriting rich prose preserves tags, image attributes, entities and SVG geometry',()=>{
  const svg='<svg viewBox="0 0 10 11"><text>niyataank</text><use href="/mirror-math.svg#gaabbccddeeff00112233"></use></svg>';
  const image='<img src="/paper-assets/q.png" alt="lambaaee L">';
  const markup='<div><p>lambaaee '+svg+' tathaa &lt; niyataank.</p>'+image+'</div>';
  assert.equal(simplifyHinglishMarkup(markup),'<div><p>length '+svg+' aur &lt; constant.</p>'+image+'</div>');
});

test('option wording preserves order and avoids collapsing distinct choices',()=>{
  const ambiguous=['<p>chumbakeey</p>','<div>magnetic</div>'];
  assert.strictEqual(simplifyHinglishOptions(ambiguous),ambiguous);
  assert.deepEqual(simplifyHinglishOptions(['<p>trijyaa 4 cm</p>','<p>trijyaa 5 cm</p>']),
    ['<p>radius 4 cm</p>','<p>radius 5 cm</p>']);
  const copy=simplifyPlainHinglish({prompt:'English prompt',options:['A','B'],answer:1,steps:{en:['Original'],hi:['is prakaar']}});
  assert.equal(copy.answer,1);
  assert.deepEqual(copy.steps,{en:['Original'],hi:['is tarah']});
  assert.deepEqual(copy.options,['A','B']);
});
