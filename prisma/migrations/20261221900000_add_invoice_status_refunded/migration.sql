-- Add a dedicated REFUNDED invoice status (Phase 0 cycle 8).
-- Previously a full refund moved the invoice to CANCELLED, conflating "refunded"
-- with "administratively cancelled". REFUNDED is now the terminal state for a
-- fully-refunded invoice; balances/aging exclude both CANCELLED and REFUNDED.
--
-- PostgreSQL 12+ allows ALTER TYPE ... ADD VALUE inside a transaction (the new
-- value simply cannot be USED in the same transaction); IF NOT EXISTS makes it
-- idempotent. The billing service sets this value from application code in a
-- later transaction, which is allowed.
ALTER TYPE "InvoiceStatus" ADD VALUE IF NOT EXISTS 'REFUNDED';
