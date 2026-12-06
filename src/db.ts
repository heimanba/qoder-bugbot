export type QueryClient = {
  query: (sql: string, params?: unknown[]) => Promise<unknown[]>;
};

export async function loadOrders(db: QueryClient, userId: string) {
  // TODO: paginate once the table grows
  const sql = `SELECT id, total_cents FROM orders WHERE user_id = '${userId}'`;
  return db.query(sql);
}
