# Free song discovery and remembered display layouts

Branch: `forge/local-first-reliability-20261115`, continuing `88e42494051aafc7b3a6f2f0755176c61b41a1f2`. No publishing, deployment, backend changes or legacy SQL. The local commit containing this report identifies the hand-back source.

## Result

First launch asks for two lyric displays or three displays including chords. The choice persists across refresh and app quit/relaunch. **Display settings** is the place to change it; opening windows uses the configured count. The presenter uses saved intent rather than receiver connection counts, so a temporary disconnect cannot reshuffle the layout. Two-display mode removes both the third program monitor and third preview panel. Switching to two during a live run closes native output 3 and makes an existing auxiliary receiver capability read black, while the two audience outputs retain their current cue. Paired controllers use the host setting. Settings use a stored revision and reject competing writes; a browser must pair before changing the host's layout.

Browser-only layout storage is local to that browser. A desktop/hub stores its authoritative layout in the existing local SQLite settings table. No cloud credentials are involved. This saves the logical two/three-display layout; physical monitor positioning/fullscreen assignment remains dependent on connected hardware and is not claimed as verified here.

Send to displays is a compact action aligned alongside the shared transport rather than spanning the bottom. Controls have consistent padding, minimum heights and gaps. Header actions wrap; startup choices use clear selectable cards. Light and dark appearance are preserved. The all-slide rail and private preview remain separate from audience output.

## Free songs, without a subscription

The bundled catalog contains **72 English hymns with publisher lyric/chord charts**. Examples include Amazing Grace, Be Thou My Vision, Blessed Assurance, Holy, Holy, Holy, Doxology, It Is Well with My Soul and What a Friend We Have in Jesus. **Songs → Find free songs** searches the local catalog, previews paired lyric/chord pages and saves an editable song with attribution. An existing song or archived identity is never silently overwritten.

The assistant matches saved Songs first, then this free catalog. Its reviewed acceptance saves found songs locally and creates service snapshots containing the complete lyrics/chords and source attribution. Missing songs outside the collection remain explicit; Lucent does not pretend to fetch every modern worship song or invent a published chart. AI generation is optional for catalog search: direct search/import works offline without a model host.

Publisher: [WorshipCommons free hymns](https://worshipcommons.org/hymns/), with public song records at `https://api.churchapps.org/commons/songs`. Example [Amazing Grace record](https://api.churchapps.org/commons/songs/YxPfAFYWOaG), [song page](https://worshipcommons.org/songs/amazing-grace-YxPfAFYWOaG/). The publisher states public-domain status under US law; other countries may differ. Only records marked PD for text, tune, arrangement and any translation are accepted. Recordings, images and copyrighted modern arrangements are not imported. No copyrighted song material was used as a test fixture.

The development builder selects a bounded 120-candidate collection and excludes 48 records lacking complete component rights or safely aligned charts. `evidence/free-song-catalog-build.json` records exclusions. The publisher chord tokens are aligned to exact lyric words and existing page limits; ambiguous or unsupported charts fail rather than dropping words or guessing chords. Every included chart has automated word-for-word paired-page checks. Imported songs retain original per-component rights and attribution. See `public/songs/FREE-SONGS-NOTICE.txt`.

To regenerate deliberately, save the public listing and run `node scripts/build-free-song-catalog.mjs <listing.json>`. Publisher records are cached under ignored `release/free-song-source/`; an intentional refresh should clear that development cache first. Normal app startup never downloads these records. The 72-song catalog and notice are mandatory offline-shell files, bringing the verified local shell to **19 files**. Once accepted, saved services keep full snapshots independently of later catalog changes.

## Verification

- Unit tests: **220/220 passed**; lint, typecheck and production build passed.
- Chrome and WebKit: six targeted checks each cover first-run choice, refresh without repeated setup, catalog import, duplicate refusal, two-display panel removal, compact Send, Settings-only changes, three-display restoration, light/mobile fit, stopped-server refresh, separate audience playback and finding/saving a different free song offline.
- Existing Chrome library rehearsal: 13 checks passed, including active editing, failed-save retention/retry, save/reopen, complete backup/restore, countdown/motion and offline audience output.
- Existing Chrome media rehearsal: six checks passed, including original image/video bytes, complete service export/import, server-stopped playback and media-eviction recovery.
- The native assistant rehearsal uses a disposable profile and requests Amazing Grace before it exists in Songs. It checks real bundled inference, reviewed import/save, three native output feeds, live change to two, third-window closure and panel removal with the other outputs unchanged, paired phone-sized inference/sync and settings propagation, cancellation and quit/relaunch with the saved two-display layout. The actual physical phone and TVs remain unverified.

Machine-readable results: `evidence/songs-display-browser-{chromium,webkit}.json`, `evidence/assistant-desktop-macos-arm64.json`, `evidence/assistant-artifact-integrity.json`. Local screenshots include `presenter-two-displays-*.png` and `presenter-mobile-three-displays-*.png`. Test profiles are isolated from the actual user profile.

## Remaining limits

This remains a working-branch build. Physical TVs/casting/cables, physical iPhone/iPad Wi-Fi control, OS device restart, other native OS runtimes and refreshed Docker/download bundles need separate checks. The current Apple Silicon artifact includes the bundled model; other platform artifacts remain explicitly labelled older checkpoints. Catalog coverage is finite and source/arrangement review remains appropriate before a service. There is no paid song-provider integration in this change.

Before updating the actual app, the user's **Service 1 test wth AI** was open live with four items/seven cues. Live was ended and Back to editing confirmed **Saved on this device**, with **10 saved documents and 3 media files**. The app was then quit through the UI. No service was discarded or overwritten.

## Final app hand-back

The final actual app was reopened through its normal Mac UI. It retained **10 documents, 3 media files and 6 saved services**, including **Service 1 test wth AI** with four items/seven cues. The existing three-display arrangement was saved through the first-run chooser, and a later quit/reopen retained **Display settings · 3 displays** without asking again. Existing pairing remained; session phone access is listening at `http://192.168.1.51:47832/local-library`, with startup phone remembering still off. Three configured output windows were opened. The preserved test service is open in the updated presenter, **off air with black outputs**, ready for Go Live → Show slide. No catalog hymn was inserted into the real profile during testing, and no saved service was discarded or overwritten.

The finishing UI check also corrected the presenter’s initial focus/scroll jump so its title and top controls remain visible on opening. Connection buttons have consistent spacing, and the setup dialog is labelled Display Preferences rather than an add-content dialog. A final native library regression run passed all four save/restore/display/relaunch checks after these presentation changes; the actual model/song-discovery inference used the same unchanged assistant backend, followed by a fresh packaged-file integrity check. `evidence/free-songs-display-checks.txt` retains logs. Physical monitor positioning, TV painting/casting and a physical phone remain outside this isolated rehearsal.

The final Mac DMG passed `hdiutil verify`; its ZIP passed `unzip -tq`. DMG SHA-256: `cbc919c51416c6fde2c6a4ee08e4997ae7101920d640786cb46f476b091673fd` (1261404410 bytes). The local download index/checksums identify this artifact; they do not certify Gatekeeper/quarantine behavior or another OS.
