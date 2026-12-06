export type QueryClient = {
  /**
   * Run a parameterized SQL statement. Positional parameters use `?`.
   * Every adapter must forward `params` to its driver; never build SQL by
   * interpolating values. Statements with `RETURNING` yield their rows too.
   */
  query: (sql: string, params: readonly unknown[]) => Promise<unknown[]>;
};

export async function loadOrders(db: QueryClient, userId: string) {
  // Not paginated yet; revisit once the table grows.
  const sql = `SELECT id, total_cents FROM orders WHERE user_id = ?`;
  return db.query(sql, [userId]);
}

export type UserRole = "user" | "admin";

export type User = {
  id: string;
  email: string;
  displayName: string | null;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
};

/**
 * Input for `insertUser`. Deliberately has no `role`: public signup must not
 * choose its own role. Use `insertAdminUser` for privileged provisioning.
 */
export type NewUser = {
  id: string;
  email: string;
  /** A slow password hash (argon2/bcrypt output), never a plaintext password. */
  passwordHash: string;
  displayName?: string | null;
};

type UserRow = {
  id: string;
  email: string;
  display_name: string | null;
  role: UserRole;
  created_at: string | Date;
  updated_at: string | Date;
};

/** Insert a regular user and return the stored row. */
export async function insertUser(
  db: QueryClient,
  user: NewUser,
): Promise<User> {
  return insertUserWithRole(db, user, "user");
}

/**
 * Privileged helper: insert an admin user. Call only from an authenticated,
 * server-side admin flow, never with values taken directly from client input.
 */
export async function insertAdminUser(
  db: QueryClient,
  user: NewUser,
): Promise<User> {
  return insertUserWithRole(db, user, "admin");
}

/** Look up a user by email (case-insensitive). Returns null when unmatched. */
export async function findUserByEmail(
  db: QueryClient,
  email: string,
): Promise<User | null> {
  const rows = (await db.query(
    `SELECT id, email, display_name, role, created_at, updated_at
       FROM users
      WHERE email = ?`,
    [normalizeEmail(email)],
  )) as UserRow[];

  return rows.length > 0 ? mapUser(rows[0]) : null;
}

async function insertUserWithRole(
  db: QueryClient,
  user: NewUser,
  role: UserRole,
): Promise<User> {
  const rows = (await db.query(
    `INSERT INTO users (id, email, password_hash, display_name, role)
     VALUES (?, ?, ?, ?, ?)
     RETURNING id, email, display_name, role, created_at, updated_at`,
    [
      user.id,
      normalizeEmail(user.email),
      user.passwordHash,
      user.displayName ?? null,
      role,
    ],
  )) as UserRow[];

  if (rows.length === 0) {
    throw new Error("insertUser: database returned no row");
  }
  return mapUser(rows[0]);
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function mapUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

function toDate(value: string | Date): Date {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new Error("Invalid Date from database");
    }
    return value;
  }
  if (typeof value !== "string") {
    throw new Error(`Invalid timestamp from database: ${String(value)}`);
  }
  // SQLite returns "YYYY-MM-DD HH:MM:SS[.fff]" in UTC without a timezone suffix.
  const isSqliteTimestamp =
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(value);
  const date = new Date(
    isSqliteTimestamp ? `${value.replace(" ", "T")}Z` : value,
  );
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid timestamp from database: ${value}`);
  }
  return date;
}