// Built-app smoke test: launch the built Electron app as a first launch, choose a toolkit in
// the picker, and check the shell that opens and that the choice is remembered. It uses a
// toolkit other than the default on purpose: the default is what an unwired picker would show.
// Requires `electron-vite build` to have produced out/ first.
//
// Run: pnpm build && pnpm smoke
// In headless CI (Linux), wrap with `xvfb-run`. The script runs under tsx (see the `smoke`
// script) so it can read what to expect from the product manifests.
import { _electron as electron } from 'playwright';
import { strict as assert } from 'node:assert';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { electronLaunchArgs, electronLaunchEnv } from '../../scripts/launch-flags.mjs';
import { APP_NAME, PRODUCTS, getScreen } from '../../src/shared/product/index.ts';

// By default the app built into out/, run by the Electron in node_modules. With SMOKE_APP set to
// the executable of a packaged app, that app instead, which also proves the package starts.
const packagedApp = process.env.SMOKE_APP;
const mainPath = fileURLToPath(new URL('../../out/main/index.js', import.meta.url));

// A profile of its own, so every run is a first launch whatever this machine chose before.
const userData = await mkdtemp(join(tmpdir(), 'trajan-smoke-'));

// Linux gets --ozone-platform=x11 and the environment loses ELECTRON_RUN_AS_NODE, the same
// way the dev runner starts the app (scripts/launch-flags.mjs, issue #190).
const launch = () =>
  electron.launch({
    ...(packagedApp ? { executablePath: packagedApp } : {}),
    args: [
      ...electronLaunchArgs(process.platform),
      `--user-data-dir=${userData}`,
      ...(packagedApp ? [] : [mainPath]),
    ],
    env: electronLaunchEnv(process.env),
  });

/** The app's window once its shell or its picker is on screen. */
async function firstView(app) {
  const win = await app.firstWindow();
  await win.waitForLoadState('domcontentloaded');
  await win.waitForSelector('.gate, .sidebar', { timeout: 30_000 });
  return win;
}

const toolkit = PRODUCTS.vespasian;
const firstScreen = getScreen(toolkit, toolkit.screens[0].id).title;

let app = await launch();
try {
  // A first launch: nothing is chosen, so there is only the picker, listing every toolkit.
  let win = await firstView(app);
  assert.equal(await win.title(), APP_NAME, 'a first launch is titled after the app alone');
  assert.equal(await win.locator('.sidebar').count(), 0, 'the shell must wait for a choice');
  const offered = await win.locator('.picker-item strong').allTextContents();
  assert.deepEqual(offered, Object.values(PRODUCTS).map((p) => p.displayName));

  // Choosing one reloads the window into that toolkit's shell: its screens in the nav, and
  // either its first screen (a project was found) or the "Open a <toolkit> project" gate.
  await win.getByRole('button', { name: toolkit.displayName }).click();
  await win.waitForSelector('.sidebar', { timeout: 30_000 });
  assert.equal(((await win.textContent('.brand')) ?? '').trim(), APP_NAME);
  assert.equal(((await win.textContent('.toolkit-name')) ?? '').trim(), toolkit.displayName);
  assert.equal(await win.title(), `${APP_NAME} · ${toolkit.displayName}`);
  assert.deepEqual(
    await win.locator('.nav-item').allTextContents(),
    toolkit.screens.map((s) => s.navLabel),
  );
  // The content area, not the whole window: the sidebar always names every screen.
  const content = (await win.textContent('.content')) ?? '';
  assert.ok(
    content.includes(`Open a ${toolkit.displayName} project`) || content.includes(firstScreen),
    `expected the project gate or the first screen (${firstScreen}), got: ${content.slice(0, 120)}`,
  );

  // The choice is saved, so the next launch opens straight into the same toolkit.
  await app.close();
  const saved = JSON.parse(await readFile(join(userData, 'trajan-settings.json'), 'utf8'));
  assert.equal(saved.productId, toolkit.id);
  app = await launch();
  win = await firstView(app);
  assert.equal(((await win.textContent('.toolkit-name')) ?? '').trim(), toolkit.displayName);

  // "Change…" brings the picker back with the toolkit in use marked, and Cancel leaves it.
  // The shell stays mounted underneath, so a running task's output is still there on Cancel.
  await win.locator('.toolkit-info .link-btn').click();
  assert.equal(((await win.textContent('.picker-item.current strong')) ?? '').trim(), toolkit.displayName);
  assert.equal(await win.locator('.sidebar').count(), 1, 'opening the picker must not unmount the shell');
  assert.equal(await win.locator('.sidebar').isVisible(), false, 'the picker covers the shell');
  await win.getByRole('button', { name: 'Cancel' }).click();
  await win.waitForSelector('.sidebar');

  console.log(`smoke: first launch showed the picker, ${toolkit.displayName} opened, and the choice was remembered`);
} finally {
  await app.close();
  await rm(userData, { recursive: true, force: true });
}
