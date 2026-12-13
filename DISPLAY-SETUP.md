> Use the instructions for your downloaded build. Current development includes a Mac AirPlay candidate with independent players and per-display retry. [Two-TV rehearsal](docs/AIRPLAY-TWO-DISPLAY-CHECK.md) · [Secure phone setup](docs/SECURE-PHONE-AND-AIRPLAY.md). Two simultaneous physical AirPlay TVs have not passed yet.

# Connect displays and control Lucent from your phone

Lucent separates the private operator view from audience output. Start with a computer host and its own operator screen. Phones and iPads can control that host over the local network without a cloud account.

## Choose the physical layout

| Layout | Connections | Lucent setting |
| --- | --- | --- |
| One lyric display | One extended output | One display |
| Two matching lyric displays | One audience video output into a compatible HDMI splitter feeding both displays, or two independent extended outputs | Two displays |
| Two matching lyric displays plus chords | Matching pair as above, plus an independent output for the chord screen | Three displays |

A splitter duplicates the same picture. It cannot make a separate chord picture. A USB-C dock does not automatically add independent display support: check the computer, dock and adapters’ supported display count. The host’s own screen also counts toward hardware limits.

1. Connect cables and choose the corresponding input on each display.
2. In the computer’s display settings, arrange the screens to match their physical positions and choose **extended desktop**. Keep the operator screen separate.
3. On macOS: **System Settings → Displays**, select the external display and choose extended display rather than mirroring. On Windows: **Windows + P → Extend**, then arrange screens in **Settings → System → Display**.
4. If the matching pair uses a splitter, the operating system normally sees one external display for that pair. Place one lyric output there. You do not need a separate physical output for the second copy.

## Place the Lucent output windows

1. Start the desktop app. In **Display settings**, select one, two or three displays. Lucent remembers this choice.
2. Save a service and choose **Open presenter**. Open **Connections**, enable **Use this computer as the local hub**, and choose **Open 2 displays** or **Open 3 displays**.
3. Use the placement selector for each output, then **Place display … fullscreen**. If placement is unavailable, drag the audience window onto the correct extended screen and make it fullscreen manually.
4. Put Display 1 and Display 2 on the lyric screens. When using a splitter, place a single lyric window on its shared output. Put optional Display 3 on the independent chord screen.
5. Choose **Go Live**, select the first cue and show/send it to displays. Outputs start black deliberately. Check both lyric and chord previews before operating.
6. Use the shared Previous, Next and Blank controls. All feeds follow the same cue; song chords remain on Display 3. Private operator notes, preview and upcoming cues are not audience content.

Changing to two displays closes the third native window and removes its presenter panels. Saved chord versions remain available for a later three-display service.

## Displays without a TV browser

**AirPlay on Mac:** in Connections, choose **Choose AirPlay receivers**, select the lyric TV in Display 1, then **Choose display 2 →** for the matching TV. Display 3 is optional and carries chords. **Back to Lucent** returns to the presenter; closing a picker keeps its player running. Each card can choose or retry its own receiver. See the [next venue test](docs/AIRPLAY-TWO-DISPLAY-CHECK.md). Two physical TVs still require confirmation. As a separate fallback, a receiver exposed by the OS as an extended display can use ordinary Lucent output windows.

**Chromecast / Google Cast on Mac or Windows:** use **Built-in Google Cast → Find displays** in Connections. Assign each TV to its lyric or chord output, then **Connect displays**. This native sender does not require Chrome or typed receiver links. Rehearse actual receiver discovery, pairing and timing; Google’s media receiver may need internet to launch. The older Chrome output-tab handoff remains a separate fallback in Other receiver types.

**No wireless receiver:** a plain monitor or projector needs a cable or an attached compatible receiver. Software on the host alone cannot add a radio or receiver protocol to it. A mixed venue may need different connection methods for different displays.

AirPlay and Google Cast are separate receiver protocols. Lucent does not provide a universal sender for Miracast, Roku, Fire TV or arbitrary monitors. An OS-supported extended display or a compatible attached receiver is a distinct connection path.

## Quick Wi-Fi setup: one, two or three displays

1. Connect the host computer and display receivers to the same Wi-Fi or Ethernet network.
2. In **Connections**, choose **Display settings**: **One display**, **Two matching displays**, or **Three displays**. Lucent remembers this choice.
3. Click **Connect network displays**. Open the receiver address shown there in each display’s browser.
4. Enter the lyrics code on the single display or matching pair. For three displays, enter the separate chords code on display 3. Make each receiver fullscreen.
5. Open your service, **Go Live**, then **Show**. One Previous/Next/Blank control drives every feed.

