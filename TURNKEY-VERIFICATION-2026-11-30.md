# Local service and distribution verification — November 30, 2026

Branch: `forge/local-first-reliability-20261115`. Starting commit: `4b1a27b75465e27544319fc5c52ec7f2245fcd35`. This report accompanies the local commit containing it; use `git rev-parse HEAD` for its exact SHA. No publishing, deployment, backend changes or legacy SQL were performed. Fixtures contain synthetic original lyrics only.

## What changed

- Whole live services remain named setlist snapshots, including multiple songs, presentations, repeats, chord lyrics and private notes. They reopen after restart without rebuilding the queue. Saving creates a named copy; failed saves preserve edits and stale/concurrent saves are refused.
- Local hub controls are accessible during rehearsal. Direct song rehearsal now keeps saved-content sync running. A paired phone can open all three native host outputs in one action without claiming the live broadcast. All output windows share cue/blank control; the first two receive matching lyrics and the third receives chord lyrics.
- Display status requires an armed, visible receiver acknowledging the committed current run/sequence. Polling an unstarted receiver is not readiness. Short display codes issue read-only credentials; they expire after ten minutes and permit two lyric receivers and one chord receiver. They cannot pair an operator. Revocation removes codes and credentials.
- Address selection follows current local adapters and refreshes when focus returns. Manual overrides persist explicitly. Remembered phone access is opt-in and can be turned off durably. Request timeouts cover both response and body and support browsers without `AbortSignal.timeout`.
- Desktop launch verifies its bundled assets and local entry. Startup removes obsolete launch service workers/cache storage from its own loopback origin, retaining IndexedDB, settings and pairing. Native readiness checks the bundle and saved records directly. Browser readiness still checks cached bytes, documents and recovery behavior.
- New locally drawn icon, clearer connection cards, light/dark operator appearance, receiver joining and a browser handoff for casting. Lucent source now uses MIT, selected by the owner; dependency notices retain their own licenses.
- Native packaging supports macOS, Windows and Linux, ARM64/x64. macOS has a drag-and-drop DMG; Windows is portable ZIP and Linux is tar.gz. Docker launchers load prebuilt local image archives, retain the named volume, refuse remote Docker contexts and wait for health readiness. No paid Apple account was used; artifacts are unsigned.

## Checks actually passed

- 189 unit tests, lint, typecheck and production build. Test logs are copied to `evidence/turnkey-*.txt`.
- Chrome installed app: current manifest launched standalone at `/local-library` with server stopped, retained its saved song and refreshed. Launch used the Chrome PWA protocol, not a physical OS icon click. See `evidence/installed-entry-results.json`.
- Chrome active local route: offline preparation, stopped-server refresh/reopen, separate audience, removed/corrupt cache, removed IndexedDB, recovery, no external requests. See `evidence/browser-results.json`.
- Service browser: songs, presentation editing, ordered setlist snapshots, concurrent edits, failed save protection, backups and restore; see `evidence/service-browser-results.json`. The prior large-backup browser evidence is `evidence/backup-browser-results.json`; it is not a new run in this turn.
- Chrome and WebKit receiver connectivity: join, role restrictions, ready acknowledgement, refresh, revoke/recover and direct-song saved-service sync; see `evidence/connectivity-browser-{chromium,webkit}.json`.
- Chrome and WebKit operator layout: six viewport sizes, dark/light, visible current output, scrollable cues, live additions, named full-service saving, failure recovery and linked displays. See `evidence/operator-layout-results{,-webkit}.json`.
- Packaged macOS ARM64: prepare/edit/save, paired phone-sized controller, three independent native receiver windows, shared controls, receiver isolation, quit/relaunch persistence, full queue restored, obsolete worker/cache retirement preserving data/theme/pairing, remembered phone access and persistent disable. See `evidence/native-macos-arm64-2026-11-30.json`. Casting handoff was validated with a mocked browser opener, not a physical Cast/AirPlay receiver.

