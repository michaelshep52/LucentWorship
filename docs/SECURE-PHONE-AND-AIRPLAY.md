# Secure phone control and native AirPlay

This is the **unpublished preview.2 Mac build**. Public preview.1 downloads do not contain this feature. Native AirPlay is a preview: physical receivers, simultaneous independent video routes and cue latency still need a real venue rehearsal.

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
3. Use each output's AirPlay button to choose its receiver: **display 1 = lyrics**, **display 2 = matching lyrics**, **display 3 = lyrics + chords**. With one or two displays, the unused outputs are omitted.
4. Open your service's presenter, choose **Go Live**, then **Show**. A paired phone can run the shared Next, Previous and Blank controls. Preview and private notes stay on the operator side.
5. Use **Disconnect wireless outputs** when finished. The native selection window must remain open while casting.

This uses [Apple's native route picker](https://developer.apple.com/documentation/avkit/avroutepickerview) and generated H.264/HLS video. It requires AirPlay **video** receivers. Google Cast/Chromecast, Roku/Fire TV and Miracast are different protocols and are not connected by this picker. A bare monitor or projector needs a compatible attached receiver or a cable.

The three native players decode separate lyric/chord assignments locally, but simultaneous independent AirPlay routes depend on macOS and receiver support. They have not been proved on physical devices. Video is buffered, so do not assume frame-perfect synchronization or instant blackout. The local, read-only video feed on port 47834 is HTTP and exposes only scoped current-program media, not operator credentials or library APIs; use a private network. HTTPS protects phone control, not this local video fetch.

A frozen renderer stops the native pipeline with a retry action. Closing the native window or losing its host heartbeat stops its players. Physical receiver behavior after host loss, including whether a last frame remains visible, still needs testing. Rehearse with the actual displays before using this for a service.

## Other computers

The native AirPlay helper is packaged only for macOS. The certificate/server code uses Node's standard crypto/TLS and has automated tests, but this change has not been rehearsed on Windows, Linux, Android or a physical iPhone. Other desktop builds, browser receiver certificate enrollment and mobile installed-app behavior need separate verification. No universal casting claim is made.
