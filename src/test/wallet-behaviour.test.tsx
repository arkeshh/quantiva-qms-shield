import { useEffect, useRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { WalletProvider, useWallet } from '../context/WalletContext';
import { LockScreen } from '../components/LockScreen';
import * as network from '../lib/network';
import * as cryptoLib from '../lib/crypto';
import type { EncryptedVaultRecord } from '../types/wallet';

const TEST_MNEMONIC =
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const TEST_PASSCODE = 'StrongPass#123';

async function seedRealVault(passcode = TEST_PASSCODE, ephemeralPreview = false) {
  return cryptoLib.createEncryptedVault({
    secretMaterial: TEST_MNEMONIC,
    passcode,
    authMethod: 'create',
    recoveryBackedUp: true,
    passkeyEnabled: false,
    biometricEnabled: false,
    ephemeralPreview,
  });
}

describe('Wallet navigation, tabs, and deep links', () => {
  beforeEach(() => {
    vi.spyOn(network, 'fetchQmsLiveSnapshot').mockResolvedValue({
      connected: true,
      chainId: 19480,
      blockNumber: 258_100,
      gasPriceGwei: '0.1061',
      balanceWei: '0',
      balanceQms: 0,
      txCount: 0,
      latencyMs: 150,
      lastUpdated: new Date().toISOString(),
    });
  });

  it('switches WalletHub directly between Send, Batch Send, Receive QR, Assets, Activity, Vault, Security, and Settings', async () => {
    const user = userEvent.setup();
    await seedRealVault();
    window.location.hash = '#/wallet';

    render(<App />);
    const walletNav = await screen.findByRole(
      'navigation',
      { name: /Wallet workspace navigation/i },
      { timeout: 5000 }
    );

    await user.click(within(walletNav).getByRole('button', { name: /^Assets$/i }));
    expect(await screen.findByText(/Native & Tracked Testnet Tokens/i)).toBeInTheDocument();

    await user.click(within(walletNav).getByRole('button', { name: /^Batch Send$/i }));
    expect(await screen.findByText(/Batch Send QMS \(2–10 recipients\)/i)).toBeInTheDocument();

    await user.click(within(walletNav).getByRole('button', { name: /^Receive QR$/i }));
    expect(await screen.findByText(/Receive Official Test QMS/i)).toBeInTheDocument();

    await user.click(within(walletNav).getByRole('button', { name: /^Send$/i }));
    expect(await screen.findByText(/Prepare Transaction/i)).toBeInTheDocument();

    await user.click(within(walletNav).getByRole('button', { name: /^Activity$/i }));
    expect(
      await screen.findByText(/No live QMS Testnet transactions yet/i)
    ).toBeInTheDocument();

    await user.click(within(walletNav).getByRole('button', { name: /^Protected Vault$/i }));
    expect(await screen.findByText(/Vault Locks & Withdrawal Queue/i)).toBeInTheDocument();

    await user.click(within(walletNav).getByRole('button', { name: /^Security$/i }));
    expect(await screen.findByText(/Account Hygiene Score/i)).toBeInTheDocument();

    await user.click(within(walletNav).getByRole('button', { name: /^Settings$/i }));
    expect(await screen.findByText(/Local Vault & Encrypted Backup/i)).toBeInTheDocument();
  });

  it('routes Wallet Overview deep links to Crypto Lab and exact Sentinel tabs', async () => {
    const user = userEvent.setup();
    await seedRealVault();
    window.location.hash = '#/wallet';

    render(<App />);
    await waitFor(() => expect(screen.getByText(/Account signing/i)).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: /Account signing/i }));
    expect(await screen.findByText(/PQ Readiness Index/i)).toBeInTheDocument();
    expect(window.location.hash).toBe('#/crypto-lab');

    const desktopNav = screen.getByRole('navigation', { name: /Primary navigation/i });

    // Navigate back to Wallet Overview -> Safe Mode should land on Safe Mode & Recovery tab
    await user.click(within(desktopNav).getByRole('button', { name: /^Wallet$/i }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^Safe Mode$/i })).toBeInTheDocument()
    );
    await user.click(screen.getByRole('button', { name: /^Safe Mode$/i }));
    expect(
      await screen.findByRole('heading', { name: /Safe Mode Allowlist/i })
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/sentinel');

    // Navigate back -> Approvals should land on DApps & Approvals tab
    await user.click(within(desktopNav).getByRole('button', { name: /^Wallet$/i }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^Approvals$/i })).toBeInTheDocument()
    );
    await user.click(screen.getByRole('button', { name: /^Approvals$/i }));
    expect(await screen.findByText(/DApp Security Center/i)).toBeInTheDocument();
  });
});

