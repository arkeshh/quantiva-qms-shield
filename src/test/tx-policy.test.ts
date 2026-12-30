import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DAILY_SPENDING_LIMIT_QMS,
  estimateTransferGasReserveQms,
  evaluateLiveQmsPolicy,
  getConfirmedLiveQmsSpentLast24h,
  resolveDailyLimitQms,
} from '../lib/txPolicy';
import type {
  EncryptedVaultRecord,
  TransactionRecord,
  TrustedAddress,
  WalletSettings,
} from '../types/wallet';

const TRUSTED = '0x4b82E91c5a72F0Db3c9E12a84C72B1F09a34E711';
const UNTRUSTED = '0x1111111111111111111111111111111111111111';

const baseVault: EncryptedVaultRecord = {
  version: 1,
  walletId: 'policy-test',
  displayAddress: '0x9858EfFD232B4033E47d90003D41EC34EcaEda94',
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
    iterations: 600_000,
    saltB64: btoa('0123456789abcdef'),
    ivB64: btoa('0123456789ab'),
    ciphertextB64: btoa('0123456789abcdef0123456789abcdef'),
  },
};

const baseSettings: WalletSettings = {
  theme: 'dark',
  safeMode: false,
  dailySpendingLimitUsd: 1, // tiny demo USD limit must NOT affect live QMS Testnet
  dailySpendingLimitQms: 10,
  guardianAutoFreeze: true,
  emergencyFrozen: false,
  defaultWithdrawalDelayHours: 48,
  recoveryDelayHours: 48,
  decoyVaultEnabled: false,
  hideBalances: false,
  showDemoBanner: false,
};

const trustedList: TrustedAddress[] = [
  {
    id: 't1',
    label: 'Trusted Contact',
    address: TRUSTED,
    network: 'QMS Testnet',
    addedAt: '2026-12-30',
    verified: true,
  },
];

function makeTx(overrides: Partial<TransactionRecord> = {}): TransactionRecord {
  return {
    id: `tx-${Math.random()}`,
    type: 'send',
    tokenSymbol: 'QMS',
    amount: 2,
    usdValue: 0,
    counterparty: TRUSTED,
    timestamp: new Date('2026-12-30T10:00:00.000Z').toISOString(),
    status: 'confirmed',
    txHash: '0x' + 'a'.repeat(64),
    networkFeeQms: 0.0001,
    riskLevel: 'low',
    isDemo: false,
    ...overrides,
  };
}

const NOW = Date.parse('2026-12-30T12:00:00.000Z');

