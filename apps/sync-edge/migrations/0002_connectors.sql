-- An assistant's key, such as Claude's (ADR-0064), is listed and removed
-- like a device. This is null for a device; for a key it holds its owner's
-- time zone, so that "today" is their day.
ALTER TABLE devices ADD COLUMN connector_zone TEXT;
