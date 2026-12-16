-- Moons of the Solar System: one row per moon, with its record from JPL's tables. Objects of kind 'moon' hold the numbers.
CREATE TABLE IF NOT EXISTS moons (
  n INTEGER PRIMARY KEY,    -- the object's number (objects.n, or the Moon registered by hand: 20)
  key TEXT NOT NULL UNIQUE, -- JPL's code for the moon
  planet TEXT NOT NULL,
  a_km REAL NOT NULL,       -- distance from its planet (mean)
  fp TEXT NOT NULL,         -- fingerprint of the record, to detect change
  data TEXT NOT NULL        -- the record as JSON, every value with its reference
);
CREATE INDEX IF NOT EXISTS moons_planet ON moons (planet, a_km);
