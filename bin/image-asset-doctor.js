#!/usr/bin/env node
import { auditImageAssets, formatReport } from '../src/index.js';

const args = process.argv.slice(2);
function help() {
  console.log(`image-asset-doctor\n\nAudit static sites for image asset hygiene: oversized files, missing width/height, lazy loading, modern formats, duplicate assets, and unreferenced images.\n\nUsage:\n  image-asset-doctor <site-dir> [options]\n\nOptions:\n  --profile <basic|strict>       Audit profile (default: basic)\n  --format <text|json|markdown>  Output format (default: text)\n  --fail-on-error                Exit non-zero when errors are found\n  --fail-on-warning              Exit non-zero on warnings or errors\n  -h, --help                     Show help\n\nExample:\n  image-asset-doctor ./dist --profile strict --fail-on-warning`);
}
if (args.includes('-h') || args.includes('--help')) { help(); process.exit(0); }
let dir = args[0] || '.';
let profile = 'basic';
let format = 'text';
let failOnError = false;
let failOnWarning = false;
for (let i = args[0] ? 1 : 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--profile') profile = args[++i] || profile;
  else if (a === '--format') format = args[++i] || format;
  else if (a === '--fail-on-error') failOnError = true;
  else if (a === '--fail-on-warning') { failOnWarning = true; failOnError = true; }
  else { console.error(`Unknown option: ${a}`); process.exit(2); }
}
if (!['basic', 'strict'].includes(profile)) { console.error(`Invalid profile: ${profile}`); process.exit(2); }
if (!['text', 'json', 'markdown'].includes(format)) { console.error(`Invalid format: ${format}`); process.exit(2); }
try {
  const report = auditImageAssets(dir, { profile, failOnWarning });
  console.log(formatReport(report, format));
  if ((failOnWarning && (report.errors.length || report.warnings.length)) || (failOnError && report.errors.length)) process.exit(1);
} catch (error) {
  console.error(`image-asset-doctor: ${error.message}`);
  process.exit(2);
}
