-- IntegrityEnv (Al Dhafra) - Cloudflare D1 Schema
-- Append-only cryptographic ledger with UNIQUE prev_hash & hash constraints

CREATE TABLE IF NOT EXISTS inspectors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  agency TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS zones (
  zone_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sector TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  radius_meters INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS dispatch_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  zone_id TEXT NOT NULL,
  inspector_id TEXT NOT NULL,
  seed TEXT NOT NULL,
  last_hash TEXT NOT NULL,
  cooldown_days INTEGER NOT NULL,
  fallback_used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ledger_records (
  seq_id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id TEXT UNIQUE NOT NULL,
  inspector_id TEXT NOT NULL,
  zone_id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  evidence_hash TEXT NOT NULL,
  evidence_r2_key TEXT,
  sign_off_status TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  prev_hash TEXT NOT NULL,
  hash TEXT UNIQUE NOT NULL,
  UNIQUE(zone_id, prev_hash)
);

CREATE INDEX IF NOT EXISTS idx_ledger_zone_ts ON ledger_records(zone_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_ledger_seq_id ON ledger_records(seq_id);

CREATE TABLE IF NOT EXISTS app_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Seed Master Data: Al Dhafra Inspectors
INSERT OR IGNORE INTO inspectors (id, name, agency, active) VALUES
  ('INS-01', 'Tariq Al Mazrouei', 'EAD (Environment Agency - Abu Dhabi)', 1),
  ('INS-02', 'Noura Al Dhaheri', 'DMT (Al Dhafra Region Municipality)', 1),
  ('INS-03', 'Khalid Al Mansoori', 'Tadweer (Abu Dhabi Waste Management)', 1),
  ('INS-04', 'Fatima Al Suwaidi', 'ADPHC (Abu Dhabi Public Health Centre)', 1),
  ('INS-05', 'Omar Al Qubaisi', 'EAD (Environment Agency - Abu Dhabi)', 1);

-- Seed Master Data: Al Dhafra Inspection Zones
INSERT OR IGNORE INTO zones (zone_id, name, sector, lat, lng, radius_meters) VALUES
  ('ZONE-AD-01', 'Ruwais Industrial Complex - Sector B', 'Petrochemical & Energy', 24.110300, 52.730600, 100),
  ('ZONE-AD-02', 'Mirfa Coastal Desalination & Port', 'Water & Marine', 24.097200, 53.489400, 100),
  ('ZONE-AD-03', 'Madinat Zayed Central Logistics Yard', 'Waste & Fleet Operations', 23.654200, 53.704200, 100),
  ('ZONE-AD-04', 'Habshan Gas Processing Corridor', 'Energy & Emissions', 23.829500, 53.621100, 100),
  ('ZONE-AD-05', 'Liwa Oasis Agricultural & Buffer Zone', 'Soil & Groundwater', 23.133300, 53.766700, 100);

-- Default Cooldown Configuration
INSERT OR IGNORE INTO app_config (key, value) VALUES
  ('cooldownDays', '90');

-- Authenticated Platform Users (Salted SHA-256 Password Hash)
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  inspector_id TEXT,
  password_hash TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

INSERT OR IGNORE INTO users (email, name, role, inspector_id, password_hash, active) VALUES
  ('tariq@ecoproof.ae', 'Tariq Al Mazrouei', 'Lead Environmental Inspector', 'INS-01', '6e20a544383eb9667f960d44e781216224484ae064d93cb99862757921be37a6', 1),
  ('noura@ecoproof.ae', 'Noura Al Dhaheri', 'Municipal Compliance Officer', 'INS-02', '6e20a544383eb9667f960d44e781216224484ae064d93cb99862757921be37a6', 1);
