# Searchable live additions — December 2, 2026

The presenter now has a header **Add content** button and a tested Mac Command-K shortcut. The live-add dialog searches local titles, writers, lyrics and slide text, offers content-type filters and recent/title sorting, and renders at most thirty results per page. Selecting an item shows a static slide preview and slide count. Add remains a separate explicit action and appends to the queue without moving the current cue.

## Checks

- All 246 unit tests passed; production build, typecheck and lint passed.
- Chrome and WebKit both passed a rehearsal with 3,000 synthetic songs, 500 Scripture documents and 500 animations. Search finds accented titles, lyric words and filtered types. Result paging stays bounded at thirty rendered rows.
- Keyboard result navigation and preview selection leave audience output unchanged. Empty results disable Add.
- A source edited after preview is rejected until Refresh library updates the preview. A failed item read keeps the picker and queue intact; retry adds exactly one item. Next intentionally reveals the appended song.
- Saving and reopening retains the complete service and its paired chord content.
- The existing thirteen-case library rehearsal passed, including concurrent-editor protection, failed-save recovery, live countdown and moving backgrounds, backup/restore and server-stopped offline refresh/rehearsal.
- Screenshots at desktop, tablet and phone widths were generated in both browser engines. The corrected search-row alignment and slide text contrast were inspected visually.
- Installed Mac app: verified the header action, automatic search focus, filtered search, song preview, Escape dismissal and actual Command-K reopening. No content was added to the user's queue during native verification.

## Installation and limits

The installed app and local app bundle match SHA-256 `c253bcf2553c52a6ddb7528041b476eef3899f4e66db7115e2db2f8113b954cc` for `Contents/Resources/app.asar`. The latest full-profile backup is privately retained under ignored `release/user-backups/Lucent-before-live-picker-20261202`. After restart, all nineteen saved documents, nine services and four media files remained readable; light appearance, two-display layout and pairing were retained. The user's latest service was reopened, and LAN access was restarted without changing the startup preference.

The thousands-item fixture used isolated browser profiles, not the user's library. Native verification used existing saved content only for search/preview. Physical displays and universal native casting are not proved by these checks. See `DISPLAY-POLISH-VERIFICATION-2026-12-02.md` for the system/Chrome handoffs and casting limits. No backend, public download or GitHub release was changed.
