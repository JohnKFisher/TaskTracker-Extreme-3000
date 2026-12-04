# macOS Public build and distribution

Task Tracker supports an Internal lane and a Public lane. It currently has no separate developer-only product feature set or App Store build lane, so it does not produce a distinct Development edition. Internal work continues through `npm run dev` and `npm run build`; those outputs are not distribution-qualified.

The Public lane runs on Cernan and uses its centralized signing, notarization, and artifact verification services. The app is compiled as a universal Release bundle. Tauri signing and its DMG bundler are skipped; the centralized signing service signs the app, Apple notarizes and staples it, and the stapled app is packaged into a read-only UDZO image with an `/Applications` symlink. The image is then signed, notarized, stapled, and independently verified. Neither the staging app nor the intermediate image is a Public distribution artifact.

## Allocate and build

Allocate a build number before beginning a new candidate:

```sh
npm run version:allocate-build
npm run version:check
npm run test:version
```

This preserves the marketing version and increments the integer build number. A failed candidate consumes its number; allocate another number before retrying. `version.json` remains the source of truth. The sync/check scripts also maintain `package-lock.json` root metadata and Tauri's macOS `CFBundleVersion`. Version commands reject version flags that npm consumes before they reach the script. Forward help explicitly, for example `npm run version:allocate-build -- --help`.

Build the universal staging app on Cernan:

```sh
npm ci
npm run build:macos:public
```

The builder runs Tauri with `--target universal-apple-darwin --bundles app --no-sign` and Cargo's `--locked` mode, explicitly turns off WebView developer tools for the Public build, checks the app's name, bundle identifier, marketing version, build number, and both executable architectures, then copies the app under:

```text
~/Development/Validation/TaskTracker-Public-v<version>-build<build>/
```

It writes a build-specific Public feature attestation and two verifier manifests under `Manifests/`. The feature attestation records the Public category and disabled developer features, but does not independently prove source-level behavior. Review the Public build configuration and source diff as part of qualification. The builder does not sign, notarize, or publish the app.

## Sign and notarize the app

Use the generated path printed by the build command. These example shell variables resolve to the current version/build. The signing plan is fixed in the repository and contains no credentials.

```sh
VERSION=$(node -p "require('./version.json').marketingVersion")
BUILD=$(node -p "require('./version.json').buildNumber")
OUT="$HOME/Development/Validation/TaskTracker-Public-v${VERSION}-build${BUILD}"
SIGN="$HOME/Development/Tools/sidelark-signing/bin/sidelark-sign"
NOTARY="$HOME/Development/Tools/sidelark-signing/bin/sidelark-notarize"
VERIFY="$HOME/Development/Tools/sidelark-signing/bin/sidelark-verify"
APP_NAME="TaskTracker Extreme 3000"
UNSIGNED_APP="$OUT/Unsigned/${APP_NAME}.app"
SIGNED_APP="$OUT/Signed/${APP_NAME} v${VERSION} build${BUILD} signed.app"
FINAL_APP="$OUT/Final/${APP_NAME} v${VERSION} build${BUILD}.app"
PLAN="$OUT/Manifests/macos-signing-plan.json"

"$SIGN" submit --source "$UNSIGNED_APP" --output "$SIGNED_APP" --plan "$PLAN" --timeout 3660
```

Record the local signing request ID printed by the command. Signing is serial and bounded. If a client times out, resume with `sidelark-sign status REQUEST-ID`, `evidence REQUEST-ID`, and `fetch REQUEST-ID`; do not substitute ad hoc signing. The service verifies the pinned Developer ID identity, Team ID, Hardened Runtime, timestamp, entitlements, and strict nested signature before it publishes a result.

Submit the signed app to Apple, wait for actual acceptance, then finalize it:

```sh
"$NOTARY" submit --source "$SIGNED_APP" --output "$FINAL_APP" --timeout 1800
"$NOTARY" wait REQUEST-ID --timeout 1800 --interval 30
"$NOTARY" log REQUEST-ID
"$NOTARY" finalize REQUEST-ID --timeout 1500
```

Replace `REQUEST-ID` with the local request ID returned by `sidelark-notarize submit`. Finalization rechecks Apple's status and log, staples the app, and verifies the result. An upload or submission is not acceptance: continue only after Apple reports `Accepted` and `finalize` succeeds. If waiting times out, use `status`, `refresh`, and `wait` with the same request; preserve the signed app and both request/submission identifiers. Never resubmit an uncertain upload until Apple's history has been reconciled.

## Package, sign, and notarize the DMG

Once the stapled app passes its app verifier manifest, create the UDZO image:

```sh
npm run package:macos:public
```

The packager runs `sidelark-verify` on the stapled app before packaging, uses `ditto` to preserve bundle metadata, adds the existing drag-to-`/Applications` affordance, creates UDZO with `diskutil image create from`, and runs `hdiutil verify`. The output is an unsigned container under `Packaging/` and is not yet distribution-ready.

Sign the image through the centralized signer, submit that signed image to Apple, then finalize it separately:

