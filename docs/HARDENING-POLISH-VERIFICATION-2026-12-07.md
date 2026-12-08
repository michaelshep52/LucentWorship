# Security and library polish · December 7, 2026

The simplified interface and security fixes are implemented, verified and installed locally as **0.1.0-preview.11** on Apple Silicon macOS. This remains a rehearsal preview. No release was published, no branch was pushed or merged, and no backend was changed.

Branch: `codex/google-export-imports-20261206`, starting from `2ae073b509f43e69176797ebdb9a37ce4b4d7146`. The tested and installed `app.asar` SHA-256 is **`ad0293a3c280684c22f789260745f5716941fe1f05810d735edbd9097da049c0`**. Packaging uses Electron **45.6.1** and the Cast helper uses Go **1.27.4**.

## Interface check

- Songs shows **New song**, **Import** and one **⋯ menu**. AI creation, repair, backgrounds, verification and refresh remain available inside that menu. Services, Scriptures and Animations use the same approach; Scripture lookup stays visible.
- Backups, restore and update settings are grouped under **Library tools**. Offline readiness is a compact badge with expandable checks and recovery details. Missing requirements remain visible.
- Click a saved card to open it. Archive/restore sits in its contextual menu. Cards have less padding and no repeated large footer buttons.
- Lists initially render 60 entries, with **Show more**. Search still covers the whole library. A 1,501-song synthetic library, light/dark modes, keyboard focus and 390-pixel width were exercised.

Final local screenshots, retained under ignored `evidence/`: `hardening-chromium-light-1280.png`, `hardening-chromium-dark-1280.png`, `hardening-chromium-phone.png`, `hardening-native-audience-1080p.png`, and `bulk-repair-desktop-restored-background-1080p.png`. Only synthetic content appears in these evidence screenshots.

## Security check

**Native audience isolation.** A disposable preview.10 rehearsal reproduced an audience window reading an operator-only localStorage marker and navigating to the library. Merely requesting another partition for a Chromium-created popup did not isolate its storage; the packaged test caught that. Preview.11 instead creates the native audience explicitly in the main process with a separate, non-persistent Session and no opener. Native renderer popups are refused. The actual final app was checked for separate sessions, no operator marker or document rows, blocked editor navigation and denied operator controls.

**Bounded audience transport.** Sanitized current frames cross an assigned-session IPC bridge. Private notes, preview and arbitrary fields are excluded. Media is limited to the current, nonblank frame, transferred in 384 KiB chunks with eight outstanding requests at most, and checksum-verified before use. Stale, changed, forged, closed or timed-out requests fail. Native Next/Previous/Blank, media, close/reopen and fail-to-black were exercised after the attempted boundary violations.

**Read-only receiver requests.** Native network-display requests are pinned to their assigned host, port and credential and a small read-only action list. A wrong host/port or credential and operator actions were refused; a separate local test server received zero requests. Controller revocation still refused the removed controller's next request.

**Backup bounds.** Document files are preflighted before sequential reads: 16 MiB per part, 256 MiB per selected set, 1,024 parts and 50,000 records across the set. Export and restore share the limits. Oversized sets fail before restoration, and existing-library restore still refuses to overwrite. For libraries beyond these limits, export individual services or keep a private full profile backup. Existing archive/decompression/XML limits, worker deadlines, safe text rendering and Office import checks remain in place.

