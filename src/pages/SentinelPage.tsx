import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  Globe,
  KeyRound,
  Lock,
  Plus,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { isValidAddressFormat } from '../lib/crypto';
import { ExplorePage } from './ExplorePage';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  NoticeBanner,
  SectionHeader,
  Toggle,
} from '../components/ui';

// Tab state now lives in WalletContext (sentinelTab) for cross-route deep links

export const SentinelPage: React.FC = () => {
  const {
    sentinelTab: tab,
    setSentinelTab: setTab,
    alerts,
    updateAlertStatus,
    settings,
    updateSettings,
    toggleEmergencyFreeze,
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
    notify,
  } = useWallet();

  const [guardianModal, setGuardianModal] = useState(false);
  const [gName, setGName] = useState('');
  const [gRole, setGRole] = useState('Trusted Contact');
  const [gIdentifier, setGIdentifier] = useState('');

  const [trustedModal, setTrustedModal] = useState(false);
  const [tLabel, setTLabel] = useState('');
  const [tAddress, setTAddress] = useState('');
  const [tError, setTError] = useState('');
  const [activityFilter, setActivityFilter] = useState('all');

  const filteredActivity =
    activityFilter === 'all' ? activity : activity.filter((e) => e.category === activityFilter);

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
      setTError('Enter a label.');
      return;
    }
    if (!isValidAddressFormat(tAddress)) {
      setTError('Enter a valid 42-character 0x address.');
      return;
    }
    addTrustedAddress(tLabel.trim(), tAddress.trim(), 'QMS / EVM Compatible');
    setTLabel('');
    setTAddress('');
    setTError('');
    setTrustedModal(false);
  };

  return (
    <div className="space-y-5 sm:space-y-6 animate-fade-in">
      <SectionHeader
        title="Sentinel"
        description="Monitoring alerts, DApp permissions, token approvals, Safe Mode allowlists, and recovery policies."
        badge={<Badge tone="neutral">Local policy preview</Badge>}
      />

      <div className="flex flex-wrap gap-1.5 pb-1">
        {(
          [
            { id: 'alerts', label: 'Alerts & Monitoring', icon: ShieldAlert },
            { id: 'dapps', label: 'DApps & Approvals', icon: Globe },
            { id: 'policies', label: 'Safe Mode & Recovery', icon: Shield },
            { id: 'timeline', label: 'Timeline', icon: Activity },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-xs font-semibold border cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--accent-cyan-soft)] text-[var(--accent-cyan-text)] border-[var(--accent-cyan)]/30'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          );
        })}
      </div>

      {tab === 'alerts' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="md:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-[10px] bg-[var(--accent-cyan-soft)] border border-[var(--accent-cyan)]/25 flex items-center justify-center text-[var(--accent-cyan)] shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                      Monitoring Scope
                    </h2>
                    <Badge tone="demo">Sample telemetry</Badge>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                    Cannot detect every zero-day exploit or phishing attempt. Sample alerts below
                    demonstrate triage until live threat feeds connect.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-xs text-[var(--text-secondary)]">Auto-Freeze</span>
                <Toggle
                  checked={settings.guardianAutoFreeze}
                  onChange={(val) => {
                    updateSettings({ guardianAutoFreeze: val });
                    notify(`Auto-freeze rule ${val ? 'enabled' : 'disabled'} (local).`, 'info');
                  }}
                  label="Auto freeze rule"
                />
              </div>
            </Card>

            <Card className="flex flex-col justify-center">
              <div className="text-xs text-[var(--text-secondary)]">Emergency Freeze</div>
              <Button
                variant={settings.emergencyFrozen ? 'primary' : 'danger'}
                className="mt-2.5"
                icon={<Lock className="w-4 h-4" />}
                onClick={() => toggleEmergencyFreeze(!settings.emergencyFrozen)}
              >
                {settings.emergencyFrozen ? 'Lift Freeze' : 'Freeze Wallet'}
              </Button>
            </Card>
          </div>

          <Card padding="none" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                Alert Queue
              </h3>
              <Badge tone="neutral">
                {alerts.filter((a) => a.status === 'active').length} active
              </Badge>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {alerts.map((alert) => (
                <div key={alert.id} className="p-5 space-y-2">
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
                        {alert.severity}
                      </Badge>
                      <span className="font-semibold text-sm text-[var(--text-primary)]">
                        {alert.title}
                      </span>
                    </div>
                    <Badge tone={alert.status === 'active' ? 'warn' : 'emerald'}>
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

      {tab === 'dapps' && <ExplorePage />}

      {tab === 'policies' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                    Safe Mode Allowlist
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Restrict outgoing transfers to saved trusted addresses only.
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[var(--border-subtle)]">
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
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Default Vault Delay
                  </label>
                  <select
                    value={settings.defaultWithdrawalDelayHours}
                    onChange={(e) =>
                      updateSettings({ defaultWithdrawalDelayHours: Number(e.target.value) })
                    }
                    className="w-full h-10 px-3 rounded-[10px] text-sm bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
                  >
                    <option value={24}>24 hours</option>
                    <option value={48}>48 hours</option>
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
                      Decoy Vault View
                    </h2>
                    <Badge tone="demo">Experimental</Badge>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Placeholder balance mode in Wallet Overview with zero real funds.
                  </p>
                </div>
                <Toggle
                  checked={settings.decoyVaultEnabled}
                  onChange={(val) => updateSettings({ decoyVaultEnabled: val })}
                  label="Decoy Vault"
                />
              </div>
              <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap gap-2">
                {!vaultRecord?.recoveryBackedUp && (
                  <Button size="sm" onClick={markRecoveryBackedUp}>
                    Confirm Phrase Backup
                  </Button>
                )}
                {vaultRecord && (
                  <Button
                    size="sm"
                    variant="outline"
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
                      notify('Encrypted backup exported.', 'emerald');
                    }}
                  >
                    Export Backup (.json)
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<KeyRound className="w-3.5 h-3.5" />}
                  onClick={() => triggerRecoveryRequest('2-of-3 Guardians')}
                >
                  Test Recovery
                </Button>
              </div>
            </Card>
          </div>

          <Card padding="none" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
              <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                Trusted Addresses / Contacts
              </h2>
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
                description="Add known destination addresses for Safe Mode."
              />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {trustedAddresses.map((addr) => (
                  <div key={addr.id} className="p-4 sm:px-5 flex items-center justify-between gap-3">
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card padding="none" className="overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                  Guardians (Preview)
                </h2>
                <Button size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setGuardianModal(true)}>
                  Add
                </Button>
              </div>
              <div className="divide-y divide-[var(--border-subtle)]">
                {guardians.map((g) => (
                  <div key={g.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <UserCheck className="w-4 h-4 text-[var(--accent-cyan)] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--text-primary)]">
                          {g.name}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] truncate">
                          {g.role} · {g.identifier}
                        </div>
                      </div>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => removeGuardian(g.id)}>
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            </Card>

            <Card padding="none" className="overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-subtle)]">
                <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                  Device Sessions (Preview)
                </h2>
              </div>
              <div className="divide-y divide-[var(--border-subtle)]">
                {sessions.map((s) => (
                  <div key={s.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Smartphone className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold text-[var(--text-primary)]">
                            {s.deviceName}
                          </span>
                          {s.current && <Badge tone="cyan">Current</Badge>}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] truncate">
                          {s.authType} · {s.lastActive}
                        </div>
                      </div>
                    </div>
                    {!s.current && (
                      <Button size="sm" variant="outline" onClick={() => revokeSession(s.id)}>
                        Revoke
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'timeline' && (
        <Card padding="none" className="overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Security Activity Log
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
                  {ev.status === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] mt-0.5 shrink-0" />
                  ) : ev.status === 'danger' ? (
                    <ShieldAlert className="w-4 h-4 text-[var(--danger-text)] mt-0.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-[var(--warn-text)] mt-0.5 shrink-0" />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {ev.title}
                      </span>
                      <Badge tone={ev.mode === 'implemented' ? 'emerald' : 'demo'}>
                        {ev.mode === 'implemented' ? 'Live' : 'Local'}
                      </Badge>
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5">{ev.detail}</div>
                  </div>
                </div>
                <span className="text-[11px] font-mono-num text-[var(--text-muted)] whitespace-nowrap shrink-0">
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

      <Modal open={guardianModal} onClose={() => setGuardianModal(false)} title="Add Guardian">
        <form onSubmit={handleAddGuardian} className="space-y-3.5">
          <Input label="Name" value={gName} onChange={(e) => setGName(e.target.value)} required />
          <Input label="Role" value={gRole} onChange={(e) => setGRole(e.target.value)} />
          <Input
            label="Identifier"
            placeholder="Email or hardware key label"
            value={gIdentifier}
            onChange={(e) => setGIdentifier(e.target.value)}
            required
          />
          <NoticeBanner tone="info">Stored locally in preview policy.</NoticeBanner>
          <div className="flex gap-2.5">
            <Button type="button" variant="secondary" onClick={() => setGuardianModal(false)}>
              Cancel
            </Button>
            <Button type="submit" fullWidth>
              Save Guardian
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={trustedModal} onClose={() => setTrustedModal(false)} title="Add Trusted Address">
        <form onSubmit={handleAddTrusted} className="space-y-3.5">
          <Input label="Label" value={tLabel} onChange={(e) => setTLabel(e.target.value)} />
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
          <div className="flex gap-2.5">
            <Button type="button" variant="secondary" onClick={() => setTrustedModal(false)}>
              Cancel
            </Button>
            <Button type="submit" fullWidth>
              Save Address
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
