// Generates PNG icons for the PWA from public/favicon.svg. Run: pnpm --filter @stopscrolling/web icons
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const svg = readFileSync(new URL('../public/favicon.svg', import.meta.url));
const out = (n) => new URL(`../public/${n}`, import.meta.url).pathname;

const rounded = (size) =>
  sharp(svg, { density: 384 })
    .resize(size, size)
    .png()
    .toFile(out(`icon-${size}.png`));
await rounded(192);
await rounded(512);

// Maskable: full-bleed background, logo inside the central 80% safe zone.
const logo = await sharp(svg, { density: 384 })
  .resize(Math.round(512 * 0.62))
  .png()
  .toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#0f2a26' } })
  .composite([{ input: logo, gravity: 'center' }])
  .png()
  .toFile(out('icon-maskable-512.png'));

// iOS ignores transparency; give it an opaque square (iOS rounds the corners itself).
const ios = await sharp(svg, { density: 384 })
  .resize(Math.round(180 * 0.78))
  .png()
  .toBuffer();
await sharp({ create: { width: 180, height: 180, channels: 4, background: '#0f2a26' } })
  .composite([{ input: ios, gravity: 'center' }])
  .png()
  .toFile(out('apple-touch-icon.png'));
console.log('icons ok');
