# Lucent offline reliability verification — November 29, 2026

Historical checkpoint at `16a8d12`. For current setlists, presentation editing, Docker and rebuilt artifacts, see [the follow-up verification report](LOCAL-SERVICE-VERIFICATION-2026-11-29.md).

Work resumed in a new authorized writable checkout at `/Users/michaelshepherd/Documents/ChatGPT/ATI/LucentWorship`, on `forge/local-first-reliability-20261115`, starting from `b80421304a1e172941b25025a656c7765cf68686`. Local Git history identifies the final implementation commit. No push, deployment, merge, backend change, setup SQL, real song content, or cloud credentials were used.

## Reproduced and fixed

1. **False readiness after cache eviction.** Real Chrome still reported installed files after Cache Storage was deleted and the preparation button was pressed again. Registration alone was the old success condition. Checks now ask the active worker to verify every required file against its build's SHA-256 bytes, then read all local document collections. Checks repeat while visible and on focus/resume. Missing files, missing data and empty libraries report recovery actions. Preparation repairs missing/corrupt files without accepting another build's bytes.
2. **Wrong installed entry.** The old manifest started at `/`, selecting the Supabase-backed app. The new local manifest has identity and entry `/local-library` plus cached 192/512 icons. Real Chrome installed-app launch was tested in a temporary profile with the server stopped. Existing cloud-installed icons are not automatically converted; recreate them from the local entry.
3. **Recovery without any shell files.** A dead cache previously left a permanent text error even after the server returned. Missing-file navigation now renders a recovery link. Exact matching files can be refetched from the local server; `/local-library?recover=1` can load the current server entry without deleting data. Newer-build bytes cannot silently replace old cached files. Pending updates instruct the operator to finish rehearsal and close Lucent windows before activation.
4. **Build output correctness.** Vite rewrites lazy-preload metadata after normal bundle hooks. Hashing earlier produced a digest for pre-rewrite JavaScript. The worker now builds after those rewrites, and every production build independently checks the final emitted bytes against its worker integrity map. Ten required launch files are covered.
5. **Audience health gaps.** A successfully requested window could wait forever without its first acknowledgment. New health tracking bounds first acknowledgment, rejects unknown/repeated/late acknowledgments, resets proof on reopening, and detects a closed popup. A thrown send failure stays visible until a newly sent update is acknowledged. Current text and blank state remain the only audience payload. Operator previews/upcoming cues remain separate.
6. **Backup size mismatch.** A library could exceed the full-file 16 MiB or 10,000-record limit. Export now partitions one consistent snapshot into bounded parts; inspection requires one complete set and restore commits it atomically into an empty library. Explicit per-file download links avoid relying on automatic multiple-download permission. The single-document save limit now includes the generated identity, matching restore's 2 MiB limit. No save or restore silently overwrites another revision.

## Proven scenarios

The saved JSON reports and text logs in `evidence/` are the detailed evidence. Test fixtures contain synthetic text only.

| Scenario | Result / scope |
| --- | --- |
| Node regression suite | 152 passed; includes exact 16 MiB input boundary, near/beyond-limit partitioning, incomplete/mixed/duplicate parts, rollback, identity-inclusive document limit, delayed audience ACKs, existing import/autosave/concurrent-edit regressions |
| Existing full project typecheck | Passed |
| Production build | Passed; final ten-file shell integrity check passed |
| Full lint | Eight pre-existing unused-import errors in unchanged files; see `evidence/lint.txt`. Lint is not a passing gate |
| Active local editor | Real Chrome save/reload, arrangement order, two-tab conflict, retained draft, save-as-new recovery passed |
| Active PresentationBuilder | Actual component selected by `/presentations/:id`, rendered with a test-only persistence adapter: ordered/coalesced writes, failed-save pause, retained draft, guarded navigation and explicit recovery passed. This is not live cloud/auth integration |
| Browser offline launch | Prepare, server stop, new-tab opening, refresh, saved song and separate audience rehearsal passed without external requests |
| Cache eviction / corruption | Whole cache and one corrupted asset detected; same-build repair passed. With server stopped, no readiness claim, failed repair and explicit recovery page passed |
| Data eviction | Deleted isolated IndexedDB invalidated data checks; reopening reported zero documents and backup recovery |
| Worker upgrade | Saved branch's actual worker remained active with the new worker waiting; UI gave close/reopen instructions; new worker activated after old client closed |
| Audience | Updates, blanked navigation, operator-only cues, missing first ACK, window close/reopen, audience refresh, interrupted transport, stale blanking and fresh-handshake recovery passed in real Chrome |
| Large backup in browser | Nine synthetic documents totaling over 16 MiB downloaded as two bounded files; incomplete selection refused; complete reversed-order set restored into real IndexedDB with revisions/archive state; populated restore refused |
| Installed browser app | Temporary Chrome installation launched standalone at `/local-library` with local server stopped; saved song and refresh passed; test installation removed. Launch used Chrome's installed-app protocol, not a physical OS-icon click |
| macOS desktop package | Apple Silicon `.app` and ZIP built. Actual packaged executable launched, saved, quit/relaunched with persisted data, opened separate audience, blanked/revealed and downloaded backup in an isolated profile. Runtime restricts requests to its bundled loopback origin |

