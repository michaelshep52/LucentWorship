# Secure phone control and native AirPlay

These instructions describe secure phone access and the current Mac AirPlay candidate. Check your download’s release notes: unpublished branch changes are not automatically included in a public download. Native AirPlay remains a preview; [the two-TV rehearsal and remaining checks are recorded separately](AIRPLAY-TWO-DISPLAY-CHECK.md).

## Connect your phone

1. On the Mac, open **Connect devices → Use this computer as the local hub**. Keep Lucent open and both devices on the same private Wi-Fi.
2. On your first visit, expand **First time on this phone? Set up trust**. Save the public certificate and transfer it directly to your phone, or use the setup download QR. Compare its **SHA-256 fingerprint** with the one shown on the Mac before trusting it. The setup download is HTTP; the fingerprint comparison is essential.
3. On iPhone/iPad, install the downloaded Lucent profile in Settings, then enable that certificate under **General → About → Certificate Trust Settings**. Android's CA installation steps vary by device. This is a deliberate, one-time device action; Lucent does not install trust silently or bypass a browser warning. [Apple's trust instructions](https://support.apple.com/en-us/102390).
4. Scan the secure connection QR. In Lucent on the Mac, choose **Pair another device** and enter that one-time code on the phone. Replace an old HTTP home-screen shortcut with the new HTTPS page if you want an app icon.

Phone control uses HTTPS on port 47833. Port 47832 serves only the public setup certificate and refuses library/control requests. The old HTTP phone address no longer controls Lucent. Because HTTPS is a new browser origin, an old phone needs a new pairing once; saved services on the Mac are retained. Older HTTP pairings are refused by the secure network listener, and old temporary pairing/display codes are invalidated during migration. The desktop host’s local pairing remains usable. Export any unsynced edits stored only on the old phone page before moving it: the new HTTPS page cannot read that old browser storage. Old storage is not erased; a retained older build on a trusted private network can be used to export if recovery is needed.

The trust certificate belongs to this host. Its private keys stay in the protected app profile. It is constrained to private IPv4 networks and local DNS names; it does not validate public internet domains. Trust still covers private-network names/addresses, so trust only your own host and keep profile backups private. Remove the Lucent certificate/profile from phone Settings to remove trust. Keep device clocks correct. When the Mac changes private IPv4 addresses, it renews the server certificate under the same trusted root.

## Pick displays without Chrome or links

1. In **Display settings**, choose one display, two matching displays, or three including chords.
2. In **Connect devices**, choose **Choose AirPlay receivers**. Lucent opens its native wireless-display window.
3. Use the output's AirPlay button, then **Choose display 2 →** to choose the next receiver: **display 1 = lyrics**, **display 2 = matching lyrics**, **display 3 = lyrics + chords**. With one or two displays, the unused outputs are omitted.
4. Open your service's presenter, choose **Go Live**, then **Show**. A paired phone can run the shared Next, Previous and Blank controls. Preview and private notes stay on the operator side.
5. Use **Back to Lucent** after choosing receivers. Closing a picker keeps its player running. Use the individual Choose/Retry controls to recover one output and **Disconnect wireless outputs** to stop all outputs when finished.

This uses [Apple's native route picker](https://developer.apple.com/documentation/avkit/avroutepickerview) and generated H.264/HLS video. It requires AirPlay **video** receivers. Google Cast/Chromecast, Roku/Fire TV and Miracast are different protocols and are not connected by this picker. A bare monitor or projector needs a compatible attached receiver or a cable.

Each display owns a separate native player process; the matching pair shares only its lyric encoder. The user reported matching lyrics/backgrounds and shared Next/Previous/Blank on two physical TVs with preview.14. Preview.15 counts fresh native AirPlay/Cast connections on both the Mac and paired phone; inactive, stale or failed outputs do not count. Close old phone tabs and reopen after updating to load the new counter. Automated player recovery is verified separately from receiver support. Multiple routes still depend on macOS and the receivers. Video is buffered, so do not assume frame-perfect synchronization or instant blackout. The local, read-only video feed on port 47834 is HTTP and exposes only scoped current-program media, not operator credentials or library APIs; use a private network. HTTPS protects phone control, not this local video fetch.

A frozen shared renderer or lost host network stops the native pipeline. A failed individual player is reported on its own card and can be retried while other players continue. Closing a picker hides it; losing the host heartbeat or disconnecting ends its player. Physical receiver behavior after host loss, including whether a last frame remains visible, still needs testing. Rehearse with the actual displays before using this for a service.

## Other computers

The native AirPlay helper is packaged only for macOS. The certificate/server code uses Node’s standard crypto/TLS. Windows secure phone control and native Google Cast have separate package rehearsals; they do not prove AirPlay. Physical phone trust enrollment, every OS revision and mobile installed-app behavior remain separate checks. No universal casting claim is made.
