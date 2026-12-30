import { describe, expect, it } from 'vitest';
import { ethers } from 'ethers';
import {
  PBKDF2_ITERATIONS,
  clearEncryptedVault,
  createEncryptedVault,
  createRecoveryPhrase,
  decryptVaultSecret,
  derivePreviewAddress,
  importEncryptedVaultJson,
  isValidAddressFormat,
  isValidRecoveryPhrase,
  loadEncryptedVault,
  shortenAddress,
} from '../lib/crypto';
import type { EncryptedVaultRecord } from '../types/wallet';

// Standard publicly documented BIP-39 test vector (never used for real funds)
const TEST_MNEMONIC =
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const TEST_PASSCODE = 'StrongTestPass#2026';

async function createLegacy150kVault(
  secret: string,
  passcode: string
): Promise<EncryptedVaultRecord> {
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passcode),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  const aesKey = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 150_000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    enc.encode(secret)
  );
  const toB64 = (buf: Uint8Array) => btoa(String.fromCharCode(...buf));
  const address = ethers.HDNodeWallet.fromPhrase(secret).address;

  return {
    version: 1,
    walletId: 'legacy001122',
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
      ciphertextB64: toB64(new Uint8Array(ciphertext)),
    },
  };
}

describe('Wallet cryptography', () => {
  it('generates valid 12-word BIP-39 phrases and rejects invalid ones', () => {
    const phrase = createRecoveryPhrase();
    expect(phrase.split(' ')).toHaveLength(12);
    expect(isValidRecoveryPhrase(phrase)).toBe(true);
    expect(isValidRecoveryPhrase(`  ${TEST_MNEMONIC.toUpperCase()}  `)).toBe(true);
    expect(isValidRecoveryPhrase('invalid words that are not a valid bip39 phrase at all')).toBe(
      false
    );
    expect(
      isValidRecoveryPhrase(
        'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon'
      )
    ).toBe(false);
  });

  it('derives standard BIP-44 EVM addresses matching ethers.HDNodeWallet', async () => {
    const expected = ethers.HDNodeWallet.fromPhrase(TEST_MNEMONIC).address;
    const derived = await derivePreviewAddress(TEST_MNEMONIC);
    expect(derived).toBe(expected);
    expect(derived).toBe('0x9858EfFD232B4033E47d90003D41EC34EcaEda94');
  });

  it('encrypts with AES-256-GCM + PBKDF2 600,000 iterations and never stores plaintext', async () => {
    expect(PBKDF2_ITERATIONS).toBe(600_000);
    const record = await createEncryptedVault({
      secretMaterial: TEST_MNEMONIC,
      passcode: TEST_PASSCODE,
      authMethod: 'create',
      recoveryBackedUp: true,
      passkeyEnabled: false,
      biometricEnabled: false,
    });

    expect(record.cipher.alg).toBe('AES-GCM');
    expect(record.cipher.kdf).toBe('PBKDF2-SHA256');
    expect(record.cipher.iterations).toBe(600_000);
    expect(record.derivation).toBe('bip44-evm');

    const storedRaw = localStorage.getItem('quantiva_qms_shield_vault_v1') ?? '';
    expect(storedRaw).not.toContain('abandon');
    expect(storedRaw).not.toContain(TEST_PASSCODE);

    const decrypted = await decryptVaultSecret(record, TEST_PASSCODE);
    expect(decrypted).toBe(TEST_MNEMONIC);
  });

  it('rejects wrong passcodes during decryption', async () => {
    const record = await createEncryptedVault({
      secretMaterial: TEST_MNEMONIC,
      passcode: TEST_PASSCODE,
      authMethod: 'create',
      recoveryBackedUp: true,
      passkeyEnabled: false,
      biometricEnabled: false,
    });

    await expect(decryptVaultSecret(record, 'WrongPasscode#999')).rejects.toThrow();
  });

  it('remains compatible with legacy 150,000-iteration encrypted vaults', async () => {
    const legacy = await createLegacy150kVault(TEST_MNEMONIC, TEST_PASSCODE);
    expect(legacy.cipher.iterations).toBe(150_000);
    const decrypted = await decryptVaultSecret(legacy, TEST_PASSCODE);
    expect(decrypted).toBe(TEST_MNEMONIC);
    await expect(decryptVaultSecret(legacy, 'WrongPass!')).rejects.toThrow();
  });

  it('validates address format and shortens addresses safely', () => {
    expect(isValidAddressFormat('0x9858EfFD232B4033E47d90003D41EC34EcaEda94')).toBe(true);
    expect(isValidAddressFormat('0x123')).toBe(false);
    expect(isValidAddressFormat('not-an-address')).toBe(false);
    expect(shortenAddress('0x9858EfFD232B4033E47d90003D41EC34EcaEda94', 6, 4)).toBe(
      '0x9858...da94'
    );
  });
});