**Runtime and network defaults.** Electron was updated from 45.5.0 to [45.6.1](https://releases.electronjs.org/release/v45.6.1). The final npm audit reported zero known advisories. A source/symbol `govulncheck` scan reported no findings for the native Cast helper on Go 1.27.4. These are dependency checks, not proof that the application has no vulnerabilities. Native readiness now rechecks bundled-file integrity on each requested check. Browser responses also use same-origin opener isolation. Docker remains loopback by default; its explicit LAN override now requires an exact host allowlist. The HTTPS self-hosting instructions distinguish encrypted control from the scoped HTTP casting media feeds.

## Regression and rehearsal results

All tests use synthetic material and isolated profiles unless explicitly described as the preservation check below.

| Check | Result |
| --- | --- |
| `npm test` | **345 passed**, zero failed or skipped |
| `npm run typecheck`, `npm run lint` | Passed |
| `npm run build` | Passed; 22 offline shell files verified |
| `scripts/hardening-browser.mjs`, Chrome + WebKit | 7 scenarios each; server stopped before first backup import, malicious ZIP refusal, safe restore, populated-library refusal, menus/Undo, offline output/reopen, large-library search, narrow screen |
| `scripts/library-browser.mjs`, Chrome | 13 scenarios; paired lyrics/chords, concurrent editor conflicts, failed-save retention, saved song/Scripture/countdown service, live additions, complete backup/restore and server-stopped refresh/playback |
| `scripts/security-browser.mjs`, Chrome | 4 scenarios; hostile archive, worker failure/retry, literal HTML-shaped text |
| `scripts/hardening-desktop.mjs` | 6 scenarios; actual sandbox/runtime, storage isolation, malicious output requests, live media/recovery, pinned receiver/revocation, native quit/relaunch |
| `scripts/library-desktop.mjs` | 4 scenarios; full restored service, three outputs, two-display recovery, quit/relaunch and local audience |
| `scripts/bulk-repair-desktop.mjs` | 3 scenarios; real bundled model, DOCX/PPTX repair with atomic originals, recovered image at 1080p, persisted background Undo |
| `scripts/native-cast-desktop.mjs` | 9 scenarios; built-in assignment, real decoded lyric/chord H.264 pixels, shared blank, disconnect/reconnect, frozen renderer, network loss, identity-refusal rollback, one/two-display layouts; **receivers simulated** |
| `scripts/secure-native-desktop.mjs` | 12 scenarios; verified HTTPS/unknown-root refusal, legacy credential refusal, native AVPlayer decode and recovery, separate controller, certificate renewal, incomplete-request shutdown, background renewal; **no physical AirPlay receiver selected** |
| Mac packaging | App, ZIP and DMG built; ZIP integrity and DMG checksum verification passed |

The build retains an existing large-chunk advisory from Vite. Packaging also prints the optional new macOS `.icon` format warning while retaining the existing ICNS icon, and a deprecated `hdiutil create` notice; neither prevented the package or integrity checks.

Machine-readable results are under `evidence/hardening-*.json`, `evidence/output-boundary-before.json`, and the browser/native evidence files named above. Logs are retained as ignored `release/hardening-*.log`. The [dependency evidence](../evidence/hardening-dependencies.json) includes scanner versions and the lockfile hash. The [installation evidence](../evidence/hardening-installation.json) includes artifact sizes/checksums and the preservation result.

For native Cast replay, point `LUCENT_EXECUTABLE` to the packaged executable and use `LUCENT_TEST_PORT_OFFSET=820`. The secure-native rehearsal supports a separate offset of 850; the general native-library script was run with 800. This avoids the operator's running app. All these scripts create temporary profiles; do not replace their profile settings with the normal user profile.

## Saved-data preservation check

The normal app was closed before backup. A new cold profile copy was verified file by file before installation. Installation retained the previous app and did not change any profile file. The normal preview.11 app was then opened and visually checked, closed for a second cold snapshot, and both snapshots inspected only through disposable copies at the original local origin.

**All 1,299 document rows, all 184 stored media records and their bytes, four saved browser preference values, display setup, update preferences, and hub credentials/settings/documents/media were unchanged.** Active content remains 277 songs, 166 services, 38 presentation records and 662 original restore points. Native readiness reads 167 referenced media assets. The normal UI retains light mode, two displays and its existing pairing.

Private snapshots, logical comparison results and the previous app are under the private `Lucent Import Backups/security-polish-20261208T034021Z` operation directory. The local pointer is `release/security-polish-job-path.txt`. These contain private content/pairing data and are excluded from source control. No real library repair or re-import ran during this security update.

To roll back, quit Lucent and restore the retained `previous-installed.app`. The saved-data comparison passed without a schema/data migration, so no profile restoration is needed for this rollback. Keep the cold profile copies private as recovery backups.

## Launch and remaining limits

Open **Applications → Lucent Worship Local**. Use **Songs → Import** for Google export uploads; use **⋯** for batch repair/backgrounds and **Library tools** for backup/recovery. Services reopen from the saved history. The installed desktop preparation and local audience need no cloud credentials or internet.

This change was run on Apple Silicon macOS. Windows/Linux/Intel Mac were not rebuilt or executed for this checkpoint. Docker configuration was reviewed and its launcher regression tests pass, but no Docker runtime was available for an actual container rehearsal. Phone-in-hand trust enrollment, physical TVs/projectors/Chromecasts, simultaneous physical AirPlay routing, venue Wi-Fi, casting latency and OS/device restart remain separate checks. Native casting media endpoints use scoped HTTP on a private network; Google's default receiver can require internet to launch. The app remains unsigned, stores its library without application-level encryption, and has not had an independent penetration test. Do not call this a universal-device or security-certified release.
