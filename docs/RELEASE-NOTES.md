**Lucent 1.1** — local service preparation and live presentation without cloud credentials.

**New in 1.1:**

- **One-click updates.** When an update is available, the button at the top of Lucent shows it. Choose **Update now** and Lucent downloads and checks the update, backs up your library, installs it and reopens by itself, with progress shown on the button. Nothing installs until you click, and updating waits while you are presenting or have unsaved edits. Mac and Windows; Linux still updates manually.
- **Find songs by their words.** Song and library searches now match lyrics and slide text as well as titles, with the best title matches first.
- **Add Bible verses in one step.** In a service's Add content box, type a reference such as John 3:16 and choose it to add the verses. Find Scripture also searches by words, for example “love is patient”, then shows the verse with an option for the whole chapter.
- **More song formats.** Song import also reads CCLI SongSelect (.usr), OpenLyrics files from OpenLP and others (.xml), OpenSong, ProPresenter 6 (.pro6) and the slide text of ProPresenter 7 (.pro), alone or inside ZIPs. ProPresenter 7 slide groups are not carried over, so each slide comes in as a verse to rename.
- **Chromecast on Windows.** Lucent now sends each TV its video from the computer's Wi-Fi or Ethernet address, not from a Windows Hyper-V, VMware or VPN adapter the TVs cannot reach. The TV list shows each TV's network address, so two TVs with the same name can be told apart. **Copy Cast report** copies a short summary of what Lucent found, which you can send for help. Not yet tested on the church's Windows PC and TVs.

Verified with automated tests, browser checks and a packaged Mac build. An installed copy updating itself through the new button was not observed end to end; that path reuses the update steps verified in earlier releases.

**New in 1.0.1:** Songs → Import several songs now accepts the ZIP files Google Drive and Google Takeout produce, reading each Word, PowerPoint and text export straight from the ZIP. A new **Songs only** option leaves out anything named with a date, so service decks are not added to Services. A chord document and a lyric deck with the same name are saved as one song; when the chord document’s first line differs from its file name the pair is now found by file name. Files without a unique partner are saved separately and marked for review. Verified by automated tests and an in-memory rehearsal on one real export; the import screen itself was not exercised by hand.

**New in 1.0:** AirPlay cue changes now reach the TVs sooner: measured against a seconds counter, an Apple TV ran about one second behind the operator and a Roku TV about three, down from five to six on both (receivers hold back about three seconds of a live stream, so Lucent now lists the next three seconds of video before it exists and answers each request as soon as that video is written; AirPlay video is still buffered, so it is not instant); each AirPlay display now has a − / + timing control that holds a faster TV back in 0.1-second steps, live and without re-buffering, so different receivers can be lined up on a countdown (an Apple TV and a Roku TV were lined up this way; the setting is remembered on the Mac and may need a touch-up after reconnecting); the Mac AirPlay receiver picker now always opens on top of Lucent instead of behind it; a TV that needs longer to start is shown as connecting rather than stalled; a video-stream write problem is retried and, if it persists, names its cause (for example a full disk); and the AirPlay panel includes connection evidence for troubleshooting. Two AirPlay-capable Roku TVs were driven together from one Mac with both counted as connected.

**Choose your computer in Assets below:**

- **macOS-Apple-Silicon.dmg** — M-series Macs, macOS 13+. Includes the offline AI model.
- **macOS-Intel.dmg** — Intel Macs, macOS 13+.
- **Windows-x64.zip** — most Intel/AMD Windows PCs, 64-bit Windows 10+.
- **Windows-ARM64.zip** — ARM/Snapdragon Windows PCs.
- **Linux-x64.tar.gz / Linux-ARM64.tar.gz** — matching supported Linux desktop.
- **Docker.zip** — local Docker hub, with both CPU images included; requires a Docker-compatible runtime.
- **iPhone/iPad/Android/Chromebook** — open your running host’s LAN link and pair in a browser. No separate mobile installer.

Mac: drag the app from the DMG to Applications. Windows/Linux: extract the entire archive and open Lucent inside it. Choose the display layout, prepare content, save a service, open the presenter, connect output windows, then Go Live and show a cue. Desktop apps are unsigned; operating-system security warnings may appear.

Songs include paired lyrics/chords; Scripture lookup, moving backgrounds, countdowns and uploaded media work offline. Displays 1+2 match; optional display 3 carries chords. One set of navigation/blank controls operates the service. The AI model is included only on Apple Silicon; other packages work without AI.

Desktop update notifications offer newer downloads when online, with Keep current version/Not now and an option to disable checks. Verified Mac/Windows update archives offer Download update → Install and restart: the app verifies its replacement, backs up the closed library and retains the previous app. Saved documents, media and settings remain in place. Linux and older builds use manual installation. Updates are blocked while presenting or editing.

**Read START-HERE.md for installation and DISPLAY-SETUP.md for monitors and phone pairing.** Download verification JSON files for native runner results. The source tests, offline browser rehearsal, all six packaged desktop rehearsals and both Docker architecture health checks must pass before a release is published. Receivers differ: beyond the hardware named above, physical displays, casting, real phone Wi-Fi, reboot and every OS revision are not individually verified. Rehearse on your own screens before a service. No live backend changes or cloud deployment.
