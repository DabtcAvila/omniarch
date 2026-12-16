-- The Messier catalogue joins the Atlas: star clusters, nebulae and asterisms become kinds of object.
-- SQLite cannot change a CHECK rule in place, so the objects table is copied once, unchanged, into one that allows them.
CREATE TABLE objects_new (
  n INTEGER PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('planet', 'star', 'galaxy', 'blackhole', 'spacecraft', 'moon', 'asteroid', 'comet', 'cluster', 'nebula', 'asterism')),
  name TEXT NOT NULL,
  host_n INTEGER,
  registered TEXT NOT NULL,
  updated TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'listed',
  fp TEXT NOT NULL,
  ra REAL, dec REAL,
  dist_pc REAL,
  disc_pubdate TEXT, disc_year INTEGER, method TEXT,
  radius REAL, radius_calc INTEGER, mass REAL, mass_calc INTEGER,
  period REAL, light REAL, light_calc INTEGER, temp REAL,
  disputed INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL,
  origin TEXT NOT NULL DEFAULT 'exo'
);
INSERT INTO objects_new (n, kind, name, host_n, registered, updated, version, status, fp, ra, dec, dist_pc, disc_pubdate, disc_year, method, radius, radius_calc, mass, mass_calc, period, light, light_calc, temp, disputed, data, origin)
  SELECT n, kind, name, host_n, registered, updated, version, status, fp, ra, dec, dist_pc, disc_pubdate, disc_year, method, radius, radius_calc, mass, mass_calc, period, light, light_calc, temp, disputed, data, origin FROM objects;
DROP TABLE objects;
ALTER TABLE objects_new RENAME TO objects;
CREATE UNIQUE INDEX objects_name ON objects (kind, name);
CREATE INDEX objects_host ON objects (host_n);
CREATE INDEX objects_recent ON objects (kind, disc_pubdate);

-- The Messier catalogue: one row per object, with its record from SIMBAD. n is its Omniarch number:
-- an object the Atlas already held (Andromeda, Triangulum, two small galaxies) keeps its own.
CREATE TABLE IF NOT EXISTS messier (
  n INTEGER PRIMARY KEY,
  key TEXT NOT NULL UNIQUE, -- "M42"
  fp TEXT NOT NULL,
  data TEXT NOT NULL
);
