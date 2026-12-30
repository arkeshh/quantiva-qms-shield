import React from 'react';
import { ArrowDownLeft, ArrowUpRight, Layers, Lock, Wallet as WalletIcon } from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import type { WalletSectionTab } from '../types/wallet';
import { DashboardPage } from './DashboardPage';
import { TransferPage } from './TransferPage';
import { VaultPage } from './VaultPage';

const WALLET_TABS: Array<{
  id: WalletSectionTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: WalletIcon },
  { id: 'send', label: 'Send & Transfer', icon: ArrowUpRight },
  { id: 'batch', label: 'Batch & Receive', icon: Layers },
  { id: 'vault', label: 'Protected Vault', icon: Lock },
];

export const WalletHubPage: React.FC = () => {
  const { walletTab, setWalletTab } = useWallet();

  // Keep 'receive' alias pointing cleanly at the Transfer hub
  const active: WalletSectionTab = walletTab === 'receive' ? 'batch' : walletTab;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1.5 pb-1 border-b border-[var(--border-subtle)]">
        {WALLET_TABS.map(({ id, label, icon: Icon }) => {
          const isCurrent = active === id;
          return (
            <button
              key={id}
              onClick={() => setWalletTab(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-t-[10px] text-xs font-semibold border-b-2 transition-colors cursor-pointer -mb-[1px] ${
                isCurrent
                  ? 'border-[var(--accent-cyan)] text-[var(--text-primary)] bg-[var(--accent-cyan-soft)]/50'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          );
        })}
        <button
          onClick={() => setWalletTab('receive')}
          className="ml-auto hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-[var(--accent-cyan-text)] hover:underline cursor-pointer"
        >
          <ArrowDownLeft className="w-3.5 h-3.5" /> QR Receive
        </button>
      </div>

      {active === 'overview' && <DashboardPage />}
      {(active === 'send' || active === 'batch') && <TransferPage />}
      {active === 'vault' && <VaultPage />}
    </div>
  );
};
