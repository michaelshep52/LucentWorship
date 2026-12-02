# Paired song cues and production-style overview

December 1, 2026 · `forge/local-first-reliability-20261115` · continues media checkpoint `395a0ed278d0b949b4b25a358e244c842a8d7041`. This report accompanies the local commit. No publishing, deployment, main merge, cloud/backend changes or SQL were performed.

## Behavior

Every song added to a presentation, setlist or live queue must contain matching lyrics-with-chords pages. Both versions belong to one cue: audience lyrics feed displays 1/2, chord lyrics feed display 3. Repeated sections and songs repeat both versions together. Next, Previous, direct selection and Blank still use one transport.

Songs may be saved unfinished. Missing chords are clearly marked in the overview; adding/rehearsing an incomplete song is refused without changing the existing service. For multi-page sections, use a line containing `---` between matching chord pages. Chords are supplied by the operator; Lucent does not invent a musical arrangement or treat plain lyrics as a completed chord chart. Nonempty notation is accepted, including different chord conventions; harmonic correctness remains the author's responsibility.

Song slides imported into a presentation retain their song identity, so deleting their chord version blocks Go Live. Older setlist song snapshots without chords remain readable, editable and backed up, but cannot go live until repaired. Add chords to the original song, save, then explicitly get its latest library version in the service. Prepared snapshots are never silently overwritten. Ordinary non-song announcements and countdowns can still use one matching output on all displays.

Each song cue is presented as a side-by-side card: **Audience lyrics / Displays 1 + 2** and **Lyrics + chords / Display 3**. Small cue numbers, clear output labels, a completion marker, consistent spacing, rounded surfaces, restrained borders/shadows, and keyboard focus states make the overview easier to scan. It supports light/dark appearance, reduced motion and desktop/tablet/phone widths. Every slide remains in the scrollable overview; setlist order stays on the left. Incomplete pairs show an explicit placeholder, never a fabricated chord slide. As an extra safeguard, a song-marked live frame missing chords blacks the chord feed instead of falling back to plain lyrics.

The updated Mac app is open with **Lucent Paired Media Demo**, a new five-cue service with paired song pages plus picture/video presentation backgrounds. All seven prior documents, including the earlier draft and media demo, were retained; eight saved documents are now readable. Phone access is enabled for the current session at `http://192.168.1.51:47832/local-library`; existing pairing is retained, startup remembering remains off. Refresh phone/display tabs to load the update. Physical phone reachability was not re-proven here.

## Current checks

| Check | Passed evidence |
| --- | --- |
| Unit tests | **204 passed**, 0 failures: `evidence/chord-pairs-tests.txt`. Includes missing/mismatched pairing, append refusal without mutation, legacy snapshot recovery, presentation-import identity and no plain-lyric fallback for song chord feeds. Existing save/conflict/media tests remain. |
| Lint / typecheck / production build | `evidence/chord-pairs-lint.txt`, `chord-pairs-typecheck.txt`, `chord-pairs-build.txt`; final offline shell verifies 15 files. |
| Chrome and WebKit | Seven checks each: `evidence/chord-pairs-browser-chromium.json` and `chord-pairs-browser-webkit.json`. Actual editors, missing-chord draft save/rehearsal/add refusal, repeated sections, song insertion into presentation, repeated song setlist, six paired cues, light/dark at 1440/820/390 widths without horizontal overflow. |
| Three isolated browser receivers | Matching audience outputs plus distinct chord output; shared Next/Previous/Blank, navigation while blanked, repeated verse alignment and receiver reload. Same browser reports. No external requests or browser errors. |
| Offline | Explicit preparation, actual server stopped, refresh/reopen of saved service with every chord partner retained; separate local audience contains plain lyrics without chord notation. Same browser reports. |
| Final packaged Apple Silicon Mac | Three checks: `evidence/chord-pairs-desktop-macos-arm64.json`. Complete six-cue service import, three native display windows with paired outputs/shared controls/reload, quit/relaunch persistence, separate lyrics-only local audience. |
| Media regression | Current Chrome media rehearsal passed all 14 checks: `evidence/media-browser-chromium.json`. Actual own picture/video import, removed source files, full service/library ZIP recovery, missing-media invalidation and offline playback. Mac media rehearsal passed four checks before the final navigation-message cleanup: `evidence/media-desktop-macos-arm64.json`; final Mac paired rehearsal then passed separately. |
| Existing operator/editor regressions | `evidence/service-browser-results.json` and `operator-layout-results.json` (18 checks): failed save/retry, concurrent edit protection, live queue capture/reopen, output/preview privacy, shared controls and hub loss recovery. |
| Mac download integrity | Final `.app` matches current source and all 15 built launch files: `evidence/chord-pairs-mac-artifact.json`. ZIP/DMG integrity: `chord-pairs-mac-zip-integrity.txt`, `chord-pairs-mac-dmg-integrity.txt`. Updated download checksum: `evidence/download-artifacts.json`. |

Screenshots are left under `evidence/chord-pairs-{chromium,webkit}-{light,dark}-{1440,820,390}.png` (generated files, ignored by Git). The light desktop overview was visually inspected. An initial WebKit test found a stale song error persisting after switching sections; section navigation now clears it. Test selectors distinguish required song controls from optional announcement controls. The final Mac check was rerun sequentially after synthetic fixture generation finished and passed.

## Reproduce

```sh
npm test
npm run lint
npm run typecheck
npm run build
node scripts/chord-pairs-browser.mjs
PLAYWRIGHT_BROWSERS_PATH=release/test-browsers LUCENT_BROWSER_ENGINE=webkit node scripts/chord-pairs-browser.mjs
node scripts/package-desktop.mjs --platform=darwin --arch=arm64
node scripts/chord-pairs-desktop.mjs
```

Use an installed compatible Playwright WebKit runtime if the local `release/test-browsers` directory is absent. Browser checks use disposable local hubs/profiles and create an original synthetic `release/chord-pairs-service.lucent.zip` for the Mac test. Mac tests use isolated profiles, not the user's saved library. Run the fixture-producing browser checks to completion before the native test.

Browser launch from source: `npm run preview -- --host 127.0.0.1 --port 4179 --strictPort`, then `http://127.0.0.1:4179/local-library`. Mac app: `release/Lucent Worship Local-darwin-arm64/Lucent Worship Local.app`. Complete service export/import still includes original media and remains offline; see [media verification](MEDIA-VERIFICATION-2026-12-01.md) for supported formats, 100 MiB/file and 256 MiB/package bounds and recovery.

## Remaining limits and rollback

Only the Apple Silicon Mac package and source browser build were updated for this paired-song checkpoint. Intel Mac, Windows, Linux and Docker download artifacts retain the earlier verified media checkpoint; the download index now labels that explicitly. Their earlier evidence does not prove this latest change on those systems. Physical TVs, casting, iPhone/iPad Safari, OS restart and independent hardware display timing remain unverified. WebKit automation is not a physical iPad test; three windows are not three connected TVs. No release-ready claim.

The change is reversible at the code commit. No stored documents were migrated or overwritten. Reverting to the media checkpoint retains `musician_text` and extra song marker fields; it also restores the earlier permissive behavior, so it must not be described as enforcing mandatory chord pairs.
