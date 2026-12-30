import React, { useState } from 'react';
import { Download, Lock, Moon, RotateCcw, Shield, Sun } from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { shortenAddress } from '../lib/crypto';
import {
  Badge,
  Button,
  Card,
  Input,
  KeyValueRow,
  Modal,
  NoticeBanner,
  SectionHeader,
  Toggle,
} from '../components/ui';

export const WalletSettingsPage: React.FC = () => {
  const {
    vaultRecord,
    settings,
    updateSettings,
    toggleTheme,
    networkMode,
    setNetworkMode,
    setIsLocked,
    markRecoveryBackedUp,
    resetWalletAndDemo,
    confirmedSpent24hQms,
    notify,
  } = useWallet();

  const [resetOpen, setResetOpen] = useState(false);

  const exportBackup = () => {
    if (!vaultRecord) return;
    const blob = new Blob([JSON.stringify(vaultRecord, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quantiva-vault-${vaultRecord.displayAddress.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Encrypted backup exported (.json).', 'emerald');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title="Wallet Settings"
        description="Spending limits, privacy controls, encrypted backup management, and network mode."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[var(--accent-cyan)]" />
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Spending & Safety Policies
            </h2>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[var(--text-primary)]">Safe Mode Allowlist</div>
              <div className="text-xs text-[var(--text-secondary)]">
                Block Single and Batch sends to untrusted addresses.
              </div>
            </div>
            <Toggle
              checked={settings.safeMode}
              onChange={(val) => {
                updateSettings({ safeMode: val });
                notify(val ? 'Safe Mode enabled.' : 'Safe Mode disabled.', 'info');
              }}
              label="Safe Mode"
            />
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              type="number"
              step="any"
              label="Daily Limit (QMS Testnet)"
              value={settings.dailySpendingLimitQms}
              onChange={(e) =>
                updateSettings({ dailySpendingLimitQms: Math.max(0, Number(e.target.value)) })
              }
            />
            <Input
              type="number"
              label="Daily Limit (Demo USD)"
              value={settings.dailySpendingLimitUsd}
              onChange={(e) =>
                updateSettings({ dailySpendingLimitUsd: Math.max(0, Number(e.target.value)) })
              }
            />
          </div>

          <p className="text-xs text-[var(--text-muted)] font-mono-num">
            Confirmed live QMS sent (last 24h): {confirmedSpent24hQms.toFixed(6)} /{' '}
            {settings.dailySpendingLimitQms} QMS
          </p>
        </Card>

        <Card padding="lg" className="space-y-4">
          <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
            Display & Environment
          </h2>

          <div className="divide-y divide-[var(--border-subtle)]">
            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">Appearance</div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Midnight Obsidian dark or crisp light theme.
                </div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                icon={
                  settings.theme === 'dark' ? (
                    <Sun className="w-3.5 h-3.5" />
                  ) : (
                    <Moon className="w-3.5 h-3.5" />
                  )
                }
                onClick={toggleTheme}
              >
                {settings.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              </Button>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">Hide Balances</div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Mask amounts in Wallet Overview and Assets.
                </div>
              </div>
              <Toggle
                checked={settings.hideBalances}
                onChange={(val) => updateSettings({ hideBalances: val })}
                label="Hide balances"
              />
            </div>

            <div className="py-2.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">Data Mode</div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Switch between live QMS Testnet RPC and local preview data.
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setNetworkMode(networkMode === 'testnet' ? 'demo' : 'testnet')}
              >
                {networkMode === 'testnet' ? 'Live Testnet' : 'Sample Data'}
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <Card padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
            Local Vault & Encrypted Backup
          </h2>
          {vaultRecord && (
            <Badge tone={vaultRecord.ephemeralPreview ? 'warn' : 'emerald'}>
              {vaultRecord.ephemeralPreview
                ? 'Quick Preview Session'
                : `${vaultRecord.cipher.alg} · ${vaultRecord.cipher.iterations.toLocaleString()} PBKDF2`}
            </Badge>
          )}
        </div>

        {vaultRecord && (
          <div className="surface-subtle px-4 py-1 divide-y divide-[var(--border-subtle)]">
            <KeyValueRow
              label="Active Address"
              mono
              value={shortenAddress(vaultRecord.displayAddress, 10, 8)}
            />
            <KeyValueRow label="Derivation" mono value={vaultRecord.derivation ?? 'legacy-preview'} />
            <KeyValueRow
              label="Recovery Backup"
              value={vaultRecord.recoveryBackedUp ? 'Confirmed by user' : 'Not confirmed'}
            />
          </div>
        )}

        <div className="flex flex-wrap gap-2.5">
          {vaultRecord && (
            <Button
              size="sm"
              variant="secondary"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={exportBackup}
            >
              Export Encrypted Backup (.json)
            </Button>
          )}
          {vaultRecord && !vaultRecord.recoveryBackedUp && (
            <Button size="sm" variant="outline" onClick={markRecoveryBackedUp}>
              Mark Recovery Backed Up
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            icon={<Lock className="w-3.5 h-3.5" />}
            onClick={() => setIsLocked(true)}
          >
            Lock Wallet
          </Button>
          <Button
            size="sm"
            variant="danger"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={() => setResetOpen(true)}
          >
            Reset Local Vault
          </Button>
        </div>

        <NoticeBanner tone="info">
          Local vault encryption protects keys at rest inside browser storage only. It cannot defend
          against active XSS, compromised dependencies, or malicious browser extensions.
        </NoticeBanner>
      </Card>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset Local Vault?"
        subtitle="Clears the encrypted vault and local preview data from this browser."
      >
        <div className="space-y-4">
          <NoticeBanner tone="danger">
            Make sure you have saved your 12-word recovery phrase or exported your encrypted{' '}
            <code>.json</code> backup before resetting. This action cannot be undone.
          </NoticeBanner>
          <div className="flex gap-2.5">
            <Button variant="secondary" fullWidth onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              fullWidth
              onClick={() => {
                setResetOpen(false);
                resetWalletAndDemo();
              }}
            >
              Clear & Reset
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
