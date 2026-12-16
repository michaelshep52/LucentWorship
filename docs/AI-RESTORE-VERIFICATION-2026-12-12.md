# Visible AI tools and security recheck · December 12, 2026

**0.1.0-preview.12 is installed locally on the Apple Silicon Mac.** Work remains on `codex/google-export-imports-20261206`, based on `ba48446ff8ba2d098f181a34428475f80d9c4d19`. No publication, push, merge, deployment or live backend operation was performed.

Tested/installed `app.asar` SHA-256: `0525435db506982e21d92f0c56a4b82319ffffb54b57ddbcb3ebb6ebfcb37ca5`.

## AI and interface check

The previous cleanup put the AI builders inside overflow menus. They are now visible buttons in **Songs, Scriptures, Animations and Services**, and in their editors. They use the existing violet appearance, match both themes, and fit desktop/tablet/phone widths. Maintenance stays in **⋯** and **Library tools**; there is no separate AI tab. Song editing protects unsaved changes; Scripture, animation and service builders can append reviewed material to the current draft.

Fixed two further issues found during rehearsal:

- The assistant released its busy state before its accepted content finished opening. It now waits for that work before enabling controls again.
- The service assistant lacked the background rule already used by the other builders. A real-model request for a purple moving background produced an extra empty slide, which correctly prevented acceptance. Its instructions now keep background/color/motion requests separate from service items. The same request subsequently produced a usable service with its moving background. Missing or invalid content still blocks acceptance; validation was not weakened.

Final synthetic screenshots are retained locally in ignored `evidence/`: `ai-return-chromium-light-1280.png`, `ai-return-chromium-dark-1280.png`, `ai-return-chromium-phone.png`, `ai-return-native-library.png`, and `ai-return-native-audience-1080p.png`.

## Security check

Updated the desktop runtime to [Electron 45.7.0](https://releases.electronjs.org/release/v45.7.0), which includes upstream fixes, and compiled the Cast helper with [Go 1.27.5](https://go.dev/doc/devel/release#go1.27.5). The Go download was verified against its official SHA-256; its minimum module version and both build workflows now require/pin that update. Final npm audit: **zero known advisories**. Native-helper source/symbol vulnerability scan: **zero findings**. See [scan evidence](../evidence/ai-return-security-20261212.json).

Fixed a separate live-use gap: model work was refused during hub broadcasts but could still start during a native local-only rehearsal. The gate now also uses the fresh native presenter heartbeat, including blackout. Stop/expiry releases it. A unit regression checks the boundary without starting a model, and the actual packaged app refused a model request while its local audience was running.

Audience storage isolation, sandboxing, permission denial, current-frame media scoping, pinned read-only receiver requests, controller revocation, archive limits, safe imported text and original backups remain enforced. No security protection or validation was disabled to make a test pass.

## Verification results

| Check | Result |
| --- | --- |
| `npm test` | **346 passed**, zero failed/skipped |
| Typecheck, lint, production build | Passed; 22 offline shell files verified |
| Native Cast helper `go test ./...` | Passed under Go 1.27.5 |
| `scripts/ai-return-browser.mjs` · Chrome + WebKit | **5 scenarios each**: visible builders at 1280/820/390 px, unavailable-host explanation, failed save/retry without overwriting an original, cancellation/error recovery, reviewed append, moving backgrounds, full saved service and server-stopped reopening/playback. Controlled synthetic AI plans verify UI behavior. |
| `scripts/ai-return-desktop.mjs` | **4 scenarios with the actual bundled model**: saved song/chart and background version, exact offline Scripture with an owned picture, countdown/welcome with a synthetic video, full service with motion/picture/video, local-live model refusal, quit/relaunch and original retention. Zero cloud requests or page errors. |
| `scripts/hardening-browser.mjs` | **7 scenarios**: offline first ZIP restore after server stop, hostile ZIP refusal, no populated-library overwrite, menu keyboard/Undo, separate audience privacy/recovery, archive/restore and 1,501-song search/pagination. |
| `scripts/hardening-desktop.mjs` | **6 scenarios**: actual sandbox, separate audience storage, rejected output privileges/navigation, live media/recovery, pinned receiver/revocation and quit/relaunch. |
| `scripts/bulk-repair-desktop.mjs` | **3 scenarios** with the real model: DOCX/PPTX repair, exact originals, source image restoration and persisted background Undo. |
| `scripts/native-cast-desktop.mjs` | **9 scenarios**: built-in picker, independent decoded lyric/chord video, blank/show, disconnect/reconnect, frozen renderer/network recovery, refused identity rollback and one/two-display layouts. Receiver control channels were simulated. |
| `scripts/secure-native-desktop.mjs` | **12 scenarios**: verified HTTPS/unknown-root refusal, legacy credential rejection, native AVPlayer decode, control/recovery, certificate renewal and shutdown. No physical AirPlay receiver selected. |

Rehearsals use isolated profiles and synthetic material; Scripture comes from the bundled Bible. The native video fixture is an original 320×180 VP8 clip with a finite duration. A live-canvas recording was rejected during an early test; the final media test uses the independently checked, repeatable fixture. A concurrent model/relaunch run exceeded the harness's 30-second startup window; final native security/relaunch checks passed with a bounded 60-second launch allowance. These test changes did not bypass media checks or alter production startup behavior.

Machine-readable results are in `evidence/ai-return-*.json` plus the updated native/security evidence files. Logs are in ignored `release/ai-return-*.log`.

## Installed library and package check

A new private cold backup was verified before installation. The exact tested app replaced the installed copy while retaining the previous app, and no profile file changed during installation. After opening the normal app, an after-update cold snapshot was compared through disposable copies at the original local origin.

**All 1,299 document rows, 184 stored media records and their bytes, four saved preference values, display setup, update preference, and hub credentials/settings/documents/media were unchanged.** Active content remains 277 songs, 166 services, 38 presentations and 662 original restore points. The normal UI retains light mode, two displays and pairing. Its visible song AI dialog confirms the bundled local model is available.

Private snapshots and `previous-installed.app` are under `~/Library/Application Support/Lucent Import Backups/ai-tools-return-20261212T174809Z`. The local operation pointer is `release/ai-return-job-path.txt`. Keep those files private. To roll back, quit Lucent and restore the retained previous app; the comparison passed without a data migration.

The final app was built with `LUCENT_GO=<verified-Go-path> node scripts/package-desktop.mjs --app-only`. This avoids extra disk-image copies on a machine that ran low on free space. The final versioned **`release/Lucent-0.1.0-preview.12-macOS-Apple-Silicon.zip`** was created separately and its ZIP integrity checked. [Installation evidence](../evidence/ai-return-installation.json) records the checksum. There is no final preview.12 DMG or new Windows/Linux package from this checkpoint.

## Use and remaining limits

Open **Applications → Lucent Worship Local**. Choose a content section and its visible **Build … with AI** button, describe the content/background, review the draft and save it. Services can also be built from saved content using **New service → Add content**. The presenter needs no cloud credentials; AI never starts a presentation automatically.

This is verified for local preparation and rehearsal on the available Apple Silicon Mac. Physical Chromecasts/TVs/projectors, phone-in-hand certificate enrollment, venue Wi-Fi, actual wireless latency, other OS builds and OS/device restart remain separate checks. Cast/AirPlay media feeds are scoped HTTP on a private LAN; Google's receiver can need internet to launch. The app is unsigned and has not had an independent penetration test. Zero known scan findings does not mean no vulnerabilities exist or establish universal production readiness.
