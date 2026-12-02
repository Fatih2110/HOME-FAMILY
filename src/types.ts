export type ThemeMode = 'light' | 'dark';

export interface FamilyProfile {
  id: number;
  name: string;
  city: string;
  currency: string;
  theme_preference: ThemeMode;
  has_pin: boolean;
  privacy_lock_children: boolean;
  notify_bills: boolean;
  notify_low_stock: boolean;
  notify_events: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthUser {
  id: number;
  family_id: number;
  name: string;
  email: string;
  role: 'admin' | 'parent' | 'member';
  avatar_color: string;
  points: number;
}

export interface FamilyMember {
  id: number;
  family_id: number;
  name: string;
  relation: string;
  birth_date: string | null;
  avatar_color: string;
  points: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export type ChoreStatus = 'belum' | 'sedang' | 'selesai';
export type ChorePriority = 'rendah' | 'sedang' | 'tinggi';

export interface Chore {
  id: number;
  family_id: number;
  title: string;
  description: string;
  assignee_id: number | null;
  assignee_name?: string | null;
  category: string;
  priority: ChorePriority;
  status: ChoreStatus;
  due_date: string | null;
  points: number;
  is_daily_checklist: number;
  completed_at: string | null;
  completed_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChoreHistory {
  id: number;
  family_id: number;
  chore_id: number | null;
  chore_title: string;
  member_name: string;
  points_earned: number;
  completed_at: string;
}

export interface InventoryItem {
  id: number;
  family_id: number;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  storage_location: string;
  purchase_date: string | null;
  min_stock: number;
  created_at: string;
  updated_at: string;
}

export interface InventoryLog {
  id: number;
  family_id: number;
  item_id: number;
  item_name: string;
  change_type: 'masuk' | 'keluar' | 'penyesuaian';
  delta: number;
  quantity_after: number;
  note: string;
  created_at: string;
}

export interface ShoppingItem {
  id: number;
  family_id: number;
  name: string;
  quantity: number;
  unit: string;
  estimated_price: number;
  category: string;
  is_purchased: number;
  linked_inventory_id: number | null;
  synced_to_inventory: number;
  purchased_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChildProfile {
  id: number;
  family_id: number;
  name: string;
  birth_date: string;
  gender: 'L' | 'P';
  photo_data: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface ChildMeasurement {
  id: number;
  family_id: number;
  child_id: number;
  measured_at: string;
  weight_kg: number;
  height_cm: number;
  head_cm: number | null;
  note: string;
  created_at: string;
}

export type ChildLogType =
  | 'milestone'
  | 'aktivitas'
  | 'tidur'
  | 'makanan'
  | 'asi_mpasi'
  | 'imunisasi'
  | 'kesehatan'
  | 'catatan';

export interface ChildLog {
  id: number;
  family_id: number;
  child_id: number;
  log_type: ChildLogType;
  title: string;
  details: string;
  log_date: string;
  log_time: string | null;
  sleep_hours: number | null;
  milestone_achieved: number;
  created_at: string;
}

export type CalendarCategory =
  | 'keluarga'
  | 'imunisasi'
  | 'pemeriksaan'
  | 'ulang_tahun'
  | 'tagihan'
  | 'lainnya';

export interface CalendarEvent {
  id: number;
  family_id: number;
  title: string;
  category: CalendarCategory;
  event_date: string;
  event_time: string | null;
  reminder_minutes: number;
  description: string;
  is_recurring_yearly: number;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: number;
  family_id: number;
  type: 'pemasukan' | 'pengeluaran';
  category: string;
  source_or_merchant: string;
  amount: number;
  tx_date: string;
  note: string;
  created_at: string;
  updated_at: string;
}

export interface Budget {
  id: number;
  family_id: number;
  category: string;
  month_key: string;
  limit_amount: number;
  created_at: string;
  updated_at: string;
}

export interface SavingsGoal {
  id: number;
  family_id: number;
  name: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  note: string;
  created_at: string;
  updated_at: string;
}

export interface Bill {
  id: number;
  family_id: number;
  name: string;
  amount: number;
  due_date: string;
  status: 'belum_bayar' | 'lunas';
  last_paid_at: string | null;
  note: string;
  created_at: string;
  updated_at: string;
}

export interface BillPayment {
  id: number;
  family_id: number;
  bill_id: number;
  bill_name: string;
  amount: number;
  paid_at: string;
}

export interface FamilyNote {
  id: number;
  family_id: number;
  title: string;
  content: string;
  category: string;
  is_important: number;
  reminder_at: string | null;
  reminder_done: number;
  created_at: string;
  updated_at: string;
}

export interface Habit {
  id: number;
  family_id: number;
  title: string;
  target_frequency: string;
  streak: number;
  last_checked_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface FamilyGoal {
  id: number;
  family_id: number;
  title: string;
  target_value: number;
  current_value: number;
  unit: string;
  deadline: string | null;
  category: string;
  status: 'berjalan' | 'tercapai';
  created_at: string;
  updated_at: string;
}

export interface MonthlyReview {
  id: number;
  family_id: number;
  month_key: string;
  highlights: string;
  challenges: string;
  next_month_focus: string;
  rating: number;
  created_at: string;
  updated_at: string;
}

export interface ActivityLog {
  id: number;
  family_id: number;
  actor_name: string;
  module: string;
  action: string;
  description: string;
  created_at: string;
}

export interface WeatherInfo {
  city: string;
  temperature: number;
  condition: string;
  humidity: number;
  windSpeed: number;
  source: string;
}
