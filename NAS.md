# NAS distribution

The reference contract is [APPS.md](APPS.md). The permanent identity of the app is
`nas-picture-manager`, declared in `nas-app.json`.

## Build and package

On Linux, with Node/pnpm (versions given in `package.json`), Rust and GNU tar:

```bash
pnpm install
pnpm run nas:package
pnpm run nas:test
```

The build compiles the frontend and the Axum backend: the NAS needs no Node to run the app. The
binary requires a Linux system compatible with the architecture and the libraries of the build
machine. The CI release uses Ubuntu 22.04 x64; for ARM64, run the build on Linux ARM64. The test on
the target NAS also checks that the binary actually starts on that system.

Output on x64:

```text
release-assets/nas-picture-manager-<version>-linux-x64.tar.gz
release-assets/nas-picture-manager-<version>-linux-x64.tar.gz.sha256

Content of the archive:
nas-app.json
bin/nas-picture-manager-axum
icon.svg
dist/index.html
dist/assets/...
```

`pnpm run nas:package` builds the UI into `dist/axum/` and the backend from `backend/Cargo.toml`,
and assembles the frontend bundle as `dist/` in the archive. `pnpm run nas:test` checks
installability, API and version on the Unix socket from a directory outside the checkout.

Packaging and package checks come from `nas-base-app` (`@valeriogc/nas-base-app`), as in the
other applications, with the Cargo manifest of the single crate. The versions of package.json, NAS manifest, Cargo and Sonar must
match. The pipeline produces only the Linux NAS package and its checksum.

## Execution and catalogue

The launcher extracts the package into `/var/lib/nas-os/apps/nas-picture-manager/`. The executable
listens on the Unix socket passed with `--listen <path>`, or through `NAS_APP_SOCKET` when the
argument is missing. `--listen` takes precedence. In this mode no TCP port is opened and `PORT` is
ignored. UI and assets stay at the root of the origin (`/`, `/assets/...`), with the API on the
existing paths.

The socket is required in development too: `pnpm run backend:dev` sets it up in a temporary
directory. Without `--listen` or `NAS_APP_SOCKET` the process refuses to start. `NAS_UI_DIR` can
replace the frontend directory (prefer an absolute path). Normally the assets are resolved relative
to the executable: the process also works from a different directory. SIGINT and SIGTERM close the
server, letting the requests in progress finish, and remove the socket the process created. At
start an inactive socket is removed; an active socket, a regular file or a link are preserved and
the start fails. A `--listen` argument without a path, or an empty path, is an error.

The catalogue belongs to the launcher: the app does not change it. Inside the launcher, **Open
file** and **Ctrl+O** ask for the `file-picker` provider of Explorer (`nas-file-manager`), with
multiple selection and a filter for the supported images. The picker browses and searches the NAS
volumes Explorer can reach; it returns logical paths and authenticated download URLs. Without the
provider installed the app shows an error and keeps the current image. In standalone mode the local
picker of the browser remains; dragging from the computer remains available. A link
`?path=%2F...` loads the image from the authenticated download endpoint of Explorer. Picture Manager
does not browse NAS folders directly, so `permissions.paths` and `provides` are empty.

The Unix transport lets the proxy of the launcher reach the app directly. Managing the process and
its start remains the launcher's job.

## Theme, language and shell notifications

The frontend includes the `postMessage` protocol of APPS.md. Inside a frame it sends
`{ nas: 1, type: 'ready' }` to the parent on its own origin, even without a referrer. The messages
`{ nas: 1, type: 'context', context: { theme, accent, locale, palette } }` update theme, accent,
palette and language even after opening; `accent: ''` restores the colour of the theme. Only valid
messages from the parent window, with the same origin as the application, are accepted. Every role
of the palette updates the matching `--nas-*` token; missing roles or invalid colours remove the
override.

Starting the download of an exported copy sends a `notify` notification to that exact origin. The
shell API is never called from the browser. In standalone mode the `theme` and `lang` URL
parameters remain available.

## Installability test

`pnpm run nas:test` runs `nas-base-app smoke` on the package of the current version. It checks the
checksum, the manifest, the icon and the executable, starts the binary on a temporary socket and
verifies the interface, the API and the absence of TCP ports. The options are described in
`scripts/README.md` of nas-base-app and by `nas-base-app test-package --help`.

## Quality gate and release

`pnpm run release:check` checks versions and changelog. `pnpm run release:test` runs formatting,
lint, type check, unit, component, script and E2E tests, the Rust checks, the build of the package
and the smoke test. `pnpm run release:merge -- --dry-run` computes the version without changes; the
normal mode updates metadata and changelog, realigns the npm lock, repeats the quality gate, creates
the release commit, merges into `main` and pushes branch and tag. The tag starts the NAS pipeline;
the CI of the pull requests runs the same quality gate. The tests of the procedure simulate the
commands, without changing a repository or publishing a release.
