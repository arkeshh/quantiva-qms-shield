import { ethers } from 'ethers';
import { getLifecycleLabel, type TxLifecycleStage } from './finality';

/**
 * Official QMS Network Testnet (Testnet 2) Configuration
 * Verified live via JSON-RPC: eth_chainId = 0x4c18 (19480), CORS enabled (*).
 */

export interface QmsNetworkConfig {
  id: string;
  name: string;
  chainId: number;
  chainIdHex: string;
  rpcUrl: string;
  wsRpcUrl: string;
  explorerUrl: string;
  faucetUrl: string;
  websiteUrl: string;
  twitterUrl: string;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };
  consensus: string;
  finalityLabel: string;
  accountSigningStatus: string;
  postQuantumSigningStatus: 'not_implemented' | 'hybrid_testnet' | 'verified_mainnet';
}

export const QMS_NETWORK_CONFIG: QmsNetworkConfig = {
  id: 'qms-testnet',
  name: 'QMS Testnet (Testnet 2)',
  chainId: 19480,
  chainIdHex: '0x4c18',
  rpcUrl: 'https://rpc.testnet.qms.finance',
  wsRpcUrl: 'wss://rpc.testnet.qms.finance',
  explorerUrl: 'https://testnet.qmsscan.io',
  faucetUrl: 'https://faucet.testnet.qms.finance',
  websiteUrl: 'https://qms.finance',
  twitterUrl: 'https://x.com/QMSNetwork',
  nativeCurrency: {
    name: 'QMS',
    symbol: 'QMS',
    decimals: 18,
  },
  consensus: 'Proof-of-Useful-Work (PoUW)',
  finalityLabel: 'Hybrid ML-DSA-44 + Ed25519 network finality (EVM-compatible)',
  accountSigningStatus: 'Classical secp256k1 ECDSA wallet signing (EVM standard)',
  postQuantumSigningStatus: 'not_implemented',
};

const RPC_TIMEOUT_MS = 10_000;
export const STANDARD_TRANSFER_GAS_LIMIT = 21_000n;

let cachedProvider: ethers.JsonRpcProvider | null = null;

export function getQmsProvider(): ethers.JsonRpcProvider {
  if (!cachedProvider) {
    cachedProvider = new ethers.JsonRpcProvider(
      QMS_NETWORK_CONFIG.rpcUrl,
      {
        chainId: QMS_NETWORK_CONFIG.chainId,
        name: 'qms-testnet',
      },
      { staticNetwork: true }
    );
  }
  return cachedProvider;
}

export function withTimeout<T>(promise: Promise<T>, ms = RPC_TIMEOUT_MS, label = 'RPC call'): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms / 1000}s.`));
    }, ms);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/**
 * Low-level JSON-RPC POST helper with AbortController timeout and HTTP status validation.
 */
export async function fetchQmsJsonRpc<T = string>(
  method: string,
  params: unknown[] = [],
  timeoutMs = RPC_TIMEOUT_MS
): Promise<{ result: T; status: number; ms: number }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const started = performance.now();
  try {
    const response = await fetch(QMS_NETWORK_CONFIG.rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', method, params, id: 1 }),
      signal: controller.signal,
    });
    const ms = Math.round(performance.now() - started);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`.trim());
    }
    const json = (await response.json()) as {
      result?: T;
      error?: { code?: number; message?: string };
    };
    if (json.error) {
      throw new Error(json.error.message || `RPC error ${json.error.code ?? ''}`.trim());
    }
    if (json.result === undefined || json.result === null) {
      throw new Error(`Empty result for ${method}.`);
    }
    return { result: json.result, status: response.status, ms };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(`${method} timed out after ${timeoutMs / 1000}s.`);
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Verifies the configured RPC actually reports QMS Testnet Chain ID (0x4c18 / 19480).
 */
export async function verifyQmsChainId(): Promise<number> {
  const { result } = await fetchQmsJsonRpc<string>('eth_chainId');
  const parsed = Number.parseInt(result, 16);
  if (!Number.isFinite(parsed) || parsed !== QMS_NETWORK_CONFIG.chainId) {
    throw new Error(
      `Network mismatch: expected Chain ID ${QMS_NETWORK_CONFIG.chainId} (${QMS_NETWORK_CONFIG.chainIdHex}), but RPC returned ${result}.`
    );
  }
  return parsed;
}

/**
 * Safely converts a human decimal input (string or number) into a fixed-decimal string
 * without scientific notation before passing to ethers.parseEther.
 */
