#!/usr/bin/env node

const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PRODUCT_NAME = 'TaskTracker Extreme 3000';
const BUNDLE_ID = 'com.tasktracker.extreme3000';
const EVIDENCE_RELATIVE_PATH = 'Contents/Resources/SidelarkBuildEvidence.json';

function fail(message) {
  throw new Error(message);
}

function runFile(file, args, options = {}) {
  return execFileSync(file, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    ...options,
  }).trim();
}

function writeNewJson(filePath, value, mode = 0o600) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, { flag: 'wx', mode });
}

function captureSourceSnapshot() {
  const git = (args) => execFileSync('/usr/bin/git', ['-C', ROOT, ...args]);
  const commit = git(['rev-parse', 'HEAD']).toString('utf8').trim();
  const status = git(['status', '--porcelain=v1', '-z', '--untracked-files=all']);
  const trackedDiff = git(['diff', 'HEAD', '--binary', '--', '.']);
  const untrackedPaths = git(['ls-files', '--others', '--exclude-standard', '-z'])
    .toString('utf8')
    .split('\0')
    .filter(Boolean)
    .sort();
  const digest = crypto.createHash('sha256').update(commit).update('\0').update(status).update(trackedDiff);
  for (const relativePath of untrackedPaths) {
    const absolutePath = path.resolve(ROOT, relativePath);
    const relativeCheck = path.relative(ROOT, absolutePath);
    if (!relativeCheck || relativeCheck.startsWith(`..${path.sep}`) || path.isAbsolute(relativeCheck)) {
      fail(`Untracked source path escapes the repository: ${relativePath}`);
    }
    const fileInfo = fs.lstatSync(absolutePath);
    if (!fileInfo.isFile() || fileInfo.isSymbolicLink()) {
      fail(`Untracked build input must be a regular file: ${relativePath}`);
    }
    digest.update(relativePath).update('\0').update(String(fileInfo.mode & 0o777)).update('\0');
    digest.update(fs.readFileSync(absolutePath));
  }
  return {
    commit,
    dirty: status.length > 0,
    sha256: digest.digest('hex'),
  };
}

function findAppBundle(bundleRoot) {
  const matches = [];
  function visit(directory, depth) {
    if (depth > 5) return;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.isSymbolicLink()) continue;
      const fullPath = path.join(directory, entry.name);
      if (entry.name === `${PRODUCT_NAME}.app`) {
        matches.push(fullPath);
      } else {
        visit(fullPath, depth + 1);
      }
    }
  }
  if (fs.existsSync(bundleRoot)) visit(bundleRoot, 0);
  if (matches.length !== 1) {
    fail(`Expected one ${PRODUCT_NAME}.app under ${bundleRoot}; found ${matches.length}. Inspect the Tauri bundle output before continuing.`);
  }
  return matches[0];
}

function readPlistValue(plistPath, key) {
  return runFile('/usr/libexec/PlistBuddy', ['-c', `Print :${key}`, plistPath]);
}

