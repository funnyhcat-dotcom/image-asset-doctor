# image-asset-doctor

[![CI](https://github.com/funnyhcat-dotcom/image-asset-doctor/actions/workflows/ci.yml/badge.svg)](https://github.com/funnyhcat-dotcom/image-asset-doctor/actions/workflows/ci.yml)
[![runtime](https://img.shields.io/badge/runtime-node%2018%2B-brightgreen)](https://nodejs.org/)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

`image-asset-doctor` is a zero-dependency CLI that audits static sites for image performance and hygiene.

It checks for practical image problems:

- oversized image assets
- total image budget
- missing `width` and `height`
- missing `loading="lazy"`
- missing alt text
- raster images without WebP/AVIF alternatives
- duplicate image bytes
- unreferenced image files
- responsive `srcset` suggestions in strict mode

## Quick start

```bash
npx image-asset-doctor ./dist --profile strict --fail-on-warning
```

Or from source:

```bash
npm install
npm run check
node bin/image-asset-doctor.js examples/good --profile strict
```

## CLI

```text
image-asset-doctor <site-dir> [options]

Options:
  --profile <basic|strict>       Audit profile (default: basic)
  --format <text|json|markdown>  Output format (default: text)
  --fail-on-error                Exit non-zero when errors are found
  --fail-on-warning              Exit non-zero on warnings or errors
```

## Why people use it

Images are often the heaviest part of a page. This tool gives a fast CI check for obvious image bloat and layout-shift mistakes before deployment.

## Exit codes

- `0`: audit completed and passed selected failure mode
- `1`: audit completed but failed `--fail-on-error` or `--fail-on-warning`
- `2`: invalid CLI usage or unreadable directory
