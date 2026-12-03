# Preview download verification — December 2, 2026

Version: `0.1.0-preview.1`. Build source: `ad2e29c1b5bea8b8bd7cd9c704b1481f443ef2fb`.

[Final build and release run](https://github.com/michaelshep52/LucentWorship/actions/runs/47005108853) · [Downloads](https://github.com/michaelshep52/LucentWorship/releases/tag/v0.1.0-preview.1)

## What changed

- Short README with features, a device/processor download table and first-service steps. Separate installation, display and contributor guides retain the detail.
- Optional desktop update checks use the fixed public GitHub release feed, select the matching OS/CPU download and let users download, defer or keep their current version. Preferences persist independently of library/phone settings. Offline checks do not block local work. Update actions are blocked during live network presentation; the operator UI also suppresses them during local rehearsal. Installation remains manual for these unsigned portable apps. Bump `distribution/version.json` and push to main to build/publish a new preview; an existing published version is never replaced.
- Assistant review cards separate slide previews from the acceptance footer, with at least 20 px of spacing. Scrolling thumbnails cannot overlap. The Lucent logo is restored in the operator’s presenter header and is absent from audience feeds.
- Connect network displays starts native LAN access and creates read-only join codes without opening video-output windows. Browser receivers can render two matching lyric feeds and separate chords without independent video ports on the host. A compatible browser/attached receiver is still required at each screen. Loopback addresses are refused for this guided network setup with a recovery instruction.
- Patched dependencies and removed unused vulnerable packages. Registry audit reports zero known vulnerabilities; this is not a comprehensive security audit.
- Fixed Docker’s architecture image tags and a reproduced false failure when the hub started but no desktop browser could open. Fixed Mac framework/model links that pointed outside the app. Both the staged bundle and installed copy now reject external/absolute dependency links; unknown external files are never silently copied into public downloads.

## Source and browser checks

- 240 unit tests passed, no failures/skips; lint, typecheck and production build passed. The offline launch shell verifies 19 files.
- Chrome and WebKit: 13 library rehearsal checks each, including concurrent saves, failure/retry, service history, complete backup restore and server-stopped refresh/presentation. These were rerun after the dependency updates; final CI reran the Chrome library flow.
- Chrome and WebKit: eight content/appearance/media checks each, including the draft action gap and nonoverlapping thumbnails, imported pictures/videos, complete service export/restore, and server-stopped motion/media playback. Controlled AI responses exercise UI/storage, not inference.
- Three optional-update UI checks passed. Eight update unit tests cover version/channel/asset selection, preferences, declining an update across restart, offline/oversized responses, request deduplication and live blocking.
- Four network-display checks passed in both Chrome and WebKit through this host’s LAN IPv4 address. Three independent receiver contexts showed matching lyrics and separate chords; shared blank/show, disconnect-to-black, reconnect/reload and End Live worked without browser errors. Operator branding stayed private. These are isolated contexts on one machine, not physical TVs or phones.
- Active PresentationBuilder autosave ordering/coalescing and failed-save recovery checks passed after the dependency updates.

## Download checks

| Download | Actual native rehearsal target | Result |
| --- | --- | --- |
| macOS Apple Silicon | macOS 26 ARM64 runner | Passed |
| macOS Intel | macOS 15 Intel runner | Passed |
| Windows Intel/AMD | Windows Server 2022 x64 runner | Passed |
| Windows ARM | Windows 11 ARM64 runner | Passed |
| Linux Intel/AMD | Ubuntu 24.04 x64 runner | Passed |
| Linux ARM | Ubuntu 24.04 ARM64 runner | Passed |
| Docker bundle | Ubuntu host; AMD64 native and ARM64 under QEMU | Both image health/launch checks and actual bundled Start/Stop/Start passed; named data volume retained |

Each native test mounts/extracts the actual download, uses a disposable profile, restores a synthetic complete service, runs countdown/motion/song cues through three native output windows, switches live to two displays, checks shared blank/show and quits/relaunches with saved content. Native update status/version and disabled automatic checks in test profiles are also verified. Linux uses a virtual screen and a test-only no-sandbox argument; the distributed app keeps its sandbox enabled.

The Apple Silicon download additionally passed bundled model/runtime/license hashes and generated a real requested ten-second countdown from its copied installed bundle. A separate local Mac build passed DMG checksum, portable-link validation, copied Electron binary execution in Node mode and the same real model request after the image was detached. The normal running Lucent app and user library were not closed or changed for that check. See [local verification](evidence/local-portable-mac-model.json).

The release includes platform verification JSON files and SHA256SUMS for the packaged archives. Their source commit identifies the built code; later documentation-only commits do not change those binaries.

## Remaining physical and distribution limits

This is a rehearsal preview, not a release-readiness claim. Physical TVs/projectors, real casting receivers, multi-adapter arrangements, physical phone Wi-Fi, OS reboot and every older OS revision remain unverified. Native iOS/Android installers are not included; phones/tablets use a running local host. Windows Docker launcher execution needs separate manual validation. TV browser codecs and rendering must be tested on the actual receivers. Apps are unsigned/not notarized, and operating-system security warnings may appear.

No live backend/SQL changes or cloud deployment were performed. Older local `release/` archives from earlier checkpoints are not the new GitHub downloads. Keep backups, rehearse the downloaded version on the intended setup and retain a known working version before using it in a service.

## Public release verification

Anonymous trusted-HTTPS requests confirmed the public preview has 16 uploaded assets: seven application/container archives, six native platform reports, startup/display guides and a checksum file. All seven archive checksums match GitHub’s own SHA-256 asset digests. The release tag and all downloaded platform reports point to the exact build source above. See [public asset verification](evidence/public-release-verification.json).

The actual update checker was also tested against the real published GitHub feed with a disposable synthetic older version. It selected the published Apple Silicon asset URL, required the explicit download action and honored Keep current version. Browser opening was captured rather than starting another installer download. No installed version or normal preferences were modified. See [published-feed verification](evidence/published-update-feed.json).
