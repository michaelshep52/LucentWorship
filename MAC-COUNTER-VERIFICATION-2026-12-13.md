# Mac display-counter update — December 13, 2026

Preview.15 includes native AirPlay and Google Cast connections in the presenter counter on the Mac and paired phone. The old counter omitted native routes even when the TVs worked. It now requires recent playback reports, expires stale counts, excludes hidden encoders and keeps musician outputs separate. Receiver URLs, capabilities and device identities are not sent with this status.

Runtime source: `codex/google-export-imports-20261206` at `71e1eca2f4deb2f9eb87b51d5d53d8c45ccce947`. [Exact Mac package hashes](evidence/native-counter-20261213/local-build.json) identify the installed Apple Silicon build. No main merge, public release or backend change was performed for this update.

## Checks completed

- 374 Node regressions, lint, typecheck and production build passed.
- [Chrome](evidence/native-display-counter-chromium.json) and [WebKit](evidence/native-display-counter-webkit.json): two operator contexts, including a narrow phone, count two native lyric routes and one separate chord route; disconnect, stale reports, recovery, Next, Blank/Show and unavailable status pass. These use synthetic transport reports through the authenticated hub.
- [17 packaged Mac checks](evidence/native-counter-20261213/secure-native-desktop-darwin-arm64.json): verified HTTPS phone commands, native status integration, three separate real local players, lyric/chord video pixels, per-player retry, renderer/network recovery and cleanup passed. Injecting the stream-write failure clears outputs/counts, keeps phone control and permits a clean restart.
- [Five checks on the actual fused download](evidence/native-counter-20261213/security-lockdown-desktop-darwin-arm64.json): security restrictions, offline service/media reopening, audience isolation, local AI inference, authenticated phone access/revocation and rejection of modified startup code passed.
- The installer was extracted and signature/integrity verified. A fresh closed-profile backup was verified before replacing the app. The previous preview.14 app is retained privately for rollback. The installed About window confirmed preview.15.
- [Post-launch preservation comparison](evidence/native-counter-20261213/installed-preservation.json): all 1,299 document rows, 184 media records/bytes, four browser preferences, display layout, update preference, hub credentials/data and phone trust identity are compared with the backup. This includes 277 active songs, 166 services, 38 presentations and 662 restore points. Private content and credentials stay outside Git.

## Retest at church

Open **Phone Demo — December 2 → Open presenter → Connections**. Choose the left TV using display 1's purple AirPlay button and the right TV using display 2's. Close old Lucent phone tabs and reopen the secure address shown by the Mac; the existing phone pairing is retained. Use **Go Live → Show**. Both active routes should produce **2 lyric displays connected**. Next, Previous and Blank should keep both connections counted; disconnecting one should reduce the count to one.

The user reported both TVs showing matching lyrics/backgrounds through Next/Previous/Blank on preview.14; that [physical observation](evidence/native-counter-20261213/church-observation.json) precedes this counter update. Preview.15's counter still needs confirming on those actual TVs. Connection counts do not verify the latest physical pixels or frame-perfect timing. The original cause of the later stream-write error remains unknown; injected failure/restart is verified. Device restart, physical receiver loss/rejoin and additional OS/receiver combinations remain open. This is a tested preview, not a universal release-ready claim.
