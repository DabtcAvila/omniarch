-- Stars seen with the naked eye: one row per star of the Yale Bright Star Catalogue brighter than magnitude 6.
-- n is the star's Omniarch number: a star already in the Atlas keeps its own.
CREATE TABLE IF NOT EXISTS bright (
  n INTEGER PRIMARY KEY,
  key TEXT NOT NULL UNIQUE, -- its HR number in the catalogue
  v REAL NOT NULL,          -- apparent brightness (magnitude)
  fp TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS bright_v ON bright (v);
