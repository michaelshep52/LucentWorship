# Mac installation and remaining checks — December 13, 2026

**Preview.14 is installed in Applications and its first normal launch passed.** The prior app and verified cold profile backups are retained privately. No public release, main merge, backend change or user-library upload was performed.

Runtime source: `7a9fbb92c3810bf63b462b594395e83866216b9f`. Final native rehearsal source: `7f007a875e72d4634f53b604792d93c29f0509b2`. This operation started on `codex/google-export-imports-20261206` at `ee69dfb16216fdf402c3a2be525a3e878a084374`; it changes verification records, not runtime code.

## Fresh software checks

- All 368 Node tests passed with no failures/skips. Lint, typecheck and production build passed; 22 offline shell files verified.
- Current npm and Go advisory scans reported zero findings. Native Go tests passed using Go 1.27.5.
- The actual existing DMG/ZIP and binary hashes match the previously tested candidate. The DMG checksum, complete extracted bundle signature and required desktop security fuses passed. Installation used a read-only DMG extraction, rather than the intermediate app in the synced build folder.
- The candidate completed a three-minute synthetic service loop with three native outputs, checking countdown, motion, lyrics/chords, Previous/Next and Blank/Show. It also passed switching to two outputs and quit/relaunch. The [report](evidence/mac-ready-20261213/service-soak.json) records exact duration/cycle count, zero renderer errors and zero external requests; the [retained harness](evidence/mac-ready-20261213/service-soak-rehearsal.mjs) extends the existing packaged-library rehearsal. This short loop is not a full-length church service or physical casting test.
- Five real native-player tests passed again from the DMG's helper, including hidden-picker decoding, rejecting hostile configurations, replacing only player 2 and complete cleanup.
- [Final CI verification](https://github.com/michaelshep52/LucentWorship/actions/runs/49064005835) now passed: both Mac, both Windows, both Linux targets, source and Docker. Intel-only retries resolved the earlier verifier rate limit and a transient busy disk-image operation; no source, checksum requirement or gate was changed. All [34 passed reports](evidence/airplay-20261212/ci/collection.json) are retained with their source/artifact hashes. Publication was skipped. These runner checks do not certify physical Chromecast or AirPlay receivers.

## Saved work and recovery

A cold snapshot matched all 642 original profile files before any installation. The candidate first opened a separate copy of that snapshot; every saved document, media record and preference matched the old app's audit. Installation retained the previous app, verified the replacement signature and left the normal profile byte-for-byte unchanged before launch.

After opening the installed app, a second cold snapshot and private-copy audit verified:

- All **1,299 document rows**, including deleted/archived records and original restore points, remain identical.
- All **184 stored media records and their bytes** remain identical.
- Active content remains **277 songs, 166 services, 38 presentations and 662 restore points**.
- All **four saved browser preferences**, display setup and update preference remain identical.
- Hub credentials, settings, saved documents and media remain identical; pairing was not reset.

The normal UI showed installed version `0.1.0-preview.14`, 166 services, light mode and the existing two-display setup. Browser/runtime cache files can change during a normal launch; the post-launch comparison checks actual saved records, media, settings and pairing rather than requiring caches to stay byte-identical. See [installation](evidence/mac-ready-20261213/installation.json) and [preservation](evidence/mac-ready-20261213/preservation.json) evidence.

A separate actual-library export/restore rehearsal passed through the candidate UI: **1,299 document rows and 167 referenced media assets**, in an **84,370,859-byte ZIP**, restored into a clean temporary library. Every document and referenced media byte matched; a repeated restore refused to overwrite the populated library; quitting/reopening retained the restored records. The content ZIP omits unreferenced media and application settings/pairing; the verified cold profile backup retains all of them. The ZIP, snapshots, detailed audits and prior app remain private in the operation's backup folder, outside Git. Only [aggregate results](evidence/mac-ready-20261213/backup-roundtrip.json) are committed.

## Next church test

Open Applications → Lucent Worship Local. Follow the [two-display AirPlay steps](docs/AIRPLAY-TWO-DISPLAY-CHECK.md): choose the left receiver for Display 1, the right receiver for Display 2, return to Lucent and use Go Live → Show. Check both real pictures through Next/Previous/Blank and retrying one receiver. The third chord output is optional and has its own venue check.

Two simultaneous physical TVs have **not** passed yet. Receiver timing, the native picker’s traffic-light Close action, phone-in-hand trust enrollment, venue Wi-Fi recovery and a physical computer restart remain unverified. No OS restart or security-setting change was performed during this installation. The current preview label remains appropriate.
