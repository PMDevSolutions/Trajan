/**
 * The product registry: every toolkit the app can show, and the typed lookups
 * (`getScreen`, `getStep`) the engine uses instead of hard-coding a toolkit's specifics.
 *
 * Which toolkit is showing is chosen by the user at run time (#3). The main process keeps
 * the choice (main/product-selection.ts, main/settings.ts); the renderer reads it from the
 * preload bridge (renderer/active-product.ts). Nothing in this folder knows the choice.
 *
 * ── Extension point ─────────────────────────────────────────────────────────────
 * Adding a product is:
 *   1. author src/shared/product/<product>.ts (another ProductManifest);
 *   2. register it in PRODUCTS below.
 * The picker lists it from then on. No engine/core/renderer change is required for screens
 * that already have a panel in renderer/screen-panels.tsx. The Aurelius and Vespasian
 * manifests are the forks' catalogs as of 2026-11-08.
 * ────────────────────────────────────────────────────────────────────────────────
 */
import { aureliusManifest } from './aurelius';
import { flavianManifest } from './flavian';
import { vespasianManifest } from './vespasian';
import type { ProductId, ProductManifest, ProductScreen, ProductStep, ScreenId } from './manifest';

export type { ProductManifest, ProductScreen, ProductStep, ScreenId, ProductId } from './manifest';

/** Every product the engine knows how to render, keyed by its ProductId. */
export const PRODUCTS: Readonly<Record<string, ProductManifest>> = {
  flavian: flavianManifest,
  aurelius: aureliusManifest,
  vespasian: vespasianManifest,
};

/** The app's own name: the window, the sidebar brand and the picker show it. */
export const APP_NAME = 'Trajan';

/**
 * The manifest panels load against while no toolkit is chosen (a first launch, a unit test).
 * The shell shows only the picker then, so nothing of it reaches the user.
 */
export const DEFAULT_PRODUCT_ID: ProductId = 'flavian';

/** Whether `id` names a registered toolkit. */
export function isProductId(id: unknown): id is string {
  return typeof id === 'string' && Object.hasOwn(PRODUCTS, id);
}

/** Look up a screen by id (throws on a misconfigured manifest — a programming error). */
export function getScreen(manifest: ProductManifest, id: ScreenId): ProductScreen {
  const screen = manifest.screens.find((s) => s.id === id);
  if (!screen) throw new Error(`Product "${manifest.id}" has no "${id}" screen.`);
  return screen;
}

/** Look up a step within a screen by id (throws if absent). */
export function getStep(screen: ProductScreen, id: string): ProductStep {
  const step = screen.steps.find((s) => s.id === id);
  if (!step) throw new Error(`Screen "${screen.id}" has no "${id}" step.`);
  return step;
}

/** Whether a product has this step: for a panel that offers an action of another screen. */
export function hasStep(manifest: ProductManifest, screenId: ScreenId, stepId: string): boolean {
  return manifest.screens.some((s) => s.id === screenId && s.steps.some((step) => step.id === stepId));
}

/** The sole step of a single-operation screen (prereq, wizard). */
export function soleStep(manifest: ProductManifest, screenId: ScreenId): ProductStep {
  const screen = getScreen(manifest, screenId);
  const step = screen.steps[0];
  if (!step) throw new Error(`Screen "${screenId}" has no steps.`);
  return step;
}

/**
 * The repo-relative directory the init wizard imports its resolver/apply from.
 * Read from the wizard step's `module` command so the path lives only in the manifest.
 */
export function initModuleDir(manifest: ProductManifest): string {
  const { command } = soleStep(manifest, 'wizard');
  if (command.exec !== 'module') {
    throw new Error(`Product "${manifest.id}" wizard step is not a 'module' command.`);
  }
  return command.module;
}

/**
 * Whether the in-app init form (InitInput) fits this product's init module. The form collects
 * Flavian's answers, and `themeStarters` marks a module that takes them. Another product's
 * apply() must never run with them: Vespasian's rebuilds `.env` from the answers it is given, so
 * the project's Wix credentials would be blanked.
 */
export function supportsInitForm(manifest: ProductManifest): boolean {
  const starters = getScreen(manifest, 'wizard').extras?.themeStarters ?? [];
  return soleStep(manifest, 'wizard').command.exec === 'module' && starters.length > 0;
}