```sh
UNSIGNED_DMG="$OUT/Packaging/${APP_NAME} v${VERSION} build${BUILD} unsigned.dmg"
SIGNED_DMG="$OUT/Signed/${APP_NAME} v${VERSION} build${BUILD} signed.dmg"
FINAL_DMG="$OUT/Final/${APP_NAME} v${VERSION} build${BUILD}.dmg"

"$SIGN" sign-dmg --source "$UNSIGNED_DMG" --output "$SIGNED_DMG" \
  --identifier com.tasktracker.extreme3000.diskimage --timeout 3660
"$NOTARY" submit --source "$SIGNED_DMG" --output "$FINAL_DMG" --timeout 1800
"$NOTARY" wait REQUEST-ID --timeout 1800 --interval 30
"$NOTARY" log REQUEST-ID
"$NOTARY" finalize REQUEST-ID --timeout 1500
```

Use the new local request ID printed for the DMG. Keep the app and DMG submissions separate: the shipped image and the app inside it each receive a notarization ticket.

## Final independent verification

Run the category verifier on both final artifacts. Each evidence file must be new; the verifier will refuse to overwrite it.

```sh
"$VERIFY" --manifest "$OUT/Manifests/Public-App.json" \
  --evidence "$OUT/Evidence/Final-App-verification.json" "$FINAL_APP"
"$VERIFY" --manifest "$OUT/Manifests/Public-DMG.json" \
  --evidence "$OUT/Evidence/Final-DMG-verification.json" "$FINAL_DMG"
```

The app checks cover bundle identity/version/build, universal architectures, the pinned Developer ID identity and Team ID, Hardened Runtime, secure timestamps, absence of unexpected entitlements or sandboxing, strict nested signatures, app stapling, and Gatekeeper assessment. The DMG checks additionally cover UDIF integrity, image signing/stapling/Gatekeeper assessment, and the expected enclosed app. A successful build or notarization request alone is not a pass. Save the two local request IDs, both Apple submission IDs, service evidence, and verifier JSON with the candidate. After all checks pass, the qualified app may be delivered to Homegrown Apps for normal owner runtime acceptance. Do not create a GitHub Release as part of this process.

The first Stage 6D build 49 record identifies commit `055ff1e` as its base and marks the working tree dirty; it also records that no pre-build source digest was captured. This limits exact source provenance for this candidate. The public builder now captures source-tree SHA-256 before and after compilation and refuses to continue if source changes during the build. The existing signed artifacts retain their recorded distribution qualification, but the missing initial digest cannot be reconstructed after the fact.

App Store verification is not part of this lane. If the project later gains developer-only application features or an App Store target, define and qualify those category-specific policies before shipping them.

## Homegrown Apps delivery and owner acceptance

TaskTracker startup may import legacy local files, write machine-local settings, read configured GCS settings, and access Desk365 credentials from the OS credential store. The owner accepts a qualified Public build through the normal Homegrown Apps workflow and their existing account/configuration. Build automation must not launch the app, alter production records or integrations, or require a separate macOS account.

The `/Applications/Homegrown Apps` item is a Finder alias to the Homegrown Apps folder in iCloud Drive. The published application keeps the stable filename `TaskTracker Extreme 3000.app`; version-specific app copies belong in retained build storage, not in Homegrown Apps.

Before replacing the published copy:

1. Confirm the current Homegrown Apps bundle is downloaded locally. If Finder offers **Download Now**, wait for it to finish.
2. In Finder, use **Copy** and **Paste** to preserve the existing `TaskTracker Extreme 3000.app` in the build 50 archive at `/Volumes/5TB External/Development/Builds/TaskTracker Extreme 3000/Public/v2.13.0-build50/Rollback/`. Do not drag the old app out of iCloud Drive; dragging can remove the original from iCloud on all devices.
3. Verify the rollback copy exists and has the same bundle identifier, marketing version, build number, and contents as the current Homegrown Apps copy. Record any pre-existing signature limitations. Keep the current published copy in place if the rollback copy cannot be preserved and checked.
4. Quit TaskTracker. Copy the qualified `Final/TaskTracker Extreme 3000 v2.13.0 build50.app` into Homegrown Apps, rename it to the stable `TaskTracker Extreme 3000.app`, and confirm Finder's replace prompt. Wait for iCloud to finish syncing the new app.
5. Run `sidelark-verify` on the installed stable path with the build 50 Public app manifest. Only then use the app normally to accept its runtime behavior.

If publication verification fails, restore the archived application bundle to the stable Homegrown Apps path and verify it there. This rolls back the application bundle only; shared tasks, notes, settings, and integration credentials have separate recovery boundaries. Never reset or migrate those stores as part of app rollback.

## Release and recovery boundaries

The existing GitHub Actions workflows are unchanged and remain available. A push to `main` that changes `version.json` triggers the release workflow; the commit containing this qualified build-only version update therefore uses GitHub's `[skip ci]` commit marker. That marker skips the push-triggered workflows for that commit, so local tests and full Cernan qualification are required before pushing it. Manual workflow dispatch remains available for the established hosted release process.

The centralized services keep Apple submission records and preserve signed inputs after recoverable failures. Use their `status`, `refresh`, `wait`, `log`, `history`, and `finalize` commands as documented in `~/Development/Tools/sidelark-signing/NOTARIZATION.md`. They use the named `sidelark-notarization` Keychain profile; do not put passwords, API keys, or credentials into shell arguments, scripts, request files, logs, or the repository. Signing-service restart and sleep/wake recovery remain Stage 9 deferred qualification items.
