# Trajan

One desktop app, with one installer per operating system, for the PMDS Claude Code toolkits:

- [Flavian](https://github.com/PMDevSolutions/Flavian), WordPress development
- [Aurelius](https://github.com/PMDevSolutions/Aurelius), React apps
- [Vespasian](https://github.com/PMDevSolutions/Vespasian), Wix Studio sites
- [Nerva](https://github.com/PMDevSolutions/Nerva), APIs and backends
- [Claudius](https://github.com/PMDevSolutions/Claudius), a chat widget that answers with Claude

Named after Emperor Trajan, like its siblings are named after theirs.

## Status

**Not released yet.** The code is here as of 2026-12-25: the Electron and React desktop app moved
from Flavian's `packages/gui` with its history. The app asks which toolkit to work with when it
first starts, and remembers the answer and each toolkit's project folder.

| Step | State |
| --- | --- |
| One manifest contract for Flavian, Aurelius and Vespasian | Done ([Flavian #196](https://github.com/PMDevSolutions/Flavian/pull/196)) |
| Vespasian's Wix-site screen in the shared engine | Done ([Flavian #238](https://github.com/PMDevSolutions/Flavian/pull/238)) |
| Aurelius's additions and a generic step runner | Done (Flavian #239 to #245) |
| Product-neutral transport and build identity | Done ([Flavian #246](https://github.com/PMDevSolutions/Flavian/pull/246)) |
| The engine moves to this repository | Done |
| Aurelius and Vespasian adopt it and delete their copies | To do ([#4](https://github.com/PMDevSolutions/Trajan/issues/4), [Vespasian #40](https://github.com/PMDevSolutions/Vespasian/issues/40)) |
| Choosing a toolkit at run time | Done ([#3](https://github.com/PMDevSolutions/Trajan/issues/3)) |
| Starting a new project from a template | To do ([#3](https://github.com/PMDevSolutions/Trajan/issues/3)) |
| Nerva and Claudius manifests | To do ([#5](https://github.com/PMDevSolutions/Trajan/issues/5), [#6](https://github.com/PMDevSolutions/Trajan/issues/6)) |

## Working on it

You need Node 22.12 or newer and pnpm 9 (`corepack enable` provides it).

```bash
pnpm install
pnpm dev          # run the app from source
pnpm lint
pnpm typecheck
pnpm test         # unit tests; no window is opened
pnpm build && pnpm smoke   # launch the built app once and check it reaches its first view
pnpm package      # build an installer for this machine into dist/
```

## Installers and releases

`.github/workflows/installers.yml` builds a Windows installer, two macOS disk images (Apple
silicon and Intel) and a Linux AppImage. It runs as a dry run on pull requests that touch the
packaging, and by hand:

```bash
gh workflow run installers.yml                  # build only; installers are kept as artifacts
gh workflow run installers.yml -f tag=v0.1.0    # build, then attach to the DRAFT release v0.1.0
```

Releases here are immutable once published, so the order is: set the version in `package.json`,
create a draft release for `v<version>`, let the workflow attach the installers, check them,
publish the draft by hand. The workflow never publishes. It builds the tag's commit when the tag
exists, and otherwise whatever the draft release targets.

The builds are unsigned. Windows shows a SmartScreen warning (More info, then Run anyway), and
macOS refuses the app until it is allowed under System Settings, Privacy & Security.

The app works on a toolkit project that is already on disk (a Flavian, Aurelius or Vespasian
checkout): it finds one from the folder it is started in, or asks for the folder.

One test runs the app against Flavian's real setup scripts. It is skipped unless
`FLAVIAN_CHECKOUT` names a Flavian checkout; CI always runs it, against a pinned Flavian release.

- How the engine, the product manifests and the panels fit together:
  [`docs/GUI-PLATFORM.md`](docs/GUI-PLATFORM.md)
- The epic: [#1](https://github.com/PMDevSolutions/Trajan/issues/1). The engine work:
  [#2](https://github.com/PMDevSolutions/Trajan/issues/2), with its
  [design](https://github.com/PMDevSolutions/Flavian/blob/main/docs/plans/2026-11-08-trajan-engine-reconciliation-design.md)
  and [plan](https://github.com/PMDevSolutions/Flavian/blob/main/docs/plans/2026-11-08-trajan-engine-reconciliation-plan.md)
  in Flavian.
- [Every open issue](https://github.com/PMDevSolutions/Trajan/issues)

## If you want the desktop app today

Flavian and Aurelius attach installers of their own builds to their releases (an AppImage, two DMGs and
a Windows installer each):

- [Flavian releases](https://github.com/PMDevSolutions/Flavian/releases)
- [Aurelius releases](https://github.com/PMDevSolutions/Aurelius/releases)

The builds are unsigned, so Windows and macOS warn on first launch.

## License

[MIT](LICENSE)
