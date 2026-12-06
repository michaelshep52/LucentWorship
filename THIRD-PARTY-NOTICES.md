# Third-party software

Lucent Worship application source is provided under the MIT license in LICENSE.
Dependencies retain their own licenses and notices. Desktop bundles include the
Electron runtime's LICENSE and LICENSES.chromium.html files; preserve those files
when redistributing a desktop build. Frontend dependency versions are recorded in
package-lock.json and their license files are available in the corresponding
packages. No copyrighted song material is included in the synthetic demo fixtures.

Source: https://github.com/michaelshep52/LucentWorship

The project owner selected MIT. No release was published as part of the local
packaging and verification work.

Offline Scripture uses the public-domain World English Bible Protestant VPL,
with exact publisher verse strings. See public/bibles/WEB-NOTICE.txt for provenance,
checksums and trademark conditions. No AI output is represented as Bible text.

The Apple Silicon assistant bundle uses Qwen2.5-1.5B-Instruct-GGUF (Q4_K_M),
Apache-2.0, revision 91cad51170dc346986eccefdc2dd33a9da36ead9, and official
llama.cpp b12909 macOS arm64 binaries (MIT and included dependency notices).
Installer resources/local-assistant contains the model license, runtime licenses
and a SHA-256 manifest. These components keep their original licenses; Lucent's
MIT license does not replace them. No external inference service is used.

## Native Cast helper

Lucent's helper includes the Go runtime under its BSD license and Chromium/Open Screen public Cast certificate anchors under the Chromium BSD license. Both notices accompany the helper. Network discovery uses the pinned MIT-licensed bonjour-service and its dependency notices. No Google Cast SDK or proprietary receiver firmware is redistributed; the sender controls the receiver's existing default media app. FFmpeg used by developer verification is not included in the application downloads.
