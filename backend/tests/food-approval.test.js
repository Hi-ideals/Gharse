import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import sharp from 'sharp';
import { app, get, loginAdmin, patch, pool, post, put, del, registerUser, request, resetDatabase, sentEmails, uploadDir } from './helpers.js';
import { addressInput, code, newSeller } from './factories.js';
import { indiaDate } from '../src/utils/dates.js';

const BASE = '/sellers/me/listings';
const DAY = 86_400_000;
const day = indiaDate(new Date(Date.now() + 2 * DAY));
const food = (extra = {}) => ({
  title: 'Masala Dosa', description: 'Crisp dosa with potato filling', foodType: 'VEG', pricePaise: 8000,
  quantity: 20, preparationDate: day, deliveryDate: day, deliveryTime: '13:00',
  orderDeadline: new Date(Date.now() + DAY).toISOString(), ...extra,
});
const picture = (background) => sharp({ create: { width: 800, height: 600, channels: 3, background } }).jpeg().toBuffer();

let seller;
let admin;
let customer;
const photos = {};
before(async () => {
  await resetDatabase();
  seller = await newSeller();
  admin = await loginAdmin();
  customer = await registerUser();
  customer.addressId = (await post('/addresses', addressInput({ pincode: '560041' }), customer.token)).body.data.address.id;
  for (const colour of ['#c83', '#38c', '#3a5', '#a3c']) photos[colour] = await picture(colour);
});
after(() => pool.end());

const upload = async (id, buffer) => {
  const res = await request(app).post(`/api/v1${BASE}/${id}/images`)
    .set('Authorization', `Bearer ${seller.token}`).attach('image', buffer, 'photo.jpg');
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.listing;
};
const mine = async (id) => (await get(`${BASE}/${id}`, seller.token)).body.data.listing;
const seen = (id) => get(`/listings/${id}`);
const review = async (id) => (await get(`/admin/listings/${id}`, admin.token)).body.data.listing;
const approve = (id, body = {}) => post(`/admin/listings/${id}/approve`, body, admin.token);
const reject = (id, body) => post(`/admin/listings/${id}/reject`, body, admin.token);
const waiting = async () => (await get('/admin/listings?waiting=true', admin.token)).body.data.listings.map((item) => item.id);
const news = async (person, type) => (await get('/notifications', person.token)).body.data.notifications
  .filter((item) => item.type === type);
const files = () => readdir(join(uploadDir, 'listings')).catch(() => []);

/** A published dish with one photo, as the seller sends it in. */
async function sendIn(extra, colour = '#c83') {
  const res = await post(BASE, food(extra), seller.token);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  await upload(res.body.data.listing.id, photos[colour]);
  const published = await post(`${BASE}/${res.body.data.listing.id}/publish`, {}, seller.token);
  assert.equal(published.status, 200, JSON.stringify(published.body));
  return published.body.data.listing;
}
async function approved(extra, colour) {
  const listing = await sendIn(extra, colour);
  assert.equal((await approve(listing.id)).status, 200);
  return mine(listing.id);
}

test('new food stays hidden until the admin approves it, and cannot be ordered before', async () => {
  const listing = await sendIn({ title: 'Ragi Mudde' });
  assert.equal(listing.approval, 'PENDING');
  assert.equal((await seen(listing.id)).status, 404);
  assert.ok(!(await get('/listings')).body.data.listings.some((item) => item.id === listing.id));
  const ordering = await post('/orders', {
    listingId: listing.id, quantity: 1, addressId: customer.addressId, expectedTotalPaise: 11000,
  }, customer.token).set('Idempotency-Key', crypto.randomUUID());
  assert.equal(ordering.status, 404);

  // The admin hears about it, finds it in the list and on the dashboard.
  assert.equal((await news(admin, 'FOOD_TO_APPROVE')).filter((item) => item.listingId === listing.id).length, 1);
  assert.ok((await waiting()).includes(listing.id));
  assert.ok(Number((await get('/admin/dashboard', admin.token)).body.data.attention.foodToApprove) >= 1);
  // Only an admin can approve.
  assert.equal((await post(`/admin/listings/${listing.id}/approve`, {}, seller.token)).status, 403);

  assert.equal((await approve(listing.id)).status, 200);
  assert.equal((await seen(listing.id)).body.data.listing.isOrderable, true);
  assert.ok(!(await waiting()).includes(listing.id));
  const [told] = (await news(seller, 'FOOD_APPROVED')).filter((item) => item.listingId === listing.id);
  assert.match(told.title, /Ragi Mudde is approved/);
});

