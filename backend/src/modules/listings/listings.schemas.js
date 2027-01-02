import { z } from 'zod';
import { id, paging, pincode } from '../../utils/schemas.js';

// Vegetarian or not. The database type also knows EGG, which is not offered.
const FOOD_TYPES = ['VEG', 'NON_VEG'];
const foodType = z.enum(FOOD_TYPES, 'Choose veg or non-veg.');
const pricePaise = z
  .number()
  .int()
  .min(100, 'The price must be at least ₹1.')
  .max(1_000_000, 'The price can be at most ₹10,000.');
const date = z.iso.date('Use the format YYYY-MM-DD.');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose a delivery time.');

export const createListingBody = z.object({
  title: z.string().trim().min(3, 'Enter a title.').max(100),
  description: z.string().trim().min(10, 'Describe the food in a few words.').max(2000),
  foodType,
  categoryId: id.nullable().optional(),
  // Without them, food is delivered and cannot be picked up.
  offersDelivery: z.boolean().optional(),
  offersPickup: z.boolean().optional(),
  pricePaise,
  quantity: z
    .number()
    .int()
    .min(1, 'Enter how many you will make.')
    .max(1000, 'You can make at most 1,000.'),
  preparationDate: date,
  deliveryDate: date,
  // India time. Customers and delivery partners see it.
  deliveryTime: time,
  orderDeadline: z.iso
    .datetime({ offset: true, message: 'Enter a date and time with a time zone.' })
    .transform((value) => new Date(value)),
});

// Only when the food is first saved: what it was copied from with "Sell it again".
export const updateListingBody = createListingBody.partial();
export const newListingBody = createListingBody.extend({ copiedFromId: id.optional() });

export const ownListingsQuery = z.object({
  status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED', 'REMOVED']).optional(),
  ...paging,
});

export const imageParams = z.object({ id, imageId: id });
export const imageOrderBody = z.object({ imageIds: z.array(id).min(1).max(20) });

export const browseQuery = z.object({
  q: z.string().trim().max(100).optional(),
  city: z.string().trim().max(60).optional(),
  pincode: pincode.optional(),
  // The customer's PIN code. Leaves out kitchens that do not deliver there.
  deliverTo: pincode.optional(),
  categoryId: id.optional(),
  minPricePaise: z.coerce.number().int().min(0).max(1_000_000).optional(),
  maxPricePaise: z.coerce.number().int().min(0).max(1_000_000).optional(),
  deliveryFrom: date.optional(),
  deliveryTo: date.optional(),
  sellerId: id.optional(),
  // VEG shows only vegetarian food.
  foodType: z.enum(FOOD_TYPES).optional(),
  sort: z.enum(['soonest', 'closing', 'newest', 'price_asc', 'price_desc']).default('soonest'),
  ...paging,
});

export const soldOutQuery = z.object({ deliverTo: pincode.optional(), foodType: z.enum(FOOD_TYPES).optional() });

// The seller's last change the admin saw. A later change means the admin must look again.
const submittedAt = z.iso.datetime({ offset: true }).nullable().optional();

/** The admin may correct the content and choose the photos (first is the cover) when approving. */
export const approveFoodBody = createListingBody
  .pick({ title: true, description: true, foodType: true, categoryId: true, pricePaise: true })
  .partial()
  .extend({
    imageIds: z.array(id).min(1, 'Keep at least one photo.').max(5).optional(),
    submittedAt,
  });

export const rejectFoodBody = z.object({
  reason: z.string().trim().min(5, 'Tell the seller what to change.').max(500),
  submittedAt,
});
