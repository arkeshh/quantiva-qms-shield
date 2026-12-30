import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  Copy,
  Cpu,
  ExternalLink,
  Layers,
  Lock,
  Menu,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Wallet as WalletIcon,
  X,
  XCircle,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { QMS_NETWORK_CONFIG } from '../lib/network';
import { QuantivaMark, QuantivaWordmark } from '../components/QuantivaLogo';
import { Badge, Button, Card, StatusDot } from '../components/ui';

interface LandingPageProps {
  onOpenWallet: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'Is Quantiva quantum-safe today?',
    a: 'No. QMS Testnet uses hybrid ML-DSA-44 + Ed25519 for network block finality, while user accounts in this wallet sign with classical EVM ECDSA (secp256k1). Quantiva will never claim quantum-safe accounts until post-quantum validator contracts are deployed, integrated, and independently audited.',
  },
  {
    q: 'Does Quantiva store my seed phrase on any server?',
    a: 'No. Recovery phrases are generated locally with BIP-39 browser entropy and encrypted at rest using Web Crypto AES-256-GCM + PBKDF2-SHA256 (600,000 iterations for new vaults). Browser-side encryption protects stored data at rest; it cannot defend against active XSS or malicious browser extensions.',
  },
  {
    q: 'Are Protected Vault time-locks enforced on-chain right now?',
    a: 'Not yet. Live QMS Testnet RPC telemetry, BIP-44 EVM derivation, ERC-20 balance reads, and native QMS transfers run live on Chain ID 19480. Protected Vault time-locks, withdrawal cancellation, and guardian approvals are local interactive previews pending Solidity deployment.',
  },
  {
    q: 'Can I import the same wallet into MetaMask or Rabby?',
    a: "Yes. Quantiva derives keys using the standard BIP-44 EVM path m/44'/60'/0'/0/0, producing the exact same QMS Testnet address in MetaMask, Rabby, or any standard EVM wallet.",
  },
  {
    q: 'Does testnet QMS have a real-world USD value?',
    a: 'No. Live QMS Testnet balances carry zero real-world monetary value. Live transfer policies and daily limits operate strictly in QMS units — never multiplied by demo USD prices.',
  },
  {
    q: 'How are failed or reverted transactions handled?',
    a: 'Quantiva verifies receipt.status === 1 after block inclusion. Reverted or unconfirmed broadcasts are explicitly surfaced as failed, never marked confirmed, and never counted toward daily confirmed spend.',
  },
];

