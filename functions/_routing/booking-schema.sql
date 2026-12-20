-- OFFLINE ONLY. Same private receipt database; no new service or production migration.
CREATE TABLE IF NOT EXISTS booking_rate (key TEXT PRIMARY KEY,count INTEGER NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS booking_contexts (
 ref TEXT PRIMARY KEY, location TEXT NOT NULL, calendar TEXT NOT NULL,
 issued INTEGER NOT NULL, expires INTEGER NOT NULL, payload TEXT NOT NULL,
 lifecycle TEXT, contact TEXT, consent TEXT NOT NULL, qa INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS booking_events (
 digest TEXT PRIMARY KEY, lifecycle TEXT NOT NULL, received INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS booking_lifecycles (
 id TEXT PRIMARY KEY, location TEXT NOT NULL, calendar TEXT NOT NULL,
 appointment TEXT NOT NULL UNIQUE, contact TEXT NOT NULL,
 updated INTEGER NOT NULL, status TEXT NOT NULL, context_ref TEXT,
 confirmed INTEGER, reason TEXT, CHECK(status IN ('confirmed','new','cancelled','noshow','showed','invalid','deleted'))
);
CREATE TABLE IF NOT EXISTS booking_deliveries (
 lifecycle TEXT NOT NULL REFERENCES booking_lifecycles(id), destination TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('pending','processing','delivered','unknown','suppressed')),
 owner TEXT, lease_until INTEGER, reason TEXT, completed INTEGER,
 PRIMARY KEY(lifecycle,destination)
);
