import { useSyncExternalStore } from 'react';
import { createStore } from '../utils/store.js';

const phone = window.matchMedia('(max-width: 767px)');
const onChange = (target, ...events) => (listener) => {
  events.forEach((event) => target.addEventListener(event, listener));
  return () => events.forEach((event) => target.removeEventListener(event, listener));
};

const watchPhone = onChange(phone, 'change');
export const useIsMobile = () => useSyncExternalStore(watchPhone, () => phone.matches);

const watchNetwork = onChange(window, 'online', 'offline');
export const useIsOnline = () => useSyncExternalStore(watchNetwork, () => navigator.onLine);

// Chrome offers the install prompt once and early, so it is caught here for later.
const installPrompt = createStore(null);
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt.set(event);
});
window.addEventListener('appinstalled', () => installPrompt.set(null));

export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

/**
 * `mode` is 'prompt', 'ios' (needs manual steps) or null when installing is not possible.
 * `help` is the same, but on any phone browser falls back to 'menu': the browser's own menu
 * can still add the app when it gives no install prompt, for example after a "Not now".
 */
export function useInstall() {
  const prompt = installPrompt.use();
  const isPhone = useIsMobile();
  let mode = null;
  if (!isInstalled()) {
    if (prompt) mode = 'prompt';
    else if (isIos()) mode = 'ios';
  }
  return {
    mode,
    help: mode ?? (isPhone && !isInstalled() ? 'menu' : null),
    async install() {
      await prompt.prompt();
      installPrompt.set(null);
    },
  };
}
