# Select-all import and local AI review — December 6, 2026

Branch: `codex/google-export-imports-20261206`.
Implementation: `e89749ff6b1945f81c74104978089d45ec1f3646`.
Mac version: `0.1.0-preview.5`. Available in the local checkout/build; not published to GitHub downloads. Main and the live backend were not changed.

## Bulk import

**Songs → Import → Import several files → Select all → Import selected** saves supported files directly as editable drafts. Individual preview/save remains available but is no longer required for each file. **View songs** opens the saved list; **Needs review** filters the new drafts.

A queue holds at most **1,000 files**. Processing parses one file at a time; the queue renders 100 rows at a time with search and Show more. Pending input files remain local File handles. Import tracking retains identities/revisions rather than every parsed document. Whole-file Office bounds remain 20 MiB compressed, 64 MiB expanded and the existing selected-XML limits. Each saved song remains bounded to 2 MiB. Unsupported, corrupt or oversized inputs receive individual errors while other files continue.

The optional **Combine uniquely matching chart + lyric files** setting groups a unique pair into one new song. Ambiguous groups stay separate. Existing title matches create labeled copies; existing songs are never default bulk destinations. SHA-256 skips exact duplicates, with the same duplicate check inside the write transaction. Paused pairing resumes only into the draft created by that queue; an intervening edit rejects the attachment instead of overwriting it.

## Fixing issues later

Every new bulk draft has **Import checks** with source warnings, missing-chord and layout notes. Dense pages are not silently split. Hidden, blank or uncertain pages retain their cue position as blank pages; any recoverable text is retained offstage for explicit restoration. Image-only pages can be changed into editable lyric pages. Original chart text and table reading-order variants are saved so the operator can rebuild sections later.

**Mark reviewed** is saved with the song. Unreviewed drafts, missing matching chords and unreadable output remain blocked from live presentation. Existing songs without bulk-review metadata retain their prior behavior. Song cards now describe missing chords accurately instead of claiming every saved song already has them.

## Local AI review

On a host with the bundled assistant, optional checks run **after songs have been saved**. Users can stop the sequence or view Songs while the current inference winds down. AI failure does not undo imports. The editor also offers **Check with local AI** for an individual draft; notes are retained when the operator saves it.

Inference uses the existing authenticated, loopback-only Qwen runtime and existing operator-only assistant API. The new bounded review schema permits advisory issue categories, not lyrics, chords, destinations or actions. Input includes up to eight short cue samples and bounded import notes, never the whole music library. Every cue's deterministic layout/chord checks run independently. Review requests have a 45-second deadline and bounded output.

The actual small model produced overconfident claims in an initial synthetic check. The application therefore discards free-form verdicts, validates the response, deduplicates categories, filters unsupported claims where deterministic evidence is needed, and presents app-owned review wording. AI cannot rewrite song text, infer missing chords, overwrite destinations, mark a draft reviewed or certify a whole song. Concurrent edits reject stale note saves. No new cloud service or Google connection was added.

## Offline browser verification

Chromium and WebKit each passed **4 end-to-end checks** against the production build, using synthetic files and disposable profiles:

- Prepare a fresh offline shell, stop the server, then begin a mixed **102-file** import for the first time. Select all saves **100 valid files as 97 songs** after three unique pairs are combined; one byte duplicate is skipped and one corrupt file stays an explicit error.
- Stop/resume an import, show more than 100 queue rows, reopen saved drafts offline, filter Needs review, inspect retained hidden/image-only pages, type missing image-page text and save. Exact re-import creates no new copies.
- Reconnect an instrumented local test hub, verify optional AI notes through the real browser client/API path, mark a draft reviewed, save, and run its actual audience window. Chords, private notes and AI review text stay offstage.
- No cloud credentials, external requests or page errors.

The browser AI host was an explicit test double. It is separate from the real model verification below. Batch screenshots: [Chromium](evidence/quick-import-chromium-saved-batch.png), [WebKit](evidence/quick-import-webkit-saved-batch.png).

## Full Mac app and real model

The full Apple Silicon Mac package includes the local model, native Chromecast helper and AirPlay helper. **4 checks passed** in an isolated profile with separate ports:

1. A selected synthetic DOCX/PPTX pair saves as one song with one import action, before inference finishes.
2. The actual bundled Qwen model is invoked through the real Mac IPC path; validated advisory notes are saved without changing lyrics/chords.
3. Reviewed song, AI notes and display preferences survive quit/relaunch. The actual separate audience window plays the ordered lyrics and excludes chords/private/review text.
4. No cloud request or renderer error; the installed user's library is not used as a fixture.

The Mac build and ZIP/DMG completed. This is an unsigned local preview, not a published installer or a new physical casting certification. The helper was included; no TV receiver was connected by this checkpoint.

## Regression checks

| Check | Result |
| --- | --- |
| `npm test` | **305 passed**, 0 failed, including six new bulk/AI/recovery tests and existing import security, concurrent edits, autosave, phone and casting tests |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm run build` | Passed; final offline shell verifies 22 files |
| Existing service/library browser rehearsal | **13 passed**, including failed saves, concurrent edits, live additions, backup/restore, countdown/moving backgrounds and server-stopped refresh/presentation |

Existing large-chunk and optional `.icon` warnings did not fail packaging. No dependencies were added. Previous checkpoint reports were retained; new results use `evidence/quick-import-*`.

## Local installation and remaining limits

The prior app and a fresh complete profile backup are retained privately under ignored `security-private/quick-import-update-*`. Installation keeps the same app identity/profile/origin and leaves profile files unchanged during replacement. Private clone comparisons verify saved records, media and existing settings against the previous version; normal UI reopening is checked separately. Private content and recovery copies are not committed as fixtures.

The 1,000-file cap is an implementation bound; **102 files were actually rehearsed**, not a thousand-file or low-memory device benchmark. Pending files need reselecting after closing/reloading; committed imports survive. Semantic duplicate detection, OCR, direct Google sign-in/picking, Drive synchronization, original Office background conversion and folder import are not implemented. Every new bulk draft still requires review before live use. No physical phone/display, Windows/Linux package, older OS, device reboot or mixed-version proof is claimed here.

Reproduce with `npm run build`, `npm run test:quick-import`, and `LUCENT_BROWSER_ENGINE=webkit npm run test:quick-import`. After building the full Mac package, `node scripts/quick-import-desktop.mjs` runs the isolated native/model rehearsal. `node scripts/quick-import-model-check.mjs` runs one synthetic model-only check. Raw logs stay in `release/quick-import-*`.

Structured final hashes/results: [evidence/quick-import-checks.json](evidence/quick-import-checks.json). User steps: [Import guide](docs/IMPORT-GOOGLE.md).
