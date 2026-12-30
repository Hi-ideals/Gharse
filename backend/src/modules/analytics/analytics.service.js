import { query } from '../../config/db.js';

// Times are counted by the day and hour in India.
const india = (column) => `(${column} AT TIME ZONE 'Asia/Kolkata')`;
const from = `($1::date::timestamp AT TIME ZONE 'Asia/Kolkata')`;
const until = `(($2::date + 1)::timestamp AT TIME ZONE 'Asia/Kolkata')`;
const inRange = (column) => `${column} >= ${from} AND ${column} < ${until}`;
const IS_SALE = "o.paid_at IS NOT NULL AND o.status <> 'CANCELLED'";
// What each visitor did in the time, leaving out the admins' own visits.
const EVENTS = `ev AS (
  SELECT e.*, v.user_id, v.device, v.browser, v.source FROM visitor_events e
  JOIN visitors v ON v.id = e.visitor_id
  LEFT JOIN users u ON u.id = v.user_id
  WHERE ${inRange('e.created_at')} AND u.role IS DISTINCT FROM 'ADMIN')`;
const NOT_ADMIN = `NOT EXISTS (SELECT 1 FROM users u WHERE u.id = v.user_id AND u.role = 'ADMIN')`;

const breakdown = (column, range) =>
  query(`WITH ${EVENTS} SELECT ${column} AS name, count(DISTINCT visitor_id) AS visitors
         FROM ev GROUP BY ${column} ORDER BY visitors DESC, name`, range);

/** Visits, installs, sign-ups and orders between two dates, both included. */
export async function getAnalytics({ from: start, to: end }) {
  const range = [start, end];
  const [summary, people, funnel, daily, hours, pages, devices, sources, browsers, allTime] = await Promise.all([
    query(
      `WITH ${EVENTS} SELECT
         count(DISTINCT visitor_id) AS visitors,
         count(*) FILTER (WHERE kind = 'OPEN') AS opens,
         count(*) FILTER (WHERE kind = 'PAGE') AS "pageViews",
         count(*) FILTER (WHERE kind = 'INSTALL') AS installs,
         count(DISTINCT visitor_id) FILTER (WHERE in_app) AS "appVisitors",
         count(DISTINCT visitor_id) FILTER (WHERE NOT in_app) AS "browserVisitors",
         count(DISTINCT user_id) AS "loggedInVisitors"
       FROM ev`,
      range,
    ),
    query(
      `SELECT
         (SELECT count(*) FROM visitors v WHERE ${inRange('v.first_seen_at')} AND ${NOT_ADMIN}) AS "newVisitors",
         (SELECT count(*) FROM users WHERE role = 'USER' AND ${inRange('created_at')}) AS signups,
         (SELECT count(*) FROM orders o WHERE ${IS_SALE} AND ${inRange('o.paid_at')}) AS orders,
         (SELECT COALESCE(sum(total_paise), 0) FROM orders o WHERE ${IS_SALE} AND ${inRange('o.paid_at')}) AS "salesPaise"`,
      range,
    ),
    query(
      `WITH ${EVENTS} SELECT
         count(DISTINCT visitor_id) AS visited,
         count(DISTINCT visitor_id) FILTER (WHERE path LIKE '/food/%' OR path LIKE '/kitchen/%') AS "sawFood",
         count(DISTINCT visitor_id) FILTER (WHERE path LIKE '/checkout/%') AS checkout,
         (SELECT count(DISTINCT ev.visitor_id) FROM ev JOIN orders o ON o.customer_id = ev.user_id
          WHERE ${IS_SALE} AND ${inRange('o.paid_at')}) AS paid
       FROM ev`,
      range,
    ),
    query(
      `WITH ${EVENTS}, days AS (SELECT day::date FROM generate_series($1::date, $2::date, interval '1 day') AS day)
       SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
         (SELECT count(DISTINCT visitor_id) FROM ev WHERE ${india('ev.created_at')}::date = d.day) AS visitors,
         (SELECT count(*) FROM visitors v WHERE ${india('v.first_seen_at')}::date = d.day AND ${NOT_ADMIN}) AS "newVisitors",
         (SELECT count(*) FROM ev WHERE kind = 'INSTALL' AND ${india('ev.created_at')}::date = d.day) AS installs,
         (SELECT count(*) FROM users WHERE role = 'USER' AND ${india('created_at')}::date = d.day) AS signups,
         (SELECT count(*) FROM orders o WHERE ${IS_SALE} AND ${india('o.paid_at')}::date = d.day) AS orders
       FROM days d ORDER BY d.day`,
      range,
    ),
    query(
      `WITH ${EVENTS}, hours AS (SELECT generate_series(0, 23) AS hour)
       SELECT h.hour, count(ev.id) AS opens FROM hours h
       LEFT JOIN ev ON ev.kind = 'OPEN' AND extract(hour FROM ${india('ev.created_at')}) = h.hour
       GROUP BY h.hour ORDER BY h.hour`,
      range,
    ),
    query(
      `WITH ${EVENTS} SELECT path, count(*) AS views, count(DISTINCT visitor_id) AS visitors
       FROM ev WHERE kind = 'PAGE' GROUP BY path ORDER BY views DESC, path LIMIT 15`,
      range,
    ),
    breakdown('device', range),
    breakdown('source', range),
    breakdown('browser', range),
    query(`SELECT count(*) AS visitors, count(installed_at) AS installed, count(user_id) AS "withAccount"
           FROM visitors v WHERE ${NOT_ADMIN}`),
  ]);
  const totals = { ...summary.rows[0], ...people.rows[0] };
  return {
    from: start,
    to: end,
    summary: { ...totals, returningVisitors: Math.max(totals.visitors - totals.newVisitors, 0) },
    funnel: funnel.rows[0],
    daily: daily.rows,
    hours: hours.rows,
    pages: pages.rows,
    devices: devices.rows,
    sources: sources.rows,
    browsers: browsers.rows,
    allTime: allTime.rows[0],
  };
}
