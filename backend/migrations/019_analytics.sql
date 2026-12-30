-- Visits counted by the site itself. A visitor is one browser: a random id it keeps in localStorage.
-- No name or phone number is kept here; user_id is set once that browser logs in.
CREATE TABLE visitors (
  id             TEXT PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9-]{16,64}$'),
  user_id        UUID REFERENCES users (id) ON DELETE SET NULL,
  -- ANDROID, IPHONE, COMPUTER or OTHER, read from the browser's user agent.
  device         TEXT NOT NULL,
  browser        TEXT NOT NULL,
  -- Where the first visit came from: WHATSAPP, GOOGLE, INSTAGRAM, FACEBOOK, DIRECT or OTHER.
  source         TEXT NOT NULL,
  first_seen_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- When the app was added to the home screen, as far as the browser tells.
  installed_at   TIMESTAMPTZ
);
CREATE INDEX visitors_first_seen_idx ON visitors (first_seen_at);
CREATE INDEX visitors_user_idx ON visitors (user_id);

-- OPEN: the site was opened. PAGE: a page was shown. INSTALL: the app was added.
CREATE TABLE visitor_events (
  id          BIGSERIAL PRIMARY KEY,
  visitor_id  TEXT NOT NULL REFERENCES visitors (id) ON DELETE CASCADE,
  kind        TEXT NOT NULL CHECK (kind IN ('OPEN', 'PAGE', 'INSTALL')),
  path        TEXT,
  -- Opened from the home-screen icon rather than in the browser.
  in_app      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX visitor_events_time_idx ON visitor_events (created_at);
CREATE INDEX visitor_events_visitor_idx ON visitor_events (visitor_id, created_at);