## Reproduce launch and verification

Browser preparation:

```sh
cd /Users/michaelshepherd/Documents/ChatGPT/ATI/LucentWorship
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4179 --strictPort
```

Open `http://127.0.0.1:4179/local-library`, save synthetic content, choose Prepare offline launch, and wait for verified files plus the expected saved-document count. Stop preview, then reopen and refresh that exact entry. Rehearse and open the audience window. Project only that audience window. On missing cache, restart the same server and use the displayed recovery action. Keep the same scheme, hostname and port; storage belongs to the origin.

Automated rehearsals after a build (each uses its own synthetic profile and port):

```sh
npm test
npm run typecheck
npm run test:browser
npm run test:backup-browser
npm run test:active-builder
npm run test:update-browser
npm run test:installed-entry
npm run desktop:package
npm run test:desktop
```

The browser tests use the locked Playwright dependency and installed Google Chrome on this Mac. `CHROME_PATH` can select another executable, but that does not establish another OS/browser as verified. `PLAYWRIGHT_PATH` optionally selects a tooling-provided library. `test:installed-entry` launches an isolated visible Chrome profile, temporarily installs the test PWA, then uninstalls it. It does not restart or modify the user's ordinary Chrome session. `test:desktop` targets the generated macOS arm64 executable by default; `LUCENT_EXECUTABLE` can select an explicit packaged executable.

Desktop launch: extract `release/Lucent Worship Local-darwin-arm64.zip` and open `Lucent Worship Local.app`. The package starts its own server and local entry; Node, a manually running preview server and Supabase credentials are unnecessary at runtime. Fixed port 47831 keeps the origin stable. If another program owns it, the app reports a startup failure instead of silently moving the library to another origin. Browser and desktop libraries are separate; transfer with inspected backups.

## Distribution paths and open checks

- **macOS arm64:** local app bundle and ZIP proven as described. Signing, notarization, quarantine/Gatekeeper behavior after a real download, installer UX, automatic updates and distribution hosting remain open. This is an unsigned local preview, not a release-ready installer.
- **Desktop Windows, Linux and Intel Mac:** not built or run. Run the same packaging step on each supported target, then independently verify persistence, audience lifecycle, startup failure handling, downloads and OS installation/signing behavior. A bundle generated for one OS does not establish the others.
- **Browser:** desktop Chrome local/installed paths proven. Safari, Firefox, full browser restart and device restart are unverified. Cache/data eviction remain possible after any check; backups are required for recovery of erased data.
- **Mobile:** no physical iOS/Android installation or popup lifecycle was tested. A practical hosted path needs the same built local entry over trusted HTTPS, stable origin, tested storage/eviction behavior and OS-specific install/launch tests. LAN HTTP on another device is not equivalent to secure localhost. Same-device BroadcastChannel is not cross-device remote control.
- **Docker:** Docker is absent on this Mac; no container was built or run. A future image should build `dist` without cloud credentials and serve `/local-library` and `/local-audience` through an SPA-aware static server with `/` directed to the local entry, stable asset paths and a stable external origin. Rehearse the real image, volume/backup strategy, restart and HTTPS path before claiming container support. Browser IndexedDB belongs to clients, not a container volume. Optional self-hosted sync is a separate unimplemented integration here.
- **Physical presentation:** no second physical display/projector, display disconnection, fullscreen transitions, sleep/wake, device restart, long service soak or measured frame latency was verified. Window acknowledgments prove accepted transport messages, not painted projector frames; OS/browser scheduling can delay timeout blanking.
- **Product coverage:** this is the existing local song/draft text rehearsal path. Local media bytes, full local setlist/presentation editing and optional sync are not added by this change. Existing cloud routes remain cloud-backed; the older PresentationEditor is not the routed builder. The active builder's queue was preserved and exercised using synthetic persistence.
- **Backend:** legacy SQL remains untouched; broad policies and deployed status are unresolved. No assumption of safe deployed policies or self-hosted sync readiness is made.

## Rollback and data safety

The fixes are local Git changes/commits on the existing branch; nothing was published. Preserve a complete inspected backup before reverting or replacing builds. Single-file version-1 backups still restore. Version-2 multipart backups require this updated importer, so do not rely on an older build to restore them. A previous app build may require reconnecting and preparing its matching offline shell. Never clear site data as a routine update or repair step; it can erase the only local library.

This evidence does not establish release readiness.

Implementation API references: [Electron security guidance](https://www.electronjs.org/docs/latest/tutorial/security), [Electron window creation](https://www.electronjs.org/docs/latest/api/window-open/), and [Chrome installed-app test protocol](https://chromedevtools.github.io/devtools-protocol/tot/PWA/). Actual observed versions are recorded in the evidence JSON; the tested environment used Chrome 158.0.8127.38, Playwright 1.65.1, Electron 45.5.0 and Node v26.5.1 on macOS arm64. Changed UI files passed their focused lint check; the eight aggregate lint failures were confirmed to be in files identical to the base SHA.
