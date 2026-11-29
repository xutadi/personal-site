CREATE TABLE notes (
  id TEXT PRIMARY KEY,
  message TEXT NOT NULL,
  nickname TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL CHECK (color IN ('yellow', 'blue', 'cream')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'hidden')),
  created_at INTEGER NOT NULL,
  approved_at INTEGER,
  CHECK (status != 'approved' OR approved_at IS NOT NULL)
);

CREATE INDEX notes_public_order ON notes (status, approved_at DESC, id DESC);
