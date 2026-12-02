# Local hub, device sync and three displays

Lucent has a credential-free local operator at `/local-library`. Songs, presentation editing, saved setlists and the separate audience window work locally. A paired local hub adds saved-document sync and linked lyric and chord display feeds. Internet and Supabase are unnecessary for these paths. The existing cloud routes and live backend are unchanged.

## Your three-screen arrangement

Displays 1 and 2 use the **Main display link** for lyrics. Display 3 uses the **Display 3 lyrics + chords link** and automatically follows the same song/slide using its saved chord text. If no chords are saved it shows lyrics, with that fallback stated in the operator preview. One Previous / Next / Blank / Show transport and Send action control all displays together. Private previews, notes and upcoming cues stay off all outputs. The optional musician link shows the same lyrics-with-chords version.

Prepare multiple songs and slide decks in a saved **Setlist**, then go live once for the complete service. While live, **Add saved song or slide deck → Add to live service** appends more saved content without interrupting the current cue. Use **Save live service as setlist** in the live queue to keep the whole combined order and reopen it later. Choose **Appearance → Dark / Light** for the operator background; audience slide colors remain as saved.

One computer can open all three display windows. Its OS must expose the necessary external displays. If the two main displays receive a duplicated main output, they can share that signal; the third needs a distinct output. These physical connections, adapters and display painting have not been tested here. A splitter duplicates a signal; it does not create the independent third feed.

