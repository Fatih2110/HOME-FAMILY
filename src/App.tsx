import React, { useCallback, useEffect, useState } from 'react';
import {
  Baby,
  Calendar,
  CheckSquare,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Moon,
  Package,
  Settings,
  ShoppingCart,
  Sparkles,
  StickyNote,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import { BrandLogo } from './components/BrandLogo';
import { AuthScreen } from './components/AuthScreen';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { apiFetch, clearAuthTokens, setAuthTokens } from './lib/apiClient';
import { DashboardPage, type NavSection } from './pages/DashboardPage';
import { ChoresPage } from './pages/ChoresPage';
import { InventoryPage } from './pages/InventoryPage';
import { ShoppingPage } from './pages/ShoppingPage';
import { ChildrenPage } from './pages/ChildrenPage';
import { CalendarPage } from './pages/CalendarPage';
import { FinancePage } from './pages/FinancePage';
import { NotesPage } from './pages/NotesPage';
import { FamilyHubPage } from './pages/FamilyHubPage';
import { SettingsPage } from './pages/SettingsPage';
import type {
  ActivityLog,
  AuthUser,
  Bill,
  BillPayment,
  Budget,
  CalendarEvent,
  ChildLog,
  ChildMeasurement,
  ChildProfile,
  Chore,
  ChoreHistory,
  FamilyGoal,
  FamilyMember,
  FamilyNote,
  FamilyProfile,
  Habit,
  InventoryItem,
  InventoryLog,
  MonthlyReview,
  SavingsGoal,
  ShoppingItem,
  ThemeMode,
  Transaction,
  WeatherInfo,
} from './types';

interface WorkspaceData {
  family: FamilyProfile;
  members: FamilyMember[];
  chores: Chore[];
  choreHistory: ChoreHistory[];
  inventory: InventoryItem[];
  inventoryLogs: InventoryLog[];
  shopping: ShoppingItem[];
  children: ChildProfile[];
  childMeasurements: ChildMeasurement[];
  childLogs: ChildLog[];
  calendarEvents: CalendarEvent[];
  transactions: Transaction[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  bills: Bill[];
  billPayments: BillPayment[];
  notes: FamilyNote[];
  habits: Habit[];
  familyGoals: FamilyGoal[];
  monthlyReviews: MonthlyReview[];
  activityLogs: ActivityLog[];
}

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'chores', label: 'Tugas Rumah', icon: CheckSquare },
  { id: 'inventory', label: 'Inventaris', icon: Package },
  { id: 'shopping', label: 'Daftar Belanja', icon: ShoppingCart },
  { id: 'children', label: 'Perkembangan Anak', icon: Baby },
  { id: 'calendar', label: 'Kalender Keluarga', icon: Calendar },
  { id: 'finance', label: 'Keuangan Keluarga', icon: Wallet },
  { id: 'notes', label: 'Catatan & Pengingat', icon: StickyNote },
  { id: 'family_hub', label: 'Pusat Keluarga', icon: Sparkles },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [section, setSection] = useState<NavSection>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [screenLocked, setScreenLocked] = useState(false);
  const [unlockPin, setUnlockPin] = useState('');
  const [unlockError, setUnlockError] = useState('');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const loadWeather = useCallback(async (city: string) => {
    try {
      const w = await apiFetch<WeatherInfo>(`/api/weather?city=${encodeURIComponent(city)}`);
      setWeather(w);
    } catch {
      // ignore weather load errors
    }
  }, []);

  const loadWorkspace = useCallback(async () => {
    const data = await apiFetch<WorkspaceData>('/api/workspace');
    setWorkspace(data);
    if (data.family?.theme_preference) {
      setTheme(data.family.theme_preference);
    }
    if (data.family?.city) {
      loadWeather(data.family.city);
    }
  }, [loadWeather]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const me = await apiFetch<{
          authenticated: boolean;
          user?: AuthUser;
          family?: FamilyProfile;
          csrfToken?: string;
          sessionToken?: string;
        }>('/api/auth/me');

        if (!active) return;

        if (me.authenticated && me.user) {
          setAuthTokens(me.sessionToken || null, me.csrfToken || null);
          setUser(me.user);
          await loadWorkspace();
        } else if (new URLSearchParams(window.location.search).get('autostart') === '1') {
          const demo = await apiFetch<{
            user: AuthUser;
            family: FamilyProfile;
            csrfToken: string;
            sessionToken: string;
          }>('/api/auth/demo', { method: 'POST' });
          if (!active) return;
          setAuthTokens(demo.sessionToken, demo.csrfToken);
          setUser(demo.user);
          await loadWorkspace();
        }
      } catch {
        // stay unauthenticated
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadWorkspace]);

  const handleToggleTheme = async (next: ThemeMode) => {
    setTheme(next);
    if (user) {
      try {
        await apiFetch('/api/settings', {
          method: 'PUT',
          body: JSON.stringify({ theme_preference: next }),
        });
      } catch {
        // ignore if offline
      }
    }
  };

  const handleChangeCity = async (city: string) => {
    await apiFetch('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({ city }),
    });
    await loadWorkspace();
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    clearAuthTokens();
    setUser(null);
    setWorkspace(null);
    setSection('dashboard');
  };

  const handleUnlockScreen = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError('');
    try {
      await apiFetch('/api/settings/verify-pin', {
        method: 'POST',
        body: JSON.stringify({ pin: unlockPin }),
      });
      setScreenLocked(false);
      setUnlockPin('');
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'PIN salah');
    }
  };

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5] dark:bg-[#0B1320]">
        <div className="flex flex-col items-center gap-3">
          <BrandLogo size={48} />
          <p className="font-display text-sm font-semibold text-[#162A45] dark:text-white">
            Memuat HOME NEXUS...
          </p>
        </div>
        <OfflineIndicator />
      </div>
    );
  }

  if (!user || !workspace) {
    return (
      <>
        <AuthScreen
          onSuccess={async ({ user: loggedUser }) => {
            setUser(loggedUser);
            await loadWorkspace();
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === section) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#162A45] dark:bg-[#0B1320] dark:text-[#F1F5F9] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[260px] lg:shrink-0 lg:flex-col border-r border-[#E6E0D4] bg-white dark:border-[#1E2E47] dark:bg-[#0F1A2B]">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-[#EFEAE0] dark:border-[#1E2E47]">
          <BrandLogo size={34} />
          <div className="min-w-0">
            <span className="block font-display text-base font-bold tracking-tight text-[#162A45] dark:text-white whitespace-nowrap">
              HOME NEXUS
            </span>
            <span className="block truncate text-[11px] text-[#5A6B82] dark:text-slate-400">
              {workspace.family.name}
            </span>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Navigasi Utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#162A45] text-white dark:bg-[#4B7BEC] dark:text-white'
                    : 'text-[#4A5A70] hover:bg-[#F4F0E8] hover:text-[#162A45] dark:text-slate-300 dark:hover:bg-[#192841] dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#EFEAE0] p-4 space-y-2 dark:border-[#1E2E47]">
          <div className="text-xs text-[#5A6B82] dark:text-slate-400 px-1 truncate">
            Masuk sebagai <strong className="text-[#162A45] dark:text-white">{user.name}</strong>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#D8D0C2] py-2 text-xs font-semibold text-[#162A45] hover:bg-[#FAF8F5] dark:border-[#24344D] dark:text-slate-200 dark:hover:bg-[#192841] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Slide-over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white dark:bg-[#0F1A2B] border-r border-[#E6E0D4] dark:border-[#1E2E47]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFEAE0] dark:border-[#1E2E47]">
              <div className="flex items-center gap-2.5">
                <BrandLogo size={30} />
                <span className="font-display text-base font-bold text-[#162A45] dark:text-white">
                  HOME NEXUS
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-2 text-[#5A6B82] dark:text-slate-300"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setDrawerOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-[#162A45] text-white dark:bg-[#4B7BEC]'
                        : 'text-[#4A5A70] hover:bg-[#F4F0E8] dark:text-slate-300 dark:hover:bg-[#192841]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-[#EFEAE0] p-4 dark:border-[#1E2E47]">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#D8D0C2] py-2.5 text-xs font-semibold text-[#162A45] dark:border-[#24344D] dark:text-white"
              >
                <LogOut className="w-4 h-4" />
                Keluar Akun
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar (compact <= 56px) */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#E6E0D4] bg-white/90 px-4 sm:px-6 backdrop-blur-md dark:border-[#1E2E47] dark:bg-[#0F1A2B]/90">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden rounded-lg p-2 text-[#162A45] hover:bg-[#F4F0E8] dark:text-white dark:hover:bg-[#192841] cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="truncate text-sm font-semibold text-[#162A45] dark:text-white">
              {activeNav.label}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            {workspace.family.has_pin && (
              <button
                type="button"
                onClick={() => setScreenLocked(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D0C2] px-2.5 py-1.5 text-xs font-medium text-[#162A45] hover:bg-[#F4F0E8] dark:border-[#24344D] dark:text-slate-200 dark:hover:bg-[#192841] cursor-pointer"
                aria-label="Kunci layar dengan PIN"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Kunci</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleToggleTheme(theme === 'light' ? 'dark' : 'light')}
              className="rounded-lg border border-[#D8D0C2] p-2 text-[#162A45] hover:bg-[#F4F0E8] dark:border-[#24344D] dark:text-slate-200 dark:hover:bg-[#192841] cursor-pointer"
              aria-label={theme === 'light' ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Terang'}
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 pb-20 lg:pb-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            {section === 'dashboard' && (
              <DashboardPage
                family={workspace.family}
                userName={user.name}
                weather={weather}
                onChangeCity={handleChangeCity}
                chores={workspace.chores}
                inventory={workspace.inventory}
                shopping={workspace.shopping}
                childrenList={workspace.children}
                measurements={workspace.childMeasurements}
                calendarEvents={workspace.calendarEvents}
                transactions={workspace.transactions}
                bills={workspace.bills}
                notes={workspace.notes}
                goals={workspace.familyGoals}
                activityLogs={workspace.activityLogs}
                onNavigate={setSection}
              />
            )}
            {section === 'chores' && (
              <ChoresPage
                chores={workspace.chores}
                choreHistory={workspace.choreHistory}
                members={workspace.members}
                onRefresh={loadWorkspace}
              />
            )}
            {section === 'inventory' && (
              <InventoryPage
                items={workspace.inventory}
                logs={workspace.inventoryLogs}
                onRefresh={loadWorkspace}
              />
            )}
            {section === 'shopping' && (
              <ShoppingPage
                items={workspace.shopping}
                inventory={workspace.inventory}
                currency={workspace.family.currency}
                onRefresh={loadWorkspace}
              />
            )}
            {section === 'children' && (
              <ChildrenPage
                childrenList={workspace.children}
                measurements={workspace.childMeasurements}
                logs={workspace.childLogs}
                theme={theme}
                privacyLocked={workspace.family.privacy_lock_children}
                hasPin={workspace.family.has_pin}
                onRefresh={loadWorkspace}
              />
            )}
            {section === 'calendar' && (
              <CalendarPage
                events={workspace.calendarEvents}
                onRefresh={loadWorkspace}
              />
            )}
            {section === 'finance' && (
              <FinancePage
                family={workspace.family}
                theme={theme}
                transactions={workspace.transactions}
                budgets={workspace.budgets}
                savingsGoals={workspace.savingsGoals}
                bills={workspace.bills}
                billPayments={workspace.billPayments}
                onRefresh={loadWorkspace}
              />
            )}
            {section === 'notes' && (
              <NotesPage
                notes={workspace.notes}
                onRefresh={loadWorkspace}
              />
            )}
            {section === 'family_hub' && (
              <FamilyHubPage
                members={workspace.members}
                chores={workspace.chores}
                habits={workspace.habits}
                goals={workspace.familyGoals}
                reviews={workspace.monthlyReviews}
                savingsGoals={workspace.savingsGoals}
                activityLogs={workspace.activityLogs}
                onRefresh={loadWorkspace}
              />
            )}
            {section === 'settings' && (
              <SettingsPage
                family={workspace.family}
                user={user}
                members={workspace.members}
                transactions={workspace.transactions}
                chores={workspace.chores}
                inventory={workspace.inventory}
                shopping={workspace.shopping}
                theme={theme}
                onToggleTheme={handleToggleTheme}
                onRefresh={loadWorkspace}
              />
            )}
          </div>
        </main>

        {/* Compact Mobile Bottom Navigation Bar (height 56px, total sticky <= 112px / ~13% of 844px) */}
        <nav
          aria-label="Navigasi Cepat Ponsel"
          className="fixed bottom-0 left-0 right-0 z-30 grid h-14 grid-cols-5 border-t border-[#E6E0D4] bg-white/95 backdrop-blur-md lg:hidden dark:border-[#1E2E47] dark:bg-[#0F1A2B]/95"
        >
          {(
            [
              ['dashboard', 'Beranda', LayoutDashboard],
              ['chores', 'Tugas', CheckSquare],
              ['finance', 'Keuangan', Wallet],
              ['calendar', 'Kalender', Calendar],
              ['children', 'Anak', Baby],
            ] as const
          ).map(([id, lbl, Icon]) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                  active
                    ? 'text-[#162A45] dark:text-[#7EB2FF]'
                    : 'text-[#6A7B91] dark:text-slate-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{lbl}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Screen Lock Modal */}
      {screenLocked && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1320]/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pin-lock-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#E6E0D4] bg-white p-6 text-center shadow-2xl dark:border-[#24344D] dark:bg-[#131F33]">
            <Lock className="mx-auto w-8 h-8 text-[#162A45] dark:text-[#7EB2FF]" />
            <h2 id="pin-lock-title" className="mt-3 font-display text-lg font-bold text-[#162A45] dark:text-white">
              HOME NEXUS Terkunci
            </h2>
            <p className="mt-1 text-xs text-[#5A6B82] dark:text-slate-400">
              Masukkan PIN keamanan keluarga untuk melanjutkan.
            </p>
            {unlockError && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{unlockError}</p>}
            <form onSubmit={handleUnlockScreen} className="mt-4 space-y-3">
              <input
                type="password"
                inputMode="numeric"
                required
                value={unlockPin}
                onChange={(e) => setUnlockPin(e.target.value)}
                placeholder="PIN 4–6 digit"
                className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-4 py-2.5 text-center font-mono-num text-lg tracking-widest dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-[#162A45] py-2.5 text-sm font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
              >
                Buka Kunci
              </button>
            </form>
          </div>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
