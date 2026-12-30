import React, { Suspense, lazy, useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  Copy,
  Layers,
  Lock,
  Settings,
  ShieldCheck,
  Wallet as WalletIcon,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { shortenAddress } from '../lib/crypto';
import type { WalletSectionTab } from '../types/wallet';
import { Badge, PageSkeleton, StatusDot } from '../components/ui';
import { TransferPage } from './TransferPage';
import { VaultPage } from './VaultPage';
import { WalletAssetsPage } from './WalletAssetsPage';
import { WalletActivityPage } from './WalletActivityPage';
import { WalletSecurityPage } from './WalletSecurityPage';
import { WalletSettingsPage } from './WalletSettingsPage';

// Lazy-load Overview (which bundles recharts) so Landing and core wallet tabs stay lean
const DashboardPage = lazy(() =>
  import('./DashboardPage').then((m) => ({ default: m.DashboardPage }))
);

const WALLET_TABS: Array<{
  id: WalletSectionTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: WalletIcon },
  { id: 'assets', label: 'Assets', icon: Coins },
  { id: 'send', label: 'Send', icon: ArrowUpRight },
  { id: 'batch', label: 'Batch Send', icon: Layers },
  { id: 'receive', label: 'Receive QR', icon: ArrowDownLeft },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'vault', label: 'Protected Vault', icon: Lock },
  { id: 'security', label: 'Security', icon: ShieldCheck },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const WalletHubPage: React.FC = () => {
  const { walletTab, setWalletTab, vaultRecord, liveQms, settings, notify } = useWallet();
  const [copied, setCopied] = useState(false);

  const transferMode: 'send' | 'batch' | 'receive' =
    walletTab === 'batch' ? 'batch' : walletTab === 'receive' ? 'receive' : 'send';

  const handleCopy = async () => {
    if (!vaultRecord) return;
    try {
      await navigator.clipboard.writeText(vaultRecord.displayAddress);
      setCopied(true);
      notify('Wallet address copied.', 'emerald');
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      notify('Clipboard unavailable.', 'warn');
    }
  };

  return (
    <div className="space-y-5">
      {/* Dedicated Financial-App Workspace Header */}
      <div className="surface-card overflow-hidden">
        <div className="panel-accent-line h-px" />
        <div className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-[10px] bg-[var(--accent-cyan-soft)] border border-[var(--accent-cyan)]/25 flex items-center justify-center text-[var(--accent-cyan)] shrink-0">
              <WalletIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Quantiva Wallet
                </span>
                <Badge tone={liveQms.connected ? 'emerald' : 'warn'}>
                  <StatusDot status={liveQms.connected ? 'live' : 'warn'} />
                  {liveQms.connected ? 'QMS 19480' : 'RPC Check'}
                </Badge>
              </div>
              {vaultRecord && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="mt-0.5 inline-flex items-center gap-1.5 text-[11.5px] font-mono-num text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  title="Copy full address"
                >
                  <span>{shortenAddress(vaultRecord.displayAddress, 8, 6)}</span>
                  {copied ? (
                    <CheckCircle2 className="w-3 h-3 text-[#10B981]" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col items-start sm:items-end text-left sm:text-right pt-2.5 border-t border-[var(--border-subtle)]/70 sm:pt-0 sm:border-t-0 min-w-0 shrink-0">
            <div className="text-[10.5px] uppercase tracking-[0.06em] text-[var(--text-muted)] font-medium whitespace-nowrap">
              Live Balance
            </div>
            <div className="font-mono-num text-sm sm:text-base font-bold text-[var(--text-primary)] whitespace-nowrap tabular-nums">
              {settings.hideBalances
                ? '••••••'
                : liveQms.connected
                ? `${liveQms.balanceQms.toLocaleString(undefined, { maximumFractionDigits: 4 })} QMS`
                : 'Unavailable'}
            </div>
          </div>
        </div>

        {/* Scrollable Swiss-precision Wallet Tab Rail */}
        <nav
          aria-label="Wallet workspace navigation"
          className="px-2 sm:px-3 flex items-center gap-0.5 overflow-x-auto no-scrollbar"
        >
          {WALLET_TABS.map(({ id, label, icon: Icon }) => {
            const isCurrent = walletTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setWalletTab(id)}
                aria-current={isCurrent ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isCurrent
                    ? 'border-[var(--accent-cyan)] text-[var(--text-primary)] bg-[var(--accent-cyan-soft)]/35'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Active Wallet View */}
      {walletTab === 'overview' && (
        <Suspense fallback={<PageSkeleton label="Loading wallet overview" />}>
          <DashboardPage />
        </Suspense>
      )}
      {walletTab === 'assets' && <WalletAssetsPage />}
      {(walletTab === 'send' || walletTab === 'batch' || walletTab === 'receive') && (
        <TransferPage
          controlledMode={transferMode}
          onModeChange={(nextMode) => setWalletTab(nextMode)}
        />
      )}
      {walletTab === 'activity' && <WalletActivityPage />}
      {walletTab === 'vault' && <VaultPage />}
      {walletTab === 'security' && <WalletSecurityPage />}
      {walletTab === 'settings' && <WalletSettingsPage />}
    </div>
  );
};
