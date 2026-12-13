CREATE TABLE IF NOT EXISTS price_alerts (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    symbol text NOT NULL,
    direction text NOT NULL CHECK (direction IN ('above', 'below')),
    threshold numeric(14,4) NOT NULL CHECK (threshold > 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    triggered_at timestamptz,
    triggered_price numeric(14,4),
    CHECK ((triggered_at IS NULL) = (triggered_price IS NULL))
);

CREATE INDEX IF NOT EXISTS price_alerts_user_created_idx ON price_alerts (user_id, created_at DESC);
