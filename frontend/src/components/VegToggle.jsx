import { createSavedStore } from '../utils/store.js';

// Remembered on this device, and the same on every page that lists food.
const vegOnly = createSavedStore('gharse-veg-only');

/** True while the customer wants to see only vegetarian food. */
export const useVegOnly = () => vegOnly.use() === true;

/** What to send with a food list request: only veg, or everything. */
export const vegFilter = (isVegOnly) => (isVegOnly ? { foodType: 'VEG' } : {});

/** For lists that come whole, such as sold-out food. */
export const keepVeg = (listings, isVegOnly) =>
  isVegOnly && listings ? listings.filter((listing) => listing.foodType !== 'NON_VEG') : listings;

const Mark = ({ isVeg = true }) => (
  <span className={`grid size-4 place-items-center rounded-[4px] border-2 bg-white ${isVeg ? 'border-leaf-600' : 'border-clay-600'}`} aria-hidden="true">
    {isVeg
      ? <span className="size-1.5 rounded-full bg-leaf-600" />
      : <span className="size-0 border-x-[3.5px] border-b-[6px] border-x-transparent border-b-clay-600" />}
  </span>
);

/**
 * Two halves, "All" and "Veg", with a pill that slides to the chosen one. Choosing "Veg"
 * shows only vegetarian food; "All" shows everything again.
 */
export function VegToggle({ className = '' }) {
  const isOn = useVegOnly();
  const half = 'relative z-10 flex flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 font-display text-base font-bold transition-colors duration-300';
  return (
    <div role="radiogroup" aria-label="Which food to show"
      className={`relative inline-grid h-11 w-48 shrink-0 grid-cols-2 rounded-full bg-white p-1 shadow-card ring-1 ring-line ${className}`}>
      <span aria-hidden="true" className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full shadow-md transition-all duration-300 ease-[cubic-bezier(0.3,1.3,0.5,1)] ${isOn
        ? 'translate-x-full bg-leaf-600 shadow-leaf-600/30' : 'translate-x-0 bg-wood-800 shadow-wood-800/25'}`} />
      <button type="button" role="radio" aria-checked={!isOn} onClick={() => vegOnly.set(false)}
        className={`tap ${half} ${isOn ? 'text-muted hover:text-ink' : 'text-white'}`}>
        <span className="flex -space-x-1"><Mark /><Mark isVeg={false} /></span> All
      </button>
      <button type="button" role="radio" aria-checked={isOn} onClick={() => vegOnly.set(true)}
        className={`tap ${half} ${isOn ? 'text-white' : 'text-leaf-700 hover:text-leaf-600'}`}>
        <Mark /> Veg
      </button>
    </div>
  );
}
