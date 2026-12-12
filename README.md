# Lucent Worship

**Prepare your service. See what’s live. Keep everything local.**

Lucent is a free, open-source worship presentation app for songs with chords, Scripture, countdowns and complete services. Build a running order, add your own pictures or videos, and present offline without a cloud account.

- Two matching lyric displays, plus an optional separate chord display.
- Live output previews, a scrollable slide list and shared Next, Previous and Blank controls.
- Saved services with their slides and media, ready to reopen or transfer.
- Phone and tablet control over your local Wi-Fi.
- Exact offline Bible lookup, free hymn lyrics/chords, moving backgrounds and optional local AI assistance.

## Download Lucent

**[Get the preview downloads →](https://github.com/michaelshep52/LucentWorship/releases)**

No building or coding required. Choose your computer below; each link downloads the packaged app:

| Your device | Download |
| --- | --- |
| Mac with an M-series chip | [**macOS-Apple-Silicon.dmg**](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.1/Lucent-0.1.0-preview.1-macOS-Apple-Silicon.dmg) |
| Mac with an Intel processor | [**macOS-Intel.dmg**](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.1/Lucent-0.1.0-preview.1-macOS-Intel.dmg) |
| Most Windows PCs with Intel/AMD processors | [**Windows-x64.zip**](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.1/Lucent-0.1.0-preview.1-Windows-x64.zip) |
| Windows PC with an ARM/Snapdragon processor | [**Windows-ARM64.zip**](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.1/Lucent-0.1.0-preview.1-Windows-ARM64.zip) |
| Linux computer | [**Linux-x64.tar.gz**](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.1/Lucent-0.1.0-preview.1-Linux-x64.tar.gz) or [**Linux-ARM64.tar.gz**](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.1/Lucent-0.1.0-preview.1-Linux-ARM64.tar.gz), matching its processor |
| Local server with Docker | [**Docker.zip**](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.1/Lucent-0.1.0-preview.1-Docker.zip); requires a Docker-compatible runtime |
| iPhone, iPad, Android or Chromebook | Open the host’s link in your browser; no separate installer |

Names include the Lucent version. **Source code** ZIP/tar files are for developers, not the app download. On a Mac, check **About This Mac** for its chip. On Windows, check **Settings → System → About → System type**.

Desktop requirements: macOS 13+, 64-bit Windows 10+, or a current supported Linux distribution with Electron’s desktop libraries. This does not cover every historical OS or device. Desktop apps are unsigned and may show security warnings. This is a **preview for rehearsal**, with physical display/casting checks still needed. [Installation, compatibility and troubleshooting](docs/DOWNLOADS.md).

**Windows church beta · preview.4:** [Windows x64](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.4/Lucent-0.1.0-preview.4-Windows-x64.zip) · [Windows ARM64](https://github.com/michaelshep52/LucentWorship/releases/download/v0.1.0-preview.4/Lucent-0.1.0-preview.4-Windows-ARM64.zip) · [quick setup](docs/CHURCH-BETA.md). Includes a demo service and secure phone setup. **Windows preview.4 includes an in-app Chromecast picker: lyrics on 1 + 2 and chords on 3, without Chrome. Physical receiver compatibility and cue timing still require a venue rehearsal; Google’s receiver may need internet to launch.** This separate rehearsal beta does not replace the other platform downloads above. The native macOS AirPlay preview remains unpublished; see [its limits and phone trust setup](docs/SECURE-PHONE-AND-AIRPLAY.md).

## Start your first service

1. **Install/open:** Mac—open the DMG and drag Lucent to Applications. Windows—extract the whole ZIP and open **Lucent Worship Local.exe**. Linux—extract the archive and run **Lucent Worship Local** from its folder.
2. **Choose your displays:** select one display, two matching lyric displays, or three including chords. This is remembered until you change Display settings.
3. **Prepare content:** use Songs, Scriptures or Animations to create/save content. **Build with AI** is visible in each library and editor, including Services. Songs have paired lyrics and chord slides. Add a background, moving effect or your own media.
4. **Save a service:** choose **Services → New service → Add content**, arrange the running order and save.
5. **Present:** choose **Open presenter**, open your output windows in Connections, then **Go Live** and show your first slide. Preview stays private; the shared controls keep the outputs together.

**Have music in Google Docs or Slides?** In this development branch, **Songs → Import** accepts Word (`.docx`) chord charts and PowerPoint (`.pptx`) lyric decks downloaded from Google. Preview them, then attach both to one editable, offline song. For many files, use **Import several files → Select all → Import selected** to save editable drafts. Automatic checks and optional local AI flag issues for later review; exact duplicates are skipped. [Import steps and limits](docs/IMPORT-GOOGLE.md). This feature is not in the published preview downloads yet.

Already imported? Open **⋯** for **Repair with local AI**, **Bulk background** and library checks. Safe repairs keep original backups and Undo; selecting the original exports can recover supported backgrounds. Songs open by clicking their cards, and search covers the whole library. Backups, restore and update settings are together under **Library tools**.

For a phone/iPad, enable phone access in **Connections**, open the displayed link on the same Wi-Fi and enter the pairing code. Keep the host awake and running; no internet is needed. For network screens, choose **Connect network displays** and enter the read-only code in each receiver’s browser. This works without extra host video outputs when each screen has a compatible receiver. **[Connect monitors, TVs and phones →](DISPLAY-SETUP.md)**

Use **Export service with media** or **Back up library with media** to include your uploaded files. Keep a backup before a service. AI drafts always need review; the bundled model is currently included only in the Apple Silicon Mac download. The rest of the local workflow works without AI.

## Updates

Desktop Lucent checks GitHub for newer downloads when online. Choose **Download update**, **Keep current version**, or **Not now**. You can turn checks off under **Library tools → Updates**. Nothing installs automatically or interrupts a live service; back up, quit the old app and install the new download when ready. Phones use the version running on their host.

## More information

[Download help](docs/DOWNLOADS.md) · [Display setup](DISPLAY-SETUP.md) · [Security and network safety](SECURITY.md) · [Developer/build notes](docs/TECHNICAL-NOTES.md) · [Verification evidence](RELEASE-VERIFICATION-2026-12-02.md) · [MIT license](LICENSE)

Contributions and reproducible bug reports are welcome. Dependencies and bundled content retain their own licenses; see [third-party notices](THIRD-PARTY-NOTICES.md).
