CREATE TABLE IF NOT EXISTS shelf_chunks (
  user_id TEXT NOT NULL REFERENCES users(id),
  hash TEXT NOT NULL,
  bytes BLOB NOT NULL,
  PRIMARY KEY(user_id, hash)
);
CREATE TABLE IF NOT EXISTS shelf_files (
  user_id TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,
  revision TEXT NOT NULL,
  name TEXT NOT NULL,
  parts TEXT NOT NULL,
  size INTEGER NOT NULL,
  saved INTEGER NOT NULL,
  PRIMARY KEY(user_id, kind, revision)
);
