# Lucent verification checkpoint — December 12, 2026

This is a rehearsal candidate, not a production-readiness declaration. All tests used synthetic content or isolated copies. No main merge, release publication, deployment or live backend change was performed.

## Source and downloads

- Branch: `codex/google-export-imports-20261206`
- Candidate source: `7e2dfa6a21bcc6ec8b35160a2baa319732fb763b`
- Version: `0.1.0-preview.14`
- [Final platform check](https://github.com/michaelshep52/LucentWorship/actions/runs/49049295147): **passed**; the publication job was skipped.

The workflow built and rehearsed the actual archives on Apple Silicon Mac, Intel Mac, Windows x64, Windows ARM64, Linux x64 and Linux ARM64 runners. It separately tested Docker AMD64/ARM64 and persistent service/media/settings after stop/restart. All six desktop targets and Docker passed. Native update checks passed on all four Mac/Windows targets before their downloads were staged. Linux uses manual updates.

| Check | Result |
| --- | --- |
| Source | 361 Node tests, Go tests, vulnerability scans, lint, typecheck, production build and current browser rehearsals passed |
| Apple Silicon Mac | Extracted app, secure phone/video recovery, actual fused-app tamper checks, real model inference and automatic upgrade passed |
| Intel Mac | Extracted app, secure phone/video recovery, security boundaries and automatic upgrade passed |
| Windows x64 and ARM64 | Extracted apps, nine secure-phone and nine native Cast/video checks each, and automatic upgrades passed |
| Linux x64 and ARM64 | Extracted apps, saved service, two/three output layouts, blank/show and quit/relaunch passed |
| Docker | Both image architectures and the actual bundled loopback launcher's persistence/conflict rehearsal passed |

The Intel job initially failed while ejecting its test disk image, before app rehearsals began. A retry of the same source passed without changing verification gates. [Downloaded reports and exact package hashes](evidence/ci-20261212/README.md) are retained in the checkout, with [job/artifact identities](evidence/ci-20261212/run-summary.json). Physical receiver tests remain separate.

## Changes in this session

- Native Mac video now has an attached video view for each player. The old helper could report a connection while its video-only item had no video output. Readiness now waits for video presentation and an advancing playhead.
- A request finishing on a partial/keep-alive connection after server shutdown now receives a safe close response, rather than crashing on a missing listening address. A real-socket regression reproduces the case.
- Optional Mac/Windows app upgrades verify exact GitHub release bytes/SHA-256, app identity, launch restrictions and Mac signatures. They make a cold verified copy of the saved profile, replace only the app, retain the prior app, check library startup, and attempt app rollback on failure. They never automatically overwrite the current library with a backup. Live/unsaved work blocks installation.
- Windows ZIP separators are normalized before the same traversal, drive-path, network-path and duplicate checks. Intel Mac packages receive an ad-hoc signature without an Apple membership.
- Docker launchers use loopback by default and retain the data volume. Secure LAN setup is explicit; the old forced plaintext LAN launch was removed.
- Browser/packaging rehearsals now follow the current library tools, active import/presenter routes and current TLS requirements. The README is shorter and identifies unpublished changes accurately.

## Local results

- 361 Node regression tests passed; lint, typecheck and production build passed; dependency audit reported zero vulnerabilities.
- Native Go helper tests passed, including unsafe paths/links, malformed identities, changed staging, failed-launch rollback, copy verification and Windows ZIP cases.
- Browser tests passed for offline library use, two lyric receivers plus chords, disconnect/recovery, import preview/save/reopen, first-use offline DOCX/PPTX import, bulk imports, AI/background UI and hardened connection/import boundaries.
- A real Mac app replacement between an older-version fixture and preview.14 passed. Document rows, media bytes and saved settings matched after reopening; its saved service and picture presented offline. The real fused app also rejected altered startup code, ignored unsafe Node launch overrides, denied output privileges, verified HTTPS and retained its saved service after quit/relaunch. Exact local hashes and limits are in the evidence JSON files; they do not substitute for the hashes of a later build.
- The final Intel Mac ZIP/DMG built and passed code-signature verification locally. The matching native Intel runner then passed the extracted-app, secure phone/video and automatic-upgrade checks.

## Your installed app and library

The installed Mac app remains preview.13 with the native video hotfix, ASAR SHA-256 `a64ddc226ef7bdb7987c6e4a32ad13d7c20fe16d73080f712037fb99d72727e5`. Its replacement was backed up, and independent before/after library audits matched all **1,299 document rows, 184 media records/bytes and four saved preference keys**, plus hub library/settings. The prior app and private cold profile backup are retained under Lucent Import Backups in Application Support. Real library content is not committed to this repository.

Later preview.14 upgrade rehearsals used disposable synthetic profiles. They did not replace the installed app or its library. Temporary test copies were removed after a low-space failure; the updater refused replacement and the tests now clean up automatically.

## Physical display result and remaining limits

**One physical AirPlay TV showed the service. Two simultaneous TVs did not pass.** The user left the venue before further hardware checks. This remains open; software player readiness and decoded test video do not prove both physical TVs show the current cue. Native Chromecast checks use synthetic receivers; the actual venue Chromecast setup still needs rehearsal.

Device restart, every supported OS revision, real phone certificate enrollment on each device, physical second/third displays, wireless cue latency and OS update/security prompts are not all verified. Casting is receiver-dependent and buffered; it is not universal or frame-synchronous. Google's receiver may need internet to launch even though Lucent's core preparation/presentation and local browser receivers work without cloud credentials. Legacy broad-access setup SQL was not applied; its deployed status is unknown. No application can promise to be unhackable.

## Reproduce

- Installed Mac: open **Lucent Worship Local** from Applications. Open a saved service and its presenter. Use the saved Displays layout, connect outputs, then **Go Live → Show**.
- Browser: in this candidate checkout run `npm ci`, `npm run build`, then `npm run preview -- --host 127.0.0.1 --port 4179 --strictPort`. Open `http://127.0.0.1:4179/local-library` with no cloud credentials. **Prepare offline launch** before stopping the server. `npm run test:library` automates the stopped-server rehearsal in a disposable library. A LAN controller still needs its running host; this is different from an independently prepared offline browser.
- Downloads: open GitHub Releases → Assets for published builds. This candidate is not published. Its review packages are available for seven days under **Artifacts** on the verification run, with exact artifact links recorded in the provenance JSON. For Windows, extract the outer `download-win32-x64` or `download-win32-arm64` artifact, then extract the matching `Lucent-0.1.0-preview.14-Windows-*.zip` and open the included executable. Mac uses the matching DMG; Linux users extract the whole matching CPU archive. See [download steps](docs/DOWNLOADS.md), [display setup](DISPLAY-SETUP.md) and [update recovery](docs/AUTOMATIC-UPDATES.md).
- Developer validation: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`; Go tests in `desktop/cast-helper`; native archive rehearsals in the downloads workflow. The workflow's verification files record each package's exact hashes and runner results.
