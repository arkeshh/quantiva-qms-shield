import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Copy,
  Cpu,
  Droplets,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Vault,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useWallet } from '../context/WalletContext';
import { BALANCE_HISTORY_DATA } from '../data/demoData';
import { shortenAddress } from '../lib/crypto';
import {
  addressExplorerUrl,
  QMS_NETWORK_CONFIG,
  readErc20TokenInfo,
  txExplorerUrl,
  type CustomTokenInfo,
} from '../lib/network';
import type { TransactionRecord } from '../types/wallet';
import { Badge, Button, Card, Input, Modal, NoticeBanner, ScoreRing } from '../components/ui';

const formatUsd = (value: number, hidden: boolean) =>
  hidden
    ? '••••••'
    : `$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatTime = (iso: string) => {
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const DashboardPage: React.FC = () => {
  const {
    networkMode,
    setNetworkMode,
    liveQms,
    isRefreshingLive,
    refreshLiveQms,
    syncWalletDerivation,
    tokens,
    transactions,
    totalBalanceUsd,
    totalSpendingUsd,
    totalVaultUsd,
    activeAlertsCount,
    walletHealthScore,
    realHygieneScore,
    quantumReadinessScore,
    settings,
    updateSettings,
    navigate,
    setWalletTab,
    setSentinelTab,
    setSecuritySubTab,
    vaultRecord,
    notify,
  } = useWallet();

  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncPasscode, setSyncPasscode] = useState('');
  const [syncError, setSyncError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [customTokens, setCustomTokens] = useState<CustomTokenInfo[]>([]);
  const [tokenRefreshError, setTokenRefreshError] = useState('');
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [tokenContractInput, setTokenContractInput] = useState('');
  const [tokenError, setTokenError] = useState('');
  const [addingToken, setAddingToken] = useState(false);
  const [refreshingTokens, setRefreshingTokens] = useState(false);

  const CUSTOM_TOKENS_KEY = 'quantiva_qms_custom_erc20_v1';

  const loadCustomTokenAddresses = (): string[] => {
    try {
      const raw = localStorage.getItem(CUSTOM_TOKENS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const refreshCustomTokens = async (addrList?: string[]) => {
    if (!vaultRecord) return;
    const list = addrList ?? loadCustomTokenAddresses();
    if (list.length === 0) {
      setCustomTokens([]);
      return;
    }
    setRefreshingTokens(true);
    setTokenRefreshError('');
    try {
      const results = await Promise.allSettled(
        list.map((c) => readErc20TokenInfo(c, vaultRecord.displayAddress))
      );
      const fulfilled = results
        .filter((r): r is PromiseFulfilledResult<CustomTokenInfo> => r.status === 'fulfilled')
        .map((r) => r.value);
      const failedCount = results.length - fulfilled.length;
      setCustomTokens(fulfilled);
      if (failedCount > 0) {
        setTokenRefreshError(
          `Failed to read ${failedCount} saved token contract${failedCount > 1 ? 's' : ''} on QMS Testnet.`
        );
      }
    } finally {
      setRefreshingTokens(false);
    }
  };

  React.useEffect(() => {
    refreshCustomTokens();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vaultRecord?.displayAddress]);

  const handleAddCustomToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultRecord) return;
    const addr = tokenContractInput.trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(addr)) {
      setTokenError('Enter a valid 42-character ERC-20 contract address.');
      return;
    }
    setTokenError('');
    setAddingToken(true);
    try {
      const info = await readErc20TokenInfo(addr, vaultRecord.displayAddress);
      const existing = loadCustomTokenAddresses();
      const next = existing.some((a) => a.toLowerCase() === info.address.toLowerCase())
        ? existing
        : [...existing, info.address];
      localStorage.setItem(CUSTOM_TOKENS_KEY, JSON.stringify(next));
      await refreshCustomTokens(next);
      setTokenContractInput('');
      setTokenModalOpen(false);
      notify(`Added ${info.symbol} from QMS Testnet.`, 'emerald');
    } catch {
      setTokenError('Could not read ERC-20 metadata at this address on QMS Testnet (19480).');
    } finally {
      setAddingToken(false);
    }
  };

  const handleRemoveCustomToken = (address: string) => {
    const next = loadCustomTokenAddresses().filter(
      (a) => a.toLowerCase() !== address.toLowerCase()
    );
    localStorage.setItem(CUSTOM_TOKENS_KEY, JSON.stringify(next));
    setCustomTokens((prev) =>
      prev.filter((t) => t.address.toLowerCase() !== address.toLowerCase())
    );
    notify('Custom token removed.', 'info');
  };
  const isLegacyAddress = Boolean(vaultRecord && vaultRecord.derivation !== 'bip44-evm');
  const isDecoy = settings.decoyVaultEnabled;
  const isLiveMode = networkMode === 'testnet' && !isDecoy;
  const qmsToken = tokens.find((t) => t.symbol === 'QMS');
  const displayTotalBalanceUsd = isDecoy ? 418.4 : totalBalanceUsd;
  const displaySpendingUsd = isDecoy ? 168.4 : totalSpendingUsd;
  const displayVaultUsd = isDecoy ? 250.0 : totalVaultUsd;
  const qmsTotal = isDecoy ? 125 : (qmsToken?.spending ?? 0) + (qmsToken?.vaulted ?? 0);
  const vaultPct =
    displayTotalBalanceUsd > 0 ? Math.round((displayVaultUsd / displayTotalBalanceUsd) * 100) : 0;
  const visibleTransactions = isLiveMode
    ? transactions.filter((t) => !t.isDemo)
    : transactions;

  const handleCopyAddress = async () => {
    if (!vaultRecord) return;
    try {
      await navigator.clipboard.writeText(vaultRecord.displayAddress);
      notify('Address copied.', 'emerald');
    } catch {
      notify('Could not copy address.', 'warn');
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 animate-fade-in">
      {/* Page Greeting Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)]">
            {isLiveMode ? 'Wallet' : 'Sample Portfolio'}
          </h1>
          <div className="mt-0.5 flex items-center gap-2 text-xs sm:text-sm text-[var(--text-secondary)]">
            <span className="font-mono-num">
              {vaultRecord ? shortenAddress(vaultRecord.displayAddress, 6, 4) : 'QMS Testnet'}
            </span>
            {vaultRecord && (
              <button
                type="button"
                onClick={handleCopyAddress}
                aria-label="Copy address"
                className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="text-[var(--text-muted)]">·</span>
            <span>{isLiveMode ? 'QMS Testnet (19480)' : 'Local sample view'}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            icon={<ArrowDownLeft className="w-4 h-4" />}
            onClick={() => setWalletTab('send')}
          >
            Receive
          </Button>
          <Button
            size="sm"
            icon={<ArrowUpRight className="w-4 h-4" />}
            onClick={() => setWalletTab('send')}
          >
            Send
          </Button>
        </div>
      </div>

      {/* Experimental Decoy Vault Indicator */}
      {isDecoy && (
        <NoticeBanner tone="warn" title="Decoy Vault Simulation Active (No Real Funds)">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Showing experimental decoy placeholder balances only. Real balances and vault locks
              are unchanged.
            </span>
            <button
              type="button"
              onClick={() => updateSettings({ decoyVaultEnabled: false })}
              className="font-semibold underline cursor-pointer shrink-0"
            >
              Exit Decoy Preview
            </button>
          </div>
        </NoticeBanner>
      )}

      {/* Legacy Pre-Upgrade Address Warning */}
      {isLegacyAddress && networkMode === 'testnet' && (
        <NoticeBanner tone="warn" title="Upgrade Required: Legacy Preview Address Detected">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              This wallet was created before real BIP-44 EVM derivation was enabled. Sync it to
              your real QMS Testnet signing address before claiming faucet tokens or sending.
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSyncError('');
                setSyncPasscode('');
                setSyncModalOpen(true);
              }}
            >
              Sync Real EVM Address
            </Button>
          </div>
        </NoticeBanner>
      )}

      {/* Live QMS Testnet Primary View (no fake $72k mixed alongside real balance!) */}
      {isLiveMode ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
            <Card padding="lg" className="lg:col-span-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                      QMS Testnet Balance
                    </span>
                    <Badge
                      tone={liveQms.connected ? 'mint' : 'warn'}
                      icon={
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            liveQms.connected ? 'bg-[#22D3EE]' : 'bg-[#d99b26]'
                          }`}
                        />
                      }
                    >
                      {liveQms.connected ? 'Connected' : 'Connecting...'}
                    </Badge>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateSettings({ hideBalances: !settings.hideBalances })}
                    aria-label={settings.hideBalances ? 'Show balances' : 'Hide balances'}
                    className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer transition-colors"
                  >
                    {settings.hideBalances ? (
                      <Eye className="w-4 h-4" />
                    ) : (
                      <EyeOff className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-baseline gap-3">
                  <span className="font-display text-4xl sm:text-[42px] font-bold tracking-[-0.03em] text-[var(--text-primary)] tabular-nums">
                    {settings.hideBalances
                      ? '••••••'
                      : `${liveQms.balanceQms.toLocaleString(undefined, {
                          maximumFractionDigits: 6,
                        })}`}
                  </span>
                  <span className="text-base font-semibold text-[var(--text-secondary)]">QMS</span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Testnet tokens have no monetary value.
                </p>
                {liveQms.error && (
                  <p className="mt-2 text-xs text-[var(--danger-text)]">{liveQms.error}</p>
                )}

                <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="surface-subtle p-3">
                    <div className="text-[11px] text-[var(--text-muted)]">Block</div>
                    <div className="mt-0.5 font-mono-num text-sm font-semibold text-[var(--text-primary)]">
                      {liveQms.blockNumber ? `#${liveQms.blockNumber.toLocaleString()}` : '—'}
                    </div>
                  </div>
                  <div className="surface-subtle p-3">
                    <div className="text-[11px] text-[var(--text-muted)]">Gas price</div>
                    <div className="mt-0.5 font-mono-num text-sm font-semibold text-[var(--text-primary)]">
                      {liveQms.gasPriceGwei ? `${liveQms.gasPriceGwei} Gwei` : '—'}
                    </div>
                  </div>
                  <div className="surface-subtle p-3">
                    <div className="text-[11px] text-[var(--text-muted)]">Transactions</div>
                    <div className="mt-0.5 font-mono-num text-sm font-semibold text-[var(--text-primary)]">
                      {liveQms.txCount}
                    </div>
                  </div>
                  <div className="surface-subtle p-3">
                    <div className="text-[11px] text-[var(--text-muted)]">Latency</div>
                    <div className="mt-0.5 font-mono-num text-sm font-semibold text-[var(--text-primary)]">
                      {liveQms.latencyMs !== null ? `${liveQms.latencyMs} ms` : '—'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isRefreshingLive ? 'animate-spin' : ''}`}
                      />
                    }
                    onClick={() => refreshLiveQms()}
                  >
                    Refresh
                  </Button>
                  <a
                    href={QMS_NETWORK_CONFIG.faucetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[10px] text-xs font-medium bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-colors"
                  >
                    <Droplets className="w-3.5 h-3.5" /> Faucet
                  </a>
                  {vaultRecord && (
                    <a
                      href={addressExplorerUrl(vaultRecord.displayAddress)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[10px] text-xs font-medium border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> QMSScan
                    </a>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setNetworkMode('demo')}
                  className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Open sample vault view →
                </button>
              </div>
            </Card>

            {/* Right Column: Security Posture */}
            <Card padding="lg" className="lg:col-span-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                    Security Posture
                  </span>
                  <Badge tone={settings.emergencyFrozen ? 'danger' : activeAlertsCount > 0 ? 'warn' : 'mint'}>
                    {settings.emergencyFrozen
                      ? 'Frozen'
                      : activeAlertsCount > 0
                      ? `${activeAlertsCount} Alert${activeAlertsCount > 1 ? 's' : ''}`
                      : 'OK'}
                  </Badge>
                </div>

                <div className="flex items-center gap-4">
                  <ScoreRing score={realHygieneScore} size={78} strokeWidth={7} label="Hygiene" />
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold text-[var(--text-primary)]">
                      {realHygieneScore >= 80
                        ? 'Strong baseline'
                        : realHygieneScore >= 60
                        ? 'Good baseline'
                        : 'Review items'}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                      Local custody checks only — matches Security Dashboard.
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-2">
                  <button
                    type="button"
                    onClick={() => navigate('crypto-lab')}
                    className="w-full surface-subtle p-3 flex items-center justify-between gap-3 hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)]">
                      <Cpu className="w-4 h-4 text-[#22D3EE]" />
                      Account signing
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                      ECDSA <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setWalletTab('vault')}
                    className="w-full surface-subtle p-3 flex items-center justify-between gap-3 hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)]">
                      <Vault className="w-4 h-4 text-[#22D3EE]" />
                      Protected Vault
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                      Local preview <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSentinelTab('policies');
                      navigate('sentinel');
                    }}
                    className="w-full surface-subtle p-3 flex items-center justify-between gap-3 hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)]">
                      <ShieldCheck className="w-4 h-4 text-[#22D3EE]" />
                      Encrypted backup
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                      Export JSON <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] grid grid-cols-2 gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSentinelTab('dapps');
                    navigate('sentinel');
                  }}
                  icon={<ShieldCheck className="w-3.5 h-3.5" />}
                >
                  Approvals
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSentinelTab('policies');
                    navigate('sentinel');
                  }}
                  icon={<Shield className="w-3.5 h-3.5" />}
                >
                  Safe Mode
                </Button>
              </div>
            </Card>
          </div>

          {/* Custom ERC-20 Tokens (Live on QMS Testnet) */}
          <Card padding="none" className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-[var(--border-subtle)]">
              <div>
                <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                  Custom ERC-20 Tokens
                </h2>
                <p className="text-[11.5px] text-[var(--text-secondary)]">
                  Read live balances from any ERC-20 contract on QMS Testnet (19480)
                </p>
              </div>
              <div className="flex items-center gap-2">
                {customTokens.length > 0 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${refreshingTokens ? 'animate-spin' : ''}`}
                      />
                    }
                    onClick={() => refreshCustomTokens()}
                  >
                    Refresh
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setTokenError('');
                    setTokenModalOpen(true);
                  }}
                >
                  Add token
                </Button>
              </div>
            </div>
            {tokenRefreshError && (
              <div className="px-5 py-2.5 text-xs text-[var(--danger-text)] bg-[var(--danger-bg)] border-b border-[var(--danger-border)]">
                {tokenRefreshError}
              </div>
            )}
            {customTokens.length === 0 ? (
              <div className="px-5 py-6 text-xs text-[var(--text-secondary)]">
                No custom ERC-20 tokens added yet. Paste a contract address from QMSScan (such as
                test USDC, USDT, or WQMS) to track its live balance here.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {customTokens.map((tok) => (
                  <div
                    key={tok.address}
                    className="px-5 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {tok.symbol}
                        </span>
                        <span className="text-xs text-[var(--text-secondary)] truncate">
                          {tok.name}
                        </span>
                      </div>
                      <a
                        href={addressExplorerUrl(tok.address)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-mono-num text-[var(--text-muted)] hover:text-[#22D3EE] inline-flex items-center gap-1"
                      >
                        {shortenAddress(tok.address, 8, 6)}
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                          {settings.hideBalances
                            ? '••••'
                            : tok.balanceNumber.toLocaleString(undefined, {
                                maximumFractionDigits: Math.min(6, tok.decimals),
                              })}
                        </div>
                        <div className="text-[10.5px] text-[var(--text-muted)]">{tok.symbol}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomToken(tok.address)}
                        aria-label={`Remove ${tok.symbol}`}
                        className="p-1.5 text-[var(--text-muted)] hover:text-[var(--danger-text)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Live Recent On-Chain Transactions */}
          <Card padding="none" className="overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
              <div>
                <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                  Recent On-Chain Activity
                </h2>
                <p className="text-[11.5px] text-[var(--text-secondary)]">
                  Transactions broadcast from this wallet on QMS Testnet (19480)
                </p>
              </div>
              {vaultRecord && (
                <a
                  href={addressExplorerUrl(vaultRecord.displayAddress)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#22D3EE] hover:underline"
                >
                  Full history <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
            {visibleTransactions.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  No on-chain transactions yet
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)] max-w-sm mx-auto">
                  Claim test QMS from the official faucet, then send a transfer from the Transfer
                  tab to see live hashes here.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <a
                    href={QMS_NETWORK_CONFIG.faucetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[10px] text-xs font-medium bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-colors"
                  >
                    <Droplets className="w-3.5 h-3.5" /> Get Test QMS
                  </a>
                  <Button size="sm" variant="secondary" onClick={() => setWalletTab('send')}>
                    Open Transfer
                  </Button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {visibleTransactions.map((tx) => (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => setSelectedTx(tx)}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-surface-subtle)]/70 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-[10px] border bg-[var(--accent-soft)] border-[#22D3EE]/25 text-[#22D3EE] flex items-center justify-center shrink-0">
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                          Sent {tx.tokenSymbol}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] font-mono-num truncate">
                          To {shortenAddress(tx.counterparty, 8, 6)} · {formatTime(tx.timestamp)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[13px] font-semibold text-[var(--text-primary)] tabular-nums">
                        -{tx.amount.toLocaleString()} {tx.tokenSymbol}
                      </div>
                      <div className="text-[11px] text-[#22D3EE]">Confirmed</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </>
      ) : (
        <>
          {/* Sample / Decoy Portfolio View */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Main Balance Card */}
        <Card padding="lg" className="lg:col-span-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                  Total Wallet Balance
                </span>
                <Badge tone="demo">Demo</Badge>
              </div>
              <button
                type="button"
                onClick={() => updateSettings({ hideBalances: !settings.hideBalances })}
                aria-label={settings.hideBalances ? 'Show balances' : 'Hide balances'}
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] cursor-pointer transition-colors"
              >
                {settings.hideBalances ? (
                  <Eye className="w-4 h-4" />
                ) : (
                  <EyeOff className="w-4 h-4" />
                )}
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <span className="font-display text-3xl sm:text-[38px] font-bold tracking-[-0.03em] text-[var(--text-primary)] tabular-nums">
                {formatUsd(displayTotalBalanceUsd, settings.hideBalances)}
              </span>
              <span className="text-xs font-medium text-[var(--accent-text)] bg-[var(--accent-soft)] px-2 py-0.5 rounded-full">
                {qmsTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })} QMS
              </span>
            </div>

            {/* Spending vs Protected Vault split */}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="surface-subtle p-3.5">
                <div className="flex items-center justify-between text-[11.5px] text-[var(--text-secondary)]">
                  <span>Spending Balance</span>
                  <span className="tabular-nums">{100 - vaultPct}%</span>
                </div>
                <div className="mt-1 font-display text-lg font-bold text-[var(--text-primary)] tabular-nums">
                  {formatUsd(displaySpendingUsd, settings.hideBalances)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWalletTab('vault')}
                className="surface-subtle p-3.5 text-left hover:border-[#22D3EE]/40 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-[11.5px] text-[var(--accent-text)]">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Lock className="w-3.5 h-3.5" /> Protected Vault
                  </span>
                  <span className="tabular-nums font-semibold">{vaultPct}%</span>
                </div>
                <div className="mt-1 font-display text-lg font-bold text-[var(--text-primary)] tabular-nums">
                  {formatUsd(displayVaultUsd, settings.hideBalances)}
                </div>
              </button>
            </div>

            {/* Allocation hairline bar */}
            <div className="mt-3 h-2 rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden flex">
              <div
                className="h-full bg-[#22D3EE] transition-all duration-300"
                style={{ width: `${vaultPct}%` }}
                title="Protected Vault share"
              />
              <div
                className="h-full bg-[#8B9BB4]/45 transition-all duration-300"
                style={{ width: `${100 - vaultPct}%` }}
                title="Spending Balance share"
              />
            </div>
          </div>

          {/* Calm Trend Chart */}
          <div className="mt-5 pt-4 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11.5px] font-medium text-[var(--text-secondary)]">
                30-Day Allocation Snapshot (Demo Data)
              </span>
              <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#22D3EE]" /> Total
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#67E8F9]" /> Protected
                </span>
              </div>
            </div>
            <div className="h-[132px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={BALANCE_HISTORY_DATA}
                  margin={{ top: 6, right: 6, left: -18, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="totalGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#22D3EE" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="day"
                    tick={{ fill: '#8B9BB4', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#8B9BB4', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: settings.theme === 'dark' ? '#0D1526' : '#FFFFFF',
                      borderColor: settings.theme === 'dark' ? '#1A2742' : '#DCE4F0',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                    formatter={(val: number, name: string) => [
                      settings.hideBalances ? '••••' : `$${val.toLocaleString()}`,
                      name === 'total' ? 'Total Balance' : 'Protected Vault',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="#22D3EE"
                    strokeWidth={2}
                    fill="url(#totalGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="protected"
                    stroke="#67E8F9"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                    fill="none"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>

        {/* Security Status Card */}
        <Card padding="lg" className="lg:col-span-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <span className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                Security Posture
              </span>
              <Badge tone={settings.emergencyFrozen ? 'danger' : activeAlertsCount > 0 ? 'warn' : 'mint'}>
                {settings.emergencyFrozen
                  ? 'Frozen'
                  : activeAlertsCount > 0
                  ? `${activeAlertsCount} Alert${activeAlertsCount > 1 ? 's' : ''}`
                  : 'Monitored'}
              </Badge>
            </div>

            <div className="flex items-center gap-4">
              <ScoreRing score={walletHealthScore} size={82} strokeWidth={7} label="Health" />
              <div className="min-w-0">
                <div className="font-display text-base font-bold text-[var(--text-primary)]">
                  {walletHealthScore >= 75
                    ? 'Strong Foundation'
                    : walletHealthScore >= 50
                    ? 'Review Recommended'
                    : 'Action Needed'}
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  Composite score reflects active backups, vault split, approvals, and simulated
                  alerts.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setSecuritySubTab('guardian');
                  navigate('sentinel');
                }}
                className="w-full surface-subtle p-3 flex items-center justify-between gap-3 hover:border-[var(--border-strong)] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)]">
                  <ShieldAlert className="w-4 h-4 text-[#d99b26]" />
                  QMS Guardian (Demo)
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                  {activeAlertsCount} active <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setWalletTab('vault')}
                className="w-full surface-subtle p-3 flex items-center justify-between gap-3 hover:border-[var(--border-strong)] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)]">
                  <Vault className="w-4 h-4 text-[#22D3EE]" />
                  Protected Vault
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[var(--accent-text)]">
                  {vaultPct}% locked <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSecuritySubTab('quantum');
                  navigate('sentinel');
                }}
                className="w-full surface-subtle p-3 flex items-center justify-between gap-3 hover:border-[var(--border-strong)] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-primary)]">
                  <Cpu className="w-4 h-4 text-[#67E8F9]" />
                  Quantum Readiness
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] tabular-nums">
                  {quantumReadinessScore}/100 <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] grid grid-cols-2 gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => navigate('sentinel')}
              icon={<ShieldCheck className="w-3.5 h-3.5" />}
            >
              Approvals
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSecuritySubTab('controls');
                navigate('sentinel');
              }}
              icon={<Shield className="w-3.5 h-3.5" />}
            >
              Safe Mode
            </Button>
          </div>
        </Card>
      </div>

      {/* Supported Tokens + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Token Balances */}
        <Card padding="none" className="lg:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
            <div>
              <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                Asset Balances
              </h2>
              <p className="text-[11.5px] text-[var(--text-secondary)]">
                Spending vs. Protected Vault allocation (Demo)
              </p>
            </div>
            <button
              onClick={() => setWalletTab('vault')}
              className="text-xs font-medium text-[#22D3EE] hover:underline cursor-pointer"
            >
              Move to Vault →
            </button>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {isDecoy ? (
              [
                { symbol: 'QMS', name: 'QMS Network Token (Decoy)', qty: 125, usd: 230, color: '#22D3EE', isNative: true },
                { symbol: 'USDC', name: 'USD Coin (Decoy)', qty: 188.4, usd: 188.4, color: '#2775CA', isNative: false },
              ].map((d) => (
                <div key={d.symbol} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                      style={{ backgroundColor: d.color }}
                    >
                      {d.symbol.slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">{d.symbol}</span>
                        <Badge tone="demo" className="py-0 text-[10px]">Decoy</Badge>
                      </div>
                      <div className="text-[11.5px] text-[var(--text-secondary)] truncate">{d.name}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                      {settings.hideBalances ? '••••' : `${d.qty.toLocaleString()} ${d.symbol}`}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-secondary)] tabular-nums">
                      {formatUsd(d.usd, settings.hideBalances)}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              tokens.map((token) => {
                const totalQty = token.spending + token.vaulted;
                const totalUsd = totalQty * token.priceUsd;
                return (
                  <div
                    key={token.symbol}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[var(--bg-surface-subtle)]/60 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                        style={{ backgroundColor: token.accentColor }}
                      >
                        {token.symbol.slice(0, 1)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {token.symbol}
                          </span>
                          {token.isNativeQms && (
                            <Badge tone="emerald" className="py-0 text-[10px]">
                              Native
                            </Badge>
                          )}
                        </div>
                        <div className="text-[11.5px] text-[var(--text-secondary)] truncate">
                          {token.name} ·{' '}
                          <span className="tabular-nums">
                            {settings.hideBalances
                              ? '••'
                              : `${token.vaulted.toLocaleString()} vaulted`}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                        {settings.hideBalances
                          ? '••••'
                          : `${totalQty.toLocaleString(undefined, {
                              maximumFractionDigits: token.decimals,
                            })} ${token.symbol}`}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-secondary)] tabular-nums">
                        {formatUsd(totalUsd, settings.hideBalances)}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        {/* Recent Transactions */}
        <Card padding="none" className="lg:col-span-5 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
            <div>
              <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
                Recent Activity
              </h2>
              <p className="text-[11.5px] text-[var(--text-secondary)]">
                Click any item for risk & receipt details
              </p>
            </div>
            <Badge tone="demo">Sample</Badge>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {transactions.slice(0, 5).map((tx) => {
              const incoming = tx.type === 'receive' || tx.type === 'vault_release';
              const labelMap: Record<TransactionRecord['type'], string> = {
                send: `Sent ${tx.tokenSymbol}`,
                receive: `Received ${tx.tokenSymbol}`,
                vault_lock: `Vault Lock`,
                vault_release: `Vault Release`,
                approve: `Token Approval`,
                revoke: `Revoked Approval`,
              };
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => setSelectedTx(tx)}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-surface-subtle)]/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-[10px] border flex items-center justify-center shrink-0 ${
                        tx.riskLevel === 'high'
                          ? 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)]'
                          : incoming
                          ? 'bg-[var(--accent-soft)] border-[#22D3EE]/25 text-[#22D3EE]'
                          : 'bg-[var(--bg-surface-subtle)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {tx.type === 'vault_lock' ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : incoming ? (
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                        {labelMap[tx.type]}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate">
                        {tx.counterpartyLabel ?? shortenAddress(tx.counterparty)} ·{' '}
                        {formatTime(tx.timestamp)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    {tx.amount > 0 ? (
                      <div
                        className={`text-[13px] font-semibold tabular-nums ${
                          incoming ? 'text-[#22D3EE]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {settings.hideBalances
                          ? '••••'
                          : `${incoming ? '+' : '-'}${tx.amount.toLocaleString()} ${tx.tokenSymbol}`}
                      </div>
                    ) : (
                      <Badge tone={tx.riskLevel === 'high' ? 'danger' : 'mint'}>
                        {tx.riskLevel === 'high' ? 'High Risk' : 'Permission'}
                      </Badge>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>
      </div>
        </>
      )}

      {/* Transaction Detail Modal */}
      <Modal
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title="Transaction Details"
        subtitle={
          selectedTx?.isDemo
            ? 'Local sample record — not broadcast on-chain.'
            : selectedTx?.status === 'failed'
            ? 'Failed / reverted on QMS Testnet (Chain ID 19480).'
            : selectedTx?.status === 'pending'
            ? 'Submitted — awaiting block inclusion on QMS Testnet (19480).'
            : 'Included in Block (19480) — Finality Not Independently Verified.'
        }
      >
        {selectedTx && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Badge
                tone={
                  selectedTx.riskLevel === 'high'
                    ? 'danger'
                    : selectedTx.riskLevel === 'caution'
                    ? 'warn'
                    : 'mint'
                }
              >
                {selectedTx.riskLevel === 'high'
                  ? 'High Risk Flag'
                  : selectedTx.riskLevel === 'caution'
                  ? 'Caution'
                  : 'Low Risk'}
              </Badge>
              <Badge tone={selectedTx.isDemo ? 'demo' : 'mint'}>
                {selectedTx.isDemo ? 'Sample' : 'On-Chain'}
              </Badge>
            </div>
            <div className="surface-subtle p-4 space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-secondary)]">Counterparty</span>
                <span className="font-mono-num text-[var(--text-primary)] text-right break-all">
                  {selectedTx.counterpartyLabel ?? shortenAddress(selectedTx.counterparty, 10, 8)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-secondary)]">
                  {selectedTx.isDemo ? 'Sample Amount' : 'Amount'}
                </span>
                <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                  {selectedTx.amount > 0
                    ? `${selectedTx.amount} ${selectedTx.tokenSymbol}`
                    : 'Permission update'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-secondary)]">
                  {selectedTx.isDemo ? 'Estimated Fee' : 'Gas Paid'}
                </span>
                <span className="font-mono-num text-[var(--text-primary)]">
                  {selectedTx.networkFeeQms} QMS
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-secondary)]">Timestamp</span>
                <span className="text-[var(--text-primary)]">
                  {formatTime(selectedTx.timestamp)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-secondary)]">
                  {selectedTx.isDemo ? 'Preview Hash' : 'On-Chain Tx Hash'}
                </span>
                {selectedTx.isDemo ? (
                  <span className="font-mono-num text-[var(--text-muted)]">
                    {shortenAddress(selectedTx.txHash, 10, 8)}
                  </span>
                ) : (
                  <a
                    href={txExplorerUrl(selectedTx.txHash)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono-num text-[#22D3EE] hover:underline"
                  >
                    {shortenAddress(selectedTx.txHash, 10, 8)}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
            {selectedTx.note && (
              <NoticeBanner tone={selectedTx.riskLevel === 'high' ? 'danger' : 'info'}>
                {selectedTx.note}
              </NoticeBanner>
            )}
            <Button fullWidth variant="secondary" onClick={() => setSelectedTx(null)}>
              Close
            </Button>
          </div>
        )}
      </Modal>

      {/* Sync Legacy Address to BIP-44 EVM Modal */}
      <Modal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        title="Sync Real EVM Signing Address"
        subtitle="Derives your true MetaMask-compatible QMS Testnet address (m/44'/60'/0'/0/0) from your encrypted recovery phrase."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!syncPasscode) {
              setSyncError('Enter your vault passcode to verify and sync.');
              return;
            }
            setSyncing(true);
            setSyncError('');
            try {
              await syncWalletDerivation(syncPasscode);
              setSyncModalOpen(false);
              setSyncPasscode('');
            } catch {
              setSyncError('Incorrect passcode. Unable to decrypt vault.');
            } finally {
              setSyncing(false);
            }
          }}
          className="space-y-4"
        >
          <Input
            type="password"
            label="Vault Passcode"
            placeholder="Enter vault passcode"
            value={syncPasscode}
            onChange={(e) => {
              setSyncPasscode(e.target.value);
              setSyncError('');
            }}
            error={syncError}
          />
          <NoticeBanner tone="info">
            Your recovery phrase is decrypted strictly in memory to compute the real BIP-44
            address, then discarded immediately.
          </NoticeBanner>
          <div className="flex gap-2.5">
            <Button type="button" variant="secondary" onClick={() => setSyncModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" fullWidth loading={syncing}>
              Verify & Sync Address
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Custom ERC-20 Token Modal */}
      <Modal
        open={tokenModalOpen}
        onClose={() => setTokenModalOpen(false)}
        title="Add Custom ERC-20 Token"
        subtitle="Reads live symbol, decimals, and balanceOf directly from QMS Testnet (Chain ID 19480)."
      >
        <form onSubmit={handleAddCustomToken} className="space-y-4">
          <Input
            label="Token contract address"
            placeholder="0x..."
            value={tokenContractInput}
            onChange={(e) => {
              setTokenContractInput(e.target.value);
              setTokenError('');
            }}
            error={tokenError}
            className="font-mono-num"
          />
          <NoticeBanner tone="info">
            Verify token contract addresses on{' '}
            <a
              href={QMS_NETWORK_CONFIG.explorerUrl}
              target="_blank"
              rel="noreferrer"
              className="underline font-medium"
            >
              testnet.qmsscan.io
            </a>{' '}
            before interacting.
          </NoticeBanner>
          <div className="flex gap-2.5">
            <Button type="button" variant="secondary" onClick={() => setTokenModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" fullWidth loading={addingToken}>
              Read & Add Token
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
