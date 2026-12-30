-- Store a human-readable service scope on each one-off job and subscription.
ALTER TABLE bookings ADD COLUMN service_description TEXT NOT NULL DEFAULT '';
ALTER TABLE subscriptions ADD COLUMN service_description TEXT NOT NULL DEFAULT '';
