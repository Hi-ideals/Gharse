import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { analyticsQuery } from '../../api/admin.js';
import { StatTile } from '../../components/admin.jsx';
import { DateRange, useDateRange } from '../../components/DateRange.jsx';
import { Button, Card, Chip, LoadError, Skeleton } from '../../components/ui.jsx';
import { useTitle } from '../../hooks/useTitle.js';
import { TabPage } from '../../layouts/Page.jsx';
import { count, formatPrice } from '../../utils/format.js';

export function AnalyticsPage() {
  useTitle('Analytics');
  const [range, change] = useDateRange();
  const { data: report, error, isPending, isFetching, refetch } = useQuery({
    ...analyticsQuery(range),
    placeholderData: (previous) => previous,
  });
  const problem = error && Object.values(error.fields ?? {})[0];
  return (
    <TabPage title="Analytics" width="max-w-6xl" action={report && !problem && <CsvButton report={report} />}>
      <DateRange range={range} change={change} problem={problem} />
      {isPending && <Skeleton className="h-96 rounded-3xl" />}
      {error && !problem && !report && <LoadError error={error} retry={refetch} />}
      {report && !problem && (
        <div className={`flex flex-col gap-6 transition-opacity ${isFetching ? 'opacity-60' : ''}`}><Report report={report} /></div>
      )}
    </TabPage>
  );
}

const percent = (part, whole) => (whole ? `${Math.round((part / whole) * 100)}%` : '0%');
const number = new Intl.NumberFormat('en-IN');

function Report({ report }) {
  const { summary, allTime } = report;
  return (
    <>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Visitors" value={number.format(summary.visitors)} note={`${summary.newVisitors} new, ${summary.returningVisitors} came back`} />
        <StatTile label="App installs" value={number.format(summary.installs)} note={`${number.format(allTime.installed)} in all`} />
        <StatTile label="Used the app" value={number.format(summary.appVisitors)} note={`${summary.browserVisitors} used the browser`} />
        <StatTile label="Times opened" value={number.format(summary.opens)} note={count(summary.pageViews, 'page view')} />
        <StatTile label="Sign-ups" value={number.format(summary.signups)} note="new customer accounts" />
        <StatTile label="Visitors logged in" value={number.format(summary.loggedInVisitors)} note={`${percent(summary.loggedInVisitors, summary.visitors)} of visitors`} />
        <StatTile label="Orders" value={number.format(summary.orders)} note={`${formatPrice(summary.salesPaise)} sales`} />
        <StatTile label="Visitors so far" value={number.format(allTime.visitors)} note={`${number.format(allTime.withAccount)} with an account`} />
      </dl>
      <Funnel funnel={report.funnel} />
      <DailyChart daily={report.daily} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Shares title="Devices" rows={report.devices} names={DEVICES} />
        <Shares title="Came from" rows={report.sources} names={SOURCES} />
        <Shares title="Browsers" rows={report.browsers} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Hours hours={report.hours} />
        <Pages pages={report.pages} />
      </div>
      <p className="text-sm text-muted">
        Counted by this site since it started counting. Clearing the browser, a private window or another browser counts as a new visitor until they log in.
        iPhones do not say when the app is added, so the first time it is opened from the home screen counts as the install. The admins&rsquo; own visits are left out.
      </p>
    </>
  );
}

const DEVICES = { ANDROID: 'Android phone', IPHONE: 'iPhone or iPad', COMPUTER: 'Computer', OTHER: 'Other' };
const SOURCES = { DIRECT: 'Typed or opened directly', WHATSAPP: 'WhatsApp', GOOGLE: 'Google', INSTAGRAM: 'Instagram', FACEBOOK: 'Facebook', OTHER: 'Other websites' };

