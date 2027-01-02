/**
 * The one picture shown wherever a food or kitchen has no photo: an empty plate seen from above,
 * with a fork and a spoon. Drawn rather than an emoji, so it looks the same on every phone.
 */
export const PlatePicture = ({ className = '' }) => (
  <svg viewBox="0 0 120 100" className={className} aria-hidden="true" focusable="false">
    {/* Fork */}
    <g fill="var(--color-wood-300)">
      <rect x="9" y="14" width="2.6" height="18" rx="1.3" />
      <rect x="14" y="14" width="2.6" height="18" rx="1.3" />
      <rect x="19" y="14" width="2.6" height="18" rx="1.3" />
      <path d="M8.5 30h13.6v3.5a6.8 6.8 0 0 1-4.3 6.3V84a2.5 2.5 0 0 1-5 0V39.8a6.8 6.8 0 0 1-4.3-6.3z" />
    </g>
    {/* Plate */}
    <circle cx="60" cy="50" r="36" fill="var(--color-wood-200)" />
    <circle cx="60" cy="48.5" r="35" fill="#fff" />
    <circle cx="60" cy="48.5" r="24" fill="var(--color-wood-50)" stroke="var(--color-wood-200)" strokeWidth="1.5" />
    <path d="M44 38a20 20 0 0 1 10-7" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.9" />
    {/* Spoon */}
    <g fill="var(--color-wood-300)">
      <ellipse cx="104" cy="25" rx="7" ry="10" />
      <rect x="101.6" y="33" width="4.8" height="53" rx="2.4" />
    </g>
  </svg>
);
