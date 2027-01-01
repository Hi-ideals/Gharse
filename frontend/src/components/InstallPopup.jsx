import { Download, EllipsisVertical, Share, SquarePlus } from 'lucide-react';
import { useEffect } from 'react';
import { useInstall } from '../hooks/device.js';
import { useSheet } from '../hooks/useSheet.js';
import { createSavedStore } from '../utils/store.js';
import { MenuRow } from './MenuList.jsx';
import { Sheet } from './Sheet.jsx';
import { Button } from './ui.jsx';

// When the popup may show again, remembered on this device. Older builds stored `true` here,
// which counts as "now", so those people get one more offer.
const nextShow = createSavedStore('lf-install-popup-seen');
const DELAY_MS = 2500;
const ASK_AGAIN_MS = 3 * 86_400_000;

const PERKS = [
  ['⚡', 'Opens in a tap, straight from your home screen'],
  ['🔔', 'Hear at once when your food is cooked and on its way'],
  ['📦', 'Uses very little space, and no app store needed'],
];

/**
 * Offers to install the app a moment after someone opens it, and again 3 days after each
 * "Maybe later". It shows only where installing is possible and the app is not installed yet.
 */
export function InstallPopup() {
  const { mode, help, install } = useInstall();
  const showAt = Number(nextShow.use()) || 0;
  const sheet = useSheet('install-app');

  useEffect(() => {
    if (!mode || Date.now() < showAt) return undefined;
    const timer = setTimeout(() => {
      nextShow.set(Date.now() + ASK_AGAIN_MS);
      sheet.open();
    }, DELAY_MS);
    return () => clearTimeout(timer);
    // `sheet` changes with every page and must not restart the wait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, showAt]);

  const installNow = async () => {
    sheet.close();
    await install();
  };

  return (
    <Sheet isOpen={sheet.isOpen} onClose={sheet.close} title="Get the Gharse app 📲">
      <div className="flex items-center gap-4 rounded-3xl bg-wood-800 p-4 text-white">
        <img src="/api/v1/brand/icon-192.png" alt="" className="size-16 rounded-2xl shadow-lg" />
        <div className="leading-snug">
          <p className="font-display text-xl font-bold">Gharse</p>
          <p className="text-gold-300">Homemade food, made with love.</p>
        </div>
      </div>
      <ul className="mt-4 space-y-2.5">
        {PERKS.map(([emoji, text]) => (
          <li key={text} className="flex items-center gap-3 text-lg leading-snug">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gold-100 text-xl" aria-hidden="true">{emoji}</span>
            {text}
          </li>
        ))}
      </ul>
      {help === 'menu' && (
        <div className="mt-5 rounded-2xl bg-wood-50 p-4 text-lg leading-relaxed">
          <p className="font-semibold">To add it to your phone:</p>
          <p>1. Tap <EllipsisVertical className="inline size-5 align-text-bottom" aria-label="the menu" /> at the top right of your browser.</p>
          <p>2. Choose <SquarePlus className="inline size-5 align-text-bottom" aria-hidden="true" /> “Install app” or “Add to Home screen”.</p>
          <Button className="mt-4 w-full" onClick={sheet.close}>Got it</Button>
        </div>
      )}
      {help === 'menu' ? null : help === 'ios' ? (
        <div className="mt-5 rounded-2xl bg-wood-50 p-4 text-lg leading-relaxed">
          <p className="font-semibold">To add it on iPhone:</p>
          <p>1. Tap <Share className="inline size-5 align-text-bottom" aria-label="Share" /> Share at the bottom of Safari.</p>
          <p>2. Choose <SquarePlus className="inline size-5 align-text-bottom" aria-hidden="true" /> “Add to Home Screen”.</p>
          <Button className="mt-4 w-full" onClick={sheet.close}>Got it</Button>
        </div>
      ) : (
        <div className="mt-5 flex flex-col gap-2">
          <Button className="w-full shadow-lg shadow-gold-400/40" onClick={installNow}>Install the app</Button>
          <Button variant="quiet" className="w-full" onClick={sheet.close}>Maybe later</Button>
        </div>
      )}
    </Sheet>
  );
}

/** "Install the app" in account menus, on every phone browser where the app is not installed yet. */
export function InstallRow() {
  const { mode, help, install } = useInstall();
  const sheet = useSheet('install-app');
  if (!help) return null;
  return <MenuRow Icon={Download} onClick={mode === 'prompt' ? install : sheet.open}>Install the app</MenuRow>;
}