Phones and tablets can prepare/edit/control through the hub's browser address. They are not a replacement for a host capable of driving three wired displays. In particular, Apple's [iPhone external-display instructions](https://support.apple.com/en-gb/105099) describe mirroring. If someone brings only an iPhone/iPad, a separate running hub/display host or browser receivers are still required. No physical iPhone/iPad or display browser was tested. Browser windows at phone size are a layout/control test only.

## Start on a Mac

1. Open `release/Lucent Worship Local-darwin-arm64/Lucent Worship Local.app` (or extract the sibling ZIP). This is an unsigned Apple Silicon preview, not a notarized installer.
2. In **Device sync and display setup**, choose **Use this Mac as the local network hub**. It pairs the Mac automatically. Enabling is explicit each time the app starts.
3. Read the complete **Phone / iPad address** shown after enabling. If several adapters are listed, choose the Wi-Fi/local-network address rather than a VPN/VM address. The Mac editor remains on `http://127.0.0.1:47831/local-library`. The network hub listens on port **47832**. Copy the reachable network address shown in **display address**, and append `/local-library` for another controller. The network path was tested through the Wi-Fi IP from an independent Linux guest. A physical phone/iPad remains a separate check. Keep both devices on the same Wi-Fi; guest networks can isolate them.
4. Choose **Pair another device**. Open the network address on the phone/tablet/other computer and enter the one-time code within 10 minutes. Saved documents sync; unsaved drafts stay on the originating device.
5. Native display windows automatically use the paired local connection even while the shared links use Wi-Fi. Set **display address** to the address the displays/display computer can reach. Choose **Create display links**, then open display 1, display 2 and display 3. Native display windows have separate storage and restricted read-only controls. Choose an actually connected display and **Place display 1/2/3 fullscreen** when those displays are attached. Physical fullscreen placement across three displays is unverified.
6. Save the presentation/setlist, choose **Go live with setlist** (or presentation), then **Go Live**. All displays start black. Cue buttons and shortcuts stay locked until the hub is ready. Use the shared **Show slide**, or select a thumbnail and **Send to displays**. Lyrics and chords follow automatically. Shared Next / Previous / Blank controls stay beside both program monitors.

Closing the Mac editor keeps the enabled hub and display windows running; reopen the editor from the Dock. **Quit** stops the hub. Following quit/relaunch, enable the network listener again and explicitly restart the broadcast. Existing pairings and saved documents persist.

## Start with Docker on a host computer

Requires Docker with Linux containers and current Docker Compose supporting `!override`. The two Compose files have been validated together. From this checkout:

```sh
docker compose -f compose.yaml -f compose.lan.yaml up --build -d
docker compose exec lucent node server/setup-code.cjs
```

Open `http://HOST-COMPUTER-ADDRESS:8080/local-library` on each controller. Use the printed initial code once to pair the first controller; then use **Pair another device** for subsequent controllers. The initial file is deleted after successful pairing. Do not copy pairing codes or display links into public logs. On a phone/tablet using plain LAN HTTP, browser offline installation is unavailable, but local editing, pairing and display control work while the hub is reachable. HTTPS/localhost is needed to prepare a launch that survives the hub stopping. The LAN configuration exposes port 8080 on all host interfaces, so use it on a trusted private network. It is plain HTTP; use a properly configured HTTPS reverse proxy on untrusted networks. No public-network deployment or TLS setup is included.

For this computer alone, `docker compose up --build -d` binds localhost instead. Open `http://localhost:8080/local-library`. Keep the hostname and port stable: browser libraries and pairing belong to an origin/profile. Browsers pair at the hub origin; the Mac app can also pair directly to a different hub address through its restricted native transport.

The named `lucent-data` volume contains the durable SQLite hub library and hashed pairing credentials. Container restart preserves it; live output is deliberately not restored. Keep this volume. Do not use `down -v` to stop a service whose data you need. `docker compose stop` stops without removing it. A paired controller's **Download document backup** exports document content; it does not back up device authorizations. To preserve the complete hub, stop it before copying the entire `/data` volume, including SQLite sidecars. Protect that backup as private configuration.

Offline-build transfer, after copying the appropriate archive from `release/`:

```sh
docker load -i lucent-worship-linux-amd64.tar
# Apple Silicon/other ARM64 Linux hosts: use lucent-worship-linux-arm64.tar
# Match the image tag to the loaded archive (linux-amd64 or linux-arm64).
docker run -d --name lucent --restart unless-stopped --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges:true -p 8080:8080 -e LUCENT_ALLOWED_HOSTS='*' -v lucent-data:/data lucent-worship:linux-amd64
docker exec lucent node server/setup-code.cjs
```

Docker runs on a host/VM, not on an iPhone or iPad. Windows/macOS Docker Desktop installation and permissions still need checking on the actual host. Linux ARM64 and AMD64 images were separately rehearsed; AMD64 was emulated on ARM64, not tested on physical Intel/AMD hardware. No Windows installer has been built.

## Sync and recovery

Only successfully saved records sync, including archived state and saved setlist snapshots. New source edits do not silently alter prepared snapshots. When two devices edit the same record, automatic sync stops for that record and shows **Keep both copies** or **Use hub copy**. Keep both preserves the local saved version under a new identity before applying the hub version, in one transaction. Existing unsaved drafts remain visible; a stale save is refused and can be saved as a new copy. Neither sync nor restore silently overwrites a competing version.

When the hub/network is unavailable, saved local records remain editable; sync retries after reconnection. Sync status describes checked saved records, never unsaved drafts. Hub limits: 10,000 records and 2 MiB per document; an excessive upload fails clearly and retains the local record. Multipart document backup files stay at or below 16 MiB; select all parts to restore into an empty destination.

Use **Revoke all display links** to invalidate screen credentials, then create/open fresh links. The main and separate links cannot edit the library or control a broadcast. They cannot read another feed, even if their request asks for it. Viewer counts are recent acknowledgments, not proof that a physical screen painted the slide.

Only one operator owns a current display broadcast. A competing operator must explicitly take over. Controller heartbeats expire after four seconds; a screen loses its visible frame within two seconds of missing screen responses. Screens also clear on hidden/resume transitions and reject delayed/older updates. Recovery starts black and requires explicit broadcast/show controls. If a phone's OS suspends the controller, outputs expire to black; keep the active controller awake during service.

For a wholly disconnected service, prepare the browser's offline launch at localhost or HTTPS, then test refreshing with its server stopped. Network displays require a reachable running local hub; they cannot receive new cues after that hub stops. The original same-computer audience window continues to work from prepared local files without the hub. The desktop app includes its files and needs no browser-cache preparation to launch.

## Verification and limits

Start with `LAN-VERIFICATION-2026-11-29.md` for the latest LAN fix, WebKit results and clean lint; see `MULTI-display-VERIFICATION-2026-11-29.md` for earlier evidence and `evidence/hub-*-results.json`. This is a tested local preview, not a release-ready claim. Physical displays/displays, OS reboot, physical mobile Safari, Windows desktop packaging, signed/notarized installation, and a second physical computer over Wi-Fi remain unverified. Keep cloud sync credentials out of the local service path; no legacy setup SQL is required or applied.

If Chrome on the Mac cannot open the Wi-Fi address while a remote device can, check System Settings → Privacy & Security → Local Network for the intended Chrome app. Incoming hub access and an outgoing browser connection have different permission requirements. Do not disable the firewall or privacy controls to work around an unidentified entry.

## Operator console

See [Linked displays verification](LINKED-DISPLAYS-VERIFICATION-2026-11-29.md) for the current routing and queue behavior. The live page has a scrollable slide rail, both program monitors, private lyric/chord previews and one shared transport. Another paired device can monitor without taking control. Use local audience mode for direct same-computer rehearsal when the hub is unavailable.

Current save and appearance verification: [Saved services and appearance](SAVED-SERVICES-APPEARANCE-2026-11-29.md).
