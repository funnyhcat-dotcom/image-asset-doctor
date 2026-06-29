# Demo

```bash
node bin/image-asset-doctor.js examples/good --profile strict
node bin/image-asset-doctor.js examples/bad --fail-on-error
node bin/image-asset-doctor.js examples/good --format markdown
```

Use it after a static build to catch oversized images, missing dimensions, missing lazy loading, duplicate files, and missing modern formats.
