// Generates the image shown when the site is shared. Run: node scripts/make-og.mjs
// The words in og.svg are outlines of the sign's font, so no font has to be installed.
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const file = (name) => new URL(name, import.meta.url).pathname;

const logo = await sharp(readFileSync(file('../public/favicon.svg')), { density: 384 })
  .resize(62)
  .png()
  .toBuffer();
await sharp(readFileSync(file('og.svg')))
  .composite([{ input: logo, left: 90, top: 73 }])
  .png({ palette: true })
  .toFile(file('../public/og.png'));
