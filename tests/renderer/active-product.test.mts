import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeManifest, chosenProductId } from '../../src/renderer/active-product';
import { App } from '../../src/renderer/App';
import { ProductPicker } from '../../src/renderer/components/ProductPicker';
import { APP_NAME, DEFAULT_PRODUCT_ID, PRODUCTS } from '../../src/shared/product';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// No bridge here, which is what the renderer sees on a first launch: no toolkit is chosen.

test('with no toolkit chosen, panels fall back to the default manifest so they still load', () => {
  assert.equal(chosenProductId, null);
  assert.equal(activeManifest, PRODUCTS[DEFAULT_PRODUCT_ID]);
});

test('a first launch shows the picker and none of the shell', () => {
  const html = renderToStaticMarkup(createElement(App));
  assert.match(html, /<h1>Choose a toolkit<\/h1>/);
  assert.ok(!html.includes('class="sidebar"'));
});

const picker = (props: Parameters<typeof ProductPicker>[0]): string =>
  renderToStaticMarkup(createElement(ProductPicker, props));

test('the picker offers every registered toolkit with what it is for', () => {
  const html = picker({ current: null, onChoose: () => {} });
  for (const { displayName, tagline } of Object.values(PRODUCTS)) {
    assert.ok(html.includes(`<strong>${displayName}</strong><span>${tagline}</span>`), displayName);
  }
  assert.ok(html.includes(APP_NAME));
  assert.ok(!html.includes('Cancel'), 'a first launch has nothing to go back to');
});

test('the picker marks the toolkit in use and lets the user go back to it', () => {
  const html = picker({ current: 'vespasian', onChoose: () => {}, onCancel: () => {} });
  assert.match(html, /<button type="button" class="picker-item current"[^>]*><strong>Vespasian<\/strong>/);
  assert.equal(html.match(/picker-item current/g)?.length, 1);
  assert.match(html, />Cancel<\/button>/);
});
