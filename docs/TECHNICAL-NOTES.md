# Developer and build notes

For packaged downloads and normal use, start with the [README](../README.md) and [download guide](DOWNLOADS.md). These instructions are for contributors and self-hosting.

## Run from source

Use Node 24 or newer:

```sh
git clone https://github.com/michaelshep52/LucentWorship.git
cd LucentWorship
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4179 --strictPort
```

Open `http://127.0.0.1:4179/local-library`. This is the local-first route and needs no environment file or cloud credentials. The original `/` cloud route is separate; do not apply legacy setup SQL to run locally. Local launch does not migrate a cloud library.

The preview server is not the shared phone-control hub. For shared operation use the desktop app or Docker. Browser standalone offline use needs Prepare offline launch and verified cached resources on localhost/HTTPS; eviction requires repair. A plain HTTP LAN browser requires its host to stay running.

## Desktop builds

On Apple Silicon macOS:

```sh
npm run assistant:fetch
npm run desktop:package
```

Fetching the pinned model/runtime is a packaging-time step. Installed packages include their model and do not download it at startup. Current AI packaging is Apple Silicon only. To package without an assistant on another supported OS/CPU:

```sh
npm run desktop:package
```

Packaging defaults to the current OS and CPU. Cross-packaging is also possible with `node scripts/package-desktop.mjs --platform=win32 --arch=x64` after building; substitute `darwin`, `win32` or `linux` and `arm64` or `x64`. Creating DMGs requires macOS. Building an archive is separate from running it on the target OS.

Generated applications and archives are under ignored `release/`. The source is MIT licensed; dependencies, model and catalog retain their own licenses. Packaging regenerates [dependency notices](../THIRD-PARTY-NOTICES.md). Apps are unsigned; no signing identity or paid Apple membership is included.

For a local app rehearsal without making extra archive/disk-image copies, run `npm run build` followed by `node scripts/package-desktop.mjs --app-only`. The resulting application is the same bundled app; this option skips ZIP/DMG/tar creation. Native casting builds require Go 1.27.5 or newer; the download workflows pin that security update.

## Local Docker hub

```sh
export LUCENT_ALLOWED_HOSTS=192.168.1.20:8080
docker compose -f compose.yaml -f compose.lan.yaml up --build -d
docker compose exec lucent node server/setup-code.cjs
```

Replace the example with the host’s actual LAN address and port, then open `http://HOST-LAN-ADDRESS:8080/local-library` and pair. The LAN override requires this explicit host allowlist; it no longer accepts all hosts by default. A named volume retains documents/media/pairings; stopping the container keeps it. The default compose file binds loopback; the explicit LAN override binds all interfaces. Its HTTP connection is unencrypted: keep it on a private LAN without internet port forwarding, or configure [trusted HTTPS](SECURE-SELF-HOSTING.md). No inference model is bundled in Docker.

Receivers open `/local-display` and use separate read-only display credentials. Docker does not position native output windows. See [display setup](../DISPLAY-SETUP.md) and [hub implementation details](../MULTI-TV-LOCAL-HUB.md).

## Verify changes

```sh
npm audit --audit-level=high
npm test
npm run lint
npm run typecheck
npm run build
npm run test:library
npm run test:active-builder
npm run test:content-ai
```

The browser library rehearsal creates synthetic songs, Scripture-like text and countdowns, tests concurrent/failed saves, exports/restores a complete library and presents after stopping the test server. It uses a disposable browser context. On Mac it uses installed Chrome; on other systems install Playwright Chromium first. For WebKit, install that engine and set `LUCENT_BROWSER_ENGINE=webkit`; an alternative browser installation root can be set with `PLAYWRIGHT_BROWSERS_PATH`.

Native rehearsals require unoccupied hub ports 47831/47832 and isolated test profiles. Do not run them while a real service is operating. `scripts/rehearse-download.mjs` mounts/extracts the actual current-platform package and exercises its service restore, countdown/motion/song output, three-to-two display switch, shared blank/show and application quit/relaunch. Physical displays, casting and OS restart remain separate checks. AI model inference has its own `test:content-ai-desktop` and `test:assistant-desktop` rehearsals and is not proved by controlled browser AI responses.

Preview.13 packages disable the main-process inspector. Rehearsals requiring Playwright's Electron driver use `scripts/desktop-rehearsal.mjs`: it creates a temporary app copy, enables only that copy's inspector fuse, verifies all other fuses stayed unchanged, and removes the copy on close. It requires a temporary profile and never changes the source download. Do not distribute an inspection copy. `scripts/security-lockdown-desktop.mjs` separately runs the actual fused Mac package with its main inspector disabled, verifies rejected launch/environment overrides, phone/output boundaries, quit/relaunch and altered-startup-code rejection. Renderer CDP is used only with its isolated synthetic profile. These are different kinds of evidence and should remain labeled separately.

Builds finalize macOS ad-hoc signatures in a clean temporary directory because synced/file-provider folders may keep adding forbidden Finder metadata during signing. No OS protection, trust setting or quarantine attribute is disabled. The archive's embedded header hash and all fuse values are checked; extracted-download checks and release staging also reject missing hardening fuses. Windows/Linux settings are configured but require their own OS rehearsals; Linux does not support Electron embedded ASAR validation.

## Publish a preview

The [download workflow](../.github/workflows/downloads.yml) runs source checks, then native archive rehearsals on six OS/CPU runners and separate container health checks. It stages only successful native downloads, publishes the versioned preview and includes checksums plus platform verification JSON. Its publish job alone gets repository write permission.

For another preview, bump `distribution/version.json`, update the release notes and push to main (or run the workflow manually). A published version is never rebuilt in place; existing releases are skipped. Installed desktop apps offer newly published compatible versions on their next online check, not every source-only Git commit. Do not overwrite an existing release’s binaries under the same version. Historical verification reports describe their own checkpoints; use the release’s JSON/source commit and workflow run for its exact provenance.
