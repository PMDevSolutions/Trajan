import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderEveryScreen } from './helpers/render-product';
import { PRODUCTS } from '../../src/shared/product';

// With Aurelius chosen, every one of its screens renders its first view. A panel that looked up a
// screen or a step Aurelius does not have would throw here.

test('every Aurelius screen renders when Aurelius is the chosen toolkit', async () => {
  const html = await renderEveryScreen('aurelius');
  assert.deepEqual(Object.keys(html), PRODUCTS.aurelius.screens.map((s) => s.id));
  for (const [screen, markup] of Object.entries(html)) {
    assert.match(markup, /^<section class="panel">/, screen);
  }
});

test("Aurelius's QA screen asks for the app URL and has no WordPress sections", async () => {
  const { qa } = await renderEveryScreen('aurelius');
  assert.match(qa, /<span>App URL<\/span><input placeholder="http:\/\/localhost:3000"[^>]* value="http:\/\/localhost:3000"\/>/);
  assert.ok(!qa.includes('Lighthouse'));
  assert.match(qa, /Capture baselines/);
});
