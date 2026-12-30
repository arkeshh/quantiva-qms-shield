import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { createHash, createHmac, pbkdf2Sync } from 'node:crypto';
import { computeHmac, pbkdf2, ripemd160, sha256, sha512 } from 'ethers';

// Ensure Web Crypto API is available inside jsdom
if (!globalThis.crypto?.subtle) {
  throw new Error('Web Crypto Subtle API is required for cryptographic tests.');
}

// Fix classic Vitest jsdom cross-realm Buffer/Uint8Array mismatch for ethers v6
// (test environment only; production browser runtime is unaffected).
sha256.register((data: Uint8Array) => {
  const hash = createHash('sha256').update(data).digest();
  return new Uint8Array(hash);
});

sha512.register((data: Uint8Array) => {
  const hash = createHash('sha512').update(data).digest();
  return new Uint8Array(hash);
});

ripemd160.register((data: Uint8Array) => {
  const hash = createHash('ripemd160').update(data).digest();
  return new Uint8Array(hash);
});

pbkdf2.register(
  (password: Uint8Array, salt: Uint8Array, iterations: number, keylen: number, algo: 'sha256' | 'sha512') => {
    const derived = pbkdf2Sync(password, salt, iterations, keylen, algo);
    return new Uint8Array(derived);
  }
);

computeHmac.register((algorithm: 'sha256' | 'sha512', key: Uint8Array, data: Uint8Array) => {
  const mac = createHmac(algorithm, key).update(data).digest();
  return new Uint8Array(mac);
});

// Stub matchMedia & scrollTo cleanly for jsdom component tests
if (typeof window !== 'undefined') {
  if (!window.scrollTo) {
    window.scrollTo = vi.fn();
  }
  if (!window.matchMedia) {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  }
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.location.hash = '';
  vi.restoreAllMocks();
  vi.useRealTimers();
});
