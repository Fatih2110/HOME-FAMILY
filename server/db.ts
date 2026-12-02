import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'home_nexus.sqlite');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS families (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    city TEXT NOT NULL DEFAULT 'Jakarta',
    currency TEXT NOT NULL DEFAULT 'IDR',
    theme_preference TEXT NOT NULL DEFAULT 'light',
    pin_hash TEXT DEFAULT NULL,
    privacy_lock_children INTEGER NOT NULL DEFAULT 0,
    notify_bills INTEGER NOT NULL DEFAULT 1,
    notify_low_stock INTEGER NOT NULL DEFAULT 1,
    notify_events INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    avatar_color TEXT NOT NULL DEFAULT '#162A45',
    points INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_users_family ON users(family_id);

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    family_id INTEGER NOT NULL,
    csrf_token TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS family_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    relation TEXT NOT NULL,
    birth_date TEXT DEFAULT NULL,
    avatar_color TEXT NOT NULL DEFAULT '#3B6998',
    points INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_members_family ON family_members(family_id);

  CREATE TABLE IF NOT EXISTS chores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    assignee_id INTEGER DEFAULT NULL,
    category TEXT NOT NULL DEFAULT 'Kebersihan',
    priority TEXT NOT NULL DEFAULT 'sedang',
    status TEXT NOT NULL DEFAULT 'belum',
    due_date TEXT DEFAULT NULL,
    points INTEGER NOT NULL DEFAULT 10,
    is_daily_checklist INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT DEFAULT NULL,
    completed_by TEXT DEFAULT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
    FOREIGN KEY (assignee_id) REFERENCES family_members(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_chores_family ON chores(family_id, status);

  CREATE TABLE IF NOT EXISTS chore_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    chore_id INTEGER DEFAULT NULL,
    chore_title TEXT NOT NULL,
    member_name TEXT NOT NULL,
    points_earned INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_chore_history_family ON chore_history(family_id);

  CREATE TABLE IF NOT EXISTS inventory_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    quantity REAL NOT NULL DEFAULT 0,
    unit TEXT NOT NULL DEFAULT 'pcs',
    storage_location TEXT NOT NULL DEFAULT 'Dapur',
    purchase_date TEXT DEFAULT NULL,
    min_stock REAL NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_inventory_family ON inventory_items(family_id);

  CREATE TABLE IF NOT EXISTS inventory_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    item_id INTEGER NOT NULL,
    item_name TEXT NOT NULL,
    change_type TEXT NOT NULL,
    delta REAL NOT NULL,
    quantity_after REAL NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES inventory_items(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_inv_logs_family ON inventory_logs(family_id);

  CREATE TABLE IF NOT EXISTS shopping_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    quantity REAL NOT NULL DEFAULT 1,
    unit TEXT NOT NULL DEFAULT 'pcs',
    estimated_price INTEGER NOT NULL DEFAULT 0,
    category TEXT NOT NULL DEFAULT 'Sembako',
    is_purchased INTEGER NOT NULL DEFAULT 0,
    linked_inventory_id INTEGER DEFAULT NULL,
    synced_to_inventory INTEGER NOT NULL DEFAULT 0,
    purchased_at TEXT DEFAULT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
    FOREIGN KEY (linked_inventory_id) REFERENCES inventory_items(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_shopping_family ON shopping_items(family_id);

  CREATE TABLE IF NOT EXISTS children (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    birth_date TEXT NOT NULL,
    gender TEXT NOT NULL CHECK(gender IN ('L', 'P')),
    photo_data TEXT DEFAULT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_children_family ON children(family_id);

  CREATE TABLE IF NOT EXISTS child_measurements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    child_id INTEGER NOT NULL,
    measured_at TEXT NOT NULL,
    weight_kg REAL NOT NULL,
    height_cm REAL NOT NULL,
    head_cm REAL DEFAULT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
    FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_child_meas_family ON child_measurements(family_id, child_id);

  CREATE TABLE IF NOT EXISTS child_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    child_id INTEGER NOT NULL,
    log_type TEXT NOT NULL,
    title TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    log_date TEXT NOT NULL,
    log_time TEXT DEFAULT NULL,
    sleep_hours REAL DEFAULT NULL,
    milestone_achieved INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
    FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_child_logs_family ON child_logs(family_id, child_id);

  CREATE TABLE IF NOT EXISTS calendar_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'keluarga',
    event_date TEXT NOT NULL,
    event_time TEXT DEFAULT NULL,
    reminder_minutes INTEGER NOT NULL DEFAULT 60,
    description TEXT NOT NULL DEFAULT '',
    is_recurring_yearly INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_calendar_family ON calendar_events(family_id, event_date);

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('pemasukan', 'pengeluaran')),
    category TEXT NOT NULL,
    source_or_merchant TEXT NOT NULL DEFAULT '',
    amount INTEGER NOT NULL,
    tx_date TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_tx_family ON transactions(family_id, tx_date);

  CREATE TABLE IF NOT EXISTS budgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    month_key TEXT NOT NULL,
    limit_amount INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(family_id, category, month_key),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_budgets_family ON budgets(family_id, month_key);

  CREATE TABLE IF NOT EXISTS savings_goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    target_amount INTEGER NOT NULL,
    current_amount INTEGER NOT NULL DEFAULT 0,
    target_date TEXT DEFAULT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_savings_family ON savings_goals(family_id);

  CREATE TABLE IF NOT EXISTS bills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    amount INTEGER NOT NULL,
    due_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'belum_bayar',
    last_paid_at TEXT DEFAULT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_bills_family ON bills(family_id, due_date);

  CREATE TABLE IF NOT EXISTS bill_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    bill_id INTEGER NOT NULL,
    bill_name TEXT NOT NULL,
    amount INTEGER NOT NULL,
    paid_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
    FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_bill_pay_family ON bill_payments(family_id);

  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Umum',
    is_important INTEGER NOT NULL DEFAULT 0,
    reminder_at TEXT DEFAULT NULL,
    reminder_done INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_notes_family ON notes(family_id);

  CREATE TABLE IF NOT EXISTS habits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    target_frequency TEXT NOT NULL DEFAULT 'Harian',
    streak INTEGER NOT NULL DEFAULT 0,
    last_checked_date TEXT DEFAULT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_habits_family ON habits(family_id);

  CREATE TABLE IF NOT EXISTS family_goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    target_value INTEGER NOT NULL DEFAULT 100,
    current_value INTEGER NOT NULL DEFAULT 0,
    unit TEXT NOT NULL DEFAULT '%',
    deadline TEXT DEFAULT NULL,
    category TEXT NOT NULL DEFAULT 'Keluarga',
    status TEXT NOT NULL DEFAULT 'berjalan',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_goals_family ON family_goals(family_id);

  CREATE TABLE IF NOT EXISTS monthly_reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    month_key TEXT NOT NULL,
    highlights TEXT NOT NULL DEFAULT '',
    challenges TEXT NOT NULL DEFAULT '',
    next_month_focus TEXT NOT NULL DEFAULT '',
    rating INTEGER NOT NULL DEFAULT 5,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(family_id, month_key),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    family_id INTEGER NOT NULL,
    actor_name TEXT NOT NULL,
    module TEXT NOT NULL,
    action TEXT NOT NULL,
    description TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_activity_family ON activity_logs(family_id, created_at);
`);

export function logFamilyActivity(
  familyId: number,
  actorName: string,
  module: string,
  action: string,
  description: string
) {
  db.prepare(
    `INSERT INTO activity_logs (family_id, actor_name, module, action, description) VALUES (?, ?, ?, ?, ?)`
  ).run(familyId, actorName, module, action, description);
}
