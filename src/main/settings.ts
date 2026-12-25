import { app } from 'electron';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import type { Settings } from './product-selection';

export type { Settings };

function settingsPath(): string {
  return join(app.getPath('userData'), 'trajan-settings.json');
}

/** Load persisted settings (empty object if none / unreadable). */
export async function loadSettings(): Promise<Settings> {
  try {
    const parsed: unknown = JSON.parse(await fs.readFile(settingsPath(), 'utf8'));
    return parsed !== null && typeof parsed === 'object' ? (parsed as Settings) : {};
  } catch {
    return {};
  }
}

/** Persist settings (best-effort; failures are non-fatal). */
export async function saveSettings(settings: Settings): Promise<void> {
  try {
    await fs.writeFile(settingsPath(), JSON.stringify(settings, null, 2), 'utf8');
  } catch {
    /* best-effort */
  }
}

/** Read the settings, change them, write them back. */
export async function updateSettings(change: (settings: Settings) => Settings): Promise<void> {
  await saveSettings(change(await loadSettings()));
}