function main() {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    console.log('Build a universal, unsigned TaskTracker Public .app for centralized signing.');
    console.log('Usage: npm run build:macos:public');
    return;
  }
  if (process.argv.length !== 2) fail('This fixed-purpose builder accepts no arguments. Use --help for usage.');
  if (process.platform !== 'darwin') fail('The Public macOS build must run on Cernan macOS.');

  const manifest = require('../version.json');
  require('./version-lib').syncVersionFiles({ checkOnly: true });
  const version = manifest.marketingVersion;
  const build = manifest.buildNumber;
  const outputRoot = path.join(os.homedir(), 'Development', 'Validation', `TaskTracker-Public-v${version}-build${build}`);
  const validationRoot = path.dirname(outputRoot);

  if (fs.existsSync(outputRoot)) {
    fail(`Refusing to reuse the existing build directory: ${outputRoot}. Allocate a new build number for another candidate.`);
  }
  if (!fs.existsSync(validationRoot) || !fs.statSync(validationRoot).isDirectory()) {
    fail(`The established validation output root is missing: ${validationRoot}`);
  }
  fs.accessSync(validationRoot, fs.constants.W_OK | fs.constants.X_OK);

  const rustup = path.join(os.homedir(), '.cargo', 'bin', 'rustup');
  const targets = runFile(rustup, ['target', 'list', '--installed']).split(/\s+/);
  if (!targets.includes('aarch64-apple-darwin') || !targets.includes('x86_64-apple-darwin')) {
    fail('Universal Rust targets are not both installed. Run: rustup target add aarch64-apple-darwin x86_64-apple-darwin');
  }

  const tauriCli = path.join(ROOT, 'node_modules', '@tauri-apps', 'cli', 'tauri.js');
  if (!fs.existsSync(tauriCli) || !fs.statSync(tauriCli).isFile()) fail('Tauri CLI is missing. Run npm ci from the repository root first.');

  const tauriConfigPath = path.join(ROOT, 'src-tauri', 'tauri.conf.json');
  const tauriConfig = JSON.parse(fs.readFileSync(tauriConfigPath, 'utf8'));
  const macConfig = tauriConfig.bundle && tauriConfig.bundle.macOS;
  if (!macConfig || macConfig.hardenedRuntime !== true || macConfig.entitlements !== null || macConfig.signingIdentity !== null) {
    fail('Tauri macOS config must explicitly require Hardened Runtime, declare no app entitlements, and leave identity selection to the central signer.');
  }
  const cargoToml = fs.readFileSync(path.join(ROOT, 'src-tauri', 'Cargo.toml'), 'utf8');
  if (/^tauri\s*=\s*\{[^\n]*\bdevtools\b/m.test(cargoToml)) {
    fail('The Public lane must not compile the Tauri devtools feature. Review the project feature policy before building.');
  }

  const publicConfig = structuredClone(tauriConfig);
  if (!Array.isArray(publicConfig.app?.windows) || publicConfig.app.windows.length === 0) {
    fail('Tauri config has no explicit app windows to lock down for the Public build.');
  }
  for (const windowConfig of publicConfig.app.windows) windowConfig.devtools = false;
  publicConfig.bundle.targets = ['app'];

  const sourceSnapshotBeforeBuild = captureSourceSnapshot();
  const temporaryConfigPath = path.join(ROOT, 'src-tauri', `.tauri-public-${process.pid}.json`);
  fs.writeFileSync(temporaryConfigPath, `${JSON.stringify(publicConfig, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
  try {
    // Exclusive directory creation reserves this build number before compilation and
    // prevents two invocations from compiling or publishing into the same candidate.
    fs.mkdirSync(outputRoot, { mode: 0o700 });
    const cargoBin = path.join(os.homedir(), '.cargo', 'bin');
    const buildEnv = {
      HOME: os.homedir(),
      PATH: [cargoBin, '/opt/homebrew/bin', '/usr/bin', '/bin', '/usr/sbin', '/sbin'].join(':'),
      RUSTUP_HOME: process.env.RUSTUP_HOME || path.join(os.homedir(), '.rustup'),
      CARGO_HOME: process.env.CARGO_HOME || path.join(os.homedir(), '.cargo'),
      TMPDIR: process.env.TMPDIR || os.tmpdir(),
      LANG: process.env.LANG || 'en_US.UTF-8',
    };
    for (const key of ['DEVELOPER_DIR', 'SDKROOT']) {
      if (process.env[key]) buildEnv[key] = process.env[key];
    }
    console.log(`Building ${PRODUCT_NAME} ${version} (${build}), universal Release app bundle, with Tauri signing disabled.`);
    const result = spawnSync(process.execPath, [
      tauriCli,
      'build',
      '--target',
      'universal-apple-darwin',
      '--bundles',
      'app',
      '--no-sign',
      '--config',
      temporaryConfigPath,
      '--',
      '--locked',
    ], { cwd: ROOT, env: buildEnv, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) fail(`Tauri Public build failed with exit code ${result.status}. Build ${build} remains allocated and must not be reused after a failed candidate.`);
  } finally {
    fs.rmSync(temporaryConfigPath, { force: true });
  }

  const sourceSnapshotAfterBuild = captureSourceSnapshot();
  if (sourceSnapshotAfterBuild.sha256 !== sourceSnapshotBeforeBuild.sha256) {
    fail('The repository source state changed during compilation. The reserved build number remains consumed; inspect the build output and allocate a new number before retrying.');
  }

  const bundleRoot = path.join(ROOT, 'src-tauri', 'target', 'universal-apple-darwin', 'release', 'bundle');
  const builtApp = findAppBundle(bundleRoot);
  const infoPlist = path.join(builtApp, 'Contents', 'Info.plist');
  const executableName = readPlistValue(infoPlist, 'CFBundleExecutable');
  if (!/^[A-Za-z0-9._-]+$/.test(executableName)) fail('CFBundleExecutable contains an unexpected path value.');
  const executablePath = path.join(builtApp, 'Contents', 'MacOS', executableName);
  if (readPlistValue(infoPlist, 'CFBundleIdentifier') !== BUNDLE_ID) fail('Built app bundle identifier does not match project policy.');
  if (readPlistValue(infoPlist, 'CFBundleShortVersionString') !== version) fail('Built app marketing version does not match version.json.');
  if (readPlistValue(infoPlist, 'CFBundleVersion') !== String(build)) fail('Built app CFBundleVersion does not match the allocated build number.');
  const architectures = runFile('/usr/bin/lipo', ['-archs', executablePath]).split(/\s+/).sort();
  if (JSON.stringify(architectures) !== JSON.stringify(['arm64', 'x86_64'])) {
    fail(`Expected universal arm64 and x86_64 executable; found: ${architectures.join(', ')}`);
  }

  for (const directory of ['Unsigned', 'Signed', 'Final', 'Packaging', 'Manifests', 'Evidence']) {
    fs.mkdirSync(path.join(outputRoot, directory), { recursive: true, mode: 0o700 });
  }
  const unsignedApp = path.join(outputRoot, 'Unsigned', `${PRODUCT_NAME}.app`);
  execFileSync('/usr/bin/ditto', [builtApp, unsignedApp], { stdio: 'inherit' });

  const attestation = {
    schema_version: 1,
    category: 'Public',
    bundle_identifier: BUNDLE_ID,
    marketing_version: version,
    build_number: String(build),
    development_features_enabled: false,
  };
  const attestationBytes = `${JSON.stringify(attestation, null, 2)}\n`;
  const attestationPath = path.join(unsignedApp, EVIDENCE_RELATIVE_PATH);
  fs.mkdirSync(path.dirname(attestationPath), { recursive: true });
  fs.writeFileSync(attestationPath, attestationBytes, { flag: 'wx', mode: 0o644 });
  const attestationSha256 = crypto.createHash('sha256').update(attestationBytes).digest('hex');

  const appPolicy = JSON.parse(fs.readFileSync(path.join(ROOT, 'distribution', 'public-app-verification.template.json'), 'utf8'));
  const dmgPolicy = JSON.parse(fs.readFileSync(path.join(ROOT, 'distribution', 'public-dmg-verification.template.json'), 'utf8'));
  for (const policy of [appPolicy, dmgPolicy]) {
    policy.expectations.marketing_version = version;
    policy.expectations.build_number = String(build);
    policy.expectations.development_features.attestation_sha256 = attestationSha256;
  }
  writeNewJson(path.join(outputRoot, 'Manifests', 'Public-App.json'), appPolicy);
  writeNewJson(path.join(outputRoot, 'Manifests', 'Public-DMG.json'), dmgPolicy);
  fs.copyFileSync(path.join(ROOT, 'distribution', 'macos-signing-plan.json'), path.join(outputRoot, 'Manifests', 'macos-signing-plan.json'), fs.constants.COPYFILE_EXCL);

  const record = {
    schema_version: 1,
    category: 'Public',
    application: PRODUCT_NAME,
    bundle_identifier: BUNDLE_ID,
    marketing_version: version,
    build_number: build,
    architectures,
    tauri_command: 'build --target universal-apple-darwin --bundles app --no-sign -- --locked',
    webview_devtools_enabled: false,
    project_development_features_enabled: false,
    feature_evidence_sha256: attestationSha256,
    source_commit: sourceSnapshotBeforeBuild.commit,
    source_tree_dirty: sourceSnapshotBeforeBuild.dirty,
    source_tree_sha256: sourceSnapshotBeforeBuild.sha256,
  };
  writeNewJson(path.join(outputRoot, 'Evidence', 'build-record.json'), record);

  console.log(`Unsigned app: ${unsignedApp}`);
  console.log(`Signing plan: ${path.join(outputRoot, 'Manifests', 'macos-signing-plan.json')}`);
  console.log(`App verification manifest: ${path.join(outputRoot, 'Manifests', 'Public-App.json')}`);
  console.log(`DMG verification manifest: ${path.join(outputRoot, 'Manifests', 'Public-DMG.json')}`);
  console.log(`Build record: ${path.join(outputRoot, 'Evidence', 'build-record.json')}`);
  console.log('This is an unsigned staging artifact. It is not a Public distribution until the centralized sign, notarize, staple, Gatekeeper, and verifier steps pass.');
}

try {
  main();
} catch (error) {
  console.error(`Public build failed: ${error.message}`);
  process.exitCode = 1;
}
