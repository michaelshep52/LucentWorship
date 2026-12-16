# Lucent Worship

**Prepare your service. See what’s live. Keep everything local.**

Lucent is a free, MIT-licensed worship presentation app for songs with chords, Scripture, countdowns and complete services. Add your own pictures or videos, build a running order and present offline without a cloud account.

- One lyric display, two matching displays, or two lyrics displays plus a separate chord display.
- Live previews, a scrollable slide list and shared Next, Previous and Blank controls.
- Saved services with their slides and media, ready to reopen or transfer.
- Phone and tablet control over your local network.
- Offline Bible lookup, moving backgrounds and optional local AI assistance.

## Download and open

**[Open GitHub Releases →](https://github.com/michaelshep52/LucentWorship/releases)** and expand **Assets**. Choose the app for your computer; the **Source code** archives are for developers.

Read the release notes for the version you download.

| Your computer | Choose the file ending |
| --- | --- |
| Mac with an M-series chip | **macOS-Apple-Silicon.dmg** |
| Intel Mac | **macOS-Intel.dmg** |
| Most Intel/AMD Windows PCs | **Windows-x64.zip** |
| ARM/Snapdragon Windows PC | **Windows-ARM64.zip** |
| Linux desktop | **Linux-x64.tar.gz** or **Linux-ARM64.tar.gz**, matching its processor |
| Docker host | **Docker.zip**; requires a Docker-compatible runtime |
| iPhone, iPad, Android or Chromebook | Use your running host’s browser link; no separate installer |

Mac: drag Lucent from the DMG to Applications. Windows/Linux: extract the whole archive and open **Lucent Worship Local** inside it. Keep its accompanying files. The apps are not code-signed, so your operating system may show a security notice the first time. [Supported OS versions and installation help](docs/DOWNLOADS.md).

## Prepare and present

1. **Choose your displays.** Lucent remembers the layout until you change it in Displays.
2. **Add content.** Use Songs, Scriptures or Animations. Each has a **Build with AI** option when a local assistant is available. Add a stock moving background or your own picture/video.
3. **Save a service.** Choose **Services → New service → Add content**, arrange the running order and save.
4. **Connect outputs.** Open Connections in the presenter. On a Mac, choose AirPlay receivers (Apple TV and AirPlay-capable smart TVs such as Roku TV) inside the app. Assign supported Chromecast receivers inside the Mac/Windows app, open the display link in any TV or device with a web browser, or place output windows on HDMI-connected monitors. [Display and phone setup](DISPLAY-SETUP.md).
5. **Go Live and show a cue.** Your preview stays private; the shared controls advance or blank the outputs together.

For a phone/tablet, enable phone access, follow the secure connection setup once, then open the host’s address and pair on the same trusted network. Keep the host awake. Wireless compatibility and timing depend on the receivers; rehearse on the actual screens before a service.

## Bring your existing library

**Songs → Import** accepts Word (`.docx`) chord charts and PowerPoint (`.pptx`) lyric decks exported from Google. Use **Import several files → Select all → Import selected** for a large collection. Matching charts/decks can share one editable song; duplicates are skipped and issues are flagged for later review. [Import steps and limits](docs/IMPORT-GOOGLE.md).

Use **Export service with media** or **Back up library with media** to include your uploaded backgrounds. Document-only backups omit media. The bundled AI model is currently included only in the Apple Silicon Mac package; preparing and presenting work without it.

## Optional updates

Open **Library tools → Updates**. New Mac/Windows builds offer **Download update → Install and restart** after verification, with a recovery backup and the saved library kept in place. You can keep your current version or disable checks. Linux and older builds use a manual download. [Update and recovery details](docs/AUTOMATIC-UPDATES.md).

[Security](SECURITY.md) · [Build notes](docs/TECHNICAL-NOTES.md) · [MIT license](LICENSE) · [Third-party notices](THIRD-PARTY-NOTICES.md)
