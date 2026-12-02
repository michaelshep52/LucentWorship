# Offline service assistant and Scripture — 2026-12-01

Branch: `forge/local-first-reliability-20261115`. This continues `cedc965bb3afd166fbad2c93d46c0b3bb54f3037`; the local commit containing this report identifies the final source. No publishing, backend change, SQL, deployment or merge was performed.

## What works

- **Services → Build with assistant** turns a natural-language request into a proposed running order. It resolves saved local songs, exact Scripture, bounded countdowns and original draft slides. The complete review includes slide thumbnails. **Open service draft** creates an unsaved draft; existing service **Add content → Build with assistant** appends reviewed items. Normal revision-protected Save is still required. Nothing is automatically published or sent to displays.
- Missing/ambiguous songs and songs without usable chord partners are flagged; completion is disabled until the request/library is corrected. No invented song lyrics/chords. AI output has no executable tools, backend credentials, arbitrary file access or broadcast actions.
- **Scriptures → Find verses** and service **Add content → Find Scripture** work without AI, internet or credentials. The full 66-book Protestant World English Bible VPL is bundled: 1,189 chapters and 31,103 numbered verse positions. Five positions have empty publisher text; selecting these fails explicitly rather than fabricating or silently skipping a verse. Passage preview is required before adding. Saved slides retain exact original verse strings and metadata; only slide breaks/references are added. The corpus is a mandatory file in the offline worker/native integrity manifest. Removed cached Bible bytes invalidate readiness and can be repaired with the local server running.
- The Apple Silicon Mac app includes Qwen2.5 1.5B Instruct Q4_K_M plus the official llama.cpp macOS arm64 runtime, outside ASAR. No first-launch model download. The engine starts only for a request, binds loopback with a fresh private key, uses bounded context/output and two CPU threads, then stops. Model/runtime hashes are verified with streaming reads. Generation has a timeout and cancellation. Authenticated local-hub operators can use it from a paired phone browser. Receiver links cannot call it. A live broadcast stops inference and refuses new draft requests.
- Source preparation is reproducible: `npm ci`, `npm run assistant:fetch`, `npm run desktop:package` on Apple Silicon. `assistant:fetch` is packaging-time only and verifies pinned source hashes. Normal browser builds do not require the model and retain offline Scripture lookup. Packaging refuses a missing Mac assistant bundle rather than silently producing an incomplete promised installer.

Background library sync previously overwrote display-opening confirmations. Sync now has a separate status field, so connection/display actions retain their own feedback. This was reproduced during the final native rehearsal; the output windows opened but their confirmation could vanish before inspection.

## Sources and licensing

