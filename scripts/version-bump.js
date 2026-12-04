const { bumpManifest, findNpmVersionFlag, syncVersionFiles } = require('./version-lib');

const args = process.argv.slice(2);
const npmVersionFlag = findNpmVersionFlag();
if (npmVersionFlag) {
  console.error(`npm consumed the ${npmVersionFlag.replace('npm_config_', '--').replaceAll('_', '-')} option before it reached version:bump. Put script options after npm's -- separator.`);
  process.exit(2);
}
if (args.length > 0) {
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
    console.log('Increment the patch marketing version and build number.');
    console.log('Usage: npm run version:bump');
    process.exit(0);
  }
  console.error('version:bump takes no arguments. Minor and major marketing-version changes are manual.');
  process.exit(2);
}

try {
  const manifest = bumpManifest();
  syncVersionFiles({ manifest });
  console.log(`Bumped version to ${manifest.marketingVersion} (${manifest.buildNumber}).`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
