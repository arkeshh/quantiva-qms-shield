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
import { KNOWN_CONTRACT_ADDRESSES, KNOWN_SCAM_ADDRESSES } from '../data/demoData';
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
  const { dapps, approvals, disconnectDApp, toggleDAppTrusted, revokeApproval } = useWallet();
  const [checkerQuery, setCheckerQuery] = useState('');
  const [checkerResult, setCheckerResult] = useState<{
    status: 'verified' | 'flagged' | 'unknown';
    title: string;
    detail: string;
  } | null>(null);
  const [showRevoked, setShowRevoked] = useState(false);

  const visibleApprovals = approvals.filter((a) => (showRevoked ? true : a.status === 'active'));

  const handleCheckReputation = (e: React.FormEvent) => {
    e.preventDefault();
    const q = checkerQuery.trim().toLowerCase();
    if (!q) return;

    if (KNOWN_SCAM_ADDRESSES.has(q) || q.includes('claim-bonus') || q.includes('airdrop-free')) {
      setCheckerResult({
        status: 'flagged',
        title: 'Flagged in sample threat dataset',
        detail:
          'This domain or contract matches a known demo warning entry. Avoid connecting or granting token approvals.',
      });
    } else if (
      KNOWN_CONTRACT_ADDRESSES[q]?.verified ||
      q.includes('stake.qms-preview.local')
    ) {
      setCheckerResult({
        status: 'verified',
        title: 'Verified sample entry',
        detail:
          'Matches a sample verified protocol in the local preview registry. Always double-check live URLs before mainnet use.',
      });
    } else {
      setCheckerResult({
        status: 'unknown',
        title: 'Not found in local preview registry',
        detail:
          'Unknown does NOT mean safe. Live domain reputation and contract audit feeds are not yet connected.',
      });
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 animate-fade-in">
      <SectionHeader
        title="DApp Security Center"
        description="Inspect connected websites, check contract reputation, manage trusted apps, and revoke risky token approvals."
        badge={<Badge tone="demo">Preview Registry</Badge>}
      />

      {/* Core Concept Distinction */}
      <NoticeBanner
        tone="info"
        title="Connection ≠ Signature ≠ Token Approval"
        icon={<ShieldCheck className="w-4 h-4 text-[#16A878]" />}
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
          <Search className="w-4 h-4 text-[#16A878]" />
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
          <NoticeBanner
            className="mt-3"
            tone={
              checkerResult.status === 'flagged'
                ? 'danger'
                : checkerResult.status === 'verified'
                ? 'emerald'
                : 'warn'
            }
            title={checkerResult.title}
          >
            {checkerResult.detail}
          </NoticeBanner>
        )}
      </Card>

      {/* Token Approvals Manager */}
      <Card padding="none" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Token Approvals
            </h2>
            <p className="text-[11.5px] text-[var(--text-secondary)]">
              Revoking an allowance stops a contract from spending future tokens from your spending balance.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={showRevoked}
              onChange={(e) => setShowRevoked(e.target.checked)}
              className="accent-[#16A878]"
            />
            Show revoked
          </label>
        </div>

        {visibleApprovals.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="w-5 h-5 text-[#16A878]" />}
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
                    Revoke (Demo)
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