describe('Encrypted backup export & import security', () => {
  it('exports and imports a valid encrypted backup JSON with EIP-55 normalization', async () => {
    const original = await createEncryptedVault({
      secretMaterial: TEST_MNEMONIC,
      passcode: TEST_PASSCODE,
      authMethod: 'create',
      recoveryBackedUp: true,
      passkeyEnabled: false,
      biometricEnabled: false,
    });
    const exportedJson = JSON.stringify({
      ...original,
      displayAddress: original.displayAddress.toLowerCase(),
    });

    clearEncryptedVault();
    expect(loadEncryptedVault()).toBeNull();

    const imported = importEncryptedVaultJson(exportedJson);
    expect(imported.displayAddress).toBe(original.displayAddress);
    expect(await decryptVaultSecret(imported, TEST_PASSCODE)).toBe(TEST_MNEMONIC);
    await expect(decryptVaultSecret(imported, 'Incorrect!')).rejects.toThrow();
  });

  it('rejects invalid JSON, oversized files, and malformed crypto fields without overwriting existing vault', async () => {
    const existing = await createEncryptedVault({
      secretMaterial: TEST_MNEMONIC,
      passcode: TEST_PASSCODE,
      authMethod: 'create',
      recoveryBackedUp: true,
      passkeyEnabled: false,
      biometricEnabled: false,
    });

    const badPayloads: Array<[string, string]> = [
      ['invalid JSON', '{not-json'],
      ['oversized file (> 64 KB)', JSON.stringify({ pad: 'a'.repeat(65 * 1024) })],
      ['wrong version', JSON.stringify({ ...existing, version: 2 })],
      ['invalid displayAddress', JSON.stringify({ ...existing, displayAddress: '0xbad' })],
      [
        'wrong cipher alg',
        JSON.stringify({ ...existing, cipher: { ...existing.cipher, alg: 'AES-CBC' } }),
      ],
      [
        'wrong kdf',
        JSON.stringify({ ...existing, cipher: { ...existing.cipher, kdf: 'scrypt' } }),
      ],
      [
        'iterations too low',
        JSON.stringify({ ...existing, cipher: { ...existing.cipher, iterations: 1000 } }),
      ],
      [
        'iterations too high (DoS)',
        JSON.stringify({ ...existing, cipher: { ...existing.cipher, iterations: 99_999_999 } }),
      ],
      [
        'non-integer iterations',
        JSON.stringify({ ...existing, cipher: { ...existing.cipher, iterations: 150000.5 } }),
      ],
      [
        'invalid base64 salt',
        JSON.stringify({ ...existing, cipher: { ...existing.cipher, saltB64: '!!!notb64!!!' } }),
      ],
      [
        'short salt (< 16 bytes)',
        JSON.stringify({ ...existing, cipher: { ...existing.cipher, saltB64: btoa('short') } }),
      ],
      [
        'wrong IV length (!== 12 bytes)',
        JSON.stringify({
          ...existing,
          cipher: { ...existing.cipher, ivB64: btoa('12345678') },
        }),
      ],
      [
        'short ciphertext (< 16 bytes)',
        JSON.stringify({
          ...existing,
          cipher: { ...existing.cipher, ciphertextB64: btoa('tiny') },
        }),
      ],
    ];

    for (const [label, payload] of badPayloads) {
      expect(() => importEncryptedVaultJson(payload), label).toThrow();
      expect(loadEncryptedVault()?.walletId, `existing vault preserved on ${label}`).toBe(
        existing.walletId
      );
    }
  });
});
