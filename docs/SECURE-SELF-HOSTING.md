# A trusted HTTPS hub

The desktop hub can run offline. Current native builds use HTTPS for phone and browser-display control, with one-time trust enrollment; their AirPlay/Chromecast media feeds are separately scoped HTTP endpoints. The optional Docker LAN override uses HTTP unless TLS is configured. Use these only on a private network you control. HTTPS self-hosting protects the container's transport; this does not make an internet-facing deployment reviewed or supported.

The container supports these settings:

| Setting | Purpose |
| --- | --- |
| `PORT=8080` | Internal listen port |
| `LUCENT_ALLOWED_HOSTS=lucent.example.org:8443` | Exact browser-facing host and port; comma-separated if needed |
| `LUCENT_TLS_CERT=/run/lucent-tls/fullchain.pem` | PEM certificate chain |
| `LUCENT_TLS_KEY=/run/lucent-tls/privkey.pem` | PEM private key; both TLS settings are required |
| `LUCENT_TLS_CA=/run/lucent-tls/ca.pem` | Optional CA file for the container's verified HTTPS health check |
| `LUCENT_DATA_DIR=/data` | Persistent hub storage |

Use a certificate valid for the hostname your devices open, issued by an authority those devices trust. Mount the certificate directory read-only and make the private key readable only by the required container identity. Never commit private keys. Do not bypass certificate warnings or disable certificate validation. A private CA requires deliberate trust enrollment on each device; that has not been automated by Lucent.

Start with the repository's `compose.yaml`, which runs as a non-root user, drops capabilities, denies privilege escalation, uses a read-only application filesystem, and publishes on loopback by default. For a direct TLS listener, add the environment settings above and a read-only certificate volume in a local Compose override; publish the required host port on the intended private interface. Set the exact browser-facing hostname/port in `LUCENT_ALLOWED_HOSTS`. Keep credentials, certificate files and local overrides outside source control. Do not use `*` for a public deployment.

The health check verifies TLS against system trust or `LUCENT_TLS_CA`; it never skips certificate verification. A locally generated test certificate passed the HTTPS regression test, and an unknown certificate was rejected. No Docker runtime was available on the December 2 hardening machine, so this updated container/TLS combination still needs a real container rehearsal before use. The server's HTTPS path itself was exercised with Node and disposable certificates.

Do not apply the legacy Supabase setup/debug SQL. It contains demo access policies and is unrelated to local operation. No live backend changes are needed.
