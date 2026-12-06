# Lucent Windows beta · Built-in Chromecast

**Use preview.4 or newer for the built-in Cast picker.** Preview.3 and earlier require Chrome. This remains a rehearsal beta: real TV timing, receiver compatibility and church Wi-Fi still need checking. Keep your established presentation system available during the test.

## Download and open

Download **Windows-x64.zip** for most Intel/AMD PCs, or **Windows-ARM64.zip** for a Snapdragon/ARM PC. Check Settings → System → About → System type if unsure. Use a supported 64-bit Windows installation; Windows 11 is recommended. No Chrome, Node.js, Go compiler, codec installer or cloud credentials are required for the native path.

Extract **all** files into a folder you can keep, then open **Lucent Worship Local.exe**. Keep its accompanying files, including `resources/native-cast/LucentCast.exe`. The beta is unsigned: verify the GitHub release and checksum before deciding whether to allow an OS security prompt. Do not disable security protections or the firewall. Updates do not require deleting `%APPDATA%\Lucent Worship Local`; keep a service backup before updating.

## Connect the TVs inside Lucent

1. Put the Windows host and the Chromecast TVs on the same private, reachable network. Keep the TVs awake and the host plugged in. Guest/client isolation can prevent discovery.
2. Choose your layout in **Display settings**: one lyrics display, two matching lyrics displays, or three including chords.
3. Open **Connect devices → Choose your Chromecast displays → Find displays**.
4. Choose the first lyrics TV for **Display 1**, the second lyrics TV for **Display 2**, and the musician TV for **Display 3**. Lucent assigns the content automatically: lyrics on 1 + 2, lyrics with chords on 3. Each output needs a different physical receiver.
5. Choose **Connect displays**. Lucent verifies receiver identities, creates its live video feeds and starts the receivers itself. No TV browser, pasted link or Chrome menu is involved. The outputs remain black until you show a cue.
6. Open your saved service's presenter, choose **Go Live**, then **Show**. One set of Next, Previous and Blank controls changes every output. A paired phone can operate the same service.

Lucent remembers the verified receiver choices. At another location, find and choose that venue's TVs. If one drops out, use **Find displays** if its address changed, then **Reconnect display**; the other receivers continue running. Disconnect the setup before changing assignments. Use **Disconnect displays** when finished.

A changed factory identity is refused. Verify that you selected the intended TV before using **Connection help and saved identities → Reset saved TV choices**. Audio-only Cast speakers are not video outputs. The old Chrome handoff remains under Other receiver types as a fallback, but it is not used by the built-in sender.

**Cast video is buffered.** Do not assume instant blackout or frame-perfect timing across TVs. The host's stream is local, but Google's default receiver may need internet to launch or refresh its receiver app. Local content preparation works without internet; this beta does not certify Chromecast startup without internet. Receiver API status is not proof that the latest cue is visible on the physical screen. Very old/expired receiver certificates or unavailable H.264 support fail explicitly.

## Run the included demo

Choose **Import complete ZIP**, select the included **Church-Beta-Demo.lucent.zip**, and choose **Import service as new copy**. Open **Church Beta Demo — Song, Scripture & Countdown (imported)** under Services. It contains an original song with paired chords, exact John 3:16–18 from the public-domain World English Bible, a 60-second countdown and built-in moving backgrounds. No media download or AI model is needed. It creates a new copy and does not overwrite an existing service.

Your personal saved Mac services are not included. On the Mac, use **Export service + media**, copy that ZIP and import it on Windows. Complete packages include uploaded pictures/videos; document-only backups do not. The Windows package has no bundled AI model; direct song, Scripture, animation and service builders work without it.

## Connect a phone

Choose **Connect devices → Use this computer as the local hub**. Allow Lucent on the private network if Windows prompts. Expand **First time on this phone? Set up trust**, follow its iPhone/iPad or Android instructions and compare the certificate fingerprint with the host. Scan the secure QR and pair using **Pair another device**. Do not bypass certificate warnings. Each host has its own trust and pairing; a Mac pairing does not automatically transfer to Windows.

## Venue rehearsal

Start with one TV, then test all configured TVs. Check actual lyrics/chords, Next, Previous, Blank, Show, a countdown, moving/video backgrounds, phone control, receiver disconnect/reconnect, closing/reopening Lucent and device restart. Keep a complete backup and the previous presentation setup. If a check fails, keep this as a beta rehearsal and use the established system for the service. No port forwarding, public-network exposure or security disablement is needed.
