import { useFilters } from '../hooks/useFilters.js';
import { dayFromNow } from '../utils/format.js';
import { Chip, Field } from './ui.jsx';

const today = () => dayFromNow(0);
const RANGES = [
  ['Today', () => ({ from: today(), to: today() })],
  ['7 days', () => ({ from: dayFromNow(-6), to: today() })],
  ['30 days', () => ({ from: dayFromNow(-29), to: today() })],
  ['This year', () => ({ from: `${today().slice(0, 4)}-01-01`, to: today() })],
];

/** The dates a report covers, kept in the address. The last 30 days when none are chosen. */
export function useDateRange() {
  const [filters, change] = useFilters('from', 'to');
  return [{ from: filters.from || dayFromNow(-29), to: filters.to || today() }, change];
}

/** Quick choices, then two date fields. `problem` is the server's message about the dates. */
export function DateRange({ range, change, problem }) {
  return (
    <div className="mb-6 flex flex-col gap-3">
      <div className="scroll-row -mx-4 scroll-px-4 gap-2 px-4 md:mx-0 md:flex-wrap md:px-0">
        {RANGES.map(([label, get]) => {
          const { from, to } = get();
          return <Chip key={label} selected={from === range.from && to === range.to} onClick={() => change({ from, to })}>{label}</Chip>;
        })}
      </div>
      <div className="grid max-w-md grid-cols-2 gap-3">
        <Field label="From" type="date" value={range.from} max={today()} onChange={(event) => change({ from: event.target.value })} />
        <Field label="To" type="date" value={range.to} max={today()} onChange={(event) => change({ to: event.target.value })} />
      </div>
      {problem && <p role="alert" className="font-medium text-clay-600">{problem}</p>}
    </div>
  );
}
