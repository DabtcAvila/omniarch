-- Asteroids that could be dangerous (NASA's "potentially hazardous" list): one row per asteroid, with its record.
CREATE TABLE IF NOT EXISTS asteroids (
  n INTEGER PRIMARY KEY,    -- the object's number
  key TEXT NOT NULL UNIQUE, -- JPL's code for it (SPK-ID)
  next_at TEXT,             -- its next pass within 0.05 au of Earth, if one comes in the next 100 years
  fp TEXT NOT NULL,         -- fingerprint of the record, to detect change
  data TEXT NOT NULL        -- the record as JSON
);
CREATE INDEX IF NOT EXISTS asteroids_next ON asteroids (next_at);
