import { Router } from 'express';
import { query } from '../../config/db.js';
import { ICONS, ensureIcons, iconPath } from './brand-icons.js';

const logoKey = async () => (await query('SELECT logo_image_key FROM platform_settings')).rows[0]?.logo_image_key ?? null;

// The green of "Ghar" and the cream page.
const WOOD = '#0f4a1c';
const CREAM = '#fffaf0';

/**
 * What a phone or computer needs to install the app. It comes from here rather than from the
 * build so that the icons follow the logo the admin uploads. `?v=` changes with each logo, which
 * is how an installed app notices that its icon has changed.
 */
function manifest(key) {
  const icon = (name) => (key ? `/api/v1/brand/${name}?v=${key}` : `/${name}`);
  return {
    id: '/',
    name: 'Gharse',
    short_name: 'Gharse',
    description: 'Pre-order home-cooked food from kitchens near you.',
    lang: 'en-IN',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    theme_color: WOOD,
    background_color: CREAM,
    categories: ['food', 'shopping'],
    icons: [
      { src: icon('icon-192.png'), sizes: '192x192', type: 'image/png' },
      { src: icon('icon-512.png'), sizes: '512x512', type: 'image/png' },
      { src: icon('icon-maskable-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [{ name: 'Explore food', url: '/browse' }],
  };
}

/** Public. Icons keep one address, so notifications, emails and the tab icon never need to know the logo. */
export const brandRouter = Router();

brandRouter.get('/manifest.webmanifest', async (req, res) => {
  res.set('Cache-Control', 'no-cache').type('application/manifest+json').send(JSON.stringify(manifest(await logoKey())));
});

brandRouter.get('/:name', async (req, res, next) => {
  const { name } = req.params;
  if (!Object.hasOwn(ICONS, name)) return next();
  const key = await logoKey();
  // A new logo shows within minutes; an icon asked for by its current ?v= never changes.
  res.set('Cache-Control', key && req.query.v === key ? 'public, max-age=31536000, immutable' : 'public, max-age=300');
  // Without an uploaded logo, the built-in icon that the website itself serves.
  const builtIn = () => res.set('Cache-Control', 'no-cache').redirect(302, `/${name}`);
  if (!key) return builtIn();
  try {
    await ensureIcons(key);
  } catch (error) {
    console.error('Could not make the app icons:', error.message);
    return builtIn();
  }
  res.type('png').sendFile(iconPath(key, name), (error) => {
    if (error && !res.headersSent) builtIn();
  });
});
