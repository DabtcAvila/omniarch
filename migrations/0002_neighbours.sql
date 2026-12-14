-- Nearby stars: everything known within 10 parsecs of the Sun.
-- Each one is an object with its own number. A star that already has planets in the
-- catalogue keeps its number: the row here points to it.

-- Where a record came from. exo: the exoplanet source. near: only the list of nearby stars.
ALTER TABLE objects ADD COLUMN origin TEXT NOT NULL DEFAULT 'exo';

CREATE TABLE IF NOT EXISTS neighbours (
  n INTEGER PRIMARY KEY,   -- the object's number (objects.n, or an object registered by hand)
  key TEXT NOT NULL UNIQUE, -- its name in the source table
  sys INTEGER NOT NULL,    -- system number in the source table
  dist_ly REAL NOT NULL,
  fp TEXT NOT NULL,        -- fingerprint of the source data, to detect change
  data TEXT NOT NULL       -- full record as JSON, every value with its source
);
CREATE INDEX IF NOT EXISTS neighbours_sys ON neighbours (sys);