describe('Unified QMS transaction policy engine', () => {
  it('ignores demo USD limit and enforces QMS Testnet daily limit strictly in QMS units', () => {
    const allowed = evaluateLiveQmsPolicy({
      rows: [{ to: TRUSTED, amount: '5' }],
      vaultRecord: baseVault,
      settings: baseSettings, // dailySpendingLimitUsd=1, dailySpendingLimitQms=10
      trustedAddresses: trustedList,
      transactions: [],
      availableBalanceQms: 20,
      chainConnected: true,
      chainId: 19480,
      gasPriceGwei: '0.1',
      nowMs: NOW,
    });
    expect(allowed.allowed).toBe(true);
    expect(allowed.dailyLimitQms).toBe(10);

    const blocked = evaluateLiveQmsPolicy({
      rows: [{ to: TRUSTED, amount: '10.5' }],
      vaultRecord: baseVault,
      settings: baseSettings,
      trustedAddresses: trustedList,
      transactions: [],
      availableBalanceQms: 20,
      chainConnected: true,
      chainId: 19480,
      gasPriceGwei: '0.1',
      nowMs: NOW,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.code).toBe('DAILY_LIMIT_EXCEEDED');
  });

  it('tracks only confirmed live QMS sends inside trailing 24h window', () => {
    const txs: TransactionRecord[] = [
      makeTx({ amount: 3, status: 'confirmed', isDemo: false }), // counted
      makeTx({ amount: 4, status: 'failed', isDemo: false }), // ignored
      makeTx({ amount: 5, status: 'pending', isDemo: false }), // ignored
      makeTx({ amount: 6, status: 'cancelled', isDemo: false }), // ignored
      makeTx({ amount: 7, status: 'confirmed', isDemo: true }), // demo ignored
      makeTx({
        amount: 8,
        status: 'confirmed',
        isDemo: false,
        timestamp: new Date(NOW - 25 * 3_600_000).toISOString(), // older than 24h ignored
      }),
    ];
    expect(getConfirmedLiveQmsSpentLast24h(txs, NOW)).toBe(3);

    const res = evaluateLiveQmsPolicy({
      rows: [{ to: TRUSTED, amount: '7.5' }],
      vaultRecord: baseVault,
      settings: baseSettings,
      trustedAddresses: trustedList,
      transactions: txs,
      availableBalanceQms: 20,
      chainConnected: true,
      chainId: 19480,
      gasPriceGwei: '0.1',
      nowMs: NOW,
    });
    expect(res.allowed).toBe(false);
    expect(res.code).toBe('DAILY_LIMIT_EXCEEDED');
  });

  it('blocks Emergency Freeze, Quick Preview, concurrent sends, and wrong chain IDs', () => {
    expect(
      evaluateLiveQmsPolicy({
        rows: [{ to: TRUSTED, amount: '0.1' }],
        vaultRecord: baseVault,
        settings: { ...baseSettings, emergencyFrozen: true },
        trustedAddresses: trustedList,
        transactions: [],
        availableBalanceQms: 10,
        chainConnected: true,
        chainId: 19480,
        gasPriceGwei: '0.1',
      }).code
    ).toBe('FROZEN');

    expect(
      evaluateLiveQmsPolicy({
        rows: [{ to: TRUSTED, amount: '0.1' }],
        vaultRecord: { ...baseVault, ephemeralPreview: true },
        settings: baseSettings,
        trustedAddresses: trustedList,
        transactions: [],
        availableBalanceQms: 10,
        chainConnected: true,
        chainId: 19480,
        gasPriceGwei: '0.1',
      }).code
    ).toBe('PREVIEW_SESSION');

    expect(
      evaluateLiveQmsPolicy({
        rows: [{ to: TRUSTED, amount: '0.1' }],
        vaultRecord: baseVault,
        settings: baseSettings,
        trustedAddresses: trustedList,
        transactions: [],
        availableBalanceQms: 10,
        chainConnected: true,
        chainId: 19480,
        gasPriceGwei: '0.1',
        isTxInFlight: true,
      }).code
    ).toBe('CONCURRENT_TX');

    expect(
      evaluateLiveQmsPolicy({
        rows: [{ to: TRUSTED, amount: '0.1' }],
        vaultRecord: baseVault,
        settings: baseSettings,
        trustedAddresses: trustedList,
        transactions: [],
        availableBalanceQms: 10,
        chainConnected: false,
        chainId: null,
        gasPriceGwei: '0.1',
      }).code
    ).toBe('CHAIN_UNAVAILABLE');

    expect(
      evaluateLiveQmsPolicy({
        rows: [{ to: TRUSTED, amount: '0.1' }],
        vaultRecord: baseVault,
        settings: baseSettings,
        trustedAddresses: trustedList,
        transactions: [],
        availableBalanceQms: 10,
        chainConnected: true,
        chainId: 1,
        gasPriceGwei: '0.1',
      }).code
    ).toBe('CHAIN_MISMATCH');
  });

  it('enforces Safe Mode identically on single and multi-row batches', () => {
    const single = evaluateLiveQmsPolicy({
      rows: [{ to: UNTRUSTED, amount: '0.1' }],
      vaultRecord: baseVault,
      settings: { ...baseSettings, safeMode: true },
      trustedAddresses: trustedList,
      transactions: [],
      availableBalanceQms: 10,
      chainConnected: true,
      chainId: 19480,
      gasPriceGwei: '0.1',
    });
    expect(single.code).toBe('SAFE_MODE_BLOCKED');

    const batch = evaluateLiveQmsPolicy({
      rows: [
        { to: TRUSTED, amount: '0.1' },
        { to: UNTRUSTED, amount: '0.1' },
      ],
      vaultRecord: baseVault,
      settings: { ...baseSettings, safeMode: true },
      trustedAddresses: trustedList,
      transactions: [],
      availableBalanceQms: 10,
      chainConnected: true,
      chainId: 19480,
      gasPriceGwei: '0.1',
    });
    expect(batch.code).toBe('SAFE_MODE_BLOCKED');
  });

  it('validates gas reserve and handles scientific notation & invalid amounts safely', () => {
    const reserve = estimateTransferGasReserveQms('0.1', 2);
    expect(reserve).toBeGreaterThan(0);

    expect(
      evaluateLiveQmsPolicy({
        rows: [
          { to: TRUSTED, amount: '5' },
          { to: TRUSTED, amount: '5' },
        ],
        vaultRecord: baseVault,
        settings: baseSettings,
        trustedAddresses: trustedList,
        transactions: [],
        availableBalanceQms: 10,
        chainConnected: true,
        chainId: 19480,
        gasPriceGwei: '0.1',
      }).code
    ).toBe('INSUFFICIENT_FUNDS_WITH_GAS');

    expect(
      evaluateLiveQmsPolicy({
        rows: [{ to: TRUSTED, amount: '1e-7' }],
        vaultRecord: baseVault,
        settings: baseSettings,
        trustedAddresses: trustedList,
        transactions: [],
        availableBalanceQms: 1,
        chainConnected: true,
        chainId: 19480,
        gasPriceGwei: '0.1',
      }).allowed
    ).toBe(true);

    expect(
      evaluateLiveQmsPolicy({
        rows: [{ to: TRUSTED, amount: '-1' }],
        vaultRecord: baseVault,
        settings: baseSettings,
        trustedAddresses: trustedList,
        transactions: [],
        availableBalanceQms: 1,
        chainConnected: true,
        chainId: 19480,
        gasPriceGwei: '0.1',
      }).code
    ).toBe('INVALID_AMOUNT');
  });

  it('falls back safely when legacy settings omit dailySpendingLimitQms', () => {
    expect(resolveDailyLimitQms({} as WalletSettings)).toBe(DEFAULT_DAILY_SPENDING_LIMIT_QMS);
  });

  it('strictly blocks all outgoing transfers when dailySpendingLimitQms is explicitly set to 0', () => {
    const blocked = evaluateLiveQmsPolicy({
      rows: [{ to: TRUSTED, amount: '0.0001' }],
      vaultRecord: baseVault,
      settings: { ...baseSettings, dailySpendingLimitQms: 0 },
      trustedAddresses: trustedList,
      transactions: [],
      availableBalanceQms: 10,
      chainConnected: true,
      chainId: 19480,
      gasPriceGwei: '0.1',
      nowMs: NOW,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.code).toBe('DAILY_LIMIT_EXCEEDED');
  });
});
