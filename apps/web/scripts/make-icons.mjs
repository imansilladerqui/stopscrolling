// Generates the PNG icons of the PWA (from public/favicon.svg) and of the mobile app. Run: pnpm --filter @stopscrolling/web icons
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
// The mobile app draws its icons from images: an SVG library would only be for these three.
const mobile = (name) => new URL(`../../mobile/assets/icons/${name}.png`, import.meta.url).pathname;
const shapes = {
  heart:
    '<path fill="#fff" d="M12 21C5 15 2 11.5 2 7.5 2 4.5 4.3 2.5 7 2.5c2 0 3.9 1.1 5 3 1.1-1.9 3-3 5-3 2.7 0 5 2 5 5 0 4-3 7.5-10 13.5z"/>',
  cross: '<path stroke="#fff" stroke-width="3" stroke-linecap="round" d="M5 5l14 14M19 5L5 19"/>',
};
for (const [name, shape] of Object.entries(shapes)) {
  const drawing = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96">${shape}</svg>`;
  await sharp(Buffer.from(drawing)).png().toFile(mobile(name));
}
await sharp(svg, { density: 384 }).resize(96).png().toFile(mobile('logo'));
console.log('icons ok');
