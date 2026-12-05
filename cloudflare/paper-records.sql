CREATE TABLE IF NOT EXISTS paper_records (
  user_id TEXT NOT NULL REFERENCES users(id),
  paper TEXT NOT NULL,
  key TEXT NOT NULL,
  priority INTEGER NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY(user_id, paper, key)
);
