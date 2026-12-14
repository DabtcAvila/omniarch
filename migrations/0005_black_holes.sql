-- Black holes with measured masses join the catalogue. An object can now be a black hole.
-- SQLite cannot change a CHECK rule in place, so the objects table is copied once, unchanged, into one that allows it.
CREATE TABLE objects_new (
  n INTEGER PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('planet', 'star', 'galaxy', 'blackhole')),
  name TEXT NOT NULL,
  host_n INTEGER,                         -- planets: number of their star
  registered TEXT NOT NULL,               -- day the number was issued
  updated TEXT NOT NULL,                  -- day of the last change
  version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'listed',  -- listed | unlisted (the source no longer lists it)
  fp TEXT NOT NULL,                       -- fingerprint of the source data, to detect change
  ra REAL, dec REAL,
  dist_pc REAL,                           -- stars, galaxies and black holes
  disc_pubdate TEXT, disc_year INTEGER, method TEXT,
  radius REAL, radius_calc INTEGER, mass REAL, mass_calc INTEGER,
  period REAL, light REAL, light_calc INTEGER, temp REAL,
  disputed INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL,                     -- full record as JSON, every value with its source
  origin TEXT NOT NULL DEFAULT 'exo'      -- exo: NASA · near: nearby stars · lvdb: nearby galaxies · bh: black holes
);
INSERT INTO objects_new (n, kind, name, host_n, registered, updated, version, status, fp, ra, dec, dist_pc, disc_pubdate, disc_year, method, radius, radius_calc, mass, mass_calc, period, light, light_calc, temp, disputed, data, origin)
  SELECT n, kind, name, host_n, registered, updated, version, status, fp, ra, dec, dist_pc, disc_pubdate, disc_year, method, radius, radius_calc, mass, mass_calc, period, light, light_calc, temp, disputed, data, origin FROM objects;
DROP TABLE objects;
ALTER TABLE objects_new RENAME TO objects;
CREATE UNIQUE INDEX objects_name ON objects (kind, name);
CREATE INDEX objects_host ON objects (host_n);
CREATE INDEX objects_recent ON objects (kind, disc_pubdate);

-- The list of black holes with measured masses: one row per black hole, with its record from the source.
CREATE TABLE IF NOT EXISTS black_holes (
  n INTEGER PRIMARY KEY,    -- the object's number (objects.n, or one registered by hand)
  key TEXT NOT NULL UNIQUE, -- its key in the copy
  dist_ly REAL NOT NULL,
  mass REAL NOT NULL,       -- in Suns: the value, or the middle of the range
  fp TEXT NOT NULL,         -- fingerprint of the source data, to detect change
  data TEXT NOT NULL        -- full record as JSON, every value with its source
);
