import React, { useEffect, useState } from 'react';
import {
  Baby,
  Calendar,
  CheckSquare,
  CloudSun,
  MapPin,
  Package,
  ShoppingCart,
  StickyNote,
  Target,
  Wallet,
} from 'lucide-react';
import type {
  ActivityLog,
  Bill,
  CalendarEvent,
  ChildMeasurement,
  ChildProfile,
  Chore,
  FamilyGoal,
  FamilyNote,
  FamilyProfile,
  InventoryItem,
  ShoppingItem,
  Transaction,
  WeatherInfo,
} from '../types';
import {
  formatChildAge,
  formatDateID,
  formatDateLongID,
  formatIDR,
  formatTimeID,
  getCurrentMonthKey,
  getGreetingByHour,
} from '../lib/formatters';

export type NavSection =
  | 'dashboard'
  | 'chores'
  | 'inventory'
  | 'shopping'
  | 'children'
  | 'calendar'
  | 'finance'
  | 'notes'
  | 'family_hub'
  | 'settings';

interface DashboardPageProps {
  family: FamilyProfile;
  userName: string;
  weather: WeatherInfo | null;
  onChangeCity: (city: string) => void;
  chores: Chore[];
  inventory: InventoryItem[];
  shopping: ShoppingItem[];
  childrenList: ChildProfile[];
  measurements: ChildMeasurement[];
  calendarEvents: CalendarEvent[];
  transactions: Transaction[];
  bills: Bill[];
  notes: FamilyNote[];
  goals: FamilyGoal[];
  activityLogs: ActivityLog[];
  onNavigate: (section: NavSection) => void;
}

const CITIES = [
  'Jakarta',
  'Bandung',
  'Surabaya',
  'Yogyakarta',
  'Semarang',
  'Medan',
  'Makassar',
  'Denpasar',
  'Malang',
  'Balikpapan',
  'Palembang',
  'Bogor',
];

