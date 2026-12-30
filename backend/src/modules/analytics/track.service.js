import { withTransaction } from '../../config/db.js';

// Robots and test browsers are not people, so they are not counted.
const ROBOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i;

export const isRobot = (userAgent = '') => !userAgent || ROBOT.test(userAgent);

export function deviceOf(userAgent = '') {
  if (/android/i.test(userAgent)) return 'ANDROID';
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'IPHONE';
  if (/windows|macintosh|linux|cros/i.test(userAgent)) return 'COMPUTER';
  return 'OTHER';
}

export function browserOf(userAgent = '') {
  const found = [
    [/edg(a|ios)?\//i, 'Edge'], [/samsungbrowser/i, 'Samsung Internet'], [/opr\/|opera/i, 'Opera'],
    [/firefox|fxios/i, 'Firefox'], [/crios|chrome/i, 'Chrome'], [/safari/i, 'Safari'],
  ].find(([pattern]) => pattern.test(userAgent));
  return found?.[1] ?? 'Other';
}

const SOURCES = [
  [/whatsapp|wa\.me/, 'WHATSAPP'], [/google/, 'GOOGLE'], [/instagram|^ig$/, 'INSTAGRAM'],
  [/facebook|^fb$|fb\.com|fb\.me/, 'FACEBOOK'],
];
/** `utm` is the link's utm_source; `referrer` is the other site the visitor came from, if any. */
export function sourceOf({ utm, referrer } = {}) {
  let text = utm?.toLowerCase();
  if (!text && referrer) {
    try { text = new URL(referrer).hostname.toLowerCase(); } catch { text = ''; }
  }
  if (!text) return 'DIRECT';
  return SOURCES.find(([pattern]) => pattern.test(text))?.[1] ?? 'OTHER';
}

/** Ids and numbers in a path become ":id", so "/food/12" and "/food/13" count as one page. */
export const cleanPath = (path) =>
  path.split(/[?#]/)[0].split('/')
    .map((part) => (/^\d+$/.test(part) || /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(part) ? ':id' : part))
    .join('/').slice(0, 200) || '/';

/**
 * Saves what one browser did. The first call makes the visitor; later calls update when it was
 * last seen and which account it uses. The first time it is seen opened from the home-screen
 * icon counts as an install too, because iPhones never say when the app is added. With no events
 * it only links the browser to its account.
 */
export async function track({ visitorId, source, events }, { userAgent, userId }) {
  await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO visitors (id, user_id, device, browser, source) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE SET last_seen_at = now(), user_id = COALESCE(EXCLUDED.user_id, visitors.user_id)
       RETURNING installed_at`,
      [visitorId, userId ?? null, deviceOf(userAgent), browserOf(userAgent), sourceOf(source)],
    );
    let installed = Boolean(rows[0].installed_at);
    const saved = [];
    for (const event of events) {
      if (event.kind === 'INSTALL' || (event.inApp && !installed)) {
        if (installed) continue;
        installed = true;
        saved.push({ kind: 'INSTALL', path: null, inApp: event.inApp });
        if (event.kind === 'INSTALL') continue;
      }
      saved.push({ kind: event.kind, path: event.path ? cleanPath(event.path) : null, inApp: event.inApp });
    }
    if (installed && !rows[0].installed_at) {
      await client.query('UPDATE visitors SET installed_at = now() WHERE id = $1', [visitorId]);
    }
    if (saved.length) {
      await client.query(
        `INSERT INTO visitor_events (visitor_id, kind, path, in_app)
         SELECT $1, * FROM unnest($2::text[], $3::text[], $4::boolean[])`,
        [visitorId, saved.map((e) => e.kind), saved.map((e) => e.path), saved.map((e) => e.inApp)],
      );
    }
  });
}