export function normalizeDecimalAmount(amount: string | number, decimals = 18): string {
  const raw = typeof amount === 'string' ? amount.trim() : amount.toString();
  if (!raw) throw new Error('Amount is required.');
  if (!/[eE]/.test(raw)) {
    if (!/^\d+(\.\d+)?$/.test(raw)) {
      throw new Error('Invalid decimal amount.');
    }
    const [intPart, fracPart = ''] = raw.split('.');
    return fracPart.length > decimals ? `${intPart}.${fracPart.slice(0, decimals)}` : raw;
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error('Invalid positive amount.');
  }
  const fixed = num.toFixed(decimals).replace(/\.?0+$/, '');
  if (!fixed || Number(fixed) <= 0) {
    throw new Error('Amount is below the smallest supported decimal unit.');
  }
  return fixed;
}

export function txExplorerUrl(txHash: string): string {
  return `${QMS_NETWORK_CONFIG.explorerUrl}/tx/${txHash}`;
}

export function addressExplorerUrl(address: string): string {
  return `${QMS_NETWORK_CONFIG.explorerUrl}/address/${address}`;
}

export type RpcErrorKind =
  | 'timeout'
  | 'http'
  | 'rpc_error'
  | 'network_mismatch'
  | 'invalid_response'
  | 'offline';

export interface ClassifiedRpcError {
  kind: RpcErrorKind;
  message: string;
  hint: string;
}

export function classifyRpcError(err: unknown): ClassifiedRpcError {
  const message = err instanceof Error ? err.message : String(err ?? 'Unknown RPC error');
  const lower = message.toLowerCase();
  if (lower.includes('network mismatch')) {
    return {
      kind: 'network_mismatch',
      message,
      hint: 'Verify RPC endpoint points exclusively to QMS Testnet (Chain ID 19480 / 0x4c18).',
    };
  }
  if (lower.includes('timed out') || lower.includes('abort')) {
    return {
      kind: 'timeout',
      message,
      hint: 'RPC endpoint did not respond within the timeout window. Retry shortly.',
    };
  }
  if (lower.includes('http ')) {
    return {
      kind: 'http',
      message,
      hint: 'HTTP error from RPC gateway (rate limit, maintenance, or proxy issue).',
    };
  }
  if (lower.includes('empty result') || lower.includes('json')) {
    return {
      kind: 'invalid_response',
      message,
      hint: 'RPC returned malformed or empty data instead of a valid JSON-RPC envelope.',
    };
  }
  if (lower.includes('rpc error') || lower.includes('execution reverted')) {
    return {
      kind: 'rpc_error',
      message,
      hint: 'Node rejected the JSON-RPC call or contract execution reverted.',
    };
  }
  return {
    kind: 'offline',
    message,
    hint: 'Check internet connectivity, CORS policy, or RPC availability.',
  };
}

/**
 * Bounded exponential-backoff wrapper for SAFE READ-ONLY JSON-RPC calls only.
 * Never use this to auto-retry transaction broadcasts (`eth_sendRawTransaction`).
 */
export async function fetchQmsJsonRpcWithRetry<T = string>(
  method: string,
  params: unknown[] = [],
  maxAttempts = 2,
  timeoutMs = RPC_TIMEOUT_MS
): Promise<{ result: T; status: number; ms: number; attempts: number }> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const res = await fetchQmsJsonRpc<T>(method, params, timeoutMs);
      return { ...res, attempts: attempt };
    } catch (err) {
      lastErr = err;
      const classified = classifyRpcError(err);
      if (classified.kind === 'network_mismatch' || classified.kind === 'rpc_error') {
        throw err;
      }
      if (attempt < maxAttempts) {
        const delayMs = 250 * 2 ** (attempt - 1);
        await new Promise((r) => window.setTimeout(r, delayMs));
      }
    }
  }
  throw lastErr;
}

export interface LiveQmsSnapshot {
  connected: boolean;
  chainId: number | null;
  blockNumber: number | null;
  gasPriceGwei: string | null;
  balanceWei: string;
  balanceQms: number;
  txCount: number;
  latencyMs: number | null;
  lastUpdated: string;
  lastSuccessAt?: string;
  freshness?: 'live' | 'cached' | 'unavailable';
  error?: string;
}

