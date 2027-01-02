import { hhmm } from '../../utils/dates.js';
import { listingImages } from '../../utils/image-store.js';
import { DISH_RATING, toRating } from '../reviews/ratings.js';

/** One row per listing, with its seller and its images in display order. */
export const LISTING_SELECT = `
  SELECT l.*, s.kitchen_name, s.city,
    -- A bulk offer is orderable too; only its own customer is ever shown one.
    (l.status IN ('PUBLISHED', 'BULK') AND l.approval = 'APPROVED' AND u.status = 'ACTIVE'
      AND l.order_deadline > now() AND l.quantity_available > 0) AS is_orderable,
    COALESCE((
      SELECT json_agg(json_build_object('id', i.id, 'key', i.file_key, 'state', i.state) ORDER BY i.position, i.created_at)
      FROM listing_images i WHERE i.listing_id = l.id
    ), '[]') AS images,
    (SELECT count(*)::int FROM food_requests r WHERE r.listing_id = l.id) AS want_count,
    ${DISH_RATING('l')} AS rating`;

export const LISTING_FROM = `
  FROM listings l
  JOIN seller_profiles s ON s.user_id = l.seller_id
  JOIN users u ON u.id = l.seller_id`;

/** What customers may see: only food the admin approved, and only its approved version. */
export const IS_APPROVED = "l.approval = 'APPROVED'";

/** The fields the admin checks, with their columns. The rest (portions, dates) changes freely. */
export const CONTENT_FIELDS = {
  title: 'title',
  description: 'description',
  foodType: 'food_type',
  categoryId: 'category_id',
  pricePaise: 'price_paise',
};

/** The approved version, as customers see it. */
export const liveContent = (row) =>
  Object.fromEntries(Object.entries(CONTENT_FIELDS).map(([field, column]) => [field, row[column]]));

/** The seller's version: the approved one with the changes waiting for the admin. */
export const workingContent = (row) => ({ ...liveContent(row), ...(row.pending_changes?.fields ?? {}) });

/** Photos customers see: the approved ones, including those the seller wants to take away. */
export const liveImages = (images) => images.filter((image) => image.state !== 'ADDED');

/** The seller's photos: without those being taken away, in the order waiting for the admin. */
export function workingImages(images, pendingChanges) {
  const shown = images.filter((image) => image.state !== 'REMOVING');
  const order = pendingChanges?.imageOrder;
  if (!order) return shown;
  const rank = new Map(order.map((id, index) => [id, index]));
  // A photo missing from the order (added after it was set) goes last, keeping its place among those.
  return shown
    .map((image, index) => ({ image, rank: rank.get(image.id) ?? order.length + index }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ image }) => image);
}

const toImages = (images) => images.map(({ id, key }) => ({ id, ...listingImages.urls(key) }));

function toListing(row, content, images) {
  return {
    id: row.id,
    title: content.title,
    description: content.description,
    foodType: content.foodType,
    categoryId: content.categoryId,
    offersDelivery: row.offers_delivery,
    offersPickup: row.offers_pickup,
    // How many customers asked for it again.
    wantCount: row.want_count,
    // Stars from customers, for this dish across every day it was sold.
    rating: toRating(row.rating),
    pricePaise: content.pricePaise,
    quantityAvailable: row.quantity_available,
    preparationDate: row.preparation_date,
    deliveryDate: row.delivery_date,
    deliveryTime: hhmm(row.delivery_time),
    orderDeadline: row.order_deadline,
    isOrderable: row.is_orderable,
    images: toImages(images),
    seller: { id: row.seller_id, kitchenName: row.kitchen_name, city: row.city },
  };
}

export const toPublicListing = (row) => toListing(row, liveContent(row), liveImages(row.images));

/**
 * The seller's own food, as they last saved it. `approval` is about the version customers see;
 * `changes` says whether later edits wait for the admin (PENDING) or were sent back (REJECTED),
 * and then `approvedVersion` is what customers still see.
 */
export function toOwnListing(row) {
  const changes = row.approval === 'APPROVED' ? row.changes_status : null;
  return {
    ...toListing(row, workingContent(row), workingImages(row.images, row.pending_changes)),
    status: row.status,
    removalReason: row.removal_reason,
    approval: row.approval,
    changes,
    reviewNote: row.approval === 'APPROVED' && !changes ? null : row.review_note,
    approvedVersion: changes
      ? { ...liveContent(row), images: toImages(liveImages(row.images)) }
      : null,
    quantityTotal: row.quantity_total,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
