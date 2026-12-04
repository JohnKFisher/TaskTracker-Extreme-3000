# TaskTracker Extreme 3000 — Public build 50 qualification

## Result

TaskTracker Extreme 3000 **2.13.0 (build 50)** passed the centralized macOS Public distribution checks. The app is universal (`arm64`, `x86_64`), Developer ID signed, hardened, timestamped, accepted by Apple notarization, stapled, fully strictly verified, and accepted by Gatekeeper. The UDZO DMG and its enclosed app passed the corresponding checks. The permanent archive and publication staging copy retain this full strict qualification. After Finder replacement in Homegrown Apps, the delivered app gained outer-bundle `com.apple.FinderInfo`; it is accepted for private delivery only with the documented metadata warning and all other checks passing. The owner reports normal launch and operation on Jemison. No rebuild or re-sign was performed for this delivery-policy qualification.

## Source and build provenance

- Source commit: `c7b5c2fb25ca5b47254f7c301170b60e6e75f57f`
- Source working tree: clean before build; builder confirmed pre-build and post-build SHA-256 values matched.
- Source tree SHA-256: `fca705152a04f309a8c86b0b40a0355b523db7feef23301608dae85362226038`
- Marketing version/build: `2.13.0` / `50`; `CFBundleVersion` is `50`.
- Command: `tauri build --target universal-apple-darwin --bundles app --no-sign -- --locked`
- Host: Cernan, arm64, macOS 27.2.1 (26B131)
- Toolchain: Node 26.13.1, npm 11.20.0, Tauri CLI 2.10.1, rustc/cargo 1.100.1, Xcode 27.2 (27B52)
- Locked Rust targets: `aarch64-apple-darwin`, `x86_64-apple-darwin`
- Dependency input hashes and the full machine-readable toolchain record are in `Evidence/toolchain-provenance.json`.

## Automated checks

- `npm run version:check`: passed at 2.13.0 (50).
- `npm run test:version`: 8 passed.
- `cd src-tauri && cargo test --locked`: 43 passed; two pre-existing dead-code warnings were emitted by unit-test compilation.
- The public builder confirmed the application bundle identity, marketing version, build number, and universal executable architectures. Tauri WebView developer tools were disabled. The feature attestation is bound to the signed app; as the verifier states, it does not itself prove source-level feature exclusion or runtime behavior.

## Signing and notarization evidence

| Artifact | Local signing request | Local notarization request | Apple submission | Result |
|---|---|---|---|---|
| App | `1d3ad3a9-46e7-48e8-8c1c-06a072a0dd2c` | `00240cfd-6bf5-4d43-8e20-a3bf810a538e` | `f6ee3b99-d58d-49a2-ae7f-490dbea95995` | Accepted; zero Apple log issues; stapled |
| DMG | `841814f7-685a-492a-8a9c-12da944df311` | `cc767e3b-77c8-4739-83dc-fa300d75d136` | `bd752349-0049-422b-be5e-524f1303c45c` | Accepted; zero Apple log issues; stapled |

Both app slices have the approved Developer ID Application identity and Team ID, Hardened Runtime, secure timestamps, strict signature integrity, and the expected empty entitlements/sandbox policy. The DMG is Developer ID signed with a secure timestamp and strict verification. Its inner app is verified recursively from a read-only mounted copy, which was detached after inspection.

## Retained candidate and verification records

The original retained candidate is under:

```text
~/Development/Validation/TaskTracker-Public-v2.13.0-build50/
```

- Versioned final app: `Final/TaskTracker Extreme 3000 v2.13.0 build50.app`
- Stable-name, separately verified delivery copy: `Publication/TaskTracker Extreme 3000.app`
- Final DMG: `Final/TaskTracker Extreme 3000 v2.13.0 build50.dmg`
- DMG SHA-256: `6223f0e45cb555490ec480dd38b9c35c08d8aeab0d31f786f785bc96880d1285`
- App verification: `Evidence/Final-App-verification.json`
- Stable-name app verification: `Evidence/Publication-App-verification.json`
- DMG verification: `Evidence/Final-DMG-verification.json`
- Per-component signing evidence: `Evidence/Signing-App-properties.json`, `Evidence/Signing-DMG-properties.json`
- Apple acceptance/status and zero-issue processing logs: `Evidence/Notarization-App-status.json`, `Evidence/Notarization-App-Apple-log.json`, `Evidence/Notarization-DMG-status.json`, `Evidence/Notarization-DMG-Apple-log.json`
- Build record: `Evidence/build-record.json`
- Toolchain and locked-input provenance: `Evidence/toolchain-provenance.json`

