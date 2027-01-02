-- The admin approves food before customers see it.
--
-- `approval` is about the version customers see. Food never approved is PENDING (waiting) or
-- REJECTED (sent back with `review_note`) and is shown to no customer.
--
-- Once approved, the seller's later changes to the photos, name, details, food type, category or
-- price do not touch the approved version. They wait in `pending_changes` (the changed fields and
-- the new photo order) and in photos marked ADDED or REMOVING, and `changes_status` says whether the
-- admin has them (PENDING) or sent them back (REJECTED). Customers keep seeing the approved version.
CREATE TYPE listing_approval AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- Food already listed stays on sale: it was never reviewed, but it was never hidden either.
ALTER TABLE listings
  ADD COLUMN approval listing_approval NOT NULL DEFAULT 'APPROVED',
  ADD COLUMN pending_changes JSONB,
  ADD COLUMN changes_status listing_approval,
  ADD COLUMN review_note TEXT,
  -- When the seller last sent something to check. The admin's approval must name it, so a change
  -- made while the admin was looking is never approved unseen.
  ADD COLUMN submitted_at TIMESTAMPTZ,
  ADD COLUMN reviewed_at TIMESTAMPTZ,
  ADD CONSTRAINT listings_changes_check CHECK (changes_status IS NULL OR changes_status <> 'APPROVED'),
  ADD CONSTRAINT listings_changes_need_approval CHECK (changes_status IS NULL OR approval = 'APPROVED');
-- From now on, new food waits for the admin.
ALTER TABLE listings ALTER COLUMN approval SET DEFAULT 'PENDING';

CREATE INDEX listings_review_idx ON listings (submitted_at)
  WHERE approval = 'PENDING' OR changes_status = 'PENDING';

-- LIVE: seen by customers. ADDED: new, waiting. REMOVING: still seen until the change is approved.
CREATE TYPE listing_image_state AS ENUM ('LIVE', 'ADDED', 'REMOVING');
ALTER TABLE listing_images
  ADD COLUMN state listing_image_state NOT NULL DEFAULT 'LIVE',
  -- SHA-256 of the saved file, and of the file the seller uploaded. A copy of approved food
  -- downloads and uploads the saved file, so matching the two proves a photo is unchanged.
  ADD COLUMN file_hash TEXT,
  ADD COLUMN upload_hash TEXT;