function Funnel({ funnel }) {
  const steps = [
    ['Visited', funnel.visited],
    ['Opened a food or kitchen', funnel.sawFood],
    ['Started to order', funnel.checkout],
    ['Paid for an order', funnel.paid],
  ];
  return (
    <Card>
      <h2 className="text-xl">From visit to order</h2>
      <p className="mb-4 text-muted">How many visitors reached each step.</p>
      <ol className="flex flex-col gap-3">
        {steps.map(([label, value], index) => (
          <li key={label}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">{label}</span>
              <span className="tabular-nums"><strong className="font-display text-lg">{number.format(value)}</strong> <span className="text-sm text-muted">{index ? `${percent(value, steps[index - 1][1])} of the step before` : 'visitors'}</span></span>
            </div>
            <div className="mt-1 h-3 rounded-full bg-wood-100">
              <div className="h-3 rounded-full bg-wood-600" style={{ width: percent(value, funnel.visited), minWidth: value ? 6 : 0 }} />
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

const METRICS = [
  ['visitors', 'Visitors'], ['newVisitors', 'New visitors'], ['installs', 'Installs'], ['signups', 'Sign-ups'], ['orders', 'Orders'],
];
const dayName = (() => {
  const format = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short' });
  return (day) => format.format(new Date(`${day}T00:00:00Z`));
})();

/** Days stay days up to about six weeks; longer times are shown by week, so bars stay readable. */
function group(daily) {
  const size = daily.length <= 45 ? 1 : daily.length <= 182 ? 7 : 30;
  const bars = [];
  for (let start = 0; start < daily.length; start += size) {
    const days = daily.slice(start, start + size);
    const bar = { from: days[0].date, to: days.at(-1).date };
    for (const [key] of METRICS) bar[key] = days.reduce((sum, day) => sum + day[key], 0);
    bar.label = size === 1 ? dayName(bar.from) : `${dayName(bar.from)} to ${dayName(bar.to)}`;
    bars.push(bar);
  }
  return { unit: { 1: 'day', 7: 'week', 30: '30 days' }[size], bars };
}

function DailyChart({ daily }) {
  const [metric, setMetric] = useState('visitors');
  const [active, setActive] = useState(null);
  const [asTable, setAsTable] = useState(false);
  const { unit, bars } = group(daily);
  const top = Math.max(4, ...bars.map((bar) => bar[metric]));
  const nice = Math.ceil(top / 4) * 4;
  const every = Math.ceil(bars.length / 5);
  const shown = bars[active];
  const label = METRICS.find(([key]) => key === metric)[1];
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="text-xl">Per {unit}</h2>
        <Button variant="quiet" className="min-h-11! px-3! text-base!" onClick={() => setAsTable(!asTable)}>{asTable ? 'Show chart' : 'Show table'}</Button>
      </div>
      {asTable ? <DailyTable bars={bars} unit={unit} /> : (
        <>
          <div className="scroll-row -mx-5 mb-3 gap-2 px-5">
            {METRICS.map(([key, name]) => <Chip key={key} selected={metric === key} onClick={() => setMetric(key)}>{name}</Chip>)}
          </div>
          <p className="mb-3 min-h-12 leading-tight" aria-live="polite">
            {shown
              ? <><strong className="font-display text-xl">{number.format(shown[metric])}</strong> <span className="text-muted">{label.toLowerCase()} on {shown.label}<br />{shown.visitors} visitors, {shown.installs} installs, {shown.signups} sign-ups, {shown.orders} orders</span></>
              : <span className="text-muted">Point at or tap a bar for its numbers.</span>}
          </p>
          <div className="flex gap-2">
            <div className="flex h-48 flex-col-reverse justify-between text-right text-xs text-muted" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((step) => <span key={step} className="-my-2 leading-4">{(nice / 4) * step}</span>)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="relative flex h-48 items-end border-b border-wood-300" onPointerLeave={() => setActive(null)}>
                {[1, 2, 3, 4].map((step) => <span key={step} className="absolute inset-x-0 h-px bg-line" style={{ bottom: `${step * 25}%` }} aria-hidden="true" />)}
                {bars.map((bar, index) => (
                  <button key={bar.from} type="button" aria-label={`${bar.label}: ${bar[metric]} ${label.toLowerCase()}`}
                    onPointerEnter={() => setActive(index)} onFocus={() => setActive(index)} onClick={() => setActive(index)}
                    className="relative flex h-full min-w-0 flex-1 items-end justify-center px-px outline-offset-0">
                    <span className={`w-full max-w-6 rounded-t-sm transition-colors ${active === null || active === index ? 'bg-wood-600' : 'bg-wood-300'}`}
                      style={{ height: `${(bar[metric] / nice) * 100}%`, minHeight: bar[metric] ? 2 : 0 }} />
                  </button>
                ))}
              </div>
              <div className="flex text-xs text-muted" aria-hidden="true">
                {bars.map((bar, index) => (
                  <span key={bar.from} className="relative h-5 min-w-0 flex-1">
                    {index % every === 0 && <span className={`absolute top-1 whitespace-nowrap ${bars.length > 1 && index === 0 ? 'left-0' : 'left-1/2 -translate-x-1/2'}`}>{dayName(bar.from)}</span>}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}

const DailyTable = ({ bars, unit }) => (
  <div className="max-h-96 overflow-auto">
    <table className="w-full text-right tabular-nums">
      <thead className="sticky top-0 bg-white text-sm text-muted">
        <tr><th className="py-2 text-left font-semibold capitalize">{unit}</th>{METRICS.map(([key, name]) => <th key={key} className="px-1 font-semibold">{name}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-line">
        {bars.map((bar) => (
          <tr key={bar.from}><td className="py-2 text-left">{bar.label}</td>{METRICS.map(([key]) => <td key={key} className="px-1">{bar[key]}</td>)}</tr>
        ))}
      </tbody>
    </table>
  </div>
);

/** A share of visitors for each name, largest first. */
function Shares({ title, rows, names = {} }) {
  const total = rows.reduce((sum, row) => sum + row.visitors, 0);
  return (
    <Card>
      <h2 className="mb-3 text-xl">{title}</h2>
      {!rows.length && <p className="text-muted">No visits in this time.</p>}
      <ul className="flex flex-col gap-3">
        {rows.map((row) => (
          <li key={row.name}>
            <div className="flex justify-between gap-3"><span className="font-medium">{names[row.name] ?? row.name}</span><span className="tabular-nums">{row.visitors} <span className="text-sm text-muted">· {percent(row.visitors, total)}</span></span></div>
            <div className="mt-1 h-2 rounded-full bg-wood-100"><div className="h-2 rounded-full bg-wood-600" style={{ width: percent(row.visitors, total) }} /></div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const hourName = (hour) => `${hour % 12 || 12}${hour < 12 ? 'am' : 'pm'}`;

function Hours({ hours }) {
  const [active, setActive] = useState(null);
  const top = Math.max(1, ...hours.map((hour) => hour.opens));
  const busiest = hours.reduce((best, hour) => (hour.opens > best.opens ? hour : best), hours[0]);
  const shown = hours[active];
  return (
    <Card>
      <h2 className="text-xl">Busiest hours</h2>
      <p className="mb-3 min-h-6 text-muted" aria-live="polite">
        {shown ? `${hourName(shown.hour)} to ${hourName((shown.hour + 1) % 24)}: opened ${count(shown.opens, 'time')}`
          : busiest.opens ? `Most opened around ${hourName(busiest.hour)}, India time.` : 'No visits in this time.'}
      </p>
      <div className="flex h-32 items-end gap-px border-b border-wood-300" onPointerLeave={() => setActive(null)}>
        {hours.map((hour, index) => (
          <button key={hour.hour} type="button" aria-label={`${hourName(hour.hour)}: ${hour.opens}`}
            onPointerEnter={() => setActive(index)} onFocus={() => setActive(index)} onClick={() => setActive(index)}
            className="flex h-full flex-1 items-end">
            <span className={`w-full rounded-t-sm ${active === null || active === index ? 'bg-wood-600' : 'bg-wood-300'}`}
              style={{ height: `${(hour.opens / top) * 100}%`, minHeight: hour.opens ? 2 : 0 }} />
          </button>
        ))}
      </div>
      <div className="flex justify-between text-xs text-muted" aria-hidden="true"><span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>11pm</span></div>
    </Card>
  );
}

const PAGE_NAMES = {
  '/': 'Home', '/browse': 'Browse food', '/food/:id': 'A food', '/kitchens': 'Kitchens', '/kitchen/:id': 'A kitchen',
  '/checkout/:id': 'Checkout', '/orders': 'My orders', '/orders/:id': 'An order', '/login': 'Log in', '/register': 'Sign up',
  '/account': 'Account', '/notifications': 'Notifications', '/help': 'Help', '/bulk/new': 'Bulk order request', '/seller': 'Seller home',
  '/seller/orders': 'Seller orders', '/seller/food': 'Seller food', '/delivery': 'Delivery requests', '/delivery/mine': 'My deliveries',
};

function Pages({ pages }) {
  return (
    <Card>
      <h2 className="mb-2 text-xl">Most opened pages</h2>
      {!pages.length && <p className="text-muted">No visits in this time.</p>}
      <table className="w-full tabular-nums">
        {pages.length > 0 && <thead className="text-sm text-muted"><tr><th className="py-1 text-left font-semibold">Page</th><th className="text-right font-semibold">Views</th><th className="text-right font-semibold">Visitors</th></tr></thead>}
        <tbody className="divide-y divide-line">
          {pages.map((page) => (
            <tr key={page.path}>
              <td className="py-2 pr-2"><span className="block font-medium leading-tight">{PAGE_NAMES[page.path] ?? page.path}</span>{PAGE_NAMES[page.path] && <span className="text-sm text-muted">{page.path}</span>}</td>
              <td className="text-right">{page.views}</td><td className="text-right">{page.visitors}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

/** The day-by-day numbers as a spreadsheet file. */
function CsvButton({ report }) {
  const download = () => {
    const head = ['Date', 'Visitors', 'New visitors', 'Installs', 'Sign-ups', 'Orders'];
    const lines = report.daily.map((day) => [day.date, day.visitors, day.newVisitors, day.installs, day.signups, day.orders]);
    const csv = [head, ...lines].map((line) => line.join(',')).join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = `gharse-analytics-${report.from}-to-${report.to}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };
  return (
    <Button variant="outline" className="min-h-11! px-3! text-base!" onClick={download}>
      <Download className="size-5" aria-hidden="true" /> <span className="max-md:sr-only">Download</span> CSV
    </Button>
  );
}
