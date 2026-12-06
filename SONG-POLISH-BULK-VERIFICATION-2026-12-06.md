# Song presentation and bulk import verification — December 6, 2026

Branch: `codex/google-export-imports-20261206`.
Tested implementation: `8663853d84cd18b701f70522d9b442e281bae1f0`.
Resumed from `d3dbb96c6f9dcd14ed67ed2701ac2b6162836afd`, preserving its import and native Chromecast work. The following evidence commit changes documentation only. No push, release, installation over Lucent, main change or live-backend change was performed.

## Polished preview and live output

**Songs → Import**, the active song editor, thumbnails, full-size previews and actual audience/musician output share the renderer and song cue builder. Imports use Lucent's existing Classic, Aurora or Soft waves appearance instead of copying Office fonts, text-box positions or colors. The chosen appearance is saved with the song.

Audience text has consistent high-contrast type, line spacing and safe margins. Musician output uses one left-aligned monospaced block, centered within its frame, so separate chord lines retain their column alignment. Source charts and lyric decks remain editable. Speaker notes and hidden group content stay offstage.

New chart imports retain one cue per listed section; lyric decks retain manual slide divisions and listed repeats. Whitespace cleanup affects audience lyrics, not source-chart spacing. Fitting keeps meaningful line breaks and never adds cues. At a 1280×720 composition, the normal lyric minimum is 32px and chart minimum is 24px; explicitly chosen smaller existing lyric styles remain supported. These scale with the display. Long pages receive **Needs edit** or **Dense page** guidance. **Review a split** shows both proposed pages and requires confirmation; changed source text invalidates a stale proposal. New pages need their chord mapping reviewed. Unreadable imported pages cannot go live; receiver readiness reports layout failure instead of silently acknowledging clipped text.

Synthetic examples covered a messy two-column/tabular DOCX with separate and bracketed chords, repeated chorus, and a mixed-font/color PPTX with excess spacing, a long 18-line page, repeated chorus, hidden slide and private notes. No private music or copyrighted song fixtures were used.

## Bulk import

Choose **Songs → Import → Import several files**. Multi-select or drop mixed DOCX/PPTX exports and existing text/ChordPro formats. A queue accepts **100 files**; processing is incremental, keeping only small queue metadata between parses. Search and status filters appear above bounded scrolling pairing suggestions.

Unique normalized chart/deck titles produce a visible suggestion, requiring operator confirmation. Ambiguous groups never receive a guessed pairing. Every file reuses the same polished single-file preview and requires a save decision. A confirmed pair saves the chart, then reviews its deck against that same song. Existing song slots still require explicit replacement consent and revision checks.

Stop/resume inspection, skip, retry, replace a broken file, cancel an individual review, and finish/reopen a queue are supported. Completed saves survive each action. Local SHA-256 fingerprints skip exact duplicates, including renamed copies, without undoing manual edits. The duplicate check is also enforced inside the repository transaction so competing queues cannot silently commit the same source twice. Archived or multiply copied source matches require deliberate destination choice. A skipped first queued copy does not strand an identical alternate copy.

## Offline first-import verification

Both Chromium and WebKit started with fresh isolated profiles and prepared the production offline shell **without opening the importer or its worker**. The local server was then stopped. Only afterward did the test refresh, open Import for the first time, inspect DOCX and PPTX, edit/save one combined song, reopen it and run its ordered audience rehearsal. A second prepared fresh profile first opened bulk import while the server was stopped. These checks passed without cloud credentials, external requests or page errors.

This proves first import after explicit offline preparation. It does not make an unprepared, never-loaded browser app available offline or guarantee that browser storage survives eviction. The final build verifies all 22 offline shell files, including the Office worker; hashes are recorded in the machine-readable summary.

## Visual and browser checks

`npm run test:song-polish-bulk` passed **8 checks in Chromium** and **8 in WebKit**. The mixed batch contained **32 synthetic files**: three chart/deck pairs, 20 standalone charts, three ambiguous-title files, two byte duplicates and one corrupt file. Verification included stop/resume, search/attention filters, explicit pairing, cancel, independent commits, retry/replacement, alternate-copy recovery, persisted duplicate skipping through actual drag/drop, and reopened offline playback.

At **1920×1080**, the static Classic audience import preview, saved/reopened preview and actual audience screenshot are byte-identical within each browser. The full-size musician preview and actual read-only auxiliary receiver screenshot are also byte-identical. Five explicitly approved cues, including a repeated chorus and the operator-confirmed split, play in order. Audience frames exclude chords and private text. At **390px**, light and dark previews fit without horizontal overflow. Aurora selection and persistence use the existing motion renderer; animation clocks were not synchronized for pixel comparisons.

