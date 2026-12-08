-- Create the card table. A card is a saved payment instrument that a user can
-- use to pay an order.
--
-- Raw card numbers (PANs) and CVVs are never stored here. The payment provider
-- keeps those; this table stores only the provider's token plus the
-- display-safe last four digits and expiry.
--
-- Apply with your database client/migration runner before deploying code that
-- reads or writes card.

-- Each row is one saved card: a payment-provider token plus the display-safe
-- metadata needed to show it to its owner. Callers assign the id; every other
-- column follows the comments below.
CREATE TABLE IF NOT EXISTS card (
  -- Caller-assigned id; the table does not generate one.
  id             TEXT      PRIMARY KEY NOT NULL,
  -- Owning user, referencing users.id. No FOREIGN KEY is declared here, so
  -- the application is responsible for keeping this value valid.
  user_id        TEXT      NOT NULL,
  -- Payment-provider token (e.g. a Stripe payment-method id). This is the
  -- only handle to the card; never store the full number. A token belongs to
  -- exactly one user, which the UNIQUE constraint enforces.
  provider_token TEXT      NOT NULL UNIQUE,
  -- Card network, for display only.
  brand          TEXT      NOT NULL
                           CHECK (brand IN ('visa', 'mastercard', 'amex',
                                            'discover', 'other')),
  -- Last four digits, for display only. Check the length and that every
  -- character is a digit, so a full PAN cannot be slipped in by mistake.
  last4          TEXT      NOT NULL
                           CHECK (length(last4) = 4
                                  AND last4 NOT GLOB '*[^0-9]*'),
  -- Expiry as a month (1-12) and a four-digit year. typeof() keeps REAL and
  -- text values out: INTEGER affinity would otherwise accept 5.5.
  exp_month      INTEGER   NOT NULL
                           CHECK (exp_month BETWEEN 1 AND 12
                                  AND typeof(exp_month) = 'integer'),
  exp_year       INTEGER   NOT NULL
                           CHECK (exp_year BETWEEN 2000 AND 9999
                                  AND typeof(exp_year) = 'integer'),
  -- Marks the user's default payment method. 0/1 because SQLite has no
  -- boolean type. The partial index below allows at most one default card
  -- per user; a brand-new card is not the default unless the caller says so.
  is_default     INTEGER   NOT NULL DEFAULT 0
                           CHECK (is_default IN (0, 1)),
  -- Insert time; the DEFAULT covers callers that don't supply one.
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Kept current by the trigger below; DEFAULT covers the initial insert.
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Cards are looked up per user.
CREATE INDEX IF NOT EXISTS idx_card_user_id
  ON card (user_id);

-- A user has at most one default card. The partial index leaves non-default
-- cards unconstrained.
CREATE UNIQUE INDEX IF NOT EXISTS idx_card_one_default_per_user
  ON card (user_id)
  WHERE is_default = 1;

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
CREATE TRIGGER IF NOT EXISTS card_touch_updated_at
AFTER UPDATE ON card
FOR EACH ROW
WHEN NEW.updated_at IS OLD.updated_at
 AND strftime('%Y-%m-%d %H:%M:%f', 'now') > OLD.updated_at
BEGIN
  UPDATE card
     SET updated_at = strftime('%Y-%m-%d %H:%M:%f', 'now')
   WHERE id = NEW.id;
END;