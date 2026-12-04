const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {
  parseManifest,
  syncVersionFiles,
  bumpManifest,
  allocateBuildNumber,
} = require('../scripts/version-lib');

function createFixtureRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tasktracker-version-'));
  fs.mkdirSync(path.join(root, 'src-tauri'), { recursive: true });

  fs.writeFileSync(
    path.join(root, 'version.json'),
    `${JSON.stringify({ marketingVersion: '2.0.0', buildNumber: 4 }, null, 2)}\n`,
  );
  fs.writeFileSync(
    path.join(root, 'package.json'),
    `${JSON.stringify({ name: 'fixture', version: '1.0.0' }, null, 2)}\n`,
  );
  fs.writeFileSync(
    path.join(root, 'package-lock.json'),
    `${JSON.stringify({
      name: 'fixture',
      version: '1.0.0',
      lockfileVersion: 3,
      requires: true,
      packages: {
        '': { name: 'fixture', version: '1.0.0', devDependencies: {} },
      },
    }, null, 2)}\n`,
  );
  fs.writeFileSync(
    path.join(root, 'src-tauri', 'tauri.conf.json'),
    `${JSON.stringify({ version: '1.0.0', bundle: { macOS: { bundleVersion: '1.0.0' } } }, null, 2)}\n`,
  );
  fs.writeFileSync(
    path.join(root, 'src-tauri', 'Cargo.toml'),
    '[package]\nname = "fixture"\nversion = "1.0.0"\nedition = "2021"\n',
  );

  return root;
}

function createVersionCliFixtureRoot() {
  const root = createFixtureRoot();
  const scriptsPath = path.join(root, 'scripts');
  fs.mkdirSync(scriptsPath);
  for (const filename of ['version-lib.js', 'version-allocate-build.js', 'version-bump.js']) {
    fs.copyFileSync(path.join(__dirname, '..', 'scripts', filename), path.join(scriptsPath, filename));
  }
  const packagePath = path.join(root, 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  packageJson.scripts = {
    'version:allocate-build': 'node scripts/version-allocate-build.js',
    'version:bump': 'node scripts/version-bump.js',
  };
  fs.writeFileSync(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`);
  return root;
}

test('parseManifest validates version schema', () => {
  assert.deepEqual(
    parseManifest('{"marketingVersion":"2.0.0","buildNumber":4}'),
    { marketingVersion: '2.0.0', buildNumber: 4 },
  );
  assert.throws(() => parseManifest('{"marketingVersion":"2.0","buildNumber":4}'));
  assert.throws(() => parseManifest('{"marketingVersion":"2.0.0","buildNumber":0}'));
});

test('syncVersionFiles updates tracked version fields', () => {
  const root = createFixtureRoot();
  syncVersionFiles({ root });

  const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const packageLock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
  const tauriConf = JSON.parse(fs.readFileSync(path.join(root, 'src-tauri', 'tauri.conf.json'), 'utf8'));
  const cargoToml = fs.readFileSync(path.join(root, 'src-tauri', 'Cargo.toml'), 'utf8');

  assert.equal(packageJson.version, '2.0.0');
  assert.equal(packageLock.version, '2.0.0');
  assert.equal(packageLock.packages[''].version, '2.0.0');
  assert.equal(tauriConf.version, '2.0.0');
  assert.equal(tauriConf.bundle.macOS.bundleVersion, '4');
  assert.match(cargoToml, /^version = "2.0.0"$/m);
});

test('syncVersionFiles check mode fails when files drift', () => {
  const root = createFixtureRoot();
  assert.throws(
    () => syncVersionFiles({ root, checkOnly: true }),
    /out of sync/,
  );
});

test('syncVersionFiles check mode detects a stale embedded macOS build number', () => {
  const root = createFixtureRoot();
  syncVersionFiles({ root });
  const configPath = path.join(root, 'src-tauri', 'tauri.conf.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  config.bundle.macOS.bundleVersion = '2.0.0';
  fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);

  assert.throws(() => syncVersionFiles({ root, checkOnly: true }), /out of sync/);
});

test('bumpManifest increments patch version and build number', () => {
  const root = createFixtureRoot();
  const nextManifest = bumpManifest({ root });

  assert.deepEqual(nextManifest, {
    marketingVersion: '2.0.1',
    buildNumber: 5,
  });

  const saved = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
  assert.deepEqual(saved, nextManifest);
});

test('allocateBuildNumber advances only the build and syncs the embedded macOS build version', () => {
  const root = createFixtureRoot();
  const nextManifest = allocateBuildNumber({ root });
  syncVersionFiles({ root, manifest: nextManifest });

  assert.deepEqual(nextManifest, {
    marketingVersion: '2.0.0',
    buildNumber: 5,
  });

  const saved = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
  const tauriConf = JSON.parse(fs.readFileSync(path.join(root, 'src-tauri', 'tauri.conf.json'), 'utf8'));
  assert.deepEqual(saved, nextManifest);
  assert.equal(tauriConf.version, '2.0.0');
  assert.equal(tauriConf.bundle.macOS.bundleVersion, '5');
});

test('version commands show help and reject unknown arguments without mutating the manifest', () => {
  const root = createVersionCliFixtureRoot();
  const versionPath = path.join(root, 'version.json');
  const originalManifest = fs.readFileSync(versionPath);

  for (const filename of ['version-allocate-build.js', 'version-bump.js']) {
    const commandPath = path.join(root, 'scripts', filename);
    const help = spawnSync(process.execPath, [commandPath, '--help'], { cwd: root, encoding: 'utf8' });
    assert.equal(help.status, 0, `${filename} --help should succeed`);
    assert.match(help.stdout, /Usage:/);
    assert.deepEqual(fs.readFileSync(versionPath), originalManifest);

    const invalid = spawnSync(process.execPath, [commandPath, '--minor'], { cwd: root, encoding: 'utf8' });
    assert.equal(invalid.status, 2, `${filename} should reject unsupported arguments`);
    assert.match(invalid.stderr, /takes no arguments/);
    assert.deepEqual(fs.readFileSync(versionPath), originalManifest);
  }
});

test('npm-consumed marketing-version flags do not silently allocate or bump a build', () => {
  const root = createVersionCliFixtureRoot();
  const versionPath = path.join(root, 'version.json');
  const originalManifest = fs.readFileSync(versionPath);

  for (const script of ['version:allocate-build', 'version:bump']) {
    const result = spawnSync('npm', ['run', script, '--minor'], { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, 2, `${script} should reject npm-consumed --minor`);
    assert.match(result.stderr, /npm consumed the --minor option/);
    assert.deepEqual(fs.readFileSync(versionPath), originalManifest);
  }
});
