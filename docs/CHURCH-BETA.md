# Lucent church beta · Windows + Chromecast

This is a **rehearsal beta**, not a production casting release. The Windows app works locally without cloud credentials. **Chromecast currently needs Google Chrome on the Windows host. Native receiver selection inside Lucent is not implemented for Chromecast.** Three simultaneous Cast sessions have not been verified. Keep your existing church presentation system available while testing.

## Download and open

Use **Windows-x64.zip** for most Intel/AMD PCs, or **Windows-ARM64.zip** for a Snapdragon/ARM PC (Settings → System → About → System type). Windows 11 is recommended; 64-bit Windows 10 is the runtime minimum, not a promise that every older configuration is tested. No Node.js or developer tools are needed.

Extract **all** files to a folder you can keep, then open **Lucent Worship Local.exe**. The beta is unsigned: confirm the GitHub release and checksum before deciding whether to allow an OS security prompt. Do not disable Windows security or the firewall. Keep the whole folder together. Updating the app does not require deleting its data under `%APPDATA%\Lucent Worship Local`; back up before an update.

## Run the included demo

1. Choose **one display** first. You can change to two or three in Display settings later.
2. Choose **Import complete ZIP** and select the included **Church-Beta-Demo.lucent.zip**. Choose **Import service as new copy**, then open **Church Beta Demo — Song, Scripture & Countdown (imported)** in Services. Import does not silently overwrite an existing service; review any conflict or keep a copy.
3. The demo has a 60-second countdown, an original two-slide song with chord slides, and John 3:16–18 from the bundled public-domain World English Bible. All use built-in moving backgrounds, with no media download or AI needed.
4. Choose **Open presenter → Connections → Chromecast and connected displays**. Choose **Open display 1 in Chrome**. Install current Google Chrome first if it is missing.
5. In that **output tab**, open Chrome’s menu → **Cast, save and share → Cast…**, choose **Sources → Cast tab**, and select the church TV. Chrome’s menu wording can vary. Cast the output tab, **not** the operator screen. Lucent opens the local read-only output for you; no link typing or trusting the phone certificate on Windows is needed for this output.
6. Keep Chrome/output tabs open. Back in Lucent, choose **Go Live**, then **Show**. Test Next, Previous, Blank and Show. Confirm the TV actually changes; a browser connection alone is not proof of TV playback. If the picture stalls when switching windows, stop and use the wired fallback rather than relying on it live.

For two matching TVs, choose **two matching displays** and try **Open display 2 in Chrome**, selecting the second receiver in that tab’s Cast menu. For a separate chord TV, select **three displays**, then use **Open display 3 in Chrome** and choose the third receiver. The first two outputs contain lyrics; the third contains lyrics + chords. If starting another cast replaces the first, **simultaneous casting is not working on that setup**: use a single-display beta, a separate sender/receiver computer or wired outputs instead. No workaround is claimed to guarantee three Chromecasts from one Windows PC.

Computer and Chromecasts must be on the same reachable network. Guest/client isolation, church network policies or Windows local-network/firewall restrictions can prevent discovery. Ask the church’s network owner rather than opening ports to the internet. Keep the host awake and plugged in. Local preparation and editing need no internet; Chromecast setup, discovery and receiver behavior must be rehearsed separately, including internet loss. This beta does not prove Chromecast works without internet.

[Google’s official Chrome casting instructions](https://support.google.com/chromecast/answer/3228332?co=GENIE.Platform%3DDesktop&hl=en).

## Control from your phone

Open **Connect devices → Use this computer as the local hub**. On your own trusted venue network, allow Lucent local-network access if Windows prompts. Under **First time on this phone? Set up trust**, follow the iPhone/iPad or Android steps and compare the displayed certificate fingerprint with this computer. Then scan the secure QR and pair using **Pair another device**. A new Windows host has its own certificate and pairing; the Mac’s pairing does not transfer. Do not bypass certificate warnings. Full steps: [secure phone setup](https://github.com/michaelshep52/LucentWorship/blob/codex/church-beta-20261205/docs/SECURE-PHONE-AND-AIRPLAY.md).

The Windows package has no bundled AI model. Direct song, Scripture, service, background and countdown builders work without it and are the path for this beta. To bring your own saved service from the Mac, use **Export service + media**, copy that ZIP and import it on Windows. The included demo does not contain your personal saved services.

## Before using it during a service

Run the demo, blank every screen, disconnect/reconnect one receiver, close/reopen Lucent and check the saved service, and try the phone. Keep a complete service backup. Note the app version, Windows version, receiver names/models and what failed. With wireless video, do not assume instantaneous blackout or identical timing across TVs. If any screen fails these checks, keep this as a beta rehearsal and use the established presentation system.
