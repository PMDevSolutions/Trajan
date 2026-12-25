import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

/**
 * Render every screen of one toolkit the way the app does after the user chose it: the preload
 * bridge names the toolkit before any panel module loads, so this sets the bridge first and
 * imports the panels after. Each test file runs in its own process, so one file tests one toolkit.
 */
export async function renderEveryScreen(productId: string): Promise<Record<string, string>> {
  (globalThis as { gui?: unknown }).gui = { productId };
  const { activeManifest, chosenProductId } = await import('../../../src/renderer/active-product');
  if (chosenProductId !== productId) throw new Error(`expected ${productId}, got ${chosenProductId}`);
  const { SCREEN_PANELS } = await import('../../../src/renderer/screen-panels');
  return Object.fromEntries(
    activeManifest.screens.map((screen) => [
      screen.id,
      renderToStaticMarkup(createElement(SCREEN_PANELS[screen.id])),
    ]),
  );
}
