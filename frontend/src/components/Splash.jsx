/** The loading screen while a page's code arrives. Its look is in index.html, which shows it first. */
export const Splash = () => (
  <div className="splash" role="status" aria-label="Loading">
    <div className="splash-ring"><img src="/logo.webp" alt="Gharse" width="720" height="463" /></div>
    <div className="splash-dots" aria-hidden="true"><i /><i /><i /></div>
    <p>Cooking up something tasty…</p>
  </div>
);
