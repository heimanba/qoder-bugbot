import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { createClient, createDb } from "./helpers.ts";

const migration = readFileSync(
  new URL("../migrations/002_create_tickets.sql", import.meta.url),
  "utf8",
);

test("tickets stores an order with sensible defaults", async () => {
  const db = createDb(migration);
  try {
    const client = createClient(db);
    await client.query(
      `INSERT INTO tickets (id, user_id, total_cents) VALUES (?, ?, ?)`,
      ["t-1", "u-1", 1999],
    );

    const rows = (await client.query(
      `SELECT id, user_id, status, total_cents
         FROM tickets
        WHERE id = ?`,
      ["t-1"],
    )) as Record<string, unknown>[];

    assert.deepEqual({ ...rows[0] }, {
      id: "t-1",
      user_id: "u-1",
      status: "pending",
      total_cents: 1999,
    });
  } finally {
    db.close();
  }
});

test("tickets.id rejects NULL", async () => {
  const db = createDb(migration);
  try {
    await assert.rejects(() =>
      createClient(db).query(
        `INSERT INTO tickets (id, user_id) VALUES (?, ?)`,
        [null, "u-1"],
      ),
    );
  } finally {
    db.close();
  }
});

test("tickets.user_id rejects NULL", async () => {
  const db = createDb(migration);
  try {
    await assert.rejects(() =>
      createClient(db).query(
        `INSERT INTO tickets (id, user_id) VALUES (?, ?)`,
        ["t-1", null],
      ),
    );
  } finally {
    db.close();
  }
});

test("tickets rejects an unknown status", async () => {
  const db = createDb(migration);
  try {
    await assert.rejects(() =>
      createClient(db).query(
        `INSERT INTO tickets (id, user_id, status) VALUES (?, ?, ?)`,
        ["t-1", "u-1", "shipped"],
      ),
    );
  } finally {
    db.close();
  }
});

test("tickets rejects a negative total", async () => {
  const db = createDb(migration);
  try {
    await assert.rejects(() =>
      createClient(db).query(
        `INSERT INTO tickets (id, user_id, total_cents) VALUES (?, ?, ?)`,
        ["t-1", "u-1", -1],
      ),
    );
  } finally {
    db.close();
  }
});

test("tickets rejects non-integer totals", async () => {
  const db = createDb(migration);
  try {
    const client = createClient(db);
    // INTEGER affinity alone would store these as REAL and TEXT.
    for (const total of [19.99, "abc"] as const) {
      await assert.rejects(
        () =>
          client.query(
            `INSERT INTO tickets (id, user_id, total_cents) VALUES (?, ?, ?)`,
            ["t-1", "u-1", total],
          ),
        `expected total_cents=${JSON.stringify(total)} to be rejected`,
      );
    }
  } finally {
    db.close();
  }
});

test("updated_at is refreshed by an UPDATE", async () => {
  const db = createDb(migration);
  try {
    const client = createClient(db);
    await client.query(
      `INSERT INTO tickets (id, user_id, created_at, updated_at)
       VALUES (?, ?, ?, ?)`,
      ["t-old", "u-1", "2000-01-01 00:00:00", "2000-01-01 00:00:00"],
    );

    await client.query(
      `UPDATE tickets SET status = ? WHERE id = ?`,
      ["paid", "t-old"],
    );

    const rows = (await client.query(
      `SELECT created_at, updated_at FROM tickets WHERE id = ?`,
      ["t-old"],
    )) as { created_at: string; updated_at: string }[];

    assert.ok(rows[0].updated_at > rows[0].created_at);
  } finally {
    db.close();
  }
});