describe('LockScreen authentication and retry backoff', () => {
  it('allows immediate resume for ephemeral Quick Preview sessions without permanent lockout', async () => {
    const user = userEvent.setup();
    await seedRealVault('random-discarded-pass', true);

    render(
      <WalletProvider>
        <LockScreen />
      </WalletProvider>
    );

    expect(screen.getByText(/Preview Session Paused/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resume Preview Session/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Resume Preview Session/i }));
  });

  it('rejects wrong passcodes and triggers progressive cooldown after 3 failed attempts', async () => {
    const user = userEvent.setup();
    const record: EncryptedVaultRecord = {
      version: 1,
      walletId: 'lock-test',
      displayAddress: '0x9858EfFD232B4033E47d90003D41EC34EcaEda94',
      derivation: 'bip44-evm',
      authMethod: 'create',
      createdAt: '2026-12-30T00:00:00.000Z',
      recoveryBackedUp: true,
      passkeyEnabled: false,
      biometricEnabled: false,
      keyCustodyModel: 'device_encrypted',
      cipher: {
        alg: 'AES-GCM',
        kdf: 'PBKDF2-SHA256',
        iterations: 150_000,
        saltB64: btoa('0123456789abcdef'),
        ivB64: btoa('0123456789ab'),
        ciphertextB64: btoa('0123456789abcdef0123456789abcdef'),
      },
    };
    localStorage.setItem('quantiva_qms_shield_vault_v1', JSON.stringify(record));
    vi.spyOn(cryptoLib, 'decryptVaultSecret').mockRejectedValue(new Error('OperationError'));

    render(
      <WalletProvider>
        <LockScreen />
      </WalletProvider>
    );

    const input = screen.getByLabelText(/Vault Passcode/i);
    const submit = screen.getByRole('button', { name: /Unlock Wallet/i });

    await user.type(input, 'wrong1');
    await user.click(submit);
    expect(await screen.findByText(/1\/3 before cooldown/i)).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, 'wrong2');
    await user.click(submit);
    expect(await screen.findByText(/2\/3 before cooldown/i)).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, 'wrong3');
    await user.click(submit);
    expect(await screen.findByText(/Wait 3s before trying again/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Locked \(3s\)/i })).toBeDisabled();
  });

  it('locks and unlocks cleanly when correct passcode decrypts the vault', async () => {
    const user = userEvent.setup();
    await seedRealVault(TEST_PASSCODE, false);

    const LockHarness = () => {
      const { isLocked, setIsLocked, vaultRecord } = useWallet();
      const lockedOnce = useRef(false);
      useEffect(() => {
        if (vaultRecord && !lockedOnce.current) {
          lockedOnce.current = true;
          setIsLocked(true);
        }
      }, [vaultRecord, setIsLocked]);
      return isLocked ? (
        <LockScreen />
      ) : (
        <div data-testid="unlocked-state">Session Unlocked</div>
      );
    };

    render(
      <WalletProvider>
        <LockHarness />
      </WalletProvider>
    );

    const input = await screen.findByLabelText(/Vault Passcode/i);
    const spy = vi.spyOn(cryptoLib, 'decryptVaultSecret');
    await user.type(input, TEST_PASSCODE);
    await user.click(screen.getByRole('button', { name: /Unlock Wallet/i }));

    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    expect(await screen.findByTestId('unlocked-state')).toBeInTheDocument();
  });

  it('persists LockScreen cooldown across component remount (simulated reload)', async () => {
    const record: EncryptedVaultRecord = {
      version: 1,
      walletId: 'lock-persist',
      displayAddress: '0x9858EfFD232B4033E47d90003D41EC34EcaEda94',
      derivation: 'bip44-evm',
      authMethod: 'create',
      createdAt: '2026-12-30T00:00:00.000Z',
      recoveryBackedUp: true,
      passkeyEnabled: false,
      biometricEnabled: false,
      keyCustodyModel: 'device_encrypted',
      cipher: {
        alg: 'AES-GCM',
        kdf: 'PBKDF2-SHA256',
        iterations: 600_000,
        saltB64: btoa('0123456789abcdef'),
        ivB64: btoa('0123456789ab'),
        ciphertextB64: btoa('0123456789abcdef0123456789abcdef'),
      },
    };
    localStorage.setItem('quantiva_qms_shield_vault_v1', JSON.stringify(record));
    localStorage.setItem(
      'quantiva_lock_backoff_v1',
      JSON.stringify({ failedAttempts: 3, cooldownUntilMs: Date.now() + 12_000 })
    );

    render(
      <WalletProvider>
        <LockScreen />
      </WalletProvider>
    );

    expect(screen.getByRole('button', { name: /Locked \(/i })).toBeDisabled();
  });
});
