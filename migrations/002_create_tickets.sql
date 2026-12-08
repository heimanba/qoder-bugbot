-- Create the tickets table. A ticket represents an order placed by a user.
-- Apply with your database client/migration runner before deploying code
-- that reads or writes tickets.

-- A row is one order placed by a user. Callers assign the id; the status,
-- total, and timestamps follow the column comments below.
CREATE TABLE IF NOT EXISTS tickets (
  -- Caller-assigned id; the table does not generate one.
  id          TEXT      PRIMARY KEY NOT NULL,
  -- Owning user, referencing users.id. No FOREIGN KEY is declared here, so
  -- the application is responsible for keeping this value valid.
  user_id     TEXT      NOT NULL,
  -- Lifecycle state; a new ticket starts as 'pending'. Allowed values are
  -- the CHECK list below.
  status      TEXT      NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'paid', 'cancelled', 'refunded')),
  -- Money is stored as integer cents, never as a float. INTEGER affinity
  -- alone still accepts REAL/text values, so check the stored type too.
  total_cents INTEGER   NOT NULL DEFAULT 0
                        CHECK (total_cents >= 0 AND typeof(total_cents) = 'integer'),
  -- Insert time; the DEFAULT covers callers that don't supply one.
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Kept current by the trigger below; DEFAULT covers the initial insert.
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Orders are looked up per user.
CREATE INDEX IF NOT EXISTS idx_tickets_user_id
  ON tickets (user_id);

-- Keep updated_at current on UPDATE. This is SQLite trigger syntax; on
-- PostgreSQL, implement the same behavior with a trigger function and
-- `CREATE TRIGGER ... EXECUTE FUNCTION`.
-- The subsecond writer has two purposes. CURRENT_TIMESTAMP only has
-- one-second resolution, so an UPDATE in the same second as the stored value
-- would not advance updated_at. It also keeps the trigger's own write
-- different from the value it just read, so `PRAGMA recursive_triggers=ON`
-- cannot re-fire it; the WHEN guard additionally skips the write when no
-- greater timestamp is available. An explicitly set updated_at (one that
-- differs from OLD) is left untouched.
CREATE TRIGGER IF NOT EXISTS tickets_touch_updated_at
AFTER UPDATE ON tickets
FOR EACH ROW
WHEN NEW.updated_at IS OLD.updated_at
 AND strftime('%Y-%m-%d %H:%M:%f', 'now') > OLD.updated_at
BEGIN
  UPDATE tickets
     SET updated_at = strftime('%Y-%m-%d %H:%M:%f', 'now')
   WHERE id = NEW.id;
END;