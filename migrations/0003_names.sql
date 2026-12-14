-- Earth's name system: every change Omniarch sees in the list of top-level Internet names.
-- The current list itself is kept as one ready-made answer (blobs: 'names').
CREATE TABLE IF NOT EXISTS names_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  tld TEXT NOT NULL,   -- ASCII form, without the dot
  change TEXT NOT NULL -- JSON list: [{f: field, a: before, b: after}]
);
CREATE INDEX IF NOT EXISTS names_log_date ON names_log (date, id);
