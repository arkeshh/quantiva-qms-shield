import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  XCircle,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import type { VaultLock } from '../types/wallet';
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

export const VaultPage: React.FC = () => {
  const {
    tokens,
    vaultLocks,
    totalSpendingUsd,
    totalVaultUsd,
    settings,
    lockFundsInVault,
    initiateVaultWithdrawal,
    cancelVaultWithdrawal,
    approveGuardianForVault,
    releaseVaultFunds,
    toggleEmergencyFreeze,
    activity,
  } = useWallet();

  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [freezeModalOpen, setFreezeModalOpen] = useState(false);

  // Form state for locking funds
  const [tokenSymbol, setTokenSymbol] = useState('QMS');
  const [amountInput, setAmountInput] = useState('');
  const [durationDays, setDurationDays] = useState(30);
  const [delayHours, setDelayHours] = useState(settings.defaultWithdrawalDelayHours);
  const [requireGuardian, setRequireGuardian] = useState(true);
  const [note, setNote] = useState('');
  const [ackLockTerms, setAckLockTerms] = useState(false);
  const [formError, setFormError] = useState('');

  const selectedToken = tokens.find((t) => t.symbol === tokenSymbol) ?? tokens[0];
  const vaultActivity = activity.filter((e) => e.category === 'vault' || e.category === 'security');

  const handleConfirmLock = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountInput);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setFormError('Enter a valid amount greater than zero.');
      return;
    }
    if (numeric > selectedToken.spending) {
      setFormError(
        `Amount exceeds your available spending balance (${selectedToken.spending} ${selectedToken.symbol}).`
      );
      return;
    }
    if (!ackLockTerms) {
      setFormError('Please acknowledge the lock duration and withdrawal delay terms.');
      return;
    }
    lockFundsInVault({
      tokenSymbol,
      amount: numeric,
      lockDurationDays: durationDays,
      withdrawalDelayHours: delayHours,
      requireGuardianApproval: requireGuardian,
      note: note.trim() || undefined,
    });
    setAmountInput('');
    setNote('');
    setAckLockTerms(false);
    setFormError('');
    setLockModalOpen(false);
  };

  const renderStatusBadge = (status: VaultLock['status']) => {
    switch (status) {
      case 'locked':
        return (
          <Badge tone="mint" icon={<Lock className="w-3 h-3" />}>
            Locked
          </Badge>
        );
      case 'withdrawal_pending':
        return (
          <Badge tone="warn" icon={<Clock className="w-3 h-3" />}>
            Delay Active
          </Badge>
        );
      case 'frozen':
        return (
          <Badge tone="danger" icon={<ShieldAlert className="w-3 h-3" />}>
            Frozen
          </Badge>
        );
      case 'released':
        return (
          <Badge tone="neutral" icon={<Unlock className="w-3 h-3" />}>
            Released
          </Badge>
        );
      default:
        return <Badge tone="neutral">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 animate-fade-in">
      <SectionHeader
        title="Protected Vault"
        description="Separate long-term reserves from daily spending funds with time-locks, withdrawal delays, guardian approvals, and emergency freeze."
        badge={<Badge tone="neutral">Local preview</Badge>}
        action={
          <>
            <Button
              variant={settings.emergencyFrozen ? 'primary' : 'danger'}
              size="sm"
              icon={<ShieldAlert className="w-4 h-4" />}
              onClick={() => setFreezeModalOpen(true)}
            >
              {settings.emergencyFrozen ? 'Lift Freeze' : 'Emergency Freeze'}
            </Button>
            <Button
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setFormError('');
                setLockModalOpen(true);
              }}
              disabled={settings.emergencyFrozen}
            >
              Lock Funds
            </Button>
          </>
        }
      />

      {/* Honest Local Preview Disclosure */}
      <NoticeBanner tone="warn" title="Local State Simulation — Not On-Chain Enforcement">
        Time-locks, withdrawal cooling-off delays, cancellation, guardian co-approvals, and vault
        freezes below run strictly in <strong>local browser state</strong> to preview the intended
        Protected Vault workflow. No <code>ProtectedVault.sol</code> smart contract is deployed on
        QMS Testnet (Chain ID 19480) yet.
      </NoticeBanner>

      {/* Separate Balances Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <span className="text-[11.5px] uppercase tracking-[0.06em] text-[var(--accent-text)] font-medium inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" /> Protected Vault Balance
          </span>
          <div className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tabular-nums">
            ${totalVaultUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {vaultLocks.filter((l) => l.status !== 'released').length} active protection vaults
          </p>
        </Card>

        <Card>
          <span className="text-[11.5px] uppercase tracking-[0.06em] text-[var(--text-secondary)] font-medium">
            Available Spending Balance
          </span>
          <div className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tabular-nums">
            ${totalSpendingUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Accessible immediately for transfers and DApps
          </p>
        </Card>

        <Card>
          <span className="text-[11.5px] uppercase tracking-[0.06em] text-[var(--text-secondary)] font-medium">
            Protection Policy
          </span>
          <div className="mt-2 font-display text-lg font-bold text-[var(--text-primary)]">
            {settings.defaultWithdrawalDelayHours}h Default Delay
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Cancel any unauthorized withdrawal before the delay expires.
          </p>
        </Card>
      </div>

      {/* Vault Locks List */}
      <Card padding="none" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Vault Locks & Withdrawal Queue
            </h2>
            <p className="text-[11.5px] text-[var(--text-secondary)]">
              On-chain enforcement pending QMS smart-contract deployment.
            </p>
          </div>
        </div>

        {vaultLocks.length === 0 ? (
          <EmptyState
            icon={<Lock className="w-5 h-5" />}
            title="No funds locked yet"
            description="Move assets from your spending balance into a time-locked Protected Vault to add withdrawal delays."
            action={
              <Button size="sm" onClick={() => setLockModalOpen(true)}>
                Create First Lock
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {vaultLocks.map((lock) => {
              const token = tokens.find((t) => t.symbol === lock.tokenSymbol);
              const usdVal = lock.amount * (token?.priceUsd ?? 0);
              const unlockDate = new Date(lock.unlockEligibleAt).toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              });

              return (
                <div
                  key={lock.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-bold text-[var(--text-primary)] tabular-nums">
                        {lock.amount.toLocaleString()} {lock.tokenSymbol}
                      </span>
                      <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                        (${usdVal.toLocaleString(undefined, { maximumFractionDigits: 2 })})
                      </span>
                      {renderStatusBadge(lock.status)}
                      {lock.requireGuardianApproval && lock.status !== 'released' && (
                        <Badge tone="emerald" icon={<ShieldCheck className="w-3 h-3" />}>
                          Guardian Required
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] flex flex-wrap gap-x-4 gap-y-1">
                      <span>{lock.lockDurationDays}-day lock · Eligible {unlockDate}</span>
                      <span>{lock.withdrawalDelayHours}h exit delay</span>
                      {lock.note && <span className="text-[var(--text-muted)]">{lock.note}</span>}
                    </div>
                    {lock.status === 'withdrawal_pending' && (
                      <NoticeBanner tone="warn" className="mt-2 py-2">
                        Cooling-off delay active (demo).{' '}
                        {lock.requireGuardianApproval && !lock.guardianApproved
                          ? 'Waiting for guardian approval before release.'
                          : 'You may cancel this withdrawal at any time before expiry.'}
                      </NoticeBanner>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {lock.status === 'locked' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => initiateVaultWithdrawal(lock.id)}
                      >
                        Request Withdrawal
                      </Button>
                    )}

                    {lock.status === 'withdrawal_pending' && (
                      <>
                        {lock.requireGuardianApproval && !lock.guardianApproved && (
                          <Button
                            size="sm"
                            variant="outline"
                            icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                            onClick={() => approveGuardianForVault(lock.id)}
                          >
                            Simulate Guardian Approve
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="danger"
                          icon={<XCircle className="w-3.5 h-3.5" />}
                          onClick={() => cancelVaultWithdrawal(lock.id)}
                        >
                          Cancel Withdrawal
                        </Button>
                        {(!lock.requireGuardianApproval || lock.guardianApproved) && (
                          <Button
                            size="sm"
                            onClick={() => releaseVaultFunds(lock.id)}
                          >
                            Complete Release (Demo)
                          </Button>
                        )}
                      </>
                    )}

                    {lock.status === 'frozen' && (
                      <Badge tone="danger">Blocked by Freeze</Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Vault Activity History */}
      <Card padding="none" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)]">
          <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
            Vault Activity History
          </h2>
        </div>
        <div className="divide-y divide-[var(--border-subtle)]">
          {vaultActivity.slice(0, 5).map((ev) => (
            <div key={ev.id} className="px-5 py-3 flex items-start justify-between gap-3 text-xs">
              <div>
                <div className="font-semibold text-[var(--text-primary)]">{ev.title}</div>
                <div className="text-[var(--text-secondary)] mt-0.5">{ev.detail}</div>
              </div>
              <span className="text-[var(--text-muted)] whitespace-nowrap shrink-0">
                {new Date(ev.timestamp).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* Lock Funds Modal */}
      <Modal
        open={lockModalOpen}
        onClose={() => setLockModalOpen(false)}
        title="Move Funds to Protected Vault"
        subtitle="Review lock duration and exit conditions carefully before confirming."
      >
        <form onSubmit={handleConfirmLock} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Token
              </label>
              <select
                value={tokenSymbol}
                onChange={(e) => setTokenSymbol(e.target.value)}
                className="w-full h-10 px-3 rounded-[12px] text-sm bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
              >
                {tokens.map((t) => (
                  <option key={t.symbol} value={t.symbol}>
                    {t.symbol} — {t.spending} avail
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="Amount"
              type="number"
              step="any"
              placeholder={`Max ${selectedToken.spending}`}
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                setFormError('');
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Lock Duration
              </label>
              <select
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-[12px] text-sm bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
              >
                <option value={7}>7 days</option>
                <option value={30}>30 days</option>
                <option value={90}>90 days</option>
                <option value={180}>180 days</option>
                <option value={365}>365 days</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Withdrawal Delay
              </label>
              <select
                value={delayHours}
                onChange={(e) => setDelayHours(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-[12px] text-sm bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
              >
                <option value={24}>24 hours</option>
                <option value={48}>48 hours (Recommended)</option>
                <option value={72}>72 hours</option>
                <option value={168}>7 days</option>
              </select>
            </div>
          </div>

          <div className="surface-subtle p-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                Require guardian approval
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                A configured guardian must co-approve withdrawals before release.
              </div>
            </div>
            <Toggle
              checked={requireGuardian}
              onChange={setRequireGuardian}
              label="Require guardian approval"
            />
          </div>

          <Input
            label="Label (optional)"
            placeholder="e.g. Long-term treasury reserve"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          <NoticeBanner tone="info" title="Lock Conditions Summary">
            Funds locked for <strong>{durationDays} days</strong> require a{' '}
            <strong>{delayHours}-hour withdrawal delay</strong> before returning to your spending
            balance
            {requireGuardian ? ' plus guardian co-approval' : ''}. You can cancel pending
            withdrawals during the delay window. (Simulated locally in this preview.)
          </NoticeBanner>

          <label className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={ackLockTerms}
              onChange={(e) => setAckLockTerms(e.target.checked)}
              className="mt-0.5 accent-[#22D3EE]"
            />
            <span>I understand these lock duration and withdrawal delay conditions.</span>
          </label>

          {formError && <p className="text-xs text-[var(--danger-text)]">{formError}</p>}

          <div className="flex gap-2.5 pt-1">
            <Button type="button" variant="secondary" onClick={() => setLockModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" fullWidth>
              Confirm Vault Lock (Demo)
            </Button>
          </div>
        </form>
      </Modal>

      {/* Emergency Freeze Confirmation Modal */}
      <Modal
        open={freezeModalOpen}
        onClose={() => setFreezeModalOpen(false)}
        title={settings.emergencyFrozen ? 'Lift Emergency Freeze' : 'Activate Emergency Freeze'}
        subtitle="Simulated smart-account safety control."
      >
        <div className="space-y-4">
          <NoticeBanner tone={settings.emergencyFrozen ? 'info' : 'danger'}>
            {settings.emergencyFrozen
              ? 'Lifting the freeze restores normal simulated spending and vault withdrawal workflows.'
              : 'Activating emergency freeze pauses all outgoing demo transfers and freezes queued vault withdrawals. True on-chain freezing requires verified QMS smart-account deployment.'}
          </NoticeBanner>
          <div className="flex gap-2.5">
            <Button variant="secondary" onClick={() => setFreezeModalOpen(false)}>
              Cancel
            </Button>
            <Button
              fullWidth
              variant={settings.emergencyFrozen ? 'primary' : 'danger'}
              onClick={() => {
                toggleEmergencyFreeze(!settings.emergencyFrozen);
                setFreezeModalOpen(false);
              }}
            >
              {settings.emergencyFrozen ? 'Confirm Lift Freeze' : 'Confirm Emergency Freeze'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
