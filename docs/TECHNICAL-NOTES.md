# Lucent Worship

Local-first worship presentation: prepare songs, chord lyrics, text slides and complete services, then run separate audience outputs. The operator sees current output and a scrolling cue list, with shared Previous, Next and Blank controls. No cloud account or Supabase credentials are needed for the local workflow.

## Run locally

This repository contains the source. Installers have **not** been published as part of this migration to main. Existing `release/` files are ignored local build artifacts and are not included when cloning GitHub. The latest bundled assistant was tested on Apple Silicon macOS; Windows, Linux, Intel Mac and Docker need their own current-version runtime checks. Physical displays, casting and device restart remain unverified. See [verification evidence](../CONTENT-AI-APPEARANCE-VERIFICATION-2026-12-01.md).

From source, use Node 24 or newer:

```sh
git clone https://github.com/michaelshep52/LucentWorship.git
cd LucentWorship
git switch main
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4179 --strictPort
```

Open `http://127.0.0.1:4179/local-library`. Save your documents, choose **Prepare offline launch**, and verify refresh/reopening with the server stopped. Browser eviction can remove files or data; readiness checks actual cached files and readable documents and offers recovery. Native desktop builds verify and load their bundled files directly.

The preview above is for one computer. For phone control and shared live outputs, use the desktop local hub or Docker instructions below; a preview server alone is not the shared hub.

The original `/` cloud route remains separate. The local route does not require an environment file and does not migrate an existing cloud library. Do not apply legacy setup SQL as part of local installation.

Lucent opens in **Services**. This is the full live running order. **Songs**, **Scriptures** and **Animations** belong to the reusable content library; add them to a service before opening its presenter. The selected service shows every cue and its audience/chord routing. Reopening shows your saved services. Choose New service to build another one, or Open service to edit an existing running order. Add content and Add slide open their choices only when requested.

The [paired-song update](../PAIRED-SONGS-VERIFICATION-2026-12-01.md) requires matching chord slides for songs and adds polished side-by-side output cards across all three builders.

The [offline media update](../MEDIA-VERIFICATION-2026-12-01.md) adds your own picture/video backgrounds, complete service ZIPs with their media, and an all-slides overview for songs, scriptures, animations and services.

The [visual studio update](../STUDIO-VERIFICATION-2026-11-30.md) adds direct canvas editing, visual service assembly, built-in moving backgrounds, slide transitions and synchronized countdown cues.

## Remembered displays and free songs

At first launch, choose two matching lyric displays or three displays including chords. Lucent remembers this layout until you change **Display settings**. A paired controller follows the host’s setting. In two-display mode the presenter removes both third-display panels; Previous/Next/Blank remain shared, and Send to displays is a compact button. Opening configured display windows uses this saved choice.

**Songs → Find free songs** searches 72 bundled English hymns with publisher lyrics and chord charts. Preview both versions, then save an editable offline copy. The service assistant can also find these songs by title, import them after review and save their full slides inside a service. No subscription is required for this collection; it does not include every contemporary worship song. Existing songs are not silently overwritten. See [free-song and display verification](../FREE-SONGS-DISPLAYS-VERIFICATION-2026-12-01.md).

## AI builders and backgrounds

Songs, Scriptures and Animations each have a **Build … with AI** button in their saved-item list. There is no separate Assistant tab. Songs prepares one saved song or free catalog hymn with published lyrics and chords; Scripture uses exact bundled Bible verses; Animations builds countdowns and original text slides. Review the draft before opening/saving it. New Scripture and Animation drafts still require Save. Background versions of existing songs save as separate copies.

Each builder includes **Background**: solid color, Aurora, Waves, Particles, or **Upload background picture or video**. Videos loop silently. Built-in motion needs no download; uploaded files are copied locally and included by **Export service with media**. A document-only backup does not include files. You can describe simple color/motion choices in the request or select them explicitly before accepting the draft.

The moon button switches to dark mode; the sun switches to light mode. This preference changes operator controls without changing audience slide colors. See [focused AI and background verification](../CONTENT-AI-APPEARANCE-VERIFICATION-2026-12-01.md).

## Build a service with the local assistant