export async function fetchQmsLiveSnapshot(address: string): Promise<LiveQmsSnapshot> {
  const started = performance.now();
  const provider = getQmsProvider();
  try {
    // Actively verify chain ID before trusting balances (protects against staticNetwork drift)
    await verifyQmsChainId();

    const [blockNumber, feeData, balanceWei, txCount] = await withTimeout(
      Promise.all([
        provider.getBlockNumber(),
        provider.getFeeData(),
        ethers.isAddress(address) ? provider.getBalance(address) : Promise.resolve(0n),
        ethers.isAddress(address) ? provider.getTransactionCount(address) : Promise.resolve(0),
      ]),
      RPC_TIMEOUT_MS,
      'QMS Testnet sync'
    );

    const latencyMs = Math.round(performance.now() - started);
    const gasWei = feeData.gasPrice ?? 0n;
    const gasPriceGwei = ethers.formatUnits(gasWei, 'gwei');
    const balanceFormatted = Number(ethers.formatEther(balanceWei));

    const nowIso = new Date().toISOString();
    return {
      connected: true,
      chainId: QMS_NETWORK_CONFIG.chainId,
      blockNumber,
      gasPriceGwei: Number(gasPriceGwei).toFixed(4),
      balanceWei: balanceWei.toString(),
      balanceQms: Number.isFinite(balanceFormatted) ? balanceFormatted : 0,
      txCount,
      latencyMs,
      lastUpdated: nowIso,
      lastSuccessAt: nowIso,
      freshness: 'live',
    };
  } catch (err) {
    return {
      connected: false,
      chainId: null,
      blockNumber: null,
      gasPriceGwei: null,
      balanceWei: '0',
      balanceQms: 0,
      txCount: 0,
      latencyMs: null,
      lastUpdated: new Date().toISOString(),
      freshness: 'unavailable',
      error: err instanceof Error ? err.message : 'Unable to reach QMS Testnet RPC.',
    };
  }
}

export async function estimateQmsGas(to: string, amountQms: string | number): Promise<{
  gasLimit: bigint;
  gasPriceWei: bigint;
  estimatedFeeQms: number;
}> {
  const provider = getQmsProvider();
  const value = ethers.parseEther(normalizeDecimalAmount(amountQms));
  const feeData = await withTimeout(provider.getFeeData(), RPC_TIMEOUT_MS, 'Fee estimation');
  const gasPriceWei = feeData.gasPrice ?? ethers.parseUnits('0.1', 'gwei');

  let gasLimit = STANDARD_TRANSFER_GAS_LIMIT;
  try {
    if (ethers.isAddress(to.toLowerCase())) {
      gasLimit = await withTimeout(
        provider.estimateGas({ to: ethers.getAddress(to.toLowerCase()), value }),
        RPC_TIMEOUT_MS,
        'Gas estimation'
      );
    }
  } catch {
    gasLimit = STANDARD_TRANSFER_GAS_LIMIT;
  }

  const feeWei = gasLimit * gasPriceWei;
  return {
    gasLimit,
    gasPriceWei,
    estimatedFeeQms: Number(ethers.formatEther(feeWei)),
  };
}

export interface CustomTokenInfo {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  balanceFormatted: string;
  balanceNumber: number;
}

const MINIMAL_ERC20_ABI = [
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function balanceOf(address owner) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
];

export interface LiveAllowanceResult {
  tokenAddress: string;
  ownerAddress: string;
  spenderAddress: string;
  symbol: string;
  decimals: number;
  allowanceRaw: string;
  allowanceFormatted: string;
  isUnlimited: boolean;
  checkedAt: string;
  source: 'live_rpc';
}

const UNLIMITED_ALLOWANCE_THRESHOLD = (1n << 255n);

/**
 * Reads a real live ERC-20 allowance(owner, spender) directly from QMS Testnet (19480).
 * Read-only — never broadcasts a transaction or fakes revocation.
 */
