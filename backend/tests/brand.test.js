import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import sharp from 'sharp';
import { app, del, get, loginAdmin, pool, request, resetDatabase, uploadDir } from './helpers.js';

const ICONS = { 'icon-192.png': [192, 192], 'icon-512.png': [512, 512], 'icon-maskable-512.png': [512, 512], 'apple-touch-icon.png': [180, 180], 'email-logo.png': [320, 206] };

let admin;
before(async () => {
  await resetDatabase();
  await pool.query('UPDATE platform_settings SET logo_image_key = NULL');
  admin = await loginAdmin();
});
after(async () => {
  await pool.query('UPDATE platform_settings SET logo_image_key = NULL');
  await pool.end();
});

const manifest = async () => {
  const res = await get('/brand/manifest.webmanifest');
  assert.equal(res.status, 200);
  assert.match(res.headers['content-type'], /manifest\+json/);
  return JSON.parse(res.text);
};
const upload = (buffer) =>
  request(app).put('/api/v1/admin/home/logo').set('Authorization', `Bearer ${admin.token}`).attach('image', buffer, 'logo.png');
const png = async (path) => {
  const res = await request(app).get(`/api/v1${path}`).buffer(true).parse((r, done) => {
    const parts = [];
    r.on('data', (part) => parts.push(part));
    r.on('end', () => done(null, Buffer.concat(parts)));
  });
  return res;
};
const wideLogo = () => sharp({ create: { width: 800, height: 200, channels: 4, background: '#ff8d02' } }).png().toBuffer();

test('without an uploaded logo, the built-in icons are used', async () => {
  const { icons, id, start_url: start } = await manifest();
  assert.equal(id, '/');
  assert.equal(start, '/');
  assert.deepEqual(icons.map((icon) => icon.src), ['/icon-192.png', '/icon-512.png', '/icon-maskable-512.png']);
  const res = await get('/brand/icon-192.png');
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/icon-192.png');
  assert.equal((await get('/brand/secret.txt')).status, 404);
});

test('an uploaded logo becomes the app icons, tab icon and email logo, and goes away with it', async () => {
  assert.equal((await upload(await wideLogo())).status, 204);
  const key = (await pool.query('SELECT logo_image_key FROM platform_settings')).rows[0].logo_image_key;
  const { icons } = await manifest();
  assert.ok(icons.every((icon) => icon.src.startsWith('/api/v1/brand/') && icon.src.endsWith(`?v=${key}`)));
  for (const [name, [width, height]] of Object.entries(ICONS)) {
    const res = await png(`/brand/${name}`);
    assert.equal(res.status, 200, name);
    const meta = await sharp(res.body).metadata();
    assert.deepEqual([meta.format, meta.width, meta.height], ['png', width, height], name);
  }
  // The logo stays in the middle, the rest is the green background.
  const corner = await sharp((await png('/brand/icon-maskable-512.png')).body).extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer();
  assert.deepEqual([...corner.subarray(0, 3)], [0x0f, 0x4a, 0x1c]);

  assert.equal((await del('/admin/home/logo', admin.token)).status, 204);
  for (const name of Object.keys(ICONS)) assert.ok(!existsSync(join(uploadDir, 'site', `${key}-${name}`)), name);
  assert.equal((await get('/brand/icon-512.png')).status, 302);
});

test('a logo uploaded before icons existed gets them on first use', async () => {
  assert.equal((await upload(await wideLogo())).status, 204);
  const key = (await pool.query('SELECT logo_image_key FROM platform_settings')).rows[0].logo_image_key;
  await Promise.all(Object.keys(ICONS).map((name) => rm(join(uploadDir, 'site', `${key}-${name}`))));
  const [a, b] = await Promise.all([png('/brand/icon-512.png'), png('/brand/apple-touch-icon.png')]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.ok(existsSync(join(uploadDir, 'site', `${key}-email-logo.png`)));
  assert.equal((await del('/admin/home/logo', admin.token)).status, 204);
});
