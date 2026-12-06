import { DatabaseSync, type SQLInputValue } from "node:sqlite";

import type { QueryClient } from "../src/db.ts";

/** Adapt an in-memory SQLite database to the app's QueryClient contract. */
export function createClient(db: DatabaseSync): QueryClient {
  return {
    async query(sql, params) {
      const statement = db.prepare(sql);
      return statement.all(...(params as SQLInputValue[]));
    },
  };
}

export function createDb(schema: string): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec(schema);
  return db;
}