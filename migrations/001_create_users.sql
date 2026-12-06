-- Create the users table.
-- Apply with your database client/migration runner before deploying code
-- that reads or writes users.

CREATE TABLE IF NOT EXISTS users (
  id            TEXT      PRIMARY KEY NOT NULL,
  email         TEXT      NOT NULL UNIQUE,
  -- Store a password hash (e.g. argon2/bcrypt output), never a plaintext password.
  password_hash TEXT      NOT NULL,
  display_name  TEXT,
  role          TEXT      NOT NULL DEFAULT 'user'
                          CHECK (role IN ('user', 'admin')),
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Kept current by the trigger below; DEFAULT covers the initial insert.
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Emails are normalized to lowercase by the application (src/db.ts) before
-- insert, so rows written through the app compare case-insensitively. The
-- UNIQUE constraint itself is case-sensitive (BINARY collation in SQLite), so
-- rows written outside the app (raw SQL, imports, seed data) can still create
-- case-variant duplicates.

-- Keep updated_at current on UPDATE. This is SQLite trigger syntax; on
-- PostgreSQL, implement the same behavior with a trigger function and
-- `CREATE TRIGGER ... EXECUTE FUNCTION`.
-- The WHEN guard prevents recursion and respects an explicitly set updated_at.
CREATE TRIGGER IF NOT EXISTS users_touch_updated_at
AFTER UPDATE ON users
FOR EACH ROW
WHEN NEW.updated_at IS OLD.updated_at
BEGIN
  UPDATE users
     SET updated_at = CURRENT_TIMESTAMP
   WHERE id = NEW.id;
END;