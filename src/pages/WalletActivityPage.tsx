import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  ShieldAlert,
  Unlock,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { shortenAddress } from '../lib/crypto';
import { addressExplorerUrl, txExplorerUrl } from '../lib/network';
import type { TransactionRecord } from '../types/wallet';
import { Badge, Button, Card, EmptyState, KeyValueRow, Modal, SectionHeader } from '../components/ui';

type ActivityFilter = 'live' | 'all' | 'confirmed' | 'failed' | 'demo';

export const WalletActivityPage: React.FC = () => {
  const { transactions, vaultRecord, setWalletTab } = useWallet();
  const [filter, setFilter] = useState<ActivityFilter>('live');
  const [selected, setSelected] = useState<TransactionRecord | null>(null);

  const liveCount = transactions.filter((t) => !t.isDemo).length;
  const failedCount = transactions.filter((t) => t.status === 'failed').length;

  const filtered = transactions.filter((tx) => {
    if (filter === 'live') return !tx.isDemo;
    if (filter === 'demo') return tx.isDemo;
    if (filter === 'confirmed') return tx.status === 'confirmed';
    if (filter === 'failed') return tx.status === 'failed';
    return true;
  });

  const renderIcon = (tx: TransactionRecord) => {
    if (tx.status === 'failed') return <ShieldAlert className="w-4 h-4 text-[var(--danger-text)]" />;
    if (tx.status === 'pending') return <Clock className="w-4 h-4 text-[var(--warn-text)]" />;
    if (tx.type === 'vault_lock') return <Lock className="w-4 h-4 text-[var(--accent-cyan)]" />;
    if (tx.type === 'vault_release') return <Unlock className="w-4 h-4 text-[var(--live-text)]" />;
    return <ArrowUpRight className="w-4 h-4 text-[var(--accent-cyan)]" />;
  };

  const renderStatusBadge = (status: TransactionRecord['status']) => {
    switch (status) {
      case 'confirmed':
        return (
          <Badge tone="emerald" icon={<CheckCircle2 className="w-3 h-3" />}>
            Confirmed
          </Badge>
        );
      case 'failed':
        return (
          <Badge tone="danger" icon={<AlertTriangle className="w-3 h-3" />}>
            Failed
          </Badge>
        );
      case 'pending':
        return (
          <Badge tone="warn" icon={<Clock className="w-3 h-3" />}>
            Pending
          </Badge>
        );
      default:
        return <Badge tone="neutral">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeader
        title="Activity"
        description="Accurate session history separating verified QMS Testnet transactions from local preview records. Failed transactions are explicitly flagged and never counted as confirmed spend."
        action={
          vaultRecord && (
            <a
              href={addressExplorerUrl(vaultRecord.displayAddress)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[9px] text-xs font-medium border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors"
            >
              Full History on QMSScan <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'live', label: `Live Testnet (${liveCount})` },
            { id: 'all', label: `All (${transactions.length})` },
            { id: 'confirmed', label: 'Confirmed' },
            { id: 'failed', label: `Failed (${failedCount})` },
            { id: 'demo', label: 'Sample Demo' },
          ] as const
        ).map((item) => {
          const active = filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-3 py-1.5 rounded-[9px] text-xs font-semibold border cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--accent-cyan-soft)] text-[var(--accent-cyan-text)] border-[var(--accent-cyan)]/30'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <Card padding="none" className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Activity className="w-5 h-5" />}
            title={
              filter === 'live'
                ? 'No live QMS Testnet transactions yet'
                : filter === 'failed'
                ? 'No failed transactions recorded'
                : 'No matching activity records'
            }
            description={
              filter === 'live'
                ? 'Transactions signed and broadcast from this session on Chain ID 19480 will appear here. Quantiva never fabricates on-chain records.'
                : 'Adjust the filter above to inspect other session records.'
            }
            action={
              filter === 'live' ? (
                <Button size="sm" onClick={() => setWalletTab('send')}>
                  Send QMS
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {filtered.map((tx) => (
              <button
                key={tx.id}
                type="button"
                onClick={() => setSelected(tx)}
                className="w-full px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-[var(--bg-surface-subtle)]/70 transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-[10px] bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0 mt-0.5">
                    {renderIcon(tx)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-[var(--text-primary)] capitalize">
                        {tx.type.replace('_', ' ')} · {tx.amount} {tx.tokenSymbol}
                      </span>
                      {renderStatusBadge(tx.status)}
                      {tx.isDemo && <Badge tone="demo">Demo</Badge>}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--text-secondary)] font-mono-num truncate">
                      {tx.counterpartyLabel ?? shortenAddress(tx.counterparty, 10, 8)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 text-xs">
                  <span className="font-mono-num text-[var(--text-muted)]">
                    {new Date(tx.timestamp).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  {!tx.isDemo && (
                    <span className="font-mono-num text-[var(--accent-cyan-text)]">
                      {shortenAddress(tx.txHash, 6, 4)}
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Transaction Details"
        subtitle={selected?.isDemo ? 'Local preview record (no blockchain tx)' : 'QMS Testnet (Chain ID 19480)'}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              {renderStatusBadge(selected.status)}
              <Badge tone={selected.isDemo ? 'demo' : 'cyan'}>
                {selected.isDemo ? 'Simulated' : 'Live Testnet'}
              </Badge>
            </div>
            <div className="surface-subtle px-4 py-1 divide-y divide-[var(--border-subtle)]">
              <KeyValueRow label="Type" value={selected.type.replace('_', ' ')} />
              <KeyValueRow
                label="Amount"
                mono
                value={`${selected.amount} ${selected.tokenSymbol}`}
              />
              <KeyValueRow
                label="Counterparty"
                mono
                value={shortenAddress(selected.counterparty, 10, 8)}
              />
              <KeyValueRow
                label="Network fee"
                mono
                value={`${selected.networkFeeQms.toFixed(6)} QMS`}
              />
              <KeyValueRow
                label="Timestamp"
                mono
                value={new Date(selected.timestamp).toLocaleString()}
              />
              <KeyValueRow
                label="Tx Hash"
                mono
                value={shortenAddress(selected.txHash, 10, 8)}
              />
            </div>
            {selected.note && (
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {selected.note}
              </p>
            )}
            <div className="flex gap-2.5">
              <Button variant="secondary" fullWidth onClick={() => setSelected(null)}>
                Close
              </Button>
              {!selected.isDemo && (
                <a
                  href={txExplorerUrl(selected.txHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="h-10 px-4 rounded-[10px] text-sm font-medium bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white inline-flex items-center justify-center gap-1.5 w-full transition-colors"
                >
                  View on QMSScan <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
