import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const IGNORE_DIRS = new Set(['.git', 'node_modules', 'dist-cache', '.cache']);
const IMAGE_RE = /\.(png|jpe?g|gif|webp|avif|svg)$/i;
const MODERN_RE = /\.(webp|avif|svg)$/i;

function read(file) { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } }
function rel(root, file) { return path.relative(root, file).replaceAll(path.sep, '/'); }
function attr(tag, name) { return tag.match(new RegExp(`${name}\\s*=\\s*(["'])(.*?)\\1`, 'i'))?.[2] || ''; }
function hashFile(file) { try { return crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex'); } catch { return ''; } }
function formatBytes(n) { return n < 1024 ? `${n} B` : n < 1048576 ? `${(n/1024).toFixed(1)} KB` : `${(n/1048576).toFixed(1)} MB`; }

export function walkFiles(root, limit = 5000) {
  const out = [];
  const stack = [root];
  while (stack.length && out.length < limit) {
    const current = stack.pop();
    let entries = [];
    try { entries = fs.readdirSync(current, { withFileTypes: true }); } catch { continue; }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (!IGNORE_DIRS.has(entry.name)) stack.push(full);
      } else if (entry.isFile()) out.push(full);
    }
  }
  return out;
}

export function parseImageRefs(html) {
  const refs = [];
  for (const m of String(html).matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    refs.push({ src: attr(tag, 'src'), alt: attr(tag, 'alt'), width: attr(tag, 'width'), height: attr(tag, 'height'), loading: attr(tag, 'loading'), srcset: attr(tag, 'srcset') });
  }
  for (const m of String(html).matchAll(/<source\b[^>]*>/gi)) {
    const tag = m[0];
    const srcset = attr(tag, 'srcset');
    if (srcset) refs.push({ src: srcset.split(/\s|,/)[0], alt: 'source', width: 'source', height: 'source', loading: 'lazy', srcset });
  }
  return refs.filter(r => r.src);
}

