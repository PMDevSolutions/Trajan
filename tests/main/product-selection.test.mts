import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  chosenProduct,
  requireProduct,
  savedProjectRoot,
  switchRefusal,
  withProduct,
  withProject,
} from '../../src/main/product-selection';
import { PRODUCTS } from '../../src/shared/product';
import type { TaskSnapshot } from '../../src/shared/types/task';

// Which toolkit the app is showing is chosen at run time and remembered in the settings file,
// together with the last project folder of each toolkit.

test('nothing is chosen on a first launch, or when the saved id is not a toolkit this build has', () => {
  assert.equal(chosenProduct({}), null);
  assert.equal(chosenProduct({ productId: 'nero' }), null);
  assert.equal(chosenProduct({ productId: 'toString' }), null);
});

test('a saved choice comes back as that toolkit', () => {
  assert.equal(chosenProduct({ productId: 'vespasian' }), PRODUCTS.vespasian);
});

test('choosing a toolkit keeps every remembered project folder', () => {
  const before = { productId: 'flavian', projects: { flavian: '/work/shop' } };
  assert.deepEqual(withProduct(before, 'aurelius'), {
    productId: 'aurelius',
    projects: { flavian: '/work/shop' },
  });
});

test('each toolkit remembers its own project folder', () => {
  let settings = withProject({ productId: 'flavian' }, 'flavian', '/work/shop');
  settings = withProject(settings, 'aurelius', '/work/app');
  assert.equal(savedProjectRoot(settings, 'flavian'), '/work/shop');
  assert.equal(savedProjectRoot(settings, 'aurelius'), '/work/app');
  assert.equal(savedProjectRoot(settings, 'vespasian'), undefined);
  assert.equal(settings.productId, 'flavian');
});

test('a handler that needs a toolkit says so when none is chosen', () => {
  assert.equal(requireProduct({ current: PRODUCTS.flavian }), PRODUCTS.flavian);
  assert.throws(() => requireProduct({ current: null }), { message: 'Choose a toolkit first.' });
});

const task = (state: TaskSnapshot['state']): TaskSnapshot =>
  ({ id: `t-${state}`, kind: 'init', state }) as TaskSnapshot;

test('the toolkit cannot change while a task is pending or running', () => {
  assert.equal(switchRefusal([]), null);
  assert.equal(switchRefusal([task('succeeded'), task('failed'), task('cancelled')]), null);
  for (const state of ['pending', 'running'] as const) {
    assert.match(switchRefusal([task('succeeded'), task(state)]) ?? '', /still running/);
  }
});
