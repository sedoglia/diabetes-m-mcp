/**
 * Creates a GitHub release with the MCPB bundle
 *
 * Prerequisites:
 * - GitHub CLI (gh) must be installed and authenticated
 * - MCPB bundle must be created first (npm run bundle)
 *
 * Usage:
 *   npm run release
 */

import { existsSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');

// Read package.json for version
const packageJson = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf-8'));
const version = packageJson.version;
const tag = `v${version}`;
const bundleName = `diabetes-m-mcp-v${version}`;

const releasesDir = join(rootDir, 'releases');
const bundleFile = join(releasesDir, `${bundleName}.mcpb`);
const hashFile = `${bundleFile}.sha256`;
const sbomFile = join(releasesDir, `${bundleName}.cdx.json`);

console.log(`Preparing GitHub release: ${tag}`);

// Verify bundle exists
if (!existsSync(bundleFile)) {
  console.error(`Bundle not found: ${bundleFile}`);
  console.error('Run "npm run bundle" first');
  process.exit(1);
}

if (!existsSync(hashFile)) {
  console.error(`Hash file not found: ${hashFile}`);
  process.exit(1);
}

if (!existsSync(sbomFile)) {
  console.error(`SBOM not found: ${sbomFile}`);
  console.error('Run "npm run bundle" first');
  process.exit(1);
}

// Read hash for release notes
const hashContent = readFileSync(hashFile, 'utf-8').trim();
const hash = hashContent.split(' ')[0];

// Release notes
const releaseNotes = `# Diabetes:M MCP Server ${tag}

## Installation

### Option 1: Download MCPB Bundle
1. Download \`${bundleName}.mcpb\` from this release
2. Verify SHA256: \`${hash}\`
3. Extract and follow README instructions

### Option 2: Clone repository
\`\`\`bash
git clone https://github.com/sedoglia/diabetes-m-mcp.git
cd diabetes-m-mcp
npm install
npm run build
\`\`\`

## What's New in ${tag}

Correctness release: fixes wrong figures in the glucose, insulin and health report analyses. Updating is recommended. Logbook data, averages and total daily doses were not affected. No new tools or parameters.

### Fixed
- **Hypo/hyperglycemia risk levels, warnings and the low-glucose text** compared the number of readings with percentage thresholds. With many readings the risk was overstated, with few it was understated. They now use the share of readings.
- **Bolus/basal ratio** counted correction boluses twice, so both percentages came out too low.
- **Report trend** was inverted: an estimated HbA1c better than 7% was shown as "worsening". The trend now compares time in range with a longer period (7 vs 30 days, 30 vs 90) and is "not available" for today and 90 days.
- Estimated HbA1c is no longer described as "prediabetes" or "normal range", which do not apply to diagnosed diabetes.

### Changed
- The health report's hypoglycemia warning now considers all readings below 70 mg/dL (limit 4%), as the glucose statistics already did, instead of only those below 54 mg/dL. **It can appear more often than before.**

These analyses are informational and do not replace medical advice: talk to your diabetes care team before changing your treatment.

## SHA256 Checksums
\`\`\`
${hashContent}
\`\`\`

## SBOM
\`${bundleName}.cdx.json\` is the CycloneDX 1.6 Software Bill of Materials of this bundle: every package shipped in \`node_modules\`, with version, license, PURL and registry tarball hash. Feed it to a vulnerability scanner (e.g. \`grype sbom:${bundleName}.cdx.json\`, or upload it to OWASP Dependency-Track) to audit the release.

## Requirements
- Node.js >= 18.0.0
- Claude Desktop
- Diabetes:M account

## Documentation
- [README (Italian)](https://github.com/sedoglia/diabetes-m-mcp/blob/main/README.md)
- [README (English)](https://github.com/sedoglia/diabetes-m-mcp/blob/main/README_EN.md)
`;

// Check if gh CLI is available
try {
  execSync('gh --version', { stdio: 'pipe' });
} catch {
  console.error('GitHub CLI (gh) not found. Please install it from https://cli.github.com/');
  console.log('\nAlternatively, create the release manually on GitHub:');
  console.log(`1. Go to https://github.com/sedoglia/diabetes-m-mcp/releases/new`);
  console.log(`2. Tag: ${tag}`);
  console.log(`3. Upload: ${bundleFile}`);
  console.log(`4. Upload: ${hashFile}`);
  console.log(`5. Upload: ${sbomFile}`);
  process.exit(0);
}

// Check if tag already exists
try {
  execSync(`git tag -l "${tag}"`, { cwd: rootDir, stdio: 'pipe' });
  const existingTag = execSync(`git tag -l "${tag}"`, { cwd: rootDir, encoding: 'utf-8' }).trim();
  if (existingTag === tag) {
    console.log(`Tag ${tag} already exists. Deleting...`);
    execSync(`git tag -d "${tag}"`, { cwd: rootDir, stdio: 'inherit' });
    try {
      execSync(`git push origin :refs/tags/${tag}`, { cwd: rootDir, stdio: 'pipe' });
    } catch {
      // Remote tag might not exist
    }
  }
} catch {
  // Tag doesn't exist, that's fine
}

// Create release
console.log(`\nCreating GitHub release ${tag}...`);
try {
  // Write release notes to temp file
  const notesFile = join(releasesDir, 'release-notes.md');
  const { writeFileSync } = await import('fs');
  writeFileSync(notesFile, releaseNotes);

  // Create release with gh CLI
  execSync(
    `gh release create "${tag}" "${bundleFile}" "${hashFile}" "${sbomFile}" --title "Diabetes:M MCP Server ${tag}" --notes-file "${notesFile}"`,
    { cwd: rootDir, stdio: 'inherit' }
  );

  console.log(`\nRelease ${tag} created successfully!`);
  console.log(`View at: https://github.com/sedoglia/diabetes-m-mcp/releases/tag/${tag}`);

} catch (error) {
  console.error('Error creating release:', error.message);
  console.log('\nYou can create the release manually on GitHub.');
  process.exit(1);
}
