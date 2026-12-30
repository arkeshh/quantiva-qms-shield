import { generateMnemonic, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import { ethers } from 'ethers';
import type { AuthMethod, EncryptedVaultRecord } from '../types/wallet';

const STORAGE_KEY = 'quantiva_qms_shield_vault_v1';
const PBKDF2_ITERATIONS = 150_000;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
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
 * Derives a REAL standard BIP-44 EVM address (m/44'/60'/0'/0/0) compatible with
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

async function deriveEncryptionKey(passcode: string, salt: Uint8Array): Promise<CryptoKey> {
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
      iterations: PBKDF2_ITERATIONS,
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
}): Promise<EncryptedVaultRecord> {
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveEncryptionKey(options.passcode, salt);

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
    if (parsed?.version !== 1 || !parsed?.cipher?.ciphertextB64) return null;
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
 * Never accepts plaintext recovery phrases.
 */
export function importEncryptedVaultJson(rawJson: string): EncryptedVaultRecord {
  const parsed = JSON.parse(rawJson) as Partial<EncryptedVaultRecord>;
  if (
    parsed.version !== 1 ||
    !parsed.displayAddress ||
    !parsed.cipher ||
    parsed.cipher.alg !== 'AES-GCM' ||
    !parsed.cipher.ciphertextB64 ||
    !parsed.cipher.ivB64 ||
    !parsed.cipher.saltB64
  ) {
    throw new Error('Invalid Quantiva encrypted backup file.');
  }
  const record = parsed as EncryptedVaultRecord;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  return record;
}

export function clearEncryptedVault(): void {
  localStorage.removeItem(STORAGE_KEY);
}

/**
 * Verifies passcode by decrypting the locally stored AES-GCM vault envelope.
 * Returns the decrypted payload in memory only when explicitly requested.
 */
export async function decryptVaultSecret(
  record: EncryptedVaultRecord,
  passcode: string
): Promise<string> {
  const salt = fromBase64(record.cipher.saltB64);
  const iv = fromBase64(record.cipher.ivB64);
  const ciphertext = fromBase64(record.cipher.ciphertextB64);
  const key = await deriveEncryptionKey(passcode, salt);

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
