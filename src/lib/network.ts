import { ethers } from 'ethers';

/**
 * Official QMS Network Testnet (Testnet 2) Configuration
 * Verified live via JSON-RPC: eth_chainId = 0x4c18 (19480), CORS enabled (*).
 *
 * Official sources:
 *  - Website: https://qms.finance
 *  - X: https://x.com/QMSNetwork
 *  - Block Explorer: https://testnet.qmsscan.io
 *  - Faucet: https://faucet.testnet.qms.finance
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

export function txExplorerUrl(txHash: string): string {
  return `${QMS_NETWORK_CONFIG.explorerUrl}/tx/${txHash}`;
}

export function addressExplorerUrl(address: string): string {
  return `${QMS_NETWORK_CONFIG.explorerUrl}/address/${address}`;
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
  error?: string;
}

export async function fetchQmsLiveSnapshot(address: string): Promise<LiveQmsSnapshot> {
  const started = performance.now();
  const provider = getQmsProvider();
  try {
    const [blockNumber, feeData, balanceWei, txCount] = await Promise.all([
      provider.getBlockNumber(),
      provider.getFeeData(),
      ethers.isAddress(address) ? provider.getBalance(address) : Promise.resolve(0n),
      ethers.isAddress(address) ? provider.getTransactionCount(address) : Promise.resolve(0),
    ]);

    const latencyMs = Math.round(performance.now() - started);
    const gasWei = feeData.gasPrice ?? 0n;
    const gasPriceGwei = ethers.formatUnits(gasWei, 'gwei');
    const balanceFormatted = Number(ethers.formatEther(balanceWei));

    return {
      connected: true,
      chainId: QMS_NETWORK_CONFIG.chainId,
      blockNumber,
      gasPriceGwei: Number(gasPriceGwei).toFixed(4),
      balanceWei: balanceWei.toString(),
      balanceQms: Number.isFinite(balanceFormatted) ? balanceFormatted : 0,
      txCount,
      latencyMs,
      lastUpdated: new Date().toISOString(),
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
      error: err instanceof Error ? err.message : 'Unable to reach QMS Testnet RPC.',
    };
  }
}

export async function estimateQmsGas(to: string, amountQms: number): Promise<{
  gasLimit: bigint;
  gasPriceWei: bigint;
  estimatedFeeQms: number;
}> {
  const provider = getQmsProvider();
  const value = ethers.parseEther(amountQms.toString());
  const feeData = await provider.getFeeData();
  const gasPriceWei = feeData.gasPrice ?? ethers.parseUnits('0.1', 'gwei');

  let gasLimit = 21000n;
  try {
    if (ethers.isAddress(to)) {
      gasLimit = await provider.estimateGas({ to, value });
    }
  } catch {
    gasLimit = 21000n;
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
];

/**
 * Reads live ERC-20 token metadata and balance from QMS Testnet (Chain ID 19480).
 */
export async function readErc20TokenInfo(
  contractAddress: string,
  ownerAddress: string
): Promise<CustomTokenInfo> {
  const provider = getQmsProvider();
  const cleanContract = ethers.getAddress(contractAddress.trim().toLowerCase());
  const contract = new ethers.Contract(cleanContract, MINIMAL_ERC20_ABI, provider);

  const [symbol, name, decimalsRaw, balanceRaw] = await Promise.all([
    contract.symbol() as Promise<string>,
    contract.name().catch(() => 'ERC-20 Token') as Promise<string>,
    contract.decimals() as Promise<bigint | number>,
    ethers.isAddress(ownerAddress)
      ? (contract.balanceOf(ownerAddress) as Promise<bigint>)
      : Promise.resolve(0n),
  ]);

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

export interface LiveSendResult {
  txHash: string;
  explorerUrl: string;
  blockNumber: number | null;
  gasUsedQms: number;
}

/**
 * Signs and broadcasts a real native QMS transfer on QMS Testnet (Chain ID 19480).
 * The decrypted mnemonic stays strictly in memory for the duration of signing.
 */
export async function sendLiveQmsTransfer(params: {
  mnemonic: string;
  to: string;
  amountQms: number;
  expectedFrom?: string;
}): Promise<LiveSendResult> {
  const provider = getQmsProvider();
  const normalizedMnemonic = params.mnemonic.trim().toLowerCase().replace(/\s+/g, ' ');
  const wallet = ethers.Wallet.fromPhrase(normalizedMnemonic, provider);

  if (
    params.expectedFrom &&
    wallet.address.toLowerCase() !== params.expectedFrom.trim().toLowerCase()
  ) {
    throw new Error(
      `Address mismatch: this encrypted recovery phrase derives ${wallet.address}, not the legacy displayed address ${params.expectedFrom}. Please sync your wallet address on Home or create a fresh QMS Testnet wallet.`
    );
  }

  // Accept valid lowercase or mixed-case 0x addresses cleanly (normalizes to EIP-55)
  const cleanTo = ethers.getAddress(params.to.trim().toLowerCase());
  const value = ethers.parseEther(params.amountQms.toString());

  const txResponse = await wallet.sendTransaction({
    to: cleanTo,
    value,
  });

  const receipt = await txResponse.wait(1);
  const gasUsed = receipt ? receipt.gasUsed * receipt.gasPrice : 0n;

  return {
    txHash: txResponse.hash,
    explorerUrl: txExplorerUrl(txResponse.hash),
    blockNumber: receipt?.blockNumber ?? null,
    gasUsedQms: Number(ethers.formatEther(gasUsed)),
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
      'Connected directly to https://rpc.testnet.qms.finance for live block height, gas price, balance, and native QMS transfers.',
  },
  {
    name: 'Standard BIP-39 / BIP-44 EVM Wallet Derivation',
    phase: 'Phase 1',
    state: 'implemented',
    detail:
      'Uses ethers v6 (m/44\'/60\'/0\'/0/0) so addresses match MetaMask and accept official QMS faucet tokens.',
  },
  {
    name: 'Encrypted Local Key Envelope (AES-256-GCM + PBKDF2)',
    phase: 'Phase 1',
    state: 'implemented',
    detail: 'Real Web Crypto API encryption in browser storage; plaintext keys are never persisted.',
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
    name: 'QMS Guardian Real-Time Threat Telemetry',
    phase: 'Phase 3',
    state: 'simulated',
    detail: 'Sample alerts illustrate detection categories, scope, and triage workflows.',
  },
  {
    name: 'Transaction Simulation & Contract Risk Checker',
    phase: 'Phase 4',
    state: 'simulated',
    detail: 'Local policy checks + live gas estimation on QMS Testnet; full bytecode trace pending.',
  },
  {
    name: 'User-Account Post-Quantum Signatures',
    phase: 'Phase 5',
    state: 'upcoming',
    detail:
      'QMS network finality uses hybrid ML-DSA-44 + Ed25519, while this wallet\'s account signing is still classical ECDSA until PQ smart accounts are enabled.',
  },
];
