# Saved libraries, explicit add dialogs, Scriptures and Animations

December 1, 2026 · `forge/local-first-reliability-20261115` · continues `e6aab8a8f954791fd8ded487ec54b96fab78737b`. This report accompanies the local checkpoint commit. No publication, deployment, main merge, live backend or setup SQL changes.

## Current workflow

- **Services** opens to saved history, search, saved dates and **New service**. **Open service** enters an existing running order. It no longer opens an editor automatically or reopens the last-selected draft on launch.
- **Songs**, **Scriptures** and **Animations** each open to their own saved-item list. Editors appear only after **New** or **Open**. Back-to-list buttons and clicking a section return to its list; unsaved changes and active storage operations prevent accidental navigation.
- **Scriptures** replaces the user-facing Slide decks name. Existing slide documents remain readable under Scriptures without renaming IDs, rewriting content or requiring a migration. No scripture/Bible text is downloaded or supplied by the app in this change.
- **Animations** is a distinct reusable library. **New animation** starts an editable five-minute countdown with an offline Aurora background. The duration can be changed; text/motion slides, countdowns and blank cues can be added through **Add slide**. Existing motion and transition controls remain in Design. A countdown runs when shown, not while sitting in saved history.
- The service builder's **Add content** button opens a picker for Songs / Scriptures / Animations. It closes after an item is added. **Add slide** opens its type choices only on demand. Adding content while live also uses an explicit dialog. Dialog focus stays inside, Escape closes safely, and typing/keyboard activity inside does not drive the live transport.
- Services still run **Open presenter → Go Live → Show slide**, with one cue/blank transport, paired plain/chord song pages, an optional third chord display, private previews/notes and complete offline image/video backgrounds.

Scriptures and Animations use the existing local `presentations` collection with an additive `lucent_library_section` metadata field; source snapshots retain `sourceSection`. This keeps local backup/sync compatibility without new server tables or cloud dependencies. Untagged legacy documents default to Scriptures without modification. Prepared services retain immutable slide snapshots and their media independently of source edits.

## Actual user profile

Before updating, the real Mac had an untitled, unsaved two-item/four-slide service. It was saved through the UI as **Service draft — Songs and slides** using a new identity, with a confirmed successful save. The prior eight documents were retained. After updating, the Mac reported **9 saved documents and 3 media files**, and Services showed five saved services. Scriptures showed all three previous slide documents; the new Animations library was empty with New animation available. No editor opened automatically. Phone access was restored at the same session address, `http://192.168.1.51:47832/local-library`, with existing pairing retained and startup remembering off. Three output windows were restored black; the app is left on the saved Services list. Refresh phone tabs to load the new interface.

## Passed evidence

| Check | Result |
| --- | --- |
| Unit tests | **209 passed**, 0 failures: `evidence/library-tests.txt`. Includes legacy classification without rewriting, separate creation categories, animation countdown defaults, and category/timer preservation in immutable service snapshots. |
| Static/build | Lint, typecheck, production build passed: `evidence/library-{lint,typecheck,build}.txt`. Final local shell verifies 15 files. |
| Chrome and WebKit workflow | **13 checks each**: `evidence/library-browser-chromium.json`, `library-browser-webkit.json`. List-first navigation, explicit New/Open, on-demand slide/picker dialogs, separate categories, competing Scripture editors rejecting stale saves and recovering as a copy, failed service save retaining the complete draft, multiple services after reload, live countdown/motion/song/scripture sequence, safe live-picker keyboard input, complete library restore, actual stopped-server refresh and offline countdown/motion playback. |
| Responsive appearance | Light/dark editor checks at 1440/820/390 widths; service-history checks at those widths; no horizontal overflow. Generated screenshots: `evidence/library-editor-*` and `library-history-*` (ignored files). The desktop history screenshot was visually inspected. |
| Chrome and WebKit owned media | **6 checks each**: `evidence/library-media-browser-chromium.json`, `library-media-browser-webkit.json`. Generate original PNG/video, choose actual files through New Scripture, delete original files, export complete service ZIP, import into a fresh profile and play picture/video, prepare offline, stop the actual server, refresh history and play on a separate audience, then clear stored media and prove readiness fails while saved services remain listed. No cloud credentials, external requests or browser errors. |
| Packaged Apple Silicon Mac libraries | **4 checks**: `evidence/library-desktop-macos-arm64.json`. Real native app starts at Services history; complete restore keeps Scripture/Animation identities; explicit Open is needed; a saved service runs actual countdown/motion/song cues through three native output windows; two-window mode retains cue and makes the third optional; quit/relaunch preserves history and timer settings and plays a separate local audience. |
| Packaged Mac media | **3 checks**: `evidence/library-media-desktop-macos-arm64.json`. Current generated service fixtures import from history and play actual PNG/WebM on three native outputs; quit/relaunch retains owned video; explicit New Scripture plays generated MP4 on a separate audience. The earlier media-desktop script also passed four checks on this package using retained checkpoint fixtures (`evidence/media-desktop-macos-arm64.json`). |
| Package integrity | Current `.app` matches main/hub source and all 15 built launch assets: `evidence/library-mac-artifact.json`. ZIP and DMG integrity: `library-mac-{zip,dmg}-integrity.txt`. Current local Mac checksum: `evidence/download-artifacts.json` and `release/SHA256SUMS.txt`. |

Fixtures contain original synthetic text and generated shapes/silent video; no copyrighted song or Bible text was used. Tests run in disposable profiles; they do not touch the user's library. No physical TV/casting/phone operation was inferred from browser or native-window results.

## Reproduce

With Node 24+ and compatible installed Playwright browsers:

```sh
npm ci
npm test
npm run lint
npm run typecheck
npm run build
npm run test:library
PLAYWRIGHT_BROWSERS_PATH=release/test-browsers LUCENT_BROWSER_ENGINE=webkit npm run test:library
npm run test:library-media
PLAYWRIGHT_BROWSERS_PATH=release/test-browsers LUCENT_BROWSER_ENGINE=webkit npm run test:library-media
node scripts/package-desktop.mjs --platform=darwin --arch=arm64
npm run test:library-desktop
npm run test:library-media-desktop
```

Use your installed Playwright runtime path if `release/test-browsers` is absent. Browser tests generate their original fixtures locally; no prior ignored ZIP is required. Finish browser fixtures before native runs. Save and close the normal Lucent app before native checks so its fixed loopback ports are free; the test profile is isolated but uses the same ports. Never rebuild `dist` during a running rehearsal. These four library scripts are the current UI entry points; older independently dated scripts/reports under `scripts/` and `evidence/` describe earlier navigation and are not substitutes for this checkpoint's checks.

Source launch: `npm run preview -- --host 127.0.0.1 --port 4179 --strictPort`, then `http://127.0.0.1:4179/local-library`. The Mac app is `release/Lucent Worship Local-darwin-arm64/Lucent Worship Local.app`. Local downloads and checksums: `release/START-HERE.html`.

Only the source/browser build and Apple Silicon Mac package were rebuilt for this UI checkpoint. Other native archives and Docker images retain the earlier media checkpoint; their download labels say so. Actual TVs, casting receivers, physical iPhone/iPad Safari, a second physical display, OS reboot, Intel Mac/Windows/Linux native runtime and large-video performance remain unverified. Existing limits remain 100 MiB per media file and 256 MiB per complete ZIP. Browser eviction can still remove data; keep complete backups. No release-ready claim.

Reverting this local commit restores the previous UI without deleting services/media/pairing. Category metadata is additive and older code preserves the stored documents, though it presents their content in the former combined slide library.
