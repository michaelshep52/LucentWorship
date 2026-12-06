# Native output helper and Cast experiment

`LucentCast.swift` is packaged as `Lucent Native.app` in the macOS preview.2 build. Its `encode` mode produces bounded rolling H.264/fMP4 HLS. Its `routes` mode presents a native `AVRoutePickerView` for each assigned AVPlayer: lyrics on 1/2, chords on 3. `routes-snapshot` renders a synthetic developer layout snapshot and exits without playing content. The helper closes players when its parent input closes or its five-second parent heartbeat expires.

The desktop module creates two scoped offscreen renderers for a three-display layout, omits encoder sessions from physical-viewer health, detects frozen renderers, bounds input/HTTP ranges and revokes only its own viewer capabilities on stop. Tests prove local encoding, three-player decoding, scoped role assignments, shared blanking, explicit disconnect and software recovery. They do **not** prove a physical AirPlay route or simultaneous independent receivers, latency or fail-black behavior on real TVs.

`../cast-protocol.cjs` remains an **unshipped Google Cast experiment**. It is not imported by the desktop entry point or copied by packaging. Its pinned mock transport is not factory-device authentication; default receiver offline launch, authenticated discovery, receiver compatibility and physical failure recovery remain open. The helper's `discover` mode is not wired to a shipping Google Cast sender.

AirPlay, Google Cast, Miracast and Roku/Fire TV are different protocols. Neither this helper nor software alone makes a bare display a wireless receiver. See `docs/SECURE-PHONE-AND-AIRPLAY.md` for the current preview's boundaries.
