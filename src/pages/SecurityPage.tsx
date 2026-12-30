import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  KeyRound,
  Lock,
  Plus,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { isValidAddressFormat } from '../lib/crypto';
import { INTEGRATION_MODULES, QMS_NETWORK_CONFIG } from '../lib/network';
import type { SecuritySubTab } from '../types/wallet';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  NoticeBanner,
  ScoreRing,
  SectionHeader,
  Toggle,
} from '../components/ui';

const SUB_TABS: Array<{
  id: SecuritySubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'guardian', label: 'Guardian', icon: ShieldAlert },
  { id: 'quantum', label: 'Quantum Center', icon: Cpu },
  { id: 'recovery', label: 'Recovery & Identity', icon: Users },
  { id: 'controls', label: 'Controls & Scope', icon: Shield },
  { id: 'activity', label: 'Timeline', icon: Activity },
];

export const SecurityPage: React.FC = () => {
  const {
    securitySubTab,
    setSecuritySubTab,
    alerts,
    updateAlertStatus,
    settings,
    updateSettings,
    toggleEmergencyFreeze,
    walletHealthScore,
    quantumReadinessScore,
    guardians,
    addGuardian,
    removeGuardian,
    sessions,
    revokeSession,
    trustedAddresses,
    addTrustedAddress,
    removeTrustedAddress,
    activity,
    triggerRecoveryRequest,
    vaultRecord,
    markRecoveryBackedUp,
    resetWalletAndDemo,
    notify,
  } = useWallet();

  // Quantum simulator state (educational only)
  const [simAlgorithm, setSimAlgorithm] = useState<'ecdsa' | 'hybrid' | 'pqc'>('ecdsa');

  // Forms
  const [guardianModal, setGuardianModal] = useState(false);
  const [gName, setGName] = useState('');
  const [gRole, setGRole] = useState('Trusted Contact');
  const [gIdentifier, setGIdentifier] = useState('');

  const [trustedModal, setTrustedModal] = useState(false);
  const [tLabel, setTLabel] = useState('');
  const [tAddress, setTAddress] = useState('');
  const [tError, setTError] = useState('');

  const [activityFilter, setActivityFilter] = useState<string>('all');

  const handleAddGuardian = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gName.trim() || !gIdentifier.trim()) return;
    addGuardian(gName.trim(), gRole.trim(), gIdentifier.trim());
    setGName('');
    setGIdentifier('');
    setGuardianModal(false);
  };

  const handleAddTrusted = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tLabel.trim()) {
      setTError('Enter a label for this address.');
      return;
    }
    if (!isValidAddressFormat(tAddress)) {
      setTError('Enter a valid 42-character 0x address format.');
      return;
    }
    addTrustedAddress(tLabel.trim(), tAddress.trim(), 'QMS / EVM Compatible');
    setTLabel('');
    setTAddress('');
    setTError('');
    setTrustedModal(false);
  };

  const filteredActivity =
    activityFilter === 'all' ? activity : activity.filter((e) => e.category === activityFilter);

  const simDescriptions = {
    ecdsa: {
      title: 'Classical ECDSA (secp256k1)',
      badge: 'Current Industry Standard · Vulnerable to Future CRQC',
      tone: 'warn' as const,
      summary:
        'Safe against classical computers today. However, a sufficiently large cryptographically relevant quantum computer running Shor’s algorithm could derive a private key from an exposed public key.',
      action:
        'Mitigation today: avoid reusing addresses with exposed public keys, separate reserves into Protected Vaults, and migrate to post-quantum verification once QMS supports it.',
    },
    hybrid: {
      title: 'Hybrid Signature (ECDSA + ML-DSA)',
      badge: 'Planned Transition Target · Not Yet Active',
      tone: 'emerald' as const,
      summary:
        'Requires both a classical signature AND a NIST-standardized post-quantum lattice signature (ML-DSA / Dilithium) to authorize a transaction. An attacker would need to break both schemes.',
      action:
        'Quantiva’s modular wallet architecture is prepared for hybrid verification once QMS network smart accounts finalize on-chain verifier support.',
    },
    pqc: {
      title: 'Pure Post-Quantum Account Verification',
      badge: 'Future Roadmap · Requires Network Support',
      tone: 'info' as const,
      summary:
        'Replaces classical public-key signatures completely with post-quantum schemes (e.g., ML-DSA or hash-based SLH-DSA). Larger signature sizes require protocol-level fee and account abstraction support.',
      action:
        'Status: Upcoming. Quantiva will not label accounts “quantum-safe” until real post-quantum signing is implemented, audited, and verified by the QMS network.',
    },
  };

  return (
    <div className="space-y-5 sm:space-y-6 animate-fade-in">
      <SectionHeader
        title="Security Center"
        description="Manage QMS Guardian alerts, quantum readiness transparency, recovery guardians, Safe Mode controls, and audit logs."
        badge={
          <Badge tone={walletHealthScore >= 75 ? 'mint' : 'warn'}>
            Health {walletHealthScore}/100
          </Badge>
        }
      />

      {/* Sub-Navigation Pills */}
      <div className="flex flex-wrap gap-1.5 pb-1">
        {SUB_TABS.map(({ id, label, icon: Icon }) => {
          const active = securitySubTab === id;
          return (
            <button
              key={id}
              onClick={() => setSecuritySubTab(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
                active
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[#16A878]/30'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          );
        })}
      </div>

      {/* 1. QMS GUARDIAN */}
      {securitySubTab === 'guardian' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="md:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-[12px] bg-[var(--accent-soft)] border border-[#16A878]/25 flex items-center justify-center text-[#16A878] shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                      QMS Guardian Monitoring
                    </h2>
                    <Badge tone="demo">Simulated Telemetry</Badge>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                    Demonstrates alerts for suspicious transactions, unknown devices, flagged
                    contracts, unlimited approvals, and unusual account activity.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs text-[var(--text-secondary)]">Auto-Freeze Rule</span>
                <Toggle
                  checked={settings.guardianAutoFreeze}
                  onChange={(val) => {
                    updateSettings({ guardianAutoFreeze: val });
                    notify(
                      val
                        ? 'Simulated Guardian auto-freeze rule enabled.'
                        : 'Simulated Guardian auto-freeze rule disabled.',
                      'info'
                    );
                  }}
                  label="Auto freeze rule"
                />
              </div>
            </Card>

            <Card className="flex flex-col justify-center">
              <div className="text-xs text-[var(--text-secondary)]">Emergency Lock</div>
              <Button
                variant={settings.emergencyFrozen ? 'primary' : 'danger'}
                className="mt-2.5"
                icon={<ShieldAlert className="w-4 h-4" />}
                onClick={() => toggleEmergencyFreeze(!settings.emergencyFrozen)}
              >
                {settings.emergencyFrozen ? 'Lift Freeze (Sim)' : 'Trigger Panic Freeze'}
              </Button>
            </Card>
          </div>

          <NoticeBanner tone="info" title="Monitoring Scope & Limitations">
            QMS Guardian cannot detect every possible attack, zero-day smart-contract exploit, or
            social-engineering attempt. Sample alerts below are simulated locally until live QMS
            monitoring services and verified threat feeds are integrated.
          </NoticeBanner>

          <Card padding="none" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                Security Notification History
              </h3>
              <Badge tone="neutral">
                {alerts.filter((a) => a.status === 'active').length} active
              </Badge>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {alerts.map((alert) => (
                <div key={alert.id} className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={
                          alert.severity === 'high'
                            ? 'danger'
                            : alert.severity === 'caution'
                            ? 'warn'
                            : 'neutral'
                        }
                      >
                        {alert.severity === 'high'
                          ? 'High Severity'
                          : alert.severity === 'caution'
                          ? 'Caution'
                          : 'Info'}
                      </Badge>
                      <span className="font-semibold text-sm text-[var(--text-primary)]">
                        {alert.title}
                      </span>
                    </div>
                    <Badge tone={alert.status === 'active' ? 'warn' : 'mint'}>
                      {alert.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {alert.description}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {alert.sourceLabel} · {alert.recommendedAction}
                    </span>
                    {alert.status === 'active' && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => updateAlertStatus(alert.id, 'reviewed')}
                        >
                          Mark Reviewed
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => updateAlertStatus(alert.id, 'dismissed')}
                        >
                          Dismiss
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* 2. QUANTUM SECURITY CENTER */}
      {securitySubTab === 'quantum' && (
        <div className="space-y-4">
          <NoticeBanner
            tone="warn"
            title="Account signing status"
            icon={<AlertTriangle className="w-4 h-4" />}
          >
            QMS Testnet uses <strong>Proof-of-Useful-Work (PoUW)</strong> with{' '}
            <strong>hybrid ML-DSA-44 + Ed25519 finality</strong>. This wallet still signs user
            transactions with <strong>classical ECDSA (secp256k1)</strong>, so accounts are not
            yet quantum-safe until post-quantum smart-account validators are enabled.
          </NoticeBanner>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Card padding="lg" className="lg:col-span-4 flex flex-col items-center text-center">
              <ScoreRing score={quantumReadinessScore} size={102} strokeWidth={8} label="Ready" />
              <h2 className="font-display text-base font-bold text-[var(--text-primary)] mt-4">
                Wallet Readiness Score
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                Capped at 64/100 until live post-quantum smart-account signing and verification are
                deployed and audited on QMS.
              </p>
            </Card>

            <Card padding="lg" className="lg:col-span-8 space-y-3">
              <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                Cryptographic Upgrade & Network Status
              </h2>
              {[
                {
                  label: 'Quantum Security Status (User Account)',
                  value: 'Classical EVM secp256k1 ECDSA signing (PQ smart account upcoming)',
                  badge: <Badge tone="warn">Upcoming</Badge>,
                },
                {
                  label: 'QMS Network Finality & Consensus',
                  value: `${QMS_NETWORK_CONFIG.finalityLabel} · ${QMS_NETWORK_CONFIG.consensus}`,
                  badge: <Badge tone="mint">Live Testnet</Badge>,
                },
                {
                  label: 'Post-Quantum Smart Account Support',
                  value: 'Modular adapter planned for Phase 5',
                  badge: <Badge tone="neutral">Not Implemented</Badge>,
                },
                {
                  label: 'Local Storage Key Encryption',
                  value: 'AES-256-GCM + PBKDF2-SHA256 (150,000 iterations)',
                  badge: <Badge tone="mint">Implemented</Badge>,
                },
                {
                  label: 'Live QMS Testnet RPC Status',
                  value: `${QMS_NETWORK_CONFIG.rpcUrl} (Chain ID ${QMS_NETWORK_CONFIG.chainId})`,
                  badge: <Badge tone="mint">Connected</Badge>,
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="surface-subtle p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      {row.label}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-secondary)]">{row.value}</div>
                  </div>
                  {row.badge}
                </div>
              ))}
            </Card>
          </div>

          {/* Educational Quantum Threat Simulator */}
          <Card padding="lg">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#16A878]" />
                <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                  Signature Scheme Comparison
                </h2>
              </div>
              <Badge tone="neutral">Architecture</Badge>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mb-4">
              Compare how different wallet signature architectures respond conceptually to future
              large-scale quantum computing threats:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
              {(
                [
                  { id: 'ecdsa', label: 'Classical ECDSA' },
                  { id: 'hybrid', label: 'Hybrid (ECDSA + ML-DSA)' },
                  { id: 'pqc', label: 'Post-Quantum Native' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setSimAlgorithm(opt.id)}
                  className={`px-3.5 py-2.5 rounded-[12px] text-xs font-semibold border cursor-pointer transition-colors ${
                    simAlgorithm === opt.id
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[#16A878]/35'
                      : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <NoticeBanner
              tone={simDescriptions[simAlgorithm].tone}
              title={`${simDescriptions[simAlgorithm].title} — ${simDescriptions[simAlgorithm].badge}`}
            >
              <p>{simDescriptions[simAlgorithm].summary}</p>
              <p className="mt-1.5 font-medium">{simDescriptions[simAlgorithm].action}</p>
            </NoticeBanner>
          </Card>
        </div>
      )}

      {/* 3. RECOVERY & IDENTITY */}
      {securitySubTab === 'recovery' && (
        <div className="space-y-4">
          {/* Backup & Delay Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <div className="text-xs text-[var(--text-secondary)]">Recovery Phrase Backup</div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="font-display text-base font-bold text-[var(--text-primary)]">
                  {vaultRecord?.recoveryBackedUp ? 'Confirmed' : 'Not Confirmed'}
                </span>
                <Badge tone={vaultRecord?.recoveryBackedUp ? 'mint' : 'warn'}>
                  {vaultRecord?.recoveryBackedUp ? 'Backed Up' : 'Action Needed'}
                </Badge>
              </div>
              {!vaultRecord?.recoveryBackedUp && (
                <Button size="sm" className="mt-3" fullWidth onClick={markRecoveryBackedUp}>
                  Mark Offline Backup Complete
                </Button>
              )}
              {vaultRecord && (
                <Button
                  size="sm"
                  variant="outline"
                  fullWidth
                  className="mt-2.5"
                  icon={<Download className="w-3.5 h-3.5" />}
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(vaultRecord, null, 2)], {
                      type: 'application/json',
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `quantiva-vault-${vaultRecord.displayAddress.slice(0, 8)}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    notify('Encrypted AES-256-GCM vault backup downloaded.', 'emerald');
                  }}
                >
                  Export Encrypted Backup (.json)
                </Button>
              )}
            </Card>

            <Card>
              <div className="text-xs text-[var(--text-secondary)]">Recovery Cooling-Off Delay</div>
              <select
                value={settings.recoveryDelayHours}
                onChange={(e) => {
                  updateSettings({ recoveryDelayHours: Number(e.target.value) });
                  notify('Preview recovery delay updated.', 'info');
                }}
                className="mt-2 w-full h-9 px-3 rounded-[10px] text-sm bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
              >
                <option value={24}>24 hours</option>
                <option value={48}>48 hours (Recommended)</option>
                <option value={72}>72 hours</option>
                <option value={168}>7 days</option>
              </select>
            </Card>

            <Card>
              <div className="text-xs text-[var(--text-secondary)]">Recovery Simulation</div>
              <Button
                size="sm"
                variant="secondary"
                fullWidth
                className="mt-2.5"
                icon={<KeyRound className="w-3.5 h-3.5" />}
                onClick={() => triggerRecoveryRequest('2-of-3 Guardians')}
              >
                Test Guardian Recovery Flow
              </Button>
            </Card>
          </div>

          {/* Trusted Guardians */}
          <Card padding="none" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                  Trusted Guardians
                </h2>
                <p className="text-[11.5px] text-[var(--text-secondary)]">
                  Multi-guardian approval protects account recovery and large vault withdrawals.
                </p>
              </div>
              <Button
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setGuardianModal(true)}
              >
                Add Guardian
              </Button>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {guardians.map((g) => (
                <div
                  key={g.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-[10px] bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] flex items-center justify-center text-[#16A878] shrink-0">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {g.name}
                        </span>
                        <Badge tone={g.status === 'active' ? 'mint' : 'warn'}>
                          {g.status === 'active' ? 'Active' : 'Pending'}
                        </Badge>
                      </div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {g.role} · {g.identifier}
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Trash2 className="w-3.5 h-3.5" />}
                    onClick={() => removeGuardian(g.id)}
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          </Card>

          {/* Device & Session Management */}
          <Card padding="none" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)]">
              <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                Active Devices & Sessions
              </h2>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-[10px] bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] shrink-0">
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {s.deviceName}
                        </span>
                        {s.current && <Badge tone="emerald">This Device</Badge>}
                        {!s.trusted && <Badge tone="warn">Unrecognized</Badge>}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {s.platform} · {s.authType} · {s.locationApprox} · {s.lastActive}
                      </div>
                    </div>
                  </div>
                  {!s.current && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => revokeSession(s.id)}
                    >
                      Revoke Session
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* 4. ADDITIONAL CONTROLS & IMPLEMENTATION SCOPE */}
      {securitySubTab === 'controls' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                    Safe Mode
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Allow outgoing transfers only to verified Trusted Addresses below.
                  </p>
                </div>
                <Toggle
                  checked={settings.safeMode}
                  onChange={(val) => {
                    updateSettings({ safeMode: val });
                    notify(
                      val ? 'Safe Mode enabled: allowlist enforced.' : 'Safe Mode disabled.',
                      val ? 'emerald' : 'info'
                    );
                  }}
                  label="Safe Mode"
                />
              </div>
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
                <Input
                  type="number"
                  label="Daily Spending Limit (USD — Simulated Policy)"
                  value={settings.dailySpendingLimitUsd}
                  onChange={(e) =>
                    updateSettings({ dailySpendingLimitUsd: Math.max(0, Number(e.target.value)) })
                  }
                />
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Default Vault Withdrawal Delay
                  </label>
                  <select
                    value={settings.defaultWithdrawalDelayHours}
                    onChange={(e) => {
                      updateSettings({ defaultWithdrawalDelayHours: Number(e.target.value) });
                      notify('Default vault withdrawal delay updated.', 'info');
                    }}
                    className="w-full h-10 px-3 rounded-[12px] text-sm bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
                  >
                    <option value={24}>24 hours</option>
                    <option value={48}>48 hours (Recommended)</option>
                    <option value={72}>72 hours</option>
                    <option value={168}>7 days</option>
                  </select>
                </div>
              </div>
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                      Decoy Vault
                    </h2>
                    <Badge tone="demo">Experimental Sim</Badge>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Switches Home to experimental placeholder balances ($418.40 decoy view) with
                    zero real funds. Not production-ready.
                  </p>
                </div>
                <Toggle
                  checked={settings.decoyVaultEnabled}
                  onChange={(val) => {
                    updateSettings({ decoyVaultEnabled: val });
                    notify(
                      val
                        ? 'Experimental Decoy Vault simulation toggled ON (no real funds).'
                        : 'Decoy Vault simulation toggled OFF.',
                      'info'
                    );
                  }}
                  label="Decoy Vault"
                />
              </div>
              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--text-secondary)]">
                  Panic Button (On-chain freeze pending)
                </span>
                <Button
                  size="sm"
                  variant={settings.emergencyFrozen ? 'primary' : 'danger'}
                  icon={<Lock className="w-3.5 h-3.5" />}
                  onClick={() => toggleEmergencyFreeze(!settings.emergencyFrozen)}
                >
                  {settings.emergencyFrozen ? 'Lift Freeze' : 'Emergency Freeze'}
                </Button>
              </div>
            </Card>
          </div>

          {/* Trusted Addresses Allowlist */}
          <Card padding="none" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                  Trusted Addresses (Safe Mode Allowlist)
                </h2>
              </div>
              <Button
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => {
                  setTError('');
                  setTrustedModal(true);
                }}
              >
                Add Address
              </Button>
            </div>
            {trustedAddresses.length === 0 ? (
              <EmptyState
                icon={<Shield className="w-5 h-5" />}
                title="No trusted addresses"
                description="Add known hardware wallets or multisig destinations to enforce Safe Mode."
              />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {trustedAddresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="p-4 sm:px-5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-primary)]">
                        {addr.label}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] font-mono-num truncate">
                        {addr.address}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Trash2 className="w-3.5 h-3.5" />}
                      onClick={() => removeTrustedAddress(addr.id)}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Developer Tools & Network Manifest */}
          <Card padding="none" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                  Developer Tools & Network Manifest
                </h2>
                <p className="text-[11.5px] text-[var(--text-secondary)]">
                  Verified QMS Testnet parameters and local account derivation spec.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                icon={<Download className="w-3.5 h-3.5" />}
                onClick={() => {
                  const manifest = {
                    app: 'Quantiva — QMS Shield',
                    network: QMS_NETWORK_CONFIG.name,
                    chainId: QMS_NETWORK_CONFIG.chainId,
                    chainIdHex: QMS_NETWORK_CONFIG.chainIdHex,
                    rpcUrl: QMS_NETWORK_CONFIG.rpcUrl,
                    wsRpcUrl: QMS_NETWORK_CONFIG.wsRpcUrl,
                    explorerUrl: QMS_NETWORK_CONFIG.explorerUrl,
                    faucetUrl: QMS_NETWORK_CONFIG.faucetUrl,
                    consensus: QMS_NETWORK_CONFIG.consensus,
                    networkFinality: QMS_NETWORK_CONFIG.finalityLabel,
                    derivationPath: "m/44'/60'/0'/0/0",
                    accountSigning: 'ECDSA (secp256k1)',
                    localKeyEncryption: 'AES-256-GCM + PBKDF2-SHA256 (150000 iterations)',
                  };
                  const blob = new Blob([JSON.stringify(manifest, null, 2)], {
                    type: 'application/json',
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'quantiva-qms-testnet-manifest.json';
                  a.click();
                  URL.revokeObjectURL(url);
                  notify('Downloaded QMS Testnet manifest JSON.', 'emerald');
                }}
              >
                Download JSON
              </Button>
            </div>
            <div className="p-4 sm:px-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {[
                { label: 'Chain ID', value: `${QMS_NETWORK_CONFIG.chainId} (${QMS_NETWORK_CONFIG.chainIdHex})` },
                { label: 'RPC URL', value: QMS_NETWORK_CONFIG.rpcUrl },
                { label: 'WebSocket', value: QMS_NETWORK_CONFIG.wsRpcUrl },
                { label: 'Explorer', value: QMS_NETWORK_CONFIG.explorerUrl },
                { label: 'Derivation Path', value: "m/44'/60'/0'/0/0 (BIP-44 EVM)" },
                { label: 'Account Signing', value: 'ECDSA (secp256k1)' },
              ].map((item) => (
                <div key={item.label} className="surface-subtle p-3">
                  <div className="text-[11px] text-[var(--text-muted)]">{item.label}</div>
                  <div className="mt-0.5 font-mono-num text-[11.5px] text-[var(--text-primary)] break-all">
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Transparent Implementation Matrix */}
          <Card padding="none" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                  Implementation Status Matrix
                </h2>
                <p className="text-[11.5px] text-[var(--text-secondary)]">
                  Full transparency on what is genuinely implemented vs. simulated or upcoming.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={resetWalletAndDemo}
              >
                Reset Local Vault
              </Button>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {INTEGRATION_MODULES.map((m) => (
                <div
                  key={m.name}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      {m.name}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">
                      {m.detail}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10.5px] text-[var(--text-muted)]">{m.phase}</span>
                    <Badge
                      tone={
                        m.state === 'implemented'
                          ? 'mint'
                          : m.state === 'simulated'
                          ? 'warn'
                          : 'neutral'
                      }
                    >
                      {m.state === 'implemented'
                        ? 'Implemented'
                        : m.state === 'simulated'
                        ? 'Simulated'
                        : 'Upcoming'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* 5. SECURITY ACTIVITY TIMELINE */}
      {securitySubTab === 'activity' && (
        <Card padding="none" className="overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Security Activity Timeline
            </h2>
            <select
              value={activityFilter}
              onChange={(e) => setActivityFilter(e.target.value)}
              className="h-8 px-2.5 rounded-[9px] text-xs bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
            >
              <option value="all">All events</option>
              <option value="wallet">Wallet</option>
              <option value="vault">Vault</option>
              <option value="guardian">Guardian</option>
              <option value="dapp">DApps</option>
              <option value="recovery">Recovery</option>
              <option value="security">Security</option>
            </select>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {filteredActivity.map((ev) => (
              <div key={ev.id} className="p-4 sm:px-5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 shrink-0">
                    {ev.status === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 text-[#16A878]" />
                    ) : ev.status === 'danger' ? (
                      <ShieldAlert className="w-4 h-4 text-[var(--danger-text)]" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[var(--warn-text)]" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {ev.title}
                      </span>
                      <Badge tone={ev.mode === 'implemented' ? 'mint' : 'demo'}>
                        {ev.mode === 'implemented' ? 'Implemented' : 'Simulated'}
                      </Badge>
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5">{ev.detail}</div>
                  </div>
                </div>
                <span className="text-[11px] text-[var(--text-muted)] whitespace-nowrap shrink-0">
                  {new Date(ev.timestamp).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Add Guardian Modal */}
      <Modal
        open={guardianModal}
        onClose={() => setGuardianModal(false)}
        title="Add Trusted Guardian"
        subtitle="Creates a pending guardian entry in this local preview policy."
      >
        <form onSubmit={handleAddGuardian} className="space-y-3.5">
          <Input
            label="Guardian Name"
            placeholder="e.g. Hardware Backup Key or Family Member"
            value={gName}
            onChange={(e) => setGName(e.target.value)}
            required
          />
          <Input
            label="Role"
            value={gRole}
            onChange={(e) => setGRole(e.target.value)}
          />
          <Input
            label="Identifier (Email / Device Label)"
            placeholder="e.g. backup@domain.com or YubiKey ••82B1"
            value={gIdentifier}
            onChange={(e) => setGIdentifier(e.target.value)}
            required
          />
          <div className="flex gap-2.5 pt-1">
            <Button type="button" variant="secondary" onClick={() => setGuardianModal(false)}>
              Cancel
            </Button>
            <Button type="submit" fullWidth>
              Invite Guardian (Demo)
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Trusted Address Modal */}
      <Modal
        open={trustedModal}
        onClose={() => setTrustedModal(false)}
        title="Add Trusted Address"
        subtitle="Addresses here are permitted when Safe Mode is enabled."
      >
        <form onSubmit={handleAddTrusted} className="space-y-3.5">
          <Input
            label="Label"
            placeholder="e.g. Ledger Cold Wallet"
            value={tLabel}
            onChange={(e) => setTLabel(e.target.value)}
          />
          <Input
            label="0x Address"
            placeholder="0x..."
            value={tAddress}
            onChange={(e) => {
              setTAddress(e.target.value);
              setTError('');
            }}
            error={tError}
            className="font-mono-num"
          />
          <div className="flex gap-2.5 pt-1">
            <Button type="button" variant="secondary" onClick={() => setTrustedModal(false)}>
              Cancel
            </Button>
            <Button type="submit" fullWidth>
              Save Trusted Address
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
