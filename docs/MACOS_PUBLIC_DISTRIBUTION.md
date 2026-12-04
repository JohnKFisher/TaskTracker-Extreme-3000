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

The app checks cover bundle identity/version/build, universal architectures, the pinned Developer ID identity and Team ID, Hardened Runtime, secure timestamps, absence of unexpected entitlements or sandboxing, strict nested signatures, app stapling, and Gatekeeper assessment. The DMG checks additionally cover UDIF integrity, image signing/stapling/Gatekeeper assessment, and the expected enclosed app. A successful build or notarization request alone is not a pass. Save the two local request IDs, both Apple submission IDs, service evidence, and verifier JSON with the candidate. Do not move an artifact into Homegrown Apps or create a GitHub Release until the owner accepts it.

The first Stage 6D build 49 record identifies commit `055ff1e` as its base and marks the working tree dirty; it also records that no pre-build source digest was captured. This limits exact source provenance for this candidate. The public builder now captures source-tree SHA-256 before and after compilation and refuses to continue if source changes during the build. The existing signed artifacts retain their recorded distribution qualification, but the missing initial digest cannot be reconstructed after the fact.

App Store verification is not part of this lane. If the project later gains developer-only application features or an App Store target, define and qualify those category-specific policies before shipping them.

## Data-safe owner testing

TaskTracker startup may import legacy local files, write machine-local settings, read configured GCS settings, and access Desk365 credentials from the OS credential store. Do not launch a candidate under the owner's production account for smoke testing. The retained candidate directory is private to the owner account, so create a uniquely named temporary handoff directory in `/Users/Shared` and copy only the final DMG before switching accounts. Run this from the repository root in the owner's account:

```sh
set -e
VERSION=$(node -p "require('./version.json').marketingVersion")
BUILD=$(node -p "require('./version.json').buildNumber")
OUT="$HOME/Development/Validation/TaskTracker-Public-v${VERSION}-build${BUILD}"
FINAL_DMG="$OUT/Final/TaskTracker Extreme 3000 v${VERSION} build${BUILD}.dmg"
HANDOFF_DIR=$(/usr/bin/mktemp -d "/Users/Shared/TaskTracker-Public-${VERSION}-${BUILD}.XXXXXX")
TEST_DMG="$HANDOFF_DIR/TaskTracker Extreme 3000 v${VERSION} build${BUILD}.dmg"
/usr/bin/ditto "$FINAL_DMG" "$TEST_DMG"
/bin/chmod 0644 "$TEST_DMG"
/bin/chmod 0711 "$HANDOFF_DIR"
printf 'Temporary DMG: %s\nTemporary handoff directory: %s\n' "$TEST_DMG" "$HANDOFF_DIR"
```

The handoff directory starts private while the copy is made. Its final `0711` mode lets the separate account traverse to the exact DMG path without listing the directory. In a separate local macOS account with no sync folder, GCS key/bucket, or Desk365 credential, open the printed DMG path in Finder. Create that account's Applications folder in Terminal with `mkdir -p "$HOME/Applications"`, then drag the app into this home-folder location. Do not use the image's `/Applications` shortcut or install into system `/Applications`. Verify About/version, create synthetic tasks and notes, change local preferences, quit/reopen, and confirm those synthetic values persist. Do not point this account at production shared data or integrations.

After testing, return to the owner's account and remove only the exact temporary handoff directory printed above. Check the assigned path before running the command:

```sh
/bin/rm -rf "/Users/Shared/TaskTracker-Public-VERSION-BUILD.RANDOM"
```

Replace the example with the exact `Temporary handoff directory` path printed by the first command; do not use a wildcard.

## Release and recovery boundaries

The existing GitHub Actions workflows are unchanged and remain available. A push to `main` that changes `version.json` triggers the release workflow; the commit containing this qualified build-only version update therefore uses GitHub's `[skip ci]` commit marker. That marker skips the push-triggered workflows for that commit, so local tests and full Cernan qualification are required before pushing it. Manual workflow dispatch remains available for the established hosted release process.

The centralized services keep Apple submission records and preserve signed inputs after recoverable failures. Use their `status`, `refresh`, `wait`, `log`, `history`, and `finalize` commands as documented in `~/Development/Tools/sidelark-signing/NOTARIZATION.md`. They use the named `sidelark-notarization` Keychain profile; do not put passwords, API keys, or credentials into shell arguments, scripts, request files, logs, or the repository. Signing-service restart and sleep/wake recovery remain Stage 9 deferred qualification items.
