-- A logo the admin uploads. Without one, the site shows its built-in logo.
ALTER TABLE platform_settings ADD COLUMN logo_image_key TEXT;
