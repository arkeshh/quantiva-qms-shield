import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WalletProvider } from '../context/WalletContext';
import { TransferPage } from '../pages/TransferPage';
import * as network from '../lib/network';
import * as cryptoLib from '../lib/crypto';
import type { EncryptedVaultRecord } from '../types/wallet';

const TEST_MNEMONIC =
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const TEST_PASSCODE = 'TestPass123!';
const TRUSTED_ADDR = '0x4b82E91c5a72F0Db3c9E12a84C72B1F09a34E711';
const UNTRUSTED_ADDR = '0x1111111111111111111111111111111111111111';
const THIRD_ADDR = '0x2222222222222222222222222222222222222222';
const TEST_WALLET_ADDR = '0x9858EfFD232B4033E47d90003D41EC34EcaEda94';

function seedVault(overrides: Partial<EncryptedVaultRecord> = {}) {
  const record: EncryptedVaultRecord = {
    version: 1,
    walletId: 'test-wallet',
    displayAddress: TEST_WALLET_ADDR,
    derivation: 'bip44-evm',
    authMethod: 'create',
    createdAt: '2026-12-30T00:00:00.000Z',
    recoveryBackedUp: true,
    passkeyEnabled: false,
    biometricEnabled: false,
    ephemeralPreview: false,
    keyCustodyModel: 'device_encrypted',
    cipher: {
      alg: 'AES-GCM',
      kdf: 'PBKDF2-SHA256',
      iterations: 150_000,
      saltB64: btoa('0123456789abcdef'),
      ivB64: btoa('0123456789ab'),
      ciphertextB64: btoa('0123456789abcdef0123456789abcdef'),
    },
    ...overrides,
  };
  localStorage.setItem('quantiva_qms_shield_vault_v1', JSON.stringify(record));
}

function seedSettings(patch: Record<string, unknown>) {
    localStorage.setItem(
      'quantiva_qms_shield_settings_v1',
      JSON.stringify({
        theme: 'dark',
        safeMode: false,
        dailySpendingLimitUsd: 5000,
        dailySpendingLimitQms: 10,
        guardianAutoFreeze: true,
        emergencyFrozen: false,
        defaultWithdrawalDelayHours: 48,
        recoveryDelayHours: 48,
        decoyVaultEnabled: false,
        hideBalances: false,
        showDemoBanner: false,
        ...patch,
      })
    );
}

function renderTransfer(controlledMode: 'send' | 'batch' | 'receive' = 'batch') {
  return render(
    <WalletProvider>
      <TransferPage controlledMode={controlledMode} />
    </WalletProvider>
  );
}

