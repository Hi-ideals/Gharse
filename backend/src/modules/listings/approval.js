import { env } from '../../config/env.js';
import { formatDate, formatPaise } from '../../utils/format.js';
import { render } from '../email/layout.js';
import { queueEmail } from '../email/mailer.js';
import { notifyAdmins } from '../notifications/notifications.service.js';
import { CONTENT_FIELDS, liveContent, workingContent, workingImages } from './listings.repository.js';

/**
 * How food waits for the admin. See migrations/021_food_approval.sql for the rules.
 * Every function here runs inside the caller's transaction, with the listing locked.
 */

/** Food the admin has to look at: sent in and never approved, or approved food with changes sent in. */
export const WAITING = `l.status NOT IN ('REMOVED', 'BULK')
  AND ((l.approval = 'PENDING' AND l.submitted_at IS NOT NULL) OR l.changes_status = 'PENDING')`;

export const MAX_IMAGES = 5;

export async function readImages(client, listingId) {
  const { rows } = await client.query(
    `SELECT id, file_key, state, file_hash, upload_hash FROM listing_images
     WHERE listing_id = $1 ORDER BY position, created_at`,
    [listingId],
  );
  return rows;
}

const same = (a, b) => String(a ?? '') === String(b ?? '');

/** The content fields in `wanted` that differ from the approved version. */
export function changedContent(row, wanted) {
  const live = liveContent(row);
  return Object.fromEntries(Object.keys(CONTENT_FIELDS)
    .filter((field) => !same(wanted[field], live[field]))
    .map((field) => [field, wanted[field]]));
}

/** The addresses in ADMIN_EMAIL. */
const adminAddresses = () => env.ADMIN_EMAIL.split(',').map((address) => address.trim()).filter((address) => address.includes('@'));

/**
 * Tells the admins in the app, and by email at ADMIN_EMAIL, once each time food starts waiting.
 * The email is sent after the transaction commits, and tried again if sending fails.
 */
async function tellAdmins(client, row, title) {
  const { rows } = await client.query('SELECT kitchen_name FROM seller_profiles WHERE user_id = $1', [row.seller_id]);
  const kitchen = rows[0]?.kitchen_name ?? 'A kitchen';
  const food = workingContent(row);
  await notifyAdmins(client, { type: 'FOOD_TO_APPROVE', title, body: `${kitchen}: ${food.title}`, listingId: row.id });

  const isNew = row.approval !== 'APPROVED';
  const { html, text } = render({
    preheader: `${kitchen}: ${food.title}`,
    heading: isNew ? 'New food is waiting for your approval' : 'Changes to food are waiting for your approval',
    intro: isNew
      ? `${kitchen} sent ${food.title} for approval. Customers will see it only after you approve it.`
      : `${kitchen} changed ${row.title}. Customers keep seeing the approved version until you approve the changes.`,
    rows: [
      ['Kitchen', kitchen],
      ['Food', food.title],
      ['Price', formatPaise(food.pricePaise)],
      ['Delivery', formatDate(row.delivery_date)],
    ],
    button: { label: 'Check the food', path: `/admin/food/${row.id}` },
  });
  for (const to of adminAddresses()) {
    await queueEmail({ userId: null, kind: 'FOOD_TO_APPROVE', to, subject: `${title}: ${food.title}`, html, text }, client);
  }
}

/** Sends never-approved food to the admin, or again after it was sent back. */
export async function submitNew(client, row) {
  await client.query(
    "UPDATE listings SET approval = 'PENDING', review_note = NULL, submitted_at = now(), updated_at = now() WHERE id = $1",
    [row.id],
  );
  if (row.approval !== 'PENDING' || !row.submitted_at) await tellAdmins(client, row, 'Food waiting for approval');
}

/**
 * After the seller changed the photos or content. Food not yet approved is simply sent in again
 * if it had been sent in. Approved food gets its waiting changes tidied: when nothing differs
 * from the approved version any more, nothing waits; otherwise the admin has it (again).
 */
export async function settleChanges(client, listingId) {
  const { rows: [row] } = await client.query('SELECT * FROM listings WHERE id = $1', [listingId]);
  if (row.approval !== 'APPROVED') {
    if (row.submitted_at || row.approval === 'REJECTED') await submitNew(client, row);
    return;
  }
  const images = await readImages(client, listingId);
  const fields = row.pending_changes?.fields ?? {};
  const live = images.filter((image) => image.state === 'LIVE').map((image) => image.id);
  const working = workingImages(images, row.pending_changes).map((image) => image.id);
  const photosChanged = images.some((image) => image.state !== 'LIVE') || !same(working.join(), live.join());
  const pending = {
    ...(Object.keys(fields).length && { fields }),
    ...(photosChanged && row.pending_changes?.imageOrder && { imageOrder: working }),
  };
  if (!Object.keys(pending).length && !photosChanged) {
    await client.query(
      `UPDATE listings SET pending_changes = NULL, changes_status = NULL, review_note = NULL, updated_at = now()
       WHERE id = $1`,
      [listingId],
    );
    return;
  }
  await client.query(
    `UPDATE listings SET pending_changes = $2, changes_status = 'PENDING', review_note = NULL,
       submitted_at = now(), updated_at = now()
     WHERE id = $1`,
    [listingId, Object.keys(pending).length ? pending : null],
  );
  if (row.changes_status !== 'PENDING') await tellAdmins(client, row, 'Changes to food waiting for approval');
}

/**
 * True when never-approved food is an unchanged copy of the seller's approved food: the same
 * content and the very same photos, in the same order. Such a copy needs no second look.
 */
export async function copiesApprovedFood(client, row) {
  if (!row.copied_from) return false;
  const { rows: [source] } = await client.query(
    "SELECT * FROM listings WHERE id = $1 AND seller_id = $2 AND approval = 'APPROVED' AND status <> 'REMOVED'",
    [row.copied_from, row.seller_id],
  );
  if (!source || Object.keys(changedContent(source, liveContent(row))).length) return false;
  const copy = (await readImages(client, row.id)).map((image) => image.upload_hash);
  const original = (await readImages(client, source.id))
    .filter((image) => image.state !== 'ADDED')
    .map((image) => image.file_hash);
  return copy.length > 0 && copy.length === original.length
    && copy.every((hash, index) => hash && hash === original[index]);
}