On the Apple Silicon Mac build, choose **Services → Build with assistant**. For example: “A two-minute countdown, Morning Hope, John 3:16–18, then a welcome slide.” Review the complete proposed running order, choose **Open service draft**, edit as needed and **Save**. In an existing service, **Add content → Build with assistant** appends reviewed items to the draft. It never overwrites a service or starts a broadcast automatically. Drafting can take one or two minutes; Cancel stops it.

The installer includes Qwen2.5 1.5B Instruct Q4_K_M and its local runtime, retained after the [local model comparison](../MODEL-COMPARISON-2026-12-01.md). There is no model download at first launch, account, paid subscription or inference API. A paired phone/iPad uses the running Mac's model over the local hub; it does not run the model on the phone. This model bundle has been tested on Apple Silicon only. The other existing native/Docker downloads do **not** include this assistant update.

Songs match the saved local library first, then the bundled free catalog, and require chords. Missing or ambiguous songs are flagged; Lucent does not invent their lyrics or chords. The model drafts original welcome/announcement slides and countdowns. Scripture always comes from the bundled public-domain World English Bible, not model-generated verse text. Review suggestions before using them.

For Scripture without AI, choose **Scriptures → Find verses**, or **Add content → Find Scripture** inside a service. Full chapters, verse ranges and common book abbreviations work offline. References outside the edition or its omitted verse positions fail clearly. Saved services carry the actual passage text, so playback and service ZIP transfers do not depend on inference or later lookup. Browser offline preparation verifies the Bible file along with the app files; missing cache files require repair. Plain HTTP LAN phones need the host running.

## Prepare and run a service

1. Add songs with lyrics and a matching lyrics-with-chords version for every page. Incomplete songs can be saved as drafts; chords are required before adding them to a service or rehearsing. Each cue shows the two output versions side by side. Create scripture slides with your own text and backgrounds, or animations with countdowns and motion. Each library starts with a saved-item list; choose New or Open to enter an editor.
2. In **Services**, add ordered snapshots of songs, scriptures and animations, including repeats, and save. Source edits do not silently change prepared snapshots.
3. Choose **Open presenter** on the saved service to preview and operate its complete running order. You can add more saved content to the live queue and **Save live service** to retain the whole queue under a name, then reopen it later.
4. Open **Connections** to enable the local hub, pair a phone/tablet, or open the three host display windows. The first two share lyrics; the third uses chord lyrics where provided. Preview and private cues stay on the operator.
5. In the presenter, choose **Go Live**, then **Show slide**. Opening the presenter itself keeps the outputs black. All three feeds use one set of navigation and blank controls. A stopped/disconnected publisher fails to black and needs explicit recovery.

Choose light or dark operator appearance. Add your own background in a song, scripture or animation’s Design controls; Lucent copies the file locally. Saved services retain those backgrounds with their prepared slides. Use **Export service with media** to transfer one complete service, or **Back up library with media** for the whole library. Import a service as a new copy; whole-library restore requires an empty destination. The older document-only backup excludes media. [Launch, offline recovery and backups](../LOCAL-PREVIEW.md) has details.

## Connect monitors, TVs and a phone

Keep the operator on the computer screen and send only the audience windows to external displays. See the [step-by-step display and phone guide](../DISPLAY-SETUP.md) for placement, casting and troubleshooting.

1. Connect the displays using supported HDMI, DisplayPort or USB-C video connections. Select the correct input on each TV/monitor.
2. Set the computer to **extend** its desktop. On macOS, open **System Settings → Displays** and use an extended display. On Windows, press **Windows + P → Extend**. Mirroring the operator screen exposes editing controls and private cues.
3. For **two matching lyric screens**, use two extended displays, or send one audience output through a compatible HDMI splitter to both screens. For an **additional chord screen**, connect another independent video output. A splitter duplicates one picture; it cannot produce separate chord content. The computer and adapters must support the needed independent outputs.
4. In Lucent, choose two or three in **Display settings**. Open the saved service’s presenter, then **Connections → Use this computer as the local hub → Open 2 displays / Open 3 displays**. The desktop app offers display placement selectors and **Place display … fullscreen**. You can also move each audience window onto its intended extended screen and make it fullscreen.
5. Displays 1 and 2 show matching audience lyrics. Optional display 3 shows the paired chord version of each song. **Go Live**, then show a slide. One set of Previous, Next and Blank controls operates all configured feeds. Preview and upcoming cues stay on the operator.
6. To control from a phone/iPad, enable phone access in Connections, open the **LAN address shown by Lucent** on the same trusted Wi-Fi, and enter the short-lived **operator pairing code**. Use the computer’s LAN address, not `localhost`. Keep the host running and awake. Remembering phone access at startup is an explicit option.

