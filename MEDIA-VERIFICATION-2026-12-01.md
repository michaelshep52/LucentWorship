# Own backgrounds, complete offline services and all-slide builders

Verified December 1, 2026 on `forge/local-first-reliability-20261115`, continuing `2c690567a15902b20f661e358c189a9b93151551`. The accompanying local commit contains the implementation and evidence. No push, publication, deployment, main merge, cloud credentials, live backend change or setup SQL was used. Test lyrics, pictures and video clips are original synthetic fixtures.

## What changed

- Songs and presentations accept your own pictures and videos in their background controls. Imported bytes are copied into local storage, identified by SHA-256, and retained independently of the original file. Setlists keep media with their prepared slide snapshots. Updating the source never silently changes a saved service.
- Songs, presentations and setlists show every generated/prepared slide in a scrollable overview. The setlist keeps ordered content on the left and displays slides from every item together on the right. Desktop, tablet and phone widths were exercised.
- **Export service with media** produces one complete `.lucent.zip`. **Import complete ZIP** reviews it and imports a new named copy. A service contains its prepared snapshots and all referenced media, so its original library songs/presentations are not needed for playback. Use **Back up library with media** to include those original editable source documents too. Whole-library restore requires an empty destination, including archived records. The legacy **Document backup (no media)** remains compatible and explicitly excludes media bytes.
- Paired devices copy missing media through the local hub before sending saved documents or starting live output. Receivers stay black/unready until the actual background decodes and video can play. Loading/failure is visible to the operator. Source files are never exposed as arbitrary filesystem paths. Read-only receivers can retrieve media only for their current, nonblank live feed; blank frames remove private text and media references.
- MP4/WebM backgrounds play muted and loop. The operator program monitor plays the current video; thumbnails stay paused/lazy. Repeated slides with the same background keep a continuous timeline; reload/reopen uses the current elapsed position. This is bounded browser video synchronization, not hardware frame lock. Reduced-motion mode pauses background movement.
- Readiness now checks media as well as app files and readable documents. Explicit offline preparation verifies hashes and decoding. Erased media invalidates readiness while leaving documents available for recovery. Import/storage failures retain the previous background. IndexedDB version 2 stores owned ArrayBuffers; this avoids the WebKit Blob-write failure reproduced during implementation. Existing version-1 libraries upgrade in place.
- Older cached clients are refused when they would strip saved media or acknowledge media frames they cannot render. Refresh existing phone/display tabs after updating Lucent.

## Try it

The updated Apple Silicon Mac app is open with **Lucent Media Demo** saved: two service items, five slides, a picture and a silent looping video. The six previous documents remain, including the safely saved **Service draft — December 1**. The synthetic demo was imported as a new copy, making seven documents and two media files. Nothing was restored over an existing document.

1. Open Songs or Presentations, choose **Add picture or video**, then save. Add that saved content to a setlist. Select any thumbnail directly; scroll to see the remaining slides.
2. Save the setlist. For another device, choose **Export service with media**, then **Import complete ZIP** on that device. Saving alone already retains the files on the current device; export is for transfer/recovery.
3. In a browser at localhost/HTTPS, choose **Prepare offline launch**, wait for verification, then rehearse refresh/reopening with the server stopped. Desktop uses verified bundled files and does not require browser preparation.
4. For remote phone control, keep the local host running and awake. In Connect devices choose **Use this computer as the local hub**; use its displayed address and existing pairing or a short-lived code. The current Mac address was `http://192.168.1.51:47832/local-library`; it may change with Wi-Fi. Phone access was enabled for this session; startup remembering remains off. Existing pairing was retained. Physical phone reachability was not re-proven in this checkpoint.
5. Go Live, open the outputs, and show a slide. Displays 1/2 share lyrics; display 3 follows the same cue with chord lyrics where provided. Preview/upcoming cues and notes remain private.

From source (Node 24+):

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4179 --strictPort
```

Open `http://127.0.0.1:4179/local-library`. Keep the same browser profile, origin and port. Native Mac app: `release/Lucent Worship Local-darwin-arm64/Lucent Worship Local.app`. Locally rebuilt downloads and checksums: `release/START-HERE.html` and `release/SHA256SUMS.txt`.

Docker: extract `release/Lucent-Docker.zip`, start a local Docker-compatible runtime, then use its Start launcher. Or run `docker compose -f compose.yaml -f compose.lan.yaml up --build -d` from source. Open `http://HOST-LAN-ADDRESS:8080/local-library`; obtain the initial pairing code with `docker compose exec lucent node server/setup-code.cjs`. The persistent hub volume includes media files. HTTP LAN clients need the host running; independent browser cached offline launch needs localhost/HTTPS. The isolated Docker test VM was stopped after verification.

## Checks actually passed

