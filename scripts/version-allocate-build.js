const { allocateBuildNumber, findNpmVersionFlag, syncVersionFiles } = require('./version-lib');

const args = process.argv.slice(2);
const npmVersionFlag = findNpmVersionFlag();
if (npmVersionFlag) {
  console.error(`npm consumed the ${npmVersionFlag.replace('npm_config_', '--').replaceAll('_', '-')} option before it reached version:allocate-build. Put script options after npm's -- separator.`);
  process.exit(2);
}
if (args.length > 0) {
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
    console.log('Allocate the next integer build number without changing the marketing version.');
    console.log('Usage: npm run version:allocate-build');
    process.exit(0);
  }
  console.error('version:allocate-build takes no arguments. Use --help for usage.');
  process.exit(2);
}

try {
  const manifest = allocateBuildNumber();
  syncVersionFiles({ manifest });
  console.log(`Allocated build ${manifest.buildNumber} for ${manifest.marketingVersion}.`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
