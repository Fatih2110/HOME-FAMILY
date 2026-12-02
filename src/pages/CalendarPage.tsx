import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Edit3, Plus, Trash2 } from 'lucide-react';
import type { CalendarCategory, CalendarEvent } from '../types';
import { apiFetch } from '../lib/apiClient';
import { formatDateID, getTodayISO } from '../lib/formatters';

interface CalendarPageProps {
  events: CalendarEvent[];
  onRefresh: () => Promise<void>;
}

const CAT_LABELS: Record<CalendarCategory, string> = {
  keluarga: 'Acara Keluarga',
  imunisasi: 'Jadwal Imunisasi',
  pemeriksaan: 'Pemeriksaan Kesehatan',
  ulang_tahun: 'Hari Ulang Tahun',
  tagihan: 'Pembayaran Tagihan',
  lainnya: 'Agenda Lainnya',
};

export const CalendarPage: React.FC<CalendarPageProps> = ({ events, onRefresh }) => {
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day'>('month');
  const [cursorDate, setCursorDate] = useState(() => getTodayISO());
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CalendarCategory>('keluarga');
  const [eventDate, setEventDate] = useState(() => getTodayISO());
  const [eventTime, setEventTime] = useState('09:00');
  const [reminderMinutes, setReminderMinutes] = useState(60);
  const [description, setDescription] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);

  const cursorObj = new Date(`${cursorDate}T00:00:00`);
  const year = cursorObj.getFullYear();
  const month = cursorObj.getMonth();

  const shiftDate = (daysOrMonths: number) => {
    const d = new Date(cursorObj);
    if (viewMode === 'month') {
      d.setMonth(d.getMonth() + daysOrMonths);
    } else if (viewMode === 'week') {
      d.setDate(d.getDate() + daysOrMonths * 7);
    } else {
      d.setDate(d.getDate() + daysOrMonths);
    }
    setCursorDate(d.toISOString().slice(0, 10));
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('keluarga');
    setEventDate(cursorDate);
    setEventTime('09:00');
    setReminderMinutes(60);
    setDescription('');
    setIsRecurring(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title,
      category,
      event_date: eventDate,
      event_time: eventTime || null,
      reminder_minutes: Number(reminderMinutes),
      description,
      is_recurring_yearly: isRecurring,
    };
    if (editingId) {
      await apiFetch(`/api/calendar/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
    } else {
      await apiFetch('/api/calendar', { method: 'POST', body: JSON.stringify(payload) });
    }
    resetForm();
    await onRefresh();
  };

  const startEdit = (ev: CalendarEvent) => {
    setEditingId(ev.id);
    setTitle(ev.title);
    setCategory(ev.category);
    setEventDate(ev.event_date);
    setEventTime(ev.event_time || '');
    setReminderMinutes(ev.reminder_minutes);
    setDescription(ev.description);
    setIsRecurring(Boolean(ev.is_recurring_yearly));
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/api/calendar/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  // Build month grid
  const firstDayOfMonth = new Date(year, month, 1);
  const startWeekday = firstDayOfMonth.getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthCells: (string | null)[] = [];
  for (let i = 0; i < startWeekday; i++) monthCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    monthCells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }

  // Build week days
  const weekStart = new Date(cursorObj);
  weekStart.setDate(cursorObj.getDate() - cursorObj.getDay());
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    return d.toISOString().slice(0, 10);
  });

  const eventsOnDate = (iso: string) =>
    events.filter((ev) => ev.event_date === iso || (ev.is_recurring_yearly && ev.event_date.slice(5) === iso.slice(5)));

  const dayEvents = eventsOnDate(cursorDate);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#162A45] dark:text-white">
            Kalender Keluarga
          </h1>
          <p className="text-sm text-[#5A6B82] dark:text-slate-400">
            Jadwal imunisasi, pemeriksaan, ulang tahun, tagihan, dan kegiatan keluarga dalam tampilan bulanan, mingguan, dan harian.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-[#EFEAE0] p-1 dark:bg-[#131F33]">
          {(['month', 'week', 'day'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                viewMode === m
                  ? 'bg-white text-[#162A45] shadow-xs dark:bg-[#1E2E47] dark:text-white'
                  : 'text-[#5A6B82] dark:text-slate-400'
              }`}
            >
              {m === 'month' ? 'Bulanan' : m === 'week' ? 'Mingguan' : 'Harian'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Agenda */}
        <section className="lg:col-span-4 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            {editingId ? 'Edit Agenda' : 'Tambah Agenda Keluarga'}
          </h2>
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="cal-title" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Judul Acara
              </label>
              <input
                id="cal-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Misal: Jadwal Imunisasi Campak"
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="cal-cat" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Kategori
              </label>
              <select
                id="cal-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as CalendarCategory)}
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              >
                {Object.entries(CAT_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="cal-date" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Tanggal
                </label>
                <input
                  id="cal-date"
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="cal-time" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Waktu
                </label>
                <input
                  id="cal-time"
                  type="time"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cal-rem" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Pengingat
              </label>
              <select
                id="cal-rem"
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              >
                <option value={30}>30 menit sebelum acara</option>
                <option value={60}>1 jam sebelum acara</option>
                <option value={1440}>1 hari sebelum acara</option>
              </select>
            </div>

            <div>
              <label htmlFor="cal-desc" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Catatan Acara
              </label>
              <textarea
                id="cal-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#4A5A70] dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="h-4 w-4 rounded"
              />
              Ulangi setiap tahun (misal Ulang Tahun)
            </label>

            <div className="flex gap-2">
              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#162A45] py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F] dark:bg-[#4B7BEC] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {editingId ? 'Simpan Perubahan' : 'Simpan Agenda'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-[#D8D0C2] px-3 py-2 text-sm dark:border-[#24344D] cursor-pointer"
                >
                  Batal
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Interactive Calendar Surface */}
        <section className="lg:col-span-8 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold text-[#162A45] dark:text-white">
              {new Intl.DateTimeFormat('id-ID', {
                month: 'long',
                year: 'numeric',
                ...(viewMode === 'day' ? { day: 'numeric', weekday: 'long' } : {}),
              }).format(cursorObj)}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftDate(-1)}
                className="rounded-lg border border-[#D8D0C2] p-2 hover:bg-[#FAF8F5] dark:border-[#24344D] dark:hover:bg-[#0B1320] cursor-pointer"
                aria-label="Periode sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCursorDate(getTodayISO())}
                className="rounded-lg border border-[#D8D0C2] px-3 py-1.5 text-xs font-semibold hover:bg-[#FAF8F5] dark:border-[#24344D] dark:hover:bg-[#0B1320] cursor-pointer"
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => shiftDate(1)}
                className="rounded-lg border border-[#D8D0C2] p-2 hover:bg-[#FAF8F5] dark:border-[#24344D] dark:hover:bg-[#0B1320] cursor-pointer"
                aria-label="Periode berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {viewMode === 'month' && (
            <div>
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-[#5A6B82] dark:text-slate-400 pb-2">
                {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthCells.map((iso, i) => {
                  if (!iso) return <div key={`empty-${i}`} className="min-h-[76px] rounded-xl bg-[#FAF8F5]/50 dark:bg-[#0B1320]/40" />;
                  const evs = eventsOnDate(iso);
                  const isSelected = iso === cursorDate;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => {
                        setCursorDate(iso);
                        setEventDate(iso);
                      }}
                      className={`min-h-[76px] rounded-xl border p-1.5 text-left transition cursor-pointer flex flex-col ${
                        isSelected
                          ? 'border-[#162A45] bg-[#F4F0E8] dark:border-[#4B7BEC] dark:bg-[#1E2E47]'
                          : 'border-[#EFEAE0] bg-[#FAF8F5] hover:border-[#3B6998]/50 dark:border-[#1E2E47] dark:bg-[#0B1320]'
                      }`}
                    >
                      <span className="font-mono-num text-xs font-bold text-[#162A45] dark:text-white">
                        {Number(iso.slice(8, 10))}
                      </span>
                      <div className="mt-1 space-y-0.5 overflow-hidden">
                        {evs.slice(0, 2).map((ev) => (
                          <p key={ev.id} className="truncate text-[10px] font-medium text-[#3B6998] dark:text-[#7EB2FF]">
                            {ev.title}
                          </p>
                        ))}
                        {evs.length > 2 && (
                          <p className="text-[10px] text-[#5A6B82] dark:text-slate-400">+{evs.length - 2} lagi</p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'week' && (
            <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
              {weekDays.map((iso) => {
                const evs = eventsOnDate(iso);
                return (
                  <div
                    key={iso}
                    className={`rounded-xl border p-3 min-h-[180px] ${
                      iso === cursorDate
                        ? 'border-[#162A45] bg-[#F4F0E8] dark:border-[#4B7BEC] dark:bg-[#1E2E47]'
                        : 'border-[#EFEAE0] bg-[#FAF8F5] dark:border-[#1E2E47] dark:bg-[#0B1320]'
                    }`}
                  >
                    <p className="font-mono-num text-xs font-bold text-[#162A45] dark:text-white">
                      {formatDateID(iso)}
                    </p>
                    <div className="mt-2 space-y-1.5">
                      {evs.length === 0 ? (
                        <p className="text-[11px] text-[#7B8BA1]">Kosong</p>
                      ) : (
                        evs.map((ev) => (
                          <div key={ev.id} className="rounded-lg bg-white p-1.5 text-[11px] dark:bg-[#131F33]">
                            <p className="font-semibold text-[#162A45] dark:text-white truncate">{ev.title}</p>
                            <p className="text-[#5A6B82] dark:text-slate-400">{ev.event_time || 'Seharian'}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {viewMode === 'day' && (
            <div className="rounded-xl border border-[#EFEAE0] bg-[#FAF8F5] p-4 dark:border-[#1E2E47] dark:bg-[#0B1320]">
              {dayEvents.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#5A6B82] dark:text-slate-400">
                  Tidak ada agenda pada tanggal {formatDateID(cursorDate)}.
                </p>
              ) : (
                <ul className="divide-y divide-[#E6E0D4] dark:divide-[#24344D]">
                  {dayEvents.map((ev) => (
                    <li key={ev.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-[#162A45] dark:text-white">{ev.title}</p>
                        <p className="text-xs text-[#5A6B82] dark:text-slate-400">
                          {CAT_LABELS[ev.category]} · {ev.event_time || 'Sepanjang hari'} · {ev.description || '-'}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Selected Date & All Upcoming List */}
          <div className="mt-6 border-t border-[#E6E0D4] pt-4 dark:border-[#24344D]">
            <h3 className="text-sm font-bold text-[#162A45] dark:text-white">
              Agenda pada {formatDateID(cursorDate)} ({dayEvents.length}) · Total Semua Agenda ({events.length})
            </h3>
            {events.length === 0 ? (
              <p className="mt-2 text-xs text-[#5A6B82] dark:text-slate-400">
                Belum ada agenda yang tercatat.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
                {events.map((ev) => (
                  <li key={ev.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#162A45] dark:text-white">
                        {ev.title}
                      </p>
                      <p className="text-xs text-[#5A6B82] dark:text-slate-400">
                        {formatDateID(ev.event_date)} {ev.event_time ? `· ${ev.event_time}` : ''} · {CAT_LABELS[ev.category]}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(ev)}
                        className="rounded-lg p-1.5 text-[#4A5A70] hover:bg-[#F4F0E8] dark:text-slate-300 cursor-pointer"
                        aria-label={`Edit ${ev.title}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(ev.id)}
                        className="rounded-lg p-1.5 text-red-700 hover:bg-red-50 dark:text-red-400 cursor-pointer"
                        aria-label={`Hapus ${ev.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
