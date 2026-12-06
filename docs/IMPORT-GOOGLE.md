# Import Google music into Lucent

Available on the `codex/google-export-imports-20261206` development branch; not yet published in a download.

1. In **Google Docs**, choose **File → Download → Microsoft Word (.docx)** for your chord chart.
2. Open Lucent’s **Songs → Import → Chord chart from Google Docs**. Choose the downloaded file, choose a Lucent theme, review the editable chart and full-size audience/musician previews, then save.
3. In **Google Slides**, choose **File → Download → Microsoft PowerPoint (.pptx)**.
4. Choose **Songs → Import → Lyric deck from Google Slides**. Preview every slide, choose **Link to an existing song**, and select the song from step 2. Review the matched chord pages, then attach the import.

You now have **one song**, with the full editable chord chart and a separate editable lyric sequence. Lyric slides set the live order and retain their manual page divisions. Displays 1/2 receive lyrics; display 3 receives the matching chord text. Add the saved song to a service as usual. Existing services keep their previous snapshot until you choose **Get latest library version** for that item.

Use **Prepare offline launch** in a browser before stopping the server. Imported text is saved on the current device and included in Lucent backups. No Google account, cloud credentials or internet is needed to edit or present the imported music afterward. Keep an exported backup.

## Many files

Choose **Songs → Import → Import several files**. Multi-select or drop mixed DOCX/PPTX exports into a queue of up to **100 files**. Lucent inspects one file at a time; it does not upload the files or hold every document’s parsed contents in memory.

Use **Find a file** and the **Needs attention** filter to locate errors or ambiguous titles. Confirm a suggested chart/deck pair, then review and save its chart and deck. Every save is independent: a broken file, cancelled review or stopped inspection leaves committed songs intact. Retry or replace one failed file, skip it, or resume inspection.

Exact duplicates are skipped using the saved file’s SHA-256, including renamed copies. This preserves manual edits; a freshly exported Office file with different bytes is reviewed as a new input. Use single-file import for an intentional replacement. Multiple matching saved copies or ambiguous titles require manual destination choice.

Choose **Done**, or start another queue for more files. Pending file handles do not survive closing/reloading, so select those files again; already committed files will be recognized and skipped. A skipped first copy can be recovered through **Review this copy instead** on an identical queued copy. Folder selection and direct Google Drive synchronization are not included.

## Preview and page breaks

Import preview, editor thumbnails, full-size views and live output share Lucent’s renderer. Existing Classic/Aurora/Soft waves backgrounds are available. Office font/color choices are not copied. Lyrics use consistent high-contrast type and safe margins; musician output uses a left-aligned monospaced block so chord columns remain aligned.

New chart imports keep one cue per listed section; lyric decks keep their manual page divisions. Listed repeats stay in order. Informal repeat notes remain labels rather than automatically changing cue counts; use the rehearsal order for those repeats. Long pages fit only within readable size limits. **Needs edit** means shorten the text or choose **Review a split** and confirm both proposed pages. Match chords to the new pages afterward. Nothing splits automatically; unreadable pages are blocked from going live and receivers report layout failure instead of clipping text.

## Review and recovery

- Same name: **link to an existing song**, **create a copy**, or **cancel**. Replacing an existing chart or deck requires a separate checkbox; it is never the default.
- Chord charts: plain text and ChordPro (`.txt`, `.cho`, `.chordpro`, `.pro`) also work. Check the monospaced chart’s spacing. For tables, choose row, column or side-by-side reading order. Audience lyrics can be corrected separately without changing the chart.
- Slides: matching chart pages fill in automatically when the lyric wording matches. Select another chart page or edit its paired chord text when needed. Unmatched slides can be saved as drafts, but Lucent requires their chords before presenting a song.
- Blank, hidden, image-only or unsupported slides: explicitly include editable text, keep a blank cue, or skip. For several text boxes, turn off anything that is not audience lyrics and check the reading order. An entire deck cannot be skipped.
- Speaker notes, hidden text, headers/footers, master/layout text, images, original backgrounds, animations, links and embedded content are not imported as audience lyrics. Add a Lucent background afterward. Import is editable text recovery, not a visual PowerPoint conversion or OCR.
- Files: up to 100 per review queue; Office exports up to **20 MiB compressed / 64 MiB expanded**, up to **500 slides**, and up to **2,000 characters per slide/output**. The complete saved song, including its chart and deck, must fit Lucent’s **2 MiB document limit**; split larger imports into smaller songs. Corrupt, encrypted or unsupported exports receive a file-specific error. Failed or stale saves retain the preview so you can retry or create a copy.

## Direct Google selection

An in-app Google sign-in/file picker is **not configured**. This app currently has no Google OAuth client, file-picker integration or token handling for private document exports. A future picker needs an application OAuth client/consent configuration, desktop/browser redirect handling and file-specific permission such as `drive.file`, followed by export from the selected file only. It must be implemented and verified before it can be offered as working. No public link sharing, signed-in-session scraping or broad Drive access is required by the local upload path.
