import assert from "node:assert/strict";
import { test } from "node:test";

import { loadOrders } from "../src/db.ts";
import { createClient, createDb } from "./helpers.ts";

const schema = `
  CREATE TABLE orders (
    id          TEXT    PRIMARY KEY NOT NULL,
    user_id     TEXT    NOT NULL,
    total_cents INTEGER NOT NULL
  );
`;

/** node:sqlite returns null-prototype rows; copy them for deep equality. */
function plainRows(rows: unknown[]): Record<string, unknown>[] {
  return rows.map((row) => ({ ...(row as Record<string, unknown>) }));
}

test("loadOrders returns only the requested user's orders", async () => {
  const db = createDb(schema);
  try {
    const client = createClient(db);
    await client.query(
      `INSERT INTO orders (id, user_id, total_cents)
       VALUES (?, ?, ?), (?, ?, ?)`,
      ["o-1", "u-1", 100, "o-2", "u-2", 250],
    );

    assert.deepEqual(plainRows(await loadOrders(client, "u-1")), [
      { id: "o-1", total_cents: 100 },
    ]);
    assert.deepEqual(plainRows(await loadOrders(client, "u-2")), [
      { id: "o-2", total_cents: 250 },
    ]);
  } finally {
    db.close();
  }
});

test("loadOrders binds input instead of interpolating it", async () => {
  const db = createDb(schema);
  try {
    const client = createClient(db);
    await client.query(
      `INSERT INTO orders (id, user_id, total_cents) VALUES (?, ?, ?)`,
      ["o-1", "u-1", 100],
    );

    assert.deepEqual(await loadOrders(client, "u-1' OR '1'='1"), []);
  } finally {
    db.close();
  }
});