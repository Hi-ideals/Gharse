import { query, withTransaction } from '../../config/db.js';
import { AppError, conflict, notFound } from '../../utils/errors.js';
import { listingImages } from '../../utils/image-store.js';
import { MAX_IMAGES, WAITING, readImages } from '../listings/approval.js';
import { announceBack } from '../listings/food-requests.service.js';
import {
  LISTING_FROM, LISTING_SELECT, liveContent, liveImages, toOwnListing, workingContent, workingImages,
} from '../listings/listings.repository.js';
import { checkCategory } from '../listings/seller-listings.service.js';
import { notify } from '../notifications/notifications.service.js';

/**
 * The admin's check of a seller's food. Approving makes the seller's version (with any
 * corrections by the admin) the one customers see; sending it back tells the seller why.
 */

const invalid = (field, message) =>
  new AppError(400, 'VALIDATION_ERROR', message, [{ field, message }]);

const urlsOf = (images) => images.map(({ id, key, state }) => ({ id, state, ...listingImages.urls(key) }));

/** Everything the admin needs to decide: the seller's version, and what customers see now. */
export async function getFoodReview(id) {
  const { rows: [row] } = await query(
    `${LISTING_SELECT}, u.full_name AS seller_name, u.phone AS seller_phone,
       (l.quantity_total - l.quantity_available) AS ordered, (${WAITING}) AS is_waiting
     ${LISTING_FROM} WHERE l.id = $1 AND l.status <> 'BULK'`,
    [id],
  );
  if (!row) throw notFound('Food not found.');
  const own = toOwnListing(row);
  const working = workingImages(row.images, row.pending_changes);
  return {
    ...own,
    isWaiting: row.is_waiting,
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
    ordered: row.ordered,
    seller: { ...own.seller, name: row.seller_name, phone: row.seller_phone },
    // Every photo: the seller's in their order, then those the seller wants taken away.
    photos: urlsOf([...working, ...row.images.filter((image) => image.state === 'REMOVING')]),
    approvedVersion: row.approval === 'APPROVED'
      ? { ...liveContent(row), images: urlsOf(liveImages(row.images)) }
      : null,
  };
}

/** The admin looked at the version sent at `submittedAt`. A newer one must be looked at first. */
function checkUnchanged(row, submittedAt) {
  if (submittedAt === undefined) return;
  const seen = submittedAt ? new Date(submittedAt).getTime() : null;
  const now = row.submitted_at ? row.submitted_at.getTime() : null;
  if (seen !== now) {
    throw conflict('The seller changed this food while you were looking. Check it again.', 'FOOD_CHANGED');
  }
}

async function lockForReview(client, id) {
  const { rows: [row] } = await client.query('SELECT * FROM listings WHERE id = $1 FOR UPDATE', [id]);
  if (!row || row.status === 'BULK') throw notFound('Food not found.');
  if (row.status === 'REMOVED') throw conflict('This food was removed. Restore it first.', 'LISTING_REMOVED');
  return row;
}

/**
 * Approves the seller's version. `edits` are the admin's corrections to the content, and
 * `imageIds` the photos to keep, cover first; without them, the seller's photos as they are.
 */
export async function approveFood(id, { submittedAt, imageIds, ...edits }) {
  const dropped = await withTransaction(async (client) => {
    const row = await lockForReview(client, id);
    checkUnchanged(row, submittedAt);
    const wasNew = row.approval !== 'APPROVED';
    const proposed = workingContent(row);
    const final = { ...proposed, ...edits };

    const ordered = row.quantity_total - row.quantity_available;
    if (ordered > 0 && final.foodType !== row.food_type) {
      throw conflict('Customers have already ordered, so the food type cannot change.', 'LISTING_HAS_ORDERS');
    }
    if ((final.categoryId ?? null) !== (row.category_id ?? null)) await checkCategory(client, final.categoryId);

    const images = await readImages(client, id);
    const proposedIds = workingImages(images, row.pending_changes).map((image) => image.id);
    const keep = imageIds ?? proposedIds;
    const known = new Set(images.map((image) => image.id));
    if (!keep.length) throw invalid('imageIds', 'Keep at least one photo.');
    if (keep.length > MAX_IMAGES) throw invalid('imageIds', `Keep at most ${MAX_IMAGES} photos.`);
    if (new Set(keep).size !== keep.length || !keep.every((imageId) => known.has(imageId))) {
      throw invalid('imageIds', 'Choose photos of this food, each once.');
    }
    const gone = images.filter((image) => !keep.includes(image.id));
    if (gone.length) {
      await client.query('DELETE FROM listing_images WHERE id = ANY($1::uuid[])', [gone.map((image) => image.id)]);
    }
    await client.query(
      `UPDATE listing_images i SET position = o.position, state = 'LIVE'
       FROM unnest($1::uuid[]) WITH ORDINALITY AS o (id, position) WHERE i.id = o.id`,
      [keep],
    );
    await client.query(
      `UPDATE listings SET title = $2, description = $3, food_type = $4, category_id = $5, price_paise = $6,
         approval = 'APPROVED', pending_changes = NULL, changes_status = NULL, review_note = NULL,
         reviewed_at = now(), updated_at = now()
       WHERE id = $1`,
      [id, final.title, final.description, final.foodType, final.categoryId ?? null, final.pricePaise],
    );

    const corrected = Object.keys(edits).some((field) => String(edits[field] ?? '') !== String(proposed[field] ?? ''))
      || keep.join() !== proposedIds.join();
    await notify(client, [row.seller_id], {
      type: 'FOOD_APPROVED',
      title: wasNew ? `${final.title} is approved ✅` : `Your changes to ${final.title} are live ✅`,
      body: [
        wasNew ? 'Customers can see it now.' : 'Customers now see the new version.',
        corrected && 'The admin made a few corrections before approving.',
      ].filter(Boolean).join(' '),
      listingId: id,
    });
    // People who asked for this dish hear about it only once customers can really order it.
    if (wasNew && row.status === 'PUBLISHED' && row.order_deadline > new Date() && row.quantity_available > 0) {
      await announceBack(client, { ...row, title: final.title });
    }
    return gone.map((image) => image.file_key);
  });
  await listingImages.remove(dropped);
  return getFoodReview(id);
}

/** Sends the food back with what to change. Approved food stays on sale in its approved version. */
export async function rejectFood(id, { reason, submittedAt }) {
  await withTransaction(async (client) => {
    const row = await lockForReview(client, id);
    checkUnchanged(row, submittedAt);
    const wasNew = row.approval !== 'APPROVED';
    if (!wasNew && row.changes_status !== 'PENDING') {
      throw conflict('There is nothing waiting to check.', 'NOTHING_TO_REVIEW');
    }
    await client.query(
      wasNew
        ? `UPDATE listings SET approval = 'REJECTED', review_note = $2, reviewed_at = now(), updated_at = now() WHERE id = $1`
        : `UPDATE listings SET changes_status = 'REJECTED', review_note = $2, reviewed_at = now(), updated_at = now() WHERE id = $1`,
      [id, reason],
    );
    const title = workingContent(row).title;
    await notify(client, [row.seller_id], {
      type: 'FOOD_SENT_BACK',
      title: wasNew ? `${title} needs a few changes` : `Your changes to ${row.title} need a few fixes`,
      body: wasNew ? reason : `${reason} Customers still see the approved version.`,
      listingId: id,
    });
  });
  return getFoodReview(id);
}
