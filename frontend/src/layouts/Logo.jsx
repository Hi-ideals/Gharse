import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { homeQuery } from '../api/queries.js';

export const BUILT_IN_LOGO = '/logo.webp';
// index.html reads this too, so the loading screen shows the same logo.
const SAVED = 'gharse-logo';

export const savedLogoUrl = () => {
  try { return localStorage.getItem(SAVED); } catch { return null; }
};

/** The logo the admin uploaded, or the built-in one. Until the server answers, the last one seen. */
export function useLogoUrl() {
  const { data } = useQuery(homeQuery());
  const url = data ? (data.logo?.url ?? null) : savedLogoUrl();
  useEffect(() => {
    if (!data) return;
    try {
      if (data.logo) localStorage.setItem(SAVED, data.logo.url);
      else localStorage.removeItem(SAVED);
    } catch { /* Private mode: the logo is simply fetched again. */ }
  }, [data]);
  return url ?? BUILT_IN_LOGO;
}

/**
 * The height comes from `className`. Any shape of logo fits: a wide one is held to `maxWidth`
 * and shrinks inside that box instead of pushing the header apart.
 */
export function LogoImage({ className = 'h-16', maxWidth = 'max-w-[min(42vw,13rem)]', alt = 'Gharse' }) {
  const src = useLogoUrl();
  const builtIn = src === BUILT_IN_LOGO;
  return (
    <img src={src} alt={alt} {...(builtIn && { width: 720, height: 463 })}
      className={`w-auto object-contain object-left ${maxWidth} ${className}`} />
  );
}

export const Logo = (props) => (
  <Link to="/" viewTransition className="inline-block shrink-0">
    <LogoImage alt="Gharse, home" {...props} />
  </Link>
);
