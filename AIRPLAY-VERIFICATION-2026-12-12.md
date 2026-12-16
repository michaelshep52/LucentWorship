# AirPlay candidate — December 12, 2026

Branch: `codex/google-export-imports-20261206`. Runtime changes: `7a9fbb92c3810bf63b462b594395e83866216b9f`; final verification code: `7f007a875e72d4634f53b604792d93c29f0509b2`. Version: `0.1.0-preview.14`.

This is prepared for the next venue rehearsal. **Two simultaneous physical AirPlay TVs have not passed.** One TV showed the service at church; the user left before further hardware testing. The exact receiver-side cause remains unconfirmed.

## Changes

- Each display owns a separate native process and player. Matching lyrics share only the encoder; chords remain a separate feed. Choosing or retrying one player leaves the others running.
- Each card distinguishes choosing, waiting, sending, disconnected, stalled and failed states. Sending requires an external route and advancing playback. Old helper messages cannot revive a replaced player. A pending retry cannot restart after Disconnect.
- Receiver pickers can hide while video continues. Closing/reopening the operator with phone access off retains the players. Shared-renderer or host-network loss still stops the pipeline safely.
- Native configurations are bounded, allow one player, and accept only a canonical private IPv4 video capability URL. The native helper's complete bundle resources and the parent app are ad-hoc signed and verified. New Choose/Retry actions remain unavailable to read-only outputs.
- Current display/phone instructions describe these controls and distinguish native Google Cast from its older Chrome fallback.

## Verified locally

368 Node tests, lint, typecheck, production build and dependency audit passed; the audit reported zero known vulnerabilities. Targeted AirPlay tests cover crash/retry, stale messages, stalls, lost routes, partial startup, malformed helper output and cancellation.

The actual Mac disk image restored and reopened a synthetic service, preserved media/settings, switched between two/three outputs and ran separate lyrics/chords. The packaged native rehearsal passed 15 HTTPS, pixel-decode, independent-player and recovery checks. Five real-player checks verified unsafe-input rejection, hidden-picker decoding, terminating/replacing only player 2 and complete cleanup. Five desktop security checks and five actual fused-app checks passed, including rejected startup-code tampering and saved-service quit/relaunch. Connection controls passed Chromium and WebKit at desktop/tablet/phone sizes, including a two-display layout with no chord card.

Independent player status messages can arrive at different times. The final rehearsal waits for actual progress from every required player within a deadline, instead of assuming one fixed pause proves progress. No progress threshold or release gate was removed.

An extra helper signature check exposed an incomplete resource seal, which packaging now fixes before signing the parent. Synced-folder Finder metadata also interfered with a source-folder app test. The actual fused-app test passed from an unchanged private copy with its existing signature verified; its main inspector remained disabled. The downloadable archive is kept separate from the intermediate build folder.

Exact local binary hashes and reports are in [local evidence](evidence/airplay-20261212/local-build.json). On December 12, Intel verification was blocked by the checksum-pinned verifier's HTTP 429 response. **December 13 update:** [final platform verification](https://github.com/michaelshep52/LucentWorship/actions/runs/49064005835) now passed on all six desktop targets, source and Docker. An Intel-only retry also recovered a transient busy disk-image operation. No checksum requirement or gate was weakened. Release publication was skipped. The [run summary](evidence/airplay-20261212/ci/run-summary.json) and [34 retained passed reports](evidence/airplay-20261212/ci/collection.json) record exact source/artifact identities, separately from local binary hashes.

Rehearsal fixes preserve every gate: bounded waits replace indefinite waits, Windows retries deletion of its disposable executable, and operator reopening follows the native window's close event. An intentional phone outage must expire to black before explicit Go Live restores the feeds. The four-second safety lease is unchanged. The [attempt history](evidence/airplay-20261212/ci-attempts.json) and partial reports retain prior failures and cancellations; they are not counted as complete platform passes. Run 24 passed Apple Silicon, Windows, Linux, source and Docker; Intel's window-event wait failed and prompted the native-close correction. The exact corrected rehearsal passed all 15 assertions plus cleanup locally.

The [native receiver picker](evidence/airplay-20261212/local/native-airplay-picker.png) and [two-display phone controls](evidence/airplay-20261212/local/phone-two-display-controls.png) have separate visual evidence. The phone layout uses a mocked native bridge; it does not prove a physical receiver connection.

An extra [manual Close-button attempt](evidence/airplay-20261212/local/manual-close-attempt.json) timed out before that action: computer-use automation could not bind to the temporary accessory window. It made no assertion about the traffic-light Close button. Automated picker hiding, decoded playback and crash/retry passed separately; actual Close remains a manual check.

## Saved work

During the December 12 candidate rehearsals, the installed preview.13 app was not replaced. A read-only comparison matched all **642 normal-profile files / 143,502,531 bytes**, plus the installed app's ASAR hash, before and after those rehearsals. No real database was opened for migration or restored over current data. Only aggregate hashes/counts are retained in [preservation evidence](evidence/airplay-20261212/saved-profile-preservation.json). On December 13, the user authorized installation; [the installed preview.14 and its post-launch data comparison passed](MAC-READY-VERIFICATION-2026-12-13.md).

No main merge, public release, deployment or live backend change was performed. Existing private backups were retained.

## Next test

Use the installed preview.14 for the next venue rehearsal; preview.13 lacks these changes. The local Apple Silicon archive is `release/Lucent Worship Local-darwin-arm64.dmg`. Published downloads have not been replaced. See the [short two-TV venue check](docs/AIRPLAY-TWO-DISPLAY-CHECK.md): select the left TV for Display 1, choose Display 2 for the right TV, return to Lucent, Go Live/Show, and verify both actual screens through Next/Previous/Blank and a single-display retry.

AirPlay remains buffered and receiver-dependent. Physical two/three-TV playback, wireless cue timing, real phone trust enrollment and device restart remain separate checks; local decoding and an active route do not prove the latest cue is on a physical screen.