describe('Transaction security policies (mocked RPC)', () => {
  beforeEach(() => {
    vi.spyOn(network, 'fetchQmsLiveSnapshot').mockResolvedValue({
      connected: true,
      chainId: 19480,
      blockNumber: 258_000,
      gasPriceGwei: '0.1000',
      balanceWei: '10000000000000000000', // 10 QMS
      balanceQms: 10,
      txCount: 0,
      latencyMs: 120,
      lastUpdated: new Date().toISOString(),
    });
  });

  it('blocks Batch Send when Safe Mode is ON and a recipient is untrusted', async () => {
    const user = userEvent.setup();
    seedVault();
    seedSettings({ safeMode: true });
    const sendSpy = vi.spyOn(network, 'sendLiveQmsTransfer');

    renderTransfer('batch');
    await waitFor(() => expect(screen.getByText(/Batch Send QMS/i)).toBeInTheDocument());

    const recipients = screen.getAllByPlaceholderText('0x...');
    const amounts = screen.getAllByPlaceholderText('0.00');
    await user.type(recipients[0], TRUSTED_ADDR);
    await user.type(amounts[0], '0.5');
    await user.type(recipients[1], UNTRUSTED_ADDR);
    await user.type(amounts[1], '0.5');
    await user.type(screen.getByPlaceholderText(/Enter vault passcode/i), 'TestPass123!');
    await user.click(screen.getByRole('button', { name: /Sign & send batch/i }));

    expect(await screen.findByText(/Blocked by Safe Mode/i)).toBeInTheDocument();
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('blocks Batch Send when Emergency Freeze is active', async () => {
    seedVault();
    seedSettings({ emergencyFrozen: true });
    renderTransfer('batch');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Sign & send batch/i })).toBeDisabled();
    });
  });

  it('blocks Batch Send when total equals balance leaving zero gas reserve', async () => {
    const user = userEvent.setup();
    seedVault();
    seedSettings({ safeMode: false });
    const sendSpy = vi.spyOn(network, 'sendLiveQmsTransfer');

    renderTransfer('batch');
    await waitFor(() => expect(screen.getByText(/Est\. gas reserve/i)).toBeInTheDocument());

    const recipients = screen.getAllByPlaceholderText('0x...');
    const amounts = screen.getAllByPlaceholderText('0.00');
    await user.type(recipients[0], TRUSTED_ADDR);
    await user.type(amounts[0], '5');
    await user.type(recipients[1], UNTRUSTED_ADDR);
    await user.type(amounts[1], '5'); // 10 QMS exact -> leaves 0 for gas reserve!
    await user.type(screen.getByPlaceholderText(/Enter vault passcode/i), 'TestPass123!');
    await user.click(screen.getByRole('button', { name: /Sign & send batch/i }));

    expect(await screen.findByText(/Insufficient \(incl\. gas\)/i)).toBeInTheDocument();
    expect(
      await screen.findByText(/plus estimated gas reserve.*exceeds/i)
    ).toBeInTheDocument();
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('blocks Batch Send when daily QMS Testnet spending limit is exceeded', async () => {
    const user = userEvent.setup();
    seedVault();
    seedSettings({ dailySpendingLimitQms: 1, dailySpendingLimitUsd: 50000 });
    const sendSpy = vi.spyOn(network, 'sendLiveQmsTransfer');

    renderTransfer('batch');
    const recipients = screen.getAllByPlaceholderText('0x...');
    const amounts = screen.getAllByPlaceholderText('0.00');
    await user.type(recipients[0], TRUSTED_ADDR);
    await user.type(amounts[0], '2');
    await user.type(recipients[1], UNTRUSTED_ADDR);
    await user.type(amounts[1], '2');
    await user.type(screen.getByPlaceholderText(/Enter vault passcode/i), 'TestPass123!');
    await user.click(screen.getByRole('button', { name: /Sign & send batch/i }));

    expect(await screen.findByText(/daily QMS Testnet spending limit/i)).toBeInTheDocument();
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('blocks Quick Preview (ephemeralPreview) sessions from live Single & Batch sends', async () => {
    const user = userEvent.setup();
    seedVault({ ephemeralPreview: true });
    seedSettings({ safeMode: false });
    const sendSpy = vi.spyOn(network, 'sendLiveQmsTransfer');

    renderTransfer('batch');
    const recipients = screen.getAllByPlaceholderText('0x...');
    const amounts = screen.getAllByPlaceholderText('0.00');
    await user.type(recipients[0], TRUSTED_ADDR);
    await user.type(amounts[0], '0.1');
    await user.type(recipients[1], UNTRUSTED_ADDR);
    await user.type(amounts[1], '0.1');
    await user.click(screen.getByRole('button', { name: /Sign & send batch/i }));

    expect(
      await screen.findByText(/Quick Preview sessions cannot sign live transactions/i)
    ).toBeInTheDocument();
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('blocks Quick Preview from signing live single transfer inside review modal', async () => {
    const user = userEvent.setup();
    seedVault({ ephemeralPreview: true });
    seedSettings({ safeMode: false });
    const sendSpy = vi.spyOn(network, 'sendLiveQmsTransfer');

    renderTransfer('send');
    await waitFor(() => expect(screen.getByText(/10\.0000/i)).toBeInTheDocument());

    await user.type(screen.getByPlaceholderText('0.00'), '0.1');
    await user.type(screen.getByPlaceholderText('0x...'), TRUSTED_ADDR);
    await user.click(screen.getByRole('button', { name: /Simulate & Inspect Before Signing/i }));

    const confirmBtn = await screen.findByRole('button', {
      name: /Sign & Send on QMS Testnet/i,
    });
    await user.click(confirmBtn);

    const warnings = await screen.findAllByText(
      /Quick Preview sessions cannot sign live transactions/i
    );
    expect(warnings.length).toBeGreaterThanOrEqual(1);
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('flags Safe Mode warning on Single Send simulation to untrusted address and blocks broadcast', async () => {
    const user = userEvent.setup();
    seedVault();
    seedSettings({ safeMode: true });
    const sendSpy = vi.spyOn(network, 'sendLiveQmsTransfer');

    renderTransfer('send');
    await waitFor(() => expect(screen.getByText(/10\.0000/i)).toBeInTheDocument());

    await user.type(screen.getByPlaceholderText('0.00'), '0.1');
    await user.type(screen.getByPlaceholderText('0x...'), UNTRUSTED_ADDR);
    await user.click(screen.getByRole('button', { name: /Simulate & Inspect Before Signing/i }));

    expect(await screen.findByText(/Safe Mode is ON/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Sign & Send on QMS Testnet/i }));
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('blocks Single Send broadcast when Emergency Freeze is active', async () => {
    const user = userEvent.setup();
    seedVault();
    seedSettings({ emergencyFrozen: true, safeMode: false });
    const sendSpy = vi.spyOn(network, 'sendLiveQmsTransfer');

    renderTransfer('send');
    await waitFor(() => expect(screen.getByText(/10\.0000/i)).toBeInTheDocument());

    await user.type(screen.getByPlaceholderText('0.00'), '0.1');
    await user.type(screen.getByPlaceholderText('0x...'), TRUSTED_ADDR);
    await user.click(screen.getByRole('button', { name: /Simulate & Inspect Before Signing/i }));

    const confirmBtn = await screen.findByRole('button', {
      name: /Sign & Send on QMS Testnet/i,
    });
    await user.click(confirmBtn);
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('handles partial Batch Send failure safely: preserves tx 1 confirmation and halts before tx 3', async () => {
    const user = userEvent.setup();
    await cryptoLib.createEncryptedVault({
      secretMaterial: TEST_MNEMONIC,
      passcode: TEST_PASSCODE,
      authMethod: 'create',
      recoveryBackedUp: true,
      passkeyEnabled: false,
      biometricEnabled: false,
    });
    seedSettings({ safeMode: false, dailySpendingLimitUsd: 5000 });

    const fakeTx1 = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    const fakeUrl1 = `https://testnet.qmsscan.io/tx/${fakeTx1}`;
    const sendSpy = vi
      .spyOn(network, 'sendLiveQmsTransfer')
      .mockResolvedValueOnce({
        txHash: fakeTx1,
        explorerUrl: fakeUrl1,
        blockNumber: 258_001,
        gasUsedQms: 0.0021,
      })
      .mockRejectedValueOnce(new Error('Nonce expired on QMS RPC'));

    renderTransfer('batch');
    await waitFor(() => expect(screen.getByText(/Batch Send QMS/i)).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: /Add recipient/i }));
    const recipients = screen.getAllByPlaceholderText('0x...');
    const amounts = screen.getAllByPlaceholderText('0.00');
    expect(recipients).toHaveLength(3);

    await user.type(recipients[0], TRUSTED_ADDR);
    await user.type(amounts[0], '0.1');
    await user.type(recipients[1], UNTRUSTED_ADDR);
    await user.type(amounts[1], '0.2');
    await user.type(recipients[2], THIRD_ADDR);
    await user.type(amounts[2], '0.3');

    await user.type(screen.getByPlaceholderText(/Enter vault passcode/i), TEST_PASSCODE);
    await user.click(screen.getByRole('button', { name: /Sign & send batch/i }));

    const confirmedLink = await screen.findByRole('link', { name: /Confirmed/i });
    expect(confirmedLink).toHaveAttribute('href', fakeUrl1);
    expect(await screen.findByText(/Nonce expired on QMS RPC/i)).toBeInTheDocument();
    expect(sendSpy).toHaveBeenCalledTimes(2);
  });
});