const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Local Custody',
    tech: 'AES-256-GCM · PBKDF2 600k',
    status: 'LIVE' as const,
    detail: 'Encrypted browser vault envelope with zero plaintext storage.',
  },
  {
    step: '02',
    title: 'Policy Engine',
    tech: 'Freeze · Safe Mode · Limit',
    status: 'LIVE' as const,
    detail: 'Unified pre-sign checks enforced identically across Single & Batch sends.',
  },
  {
    step: '03',
    title: 'EVM Signer',
    tech: "BIP-44 · secp256k1 ECDSA",
    status: 'LIVE' as const,
    detail: 'Standard MetaMask-compatible signing with live Chain ID 19480 checks.',
  },
  {
    step: '04',
    title: 'QMS Testnet',
    tech: 'PoUW · ML-DSA-44 + Ed25519',
    status: 'LIVE' as const,
    detail: 'Direct RPC submission, receipt verification & QMSScan explorer links.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenWallet }) => {
  const { liveQms, settings, toggleTheme, navigate, setWalletTab } = useWallet();
  const [previewTab, setPreviewTab] = useState<'wallet' | 'sentinel' | 'lab'>('wallet');
  const [attackMode, setAttackMode] = useState<'hot' | 'vault'>('vault');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedRpc, setCopiedRpc] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);

  const closeMobileMenu = (restoreFocus = false) => {
    setMobileMenuOpen(false);
    if (restoreFocus) {
      window.setTimeout(() => menuBtnRef.current?.focus(), 0);
    }
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMobileMenu(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  const openModule = (route: 'dashboard' | 'wallet' | 'sentinel' | 'crypto-lab' | 'developer') => {
    if (route === 'wallet') setWalletTab('overview');
    navigate(route);
  };

  const copyRpc = async () => {
    try {
      await navigator.clipboard.writeText(QMS_NETWORK_CONFIG.rpcUrl);
      setCopiedRpc(true);
      window.setTimeout(() => setCopiedRpc(false), 1500);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-body)] flex flex-col">
      {/* Sticky Precision Top Navigation */}
      <header className="sticky top-0 z-50 h-16 border-b border-[var(--border-subtle)] bg-[var(--bg-app)]/95 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-4">
          <QuantivaWordmark size="sm" subtitle="QMS Shield" />

          <nav className="hidden lg:flex items-center gap-7 text-[13px] font-medium text-[var(--text-secondary)]">
            <a href="#architecture" className="hover:text-[var(--text-primary)] transition-colors">
              Architecture
            </a>
            <a href="#modules" className="hover:text-[var(--text-primary)] transition-colors">
              Modules
            </a>
            <a href="#vault-model" className="hover:text-[var(--text-primary)] transition-colors">
              Security Model
            </a>
            <a href="#developers" className="hover:text-[var(--text-primary)] transition-colors">
              Developers
            </a>
            <a href="#status" className="hover:text-[var(--text-primary)] transition-colors">
              Status
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <Badge
                tone={liveQms.connected ? 'emerald' : 'neutral'}
                icon={<StatusDot status={liveQms.connected ? 'live' : 'offline'} />}
              >
                {liveQms.connected
                  ? `Block #${liveQms.blockNumber?.toLocaleString()}`
                  : 'QMS · 19480'}
              </Badge>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark or light mode"
              className="w-9 h-9 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <div className="hidden sm:block">
              <Button
                size="sm"
                onClick={onOpenWallet}
                icon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Open Wallet
              </Button>
            </div>

            <button
              ref={menuBtnRef}
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Toggle navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="landing-mobile-drawer"
              className="lg:hidden w-9 h-9 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer + Dimmed Backdrop */}
      {mobileMenuOpen && (
        <>
          <div
            data-testid="mobile-drawer-backdrop"
            aria-hidden="true"
            onClick={() => closeMobileMenu(true)}
            className="lg:hidden fixed inset-x-0 top-16 bottom-0 z-40 bg-black/60 backdrop-blur-[2px]"
          />
          <div
            id="landing-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation drawer"
            className="lg:hidden fixed inset-x-0 top-16 z-50 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] shadow-2xl px-5 py-5 space-y-4 max-h-[calc(100dvh-4rem)] overflow-y-auto"
          >
            <nav
              aria-label="Mobile landing navigation"
              className="flex flex-col gap-3 text-sm font-medium text-[var(--text-secondary)]"
            >
              {[
                { href: '#architecture', label: 'Architecture' },
                { href: '#modules', label: 'Modules' },
                { href: '#vault-model', label: 'Security Model' },
                { href: '#developers', label: 'Developers' },
                { href: '#status', label: 'Status' },
              ].map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => closeMobileMenu(false)}
                  className="py-1.5 border-b border-[var(--border-subtle)]/50 last:border-b-0 hover:text-[var(--text-primary)]"
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <div className="sm:hidden">
              <Button
                fullWidth
                onClick={() => {
                  closeMobileMenu(false);
                  onOpenWallet();
                }}
                icon={<ArrowRight className="w-4 h-4" />}
              >
                Open Wallet
              </Button>
            </div>
          </div>
        </>
      )}

      <main className="flex-1">
        {/* Editorial Hero Section — Zero-jank immediate paint */}
        <section className="relative overflow-hidden border-b border-[var(--border-subtle)]">
          <div className="absolute inset-0 swiss-grid-bg pointer-events-none" />
          <div className="absolute inset-0 hero-radial-wash pointer-events-none" />

          <div className="relative max-w-[1200px] mx-auto px-5 sm:px-8 pt-14 sm:pt-20 pb-14 sm:pb-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex items-center gap-2 text-[11px] font-mono-num uppercase tracking-[0.08em] text-[var(--accent-cyan-text)] bg-[var(--accent-cyan-soft)] border border-[var(--accent-cyan)]/25 px-3 py-1 rounded-full">
                  <StatusDot status={liveQms.connected ? 'live' : 'offline'} />
                  <span>QMS Testnet · Chain {QMS_NETWORK_CONFIG.chainId}</span>
                </div>

                <h1 className="font-display text-[38px] sm:text-[52px] font-extrabold tracking-[-0.038em] leading-[1.04] text-[var(--text-primary)]">
                  Precision security for the QMS ecosystem.
                </h1>

                <p className="text-[15.5px] sm:text-[17px] leading-relaxed text-[var(--text-secondary)] max-w-xl">
                  Quantiva separates your everyday QMS Testnet wallet from your security operations
                  layer—combining encrypted local custody, unified pre-sign policies, and transparent
                  cryptographic posture in one platform.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button size="lg" onClick={onOpenWallet} icon={<ArrowRight className="w-4 h-4" />}>
                    Open Wallet
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => openModule('dashboard')}
                  >
                    Security Dashboard
                  </Button>
                  <a
                    href="https://github.com/arkeshh/quantiva-qms-shield"
                    target="_blank"
                    rel="noreferrer"
                    className="h-11 px-4 rounded-[10px] text-sm font-medium inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    GitHub <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="pt-2 text-xs text-[var(--text-muted)] flex flex-wrap gap-x-5 gap-y-1">
                  <span>BIP-39 / BIP-44 EVM</span>
                  <span>AES-256-GCM (600k PBKDF2)</span>
                  <span>Testnet only · Non-audited</span>
                </div>
              </div>

              {/* Interactive Product Preview Console */}
              <div className="lg:col-span-6">
                <div className="surface-card overflow-hidden border-[var(--border-strong)]">
                  <div className="panel-accent-line h-px" />
                  {/* Console Header */}
                  <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <QuantivaMark size={20} />
                      <span className="font-mono-num text-[11px] font-medium text-[var(--text-secondary)]">
                        quantiva.app / {previewTab}
                      </span>
                    </div>
                    <div className="inline-flex rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-[11px]">
                      {(
                        [
                          { id: 'wallet', label: 'Wallet' },
                          { id: 'sentinel', label: 'Sentinel' },
                          { id: 'lab', label: 'Crypto Lab' },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setPreviewTab(t.id)}
                          className={`px-2.5 py-1 rounded-[6px] font-medium cursor-pointer transition-colors ${
                            previewTab === t.id
                              ? 'bg-[var(--accent-cyan-soft)] text-[var(--accent-cyan-text)]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Preview Content */}
                  <div className="p-5 space-y-4">
                    {previewTab === 'wallet' && (
                      <>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                              QMS Testnet RPC Telemetry
                            </div>
                            <div className="mt-1 font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                              {liveQms.blockNumber
                                ? `#${liveQms.blockNumber.toLocaleString()}`
                                : 'Checking RPC…'}
                            </div>
                          </div>
                          <Badge tone={liveQms.connected ? 'emerald' : 'warn'}>
                            {liveQms.connected ? 'Connected' : 'Pending'}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-3 gap-2.5 text-xs">
                          <div className="surface-subtle p-3">
                            <div className="text-[10.5px] text-[var(--text-muted)]">Chain ID</div>
                            <div className="mt-0.5 font-mono-num font-semibold text-[var(--text-primary)]">
                              {QMS_NETWORK_CONFIG.chainId}
                            </div>
                          </div>
                          <div className="surface-subtle p-3">
                            <div className="text-[10.5px] text-[var(--text-muted)]">Gas Price</div>
                            <div className="mt-0.5 font-mono-num font-semibold text-[var(--text-primary)]">
                              {liveQms.gasPriceGwei ? `${liveQms.gasPriceGwei} Gwei` : '—'}
                            </div>
                          </div>
                          <div className="surface-subtle p-3">
                            <div className="text-[10.5px] text-[var(--text-muted)]">Latency</div>
                            <div className="mt-0.5 font-mono-num font-semibold text-[var(--text-primary)]">
                              {liveQms.latencyMs !== null ? `${liveQms.latencyMs} ms` : '—'}
                            </div>
                          </div>
                        </div>
                        <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-[var(--text-secondary)]">
                            Includes Send, Batch Send, ERC-20 Reads, Activity & QR Receive
                          </span>
                          <button
                            type="button"
                            onClick={() => openModule('wallet')}
                            className="font-semibold text-[var(--accent-cyan-text)] hover:underline cursor-pointer"
                          >
                            Launch →
                          </button>
                        </div>
                      </>
                    )}

                    {previewTab === 'sentinel' && (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                            Unified Transaction Policy Checks
                          </span>
                          <Badge tone="cyan">Active</Badge>
                        </div>
                        <div className="space-y-2 text-xs">
                          {[
                            { name: 'Emergency Freeze Gate', state: 'Enforced in service + UI' },
                            { name: 'Safe Mode Allowlist', state: 'Single & Batch Send' },
                            { name: 'Daily Limit (QMS units)', state: 'Trailing 24h confirmed spend' },
                            { name: 'Concurrency Mutex', state: 'Prevents parallel limit race' },
                          ].map((row) => (
                            <div
                              key={row.name}
                              className="surface-subtle px-3 py-2 flex items-center justify-between gap-2"
                            >
                              <span className="font-medium text-[var(--text-primary)]">{row.name}</span>
                              <span className="font-mono-num text-[11px] text-[var(--accent-cyan-text)]">
                                {row.state}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          Threat alerts & DApp reputation lists remain local preview datasets.
                        </div>
                      </>
                    )}

                    {previewTab === 'lab' && (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                            Cryptographic Truth Table
                          </span>
                          <Badge tone="violet">Verified</Badge>
                        </div>
                        <div className="divide-y divide-[var(--border-subtle)] text-xs">
                          <div className="py-2.5 flex justify-between gap-2">
                            <span className="text-[var(--text-secondary)]">Network Finality</span>
                            <span className="font-mono-num text-[var(--accent-violet-text)] font-medium">
                              ML-DSA-44 + Ed25519
                            </span>
                          </div>
                          <div className="py-2.5 flex justify-between gap-2">
                            <span className="text-[var(--text-secondary)]">Account Signing</span>
                            <span className="font-mono-num text-[var(--warn-text)] font-medium">
                              ECDSA (secp256k1)
                            </span>
                          </div>
                          <div className="py-2.5 flex justify-between gap-2">
                            <span className="text-[var(--text-secondary)]">Local Storage Cipher</span>
                            <span className="font-mono-num text-[var(--live-text)] font-medium">
                              AES-256-GCM · 600k PBKDF2
                            </span>
                          </div>
                          <div className="py-2.5 flex justify-between gap-2">
                            <span className="text-[var(--text-secondary)]">Offline Tools</span>
                            <span className="text-[var(--text-primary)] font-medium">
                              EIP-55 · BIP-39 Validator
                            </span>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Live Horizontal Telemetry Strip */}
            <div className="mt-10 pt-6 border-t border-[var(--border-subtle)] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <div className="text-[var(--text-muted)] uppercase tracking-[0.06em] text-[10.5px]">
                  Consensus
                </div>
                <div className="mt-0.5 font-semibold text-[var(--text-primary)]">
                  Proof-of-Useful-Work
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)] uppercase tracking-[0.06em] text-[10.5px]">
                  Block Finality
                </div>
                <div className="mt-0.5 font-semibold text-[var(--accent-violet-text)]">
                  ML-DSA-44 + Ed25519
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)] uppercase tracking-[0.06em] text-[10.5px]">
                  Wallet Accounts
                </div>
                <div className="mt-0.5 font-semibold text-[var(--warn-text)]">
                  Classical ECDSA (EVM)
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)] uppercase tracking-[0.06em] text-[10.5px]">
                  RPC Endpoint
                </div>
                <div className="mt-0.5 font-mono-num text-[var(--text-primary)] truncate">
                  rpc.testnet.qms.finance
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Technical Architecture Pipeline */}
        <section id="architecture" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="max-w-xl">
              <p className="text-[11px] font-mono-num font-semibold uppercase tracking-[0.12em] text-[var(--accent-cyan-text)]">
                Technical Architecture
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[var(--text-primary)]">
                Every transfer traverses four verifiable layers.
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)] max-w-sm leading-relaxed">
              Clear separation between browser custody, deterministic pre-sign policy enforcement,
              classical EVM signing, and QMS Testnet RPC verification.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 relative">
            {PIPELINE_STEPS.map((node, idx) => (
              <div key={node.step} className="surface-card p-5 relative flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="font-mono-num text-xs font-semibold text-[var(--accent-cyan-text)]">
                      {node.step}
                    </span>
                    <Badge tone="emerald">{node.status}</Badge>
                  </div>
                  <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                    {node.title}
                  </h3>
                  <div className="mt-1 font-mono-num text-[11px] text-[var(--text-muted)]">
                    {node.tech}
                  </div>
                  <p className="mt-2.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                    {node.detail}
                  </p>
                </div>
                {idx < PIPELINE_STEPS.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="hidden md:flex absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 w-5 h-5 rounded-full bg-[var(--bg-app)] border border-[var(--border-strong)] items-center justify-center text-[var(--accent-cyan)]"
                  >
                    <ArrowRight className="w-3 h-3" />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Planned On-Chain Layer Note */}
          <div className="mt-4 surface-subtle px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 text-[var(--text-secondary)]">
              <Layers className="w-4 h-4 text-[var(--accent-violet)] shrink-0" />
              <span>
                <strong className="text-[var(--text-primary)]">Planned Layer 05:</strong> On-chain{' '}
                <code>ProtectedVault.sol</code>, <code>GuardianModule.sol</code>, and post-quantum
                validator contract (not yet deployed on Chain ID 19480).
              </span>
            </div>
            <Badge tone="neutral">Roadmap</Badge>
          </div>
        </section>

        {/* Five Core Modules — Asymmetric Editorial Showcase */}
        <section
          id="modules"
          className="border-y border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 py-16 sm:py-20"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 space-y-10">
            <div className="max-w-xl">
              <p className="text-[11px] font-mono-num font-semibold uppercase tracking-[0.12em] text-[var(--accent-cyan-text)]">
                Five Focused Modules
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[var(--text-primary)]">
                One design system. Distinct operational roles.
              </h2>
            </div>

            {/* Asymmetric Bento Row 1 */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <Card padding="lg" className="lg:col-span-7 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="font-mono-num text-xs text-[var(--text-muted)]">01 · CORE</span>
                    <Badge tone="emerald">Implemented</Badge>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                    Quantiva Core & Policy Engine
                  </h3>
                  <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed max-w-lg">
                    Centralizes BIP-39/44 derivation, AES-256-GCM encrypted storage, bounded backup
                    import validation, active Chain ID checks, and shared Single/Batch send safety
                    rules inside pure, unit-tested TypeScript modules.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-3 text-xs pt-4 border-t border-[var(--border-subtle)]">
                  <div>
                    <div className="font-mono-num font-bold text-[var(--text-primary)]">600,000</div>
                    <div className="text-[11px] text-[var(--text-muted)]">PBKDF2 iterations</div>
                  </div>
                  <div>
                    <div className="font-mono-num font-bold text-[var(--text-primary)]">64 KB</div>
                    <div className="text-[11px] text-[var(--text-muted)]">Backup import cap</div>
                  </div>
                  <div>
                    <div className="font-mono-num font-bold text-[var(--text-primary)]">100%</div>
                    <div className="text-[11px] text-[var(--text-muted)]">Shared policy path</div>
                  </div>
                </div>
              </Card>

              <Card padding="lg" className="lg:col-span-5 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="font-mono-num text-xs text-[var(--text-muted)]">02 · WALLET</span>
                    <Badge tone="emerald">Live Testnet</Badge>
                  </div>
                  <div className="w-10 h-10 rounded-[11px] bg-[var(--accent-cyan-soft)] border border-[var(--accent-cyan)]/25 flex items-center justify-center text-[var(--accent-cyan)] mb-4">
                    <WalletIcon className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                    Quantiva Wallet
                  </h3>
                  <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                    Dedicated financial workspace featuring Overview, Assets (native QMS & ERC-20
                    reads), Send, sequential Batch Send, Receive QR, Activity ledger, Protected Vault
                    preview, Security, and Settings.
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => openModule('wallet')}>
                  Open Wallet Workspace →
                </Button>
              </Card>
            </div>

            {/* Row 2: Three Distinct Modules */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card padding="lg" className="flex flex-col justify-between gap-5">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="font-mono-num text-xs text-[var(--text-muted)]">03 · SENTINEL</span>
                    <Badge tone="warn">Local Preview</Badge>
                  </div>
                  <ShieldAlert className="w-5 h-5 text-[var(--accent-cyan)] mb-3" />
                  <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                    Quantiva Sentinel
                  </h3>
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                    Manage Safe Mode allowlists, QMS Testnet daily limits, Emergency Freeze, DApp
                    permissions, and sample alert triage with clear scope boundaries.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openModule('sentinel')}
                  className="text-left text-xs font-semibold text-[var(--accent-cyan-text)] hover:underline cursor-pointer"
                >
                  Inspect Sentinel →
                </button>
              </Card>

              <Card padding="lg" className="flex flex-col justify-between gap-5">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="font-mono-num text-xs text-[var(--text-muted)]">04 · CRYPTO LAB</span>
                    <Badge tone="violet">Utilities + Info</Badge>
                  </div>
                  <Cpu className="w-5 h-5 text-[var(--accent-violet)] mb-3" />
                  <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                    Quantiva Crypto Lab
                  </h3>
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                    Offline EIP-55 checksum verifier, BIP-39 phrase validator, live WebAuthn probe,
                    honest PQ Readiness Index, and ECDSA vs. hybrid signature documentation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openModule('crypto-lab')}
                  className="text-left text-xs font-semibold text-[var(--accent-violet-text)] hover:underline cursor-pointer"
                >
                  Open Crypto Lab →
                </button>
              </Card>

              <Card padding="lg" className="flex flex-col justify-between gap-5">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="font-mono-num text-xs text-[var(--text-muted)]">05 · DEVELOPER</span>
                    <Badge tone="cyan">Live Diagnostics</Badge>
                  </div>
                  <Code2 className="w-5 h-5 text-[var(--accent)] mb-3" />
                  <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                    Quantiva Developer
                  </h3>
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                    Run live JSON-RPC probes, copy verified Chain ID 19480 configuration, download
                    the network manifest JSON, and inspect future contract registry slots.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openModule('developer')}
                  className="text-left text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                >
                  Open Developer Tools →
                </button>
              </Card>
            </div>
          </div>
        </section>

        {/* Security Philosophy & Vault Model */}
        <section id="vault-model" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
            <div className="max-w-xl">
              <p className="text-[11px] font-mono-num font-semibold uppercase tracking-[0.12em] text-[var(--accent-cyan-text)]">
                Security Philosophy
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[var(--text-primary)]">
                Separate daily spending from long-term protection.
              </h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                Conceptual comparison of a single hot-key wallet vs. Quantiva&apos;s planned
                time-locked Protected Vault architecture.
              </p>
            </div>

            <div className="inline-flex p-1 rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] shrink-0">
              <button
                type="button"
                onClick={() => setAttackMode('hot')}
                className={`px-3.5 py-2 rounded-[8px] text-xs font-semibold cursor-pointer transition-colors ${
                  attackMode === 'hot'
                    ? 'bg-[var(--danger-bg)] text-[var(--danger-text)] border border-[var(--danger-border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Single Hot Key
              </button>
              <button
                type="button"
                onClick={() => setAttackMode('vault')}
                className={`px-3.5 py-2 rounded-[8px] text-xs font-semibold cursor-pointer transition-colors ${
                  attackMode === 'vault'
                    ? 'bg-[var(--accent-cyan-soft)] text-[var(--accent-cyan-text)] border border-[var(--accent-cyan)]/30'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Protected Vault Model
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(attackMode === 'hot'
              ? [
                  {
                    step: 'T + 0 min',
                    icon: <ShieldAlert className="w-4 h-4 text-[var(--danger-text)]" />,
                    title: 'Compromised signature',
                    body: 'One malicious approval or leaked key immediately unlocks the entire account balance.',
                  },
                  {
                    step: 'T + 10 sec',
                    icon: <XCircle className="w-4 h-4 text-[var(--danger-text)]" />,
                    title: 'Immediate settlement',
                    body: 'No cooling-off window exists to inspect, interrupt, or revoke the transfer.',
                  },
                  {
                    step: 'Outcome',
                    icon: <ShieldAlert className="w-4 h-4 text-[var(--danger-text)]" />,
                    title: 'Zero recovery window',
                    body: 'Full account balance leaves irreversibly once included on-chain.',
                  },
                ]
              : [
                  {
                    step: 'T + 0 min',
                    icon: <Lock className="w-4 h-4 text-[var(--accent-cyan)]" />,
                    title: 'Contained exposure',
                    body: 'Long-term reserves are separated from the smaller everyday spending balance.',
                  },
                  {
                    step: 'T + 10 sec',
                    icon: <Clock className="w-4 h-4 text-[var(--accent-cyan)]" />,
                    title: 'Withdrawal delay queue',
                    body: 'Queued vault exits pause for a configurable delay with optional guardian approval.',
                  },
                  {
                    step: 'T + 12 hr',
                    icon: <ShieldCheck className="w-4 h-4 text-[var(--live-text)]" />,
                    title: 'Cancel & freeze',
                    body: 'Suspicious exits can be cancelled before expiry when enforced by deployed contracts.',
                  },
                ]
            ).map((item) => (
              <Card
                key={item.step}
                className={
                  attackMode === 'hot'
                    ? 'border-[var(--danger-border)]/70'
                    : 'border-[var(--accent-cyan)]/25'
                }
              >
                <div className="flex items-center justify-between font-mono-num text-xs mb-3 text-[var(--text-muted)]">
                  <span>{item.step}</span>
                  {item.icon}
                </div>
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                  {item.body}
                </p>
              </Card>
            ))}
          </div>
          <p className="mt-3 text-[11.5px] text-[var(--text-muted)]">
            Architectural illustration only. Protected Vault time-locks currently run as local UI
            simulations until audited Solidity contracts are deployed on QMS Testnet (19480).
          </p>
        </section>

        {/* Developer Ecosystem & Honest Status Matrix */}
        <section
          id="developers"
          className="border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 py-16 sm:py-20"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-6 space-y-3">
                <p className="text-[11px] font-mono-num font-semibold uppercase tracking-[0.12em] text-[var(--accent-cyan-text)]">
                  Developer Ecosystem
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[var(--text-primary)]">
                  Built cleanly for QMS Testnet (Testnet 2).
                </h2>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  Connect directly to the verified public JSON-RPC endpoint, claim test tokens from
                  the official faucet, inspect transactions on QMSScan, or download Quantiva&apos;s
                  network manifest.
                </p>
                <div className="flex flex-wrap gap-2.5 pt-2">
                  <Button size="sm" onClick={() => openModule('developer')}>
                    Open Developer Diagnostics
                  </Button>
                  <a
                    href={QMS_NETWORK_CONFIG.faucetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="h-8 px-3 rounded-[9px] text-xs font-medium border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-surface)] inline-flex items-center gap-1.5"
                  >
                    Official Faucet <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6 surface-card p-5 space-y-3 text-xs font-mono-num">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                  <span className="text-[var(--text-muted)] uppercase tracking-[0.06em] text-[10.5px]">
                    Network Configuration
                  </span>
                  <button
                    type="button"
                    onClick={copyRpc}
                    className="inline-flex items-center gap-1 text-[var(--accent-cyan-text)] hover:underline cursor-pointer"
                  >
                    {copiedRpc ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy RPC
                      </>
                    )}
                  </button>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-muted)]">chainId</span>
                    <span className="text-[var(--text-primary)]">19480 (0x4c18)</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-muted)]">rpcUrl</span>
                    <span className="text-[var(--accent-cyan-text)] truncate">
                      {QMS_NETWORK_CONFIG.rpcUrl}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-muted)]">explorer</span>
                    <span className="text-[var(--text-primary)] truncate">
                      {QMS_NETWORK_CONFIG.explorerUrl}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-muted)]">derivation</span>
                    <span className="text-[var(--text-primary)]">m/44&apos;/60&apos;/0&apos;/0/0</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Honest Implementation Status Matrix */}
            <div id="status" className="pt-4">
              <div className="mb-5">
                <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                  Implementation Transparency
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Exact status of every capability — zero fabricated claims.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card padding="lg">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                      Real Functionality
                    </span>
                    <Badge tone="emerald">Live</Badge>
                  </div>
                  <ul className="space-y-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                    <li>• BIP-39 / BIP-44 EVM wallet generation & import</li>
                    <li>• AES-256-GCM + PBKDF2 600k vault encryption</li>
                    <li>• Bounded encrypted .json backup export & import</li>
                    <li>• Live QMS Testnet RPC (19480) & native QMS sends</li>
                    <li>• Custom ERC-20 live balanceOf reads</li>
                    <li>• Unified Single/Batch policy checks & EIP-55 / BIP-39 tools</li>
                  </ul>
                </Card>

                <Card padding="lg">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                      Simulated / Local
                    </span>
                    <Badge tone="warn">Preview</Badge>
                  </div>
                  <ul className="space-y-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                    <li>• Protected Vault time-locks & withdrawal queue</li>
                    <li>• Guardian co-approval & recovery simulation</li>
                    <li>• Sentinel alert telemetry & DApp reputation list</li>
                    <li>• Experimental Decoy Vault view</li>
                    <li>• Informational PQ signature comparisons</li>
                  </ul>
                </Card>

                <Card padding="lg">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                      Not Yet Implemented
                    </span>
                    <Badge tone="neutral">Roadmap</Badge>
                  </div>
                  <ul className="space-y-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                    <li>• Deployed ProtectedVault / Guardian smart contracts</li>
                    <li>• WalletConnect v2 dApp pairing</li>
                    <li>• ERC-20 transfers & token approvals</li>
                    <li>• Post-quantum / hybrid user-account signing</li>
                    <li>• Cryptographic QMS finality proof verification</li>
                  </ul>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="max-w-[900px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[var(--text-primary)] text-center mb-8">
            Frequently asked questions
          </h2>
          <div className="space-y-2.5">
            {FAQ_ITEMS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div key={item.q} className="surface-card overflow-hidden">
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
        </section>
      </main>

      {/* 4-Column Professional Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60 py-12">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs">
          <div className="space-y-3">
            <QuantivaWordmark size="sm" subtitle="QMS Shield" />
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Your assets. Your control. Your protection. Built transparently for the QMS Testnet
              ecosystem.
            </p>
          </div>
          <div>
            <div className="font-semibold text-[var(--text-primary)] mb-3">Platform</div>
            <ul className="space-y-2 text-[var(--text-secondary)]">
              <li>
                <button onClick={() => openModule('wallet')} className="hover:text-[var(--text-primary)] cursor-pointer">
                  Open Wallet
                </button>
              </li>
              <li>
                <button onClick={() => openModule('dashboard')} className="hover:text-[var(--text-primary)] cursor-pointer">
                  Security Dashboard
                </button>
              </li>
              <li>
                <button onClick={() => openModule('sentinel')} className="hover:text-[var(--text-primary)] cursor-pointer">
                  Sentinel
                </button>
              </li>
              <li>
                <button onClick={() => openModule('crypto-lab')} className="hover:text-[var(--text-primary)] cursor-pointer">
                  Crypto Lab
                </button>
              </li>
            </ul>
          </div>
          <div>
            <div className="font-semibold text-[var(--text-primary)] mb-3">Developers</div>
            <ul className="space-y-2 text-[var(--text-secondary)]">
              <li>
                <button onClick={() => openModule('developer')} className="hover:text-[var(--text-primary)] cursor-pointer">
                  RPC Diagnostics
                </button>
              </li>
              <li>
                <a
                  href="https://github.com/arkeshh/quantiva-qms-shield"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[var(--text-primary)]"
                >
                  GitHub Repository
                </a>
              </li>
              <li>
                <a
                  href={QMS_NETWORK_CONFIG.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[var(--text-primary)]"
                >
                  QMSScan Explorer
                </a>
              </li>
              <li>
                <a
                  href={QMS_NETWORK_CONFIG.faucetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[var(--text-primary)]"
                >
                  Testnet Faucet
                </a>
              </li>
            </ul>
          </div>
          <div>
            <div className="font-semibold text-[var(--text-primary)] mb-3">Disclosure</div>
            <p className="text-[var(--text-muted)] leading-relaxed">
              Testnet software only. Not independently audited. User accounts currently use ECDSA
              (secp256k1) — not post-quantum signing. Never enter mainnet recovery phrases.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
