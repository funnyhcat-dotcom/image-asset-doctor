import test from 'node:test';
import assert from 'node:assert/strict';
import { auditImageAssets, formatReport, parseImageRefs, walkFiles } from '../src/index.js';

test('parses image refs', () => {
  const refs = parseImageRefs('<img src="a.jpg" alt="A" width="1" height="2" loading="lazy"><source srcset="a.webp 1x">');
  assert.equal(refs.length, 2);
  assert.equal(refs[0].src, 'a.jpg');
});

test('walks image files', () => {
  const files = walkFiles('examples/good');
  assert.ok(files.some(f => f.endsWith('hero.webp')));
});

test('passes strict good site', () => {
  const report = auditImageAssets('examples/good', { profile: 'strict', failOnWarning: true });
  assert.equal(report.ok, true);
  assert.equal(report.grade, 'A');
  assert.equal(report.images, 3);
});

test('fails bad site', () => {
  const report = auditImageAssets('examples/bad', { profile: 'basic' });
  assert.equal(report.ok, false);
  assert.match(report.errors.join('\n'), /Oversized/);
  assert.match(report.warnings.join('\n'), /missing width\/height/i);
  assert.match(report.warnings.join('\n'), /Duplicate image bytes/);
});

test('formats reports', () => {
  const report = auditImageAssets('examples/good');
  assert.doesNotThrow(() => JSON.parse(formatReport(report, 'json')));
  assert.match(formatReport(report, 'markdown'), /Image Asset Doctor Report/);
});
