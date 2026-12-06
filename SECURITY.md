# Security and safe operation

Lucent is a local-first presentation app. The current downloads are previews, not a security certification. Keep the operating system, browser and Lucent updated, and rehearse your exact display setup before a service.

## Your library and network

- Preparing and presenting locally needs no cloud account or internet connection. The desktop app serves its bundled files on loopback port 47831. In the secure-phone builds (Windows preview.3 onward and the Mac preview.2 checkpoint), optional phone control uses HTTPS on port 47833, with a public-certificate-only setup listener on 47832; keep phone access off when unused.
- Pair only trusted operators: a paired controller can read and change the shared library and control the live service. On the host, open **Connect devices → Paired controllers · manage access** to remove a lost or shared controller. Removal refuses its next request; it cannot erase copies already downloaded to that device.
- Give displays their **read-only display code**, never an operator pairing code. Lyrics and chords have separate capabilities. Preview and private notes are not published to receivers.
- Preview.2 requires HTTPS for native phone control and one-time device trust enrollment. Do not bypass certificate warnings: verify the setup certificate fingerprint against the host computer before trusting it. The native AirPlay media feed is a separate, scoped HTTP video endpoint; use a private network you control. A shared venue or guest network is not a trusted security boundary. Do not port-forward these ports. See [phone setup and AirPlay limits](docs/SECURE-PHONE-AND-AIRPLAY.md) or [HTTPS self-hosting](docs/SECURE-SELF-HOSTING.md).
- Pairing secrets are not passwords to share in bug reports. Paired identities persist until revoked, but the preview.2 secure network listener refuses older HTTP-era credentials and requires a fresh phone/display pairing; the host’s local access is retained. Closing the operator window may leave phone access running; use **Turn off phone access** or quit Lucent to stop it.

## Files, backups and AI

Saved content is kept in the operating system's app profile; it is **not encrypted at rest by Lucent**. Use a protected login and device disk encryption. Full profile backups also contain pairing information and must stay private. Service/library ZIP exports contain content and media; protect and inspect them before sharing.

Imports are inspected before restore, with file-name, duplicate-entry, decompression-size, document-depth and media-checksum limits. Browser ZIP inspection runs in a terminable worker. These safeguards reduce risk; do not import files from unknown sources. Full library restore requires an empty library, and service import creates a copy rather than silently overwriting saved services.

Song DOCX/PPTX imports are local text extraction in a separate worker with a 15-second deadline. Office ZIPs have compressed/expanded, entry-count, XML-size and nesting limits; selected parts require consistent headers and CRC checks. DTDs/entities, external relationship resolution, macros, notes and embedded files are excluded. Imported text is rendered as text, never HTML. Same-name song imports require an explicit destination, and replacing an occupied chart/deck is opt-in with revision conflict protection. No library content is sent to Google or an AI service by this import flow.

AI drafts need human review. The bundled model runs locally, cannot execute tools or control the operating system, and is refused during a live service. Its subprocess receives a restricted environment and an ephemeral private API-key file, not unrelated account credentials. Never treat AI-generated Scripture wording as an authoritative Bible translation; use offline verse lookup.

## Application safeguards

The desktop renderer is sandboxed with Node access disabled, isolated preload and restricted native controls. Output windows cannot invoke operator controls. External navigation, embedded pages, unapproved permissions, and arbitrary shell commands are blocked. The hub checks request hosts/origins, scopes display access, limits request sizes/concurrency and pairing attempts, hashes credentials, and permits host-side controller revocation. These controls do not protect a computer already compromised by malware or an authorized malicious operator.

GitHub update checks are optional. Updates open the fixed repository's release downloads; nothing installs automatically. Current desktop downloads are unsigned; do not disable operating-system security protections globally. Verify the repository and release checksums. No independent penetration test, notarization or universal wireless-receiver certification has been completed.

## Report a vulnerability

Do not publish tokens, private libraries, executable proof-of-concept archives or exploit details in a public issue. Use the repository's **Security → Report a vulnerability** if GitHub offers it. If private reporting is unavailable, open a minimal issue requesting a private contact without disclosing the exploit, and wait for a private channel. There is currently no guaranteed response time or supported-version maintenance promise.

The macOS AirPlay preview includes a native picker/encoder helper. Windows preview.4 includes the native Chromecast sender; the older fingerprint-only Cast experiment remains excluded. The sender uses a manufacturer-rooted certificate chain and fresh nonce bound to its short-lived TLS session before sending commands, remembers device identities, refuses audio-only/expired/mismatched/revoked credentials, and accepts no test-root override. A device-supplied revocation bundle is verified when present; this is not an online fresh-revocation guarantee. The local video endpoint on 47835 serves only random role-scoped media URLs to the assigned receiver IPs, with media-only CORS, never operator APIs. This video endpoint is HTTP; use a private network. Cast video is buffered and Google’s default receiver may need internet to launch. Physical receivers, simultaneous independent AirPlay routes, latency and failure/reconnect behavior still need verification before production use. See [hardening evidence](SECURITY-VERIFICATION-2026-12-02.md).
