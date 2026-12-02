# Two lyric displays with optional chord output

December 1, 2026 · branch `forge/local-first-reliability-20261115`, continuing `02975486775a15134b34b862ba6156cab667ee5b`. This report accompanies the local commit. No publishing, deployment, main merge, cloud/backend or setup SQL changes.

## Use it

The updated Mac app has **Lucent Paired Media Demo** live on its first cue. Its monitors confirmed **2 main displays ready** and **1 chord display ready**. Three native display windows are open. Displays 1/2 show the saved plain lyrics; display 3 shows their matching chord version. The eight saved documents and three local media files remain available; no service was overwritten during this update.

Phone/iPad: open `http://192.168.1.51:47832/local-library` on the same Wi-Fi and refresh to load the new controls. Existing pairing is retained. Choose Setlists → Lucent Paired Media Demo → Go live with setlist, then Go Live / Take over display outputs to become the active operator. This explicit takeover keeps two devices from unknowingly competing. Use the one shared Next / Previous / Blank control. Phone access is on for this session; startup remembering remains off. The LAN address may change on another network.

In **Connections**, choose:

- **Open 2 lyric displays**: opens two matching audience windows on the host and closes its existing third chord window. The service keeps its current cue and live ownership. Chords remain visible on the controller. No third physical screen is required.
- **Open all 3 displays on host computer**: opens the matching pair plus a separate chord window. You can add the chord screen again while live without resetting the service.

An absent third receiver is labelled **OPTIONAL**, not a failed/missing required screen. A separate read-only chord feed remains available for a receiver if needed; choosing two host windows does not revoke previously issued remote display credentials. Mandatory song chord data remains saved with the service, independently of whether a physical chord screen is connected.

## Implementation and proof

The authenticated local `host.open-displays` command accepts only numeric counts 2 or 3; omission retains 3 for compatibility. Invalid counts fail before creating output links. Display-only credentials cannot perform the action. The native callback closes only the third host output in two-window mode. It neither claims nor resets live publishing. Hub capability discovery hides the two-window action on older hosts, and the UI verifies the host's reported opened count before reporting success.

- **205 unit tests passed**, including operator-only two-window opening, count validation, and unchanged run/sequence/content/ownership: `evidence/two-display-tests.txt`.
- Lint, typecheck and production build passed: `evidence/two-display-{lint,typecheck,build}.txt`. Final local shell verifies 15 files.
- The actual rebuilt Apple Silicon Mac app passed five isolated checks: complete service import; three-window lyric/chord routing with shared controls; switching to two windows while keeping the cue and controller chords; absent-third optional status; Next/Blank with two outputs; adding the third back without resetting; quit/relaunch and separate local audience privacy. `evidence/two-display-desktop-macos-arm64.json`.
- Chrome's complete seven-check paired-song browser rehearsal passed again, including actual local server stopped, refresh/reopen, separate audience and no external requests: `evidence/chord-pairs-browser-chromium.json`.
- The new Mac `.app` matches current `desktop/main.cjs`, local hub source and all 15 verified built assets: `evidence/two-display-mac-artifact.json`. Updated local download hashes are in `evidence/download-artifacts.json` and `release/SHA256SUMS.txt`.
- The real saved Mac profile was reopened through the UI after the isolated tests; its hub and three windows were restarted and both program monitors confirmed live lyrics/chords with 2+1 ready receivers. Physical phone reachability is left for the user's current test, not inferred from a listening address.

Reproduce after `npm run build`: `npm test`, `npm run lint`, `npm run typecheck`, `node scripts/chord-pairs-browser.mjs`, `node scripts/package-desktop.mjs --platform=darwin --arch=arm64`, then `node scripts/two-display-desktop.mjs`. Finish browser fixture generation before running the native check. The scripts use disposable profiles and original synthetic lyrics/chords, not user documents.

The source/browser build and Apple Silicon Mac package are current. Other native packages and Docker images retain the earlier media checkpoint; their labels and previous evidence remain separate. No claim of actual two/three TVs, casting, physical second display, physical iPhone/iPad Safari, OS reboot or other native OS runtime. The new setup is proven with two/three real native windows on one physical Mac screen. Reverting this local commit restores the previous three-window action without modifying stored services or pairing.