The original app, publication staging copy, and DMG passed full strict verification with local checks passed. The Homegrown Apps delivered copy is assessed under the private-delivery exception below; its report does not claim full strict verification passed. Project-specific developer-feature semantics remain a separate source/build evidence gate and are not represented as proven by the artifact verifier.

## Homegrown Apps delivery qualification

The permanent archive is `/Volumes/5TB External/Development/Builds/TaskTracker-Public-v2.13.0-build50`. Its archived app and DMG retain full strict verification. The archived `Publication/TaskTracker Extreme 3000.app` copy contains no detected FinderInfo or ResourceFork attributes. After Finder replaced the stable Homegrown Apps app and iCloud synchronized it, the delivered app had `com.apple.FinderInfo` on the outer bundle. Removing it from the delivered bundle with `xattr` in Cernan's graphical Terminal failed with `Operation not permitted`; the production app was left unmodified by this investigation.

On Cernan, the delivered app passed standard recursive signature verification, strict symlink verification, Developer ID identity, architecture, entitlements, Hardened Runtime, timestamps, stapled-notarization validation, Gatekeeper, and Apple `syspolicy_check distribution` (all pre-distribution checks passed). Full strict verification of the original delivered bundle fails on its outer-bundle FinderInfo. With `--private-homegrown-apps-delivery`, verifier version 1.1 additionally inspects bundle metadata, rejects resource forks, AppleDouble sidecars, and nested FinderInfo, proves equivalence across SHA-256 content, tree, symlinks, modes, ownership, filesystem flags, ACLs, and extended attributes except outer FinderInfo, and requires full strict plus per-Mach-O strict and pinned-identity verification of the private copy. The recorded outcome is `accepted_with_delivery_metadata_warning`, exit `0`; the original strict failure remains visible and is not described as a strict pass. Cernan verifier 1.1 evidence is retained in `~/Development/Validation/HomegrownAppsDeliveryPolicy-20261204-21ae6eki/homegrown_delivery_warning_final3.json`.

The owner qualified the delivered app on Jemison: it launches and operates normally; recursive signature verification, strict symlink verification, expected signing properties, Apple distribution pre-checks, notarization, and Gatekeeper pass; full strict verification reports the same outer FinderInfo condition. The current centralized verifier was not rerun on Jemison, so this is owner-provided evidence, not a new verifier report.

### Disposable Finder and iCloud transfer probe

On Cernan, two disposable nested-code apps were Developer ID signed through the central signing service (requests `9633a14b-9616-4f03-acbc-cd64158827c6` and `ca8df954-34ee-402a-92d3-ca2689a19c57`). They were not notarized and are not distribution qualification artifacts. Their signed sources had no detected extended attributes and passed full strict verification. A Finder copy to local `Development/Validation` and a local `ditto` control had no detected FinderInfo and passed full strict verification.

Finder Copy/Paste of the first app into Homegrown Apps showed an active iCloud upload. While upload was active, FinderInfo appeared on the outer app, nested XPC service, and versioned framework; `com.apple.fileprovider.fpfs#P` was also present on those bundle directories. The Finder status later changed to Kept Downloaded, and the metadata remained. Strict verification failed on the nested XPC FinderInfo. Replacing it in Finder with the second signed version (2.0, build 2) reproduced the same metadata and strict failure. The disposable app was removed from Homegrown Apps after capture; it was not launched.

This comparison implicates the iCloud/File Provider destination transaction, since Finder's local copy stayed clean, but it does not isolate Finder's coordinated write from local File Provider processing or remote synchronization. It also does not qualify delivery on Jemison. The build 50 exception is specific to its observed outer-bundle-only FinderInfo; it does not imply every app package will qualify. The central verifier correctly rejects this nested-metadata case.

Continue using Homegrown Apps as the convenient direct-launch destination. Keep full strict verification for original build artifacts, permanent archives, signing/notarization, and official external distribution. The metadata warning is only for the synchronized private delivery copy. Future macOS releases could enforce this restriction differently; requalify on Cernan and Jemison after OS updates. Reliable automated replacement and permanent artifact retention remain under investigation. Local installation from synchronized distribution artifacts is a contingency if direct launch becomes unreliable, not an implemented architecture.

The archived previous app is a binary rollback only. Earlier builds may discard the 2.13.0 Short-Term notes field when they save; preserve and review that data before opening it with an older build if build 50 has been used.

No GitHub Release was created. The Dependabot alerts are tracked as a separate deferred review item in `WHERE_WE_STAND.md`.