| Check | Result and evidence |
| --- | --- |
| Unit tests | **200 passed**, 0 failures: `evidence/media-tests.txt`. Includes conflict/save protections, portable SHA-256, exact file-limit validation, corrupt/missing ZIP closure, oversize package rejection, bounded/resumable hub chunks, durable media recovery, read-only authorization and older-client protection. |
| Lint, typecheck, production build | Passed: `evidence/media-lint.txt`, `media-typecheck.txt`, `media-build.txt`. Built local shell verifies 15 required files. |
| Chrome media rehearsal | 14 checks passed: `evidence/media-browser-chromium.json`. Actual picture/video file selection, deletion of original files, save/reopen, all-slide builders, failed storage/unsupported file recovery, complete service import into a fresh profile, complete library restore and non-overwrite refusal. |
| WebKit media rehearsal | Same 14 checks passed: `evidence/media-browser-webkit.json`. Generated MP4 actually decoded/played; browser engine automation is not physical iPhone/iPad Safari. |
| Offline media | Both browser engines: explicit preparation, actual local server stopped, refresh and new-page reopen, saved picture/video on a separate audience, missing-media invalidation and recovery guidance. Original source media files were deleted after upload. |
| Paired media/output | Three independent receiver profiles obtained media; delayed transfer remained black/unready, then video played muted/looping; receiver reload recovered. No external requests or browser errors: browser media reports. |
| Packaged Apple Silicon Mac | Four media checks passed: `evidence/media-desktop-macos-arm64.json`. Complete service import, three actual native display windows, playing operator program monitor, isolated receiver storage, quit/relaunch with retained service/media, separate audience playback of both WebM and MP4. |
| Mac hub/editor regressions | 15 checks passed: `evidence/media-native-hub-macos-arm64.json`. Failed save/retry, local editors, shared cue control, native restricted transport, saved live queue after quit/relaunch, durable pairing and explicit startup preference. |
| Other active-route regressions | `evidence/service-browser-results.json`, `operator-layout-results.json` (18 checks), `studio-browser-chromium.json` (11 checks), and `browser-results.json`: local service flow, live queue save failure/retry, current/upcoming separation, responsive themes, cache eviction/corruption and database-loss recovery. |
| Large document backup | Actual UI export of a >16 MiB synthetic library to two files, incomplete-part refusal, complete restore and overwrite refusal: `evidence/backup-browser-results.json`. Old test fixture updated for the active version-2 database. |
| Docker ARM64 | Current source image ran in an isolated local ARM Linux VM. All 14 media checks, actual container stopped for offline rehearsal: `evidence/media-docker-arm64.json`. |
| Docker AMD64 | Separate current image ran under AMD64 emulation in that VM. Same 14 checks passed: `evidence/media-docker-amd64-emulated.json`. This does not prove native Windows/Linux desktop execution. |
| Download integrity | All six desktop bundles rebuilt; runtime source, local launch manifest, MIT notices and 15-file shell verified: `evidence/desktop-artifact-integrity.json`. Five ZIPs, two Linux gzip archives and both Mac DMGs passed integrity checks. Current seven download hashes: `evidence/download-artifacts.json`. |

Reproduce the new isolated checks after `npm run build`:

```sh
npm test
npm run lint
npm run typecheck
node scripts/media-browser.mjs
LUCENT_BROWSER_ENGINE=webkit node scripts/media-browser.mjs
node scripts/media-desktop.mjs
node scripts/hub-desktop.mjs
node scripts/backup-browser.mjs
```

Desktop checks require the corresponding locally built Mac app. The media browser harness also supports `LUCENT_TEST_ORIGIN`, `LUCENT_DOCKER_CLI`, `LUCENT_DOCKER_CONTAINER` and `LUCENT_TEST_REPORT` for an explicitly disposable local container; it stops/restarts that container to prove offline behavior. Never point this harness at production or a user's library.

## Bounds and remaining proof

- PNG/JPEG/WebP/GIF, MP4 and WebM are supported only when the device/browser can decode them. H.264 MP4 is recommended for mixed devices. Backgrounds have no audio track playback controls. Unsupported codecs are rejected on import or clearly fail during receiver loading.
- Maximum **100 MiB per media file**, **256 MiB per complete ZIP**. Exact reference boundaries and over-limit early refusal were tested; actual browser videos were small generated fixtures, not 100 MiB clips. The ZIP parser bounds entry counts/expanded size, validates path structure, verifies hashes and rejects missing assets before importing documents. Use smaller files or separate services when a package would exceed the limit; no silent truncation. Quota exhaustion is reported. Partial failed media staging may leave unused bytes, but does not overwrite saved documents. Media garbage collection is not implemented.
- Browser eviction can remove media/documents later. Readiness is a recent observation, not an eviction guarantee. Keep a complete ZIP outside the browser profile. An old document-only backup cannot reconstruct pictures/videos.
- Installed Chrome launch was proven at the earlier checkpoint and current packaged manifest entry was verified; OS install-icon launching was not repeated for this media change. [Earlier launch/distribution evidence](TURNKEY-VERIFICATION-2026-11-30.md) remains separately dated.
- Actual three TVs, cables/adapters, casting receivers, physical second display, physical iPhone/iPad, device/OS reboot and native Intel Mac/Windows/Linux runtime remain unverified here. Intel Mac build exists; previous Rosetta launch stalled. Unsigned downloads may require OS security approval. The browser and Docker paths do not guarantee every casting protocol or three independent outputs from a phone/tablet.
- No release-ready claim. These are verified local working-branch artifacts, not published downloads.
