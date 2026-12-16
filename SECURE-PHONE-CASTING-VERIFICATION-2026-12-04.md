# Secure phone and native AirPlay checkpoint — December 4, 2026

**Unpublished preview.2, macOS Apple Silicon. Not production-release approval or universal casting support.** Work began December 3 and resumed after the desktop update on December 4, America/New_York; some evidence timestamps are December 5 UTC.

## What changed

Phone control now uses a host-specific HTTPS listener on **47833**. The older HTTP listener on **47832** serves only public certificate setup files and refuses library/control requests. The trust root is constrained to private IPv4 networks and local DNS names, kept in a protected profile directory, and retained across restarts and network changes. Server certificates renew when network addresses change or expiry approaches. No operating-system certificate store is changed automatically and no certificate warning is bypassed.

The secure listener refuses credentials from the old HTTP era. Migration retains the host's local access and saved documents, invalidates older temporary join codes, and requires phones/displays to pair again through HTTPS. This prevents an old HTTP token from authenticating to the new network endpoint. Turning off phone access closes active connections immediately.

The Mac app now contains a native AirPlay selection window with one route-picker button per configured output. Displays 1/2 share one lyric feed; display 3 has a separate chord feed. One/two-display layouts omit the chord encoder. The helper uses AVFoundation H.264/fMP4 HLS and AVKit's native receiver picker. It does not open Chrome or require receiver URLs.

Offscreen encoder sessions do not count as physical audience acknowledgments. Native route state is reported separately. A failed/frozen renderer stops the video pipeline with explicit restart recovery; disconnect closes helpers/renderers, closes the video endpoint and revokes the session's own viewer capabilities. The native helper stops players when parent input ends or its five-second parent heartbeat expires.

The phone connection has scan-to-connect QR codes, a public-certificate export, iPhone/iPad and Android trust instructions, and an out-of-band fingerprint comparison. Existing Mac data stays in its established profile. HTTPS is a different browser origin: export unsynced edits stored only on an old phone page before moving that phone, then pair the new HTTPS page once. Old phone storage is not erased.

## Verified checks

