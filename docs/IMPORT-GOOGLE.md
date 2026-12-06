# Import Google music into Lucent

Available on the `codex/google-export-imports-20261206` development branch; not yet published in a download.

1. In **Google Docs**, choose **File → Download → Microsoft Word (.docx)** for your chord chart.
2. Open Lucent’s **Songs → Import → Chord chart from Google Docs**. Choose the downloaded file, review the editable chart and audience lyrics, then save.
3. In **Google Slides**, choose **File → Download → Microsoft PowerPoint (.pptx)**.
4. Choose **Songs → Import → Lyric deck from Google Slides**. Preview every slide, choose **Link to an existing song**, and select the song from step 2. Review the matched chord pages, then attach the import.

You now have **one song**, with the full editable chord chart and a separate editable lyric sequence. Lyric slides set the live order and retain their manual page divisions. Displays 1/2 receive lyrics; display 3 receives the matching chord text. Add the saved song to a service as usual. Existing services keep their previous snapshot until you choose **Get latest library version** for that item.

Use **Prepare offline launch** in a browser before stopping the server. Imported text is saved on the current device and included in Lucent backups. No Google account, cloud credentials or internet is needed to edit or present the imported music afterward. Keep an exported backup.

## Review and recovery

- Same name: **link to an existing song**, **create a copy**, or **cancel**. Replacing an existing chart or deck requires a separate checkbox; it is never the default.
- Chord charts: plain text and ChordPro (`.txt`, `.cho`, `.chordpro`, `.pro`) also work. Check the monospaced chart’s spacing. For tables, choose row, column or side-by-side reading order. Audience lyrics can be corrected separately without changing the chart.
- Slides: matching chart pages fill in automatically when the lyric wording matches. Select another chart page or edit its paired chord text when needed. Unmatched slides can be saved as drafts, but Lucent requires their chords before presenting a song.
- Blank, hidden, image-only or unsupported slides: explicitly include editable text, keep a blank cue, or skip. For several text boxes, turn off anything that is not audience lyrics and check the reading order. An entire deck cannot be skipped.
- Speaker notes, hidden text, headers/footers, master/layout text, images, original backgrounds, animations, links and embedded content are not imported as audience lyrics. Add a Lucent background afterward. Import is editable text recovery, not a visual PowerPoint conversion or OCR.
- Files: one at a time; Office exports up to **20 MiB compressed / 64 MiB expanded**, up to **500 slides**, and up to **2,000 characters per slide/output**. The complete saved song, including its chart and deck, must fit Lucent’s **2 MiB document limit**; split larger imports into smaller songs. Corrupt, encrypted or unsupported exports receive a file-specific error. Failed or stale saves retain the preview so you can retry or create a copy.

## Direct Google selection

An in-app Google sign-in/file picker is **not configured**. This app currently has no Google OAuth client, file-picker integration or token handling for private document exports. A future picker needs an application OAuth client/consent configuration, desktop/browser redirect handling and file-specific permission such as `drive.file`, followed by export from the selected file only. It must be implemented and verified before it can be offered as working. No public link sharing, signed-in-session scraping or broad Drive access is required by the local upload path.
