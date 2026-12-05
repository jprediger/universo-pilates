// Generates the PWA icons and favicon into public/ from docs/brand/logo-mark.svg.
// Run: pnpm --filter web icons
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const SOURCE = fileURLToPath(new URL('../../../docs/brand/logo-mark.svg', import.meta.url));
const OUT = fileURLToPath(new URL('../public/', import.meta.url));
// App icon colors (docs/brand/logo-reference.png, square icon): forest green background,
// white U, light sage leaf.
const BACKGROUND = '#294a34';
const FILLS: Record<string, string> = { '#294A34': '#ffffff', '#748C6A': '#ced4c4' };

const source = await readFile(SOURCE, 'utf8');
const mark = source.replace(/fill="(#[0-9A-Fa-f]{6})"/g, (_match, color: string) => {
  const fill = FILLS[color];
  if (!fill) {
    throw new Error(`Unexpected fill ${color} in ${SOURCE}`);
  }
  return `fill="${fill}"`;
});
if (mark === source) {
  throw new Error(`No fills recolored in ${SOURCE}`);
}

/** A full-bleed square of the brand green with the mark centered, its longer side at `ratio`. */
async function icon(file: string, size: number, ratio: number): Promise<void> {
  const inner = Math.round(size * ratio);
  const resized = await sharp(Buffer.from(mark), { density: 1200 })
    .resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: BACKGROUND } })
    .composite([{ input: resized, gravity: 'center' }])
    .png()
    .toFile(`${OUT}${file}`);
}

await icon('pwa-192.png', 192, 0.6);
await icon('pwa-512.png', 512, 0.6);
// Maskable: the mark must stay inside the 80% safe-zone circle (a 50% square fits).
await icon('pwa-maskable-512.png', 512, 0.5);
await icon('apple-touch-icon.png', 180, 0.6);
await icon('favicon.png', 48, 0.7);
