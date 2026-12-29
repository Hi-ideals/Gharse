import { useMemo } from 'react';

const MAX_TILT = 7;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Makes an element lean toward the mouse, or toward a finger while it presses. Spread the
 * result on the element, give it the `tilt` class, and put a `tilt-shine` span inside it.
 */
export function useTilt() {
  return useMemo(() => {
    const lean = (event) => {
      if (calm()) return;
      const card = event.currentTarget;
      const box = card.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width;
      const y = (event.clientY - box.top) / box.height;
      // A finger presses the card in where it touches; a mouse only leans it a little.
      const strength = event.pointerType === 'mouse' ? 1 : 0.6;
      card.style.setProperty('--ry', `${((x - 0.5) * 2 * MAX_TILT * strength).toFixed(2)}deg`);
      card.style.setProperty('--rx', `${((0.5 - y) * 2 * MAX_TILT * strength).toFixed(2)}deg`);
      card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
      card.dataset.tilting = '';
    };
    const rest = (event) => {
      const card = event.currentTarget;
      card.style.removeProperty('--rx');
      card.style.removeProperty('--ry');
      delete card.dataset.tilting;
    };
    return {
      onPointerMove: (event) => { if (event.pointerType === 'mouse') lean(event); },
      onPointerDown: (event) => { if (event.pointerType !== 'mouse') lean(event); },
      onPointerLeave: rest,
      onPointerUp: (event) => { if (event.pointerType !== 'mouse') rest(event); },
      // A finger that starts scrolling lets go of the card.
      onPointerCancel: rest,
    };
  }, []);
}
