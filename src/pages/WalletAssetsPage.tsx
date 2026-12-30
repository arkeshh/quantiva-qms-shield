import React, { useEffect, useState } from 'react';
import {
  Coins,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
  Wallet as WalletIcon,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { shortenAddress } from '../lib/crypto';
import {
  addressExplorerUrl,
  QMS_NETWORK_CONFIG,
  readErc20TokenInfo,
  type CustomTokenInfo,
} from '../lib/network';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  NoticeBanner,
  SectionHeader,
} from '../components/ui';

const CUSTOM_TOKENS_KEY = 'quantiva_qms_custom_erc20_v1';

export const WalletAssetsPage: React.FC = () => {
  const {
    networkMode,
    setNetworkMode,
    liveQms,
    isRefreshingLive,
    refreshLiveQms,
    vaultRecord,
    tokens,
    settings,
    setWalletTab,
    notify,
  } = useWallet();

  const [customTokens, setCustomTokens] = useState<CustomTokenInfo[]>([]);
  const [refreshingTokens, setRefreshingTokens] = useState(false);
  const [tokenRefreshError, setTokenRefreshError] = useState('');
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [contractInput, setContractInput] = useState('');
  const [contractError, setContractError] = useState('');
  const [addingToken, setAddingToken] = useState(false);

  const loadTokenAddresses = (): string[] => {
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
    const list = addrList ?? loadTokenAddresses();
    if (list.length === 0) {
      setCustomTokens([]);
      setTokenRefreshError('');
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
          `Could not read ${failedCount} saved ERC-20 contract${failedCount > 1 ? 's' : ''} on QMS Testnet.`
        );
      }
    } finally {
      setRefreshingTokens(false);
    }
  };

  useEffect(() => {
    refreshCustomTokens();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vaultRecord?.displayAddress]);

  const handleAddToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultRecord) return;
    const clean = contractInput.trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(clean)) {
      setContractError('Enter a valid 42-character 0x ERC-20 contract address.');
      return;
    }
    setContractError('');
    setAddingToken(true);
    try {
      const info = await readErc20TokenInfo(clean, vaultRecord.displayAddress);
      const existing = loadTokenAddresses();
      const next = existing.some((a) => a.toLowerCase() === info.address.toLowerCase())
        ? existing
        : [...existing, info.address];
      localStorage.setItem(CUSTOM_TOKENS_KEY, JSON.stringify(next));
      await refreshCustomTokens(next);
      setContractInput('');
      setTokenModalOpen(false);
      notify(`Added ${info.symbol} from QMS Testnet.`, 'emerald');
    } catch (err) {
      setContractError(
        err instanceof Error ? err.message : 'Unable to read ERC-20 contract metadata.'
      );
    } finally {
      setAddingToken(false);
    }
  };

  const handleRemoveToken = (address: string) => {
    const next = loadTokenAddresses().filter((a) => a.toLowerCase() !== address.toLowerCase());
    localStorage.setItem(CUSTOM_TOKENS_KEY, JSON.stringify(next));
    setCustomTokens((prev) => prev.filter((t) => t.address.toLowerCase() !== address.toLowerCase()));
    notify('Removed token from watch list.', 'info');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title="Assets"
        description="Live native QMS and custom ERC-20 balances read directly from QMS Testnet RPC (Chain ID 19480). Testnet tokens carry no verified USD price."
        badge={
          <Badge tone={liveQms.connected ? 'emerald' : 'warn'}>
            {liveQms.connected ? 'Live RPC' : 'RPC Unavailable'}
          </Badge>
        }
        action={
          <>
            <Button
              size="sm"
              variant="secondary"
              loading={isRefreshingLive || refreshingTokens}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => {
                refreshLiveQms();
                refreshCustomTokens();
              }}
            >
              Refresh
            </Button>
            <Button
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                setContractError('');
                setTokenModalOpen(true);
              }}
            >
              Track ERC-20
            </Button>
          </>
        }
      />

      {/* Native QMS Card */}
      <Card padding="none" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-[var(--accent-cyan)]" />
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Native & Tracked Testnet Tokens
            </h2>
          </div>
          <Badge tone="cyan">Chain {QMS_NETWORK_CONFIG.chainId}</Badge>
        </div>

        {tokenRefreshError && (
          <div className="px-5 pt-4">
            <NoticeBanner tone="warn">{tokenRefreshError}</NoticeBanner>
          </div>
        )}

        <div className="divide-y divide-[var(--border-subtle)]">
          {/* Native QMS Row */}
          <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[11px] bg-[var(--accent-cyan-soft)] border border-[var(--accent-cyan)]/25 flex items-center justify-center font-display font-bold text-xs text-[var(--accent-cyan-text)] shrink-0">
                QMS
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">QMS</span>
                  <Badge tone="emerald">Native Gas</Badge>
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  QMS Testnet (Testnet 2) · 18 decimals
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-5">
              <div className="text-left sm:text-right">
                <div className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
                  {settings.hideBalances
                    ? '••••••'
                    : liveQms.connected
                    ? `${liveQms.balanceQms.toLocaleString(undefined, { maximumFractionDigits: 6 })} QMS`
                    : 'Unavailable'}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">No market USD value (testnet)</div>
              </div>
              <div className="flex items-center gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => setWalletTab('send')}>
                  Send
                </Button>
                <Button size="sm" variant="outline" onClick={() => setWalletTab('receive')}>
                  Receive
                </Button>
              </div>
            </div>
          </div>

          {/* Custom ERC-20 Rows */}
          {customTokens.map((tok) => (
            <div
              key={tok.address}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-[11px] bg-[var(--accent-violet-soft)] border border-[var(--accent-violet)]/25 flex items-center justify-center font-display font-bold text-xs text-[var(--accent-violet-text)] shrink-0">
                  {tok.symbol.slice(0, 3).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {tok.symbol}
                    </span>
                    <Badge tone="neutral">ERC-20 Read-Only</Badge>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] flex items-center gap-2 flex-wrap">
                    <span>{tok.name}</span>
                    <a
                      href={addressExplorerUrl(tok.address)}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono-num text-[var(--accent-cyan-text)] hover:underline inline-flex items-center gap-1"
                    >
                      {shortenAddress(tok.address, 6, 4)} <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4">
                <div className="text-left sm:text-right">
                  <div className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
                    {settings.hideBalances
                      ? '••••••'
                      : `${tok.balanceNumber.toLocaleString(undefined, { maximumFractionDigits: 6 })} ${tok.symbol}`}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Decimals: {tok.decimals} · Transfers pending
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveToken(tok.address)}
                  aria-label={`Remove ${tok.symbol}`}
                  className="p-2 rounded-[9px] text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}

          {customTokens.length === 0 && (
            <EmptyState
              icon={<WalletIcon className="w-5 h-5" />}
              title="No custom ERC-20 contracts tracked"
              description="Add any deployed ERC-20 contract address on QMS Testnet (19480) to read its live balanceOf directly from the RPC. ERC-20 transfers and approvals are not yet implemented."
              action={
                <Button size="sm" variant="secondary" onClick={() => setTokenModalOpen(true)}>
                  Track ERC-20 Contract
                </Button>
              }
            />
          )}
        </div>
      </Card>

      {/* Honest Preview Portfolio Separation */}
      {networkMode === 'demo' ? (
        <Card padding="none" className="overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                Sample Portfolio Data (Simulated)
              </h3>
              <p className="text-[11.5px] text-[var(--text-secondary)]">
                Illustrative allocations shown only in Sample Data mode. Not real balances.
              </p>
            </div>
            <Badge tone="demo">Sample Only</Badge>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {tokens.map((t) => (
              <div
                key={t.symbol}
                className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">{t.symbol}</span>
                  <span className="ml-2 text-[var(--text-muted)]">{t.name}</span>
                </div>
                <div className="font-mono-num text-[var(--text-secondary)]">
                  Spend: {t.spending.toLocaleString()} · Vault: {t.vaulted.toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : (
        <NoticeBanner tone="info" title="ERC-20 Transfers & Token Valuation">
          Custom ERC-20 reads call <code>balanceOf</code> directly on QMS Testnet without inventing
          token prices. ERC-20 transfer/approval signing is planned for a future milestone. Need to
          inspect the simulated Protected Vault portfolio?{' '}
          <button
            type="button"
            onClick={() => setNetworkMode('demo')}
            className="underline font-semibold text-[var(--accent-cyan-text)] cursor-pointer"
          >
            Switch to Sample Data
          </button>
          .
        </NoticeBanner>
      )}

      <Modal
        open={tokenModalOpen}
        onClose={() => setTokenModalOpen(false)}
        title="Track Custom ERC-20 Token"
        subtitle="Reads symbol, name, decimals, and live balanceOf from QMS Testnet (19480)."
      >
        <form onSubmit={handleAddToken} className="space-y-4">
          <Input
            label="Contract Address"
            placeholder="0x..."
            value={contractInput}
            onChange={(e) => {
              setContractInput(e.target.value);
              setContractError('');
            }}
            error={contractError}
            className="font-mono-num text-xs"
          />
          <NoticeBanner tone="info">
            Read-only integration. Adding a contract never requests a signature or token approval.
          </NoticeBanner>
          <div className="flex gap-2.5">
            <Button type="button" variant="secondary" onClick={() => setTokenModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" fullWidth loading={addingToken}>
              Read & Track Token
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
