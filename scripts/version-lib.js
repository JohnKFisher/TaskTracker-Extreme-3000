const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const VERSION_PATH = path.join(ROOT, 'version.json');
const PACKAGE_JSON_PATH = path.join(ROOT, 'package.json');
const PACKAGE_LOCK_PATH = path.join(ROOT, 'package-lock.json');
const CARGO_TOML_PATH = path.join(ROOT, 'src-tauri', 'Cargo.toml');
const TAURI_CONF_PATH = path.join(ROOT, 'src-tauri', 'tauri.conf.json');
const NPM_VERSION_FLAGS = [
  'npm_config_minor',
  'npm_config_major',
  'npm_config_patch',
  'npm_config_build',
  'npm_config_build_number',
  'npm_config_marketing_version',
];

function parseManifest(raw) {
  const parsed = JSON.parse(raw);
  const version = parsed.marketingVersion;
  const buildNumber = parsed.buildNumber;

  if (!/^\d+\.\d+\.\d+$/.test(version || '')) {
    throw new Error(`Invalid marketingVersion "${version}". Expected x.y.z.`);
  }

  if (!Number.isSafeInteger(buildNumber) || buildNumber < 1) {
    throw new Error(`Invalid buildNumber "${buildNumber}". Expected a positive integer.`);
  }

  return { marketingVersion: version, buildNumber };
}

function findNpmVersionFlag(environment = process.env) {
  return NPM_VERSION_FLAGS.find((name) => Object.hasOwn(environment, name));
}

function readVersionManifest(versionPath = VERSION_PATH) {
  return parseManifest(fs.readFileSync(versionPath, 'utf8'));
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function syncVersionFiles({
  root = ROOT,
  manifest = readVersionManifest(path.join(root, 'version.json')),
  checkOnly = false,
} = {}) {
  const packageJsonPath = path.join(root, 'package.json');
  const packageLockPath = path.join(root, 'package-lock.json');
  const cargoTomlPath = path.join(root, 'src-tauri', 'Cargo.toml');
  const tauriConfPath = path.join(root, 'src-tauri', 'tauri.conf.json');

  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  const packageLock = JSON.parse(fs.readFileSync(packageLockPath, 'utf8'));
  const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, 'utf8'));
  const cargoToml = fs.readFileSync(cargoTomlPath, 'utf8');

  const nextPackageJson = { ...packageJson, version: manifest.marketingVersion };
  const lockRoot = packageLock.packages && packageLock.packages[''];
  if (!lockRoot) {
    throw new Error('package-lock.json is missing its root package metadata. Regenerate it before syncing versions.');
  }
  const nextPackageLock = {
    ...packageLock,
    version: manifest.marketingVersion,
    packages: {
      ...packageLock.packages,
      '': { ...lockRoot, version: manifest.marketingVersion },
    },
  };
  const nextTauriConf = {
    ...tauriConf,
    version: manifest.marketingVersion,
    bundle: {
      ...tauriConf.bundle,
      macOS: {
        ...tauriConf.bundle?.macOS,
        bundleVersion: String(manifest.buildNumber),
      },
    },
  };
  const nextCargoToml = cargoToml.replace(
    /^version = ".*"$/m,
    `version = "${manifest.marketingVersion}"`,
  );

  const packageChanged = JSON.stringify(packageJson) !== JSON.stringify(nextPackageJson);
  const packageLockChanged = JSON.stringify(packageLock) !== JSON.stringify(nextPackageLock);
  const tauriChanged = JSON.stringify(tauriConf) !== JSON.stringify(nextTauriConf);
  const cargoChanged = cargoToml !== nextCargoToml;

  if (checkOnly) {
    if (packageChanged || packageLockChanged || tauriChanged || cargoChanged) {
      throw new Error('Versioned files are out of sync with version.json. Run npm run version:sync.');
    }
    return manifest;
  }

  if (packageChanged) writeJson(packageJsonPath, nextPackageJson);
  if (packageLockChanged) writeJson(packageLockPath, nextPackageLock);
  if (tauriChanged) writeJson(tauriConfPath, nextTauriConf);
  if (cargoChanged) fs.writeFileSync(cargoTomlPath, nextCargoToml);

  return manifest;
}

function bumpPatchVersion(currentVersion) {
  const [major, minor, patch] = currentVersion.split('.').map(Number);
  return `${major}.${minor}.${patch + 1}`;
}

function bumpManifest({
  root = ROOT,
  versionPath = path.join(root, 'version.json'),
} = {}) {
  const manifest = readVersionManifest(versionPath);
  const nextManifest = {
    marketingVersion: bumpPatchVersion(manifest.marketingVersion),
    buildNumber: manifest.buildNumber + 1,
  };
  writeJson(versionPath, nextManifest);
  return nextManifest;
}

function allocateBuildNumber({
  root = ROOT,
  versionPath = path.join(root, 'version.json'),
} = {}) {
  const manifest = readVersionManifest(versionPath);
  if (manifest.buildNumber >= Number.MAX_SAFE_INTEGER) {
    throw new Error('buildNumber cannot be incremented safely.');
  }
  const nextManifest = {
    marketingVersion: manifest.marketingVersion,
    buildNumber: manifest.buildNumber + 1,
  };
  writeJson(versionPath, nextManifest);
  return nextManifest;
}

module.exports = {
  ROOT,
  VERSION_PATH,
  PACKAGE_JSON_PATH,
  CARGO_TOML_PATH,
  TAURI_CONF_PATH,
  parseManifest,
  readVersionManifest,
  syncVersionFiles,
  bumpPatchVersion,
  bumpManifest,
  allocateBuildNumber,
  findNpmVersionFlag,
};
