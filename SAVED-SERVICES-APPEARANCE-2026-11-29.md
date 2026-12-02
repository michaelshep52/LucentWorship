# Save full live services and choose appearance — 2026-11-29

Continues `forge/local-first-reliability-20261115` from `3899c7aba9dccc3e92707be56143bbd18e771f4d`.

## Use

In the live operator, add saved songs and decks under **Live service**. Enter **Save live service as** and choose **Save live service as setlist**. The resulting named copy appears in **Setlists** and can be reopened with its complete order, repeated items, slides, lyrics, chords, slide styling and private notes. Saving does not navigate, change the active cue or take broadcast ownership. It creates a new record instead of silently overwriting the original service. Further queue/name changes can be saved as another named copy.

The source snapshots are retained where available. A rehearsal built from an unsaved song draft is captured as detached slide snapshots, explicitly labelled in the setlist editor; it does not pretend to have an editable library source. Item and slide notes survive without being combined twice on reopen. Existing local record/backup limits continue to apply. A failed save retains the full live queue and presents an explicit retry; the same pending document identity/content is reused after an interrupted attempt. Completed saves are disabled until something changes. Unsaved additions are protected on browser exit and when returning to the draft; cancel keeps the live queue active.

**Appearance → Dark / Light** is available in the library and live operator. The refreshed palette uses indigo actions, teal Send, neutral surfaces and readable status colors. The choice is stored on the current device/browser origin and survives reopening; it is not part of a saved service and does not change audience slide backgrounds/colors. Those continue to come from the slide editor. Appearance switching still works for the current session if browser preference storage is unavailable.

## Evidence

- 179 unit tests, whole-repository lint, typecheck and production build passed. The offline shell retains 14 integrity-checked launch assets.
- Unit coverage includes full live snapshot round-trip, retained source revisions/identities, repeated songs, chord and note preservation without duplicated notes, draft-only capture, styling and invalid names.
- Chrome and WebKit browser rehearsal covers automatic three-display routing and one transport; dark/light layouts at 1440×900, 1024×768 and 390×844; five complete thumbnails; remembered preference; unchanged audience colors/content; appending multiple songs/decks; unsaved-exit cancellation; injected real IndexedDB save failure and retry; reload/reopen of the complete saved service; and loss/recovery without a cloud account. See `evidence/operator-layout-results*.json` and ignored theme screenshots under `evidence/`.
- Native macOS rehearsal saves a three-item live queue from the separate phone-sized controller, quits/relaunches the Mac app and reopens that saved setlist. Light appearance and pairing persist. Three native output windows retain routing/private isolation; linked blackout/show and operator close/reopen remain covered. Physical fullscreen placement is bypassed in the automated native test.
- The existing service regression also passed concurrent-edit rejection, failed-save retention, source snapshot stability, archive handling, actual backup export/restore and full prepared service use with its server unavailable.

All test content is original synthetic material in isolated profiles. No publish, push, deployment, merge, live backend changes or setup SQL. Physical mobile Safari review of this revision, three physical displays, device sleep/reboot, native Windows builds and signing/notarization remain separate checks.

Reproduce with `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:operator-layout`; WebKit uses `PLAYWRIGHT_BROWSERS_PATH=release/test-browsers LUCENT_BROWSER_ENGINE=webkit LUCENT_LAYOUT_PORT=4299 npm run test:operator-layout`. Build the Mac package with `npm run desktop:package` and run `node scripts/hub-desktop.mjs` only while the normal app is closed, since the isolated native tests use its ports. Finish building before starting browser tests: their static server captures the allowed build assets at startup.

Normal Mac profile reopened with existing content/pairing retained; the waiting offline update activated after a complete quit/reopen, and offline readiness verified four readable documents. Light appearance was selected, the phone listener restored at the prior address, and three native output windows reopened. Displays 1/2 were armed; display 3 still needs Start display screen. Lucent was minimized/hidden when the user requested the computer back.
