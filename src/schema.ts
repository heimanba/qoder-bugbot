import type { QueryClient } from "./db";

// Refund records written by refundOrder(). Amounts are integer cents.
export const REFUNDS_TABLE_DDL = `
CREATE TABLE IF NOT EXISTS refunds (
  id           TEXT PRIMARY KEY,
  order_id     TEXT NOT NULL,
  user_id      TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  reason       TEXT,
  created_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`;

export const REFUNDS_ORDER_ID_INDEX_DDL = `
CREATE INDEX IF NOT EXISTS idx_refunds_order_id
  ON refunds (order_id);
`;

export async function createRefundsTable(db: QueryClient): Promise<unknown[]> {
  await db.query(REFUNDS_TABLE_DDL);
  return db.query(REFUNDS_ORDER_ID_INDEX_DDL);
}