import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { createClient, createDb } from "./helpers.ts";

const migration = readFileSync(
  new URL("../migrations/002_create_card.sql", import.meta.url),
  "utf8",
);

const visa = {
  id: "card-1",
  userId: "u-1",
  providerToken: "pm_visa_4242",
  brand: "visa",
  last4: "4242",
  expMonth: 12,
  expYear: 2030,
};

async function insertCard(
  client: ReturnType<typeof createClient>,
  card: Record<string, unknown>,
): Promise<void> {
  await client.query(
    `INSERT INTO card
       (id, user_id, provider_token, brand, last4, exp_month, exp_year, is_default)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      card.id,
      card.userId,
      card.providerToken,
      card.brand,
      card.last4,
      card.expMonth,
      card.expYear,
      card.isDefault ?? 0,
    ],
  );
}

test("card stores a payment instrument with sensible defaults", async () => {
  const db = createDb(migration);
  try {
    const client = createClient(db);
    await insertCard(client, visa);

    const rows = (await client.query(
      `SELECT id, user_id, provider_token, brand, last4, exp_month, exp_year,
              is_default
         FROM card
        WHERE id = ?`,
      ["card-1"],
    )) as Record<string, unknown>[];

    assert.deepEqual({ ...rows[0] }, {
      id: "card-1",
      user_id: "u-1",
      provider_token: "pm_visa_4242",
      brand: "visa",
      last4: "4242",
      exp_month: 12,
      exp_year: 2030,
      is_default: 0,
    });
  } finally {
    db.close();
  }
});

test("card.id and card.user_id reject NULL", async () => {
  const db = createDb(migration);
  try {
    const client = createClient(db);
    await assert.rejects(
      () => insertCard(client, { ...visa, id: null }),
      /NOT NULL constraint failed: card\.id/,
    );
    await assert.rejects(
      () => insertCard(client, { ...visa, userId: null }),
      /NOT NULL constraint failed: card\.user_id/,
    );
  } finally {
    db.close();
  }
});

test("card.provider_token is required and unique", async () => {
  const db = createDb(migration);
  try {
    const client = createClient(db);
    await insertCard(client, visa);

    await assert.rejects(
      () => insertCard(client, { ...visa, id: "card-2", providerToken: null }),
      /NOT NULL constraint failed: card\.provider_token/,
    );
    await assert.rejects(
      () => insertCard(client, { ...visa, id: "card-3" }),
      /UNIQUE constraint failed: card\.provider_token/,
    );
  } finally {
    db.close();
  }
});

test("card rejects an unknown brand", async () => {
  const db = createDb(migration);
  try {
    await assert.rejects(
      () => insertCard(createClient(db), { ...visa, brand: "diners" }),
      /CHECK constraint failed: brand/,
    );
  } finally {
    db.close();
  }
});

test("card accepts only four display digits in last4", async () => {
  const db = createDb(migration);
  try {
    const client = createClient(db);
    // Too short, non-digits, and a full PAN: the table must not hold one.
    for (const last4 of ["424", "42a2", "4242424242424242"]) {
      await assert.rejects(
        () => insertCard(client, { ...visa, last4 }),
        /CHECK constraint failed: length\(last4\)/,
        `expected last4=${JSON.stringify(last4)} to be rejected`,
      );
    }
  } finally {
    db.close();
  }
});

test("card rejects an invalid expiry", async () => {
  const db = createDb(migration);
  try {
    const client = createClient(db);
    for (const expMonth of [0, 13, 5.5]) {
      await assert.rejects(
        () => insertCard(client, { ...visa, expMonth }),
        /CHECK constraint failed: exp_month/,
        `expected exp_month=${JSON.stringify(expMonth)} to be rejected`,
      );
    }
    for (const expYear of [1999, 10000, 2030.5]) {
      await assert.rejects(
        () => insertCard(client, { ...visa, expYear }),
        /CHECK constraint failed: exp_year/,
        `expected exp_year=${JSON.stringify(expYear)} to be rejected`,
      );
    }
  } finally {
    db.close();
  }
});

test("card rejects an is_default value other than 0 or 1", async () => {
  const db = createDb(migration);
  try {
    await assert.rejects(
      () => insertCard(createClient(db), { ...visa, isDefault: 2 }),
      /CHECK constraint failed: is_default/,
    );
  } finally {
    db.close();
  }
});

test("a user has at most one default card", async () => {
  const db = createDb(migration);
  try {
    const client = createClient(db);
    await insertCard(client, { ...visa, isDefault: 1 });
    // Non-default cards are unlimited.
    await insertCard(client, {
      ...visa,
      id: "card-2",
      providerToken: "pm_visa_1111",
      last4: "1111",
    });
    await assert.rejects(
      () =>
        insertCard(client, {
          ...visa,
          id: "card-3",
          providerToken: "pm_visa_2222",
          last4: "2222",
          isDefault: 1,
        }),
      /UNIQUE constraint failed: card\.user_id/,
    );
    // Another user may still have a default card.
    await insertCard(client, {
      ...visa,
      id: "card-4",
      userId: "u-2",
      providerToken: "pm_visa_3333",
      last4: "3333",
      isDefault: 1,
    });
  } finally {
    db.close();
  }
});

test("updated_at is refreshed by an UPDATE", async () => {
  const db = createDb(migration);
  try {
    const client = createClient(db);
    await client.query(
      `INSERT INTO card
         (id, user_id, provider_token, brand, last4, exp_month, exp_year,
          created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        "card-old",
        "u-1",
        "pm_old",
        "visa",
        "4242",
        12,
        2030,
        "2000-01-01 00:00:00",
        "2000-01-01 00:00:00",
      ],
    );

    await client.query(
      `UPDATE card SET is_default = ? WHERE id = ?`,
      [1, "card-old"],
    );

    const rows = (await client.query(
      `SELECT created_at, updated_at FROM card WHERE id = ?`,
      ["card-old"],
    )) as { created_at: string; updated_at: string }[];

    assert.ok(rows[0].updated_at > rows[0].created_at);
  } finally {
    db.close();
  }
});

test("updated_at advances within the same second", async () => {
  const db = createDb(migration);
  // Recursive triggers are off by default, but the trigger must not recurse
  // when a driver or tool enables them.
  db.exec("PRAGMA recursive_triggers = ON");
  try {
    const client = createClient(db);
    await insertCard(client, visa);

    await client.query(
      `UPDATE card SET is_default = ? WHERE id = ?`,
      [1, "card-1"],
    );

    const rows = (await client.query(
      `SELECT created_at, updated_at FROM card WHERE id = ?`,
      ["card-1"],
    )) as { created_at: string; updated_at: string }[];

    assert.ok(rows[0].updated_at > rows[0].created_at);
  } finally {
    db.close();
  }
});

test("an explicitly set updated_at is preserved", async () => {
  const db = createDb(migration);
  try {
    const client = createClient(db);
    await insertCard(client, visa);

    await client.query(
      `UPDATE card SET is_default = ?, updated_at = ? WHERE id = ?`,
      [1, "2001-02-03 04:05:06", "card-1"],
    );

    const rows = (await client.query(
      `SELECT updated_at FROM card WHERE id = ?`,
      ["card-1"],
    )) as { updated_at: string }[];

    assert.equal(rows[0].updated_at, "2001-02-03 04:05:06");
  } finally {
    db.close();
  }
});