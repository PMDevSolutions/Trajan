import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderEveryScreen } from './helpers/render-product';
import { PRODUCTS } from '../../src/shared/product';

// With Vespasian chosen, every one of its screens renders its first view. A panel that looked up a
// screen or a step Vespasian does not have would throw here.

test('every Vespasian screen renders when Vespasian is the chosen toolkit', async () => {
  const html = await renderEveryScreen('vespasian');
  assert.deepEqual(Object.keys(html), PRODUCTS.vespasian.screens.map((s) => s.id));
  for (const [screen, markup] of Object.entries(html)) {
    assert.match(markup, /^<section class="panel">/, screen);
  }
});

test("Vespasian's conversion form names its own slug and its setup points at a terminal", async () => {
  const { pipeline, wizard } = await renderEveryScreen('vespasian');
  assert.match(pipeline, /<span>Site slug<\/span>/);
  assert.match(wizard, /not available in the app yet/);
});
