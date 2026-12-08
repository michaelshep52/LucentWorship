# Import Google music into Lucent

Available on the `codex/google-export-imports-20261206` development branch; not yet published in a download.

1. In **Google Docs**, choose **File → Download → Microsoft Word (.docx)** for your chord chart.
2. Open Lucent’s **Songs → Import → Chord chart from Google Docs**. Choose the downloaded file, choose a Lucent theme, review the editable chart and full-size audience/musician previews, then save.
3. In **Google Slides**, choose **File → Download → Microsoft PowerPoint (.pptx)**.
4. Choose **Songs → Import → Lyric deck from Google Slides**. Preview every slide, choose **Link to an existing song**, and select the song from step 2. Review the matched chord pages, then attach the import.

You now have **one song**, with the full editable chord chart and a separate editable lyric sequence. Lyric slides set the live order and retain their manual page divisions. Displays 1/2 receive lyrics; display 3 receives the matching chord text. Add the saved song to a service as usual. Existing services keep their previous snapshot until you choose **Get latest library version** for that item.

Use **Prepare offline launch** in a browser before stopping the server. Imported text is saved on the current device and included in Lucent backups. No Google account, cloud credentials or internet is needed to edit or present the imported music afterward. Keep an exported backup.

## Many files — import now, edit later

Choose **Songs → Import → Import several files**, select or drop your DOCX/PPTX/text exports, then use **Select all → Import selected**. Valid files are saved directly to Songs as editable **Needs review** drafts. Use **View songs** to open the list, and its **Needs review** filter to work through issues later. There is no per-file save requirement for this path; individual previews remain available.

Queues accept **1,000 files**, processed one at a time. The queue renders 100 rows at a time; search or Show more reveals the rest. Stop/resume keeps completed imports. Broken/oversized files have individual errors and retry/replacement controls; they do not stop the other files.

**Combine uniquely matching chart + lyric files** groups a clear pair into one new song. Ambiguous names remain separate drafts. Existing songs are never overwritten by this batch action: name matches become labeled copies, and exact byte duplicates are skipped using local SHA-256, even after a rename. Use individual review when you deliberately want to attach or replace something in an existing song.

Every cue is checked for readable layout and missing chords. Hidden, blank and uncertain pages retain their position as blank cues, with any recovered text held safely in **Import checks**. Review retained text, choose a table reading order or rebuild a chart from its preserved source in the normal editor. Image-only pages need lyrics typed in. Supported embedded raster backgrounds and solid colors are recovered; notes and foreground artwork are excluded. After personal adjustments, **Mark reviewed** is optional; save to retain your edits. You can add an imported song to a service immediately; personal review is optional. A missing chord mapping blanks that cue on the chord output. An unreadable text frame stays offstage and is flagged, rather than clipping or blocking the whole service.

When the host includes the local assistant, **Check with local AI after saving** adds advisory notes from bounded samples and the automatic checks. Songs are saved first. The AI does not rewrite lyrics, invent chords, choose existing-song destinations or certify every page. You can stop the checks or view Songs while it works; failure or unavailability does not undo imports. Samples stay on the local host. Without a model, automatic file/layout/chord checks still run.

An individual AI failure is saved as **Needs retry** while later checks continue. Reopen bulk import and choose **Continue AI checks on saved drafts** to finish interrupted or failed checks; completed reviews are skipped. Keep the host awake until the batch finishes. The local model stays loaded between consecutive checks and unloads after a short idle period, cancellation or starting a live presentation.

Closing/reloading discards pending file handles; select them again to resume, and exact completed imports will be skipped. A fresh Office export may have different bytes and require normal duplicate/name review. Google Drive synchronization is not included.

## Preview and page breaks

Import preview, editor thumbnails, full-size views and live output share Lucent’s renderer. Existing Classic/Aurora/Soft waves backgrounds are available. Office font/color choices are not copied. Lyrics use consistent high-contrast type and safe margins; musician output uses a left-aligned monospaced block so chord columns remain aligned.

New chart imports keep one cue per listed section; lyric decks keep their manual page divisions. Listed repeats stay in order. Informal repeat notes remain labels rather than automatically changing cue counts; use the rehearsal order for those repeats. Long pages fit only within readable size limits. **Needs edit** means shorten the text or choose **Review a split** and confirm both proposed pages. Match chords to the new pages afterward. Individual import preserves manual divisions until you explicitly confirm a split. **Songs → Verify library** offers one batch preparation action, including readable page fitting at verified lyric/chart boundaries. Uncertain mappings remain flagged; receivers report layout failure instead of clipping text.

## Prepare an existing imported library

Use **Songs or Services → Repair with local AI → Repair all imported content** for one batch repair. Optionally choose the original exports or the exported Drive folder to recover supported backgrounds and prove which first lines are separate song headings. Files are matched to saved imports by checksum. Up to 2,000 selected source files are scanned one at a time; unmatched files are ignored and bad files are reported individually.

