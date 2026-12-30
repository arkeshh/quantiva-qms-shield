import { describe, expect, it } from 'vitest';
import { ethers } from 'ethers';
import {
  PBKDF2_ITERATIONS,
  decryptVaultSecret,
  isLegacyVault,
  loadEncryptedVault,
  migrateLegacyVault,
} from '../lib/crypto';
import { getLifecycleLabel, unavailableQmsFinalityVerifier } from '../lib/finality';
import { classifyRpcError } from '../lib/network';
import { evaluateTargetReputation } from '../lib/reputation';
import type { EncryptedVaultRecord } from '../types/wallet';

const TEST_MNEMONIC =
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const TEST_PASS = 'MigratePass#2026';

async function seedLegacy150k(passcode = TEST_PASS, addressOverride?: string) {
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(passcode), 'PBKDF2', false, [
    'deriveKey',
  ]);
  const aesKey = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 150_000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, enc.encode(TEST_MNEMONIC));
  const toB64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
  const address = addressOverride ?? ethers.HDNodeWallet.fromPhrase(TEST_MNEMONIC).address;
  const record: EncryptedVaultRecord = {
    version: 1,
    walletId: 'legacy-mig-01',
    displayAddress: address,
    derivation: 'bip44-evm',
    authMethod: 'create',
    createdAt: '2026-12-28T00:00:00.000Z',
    recoveryBackedUp: true,
    passkeyEnabled: false,
    biometricEnabled: false,
    keyCustodyModel: 'device_encrypted',
    cipher: {
      alg: 'AES-GCM',
      kdf: 'PBKDF2-SHA256',
      iterations: 150_000,
      saltB64: toB64(salt),
      ivB64: toB64(iv),
      ciphertextB64: toB64(new Uint8Array(ct)),
    },
  };
  localStorage.setItem('quantiva_qms_shield_vault_v1', JSON.stringify(record));
  return record;
}

describe('Legacy PBKDF2 vault migration (150k → 600k)', () => {
  it('migrates valid 150k vault to 600k with fresh salt/IV and preserves secret', async () => {
    const legacy = await seedLegacy150k();
    expect(isLegacyVault(legacy)).toBe(true);

    const res = await migrateLegacyVault(legacy, TEST_PASS);
    expect(res.migrated).toBe(true);
    expect(res.record.cipher.iterations).toBe(PBKDF2_ITERATIONS);
    expect(res.record.cipher.saltB64).not.toBe(legacy.cipher.saltB64);
    expect(res.record.cipher.ivB64).not.toBe(legacy.cipher.ivB64);
    expect(res.record.displayAddress).toBe(legacy.displayAddress);
    expect(await decryptVaultSecret(res.record, TEST_PASS)).toBe(TEST_MNEMONIC);

    // Second call is a clean no-op
    const second = await migrateLegacyVault(res.record, TEST_PASS);
    expect(second.migrated).toBe(false);
  });

  it('preserves original legacy vault intact when passcode is wrong', async () => {
    const legacy = await seedLegacy150k();
    await expect(migrateLegacyVault(legacy, 'WrongPass999')).rejects.toThrow();
    const loaded = loadEncryptedVault();
    expect(loaded?.cipher.iterations).toBe(150_000);
    expect(loaded?.cipher.ciphertextB64).toBe(legacy.cipher.ciphertextB64);
  });

  it('preserves original legacy vault intact when derived address mismatches', async () => {
    const legacy = await seedLegacy150k(TEST_PASS, '0x000000000000000000000000000000000000dEaD');
    await expect(migrateLegacyVault(legacy, TEST_PASS)).rejects.toThrow(/Identity verification/i);
    expect(loadEncryptedVault()?.cipher.iterations).toBe(150_000);
  });
});

describe('Finality interface & lifecycle labeling', () => {
  it('never labels ordinary EVM block inclusion as cryptographically finalized', async () => {
    expect(getLifecycleLabel('included')).toBe('Included — Finality Not Independently Verified');
    const res = await unavailableQmsFinalityVerifier.verifyFinality({
      txHash: '0x' + 'a'.repeat(64),
      blockNumber: 259_000,
    });
    expect(res.supported).toBe(false);
    expect(res.verified).toBe(false);
  });
});

describe('Evidence-based target reputation evaluator', () => {
  it('classifies flagged, unknown, invalid, checksum mismatch, and network mismatch honestly', () => {
    const flagged = evaluateTargetReputation('0x99f1A00d827c2314a05b98E31F00c8e23D42a819', 19480);
    expect(flagged.overall).toBe('flagged');

    const unknown = evaluateTargetReputation('0x1234567890abcdef1234567890abcdef12345678', 19480);
    expect(unknown.overall).toBe('unknown');

    const badFormat = evaluateTargetReputation('0x1234', 19480);
    expect(badFormat.overall).toBe('invalid');

    // Wrong mixed-case EIP-55 checksum produces warn signal
    const badCase = evaluateTargetReputation('0x9858effd232b4033E47d90003D41EC34EcaEda94', 19480);
    expect(badCase.signals.find((s) => s.id === 'checksum')?.status).toBe('warn');

    // Wrong chainId produces network warn signal
    const wrongNet = evaluateTargetReputation('0x1234567890abcdef1234567890abcdef12345678', 1);
    expect(wrongNet.signals.find((s) => s.id === 'network')?.status).toBe('warn');
  });
});

describe('RPC error classifier', () => {
  it('classifies network mismatch, timeout, HTTP, and invalid response errors', () => {
    expect(classifyRpcError(new Error('Network mismatch: expected 19480')).kind).toBe(
      'network_mismatch'
    );
    expect(classifyRpcError(new Error('eth_blockNumber timed out after 10s')).kind).toBe(
      'timeout'
    );
    expect(classifyRpcError(new Error('HTTP 503 Service Unavailable')).kind).toBe('http');
    expect(classifyRpcError(new Error('Empty result for eth_gasPrice')).kind).toBe(
      'invalid_response'
    );
    expect(classifyRpcError(new Error('RPC error -32000')).kind).toBe('rpc_error');
  });
});
