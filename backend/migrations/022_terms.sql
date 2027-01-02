-- When someone agreed to the Terms & Conditions at sign-up, and which version. Accounts made
-- before the terms existed, and admin accounts made on the server, have none.
ALTER TABLE users
  ADD COLUMN terms_accepted_at TIMESTAMPTZ,
  ADD COLUMN terms_version TEXT;
