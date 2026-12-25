/**
 * Which toolkit the app is showing, and what it remembers about each one. Pure: no Electron
 * here, so the rules can be tested (tests/main/product-selection.test.mts). main/settings.ts
 * reads and writes the file; main/ipc/register-handlers.ts applies a change.
 */
import { PRODUCTS, isProductId } from '../shared/product';
import type { ProductManifest } from '../shared/product/manifest';
import type { TaskSnapshot } from '../shared/types/task';

export interface Settings {
  /** Id of the toolkit chosen last. Absent until the user chooses one. */
  productId?: string;
  /** The last valid project folder of each toolkit, keyed by toolkit id. */
  projects?: Record<string, string>;
}

/** Mutable holder for the toolkit in use; null until the user chooses one. */
export interface ProductContext {
  current: ProductManifest | null;
}

/** The toolkit the settings name, or null when they name none this build has. */
export function chosenProduct(settings: Settings): ProductManifest | null {
  return isProductId(settings.productId) ? PRODUCTS[settings.productId] : null;
}

/** The toolkit in use, for a handler that cannot work without one. */
export function requireProduct(context: ProductContext): ProductManifest {
  if (!context.current) throw new Error('Choose a toolkit first.');
  return context.current;
}

/** The settings with another toolkit chosen. */
export function withProduct(settings: Settings, productId: string): Settings {
  return { ...settings, productId };
}

/** The settings with a toolkit's project folder remembered. */
export function withProject(settings: Settings, productId: string, root: string): Settings {
  return { ...settings, projects: { ...settings.projects, [productId]: root } };
}

/** The project folder remembered for a toolkit, if any. */
export function savedProjectRoot(settings: Settings, productId: string): string | undefined {
  const projects = settings.projects ?? {};
  return Object.hasOwn(projects, productId) ? projects[productId] : undefined;
}

/**
 * Why the toolkit cannot change right now, or null when it can. A running task belongs to the
 * toolkit and project it started in, and the window that shows its output is about to reload.
 */
export function switchRefusal(tasks: readonly TaskSnapshot[]): string | null {
  const busy = tasks.some((t) => t.state === 'pending' || t.state === 'running');
  return busy ? 'A task is still running. Wait for it to finish, or cancel it, before changing toolkit.' : null;
}
