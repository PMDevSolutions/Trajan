import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { APP_NAME } from '../../src/shared/product';

// electron-builder.cjs and package.json together decide what electron-builder names the
// packaged binaries (installers.yml runs it on all three platforms). These tests pin the parts
// of that config the names depend on, so a package build cannot silently regress (Flavian
// issue #168), and that the installer is named after the app, not after one of its toolkits.

interface BuilderConfig {
  appId?: string;
  productName?: string;
  executableName?: string;
  artifactName?: string;
  mac?: { identity?: string | null; hardenedRuntime?: boolean };
  linux?: { executableName?: string };
  appImage?: { executableArgs?: string[] };
}

const require = createRequire(import.meta.url);
const config = require('../../electron-builder.cjs') as BuilderConfig;
const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
  name: string;
  version: string;
};

test('the installer is the app the shell says it is: one build for every toolkit', () => {
  assert.equal(config.productName, APP_NAME);
  assert.equal(config.productName, 'Trajan');
  assert.equal(config.appId, 'net.pmds.trajan');
  assert.equal(config.linux?.executableName, 'trajan');
});

// One file per platform and architecture, each named for both, so the two macOS disk images
// cannot be confused and a download says what it is for.
test('every installer file name carries the version, the platform and the architecture', () => {
  assert.equal(config.artifactName, '${productName}-${version}-${os}-${arch}.${ext}');
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
});

// The Linux packager names the binary after linux.executableName, then the top-level
// executableName, and otherwise after the package name with path separators stripped and
// lowercased (app-builder-lib/src/linuxPackager.ts): a scoped "@flavian/gui" becomes "@flaviangui".
function linuxExecutableName(): string {
  const explicit = config.linux?.executableName ?? config.executableName;
  return explicit ?? pkg.name.replace(/[/\\]/g, '').toLowerCase();
}

// Since electron-builder 26.8 the AppImage builder embeds the executable name in its bash
// launcher and in file paths, so it refuses any other character
// (app-builder-lib/src/targets/appimage/appImageUtil.ts, validateCriticalPathString).
const APPIMAGE_SAFE_NAME = /^[\p{L}\p{N}._\- ]+$/u;

test('the Linux executable name passes the AppImage builder name check', () => {
  const name = linuxExecutableName();
  assert.match(
    name,
    APPIMAGE_SAFE_NAME,
    `electron-builder would refuse to build the AppImage for executable name "${name}"`,
  );
});

test('macOS and Windows keep productName, so the bundle is Trajan.app and Trajan.exe', () => {
  // A top-level executableName also renames the macOS bundle and the Windows exe
  // (app-builder-lib/src/appInfo.ts, productFilename); the Linux name belongs under linux:.
  assert.equal(config.executableName, undefined);
});

// Electron 42 segfaults on Wayland desktops (Ubuntu 26.04) unless Ozone is pinned to X11, and
// the pin only works as a real command-line argument (issue #190). For the packaged Linux app
// that argument has to come from the launcher electron-builder generates: appImage.executableArgs
// lands in the .desktop Exec line and in the AppImage's AppRun.
const appImageArgs = config.appImage?.executableArgs ?? [];

test('the packaged Linux app launches with Ozone pinned to X11', () => {
  assert.ok(
    appImageArgs.includes('--ozone-platform=x11'),
    `appImage.executableArgs is ${JSON.stringify(appImageArgs)}; expected it to carry --ozone-platform=x11`,
  );
});

// electron-builder adds --no-sandbox to the AppImage launcher on its own (an AppImage cannot ship a
// SUID chrome-sandbox) but drops that default as soon as executableArgs is set
// (app-builder-lib/src/targets/AppImageTarget.ts), so the pin must carry it explicitly.
test('pinning Ozone keeps the AppImage launcher\'s --no-sandbox default', () => {
  assert.ok(appImageArgs.includes('--no-sandbox'), `appImage.executableArgs is ${JSON.stringify(appImageArgs)}`);
});

// Apple silicon runs no unsigned code, and electron-builder signs nothing when it finds no
// certificate: it has no ad-hoc fallback (MacConfiguration.identity). Such an app is reported as
// "damaged" with no way to allow it. An ad-hoc signature ("-") needs no certificate. With it the
// hardened runtime must be off, or library validation stops the app from loading Electron.
test('the macOS app is ad-hoc signed, so it can run on Apple silicon without a certificate', () => {
  assert.equal(config.mac?.identity, '-');
  assert.equal(config.mac?.hardenedRuntime, false);
});
