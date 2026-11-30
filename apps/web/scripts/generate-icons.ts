// Generates the PWA icons and favicon into public/. Run: pnpm --filter web icons
// shortcut: crops the low-res reference image (glyph ~90px, so large icons are soft); point
// SOURCE at the owner's SVG and drop the crop when it arrives.
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const SOURCE = fileURLToPath(new URL('../../../docs/brand/logo-reference.png', import.meta.url));
const OUT = fileURLToPath(new URL('../public/', import.meta.url));
// The "U" glyph of the square app icon (right side of the reference), with a small margin.
const GLYPH = { left: 731, top: 61, width: 99, height: 99 };
// Forest green, the app icon background (same as --primary in light theme).
const BACKGROUND = '#294a34';

const glyph = await sharp(SOURCE).extract(GLYPH).png().toBuffer();

/** A full-bleed square of the brand green with the glyph centered at `ratio` of its size. */
async function icon(file: string, size: number, ratio: number): Promise<void> {
  const inner = Math.round(size * ratio);
  const resized = await sharp(glyph).resize(inner, inner).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: BACKGROUND } })
    .composite([{ input: resized, gravity: 'center' }])
    .png()
    .toFile(`${OUT}${file}`);
}

await icon('pwa-192.png', 192, 0.62);
await icon('pwa-512.png', 512, 0.62);
// Maskable: the glyph must stay inside the 80% safe-zone circle (a 50% square fits).
await icon('pwa-maskable-512.png', 512, 0.5);
await icon('apple-touch-icon.png', 180, 0.62);
await icon('favicon.png', 48, 0.7);
