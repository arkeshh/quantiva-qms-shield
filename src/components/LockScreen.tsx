import React, { useState } from 'react';
import { Lock, RotateCcw } from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { decryptVaultSecret, shortenAddress } from '../lib/crypto';
import { QuantivaWordmark } from './QuantivaLogo';
import { Badge, Button, Card, Input } from './ui';

export const LockScreen: React.FC = () => {
  const { vaultRecord, setIsLocked, resetWalletAndDemo, notify } = useWallet();
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!vaultRecord) return null;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode) {
      setError('Enter your vault passcode to decrypt your session.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await decryptVaultSecret(vaultRecord, passcode);
      setIsLocked(false);
      notify('Vault decrypted and unlocked.', 'emerald');
    } catch {
      setError('Incorrect passcode. Unable to decrypt AES-256-GCM envelope.');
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
              Wallet Locked
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1 font-mono-num">
              {shortenAddress(vaultRecord.displayAddress, 8, 6)}
            </p>
            <Badge tone="neutral" className="mt-2">
              AES-256-GCM Encrypted Envelope
            </Badge>
          </div>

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
              autoFocus
            />
            <Button type="submit" fullWidth loading={loading}>
              Unlock Wallet
            </Button>
          </form>

          <button
            type="button"
            onClick={resetWalletAndDemo}
            className="w-full mt-4 inline-flex items-center justify-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--danger-text)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset local vault & restart preview
          </button>
        </Card>
      </div>
    </div>
  );
};