function normalizeRef(src) {
  return String(src || '').split('?')[0].replace(/^\.\//, '').replace(/^\//, '');
}

export function auditImageAssets(rootDir, options = {}) {
  const profile = options.profile || 'basic';
  const root = path.resolve(rootDir || '.');
  const errors = [];
  const warnings = [];
  const notes = [];
  if (!fs.existsSync(root)) return { ok: false, profile, grade: 'F', score: 0, images: 0, referenced: 0, totalSize: 0, totalSizeHuman: '0 B', errors: ['Target directory does not exist.'], warnings, notes };

  const files = walkFiles(root);
  const images = files.filter(f => IMAGE_RE.test(f));
  const htmlFiles = files.filter(f => /\.(html|htm)$/i.test(f));
  const refs = htmlFiles.flatMap(f => parseImageRefs(read(f)).map(r => ({ ...r, file: rel(root, f) })));
  const refSet = new Set(refs.map(r => normalizeRef(r.src)));
  const totalSize = images.reduce((sum, f) => sum + (fs.statSync(f).size || 0), 0);
  const maxImage = profile === 'strict' ? 200 * 1024 : 500 * 1024;
  const maxTotal = profile === 'strict' ? 2 * 1024 * 1024 : 5 * 1024 * 1024;

  const oversized = images.filter(f => fs.statSync(f).size > maxImage).map(f => `${rel(root, f)} (${formatBytes(fs.statSync(f).size)})`);
  if (oversized.length) errors.push(`Oversized image assets: ${oversized.slice(0, 10).join(', ')}`);
  if (totalSize > maxTotal) warnings.push(`Total image size ${formatBytes(totalSize)} exceeds ${formatBytes(maxTotal)} ${profile} budget.`);

  const missingDimensions = refs.filter(r => /\.(png|jpe?g|webp|avif)$/i.test(r.src) && (!r.width || !r.height)).map(r => `${r.file}: ${r.src}`);
  if (missingDimensions.length) warnings.push(`Images missing width/height: ${missingDimensions.slice(0, 10).join(', ')}`);
  const missingLazy = refs.filter(r => !/hero|logo|above-the-fold/i.test(r.src) && r.loading.toLowerCase() !== 'lazy').map(r => `${r.file}: ${r.src}`);
  if (missingLazy.length) warnings.push(`Images missing loading="lazy": ${missingLazy.slice(0, 10).join(', ')}`);
  const missingAlt = refs.filter(r => r.alt === '').map(r => `${r.file}: ${r.src}`);
  if (missingAlt.length) warnings.push(`Images missing alt text: ${missingAlt.slice(0, 10).join(', ')}`);

  const rasterRefs = refs.filter(r => /\.(png|jpe?g)$/i.test(r.src));
  const hasModernSource = refs.some(r => /\.(webp|avif)/i.test(r.src) || /\.(webp|avif)/i.test(r.srcset));
  if (rasterRefs.length && !hasModernSource) warnings.push('Raster images are used without WebP/AVIF alternatives.');

  const unreferenced = images.map(f => rel(root, f)).filter(f => !refSet.has(f) && ![...refSet].some(r => r.endsWith(f) || f.endsWith(r)));
  if (unreferenced.length) notes.push(`Unreferenced image files: ${unreferenced.slice(0, 12).join(', ')}`);

  const byHash = new Map();
  for (const image of images) {
    const h = hashFile(image);
    if (h) byHash.set(h, [...(byHash.get(h) || []), rel(root, image)]);
  }
  for (const group of byHash.values()) if (group.length > 1) warnings.push(`Duplicate image bytes: ${group.join(', ')}`);

  if (profile === 'strict') {
    if (images.length === 0) warnings.push('Strict profile expects at least one image asset or explicit no-image site.');
    if (refs.length === 0 && htmlFiles.length) warnings.push('Strict profile found HTML but no image references.');
    if (refs.some(r => !r.srcset) && images.some(f => /\.(png|jpe?g|webp|avif)$/i.test(f))) notes.push('Consider responsive srcset for raster images.');
  }

  const score = Math.max(0, Math.min(100, 100 - errors.length * 20 - warnings.length * 6));
  const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';
  return { ok: errors.length === 0 && (!options.failOnWarning || warnings.length === 0), profile, grade, score, images: images.length, referenced: refs.length, totalSize, totalSizeHuman: formatBytes(totalSize), errors, warnings, notes };
}

export function formatReport(report, format = 'text') {
  if (format === 'json') return JSON.stringify(report, null, 2);
  if (format === 'markdown') return [
    '# Image Asset Doctor Report', '',
    `**Grade:** ${report.grade} (${report.score}/100)`,
    `**Images:** ${report.images}`,
    `**Referenced images:** ${report.referenced}`,
    `**Total size:** ${report.totalSizeHuman}`, '',
    '## Errors', ...(report.errors.length ? report.errors : ['None']).map(x => `- ${x}`), '',
    '## Warnings', ...(report.warnings.length ? report.warnings : ['None']).map(x => `- ${x}`), '',
    '## Notes', ...(report.notes.length ? report.notes : ['None']).map(x => `- ${x}`)
  ].join('\n');
  return [
    `Image Asset Doctor: ${report.errors.length ? 'needs work' : 'ok'}`,
    `Profile: ${report.profile}`,
    `Grade: ${report.grade}`,
    `Score: ${report.score}/100`,
    `Images: ${report.images}`,
    `Referenced images: ${report.referenced}`,
    `Total size: ${report.totalSizeHuman}`,
    `Errors: ${report.errors.length}`,
    ...report.errors.map(x => `  ✖ ${x}`),
    `Warnings: ${report.warnings.length}`,
    ...report.warnings.map(x => `  ⚠ ${x}`),
    ...report.notes.map(x => `  ℹ ${x}`)
  ].join('\n');
}
