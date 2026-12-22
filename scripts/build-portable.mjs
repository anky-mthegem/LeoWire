import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const pkgPath = path.join(rootDir, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));

// Parse optional --rev <rev> CLI flag or LEOWIRE_REV env var, falling back to package.json version
const args = process.argv.slice(2);
let rev = process.env.LEOWIRE_REV || pkg.version || '1.0.0';
const revIdx = args.indexOf('--rev');
if (revIdx !== -1 && args[revIdx + 1]) {
  rev = args[revIdx + 1];
}

// Format local date as YYYYMMDD
const now = new Date();
const yyyy = String(now.getFullYear());
const mm = String(now.getMonth() + 1).padStart(2, '0');
const dd = String(now.getDate()).padStart(2, '0');
const dateStr = `${yyyy}${mm}${dd}`;

const artifactName = `LeoWire_v${rev}_${dateStr}.exe`;
const outputDir = `Portable/v${rev}`;

console.log(`[build:portable] Building ${artifactName} into ${outputDir}/...`);

execSync('npm run build', { stdio: 'inherit', cwd: rootDir });

execSync(
  `npx electron-builder --win portable --config.directories.output=${outputDir} --config.portable.artifactName=${artifactName}`,
  { stdio: 'inherit', cwd: rootDir }
);

console.log(`[build:portable] Done: ${outputDir}/${artifactName}`);
