# Local service preparation, presentation editing and Docker

This continues `forge/local-first-reliability-20261115` from `16a8d120edfc04eb6f939fc163060372ba738885`. The implementation and evidence are in the same checkout. Nothing was pushed, published, deployed or changed in the live backend. All content used for verification was synthetic.

This report supersedes the earlier checkpoint's limitations about local setlists, presentation editing and Docker. It does not establish release readiness or verification on every OS.

## What now works locally

At `/local-library`, choose **Songs**, **Presentations** or **Setlists**. The local route never initializes Supabase and requires no account or cloud credentials.

- Presentations have editable text and intentional blank slides; labels; background/text colors; text size/alignment; private operator notes; ordering, duplication, removal and one-step removal undo. Saved song arrangements can be copied into editable paginated slides.
- Setlists contain ordered, repeatable snapshots of saved songs and presentations. Item notes stay private. Explicit **Update selected item from library** takes a newer saved version; editing or archiving the source does not change a prepared service. A running service is also detached from later library edits.
- Save is explicit and confirms an IndexedDB transaction commit. Unsaved changes block section switching, backup preparation and live launch. Failed writes retain the draft. Stale revisions cannot overwrite newer edits, and **Save as a new copy** provides explicit conflict recovery.
- **Go live with presentation/setlist** checks the saved document's current revision, validates its structure and opens an operator view that starts black. Open the audience window, then choose Show slide. Navigate by slide or service item; navigation preserves intentional blanking. A blank slide is always black, independently of the blackout toggle.
- The audience receives current text and a small validated appearance object only. It does not receive operator notes, source IDs, setlist metadata or upcoming cues. Existing freshness, stop, handshake and acknowledgment protections remain in use.
- Songs, presentations, setlists and scripture records share the existing document backup. Multipart completeness checks, atomic restore and refusal to overwrite a populated library remain. No destructive database migration was needed; the existing document store now permits a `setlists` collection.

Supported editing is text and blank slides. Video/image media persistence, richer slide types, cross-device remote control and optional sync are not implemented by this change.

## Prepare to live

1. Open the local entry in the browser, desktop app or container-served app. Save your songs.
2. In Presentations, create a titled presentation; edit slides or add saved song slides; save it on this device. Operator notes are separate from slide text.
3. In Setlists, enter a title; add saved songs/presentations; order them and add private cues; save. The saved snapshots are the service content.
4. For browser use, choose Prepare offline launch and wait for verified files plus the expected saved-document count. Keep the exact scheme, hostname and port stable. Export and retain every backup part.
5. Reopen the saved setlist and choose Go live with setlist. Open the separate audience window. Output starts black; use Show slide when ready. Back to draft stops the audience session.

The desktop app starts its bundled server automatically and does not require optional browser-cache preparation for cold launch. Its library is separate from Chrome's library. Docker serves the app to each browser; it does not turn browser IndexedDB into shared server storage. Transfer with a complete inspected backup, or implement optional sync separately.

## Actual verification

| Check | Result and practical scope |
| --- | --- |
| Automated regressions | 160 tests passed, including new model/snapshot/style/backup checks and existing import, autosave, conflict and offline checks |
| Typecheck and production build | Passed; final emitted shell integrity verified for all ten required files |
| Changed UI lint | Passed; aggregate lint's prior eight unused imports in unchanged cloud files remain outside this change |
| Browser local workflow | Real Chrome: create song; make styled/blank presentation slides; reorder/duplicate/remove/undo; import a saved song into editable pages; save and run a presentation directly; create a mixed setlist; explicitly update a source snapshot; run the saved service |
| Rapid editor startup | Twenty real-browser mount/edit/reorder/undo/discard cycles retain titles and protect navigation; fields remain disabled until the initial library read completes |
| Failure and conflict recovery | Injected IndexedDB write failure retains presentation edits and blocks live/navigation until explicit successful save. Two real tabs reject stale setlist live/save attempts and retain a draft recoverable as a new copy |
| Snapshot independence | Later presentation edits do not alter the prepared setlist. Archiving source song/presentation refuses source refresh but leaves saved service content usable |
| Browser offline service | Prepare shell, stop server, refresh local entry, reopen saved setlist, run styled text/blank/song cues, jump items, preserve blackout, refresh audience and stop cleanly. App-page requests remained local |
| Backup/restore | Real browser download/inspection/restoration preserves all document kinds and recovery copies. The earlier >16 MiB multipart export/restore regression also passed |
| Earlier offline safety | Rechecked cache eviction/corruption, missing cache with server stopped, recovery after server restart, data removal, audience first-ack timeout, thrown send failure and silent interruption/fresh-handshake recovery |
| macOS desktop | Actual packaged arm64 executable: complete editing/preparation/live flow; direct presentation output; failed-save recovery; quit/relaunch with presentation edits and setlist snapshots retained; audience styles/blanking/jumps; local backup download; local recovery entry preserving the service |
| Linux ARM64 Docker | Image built and ran in an isolated Ubuntu ARM64 VM on this Mac. Health, local root entry, Host allowlist, refused write requests and read-only/non-root runtime were exercised. Full browser flow passed, then the container was stopped and prepared browser refresh/live operation passed |
| Docker Compose | Configuration rendered and prebuilt-image `up --no-build` launch verified; the full browser/container-stopped service flow passed through that Compose instance |
| Linux AMD64 Docker | Separate image built and ran as x64 under QEMU inside that isolated VM. The same full browser/container-stopped flow passed. This is emulated Linux x86-64 execution, not a physical Intel Windows/Linux acceptance test |

