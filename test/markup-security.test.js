import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { diagramHosts, httpsUrl, imageUrl, validatePublishedQuestion, validateQuestionMarkup } from '../scripts/markup-security.mjs';

test('worked equations and approved diagram URLs pass the publishing check',()=>{
  const markup='<p>Result <svg class="pyq-equation" viewBox="0 0 12 24"><g transform="translate(1,2)"><use href="/mirror-math.svg#gaabbccddeeff00112233"></use></g></svg></p>';
  assert.doesNotThrow(()=>validateQuestionMarkup(markup));
  assert.doesNotThrow(()=>validateQuestionMarkup('<img src="/paper-assets/q.png" alt="Original question">'));
  for(const host of diagramHosts)assert(imageUrl('https://'+host+'/diagram.png'));
  assert(httpsUrl('https://example.org/source'));
  assert(!httpsUrl('http://example.org/source'));
});

test('publishing rejects unsupported content and unapproved image locations',()=>{
  assert.throws(()=>validateQuestionMarkup('<iframe src="https://example.org/"></iframe>'),/unexpected element/);
  assert.throws(()=>validateQuestionMarkup('<img src="https://example.org/q.png" alt="Question">'),/unexpected attribute/);
  assert.throws(()=>validateQuestionMarkup('<p style="color:red">Question</p>'),/unexpected attribute/);
  assert.throws(()=>validatePublishedQuestion({id:'bad/id'}),/unexpected question ID/);
  assert(!imageUrl('/paper-assets/../logo.svg'));
});

test('the browser policy allows the approved diagram hosts and blocks script attributes and embedding',()=>{
  const config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
  const csp=config.headers.flatMap(row=>row.headers).find(header=>header.key==='Content-Security-Policy').value;
  const rules=new Map(csp.split('; ').map(rule=>[rule.split(' ')[0],rule.split(' ').slice(1)]));
  assert.deepEqual(rules.get('script-src'),["'self'"]);
  assert.deepEqual(rules.get('frame-ancestors'),["'none'"]);
  for(const host of diagramHosts)assert(rules.get('img-src').includes('https://'+host));
});
