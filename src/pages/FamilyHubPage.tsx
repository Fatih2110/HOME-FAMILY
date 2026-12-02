import React, { useState } from 'react';
import { Award, CheckCircle2, Flame, Plus, Target, Trash2 } from 'lucide-react';
import type {
  ActivityLog,
  Chore,
  FamilyGoal,
  FamilyMember,
  Habit,
  MonthlyReview,
  SavingsGoal,
} from '../types';
import { apiFetch } from '../lib/apiClient';
import { formatDateID, getCurrentMonthKey, getTodayISO } from '../lib/formatters';

interface FamilyHubPageProps {
  members: FamilyMember[];
  chores: Chore[];
  habits: Habit[];
  goals: FamilyGoal[];
  reviews: MonthlyReview[];
  savingsGoals: SavingsGoal[];
  activityLogs: ActivityLog[];
  onRefresh: () => Promise<void>;
}

export const FamilyHubPage: React.FC<FamilyHubPageProps> = ({
  members,
  chores,
  habits,
  goals,
  reviews,
  savingsGoals,
  activityLogs,
  onRefresh,
}) => {
  const today = getTodayISO();
  const monthKey = getCurrentMonthKey();

  const [habitTitle, setHabitTitle] = useState('');
  const [habitFreq, setHabitFreq] = useState('Harian');

  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('100');
  const [goalUnit, setGoalUnit] = useState('%');
  const [goalDeadline, setGoalDeadline] = useState('');

  const existingReview = reviews.find((r) => r.month_key === monthKey);
  const [highlights, setHighlights] = useState(existingReview?.highlights || '');
  const [challenges, setChallenges] = useState(existingReview?.challenges || '');
  const [nextFocus, setNextFocus] = useState(existingReview?.next_month_focus || '');
  const [rating, setRating] = useState(existingReview?.rating || 5);
  const [reviewSaved, setReviewSaved] = useState(false);

  const totalPoints = members.reduce((s, m) => s + m.points, 0);
  const completedChoresCount = chores.filter((c) => c.status === 'selesai').length;
  const maxHabitStreak = habits.reduce((m, h) => Math.max(m, h.streak), 0);

  const achievements = [
    {
      title: 'Rumah Terkelola',
      desc: 'Selesaikan minimal 3 tugas rumah keluarga',
      unlocked: completedChoresCount >= 3,
      progress: `${completedChoresCount}/3 tugas`,
    },
    {
      title: 'Kebiasaan Konsisten',
      desc: 'Capai streak kebiasaan 5 hari berturut-turut',
      unlocked: maxHabitStreak >= 5,
      progress: `${maxHabitStreak}/5 hari`,
    },
    {
      title: 'Keluarga Kolaboratif',
      desc: 'Kumpulkan 100 poin kebersamaan keluarga',
      unlocked: totalPoints >= 100,
      progress: `${totalPoints}/100 poin`,
    },
    {
      title: 'Perencana Keuangan',
      desc: 'Memiliki minimal 1 target tabungan aktif',
      unlocked: savingsGoals.length >= 1,
      progress: `${savingsGoals.length}/1 target`,
    },
  ];

  const handleAddHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/habits', {
      method: 'POST',
      body: JSON.stringify({ title: habitTitle, target_frequency: habitFreq }),
    });
    setHabitTitle('');
    await onRefresh();
  };

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/goals', {
      method: 'POST',
      body: JSON.stringify({
        title: goalTitle,
        target_value: Number(goalTarget),
        unit: goalUnit,
        deadline: goalDeadline || null,
      }),
    });
    setGoalTitle('');
    await onRefresh();
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/reviews', {
      method: 'POST',
      body: JSON.stringify({
        month_key: monthKey,
        highlights,
        challenges,
        next_month_focus: nextFocus,
        rating: Number(rating),
      }),
    });
    setReviewSaved(true);
    setTimeout(() => setReviewSaved(false), 3000);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#162A45] dark:text-white">
          Pusat Kebersamaan & Target Keluarga
        </h1>
        <p className="text-sm text-[#5A6B82] dark:text-slate-400">
          Pencapaian keluarga, Habit Tracker, Target Bersama, Evaluasi Bulanan, dan Timeline Aktivitas.
        </p>
      </div>

      {/* Family Achievements */}
      <section className="rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            Family Achievement (Pencapaian Keluarga)
          </h2>
          <Award className="w-4 h-4 text-[#3B6998] dark:text-[#7EB2FF]" />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {achievements.map((a) => (
            <div
              key={a.title}
              className={`rounded-xl p-4 ${
                a.unlocked
                  ? 'bg-emerald-50/90 dark:bg-emerald-950/40'
                  : 'bg-[#FAF8F5] dark:bg-[#0B1320]'
              }`}
            >
              <p className="text-sm font-bold text-[#162A45] dark:text-white">{a.title}</p>
              <p className="mt-1 text-xs text-[#5A6B82] dark:text-slate-400">{a.desc}</p>
              <p className="mt-2 font-mono-num text-xs font-semibold text-[#3B6998] dark:text-[#7EB2FF]">
                {a.unlocked ? 'Tercapai' : `Progres: ${a.progress}`}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Habit Tracker */}
        <section className="lg:col-span-6 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            Habit Tracker Keluarga
          </h2>
          <form onSubmit={handleAddHabit} className="mt-3 flex gap-2">
            <input
              type="text"
              required
              value={habitTitle}
              onChange={(e) => setHabitTitle(e.target.value)}
              placeholder="Kebiasaan baru (misal: Membaca 15 menit)"
              aria-label="Nama kebiasaan"
              className="flex-1 rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
            />
            <select
              value={habitFreq}
              onChange={(e) => setHabitFreq(e.target.value)}
              aria-label="Frekuensi kebiasaan"
              className="rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-2.5 py-2 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
            >
              <option>Harian</option>
              <option>Mingguan</option>
            </select>
            <button
              type="submit"
              className="rounded-xl bg-[#162A45] px-3 py-2 text-xs font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
            >
              Tambah
            </button>
          </form>

          {habits.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#5A6B82] dark:text-slate-400">
              Belum ada kebiasaan harian yang dilacak.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
              {habits.map((h) => {
                const doneToday = h.last_checked_date === today;
                return (
                  <li key={h.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#162A45] dark:text-white">{h.title}</p>
                      <p className="text-xs text-[#5A6B82] dark:text-slate-400 inline-flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-amber-600" />
                        Streak {h.streak} · {h.target_frequency}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={doneToday}
                        onClick={async () => {
                          await apiFetch(`/api/habits/${h.id}/checkin`, { method: 'POST' });
                          await onRefresh();
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          doneToday
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-[#162A45] text-white dark:bg-[#4B7BEC]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {doneToday ? 'Selesai Hari Ini' : 'Check-in'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/habits/${h.id}`, { method: 'DELETE' });
                          await onRefresh();
                        }}
                        className="rounded p-1.5 text-red-700 dark:text-red-400 cursor-pointer"
                        aria-label={`Hapus kebiasaan ${h.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Family Goals */}
        <section className="lg:col-span-6 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            Target Bersama Keluarga (Family Goals)
          </h2>
          <form onSubmit={handleAddGoal} className="mt-3 grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              required
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="Target bersama..."
              aria-label="Judul target keluarga"
              className="sm:col-span-2 rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
            />
            <input
              type="number"
              min={1}
              required
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              placeholder="Target"
              aria-label="Nilai target"
              className="rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-xs font-mono-num dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
            />
            <div className="flex gap-1">
              <input
                type="text"
                value={goalUnit}
                onChange={(e) => setGoalUnit(e.target.value)}
                placeholder="Unit"
                aria-label="Satuan target"
                className="w-16 rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-2 py-2 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center rounded-xl bg-[#162A45] px-3 py-2 text-xs font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
                aria-label="Tambah target"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <input
              type="date"
              value={goalDeadline}
              onChange={(e) => setGoalDeadline(e.target.value)}
              aria-label="Tenggat target"
              className="sm:col-span-4 rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-1.5 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
            />
          </form>

          {goals.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#5A6B82] dark:text-slate-400">
              Belum ada target keluarga.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
              {goals.map((g) => {
                const pct = Math.min(100, Math.round((g.current_value / Math.max(1, g.target_value)) * 100));
                return (
                  <li key={g.id} className="py-3.5 first:pt-1 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#162A45] dark:text-white inline-flex items-center gap-1.5">
                        <Target className="w-4 h-4 text-[#3B6998] dark:text-[#7EB2FF]" />
                        {g.title}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/goals/${g.id}`, {
                              method: 'PUT',
                              body: JSON.stringify({
                                current_value: Math.min(g.target_value, g.current_value + Math.max(1, Math.round(g.target_value * 0.1))),
                              }),
                            });
                            await onRefresh();
                          }}
                          className="rounded-lg border border-[#D8D0C2] px-2.5 py-1 text-xs font-semibold hover:bg-[#FAF8F5] dark:border-[#24344D] cursor-pointer"
                        >
                          +Progres
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/goals/${g.id}`, { method: 'DELETE' });
                            await onRefresh();
                          }}
                          className="rounded p-1 text-red-700 dark:text-red-400 cursor-pointer"
                          aria-label={`Hapus target ${g.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-1 font-mono-num text-xs text-[#5A6B82] dark:text-slate-400">
                      {g.current_value} / {g.target_value} {g.unit} ({pct}%) · Status: {g.status === 'tercapai' ? 'Tercapai' : 'Berjalan'}
                    </p>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#EFEAE0] dark:bg-[#0B1320]">
                      <div className="h-full rounded-full bg-[#162A45] dark:bg-[#4B7BEC]" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Monthly Family Review + Family Timeline & Activity Log */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-6 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            Monthly Family Review ({monthKey})
          </h2>
          <form onSubmit={handleSaveReview} className="mt-4 space-y-3">
            <div>
              <label htmlFor="rev-high" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Hal Baik & Pencapaian Bulan Ini
              </label>
              <textarea
                id="rev-high"
                rows={2}
                value={highlights}
                onChange={(e) => setHighlights(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="rev-chal" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Tantangan yang Dihadapi
              </label>
              <textarea
                id="rev-chal"
                rows={2}
                value={challenges}
                onChange={(e) => setChallenges(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="rev-next" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Fokus Perbaikan Bulan Depan
              </label>
              <textarea
                id="rev-next"
                rows={2}
                value={nextFocus}
                onChange={(e) => setNextFocus(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Penilaian Kebahagiaan (1–5):
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="ml-2 rounded-lg border border-[#D8D0C2] bg-[#FAF8F5] px-2 py-1 dark:border-[#24344D] dark:bg-[#0B1320]"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} Bintang</option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                className="rounded-xl bg-[#162A45] px-4 py-2 text-xs font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
              >
                {reviewSaved ? 'Tersimpan!' : 'Simpan Evaluasi'}
              </button>
            </div>
          </form>
        </section>

        <section className="lg:col-span-6 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            Family Timeline & Activity Log
          </h2>
          {activityLogs.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#5A6B82] dark:text-slate-400">
              Belum ada catatan aktivitas keluarga.
            </p>
          ) : (
            <ul className="mt-4 max-h-80 overflow-y-auto divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
              {activityLogs.map((log) => (
                <li key={log.id} className="py-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#162A45] dark:text-white">
                      {log.actor_name} · {log.module}
                    </span>
                    <span className="font-mono-num text-[#7B8BA1]">
                      {formatDateID(log.created_at)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#5A6B82] dark:text-slate-400">{log.description}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
