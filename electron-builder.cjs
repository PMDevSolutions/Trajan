// Packaging config. Build installers locally with:
//   pnpm package      (electron-vite build && electron-builder)
//
// The GUI operates on a project directory on disk: it locates the repo markers (or you point
// it at a folder) and writes themes, .env, and conversion output there. So the app bundle
// ships only the GUI itself; it deliberately does NOT embed the template or its scripts
// (those live in, and must stay writable in, the user's project).
//
// There is one build, named Trajan, for every toolkit: the user chooses the toolkit in the app
// (the picker), so nothing here names one. tests/packaging/electron-builder-config.test.mts
// checks productName against the name the shell shows (APP_NAME in src/shared/product).
module.exports = {
  appId: 'net.pmds.trajan',
  productName: 'Trajan',
  // One file per platform and architecture, each named for both: Trajan-0.1.0-mac-arm64.dmg,
  // Trajan-0.1.0-mac-x64.dmg, Trajan-0.1.0-win-x64.exe, Trajan-0.1.0-linux-x86_64.AppImage.
  // The default names leave the Intel disk image without an architecture.
  artifactName: '${productName}-${version}-${os}-${arch}.${ext}',
  directories: {
    output: 'dist',
    buildResources: 'build',
  },
  files: ['out/**'],
  asar: true,
  win: {
    target: 'nsis',
    // Unsigned local builds: skip the code-sign + exe-edit step so electron-builder
    // doesn't fetch the winCodeSign toolchain (whose archive holds macOS symlinks that
    // can't be extracted on Windows without Developer Mode / an elevated shell).
    signAndEditExecutable: false,
  },
  mac: {
    target: 'dmg',
    category: 'public.app-category.developer-tools',
    // Ad-hoc signature: no certificate, so macOS still warns on first launch, but Apple silicon
    // refuses to run code with no signature at all, and electron-builder does not fall back to
    // this by itself. The hardened runtime has to be off with it (library validation would
    // refuse Electron's own frameworks). With a real certificate, remove both lines.
    identity: '-',
    hardenedRuntime: false,
  },
  linux: {
    target: 'AppImage',
    // Named explicitly: electron-builder derives the default from the package name, and since
    // 26.8 it refuses one its AppImage path check dislikes (a scoped "@flavian/gui" became
    // "@flaviangui" and failed on the "@").
    // Set it here, under linux, so macOS and Windows keep productName (Trajan.app, Trajan.exe).
    executableName: 'trajan',
    category: 'Development',
  },
  appImage: {
    // electron-builder adds --no-sandbox to the AppImage launcher by default (an AppImage cannot ship a
    // SUID chrome-sandbox) and drops that default once executableArgs is set, so keep it here.
    // --ozone-platform=x11: Electron 42 segfaults at its first window on Wayland desktops (Ubuntu 26.04)
    // unless Ozone is pinned to X11, and the pin only works as a real command-line argument
    // (issue #190; the dev runner and the smoke test pass the same switch, see scripts/launch-flags.mjs).
    executableArgs: ['--no-sandbox', '--ozone-platform=x11'],
  },
};