export const DashboardPage: React.FC<DashboardPageProps> = ({
  family,
  userName,
  weather,
  onChangeCity,
  chores,
  inventory,
  shopping,
  childrenList,
  measurements,
  calendarEvents,
  transactions,
  bills,
  notes,
  goals,
  activityLogs,
  onNavigate,
}) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const monthKey = getCurrentMonthKey(now);
  const currency = family.currency || 'IDR';

  const totalIncome = transactions
    .filter((t) => t.type === 'pemasukan')
    .reduce((s, t) => s + t.amount, 0);
  const totalExpense = transactions
    .filter((t) => t.type === 'pengeluaran')
    .reduce((s, t) => s + t.amount, 0);
  const balance = totalIncome - totalExpense;

  const monthIncome = transactions
    .filter((t) => t.type === 'pemasukan' && t.tx_date.startsWith(monthKey))
    .reduce((s, t) => s + t.amount, 0);
  const monthExpense = transactions
    .filter((t) => t.type === 'pengeluaran' && t.tx_date.startsWith(monthKey))
    .reduce((s, t) => s + t.amount, 0);

  const pendingChores = chores.filter((c) => c.status !== 'selesai');
  const todayISO = now.toISOString().slice(0, 10);
  const upcomingEvents = calendarEvents.filter((e) => e.event_date >= todayISO).slice(0, 4);
  const importantNotes = notes.filter((n) => n.is_important || (n.reminder_at && !n.reminder_done)).slice(0, 4);
  const unpaidBills = bills.filter((b) => b.status === 'belum_bayar');
  const lowStockItems = inventory.filter((i) => i.quantity <= i.min_stock);
  const pendingShopping = shopping.filter((s) => !s.is_purchased);

  return (
    <div className="space-y-6">
      {/* Hero Header Card: Greeting, Live Clock & Weather */}
      <section className="rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-medium text-[#5A6B82] dark:text-slate-400">
              {family.name} · {formatDateLongID(now)}
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#162A45] dark:text-white text-balance">
              {getGreetingByHour(now.getHours())}, {userName}
            </h1>
            <p className="mt-1 text-sm text-[#4A5A70] dark:text-slate-300">
              Pusat ringkasan aktivitas, keuangan, dan kebutuhan keluarga hari ini.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-xl border border-[#E6E0D4] bg-[#FAF8F5] px-4 py-3 dark:border-[#24344D] dark:bg-[#0B1320]">
              <p className="text-xs text-[#5A6B82] dark:text-slate-400">Waktu Lokal</p>
              <p className="mt-0.5 font-mono-num text-xl font-semibold text-[#162A45] dark:text-white">
                {formatTimeID(now)}
              </p>
            </div>

            <div className="rounded-xl border border-[#E6E0D4] bg-[#FAF8F5] px-4 py-3 dark:border-[#24344D] dark:bg-[#0B1320]">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1 text-xs text-[#5A6B82] dark:text-slate-400">
                  <MapPin className="w-3.5 h-3.5" />
                  <select
                    aria-label="Pilih kota cuaca"
                    value={family.city}
                    onChange={(e) => onChangeCity(e.target.value)}
                    className="bg-transparent font-medium text-[#162A45] dark:text-white outline-hidden cursor-pointer"
                  >
                    {CITIES.map((c) => (
                      <option key={c} value={c} className="dark:bg-[#131F33]">
                        {c}
                      </option>
                    ))}
                  </select>
                </span>
                <CloudSun className="w-4 h-4 text-[#3B6998] dark:text-[#7EB2FF]" />
              </div>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="font-mono-num text-xl font-semibold text-[#162A45] dark:text-white">
                  {weather ? `${weather.temperature}°C` : '--°C'}
                </span>
                <span className="text-xs text-[#4A5A70] dark:text-slate-300">
                  {weather ? weather.condition : 'Memuat cuaca...'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Financial & Household KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="text-left rounded-2xl border border-[#E6E0D4] bg-white p-5 transition hover:border-[#3B6998]/60 dark:border-[#24344D] dark:bg-[#131F33] cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5A6B82] dark:text-slate-400">Saldo Keuangan Keluarga</span>
            <Wallet className="w-4 h-4 text-[#3B6998] dark:text-[#7EB2FF]" />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold text-[#162A45] dark:text-white">
            {formatIDR(balance, currency)}
          </p>
          <p className="mt-1.5 text-xs text-[#5A6B82] dark:text-slate-400">
            Bulan ini: +{formatIDR(monthIncome, currency)} / -{formatIDR(monthExpense, currency)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('chores')}
          className="text-left rounded-2xl border border-[#E6E0D4] bg-white p-5 transition hover:border-[#3B6998]/60 dark:border-[#24344D] dark:bg-[#131F33] cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5A6B82] dark:text-slate-400">Tugas Rumah Aktif</span>
            <CheckSquare className="w-4 h-4 text-[#3B6998] dark:text-[#7EB2FF]" />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold text-[#162A45] dark:text-white">
            {pendingChores.length} tugas
          </p>
          <p className="mt-1.5 text-xs text-[#5A6B82] dark:text-slate-400">
            {chores.filter((c) => c.status === 'selesai').length} selesai dari total {chores.length} tugas
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="text-left rounded-2xl border border-[#E6E0D4] bg-white p-5 transition hover:border-[#3B6998]/60 dark:border-[#24344D] dark:bg-[#131F33] cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5A6B82] dark:text-slate-400">Stok Inventaris Menipis</span>
            <Package className="w-4 h-4 text-[#B45309] dark:text-amber-400" />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold text-[#162A45] dark:text-white">
            {lowStockItems.length} barang
          </p>
          <p className="mt-1.5 text-xs text-[#5A6B82] dark:text-slate-400">
            Total {inventory.length} jenis barang tercatat di rumah
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('shopping')}
          className="text-left rounded-2xl border border-[#E6E0D4] bg-white p-5 transition hover:border-[#3B6998]/60 dark:border-[#24344D] dark:bg-[#131F33] cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5A6B82] dark:text-slate-400">Daftar Belanja</span>
            <ShoppingCart className="w-4 h-4 text-[#3B6998] dark:text-[#7EB2FF]" />
          </div>
          <p className="mt-2 font-mono-num text-2xl font-bold text-[#162A45] dark:text-white">
            {pendingShopping.length} item
          </p>
          <p className="mt-1.5 text-xs text-[#5A6B82] dark:text-slate-400">
            Estimasi {formatIDR(pendingShopping.reduce((s, i) => s + i.estimated_price, 0), currency)}
          </p>
        </button>
      </section>

      {/* Main Bento Grid: Tasks, Agenda, Reminders, Child Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Tugas Rumah Belum Selesai */}
        <section className="lg:col-span-6 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <div className="flex items-center justify-between border-b border-[#E6E0D4] pb-3.5 dark:border-[#24344D]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Tugas Rumah Belum Selesai
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('chores')}
              className="text-xs font-semibold text-[#3B6998] hover:underline dark:text-[#7EB2FF] cursor-pointer whitespace-nowrap"
            >
              Kelola Tugas
            </button>
          </div>
          {pendingChores.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-[#5A6B82] dark:text-slate-400">
                Belum ada tugas rumah yang perlu diselesaikan.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('chores')}
                className="mt-3 rounded-lg bg-[#162A45] px-4 py-2 text-xs font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
              >
                Tambah Tugas Baru
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
              {pendingChores.slice(0, 5).map((chore) => (
                <li key={chore.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#162A45] dark:text-white">
                      {chore.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#5A6B82] dark:text-slate-400">
                      {chore.assignee_name || 'Belum ditugaskan'} · {chore.category} · Prioritas {chore.priority}
                      {chore.due_date ? ` · Tenggat ${formatDateID(chore.due_date)}` : ''}
                    </p>
                  </div>
                  <span className="font-mono-num shrink-0 text-xs font-semibold text-[#3B6998] dark:text-[#7EB2FF]">
                    +{chore.points} poin
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Agenda Keluarga Terdekat */}
        <section className="lg:col-span-6 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <div className="flex items-center justify-between border-b border-[#E6E0D4] pb-3.5 dark:border-[#24344D]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Agenda Keluarga Terdekat
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="text-xs font-semibold text-[#3B6998] hover:underline dark:text-[#7EB2FF] cursor-pointer whitespace-nowrap"
            >
              Buka Kalender
            </button>
          </div>
          {upcomingEvents.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-[#5A6B82] dark:text-slate-400">
                Belum ada agenda terdekat yang dijadwalkan.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="mt-3 rounded-lg bg-[#162A45] px-4 py-2 text-xs font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
              >
                Tambah Agenda
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
              {upcomingEvents.map((ev) => (
                <li key={ev.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#162A45] dark:text-white">
                      {ev.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#5A6B82] dark:text-slate-400">
                      Kategori: {ev.category.replace('_', ' ')}
                      {ev.event_time ? ` · Pukul ${ev.event_time}` : ''}
                    </p>
                  </div>
                  <span className="font-mono-num shrink-0 text-xs font-medium text-[#162A45] dark:text-slate-200 inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#3B6998] dark:text-[#7EB2FF]" />
                    {formatDateID(ev.event_date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Pengingat Penting & Tagihan */}
        <section className="lg:col-span-6 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <div className="flex items-center justify-between border-b border-[#E6E0D4] pb-3.5 dark:border-[#24344D]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Pengingat Penting & Tagihan
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('notes')}
              className="text-xs font-semibold text-[#3B6998] hover:underline dark:text-[#7EB2FF] cursor-pointer whitespace-nowrap"
            >
              Semua Catatan
            </button>
          </div>
          {importantNotes.length === 0 && unpaidBills.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-[#5A6B82] dark:text-slate-400">
                Tidak ada pengingat penting atau tagihan tertunggak.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('notes')}
                className="mt-3 rounded-lg bg-[#162A45] px-4 py-2 text-xs font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
              >
                Buat Pengingat
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
              {unpaidBills.slice(0, 3).map((bill) => (
                <li key={`bill-${bill.id}`} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#B45309] dark:text-amber-300">
                      Tagihan: {bill.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#5A6B82] dark:text-slate-400">
                      Jatuh tempo {formatDateID(bill.due_date)} · Belum bayar
                    </p>
                  </div>
                  <span className="font-mono-num shrink-0 text-xs font-semibold text-[#162A45] dark:text-white">
                    {formatIDR(bill.amount, currency)}
                  </span>
                </li>
              ))}
              {importantNotes.map((note) => (
                <li key={`note-${note.id}`} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#162A45] dark:text-white inline-flex items-center gap-1.5">
                      <StickyNote className="w-3.5 h-3.5 text-[#3B6998] dark:text-[#7EB2FF] shrink-0" />
                      {note.title}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-[#5A6B82] dark:text-slate-400">
                      {note.content}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-[#5A6B82] dark:text-slate-400">
                    {note.category}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Ringkasan Perkembangan Anak */}
        <section className="lg:col-span-6 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <div className="flex items-center justify-between border-b border-[#E6E0D4] pb-3.5 dark:border-[#24344D]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Ringkasan Perkembangan Anak
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('children')}
              className="text-xs font-semibold text-[#3B6998] hover:underline dark:text-[#7EB2FF] cursor-pointer whitespace-nowrap"
            >
              Pantau Anak
            </button>
          </div>
          {childrenList.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-[#5A6B82] dark:text-slate-400">
                Belum ada profil anak yang ditambahkan.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('children')}
                className="mt-3 rounded-lg bg-[#162A45] px-4 py-2 text-xs font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
              >
                Tambah Profil Anak
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
              {childrenList.map((child) => {
                const childMeas = measurements.filter((m) => m.child_id === child.id);
                const latest = childMeas[childMeas.length - 1];
                return (
                  <li key={child.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-full bg-[#F4F0E8] dark:bg-[#0B1320] flex items-center justify-center shrink-0 overflow-hidden border border-[#E6E0D4] dark:border-[#24344D]">
                        {child.photo_data ? (
                          <img src={child.photo_data} alt={child.name} className="h-full w-full object-cover" />
                        ) : (
                          <Baby className="w-5 h-5 text-[#3B6998] dark:text-[#7EB2FF]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#162A45] dark:text-white">
                          {child.name}
                        </p>
                        <p className="text-xs text-[#5A6B82] dark:text-slate-400">
                          Usia {formatChildAge(child.birth_date)} · {child.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right font-mono-num text-xs text-[#162A45] dark:text-slate-200 shrink-0">
                      {latest ? (
                        <>
                          <p className="font-semibold">{latest.weight_kg} kg · {latest.height_cm} cm</p>
                          <p className="text-[#5A6B82] dark:text-slate-400">Ukur {formatDateID(latest.measured_at)}</p>
                        </>
                      ) : (
                        <span className="text-[#5A6B82] dark:text-slate-400">Belum ada pengukuran</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Daftar Belanja, Target Keluarga & Aktivitas Terbaru */}
        <section className="lg:col-span-4 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <div className="flex items-center justify-between border-b border-[#E6E0D4] pb-3.5 dark:border-[#24344D]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Daftar Belanja
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('shopping')}
              className="text-xs font-semibold text-[#3B6998] hover:underline dark:text-[#7EB2FF] cursor-pointer"
            >
              Lihat Semua
            </button>
          </div>
          {pendingShopping.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#5A6B82] dark:text-slate-400">
              Semua daftar belanja sudah terpenuhi.
            </p>
          ) : (
            <ul className="divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
              {pendingShopping.slice(0, 5).map((item) => (
                <li key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <span className="truncate text-[#162A45] dark:text-white">
                    {item.name} ({item.quantity} {item.unit})
                  </span>
                  <span className="font-mono-num shrink-0 text-xs text-[#5A6B82] dark:text-slate-400">
                    {formatIDR(item.estimated_price, currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-4 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <div className="flex items-center justify-between border-b border-[#E6E0D4] pb-3.5 dark:border-[#24344D]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Target & Pencapaian
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('family_hub')}
              className="text-xs font-semibold text-[#3B6998] hover:underline dark:text-[#7EB2FF] cursor-pointer"
            >
              Pusat Keluarga
            </button>
          </div>
          {goals.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#5A6B82] dark:text-slate-400">
              Belum ada target bersama keluarga.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {goals.slice(0, 4).map((goal) => {
                const pct = Math.min(100, Math.round((goal.current_value / Math.max(1, goal.target_value)) * 100));
                return (
                  <div key={goal.id}>
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="truncate text-[#162A45] dark:text-white inline-flex items-center gap-1.5">
                        <Target className="w-3.5 h-3.5 text-[#3B6998] dark:text-[#7EB2FF] shrink-0" />
                        {goal.title}
                      </span>
                      <span className="font-mono-num text-[#5A6B82] dark:text-slate-400 shrink-0">
                        {pct}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EFEAE0] dark:bg-[#0B1320]">
                      <div
                        className="h-full rounded-full bg-[#162A45] dark:bg-[#4B7BEC]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-4 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <div className="flex items-center justify-between border-b border-[#E6E0D4] pb-3.5 dark:border-[#24344D]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Aktivitas Keluarga Terbaru
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('family_hub')}
              className="text-xs font-semibold text-[#3B6998] hover:underline dark:text-[#7EB2FF] cursor-pointer"
            >
              Timeline
            </button>
          </div>
          {activityLogs.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#5A6B82] dark:text-slate-400">
              Belum ada catatan aktivitas keluarga.
            </p>
          ) : (
            <ul className="divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
              {activityLogs.slice(0, 5).map((log) => (
                <li key={log.id} className="py-2.5">
                  <p className="text-xs font-semibold text-[#162A45] dark:text-white">
                    {log.actor_name} · {log.module}
                  </p>
                  <p className="mt-0.5 text-xs text-[#5A6B82] dark:text-slate-400">
                    {log.description}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
