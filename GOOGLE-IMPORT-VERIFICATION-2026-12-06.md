# Google music import verification — December 6, 2026

Branch: `codex/google-export-imports-20261206`.
Tested implementation commit: `7035083c455e2e8cf6ddf92700140e7e34e36af0`.
Resumed from verified native Chromecast checkpoint `154fd69916c09545eaac6fc2b449610252220bd4`.
The subsequent evidence-only commit does not change application code. This feature has not been pushed, published or installed over the normal app. Main and the live backend were not changed.

## What changed

One **Import** action appears beside the song-library actions and beside **All songs** in the active local editor. It offers Google Docs chord charts through `.docx`, existing plain-text/ChordPro formats, and Google Slides lyric decks through `.pptx`. Everything is parsed locally and previewed before saving.

DOCX recovery preserves stanza labels, paragraph/line breaks, bracketed chords and separate chord lines. The chart editor uses a monospaced font and retains leading spaces. Tabs have an explicit approximation warning. Tables require a row/column/aligned reading-order choice; a separate audience-lyrics editor lets an operator correct ambiguous notation without losing the full chart.

PPTX recovery follows presentation relationships rather than filenames. Every slide is shown in order. Blank, hidden, image-only and unsupported pages require an explicit include/blank/skip choice; multiple text boxes can be excluded. Notes, hidden text, footer/header placeholders and text outside the visible slide are excluded. Original media, layouts, transitions and backgrounds are not converted; this is editable lyric recovery.

An attached lyric sequence belongs to the **same song** as its source chart. Its manual page divisions determine the live order. Exact lyric matches fill chord pages; unmatched pages need manual mapping or text before going live. Attaching a deck preserves the chart and metadata. Replacing a chart preserves existing writer/key/tags and any attached deck. Occupied slots require a separate replacement checkbox; name matches require link/copy/cancel. Saves still use repository revision checks.

## Security and limits checked

Office files are limited to 20 MiB compressed, 64 MiB expanded, 3,000 archive entries, 4 MiB per selected XML part and 16 MiB selected XML in total. The reader validates paths, duplicate entries, headers and selected-part CRCs, rejects encrypted/ZIP64 archives, DTDs/entities and deep XML, and never follows external relationships. Only necessary XML is inflated. Browser parsing uses a terminable worker with a 15-second deadline. Chord-token/directive patterns are bounded, including malformed-input regression cases. Imported strings render as text, with no HTML execution or external image requests.

Decks support at most 500 pages and 2,000 characters per output/page. The complete song, including chart and deck, must fit the repository’s 2 MiB document limit. Near/beyond-boundary multilingual tests pass; oversized imports explain how to split the song and leave the saved document intact.

## Automated checks

| Check | Result |
| --- | --- |
| `npm test` | 292 passed, 0 failed, including existing casting, phone-security, concurrent-edit and autosave tests |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm run build` | Passed; final integrity check includes the Office worker in the offline shell |
| `npm audit --omit=dev` | 0 reported vulnerabilities |
| Existing `node scripts/library-browser.mjs` | 13 checks passed: service preparation, failed-save/concurrent-edit recovery, live additions, complete backup/restore and server-stopped rehearsal |

Build warnings about the existing large cloud-app chunk remain. The verification Mac packager also warns that the optional newer `.icon` format is absent; the existing `.icns` remains available. Neither warning failed its check.

## Browser import and output checks

Chromium (installed Google Chrome) and Playwright WebKit each passed **12 checks** against the production build in isolated browser profiles. Both imported a synthetic DOCX and PPTX through **Songs → Import**, attached them to one song, retained chart spacing and slide order, and verified:

- Same-name choices, default replacement refusal and cancel without mutation.
- Malformed-file errors and recovery, two-column table selection, explicit blank/image decisions and text-box exclusion.
- A competing edit rejects a stale import; its preview remains available for explicit copy recovery.
- A failed IndexedDB save retains the chart and succeeds on retry.
- Imported markup stays inert; no script, image element or external request is created.
- Light/dark preview layouts fit desktop, tablet and phone widths.
- The real local hub feeds two independent matching lyric receivers and a third chord receiver. Next, Blank, reconnect/reload and End Live keep the intended separation.
- After explicit offline preparation and stopping the server, refresh reopens the saved chart/deck; the Office worker still inspects PPTX locally, a new text chart saves offline, and ordered lyrics run in a separate audience window.
- No cloud credentials, external requests or renderer errors.

Receivers were disposable browser contexts on the local test hub, not physical TVs or a phone. Loopback display links were used deliberately; the normal Wi-Fi setup still rejects localhost as a shareable venue address.

## macOS app checks

A fresh unsigned **Lucent Import Check.app** was packaged from the final build with a separate app identity, disposable profile and test ports. Four checks passed: DOCX/PPTX import into one song; adding that song to a saved service and playing ordered lyric-only output in a separate native audience window; quit/relaunch preservation of chart/deck/service/display settings; no cloud requests or renderer errors.

This is an import verification app, not a published installer. It omits the native casting helpers and AI model; this run does not re-prove physical Chromecast/AirPlay behavior. It did not open or modify the installed Lucent app, its library or its settings.

## Reproduce

With dependencies installed, run `npm run build`, then `npm run test:google-import`. Use `LUCENT_BROWSER_ENGINE=webkit npm run test:google-import` for WebKit. On a Mac, `npm run test:google-import-desktop` builds and runs the separate verification app; it uses its own profile and never installs over Lucent.

For a manual source-build browser trial, run `npm run preview -- --host 127.0.0.1 --port 4248`, open `/local-library` on that address, then follow [the short import guide](docs/IMPORT-GOOGLE.md). Download a Google Docs file as Word and a Google Slides file as PowerPoint; import the chart, then link the deck to that song. Review every output pair, save, add the song to a service and present. Prepare offline launch before stopping the server.

## Evidence and remaining work

The machine-readable summary is [evidence/google-export-import-checks.json](evidence/google-export-import-checks.json), with source-file hashes and final offline-worker integrity. Detailed results are in `evidence/google-export-import-{chromium,webkit,desktop-darwin-arm64}.json`. Screenshots and raw build/test/browser logs remain in the checkout under ignored `evidence/*.png` and `release/google-import-*`; the passing temporary Mac app’s exact path and archive hash are in its JSON report.

Direct Google sign-in/picking is unconfigured. The app needs OAuth client/consent and desktop/browser redirect configuration, a scoped picker and selected-file export/token handling before private native Google selection can be claimed. No broad Drive access or public link sharing was introduced; the legacy importer now directs private-link users to export/upload.

Imports currently select one file at a time. No actual private Google document was fetched. Physical devices/casting, another OS/package, OS restart, and an installer/update rollout for this feature remain unverified. No claim of release readiness is made.
