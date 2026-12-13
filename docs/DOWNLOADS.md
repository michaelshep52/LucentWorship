# Download and start Lucent

**Windows church rehearsal:** use the newer [preview.4 Windows beta](https://github.com/michaelshep52/LucentWorship/releases/tag/v0.1.0-preview.4) and its [short setup guide](CHURCH-BETA.md). It includes secure phone setup and a demo service. Preview.4 includes the native Chromecast picker, with lyrics on 1 + 2 and chords on 3. Real receiver compatibility, buffered timing and phone-in-hand use still need venue verification. The platform table below is the older preview.1 release.

Get the packaged app from [GitHub Releases](https://github.com/michaelshep52/LucentWorship/releases). Expand **Assets**. Do not choose GitHub’s automatically generated **Source code** archives unless you want to build it yourself.

## Choose your download

| Computer | File ending | Minimum/notes |
| --- | --- | --- |
| Apple Silicon Mac: M1, M2, M3 or later M-series | [macOS-Apple-Silicon.dmg](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.1/Lucent-0.1.0-preview.1-macOS-Apple-Silicon.dmg) | macOS 13+; includes the offline AI model |
| Intel Mac | [macOS-Intel.dmg](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.1/Lucent-0.1.0-preview.1-macOS-Intel.dmg) | macOS 13+; local service workflow, no bundled AI model |
| Intel/AMD Windows PC | [Windows-x64.zip](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.1/Lucent-0.1.0-preview.1-Windows-x64.zip) | 64-bit Windows 10+; Windows 11 recommended |
| ARM/Snapdragon Windows PC | [Windows-ARM64.zip](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.1/Lucent-0.1.0-preview.1-Windows-ARM64.zip) | 64-bit Windows on ARM; Windows 11 recommended |
| Intel/AMD Linux PC | [Linux-x64.tar.gz](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.1/Lucent-0.1.0-preview.1-Linux-x64.tar.gz) | Supported 64-bit desktop distribution with Electron runtime libraries |
| ARM64 Linux computer | [Linux-ARM64.tar.gz](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.1/Lucent-0.1.0-preview.1-Linux-ARM64.tar.gz) | Supported 64-bit ARM Linux desktop; not 32-bit ARM |
| Docker host | [Docker.zip](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.1/Lucent-0.1.0-preview.1-Docker.zip) | Docker-compatible local runtime and Compose 2.24.4+; includes both CPU image families |
| iPhone, iPad, Android, Chromebook | Browser connection | Recent browser, local network access and a running computer/Docker host |

On Mac, **Apple menu → About This Mac** shows Chip or Processor. On Windows, **Settings → System → About → System type** identifies x64 or ARM64. Choose the native processor version.

These OS minimums follow the [bundled Electron runtime’s platform support](https://github.com/electron/electron/blob/v45.7.0/README.md#platform-support); they are not proof of testing every OS revision. Windows 7/8, macOS 12 and earlier, 32-bit PCs, 32-bit Raspberry Pi OS and native iOS/Android installation are not supported by these desktop packages. Use a supported browser as a controller where possible. Do not downgrade to an insecure runtime just to support an old OS.

## Open the app

**Mac:** Open the DMG and drag Lucent to Applications. Eject the image, then open the installed app. The app is unsigned/not notarized because this project has no Apple signing membership. macOS may block it; use the operating system’s per-app **Privacy & Security → Open Anyway** option only after checking the download’s origin. Do not disable Gatekeeper globally. Keep an existing library backup before replacing the app.

**Windows:** Extract **all** files from the ZIP into a folder you can keep. Open **Lucent Worship Local.exe** inside it; keep its accompanying files. It is an unsigned portable app, so Windows may show a reputation/security notice. Verify the GitHub source before deciding whether to allow it. No Node.js installation is required.

**Linux:** Extract the archive, keep the entire folder and run **Lucent Worship Local**. It needs a graphical desktop and the system libraries required by Electron, including GTK, NSS, GBM and ALSA. On Ubuntu 24.04 the dependency packages include `libgtk-3-0 libnss3 libgbm1 libasound2t64`. Keep Chromium’s sandbox enabled; if distribution restrictions prevent launch, use the Docker/browser path instead of disabling system protections. Tarballs are not AppImages or distro-native installers.

**Docker:** Extract Docker.zip. Start your local Docker-compatible runtime. Open **Start-Lucent.command** on Mac, run `sh Start-Lucent.command` on Linux, or open **Start-Lucent.cmd** on Windows. The launcher loads the included image, starts the hub, shows the setup code and opens the app. Use the Stop launcher to stop without removing saved data. Never remove the data volume without a backup. This is a separate host path, not a native phone app or a display-window launcher.

**Phone/tablet/Chromebook:** Start Lucent on a supported host, enable phone access in Connections, then open the exact LAN link shown on the host and pair. Use the host’s network address, not localhost. The devices must be on the same trusted network; guest-network isolation, firewalls or local-network permissions can block connection. Keep the host awake. A LAN phone/browser session needs that host even if the internet is disconnected.

## First run and displays

Choose two or three displays, create content, save a service and open its presenter. Audience outputs start black until you explicitly go live and show a cue. [Complete display and phone instructions](https://github.com/michaelshep52/LucentWorship/blob/main/DISPLAY-SETUP.md).

The computer needs supported independent video outputs for different content. A splitter can mirror one audience feed to two TVs, while a separate output carries chords. Casting depends on the receiver and operating system; it is not universal. A phone alone driving three independent screens has not been verified.

## Offline use, backups and AI

The desktop app includes its launch files, Bible and free hymn catalog. No cloud credentials are required. Add your content on the host before the service. Uploaded videos/pictures are copied locally; use **Export service with media** or **Back up library with media** to transfer them. Document-only backups omit uploaded media. Complete service/library packages are limited to 256 MiB; individual media files to 100 MiB. An oversized export fails clearly: reduce/compress media or export smaller services before moving machines.

Standalone browser use requires **Prepare offline launch** on localhost/HTTPS and a successful readiness check. Browser eviction can remove caches/data; repair missing files before relying on it. A plain HTTP LAN phone is a client of the running hub, not an independently installed offline app.

Only the Apple Silicon Mac package includes the tested local model. Songs, exact Scripture lookup, editing, countdowns, backgrounds and presentation work without inference on the other packages. A paired phone uses its host’s available assistant. Smaller-memory machines can skip AI and use the direct builders. AI can misinterpret a request: review content and song matches before saving, and rehearse before showing it live.

## Preview verification and remaining checks

Release automation is designed to publish only after source tests, production build, an offline browser service rehearsal, and packaged-service save/restore/live-output/relaunch rehearsals on each listed desktop CPU/OS runner pass. Docker health/launch is tested separately on AMD64 and ARM64 (ARM64 under emulation). Download the `verification-*.json` assets for the exact runner results and source commit. CI uses a virtual display; its Linux test disables the sandbox only inside that disposable CI test, not in the distributed app.

The Apple Silicon local model also has prior actual-model rehearsals. Current cross-platform package checks do not test inference on platforms without a model. Physical TVs/projectors, multiple adapters, real casting, physical phone Wi-Fi, device restart and every older supported OS version still need tests. Docker start/stop launchers also need manual Windows testing. Rehearse on the actual setup before a live service.

`SHA256SUMS.txt` contains checksums for the app archives. Compare with `shasum -a 256 FILE` on Mac, `sha256sum FILE` on Linux, or `Get-FileHash FILE -Algorithm SHA256` in Windows PowerShell. Checksums detect incomplete/corrupt downloads; they do not substitute for OS code signing. Desktop update notifications check GitHub when online and offer the correct OS/processor download. Choose Download update, Keep current version or Not now; disable online checks in Updates if preferred. Checks fail quietly offline and are blocked during live presentation. In this development branch, verified Mac/Windows archives support **Download update → Install and restart**. Lucent makes a cold recovery copy, keeps the saved library in place and checks startup; each supported platform must pass its native upgrade rehearsal before publication. Linux, older builds and releases without a verified archive use a manual download. [Update and recovery details](AUTOMATIC-UPDATES.md). Docker users download the new bundle and retain their existing data volume. Phone/tablet clients use their host’s version; refresh after the host is upgraded.
