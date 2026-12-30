ALTER TABLE subscriptions ADD COLUMN activated_at TEXT;
ALTER TABLE subscriptions ADD COLUMN last_payment_at TEXT;
ALTER TABLE subscriptions ADD COLUMN last_payment_amount REAL;
