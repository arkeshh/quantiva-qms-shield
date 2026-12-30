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
  { id: 'send', label: 'Send', icon: ArrowUpRight },
  { id: 'batch', label: 'Batch Send', icon: Layers },
  { id: 'receive', label: 'Receive QR', icon: ArrowDownLeft },
  { id: 'vault', label: 'Protected Vault', icon: Lock },
];

export const WalletHubPage: React.FC = () => {
  const { walletTab, setWalletTab } = useWallet();

  const transferMode: 'send' | 'batch' | 'receive' =
    walletTab === 'batch' ? 'batch' : walletTab === 'receive' ? 'receive' : 'send';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1.5 pb-1 border-b border-[var(--border-subtle)]">
        {WALLET_TABS.map(({ id, label, icon: Icon }) => {
          const isCurrent = walletTab === id;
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
      </div>

      {walletTab === 'overview' && <DashboardPage />}
      {(walletTab === 'send' || walletTab === 'batch' || walletTab === 'receive') && (
        <TransferPage
          controlledMode={transferMode}
          onModeChange={(nextMode) => setWalletTab(nextMode)}
        />
      )}
      {walletTab === 'vault' && <VaultPage />}
    </div>
  );
};
