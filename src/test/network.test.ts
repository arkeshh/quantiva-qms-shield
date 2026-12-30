import { afterEach, describe, expect, it, vi } from 'vitest';
import { ethers } from 'ethers';
import {
  QMS_NETWORK_CONFIG,
  fetchQmsJsonRpc,
  fetchQmsLiveSnapshot,
  normalizeDecimalAmount,
  sendLiveQmsTransfer,
  verifyQmsChainId,
} from '../lib/network';

const TEST_MNEMONIC =
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const TEST_RECIPIENT = '0x4b82E91c5a72F0Db3c9E12a84C72B1F09a34E711';

function mockFetchResponse(body: unknown, status = 200, statusText = 'OK') {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    statusText,
    json: async () => body,
  } as Response);
}

describe('normalizeDecimalAmount', () => {
  it('handles normal decimals, excess precision, and scientific notation safely', () => {
    expect(normalizeDecimalAmount('0.05')).toBe('0.05');
    expect(normalizeDecimalAmount(1e-7)).toBe('0.0000001');
    expect(normalizeDecimalAmount('1e-8')).toBe('0.00000001');
    expect(normalizeDecimalAmount('1.123456789012345678999', 18)).toBe('1.123456789012345678');
  });

  it('rejects empty, negative, and non-numeric strings', () => {
    expect(() => normalizeDecimalAmount('')).toThrow();
    expect(() => normalizeDecimalAmount('-5')).toThrow();
    expect(() => normalizeDecimalAmount('abc')).toThrow();
    expect(() => normalizeDecimalAmount('0')).not.toThrow();
  });
});

describe('RPC reliability & chain ID verification (mocked)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('succeeds on valid JSON-RPC response and verifies Chain ID 0x4c18 (19480)', async () => {
    const fetchMock = mockFetchResponse({ jsonrpc: '2.0', id: 1, result: '0x4c18' });
    vi.stubGlobal('fetch', fetchMock);

    const res = await fetchQmsJsonRpc<string>('eth_chainId');
    expect(res.result).toBe('0x4c18');
    expect(res.status).toBe(200);
    expect(await verifyQmsChainId()).toBe(QMS_NETWORK_CONFIG.chainId);
  });

  it('rejects mismatched chain IDs', async () => {
    vi.stubGlobal('fetch', mockFetchResponse({ jsonrpc: '2.0', id: 1, result: '0x1' }));
    await expect(verifyQmsChainId()).rejects.toThrow(/Network mismatch/i);
  });

  it('rejects HTTP error responses (e.g. 500 / 503)', async () => {
    vi.stubGlobal(
      'fetch',
      mockFetchResponse({ error: 'down' }, 503, 'Service Unavailable')
    );
    await expect(fetchQmsJsonRpc('eth_blockNumber')).rejects.toThrow(/HTTP 503/i);
  });

  it('rejects JSON-RPC error envelopes and empty/null results', async () => {
    vi.stubGlobal(
      'fetch',
      mockFetchResponse({ jsonrpc: '2.0', id: 1, error: { code: -32000, message: 'rate limited' } })
    );
    await expect(fetchQmsJsonRpc('eth_gasPrice')).rejects.toThrow(/rate limited/i);

    vi.stubGlobal('fetch', mockFetchResponse({ jsonrpc: '2.0', id: 1, result: null }));
    await expect(fetchQmsJsonRpc('eth_blockNumber')).rejects.toThrow(/Empty result/i);
  });

  it('handles RPC timeouts via AbortController', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockImplementation((_url, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const promise = fetchQmsJsonRpc('eth_blockNumber', [], 2500);
    const assertion = expect(promise).rejects.toThrow(/timed out/i);
    await vi.advanceTimersByTimeAsync(2600);
    await assertion;
  });

  it('returns disconnected snapshot honestly on chain mismatch', async () => {
    vi.stubGlobal('fetch', mockFetchResponse({ jsonrpc: '2.0', id: 1, result: '0xaa36a7' }));
    const snap = await fetchQmsLiveSnapshot('0x9858EfFD232B4033E47d90003D41EC34EcaEda94');
    expect(snap.connected).toBe(false);
    expect(snap.chainId).toBeNull();
    expect(snap.error).toMatch(/Network mismatch/i);
  });

  it('blocks sendLiveQmsTransfer before signing when chain ID mismatches', async () => {
    vi.stubGlobal('fetch', mockFetchResponse({ jsonrpc: '2.0', id: 1, result: '0x1' }));
    const sendSpy = vi.spyOn(ethers.Wallet.prototype, 'sendTransaction');

    await expect(
      sendLiveQmsTransfer({
        mnemonic: TEST_MNEMONIC,
        to: TEST_RECIPIENT,
        amountQms: '0.01',
      })
    ).rejects.toThrow(/Network mismatch/i);
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('blocks sendLiveQmsTransfer before signing when expectedFrom mismatches signer', async () => {
    vi.stubGlobal('fetch', mockFetchResponse({ jsonrpc: '2.0', id: 1, result: '0x4c18' }));
    const sendSpy = vi.spyOn(ethers.Wallet.prototype, 'sendTransaction');

    await expect(
      sendLiveQmsTransfer({
        mnemonic: TEST_MNEMONIC,
        to: TEST_RECIPIENT,
        amountQms: '0.01',
        expectedFrom: '0x000000000000000000000000000000000000dEaD',
      })
    ).rejects.toThrow(/Address mismatch/i);
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('rejects reverted receipts (status === 0) with TransactionFailureError instead of confirming', async () => {
    vi.stubGlobal('fetch', mockFetchResponse({ jsonrpc: '2.0', id: 1, result: '0x4c18' }));
    const fakeHash = '0x' + 'b'.repeat(64);
    vi.spyOn(ethers.BaseWallet.prototype, 'sendTransaction').mockResolvedValue({
      hash: fakeHash,
      wait: async () => ({
        status: 0,
        blockNumber: 259_001,
        gasUsed: 21_000n,
        gasPrice: 100_000_000n,
      }),
    } as unknown as ethers.TransactionResponse);

    await expect(
      sendLiveQmsTransfer({
        mnemonic: TEST_MNEMONIC,
        to: TEST_RECIPIENT,
        amountQms: '0.01',
      })
    ).rejects.toMatchObject({
      name: 'TransactionFailureError',
      txHash: fakeHash,
      isPending: undefined,
    });
  });

  it('marks null receipt as pending TransactionFailureError preserving txHash', async () => {
    vi.stubGlobal('fetch', mockFetchResponse({ jsonrpc: '2.0', id: 1, result: '0x4c18' }));
    const fakeHash = '0x' + 'c'.repeat(64);
    vi.spyOn(ethers.BaseWallet.prototype, 'sendTransaction').mockResolvedValue({
      hash: fakeHash,
      wait: async () => null,
    } as unknown as ethers.TransactionResponse);

    await expect(
      sendLiveQmsTransfer({
        mnemonic: TEST_MNEMONIC,
        to: TEST_RECIPIENT,
        amountQms: '0.01',
      })
    ).rejects.toMatchObject({
      name: 'TransactionFailureError',
      txHash: fakeHash,
      isPending: true,
    });
  });
});
