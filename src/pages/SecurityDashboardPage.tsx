import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Code2,
  Copy,
  Cpu,
  Droplets,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Wallet as WalletIcon,
  AlertTriangle,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { shortenAddress } from '../lib/crypto';
import { addressExplorerUrl, QMS_NETWORK_CONFIG, txExplorerUrl } from '../lib/network';
import {
  Badge,
  Button,
  Card,
  KeyValueRow,
  MetricTile,
  ScoreRing,
  SectionHeader,
  StatusDot,
} from '../components/ui';

export const SecurityDashboardPage: React.FC = () => {
  const {
    navigate,
    setWalletTab,
    liveQms,
    isRefreshingLive,
    refreshLiveQms,
    vaultRecord,
    capabilities,
    settings,
    transactions,
    realHygieneScore,
    activeAlertsCount,
    notify,
  } = useWallet();

  const [copyDone, setCopyDone] = useState(false);
  const liveTxs = transactions.filter((t) => !t.isDemo);

  const handleCopy = async () => {
    if (!vaultRecord) return;
    try {
      await navigator.clipboard.writeText(vaultRecord.displayAddress);
      setCopyDone(true);
      notify('Address copied.', 'emerald');
      window.setTimeout(() => setCopyDone(false), 1600);
    } catch {
      notify('Could not copy address.', 'warn');
    }
  };

  const hygieneChecks = [
    {
      label: 'Local AES-256-GCM vault envelope',
      ok: Boolean(vaultRecord),
      note: 'PBKDF2-SHA256 · 600,000 iterations (new vaults)',
    },
    {
      label: 'BIP-44 EVM key derivation synced',
      ok: vaultRecord?.derivation === 'bip44-evm',
      note: "m/44'/60'/0'/0/0",
    },
    {
      label: 'Recovery phrase backup confirmed',
      ok: Boolean(vaultRecord?.recoveryBackedUp),
      note: vaultRecord?.recoveryBackedUp ? 'Confirmed offline' : 'Action recommended',
    },
    {
      label: 'Web Crypto API available',
      ok: capabilities.webCryptoAvailable,
      note: capabilities.webCryptoAvailable ? 'Hardware-accelerated browser API' : 'Unavailable',
    },
    {
      label: 'Safe Mode allowlist active',
      ok: settings.safeMode,
      note: settings.safeMode ? 'Restricted to trusted addresses' : 'Optional policy',
    },
  ];

  return (
    <div className="space-y-5 sm:space-y-6 animate-fade-in">
      <SectionHeader
        title="Security Dashboard"
        description="Verified QMS Testnet telemetry, account signing posture, and local custody hygiene."
        badge={
          <Badge tone={liveQms.connected ? 'emerald' : liveQms.freshness === 'cached' ? 'warn' : 'danger'}>
            <StatusDot
              status={
                liveQms.connected ? 'live' : liveQms.freshness === 'cached' ? 'warn' : 'offline'
              }
            />
            {liveQms.connected
              ? 'Live RPC'
              : liveQms.freshness === 'cached'
              ? 'Cached (Offline)'
              : 'Unavailable'}
          </Badge>
        }
        action={
          <>
            <Button
              size="sm"
              variant="secondary"
              icon={<RefreshCw className={`w-3.5 h-3.5 ${isRefreshingLive ? 'animate-spin' : ''}`} />}
              onClick={() => refreshLiveQms()}
            >
              Refresh RPC
            </Button>
            <Button
              size="sm"
              icon={<WalletIcon className="w-3.5 h-3.5" />}
              onClick={() => {
                setWalletTab('overview');
                navigate('wallet');
              }}
            >
              Open Wallet
            </Button>
          </>
        }
      />

      {/* Primary KPI Telemetry Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <MetricTile
          label="Native Balance"
          tone="cyan"
          value={
            settings.hideBalances
              ? '••••'
              : liveQms.connected
              ? `${liveQms.balanceQms.toLocaleString(undefined, { maximumFractionDigits: 4 })} QMS`
              : 'Unavailable'
          }
          sub={`Chain ID ${QMS_NETWORK_CONFIG.chainId} · Testnet`}
        />
        <MetricTile
          label="Latest Block"
          value={liveQms.blockNumber ? `#${liveQms.blockNumber.toLocaleString()}` : 'Unavailable'}
          sub={
            liveQms.lastSuccessAt
              ? `Synced ${new Date(liveQms.lastSuccessAt).toLocaleTimeString()} · ${
                  liveQms.freshness === 'cached' ? 'Cached' : 'Live'
                }`
              : 'Polling rpc.testnet.qms.finance'
          }
        />
        <MetricTile
          label="Gas Price"
          value={liveQms.gasPriceGwei ? `${liveQms.gasPriceGwei} Gwei` : 'Unavailable'}
          sub={`Nonce / Tx count: ${liveQms.connected ? liveQms.txCount : '—'}`}
        />
        <MetricTile
          label="Account Signing"
          tone="violet"
          mono={false}
          value="ECDSA"
          sub="Network finality: ML-DSA-44 + Ed25519"
        />
      </div>

      {/* Main Grid: Account Technical Details + Verified Hygiene Score */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <Card padding="lg" className="lg:col-span-7 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-px panel-accent-line" />
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Account & Network Posture
            </h2>
            <Badge tone="cyan">Verified Live</Badge>
          </div>

          <div className="divide-y divide-[var(--border-subtle)]">
            <KeyValueRow
              label="Active address"
              mono
              value={vaultRecord ? shortenAddress(vaultRecord.displayAddress, 10, 8) : 'Not initialized'}
              action={
                vaultRecord && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    aria-label="Copy address"
                    className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {copyDone ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                )
              }
            />
            <KeyValueRow label="Network" value={QMS_NETWORK_CONFIG.name} />
            <KeyValueRow label="RPC endpoint" mono value={QMS_NETWORK_CONFIG.rpcUrl} />
            <KeyValueRow label="Consensus" value={QMS_NETWORK_CONFIG.consensus} />
            <KeyValueRow label="Block finality" value="Hybrid ML-DSA-44 + Ed25519" />
            <KeyValueRow label="Derivation path" mono value="m/44'/60'/0'/0/0 (BIP-44)" />
            <KeyValueRow label="Local encryption" value="AES-256-GCM · PBKDF2-SHA256" />
          </div>

          <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-2">
            <a
              href={QMS_NETWORK_CONFIG.faucetUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[9px] text-xs font-medium bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-colors"
            >
              <Droplets className="w-3.5 h-3.5" /> Testnet faucet
            </a>
            {vaultRecord && (
              <a
                href={addressExplorerUrl(vaultRecord.displayAddress)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[9px] text-xs font-medium border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" /> QMSScan
              </a>
            )}
          </div>
        </Card>

        <Card padding="lg" className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                Account Hygiene
              </h2>
              <Badge tone="blue">Local Checks</Badge>
            </div>

            <div className="flex items-center gap-4 mb-4">
              <ScoreRing score={realHygieneScore} size={80} strokeWidth={7} label="Hygiene" />
              <div className="min-w-0">
                <div className="font-display text-base font-bold text-[var(--text-primary)]">
                  {realHygieneScore >= 80
                    ? 'Strong baseline'
                    : realHygieneScore >= 60
                    ? 'Good baseline'
                    : 'Review items'}
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                  Calculated strictly from real local checks — no simulated alerts included.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {hygieneChecks.map((chk) => (
                <div
                  key={chk.label}
                  className="surface-subtle px-3 py-2.5 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--text-primary)]">{chk.label}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{chk.note}</div>
                  </div>
                  {chk.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Platform Modules Quick Access */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            title: 'Sentinel',
            desc: 'Guardian alerts, DApp approvals, Safe Mode allowlist, and emergency freeze.',
            meta: `${activeAlertsCount} sample alert${activeAlertsCount === 1 ? '' : 's'}`,
            icon: <ShieldAlert className="w-4 h-4 text-[var(--accent-cyan)]" />,
            route: 'sentinel' as const,
          },
          {
            title: 'Crypto Lab',
            desc: 'Cipher specs, WebAuthn diagnostics, PQ comparison, and EIP-55 / BIP-39 tools.',
            meta: 'ECDSA vs Hybrid vs PQC',
            icon: <Cpu className="w-4 h-4 text-[var(--accent-violet)]" />,
            route: 'crypto-lab' as const,
          },
          {
            title: 'Developer',
            desc: 'Live RPC method tester, network parameters, JSON manifest, and module matrix.',
            meta: 'Chain ID 19480',
            icon: <Code2 className="w-4 h-4 text-[var(--accent)]" />,
            route: 'developer' as const,
          },
        ].map((mod) => (
          <button
            key={mod.title}
            type="button"
            onClick={() => navigate(mod.route)}
            className="surface-card p-5 text-left hover:border-[var(--border-strong)] transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-8 h-8 rounded-[9px] bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] flex items-center justify-center">
                {mod.icon}
              </div>
              <ArrowRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-cyan)] transition-colors" />
            </div>
            <div className="font-display text-sm font-bold text-[var(--text-primary)]">
              {mod.title}
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">{mod.desc}</p>
            <div className="mt-3 text-[11px] font-mono-num text-[var(--text-muted)]">{mod.meta}</div>
          </button>
        ))}
      </div>

      {/* Live On-Chain Activity Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Verified On-Chain Transactions
            </h2>
            <p className="text-[11.5px] text-[var(--text-secondary)]">
              Transactions broadcast from this session on QMS Testnet (19480).
            </p>
          </div>
          {vaultRecord && (
            <a
              href={addressExplorerUrl(vaultRecord.displayAddress)}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-medium text-[var(--accent-cyan-text)] hover:underline inline-flex items-center gap-1"
            >
              QMSScan <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {liveTxs.length === 0 ? (
          <div className="px-5 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[var(--text-muted)] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">
                  No on-chain transactions recorded in this session
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Send QMS from the Wallet section or inspect full historical records on QMSScan.
                </div>
              </div>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setWalletTab('send');
                navigate('wallet');
              }}
            >
              Go to Send
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {liveTxs.map((tx) => (
              <div
                key={tx.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ArrowUpRight className="w-4 h-4 text-[var(--accent-cyan)] shrink-0" />
                  <div>
                    <div className="font-semibold text-[var(--text-primary)]">
                      Sent {tx.amount} {tx.tokenSymbol}
                    </div>
                    <div className="font-mono-num text-[var(--text-muted)]">
                      To {shortenAddress(tx.counterparty, 10, 8)}
                    </div>
                  </div>
                </div>
                <a
                  href={txExplorerUrl(tx.txHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono-num text-[var(--accent-cyan-text)] hover:underline inline-flex items-center gap-1"
                >
                  {shortenAddress(tx.txHash, 8, 6)} <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
