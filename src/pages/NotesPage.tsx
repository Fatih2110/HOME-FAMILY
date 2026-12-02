import React, { useState } from 'react';
import { Bell, CheckCircle2, Edit3, Plus, Star, Trash2 } from 'lucide-react';
import type { FamilyNote } from '../types';
import { apiFetch } from '../lib/apiClient';
import { formatDateID } from '../lib/formatters';

interface NotesPageProps {
  notes: FamilyNote[];
  onRefresh: () => Promise<void>;
}

export const NotesPage: React.FC<NotesPageProps> = ({ notes, onRefresh }) => {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Umum');
  const [isImportant, setIsImportant] = useState(false);
  const [reminderAt, setReminderAt] = useState('');
  const [filterCat, setFilterCat] = useState('Semua');

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setCategory('Umum');
    setIsImportant(false);
    setReminderAt('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title,
      content,
      category,
      is_important: isImportant,
      reminder_at: reminderAt || null,
    };
    if (editingId) {
      await apiFetch(`/api/notes/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
    } else {
      await apiFetch('/api/notes', { method: 'POST', body: JSON.stringify(payload) });
    }
    resetForm();
    await onRefresh();
  };

  const toggleImportant = async (note: FamilyNote) => {
    await apiFetch(`/api/notes/${note.id}`, {
      method: 'PUT',
      body: JSON.stringify({ is_important: !note.is_important }),
    });
    await onRefresh();
  };

  const toggleReminderDone = async (note: FamilyNote) => {
    await apiFetch(`/api/notes/${note.id}`, {
      method: 'PUT',
      body: JSON.stringify({ reminder_done: !note.reminder_done }),
    });
    await onRefresh();
  };

  const categories = ['Semua', 'Umum', 'Kesehatan', 'Dapur', 'Keuangan', 'Sekolah & Anak'];
  const filtered = notes.filter((n) => (filterCat === 'Semua' ? true : n.category === filterCat));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#162A45] dark:text-white">
            Catatan & Pengingat Keluarga
          </h1>
          <p className="text-sm text-[#5A6B82] dark:text-slate-400">
            Simpan informasi penting keluarga, resep, kontak darurat, dan pengingat berjadwal.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl bg-[#EFEAE0] p-1 dark:bg-[#131F33]">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setFilterCat(c)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                filterCat === c
                  ? 'bg-white text-[#162A45] shadow-xs dark:bg-[#1E2E47] dark:text-white'
                  : 'text-[#5A6B82] dark:text-slate-400'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-4 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            {editingId ? 'Edit Catatan' : 'Tulis Catatan Baru'}
          </h2>
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Judul catatan"
              aria-label="Judul catatan"
              className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
            />
            <textarea
              rows={4}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Isi catatan lengkap..."
              aria-label="Isi catatan"
              className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Kategori catatan"
                className="rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              >
                <option>Umum</option>
                <option>Kesehatan</option>
                <option>Dapur</option>
                <option>Keuangan</option>
                <option>Sekolah & Anak</option>
              </select>
              <input
                type="datetime-local"
                value={reminderAt}
                onChange={(e) => setReminderAt(e.target.value)}
                aria-label="Waktu pengingat"
                className="rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-2.5 py-2 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-[#4A5A70] dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isImportant}
                onChange={(e) => setIsImportant(e.target.checked)}
              />
              Tandai sebagai Catatan Penting
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#162A45] py-2.5 text-sm font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {editingId ? 'Simpan Perubahan' : 'Simpan Catatan'}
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

        <section className="lg:col-span-8 space-y-4">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-[#E6E0D4] bg-white p-10 text-center text-sm text-[#5A6B82] dark:border-[#24344D] dark:bg-[#131F33] dark:text-slate-400">
              Belum ada catatan keluarga pada kategori ini.
            </div>
          ) : (
            filtered.map((n) => (
              <article
                key={n.id}
                className="rounded-2xl border border-[#E6E0D4] bg-white p-5 dark:border-[#24344D] dark:bg-[#131F33]"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#162A45] dark:text-white">
                      {n.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#5A6B82] dark:text-slate-400">
                      {n.category} · Diperbarui {formatDateID(n.updated_at)}
                      {n.is_important ? ' · Penting' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleImportant(n)}
                      className={`rounded-lg p-1.5 cursor-pointer ${
                        n.is_important ? 'text-amber-500' : 'text-[#9BA8BA]'
                      }`}
                      aria-label={`Tandai penting ${n.title}`}
                    >
                      <Star className="w-4 h-4" fill={n.is_important ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(n.id);
                        setTitle(n.title);
                        setContent(n.content);
                        setCategory(n.category);
                        setIsImportant(Boolean(n.is_important));
                        setReminderAt(n.reminder_at || '');
                      }}
                      className="rounded-lg p-1.5 text-[#4A5A70] dark:text-slate-300 cursor-pointer"
                      aria-label={`Edit catatan ${n.title}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/notes/${n.id}`, { method: 'DELETE' });
                        await onRefresh();
                      }}
                      className="rounded-lg p-1.5 text-red-700 dark:text-red-400 cursor-pointer"
                      aria-label={`Hapus catatan ${n.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-line text-sm text-[#4A5A70] dark:text-slate-300">
                  {n.content}
                </p>
                {n.reminder_at && (
                  <div className="mt-3 flex items-center justify-between rounded-xl bg-[#FAF8F5] px-3.5 py-2 text-xs dark:bg-[#0B1320]">
                    <span className="inline-flex items-center gap-1.5 text-[#3B6998] dark:text-[#7EB2FF]">
                      <Bell className="w-3.5 h-3.5" />
                      Pengingat: {n.reminder_at.replace('T', ' ')} ({n.reminder_done ? 'Selesai' : 'Aktif'})
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleReminderDone(n)}
                      className="inline-flex items-center gap-1 font-semibold text-[#162A45] dark:text-white cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {n.reminder_done ? 'Aktifkan Lagi' : 'Tandai Selesai'}
                    </button>
                  </div>
                )}
              </article>
            ))
          )}
        </section>
      </div>
    </div>
  );
};
