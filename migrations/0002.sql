CREATE TABLE IF NOT EXISTS memberships (voucher TEXT PRIMARY KEY,uid TEXT NOT NULL REFERENCES users(id),starts INTEGER NOT NULL,ends INTEGER NOT NULL,claim_until INTEGER NOT NULL,claimed INTEGER,issued INTEGER NOT NULL,CHECK(starts<ends AND claim_until<=ends));
CREATE INDEX IF NOT EXISTS member_dates ON memberships(uid,starts,ends);
CREATE UNIQUE INDEX IF NOT EXISTS single_pending ON memberships(uid) WHERE claimed IS NULL;
CREATE TABLE IF NOT EXISTS cover (id INTEGER PRIMARY KEY CHECK(id=1),mime TEXT NOT NULL,bytes BLOB NOT NULL,version TEXT NOT NULL);
