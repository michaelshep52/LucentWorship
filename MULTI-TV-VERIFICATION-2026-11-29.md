# Multi-TV and local-sync verification — 2026-11-29

Branch: `forge/local-first-reliability-20261115`. This work continues local commits `16a8d12` and `b0b1dd2`; it does not replace the product. The final commit in this checkout contains this report and the evidence below. No publication, deployment, push, merge, backend write or setup SQL was performed. Every rehearsal document is synthetic.

## Implemented

- Optional paired SQLite hub, built into Docker and the Mac preview. WAL transactions and explicit document versions prevent last-writer overwrites. Device credentials are hashed at rest. Initial and subsequent pairing codes are one-use; subsequent codes expire. Local editing continues without pairing or cloud credentials.
- Saved songs, presentations, setlists and archive state sync with local revision checks. Simultaneous edits require an explicit choice; Keep both preserves a detached copy atomically. Unsaved drafts remain on their originating device. Saved setlist snapshots remain stable until explicitly updated.
- Two independent program channels: main feeds TV 1 and TV 2; the separate feed on TV 3 has its own saved presentation and cue/blackout controls. Optional musician text/chords is a separate capability. Preview, upcoming cues and private operator notes never enter these output frames.
- Paired broadcast ownership and explicit takeover, monotonic updates, heartbeat expiry, black on missing/stale/delayed replies, hidden/resume clearing, reconnect and revocable read-only TV links. Restart preserves library/pairing, deliberately resets live state to black.
- Mac network listener starts separately from the editor listener, avoiding connection interruption while enabling the hub. Native TV windows are constructed with their own session; a rehearsal caught and corrected inherited operator storage. Native controls reject TV-window access to operator actions. The Mac editor may close while the enabled hub and TV windows continue running.
- LAN HTTP ID generation uses secure random bytes when secure-context randomUUID is unavailable. Offline preparation caches the new local display route alongside the operator and audience routes. Docker has a persistent data volume and explicit LAN configuration.

## Passed on current source

- **170 Node tests**, typecheck, production build and emitted offline-file integrity check. `evidence/hub-unit-tests.txt`, `hub-typecheck.txt`, `hub-build.txt`.
- Changed UI/library files pass targeted lint. Whole-repository lint still reports the same eight pre-existing unused imports in cloud UI files; `evidence/hub-full-lint.txt` records them. No clean whole-repository lint claim.
- **Chrome 158 on macOS, independent browser profiles**: complete local preparation, pairing and saved-document transfer to a 390×844 controller; offline concurrent edits, Keep both recovery, retained dirty draft and stale-save rejection; four independent screen clients (two main, separate, optional musician); matching main frames, independent third lyrics, blackout/cue isolation, TV refresh, controller-loss expiry/recovery, read-only permission refusal, cross-origin refusal, hub restart and TV revocation. No external requests/browser errors. `evidence/hub-browser-results.json`.
- **Non-secure HTTP browser origin**, synthetic hostname mapped to loopback: same complete test, including secure-context absence and ID fallback. `evidence/hub-http-browser-results.json`. This checks browser behavior, not a physical LAN.
- **Packaged Apple Silicon macOS app, Electron 45.5.0**: local presentation/setlist preparation and live service, failed-save protection, quit/relaunch persistence, native backup and recovery entry. Three isolated native TV windows controlled by a separate phone-sized Chrome browser through the network listener on loopback port 47832; close the Mac editor while the controller advances the two feeds; hub/library/pairings survive explicit quit/relaunch. Reopening the still-running app recreates its closed operator; native IPC permission checks and connected-display inventory passed. `evidence/hub-desktop-results.json`, `service-desktop-results.json`.
- **Real offline browser service**: prepare; stop actual static server; refresh; reopen saved setlist and run full audience service without outside requests. Styled/blank/song slides, cue jumps, intentional blanking, private notes, archive-source snapshot preservation, competing setlist recovery and backup/restore passed. `evidence/service-browser-results.json`.
- **Offline readiness regression**: removed/corrupt cache clears readiness; repair; stopped-server refresh/reopen/audience; removed IndexedDB reports missing/empty data; removed complete shell gives recovery instead of green; displayed recovery link works after server restarts. `evidence/browser-results.json`.
- **Chrome installed entry**: fresh installed app launched through Chrome's PWA protocol at `/local-library`, with server stopped; refresh and saved song passed. This was not a physical Dock/icon click. `evidence/installed-entry-results.json`.
- **Worker upgrade**: older worker waits during the existing session; closing clients activates the new worker and verifies its complete local files/data. `evidence/update-browser-results.json`.
- **Large real-browser backup**: >16 MiB library exported as two bounded files, incomplete selection refused, full transactional restore passed, repeat restore refused overwrite. Unit checks cover exact 2 MiB document boundary and atomic refusal beyond it, including hub replacement. `evidence/backup-browser-results.json`.
- **Active PresentationBuilder**: ordered/coalesced overlapping autosave, failed save pauses later writes, draft retained and navigation blocked, explicit Save recovers the newest snapshot. Uses synthetic persistence adapter, not cloud integration. `evidence/active-builder-results.json`.
- **Docker Linux ARM64** on isolated Ubuntu 24 ARM64 VM: non-root image build and complete paired sync/three-TV browser rehearsal, persistent restart. **Linux AMD64** image separately built and ran the same complete rehearsal through QEMU on that VM. Emulation was registered explicitly after reboot; initial unregistered run failed with exec-format error, then the registered run passed. `evidence/hub-docker-arm64-results.json`, `hub-docker-amd64-results.json`.
- **Exact Compose LAN launch**, current Compose 2.40.3: named persistent volume, read-only root, all capabilities dropped, no-new-privileges, explicit all-interface port; complete pairing/sync/TV/restart browser flow. `evidence/hub-compose-results.json` and container inspection evidence.
- Both Docker runtime file hashes match the current built offline worker, SQLite hub and static server. Mac packaged startup/server/preload/hub, HTML and offline worker match checkout/build bytes. Local ZIP and image archives have recorded sizes and SHA-256 in `evidence/hub-artifacts.json`.

