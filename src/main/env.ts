import { app } from 'electron';
import type { ProductManifest } from '../shared/product/manifest';
import type { ProjectRef } from '../shared/types/project';
import { locateRepoRoot, validateRepoRoot } from '../core/project/locate-root';
import { savedProjectRoot } from './product-selection';
import { loadSettings } from './settings';

/**
 * Resolve the project to open for a toolkit, at startup or when the user changes toolkit:
 *   1. the project folder last used with this toolkit, if still valid;
 *   2. otherwise locate the repo by walking up from the app path
 *      and then the launch cwd.
 *
 * Detection criteria (markers, package name) come from the manifest, so this stays
 * generic. If none validate, an invalid ProjectRef is returned and the renderer shows
 * the "Open a <product> project" gate. The GUI always operates on a real, writable
 * project directory on disk — never the read-only app bundle.
 */
export async function resolveProject(manifest: ProductManifest): Promise<ProjectRef> {
  const { project } = manifest;
  const projectRoot = savedProjectRoot(await loadSettings(), manifest.id);
  if (projectRoot) {
    const saved = await validateRepoRoot(projectRoot, project);
    if (saved.valid) return saved;
  }
  const fromAppPath = await locateRepoRoot(app.getAppPath(), project);
  if (fromAppPath.valid) return fromAppPath;
  return locateRepoRoot(process.cwd(), project);
}
