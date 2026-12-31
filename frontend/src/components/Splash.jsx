import { BUILT_IN_LOGO, savedLogoUrl } from '../layouts/Logo.jsx';

/** The loading screen while a page's code arrives. Its look is in index.html, which shows it first. */
export const Splash = () => (
  <div className="splash" role="status" aria-label="Loading">
    <div className="splash-ring"><img src={savedLogoUrl() ?? BUILT_IN_LOGO} alt="Gharse" /></div>
    <div className="splash-dots" aria-hidden="true"><i /><i /><i /></div>
    <p>Cooking up something tasty…</p>
  </div>
);