- Fresh Docker ARM64 and AMD64-under-QEMU images passed full browser service/edit/conflict/three-receiver/disconnect/restart rehearsal without external requests. See `evidence/turnkey-docker-{arm64,amd64-emulated}.json`. The first emulated attempt hit a connection reset after restart because the harness assumed readiness after 1.5 seconds; the corrected harness waits for a successful health response before continuing, and the complete rerun passed.
- Actual bundled Docker Start/Stop/Start was verified in Ubuntu ARM64: image loaded from archive, Compose started without build/pull, health readiness passed, initial setup code was displayed, and the named volume/same hub identity survived Stop/Start. See `evidence/turnkey-docker-launcher.json`. Windows launchers were not executed on Windows.
- Actual normal Mac app reopened with its existing four saved documents, demo setlist, lyric/chord previews and three native windows. Phone access is enabled for this session; remembered startup remains off unless explicitly selected. Actual Chrome navigation to `http://192.168.1.51:47832/local-library` succeeded after the user-authorized local-network permission change. This proves access through the Mac LAN address on the same Mac, not from a physical phone.
- Six native packages matched current runtime/source bytes, all 15 launch files and local manifest entry; dependency notices were included. See `evidence/desktop-artifact-integrity.json`. `evidence/download-artifacts.json` records archive sizes and SHA-256 checksums; local download instructions are in `release/START-HERE.html`.

## Launch and user rehearsal

Open `release/START-HERE.html` for artifacts. On this Mac, open `release/Lucent Worship Local-darwin-arm64/Lucent Worship Local.app`. Its stable local entry is `http://127.0.0.1:47831/local-library`. Its optional phone listener uses port 47832; take the current LAN address from **Connections**, rather than retaining an old adapter address. Keep the computer awake and all devices on the same trusted local network. If connection fails, check Wi-Fi isolation, host firewall and browser local-network permission. A loopback rehearsal does not prove these network conditions.

Open **Setlists → Lucent Demo Service → Go live with setlist**. Go Live starts black until Show slide. In the live queue, add saved songs/presentations, enter **Live setlist name**, and choose **Save live service as setlist**. Return to the library to reopen that named service. The original normal app profile and its documents were retained; automated tests use separate temporary profiles.

Connect devices through **Connections**. Existing paired devices keep access. A new operator uses **Pair another device** and the short-lived code shown. A display uses the receiver URL and its read-only display code, or the host opens all three windows automatically. Display status acknowledges browser rendering; it is not proof a physical panel painted the frame.

## Boundaries before public release

- Intel macOS artifact built; Rosetta launch stalled before a first window within three minutes and was stopped. No physical Intel Mac test passed.
- Windows and Linux native artifacts require native OS runtime checks; packaging success alone is insufficient.
- A phone-sized Chrome/WebKit session is not a physical iPhone/iPad Safari test. Prior user pairing succeeded; current hardware LAN/casting must be checked by the user.
- Three windows on one physical screen were tested. Extended-display adapters, two matching TVs plus an independent third, device sleep/restart, receiver reconnect after physical power loss and actual AirPlay/Google Cast remain hardware checks. Mac app quit/relaunch is not a device restart.
- An iPhone/iPad alone is not verified to host three independent physical outputs. Docker needs a running host/runtime. Plain HTTP LAN access works while that host is available; browser offline installation requires a secure context.
- No universal casting protocol, automatic TV discovery, notarization or signing is promised. A display must accept the host's cables or a compatible browser/OS casting protocol. Official platform references: [Electron signing](https://www.electronjs.org/docs/latest/tutorial/code-signing), [Chrome casting](https://support.google.com/chrome/answer/3228332?hl=en), [Apple display/AirPlay help](https://support.apple.com/en-ie/guide/mac-help/mchld7e543a0/27/mac/27).
- Legacy cloud routes and broad legacy SQL policies have not been approved or applied. Core local use requires no cloud credentials. Keep document backups and the Docker hub volume; sync is not backup.