export async function readErc20Allowance(
  tokenAddress: string,
  ownerAddress: string,
  spenderAddress: string
): Promise<LiveAllowanceResult> {
  await verifyQmsChainId();
  const provider = getQmsProvider();
  const cleanToken = ethers.getAddress(tokenAddress.trim().toLowerCase());
  const cleanOwner = ethers.getAddress(ownerAddress.trim().toLowerCase());
  const cleanSpender = ethers.getAddress(spenderAddress.trim().toLowerCase());
  const contract = new ethers.Contract(cleanToken, MINIMAL_ERC20_ABI, provider);

  const [symbol, decimalsRaw, allowanceRaw] = await withTimeout(
    Promise.all([
      contract.symbol().catch(() => 'TOKEN') as Promise<string>,
      contract.decimals().catch(() => 18) as Promise<bigint | number>,
      contract.allowance(cleanOwner, cleanSpender) as Promise<bigint>,
    ]),
    RPC_TIMEOUT_MS,
    'ERC-20 allowance read'
  );

  const decimals = Number(decimalsRaw);
  const safeDecimals = Number.isFinite(decimals) ? decimals : 18;
  const isUnlimited = allowanceRaw >= UNLIMITED_ALLOWANCE_THRESHOLD;

  return {
    tokenAddress: cleanToken,
    ownerAddress: cleanOwner,
    spenderAddress: cleanSpender,
    symbol: symbol || 'TOKEN',
    decimals: safeDecimals,
    allowanceRaw: allowanceRaw.toString(),
    allowanceFormatted: isUnlimited
      ? 'Unlimited (uint256 max-like)'
      : ethers.formatUnits(allowanceRaw, safeDecimals),
    isUnlimited,
    checkedAt: new Date().toISOString(),
    source: 'live_rpc',
  };
}

/**
 * Reads live ERC-20 token metadata and balance from QMS Testnet (Chain ID 19480).
 */
export async function readErc20TokenInfo(
  contractAddress: string,
  ownerAddress: string
): Promise<CustomTokenInfo> {
  await verifyQmsChainId();
  const provider = getQmsProvider();
  const cleanContract = ethers.getAddress(contractAddress.trim().toLowerCase());
  const contract = new ethers.Contract(cleanContract, MINIMAL_ERC20_ABI, provider);

  const [symbol, name, decimalsRaw, balanceRaw] = await withTimeout(
    Promise.all([
      contract.symbol() as Promise<string>,
      contract.name().catch(() => 'ERC-20 Token') as Promise<string>,
      contract.decimals() as Promise<bigint | number>,
      ethers.isAddress(ownerAddress)
        ? (contract.balanceOf(ownerAddress) as Promise<bigint>)
        : Promise.resolve(0n),
    ]),
    RPC_TIMEOUT_MS,
    'ERC-20 read'
  );

  const decimals = Number(decimalsRaw);
  const formatted = ethers.formatUnits(balanceRaw, decimals);
  const num = Number(formatted);

  return {
    address: cleanContract,
    symbol: symbol || 'TOKEN',
    name: name || symbol || 'Custom Token',
    decimals: Number.isFinite(decimals) ? decimals : 18,
    balanceFormatted: formatted,
    balanceNumber: Number.isFinite(num) ? num : 0,
  };
}

export class TransactionFailureError extends Error {
  txHash?: string;
  explorerUrl?: string;
  blockNumber?: number | null;
  gasUsedQms?: number;
  isPending?: boolean;

  constructor(
    message: string,
    details?: {
      txHash?: string;
      explorerUrl?: string;
      blockNumber?: number | null;
      gasUsedQms?: number;
      isPending?: boolean;
    }
  ) {
    super(message);
    this.name = 'TransactionFailureError';
    this.txHash = details?.txHash;
    this.explorerUrl = details?.explorerUrl;
    this.blockNumber = details?.blockNumber;
    this.gasUsedQms = details?.gasUsedQms;
    this.isPending = details?.isPending;
  }
}

export interface LiveSendResult {
  txHash: string;
  explorerUrl: string;
  blockNumber: number | null;
  gasUsedQms: number;
  lifecycleStage?: TxLifecycleStage;
  finalityNote?: string;
}

/**
 * Signs and broadcasts a real native QMS transfer on QMS Testnet (Chain ID 19480).
 * Verifies live Chain ID before signing and requires a successful receipt (status === 1).
 * Note: wait(1) confirms EVM 1-block inclusion, not independent verification of
 * QMS hybrid ML-DSA-44 + Ed25519 finality.
 */
