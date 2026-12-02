# LAN and mobile-controller follow-up — 2026-11-29

This continues branch `forge/local-first-reliability-20261115` from `9119e954eb706a0ceade3916bde1d43757af7481`. The final local commit includes this report. No push, publication, deployment, live-backend operation or setup SQL was performed.

## Diagnosis and fixes

The original LAN timeout was reproduced with a bare disposable HTTP server, independently of Lucent. The same server accepted incoming requests at the Mac's Wi-Fi IP from the isolated Linux guest. System Settings showed many Google Chrome entries with Local Network off, while the firewall was already disabled. No firewall, VPN or network-isolation settings were changed. This supports a client-permission explanation for the earlier browser failure; the successful guest test is incoming LAN evidence, not a physical iPhone test. Apple's [local-network privacy note](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy) distinguishes outgoing connections from incoming TCP listeners.

A concrete app defect was also fixed: native TV windows previously used the shareable LAN address to connect back to their own Mac. They now use the paired hub's authoritative endpoint, which is loopback for this Mac's own hub. The phone/receiver links retain the LAN address. This avoids unnecessarily routing the Mac's wired-TV program through an outgoing connection to its own LAN IP. The end-to-end test deliberately leaves the default TV address on the Wi-Fi address and asserts that native windows use loopback.

The Mac now displays a complete **Phone / iPad address**, with physical LAN adapters preferred over VPN/VM adapters, and a selector when several are available. Loopback, link-local and unusable addresses are excluded. The panel rereads network-listener status on opening/focus, including when the operator window is reopened. A listening address is explicitly not presented as proof of remote reachability. Recovery instructions cover same Wi-Fi, guest isolation, firewall and browser permissions. The Mac bundle includes `NSLocalNetworkUsageDescription`.

Plain LAN HTTP can run the operator and edit/save locally; it cannot install a service worker. The offline panel now explains this distinction and disables unsupported preparation rather than showing an unrelated server-restart/backup-recovery error. HTTPS/localhost offline preparation retains the actual file/data checks.

The slower AMD64 rehearsal reproduced another startup race: a Show slide action could run while live.start was awaiting its reply, then be silently reset to black by the late completion. Startup now blanks before requesting ownership, locks both cue buttons and shortcuts until readiness, and cancels/releases a late claim if the operator leaves. The browser suite holds the start request deliberately to verify these transitions.

All eight outstanding unused imports were removed. Generated release files and test-browser binaries are excluded from source linting; source checks are not suppressed.

## Current checks

- **172 tests pass**, typecheck passes, production build passes and final emitted offline-file integrity passes. **Whole-repository lint passes with zero errors.** Logs are `evidence/lan-unit-tests.txt`, `lan-typecheck.txt`, `lan-build.txt`, `lan-lint.txt`.
- **Actual LAN IP, two OS environments:** the packaged Apple Silicon Mac hosts the hub and three native TV windows. Chromium 158 in an independent ARM64 Linux guest connects through the Mac's Wi-Fi IP, pairs, receives the complete saved synthetic service, and controls TV 1/2 together and TV 3 independently. The controller changes from phone size to tablet size, advances only the main feed, disconnects (both feeds expire black), reconnects and explicitly restarts, then refreshes with its paired saved library retained. No cloud/external requests or browser errors. The run exits cleanly. `evidence/lan-desktop-results.json`, `lan-desktop-run.txt`.
- **WebKit 27.2:** complete browser preparation/editing, pairing, saved-library sync, concurrent offline edit conflict/Keep both recovery, dirty-draft preservation, stale-save refusal, matching main screens, separate third lyrics, notes exclusion, refresh, disconnected-controller expiry/recovery, capability refusal, deliberately delayed startup with locked buttons/shortcuts, cancellation during a pending claim, hub restart and TV-link revocation. No external requests or page errors. `evidence/lan-webkit-results.json`, `lan-webkit-run.txt`. This is a desktop WebKit test browser, not physical mobile Safari.
- **Packaged Mac regression:** isolated TV storage/permissions, separate browser controller, editor closure while outputs run, reopen operator, explicit quit/relaunch persistence and restricted native transport remain checked. `evidence/hub-desktop-results.json` and `lan-hub-desktop-run.txt`.
- **Offline regression:** full saved service after preparing and stopping its actual static server; removed/corrupt cache detection and recovery; removed IndexedDB; reopened saved content; audience timeout/disconnect/reopen/recovery. `evidence/service-browser-results.json`, `browser-results.json`, `lan-service-browser-run.txt`, `lan-offline-run.txt`.
- Updated Docker ARM64 and AMD64 images and archives are recorded separately in the LAN evidence. The ARM64 Compose LAN launch and AMD64 emulated container are disposable local tests; no real service volume is used. Both archives were reloaded successfully; Docker worker/hub/server hashes match the current source/build, and the Mac bundle matches all 13 offline assets. Archive sizes/hashes and package/source byte comparisons are recorded in `evidence/lan-artifacts.json` and integrity evidence.

