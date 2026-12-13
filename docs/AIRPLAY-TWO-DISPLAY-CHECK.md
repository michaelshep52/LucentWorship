# Two-display AirPlay rehearsal

On December 13, the user reported that both TVs showed matching lyrics/backgrounds and stayed together through Next, Previous and Blank using Lucent's purple AirPlay buttons on preview.14. The presenter incorrectly counted zero: it counted browser receivers but omitted native routes. Preview.15 adds fresh authenticated AirPlay/Cast status to the Mac and phone counters. See the [counter update and preservation checks](../MAC-COUNTER-VERIFICATION-2026-12-13.md).

## What changed

Each display now owns one native process, one `AVPlayer` and its own route picker. Displays 1 and 2 share the encoded lyric feed; display 3 uses the separate lyric/chord feed. Choosing, closing or retrying one picker keeps the other players and their renderers running. The operator can close/reopen its window without ending AirPlay. Disconnect stops all owned players and revokes their temporary viewing credentials.

Each card distinguishes choosing a receiver, waiting for video, sending, a lost connection, a stalled playhead and a failed player. A selected route needs advancing playback before it says it is sending. **Retry this display** replaces only that player. Native configuration accepts one player, a bounded file and a canonical private IPv4 video URL. New actions remain restricted to the trusted operator window. Packaging seals and verifies the native helper app’s resources before signing/verifying the parent app; an executable-only signature is not sufficient.

This uses Apple's public [player-bound route picker](https://developer.apple.com/documentation/avkit/avroutepickerview/player) and [external-playback status](https://developer.apple.com/documentation/avfoundation/avplayer/isexternalplaybackactive). Neither provides proof that the physical TV is showing the latest Lucent cue. Process isolation is the tested mechanism, not proof of simultaneous wireless receivers, matching latency or universal AirPlay support.

## Next venue test

Use the installed preview.15 Mac app for the counter retest; preview.13 lacks the separate-player changes. The local Apple Silicon archive is `release/Lucent Worship Local-darwin-arm64.dmg`; exact hashes are in the [local build report](../evidence/native-counter-20261213/local-build.json). Use the archive for installation rather than the intermediate app in the build folder. A branch build is not automatically a public GitHub download.

1. Choose **Displays → Two matching displays**. Open a saved or synthetic service, then its presenter and **Connections**.
2. Under AirPlay, choose **Choose AirPlay receivers**. In **Display 1**, select the left TV.
3. Choose **Choose display 2 →**, then select the right TV. Choose **Back to Lucent**. Closing a receiver picker keeps its video running.
4. Close all old Lucent phone tabs, reopen the secure control address, then **Go Live → Show**. Check the counter reaches **2 lyric displays connected** when both native routes are sending. Test **Next**, **Previous** and **Blank** from the phone; Blank should keep the two connections counted.
5. If one TV loses its picture, use that display's **Retry this display** and choose its receiver again. Check the other TV stays on its current cue throughout.
6. Close a receiver picker and confirm both actual pictures keep playing. Check both cards and TVs, then **Disconnect wireless outputs**. Repeat after reconnecting. Keep the host awake.

If phone access is interrupted, output goes black when its live session expires. Restore phone access and use **Go Live → Show** again. The players can remain open while the expired program is black.

For three outputs, save **Three displays** first, choose the two lyric TVs and assign the musician TV in **Display 3 · Lyrics + chords**. A two-display layout omits the third card and its player.

## Evidence and limits

- `tests/native-airplay-lifecycle.test.js`: isolated failure, stale callbacks, cancellation, partial startup, playhead stalls and per-display retry.
- `scripts/airplay-players-rehearsal.mjs`: real native processes and generated video, hidden-picker playback, terminating/replacing player 2, private URL/configuration rejection and complete cleanup.
- `scripts/secure-native-desktop.mjs`: the packaged Mac app, verified HTTPS phone commands, actual lyric/chord pixels, independent process recovery, shared blank/show, operator reopening and network/renderer recovery. Version 4 reports require the new isolation/retry checks.
- `scripts/secure-connections-browser.mjs`: desktop/tablet/phone layouts, two/three display cards and targeted Choose/Retry commands in isolated browser libraries. Native controls are mocked in this layout test.

Automated rehearsals use synthetic content and temporary profiles; their exact binaries are identified by hashes. No physical receiver was selected during automated checks. The user-reported preview.14 two-TV result is recorded separately from preview.15's automated counter checks. The updated counter still needs checking on the actual TVs; receiver-loss/rejoin, picker close/reopen and OS restart remain venue checks. Connected counts are transport evidence, not proof of the latest pixels or frame-perfect synchronization.