A TV needs a compatible browser or an attached browser receiver; no video cable to the host computer is required. Keep Lucent running and the host awake. Codes expire after ten minutes; joined receivers retain their pairing. Use **Refresh display codes** for a new receiver. These codes permit viewing only, not controlling the service. Internet and cloud credentials are unnecessary for this local connection.

## Pair your phone or iPad

1. Connect the host and controller to the same trusted local network. Internet access is not required. Guest Wi-Fi may isolate devices and prevent connection.
2. Enable phone access in the host’s Connections panel. Complete **First time on this phone? Set up trust**, verifying the certificate fingerprint on your host. Then open the **exact HTTPS LAN link shown there** on the phone. The phone needs the host’s network address; `localhost` on a phone means the phone itself.
3. Request an operator pairing code and enter it on the phone. Codes expire; generate another if necessary. Pairing is separate from the saved service.
4. Select the saved service on the paired controller and use its presenter controls. Keep the host awake with Lucent and the hub running. Enable remembered phone access at startup only if desired.

A browser output receiver uses the hub’s `/local-display` page and a **read-only display code**, not an operator code. Assign its audience/chord feed during pairing. Do not share operator credentials with an audience receiver.

## Network displays without extra video outputs

In **Connections**, choose **Connect network displays**. On a native host this starts local network access and creates read-only receiver codes without opening extra output windows. Keep the host and receivers on the same trusted Wi-Fi/Ethernet network.

Open the displayed `/local-display` address in each TV’s compatible browser, or in a browser on a device connected to that TV. Enter the lyrics code on the two matching screens and the chord code on the optional third. Make each receiver fullscreen, then operate Go Live/Show/Next/Blank from the presenter or paired controller. The host sends presentation state and local media; each receiver renders its feed, so additional independent host video ports are unnecessary.

A TV without a suitable browser needs an attached receiver device with a browser/video output. Merely being a smart TV does not prove browser/media compatibility. This feature does not add AirPlay/Google Cast support to incompatible hardware. Keep the hub running and test video codecs and network reliability on the actual receivers before a service. Remote here means your trusted local network; no internet relay or public port forwarding is required.

## Docker and casting

A Docker host provides the local hub and saved library. Follow the [Docker instructions](docs/TECHNICAL-NOTES.md#local-docker-hub), then open the operator route `/local-library` and receiver route `/local-display` in browsers. Docker does not create or position native Mac/Windows output windows: position receiver browser windows on the display computer yourself.

For casting, open only the audience receiver/output and use a supported OS/browser casting method with a compatible receiver. Casting the whole operator desktop can reveal private controls. Multiple independent feeds require hardware/receiver support for those feeds; Lucent cannot turn an unsupported TV into a casting receiver. Wired extended displays are a distinct path from casting and must be tested separately.

## If a screen or phone does not connect

- **Screen duplicates the editor:** switch the OS to extended desktop and move only an audience window onto the external display.
- **Screen is black:** confirm the TV input, hub connection, Go Live status and shown cue. Opening an output alone does not put a slide on air. Check that Blank is off.
- **Screen disconnected:** reopen/pair the receiver, check status in Connections and explicitly resume the intended cue. A stopped publisher fails to black.
- **Phone cannot reach the link:** verify the current LAN address, same network, awake host, enabled phone access, local-network permissions and host firewall. Wi-Fi changes can change the address. Do not disable the firewall globally; allow the local app/port as appropriate.
- **Moving background missing:** save/import the media on the host. Transfer using **Export service with media** or **Back up library with media**; document-only backups omit uploaded files.
- **Offline browser readiness is missing:** reconnect to the local host and prepare/repair offline launch. Cache/data eviction can remove required resources. A plain HTTP LAN phone still depends on the running hub; it is not an independently installed offline app.

## What has been verified

Local browser prepare/save/reopen flows, paired browser control, native output windows and two/three-display switching have recorded rehearsals in this checkout. See [latest focused UI verification](CONTENT-AI-APPEARANCE-VERIFICATION-2026-12-01.md), [display verification](FREE-SONGS-DISPLAYS-VERIFICATION-2026-12-01.md) and [media verification](MEDIA-VERIFICATION-2026-12-01.md).

Six matching OS/CPU downloads and Docker have their own recorded workflow rehearsals; inspect the exact candidate’s verification run. One physical AirPlay TV showed the service, but two simultaneous TVs did not pass. Physical TVs/projectors, receiver timing and device restart still require separate tests. A phone/iPad alone driving three independent physical screens is not verified. These instructions do not claim universal hardware support or release readiness.