test('the admin can correct the food and drop a photo while approving', async () => {
  const listing = await sendIn({ title: 'Bisi Bele Bath' });
  await upload(listing.id, photos['#38c']);
  const before = await review(listing.id);
  assert.equal(before.photos.length, 2);
  const [first, second] = before.photos.map((photo) => photo.id);
  const filesBefore = (await files()).length;

  const res = await approve(listing.id, {
    title: 'Bisi Bele Bath (1 plate)', pricePaise: 9000, imageIds: [second], submittedAt: before.submittedAt,
  });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const shown = (await seen(listing.id)).body.data.listing;
  assert.deepEqual([shown.title, shown.pricePaise, shown.images.map((image) => image.id)], ['Bisi Bele Bath (1 plate)', 9000, [second]]);
  assert.equal((await files()).length, filesBefore - 2, 'the dropped photo is deleted');
  assert.ok(!shown.images.some((image) => image.id === first));
  const [told] = (await news(seller, 'FOOD_APPROVED')).filter((item) => item.listingId === listing.id);
  assert.match(told.body, /corrections/);

  // Photos of other food, and bad values, are refused.
  const other = await sendIn({ title: 'Other' });
  assert.equal((await approve(other.id, { imageIds: [second] })).status, 400);
  assert.equal((await approve(other.id, { pricePaise: 0 })).status, 400);
});

