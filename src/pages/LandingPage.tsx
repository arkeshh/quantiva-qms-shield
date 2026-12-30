import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Clock,
  Cpu,
  ExternalLink,
  Lock,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sun,
  XCircle,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { QMS_NETWORK_CONFIG } from '../lib/network';
import { QuantivaMark, QuantivaWordmark } from '../components/QuantivaLogo';
import { Badge, Button, Card } from '../components/ui';

interface LandingPageProps {
  onOpenWallet: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'Is Quantiva quantum-safe today?',
    a: 'No. QMS Testnet uses hybrid ML-DSA-44 + Ed25519 for block finality, while user accounts in this wallet currently sign with classical EVM ECDSA (secp256k1). Accounts will only be labeled quantum-safe after post-quantum validator contracts are integrated and audited.',
  },
  {
    q: 'Does Quantiva store my seed phrase on any server?',
    a: 'No. Recovery phrases are generated locally using BIP-39 browser entropy and encrypted with Web Crypto AES-256-GCM + PBKDF2-SHA256 (600,000 iterations). You can also download an encrypted .json backup.',
  },
  {
    q: 'Are Protected Vault time-locks enforced on-chain right now?',
    a: 'Not yet. The live QMS Testnet RPC connection, BIP-44 EVM addresses, balances, custom ERC-20 reads, and native QMS transfers are live. Protected Vault time-locks, withdrawal cancellation, and guardian approvals are currently local UI previews awaiting Solidity deployment on Chain ID 19480.',
  },
  {
    q: 'Can I import the same wallet into MetaMask?',
    a: 'Yes. Quantiva uses the standard BIP-44 derivation path m/44\'/60\'/0\'/0/0, so your 12-word phrase produces the exact same QMS Testnet address in MetaMask or Rabby.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenWallet }) => {
  const { liveQms, settings, toggleTheme, vaultRecord } = useWallet();
  const [attackMode, setAttackMode] = useState<'hot' | 'vault'>('vault');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-body)] flex flex-col">
      {/* Sticky Minimal Top Navigation */}
      <header className="sticky top-0 z-40 h-16 border-b border-[var(--border-subtle)] bg-[var(--bg-app)]/92 backdrop-blur-md">
        <div className="max-w-[1160px] mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-4">
          <QuantivaWordmark size="sm" subtitle="QMS Shield" />

          <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[var(--text-secondary)]">
            <a href="#vault-model" className="hover:text-[var(--text-primary)] transition-colors">
              Vault model
            </a>
            <a href="#capabilities" className="hover:text-[var(--text-primary)] transition-colors">
              Capabilities
            </a>
            <a href="#status" className="hover:text-[var(--text-primary)] transition-colors">
              Status
            </a>
            <a href="#faq" className="hover:text-[var(--text-primary)] transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:block">
              <Badge
                tone={liveQms.connected ? 'mint' : 'neutral'}
                icon={
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      liveQms.connected ? 'bg-[#22D3EE]' : 'bg-[#8B9BB4]'
                    }`}
                  />
                }
              >
                {liveQms.connected
                  ? `QMS Testnet #${liveQms.blockNumber?.toLocaleString()}`
                  : 'QMS Testnet · 19480'}
              </Badge>
            </div>
            <button
              onClick={toggleTheme}
              aria-label="Toggle dark or light mode"
              className="w-9 h-9 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
            <Button
              size="sm"
              onClick={onOpenWallet}
              icon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              {vaultRecord ? 'Open dashboard' : 'Launch platform'}
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-[1160px] mx-auto px-5 sm:px-8 pt-14 sm:pt-20 pb-16 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--accent-text)] bg-[var(--accent-soft)] border border-[#22D3EE]/25 px-3 py-1 rounded-full">
                <span>Native QMS Testnet wallet</span>
                <span className="text-[var(--text-muted)]">·</span>
                <span>Chain ID {QMS_NETWORK_CONFIG.chainId}</span>
              </div>

              <h1 className="font-display text-4xl sm:text-[50px] font-bold tracking-[-0.035em] leading-[1.06] text-[var(--text-primary)]">
                Separate what you spend from what you protect.
              </h1>

              <p className="text-[15.5px] sm:text-[17px] leading-relaxed text-[var(--text-secondary)] max-w-xl">
                Quantiva pairs a live QMS Testnet wallet and local AES-256-GCM encryption with a
                time-locked vault design, plain-language transaction checks, and direct visibility
                into how your account signs.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button size="lg" onClick={onOpenWallet} icon={<ArrowRight className="w-4 h-4" />}>
                  {vaultRecord ? 'Open wallet dashboard' : 'Create or open wallet'}
                </Button>
                <a
                  href="https://github.com/arkeshh/quantiva-qms-shield"
                  target="_blank"
                  rel="noreferrer"
                  className="h-12 px-5 rounded-[12px] text-sm font-medium inline-flex items-center gap-2 border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors"
                >
                  Source on GitHub <ExternalLink className="w-4 h-4 text-[var(--text-secondary)]" />
                </a>
              </div>

              <p className="text-xs text-[var(--text-muted)]">
                Testnet only. Keys never leave your browser in plaintext.
              </p>
            </div>

            {/* Live Network Telemetry Card */}
            <div className="lg:col-span-5">
              <Card padding="lg" className="border-[var(--border-strong)]">
                <div className="panel-accent-line h-px -mx-6 -mt-6 mb-5" />
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
                  <div className="flex items-center gap-2.5">
                    <QuantivaMark size={28} />
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        QMS Testnet Live
                      </div>
                      <div className="text-[11px] font-mono-num text-[var(--text-muted)]">
                        rpc.testnet.qms.finance
                      </div>
                    </div>
                  </div>
                  <Badge tone={liveQms.connected ? 'mint' : 'warn'}>
                    {liveQms.connected ? 'Online' : 'Syncing'}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-3 my-5">
                  <div className="surface-subtle p-3.5">
                    <div className="text-[11px] text-[var(--text-muted)]">Block height</div>
                    <div className="mt-1 font-mono-num text-lg font-bold text-[var(--text-primary)]">
                      {liveQms.blockNumber ? `#${liveQms.blockNumber.toLocaleString()}` : '—'}
                    </div>
                  </div>
                  <div className="surface-subtle p-3.5">
                    <div className="text-[11px] text-[var(--text-muted)]">Gas price</div>
                    <div className="mt-1 font-mono-num text-lg font-bold text-[var(--text-primary)]">
                      {liveQms.gasPriceGwei ? `${liveQms.gasPriceGwei} Gwei` : '—'}
                    </div>
                  </div>
                  <div className="surface-subtle p-3.5">
                    <div className="text-[11px] text-[var(--text-muted)]">RPC latency</div>
                    <div className="mt-1 font-mono-num text-base font-semibold text-[var(--text-primary)]">
                      {liveQms.latencyMs !== null ? `${liveQms.latencyMs} ms` : '—'}
                    </div>
                  </div>
                  <div className="surface-subtle p-3.5">
                    <div className="text-[11px] text-[var(--text-muted)]">Chain ID</div>
                    <div className="mt-1 font-mono-num text-base font-semibold text-[var(--text-primary)]">
                      {QMS_NETWORK_CONFIG.chainId} ({QMS_NETWORK_CONFIG.chainIdHex})
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-xs border-t border-[var(--border-subtle)] pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-secondary)]">Consensus</span>
                    <span className="font-medium text-[var(--text-primary)]">PoUW</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-secondary)]">Network finality</span>
                    <span className="font-medium text-[var(--text-primary)]">
                      ML-DSA-44 + Ed25519
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-secondary)]">Wallet account signing</span>
                    <span className="font-medium text-[var(--warn-text)]">
                      ECDSA (secp256k1)
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                  <a
                    href={QMS_NETWORK_CONFIG.faucetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-[#22D3EE] hover:underline inline-flex items-center gap-1"
                  >
                    Testnet faucet <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={QMS_NETWORK_CONFIG.explorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
                  >
                    QMSScan <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* Interactive Attack Timeline: Hot Key vs Protected Vault */}
        <section
          id="vault-model"
          className="border-y border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/55 py-16 sm:py-20"
        >
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
              <div className="max-w-xl">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent-text)]">
                  Why a two-layer wallet
                </p>
                <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[var(--text-primary)]">
                  One wrong signature shouldn&apos;t empty your entire reserve.
                </h2>
                <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                  Compare what happens after a compromised key or bad token approval.
                </p>
              </div>

              <div className="inline-flex p-1 rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] shrink-0">
                <button
                  onClick={() => setAttackMode('hot')}
                  className={`px-4 py-2 rounded-[9px] text-xs font-semibold cursor-pointer transition-colors ${
                    attackMode === 'hot'
                      ? 'bg-[var(--danger-bg)] text-[var(--danger-text)] border border-[var(--danger-border)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Standard hot wallet
                </button>
                <button
                  onClick={() => setAttackMode('vault')}
                  className={`px-4 py-2 rounded-[9px] text-xs font-semibold cursor-pointer transition-colors ${
                    attackMode === 'vault'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[#22D3EE]/30'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Quantiva Vault model
                </button>
              </div>
            </div>

            {attackMode === 'hot' ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-fade-in">
                {[
                  {
                    step: 'T + 0 min',
                    icon: <ShieldAlert className="w-4 h-4 text-[var(--danger-text)]" />,
                    title: 'Compromised signature',
                    body: 'A phishing site or leaked key signs an unlimited approval or direct transfer.',
                  },
                  {
                    step: 'T + 10 sec',
                    icon: <XCircle className="w-4 h-4 text-[var(--danger-text)]" />,
                    title: 'Instant settlement',
                    body: 'Because the full balance sits in one unlocked key, the drain executes immediately.',
                  },
                  {
                    step: 'Outcome',
                    icon: <ShieldAlert className="w-4 h-4 text-[var(--danger-text)]" />,
                    title: 'No recovery window',
                    body: 'Once confirmed on-chain, there is no delay period to notice or cancel the exit.',
                  },
                ].map((item) => (
                  <Card key={item.step} className="border-[var(--danger-border)]/70">
                    <div className="flex items-center justify-between text-xs font-mono-num text-[var(--danger-text)] mb-3">
                      <span>{item.step}</span>
                      {item.icon}
                    </div>
                    <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {item.body}
                    </p>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-fade-in">
                {[
                  {
                    step: 'T + 0 min',
                    icon: <ShieldAlert className="w-4 h-4 text-[var(--warn-text)]" />,
                    title: 'Compromised spending key',
                    body: 'Risk is limited to the smaller daily spending balance. Long-term reserves sit in the Vault.',
                  },
                  {
                    step: 'T + 10 sec',
                    icon: <Clock className="w-4 h-4 text-[#22D3EE]" />,
                    title: '48-hour exit delay starts',
                    body: 'An unauthorized vault withdrawal enters a cooling-off queue requiring optional guardian sign-off.',
                  },
                  {
                    step: 'T + 12 hr',
                    icon: <ShieldCheck className="w-4 h-4 text-[#22D3EE]" />,
                    title: 'Cancel & freeze',
                    body: 'You cancel the queued withdrawal and trigger an emergency freeze before funds leave.',
                  },
                ].map((item) => (
                  <Card key={item.step} className="border-[#22D3EE]/30">
                    <div className="flex items-center justify-between text-xs font-mono-num text-[var(--accent-text)] mb-3">
                      <span>{item.step}</span>
                      {item.icon}
                    </div>
                    <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {item.body}
                    </p>
                  </Card>
                ))}
              </div>
            )}

            <p className="mt-4 text-[11.5px] text-[var(--text-muted)]">
              Concept illustration of the Protected Vault architecture. Vault time-locks are
              currently local UI previews; on-chain Solidity enforcement on QMS Testnet is the next
              milestone.
            </p>
          </div>
        </section>

        {/* Core Capabilities */}
        <section id="capabilities" className="max-w-[1160px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
          <div className="max-w-xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent-text)]">
              Built for everyday use
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[var(--text-primary)]">
              Everything needed on QMS Testnet, without clutter.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                num: '01',
                icon: <Lock className="w-5 h-5 text-[#22D3EE]" />,
                title: 'Encrypted local custody',
                desc: 'Standard BIP-39/44 wallet generation encrypted with Web Crypto AES-256-GCM + PBKDF2-SHA256. Export and restore encrypted .json backups anytime.',
              },
              {
                num: '02',
                icon: <ShieldCheck className="w-5 h-5 text-[#22D3EE]" />,
                title: 'Pre-sign clarity',
                desc: 'Balance-after-transfer preview, 25/50/75/Max presets, saved contacts, custom ERC-20 balance reader, multi-recipient batch send, and scannable QR receive.',
              },
              {
                num: '03',
                icon: <Cpu className="w-5 h-5 text-[#22D3EE]" />,
                title: 'Clear crypto status',
                desc: 'Distinguishes QMS Network’s hybrid ML-DSA-44 + Ed25519 finality from classical ECDSA account signing. No inflated security claims.',
              },
            ].map((item) => (
              <Card key={item.num} padding="lg" className="flex flex-col">
                <div className="flex items-center justify-between mb-5">
                  {item.icon}
                  <span className="font-mono-num text-xs text-[var(--text-muted)]">{item.num}</span>
                </div>
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {item.desc}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* Honest Current Status Matrix */}
        <section
          id="status"
          className="border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/55 py-16 sm:py-20"
        >
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8">
            <div className="max-w-xl mb-8">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent-text)]">
                Current build status
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[var(--text-primary)]">
                What runs live today vs. what comes next.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card padding="lg">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                    Live on QMS Testnet (19480)
                  </h3>
                  <Badge tone="mint">Working</Badge>
                </div>
                <ul className="space-y-2.5 text-xs text-[var(--text-secondary)]">
                  <li>• BIP-39 / BIP-44 EVM wallet generation & import</li>
                  <li>• AES-256-GCM local encryption + .json backup & restore</li>
                  <li>• Live RPC block height, gas price, balance & native QMS sends</li>
                  <li>• Custom ERC-20 contract reader (live balanceOf)</li>
                  <li>• Saved contacts, sequential batch send & QR receive</li>
                  <li>• Direct Faucet, QMSScan & developer network manifest</li>
                </ul>
              </Card>

              <Card padding="lg">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                    Local preview / upcoming contracts
                  </h3>
                  <Badge tone="warn">Next milestone</Badge>
                </div>
                <ul className="space-y-2.5 text-xs text-[var(--text-secondary)]">
                  <li>• On-chain Protected Vault Solidity contracts (time-lock & cancel)</li>
                  <li>• Guardian co-approval & on-chain emergency freeze</li>
                  <li>• Live RPC transaction trace & threat intelligence feeds</li>
                  <li>• WalletConnect v2 & owner-wallet smart-account migration</li>
                  <li>• FIDO2 / WebAuthn RP server verification</li>
                  <li>• Post-quantum user-account signature validator integration</li>
                </ul>
              </Card>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="max-w-[780px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
          <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)] text-center mb-8">
            Common questions
          </h2>
          <div className="space-y-2.5">
            {FAQ_ITEMS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="surface-card overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform duration-150 ${
                        open ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {open && (
                    <div className="px-5 pb-4 text-xs leading-relaxed text-[var(--text-secondary)] border-t border-[var(--border-subtle)] pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-10 text-center">
            <Button size="lg" onClick={onOpenWallet} icon={<ArrowRight className="w-4 h-4" />}>
              {vaultRecord ? 'Open wallet dashboard' : 'Open Quantiva wallet'}
            </Button>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-subtle)] py-8">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
          <div className="flex items-center gap-3">
            <QuantivaWordmark size="sm" />
            <span className="hidden sm:inline text-[var(--text-muted)]">·</span>
            <span className="hidden sm:inline">Your assets. Your control. Your protection.</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a
              href="https://github.com/arkeshh/quantiva-qms-shield"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--text-primary)]"
            >
              GitHub
            </a>
            <a
              href={QMS_NETWORK_CONFIG.explorerUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--text-primary)]"
            >
              QMSScan
            </a>
            <a
              href={QMS_NETWORK_CONFIG.faucetUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--text-primary)]"
            >
              Faucet
            </a>
            <a
              href={QMS_NETWORK_CONFIG.twitterUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--text-primary)]"
            >
              @QMSNetwork
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
