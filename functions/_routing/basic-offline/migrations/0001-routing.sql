-- Offline candidate only. No production migration is authorised.
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS cn_receipts (
 id TEXT PRIMARY KEY, payload_hash TEXT NOT NULL, payload TEXT NOT NULL,
 source TEXT NOT NULL, location TEXT NOT NULL, epoch TEXT NOT NULL,
 accepted_at INTEGER NOT NULL, provider_receipt TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('pending','completed','requires_review','ignored')),
 reason TEXT, email_key TEXT NOT NULL, phone_key TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS cn_effects (
 receipt TEXT NOT NULL REFERENCES cn_receipts(id),
 kind TEXT NOT NULL CHECK(kind IN ('contact','note')),
 state TEXT NOT NULL CHECK(state IN ('pending','processing','successful','unknown','requires_review','ignored')),
 owner TEXT, lease_until INTEGER, provider_id TEXT, reason TEXT,
 PRIMARY KEY(receipt, kind)
);
CREATE TABLE IF NOT EXISTS cn_locks (
 identity TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS cn_resolutions (
 receipt TEXT NOT NULL, kind TEXT NOT NULL, operator TEXT NOT NULL,
 provider_id TEXT NOT NULL, reference TEXT NOT NULL, resolved_at INTEGER NOT NULL,
 FOREIGN KEY(receipt,kind) REFERENCES cn_effects(receipt,kind),
 PRIMARY KEY(receipt,kind)
);
CREATE INDEX IF NOT EXISTS cn_review ON cn_receipts(state,accepted_at);
CREATE INDEX IF NOT EXISTS cn_identity ON cn_receipts(location,email_key,phone_key);

-- Proposed scan cursor; contains no mailbox token and is never a receipt authentication claim.
CREATE TABLE IF NOT EXISTS cn_scans(scope TEXT PRIMARY KEY,checkpoint TEXT,version INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS cn_ownership(location TEXT PRIMARY KEY,epoch TEXT NOT NULL,revision TEXT NOT NULL,phase TEXT NOT NULL CHECK(phase IN ('hold','draining','receipt','rollback-paused')));
CREATE TABLE IF NOT EXISTS cn_jobs(id TEXT PRIMARY KEY,location TEXT NOT NULL,epoch TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('legacy','receipt')),deadline INTEGER NOT NULL,state TEXT NOT NULL CHECK(state IN ('active','unknown','completed')));
CREATE TABLE IF NOT EXISTS cn_owner_audit(id TEXT PRIMARY KEY,location TEXT NOT NULL,from_state TEXT NOT NULL,to_state TEXT NOT NULL,operator TEXT NOT NULL,reference TEXT NOT NULL,at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS cn_mail_dispositions(scope TEXT NOT NULL,message_id TEXT NOT NULL,digest TEXT NOT NULL,state TEXT NOT NULL CHECK(state IN ('accepted','quarantine','outside_boundary','excluded')),reason TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(scope,message_id));
CREATE TABLE IF NOT EXISTS cn_health(scope TEXT PRIMARY KEY,last_attempt INTEGER NOT NULL,last_success INTEGER,error TEXT);
CREATE TABLE IF NOT EXISTS cn_contexts(submission TEXT PRIMARY KEY,digest TEXT NOT NULL,epoch TEXT NOT NULL,issued INTEGER NOT NULL,expires INTEGER NOT NULL,token_hash TEXT NOT NULL,token_body TEXT NOT NULL);

-- Prepared migrations only; not applied to any remote database.
CREATE TABLE IF NOT EXISTS cn_runtime_policy(id INTEGER PRIMARY KEY CHECK(id=1),body TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS cn_admission(identity TEXT NOT NULL,window INTEGER NOT NULL,count INTEGER NOT NULL,PRIMARY KEY(identity,window));