export async function sendLiveQmsTransfer(params: {
  mnemonic: string;
  to: string;
  amountQms: string | number;
  expectedFrom?: string;
}): Promise<LiveSendResult> {
  await verifyQmsChainId();
  const provider = getQmsProvider();
  const normalizedMnemonic = params.mnemonic.trim().toLowerCase().replace(/\s+/g, ' ');
  const wallet = ethers.Wallet.fromPhrase(normalizedMnemonic, provider);

  if (
    params.expectedFrom &&
    wallet.address.toLowerCase() !== params.expectedFrom.trim().toLowerCase()
  ) {
    throw new Error(
      `Address mismatch: this encrypted recovery phrase derives ${wallet.address}, not the displayed address ${params.expectedFrom}. Please sync your wallet address first.`
    );
  }

  const cleanTo = ethers.getAddress(params.to.trim().toLowerCase());
  const normalizedAmount = normalizeDecimalAmount(params.amountQms);
  const value = ethers.parseEther(normalizedAmount);
  if (value <= 0n) {
    throw new Error('Transfer amount must be greater than zero.');
  }

  const txResponse = await withTimeout(
    wallet.sendTransaction({
      to: cleanTo,
      value,
    }),
    30_000,
    'Transaction broadcast'
  );

  const explorerUrl = txExplorerUrl(txResponse.hash);
  let receipt: ethers.TransactionReceipt | null;
  try {
    receipt = await withTimeout(txResponse.wait(1), 60_000, 'Block inclusion confirmation');
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Confirmation interrupted.';
    throw new TransactionFailureError(
      `${msg} Transaction hash ${txResponse.hash} may still be pending — verify on QMSScan before retrying.`,
      { txHash: txResponse.hash, explorerUrl, blockNumber: null, gasUsedQms: 0, isPending: true }
    );
  }
  if (!receipt) {
    throw new TransactionFailureError(
      'Transaction was broadcast, but no confirmation receipt was returned. Verify status on QMSScan before retrying.',
      { txHash: txResponse.hash, explorerUrl, blockNumber: null, gasUsedQms: 0, isPending: true }
    );
  }

  const gasUsed = receipt.gasUsed * receipt.gasPrice;
  const gasUsedQms = Number(ethers.formatEther(gasUsed));
  if (receipt.status !== 1) {
    throw new TransactionFailureError(
      `Transaction reverted on-chain (Block #${receipt.blockNumber}).`,
      { txHash: txResponse.hash, explorerUrl, blockNumber: receipt.blockNumber, gasUsedQms }
    );
  }

  return {
    txHash: txResponse.hash,
    explorerUrl,
    blockNumber: receipt.blockNumber,
    gasUsedQms,
    lifecycleStage: 'included',
    finalityNote: getLifecycleLabel('included'),
  };
}

export interface IntegrationModuleStatus {
  name: string;
  phase: string;
  state: 'implemented' | 'simulated' | 'upcoming';
  detail: string;
}

export const INTEGRATION_MODULES: IntegrationModuleStatus[] = [
  {
    name: 'Live QMS Testnet RPC (Chain ID 19480)',
    phase: 'Phase 1',
    state: 'implemented',
    detail:
      'Direct JSON-RPC with active eth_chainId check, 10s timeouts, live block/gas/balance reads, and native QMS sends.',
  },
  {
    name: 'Standard BIP-39 / BIP-44 EVM Wallet Derivation',
    phase: 'Phase 1',
    state: 'implemented',
    detail:
      "Uses ethers v6 (m/44'/60'/0'/0/0) so addresses match MetaMask and accept official QMS faucet tokens.",
  },
  {
    name: 'Encrypted Local Key Envelope (AES-256-GCM + PBKDF2)',
    phase: 'Phase 1',
    state: 'implemented',
    detail:
      '600,000 PBKDF2-SHA256 iterations for new vaults (bounded import validation; legacy 150k vaults supported). Protects at rest only; cannot defend against active XSS.',
  },
  {
    name: 'WebAuthn / Platform Biometric Detection',
    phase: 'Phase 1',
    state: 'implemented',
    detail: 'Probes real browser capability; full RP server challenge-response is pending backend.',
  },
  {
    name: 'Protected Vault Time-Locks & Guardian Co-Signing',
    phase: 'Phase 2',
    state: 'simulated',
    detail:
      'Interactive local state machine demonstrates delays, cancellation, and guardian approvals until smart contracts deploy on QMS.',
  },
  {
    name: 'Sentinel Threat Telemetry & DApp Approvals',
    phase: 'Phase 3',
    state: 'simulated',
    detail: 'Sample alerts and local registry illustrate triage and revocation workflows.',
  },
  {
    name: 'Transaction Intelligence Simulation',
    phase: 'Phase 4',
    state: 'simulated',
    detail: 'Local policy checks + live gas estimation on QMS Testnet; full eth_call trace pending.',
  },
  {
    name: 'User-Account Post-Quantum Signatures',
    phase: 'Phase 5',
    state: 'upcoming',
    detail:
      "QMS network finality uses hybrid ML-DSA-44 + Ed25519; this wallet's user accounts still sign with classical ECDSA.",
  },
];
