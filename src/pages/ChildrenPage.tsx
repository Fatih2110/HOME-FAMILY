import React, { useMemo, useState } from 'react';
import { Baby, Info, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import type { ChartConfiguration } from 'chart.js';
import type {
  ChildLog,
  ChildLogType,
  ChildMeasurement,
  ChildProfile,
  ThemeMode,
} from '../types';
import { apiFetch } from '../lib/apiClient';
import { calculateAgeMonths, formatChildAge, formatDateID, getTodayISO } from '../lib/formatters';
import {
  describeWhoPercentileBand,
  getWhoReferenceSeries,
  type GrowthMetric,
} from '../lib/whoStandards';
import { ChartCanvas } from '../components/ChartCanvas';

interface ChildrenPageProps {
  childrenList: ChildProfile[];
  measurements: ChildMeasurement[];
  logs: ChildLog[];
  theme: ThemeMode;
  privacyLocked: boolean;
  hasPin: boolean;
  onRefresh: () => Promise<void>;
}

const LOG_TYPE_LABELS: Record<ChildLogType, string> = {
  milestone: 'Pencapaian Milestone',
  aktivitas: 'Aktivitas Harian',
  tidur: 'Pola Tidur',
  makanan: 'Catatan Makanan',
  asi_mpasi: 'ASI & MPASI',
  imunisasi: 'Riwayat Imunisasi',
  kesehatan: 'Pemeriksaan Kesehatan',
  catatan: 'Catatan Orang Tua',
};

export const ChildrenPage: React.FC<ChildrenPageProps> = ({
  childrenList,
  measurements,
  logs,
  theme,
  privacyLocked,
  hasPin,
  onRefresh,
}) => {
  const [unlocked, setUnlocked] = useState(!privacyLocked || !hasPin);
  const [pinAttempt, setPinAttempt] = useState('');
  const [pinError, setPinError] = useState('');

  const [selectedChildId, setSelectedChildId] = useState<number | null>(
    childrenList[0]?.id ?? null
  );
  const [metric, setMetric] = useState<GrowthMetric>('weight');
  const [showAddChild, setShowAddChild] = useState(childrenList.length === 0);

  // Add child form
  const [childName, setChildName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState<'L' | 'P'>('L');
  const [photoData, setPhotoData] = useState<string | null>(null);
  const [childNotes, setChildNotes] = useState('');

  // Measurement form
  const [measDate, setMeasDate] = useState(() => getTodayISO());
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [headCm, setHeadCm] = useState('');
  const [measNote, setMeasNote] = useState('');

  // Child log form
  const [logType, setLogType] = useState<ChildLogType>('milestone');
  const [logTitle, setLogTitle] = useState('');
  const [logDate, setLogDate] = useState(() => getTodayISO());
  const [logTime, setLogTime] = useState('');
  const [sleepHours, setSleepHours] = useState('');
  const [logDetails, setLogDetails] = useState('');
  const [milestoneAchieved, setMilestoneAchieved] = useState(true);

  const activeChild =
    childrenList.find((c) => c.id === selectedChildId) || childrenList[0] || null;

  const childMeasurements = useMemo(
    () =>
      activeChild
        ? measurements
            .filter((m) => m.child_id === activeChild.id)
            .sort((a, b) => a.measured_at.localeCompare(b.measured_at))
        : [],
    [activeChild, measurements]
  );

  const childLogs = useMemo(
    () => (activeChild ? logs.filter((l) => l.child_id === activeChild.id) : []),
    [activeChild, logs]
  );

  const whoChartConfig = useMemo<ChartConfiguration | null>(() => {
    if (!activeChild) return null;
    const isDark = theme === 'dark';
    const textCol = isDark ? '#CBD5E1' : '#4A5A70';
    const gridCol = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(22,42,69,0.08)';

    const ageNow = calculateAgeMonths(activeChild.birth_date);
    const maxMonths = Math.max(24, Math.min(60, Math.ceil((ageNow + 6) / 6) * 6));
    const refSeries = getWhoReferenceSeries(activeChild.gender, metric, maxMonths);

    const childPoints = childMeasurements.map((m) => {
      const x = calculateAgeMonths(activeChild.birth_date, m.measured_at);
      const y =
        metric === 'weight'
          ? m.weight_kg
          : metric === 'height'
          ? m.height_cm
          : m.head_cm ?? null;
      return y !== null ? { x, y } : null;
    }).filter((p): p is { x: number; y: number } => p !== null);

    const unit = metric === 'weight' ? 'kg' : 'cm';

    return {
      type: 'line',
      data: {
        datasets: [
          {
            label: `Data ${activeChild.name} (${unit})`,
            data: childPoints,
            borderColor: isDark ? '#60A5FA' : '#162A45',
            backgroundColor: isDark ? '#60A5FA' : '#162A45',
            borderWidth: 3,
            pointRadius: 5,
            tension: 0.25,
          },
          {
            label: `WHO P97 (${unit})`,
            data: refSeries.map((r) => ({ x: r.month, y: r.p97 })),
            borderColor: '#D97706',
            borderDash: [5, 5],
            borderWidth: 1.5,
            pointRadius: 0,
            fill: false,
          },
          {
            label: `WHO Median P50 (${unit})`,
            data: refSeries.map((r) => ({ x: r.month, y: r.p50 })),
            borderColor: '#16A34A',
            borderWidth: 1.8,
            pointRadius: 0,
            fill: false,
          },
          {
            label: `WHO P3 (${unit})`,
            data: refSeries.map((r) => ({ x: r.month, y: r.p3 })),
            borderColor: '#DC2626',
            borderDash: [5, 5],
            borderWidth: 1.5,
            pointRadius: 0,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            type: 'linear',
            min: 0,
            max: maxMonths,
            title: { display: true, text: 'Usia Anak (Bulan)', color: textCol },
            ticks: { color: textCol },
            grid: { color: gridCol },
          },
          y: {
            title: {
              display: true,
              text:
                metric === 'weight'
                  ? 'Berat Badan (kg)'
                  : metric === 'height'
                  ? 'Tinggi / Panjang Badan (cm)'
                  : 'Lingkar Kepala (cm)',
              color: textCol,
            },
            ticks: { color: textCol },
            grid: { color: gridCol },
          },
        },
        plugins: {
          legend: { labels: { color: textCol, boxWidth: 14 } },
        },
      },
    };
  }, [activeChild, childMeasurements, metric, theme]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoData(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleAddChild = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await apiFetch<ChildProfile>('/api/children', {
      method: 'POST',
      body: JSON.stringify({
        name: childName,
        birth_date: birthDate,
        gender,
        photo_data: photoData,
        notes: childNotes,
      }),
    });
    setChildName('');
    setBirthDate('');
    setPhotoData(null);
    setChildNotes('');
    setShowAddChild(false);
    setSelectedChildId(created.id);
    await onRefresh();
  };

  const handleAddMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChild) return;
    await apiFetch(`/api/children/${activeChild.id}/measurements`, {
      method: 'POST',
      body: JSON.stringify({
        measured_at: measDate,
        weight_kg: Number(weightKg),
        height_cm: Number(heightCm),
        head_cm: headCm ? Number(headCm) : null,
        note: measNote,
      }),
    });
    setWeightKg('');
    setHeightCm('');
    setHeadCm('');
    setMeasNote('');
    await onRefresh();
  };

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChild) return;
    await apiFetch(`/api/children/${activeChild.id}/logs`, {
      method: 'POST',
      body: JSON.stringify({
        log_type: logType,
        title: logTitle,
        details: logDetails,
        log_date: logDate,
        log_time: logTime || null,
        sleep_hours: sleepHours ? Number(sleepHours) : null,
        milestone_achieved: logType === 'milestone' ? milestoneAchieved : false,
      }),
    });
    setLogTitle('');
    setLogDetails('');
    setSleepHours('');
    await onRefresh();
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    try {
      await apiFetch('/api/settings/verify-pin', {
        method: 'POST',
        body: JSON.stringify({ pin: pinAttempt }),
      });
      setUnlocked(true);
      setPinAttempt('');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'PIN salah');
    }
  };

  if (!unlocked) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[#E6E0D4] bg-white p-7 text-center dark:border-[#24344D] dark:bg-[#131F33]">
        <ShieldAlert className="mx-auto w-8 h-8 text-[#3B6998] dark:text-[#7EB2FF]" />
        <h1 className="mt-3 font-display text-xl font-bold text-[#162A45] dark:text-white">
          Modul Anak Dilindungi PIN
        </h1>
        <p className="mt-1 text-xs text-[#5A6B82] dark:text-slate-400">
          Masukkan PIN keamanan keluarga untuk membuka profil dan catatan perkembangan anak.
        </p>
        {pinError && <p className="mt-3 text-xs text-red-600 dark:text-red-400">{pinError}</p>}
        <form onSubmit={handleUnlock} className="mt-4 space-y-3">
          <input
            type="password"
            inputMode="numeric"
            value={pinAttempt}
            onChange={(e) => setPinAttempt(e.target.value)}
            placeholder="Masukkan 4–6 digit PIN"
            className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-4 py-2.5 text-center font-mono-num text-lg tracking-widest dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-[#162A45] py-2.5 text-sm font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
          >
            Buka Modul Anak
          </button>
        </form>
      </div>
    );
  }

  const latestMeas = childMeasurements[childMeasurements.length - 1];
  const latestBandText =
    activeChild && latestMeas
      ? describeWhoPercentileBand(
          activeChild.gender,
          metric,
          calculateAgeMonths(activeChild.birth_date, latestMeas.measured_at),
          metric === 'weight'
            ? latestMeas.weight_kg
            : metric === 'height'
            ? latestMeas.height_cm
            : latestMeas.head_cm ?? latestMeas.weight_kg
        )
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#162A45] dark:text-white">
            Profil & Perkembangan Anak
          </h1>
          <p className="text-sm text-[#5A6B82] dark:text-slate-400">
            Pemantauan pertumbuhan dengan referensi standar WHO, imunisasi, MPASI, tidur, dan milestone anak.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddChild((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#162A45] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E3A5F] dark:bg-[#4B7BEC] cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          {showAddChild ? 'Tutup Form Anak' : 'Tambah Profil Anak'}
        </button>
      </div>

      {/* Disclaimer non-diagnostik */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#D8E2F0] bg-[#F2F6FC] p-4 text-xs text-[#243B55] dark:border-[#24344D] dark:bg-[#101C2E] dark:text-slate-300">
        <Info className="w-4 h-4 shrink-0 text-[#3B6998] dark:text-[#7EB2FF] mt-0.5" />
        <p>
          <strong>Catatan Pemantauan Keluarga:</strong> Kurva referensi WHO dan catatan pertumbuhan ini disediakan sebagai alat pencatatan informasi keluarga, bukan sebagai diagnosis medis otomatis dan bukan pengganti pemeriksaan dokter atau tenaga kesehatan.
        </p>
      </div>

      {showAddChild && (
        <section className="rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            Tambah Profil Anak Baru
          </h2>
          <form onSubmit={handleAddChild} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="child-name" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Nama Anak
              </label>
              <input
                id="child-name"
                type="text"
                required
                value={childName}
                onChange={(e) => setChildName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="child-dob" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Tanggal Lahir
              </label>
              <input
                id="child-dob"
                type="date"
                required
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="child-gender" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Jenis Kelamin
              </label>
              <select
                id="child-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as 'L' | 'P')}
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
            <div>
              <label htmlFor="child-photo" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Foto Anak (Opsional)
              </label>
              <input
                id="child-photo"
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="mt-1 w-full text-xs text-[#5A6B82] dark:text-slate-300"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="child-notes" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Catatan Umum
              </label>
              <input
                id="child-notes"
                type="text"
                value={childNotes}
                onChange={(e) => setChildNotes(e.target.value)}
                placeholder="Alergi, golongan darah, catatan posyandu..."
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full rounded-xl bg-[#162A45] py-2.5 text-sm font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
              >
                Simpan Profil
              </button>
            </div>
          </form>
        </section>
      )}

      {childrenList.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E0D4] bg-white p-10 text-center dark:border-[#24344D] dark:bg-[#131F33]">
          <Baby className="mx-auto w-10 h-10 text-[#3B6998] dark:text-[#7EB2FF]" />
          <p className="mt-3 text-sm text-[#5A6B82] dark:text-slate-400">
            Belum ada profil anak. Tambahkan profil anak di atas untuk mulai memantau grafik pertumbuhan WHO dan catatan harian.
          </p>
        </div>
      ) : (
        <>
          {/* Child Switcher */}
          <div className="flex flex-wrap gap-3">
            {childrenList.map((child) => (
              <button
                key={child.id}
                type="button"
                onClick={() => setSelectedChildId(child.id)}
                className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition cursor-pointer ${
                  activeChild?.id === child.id
                    ? 'border-[#162A45] bg-white shadow-xs dark:border-[#4B7BEC] dark:bg-[#131F33]'
                    : 'border-[#E6E0D4] bg-[#F4F0E8] dark:border-[#24344D] dark:bg-[#0F1A2B]'
                }`}
              >
                <div className="h-10 w-10 rounded-full bg-white dark:bg-[#0B1320] flex items-center justify-center overflow-hidden border border-[#D8D0C2] dark:border-[#24344D]">
                  {child.photo_data ? (
                    <img src={child.photo_data} alt={child.name} className="h-full w-full object-cover" />
                  ) : (
                    <Baby className="w-5 h-5 text-[#3B6998] dark:text-[#7EB2FF]" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-bold text-[#162A45] dark:text-white">{child.name}</p>
                  <p className="text-xs text-[#5A6B82] dark:text-slate-400">
                    {formatChildAge(child.birth_date)} · {child.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                  </p>
                </div>
              </button>
            ))}
          </div>

          {activeChild && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* WHO Growth Chart + Measurement Form */}
              <section className="lg:col-span-7 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
                      Kurva Pertumbuhan & Standar WHO
                    </h2>
                    <p className="text-xs text-[#5A6B82] dark:text-slate-400">
                      {activeChild.notes || `Lahir ${formatDateID(activeChild.birth_date)}`}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 rounded-xl bg-[#EFEAE0] p-1 dark:bg-[#0B1320]">
                    {(
                      [
                        ['weight', 'Berat (kg)'],
                        ['height', 'Tinggi (cm)'],
                        ['head', 'Lingkar Kepala'],
                      ] as const
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setMetric(k)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          metric === k
                            ? 'bg-white text-[#162A45] shadow-xs dark:bg-[#1E2E47] dark:text-white'
                            : 'text-[#5A6B82] dark:text-slate-400'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4">
                  {whoChartConfig && <ChartCanvas config={whoChartConfig} height={270} testId="who-growth-chart" />}
                </div>

                {latestBandText && (
                  <p className="mt-3 rounded-xl bg-[#FAF8F5] px-3.5 py-2.5 text-xs text-[#4A5A70] dark:bg-[#0B1320] dark:text-slate-300">
                    {latestBandText}
                  </p>
                )}

                <form onSubmit={handleAddMeasurement} className="mt-5 border-t border-[#E6E0D4] pt-4 dark:border-[#24344D]">
                  <h3 className="text-xs font-bold text-[#162A45] dark:text-white">
                    Catat Pengukuran Baru
                  </h3>
                  <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label htmlFor="m-date" className="block text-[11px] text-[#5A6B82] dark:text-slate-400">Tanggal</label>
                      <input
                        id="m-date"
                        type="date"
                        required
                        value={measDate}
                        onChange={(e) => setMeasDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#D8D0C2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="m-weight" className="block text-[11px] text-[#5A6B82] dark:text-slate-400">Berat (kg)</label>
                      <input
                        id="m-weight"
                        type="number"
                        step="0.1"
                        min="0.5"
                        required
                        value={weightKg}
                        onChange={(e) => setWeightKg(e.target.value)}
                        placeholder="9.6"
                        className="mt-1 w-full rounded-lg border border-[#D8D0C2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-mono-num dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="m-height" className="block text-[11px] text-[#5A6B82] dark:text-slate-400">Tinggi (cm)</label>
                      <input
                        id="m-height"
                        type="number"
                        step="0.1"
                        min="20"
                        required
                        value={heightCm}
                        onChange={(e) => setHeightCm(e.target.value)}
                        placeholder="75.5"
                        className="mt-1 w-full rounded-lg border border-[#D8D0C2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-mono-num dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="m-head" className="block text-[11px] text-[#5A6B82] dark:text-slate-400">Lingkar Kepala (cm)</label>
                      <input
                        id="m-head"
                        type="number"
                        step="0.1"
                        min="20"
                        value={headCm}
                        onChange={(e) => setHeadCm(e.target.value)}
                        placeholder="46.0"
                        className="mt-1 w-full rounded-lg border border-[#D8D0C2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-mono-num dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                      />
                    </div>
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    <input
                      type="text"
                      value={measNote}
                      onChange={(e) => setMeasNote(e.target.value)}
                      placeholder="Catatan pengukuran (misal: Posyandu bulan ini)"
                      aria-label="Catatan pengukuran"
                      className="flex-1 rounded-lg border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-1.5 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-[#162A45] px-4 py-1.5 text-xs font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer whitespace-nowrap"
                    >
                      Simpan Ukur
                    </button>
                  </div>
                </form>
              </section>

              {/* Child Development Logs */}
              <section className="lg:col-span-5 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
                <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
                  Catatan Perkembangan, Imunisasi & Harian
                </h2>
                <form onSubmit={handleAddLog} className="mt-4 space-y-3 border-b border-[#E6E0D4] pb-5 dark:border-[#24344D]">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="cl-type" className="block text-[11px] font-semibold text-[#4A5A70] dark:text-slate-300">Jenis Catatan</label>
                      <select
                        id="cl-type"
                        value={logType}
                        onChange={(e) => setLogType(e.target.value as ChildLogType)}
                        className="mt-1 w-full rounded-lg border border-[#D8D0C2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                      >
                        {Object.entries(LOG_TYPE_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="cl-date" className="block text-[11px] font-semibold text-[#4A5A70] dark:text-slate-300">Tanggal</label>
                      <input
                        id="cl-date"
                        type="date"
                        required
                        value={logDate}
                        onChange={(e) => setLogDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#D8D0C2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    required
                    value={logTitle}
                    onChange={(e) => setLogTitle(e.target.value)}
                    placeholder="Judul catatan (misal: Imunisasi DPT / Menu MPASI)"
                    aria-label="Judul catatan perkembangan"
                    className="w-full rounded-lg border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="time"
                      value={logTime}
                      onChange={(e) => setLogTime(e.target.value)}
                      aria-label="Waktu catatan"
                      className="rounded-lg border border-[#D8D0C2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                    />
                    {logType === 'tidur' ? (
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={sleepHours}
                        onChange={(e) => setSleepHours(e.target.value)}
                        placeholder="Durasi tidur (jam)"
                        aria-label="Durasi tidur dalam jam"
                        className="rounded-lg border border-[#D8D0C2] bg-[#FAF8F5] px-2.5 py-1.5 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                      />
                    ) : logType === 'milestone' ? (
                      <label className="flex items-center gap-2 text-xs text-[#4A5A70] dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={milestoneAchieved}
                          onChange={(e) => setMilestoneAchieved(e.target.checked)}
                        />
                        Sudah tercapai
                      </label>
                    ) : (
                      <div />
                    )}
                  </div>
                  <textarea
                    rows={2}
                    value={logDetails}
                    onChange={(e) => setLogDetails(e.target.value)}
                    placeholder="Detail reaksi, porsi makan, dosis imunisasi, atau catatan dokter..."
                    aria-label="Detail catatan anak"
                    className="w-full rounded-lg border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-xs dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#162A45] py-2 text-xs font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
                  >
                    Simpan Catatan Anak
                  </button>
                </form>

                <div className="mt-4 max-h-80 overflow-y-auto divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
                  {childLogs.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#5A6B82] dark:text-slate-400">
                      Belum ada catatan perkembangan untuk {activeChild.name}.
                    </p>
                  ) : (
                    childLogs.map((l) => (
                      <div key={l.id} className="py-2.5 flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-[#162A45] dark:text-white">
                            {l.title}
                          </p>
                          <p className="text-[11px] text-[#3B6998] dark:text-[#7EB2FF]">
                            {LOG_TYPE_LABELS[l.log_type]} · {formatDateID(l.log_date)}
                            {l.log_time ? ` ${l.log_time}` : ''}
                            {l.sleep_hours ? ` · ${l.sleep_hours} jam` : ''}
                          </p>
                          {l.details && (
                            <p className="mt-0.5 text-xs text-[#5A6B82] dark:text-slate-400">
                              {l.details}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/child-logs/${l.id}`, { method: 'DELETE' });
                            await onRefresh();
                          }}
                          className="rounded p-1 text-red-700 hover:bg-red-50 dark:text-red-400 cursor-pointer shrink-0"
                          aria-label={`Hapus catatan ${l.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
};
