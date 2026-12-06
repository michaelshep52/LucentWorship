# Windows church beta — December 5, 2026

**Downloadable rehearsal beta, not production approval or native Chromecast support.** Published December 5 in America/New_York (December 6 UTC).

- Release: [Lucent 0.1.0-preview.3](https://github.com/michaelshep52/LucentWorship/releases/tag/v0.1.0-preview.3).
- Source branch: `codex/church-beta-20261205`.
- Exact release source: `ec96566e8430b512b3d9ee90c2a0c064b21a0efe`.
- [Successful source, native Windows and publication workflow](https://github.com/michaelshep52/LucentWorship/actions/runs/47605058901).
- `main` was left unchanged. No live backend, deployment, OS security setting or user library was changed in this beta preparation.

## What to download

[Windows x64 ZIP](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.3/Lucent-0.1.0-preview.3-Windows-x64.zip) is for most Intel/AMD church PCs. [Windows ARM64 ZIP](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.3/Lucent-0.1.0-preview.3-Windows-ARM64.zip) is for ARM/Snapdragon PCs. Extract all files and open `Lucent Worship Local.exe` from the extracted folder. No Node.js, build tools or cloud credentials are required. The beta is unsigned; OS prompts/policies may require the computer owner's approval. Do not disable security protections.

Both ZIPs include `START-HERE.html`, the short venue guide and `Church-Beta-Demo.lucent.zip`. Import the demo as a new service copy: it contains original song/chord slides, John 3:16–18 from the bundled public-domain WEB Bible, a real 60-second countdown and local moving backgrounds. It contains no personal saved services. Export personal services with media on the Mac to transfer them.

## Changes for this beta

The Windows connection view omits unsupported native AirPlay controls. Each configured output has its own Chrome handoff button. First use prepares a local host pairing automatically; outputs are read-only and begin armed, still black until the operator goes live and shows a cue. The host's own Chrome outputs use loopback rather than requiring the phone trust certificate on Windows. Remote-hub outputs retain their original origin. Invalid URL parameters are rejected, and missing Chrome produces a clear retry action. Two-display layouts omit the third action. Revoking output links also clears the cached handoff credentials.

Phone control uses the prior secure HTTPS implementation with fresh pairing and a deliberately installed per-host certificate. Its trust is not installed silently. Windows hosts have their own certificate and pairing, independent of the Mac. Automated tests cover the actual extracted Windows packages.

## Verification

| Check | Passed scope |
| --- | --- |
| Source | 268 unit/integration tests; lint, typecheck and production build; zero known dependency advisories at this checkpoint |
| Full browser service | 13 Chrome scenarios, including ordered saves, failed-save recovery, service history, complete export/restore and stopped-server offline refresh without cloud credentials/external requests |
| Included church demo / Cast handoff | Four scenarios each in Chrome and WebKit: non-overwriting import, first host pairing, missing-Chrome recovery, two lyric outputs plus chords, exact Scripture, shared controls and persisted two-display configuration; external Chrome launch mocked, actual read-only receiver tabs |
| Windows x64 | Actual extracted ZIP launched on Windows Server 2022 Datacenter; four saved-service/native-output/relaunch checks plus nine HTTPS/controller checks |
| Windows ARM64 | Actual extracted ZIP launched on Windows 11 Enterprise ARM64; the same four service and nine HTTPS/controller checks |
| HTTPS/controller checks | Verified certificate chain and rejection of unknown CA; HTTP setup cannot control/read library; legacy token rejection; fresh HTTPS pairing; display keys denied library access; separate lyric/chord tabs and shared blank; immediate phone revocation; active TLS-request shutdown; trust/host pairing retained after app relaunch |
| Public downloads | All eight published assets downloaded and checked against GitHub SHA-256 digests; both ZIPs contain the correct PE executable architecture; their app.asar matches the tested secure-phone report; embedded guide/demo content matches published assets (Windows Markdown line endings normalized) |
| Offline guide layout | Standalone guide inspected at 1280px and 390px without horizontal overflow |

Windows package SHA-256:

- x64: `06c9b663d285168fb9b6c1b763bfe60d4f1f614150b952e941686f69a211af36`.
- ARM64: `1e5d7f53e983b15f90884641e40c6ed1a42daf6de54eca29fa8fe64a54de11df`.
- Both tested Windows `app.asar`: `fe8f909e3864220ea704e9c7344ab5f7b9a4deafa0c13892f63397f69032832c`.

Evidence is retained in `evidence/church-beta-published-2026-12-05.json`, the church/browser reports, and the published `verification-Windows-*.json` assets. Download copies, audit/build logs, guide screenshots and checksum verification are retained locally under ignored `release/` and `evidence/*.png`. Verification-only local commits do not change the tagged release source.

## Venue checks still required

**Native Chromecast selection is not implemented.** This Windows beta requires current Google Chrome and its Cast-tab menu. It does not open a receiver browser or require typing output links, but receiver selection is still in Chrome. There is no promise of three simultaneous Cast sessions from one PC, frame-perfect synchronization or instant blackout. Begin with one TV. If starting another cast replaces the first or switching windows freezes output, keep to a single-display rehearsal or use a separate sender/wired fallback.

Physical Chromecast playback, first-time phone certificate enrollment, church Wi-Fi/firewall reachability, device/OS restart, receiver reconnect, real cue latency and Chromecast behavior without internet remain unverified. The app's local preparation/presentation checks do not prove a Chromecast's cloud independence. Windows 10 and other OS revisions were not independently rehearsed. No bundled Windows AI model, code signing or independent penetration test is claimed. Keep the established presentation system available during this beta run.

Use the included `START-HERE.html` or [short church guide](docs/CHURCH-BETA.md). Read [Google's official tab-casting instructions](https://support.google.com/chromecast/answer/3228332?co=GENIE.Platform%3DDesktop&hl=en) if the receiver menu differs. No port forwarding or firewall disablement is needed or recommended.
