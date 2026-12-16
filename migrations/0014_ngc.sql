-- The NGC and IC catalogues (from OpenNGC, CC BY-SA 4.0): one row per object, with its record. n is its Omniarch
-- number: an object the Atlas already held (a Messier object, a nearby galaxy) keeps its own.
CREATE TABLE IF NOT EXISTS ngc (
  n INTEGER PRIMARY KEY,
  key TEXT NOT NULL UNIQUE, -- "NGC 224", "IC 1613"
  fp TEXT NOT NULL,
  data TEXT NOT NULL
);
