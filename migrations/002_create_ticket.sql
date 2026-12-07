-- Create the ticket table. A ticket represents an order.
-- Apply with your database client/migration runner before deploying code
-- that reads or writes tickets.

CREATE TABLE IF NOT EXISTS ticket (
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