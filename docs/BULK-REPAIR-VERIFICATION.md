# Bulk repair and backgrounds — verification

Checked on December 7, 2026 (America/New_York), on `codex/google-export-imports-20261206`. Local Mac package version: `0.1.0-preview.10`. This update has not been published.

## Behavior

- **Songs / Services → Repair with local AI** checks all imported content in one action. Matching original exports are optional; a multi-file or folder chooser can supply up to 2,000 files for source proof and background recovery.
- Validated repairs remove metadata headings, link unique exact same-song charts, and reflow only verified lyric/chord boundaries. Source files and exact pre-repair documents remain intact. The local model returns approved IDs, never replacement music. Failure/uncertainty retains originals and later groups continue.
- Embedded raster and solid backgrounds are recovered locally; external relationships, macros, notes, hidden text and foreground artwork are excluded. Supported raster formats are PNG/JPEG/GIF/WebP. Unsupported cropping, gradients, video posters or background relationships retain recovery notes. Recovered pictures support gentle native motion.
- **Bulk background** selects matching Songs, Scriptures, Animations or Services and applies one stock motion look or owned image/video to all their slides. It retains text, order, fonts, chart text and timer durations. Blank cues stay black.
- Each replacement and its original commit in one transaction. Stale edits and quota errors change neither. Undo rejects later changed content. Sequential Undo is allowed only when the full current document matches the previous batch result. Originals are included in document/complete-library backups and remain excluded from hub sync.

## Automated checks

`npm test` — **337 passed**, no skipped/failed tests. `npm run typecheck`, `npm run lint`, `npm run build` — passed. The production build verified all **22** offline shell files. Existing chunk-size and unsigned packaging notices remain.

Repeat-run regressions preserve real lyric lines that equal the song title, including continued service cues and older repairs without a per-page heading marker. New regressions also cover atomic rollback, stale writes, exact original backups/portable restore, local-only sync, sequential Undo protection, embedded/inherited/external media, source-proven headings, body/title-only preservation, ambiguous/different-title chart matches, anchored reflow, invalid AI IDs, failure/retry/idempotence, direct dated imports, background ownership and unresolved flags surviving rechecks.

## Browser rehearsal

`node scripts/bulk-repair-browser.mjs` and `LUCENT_BROWSER_ENGINE=webkit node scripts/bulk-repair-browser.mjs` — passed in fresh isolated libraries with synthetic DOCX/PPTX exports. The server was stopped **before the first import**. First import, automatic bulk repair, original recovery/Undo, background application, offline reload, 390px controls and separate 1920×1080 audience output passed. The later paired AI check uses a constrained local test double; no cloud provider was contacted.

One WebKit repeat during concurrent packaging emitted an access-control page error against the stopped/restarted loopback server after completing the functional assertions. An immediate separate run with error-stack capture passed cleanly. This transient remains recorded in the checkout's `release/bulk-repair-webkit.log`; it is not evidence of a physical iPhone rehearsal.

Evidence: `evidence/bulk-repair-chromium.json`, `evidence/bulk-repair-webkit.json`. Final screenshots (ignored by Git, retained in checkout):

- `evidence/bulk-repair-chromium-clean-import.png`
- `evidence/bulk-repair-webkit-phone.png`
- `evidence/bulk-repair-chromium-audience-1080p.png`

## Native Mac and actual local model

`node scripts/bulk-repair-model.mjs` — the bundled Qwen2.5 1.5B Q4_K_M CPU model approved two- and eight-item mixed song/service groups using validated metadata only, with no music or file paths in the prompt.

`node scripts/bulk-repair-desktop.mjs` — the complete Apple Silicon package passed in an isolated profile. The actual bundled model repaired both a legacy song and a directly imported dated service, restored embedded backgrounds, kept chart/notes off the 1080p audience output, and retained source media/Undo across a native quit/relaunch. No page errors or external requests were observed. The initial dated-service AI omission was corrected before installation.

Evidence: `evidence/bulk-repair-model.json`, `evidence/bulk-repair-desktop.json` (including tested ASAR checksum), and `evidence/bulk-repair-desktop-restored-background-1080p.png`.

## Private library rehearsal and limits

Before installation, the full repair ran on a **separate cold-profile copy** using the authorized source exports. It repaired 426 imported records, kept 426 exact originals, preserved manual/archived documents and original media, and made no external requests. These aggregate rehearsal counts are separate from the final working-library audit. Private snapshots and reports remain outside the repository under Lucent Import Backups.

This verifies the Apple Silicon Mac package and local browser engines. It does not establish other OS packages, physical phone/receiver behavior, device restart, or production readiness. Missing source chords are not generated; ambiguous text/images and unsupported backgrounds stay flagged for an operator.

## Installed working-library result

The checked `0.1.0-preview.10` package was installed while Lucent was closed. The profile matched its verified cold checkpoint before and after installation. The previous apps are retained privately for recovery.

The actual local AI processed 54 groups: 375 items were repaired and 51 plans deferred. A separately rehearsed, source-verified automatic retry completed those plans and added repeat-run heading protection. **426 unique imported records** changed (270 songs and 156 dated services). Across both operations: **5,486** metadata headings removed, **2,009** existing chord pages linked, **78** wide charts reflowed. Background recovery counts overlap between operations; they are not a unique-page total.

The final cold audit passed: all 426 original baseline records are recoverable, with 662 original/intermediate restore points in total. All 7 manual songs, 10 manual services, 38 presentations, archived sources, 4 saved preference values and 4 original media records were preserved. All saved media references are available and checksum-verified; 184 media assets are stored. No songs or services were created by repair. The working text, chart, order and appearance result matches the private full-library rehearsal.

There are **76 imported songs ready / 194 with remaining checks**. This fully cleared 22 of the previous 216 flagged songs. Remaining reasons overlap: 167 songs lack some exact chart mappings, 33 contain dense cues, 12 have uncertain headings, 10 retain offstage pages and 6 have background notes. Imported service decks have their own review notes; they are not counted as flagged songs. None of these unresolved inputs was fabricated or silently discarded.

Aggregate evidence: `evidence/bulk-repair-working-library.json`. Verified before/first-pass/after profiles, exact originals, snapshots, audit details and the remaining-checks JSON/CSV are kept under the operation folder in `~/Library/Application Support/Lucent Import Backups/`. They are excluded from Git.
