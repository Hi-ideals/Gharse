import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { currentAccessToken } from '../api/client.js';
import { isInstalled } from '../hooks/device.js';

// Counts visits for the admin's Analytics page. Each browser keeps one random id. It holds no
// name or phone number; the server links it to the account once the browser logs in.
const KEY = 'gharse-visitor';
// The first visit goes soon, so a quick reload cannot lose where it came from; later ones are grouped.
const FIRST_AFTER = 300;
const SEND_AFTER = 2000;
let sentOnce = false;

function visitorId() {
  try {
    let id = localStorage.getItem(KEY);
    if (!/^[A-Za-z0-9-]{16,64}$/.test(id ?? '')) {
      id = crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    // Storage is blocked, for example in some private windows: those visits are not counted.
    return null;
  }
}

// Where this visit came from: a link's utm_source, or the other site that linked here.
function arrival() {
  const utm = new URLSearchParams(location.search).get('utm_source') ?? undefined;
  let referrer;
  try {
    if (document.referrer && new URL(document.referrer).origin !== location.origin) referrer = document.referrer.slice(0, 500);
  } catch { /* not a web address */ }
  return utm || referrer ? { utm: utm?.slice(0, 100), referrer } : undefined;
}

const id = visitorId();
let source = arrival();
let waiting = [];
let timer = null;

function send() {
  clearTimeout(timer);
  timer = null;
  if (!id || !waiting.length) return;
  sentOnce = true;
  const token = currentAccessToken();
  const body = JSON.stringify({ visitorId: id, ...(source && { source }), events: waiting.splice(0, 30) });
  source = undefined;
  // keepalive lets the last visit through while the page closes. Failures are simply dropped.
  fetch('/api/v1/track', {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body,
  }).catch(() => {});
  if (waiting.length) send();
}

// The admin's own pages are not visits. They only tell the server this browser is an admin's,
// so the pages it saw before logging in are left out too.
let linked = false;
function linkAdmin() {
  const token = currentAccessToken();
  if (!id || linked || !token) return;
  linked = true;
  fetch('/api/v1/track', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ visitorId: id, events: [] }),
  }).catch(() => { linked = false; });
}

function note(kind, path) {
  if (path?.startsWith('/admin')) { setTimeout(linkAdmin, 1500); return; }
  if (!id) return;
  waiting.push({ kind, ...(path && { path }), inApp: isInstalled() });
  timer ??= setTimeout(send, sentOnce ? SEND_AFTER : FIRST_AFTER);
}

note('OPEN', location.pathname);
window.addEventListener('appinstalled', () => { note('INSTALL'); send(); });
// Leaving or hiding the page sends what is waiting.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') send(); });
window.addEventListener('pagehide', send);

/** Counts each page shown. Used once, at the top of the app. */
export function usePageVisits() {
  const { pathname } = useLocation();
  useEffect(() => { note('PAGE', pathname); }, [pathname]);
}
