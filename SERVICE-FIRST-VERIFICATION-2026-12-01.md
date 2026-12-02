# One clear service-to-presenter workflow

December 1, 2026 · `forge/local-first-reliability-20261115` · continues `29a31d0159f590a512be1105e15ae20b622f0299`. This report accompanies the local commit. No publication, deployment, main merge, cloud/backend or setup SQL changes.

## User-facing behavior

Lucent now opens in **Services**. A service is the complete saved running order that its presenter will run. **Songs** and **Slide decks** sit together under **Content library** as reusable ingredients. Existing saved setlists are the same stored documents, now called services in the interface; no collection, identity or schema was renamed or migrated.

The service builder shows **What the presenter will show**: its title, item/cue count, complete ordered slide overview, and routing to audience displays 1/2 plus optional chord display 3. It remembers the explicitly selected service on this device; when no remembered service is available it selects the most recently updated saved service. Explicit New service is respected during later refreshes and incoming changes. Choosing content in the library never silently changes a prepared service snapshot.

The primary path is **Services → Open presenter → Go Live → Show slide**. Open presenter selects the saved service and exposes its operating controls; it does not broadcast or reveal content automatically. Go Live starts the paired hub broadcast black; Show slide reveals the selected cue. Private thumbnail browsing still requires Send to displays before the audience changes. A standalone deck offers **Rehearse deck** as a secondary library action. Live operation saves the whole queue using **Save live service**, and returns through **Back to editing**.

Saving/importing/backup formats, paired chord data, owned offline backgrounds, two-/three-display setup, shared controls, concurrent edit protections and explicit source-snapshot updates are retained. An already-open default Services workspace now refreshes after a successful document restore. A restored document is immediately listed without switching tabs or reloading. Failed/overwriting restores emit no successful restore event.

The real Mac's eight saved documents and three media files are retained. Its demo had been intentionally blanked before this update. The updated app is left on Services with Lucent Paired Media Demo selected and phone access enabled; three output windows are open and remain black until the operator opens the presenter and explicitly starts/shows it. Existing pairing is retained; startup remembering remains off. Refresh the phone page at the host's current address (`http://192.168.1.51:47832/local-library` on this session) to load the new navigation. A listening address is not proof of physical phone reachability.

## Verified checks

- **206 unit tests passed**, no failures: `evidence/service-first-tests.txt`. Includes a new restore notification/non-overwrite contract check and all existing save, conflict, chord, media and hub tests.
- Lint, typecheck and production build passed: `evidence/service-first-{lint,typecheck,build}.txt`. Final offline shell verifies 15 assets.
- Nine end-to-end checks passed in **Chrome and WebKit**: `evidence/service-first-browser-chromium.json` and `service-first-browser-webkit.json`. They exercise the actual default Services route, content-library purpose, exact prepared running order, private preview/send behavior, light/dark layouts at 1440/820/390 widths without horizontal overflow, remembered selection with multiple services, New service/refresh behavior, actual server stopped, refresh/reopen and separate offline audience output. No cloud credentials, external requests or browser errors.
- Full browser service regression passed: `evidence/service-browser-results.json`. Failed saves retain edits, source imports/snapshots stay detached, competing editors reject stale changes and retain recovery copies, archived source updates fail safely, backup restore appears in the default workspace, and the full service runs after server loss.
- Operator regression passed all 18 checks: `evidence/operator-layout-results.json`. Shared two-lyric/one-chord routing, private preview, keyboard/scroll/layout behavior, live queue saving/reopening, failed-save recovery and connection loss remain intact.
- The core browser rehearsal passed before the final restore-notification patch: `evidence/browser-results.json`. Preparation, local manifest, two-tab edit recovery, audience acknowledgment failure/recovery, cache eviction/corruption, stopped-server refresh/reopening and database-loss recovery were tested. Its synthetic song now supplies the required matching chords. The final service-first and full-service checks separately cover the final build and stopped-server/restore behavior.
- The Chrome media regression passed 14 checks before that restore-notification patch: `evidence/media-browser-chromium.json`, including complete service/library packages, deleted original files, owned image/video bytes, transfer/loading status, offline playback and missing-media readiness.
- Rebuilt **Apple Silicon Mac** passed the five actual native-window checks in `evidence/two-display-desktop-macos-arm64.json`: full service import, lyric/chord routing, two-/three-window switching without cue resets, absent-third optional status, controller chord preview, and quit/relaunch with a separate lyrics-only audience. UI selectors and fixture entry steps were updated for the real default route and names.
- The final Mac bundle matches source and all 15 built launch assets: `evidence/service-first-mac-artifact.json`. Local archive integrity and current checksums are recorded under `evidence/service-first-mac-*-integrity.txt` and `evidence/download-artifacts.json`.

Generated responsive screenshots are under `evidence/service-first-{chromium,webkit}-{light,dark}-{1440,820,390}.png` (ignored generated files). The light desktop result was visually inspected. A WebKit assertion initially raced the loading state; the harness now waits for an existing, enabled editor before inspecting selection. The default-workspace restore failure was reproduced and fixed in the product: restore now emits its specific committed change event, which refreshes the open service builder without overwriting a draft.

## Reproduce and limits

```sh
npm test
npm run lint
npm run typecheck
npm run build
node scripts/service-first-browser.mjs
PLAYWRIGHT_BROWSERS_PATH=release/test-browsers LUCENT_BROWSER_ENGINE=webkit node scripts/service-first-browser.mjs
node scripts/service-browser.mjs
node scripts/operator-layout-browser.mjs
node scripts/browser-rehearsal.mjs
node scripts/media-browser.mjs
node scripts/package-desktop.mjs --platform=darwin --arch=arm64
node scripts/two-display-desktop.mjs
```

Use an installed compatible WebKit runtime if `release/test-browsers` is absent. Do not rebuild `dist` during a browser rehearsal. Complete the paired-song fixture-producing browser test (`node scripts/chord-pairs-browser.mjs`) before a first native run if `release/chord-pairs-service.lucent.zip` is absent. Tests use disposable profiles and original synthetic text/media, never the user's documents.

Source launch: `npm run preview -- --host 127.0.0.1 --port 4179 --strictPort`, then `http://127.0.0.1:4179/local-library`. Mac app: `release/Lucent Worship Local-darwin-arm64/Lucent Worship Local.app`. Current Mac downloads/checksums are indexed in `release/START-HERE.html`. Other native packages and Docker images retain the earlier media checkpoint; their previous proof is separately dated and their index labels say so.

Physical TVs/casting, physical iPhone/iPad Safari, another physical display, OS reboot and native Intel Mac/Windows/Linux execution remain unverified. The native tests use real windows on one physical Mac screen. No release-ready claim. Reverting this local commit restores earlier labels/default navigation without changing stored services, media or pairing; the additive selected-service preference can be ignored by older code.
