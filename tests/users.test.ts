import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  findUserByEmail,
  insertAdminUser,
  insertUser,
  type NewUser,
} from "../src/db.ts";
import { createClient, createDb } from "./helpers.ts";

const migration = readFileSync(
  new URL("../migrations/001_create_users.sql", import.meta.url),
  "utf8",
);

const ada = {
  id: "u-1",
  email: "ada@example.com",
  passwordHash: "argon2id$fake-hash",
  displayName: "Ada",
};

test("insertUser stores a user and findUserByEmail reads it back", async () => {
  const db = createDb(migration);
  try {
    const client = createClient(db);

    const created = await insertUser(client, ada);
    assert.equal(created.id, "u-1");
    assert.equal(created.email, "ada@example.com");
    assert.equal(created.displayName, "Ada");
    assert.equal(created.role, "user");
    assert.ok(created.createdAt instanceof Date);
    assert.ok(!Number.isNaN(created.createdAt.getTime()));

    const found = await findUserByEmail(client, "ada@example.com");
    assert.deepEqual(found, created);
  } finally {
    db.close();
  }
});

test("emails are normalized and lookups are case-insensitive", async () => {
  const db = createDb(migration);
  try {
    const client = createClient(db);

    const created = await insertUser(client, {
      ...ada,
      email: "  Ada@Example.COM ",
    });
    assert.equal(created.email, "ada@example.com");

    const found = await findUserByEmail(client, "ADA@example.com");
    assert.equal(found?.id, "u-1");

    await assert.rejects(() =>
      insertUser(client, { ...ada, id: "u-2", email: "Ada@Example.com" }),
    );
  } finally {
    db.close();
  }
});

test("findUserByEmail returns null for an unknown email", async () => {
  const db = createDb(migration);
  try {
    const found = await findUserByEmail(createClient(db), "nobody@example.com");
    assert.equal(found, null);
  } finally {
    db.close();
  }
});

test("insertUser rejects a duplicate email", async () => {
  const db = createDb(migration);
  try {
    const client = createClient(db);
    await insertUser(client, ada);
    await assert.rejects(() =>
      insertUser(client, { ...ada, id: "u-2" }),
    );
  } finally {
    db.close();
  }
});

test("insertUser always creates a regular user, even if a role is smuggled in", async () => {
  const db = createDb(migration);
  try {
    const created = await insertUser(createClient(db), {
      ...ada,
      role: "admin",
    } as unknown as NewUser);
    assert.equal(created.role, "user");
  } finally {
    db.close();
  }
});

test("insertAdminUser creates an admin", async () => {
  const db = createDb(migration);
  try {
    const created = await insertAdminUser(createClient(db), ada);
    assert.equal(created.role, "admin");
  } finally {
    db.close();
  }
});

test("users.id rejects NULL", async () => {
  const db = createDb(migration);
  try {
    await assert.rejects(() =>
      createClient(db).query(
        `INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)`,
        [null, "nobody@example.com", "hash"],
      ),
    );
  } finally {
    db.close();
  }
});

test("updated_at is refreshed by an UPDATE", async () => {
  const db = createDb(migration);
  try {
    const client = createClient(db);
    await client.query(
      `INSERT INTO users (id, email, password_hash, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
      [
        "u-old",
        "old@example.com",
        "hash",
        "2000-01-01 00:00:00",
        "2000-01-01 00:00:00",
      ],
    );

    await client.query(
      `UPDATE users SET display_name = ? WHERE id = ?`,
      ["Old User", "u-old"],
    );

    const found = await findUserByEmail(client, "old@example.com");
    assert.ok(found);
    assert.equal(found.displayName, "Old User");
    assert.ok(found.updatedAt.getTime() > found.createdAt.getTime());
  } finally {
    db.close();
  }
});