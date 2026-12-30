import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlink,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { evaluateTargetReputation, type ReputationAssessment } from '../lib/reputation';
import { readErc20Allowance, type LiveAllowanceResult } from '../lib/network';
import { shortenAddress } from '../lib/crypto';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  NoticeBanner,
  SectionHeader,
} from '../components/ui';

export const ExplorePage: React.FC = () => {
  const { dapps, approvals, disconnectDApp, toggleDAppTrusted, revokeApproval, vaultRecord, liveQms } =
    useWallet();
  const [checkerQuery, setCheckerQuery] = useState('');
  const [checkerResult, setCheckerResult] = useState<ReputationAssessment | null>(null);
  const [showRevoked, setShowRevoked] = useState(false);

  // Real live ERC-20 allowance(owner, spender) inspector
  const [allowToken, setAllowToken] = useState('');
  const [allowSpender, setAllowSpender] = useState('');
  const [allowLoading, setAllowLoading] = useState(false);
  const [allowError, setAllowError] = useState('');
  const [allowResult, setAllowResult] = useState<LiveAllowanceResult | null>(null);

  const visibleApprovals = approvals.filter((a) => (showRevoked ? true : a.status === 'active'));

  const handleCheckReputation = (e: React.FormEvent) => {
    e.preventDefault();
    setCheckerResult(evaluateTargetReputation(checkerQuery, liveQms.chainId));
  };

  const handleReadAllowance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultRecord) {
      setAllowError('Open or create a wallet to inspect live allowances.');
      return;
    }
    setAllowError('');
    setAllowResult(null);
    setAllowLoading(true);
    try {
      const res = await readErc20Allowance(allowToken, vaultRecord.displayAddress, allowSpender);
      setAllowResult(res);
    } catch (err) {
      setAllowError(err instanceof Error ? err.message : 'Unable to read ERC-20 allowance.');
    } finally {
      setAllowLoading(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 animate-fade-in">
      <SectionHeader
        title="DApp Security Center"
        description="Inspect connected websites, check contract reputation, manage trusted apps, and revoke risky token approvals."
        badge={<Badge tone="neutral">Local list</Badge>}
      />

      {/* Core Concept Distinction */}
      <NoticeBanner
        tone="info"
        title="Connection ≠ Signature ≠ Token Approval"
        icon={<ShieldCheck className="w-4 h-4 text-[#22D3EE]" />}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-1.5">
          <div>
            <strong className="text-[var(--text-primary)]">1. Connecting</strong> only shares your
            public address so a site can display balances.
          </div>
          <div>
            <strong className="text-[var(--text-primary)]">2. Signing</strong> authorizes a message
            or transaction you must inspect first.
          </div>
          <div>
            <strong className="text-[var(--text-primary)]">3. Token Approval</strong> grants a
            contract permission to move tokens until revoked.
          </div>
        </div>
      </NoticeBanner>

      {/* Website & Contract Reputation Checker */}
      <Card>
        <div className="flex items-center gap-2 mb-3">
          <Search className="w-4 h-4 text-[#22D3EE]" />
          <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
            Website & Contract Reputation Check
          </h2>
        </div>
        <form onSubmit={handleCheckReputation} className="flex flex-col sm:flex-row gap-2.5">
          <Input
            placeholder="Enter domain or 0x contract (try: qms-claim-bonus.example)"
            value={checkerQuery}
            onChange={(e) => setCheckerQuery(e.target.value)}
            className="font-mono-num text-xs"
          />
          <Button type="submit" className="shrink-0">
            Check Reputation
          </Button>
        </form>
        {checkerResult && (
          <div className="mt-3 space-y-2.5">
            <NoticeBanner
              tone={
                checkerResult.overall === 'flagged' || checkerResult.overall === 'invalid'
                  ? 'danger'
                  : checkerResult.overall === 'verified_sample'
                  ? 'emerald'
                  : 'warn'
              }
              title={checkerResult.title}
            >
              {checkerResult.summary}
            </NoticeBanner>
            {checkerResult.signals.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {checkerResult.signals.map((sig) => (
                  <div
                    key={sig.id}
                    className="surface-subtle px-3 py-2 flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--text-primary)]">{sig.label}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] break-all">
                        {sig.detail}
                      </div>
                    </div>
                    <Badge
                      tone={
                        sig.status === 'pass'
                          ? 'emerald'
                          : sig.status === 'fail'
                          ? 'danger'
                          : sig.status === 'warn'
                          ? 'warn'
                          : 'neutral'
                      }
                    >
                      {sig.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Live On-Chain ERC-20 Allowance Inspector */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Live ERC-20 Allowance Inspector
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Calls <code>allowance(owner, spender)</code> directly on QMS Testnet (Chain ID 19480).
              Read-only — on-chain revocation (<code>approve(spender, 0)</code>) is not yet implemented.
            </p>
          </div>
          <Badge tone="emerald">Live RPC</Badge>
        </div>

        <form onSubmit={handleReadAllowance} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-5">
            <Input
              placeholder="ERC-20 Token Address (0x...)"
              value={allowToken}
              onChange={(e) => {
                setAllowToken(e.target.value);
                setAllowError('');
              }}
              className="font-mono-num text-xs"
            />
          </div>
          <div className="md:col-span-5">
            <Input
              placeholder="Spender Contract Address (0x...)"
              value={allowSpender}
              onChange={(e) => {
                setAllowSpender(e.target.value);
                setAllowError('');
              }}
              className="font-mono-num text-xs"
            />
          </div>
          <div className="md:col-span-2">
            <Button type="submit" fullWidth loading={allowLoading} className="h-10">
              Inspect
            </Button>
          </div>
        </form>

        {allowError && <NoticeBanner tone="danger">{allowError}</NoticeBanner>}
        {allowResult && (
          <div className="surface-subtle p-3.5 text-xs space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text-primary)]">
                {allowResult.symbol} Allowance
              </span>
              <Badge tone={allowResult.isUnlimited ? 'danger' : 'emerald'}>
                {allowResult.allowanceFormatted}
              </Badge>
            </div>
            <div className="font-mono-num text-[11px] text-[var(--text-secondary)] break-all">
              Token: {allowResult.tokenAddress} · Spender: {allowResult.spenderAddress}
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              Source: live_rpc · Checked {new Date(allowResult.checkedAt).toLocaleTimeString()} · Raw:{' '}
              {allowResult.allowanceRaw}
            </div>
          </div>
        )}
      </Card>

      {/* Token Approvals Manager */}
      <Card padding="none" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Sample Token Approvals (Simulated State)
            </h2>
            <p className="text-[11.5px] text-[var(--text-secondary)]">
              Local UI demonstration only — clicking Revoke here updates React state and does NOT
              send an on-chain <code>approve(spender, 0)</code> transaction.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={showRevoked}
              onChange={(e) => setShowRevoked(e.target.checked)}
              className="accent-[#22D3EE]"
            />
            Show revoked
          </label>
        </div>

        {visibleApprovals.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="w-5 h-5 text-[#22D3EE]" />}
            title="No active token approvals"
            description="Your spending balance currently has no open allowances in this preview."
          />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {visibleApprovals.map((ap) => (
              <div
                key={ap.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-[var(--text-primary)]">
                      {ap.spenderName}
                    </span>
                    <Badge tone="neutral">{ap.tokenSymbol}</Badge>
                    {ap.allowance === 'unlimited' ? (
                      <Badge tone="danger" icon={<ShieldAlert className="w-3 h-3" />}>
                        Unlimited Allowance
                      </Badge>
                    ) : (
                      <Badge tone={ap.riskLevel === 'caution' ? 'warn' : 'mint'}>
                        Up to {ap.allowance.toLocaleString()} {ap.tokenSymbol}
                      </Badge>
                    )}
                    {ap.status === 'revoked' && <Badge tone="neutral">Revoked</Badge>}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] font-mono-num flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>{shortenAddress(ap.spenderAddress, 8, 6)}</span>
                    <span className="font-sans">
                      {ap.contractVerified ? 'Sample Verified' : 'Unverified Contract'}
                    </span>
                    <span className="font-sans">Granted {ap.grantedAt}</span>
                  </div>
                </div>

                {ap.status === 'active' && (
                  <Button
                    size="sm"
                    variant={ap.allowance === 'unlimited' ? 'danger' : 'outline'}
                    icon={<Trash2 className="w-3.5 h-3.5" />}
                    onClick={() => revokeApproval(ap.id)}
                  >
                    Simulate Revoke
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Connected DApps */}
      <Card padding="none" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div>
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Connected DApps
            </h2>
            <p className="text-[11.5px] text-[var(--text-secondary)]">
              Disconnecting removes the site session only — always revoke risky approvals above.
            </p>
          </div>
          <Badge tone="neutral">{dapps.length} connected</Badge>
        </div>

        {dapps.length === 0 ? (
          <EmptyState
            icon={<Globe className="w-5 h-5" />}
            title="No connected DApps"
            description="No external sites hold an active preview session."
          />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {dapps.map((dapp) => (
              <div
                key={dapp.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-[var(--text-primary)]">
                      {dapp.name}
                    </span>
                    <Badge
                      tone={
                        dapp.reputation === 'verified'
                          ? 'mint'
                          : dapp.reputation === 'caution'
                          ? 'warn'
                          : 'danger'
                      }
                      icon={
                        dapp.reputation === 'suspicious' ? (
                          <AlertTriangle className="w-3 h-3" />
                        ) : undefined
                      }
                    >
                      {dapp.reputation === 'verified'
                        ? 'Verified Sample'
                        : dapp.reputation === 'caution'
                        ? 'Caution'
                        : 'Suspicious'}
                    </Badge>
                    {dapp.trusted && <Badge tone="emerald">Trusted</Badge>}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <span className="inline-flex items-center gap-1 font-mono-num">
                      <ExternalLink className="w-3 h-3" /> {dapp.domain}
                    </span>
                    <span>Contract {shortenAddress(dapp.contractAddress, 6, 4)}</span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">{dapp.reputationSummary}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {dapp.reputation !== 'suspicious' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => toggleDAppTrusted(dapp.id)}
                    >
                      {dapp.trusted ? 'Remove Trust' : 'Mark Trusted'}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant={dapp.reputation === 'suspicious' ? 'danger' : 'outline'}
                    icon={<Unlink className="w-3.5 h-3.5" />}
                    onClick={() => disconnectDApp(dapp.id)}
                  >
                    Disconnect
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
