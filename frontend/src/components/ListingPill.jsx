import { timeLeft } from '../utils/format.js';
import { Pill } from './ui.jsx';

/** What a seller needs to know about their food at a glance. */
export function ListingPill({ listing }) {
  const { status, isOrderable, orderDeadline, approval } = listing;
  if (status === 'DRAFT') return <Pill tone="closed">📝 Draft</Pill>;
  if (status === 'REMOVED') return <Pill tone="urgent">⚠️ Removed</Pill>;
  // Sent in but not approved yet: customers cannot see it.
  if (approval === 'PENDING') return <Pill>⏳ Waiting for approval</Pill>;
  if (approval === 'REJECTED') return <Pill tone="urgent">✏️ Needs changes</Pill>;
  if (status === 'CLOSED') return <Pill tone="closed">Stopped</Pill>;
  if (isOrderable) return <Pill tone="done">🟢 On sale</Pill>;
  return timeLeft(orderDeadline).closed ? <Pill tone="closed">⏰ Orders closed</Pill> : <Pill>🎉 Sold out</Pill>;
}

/** Changes to approved food that wait for the admin, or were sent back. */
export function ChangesPill({ listing }) {
  if (listing.changes === 'PENDING') return <Pill>⏳ Changes waiting</Pill>;
  if (listing.changes === 'REJECTED') return <Pill tone="urgent">✏️ Changes need fixes</Pill>;
  return null;
}

/** What to tell the seller after saving or publishing, from the food as the server now has it. */
export function savedMessage(listing, published = false) {
  if (listing.status === 'PUBLISHED' && listing.approval === 'PENDING') return 'Sent to the admin for approval ⏳';
  if (listing.changes === 'PENDING') return 'Saved. Customers see your changes once the admin approves them ⏳';
  if (published && listing.approval === 'APPROVED') return 'Your food is on sale 🎉';
  return 'Saved ✅';
}
