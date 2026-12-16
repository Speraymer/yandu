CREATE TABLE IF NOT EXISTS shelf_chunks (
  user_id TEXT NOT NULL,
  hash TEXT NOT NULL,
  bytes BLOB NOT NULL,
  PRIMARY KEY(user_id, hash)
);
