import { access, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { uploadDir } from '../../config/env.js';
import { trimClear } from '../../utils/image-store.js';

// The green of "Ghar", behind the logo on every app icon, as on the built-in ones.
const GREEN = '#0f4a1c';
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };
const dir = join(uploadDir, 'site');

/**
 * Every picture made from an uploaded logo. `share` is how much of the icon's width the logo
 * may use: a maskable icon is cut to a circle or other shape by the phone, so it keeps to the middle.
 */
export const ICONS = {
  'icon-192.png': { size: 192, share: 0.9 },
  'icon-512.png': { size: 512, share: 0.9 },
  'icon-maskable-512.png': { size: 512, share: 0.68 },
  'apple-touch-icon.png': { size: 180, share: 0.86 },
  // On the green top of every email: see-through, in the 160 × 103 box the email draws (twice as sharp).
  'email-logo.png': { width: 320, height: 206, share: 1, background: CLEAR },
};

const fileName = (key, name) => `${key}-${name}`;
export const iconPath = (key, name) => join(dir, fileName(key, name));

async function draw(logo, { size, width = size, height = size, share, background = GREEN }) {
  const fitted = await sharp(logo)
    .resize(Math.round(width * share), Math.round(height * share), { fit: 'inside' })
    .png()
    .toBuffer();
  return sharp({ create: { width, height, channels: 4, background } })
    .composite([{ input: fitted, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** Makes every icon for the logo saved under `key`. On a failure none are left behind. */
export async function saveIcons(key, buffer) {
  const logo = await trimClear(buffer);
  try {
    for (const [name, spec] of Object.entries(ICONS)) {
      await writeFile(iconPath(key, name), await draw(logo, spec));
    }
  } catch (error) {
    await removeIcons(key);
    throw error;
  }
}

export async function removeIcons(key) {
  await Promise.allSettled(Object.keys(ICONS).map((name) => rm(iconPath(key, name), { force: true })));
}

const making = new Map();
/**
 * A logo uploaded before the icons existed has none yet: they are made once from the saved logo,
 * the first time one is asked for. Two requests at once share the same work.
 */
export async function ensureIcons(key) {
  try {
    await Promise.all(Object.keys(ICONS).map((name) => access(iconPath(key, name))));
    return;
  } catch { /* Some are missing: make them. */ }
  if (!making.has(key)) {
    const job = readFile(join(dir, `${key}.webp`))
      .then((logo) => saveIcons(key, logo))
      .finally(() => making.delete(key));
    making.set(key, job);
  }
  await making.get(key);
}
