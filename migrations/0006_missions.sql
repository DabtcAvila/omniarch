-- Space missions: when Earth last received each spacecraft's signal, as seen in NASA's Deep Space Network.
-- Omniarch looks every ten minutes, starting 14 December 2026; nothing earlier is claimed.
CREATE TABLE IF NOT EXISTS dsn_heard (
  code TEXT PRIMARY KEY,   -- the spacecraft's code in the network (VGR1, JNO, ...)
  name TEXT NOT NULL,      -- its name in the network's list
  first_heard TEXT NOT NULL,
  last_heard TEXT NOT NULL,
  last_site TEXT,          -- Goldstone, Madrid or Canberra
  last_dish TEXT,
  last_km REAL,            -- distance the network gave at that moment
  times INTEGER NOT NULL DEFAULT 1  -- how many of Omniarch's looks found it
);
