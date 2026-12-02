# Linked displays and multi-item live services — 2026-11-29

Historical checkpoint: [Saved services and appearance](SAVED-SERVICES-APPEARANCE-2026-11-29.md) adds full live-queue saving and light/dark themes.

Continues `forge/local-first-reliability-20261115` from `67bc97b05dcd6af704427e4fdc9d20fe0eddf31b`. This supersedes the independent third-presentation controls described in the earlier operator-view checkpoint.

## Current workflow

- Product labels use displays. The broadcast button is **Go Live**, changing to **End Live** while publishing. A live session starts black and requires Show or Send.
- Displays 1 and 2 always receive the current slide's lyrics. Display 3 automatically receives that same slide's saved `musician_text` (lyrics with chords), falling back to its lyrics when no chord version is saved. The optional musician link carries the same chord frame. No separate third-deck choice is needed.
- One shared Previous / Next / Blank / Show transport, one Send action, direct jumps and keyboard shortcuts control all outputs. The hub accepts the frames together in a single publish operation. Receivers poll independently; this is coordinated cue control, not frame-accurate hardware synchronization.
- Thumbnail browsing privately selects both lyric and chord previews. Chords stay off the main pair; private notes and upcoming cues stay off every output.
- **Add saved song or slide deck → Add to live service** appends validated detached snapshots without changing the active cue. Repeated songs and multiple slide decks are supported. The live queue is limited to 200 items / 2,000 slides, and failed additions retain the current service. These on-the-fly additions last for this session; prepare and save a **Setlist** to reuse a service after closing. Existing saved setlists can already contain multiple songs/decks and retain their snapshots.
- Song and presentation editors label the two versions as Lyrics and Lyrics + chords for display 3. The app does not invent chords. Multi-page song sections require matching chord pages separated by a line containing `---`; mismatched pages fail with a clear repair instruction rather than repeating an unrelated section of chords on every page.

## Verification

- 176 unit tests, repository lint, typecheck and production build passed; final offline shell includes 14 launch assets. Added tests cover automatic frame routing/private field exclusion, linked blackout, matching chord pagination/repeated sections, multiple queue items/repeats, snapshot isolation and rejected archived/oversize additions.
- Chrome and WebKit: 11 checks each on the active route. Three actual browser output windows show correct lyrics/chords; one transport and shortcuts advance/blank together; private previews remain private; a second paired operator monitors without changing ownership; five full thumbnails and pinned shared controls fit the tested desktop/tablet/phone viewports; appending songs and slide decks leaves current output unchanged; crossing item boundaries switches lyric/chord versions together; loss expires all outputs to black; local-audience recovery works without the hub.
- Existing paired-device hub regression passed, including delayed-start lockout, reconnect, expiry, interrupted startup cancellation, restart and read-only display permissions. Existing service regression passed, including concurrent editing, failed saves, snapshots, backup/restore and prepared service use with the server unavailable.
- Rebuilt macOS ARM64 package passed the isolated native hub rehearsal: three native outputs, a separate phone-sized Chrome controller, automatic chord output on the song cue, linked blackout/show, operator close/reopen, app quit/relaunch and retained pairing/library. Fullscreen was bypassed in the automated native check; this does not prove physical display placement.
- The normal Mac app was reopened and LAN enabled at the same phone address. Existing pairing/library were retained. Added original demo chords to **Lucent Demo — Morning Light**, explicitly refreshed both saved song occurrences in **Lucent Demo Service**, and saved the setlist. Three display windows were reopened and armed. The operator is left off air with song cue 3 privately previewed, so the phone can claim Go Live. No broadcast ownership was taken from the phone for this manual check.

- Both local Docker downloads were rebuilt for ARM64 and AMD64. The ARM64 image passed the full 15-check paired-device browser rehearsal; AMD64 startup/health/local-entry passed under QEMU emulation. Both exported archives loaded successfully. This is not a native Windows/Intel desktop test. Mac ASAR matches all current browser assets and five runtime files (24 matches), and its ZIP passed archive integrity checks. See `evidence/linked-package-sha256.txt` for download checksums.

## Try it

Refresh the paired phone at `http://192.168.1.51:47832/local-library`, open **Setlists → Lucent Demo Service → Go live with setlist**, press **Go Live**, choose cue 3 and **Send to displays**. The matching pair shows the original lyric while display 3 shows its saved chords. Next / Previous / Blank control all three. Use the live queue below the previews to add another saved item. Save a setlist before rehearsal when the combined order must survive closing.

No cloud credentials, publishing, deployment, push, merge, live backend changes or setup SQL. Physical TVs, device sleep/restart, physical-phone review of this revision, native Windows/iOS builds, signing and notarization remain separate checks. Browser viewport testing does not prove every device.