Committed screenshots include:

- [Audience preview](evidence/song-polish-chromium-import-audience-1080p.png) and [actual audience](evidence/song-polish-chromium-actual-audience-1080p.png).
- [Musician preview](evidence/song-polish-chromium-import-musician-1080p.png) and [actual chord receiver](evidence/song-polish-chromium-actual-musician-1080p.png).
- [Light phone-width preview](evidence/song-polish-chromium-light-phone-preview.png), [dark phone-width preview](evidence/song-polish-chromium-dark-phone-preview.png), and [bulk queue](evidence/song-polish-chromium-bulk-queue.png).

Equivalent WebKit screenshots and JSON results are saved beside these files. Full-page captures and raw test/build logs remain locally in ignored `evidence/*.png` and `release/song-polish-*` files.

## macOS app check

Four checks passed in a separately packaged unsigned **Lucent Import Check.app** on Apple Silicon macOS. Its real local UI imported DOCX and PPTX into one editable song, saved the song in a service, ran ordered lyrics in a separate native audience window, and retained the chart, deck, service and three-display preference after quit/relaunch. No cloud requests or renderer errors occurred. The exact executable and archive hash are recorded in [the app result](evidence/song-polish-desktop-darwin-arm64.json).

The app used a separate synthetic profile and test ports; the installed Lucent app, saved library and settings were untouched. This smoke test covers import/service/reopen, not a full native batch rehearsal. It omits the AI model and casting helpers and is not an installer or published download.

## Regression checks

| Check | Result |
| --- | --- |
| `npm test` | **299 passed**, 0 failed; includes import safety, hidden groups, layout/split rules, duplicate transactions, existing casting/phone security, concurrent edits and autosave |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm run build` | Passed; final shell integrity and local manifest entry verified |
| Existing `node scripts/library-browser.mjs` | **13 passed**: service history/preparation, failed-save and concurrent-edit recovery, live additions, full backup/restore, countdown/motion and server-stopped rehearsal |

The final source adds no dependencies. Existing large-chunk build warnings remain. The verification packager also warns about the absent optional `.icon` format; neither warning fails the build or smoke test. The previous checkpoint's evidence has been retained rather than overwritten.

## Reproduce and try it

With dependencies installed, run `npm run build`, then `npm run test:song-polish-bulk`. Repeat with `LUCENT_BROWSER_ENGINE=webkit npm run test:song-polish-bulk`. On a Mac, `npm run test:google-import-desktop` packages/runs the isolated verification app. The browser test builds its own synthetic fixtures and disposable profiles; its local ports are 4256/4257.

For manual use, run `npm run preview -- --host 127.0.0.1 --port 4248`, then open `http://127.0.0.1:4248/local-library`. Follow [the short import guide](docs/IMPORT-GOOGLE.md). Download Google Docs as Word and Google Slides as PowerPoint. Import individually, or choose **Import several files**, confirm each suggested pair, review and save. Add saved songs to a service, inspect both audience/chord previews, then present. In a browser, prepare offline launch before stopping its server.

All changes are local to this feature branch. To return to the earlier implementation without rewriting history, open `d3dbb96c6f9dcd14ed67ed2701ac2b6162836afd` in a separate checkout with a disposable profile. Always preserve a library backup before trying another build.

## Practical limits and remaining verification

- The queue is capped at 100, with a 32-file mixed batch actually tested. Thousands of files require several queues; no thousand-file performance or low-memory device claim is made. Closing/reloading discards pending file handles, so reselect them; committed imports survive. This is reviewed incremental import, not unattended migration.
- Duplicates mean identical bytes. A fresh Google export may have different metadata/bytes and therefore requires normal review. Complex tables/tabs and ambiguous lyrics still need the operator's reading-order/alignment judgment.
- Existing Office bounds remain: 20 MiB compressed, 64 MiB expanded, bounded selected XML, 500 slides, 2,000 characters per output and 2 MiB per saved song. External relationships/macros are ignored; imported content renders as inert text.
- Direct Google OAuth/picking, Drive synchronization, folder import, OCR and original Office media/background conversion are not implemented. There is no new Google connection or library upload. Existing local image/video background support remains separate.
- Browser software receivers and an isolated Mac app were tested. Physical phones/TVs, Chromecast/AirPlay hardware, Windows/Linux packages, older browsers, mixed application versions, physical second displays and OS restart were not verified in this checkpoint. Native casting/backend code was preserved; this work does not independently prove its production behavior.
- No release-readiness claim, download publication, deployment, main merge, live backend change or private-library migration is part of this checkpoint.

Structured results, source/build hashes and evidence links: [evidence/song-polish-bulk-checks.json](evidence/song-polish-bulk-checks.json).
