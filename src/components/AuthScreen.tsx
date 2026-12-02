import React, { useState } from 'react';
import { ArrowRight, Lock, Mail, MapPin, ShieldCheck, User, Users } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAControls';
import { apiFetch, setAuthTokens } from '../lib/apiClient';
import type { AuthUser, FamilyProfile } from '../types';

const INDONESIAN_CITIES = [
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

interface AuthScreenProps {
  onSuccess: (payload: { user: AuthUser; family: FamilyProfile }) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [city, setCity] = useState('Jakarta');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { email, password }
          : { familyName, name, email, password, city };
      const data = await apiFetch<{
        user: AuthUser;
        family: FamilyProfile;
        csrfToken: string;
        sessionToken: string;
      }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setAuthTokens(data.sessionToken, data.csrfToken);
      onSuccess({ user: data.user, family: data.family });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan autentikasi.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch<{
        user: AuthUser;
        family: FamilyProfile;
        csrfToken: string;
        sessionToken: string;
      }>('/api/auth/demo', { method: 'POST' });
      setAuthTokens(data.sessionToken, data.csrfToken);
      onSuccess({ user: data.user, family: data.family });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk mode demo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#162A45] dark:bg-[#0B1320] dark:text-[#F1F5F9] flex flex-col">
      <header className="w-full border-b border-[#E6E0D4] dark:border-[#1E2E47] bg-white/80 dark:bg-[#0F1A2B]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <BrandLogo size={36} />
            <span className="font-display text-lg font-bold tracking-tight text-[#162A45] dark:text-white">
              HOME NEXUS
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton compact />
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-stretch gap-8 px-6 py-10 lg:grid-cols-12">
        <section className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-[#E6E0D4] bg-[#F4F0E8] p-7 dark:border-[#24344D] dark:bg-[#131F33]">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#3B6998] dark:text-[#7EB2FF]">
              Sistem Manajemen Keluarga Terintegrasi
            </p>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl font-bold leading-tight text-balance text-[#162A45] dark:text-white">
              Satu ruang tenang untuk mengelola rumah, keuangan, dan tumbuh kembang keluarga.
            </h1>
            <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#4A5A70] dark:text-slate-300">
              Catat keuangan keluarga dalam Rupiah, atur tugas rumah dengan poin penghargaan, pantau stok dapur terhubung daftar belanja, hingga rekam pertumbuhan anak dengan referensi kurva WHO.
            </p>
          </div>

          <div className="mt-6 overflow-hidden rounded-xl border border-[#E6E0D4] dark:border-[#24344D] bg-white dark:bg-[#0F1A2B]">
            <img
              src="/src/assets/images/home_nexus_hero_1796178488901.jpg"
              alt="Ruang keluarga modern HOME NEXUS bernuansa hangat dan minimalis"
              referrerPolicy="no-referrer"
              className="h-56 sm:h-64 w-full object-cover"
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#5A6B82] dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#3B6998] dark:text-[#7EB2FF]" />
              Isolasi Data Antar Keluarga
            </span>
            <span aria-hidden="true">·</span>
            <span>Ekspor PDF & Excel</span>
            <span aria-hidden="true">·</span>
            <span>Siap Dipasang di HP & Tablet (PWA)</span>
          </div>
        </section>

        <section className="lg:col-span-6 flex flex-col justify-center rounded-2xl border border-[#E6E0D4] bg-white p-7 sm:p-9 dark:border-[#24344D] dark:bg-[#131F33]">
          <div className="flex items-center gap-1 rounded-xl bg-[#F4F0E8] p-1 dark:bg-[#0B1320]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-[#162A45] shadow-xs dark:bg-[#1E2E47] dark:text-white'
                  : 'text-[#5A6B82] hover:text-[#162A45] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Masuk Akun
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-[#162A45] shadow-xs dark:bg-[#1E2E47] dark:text-white'
                  : 'text-[#5A6B82] hover:text-[#162A45] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Daftar Keluarga Baru
            </button>
          </div>

          <h2 className="mt-6 font-display text-2xl font-bold text-[#162A45] dark:text-white">
            {mode === 'login' ? 'Masuk ke Ruang Keluarga' : 'Buat Ruang Keluarga Baru'}
          </h2>
          <p className="mt-1 text-sm text-[#5A6B82] dark:text-slate-400">
            {mode === 'login'
              ? 'Masuk menggunakan email keluarga yang sudah terdaftar.'
              : 'Keluarga baru dimulai dengan data bersih tanpa data contoh palsu.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="auth-family-name" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                    Nama Keluarga
                  </label>
                  <div className="relative mt-1.5">
                    <Users className="pointer-events-none absolute left-3.5 top-1/2 w-4 h-4 -translate-y-1/2 text-[#7B8BA1]" />
                    <input
                      id="auth-family-name"
                      type="text"
                      required
                      value={familyName}
                      onChange={(e) => setFamilyName(e.target.value)}
                      placeholder="Contoh: Keluarga Santoso"
                      className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] py-2.5 pl-10 pr-4 text-sm text-[#162A45] outline-hidden focus:border-[#3B6998] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="auth-full-name" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                      Nama Lengkap Anda
                    </label>
                    <div className="relative mt-1.5">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 w-4 h-4 -translate-y-1/2 text-[#7B8BA1]" />
                      <input
                        id="auth-full-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Nama panggilan / lengkap"
                        className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] py-2.5 pl-10 pr-4 text-sm text-[#162A45] outline-hidden focus:border-[#3B6998] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="auth-city" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                      Kota Lokasi (Cuaca)
                    </label>
                    <div className="relative mt-1.5">
                      <MapPin className="pointer-events-none absolute left-3.5 top-1/2 w-4 h-4 -translate-y-1/2 text-[#7B8BA1]" />
                      <select
                        id="auth-city"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] py-2.5 pl-10 pr-4 text-sm text-[#162A45] outline-hidden focus:border-[#3B6998] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                      >
                        {INDONESIAN_CITIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 w-4 h-4 -translate-y-1/2 text-[#7B8BA1]" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@keluarga.id"
                  className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] py-2.5 pl-10 pr-4 text-sm text-[#162A45] outline-hidden focus:border-[#3B6998] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Kata Sandi
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 w-4 h-4 -translate-y-1/2 text-[#7B8BA1]" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] py-2.5 pl-10 pr-4 text-sm text-[#162A45] outline-hidden focus:border-[#3B6998] dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#162A45] py-3 text-sm font-semibold text-white transition hover:bg-[#1E3A5F] disabled:opacity-60 dark:bg-[#4B7BEC] dark:hover:bg-[#3B6998] cursor-pointer"
            >
              <span>
                {loading
                  ? 'Memproses...'
                  : mode === 'login'
                  ? 'Masuk ke HOME NEXUS'
                  : 'Daftarkan Keluarga'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 border-t border-[#E6E0D4] pt-5 dark:border-[#24344D]">
            <p className="text-xs text-[#5A6B82] dark:text-slate-400">
              Ingin melihat seluruh fitur dengan contoh data terisi?
            </p>
            <button
              type="button"
              disabled={loading}
              onClick={handleDemoLogin}
              className="mt-2.5 w-full rounded-xl border border-[#3B6998]/40 bg-[#F4F0E8] py-2.5 text-sm font-semibold text-[#162A45] transition hover:bg-[#EAE3D5] dark:border-[#4B7BEC]/50 dark:bg-[#0F1A2B] dark:text-[#93C5FD] dark:hover:bg-[#192841] cursor-pointer"
            >
              Coba Akun Demo (Keluarga Pratama)
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};
