# Two-display AirPlay rehearsal

At church, one TV showed the service; both TVs showing it together did not pass. The exact receiver-side cause is not established. This candidate removes Lucent's shared routing process and improves recovery; the physical two-TV result still needs checking at the venue.

## What changed

Each display now owns one native process, one `AVPlayer` and its own route picker. Displays 1 and 2 share the encoded lyric feed; display 3 uses the separate lyric/chord feed. Choosing, closing or retrying one picker keeps the other players and their renderers running. The operator can close/reopen its window without ending AirPlay. Disconnect stops all owned players and revokes their temporary viewing credentials.

Each card distinguishes choosing a receiver, waiting for video, sending, a lost connection, a stalled playhead and a failed player. A selected route needs advancing playback before it says it is sending. **Retry this display** replaces only that player. Native configuration accepts one player, a bounded file and a canonical private IPv4 video URL. New actions remain restricted to the trusted operator window. Packaging seals and verifies the native helper app’s resources before signing/verifying the parent app; an executable-only signature is not sufficient.

This uses Apple's public [player-bound route picker](https://developer.apple.com/documentation/avkit/avroutepickerview/player) and [external-playback status](https://developer.apple.com/documentation/avfoundation/avplayer/isexternalplaybackactive). Neither provides proof that the physical TV is showing the latest Lucent cue. Process isolation is the tested mechanism, not proof of simultaneous wireless receivers, matching latency or universal AirPlay support.

## Next venue test

Use the verified preview.14 Mac candidate; preview.13 lacks the separate-player changes. The local Apple Silicon archive is `release/Lucent Worship Local-darwin-arm64.dmg`; verified downloadable archives are recorded in their workflow run. Use the archive for installation rather than the intermediate app in the build folder. The [December 13 installation and saved-library comparison](../MAC-READY-VERIFICATION-2026-12-13.md) passed on this Mac; it is ready for the next physical two-TV rehearsal.

1. Choose **Displays → Two matching displays**. Open a saved or synthetic service, then its presenter and **Connections**.
2. Under AirPlay, choose **Choose AirPlay receivers**. In **Display 1**, select the left TV.
3. Choose **Choose display 2 →**, then select the right TV. Choose **Back to Lucent**. Closing a receiver picker keeps its video running.
4. **Go Live → Show**. Check both TVs show the same lyric. Test **Next**, **Previous** and **Blank** from the phone.
5. If one TV loses its picture, use that display's **Retry this display** and choose its receiver again. Check the other TV stays on its current cue throughout.
6. Close a receiver picker and confirm both actual pictures keep playing. Check both cards and TVs, then **Disconnect wireless outputs**. Repeat after reconnecting. Keep the host awake.

If phone access is interrupted, output goes black when its live session expires. Restore phone access and use **Go Live → Show** again. The players can remain open while the expired program is black.

For three outputs, save **Three displays** first, choose the two lyric TVs and assign the musician TV in **Display 3 · Lyrics + chords**. A two-display layout omits the third card and its player.

## Evidence and limits

- `tests/native-airplay-lifecycle.test.js`: isolated failure, stale callbacks, cancellation, partial startup, playhead stalls and per-display retry.
- `scripts/airplay-players-rehearsal.mjs`: real native processes and generated video, hidden-picker playback, terminating/replacing player 2, private URL/configuration rejection and complete cleanup.
- `scripts/secure-native-desktop.mjs`: the packaged Mac app, verified HTTPS phone commands, actual lyric/chord pixels, independent process recovery, shared blank/show, operator reopening and network/renderer recovery. Version 4 reports require the new isolation/retry checks.
- `scripts/secure-connections-browser.mjs`: desktop/tablet/phone layouts, two/three display cards and targeted Choose/Retry commands in isolated browser libraries. Native controls are mocked in this layout test.

All rehearsals use synthetic content and temporary profiles. Exact binaries are identified by hashes in their reports. No physical receiver was selected during automated checks; phone trust enrollment, OS restart and simultaneous TV playback remain venue checks. The installed app and normal saved profile are kept separate from the candidate and its test profiles.
