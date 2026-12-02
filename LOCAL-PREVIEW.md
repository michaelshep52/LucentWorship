# Local preparation and audience rehearsal

The local entry is **`/local-library`**. It starts in **Services**, a list of saved running orders with a New service button. Songs, Scriptures and Animations open as saved-item libraries, with New/Open buttons to enter an editor. After Open service, its preview states what the presenter will show. It opens saved songs, scriptures, animations and services without a login, cloud credentials, Supabase, or external fonts. `/` and `/presentations/:id` still belong to the existing cloud app; the local path does not migrate those cloud libraries. For paired local-hub sync and two independent feeds across three TVs, read [Multi-TV local hub setup](MULTI-TV-LOCAL-HUB.md).

For the current verification results, packaging instructions, recovery steps and remaining limits, read [LIBRARY-VERIFICATION-2026-12-01.md](LIBRARY-VERIFICATION-2026-12-01.md) and the [distribution report](TURNKEY-VERIFICATION-2026-11-30.md).

## Run in a browser

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4179 --strictPort
```

Open `http://127.0.0.1:4179/local-library`. Keep that exact origin and port. Create or edit a song, save it on this device, then choose **Prepare offline launch**. Wait for the files-verified message and confirm the saved document count. Unsaved drafts are excluded. Reopen and refresh this entry with the server stopped before relying on the browser cache.

New Chrome installations use the local entry and a distinct local manifest identity. An existing shortcut installed from the old cloud app can still open the cloud app: recreate that shortcut from the local entry. Do not assume an old icon has been migrated.

## Prepare a saved service

Choose Scriptures, then New scripture or Open scripture to edit styled text and blank slides, add saved song pages, arrange slides and add private notes. Save the presentation. Choose Animations to create countdowns and motion slides. Choose Services, then New service or Open service; use Add content to select saved songs, scriptures and animations, order their snapshots and save the service. Later source edits or archives cannot silently change this prepared content; Update selected item from library is explicit.

In Connections, choose **Open 2 lyric displays** when there is no third chord screen, or open all three. The absent chord screen is optional; chord previews remain on the controller. Both setups share the same cue and blank controls.

Choose **Open presenter** on a saved service, or **Rehearse** for standalone scripture or animation slides. Inside the presenter, Go Live connects network outputs; Show slide reveals a cue. This live path starts black; open the audience window, then Show slide. Unsaved or stale documents are refused. Jump directly between service items and slides while preserving intentional blanking. Returning to the draft stops the audience session.

## Rehearse a song draft

Choose **Rehearse current draft**, then **Open audience window**. The separate audience window receives current lyric text and blank state only. Selected and upcoming cues stay on the operator screen. Next/Previous and direct jumps preserve intentional blanking; choose Show slide to reveal the selected cue. Back to draft stops the audience session.

Audience acknowledgment means a recent channel message was accepted. It does not prove that a physical projector painted the frame. Closed windows, missing first acknowledgments and stale acknowledgments now have recovery messages. Browser timer delays and OS sleep remain hardware rehearsal concerns.

## Recover missing files or data

The page rechecks cached bytes and readable saved documents on focus, visibility changes and approximately every five seconds while visible. This is a point-in-time check, not a promise against future browser eviction.

- Missing or damaged files with an open tab: start the same local server and choose Prepare offline launch.
- If only the recovery page can open: start the local server and choose **Recover local launch**, then prepare again. The recovery entry is `/local-library?recover=1`; it bypasses a stale navigation shell without deleting your database.
- Pending worker update: finish the rehearsal, close every Lucent client for that origin, and reopen with the server running. Updates never forcibly replace an active rehearsal.
- Missing data: restore your document backup. An empty library is explicitly reported as empty. App-file repair cannot reconstruct erased songs.

## Your own backgrounds and complete services

In a song or presentation, choose your own picture/video from the background controls. The file is copied into local storage; Lucent does not depend on its original path. Pictures support PNG, JPEG, WebP and GIF. Videos support MP4 and WebM when the device can decode them; H.264 MP4 is the practical choice for mixed devices. Background videos are muted and loop. Each file is limited to 100 MiB. Unsupported files and failed storage writes retain the previous background and show an error.

Each song requires a matching lyrics-with-chords page for display 3. You may save unfinished drafts, but adding/rehearsing a song requires all its chord pages. Multi-page sections use a line containing `---` between matching chord pages. Both versions appear together in the overview; navigation counts cue pairs, not separate slides. Save the song, scripture or animation, then add it to your service through Add content. The prepared service keeps its own slide snapshot and media references. Songs, presentations and setlists each show every slide in a scrollable overview; the service keeps the running order on the left. Later source edits do not silently change prepared snapshots.

Saving retains media on this device. **Export service with media** creates one complete `.lucent.zip` for reopening on another device. **Import complete ZIP** reviews it and creates a new service copy without replacing existing documents. **Back up library with media** includes original songs, scriptures, animations and services too; restore of a whole library requires an empty destination. Both ZIP paths include deduplicated original media bytes and verify their integrity. ZIPs are limited to 256 MiB; use smaller videos or separate services if the limit is exceeded. No partial package is presented as a successful export. Unsaved drafts are excluded.

For paired devices, wait for media to finish copying to the local hub before going live. Receivers stay black and unready until their background loads. Missing media requires reimporting the same file, restoring a complete package, or reconnecting to the hub. Refresh phones/displays after updating Lucent; older clients are explicitly refused when they cannot safely handle media. Plain HTTP LAN control needs the host running; independent cached offline launch needs localhost/HTTPS.

## Document-only backup and restore

The legacy document-only path remains available as **Document backup (no media)**. Choose **Download document backup**, then save **every** link displayed. A small backup stays a version-1 JSON file. Larger libraries use a version-2 backup set with files no larger than 16 MiB each. Keep all parts together. Media bytes and unsaved changes are excluded.

Choose **Inspect backup**, select every file from one set, review its document count, and choose Restore into empty library. Mixed, duplicate or missing parts are refused. Restore is one transaction and refuses any populated destination, including one containing archived records. Restoring is not a merge or an overwrite operation. Old single-file backups remain supported.

The document limit is 2 MiB including its saved identity. Oversize new saves fail before writing. Backup files retain revisions, metadata and recoverable archive records.

## Desktop preview

`npm run desktop:package` builds an OS-specific Electron bundle. On the verified Apple Silicon Mac this creates a `.app` and ZIP under `release/`. Open **Lucent Worship Local.app**. Its bundled server starts automatically at a fixed loopback origin; it launches the local route and blocks external app navigation and network requests. Its library belongs to its own desktop profile, separate from Chrome's library. Transfer a service or library using its complete media ZIP rather than assuming the profiles are shared.

The desktop bundle verifies and launches its own files without browser cache preparation. The offline panel checks the bundled launch files and readable local records. Startup retires old service-worker/cache files while retaining the library, settings and pairing. The package includes an unsigned drag-and-drop DMG on macOS; it is not signed or notarized.

## Docker

Run `docker compose up --build -d` with Docker's Linux-container support, then open `http://localhost:8080`. ARM64 and Intel/AMD image archives are under `release/`. See the current verification report for load commands, exact platform evidence and HTTPS/host configuration. Docker serves app files and an optional paired SQLite hub. Each client's local library remains in its browser profile; paired saved records sync through the persistent hub volume. Keep complete library/media backups. [Multi-TV local hub setup](MULTI-TV-LOCAL-HUB.md) covers the explicit LAN configuration and pairing.
