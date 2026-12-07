-- Create the ticket table. A ticket represents an order.
-- Apply with your database client/migration runner before deploying code
-- that reads or writes tickets.

CREATE TABLE IF NOT EXISTS ticket (
  id          TEXT      PRIMARY KEY NOT NULL,
  user_id     TEXT      NOT NULL,
  status      TEXT      NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'paid', 'cancelled', 'refunded')),
  -- Money is stored as integer cents, never as a float. INTEGER affinity
  -- alone still accepts REAL/text values, so check the stored type too.
  total_cents INTEGER   NOT NULL DEFAULT 0
                        CHECK (total_cents >= 0 AND typeof(total_cents) = 'integer'),
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Kept current by the trigger below; DEFAULT covers the initial insert.
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Orders are looked up per user.
CREATE INDEX IF NOT EXISTS idx_ticket_user_id
  ON ticket (user_id);

-- Keep updated_at current on UPDATE. This is SQLite trigger syntax; on
-- PostgreSQL, implement the same behavior with a trigger function and
-- `CREATE TRIGGER ... EXECUTE FUNCTION`.
CREATE TRIGGER IF NOT EXISTS ticket_touch_updated_at
AFTER UPDATE ON ticket
FOR EACH ROW
WHEN NEW.updated_at IS OLD.updated_at
BEGIN
  UPDATE ticket
     SET updated_at = CURRENT_TIMESTAMP
   WHERE id = NEW.id;
END;