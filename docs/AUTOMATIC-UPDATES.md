# Updating Lucent

Open **Library tools → Updates**. When a verified download is available for this computer:

1. Choose **Download update**. You can cancel or keep your current version.
2. Save your work and finish presenting.
3. Choose **Install and restart**. Lucent closes, makes a recovery backup, replaces the app and reopens your saved library.

Mac and Windows builds offer this flow after their native upgrade checks pass. Linux, older versions and releases without a verified update archive offer a manual download instead. Install the new app once to gain its newer update features. No update installs just because you opened Lucent or connected to the internet.

## Your saved work

Songs, services, Scripture, animations, imported media, settings and pairing remain in the existing saved-library folder. The installer does not clear, rename or replace that folder. Before replacing the app it copies the closed library and verifies every copied file. If the backup or app verification fails, installation stops. The prior app is retained. If the new app cannot start and read its saved collections, the installer attempts to reopen the previous app; it never automatically restores an older library over newer edits.

Recovery files are retained under **Lucent Update Recovery** in your account's application-data folder. A failed update can show these files from the Updates dialog. Keep the backup until you have rehearsed the new version. Recovery copies can take substantial disk space when your library has videos. If the install folder is not writable, use the manual installation option; Lucent does not request administrator access or disable system protections.

## Verification and limits

The updater selects the matching OS/processor archive from this project's GitHub releases, verifies GitHub's SHA-256 and exact byte count, bounds extraction, checks app identity and desktop launch restrictions, and verifies the Mac app's code signature. It allows only HTTPS GitHub asset redirects. Archives cannot install outside their app staging folder. A live presentation or unsaved work blocks installation; a startup guard prevents reopening during the cold backup.

These checks do not protect against a compromised release-publishing account or promise compatibility with every older OS version. OS security prompts can still require a normal user action. Docker updates retain the data volume and use the new bundle; phone/tablet clients use their host's version. See the per-platform evidence for what was actually rehearsed before using any preview in a service.

## Developer rehearsal

`node scripts/update-fixture-app.mjs` builds an isolated older-version fixture. Rebuild the current package, then set `LUCENT_UPDATE_OLD_APP` to the fixture app and run `node scripts/auto-update-desktop.mjs`. The rehearsal uses synthetic songs, a service, local media and settings. It exercises the real helper and app replacement, with a controlled local stream of the release archive bytes; release selection, redirects and corrupt downloads are separate regression tests. It never selects a normal user profile.