Repairs remove proven song-title headings, link unique exact lyrics to existing same-song charts, reflow wide charts only when chord anchors and words are preserved, and recover supported source backgrounds. Dated service decks are included; Bible references stay visible. The local AI approves bounded lists of validated repair IDs. It cannot generate replacement lyrics or chords. Missing charts, uncertain headings, image-only text, unsupported backgrounds and diagrams that cannot safely fit stay flagged. A model failure keeps that group unchanged and allows later groups to continue. Automatic repairs also work without a model. If a small model defers a structurally proven plan, you can turn off its approval checkbox and rerun the source-verified automatic checks; ambiguous content remains flagged. Repeated runs preserve real lyric lines that match a song title, including continued pages.

Every changed item saves its exact original atomically alongside the repair. **Original backups & Undo → Undo batch** restores it unless later edits would be overwritten. The originals are local to the operation device, included in complete library/document backups, and excluded from phone sync. A full cold profile backup remains the safest recovery option before a large migration. A repair of a library song does not silently replace manual service snapshots; only imported service decks are included in the service repair.

Use **Songs → Verify library → Prepare all imported content**. One action checks the whole imported library, links only unique exact lyric/chart matches, offers readable page fitting and applies an offline motion look to imported still backgrounds. Personally reviewed songs are kept intact. Conflicting edits are reported rather than overwritten.

Calendar-only titles such as `12 7 26` are whole service decks: the preparation action moves them to **Services**, retaining their running order, repeats and held-page recovery notes. It archives the old Song entries for recovery. New dated uploads go directly to Services. Numbered song names such as “Psalm 23” stay in Songs.

## Scripture, Animation and Service imports

Each library has an **Import** button. Multi-select or drop Word, PowerPoint, text, Lucent slide JSON, pictures, GIFs, or MP4/WebM videos. Text remains editable in order. Exact duplicates in that library are skipped; same-name files become copies. Hidden/uncertain source pages stay blank, with **Import notes** available in the editor. Complete ZIP packages still use **Import complete ZIP** in the header. PowerPoint object animations are not recreated: export a video to keep the original motion.

## Included motion and countdowns

**Choose moving background** offers 72 native looks: six gentle motion styles in 12 palettes. They require no downloads or internet. Upload pictures (with slow motion) or muted looping videos if preferred. A service-wide background applies to its current and future cue snapshots without changing the original library content. Blank cues remain black, and Reduce Motion is respected.

**Bulk background** is available in Songs, Scriptures, Animations and Services. Search/select items or select all matching items, choose a moving look or upload your own image/video, then apply once. It changes backgrounds on all selected slides while retaining words, order, typography, chords and countdown timings. This explicitly replaces recovered per-slide background choices. Original backups and Undo are included.

In **Animations → Stock countdowns & animations**, add any preset or **Add all stock animations**. There are four timer looks at six durations, plus eight reusable motion slides. Countdowns start when shown and stay editable. Background/media choices are saved locally; use complete service/library ZIP backups to carry uploaded media to another device.

## Review and recovery

- Same name: **link to an existing song**, **create a copy**, or **cancel**. Replacing an existing chart or deck requires a separate checkbox; it is never the default.
- Chord charts: plain text and ChordPro (`.txt`, `.cho`, `.chordpro`, `.pro`) also work. Check the monospaced chart’s spacing. For tables, choose row, column or side-by-side reading order. Audience lyrics can be corrected separately without changing the chart.
- Slides: matching chart pages fill in automatically when the lyric wording matches. Select another chart page or edit its paired chord text when needed. Unmatched slides can be saved as drafts, but their chord output stays blank until a chart is linked.
- Blank, hidden, image-only or unsupported slides: explicitly include editable text, keep a blank cue, or skip. For several text boxes, turn off anything that is not audience lyrics and check the reading order. An entire deck cannot be skipped.
- Speaker notes, hidden text, headers/footers, master/layout text, foreground images, links and embedded objects are not imported as audience lyrics. Separate proven song-title headings are omitted from new song imports; title-only cues and Scripture references remain. Supported PNG/JPEG/GIF/WebP backgrounds (including inherited layout/master backgrounds and uncropped full-frame pictures behind text) and solid colors are recovered into local media. Cropping, rotated images, gradients, video posters and external assets may require a replacement background. External relationships are never fetched. Office object animations are not recreated. This is editable text/background recovery, not OCR or a complete visual PowerPoint conversion.
- Files: up to 1,000 per review queue; Office exports up to **20 MiB compressed / 64 MiB expanded**, up to **500 slides**, and up to **2,000 characters per slide/output**. The complete saved song, including its chart and deck, must fit Lucent’s **2 MiB document limit**; split larger imports into smaller songs. Corrupt, encrypted or unsupported exports receive a file-specific error. Failed or stale saves retain the preview so you can retry or create a copy.

## Direct Google selection

An in-app Google sign-in/file picker is **not configured**. This app currently has no Google OAuth client, file-picker integration or token handling for private document exports. A future picker needs an application OAuth client/consent configuration, desktop/browser redirect handling and file-specific permission such as `drive.file`, followed by export from the selected file only. It must be implemented and verified before it can be offered as working. No public link sharing, signed-in-session scraping or broad Drive access is required by the local upload path.
