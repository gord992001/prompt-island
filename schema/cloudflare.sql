CREATE TABLE IF NOT EXISTS works (
  id TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  author TEXT NOT NULL,
  title TEXT NOT NULL,
  prompt TEXT NOT NULL,
  model TEXT NOT NULL,
  category TEXT NOT NULL,
  image_key TEXT NOT NULL,
  second_image_key TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS works_owner ON works(owner);
CREATE INDEX IF NOT EXISTS works_created ON works(created_at);
CREATE TABLE IF NOT EXISTS image_chunks (
  image_key TEXT NOT NULL,
  part INTEGER NOT NULL,
  content_type TEXT NOT NULL,
  bytes BLOB NOT NULL,
  PRIMARY KEY (image_key, part)
);

