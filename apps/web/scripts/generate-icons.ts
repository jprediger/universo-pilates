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

/**
 * A square of the brand green with the mark centered, its longer side at `ratio`.
 * `rounded` cuts transparent rounded corners; leave it off where the platform applies its own mask.
 */
async function icon(file: string, size: number, ratio: number, rounded = false): Promise<void> {
  const inner = Math.round(size * ratio);
  const resized = await sharp(Buffer.from(mark), { density: 1200 })
    .resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: BACKGROUND } })
    .composite([
      { input: resized, gravity: 'center' },
      ...(rounded ? [{ input: roundedMask(size), blend: 'dest-in' as const }] : []),
    ])
    .png()
    .toFile(`${OUT}${file}`);
}

function roundedMask(size: number): Buffer {
  const r = Math.round(size * 0.22);
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}"/></svg>`,
  );
}

// Browser tab and desktop installs show these as-is, so they carry their own rounded corners.
await icon('pwa-192.png', 192, 0.6, true);
await icon('pwa-512.png', 512, 0.6, true);
// Maskable: the mark must stay inside the 80% safe-zone circle (a 50% square fits).
await icon('pwa-maskable-512.png', 512, 0.5);
// iOS rounds the touch icon itself and fills transparency with black, so it stays full-bleed.
await icon('apple-touch-icon.png', 180, 0.6);
await icon('favicon.png', 48, 0.7, true);
