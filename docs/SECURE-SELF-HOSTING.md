# A trusted HTTPS hub

The desktop hub can run offline. Current native builds use HTTPS for phone and browser-display control, with one-time trust enrollment; their AirPlay/Chromecast media feeds are separately scoped HTTP endpoints. From preview.13, a Docker LAN hub must also use TLS or an explicitly trusted HTTPS reverse proxy. Plaintext LAN commands are refused. The default loopback-only Docker launch still works across its local bridge; keep its port publication on loopback. HTTPS self-hosting protects transport; this does not make an internet-facing deployment reviewed or supported.

The container supports these settings:

| Setting | Purpose |
| --- | --- |
| `PORT=8080` | Internal listen port |
| `LUCENT_ALLOWED_HOSTS=lucent.example.org:8443` | Exact browser-facing host and port; comma-separated if needed |
| `LUCENT_TLS_CERT=/run/lucent-tls/fullchain.pem` | PEM certificate chain |
| `LUCENT_TLS_KEY=/run/lucent-tls/privkey.pem` | PEM private key; both TLS settings are required |
| `LUCENT_TLS_CA=/run/lucent-tls/ca.pem` | Optional CA file for the container's verified HTTPS health check |
| `LUCENT_DATA_DIR=/data` | Persistent hub storage |
| `LUCENT_TRUSTED_PROXY_IPS=172.18.0.3` | Optional exact IPs of your HTTPS reverse proxy; no wildcards, hostnames or CIDR ranges |

Use a certificate valid for the hostname your devices open, issued by an authority those devices trust. Mount the certificate directory read-only and make the private key readable only by the required container identity. Never commit private keys. Do not bypass certificate warnings or disable certificate validation. A private CA requires deliberate trust enrollment on each device; that has not been automated by Lucent.

Start with the repository's `compose.yaml`, which runs as a non-root user, drops capabilities, denies privilege escalation, uses a read-only application filesystem, and publishes on loopback by default. For a direct TLS listener, add the environment settings above and a read-only certificate volume in a local Compose override; publish the required host port on the intended private interface. Set the exact browser-facing hostname/port in `LUCENT_ALLOWED_HOSTS`. Keep credentials, certificate files and local overrides outside source control. Do not use `*` for a public deployment.

The health check verifies TLS against system trust or `LUCENT_TLS_CA`; it never skips certificate verification. A locally generated test certificate passed the HTTPS regression test, and an unknown certificate was rejected. No Docker runtime was available on the December 2 hardening machine, so this updated container/TLS combination still needs a real container rehearsal before use. The server's HTTPS path itself was exercised with Node and disposable certificates.

With a reverse proxy, firewall the backend so clients can reach it only through that proxy. Configure the proxy to replace `X-Forwarded-Proto` with exactly `https` for its verified HTTPS listener, and list only that proxy's actual source IP in `LUCENT_TRUSTED_PROXY_IPS`. Lucent ignores spoofed forwarding headers from other addresses and rejects ambiguous values. Do not trust an entire subnet. TLS-issued pairings have the same secure credential generation as native phone access; older HTTP pairings require fresh pairing. Existing local content remains intact.

Do not apply the legacy Supabase setup/debug SQL. It contains demo access policies and is unrelated to local operation. No live backend changes are needed.