The selected two/three-display layout is remembered until changed in settings. Switching to two closes the third native output and removes its presenter panels without deleting saved chord slides. Display receivers use separate read-only display codes; do not give an audience receiver an operator pairing code.

Casting requires a compatible browser/OS and receiver. Lucent does not supply a universal casting protocol or guarantee every TV will accept a cast. A phone/iPad can control a computer host; using one alone to drive three independent physical displays has not been proven.

## Run a local Docker hub

Docker runs on a computer or server with a Docker-compatible runtime. A phone/iPad connects through its browser; it does not run the Docker host. No cloud credentials are required.

```sh
docker compose -f compose.yaml -f compose.lan.yaml up --build -d
docker compose exec lucent node server/setup-code.cjs
```

Open `http://HOST-LAN-ADDRESS:8080/local-library` and pair with the generated setup code. Replace `HOST-LAN-ADDRESS` with the host’s actual local address. Docker persists the hub in its named volume; stopping retains the data. Do not remove the volume without a backup.

The LAN override explicitly listens on all interfaces. Keep it on a trusted network and do not forward its port to the public internet. Without that override, the default compose file listens only on the host’s loopback address. Plain HTTP LAN clients require the host to remain running; independent browser offline installation requires localhost or correctly configured HTTPS.

Docker is a hub, not the native desktop window launcher: open read-only receiver browsers on the display computer and position them on extended screens. See [display setup](../DISPLAY-SETUP.md) and [hub implementation details](../MULTI-TV-LOCAL-HUB.md). Building the latest Docker source and testing it on the target OS are separate checks from the verified Mac package.

## Verify and package

For an Apple Silicon Mac package with the bundled assistant, run `npm ci`, `npm run assistant:fetch`, then `npm run desktop:package`. Packaging downloads the pinned model/runtime once; the resulting app uses its bundled copy offline. Generated apps and archives appear under `release/`. Building locally does not publish them.

The assistant is optional during operation: service editing, exact Scripture lookup, media, countdowns and live presentation do not require inference. Smaller-memory computers can use those tools directly, or control a stronger local host from a browser. A 27B model is not the default; its tested low-bit version timed out on the comparison machine. See [model comparison results](../MODEL-COMPARISON-2026-12-01.md).

Validation commands (native checks require an isolated test profile and available hub ports; do not run them against an active service):

```sh
npm test
npm run lint
npm run typecheck
npm run build
npm run test:library
npm run test:library-media
PLAYWRIGHT_BROWSERS_PATH=release/test-browsers LUCENT_BROWSER_ENGINE=webkit npm run test:library
PLAYWRIGHT_BROWSERS_PATH=release/test-browsers LUCENT_BROWSER_ENGINE=webkit npm run test:library-media
npm run assistant:fetch # packaging preparation on Apple Silicon; downloads the pinned model/runtime once
npm run desktop:package
npm run test:scripture
npm run test:songs-displays
npm run test:assistant-desktop
npm run test:library-desktop
npm run test:library-media-desktop
```

`node scripts/package-desktop.mjs --platform=darwin|win32|linux --arch=arm64|x64` packages an existing production build. Use the actual platform and architecture values separately. Native macOS DMG creation requires macOS. Other OS packages require a runtime smoke test on that OS before release. `scripts/prepare-icons.mjs` regenerates icons; packaging regenerates dependency notices.

Lucent's source is [MIT licensed](../LICENSE). Dependencies retain their own licenses; see [third-party notices](../THIRD-PARTY-NOTICES.md). No paid Apple membership is required to build locally. These unsigned downloads may prompt operating-system security warnings; there is no claim of Apple notarization or Windows signing.
