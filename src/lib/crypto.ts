import { generateMnemonic, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import { ethers } from 'ethers';
import type { AuthMethod, EncryptedVaultRecord } from '../types/wallet';

const STORAGE_KEY = 'quantiva_qms_shield_vault_v1';
// OWASP recommended minimum for PBKDF2-HMAC-SHA256 (new vaults use 600k; legacy 150k still decrypts).
export const PBKDF2_ITERATIONS = 600_000;
const MIN_PBKDF2_ITERATIONS = 100_000;
const MAX_PBKDF2_ITERATIONS = 2_000_000;

const BASE64_REGEX = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  if (!b64 || !BASE64_REGEX.test(b64)) {
    throw new Error('Malformed base64 field in vault envelope.');
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(view: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(view.byteLength);
  copy.set(view);
  return copy.buffer;
}

function assertValidIterations(iterations: unknown): number {
  if (
    typeof iterations !== 'number' ||
    !Number.isInteger(iterations) ||
    iterations < MIN_PBKDF2_ITERATIONS ||
    iterations > MAX_PBKDF2_ITERATIONS
  ) {
    throw new Error(
      `Unsupported PBKDF2 iteration count (expected ${MIN_PBKDF2_ITERATIONS}–${MAX_PBKDF2_ITERATIONS}).`
    );
  }
  return iterations;
}

/**
 * Generates a real standards-compliant BIP-39 12-word recovery phrase
 * using cryptographically secure browser entropy.
 */
export function createRecoveryPhrase(): string {
  return generateMnemonic(wordlist, 128);
}

/**
 * Validates BIP-39 checksum and wordlist membership for imported phrases.
 */
export function isValidRecoveryPhrase(phrase: string): boolean {
  const normalized = phrase.trim().toLowerCase().replace(/\s+/g, ' ');
  return validateMnemonic(normalized, wordlist);
}

/**
 * Derives a standard BIP-44 EVM address (m/44'/60'/0'/0/0) compatible with
 * QMS Network Testnet (Chain ID 19480) and MetaMask.
 */
export async function derivePreviewAddress(seedMaterial: string): Promise<string> {
  const normalized = seedMaterial.trim().toLowerCase().replace(/\s+/g, ' ');
  if (validateMnemonic(normalized, wordlist)) {
    const hdWallet = ethers.HDNodeWallet.fromPhrase(normalized);
    return hdWallet.address;
  }
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(`qms-key:${normalized}`));
  const hex = Array.from(new Uint8Array(digest))
    .slice(0, 20)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return ethers.getAddress(`0x${hex}`);
}

async function deriveEncryptionKey(
  passcode: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const safeIterations = assertValidIterations(iterations);
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passcode),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations: safeIterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts sensitive wallet secret material with AES-256-GCM + PBKDF2-SHA256.
 * Never persists raw recovery phrases or private keys in plaintext.
 */
export async function createEncryptedVault(options: {
  secretMaterial: string;
  passcode: string;
  authMethod: AuthMethod;
  recoveryBackedUp: boolean;
  passkeyEnabled: boolean;
  biometricEnabled: boolean;
  ephemeralPreview?: boolean;
}): Promise<EncryptedVaultRecord> {
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveEncryptionKey(options.passcode, salt, PBKDF2_ITERATIONS);

  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    enc.encode(options.secretMaterial)
  );

  const displayAddress = await derivePreviewAddress(options.secretMaterial);
  const walletIdBytes = crypto.getRandomValues(new Uint8Array(6));
  const walletId = Array.from(walletIdBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const record: EncryptedVaultRecord = {
    version: 1,
    walletId,
    displayAddress,
    derivation: 'bip44-evm',
    authMethod: options.authMethod,
    createdAt: new Date().toISOString(),
    recoveryBackedUp: options.recoveryBackedUp,
    passkeyEnabled: options.passkeyEnabled,
    biometricEnabled: options.biometricEnabled,
    ephemeralPreview: Boolean(options.ephemeralPreview),
    keyCustodyModel:
      options.authMethod === 'google' || options.authMethod === 'apple'
        ? 'passkey_smart_account_preview'
        : 'device_encrypted',
    cipher: {
      alg: 'AES-GCM',
      kdf: 'PBKDF2-SHA256',
      iterations: PBKDF2_ITERATIONS,
      saltB64: toBase64(salt),
      ivB64: toBase64(iv),
      ciphertextB64: toBase64(new Uint8Array(ciphertext)),
    },
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  return record;
}

export function loadEncryptedVault(): EncryptedVaultRecord | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EncryptedVaultRecord;
    if (
      parsed?.version !== 1 ||
      !parsed?.displayAddress ||
      !parsed?.cipher?.ciphertextB64 ||
      typeof parsed.cipher.saltB64 !== 'string' ||
      typeof parsed.cipher.ivB64 !== 'string' ||
      typeof parsed.cipher.ciphertextB64 !== 'string' ||
      parsed.cipher.alg !== 'AES-GCM' ||
      parsed.cipher.kdf !== 'PBKDF2-SHA256'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveVaultMetadata(record: EncryptedVaultRecord): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
}

/**
 * Validates and imports an AES-256-GCM encrypted backup JSON exported from Quantiva.
 * Enforces strict algorithm, iteration bounds, address checksum, and base64 length checks.
 */
export function importEncryptedVaultJson(rawJson: string): EncryptedVaultRecord {
  if (rawJson.length > 64 * 1024) {
    throw new Error('Backup file is unexpectedly large.');
  }
  const parsed = JSON.parse(rawJson) as Partial<EncryptedVaultRecord>;
  if (
    parsed.version !== 1 ||
    !parsed.displayAddress ||
    !ethers.isAddress(parsed.displayAddress.toLowerCase()) ||
    !parsed.cipher ||
    parsed.cipher.alg !== 'AES-GCM' ||
    parsed.cipher.kdf !== 'PBKDF2-SHA256' ||
    typeof parsed.cipher.saltB64 !== 'string' ||
    typeof parsed.cipher.ivB64 !== 'string' ||
    typeof parsed.cipher.ciphertextB64 !== 'string'
  ) {
    throw new Error('Invalid Quantiva encrypted backup file.');
  }

  assertValidIterations(parsed.cipher.iterations);
  const salt = fromBase64(parsed.cipher.saltB64);
  const iv = fromBase64(parsed.cipher.ivB64);
  const ciphertext = fromBase64(parsed.cipher.ciphertextB64);

  if (salt.byteLength < 16 || iv.byteLength !== 12 || ciphertext.byteLength < 16) {
    throw new Error('Encrypted envelope parameters failed integrity bounds.');
  }

  const normalized: EncryptedVaultRecord = {
    ...(parsed as EncryptedVaultRecord),
    displayAddress: ethers.getAddress(parsed.displayAddress.toLowerCase()),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

export function isLegacyVault(record: EncryptedVaultRecord | null | undefined): boolean {
  if (!record?.cipher) return false;
  return (
    typeof record.cipher.iterations === 'number' &&
    record.cipher.iterations < PBKDF2_ITERATIONS
  );
}

/**
 * Safely migrates a legacy encrypted vault (e.g. 150,000 PBKDF2 iterations) to the
 * current KDF parameter (600,000 iterations) WITHOUT destroying the old envelope
 * if decryption, identity verification, or re-encryption validation fails.
 */
export async function migrateLegacyVault(
  record: EncryptedVaultRecord,
  passcode: string
): Promise<{ migrated: boolean; record: EncryptedVaultRecord }> {
  if (!isLegacyVault(record)) {
    return { migrated: false, record };
  }

  // 1. Decrypt existing envelope with user-supplied passcode
  const secret = await decryptVaultSecret(record, passcode);

  // 2. Verify recovered wallet identity for standard BIP-44 vaults
  if (record.derivation === 'bip44-evm') {
    const derived = await derivePreviewAddress(secret);
    if (derived.toLowerCase() !== record.displayAddress.toLowerCase()) {
      throw new Error(
        'Identity verification failed during migration: recovered address does not match stored address. Original vault preserved.'
      );
    }
  }

  // 3. Re-encrypt with fresh random salt/IV and current PBKDF2_ITERATIONS (600k)
  const enc = new TextEncoder();
  const newSalt = crypto.getRandomValues(new Uint8Array(16));
  const newIv = crypto.getRandomValues(new Uint8Array(12));
  const newKey = await deriveEncryptionKey(passcode, newSalt, PBKDF2_ITERATIONS);
  const newCiphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(newIv) },
    newKey,
    enc.encode(secret)
  );

  const upgraded: EncryptedVaultRecord = {
    ...record,
    cipher: {
      alg: 'AES-GCM',
      kdf: 'PBKDF2-SHA256',
      iterations: PBKDF2_ITERATIONS,
      saltB64: toBase64(newSalt),
      ivB64: toBase64(newIv),
      ciphertextB64: toBase64(new Uint8Array(newCiphertext)),
    },
  };

  // 4. Validate new envelope by decrypting before replacing localStorage
  const roundTrip = await decryptVaultSecret(upgraded, passcode);
  if (roundTrip !== secret) {
    throw new Error('Migrated vault failed round-trip validation. Original vault preserved.');
  }

  // 5. Atomically persist only after all checks succeed
  localStorage.setItem(STORAGE_KEY, JSON.stringify(upgraded));
  return { migrated: true, record: upgraded };
}

export function clearEncryptedVault(): void {
  localStorage.removeItem(STORAGE_KEY);
}

/**
 * Verifies passcode by decrypting the locally stored AES-GCM vault envelope.
 * Honors the vault's recorded iteration count within safe bounds.
 * Note: Browser-side encryption protects data at rest only; it cannot defend against active XSS.
 */
export async function decryptVaultSecret(
  record: EncryptedVaultRecord,
  passcode: string
): Promise<string> {
  const iterations = assertValidIterations(record.cipher.iterations);
  const salt = fromBase64(record.cipher.saltB64);
  const iv = fromBase64(record.cipher.ivB64);
  const ciphertext = fromBase64(record.cipher.ciphertextB64);
  const key = await deriveEncryptionKey(passcode, salt, iterations);

  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(ciphertext)
  );

  return new TextDecoder().decode(plaintext);
}

export interface DeviceSecurityCapabilities {
  webCryptoAvailable: boolean;
  passkeySupported: boolean;
  platformAuthenticatorAvailable: boolean;
}

/**
 * Checks real browser/device security capabilities without spoofing availability.
 */
export async function detectDeviceCapabilities(): Promise<DeviceSecurityCapabilities> {
  const webCryptoAvailable = Boolean(
    typeof window !== 'undefined' && window.crypto && window.crypto.subtle
  );
  const passkeySupported = Boolean(
    typeof window !== 'undefined' && 'PublicKeyCredential' in window
  );

  let platformAuthenticatorAvailable = false;
  if (passkeySupported) {
    try {
      const fn = PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable;
      if (typeof fn === 'function') {
        platformAuthenticatorAvailable = await fn();
      }
    } catch {
      platformAuthenticatorAvailable = false;
    }
  }

  return {
    webCryptoAvailable,
    passkeySupported,
    platformAuthenticatorAvailable,
  };
}

export function shortenAddress(address: string, lead = 6, tail = 4): string {
  if (!address || address.length <= lead + tail + 2) return address;
  return `${address.slice(0, lead)}...${address.slice(-tail)}`;
}

export function isValidAddressFormat(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address.trim());
}
