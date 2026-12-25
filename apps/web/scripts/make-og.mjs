// Generates the image shown when the site is shared. Run: node scripts/make-og.mjs
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const file = (name) => new URL(`../public/${name}`, import.meta.url).pathname;
const text = (y, size, weight, fill, value) =>
  `<text x="90" y="${y}" font-family="Helvetica, Arial, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}">${value}</text>`;
const card = (x, y, turn, fill) =>
  `<rect x="${x}" y="${y}" width="250" height="375" rx="26" fill="${fill}" transform="rotate(${turn} ${x + 125} ${y + 187})"/>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ff3d5a"/><stop offset="1" stop-color="#ff8a3d"/></linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#0b0b10"/>
  ${card(800, 125, -9, '#21212c')}
  ${card(850, 125, 7, 'url(#g)')}
  <path transform="translate(910 255) scale(5.4)" fill="#0b0b10" d="M12 21C5 15 2 11.500 2 7.500 2 4.500 4.300 2.500 7 2.500c2 0 3.900 1.100 5 3 1.100-1.900 3-3 5-3 2.700 0 5 2 5 5 0 4-3 7.500-10 13.500z"/>
  ${text(210, 34, 700, '#ff8a3d', 'Stop Scrolling')}
  ${text(300, 72, 800, '#f5f5f7', 'Dejá de scrollear.')}
  ${text(384, 72, 800, '#f5f5f7', 'Mirá algo bueno.')}
  ${text(456, 32, 400, '#9a9aa8', 'Deslizá 10 películas y te recomendamos una.')}
</svg>`;

const logo = await sharp(readFileSync(file('favicon.svg')), { density: 384 })
  .resize(64)
  .png()
  .toBuffer();
await sharp(Buffer.from(svg))
  .composite([{ input: logo, left: 90, top: 90 }])
  .png()
  .toFile(file('og.png'));
