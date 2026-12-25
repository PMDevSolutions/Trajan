/**
 * The toolkit this page is showing. The main process holds the choice and the preload bridge
 * hands it over before any module here loads (`window.gui.productId`), so the panels can read
 * their manifest as plain module constants. Choosing another toolkit reloads the page.
 */
import { DEFAULT_PRODUCT_ID, PRODUCTS, isProductId } from '../shared/product';
import type { ProductManifest } from '../shared/product/manifest';

// globalThis, not window: unit tests load panels under Node, where there is no bridge.
const fromBridge = (globalThis as { gui?: { productId?: unknown } }).gui?.productId;

/** Id of the toolkit the user chose, or null when none is chosen yet (a first launch). */
export const chosenProductId: string | null = isProductId(fromBridge) ? fromBridge : null;

/**
 * The manifest the panels render. With no toolkit chosen it is the default one, only so that
 * the panel modules can load: the shell shows the picker and none of them.
 */
export const activeManifest: ProductManifest = PRODUCTS[chosenProductId ?? DEFAULT_PRODUCT_ID];