## Permission change that was not applied

The user explicitly approved enabling the current Chrome app's Local Network access. System Settings showed many indistinguishable Chrome entries. Automatic approval review rejected the attempted toggle because its target could not be verified. No toggle was applied, and no security-setting workaround was used. The separate Linux browser was used to test the supported remote-client path while leaving Chrome's permissions unchanged. This Mac's Chrome may still need the intended Local Network entry enabled manually to browse its Wi-Fi IP. It does not prevent the Mac from accepting incoming connections from the tested Linux browser.

## Still requires physical rehearsal

No physical phone/iPad result has been recorded yet. The small read-only preflight server remains available on port 4198 awaiting the user response; the isolated Linux VM and packaged rehearsal apps have been stopped. A small preflight page was offered on port 4198 to check the actual same-Wi-Fi device; it is not the operator entry and not a permanent launch address. Use the Phone / iPad address in the Mac app for real operation.

No three physical TVs, HDMI adapters/splitter, multi-display fullscreen placement, computer reboot, phone sleep/wake, Windows native installer, signing/notarization or second physical computer has been verified. The LAN test uses a separate guest OS behind the Mac's virtual network, and phone/tablet viewport sizes; it does not prove Wi-Fi client isolation permits a particular physical device. Keep the controller awake and in the foreground: suspension/disconnection expires the broadcast to black.

## Reproduce

Follow [MULTI-TV-LOCAL-HUB.md](MULTI-TV-LOCAL-HUB.md) for normal launch. Developer commands require Node 24+:

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run desktop:package
npm run test:hub-desktop
npm run test:service-browser
npm run test:browser
```

For the separate Linux browser and packaged Mac host (requires a reachable physical LAN IPv4 address, Docker, and the built Apple Silicon app):

```sh
docker build -f tests/browser/lan-client.Dockerfile -t lucent-lan-browser:test .
npm run test:lan-desktop
```

The browser client is disposable, with dropped capabilities, no-new-privileges, a read-only checkout mount and an isolated temporary browser profile. Its Chromium `--no-sandbox` flag is confined to that disposable verification container; it is not used in Lucent's packaged renderers. Pairing codes travel privately on stdin and are not written to the test report. `LUCENT_DOCKER_CLI` selects a Docker wrapper; `LUCENT_LINUX_CHECKOUT` sets the path visible to a remote Linux Docker daemon; `LUCENT_LAN_ORIGIN` selects a specific advertised interface. The verification here used the isolated Lima test VM with `/workspace` mounted read-only.

WebKit was downloaded from Playwright's official CDN into ignored `release/test-browsers`; the normal installer repeatedly failed its download-lock timestamp update, so the same official archive was downloaded/extracted directly. Reproduce the WebKit check with the normal installer on your machine:

```sh
PLAYWRIGHT_BROWSERS_PATH=release/test-browsers npx playwright install webkit
PLAYWRIGHT_BROWSERS_PATH=release/test-browsers LUCENT_BROWSER_ENGINE=webkit LUCENT_TEST_REPORT=evidence/lan-webkit-results.json npm run test:hub-browser
```
