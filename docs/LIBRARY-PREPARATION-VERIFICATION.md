# Library preparation and motion — Mac preview.8

Local development branch: `codex/google-export-imports-20261206`. Nothing was published, deployed or merged into main. No live backend was changed.

## What changed

- Calendar-only deck titles, including AM/PM and Easter Sunday suffixes, belong in Services. The one-step **Songs → Verify library** preparation creates their complete detached service snapshots and archives the original Song records in the same transaction. New dated file imports go directly to Services. Numbered song names stay in Songs.
- Removed the blanket personal-review requirement for adding/rehearsing an import. Missing chart mappings produce specific operator notes and blank chord cues, while audience lyrics remain usable. Dense text is flagged and stays offstage if it cannot fit readably. Original charts, held text and AI notes remain editable/recoverable.
- **Scriptures, Animations and Services → Import** accept mixed multi-file Office/text exports, slide JSON and supported local media. They preserve ordered editable text, isolate errors, skip exact duplicates and create copies for title matches. Hidden/uncertain pages retain blank cues and operator-only recovery notes. PowerPoint object animations require a video export; they are not reconstructed.
- Added 72 original offline motion backgrounds (six styles × 12 palettes), picture motion, 24 actual countdown presets and eight reusable motion slides. A service-wide background affects its snapshots and future additions while keeping original library content, typography and timer durations intact. Reduce Motion is respected.

## Verified

- **318 tests passed**, plus typecheck, ESLint and production build. Concurrent-edit, failed-save, import bounds, audience separation, hub permissions and update behavior remain covered. The build checked all 22 offline shell files.
- **Chrome and WebKit:** first imports in prepared fresh profiles after the local server was stopped; 107-file mixed song batch, unique pairing, duplicate/corrupt-file handling, date routing, batch verification, Scripture/Animation imports, stock additions without duplicates, phone-width layout, saved/reopened service, moving audience background, ticking countdown and blank/recovery. No external requests or browser errors. WebKit is an engine rehearsal, not a physical iPhone/iPad claim.
- **Existing bulk-import regression:** a separate 102-file offline rehearsal passed select-all, stop/resume, duplicate skipping, corrupt-file isolation, saved-song reopening, held-page recovery and optional review. The paired local AI test double passed failure isolation and retry without rewriting lyrics/chords.
- **Full Apple Silicon Mac package:** real bundled-model inference, editable DOCX/PPTX pair, date routing, immediate rehearsal without a manual-review gate, Scripture import, generated external video/picture imports, actual muted video looping on the audience, service-wide ribbon background, a ticking countdown and native quit/relaunch retaining service/media/display settings. Isolated synthetic profile; no external requests or renderer errors.
- **Private preservation audit after the authorized working-library preparation:** 156 dated decks moved; 270 imported songs checked; 33 exact chord pages linked; 30 readable continuations. All lyric words and service order retained. The 10 original services, seven original songs, six original presentation documents, four media assets and four user preferences remained intact. Source Song records for the dated decks were archived, with their full original documents unchanged. All 32 stock presets were added. Active library: 277 songs, 166 services, 38 presentation documents.
- The installed Mac package was checked against the rehearsed ASAR checksum. Verified cold backups and prior app versions were retained privately. A previously blocked real import added successfully to a temporary service draft; that test draft was discarded without changing existing services.

## Run it

Open **Lucent Worship Local** in Applications. Use **Services** for dated running orders. **Songs → Verify library → Prepare all imported content** handles an entire imported library; personal **Mark reviewed** is optional. Each content library has **Import**. Use **Choose moving background** in a song/slide editor or the **Service background** section. Included timers are in **Animations → Stock countdowns & animations**.

Browser development: `npm run build && npm run preview -- --host 127.0.0.1`, then open `/local-library`. Choose **Prepare offline launch** before stopping the server. Uploaded media travels with complete service/library ZIP backups, not document-only backups.

Repeat the isolated rehearsals:

```sh
npm test
npm run typecheck
npm run lint
npm run build
node scripts/library-preparation-browser.mjs
LUCENT_BROWSER_ENGINE=webkit node scripts/library-preparation-browser.mjs
PATH="$PWD/release/tools/go/bin:$PATH" node scripts/package-desktop.mjs
node scripts/library-preparation-desktop.mjs
```

The Mac package requires the existing assistant bundle and native build tools. Those steps build locally; they do not publish a download.

## Evidence and limits

Machine-readable results: `evidence/library-preparation-{chromium,webkit,desktop,preservation}.json`. Local screenshots (ignored by Git): `evidence/library-preparation-chromium-{service,phone,motion-gallery,stock-animations,audience-1080p}.png`, corresponding WebKit screenshots, and `evidence/library-preparation-desktop-{presenter,audience-1080p}.png`.

54 imported songs passed the automatic checks without remaining flags; **216 retain specific chord/layout/held-page notes**. They can be added now, but no model has certified musical accuracy or invented missing chords. Local AI suggestions are advisory and based on bounded samples. Private reports/backups stay outside the repository and contain no public fixtures.

Direct Google OAuth picking remains unconfigured; downloaded exports work without Google credentials. This change does not prove physical phone/TV/casting hardware, device restart, Windows/Linux or Intel Mac packages. The app remains a beta; these results are not a release-readiness or universal-device claim.