Reports and logs are in `evidence/service-*.json`, `evidence/service-*.txt`, `evidence/docker-*.json` and `evidence/docker-*.txt`. Screenshots stay in the checkout's ignored evidence PNG files. Current distributable sizes and SHA-256 checksums are in `evidence/service-artifacts.json`. Earlier checkpoint artifact checksums are historical, not checksums for the newly rebuilt ZIP.

## Browser and macOS launch

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4179 --strictPort
```

Open `http://127.0.0.1:4179/local-library`. Existing cloud screens remain at `/` in the ordinary Vite build. Local and container entry points do not require cloud credentials.

For the Mac preview, extract `release/Lucent Worship Local-darwin-arm64.zip` and open `Lucent Worship Local.app`. It starts its own fixed loopback server at port 47831. Its live renderer is isolated from Node APIs and external app/network navigation. The exact local recovery entry `/local-library?recover=1` is allowed. Signing, notarization, quarantine and a real downloaded installer remain unverified.

## Docker launch on a supported host

Use Docker capable of running Linux containers on the host. The application image is stateless and runs without cloud configuration.

Build from this checkout:

```sh
docker compose up --build -d
```

Open `http://localhost:8080` or `http://127.0.0.1:8080`. `/` redirects to `/local-library`. Choose one origin and keep using it. Compose binds only to the local machine by default, uses a read-only root filesystem, drops Linux capabilities and runs the app as a non-root user. `/healthz` tests the static server, not browser cache or document readiness.

Or load a built local archive (choose the CPU architecture that matches the Docker host):

```sh
docker load -i release/lucent-worship-linux-arm64.tar
docker tag lucent-worship:linux-arm64 lucent-worship:local
docker compose up --no-build -d
```

For Intel/AMD, use `lucent-worship-linux-amd64.tar` and tag `lucent-worship:linux-amd64` instead. These are locally saved Docker images; no registry upload occurred. BuildKit/buildx is required by the Dockerfile. Cross-build without publishing:

```sh
docker buildx build --platform linux/amd64 --load -t lucent-worship:linux-amd64 .
docker buildx build --platform linux/arm64 --load -t lucent-worship:linux-arm64 .
```

Docker configuration:

- `LUCENT_HOST_PORT` changes the Compose host port; keep it stable after data preparation.
- `LUCENT_BIND_ADDRESS` changes the default loopback bind. For a LAN/HTTPS reverse proxy, configure this deliberately for the host's network.
- `LUCENT_ALLOWED_HOSTS` is a comma-separated list of exact HTTP Host values, including ports where applicable. Defaults allow localhost/127.0.0.1 on port 8080. Include the browser-facing host when using another port or an HTTPS proxy; preserve its Host header through the proxy.
- Browser offline preparation on a different device requires trusted HTTPS. An HTTP LAN IP is not secure localhost. The browser and OS installation paths need their own device testing.

A container volume is not a backup of browser libraries. Save document backups from each client profile. Container restart/replacement can retain the same app origin while leaving client data intact, but clearing browser data can still erase that client's only copy.

## Repeat the meaningful checks

After building:

```sh
npm test
npm run typecheck
npm run test:service-browser
npm run test:service-startup
npm run desktop:package
npm run test:service-desktop
npm run test:browser
npm run test:backup-browser
```

The saved browser tests use an isolated Chrome profile and synthetic content. `CHROME_PATH` chooses another Chrome executable. The native test uses an isolated Electron profile and the generated macOS arm64 app by default; `LUCENT_EXECUTABLE` can select another built executable.

To run the same browser service test against a disposable Docker container, set `LUCENT_TEST_ORIGIN` to its local URL and `LUCENT_DOCKER_CONTAINER` to its container name, then run `npm run test:service-browser`. The test deliberately stops that named container to prove offline continuation. `LUCENT_DOCKER_CLI` optionally selects a CLI wrapper. Use a disposable test instance, not a live service. `LUCENT_TEST_REPORT` can give the evidence report a distinct filename for each platform.

The test VM used only this checkout as a read-only mount, its own Docker daemon and temporary profiles; existing VMs were not changed. It is stopped after verification. No real backend, real songs or existing user browser data was used.

## Remaining limits

- Docker is the portable self-hosted server path; it is not evidence that every client browser/OS has been physically tested. Actual browser UI verification here used Chrome on macOS. Intel/AMD container execution was emulated. Physical Windows/Linux devices, Safari, Firefox, mobile devices and native Windows/Linux apps remain unverified.
- No physical second display/projector, fullscreen/disconnect/sleep/wake, browser-process/device reboot or full-service duration soak was tested. Audience acknowledgments remain transport proof, not proof of a projector's painted frame.
- After an update, finish the service, close all old operator/audience windows and reopen both on the same build. Mixed-version audience windows were not rehearsed.
- The app and new backup collection require the updated build. Older builds cannot interpret setlists; retain an inspected complete backup before rollback. Single-file and multipart backups from earlier builds remain readable by this build. Restore still requires an empty destination and is not a cross-device merge.
- Local media bytes, network synchronization and multi-device control remain separate capabilities. Legacy setup SQL is untouched and deployed access-policy status is unknown.

Runtime and build references: [Docker multi-platform builds](https://docs.docker.com/build/building/multi-platform/), [Compose build specification](https://docs.docker.com/reference/compose-file/build/) and [Lima's Docker support](https://lima-vm.io/docs/examples/containers/docker/).
