PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  service TEXT NOT NULL CHECK (service IN ('residential','office')),
  sqft INTEGER NOT NULL,
  addons_json TEXT NOT NULL DEFAULT '[]',
  base_amount REAL NOT NULL,
  addon_amount REAL NOT NULL DEFAULT 0,
  total_amount REAL NOT NULL,
  deposit_amount REAL NOT NULL,
  balance_amount REAL NOT NULL,
  service_date TEXT NOT NULL,
  time_slot TEXT NOT NULL,
  address TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending_payment',
  deposit_status TEXT NOT NULL DEFAULT 'unpaid',
  payment_reference TEXT,
  payment_url TEXT,
  balance_payment_url TEXT,
  balance_payment_reference TEXT,
  created_at TEXT NOT NULL,
  paid_at TEXT,
  completed_at TEXT,
  balance_paid_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_bookings_service_date ON bookings(service_date);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_email ON bookings(email);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO settings (key, value) VALUES (
  'pricing',
  '{"rates":{"residential":0.8,"office":0.65},"minimum":150,"addons":[{"id":"sofa","name":"Sofa deep clean","price":120},{"id":"mattress","name":"Mattress cleaning","price":90},{"id":"fridge","name":"Inside refrigerator","price":45},{"id":"oven","name":"Oven deep clean","price":65},{"id":"windows","name":"Interior window cleaning","price":80},{"id":"carpet","name":"Carpet extraction","price":100}]}'
);


CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  service TEXT NOT NULL CHECK (service IN ('residential','office')),
  sqft INTEGER NOT NULL,
  frequency TEXT NOT NULL CHECK (frequency IN ('weekly','fortnightly','monthly')),
  visits_per_month INTEGER NOT NULL,
  rate_per_sqft REAL NOT NULL,
  original_visit_amount REAL NOT NULL,
  discounted_visit_amount REAL NOT NULL,
  original_monthly_amount REAL NOT NULL,
  discount_percent REAL NOT NULL DEFAULT 10,
  monthly_amount REAL NOT NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  address TEXT NOT NULL,
  preferred_slot TEXT NOT NULL,
  start_date TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'awaiting_payment',
  payment_provider TEXT NOT NULL DEFAULT 'not_configured',
  payment_reference TEXT,
  created_at TEXT NOT NULL,
  activated_at TEXT,
  next_service_date TEXT,
  cancelled_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_subscriptions_email ON subscriptions(email);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_start_date ON subscriptions(start_date);
