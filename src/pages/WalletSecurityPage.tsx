import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Lock,
  Shield,
  ShieldAlert,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import {
  Badge,
  Button,
  Card,
  Input,
  NoticeBanner,
  ScoreRing,
  SectionHeader,
  Toggle,
} from '../components/ui';

export const WalletSecurityPage: React.FC = () => {
  const {
    vaultRecord,
    capabilities,
    settings,
    updateSettings,
    toggleEmergencyFreeze,
    realHygieneScore,
    confirmedSpent24hQms,
    activeAlertsCount,
    navigate,
    setSentinelTab,
    notify,
  } = useWallet();

  const checks = [
    {
      label: 'AES-256-GCM local vault',
      detail: 'PBKDF2-SHA256 (600,000 iterations for new vaults)',
      ok: Boolean(vaultRecord),
    },
    {
      label: 'BIP-44 EVM derivation',
      detail: "Standard path m/44'/60'/0'/0/0",
      ok: vaultRecord?.derivation === 'bip44-evm',
    },
    {
      label: 'Recovery phrase backup',
      detail: vaultRecord?.recoveryBackedUp ? 'Confirmed offline' : 'Action recommended',
      ok: Boolean(vaultRecord?.recoveryBackedUp),
    },
    {
      label: 'Web Crypto API',
      detail: capabilities.webCryptoAvailable ? 'Available in browser' : 'Unavailable',
      ok: capabilities.webCryptoAvailable,
    },
    {
      label: 'Safe Mode allowlist',
      detail: settings.safeMode ? 'Restricted to trusted addresses' : 'Optional policy disabled',
      ok: settings.safeMode,
    },
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title="Wallet Security"
        description="Core custody hygiene, instant Emergency Freeze, Safe Mode allowlist, and QMS Testnet spending limits."
        badge={
          <Badge tone={settings.emergencyFrozen ? 'danger' : 'emerald'}>
            {settings.emergencyFrozen ? 'Frozen' : `Hygiene ${realHygieneScore}%`}
          </Badge>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card padding="lg" className="lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="flex items-center gap-4">
            <ScoreRing score={realHygieneScore} size={86} strokeWidth={7} label="Hygiene" />
            <div>
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Account Hygiene Score
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                Strictly computed from real local checks. Does not mix in sample threat alerts.
              </p>
            </div>
          </div>
          <div className="space-y-2">
            {checks.map((c) => (
              <div
                key={c.label}
                className="surface-subtle px-3 py-2.5 flex items-start justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-medium text-[var(--text-primary)]">{c.label}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">{c.detail}</div>
                </div>
                {c.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                )}
              </div>
            ))}
          </div>
        </Card>

        <div className="lg:col-span-7 space-y-4">
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-[10px] bg-[var(--danger-bg)] border border-[var(--danger-border)] flex items-center justify-center text-[var(--danger-text)] shrink-0">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                    Emergency Freeze (Local Policy)
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Immediately blocks Single Send, Batch Send, and Vault withdrawals in this app.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant={settings.emergencyFrozen ? 'primary' : 'danger'}
                onClick={() => toggleEmergencyFreeze(!settings.emergencyFrozen)}
              >
                {settings.emergencyFrozen ? 'Lift Freeze' : 'Freeze Now'}
              </Button>
            </div>
            <NoticeBanner tone="info">
              This freeze is enforced locally by Quantiva policy checks. On-chain emergency freeze
              requires a deployed smart-account contract on QMS Testnet.
            </NoticeBanner>
          </Card>

          <Card padding="lg" className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                  Safe Mode & Daily Spending Limit
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Enforced identically across Single Send, Batch Send, and wallet signing.
                </p>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[var(--border-subtle)]">
              <Input
                type="number"
                step="any"
                min={0}
                label="Daily Limit (QMS Testnet · 0 blocks all)"
                value={settings.dailySpendingLimitQms}
                onChange={(e) =>
                  updateSettings({ dailySpendingLimitQms: Math.max(0, Number(e.target.value)) })
                }
              />
              <div className="surface-subtle px-3.5 py-2.5 flex flex-col justify-center">
                <span className="text-[11px] text-[var(--text-muted)]">Confirmed Spend (24h)</span>
                <span className="font-mono-num text-sm font-semibold text-[var(--text-primary)]">
                  {confirmedSpent24hQms.toFixed(6)} QMS
                </span>
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setSentinelTab('alerts');
                navigate('sentinel');
              }}
              className="surface-card p-4 text-left hover:border-[var(--border-strong)] transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-2">
                <ShieldAlert className="w-4 h-4 text-[var(--accent-cyan)]" />
                <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent-cyan)]" />
              </div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">Open Sentinel</div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                {activeAlertsCount} sample alerts · DApp approvals · Allowlist
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('crypto-lab')}
              className="surface-card p-4 text-left hover:border-[var(--border-strong)] transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-2">
                <Cpu className="w-4 h-4 text-[var(--accent-violet)]" />
                <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent-violet)]" />
              </div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">Open Crypto Lab</div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                ECDSA vs PQ schemes · EIP-55 · BIP-39 tester
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setSentinelTab('policies');
              navigate('sentinel');
            }}
            className="text-xs font-medium text-[var(--accent-cyan-text)] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <Shield className="w-3.5 h-3.5" /> Manage Trusted Addresses & Guardians in Sentinel
          </button>
        </div>
      </div>
    </div>
  );
};
