import React, { useEffect, useState } from 'react';
import { Lock, RotateCcw } from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import {
  decryptVaultSecret,
  isLegacyVault,
  migrateLegacyVault,
  shortenAddress,
} from '../lib/crypto';
import { QuantivaWordmark } from './QuantivaLogo';
import { Badge, Button, Card, Input, NoticeBanner } from './ui';

const BACKOFF_KEY = 'quantiva_lock_backoff_v1';

interface PersistedBackoff {
  failedAttempts: number;
  cooldownUntilMs: number;
}

function loadBackoff(): PersistedBackoff {
  try {
    const raw = localStorage.getItem(BACKOFF_KEY);
    if (!raw) return { failedAttempts: 0, cooldownUntilMs: 0 };
    const parsed = JSON.parse(raw) as Partial<PersistedBackoff>;
    return {
      failedAttempts:
        typeof parsed.failedAttempts === 'number' && parsed.failedAttempts >= 0
          ? Math.floor(parsed.failedAttempts)
          : 0,
      cooldownUntilMs:
        typeof parsed.cooldownUntilMs === 'number' && parsed.cooldownUntilMs > 0
          ? parsed.cooldownUntilMs
          : 0,
    };
  } catch {
    return { failedAttempts: 0, cooldownUntilMs: 0 };
  }
}

function saveBackoff(state: PersistedBackoff): void {
  try {
    localStorage.setItem(BACKOFF_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function clearBackoff(): void {
  try {
    localStorage.removeItem(BACKOFF_KEY);
  } catch {
    // Ignore
  }
}

export const LockScreen: React.FC = () => {
  const { vaultRecord, setIsLocked, applyMigratedVault, resetWalletAndDemo, notify } = useWallet();
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(() => loadBackoff().failedAttempts);
  const [cooldownSec, setCooldownSec] = useState(() => {
    const remaining = Math.ceil((loadBackoff().cooldownUntilMs - Date.now()) / 1000);
    return Math.max(0, remaining);
  });

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setTimeout(() => setCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSec]);

  if (!vaultRecord) return null;

  const legacy = !vaultRecord.ephemeralPreview && isLegacyVault(vaultRecord);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldownSec > 0) return;
    if (!passcode) {
      setError('Enter your vault passcode to decrypt your session.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await decryptVaultSecret(vaultRecord, passcode);
      clearBackoff();
      setFailedAttempts(0);

      // Automatically and safely upgrade legacy 150k PBKDF2 vaults to 600k on valid unlock
      if (legacy) {
        try {
          const res = await migrateLegacyVault(vaultRecord, passcode);
          if (res.migrated) {
            applyMigratedVault(res.record);
            notify('Vault unlocked and upgraded to 600,000 PBKDF2 iterations.', 'emerald');
          } else {
            notify('Vault decrypted and unlocked.', 'emerald');
          }
        } catch {
          // Never block unlock if optional migration fails; original vault remains intact
          notify('Vault unlocked. Legacy KDF upgrade skipped safely.', 'warn');
        }
      } else {
        notify('Vault decrypted and unlocked.', 'emerald');
      }

      setIsLocked(false);
    } catch {
      const next = failedAttempts + 1;
      setFailedAttempts(next);
      if (next >= 3) {
        const delay = Math.min(30, 3 * 2 ** (next - 3));
        saveBackoff({ failedAttempts: next, cooldownUntilMs: Date.now() + delay * 1000 });
        setCooldownSec(delay);
        setError(`Incorrect passcode. Wait ${delay}s before trying again.`);
      } else {
        saveBackoff({ failedAttempts: next, cooldownUntilMs: 0 });
        setError(`Incorrect passcode (${next}/3 before cooldown).`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-5 bg-[var(--bg-app)]">
      <div className="w-full max-w-sm animate-fade-in">
        <div className="flex justify-center mb-6">
          <QuantivaWordmark size="md" subtitle="QMS Shield" />
        </div>
        <Card padding="lg">
          <div className="flex flex-col items-center text-center mb-5">
            <div className="w-12 h-12 rounded-[14px] bg-[var(--accent-soft)] border border-[#22D3EE]/25 flex items-center justify-center text-[#22D3EE] mb-3">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="font-display text-lg font-bold text-[var(--text-primary)]">
              {vaultRecord.ephemeralPreview ? 'Preview Session Paused' : 'Wallet Locked'}
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1 font-mono-num">
              {shortenAddress(vaultRecord.displayAddress, 8, 6)}
            </p>
            <Badge tone={vaultRecord.ephemeralPreview ? 'warn' : legacy ? 'cyan' : 'neutral'} className="mt-2">
              {vaultRecord.ephemeralPreview
                ? 'Ephemeral Preview Session'
                : `AES-256-GCM (${vaultRecord.cipher.iterations.toLocaleString()} PBKDF2)`}
            </Badge>
          </div>

          {legacy && (
            <NoticeBanner tone="info" className="mb-3">
              Legacy vault detected ({vaultRecord.cipher.iterations.toLocaleString()} iterations).
              Unlocking will safely re-encrypt to <strong>600,000 PBKDF2 iterations</strong>.
            </NoticeBanner>
          )}

          {vaultRecord.ephemeralPreview ? (
            <div className="space-y-3">
              <NoticeBanner tone="warn">
                This session was opened with <strong>Quick Preview</strong> (no user passcode).
                Do not send real funds to preview sessions. Create a passcode-protected wallet for
                testnet signing.
              </NoticeBanner>
              <Button
                fullWidth
                onClick={() => {
                  setIsLocked(false);
                  notify('Resumed preview session.', 'info');
                }}
              >
                Resume Preview Session
              </Button>
            </div>
          ) : (
            <form onSubmit={handleUnlock} className="space-y-3">
              <Input
                type="password"
                label="Vault Passcode"
                placeholder="Enter passcode to unlock"
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value);
                  setError('');
                }}
                error={error}
                disabled={cooldownSec > 0}
                autoFocus
              />
              <Button type="submit" fullWidth loading={loading} disabled={cooldownSec > 0}>
                {cooldownSec > 0 ? `Locked (${cooldownSec}s)` : 'Unlock Wallet'}
              </Button>
            </form>
          )}

          <button
            type="button"
            onClick={() => {
              clearBackoff();
              resetWalletAndDemo();
            }}
            className="w-full mt-4 inline-flex items-center justify-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--danger-text)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset local vault & create new wallet
          </button>
        </Card>
      </div>
    </div>
  );
};
