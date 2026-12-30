ALTER TABLE subscriptions ADD COLUMN paypal_subscription_id TEXT;
ALTER TABLE subscriptions ADD COLUMN paypal_plan_id TEXT;
ALTER TABLE subscriptions ADD COLUMN paypal_approval_url TEXT;
ALTER TABLE subscriptions ADD COLUMN paypal_status TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_paypal_id ON subscriptions(paypal_subscription_id);
