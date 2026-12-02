import React, { useState } from 'react';
import {
  Database,
  Download,
  FileCode2,
  FileSpreadsheet,
  Lock,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AuthUser,
  Chore,
  FamilyMember,
  FamilyProfile,
  InventoryItem,
  ShoppingItem,
  ThemeMode,
  Transaction,
} from '../types';
import { apiFetch } from '../lib/apiClient';
import { exportAllFamilyDataExcel } from '../lib/exportUtils';
import { downloadCodeIgniter4Zip, downloadSqlSchema } from '../lib/ci4BundleBuilder';

interface SettingsPageProps {
  family: FamilyProfile;
  user: AuthUser;
  members: FamilyMember[];
  transactions: Transaction[];
  chores: Chore[];
  inventory: InventoryItem[];
  shopping: ShoppingItem[];
  theme: ThemeMode;
  onToggleTheme: (t: ThemeMode) => void;
  onRefresh: () => Promise<void>;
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

export const SettingsPage: React.FC<SettingsPageProps> = ({
  family,
  user,
  members,
  transactions,
  chores,
  inventory,
  shopping,
  theme,
  onToggleTheme,
  onRefresh,
}) => {
  const [familyName, setFamilyName] = useState(family.name);
  const [userName, setUserName] = useState(user.name);
  const [city, setCity] = useState(family.city);
  const [currency, setCurrency] = useState(family.currency);
  const [notifyBills, setNotifyBills] = useState(family.notify_bills);
  const [notifyLowStock, setNotifyLowStock] = useState(family.notify_low_stock);
  const [notifyEvents, setNotifyEvents] = useState(family.notify_events);
  const [privacyLockChildren, setPrivacyLockChildren] = useState(family.privacy_lock_children);
  const [statusMsg, setStatusMsg] = useState('');

  // Member add
  const [memberName, setMemberName] = useState('');
  const [memberRel, setMemberRel] = useState('Anak');

  // PIN form
  const [pinValue, setPinValue] = useState('');
  const [pinMsg, setPinMsg] = useState('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({
        name: familyName,
        user_name: userName,
        city,
        currency,
        theme_preference: theme,
        notify_bills: notifyBills,
        notify_low_stock: notifyLowStock,
        notify_events: notifyEvents,
        privacy_lock_children: privacyLockChildren,
      }),
    });
    setStatusMsg('Pengaturan keluarga berhasil disimpan.');
    setTimeout(() => setStatusMsg(''), 3000);
    await onRefresh();
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/members', {
      method: 'POST',
      body: JSON.stringify({ name: memberName, relation: memberRel }),
    });
    setMemberName('');
    await onRefresh();
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg('');
    try {
      await apiFetch('/api/settings/pin', {
        method: 'POST',
        body: JSON.stringify({ pin: pinValue }),
      });
      setPinValue('');
      setPinMsg('PIN keamanan keluarga berhasil diperbarui.');
      await onRefresh();
    } catch (err) {
      setPinMsg(err instanceof Error ? err.message : 'Gagal menyimpan PIN.');
    }
  };

  const handleBackupDownload = async () => {
    const data = await apiFetch<Record<string, unknown>>('/api/backup');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `HOME_NEXUS_Backup_${family.name.replace(/\s+/g, '_')}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleRestoreUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await apiFetch('/api/restore', {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
      setStatusMsg('Database keluarga berhasil dipulihkan dari berkas backup.');
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal memulihkan berkas backup.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#162A45] dark:text-white">
          Pengaturan Keluarga & Sistem
        </h1>
        <p className="text-sm text-[#5A6B82] dark:text-slate-400">
          Profil keluarga, anggota, tema tampilan, keamanan PIN, backup/restore database, serta paket CodeIgniter 4 + MySQL.
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Profil, Tema, Mata Uang, Notifikasi, Privasi */}
        <section className="lg:col-span-6 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            Profil Keluarga, Akun & Preferensi
          </h2>
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="set-fam" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Nama Keluarga
              </label>
              <input
                id="set-fam"
                type="text"
                required
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="set-user" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Nama Akun ({user.email})
              </label>
              <input
                id="set-user"
                type="text"
                required
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="set-city" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Kota Cuaca
                </label>
                <select
                  id="set-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="set-curr" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Mata Uang
                </label>
                <select
                  id="set-curr"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                >
                  <option value="IDR">Rupiah (IDR)</option>
                  <option value="USD">US Dollar (USD)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Tema Tampilan
                </label>
                <div className="mt-1 grid grid-cols-2 gap-1 rounded-xl bg-[#EFEAE0] p-1 dark:bg-[#0B1320]">
                  <button
                    type="button"
                    onClick={() => onToggleTheme('light')}
                    className={`rounded-lg py-1.5 text-xs font-semibold cursor-pointer ${
                      theme === 'light' ? 'bg-white text-[#162A45]' : 'text-[#5A6B82]'
                    }`}
                  >
                    Light
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleTheme('dark')}
                    className={`rounded-lg py-1.5 text-xs font-semibold cursor-pointer ${
                      theme === 'dark' ? 'bg-[#1E2E47] text-white' : 'text-[#5A6B82]'
                    }`}
                  >
                    Dark
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-[#E6E0D4] pt-3 dark:border-[#24344D]">
              <p className="text-xs font-bold text-[#162A45] dark:text-white">Notifikasi & Privasi</p>
              <label className="flex items-center gap-2 text-xs text-[#4A5A70] dark:text-slate-300 cursor-pointer">
                <input type="checkbox" checked={notifyBills} onChange={(e) => setNotifyBills(e.target.checked)} />
                Pengingat jatuh tempo cicilan & tagihan
              </label>
              <label className="flex items-center gap-2 text-xs text-[#4A5A70] dark:text-slate-300 cursor-pointer">
                <input type="checkbox" checked={notifyLowStock} onChange={(e) => setNotifyLowStock(e.target.checked)} />
                Peringatan stok inventaris hampir habis
              </label>
              <label className="flex items-center gap-2 text-xs text-[#4A5A70] dark:text-slate-300 cursor-pointer">
                <input type="checkbox" checked={notifyEvents} onChange={(e) => setNotifyEvents(e.target.checked)} />
                Pengingat agenda kalender keluarga
              </label>
              <label className="flex items-center gap-2 text-xs text-[#4A5A70] dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacyLockChildren}
                  onChange={(e) => setPrivacyLockChildren(e.target.checked)}
                />
                Kunci modul Perkembangan Anak dengan PIN Keamanan
              </label>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#162A45] py-2.5 text-sm font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
            >
              Simpan Pengaturan
            </button>
          </form>
        </section>

        {/* Pengelolaan Anggota & PIN Keamanan */}
        <section className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Pengelolaan Anggota Keluarga ({members.length})
            </h2>
            <form onSubmit={handleAddMember} className="mt-3 flex flex-wrap gap-2">
              <input
                type="text"
                required
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder="Nama anggota"
                aria-label="Nama anggota keluarga"
                className="flex-1 min-w-[140px] rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
              <select
                value={memberRel}
                onChange={(e) => setMemberRel(e.target.value)}
                aria-label="Peran anggota"
                className="rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              >
                <option>Ayah</option>
                <option>Ibu</option>
                <option>Anak</option>
                <option>Kakek / Nenek</option>
                <option>Asisten Rumah Tangga</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-[#162A45] px-3.5 py-2 text-xs font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah
              </button>
            </form>
            <ul className="mt-4 divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
              {members.map((m) => (
                <li key={m.id} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="text-[#162A45] dark:text-white">
                    {m.name} · <span className="text-xs text-[#5A6B82] dark:text-slate-400">{m.relation}</span>
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-num text-xs text-[#3B6998] dark:text-[#7EB2FF]">
                      {m.points} poin
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/members/${m.id}`, { method: 'DELETE' });
                        await onRefresh();
                      }}
                      className="rounded p-1 text-red-700 dark:text-red-400 cursor-pointer"
                      aria-label={`Hapus anggota ${m.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
                PIN Keamanan Keluarga
              </h2>
              <Lock className="w-4 h-4 text-[#3B6998] dark:text-[#7EB2FF]" />
            </div>
            <p className="mt-1 text-xs text-[#5A6B82] dark:text-slate-400">
              Status saat ini: {family.has_pin ? 'Aktif (PIN terpasang)' : 'Belum diatur'}
            </p>
            {pinMsg && <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">{pinMsg}</p>}
            <form onSubmit={handleSetPin} className="mt-3 flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                minLength={4}
                maxLength={6}
                required
                value={pinValue}
                onChange={(e) => setPinValue(e.target.value)}
                placeholder="4–6 digit PIN baru"
                aria-label="PIN baru"
                className="flex-1 rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-xs font-mono-num dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#162A45] px-4 py-2 text-xs font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
              >
                Simpan PIN
              </button>
              {family.has_pin && (
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/api/settings/pin', {
                      method: 'POST',
                      body: JSON.stringify({ action: 'remove' }),
                    });
                    setPinMsg('PIN keamanan dihapus.');
                    await onRefresh();
                  }}
                  className="rounded-xl border border-[#D8D0C2] px-3 py-2 text-xs font-semibold text-red-700 dark:border-[#24344D] dark:text-red-400 cursor-pointer"
                >
                  Hapus
                </button>
              )}
            </form>
          </div>
        </section>
      </div>

      {/* Backup, Restore, Ekspor Data & Paket CodeIgniter 4 + MySQL */}
      <section className="rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-[#3B6998] dark:text-[#7EB2FF]" />
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            Backup, Restore Database, Ekspor & Paket CodeIgniter 4 + MySQL
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#5A6B82] dark:text-slate-400">
          Cadangkan seluruh data keluarga dalam JSON, ekspor ke Excel, atau unduh paket proyek CodeIgniter 4 (.zip) dan skema database MySQL (.sql) untuk diimpor ke phpMyAdmin & cPanel.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <button
            type="button"
            onClick={handleBackupDownload}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-4 py-3 text-xs font-semibold text-[#162A45] hover:bg-[#EFEAE0] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Backup JSON
          </button>

          <label className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-4 py-3 text-xs font-semibold text-[#162A45] hover:bg-[#EFEAE0] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white cursor-pointer">
            <Upload className="w-4 h-4" />
            Restore JSON
            <input type="file" accept="application/json" onChange={handleRestoreUpload} className="hidden" />
          </label>

          <button
            type="button"
            onClick={() =>
              exportAllFamilyDataExcel({
                familyName: family.name,
                transactions,
                chores,
                inventory,
                shopping,
              })
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-4 py-3 text-xs font-semibold text-[#162A45] hover:bg-[#EFEAE0] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Ekspor Semua Excel
          </button>

          <button
            type="button"
            onClick={downloadSqlSchema}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#3B6998]/40 bg-[#F2F6FC] px-4 py-3 text-xs font-semibold text-[#162A45] hover:bg-[#E4ECF7] dark:border-[#4B7BEC]/50 dark:bg-[#101C2E] dark:text-[#93C5FD] cursor-pointer"
          >
            <Database className="w-4 h-4" />
            Unduh MySQL (.sql)
          </button>

          <button
            type="button"
            onClick={downloadCodeIgniter4Zip}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#162A45] px-4 py-3 text-xs font-semibold text-white hover:bg-[#1E3A5F] dark:bg-[#4B7BEC] cursor-pointer"
          >
            <FileCode2 className="w-4 h-4" />
            Unduh Proyek CI4 (.zip)
          </button>
        </div>
      </section>
    </div>
  );
};
