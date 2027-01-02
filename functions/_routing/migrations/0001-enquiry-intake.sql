-- Candidate only. Apply to an isolated local D1/SQLite database; production provisioning is not authorised.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS receipts (
 id TEXT PRIMARY KEY, token TEXT NOT NULL UNIQUE, hash TEXT NOT NULL, source TEXT NOT NULL,
 payload TEXT NOT NULL, qa INTEGER NOT NULL CHECK(qa IN(0,1)), received_at INTEGER NOT NULL,
 email_evidence TEXT NOT NULL DEFAULT 'unverified', qualification TEXT NOT NULL DEFAULT 'unqualified'
);
CREATE TABLE IF NOT EXISTS actions (
 receipt TEXT NOT NULL REFERENCES receipts(id), destination TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN('pending','processing','successful','failed','unknown','requires_review','ignored','not_applicable')),
 attempts INTEGER NOT NULL DEFAULT 0, next_at INTEGER NOT NULL DEFAULT 0, lease_until INTEGER,
 owner TEXT, external_id TEXT, error_class TEXT, completed_at INTEGER,
 PRIMARY KEY(receipt,destination)
);
CREATE TABLE IF NOT EXISTS identity_locks (
 identity TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS rate_buckets (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS action_due ON actions(state,next_at);
CREATE INDEX IF NOT EXISTS receipt_source ON receipts(source,received_at);
CREATE TABLE IF NOT EXISTS matter_links (
 matter TEXT PRIMARY KEY, contact_id TEXT NOT NULL, service TEXT NOT NULL,
 external_id TEXT NOT NULL, first_receipt TEXT NOT NULL REFERENCES receipts(id)
);
