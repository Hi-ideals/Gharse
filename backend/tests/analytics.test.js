import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

const { app, get, loginAdmin, pool, registerUser, request, resetDatabase } = await import('./helpers.js');
const { cleanPath, sourceOf } = await import('../src/modules/analytics/track.service.js');
const { indiaDate } = await import('../src/utils/dates.js');

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ROBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

const send = (body, { agent = ANDROID, token } = {}) => {
  const req = request(app).post('/api/v1/track').set('User-Agent', agent);
  if (token) req.set('Authorization', `Bearer ${token}`);
  return req.send(body);
};
const id = (n) => `visitor-test-${String(n).padStart(8, '0')}`;
const today = () => indiaDate();

let admin;
before(async () => {
  await resetDatabase();
  admin = await loginAdmin();
});
after(() => pool.end());

test('cleans paths and reads where a visitor came from', () => {
  assert.equal(cleanPath('/food/42?x=1'), '/food/:id');
  assert.equal(cleanPath('/orders/0a4c6e2b-1111-4c3a-9f00-123456789abc'), '/orders/:id');
  assert.equal(cleanPath(''), '/');
  assert.equal(sourceOf({ utm: 'WhatsApp' }), 'WHATSAPP');
  assert.equal(sourceOf({ referrer: 'https://www.google.co.in/' }), 'GOOGLE');
  assert.equal(sourceOf({ referrer: 'https://l.instagram.com/' }), 'INSTAGRAM');
  assert.equal(sourceOf({ referrer: 'https://example.org/' }), 'OTHER');
  assert.equal(sourceOf({}), 'DIRECT');
});

test('refuses bad visitor ids and ignores robots', async () => {
  assert.equal((await send({ visitorId: 'short', events: [{ kind: 'OPEN' }] })).status, 400);
  assert.equal((await send({ visitorId: id(1), events: Array(31).fill({ kind: 'OPEN' }) })).status, 400);
  assert.equal((await send({ visitorId: id(1), events: [{ kind: 'OPEN' }] }, { agent: ROBOT })).status, 204);
  const { rows } = await pool.query('SELECT 1 FROM visitors WHERE id = $1', [id(1)]);
  assert.equal(rows.length, 0);
});

test('counts visitors, installs, pages and links an account', async () => {
  const customer = await registerUser();
  // An Android visitor from WhatsApp who installs the app and logs in.
  await send({ visitorId: id(2), source: { utm: 'whatsapp' }, events: [{ kind: 'OPEN' }, { kind: 'PAGE', path: '/' }, { kind: 'PAGE', path: '/food/5' }] });
  await send({ visitorId: id(2), events: [{ kind: 'INSTALL' }] });
  await send({ visitorId: id(2), events: [{ kind: 'OPEN', inApp: true }, { kind: 'PAGE', path: '/checkout/5', inApp: true }] }, { token: customer.token });
  // An iPhone that opens the app from the home screen: that is its install.
  await send({ visitorId: id(3), events: [{ kind: 'OPEN', inApp: true }, { kind: 'PAGE', path: '/', inApp: true }] }, { agent: IPHONE });
  await send({ visitorId: id(3), events: [{ kind: 'OPEN', inApp: true }] }, { agent: IPHONE });
  // The admin's own visits are left out, even those from before logging in.
  await send({ visitorId: id(4), events: [{ kind: 'OPEN' }] });
  await send({ visitorId: id(4), events: [] }, { token: admin.token });

  const { rows } = await pool.query('SELECT id, user_id, device, source, installed_at FROM visitors ORDER BY id');
  assert.deepEqual(rows.map((row) => [row.id, row.device, row.source, Boolean(row.installed_at)]), [
    [id(2), 'ANDROID', 'WHATSAPP', true], [id(3), 'IPHONE', 'DIRECT', true], [id(4), 'ANDROID', 'DIRECT', false],
  ]);
  assert.equal(rows[0].user_id, customer.id);

  const res = await get(`/admin/analytics?from=${today()}&to=${today()}`, admin.token);
  assert.equal(res.status, 200);
  const report = res.body.data;
  assert.equal(report.summary.visitors, 2);
  assert.equal(report.summary.newVisitors, 2);
  assert.equal(report.summary.installs, 2, 'one Android install and one iPhone install, each counted once');
  assert.equal(report.summary.opens, 4);
  assert.equal(report.summary.appVisitors, 2);
  assert.equal(report.summary.browserVisitors, 1);
  assert.equal(report.summary.signups, 1);
  assert.deepEqual(report.funnel, { visited: 2, sawFood: 1, checkout: 1, paid: 0 });
  assert.deepEqual(report.devices, [{ name: 'ANDROID', visitors: 1 }, { name: 'IPHONE', visitors: 1 }]);
  assert.equal(report.pages[0].path, '/');
  assert.equal(report.pages[0].visitors, 2);
  assert.equal(report.daily.length, 1);
  assert.equal(report.daily[0].installs, 2);
  assert.equal(report.hours.length, 24);
  assert.deepEqual(report.allTime, { visitors: 2, installed: 2, withAccount: 1 });
});

test('only admins see the analytics', async () => {
  const customer = await registerUser();
  const res = await get(`/admin/analytics?from=${today()}&to=${today()}`, customer.token);
  assert.equal(res.status, 403);
});
