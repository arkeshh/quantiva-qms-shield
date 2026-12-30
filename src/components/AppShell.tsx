import React from 'react';
import {
  Activity,
  Code2,
  Cpu,
  LayoutDashboard,
  Lock,
  Moon,
  ShieldAlert,
  Sun,
  Wallet as WalletIcon,
  AlertTriangle,
  CheckCircle2,
  Info,
  ArrowLeft,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { shortenAddress } from '../lib/crypto';
import type { AppRoute } from '../types/wallet';
import { QuantivaWordmark } from './QuantivaLogo';
import { Badge, StatusDot } from './ui';

const PRIMARY_NAV: Array<{
  route: AppRoute;
  label: string;
  group: 'Platform' | 'Security & Tools';
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { route: 'dashboard', label: 'Dashboard', group: 'Platform', icon: LayoutDashboard },
  { route: 'wallet', label: 'Wallet', group: 'Platform', icon: WalletIcon },
  { route: 'sentinel', label: 'Sentinel', group: 'Security & Tools', icon: ShieldAlert },
  { route: 'crypto-lab', label: 'Crypto Lab', group: 'Security & Tools', icon: Cpu },
  { route: 'developer', label: 'Developer', group: 'Security & Tools', icon: Code2 },
];

const ROUTE_TITLES: Record<AppRoute, string> = {
  landing: 'Overview',
  dashboard: 'Security Dashboard',
  wallet: 'Wallet',
  sentinel: 'Sentinel',
  'crypto-lab': 'Crypto Lab',
  developer: 'Developer',
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    route,
    navigate,
    networkMode,
    setNetworkMode,
    liveQms,
    settings,
    toggleTheme,
    vaultRecord,
    setIsLocked,
    activeAlertsCount,
    realHygieneScore,
    toast,
  } = useWallet();

  const groups: Array<'Platform' | 'Security & Tools'> = ['Platform', 'Security & Tools'];

  return (
    <div className="min-h-screen flex bg-[var(--bg-app)] text-[var(--text-body)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-[244px] xl:w-[258px] shrink-0 bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] sticky top-0 h-screen">
        <div className="px-5 h-16 flex items-center border-b border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="text-left cursor-pointer"
            aria-label="Go to Quantiva landing page"
          >
            <QuantivaWordmark size="sm" subtitle="QMS Shield" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-5" aria-label="Primary navigation">
          {groups.map((group) => (
            <div key={group}>
              <div className="px-3 mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[var(--text-muted)]">
                {group}
              </div>
              <div className="space-y-0.5">
                {PRIMARY_NAV.filter((n) => n.group === group).map(({ route: r, label, icon: Icon }) => {
                  const active = route === r;
                  const showAlertDot = r === 'sentinel' && activeAlertsCount > 0;
                  return (
                    <button
                      key={r}
                      onClick={() => navigate(r)}
                      aria-current={active ? 'page' : undefined}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[10px] text-[13.5px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--accent-cyan-soft)] text-[var(--text-primary)] border border-[var(--accent-cyan)]/25'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={`w-[17px] h-[17px] ${
                            active
                              ? r === 'crypto-lab'
                                ? 'text-[var(--accent-violet)]'
                                : 'text-[var(--accent-cyan)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                        />
                        {label}
                      </span>
                      {showAlertDot && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--warn-bg)] border border-[var(--warn-border)] text-[var(--warn-text)] text-[10px] font-semibold inline-flex items-center justify-center tabular-nums">
                          {activeAlertsCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Status Card */}
        <div className="p-3.5 border-t border-[var(--border-subtle)] space-y-2.5">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="w-full text-left p-3 rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11.5px] mb-1.5">
              <span className="text-[var(--text-secondary)] font-medium">Account Hygiene</span>
              <span className="font-mono-num font-semibold text-[var(--accent-cyan-text)]">
                {realHygieneScore}%
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${realHygieneScore}%`,
                  background: 'linear-gradient(90deg, #22D3EE, #3B82F6)',
                }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[10.5px] text-[var(--text-muted)]">
              <span>{settings.safeMode ? 'Safe Mode ON' : 'Standard policy'}</span>
              <span className="font-mono-num">
                {settings.emergencyFrozen ? 'FROZEN' : '19480'}
              </span>
            </div>
          </button>

          {vaultRecord && (
            <div className="flex items-center justify-between px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)]">
              <span className="font-mono-num">{shortenAddress(vaultRecord.displayAddress, 6, 4)}</span>
              <button
                type="button"
                onClick={() => setIsLocked(true)}
                className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                title="Lock wallet"
              >
                <Lock className="w-3.5 h-3.5" /> Lock
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => navigate('landing')}
            className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3 h-3" /> Landing page
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 sm:h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 bg-[var(--bg-app)]/92 backdrop-blur-md border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden">
              <button
                type="button"
                onClick={() => navigate('landing')}
                className="cursor-pointer"
                aria-label="Quantiva landing"
              >
                <QuantivaWordmark size="sm" />
              </button>
            </div>
            <div className="hidden lg:flex items-center gap-2.5 text-xs">
              <span className="text-[var(--text-muted)]">Quantiva</span>
              <span className="text-[var(--border-strong)]">/</span>
              <span className="font-medium text-[var(--text-primary)]">{ROUTE_TITLES[route]}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNetworkMode(networkMode === 'testnet' ? 'demo' : 'testnet')}
              title="Switch between live QMS Testnet and local sample data"
              className="cursor-pointer"
            >
              {networkMode === 'testnet' ? (
                <Badge
                  tone={liveQms.connected ? 'emerald' : 'warn'}
                  icon={<StatusDot status={liveQms.connected ? 'live' : 'warn'} />}
                >
                  <span className="hidden sm:inline">
                    {liveQms.connected
                      ? `QMS Testnet · #${liveQms.blockNumber?.toLocaleString()}`
                      : 'QMS Testnet'}
                  </span>
                  <span className="sm:hidden">QMS 19480</span>
                </Badge>
              ) : (
                <Badge tone="demo" icon={<StatusDot status="simulated" />}>
                  Sample Data
                </Badge>
              )}
            </button>

            {settings.emergencyFrozen && (
              <Badge tone="danger" className="hidden sm:inline-flex">
                Frozen
              </Badge>
            )}
            {settings.safeMode && !settings.emergencyFrozen && (
              <Badge tone="cyan" className="hidden md:inline-flex">
                Safe Mode
              </Badge>
            )}

            <button
              onClick={toggleTheme}
              aria-label="Toggle dark or light mode"
              className="w-9 h-9 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
            <button
              onClick={() => setIsLocked(true)}
              aria-label="Lock wallet"
              className="lg:hidden w-9 h-9 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Active Emergency Freeze Banner */}
        {settings.emergencyFrozen && (
          <div className="px-4 sm:px-6 lg:px-8 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-[10px] border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-text)] text-xs font-medium">
              <span className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Emergency Freeze is active (local policy). Outgoing transfers and vault withdrawals are paused.
              </span>
              <button onClick={() => navigate('sentinel')} className="underline cursor-pointer">
                Manage in Sentinel
              </button>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 w-full max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--bg-sidebar)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] pb-safe"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 h-16 px-1">
          {PRIMARY_NAV.map(({ route: r, label, icon: Icon }) => {
            const active = route === r;
            const showDot = r === 'sentinel' && activeAlertsCount > 0;
            return (
              <button
                key={r}
                onClick={() => navigate(r)}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-[10px] mx-0.5 my-1 text-[10.5px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-[var(--accent-cyan)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                <div className="relative">
                  <Icon className="w-[18px] h-[18px]" />
                  {showDot && (
                    <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#F59E0B]" />
                  )}
                </div>
                <span className="leading-none">{label === 'Crypto Lab' ? 'Crypto' : label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 max-w-sm px-4 py-3 rounded-[10px] border text-xs font-medium shadow-lg flex items-center gap-2.5 animate-fade-in ${
            toast.tone === 'emerald'
              ? 'bg-[var(--bg-surface)] border-[var(--live-border)] text-[var(--text-primary)]'
              : toast.tone === 'danger'
              ? 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)]'
              : toast.tone === 'warn'
              ? 'bg-[var(--warn-bg)] border-[var(--warn-border)] text-[var(--warn-text)]'
              : 'bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--text-primary)]'
          }`}
        >
          {toast.tone === 'emerald' ? (
            <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
          ) : toast.tone === 'danger' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : toast.tone === 'warn' ? (
            <Activity className="w-4 h-4 shrink-0" />
          ) : (
            <Info className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
};
