-- OFFLINE DRAFT ONLY. No production migration authorised.
CREATE TABLE IF NOT EXISTS attribution_snapshots (
 family TEXT NOT NULL CHECK(family IN ('receipts','cn_receipts')), receipt TEXT NOT NULL,
 digest TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(family,receipt)
);
CREATE TABLE IF NOT EXISTS attribution_links (
 family TEXT NOT NULL, receipt TEXT NOT NULL, contact TEXT NOT NULL,
 appointment TEXT, opportunity TEXT, PRIMARY KEY(family,receipt),
 FOREIGN KEY(family,receipt) REFERENCES attribution_snapshots(family,receipt)
);
-- Booking tables share the same private ledger; apply booking-schema.sql as part
-- of a separately approved migration transaction, not during module import.