## Not proven / remains open

- No physical TVs or projector. All three native windows were tested on **one attached screen**, with fullscreen requests bypassed. Multi-display placement, cable/adaptor limits, splitter setup and physical painting/latency remain unverified.
- Native LAN listener passed through its separate loopback port, but navigation to the Mac's selected LAN IP timed out in this environment. Actual Wi-Fi/LAN reachability, correct interface selection, OS firewall/local-network permissions and a second physical device need a rehearsal. Do not treat loopback as LAN proof.
- No physical iPhone/iPad, mobile Safari, TV browser/receiver, Windows desktop, Intel Mac or Linux graphical desktop test. Phone-sized Chrome demonstrates controls and layout only. Docker architectures were tested separately; Windows/macOS Docker-host installation is not proven here.
- Explicit app quit/relaunch and container restart passed; physical computer/device reboot and sleep/wake with live displays were not tested. Mobile controller background suspension can expire output to black.
- Unsigned Apple Silicon app/ZIP is a local preview. No notarization, signed installer, Windows package or app-store mobile package. No claim of universal device support or release readiness.
- LAN configuration uses HTTP for a trusted local network; pairing/TV tokens are capabilities, not encrypted transport. Public-network HTTPS deployment is a separate unverified task. TV token permissions do not remove pre-existing operator pairing from a browser profile; use a separate receiver profile/device where needed.
- Document sync excludes media bytes and unsaved drafts. Hub limit is 10,000 records/2 MiB per document. Document backups preserve content; full hub volume backup is needed to retain authorizations.

## Reproduce

Read [MULTI-TV-LOCAL-HUB.md](MULTI-TV-LOCAL-HUB.md) for the user launch path. Developer checks (Node 24+; the host used Node 26.5.1):

```sh
npm ci
npm test
npm run typecheck
npm run build
npm run test:hub-browser
npm run test:service-browser
npm run test:browser
npm run test:backup-browser
npm run test:installed-entry
npm run test:active-builder
npm run desktop:package
npm run test:hub-desktop
npm run test:service-desktop
```

Browser scripts default to Chrome's macOS application path; applicable older scripts accept `CHROME_PATH`. Desktop scripts here target the built Apple Silicon app and use isolated temporary profiles. `scripts/hub-browser.mjs` can target a running **disposable, unpaired test container** with `LUCENT_TEST_ORIGIN`, `LUCENT_DOCKER_CONTAINER`, optional `LUCENT_DOCKER_CLI` and `LUCENT_TEST_REPORT`; it reads that container's one-time code privately, restarts that test container, and revokes its test TV links. Do not point it at a real service/library.
