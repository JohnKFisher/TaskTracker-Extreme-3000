# TaskTracker Extreme 3000 — Public build 50 qualification

## Result

TaskTracker Extreme 3000 **2.13.0 (build 50)** passed the centralized macOS Public distribution checks. The app is universal (`arm64`, `x86_64`), Developer ID signed, hardened, timestamped, accepted by Apple notarization, stapled, strictly verified, and accepted by Gatekeeper. The UDZO DMG and its enclosed app passed the corresponding checks. The app was not launched by the build process; normal-use owner acceptance remains pending delivery to Homegrown Apps.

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

The current retained candidate is under:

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

All three verifier runs exited successfully with local checks passed. The remaining verifier gates are owner runtime acceptance and project-specific developer-feature semantics. Those checks require normal owner use and project evidence; they are not represented as passed here.

## Delivery status and owner actions

The remote shell could not list the external Builds directory (`Operation not permitted`) and could not access the Homegrown Apps iCloud folder. No privacy settings were changed. The `/Applications/Homegrown Apps` item is a Finder alias to `~/Library/Mobile Documents/com~apple~CloudDocs/Homegrown Apps`.

The artifacts have **not yet been copied to permanent external Builds storage**, and the Homegrown Apps copy has **not yet been replaced**. Complete these operations in Finder:

1. Copy the entire `~/Development/Validation/TaskTracker-Public-v2.13.0-build50/` folder into `/Volumes/5TB External/Development/Builds/`, preserving the folder name. In Cernan's graphical Terminal, verify the copied app and DMG and compare the DMG checksum:

   ```sh
   ARCHIVE="/Volumes/5TB External/Development/Builds/TaskTracker-Public-v2.13.0-build50"
   VERIFY="$HOME/Development/Tools/sidelark-signing/bin/sidelark-verify"
   "$VERIFY" --manifest "$ARCHIVE/Manifests/Public-App.json" \
     --evidence "$ARCHIVE/Evidence/Permanent-App-verification.json" \
     "$ARCHIVE/Final/TaskTracker Extreme 3000 v2.13.0 build50.app"
   "$VERIFY" --manifest "$ARCHIVE/Manifests/Public-DMG.json" \
     --evidence "$ARCHIVE/Evidence/Permanent-DMG-verification.json" \
     "$ARCHIVE/Final/TaskTracker Extreme 3000 v2.13.0 build50.dmg"
   /usr/bin/shasum -a 256 "$ARCHIVE/Final/TaskTracker Extreme 3000 v2.13.0 build50.dmg"
   ```

   The expected DMG checksum is `6223f0e45cb555490ec480dd38b9c35c08d8aeab0d31f786f785bc96880d1285`. Retain all manifests, request evidence, and verifier JSON with it.
2. Open `/Applications/Homegrown Apps` in Finder. If the current application is cloud-only, use **Download Now** and wait for it to finish.
3. Create `Rollback/` in the archived build folder. In Finder, **Copy** and **Paste** the current `TaskTracker Extreme 3000.app` from Homegrown Apps into that folder. Do not drag it out of iCloud Drive: Apple documents that dragging an item to another folder copies it locally and removes it from iCloud on all devices. Verify the archived app's bundle ID, version, build, and signature state before replacing the published copy.
4. Quit TaskTracker. Copy the already-verified `Publication/TaskTracker Extreme 3000.app` to Homegrown Apps and confirm Finder's replace prompt. This keeps the stable filename and leaves no version-specific app copy in Homegrown Apps. Wait for iCloud to finish syncing.
5. In Cernan's graphical Terminal, if its existing file access permits, verify the installed stable path with the archived `Manifests/Public-App.json` and write new evidence to `Evidence/Homegrown-Apps-verification.json`:

   ```sh
   ARCHIVE="/Volumes/5TB External/Development/Builds/TaskTracker-Public-v2.13.0-build50"
   PUBLISHED="$HOME/Library/Mobile Documents/com~apple~CloudDocs/Homegrown Apps/TaskTracker Extreme 3000.app"
   "$HOME/Development/Tools/sidelark-signing/bin/sidelark-verify" \
     --manifest "$ARCHIVE/Manifests/Public-App.json" \
     --evidence "$ARCHIVE/Evidence/Homegrown-Apps-verification.json" \
     "$PUBLISHED"
   ```

   Do not grant Full Disk Access to work around a denial.
6. Accept runtime behavior through normal use with the owner's existing account and configuration. No separate account is required. The build process did not access or modify production data or integrations.

The archived previous app is a binary rollback only. Earlier builds may discard the 2.13.0 Short-Term notes field when they save; preserve and review that data before opening it with an older build if build 50 has been used.

No GitHub Release was created. The Dependabot alerts are tracked as a separate deferred review item in `WHERE_WE_STAND.md`.
