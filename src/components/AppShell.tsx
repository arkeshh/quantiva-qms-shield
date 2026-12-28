import React from 'react';
import {
  ArrowLeftRight,
  Compass,
  Home,
  Lock,
  Moon,
  Shield,
  ShieldAlert,
  Sun,
  Vault,
  AlertTriangle,
  Info,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { shortenAddress } from '../lib/crypto';
import type { NavTab } from '../types/wallet';
import { QuantivaWordmark } from './QuantivaLogo';
import { Badge } from './ui';

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'vault', label: 'Vault', icon: Vault },
  { id: 'transfer', label: 'Transfer', icon: ArrowLeftRight },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'security', label: 'Security', icon: Shield },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeTab,
    setActiveTab,
    networkMode,
    setNetworkMode,
    liveQms,
    settings,
    updateSettings,
    toggleTheme,
    vaultRecord,
    setIsLocked,
    activeAlertsCount,
    walletHealthScore,
    toast,
  } = useWallet();

  return (
    <div className="min-h-screen flex bg-[var(--bg-app)] text-[var(--text-body)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-[248px] xl:w-[262px] shrink-0 bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] sticky top-0 h-screen">
        <div className="px-5 pt-6 pb-5 border-b border-[var(--border-subtle)]">
          <QuantivaWordmark size="md" subtitle="QMS Shield" />
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            const showAlertDot = id === 'security' && activeAlertsCount > 0;
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-[12px] text-[13.5px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[#16A878]/25'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-[18px] h-[18px] ${
                      active ? 'text-[#16A878]' : 'text-[var(--text-muted)]'
                    }`}
                  />
                  {label}
                </span>
                {showAlertDot && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[10.5px] font-semibold inline-flex items-center justify-center tabular-nums">
                    {activeAlertsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Status Card in Sidebar */}
        <div className="p-3.5 border-t border-[var(--border-subtle)] space-y-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className="w-full text-left p-3 rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-[var(--text-secondary)] font-medium">Wallet Health</span>
              <span className="font-mono-num font-semibold text-[var(--accent-text)]">
                {walletHealthScore}/100
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${walletHealthScore}%`,
                  backgroundColor:
                    walletHealthScore >= 75
                      ? '#16A878'
                      : walletHealthScore >= 50
                      ? '#d99b26'
                      : '#d64f45',
                }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>{settings.safeMode ? 'Safe Mode ON' : 'Standard Mode'}</span>
              <span>
                {settings.emergencyFrozen
                  ? 'FROZEN'
                  : networkMode === 'testnet'
                  ? liveQms.connected
                    ? 'QMS #19480'
                    : 'RPC Offline'
                  : 'Demo Mode'}
              </span>
            </div>
          </button>

          {vaultRecord && (
            <div className="flex items-center justify-between px-2 py-1 text-[11px] text-[var(--text-secondary)]">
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
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 sm:h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 bg-[var(--bg-app)]/92 backdrop-blur-md border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden">
              <QuantivaWordmark size="sm" />
            </div>
            <div className="hidden lg:flex items-center gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Mode:
              </span>
              <button
                type="button"
                onClick={() => setNetworkMode(networkMode === 'testnet' ? 'demo' : 'testnet')}
                title="Switch between live QMS Testnet (19480) and Demo UI Preview"
                className="cursor-pointer"
              >
                {networkMode === 'testnet' ? (
                  <Badge
                    tone={liveQms.connected ? 'mint' : 'warn'}
                    icon={
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          liveQms.connected ? 'bg-[#16A878]' : 'bg-[#d99b26]'
                        }`}
                      />
                    }
                  >
                    {liveQms.connected
                      ? `QMS Testnet · #${liveQms.blockNumber?.toLocaleString()}`
                      : 'QMS Testnet (Connecting...)'}
                  </Badge>
                ) : (
                  <Badge
                    tone="demo"
                    icon={<span className="w-1.5 h-1.5 rounded-full bg-[#d99b26]" />}
                  >
                    Demo Preview Data
                  </Badge>
                )}
              </button>
              {settings.emergencyFrozen && (
                <Badge tone="danger" icon={<ShieldAlert className="w-3 h-3" />}>
                  Emergency Freeze Active
                </Badge>
              )}
              {settings.safeMode && !settings.emergencyFrozen && (
                <Badge tone="mint">Safe Mode ON</Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNetworkMode(networkMode === 'testnet' ? 'demo' : 'testnet')}
              className="lg:hidden cursor-pointer"
            >
              <Badge
                tone={networkMode === 'testnet' && liveQms.connected ? 'mint' : 'demo'}
                className="text-[10px]"
              >
                {networkMode === 'testnet' ? 'QMS Testnet' : 'Demo'}
              </Badge>
            </button>
            <button
              onClick={toggleTheme}
              aria-label="Toggle dark or light mode"
              className="w-9 h-9 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer transition-colors"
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
              className="lg:hidden w-9 h-9 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Honest Demo Transparency Strip */}
        {settings.showDemoBanner && (
          <div className="px-4 sm:px-6 lg:px-8 pt-3">
            <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[11.5px] text-[var(--text-secondary)]">
              <div className="flex items-start sm:items-center gap-2 min-w-0">
                <Info className="w-3.5 h-3.5 shrink-0 text-[#16A878] mt-0.5 sm:mt-0" />
                <span className="leading-snug">
                  {networkMode === 'testnet' ? (
                    <>
                      <strong>Live QMS Testnet (Chain ID 19480):</strong> Native QMS balance, block
                      height, gas & sends connect directly to <code>rpc.testnet.qms.finance</code>.
                      Vault time-locks & Guardian alerts remain simulated pending smart contracts.
                    </>
                  ) : (
                    <>
                      <strong>Demo Preview Mode:</strong> Showing sample balances & telemetry.
                      Click the badge above to switch back to live <strong>QMS Testnet</strong>.
                    </>
                  )}
                </span>
              </div>
              <button
                onClick={() => updateSettings({ showDemoBanner: false })}
                aria-label="Dismiss preview notice"
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active Emergency Freeze Banner */}
        {settings.emergencyFrozen && (
          <div className="px-4 sm:px-6 lg:px-8 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-[12px] border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-text)] text-xs font-medium">
              <span className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Emergency Freeze is active (simulated). Outgoing transfers and vault withdrawals are paused.
              </span>
              <button
                onClick={() => setActiveTab('security')}
                className="underline cursor-pointer"
              >
                Manage in Security →
              </button>
            </div>
          </div>
        )}

        {/* Main Page Content */}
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
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            const showDot = id === 'security' && activeAlertsCount > 0;
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-[10px] mx-0.5 my-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-[#16A878]' : 'text-[var(--text-secondary)]'
                }`}
              >
                <div className="relative">
                  <Icon className="w-[19px] h-[19px]" />
                  {showDot && (
                    <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#d64f45]" />
                  )}
                </div>
                <span className="leading-none">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 max-w-sm px-4 py-3 rounded-[12px] border text-xs font-medium shadow-lg flex items-center gap-2.5 animate-fade-in ${
            toast.tone === 'emerald'
              ? 'bg-[var(--bg-surface)] border-[#16A878]/40 text-[var(--text-primary)]'
              : toast.tone === 'danger'
              ? 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)]'
              : toast.tone === 'warn'
              ? 'bg-[var(--warn-bg)] border-[var(--warn-border)] text-[var(--warn-text)]'
              : 'bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--text-primary)]'
          }`}
        >
          {toast.tone === 'emerald' ? (
            <CheckCircle2 className="w-4 h-4 text-[#16A878] shrink-0" />
          ) : toast.tone === 'danger' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <Info className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
};
