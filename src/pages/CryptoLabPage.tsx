import React, { useState } from 'react';
import { ethers } from 'ethers';
import { AlertTriangle, CheckCircle2, Cpu, Fingerprint, KeyRound, Shield } from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { isValidRecoveryPhrase } from '../lib/crypto';
import { QMS_NETWORK_CONFIG } from '../lib/network';
import {
  Badge,
  Button,
  Card,
  Input,
  KeyValueRow,
  NoticeBanner,
  ScoreRing,
  SectionHeader,
} from '../components/ui';

export const CryptoLabPage: React.FC = () => {
  const { quantumReadinessScore, capabilities, vaultRecord } = useWallet();
  const [scheme, setScheme] = useState<'ecdsa' | 'hybrid' | 'pqc'>('ecdsa');

  // Real local cryptographic utilities
  const [addrInput, setAddrInput] = useState('');
  const [addrResult, setAddrResult] = useState<{ ok: boolean; msg: string; checksum?: string } | null>(
    null
  );
  const [mnemonicInput, setMnemonicInput] = useState('');
  const [mnemonicValid, setMnemonicValid] = useState<boolean | null>(null);

  const schemes = {
    ecdsa: {
      title: 'Classical ECDSA (secp256k1)',
      badge: 'Active in wallet',
      tone: 'warn' as const,
      summary:
        'Standard EVM signing curve. Secure against classical attackers today, but vulnerable to a sufficiently large quantum computer running Shor’s algorithm against exposed public keys.',
      detail: 'Lowest gas cost and universal wallet support. Active signing scheme in Quantiva.',
    },
    hybrid: {
      title: 'Hybrid (Classical + Post-Quantum)',
      badge: 'Transition target',
      tone: 'violet' as const,
      summary:
        'Requires both a classical signature and a post-quantum verifier (such as ML-DSA or hash-based W-OTS+) to approve a transaction. Both schemes must fail before an account breaks.',
      detail: 'QMS Network already uses hybrid ML-DSA-44 + Ed25519 for block finality.',
    },
    pqc: {
      title: 'Post-Quantum Native Account',
      badge: 'Future roadmap',
      tone: 'cyan' as const,
      summary:
        'Eliminates classical public-key dependencies completely using lattice-based (ML-DSA) or hash-based (SLH-DSA / W-OTS+) verification.',
      detail: 'Higher calldata/verification gas unless supported by protocol precompiles.',
    },
  };

  const handleCheckAddress = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = addrInput.trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(raw)) {
      setAddrResult({ ok: false, msg: 'Invalid length or hex format (expected 42 chars).' });
      return;
    }
    try {
      const checksummed = ethers.getAddress(raw.toLowerCase());
      const exactMatch = raw === checksummed;
      setAddrResult({
        ok: exactMatch,
        checksum: checksummed,
        msg: exactMatch
          ? 'Valid EIP-55 checksum match.'
          : 'Valid address, but casing differs from EIP-55 checksum.',
      });
    } catch {
      setAddrResult({ ok: false, msg: 'Checksum verification failed.' });
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 animate-fade-in">
      <SectionHeader
        title="Crypto Lab"
        description="Cryptographic posture, post-quantum architecture comparison, device security diagnostics, and local validation utilities."
        badge={<Badge tone="violet">Cryptography</Badge>}
      />

      <NoticeBanner
        tone="warn"
        title="Account signing status"
        icon={<AlertTriangle className="w-4 h-4" />}
      >
        QMS Testnet secures <strong>block finality</strong> with{' '}
        <strong>hybrid ML-DSA-44 + Ed25519</strong>. User accounts inside this wallet currently sign
        with <strong>classical ECDSA (secp256k1)</strong> and are <strong>not yet quantum-safe</strong>.
      </NoticeBanner>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card padding="lg" className="lg:col-span-4 flex flex-col items-center text-center">
          <ScoreRing
            score={quantumReadinessScore}
            size={104}
            strokeWidth={8}
            label="Ready"
            colorOverride="#8B5CF6"
          />
          <h2 className="font-display text-base font-bold text-[var(--text-primary)] mt-4">
            PQ Readiness Index
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">
            Intentionally capped below 65 until post-quantum smart-account signing is deployed and
            verified on QMS.
          </p>
        </Card>

        <Card padding="lg" className="lg:col-span-8">
          <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)] mb-2">
            Active Cryptographic Stack
          </h2>
          <div className="divide-y divide-[var(--border-subtle)]">
            <KeyValueRow
              label="Local Vault Cipher"
              value={<Badge tone="emerald">AES-256-GCM</Badge>}
            />
            <KeyValueRow
              label="Key Derivation (KDF)"
              mono
              value="PBKDF2-SHA256 · 600,000 iterations (new vaults)"
            />
            <KeyValueRow
              label="Wallet Standard"
              mono
              value="BIP-39 / BIP-44 (m/44'/60'/0'/0/0)"
            />
            <KeyValueRow
              label="User Account Signing"
              value={<Badge tone="warn">ECDSA (secp256k1)</Badge>}
            />
            <KeyValueRow
              label="QMS Network Finality"
              value={<Badge tone="violet">ML-DSA-44 + Ed25519</Badge>}
            />
            <KeyValueRow
              label="Consensus"
              value={QMS_NETWORK_CONFIG.consensus}
            />
            <KeyValueRow
              label="Active Vault Derivation"
              mono
              value={vaultRecord?.derivation ?? '—'}
            />
          </div>
        </Card>
      </div>

      {/* Signature Scheme Comparator */}
      <Card padding="lg">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[var(--accent-violet)]" />
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Signature Scheme Comparison
            </h2>
          </div>
          <Badge tone="neutral">Architecture</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
          {(
            [
              { id: 'ecdsa', label: 'Classical ECDSA' },
              { id: 'hybrid', label: 'Hybrid (ECDSA + PQ)' },
              { id: 'pqc', label: 'Post-Quantum Native' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              onClick={() => setScheme(opt.id)}
              className={`px-3.5 py-2.5 rounded-[10px] text-xs font-semibold border cursor-pointer transition-colors ${
                scheme === opt.id
                  ? 'bg-[var(--accent-violet-soft)] text-[var(--accent-violet-text)] border-[var(--accent-violet)]/35'
                  : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <NoticeBanner tone={schemes[scheme].tone} title={`${schemes[scheme].title} — ${schemes[scheme].badge}`}>
          <p>{schemes[scheme].summary}</p>
          <p className="mt-1.5 font-medium">{schemes[scheme].detail}</p>
        </NoticeBanner>
      </Card>

      {/* Real Device Security Diagnostics + Local Tools */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card padding="lg" className="space-y-3">
          <div className="flex items-center gap-2">
            <Fingerprint className="w-4 h-4 text-[var(--accent-cyan)]" />
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Device Capabilities (Live Probe)
            </h2>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            <KeyValueRow
              label="Web Crypto API"
              value={
                <Badge tone={capabilities.webCryptoAvailable ? 'emerald' : 'danger'}>
                  {capabilities.webCryptoAvailable ? 'Available' : 'Unavailable'}
                </Badge>
              }
            />
            <KeyValueRow
              label="WebAuthn / Passkeys"
              value={
                <Badge tone={capabilities.passkeySupported ? 'cyan' : 'warn'}>
                  {capabilities.passkeySupported ? 'Supported' : 'Not Detected'}
                </Badge>
              }
            />
            <KeyValueRow
              label="Platform Biometric"
              value={
                <Badge tone={capabilities.platformAuthenticatorAvailable ? 'cyan' : 'neutral'}>
                  {capabilities.platformAuthenticatorAvailable ? 'Detected' : 'Not Detected'}
                </Badge>
              }
            />
          </div>
        </Card>

        <Card padding="lg" className="space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[var(--accent-cyan)]" />
            <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              EIP-55 Checksum Verifier
            </h2>
          </div>
          <form onSubmit={handleCheckAddress} className="flex flex-col sm:flex-row gap-2">
            <Input
              placeholder="Paste any 0x address..."
              value={addrInput}
              onChange={(e) => {
                setAddrInput(e.target.value);
                setAddrResult(null);
              }}
              className="font-mono-num text-xs"
            />
            <Button type="submit" variant="secondary" className="shrink-0">
              Verify
            </Button>
          </form>
          {addrResult && (
            <NoticeBanner tone={addrResult.ok ? 'emerald' : 'warn'}>
              <div>{addrResult.msg}</div>
              {addrResult.checksum && (
                <div className="mt-1 font-mono-num break-all text-[var(--text-primary)]">
                  {addrResult.checksum}
                </div>
              )}
            </NoticeBanner>
          )}
        </Card>
      </div>

      {/* Local BIP-39 Validator */}
      <Card padding="lg" className="space-y-3">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[var(--accent-violet)]" />
          <h2 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
            Local BIP-39 Checksum Tester (Offline)
          </h2>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Test whether a throwaway 12- or 24-word phrase passes standard BIP-39 wordlist and
          checksum rules. Never enter a real mainnet phrase here.
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            placeholder="word1 word2 word3 ... (use a test phrase only)"
            value={mnemonicInput}
            onChange={(e) => {
              setMnemonicInput(e.target.value);
              setMnemonicValid(null);
            }}
            className="font-mono-num text-xs"
            autoComplete="off"
          />
          <Button
            variant="secondary"
            className="shrink-0"
            onClick={() => setMnemonicValid(isValidRecoveryPhrase(mnemonicInput))}
          >
            Check
          </Button>
        </div>
        {mnemonicValid !== null && (
          <div
            className={`text-xs font-medium inline-flex items-center gap-1.5 ${
              mnemonicValid ? 'text-[var(--live-text)]' : 'text-[var(--danger-text)]'
            }`}
          >
            {mnemonicValid ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" /> Valid BIP-39 phrase checksum.
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5" /> Invalid wordlist entry or checksum.
              </>
            )}
          </div>
        )}
      </Card>
    </div>
  );
};
