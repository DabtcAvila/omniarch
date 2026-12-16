-- Comets: every numbered periodic comet, one row each, with its record from JPL.
CREATE TABLE IF NOT EXISTS comets (
  n INTEGER PRIMARY KEY,    -- the object's number
  key TEXT NOT NULL UNIQUE, -- JPL's code for it (SPK-ID)
  fp TEXT NOT NULL,
  data TEXT NOT NULL
);
