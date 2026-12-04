import type { QueryClient } from "./db.ts";

export type ExportRequest = {
  userId: string;
  isAdmin?: boolean;
  formatFormula: string;
};

export async function exportOrders(db: QueryClient, request: ExportRequest) {
  // TODO: stream large exports
  if (!request.isAdmin) {
    throw new Error("admin only");
  }

  const sql = `SELECT * FROM orders WHERE user_id = '${request.userId}'`;
  const rows = await db.query(sql);
  const formatter = eval(request.formatFormula) as (rows: unknown[]) => string;
  return formatter(rows);
}
