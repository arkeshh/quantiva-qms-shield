import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Fingerprint,
  Info,
  KeyRound,
  Lock,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
} from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { createRecoveryPhrase, isValidRecoveryPhrase } from '../lib/crypto';
import type { AuthMethod } from '../types/wallet';
import { QuantivaMark, QuantivaWordmark } from './QuantivaLogo';
import { Badge, Button, Card, Input, NoticeBanner } from './ui';

type FlowStep =
  | 'welcome'
  | 'social_notice'
  | 'create_phrase'
  | 'verify_phrase'
  | 'import_phrase'
  | 'passkey_setup'
  | 'set_passcode';

export const Onboarding: React.FC = () => {
  const { setupWallet, importBackupFile, setShowLanding, capabilities, settings, toggleTheme, notify } =
    useWallet();
  const backupInputRef = React.useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<FlowStep>('welcome');
  const [authMethod, setAuthMethod] = useState<AuthMethod>('create');
  const [socialProvider, setSocialProvider] = useState<'google' | 'apple'>('google');
  const [phrase, setPhrase] = useState<string>('');
  const [phraseRevealed, setPhraseRevealed] = useState(false);
  const [backupAcknowledged, setBackupAcknowledged] = useState(false);
  const [importInput, setImportInput] = useState('');
  const [importError, setImportError] = useState('');

  // Random 2-word verification challenge for Create New Wallet
  const [verifyIndices, setVerifyIndices] = useState<[number, number]>([2, 8]);
  const [verifyAnswers, setVerifyAnswers] = useState<[string, string]>(['', '']);
  const [verifyError, setVerifyError] = useState('');

  // Passkey / Biometric opt-in
  const [enablePasskey, setEnablePasskey] = useState(true);
  const [enableBiometric, setEnableBiometric] = useState(false);

  // Passcode encryption step
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [passcodeError, setPasscodeError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const phraseWords = useMemo(() => (phrase ? phrase.split(' ') : []), [phrase]);

  const startCreateWallet = () => {
    const generated = createRecoveryPhrase();
    setPhrase(generated);
    setPhraseRevealed(false);
    setBackupAcknowledged(false);
    setAuthMethod('create');
    const a = 1 + Math.floor(Math.random() * 5);
    const b = 6 + Math.floor(Math.random() * 5);
    setVerifyIndices([a, b]);
    setVerifyAnswers(['', '']);
    setVerifyError('');
    setStep('create_phrase');
  };

  const startSocialFlow = (provider: 'google' | 'apple') => {
    setSocialProvider(provider);
    setAuthMethod(provider);
    setStep('social_notice');
  };

  const handleVerifyContinue = () => {
    const expectedA = phraseWords[verifyIndices[0]]?.toLowerCase();
    const expectedB = phraseWords[verifyIndices[1]]?.toLowerCase();
    if (
      verifyAnswers[0].trim().toLowerCase() !== expectedA ||
      verifyAnswers[1].trim().toLowerCase() !== expectedB
    ) {
      setVerifyError(
        `Words do not match. Please double-check word #${verifyIndices[0] + 1} and word #${
          verifyIndices[1] + 1
        }.`
      );
      return;
    }
    setVerifyError('');
    setStep('set_passcode');
  };

  const handleImportContinue = () => {
    const cleaned = importInput.trim().toLowerCase().replace(/\s+/g, ' ');
    const count = cleaned ? cleaned.split(' ').length : 0;
    if (count !== 12 && count !== 24) {
      setImportError('Please enter a valid 12-word or 24-word BIP-39 recovery phrase.');
      return;
    }
    if (!isValidRecoveryPhrase(cleaned)) {
      setImportError(
        'Checksum or wordlist check failed. Confirm each word is spelled correctly.'
      );
      return;
    }
    setImportError('');
    setPhrase(cleaned);
    setAuthMethod('import');
    setStep('set_passcode');
  };

  const handleCopyPhrase = async () => {
    try {
      await navigator.clipboard.writeText(phrase);
      notify('Copied to clipboard. Paste only into an offline password manager.', 'warn');
    } catch {
      notify('Unable to access clipboard in this browser.', 'danger');
    }
  };

  const handleFinalizeSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passcode.length < 8) {
      setPasscodeError('Use at least 8 characters to strengthen AES-256-GCM key derivation.');
      return;
    }
    if (passcode !== confirmPasscode) {
      setPasscodeError('Passcodes do not match.');
      return;
    }
    setPasscodeError('');
    setSubmitting(true);
    try {
      const secret = phrase || createRecoveryPhrase();
      await setupWallet({
        secretMaterial: secret,
        passcode,
        authMethod,
        recoveryBackedUp: authMethod === 'create' || authMethod === 'import',
        passkeyEnabled: authMethod === 'passkey' || enablePasskey,
        biometricEnabled:
          (authMethod === 'biometric' || enableBiometric) &&
          capabilities.platformAuthenticatorAvailable,
      });
    } catch {
      setPasscodeError('Unable to initialize encrypted vault in this browser.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickPreview = async () => {
    setSubmitting(true);
    try {
      const randomEphemeralPass = Array.from(crypto.getRandomValues(new Uint8Array(12)))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      await setupWallet({
        secretMaterial: createRecoveryPhrase(),
        passcode: randomEphemeralPass,
        authMethod: 'passkey',
        recoveryBackedUp: false,
        passkeyEnabled: capabilities.passkeySupported,
        biometricEnabled: false,
        ephemeralPreview: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const custodySummary =
    authMethod === 'google' || authMethod === 'apple'
      ? `Account discovery via ${
          socialProvider === 'google' ? 'Google' : 'Apple'
        } (simulated). Keys are encrypted locally with your passcode — social login never holds your private key.`
      : authMethod === 'passkey'
      ? 'Device-bound WebAuthn passkey preview paired with local AES-256-GCM encryption.'
      : authMethod === 'biometric'
      ? 'Platform biometric unlock preference paired with local AES-256-GCM encryption.'
      : 'Self-custody BIP-39 phrase encrypted locally with AES-256-GCM + PBKDF2-SHA256.';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--bg-app)]">
      {/* Left Brand Showcase Panel */}
      <div className="hidden lg:flex lg:w-[44%] xl:w-[42%] flex-col justify-between p-10 xl:p-14 border-r border-[var(--border-subtle)] bg-[#090F1B] text-[#F1F5FB]">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-3">
            <QuantivaMark size={40} />
            <div>
              <div className="font-display font-bold text-[24px] tracking-[-0.03em] leading-none text-white inline-flex items-baseline">
                <span>Quant</span>
                <span className="relative inline-block">
                  <span className="sr-only">i</span>
                  <span aria-hidden="true">ı</span>
                  <svg
                    aria-hidden="true"
                    width={7}
                    height={9}
                    viewBox="0 0 10 12"
                    fill="none"
                    style={{
                      position: 'absolute',
                      top: '-1px',
                      left: '50%',
                      transform: 'translateX(-42%) rotate(14deg)',
                    }}
                  >
                    <path
                      d="M1 11C1 4.8 4.4 1.2 9.2 0.8C9.2 6.8 6 10.6 1 11Z"
                      fill="#22D3EE"
                    />
                  </svg>
                </span>
                <span>va</span>
              </div>
              <div className="text-[10px] tracking-[0.16em] uppercase text-[#8B9BB4] mt-1">
                QMS Shield
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border border-[#1A2742] bg-[#111C33] text-[#67E8F9]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#22D3EE]" />
            QMS Testnet · 19480
          </span>
        </div>

        <div className="my-12 max-w-md">
          <h1 className="font-display text-3xl xl:text-[38px] font-bold tracking-[-0.03em] leading-[1.12] text-white">
            Your assets.
            <br />
            Your control.
            <br />
            <span className="text-[#67E8F9]">Your protection.</span>
          </h1>
          <p className="mt-5 text-[14.5px] leading-relaxed text-[#94A3B8]">
            Self-custody wallet built for QMS Testnet (Chain ID 19480). Keep daily funds separate
            from long-term reserves and review every transaction before signing.
          </p>

          <div className="mt-8 space-y-3">
            {[
              {
                icon: <Lock className="w-4 h-4 text-[#67E8F9]" />,
                title: 'Encrypted local storage',
                desc: 'AES-256-GCM + PBKDF2-SHA256 in the browser. No plaintext seeds.',
              },
              {
                icon: <ShieldCheck className="w-4 h-4 text-[#67E8F9]" />,
                title: 'Live QMS Testnet RPC',
                desc: 'Direct connection to rpc.testnet.qms.finance, QMSScan, and faucet.',
              },
              {
                icon: <Info className="w-4 h-4 text-[#67E8F9]" />,
                title: 'Standard EVM keys',
                desc: 'BIP-39/44 derivation (m/44\'/60\'/0\'/0/0), compatible with MetaMask.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3 p-3.5 rounded-[12px] border border-[#1A2742] bg-[#0D1526]"
              >
                <div className="mt-0.5 shrink-0">{item.icon}</div>
                <div>
                  <div className="text-[13px] font-semibold text-white">{item.title}</div>
                  <div className="text-[12px] text-[#8B9BB4] leading-relaxed mt-0.5">
                    {item.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-[11.5px] text-[#657692] border-t border-[#1A2742] pt-5">
          <span>QMS Testnet · Chain ID 19480</span>
          <span>Account signing: ECDSA</span>
        </div>
      </div>

      {/* Right Interactive Auth Container */}
      <div className="flex-1 flex flex-col min-h-screen">
        <header className="flex items-center justify-between px-5 sm:px-8 pt-5 pb-3">
          <div className="lg:hidden">
            <QuantivaWordmark size="sm" subtitle="QMS Shield" />
          </div>
          <div className="hidden lg:flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowLanding(true)}
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Overview
            </button>
            <span className="text-[var(--border-strong)]">|</span>
            <Badge tone="neutral">Testnet only · Local key encryption</Badge>
          </div>
          <button
            onClick={toggleTheme}
            aria-label="Toggle light or dark theme"
            className="h-9 px-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-2 text-xs font-medium cursor-pointer transition-colors"
          >
            {settings.theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5" /> Light
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" /> Dark
              </>
            )}
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center p-5 sm:p-8">
          <div className="w-full max-w-[460px] animate-fade-in">
            {step === 'welcome' && (
              <Card padding="lg">
                <div className="lg:hidden mb-5">
                  <p className="text-xs font-medium uppercase tracking-[0.1em] text-[var(--accent-text)]">
                    Secure Web3 Wallet
                  </p>
                  <h1 className="font-display text-2xl font-bold text-[var(--text-primary)] mt-1 leading-tight">
                    Your assets. Your control. Your protection.
                  </h1>
                </div>

                <div className="hidden lg:block mb-5">
                  <h2 className="font-display text-2xl font-bold text-[var(--text-primary)] tracking-[-0.02em]">
                    Set up your wallet
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] mt-1">
                    Choose how you want to initialize Quantiva · QMS Shield.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <Button
                    fullWidth
                    size="lg"
                    icon={<ShieldCheck className="w-4 h-4" />}
                    onClick={startCreateWallet}
                  >
                    Create New Wallet
                  </Button>
                  <Button
                    fullWidth
                    size="lg"
                    variant="secondary"
                    icon={<KeyRound className="w-4 h-4" />}
                    onClick={() => {
                      setImportInput('');
                      setImportError('');
                      setStep('import_phrase');
                    }}
                  >
                    Import Existing Wallet
                  </Button>
                  <input
                    ref={backupInputRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        const text = await file.text();
                        importBackupFile(text);
                      } catch {
                        notify('Invalid Quantiva encrypted backup file (.json).', 'danger');
                      }
                    }}
                  />
                  <Button
                    fullWidth
                    size="md"
                    variant="ghost"
                    icon={<Lock className="w-4 h-4" />}
                    onClick={() => backupInputRef.current?.click()}
                  >
                    Restore encrypted backup (.json)
                  </Button>
                </div>

                <div className="my-5 flex items-center gap-3">
                  <div className="flex-1 h-px bg-[var(--border-subtle)]" />
                  <span className="text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    Passkey & Recovery Sign-in
                  </span>
                  <div className="flex-1 h-px bg-[var(--border-subtle)]" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Button
                    variant="outline"
                    onClick={() => startSocialFlow('google')}
                    icon={
                      <span className="w-4 h-4 rounded-full bg-[var(--bg-surface-subtle)] border border-[var(--border-strong)] inline-flex items-center justify-center text-[10px] font-bold">
                        G
                      </span>
                    }
                  >
                    Continue with Google
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => startSocialFlow('apple')}
                    icon={<Smartphone className="w-4 h-4" />}
                  >
                    Continue with Apple
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2.5">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setAuthMethod('passkey');
                      setStep('passkey_setup');
                    }}
                    icon={<KeyRound className="w-4 h-4" />}
                  >
                    Passkey Auth
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setAuthMethod('biometric');
                      setStep('passkey_setup');
                    }}
                    icon={<Fingerprint className="w-4 h-4" />}
                  >
                    Fingerprint / Face ID
                  </Button>
                </div>

                <NoticeBanner tone="info" className="mt-5">
                  <strong>Security architecture note:</strong> Google and Apple sign-in are never
                  used as direct private-key protection. Wallet keys are secured locally via
                  AES-256-GCM encryption or a smart-account recovery model.
                </NoticeBanner>

                <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                  <span className="text-xs text-[var(--text-secondary)]">
                    Just exploring the interface?
                  </span>
                  <button
                    type="button"
                    onClick={handleQuickPreview}
                    disabled={submitting}
                    className="text-xs font-semibold text-[#22D3EE] hover:underline cursor-pointer disabled:opacity-50"
                  >
                    Open Interactive Preview →
                  </button>
                </div>
              </Card>
            )}

            {step === 'social_notice' && (
              <Card padding="lg">
                <button
                  type="button"
                  onClick={() => setStep('welcome')}
                  className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-4 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <Badge tone="warn">Preview Flow · Not Direct Key Custody</Badge>
                <h2 className="font-display text-xl font-bold text-[var(--text-primary)] mt-3">
                  Continue with {socialProvider === 'google' ? 'Google' : 'Apple'}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                  In Quantiva&apos;s security model, {socialProvider === 'google' ? 'Google' : 'Apple'}{' '}
                  OAuth only helps identify your account profile or coordinate smart-account
                  recovery preferences. It can <strong>never</strong> access or unilaterally move
                  your funds.
                </p>

                <div className="mt-4 space-y-2.5">
                  <div className="surface-subtle p-3.5 text-xs leading-relaxed">
                    <div className="font-semibold text-[var(--text-primary)] mb-1">
                      How your key stays protected
                    </div>
                    <ul className="space-y-1 text-[var(--text-secondary)] list-disc list-inside">
                      <li>Private key material is generated locally on your device.</li>
                      <li>Encrypted with a user passcode (AES-256-GCM + PBKDF2-SHA256).</li>
                      <li>Optional guardian delay protects recovery actions on-chain (upcoming).</li>
                    </ul>
                  </div>
                </div>

                <NoticeBanner tone="info" className="mt-4">
                  Live OAuth client integration is disabled in this local build. Continuing creates
                  a local AES-256-GCM encrypted wallet linked to this preview flow.
                </NoticeBanner>

                <div className="mt-5 flex gap-2.5">
                  <Button variant="secondary" onClick={() => setStep('welcome')}>
                    Cancel
                  </Button>
                  <Button
                    fullWidth
                    onClick={() => {
                      setPhrase(createRecoveryPhrase());
                      setStep('set_passcode');
                    }}
                  >
                    Continue to Device Encryption
                  </Button>
                </div>
              </Card>
            )}

            {step === 'passkey_setup' && (
              <Card padding="lg">
                <button
                  type="button"
                  onClick={() => setStep('welcome')}
                  className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-4 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                  {authMethod === 'passkey'
                    ? 'Passkey Authentication'
                    : 'Fingerprint / Face ID'}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                  Real capability check on your current browser and device:
                </p>

                <div className="mt-4 space-y-2.5">
                  <div className="surface-subtle p-3.5 flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      Web Crypto API (AES-256-GCM)
                    </span>
                    <Badge tone={capabilities.webCryptoAvailable ? 'mint' : 'danger'}>
                      {capabilities.webCryptoAvailable ? 'Available' : 'Unavailable'}
                    </Badge>
                  </div>
                  <div className="surface-subtle p-3.5 flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      WebAuthn Passkey Support
                    </span>
                    <Badge tone={capabilities.passkeySupported ? 'mint' : 'warn'}>
                      {capabilities.passkeySupported ? 'Supported' : 'Not Detected'}
                    </Badge>
                  </div>
                  <div className="surface-subtle p-3.5 flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      Platform Biometric (Face ID / Touch / Hello)
                    </span>
                    <Badge tone={capabilities.platformAuthenticatorAvailable ? 'mint' : 'neutral'}>
                      {capabilities.platformAuthenticatorAvailable ? 'Detected' : 'Not Detected'}
                    </Badge>
                  </div>
                </div>

                <NoticeBanner tone="info" className="mt-4">
                  Full FIDO2 RP server verification requires a backend domain. In this preview,
                  your chosen preference is recorded alongside real local passcode encryption.
                </NoticeBanner>

                <Button
                  fullWidth
                  className="mt-5"
                  onClick={() => {
                    if (authMethod === 'passkey') setEnablePasskey(true);
                    if (authMethod === 'biometric') setEnableBiometric(true);
                    setPhrase(createRecoveryPhrase());
                    setStep('set_passcode');
                  }}
                >
                  Continue to Vault Passcode
                </Button>
              </Card>
            )}

            {step === 'create_phrase' && (
              <Card padding="lg">
                <button
                  type="button"
                  onClick={() => setStep('welcome')}
                  className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-4 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="emerald">Step 1 of 3 · BIP-39 Backup</Badge>
                </div>
                <h2 className="font-display text-xl font-bold text-[var(--text-primary)] mt-3">
                  Back up your recovery phrase
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  Write these 12 words in order and store them offline. Quantiva never uploads or
                  saves your recovery phrase in plaintext.
                </p>

                <div className="relative mt-4">
                  <div
                    className={`grid grid-cols-3 gap-2 p-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] ${
                      phraseRevealed ? '' : 'blur-[5px] select-none'
                    }`}
                  >
                    {phraseWords.map((word, idx) => (
                      <div
                        key={`${word}-${idx}`}
                        className="flex items-center gap-1.5 px-2.5 py-2 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs"
                      >
                        <span className="text-[10px] text-[var(--text-muted)] w-4 tabular-nums">
                          {idx + 1}.
                        </span>
                        <span className="font-mono-num font-medium text-[var(--text-primary)]">
                          {word}
                        </span>
                      </div>
                    ))}
                  </div>
                  {!phraseRevealed && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-[12px]">
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Eye className="w-3.5 h-3.5" />}
                        onClick={() => setPhraseRevealed(true)}
                      >
                        Tap to reveal phrase
                      </Button>
                    </div>
                  )}
                </div>

                {phraseRevealed && (
                  <div className="flex items-center justify-between mt-3">
                    <button
                      type="button"
                      onClick={() => setPhraseRevealed(false)}
                      className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <EyeOff className="w-3.5 h-3.5" /> Hide words
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyPhrase}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#22D3EE] hover:underline cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy for offline vault
                    </button>
                  </div>
                )}

                <label className="mt-4 flex items-start gap-2.5 p-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] cursor-pointer text-xs text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={backupAcknowledged}
                    onChange={(e) => setBackupAcknowledged(e.target.checked)}
                    className="mt-0.5 accent-[#22D3EE]"
                  />
                  <span>
                    I understand anyone with these 12 words can control my wallet, and I have stored
                    them securely offline.
                  </span>
                </label>

                <Button
                  fullWidth
                  className="mt-4"
                  disabled={!backupAcknowledged || !phraseRevealed}
                  onClick={() => setStep('verify_phrase')}
                >
                  Continue to Verification
                </Button>
              </Card>
            )}

            {step === 'verify_phrase' && (
              <Card padding="lg">
                <button
                  type="button"
                  onClick={() => setStep('create_phrase')}
                  className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-4 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <Badge tone="emerald">Step 2 of 3 · Verify Backup</Badge>
                <h2 className="font-display text-xl font-bold text-[var(--text-primary)] mt-3">
                  Confirm two words
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Verify you recorded your recovery phrase accurately before encrypting your vault.
                </p>

                <div className="space-y-3 mt-4">
                  <Input
                    label={`Word #${verifyIndices[0] + 1}`}
                    placeholder="Enter exact word"
                    value={verifyAnswers[0]}
                    onChange={(e) => setVerifyAnswers([e.target.value, verifyAnswers[1]])}
                    autoComplete="off"
                  />
                  <Input
                    label={`Word #${verifyIndices[1] + 1}`}
                    placeholder="Enter exact word"
                    value={verifyAnswers[1]}
                    onChange={(e) => setVerifyAnswers([verifyAnswers[0], e.target.value])}
                    autoComplete="off"
                    error={verifyError}
                  />
                </div>

                <Button fullWidth className="mt-5" onClick={handleVerifyContinue}>
                  Verify & Continue
                </Button>
              </Card>
            )}

            {step === 'import_phrase' && (
              <Card padding="lg">
                <button
                  type="button"
                  onClick={() => setStep('welcome')}
                  className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-4 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <Badge tone="emerald">BIP-39 Checksum Validation</Badge>
                <h2 className="font-display text-xl font-bold text-[var(--text-primary)] mt-3">
                  Import existing wallet
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  Paste or type your 12-word or 24-word recovery phrase. Validation happens 100%
                  locally in your browser.
                </p>

                <textarea
                  rows={4}
                  value={importInput}
                  onChange={(e) => {
                    setImportInput(e.target.value);
                    setImportError('');
                  }}
                  placeholder="word1 word2 word3 ..."
                  autoComplete="off"
                  spellCheck={false}
                  className="mt-4 w-full p-3.5 rounded-[12px] text-sm font-mono-num bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)] placeholder:text-[var(--text-muted)]"
                />
                {importError && (
                  <p className="mt-1.5 text-xs text-[var(--danger-text)]">{importError}</p>
                )}

                <NoticeBanner tone="warn" className="mt-4">
                  Never paste a real mainnet seed phrase into any preview or development build. Use
                  a test phrase to explore this interface.
                </NoticeBanner>

                <Button fullWidth className="mt-4" onClick={handleImportContinue}>
                  Validate & Encrypt Locally
                </Button>
              </Card>
            )}

            {step === 'set_passcode' && (
              <Card padding="lg">
                <button
                  type="button"
                  onClick={() => setStep('welcome')}
                  className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-4 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to options
                </button>
                <Badge tone="mint" icon={<CheckCircle2 className="w-3 h-3" />}>
                  AES-256-GCM Local Vault
                </Badge>
                <h2 className="font-display text-xl font-bold text-[var(--text-primary)] mt-3">
                  Create vault passcode
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  {custodySummary}
                </p>

                <form onSubmit={handleFinalizeSetup} className="space-y-3 mt-4">
                  <Input
                    type="password"
                    label="Vault passcode (min 8 characters)"
                    placeholder="Enter strong passcode"
                    value={passcode}
                    onChange={(e) => {
                      setPasscode(e.target.value);
                      setPasscodeError('');
                    }}
                  />
                  <Input
                    type="password"
                    label="Confirm passcode"
                    placeholder="Re-enter passcode"
                    value={confirmPasscode}
                    onChange={(e) => {
                      setConfirmPasscode(e.target.value);
                      setPasscodeError('');
                    }}
                    error={passcodeError}
                  />

                  <Button
                    type="submit"
                    fullWidth
                    size="lg"
                    loading={submitting}
                    icon={<Lock className="w-4 h-4" />}
                    className="mt-2"
                  >
                    Encrypt & Enter Quantiva
                  </Button>
                </form>
              </Card>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
