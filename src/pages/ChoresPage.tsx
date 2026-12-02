import React, { useState } from 'react';
import { Award, CheckCircle2, Edit3, Plus, Trash2 } from 'lucide-react';
import type { Chore, ChoreHistory, ChorePriority, ChoreStatus, FamilyMember } from '../types';
import { apiFetch } from '../lib/apiClient';
import { formatDateID } from '../lib/formatters';

interface ChoresPageProps {
  chores: Chore[];
  choreHistory: ChoreHistory[];
  members: FamilyMember[];
  onRefresh: () => Promise<void>;
}

const CATEGORIES = ['Kebersihan', 'Dapur', 'Perawatan Anak', 'Perawatan Rumah', 'Belanja', 'Lainnya'];

export const ChoresPage: React.FC<ChoresPageProps> = ({
  chores,
  choreHistory,
  members,
  onRefresh,
}) => {
  const [filterStatus, setFilterStatus] = useState<'semua' | ChoreStatus>('semua');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState<string>('');
  const [category, setCategory] = useState('Kebersihan');
  const [priority, setPriority] = useState<ChorePriority>('sedang');
  const [dueDate, setDueDate] = useState('');
  const [points, setPoints] = useState(15);
  const [isDaily, setIsDaily] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setAssigneeId('');
    setCategory('Kebersihan');
    setPriority('sedang');
    setDueDate('');
    setPoints(15);
    setIsDaily(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        title,
        description,
        assignee_id: assigneeId ? Number(assigneeId) : null,
        category,
        priority,
        due_date: dueDate || null,
        points: Number(points) || 10,
        is_daily_checklist: isDaily,
      };
      if (editingId) {
        await apiFetch(`/api/chores/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/chores', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan tugas.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (chore: Chore, nextStatus: ChoreStatus) => {
    await apiFetch(`/api/chores/${chore.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: nextStatus }),
    });
    await onRefresh();
  };

  const handleDelete = async (chore: Chore) => {
    await apiFetch(`/api/chores/${chore.id}`, { method: 'DELETE' });
    await onRefresh();
  };

  const startEdit = (chore: Chore) => {
    setEditingId(chore.id);
    setTitle(chore.title);
    setDescription(chore.description);
    setAssigneeId(chore.assignee_id ? String(chore.assignee_id) : '');
    setCategory(chore.category);
    setPriority(chore.priority);
    setDueDate(chore.due_date || '');
    setPoints(chore.points);
    setIsDaily(Boolean(chore.is_daily_checklist));
  };

  const filtered = chores.filter((c) => (filterStatus === 'semua' ? true : c.status === filterStatus));
  const dailyChores = chores.filter((c) => Boolean(c.is_daily_checklist));
  const leaderboard = [...members].sort((a, b) => b.points - a.points);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#162A45] dark:text-white">
            Manajemen Tugas Rumah
          </h1>
          <p className="text-sm text-[#5A6B82] dark:text-slate-400">
            Atur pembagian tugas harian, tenggat waktu, dan sistem poin penghargaan keluarga.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-[#EFEAE0] p-1 dark:bg-[#131F33]">
          {(['semua', 'belum', 'sedang', 'selesai'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                filterStatus === st
                  ? 'bg-white text-[#162A45] shadow-xs dark:bg-[#1E2E47] dark:text-white'
                  : 'text-[#5A6B82] hover:text-[#162A45] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {st === 'semua' ? 'Semua' : st === 'belum' ? 'Belum' : st === 'sedang' ? 'Dikerjakan' : 'Selesai'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Tambah / Edit Tugas */}
        <section className="lg:col-span-5 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            {editingId ? 'Edit Tugas Rumah' : 'Tambah Tugas Rumah'}
          </h2>
          {error && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </p>
          )}
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="chore-title" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Judul Tugas
              </label>
              <input
                id="chore-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Misal: Merapikan kamar anak"
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#162A45] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="chore-desc" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Catatan / Instruksi
              </label>
              <textarea
                id="chore-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Rincian langkah pekerjaan..."
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm text-[#162A45] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="chore-assignee" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Penanggung Jawab
                </label>
                <select
                  id="chore-assignee"
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#162A45] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                >
                  <option value="">Siapa saja</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.relation})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="chore-category" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Kategori
                </label>
                <select
                  id="chore-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#162A45] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="chore-priority" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Prioritas
                </label>
                <select
                  id="chore-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as ChorePriority)}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#162A45] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                >
                  <option value="rendah">Rendah</option>
                  <option value="sedang">Sedang</option>
                  <option value="tinggi">Tinggi</option>
                </select>
              </div>
              <div>
                <label htmlFor="chore-due" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Tenggat
                </label>
                <input
                  id="chore-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm text-[#162A45] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="chore-points" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Poin
                </label>
                <input
                  id="chore-points"
                  type="number"
                  min={1}
                  max={500}
                  value={points}
                  onChange={(e) => setPoints(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm font-mono-num text-[#162A45] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs font-medium text-[#4A5A70] dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isDaily}
                onChange={(e) => setIsDaily(e.target.checked)}
                className="h-4 w-4 rounded border-[#D8D0C2]"
              />
              Masukkan ke Checklist Tugas Harian
            </label>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#162A45] py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F] disabled:opacity-60 dark:bg-[#4B7BEC] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {editingId ? 'Simpan Perubahan' : 'Simpan Tugas'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-[#D8D0C2] px-4 py-2.5 text-sm font-medium text-[#4A5A70] dark:border-[#24344D] dark:text-slate-300 cursor-pointer"
                >
                  Batal
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Daftar Tugas */}
        <section className="lg:col-span-7 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            Daftar Tugas ({filtered.length})
          </h2>
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#5A6B82] dark:text-slate-400">
              Belum ada tugas pada kategori status ini.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
              {filtered.map((chore) => (
                <li key={chore.id} className="py-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold ${
                        chore.status === 'selesai'
                          ? 'line-through text-[#7B8BA1]'
                          : 'text-[#162A45] dark:text-white'
                      }`}
                    >
                      {chore.title}
                    </p>
                    {chore.description && (
                      <p className="mt-0.5 text-xs text-[#5A6B82] dark:text-slate-400">
                        {chore.description}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-[#5A6B82] dark:text-slate-400">
                      {chore.assignee_name || 'Umum'} · {chore.category} · Prioritas {chore.priority} · +{chore.points} poin
                      {chore.due_date ? ` · Tenggat ${formatDateID(chore.due_date)}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      aria-label={`Ubah status ${chore.title}`}
                      value={chore.status}
                      onChange={(e) => handleStatusChange(chore, e.target.value as ChoreStatus)}
                      className="rounded-lg border border-[#D8D0C2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-medium text-[#162A45] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                    >
                      <option value="belum">Belum Dikerjakan</option>
                      <option value="sedang">Sedang Dikerjakan</option>
                      <option value="selesai">Selesai</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => startEdit(chore)}
                      className="rounded-lg p-2 text-[#4A5A70] hover:bg-[#F4F0E8] dark:text-slate-300 dark:hover:bg-[#1E2E47] cursor-pointer"
                      aria-label={`Edit ${chore.title}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(chore)}
                      className="rounded-lg p-2 text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
                      aria-label={`Hapus ${chore.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Checklist Harian, Poin Penghargaan & Riwayat */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            Checklist Tugas Harian
          </h2>
          {dailyChores.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#5A6B82] dark:text-slate-400">
              Centang "Checklist Tugas Harian" saat menambah tugas agar muncul di sini.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {dailyChores.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => handleStatusChange(c, c.status === 'selesai' ? 'belum' : 'selesai')}
                    className="flex w-full items-center gap-3 rounded-xl border border-[#EFEAE0] px-3.5 py-2.5 text-left transition hover:bg-[#FAF8F5] dark:border-[#1E2E47] dark:hover:bg-[#0B1320] cursor-pointer"
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        c.status === 'selesai'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-[#9BA8BA]'
                      }`}
                    />
                    <span
                      className={`text-sm ${
                        c.status === 'selesai'
                          ? 'line-through text-[#7B8BA1]'
                          : 'text-[#162A45] dark:text-white'
                      }`}
                    >
                      {c.title}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Poin & Penghargaan Keluarga
            </h2>
            <Award className="w-4 h-4 text-[#3B6998] dark:text-[#7EB2FF]" />
          </div>
          {leaderboard.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#5A6B82] dark:text-slate-400">
              Belum ada anggota keluarga.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
              {leaderboard.map((m, idx) => (
                <li key={m.id} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="text-[#162A45] dark:text-white">
                    {idx + 1}. {m.name} <span className="text-xs text-[#5A6B82] dark:text-slate-400">({m.relation})</span>
                  </span>
                  <span className="font-mono-num font-bold text-[#3B6998] dark:text-[#7EB2FF]">
                    {m.points} poin
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            Riwayat Penyelesaian
          </h2>
          {choreHistory.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#5A6B82] dark:text-slate-400">
              Belum ada tugas yang diselesaikan.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
              {choreHistory.slice(0, 6).map((h) => (
                <li key={h.id} className="py-2.5 text-xs">
                  <p className="font-semibold text-[#162A45] dark:text-white">{h.chore_title}</p>
                  <p className="text-[#5A6B82] dark:text-slate-400">
                    {h.member_name} · +{h.points_earned} poin · {formatDateID(h.completed_at)}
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
