import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Droplets,
  ExternalLink,
  FileSearch,
  Layers,
  Lock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { isValidAddressFormat, shortenAddress } from '../lib/crypto';
import { addressExplorerUrl, QMS_NETWORK_CONFIG } from '../lib/network';
import type { TransactionSimulation } from '../types/wallet';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  NoticeBanner,
  SectionHeader,
} from '../components/ui';

/**
 * Real scannable SVG QR code rendered locally in the browser for the active address.
 */
const AddressQRCode: React.FC<{ address: string }> = ({ address }) => (
  <div className="inline-flex flex-col items-center p-4 rounded-[16px] bg-white border border-[var(--border-subtle)] shadow-xs">
    <QRCodeSVG
      value={address}
      size={176}
      level="M"
      bgColor="#FFFFFF"
      fgColor="#060A12"
      includeMargin={false}
    />
  </div>
);

interface TransferPageProps {
  controlledMode?: 'send' | 'batch' | 'receive';
  onModeChange?: (mode: 'send' | 'batch' | 'receive') => void;
}

export const TransferPage: React.FC<TransferPageProps> = ({
  controlledMode,
  onModeChange,
}) => {
  const {
    networkMode,
    liveQms,
    tokens,
    trustedAddresses,
    vaultRecord,
    settings,
    simulateTransaction,
    executeSend,
    sendRealQmsTransfer,
    notify,
  } = useWallet();

  const [internalMode, setInternalMode] = useState<'send' | 'batch' | 'receive'>('send');
  const mode = controlledMode ?? internalMode;
  const setMode = (next: 'send' | 'batch' | 'receive') => {
    setInternalMode(next);
    onModeChange?.(next);
  };
  const [batchRows, setBatchRows] = useState<Array<{ id: string; to: string; amount: string }>>([
    { id: 'b-1', to: '', amount: '' },
    { id: 'b-2', to: '', amount: '' },
  ]);
  const [batchPasscode, setBatchPasscode] = useState('');
  const [batchError, setBatchError] = useState('');
  const [batchSending, setBatchSending] = useState(false);
  const [batchResults, setBatchResults] = useState<
    Array<{ to: string; amount: string; txHash?: string; explorerUrl?: string; error?: string }>
  >([]);
  const [txKind, setTxKind] = useState<'send' | 'approve'>('send');
  const [tokenSymbol, setTokenSymbol] = useState('QMS');
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [isUnlimited, setIsUnlimited] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [simulating, setSimulating] = useState(false);
  const [simulation, setSimulation] = useState<TransactionSimulation | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [signPasscode, setSignPasscode] = useState('');
  const [signError, setSignError] = useState('');
  const [broadcasting, setBroadcasting] = useState(false);
  const [lastLiveTx, setLastLiveTx] = useState<{ txHash: string; explorerUrl: string } | null>(null);

  const selectedToken = tokens.find((t) => t.symbol === tokenSymbol) ?? tokens[0];
  const isLiveQmsSend = networkMode === 'testnet' && txKind === 'send' && tokenSymbol === 'QMS';
  const activeAvailableBalance = isLiveQmsSend ? liveQms.balanceQms : selectedToken.spending;
  const numericAmount = Number(amount);
  const hasValidAmount = Number.isFinite(numericAmount) && numericAmount > 0;
  const estimatedLiveFee = isLiveQmsSend
    ? (Number(liveQms.gasPriceGwei || '0.1') * 21000) / 1e9
    : 0;
  const balanceAfterSend =
    hasValidAmount && txKind === 'send'
      ? Math.max(0, activeAvailableBalance - numericAmount - estimatedLiveFee)
      : activeAvailableBalance;

  const handlePasteAddress = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setRecipient(text.trim());
        setError('');
      }
    } catch {
      notify('Clipboard access blocked. Paste manually with Ctrl+V.', 'warn');
    }
  };

  const applyPreset = (ratio: number) => {
    if (activeAvailableBalance <= 0) return;
    const reserve = isLiveQmsSend && ratio === 1 ? estimatedLiveFee * 1.2 : 0;
    const val = Math.max(0, activeAvailableBalance * ratio - reserve);
    setAmount(val > 0 ? Number(val.toFixed(6)).toString() : '0');
    setError('');
  };

  const receiveAddress =
    vaultRecord?.displayAddress ?? '0x0000000000000000000000000000000000000000';

  const handleRunIntelligence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidAddressFormat(recipient)) {
      setError('Enter a valid 42-character 0x address format.');
      return;
    }
    const numeric = txKind === 'approve' && isUnlimited ? 0 : Number(amount);
    if (!(txKind === 'approve' && isUnlimited)) {
      if (!Number.isFinite(numeric) || numeric <= 0) {
        setError('Enter a valid positive amount.');
        return;
      }
      if (txKind === 'send') {
        const available = isLiveQmsSend ? liveQms.balanceQms : selectedToken.spending;
        if (numeric > available) {
          setError(
            isLiveQmsSend
              ? `Insufficient live QMS Testnet balance (${liveQms.balanceQms.toFixed(6)} QMS available). Claim free test tokens from the official faucet first.`
              : `Insufficient spending balance (${selectedToken.spending} ${selectedToken.symbol} available). Vaulted funds must be released first.`
          );
          return;
        }
      }
    }

    setError('');
    setSimulating(true);
    window.setTimeout(() => {
      const result = simulateTransaction({
        kind: txKind,
        tokenSymbol,
        amount: numeric,
        recipient,
        isUnlimited,
      });
      setSimulation(result);
      setSimulating(false);
      setReviewOpen(true);
    }, 380);
  };

  const handleConfirmTx = async () => {
    if (!simulation) return;
    if (settings.emergencyFrozen) {
      notify('Blocked: Emergency Freeze is active.', 'danger');
      return;
    }
    const cleanAddr = recipient.trim().toLowerCase();
    const isTrusted = trustedAddresses.some((a) => a.address.toLowerCase() === cleanAddr);
    if (settings.safeMode && !isTrusted) {
      notify('Blocked by Safe Mode: recipient is not in Trusted Addresses.', 'danger');
      return;
    }
    if (isLiveQmsSend) {
      if (vaultRecord?.ephemeralPreview) {
        setSignError('Quick Preview sessions cannot sign live transactions. Create a passcode-protected wallet first.');
        return;
      }
      if (!signPasscode) {
        setSignError('Enter your vault passcode to sign on QMS Testnet.');
        return;
      }
      setSignError('');
      setBroadcasting(true);
      try {
        const res = await sendRealQmsTransfer({
          to: recipient.trim(),
          amountQms: amount.trim(),
          passcode: signPasscode,
          note: note.trim() || undefined,
        });
        setLastLiveTx({ txHash: res.txHash, explorerUrl: res.explorerUrl });
        setSignPasscode('');
        setReviewOpen(false);
        setAmount('');
        setNote('');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Transaction failed.';
        setSignError(
          msg.toLowerCase().includes('operationerror')
            ? 'Incorrect vault passcode.'
            : msg
        );
      } finally {
        setBroadcasting(false);
      }
      return;
    }
    if (txKind === 'send') {
      executeSend({
        tokenSymbol,
        amount: Number(amount),
        recipient: recipient.trim(),
        note: note.trim() || undefined,
        simulation,
      });
    } else {
      notify('Simulated token approval reviewed — no live approval broadcast.', 'info');
    }
    setReviewOpen(false);
    setAmount('');
    setNote('');
  };

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(receiveAddress);
      notify('Preview address copied to clipboard.', 'emerald');
    } catch {
      notify('Could not copy address in this browser.', 'warn');
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 animate-fade-in">
      <SectionHeader
        title="Transfer & Transaction Intelligence"
        description="Simulate every transfer or token approval before signing. Inspect risk labels, gas estimates, contract interactions, and broadcast real QMS Testnet transfers."
        badge={
          <Badge tone={isLiveQmsSend && liveQms.connected ? 'mint' : 'demo'}>
            {isLiveQmsSend && liveQms.connected
              ? 'Live QMS Testnet (#19480)'
              : 'Local Pre-Sign Simulation'}
          </Badge>
        }
      />

      {lastLiveTx && (
        <NoticeBanner tone="emerald" title="Live QMS Testnet Transaction Confirmed">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-num">{shortenAddress(lastLiveTx.txHash, 10, 8)}</span>
            <a
              href={lastLiveTx.explorerUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold underline"
            >
              View on QMSScan <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </NoticeBanner>
      )}

      {/* Mode Switch */}
      <div className="inline-flex flex-wrap p-1 rounded-[12px] bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)]">
        <button
          onClick={() => setMode('send')}
          className={`px-4 py-2 rounded-[9px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
            mode === 'send'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs border border-[var(--border-subtle)]'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          <ArrowUpRight className="w-3.5 h-3.5" /> Send
        </button>
        <button
          onClick={() => setMode('batch')}
          className={`px-4 py-2 rounded-[9px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
            mode === 'batch'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs border border-[var(--border-subtle)]'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" /> Batch send
        </button>
        <button
          onClick={() => setMode('receive')}
          className={`px-4 py-2 rounded-[9px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
            mode === 'receive'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs border border-[var(--border-subtle)]'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          <ArrowDownLeft className="w-3.5 h-3.5" /> Receive
        </button>
      </div>

      {mode === 'send' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card padding="lg" className="lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Prepare Transaction
              </h2>
              <div className="inline-flex rounded-[9px] border border-[var(--border-subtle)] overflow-hidden text-xs">
                <button
                  type="button"
                  onClick={() => setTxKind('send')}
                  className={`px-3 py-1.5 cursor-pointer ${
                    txKind === 'send'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-medium'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Transfer
                </button>
                <button
                  type="button"
                  onClick={() => setTxKind('approve')}
                  className={`px-3 py-1.5 cursor-pointer ${
                    txKind === 'approve'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-medium'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Test Approval
                </button>
              </div>
            </div>

            <form onSubmit={handleRunIntelligence} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Asset (Spending Balance)
                  </label>
                  <select
                    value={tokenSymbol}
                    onChange={(e) => setTokenSymbol(e.target.value)}
                    className="w-full h-10 px-3 rounded-[12px] text-sm bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
                  >
                    {tokens.map((t) => (
                      <option key={t.symbol} value={t.symbol}>
                        {t.symbol} (
                        {networkMode === 'testnet' && t.symbol === 'QMS'
                          ? `${liveQms.balanceQms.toFixed(4)} live`
                          : `${t.spending} demo avail`}
                        )
                      </option>
                    ))}
                  </select>
                </div>

                {txKind === 'approve' && isUnlimited ? (
                  <div className="flex flex-col justify-end">
                    <div className="h-10 px-3 rounded-[12px] border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-text)] text-xs font-semibold flex items-center">
                      Unlimited Allowance Selected
                    </div>
                  </div>
                ) : (
                  <div>
                    <Input
                      label={txKind === 'approve' ? 'Approval Allowance' : 'Amount'}
                      type="number"
                      step="any"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => {
                        setAmount(e.target.value);
                        setError('');
                      }}
                    />
                    {txKind === 'send' && (
                      <div className="mt-1.5 flex items-center gap-1.5">
                        {[
                          { label: '25%', ratio: 0.25 },
                          { label: '50%', ratio: 0.5 },
                          { label: '75%', ratio: 0.75 },
                          { label: 'Max', ratio: 1 },
                        ].map((p) => (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() => applyPreset(p.ratio)}
                            disabled={activeAvailableBalance <= 0}
                            className="px-2 py-0.5 rounded-[7px] text-[10.5px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer transition-colors"
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {txKind === 'approve' && (
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isUnlimited}
                    onChange={(e) => setIsUnlimited(e.target.checked)}
                    className="accent-[#22D3EE]"
                  />
                  Test an unlimited token approval warning
                </label>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    {txKind === 'approve' ? 'Spender Contract Address' : 'Recipient Address'}
                  </label>
                  <button
                    type="button"
                    onClick={handlePasteAddress}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#22D3EE] hover:underline cursor-pointer"
                  >
                    <ClipboardPaste className="w-3 h-3" /> Paste
                  </button>
                </div>
                <Input
                  placeholder="0x..."
                  value={recipient}
                  onChange={(e) => {
                    setRecipient(e.target.value);
                    setError('');
                  }}
                  error={error}
                  className="font-mono-num"
                />
              </div>

              {/* Live Balance After Transfer Preview */}
              {txKind === 'send' && (
                <div className="surface-subtle p-3.5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-secondary)]">Available</span>
                    <span className="font-mono-num text-[var(--text-primary)]">
                      {activeAvailableBalance.toLocaleString(undefined, {
                        maximumFractionDigits: 6,
                      })}{' '}
                      {tokenSymbol}
                    </span>
                  </div>
                  {hasValidAmount && (
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-secondary)]">After this transfer</span>
                      <span
                        className={`font-mono-num font-semibold ${
                          numericAmount > activeAvailableBalance
                            ? 'text-[var(--danger-text)]'
                            : 'text-[var(--accent-text)]'
                        }`}
                      >
                        {numericAmount > activeAvailableBalance
                          ? 'Insufficient balance'
                          : `${balanceAfterSend.toLocaleString(undefined, {
                              maximumFractionDigits: 6,
                            })} ${tokenSymbol}`}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Quick-fill Test Scenarios */}
              <div>
                <span className="block text-[11px] text-[var(--text-muted)] mb-1.5">
                  Try sample intelligence scenarios:
                </span>
                <div className="flex flex-wrap gap-2">
                  {trustedAddresses[0] && (
                    <button
                      type="button"
                      onClick={() => {
                        setTxKind('send');
                        setRecipient(trustedAddresses[0].address);
                        setAmount('125');
                        setError('');
                      }}
                      className="px-2.5 py-1 rounded-full text-[11px] border border-[#22D3EE]/30 bg-[var(--accent-soft)] text-[var(--accent-text)] cursor-pointer hover:opacity-90"
                    >
                      Low Risk · Trusted Address
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setTxKind('send');
                      setRecipient('0x99f1A00d827c2314a05b98E31F00c8e23D42a819');
                      setAmount('500');
                      setError('');
                    }}
                    className="px-2.5 py-1 rounded-full text-[11px] border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-text)] cursor-pointer hover:opacity-90"
                  >
                    High Risk · Flagged Contract
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTxKind('approve');
                      setTokenSymbol('USDC');
                      setIsUnlimited(true);
                      setRecipient('0x6b41e22F9c10A44b7D32E99C14d55a0912E8c412');
                      setError('');
                    }}
                    className="px-2.5 py-1 rounded-full text-[11px] border border-[var(--warn-border)] bg-[var(--warn-bg)] text-[var(--warn-text)] cursor-pointer hover:opacity-90"
                  >
                    High Risk · Unlimited Approval
                  </button>
                </div>
              </div>

              <Input
                label="Private Note (local only)"
                placeholder="Optional memo"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />

              <Button
                type="submit"
                fullWidth
                size="lg"
                loading={simulating}
                icon={<FileSearch className="w-4 h-4" />}
              >
                Simulate & Inspect Before Signing
              </Button>
            </form>
          </Card>

          {/* Right Explainer Column */}
          <Card padding="lg" className="lg:col-span-5 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#22D3EE]" />
                <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Pre-Sign Protection
                </h2>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Every transfer passes through Transaction Intelligence before signing so you can
                read plain-language impact instead of opaque hexadecimal calldata.
              </p>

              <div className="space-y-2.5 text-xs">
                {[
                  {
                    badge: <Badge tone="mint">Low Risk</Badge>,
                    desc: 'Trusted address or verified sample entry with normal parameters.',
                  },
                  {
                    badge: <Badge tone="warn">Caution</Badge>,
                    desc: 'First-time recipient, amount above daily limit, or Safe Mode policy review.',
                  },
                  {
                    badge: <Badge tone="danger">High Risk</Badge>,
                    desc: 'Flagged contract, unlimited token approval, or active emergency freeze.',
                  },
                ].map((row, idx) => (
                  <div key={idx} className="surface-subtle p-3 space-y-1">
                    {row.badge}
                    <p className="text-[var(--text-secondary)] leading-relaxed">{row.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <NoticeBanner tone="info">
              <strong>Important limitation:</strong> A risk checker finding no warning{' '}
              <strong>never</strong> guarantees a transaction is safe. Live gas estimation runs on
              QMS Testnet RPC; full bytecode trace simulation is not yet implemented.
            </NoticeBanner>
          </Card>
        </div>
      ) : mode === 'batch' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card padding="lg" className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Batch Send QMS (2–10 recipients)
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Broadcast sequentially on QMS Testnet (1 transaction per recipient).
                </p>
              </div>
              <Badge tone="neutral">{batchRows.length} / 10</Badge>
            </div>

            <div className="space-y-3">
              {batchRows.map((row, idx) => (
                <div
                  key={row.id}
                  className="surface-subtle p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                >
                  <div className="sm:col-span-7">
                    <Input
                      label={`Recipient ${idx + 1}`}
                      placeholder="0x..."
                      value={row.to}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBatchRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, to: val } : r))
                        );
                        setBatchError('');
                      }}
                      className="font-mono-num text-xs"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <Input
                      label="QMS"
                      type="number"
                      step="any"
                      placeholder="0.00"
                      value={row.amount}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBatchRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, amount: val } : r))
                        );
                        setBatchError('');
                      }}
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end pb-1">
                    {batchRows.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setBatchRows((prev) => prev.filter((r) => r.id !== row.id))
                        }
                        aria-label="Remove recipient"
                        className="p-2 text-[var(--text-muted)] hover:text-[var(--danger-text)] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={<Plus className="w-3.5 h-3.5" />}
              disabled={batchRows.length >= 10}
              onClick={() =>
                setBatchRows((prev) => [
                  ...prev,
                  { id: `b-${Date.now()}`, to: '', amount: '' },
                ])
              }
            >
              Add recipient
            </Button>

            {batchResults.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Batch results
                </div>
                {batchResults.map((res, i) => (
                  <div
                    key={i}
                    className="surface-subtle p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-mono-num text-[var(--text-secondary)]">
                      {shortenAddress(res.to, 6, 4)} · {res.amount} QMS
                    </span>
                    {res.txHash && res.explorerUrl ? (
                      <a
                        href={res.explorerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#22D3EE] hover:underline inline-flex items-center gap-1"
                      >
                        Confirmed <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-[var(--danger-text)]">{res.error ?? 'Failed'}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card padding="lg" className="lg:col-span-5 flex flex-col justify-between space-y-4">
            {(() => {
              const totalQms = batchRows.reduce((acc, r) => {
                const n = Number(r.amount);
                return Number.isFinite(n) && n > 0 ? acc + n : acc;
              }, 0);
              const batchGasReserve = batchRows.length * estimatedLiveFee * 1.25;
              const requiredTotal = totalQms + batchGasReserve;
              const remaining = Math.max(0, liveQms.balanceQms - requiredTotal);
              const insufficientWithGas = requiredTotal > liveQms.balanceQms;
              return (
                <>
                  <div className="space-y-4">
                    <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                      Batch summary
                    </h2>
                    <div className="surface-subtle p-4 space-y-2.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[var(--text-secondary)]">Recipients</span>
                        <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                          {batchRows.length}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-secondary)]">Transactions required</span>
                        <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                          {batchRows.length} (sequential EOA)
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-secondary)]">Total QMS</span>
                        <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                          {totalQms.toFixed(6)} QMS
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-secondary)]">Est. gas reserve</span>
                        <span className="font-mono-num text-[var(--text-secondary)]">
                          ~{batchGasReserve.toFixed(6)} QMS
                        </span>
                      </div>
                      <div className="flex justify-between pt-2 border-t border-[var(--border-subtle)]">
                        <span className="text-[var(--text-secondary)]">After batch</span>
                        <span
                          className={`font-mono-num font-semibold ${
                            insufficientWithGas
                              ? 'text-[var(--danger-text)]'
                              : 'text-[var(--accent-text)]'
                          }`}
                        >
                          {insufficientWithGas
                            ? 'Insufficient (incl. gas)'
                            : `${remaining.toFixed(6)} QMS`}
                        </span>
                      </div>
                    </div>

                    <Input
                      type="password"
                      label="Vault passcode to sign batch"
                      placeholder="Enter vault passcode"
                      value={batchPasscode}
                      onChange={(e) => {
                        setBatchPasscode(e.target.value);
                        setBatchError('');
                      }}
                      error={batchError}
                    />
                  </div>

                  <div className="space-y-3">
                    <Button
                      fullWidth
                      size="lg"
                      loading={batchSending}
                      disabled={networkMode !== 'testnet' || settings.emergencyFrozen}
                      onClick={async () => {
                        if (settings.emergencyFrozen) {
                          setBatchError('Blocked: Emergency Freeze is active.');
                          return;
                        }
                        if (vaultRecord?.ephemeralPreview) {
                          setBatchError('Quick Preview sessions cannot sign live batch transactions. Create a passcode-protected wallet first.');
                          return;
                        }
                        const invalid = batchRows.some(
                          (r) => !isValidAddressFormat(r.to) || !(Number(r.amount) > 0)
                        );
                        if (invalid) {
                          setBatchError('Enter a valid 0x address and positive amount in every row.');
                          return;
                        }
                        if (settings.safeMode) {
                          const untrusted = batchRows.find(
                            (r) =>
                              !trustedAddresses.some(
                                (t) => t.address.toLowerCase() === r.to.trim().toLowerCase()
                              )
                          );
                          if (untrusted) {
                            setBatchError(
                              `Blocked by Safe Mode: ${shortenAddress(untrusted.to.trim(), 6, 4)} is not in Trusted Addresses.`
                            );
                            return;
                          }
                        }
                        const qmsPrice = tokens.find((t) => t.symbol === 'QMS')?.priceUsd ?? 0;
                        if (qmsPrice > 0 && totalQms * qmsPrice > settings.dailySpendingLimitUsd) {
                          setBatchError(
                            `Batch exceeds configured daily limit ($${settings.dailySpendingLimitUsd.toLocaleString()}).`
                          );
                          return;
                        }
                        if (insufficientWithGas) {
                          setBatchError('Total amount plus estimated gas reserve exceeds your live QMS balance.');
                          return;
                        }
                        if (!batchPasscode) {
                          setBatchError('Enter your vault passcode to sign on QMS Testnet.');
                          return;
                        }
                        setBatchSending(true);
                        setBatchError('');
                        setBatchResults([]);
                        const out: typeof batchResults = [];
                        for (const row of batchRows) {
                          try {
                            const res = await sendRealQmsTransfer({
                              to: row.to.trim(),
                              amountQms: row.amount.trim(),
                              passcode: batchPasscode,
                              note: 'Sequential batch transfer',
                            });
                            out.push({
                              to: row.to.trim(),
                              amount: row.amount,
                              txHash: res.txHash,
                              explorerUrl: res.explorerUrl,
                            });
                          } catch (err) {
                            out.push({
                              to: row.to.trim(),
                              amount: row.amount,
                              error: err instanceof Error ? err.message : 'Failed',
                            });
                            break;
                          }
                        }
                        setBatchResults(out);
                        setBatchSending(false);
                        setBatchPasscode('');
                      }}
                    >
                      Sign & send batch on QMS Testnet
                    </Button>
                    <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                      Because standard EOA accounts do not bundle UserOps, each recipient is sent
                      as its own confirmed transaction. One-signature batching requires a deployed
                      smart account.
                    </p>
                  </div>
                </>
              );
            })()}
          </Card>
        </div>
      ) : (
        <Card padding="lg" className="max-w-lg mx-auto text-center">
          <Badge tone="mint" className="mx-auto">
            QMS Testnet (Chain ID 19480) · EVM Address
          </Badge>
          <h2 className="font-display text-xl font-bold text-[var(--text-primary)] mt-3">
            Receive Official Test QMS
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Standard BIP-44 EVM address derived from your encrypted recovery phrase. Matches
            MetaMask 1:1.
          </p>

          <div className="my-5 flex justify-center">
            <AddressQRCode address={receiveAddress} />
          </div>

          <div className="surface-subtle p-3.5 font-mono-num text-xs text-[var(--text-primary)] break-all">
            {receiveAddress}
          </div>

          <Button
            fullWidth
            className="mt-4"
            icon={<Copy className="w-4 h-4" />}
            onClick={handleCopyAddress}
          >
            Copy QMS Testnet Address
          </Button>

          <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href={QMS_NETWORK_CONFIG.faucetUrl}
              target="_blank"
              rel="noreferrer"
              className="h-10 px-4 rounded-[12px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[#22D3EE]/30 hover:opacity-90 transition-opacity"
            >
              <Droplets className="w-3.5 h-3.5" /> Official Testnet Faucet
            </a>
            <a
              href={addressExplorerUrl(receiveAddress)}
              target="_blank"
              rel="noreferrer"
              className="h-10 px-4 rounded-[12px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" /> View on QMSScan
            </a>
          </div>

          <NoticeBanner tone="info" className="mt-4 text-left">
            Testnet QMS tokens carry <strong>no real-world value</strong>. Paste this address into{' '}
            <code>faucet.testnet.qms.finance</code> to claim official test tokens, then press{' '}
            <strong>Refresh</strong> on Home.
          </NoticeBanner>
        </Card>
      )}

      {/* Transaction Intelligence Review Modal */}
      <Modal
        open={reviewOpen && Boolean(simulation)}
        onClose={() => setReviewOpen(false)}
        title="Transaction Intelligence Review"
        subtitle="Inspect simulated outcome before confirming."
      >
        {simulation && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <Badge
                tone={
                  simulation.riskLevel === 'high'
                    ? 'danger'
                    : simulation.riskLevel === 'caution'
                    ? 'warn'
                    : 'mint'
                }
                icon={
                  simulation.riskLevel === 'high' ? (
                    <ShieldAlert className="w-3.5 h-3.5" />
                  ) : simulation.riskLevel === 'caution' ? (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )
                }
              >
                {simulation.riskLevel === 'high'
                  ? 'High Risk'
                  : simulation.riskLevel === 'caution'
                  ? 'Caution'
                  : 'Low Risk'}
              </Badge>
              <Badge tone="demo">Simulated Check</Badge>
            </div>

            <div className="surface-subtle p-4">
              <div className="text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)] font-medium mb-1">
                Plain-Language Summary
              </div>
              <p className="text-sm font-medium text-[var(--text-primary)] leading-relaxed">
                {simulation.summary}
              </p>
            </div>

            {simulation.warnings.length > 0 && (
              <NoticeBanner
                tone={simulation.riskLevel === 'high' ? 'danger' : 'warn'}
                title="Warnings Detected"
              >
                <ul className="list-disc list-inside space-y-1 mt-0.5">
                  {simulation.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </NoticeBanner>
            )}

            <div className="surface-subtle p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-secondary)]">Recipient / Spender</span>
                <span className="font-mono-num text-[var(--text-primary)]">
                  {simulation.recipientLabel ?? shortenAddress(recipient, 8, 6)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-secondary)]">Verification Status</span>
                <span
                  className={
                    simulation.recipientVerified
                      ? 'text-[var(--accent-text)] font-medium'
                      : 'text-[var(--warn-text)] font-medium'
                  }
                >
                  {simulation.recipientVerified ? 'Verified Sample Entry' : 'Unverified / Unknown'}
                </span>
              </div>
              {simulation.contractNote && (
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">Contract Interaction</span>
                  <span className="text-[var(--text-primary)] text-right">
                    {simulation.contractNote}
                  </span>
                </div>
              )}
              {simulation.approvalDetail && (
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">Token Approval</span>
                  <span
                    className={
                      simulation.approvalDetail.isUnlimited
                        ? 'font-semibold text-[var(--danger-text)]'
                        : 'text-[var(--text-primary)]'
                    }
                  >
                    {simulation.approvalDetail.amount} ({simulation.approvalDetail.token})
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-[var(--text-secondary)]">Estimated Gas Fee (Sim)</span>
                <span className="font-mono-num text-[var(--text-primary)]">
                  {simulation.gasFeeQms.toFixed(3)} QMS (~${simulation.gasFeeUsd.toFixed(3)})
                </span>
              </div>
            </div>

            <div className="text-[11px] text-[var(--text-muted)] space-y-1">
              <div className="font-medium text-[var(--text-secondary)]">Checks run locally:</div>
              <ul className="grid grid-cols-1 gap-0.5">
                {simulation.checksCompleted.map((c) => (
                  <li key={c} className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3 h-3 text-[#22D3EE] shrink-0" /> {c}
                  </li>
                ))}
              </ul>
            </div>

            <NoticeBanner tone="info">{simulation.limitationsNote}</NoticeBanner>

            {isLiveQmsSend && (
              <div className="surface-subtle p-3.5 space-y-2 border-[#22D3EE]/30">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-text)]">
                  <Lock className="w-3.5 h-3.5" /> Live QMS Testnet Signing (Chain ID 19480)
                </div>
                <Input
                  type="password"
                  placeholder="Enter vault passcode to sign & broadcast"
                  value={signPasscode}
                  onChange={(e) => {
                    setSignPasscode(e.target.value);
                    setSignError('');
                  }}
                  error={signError}
                />
              </div>
            )}

            <div className="flex gap-2.5">
              <Button
                variant="secondary"
                onClick={() => {
                  setReviewOpen(false);
                  setSignError('');
                }}
              >
                Cancel
              </Button>
              <Button
                fullWidth
                loading={broadcasting}
                variant={simulation.riskLevel === 'high' ? 'danger' : 'primary'}
                onClick={handleConfirmTx}
              >
                {txKind === 'approve'
                  ? 'Acknowledge Demo Review'
                  : isLiveQmsSend
                  ? 'Sign & Send on QMS Testnet'
                  : simulation.riskLevel === 'high'
                  ? 'Proceed Anyway (Demo)'
                  : 'Confirm Demo Transfer'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