World English Bible: [publisher](https://ebible.org/details.php?id=engwebp), [publisher VPL](https://ebible.org/Scriptures/engwebp_vpl.zip). The downloaded archive identifies itself as the 2020 stable text edition. `public/bibles/WEB-NOTICE.txt` records exact source hashes, public-domain status and trademark requirements. `scripts/build-offline-bible.mjs <publisher-zip>` regenerates the corpus and verifies full numbering coverage. Scripture is retrieved, never represented as AI-generated Bible text.

Model: [official Qwen GGUF](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF), revision `91cad51170dc346986eccefdc2dd33a9da36ead9`, Apache-2.0. [Publisher file/hash](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/blob/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf): SHA-256 `6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e`.

Runtime: [official llama.cpp b12909](https://github.com/ggml-org/llama.cpp/releases/tag/b12909); macOS arm64 archive SHA-256 `13b33f7ce475c97b9030c3873a8d1d0bbbfee70544ea2d177395fb962edddd73`. Original licenses remain in installer `Contents/Resources/local-assistant`, together with model license and per-file manifest. Lucent remains MIT; dependency licenses still apply.

## Verification and limits

Detailed machine-readable results live in `evidence/assistant-desktop-macos-arm64.json`, `evidence/scripture-browser-{chromium,webkit}.json`, and the existing library/media evidence files. Scripts use disposable libraries and original synthetic song content, never the user's actual profile. Screenshot evidence is retained locally in `evidence/assistant-native-review.png`, `assistant-phone-sized-review.png` and `scripture-offline-*.png`.

The actual model produced a four-item plan (countdown, synthetic Morning Hope song, John 3:16–18, welcome). Mac rehearsal saved it and ran three native outputs: matching plain lyrics on 1/2 and chords on 3; Scripture and countdowns used the shared cue. A phone-sized browser used the same host model through the authenticated local hub. Generation cancellation and refusal during live broadcast passed. Quit/relaunch retained the generated service and separate audience playback. Renderer traffic contained no external requests and no browser errors.

Chrome and WebKit passed exact verse preview/save, invalid-reference refusal, adding full passages to services, offline prepare, stopped server, refresh, fresh passage lookup/save, separate audience output, removed Bible cache detection and repair. Existing library tests cover active editor failed saves, service save/reopen, full backup/restore, offline countdown/motion, private previews and media. Unit tests retain concurrent-edit/autosave, backup boundary and restore protection coverage.

This is a working-branch build, **not release-ready**. Physical TVs/cables/casting, actual iPhone/iPad over Wi-Fi, OS device restart, Intel Mac/Windows/Linux model runtimes and an AI-enabled Docker bundle require separate proof. The earlier non-Apple-Silicon downloads and Docker archives remain labelled older checkpoints. The phone-sized rehearsal uses loopback networking and does not prove physical Wi-Fi or display hardware. The model is small and can misunderstand a request; the reviewed draft is intentional. It needs the running host; standalone mobile inference is not provided. Existing unsigned app distribution limits remain.

## Try it

Open `release/Lucent Worship Local-darwin-arm64/Lucent Worship Local.app` or install the matching DMG. Choose Services → Build with assistant. Request saved song titles, Scripture references, countdown duration and an original slide. Review → Open service draft → Save → Open presenter → Go Live → Show slide. For a phone, start phone access in Connections and use the exact LAN address/code shown there on the same trusted network. Previously paired devices keep their pairing. A direct Scripture lookup works even without a model host.

For rollback, preserve/export the actual local library first, quit the app normally and reopen the previous build. Do not replace/delete profile storage. Prepared services retain text and song snapshots independently of inference; additive Scripture/assistant metadata requires no schema migration.

## Check results

- `npm test`: **216/216 passed**, including omitted/invalid Scripture, plan resolution and missing songs, malformed/missing/wrong-platform model files, operator-only AI and live refusal, plus existing autosave/concurrency and backup boundaries.
- `npm run lint`, `npm run typecheck`: passed.
- `npm run build`: passed; **17** integrity-verified local launch files. The existing general chunk-size advisory remains.
- `npm run test:scripture`: **7 checks** in Chrome and **7 in WebKit**, no external requests or page errors.
- Existing `test:library`: **13 checks** each in Chrome/WebKit. `test:library-media`: **6 checks** in Chrome on this change. The earlier WebKit media checkpoint remains separately dated; it was not rerun for this task.
- `test:assistant-desktop`: real bundled inference, explicit reviewed save, native three-output playback, live refusal, authenticated phone-sized local inference plus two-way saved-service sync, cancellation and quit/relaunch. Final run additionally checks the display confirmation survives a sync interval and native receiver windows cannot call assistant IPC.
- `verify-assistant-artifact.mjs`: packaged runtime matches source, manifest launches `/local-library`, 17 shell files and **45** assistant/model/license files match hashes.
- `assistant:fetch`: exercised using the already-downloaded pinned publisher files and verified cache. The installed app never invokes this download script.

Logs are retained in `evidence/assistant-checks.txt`. The full model/runtime bundle and resulting unsigned Mac DMG/ZIP are local ignored `release/` artifacts, with generated download index/checksums; they are not added to Git or published.

## Actual app hand-back

Reopened the final app through the Mac UI using the normal profile. It reported **9 saved documents, 3 media files and 5 saved services**, including the previously preserved Service draft — Songs and slides. Existing pairing remained. Phone access is on at `http://192.168.1.51:47832/local-library` for this session, with remembering at startup still off. Three host output windows were opened without starting a live service. The operator is left in **Build a service with the assistant**, with its bundled model verified and a sample request entered but not submitted: “Create a two-minute countdown, John 3:16–18, and a welcome slide.” No new service was added to the user's library. The physical phone still needs to refresh its page and perform its own Wi-Fi/hardware check.

The final DMG passed `hdiutil verify`; the ZIP passed `unzip -tq`. DMG size: 1261355364 bytes; SHA-256: `fdfef27233e872bc3646460e73fe6d3c4a42431fedb6b874fd0bb30193d328e0`. These integrity checks do not test Gatekeeper/quarantine or installation on another Mac.