| Check | Result / actual scope |
| --- | --- |
| Unit/integration suite | 267 passed, zero failures/skips |
| ESLint, typecheck, production build | Passed; 20 integrity-checked offline shell files |
| Dependency audit | Zero known advisories after updating dev-only minimatch 11.0.9 → 11.0.10; see the [reviewed advisory](https://github.com/advisories/GHSA-3924-r96c-gp9w) |
| Certificate tests | Root/leaf/key validation, private permissions, stable trust across restart/IP change, leaf renewal, unknown-root refusal, and independent OpenSSL rejection of an internet-domain certificate under this constrained root |
| Migration tests | Legacy local host remains usable; its saved document survives; secure network access rejects old/plaintext-issued credentials; fresh HTTPS pairing survives restart |
| Packaged secure/native rehearsal | 13 checks, including real verified HTTPS, legacy-token refusal, three native players, independent video decoding, HTTPS-paired controller publishing/blanking, frozen-renderer stop/restart, disconnect cleanup, one/two-output layouts, network certificate renewal, background renewal with the operator window closed, network-loss stop/restart and active-request shutdown |
| Encoded video pixels | Independent FFmpeg decoding of actual generated H.264 fragments proved the expected lyric/chord background colors and visible text; FFmpeg is a developer verification tool, not an app runtime dependency |
| Browser preparation/presentation | Chrome + WebKit, 13 scenarios each: saved service history, song/scripture/countdown/motion, failed saves, live queue, complete package restore and stopped-server offline refresh; no cloud credentials or external requests |
| Connection layout | Chrome + WebKit at desktop/tablet/phone widths; QR images, certificate instructions and native role cards; native controls mocked for this layout-only check |
| Desktop boundary rehearsal | Renderer sandbox/permissions, controller revocation, repeated setup, read-only output refusal of native casting/certificate-export controls, external navigation blocked |
| Actual DMG copy | Checksum verified, copied to a disposable location, full native service + secure/native/video checks passed from that copy; bundled model generated a real 10-second countdown plan |

The native report records the tested version plus exact `app.asar` and helper SHA-256 values. Local download staging refuses a different Mac build, a failed secure/native report or a report without decoded-video verification. Workflow source now applies the Mac checks to both architectures, but this pass actually ran **Apple Silicon only**; no GitHub workflow was dispatched.

Main evidence: `evidence/secure-native-desktop-darwin-arm64.json`, `evidence/native-encoded-video.json`, `evidence/secure-connections-{chromium,webkit}.json`, `evidence/library-browser-{chromium,webkit}.json`, `evidence/library-desktop-darwin-arm64.json`, `evidence/security-desktop-darwin-arm64.json` and `evidence/assistant-download-smoke.json`. Synthetic native-picker and decoded-frame PNGs remain locally under ignored `evidence/*.png`. Private profiles/build logs/installers remain ignored under `release/`.

## Reproduce

Use the current checkout and an available Mac build; keep the normal app closed while a disposable native rehearsal owns ports 47831–47834.

```sh
npm test
npm run lint
npm run typecheck
npm run build
node scripts/library-browser.mjs
LUCENT_BROWSER_ENGINE=webkit node scripts/library-browser.mjs
node scripts/secure-connections-browser.mjs
LUCENT_BROWSER_ENGINE=webkit node scripts/secure-connections-browser.mjs
npm run desktop:package
LUCENT_VERIFY_VIDEO_PIXELS=1 node scripts/rehearse-download.mjs
node scripts/security-desktop.mjs
node scripts/stage-release.mjs
```

Decoded-pixel verification requires FFmpeg on the development machine. Native snapshot inspection uses `node scripts/native-picker-snapshot.mjs`. Older `scripts/hub-desktop.mjs`/LAN scripts describe earlier editor/HTTP checkpoints; the npm `test:hub-desktop` alias now runs the active secure/native route, not that historical script.

## Installed local build

Preview.2 was installed in `/Applications/Lucent Worship Local.app` and opened; its local health endpoint passed. The existing profile was kept in place. Before replacement, an opaque backup was verified byte-for-byte: 298 regular files, 11,245,808 bytes, plus matching symlink targets. The previous application code and bundle metadata are retained in the private backup. A normal-profile UI recount was not possible after the desktop update removed UI automation, so no new claim is made about individual displayed service counts.

- Installed/tested `app.asar` SHA-256: `ed6aefa5ac78432cbdd0d2d53bc81a93874698b2bd609cfbdec70246f47ba1dc`.
- Installed/tested native helper SHA-256: `3d29cbe9bb1dcc2799f99cd85874d356c204ce21ece18e226144850373c1d6f3`.
- Local Mac DMG SHA-256: `810b1adc0342b902296de6fcb68980e4fc1db7c818a14497e421088bf69bd41c`.
- Local installer: `release/public/Lucent-0.1.0-preview.2-macOS-Apple-Silicon.dmg`. This is local staging, not a GitHub publication.

The phone-startup preference was not changed, no phone certificate was installed, and no receiver was chosen automatically. Start phone access in Connect devices and complete device trust/pairing when ready. The generated local checksum file and install evidence are kept beside the build/evidence.

## Required device steps and remaining limits

- A real phone must install/trust the host's public certificate after checking its SHA-256 fingerprint, then pair the HTTPS page once. This deliberate device trust action cannot be completed silently by Lucent. iPhone/iPad instructions follow [Apple's documentation](https://support.apple.com/en-us/102390). Physical phone enrollment, mobile browser/controller behavior and installed-mobile-app restart remain **unverified**.
- The three native players decoded assigned feeds on one Mac. **No physical AirPlay receiver was selected.** Simultaneous independent video routes, receiver authentication/pairing UI, Wi-Fi reachability, end-to-end latency, reconnection, device restart and last-frame behavior still need a real three-receiver test. macOS/receivers may limit simultaneous routes.
- AirPlay video is buffered. Shared cues do not prove frame-perfect synchronization or instant blackout. The role-scoped video endpoint on 47834 is HTTP and carries current-program media only, not operator credentials/library APIs; use a private network. HTTPS protects phone control, not this local media fetch.
- Native Google Cast/Chromecast, Roku/Fire TV and Miracast are **not implemented by this AirPlay picker**. The separate Cast protocol experiment remains excluded; it is not a production sender. Bare displays require receiver hardware or cables. No universal-device claim is made.
- Windows, Linux, Intel Mac, Docker and other physical devices were not rehearsed with these final changes. Existing cloud routes/legacy SQL were not certified or changed. No independent penetration test or Mac notarization was performed.
- Public GitHub downloads were not replaced. No source push, release publication, deployment, live-backend change, device trust installation or OS security bypass was performed.

For the short user flow, see [Secure phone control and native AirPlay](docs/SECURE-PHONE-AND-AIRPLAY.md). Keep the earlier app/profile backup for recovery; do not overwrite a saved library to repair a connection.