test('the admin is emailed once when food starts waiting, with a link to check it', async () => {
  const emailsTo = (id) => sentEmails.filter((email) => email.subject.includes('approval') && email.html.includes(`/admin/food/${id}`));
  const listing = await sendIn({ title: 'Mysore Pak' });
  await new Promise((resolve) => setTimeout(resolve, 50));
  const sent = emailsTo(listing.id);
  assert.deepEqual(sent.map((email) => email.to).sort(), ['kitchen.admin@example.com', 'second.admin@example.com']);
  assert.match(sent[0].subject, /Food waiting for approval: Mysore Pak/);
  assert.match(sent[0].text, /Check the food: .*\/admin\/food\//);
  // Edits while it waits send nothing more.
  await patch(`${BASE}/${listing.id}`, { description: 'Gram flour sweet with lots of ghee' }, seller.token);
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(emailsTo(listing.id).length, 2);
  // Changes to approved food are emailed too.
  assert.equal((await approve(listing.id)).status, 200);
  await patch(`${BASE}/${listing.id}`, { pricePaise: 9500 }, seller.token);
  await new Promise((resolve) => setTimeout(resolve, 50));
  const changes = emailsTo(listing.id).filter((email) => /Changes to food/.test(email.subject));
  assert.equal(changes.length, 2);
  assert.match(changes[0].text, /keep seeing the approved version/);
});

test('food sent back tells the seller why, and goes back to the admin once fixed', async () => {
  const listing = await sendIn({ title: 'Kesari Bath' });
  assert.equal((await reject(listing.id, { reason: 'x' })).status, 400, 'a reason is needed');
  assert.equal((await reject(listing.id, { reason: 'The photo is blurry, please add a clear one.' })).status, 200);
  const sentBack = await mine(listing.id);
  assert.deepEqual([sentBack.approval, sentBack.reviewNote], ['REJECTED', 'The photo is blurry, please add a clear one.']);
  assert.equal((await seen(listing.id)).status, 404);
  assert.ok(!(await waiting()).includes(listing.id));
  assert.equal((await news(seller, 'FOOD_SENT_BACK')).filter((item) => item.listingId === listing.id).length, 1);

  const alerts = (await news(admin, 'FOOD_TO_APPROVE')).length;
  await upload(listing.id, photos['#3a5']);
  const fixed = await mine(listing.id);
  assert.deepEqual([fixed.approval, fixed.reviewNote], ['PENDING', null]);
  assert.ok((await waiting()).includes(listing.id));
  assert.equal((await news(admin, 'FOOD_TO_APPROVE')).length, alerts + 1);
  // More edits while it waits do not alert the admin again.
  await patch(`${BASE}/${listing.id}`, { description: 'Semolina sweet with ghee and cashews' }, seller.token);
  assert.equal((await news(admin, 'FOOD_TO_APPROVE')).length, alerts + 1);
});

test('a change made while the admin was looking is never approved unseen', async () => {
  const listing = await sendIn({ title: 'Akki Roti' });
  const looked = await review(listing.id);
  await patch(`${BASE}/${listing.id}`, { pricePaise: 50000 }, seller.token);
  assert.equal(code(await approve(listing.id, { submittedAt: looked.submittedAt })), 'FOOD_CHANGED');
  assert.equal(code(await reject(listing.id, { reason: 'Please change this.', submittedAt: looked.submittedAt })), 'FOOD_CHANGED');
  assert.equal((await seen(listing.id)).status, 404);
  const again = await review(listing.id);
  assert.equal(again.pricePaise, 50000);
  assert.equal((await approve(listing.id, { submittedAt: again.submittedAt })).status, 200);
});

test('changes to approved food wait, while customers keep seeing the approved version', async () => {
  const listing = await approved({ title: 'Paneer Butter Masala', pricePaise: 12000 });
  const [livePhoto] = listing.images.map((image) => image.id);

  // Portions and the deadline change at once, and need no approval.
  const more = await patch(`${BASE}/${listing.id}`, { quantity: 30 }, seller.token);
  assert.deepEqual([more.body.data.listing.quantityAvailable, more.body.data.listing.changes], [30, null]);

  // Name, price and photos wait for the admin.
  await patch(`${BASE}/${listing.id}`, { title: 'Paneer Makhani', pricePaise: 15000 }, seller.token);
  const added = (await upload(listing.id, photos['#38c'])).images.at(-1).id;
  await del(`${BASE}/${listing.id}/images/${livePhoto}`, seller.token);
  const own = await mine(listing.id);
  assert.deepEqual([own.title, own.pricePaise, own.changes, own.approval], ['Paneer Makhani', 15000, 'PENDING', 'APPROVED']);
  assert.deepEqual(own.images.map((image) => image.id), [added]);
  assert.deepEqual([own.approvedVersion.title, own.approvedVersion.pricePaise], ['Paneer Butter Masala', 12000]);

  const shown = (await seen(listing.id)).body.data.listing;
  assert.deepEqual([shown.title, shown.pricePaise, shown.quantityAvailable, shown.isOrderable], ['Paneer Butter Masala', 12000, 30, true]);
  assert.deepEqual(shown.images.map((image) => image.id), [livePhoto]);
  // Orders are charged the approved price.
  const quote = await post('/orders/quote', { listingId: listing.id, quantity: 1, fulfilment: 'DELIVERY' }, customer.token);
  assert.equal(quote.status, 200, JSON.stringify(quote.body));
  assert.equal(quote.body.data.quote.unitPricePaise, 12000);
  assert.ok((await waiting()).includes(listing.id));

  // The admin sees both versions and every photo with what the seller wants.
  const checking = await review(listing.id);
  assert.equal(checking.approvedVersion.title, 'Paneer Butter Masala');
  assert.deepEqual(checking.photos.map((photo) => [photo.id, photo.state]), [[added, 'ADDED'], [livePhoto, 'REMOVING']]);

  const filesBefore = (await files()).length;
  assert.equal((await approve(listing.id, { submittedAt: checking.submittedAt })).status, 200);
  const now = (await seen(listing.id)).body.data.listing;
  assert.deepEqual([now.title, now.pricePaise, now.images.map((image) => image.id)], ['Paneer Makhani', 15000, [added]]);
  assert.equal((await files()).length, filesBefore - 2, 'the removed photo is deleted once approved');
  const after = await mine(listing.id);
  assert.deepEqual([after.changes, after.approvedVersion], [null, null]);
  assert.ok(!(await waiting()).includes(listing.id));
});

test('sent-back changes keep the approved version on sale; the seller can fix or drop them', async () => {
  const listing = await approved({ title: 'Veg Pulao', pricePaise: 9000 });
  const live = listing.images.map((image) => image.id);
  await patch(`${BASE}/${listing.id}`, { pricePaise: 90000 }, seller.token);
  await upload(listing.id, photos['#a3c']);
  assert.equal((await reject(listing.id, { reason: 'The price looks wrong.' })).status, 200);
  const own = await mine(listing.id);
  assert.deepEqual([own.changes, own.reviewNote, own.pricePaise], ['REJECTED', 'The price looks wrong.', 90000]);
  assert.equal((await seen(listing.id)).body.data.listing.pricePaise, 9000);
  assert.equal(code(await reject(listing.id, { reason: 'Again please.' })), 'NOTHING_TO_REVIEW');

  // Setting the price back and removing the new photo leaves nothing to check.
  await patch(`${BASE}/${listing.id}`, { pricePaise: 9000 }, seller.token);
  const extra = (await mine(listing.id)).images.at(-1).id;
  await del(`${BASE}/${listing.id}/images/${extra}`, seller.token);
  assert.deepEqual([(await mine(listing.id)).changes, (await mine(listing.id)).reviewNote], [null, null]);

  // Or the seller drops every waiting change at once.
  await patch(`${BASE}/${listing.id}`, { title: 'Veg Pulao Special' }, seller.token);
  await put(`${BASE}/${listing.id}/images/order`, { imageIds: live }, seller.token);
  await upload(listing.id, photos['#3a5']);
  assert.equal((await mine(listing.id)).changes, 'PENDING');
  const filesBefore = (await files()).length;
  const dropped = await post(`${BASE}/${listing.id}/discard-changes`, {}, seller.token);
  assert.equal(dropped.status, 200);
  assert.deepEqual([dropped.body.data.listing.title, dropped.body.data.listing.changes], ['Veg Pulao', null]);
  assert.deepEqual(dropped.body.data.listing.images.map((image) => image.id), live);
  assert.equal((await files()).length, filesBefore - 2);
  assert.equal(code(await post(`${BASE}/${listing.id}/discard-changes`, {}, seller.token)), 'NO_CHANGES');
});

test('a new cover photo waits for the admin too', async () => {
  const listing = await approved({ title: 'Masala Puri' });
  await upload(listing.id, photos['#38c']);
  assert.equal((await approve(listing.id)).status, 200);
  const ids = (await mine(listing.id)).images.map((image) => image.id);
  assert.equal((await put(`${BASE}/${listing.id}/images/order`, { imageIds: [...ids].reverse() }, seller.token)).status, 200);
  assert.deepEqual((await mine(listing.id)).images.map((image) => image.id), [...ids].reverse());
  assert.deepEqual((await seen(listing.id)).body.data.listing.images.map((image) => image.id), ids);
  assert.equal((await approve(listing.id)).status, 200);
  assert.deepEqual((await seen(listing.id)).body.data.listing.images.map((image) => image.id), [...ids].reverse());
});

test('selling approved food again unchanged needs no second look; a changed copy waits', async () => {
  const original = await approved({ title: 'Holige', description: 'Sweet flatbread with jaggery' }, '#a3c');
  // What "Sell it again" does: the same details, and the saved photo downloaded and uploaded again.
  const saved = await readFile(join(uploadDir, original.images[0].url.replace('/uploads/', '')));
  const copyOf = async (extra) => {
    const res = await post(BASE, food({ title: 'Holige', description: 'Sweet flatbread with jaggery', copiedFromId: original.id, ...extra }), seller.token);
    await upload(res.body.data.listing.id, saved);
    return (await post(`${BASE}/${res.body.data.listing.id}/publish`, {}, seller.token)).body.data.listing;
  };
  const same = await copyOf();
  assert.equal(same.approval, 'APPROVED');
  assert.equal((await seen(same.id)).status, 200);

  const dearer = await copyOf({ pricePaise: 9900 });
  assert.equal(dearer.approval, 'PENDING');
  assert.equal((await seen(dearer.id)).status, 404);

  // A different photo is a change too.
  const res = await post(BASE, food({ title: 'Holige', description: 'Sweet flatbread with jaggery', copiedFromId: original.id }), seller.token);
  await upload(res.body.data.listing.id, photos['#c83']);
  assert.equal((await post(`${BASE}/${res.body.data.listing.id}/publish`, {}, seller.token)).body.data.listing.approval, 'PENDING');
});

test('removed food cannot be approved, and bulk offers need no approval', async () => {
  const listing = await sendIn({ title: 'Removed Dish' });
  await post(`/admin/listings/${listing.id}/remove`, { reason: 'Not home food.' }, admin.token);
  assert.equal(code(await approve(listing.id)), 'LISTING_REMOVED');
  const { rows } = await pool.query("SELECT count(*)::int AS n FROM listings WHERE status = 'BULK' AND approval <> 'APPROVED'");
  assert.equal(rows[0].n, 0);
});
