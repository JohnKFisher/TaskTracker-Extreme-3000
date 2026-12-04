#!/usr/bin/env node

const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PRODUCT_NAME = 'TaskTracker Extreme 3000';
const BUNDLE_ID = 'com.tasktracker.extreme3000';
const VERIFY = path.join(os.homedir(), 'Development', 'Tools', 'sidelark-signing', 'bin', 'sidelark-verify');

function fail(message) {
  throw new Error(message);
}

function run(file, args) {
  const result = spawnSync(file, args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) fail(`${path.basename(file)} failed with exit code ${result.status}.`);
}

function parsePlistValue(plistPath, key) {
  const result = spawnSync('/usr/libexec/PlistBuddy', ['-c', `Print :${key}`, plistPath], { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) fail(`Could not read ${key} from the app Info.plist.`);
  return result.stdout.trim();
}

function main() {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    console.log('Verify and package the notarized Public app as a read-only UDZO DMG.');
    console.log('Usage: npm run package:macos:public');
    return;
  }
  if (process.argv.length !== 2) fail('This fixed-purpose packager accepts no arguments. Use --help for usage.');
  if (process.platform !== 'darwin') fail('Public macOS packaging must run on Cernan macOS.');
  const manifest = require('../version.json');
  const buildRoot = path.join(os.homedir(), 'Development', 'Validation', `TaskTracker-Public-v${manifest.marketingVersion}-build${manifest.buildNumber}`);
  const appPath = path.join(buildRoot, 'Final', `${PRODUCT_NAME} v${manifest.marketingVersion} build${manifest.buildNumber}.app`);
  const appManifest = path.join(buildRoot, 'Manifests', 'Public-App.json');
  const appEvidence = path.join(buildRoot, 'Evidence', `App-packaging-precheck-${Date.now()}.json`);
  const outputDmg = path.join(buildRoot, 'Packaging', `${PRODUCT_NAME} v${manifest.marketingVersion} build${manifest.buildNumber} unsigned.dmg`);
  const parent = path.dirname(outputDmg);

  if (!fs.existsSync(appPath) || !fs.lstatSync(appPath).isDirectory() || fs.lstatSync(appPath).isSymbolicLink()) {
    fail(`The expected notarized app does not exist as a real directory: ${appPath}`);
  }
  if (!fs.existsSync(parent) || !fs.statSync(parent).isDirectory()) fail(`Build output directory is missing: ${parent}`);
  if (fs.existsSync(outputDmg)) fail(`Refusing to overwrite an existing disk image: ${outputDmg}`);
  if (fs.existsSync(appEvidence)) fail(`Refusing to overwrite existing verifier evidence: ${appEvidence}`);

  const plistPath = path.join(appPath, 'Contents', 'Info.plist');
  if (parsePlistValue(plistPath, 'CFBundleIdentifier') !== BUNDLE_ID) fail('The app bundle identifier does not match project policy.');
  if (parsePlistValue(plistPath, 'CFBundleShortVersionString') !== manifest.marketingVersion) fail('The app marketing version does not match version.json.');
  if (parsePlistValue(plistPath, 'CFBundleVersion') !== String(manifest.buildNumber)) fail('The app build number does not match version.json.');

  run(VERIFY, ['--manifest', appManifest, '--evidence', appEvidence, appPath]);

  const temporaryRoot = fs.mkdtempSync(path.join(parent, '.tasktracker-dmg-'));
  const staging = path.join(temporaryRoot, 'Product');
  const temporaryImage = path.join(temporaryRoot, 'TaskTracker.dmg');
  try {
    fs.mkdirSync(staging, { mode: 0o700 });
    run('/usr/bin/ditto', [appPath, path.join(staging, `${PRODUCT_NAME}.app`)]);
    fs.symlinkSync('/Applications', path.join(staging, 'Applications'));
    run('/usr/sbin/diskutil', [
      'image',
      'create',
      'from',
      '--format',
      'UDZO',
      '--volumeName',
      PRODUCT_NAME,
      staging,
      temporaryImage,
    ]);
    run('/usr/bin/hdiutil', ['verify', temporaryImage]);
    fs.linkSync(temporaryImage, outputDmg);
  } finally {
    fs.rmSync(temporaryRoot, { recursive: true, force: true });
  }
  console.log(`Verified app packaged in read-only UDZO DMG: ${outputDmg}`);
  console.log('The image is not a distribution artifact until the central Developer ID image signature, notarization, stapling, Gatekeeper, and DMG verifier checks pass.');
}

try {
  main();
} catch (error) {
  console.error(`Public DMG packaging failed: ${error.message}`);
  process.exitCode = 1;
}
