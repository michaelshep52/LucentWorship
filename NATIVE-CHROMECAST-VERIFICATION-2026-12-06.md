# Native Chromecast Windows beta — December 6, 2026

**Native sender implemented and downloadable; physical Chromecast compatibility remains a venue beta check.** This is not a production-readiness or independent security certification.

- [Published preview.4 downloads](https://github.com/michaelshep52/LucentWorship/releases/tag/v0.1.0-preview.4).
- Source branch: `codex/native-chromecast-20261206`.
- Exact published source: `65c5b16b2cedbe3d53427939d5108969ddb652e0`.
- [Successful source and native Windows workflow](https://github.com/michaelshep52/LucentWorship/actions/runs/47660668657).
- Main and the live backend were not changed. The installed Mac app and its normal library/settings were not replaced or inspected; local native rehearsals used disposable profiles and separate ports.

## What is built in

Lucent discovers `_googlecast._tcp` video receivers on the private LAN. The picker assigns lyrics to displays 1/2 and lyrics + chords to 3, prevents duplicate choices and remembers verified receiver identities. One/two-display layouts omit the chord encoder. An unavailable receiver can reconnect independently; layout changes/disconnect cancel pending reconnects rather than allowing an orphan connection to reopen later.

The packaged app includes a native Go Cast channel, local H.264 encoding through the bundled Electron runtime and a bounded rolling fragmented-MP4/HLS video service. It opens no Chrome window and requires no Go compiler, Node.js, FFmpeg, extra codec installer, cloud credentials or receiver browser on the user's computer. Chrome remains an explicit fallback under Other receiver types.

The Cast channel verifies a manufacturer-rooted X.509 client-auth certificate path, SHA-256 proof over a fresh nonce and the current short-lived TLS certificate, audio-only restrictions, a supplied signed revocation bundle and saved factory identity. It sends application messages only after this proof. It has no production test-root override. The root anchors and their BSD notice come from Chromium/Open Screen; the Go runtime's BSD notice accompanies the binary. Discovery uses pinned MIT-licensed bonjour-service. Its process receives a restricted environment, fixed protocol/port, bounded messages and no operator token or unrelated account secrets.

The media endpoint on 47835 exposes only random role-scoped video URLs to the chosen receiver IPs, with media-only CORS. It does not expose the library/control APIs. Video delivery is HTTP on the private LAN; phone control remains separate HTTPS. Disconnect revokes media access promptly. Independent encoder/network and receiver-RPC monitors prevent a slow receiver from delaying renderer failure detection. Go helpers close when parent input/heartbeat stops. Stopping asks only the sender's owned receiver sessions to end.

## Proven checks

| Check | Actual result/scope |
| --- | --- |
| Source | 275 Node unit/integration tests passed; lint, typecheck and production build passed; npm audit reported zero known package advisories |
| Native authentication | Go synthetic-PKI positive/negative verification, nonce/TLS binding, expired/audio-only/revoked rejection, framed-message/URL bounds, plus a real TLS fake-receiver handshake proving untrusted manufacturers receive no application command; passed on Windows runners as well |
| Browser service | Full service save/history/failed-save/concurrent-edit/export/restore/live/offline rehearsal passed without cloud credentials |
| Native picker | Chrome and WebKit at desktop light/dark, tablet and phone widths; incomplete/duplicate assignments refused; no Chrome handoff invoked; mocked native bridge, not physical TVs |
| Windows x64 extracted ZIP | Four real saved-service/native-output/relaunch scenarios, nine verified HTTPS/controller/revocation scenarios and nine native video/recovery scenarios passed |
| Windows ARM64 extracted ZIP | Same four service, nine HTTPS and nine native-video scenarios passed on the native ARM64 runner |
| Real native video | Bundled sandboxed renderer/WebCodecs encoder produced actual H.264/fMP4 HLS; independent FFmpeg decoding verified separate lyric/chord background colors and visible text. FFmpeg is a developer test tool and is not bundled in Lucent |
| Recovery | Shared blank/show, one receiver disconnect/reconnect without losing the others, frozen renderer while a receiver RPC is stalled, network-loss stop/restart, explicit disconnect, partial-start identity refusal rollback and one/two-output layouts passed |
| Cancellation | A slow pending reconnect cannot recreate a receiver after the setup is stopped; regression test also works before any production build files exist |

**Receiver control channels in the packaged video rehearsal are simulated.** These tests prove the actual Windows app, rendering/encoding/media code and software recovery, not a physical factory-signed Chromecast's playback. The packaged native helper is built from the tested Go channel source and its hash is bound to the release verification report. There was no Cast receiver reachable from this Mac for a physical test. Do not convert a receiver API's PLAYING status into proof of the current cue on a real TV.

The first Windows run found a Windows reserved `AUX` filename in the verification path; video folders and decoder sample names now avoid reserved names. Clean-runner tests also exposed a test's dependency on an existing build folder; its isolated root is now self-contained. Failed builds were not published. The previous preview.3 downloads remain intact.

## Download and operate

Download Windows-x64.zip for Intel/AMD PCs or Windows-ARM64.zip for Snapdragon/ARM PCs. Extract everything and run `Lucent Worship Local.exe`. The unsigned beta can show OS security prompts; do not disable security protections.

Choose the layout, then **Connect devices → Choose your Chromecast displays → Find displays**. Select each TV and **Connect displays**. Open the service presenter, **Go Live**, then **Show**. The ZIP includes `START-HERE.html` and the original song/chords, exact public-domain WEB Scripture, countdown and moving-background demo service. Personal saved services are not included; export those with media from their original host.

For phone control, follow the host-specific HTTPS trust and pairing steps. Existing preview.3 Windows services/settings/phone trust stay in the same app profile; do not delete the profile to update.

## Limits before church production

Rehearse the actual Chromecast models, receiver permission prompts, CORS/media fetches, venue Wi-Fi/firewall, physical phone trust, receiver reconnect, host/TV restart and cue latency. Cast video is buffered; identical TV timing or instantaneous blackout is not guaranteed. Google hosts the default media receiver and it may need internet to launch/refresh; local preparation remains offline, but offline Chromecast startup is not certified. Old/expired receiver certificates or unsupported media runtimes fail explicitly. No native Cast proof is claimed for every device/OS revision; only the listed Windows CPU/runner paths were packaged here. The Mac helper/encoder checkpoint used a disposable test app, not a new downloadable Mac installer.

Keep the established presentation system available during the beta. No app/data migration to the live backend, main merge, OS trust-store change or security bypass was performed.

See `evidence/native-cast-published-2026-12-06.json` and the attached `verification-Windows-*.json` files for exact downloaded hashes and runner evidence. Public ZIPs, source/build logs, local native-video evidence and picker screenshots are retained in the checkout under `release/` and `evidence/`. Verification-only local commits do not change the tagged source.
