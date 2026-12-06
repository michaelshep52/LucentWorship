# Native Cast channel

This small helper uses Go's standard crypto/x509, crypto/rsa and crypto/tls. It authenticates a receiver's factory device certificate, fresh nonce and binding to the current short-lived TLS certificate before forwarding any application command. Roots are Chromium/Open Screen's public Cast, Eureka and CRL anchors; see roots/sources.json and LICENSE-Chromium.txt. No system trust-store changes, certificate-confirmation bypass, external browser or receiver registration is used.

SHA-256/PKCS#1 v1.5 authentication is required. The standard X.509 validator enforces the factory path and client-auth purpose. Audio-only policy chains are refused. A supplied revocation bundle must have a currently valid trusted signature and must not revoke the device's SPKI or serial range. Older receivers with unsupported/expired certificates fail explicitly. Received revocation checking follows the available device-supplied bundle; it is not an online fresh-revocation guarantee.

The TLS transport's self-signed certificate is deliberately not validated against web PKI. The device-auth proof authenticates it instead. There is no production test-root override. Tests use synthetic roots only as parameters to internal verification functions; they are never shipped as trust anchors.

The helper accepts one private IPv4 receiver on fixed Cast port 8009 and speaks bounded Cast protocol/JSON lines. Only a scoped local media URL on 47835 can be loaded. The Node parent controls per-device requests, sessions and media; it sends a heartbeat. Missing parent input/heartbeat or receiver heartbeat terminates the channel. A receiver may still retain buffered media; this is not a fail-black guarantee.

Build using `node scripts/build-cast-helper.mjs --platform=win32 --arch=x64` from the repository root with Go 1.27.4 available. The desktop package includes the compiled helper, not the compiler. Cross-compilation needs no C toolchain. `go test ./...` in this directory exercises synthetic PKI, revocation and protocol boundaries; a real Chromecast remains necessary for hardware/receiver compatibility proof.
