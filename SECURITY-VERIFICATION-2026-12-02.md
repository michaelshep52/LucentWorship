# Local hardening verification — December 2, 2026

This is a local preview checkpoint, **not production-release approval**. No source push, release publication, deployment, cloud policy change or live backend change was performed during this hardening pass. UTC evidence timestamps may read December 3; work took place on December 2 in America/New_York.

## Scope and fixes

The active `/local-library` operator, service editor, native audience/display windows, HTTP hub, import/restore path, local model process and packaging workflow were inspected and exercised. Legacy cloud screens remain separate and are not certified by these local-first checks.

- Restricted HTTP Host headers to configured names or actual local interfaces; rejected public peers for native desktop servers, cross-site hub requests, unsupported content types, oversized/malformed JSON and static-file symlink escapes. Added header/body deadlines, concurrency/socket limits, anti-framing headers and restrictive browser policy.
- Preserved existing hashed pairing credentials through a SQLite migration. Added host-only paired-controller listing/revocation, refused self-revocation, stopped a revoked controller's active broadcast, bounded outstanding codes/credentials and isolated pairing throttles by network peer. Repeated host setup reuses valid credentials.
- Denied renderer permissions, webviews and unwanted navigation; restricted native actions to the actual operator main frame. Read-only outputs cannot enable access or invoke host controls.
- Isolated ZIP decompression in a terminable worker, bounded extracted size/entries/names, rejected duplicate/traversal files and excessive document nesting, and retained explicit restore/copy behavior without silent overwrite. The worker is part of the integrity-checked offline shell.
- Cached successful media integrity checks only while file identity/size/change timestamps match; same-size damage is detected with a repair message.
- Removed the local model API secret from process arguments. The model uses a private ephemeral key file and restricted environment; unrelated account credentials and loader settings are not inherited.
- Added optional verified TLS to self-hosting. No global certificate-validation bypass. Native phone access remains HTTP and explicitly says so in the UI.
- Pinned external workflow actions to verified commits; ordinary pushes do not publish releases. Added security regressions to source checks. Marked legacy SQL as unsafe demo material; it was not executed.
- Kept native casting prototypes excluded from desktop packaging. No insecure or unverified universal casting switch was enabled.

## Automated checks

| Check | Result |
| --- | --- |
| Unit/integration suite | 260 passed, zero failures/skips |
| ESLint and TypeScript checking | Passed |
| Production build / offline graph | Passed; 20 integrity-checked files including import worker |
| Dependency audits, production and full | Zero known advisories at check time |
| Chrome and WebKit complete-library rehearsal | 13 scenarios each, including concurrent edits, failed save, complete package restore, stopped-server refresh and separate audience |
| Chrome and WebKit hostile-import rehearsal | 4 scenarios each: reject traversal ZIP, fail safely when worker cannot start, refresh and restore valid package, display imported HTML-shaped titles as literal text |
| Packaged Mac security rehearsal | Sandboxed/no renderer Node, denied geolocation, native controller revocation, output IPC refusal, blocked external navigation/popup; repeated hub setup regression included |
| Packaged Mac display-layout rehearsal | 5 scenarios: fixed system-settings destination, one/three outputs, reducing output count, remembered layout after relaunch |
| Packaged Mac full-service rehearsal | 4 scenarios: complete restore; countdown/motion/song; two lyrics plus chords; two-output mode; quit/relaunch and separate audience |
| Real bundled local model | Synthetic slide plan returned; secret absent from arguments; key file mode 0600 and removed on stop |
| HTTPS server | Trusted disposable certificate accepted; unknown certificate rejected; HSTS present |
| Native installer | Apple Silicon ZIP and DMG built; DMG checksum valid; 32 bundle links verified internal and relative |
| App copied from final DMG | Full native service rehearsal and a real 10-second assistant countdown plan passed after copying from the installer |

See `evidence/security-*.json`, `evidence/library-browser-*.json`, `evidence/library-desktop-darwin-arm64.json`, `evidence/display-layout-desktop.json`, `evidence/assistant-secret-isolation.json` and `evidence/pinned-workflow-actions.json`. Private build logs, installers and profile backups are ignored under `release/`.

## Installation and data preservation

The tested application code was installed into `/Applications/Lucent Worship Local.app`. The unchanged Electron/runtime/model resources were retained; installed `app.asar` must match the local packaged bundle. A full opaque profile backup was verified byte-for-byte before updating: 288 files, 11,242,635 bytes, under private ignored `release/user-backups/Lucent-before-security-hardening-20261202`. Previous application code is also backed up.

Normal-profile UI inspection verified **19 readable documents, 9 saved services and 4 available media files**, light appearance, two displays, retained pairing, and phone-startup preference still off. Existing controllers were not revoked. `Phone Demo — December 2` opens with its saved three items/nine cues. Phone access was restored at the existing LAN address without enabling automatic startup. No phone-in-hand check was possible while the user was away.

This is an **unpublished local revision of preview.1**. The public GitHub preview.1 files do not contain these fixes. Do not identify this local code by version label alone; use its application checksum and source commit.

Final installed and packaged `app.asar` SHA-256: `f2a47ad6ed2ac2402398556c2c79ed3438823bd5d424365ec10adf1529e78397`. Local DMG: `7465412ed4f98c89e651cb1d5d722856bbd76f563759a1758b1d1c0f0a90eb5b`. Local ZIP: `0f45df2afddf55ae5e23d8da403f527f3307cf36587ef7b75593581a79d951d0`.

## Reproduce

1. In this checkout: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`.
2. Run `node scripts/library-browser.mjs`; repeat with `LUCENT_BROWSER_ENGINE=webkit`. These generate synthetic service fixtures; they use isolated browser storage.
3. Run `node scripts/security-browser.mjs`; repeat with `LUCENT_BROWSER_ENGINE=webkit`.
4. With the normal Mac app quit and the packaged app present, run `node scripts/security-desktop.mjs`, `node scripts/display-layout-desktop.mjs`, then `node scripts/library-desktop.mjs`. These use disposable profiles, never the normal user library. Only one native rehearsal can own ports 47831/47832 at a time.
5. For manual use, open the installed Mac app. Open a saved service → Open presenter. Configure one, two or three displays. Phone: Connect devices → Use this computer as local hub → open the displayed address on the same trusted Wi-Fi; existing pairing should remain valid. New devices use Pair another device. Outputs start black until Go Live/Show.

## Still open before production

- Built-in phone/display HTTP is not encrypted: do not use on untrusted venue/guest networks. HTTPS self-hosting needs a trusted certificate and device enrollment where applicable.
- Native receiver selection/casting is unfinished. Swift H.264 encoding and mock pinned Cast transport tests are developer proof only. Physical receiver authentication, offline launch, latency, reconnect and fail-black remain unproved. AirPlay/Cast/Miracast/Roku are not interchangeable; some displays require receiver hardware.
- No physical multi-TV/projector rehearsal, actual phone reconnection after this final update, device restart, hostile-network penetration test or independent security audit.
- No Docker runtime was available for the changed container; server TLS tests are not a container smoke test. Other OS builds were not rerun with these final hardening changes.
- Unsigned/not notarized Mac build; no promise that every OS/version/device can install or cast.
- Local profiles and content backups are not encrypted by Lucent. A compromised OS or trusted malicious operator remains outside these protections.
- Public downloads have not been updated. A later authorized release needs a new version, cross-platform checks and an explicit publication step.
