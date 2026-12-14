-- Catalogue of worlds outside the Solar System, and their stars.
-- One row per object. `n` is the number in OMN-OBJ-0000xxxx and never changes.
CREATE TABLE IF NOT EXISTS objects (
  n INTEGER PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('planet', 'star')),
  name TEXT NOT NULL,
  host_n INTEGER,                         -- planets: number of their star
  registered TEXT NOT NULL,               -- day the number was issued
  updated TEXT NOT NULL,                  -- day of the last change
  version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'listed',  -- listed | unlisted (the source no longer lists it)
  fp TEXT NOT NULL,                       -- fingerprint of the source data, to detect change
  ra REAL, dec REAL,
  dist_pc REAL,                           -- stars
  disc_pubdate TEXT, disc_year INTEGER, method TEXT,
  radius REAL, radius_calc INTEGER, mass REAL, mass_calc INTEGER,
  period REAL, light REAL, light_calc INTEGER, temp REAL,
  disputed INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL                      -- full record as JSON, every value with its source
);
CREATE UNIQUE INDEX IF NOT EXISTS objects_name ON objects (kind, name);
CREATE INDEX IF NOT EXISTS objects_host ON objects (host_n);
CREATE INDEX IF NOT EXISTS objects_recent ON objects (kind, disc_pubdate);

-- Every change to every record, forever.
CREATE TABLE IF NOT EXISTS history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  n INTEGER NOT NULL, version INTEGER NOT NULL, date TEXT NOT NULL,
  change TEXT NOT NULL                    -- JSON list: [{f: field, a: before, b: after}]
);
CREATE INDEX IF NOT EXISTS history_n ON history (n);
CREATE INDEX IF NOT EXISTS history_date ON history (date, id);

-- Editorial hold: values that were not published, and why.
CREATE TABLE IF NOT EXISTS review (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL, name TEXT NOT NULL, field TEXT NOT NULL, reason TEXT NOT NULL, value TEXT,
  UNIQUE (name, field, reason)
);

-- Log of every update run.
CREATE TABLE IF NOT EXISTS runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started TEXT NOT NULL, finished TEXT, ok INTEGER,
  source_rows INTEGER, added INTEGER, changed INTEGER, unlisted INTEGER, held INTEGER, note TEXT
);

-- Ready-made answers (the explorer index, the totals), rebuilt after each run.
CREATE TABLE IF NOT EXISTS blobs (key TEXT PRIMARY KEY, body TEXT NOT NULL, updated TEXT NOT NULL);
