# Focused AI builders, offline backgrounds and appearance — December 1, 2026

Working branch: `forge/local-first-reliability-20261115`. Local changes only; no publication, backend changes or cloud credentials.

## Changes

- Songs, Scriptures and Animations each expose their own **Build … with AI** button. Services retains its service builder. No separate Assistant tab.
- Song drafts resolve saved/free catalog songs with published lyrics and chord partners. Scripture drafts resolve exact bundled Bible text, never generated verse text. Animation drafts contain countdowns and original text slides. Mixed content is rejected in focused builders; dedicated model instructions keep background descriptions separate from slide items.
- Model startup uses the measured 128 batch/64 microbatch settings without a redundant warm-up. Simultaneous status/drafting calls share the model integrity scan. Focused schemas constrain unused fields; timeouts retain the request and offer retry with a clear message. The model decision is documented in [local comparison](MODEL-COMPARISON-2026-12-01.md).
- Each builder offers solid colors, Aurora/Waves/Particles motion, and uploaded pictures or muted looping videos. Review previews show the selected background. Simple background color/motion wording is recognized; manual choices take precedence. This does not generate new images or video with AI.
- Backgrounds are stored with the saved content and copied into a service. Uploaded files are copied locally and included in complete service ZIP exports. A background version of an existing song saves as a new document; stale source revisions cannot be accepted. Scripture/animation drafts require explicit Save. Existing ordered saves and service conflict protection remain in use.
- Explicit single countdown requests are checked against the typed duration. If the model omits the timer or reverses its position, the application can recover that unambiguous request and shows a review note. Wrong durations and duplicated timers fail clearly rather than being silently accepted. Complex/negated durations are not guessed.
- Purple controls have light/dark variants. Connections is lavender, audience opening violet, Back to editing teal. One appearance button shows a moon in light mode and a sun in dark mode; the saved preference affects operator controls, not audience colors.
- Song search cards now grow for wrapped titles and writer names instead of clipping/overlapping them.

## Automated checks

- 229 unit tests; lint; typecheck; production build with verified offline shell.
- Chrome and WebKit: eight focused rehearsal checks each. Per-section AI plans are controlled test responses in these browser checks; these are UI/storage tests, not proof of model inference.
- Actual picture/video file uploads; complete service ZIP contains both originals. Import into an empty browser library as a new copy; play motion, image and video from the imported service. Prepare offline, stop the server, refresh, reopen the original saved service and play all three background types.
- Light/moon → dark/sun → refresh persistence. Audience text/colors unaffected. Distinct presenter button colors in both themes. Song card geometry checked at 1280, 820 and 390 pixels; mobile presenter has no horizontal overflow.
- Existing library browser rehearsal: 13 checks, including concurrent editing, failed saves, service history, live queue additions, complete backup restore, and server-stopped countdown/motion playback.

Evidence: `evidence/purple-assistant-chromium.json`, `evidence/purple-assistant-webkit.json`, `evidence/library-browser-chromium.json`. Reproduce with `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:content-ai`, and `LUCENT_BROWSER_ENGINE=webkit npm run test:content-ai` with Playwright WebKit installed. Tests use disposable libraries and generated media fixtures.

## Mac application and download checks

- Seven focused native checks passed using the actual included model: song with motion, exact Scripture with a copied picture, countdown/welcome with copied video, a saved three-item service on three native outputs, theme preservation, live-generation rejection from a paired phone-sized browser, and app quit/relaunch with saved media and two-display settings.
- Seven existing service-assistant native checks passed: a real four-item service plan with an unsaved free catalog song; three-output playback; rejection during live broadcast; switching live to two displays; positive paired phone-sized generation, save and shared history; cancellation; and quit/relaunch. First complete reviewed service generation/save took 50 seconds in that rehearsal. Phone-sized tests use loopback, not a physical iPhone over Wi-Fi.
- The final WebKit adjustment avoids a redundant one-byte Blob read for already-owned IndexedDB ArrayBuffer records. Legacy Blob records keep their readability probe. This removed two reproduced access-control errors during browser refresh without weakening owned-byte availability checks.
- After that storage adjustment, the final packaged app passed three saved-media regression checks: reopen the same saved AI service with two displays/light mode; repeatedly cycle video → moving lyrics → exact Scripture picture → video on both outputs; toggle appearance and close the presenter with no renderer errors or external requests. Full AI rehearsals record their earlier package hash; the final media regression records the final package hash.
- Final ZIP CRC and DMG checksum passed. Runtime inside both archives matches the rehearsed app; all 45 assistant/model/license files inside the read-only mounted DMG passed their manifest hashes. Current packaged runtime matches source; all 19 local launch files and the local manifest entry are verified.

Native evidence: `evidence/content-ai-desktop-macos-arm64.json`, `evidence/assistant-desktop-macos-arm64.json`, `evidence/content-media-desktop-final.json`. Package evidence: `evidence/assistant-artifact-integrity.json`, `evidence/mac-download-integrity.json`, `evidence/download-artifacts.json`. Full native checks can be reproduced with `npm run test:content-ai-desktop` and `npm run test:assistant-desktop`; they create disposable libraries. `scripts/content-media-desktop-smoke.mjs` only accepts a saved disposable content-AI test profile under the system temporary directory.

## Using it

Open the Apple Silicon Mac app in `release/Lucent Worship Local-darwin-arm64/Lucent Worship Local.app`. In Songs/Scriptures/Animations choose the section's AI button. Describe content, select Background or upload a picture/video, build and review the draft, then accept and save. Use Services → New service → Add content to assemble the saved items. Save the service; Export service with media makes a portable ZIP. Open presenter and explicitly Go Live/Show when ready. Phones use the local host's link and pairing code in Connections; the host must remain running.

Browser use without a native AI host still supports local editing, media, exact Scripture lookup and offline playback after preparing the offline launch. AI drafting requires the bundled native host or pairing with it. Other OS/Docker downloads remain earlier checkpoints; updated native AI packaging has only been exercised on Apple Silicon.

## Normal operator library handback

The final app was reopened through the native UI against the normal operator profile. It showed 11 readable documents, 4 available media files and the existing six saved services; two-display/light-mode preferences were preserved. No test content was imported into that library. Local phone access was restarted at `http://192.168.1.51:47832/local-library`; the paired indicator remained present and the startup phone-access checkbox remained off. Both configured lyric windows were opened with empty program content, and the Songs list with its **Build song with AI** button was left in front. No live broadcast was started. A listening address/paired indicator is not a new physical Wi-Fi phone test.

## Limits

Uploaded files: 100 MiB each; complete packages retain the existing 256 MiB limit and explicit error handling. Video decoding depends on the device/codec; Chrome/macOS tests use generated WebM, WebKit uses generated MP4. No media generation model is bundled. AI request interpretation can fail and retains the request for retry; it does not put content live automatically.

Physical TVs, casting, multi-adapter display arrangements, Wi-Fi phone operation in this revision, device restart and other native operating systems are not proved by browser/native-window tests. The Mac app remains unsigned and can trigger macOS security warnings. This checkpoint is not a release-readiness claim.
