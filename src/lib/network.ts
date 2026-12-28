/**
 * QMS Network & Integration Layer (Modular Adapter)
 *
 * Official QMS RPC/API endpoints have NOT yet been connected or verified.
 * All balances, transactions, contract reputations, and telemetry below are
 * transparently flagged as Demo / Simulation data until live endpoints are supplied.
 */

export interface QmsNetworkConfig {
  id: string;
  name: string;
  chainId: number | null;
  rpcUrl: string | null;
  explorerUrl: string | null;
  status: 'demo_offline' | 'connecting' | 'connected';
  finalityLabel: string;
  postQuantumSigningStatus: 'not_implemented' | 'hybrid_testnet' | 'verified_mainnet';
}

export const QMS_NETWORK_CONFIG: QmsNetworkConfig = {
  id: 'qms-preview',
  name: 'QMS Shield Preview (Demo)',
  chainId: null,
  rpcUrl: null,
  explorerUrl: null,
  status: 'demo_offline',
  finalityLabel: 'Pending verified QMS RPC endpoint',
  postQuantumSigningStatus: 'not_implemented',
};

export interface IntegrationModuleStatus {
  name: string;
  phase: string;
  state: 'implemented' | 'simulated' | 'upcoming';
  detail: string;
}

export const INTEGRATION_MODULES: IntegrationModuleStatus[] = [
  {
    name: 'Encrypted Local Key Envelope (AES-256-GCM + PBKDF2)',
    phase: 'Phase 1',
    state: 'implemented',
    detail: 'Real Web Crypto API encryption in browser storage; plaintext keys are never persisted.',
  },
  {
    name: 'BIP-39 Recovery Phrase Generation & Checksum Validation',
    phase: 'Phase 1',
    state: 'implemented',
    detail: 'Uses standards-compliant 128-bit browser entropy and wordlist verification.',
  },
  {
    name: 'WebAuthn / Platform Biometric Detection',
    phase: 'Phase 1',
    state: 'implemented',
    detail: 'Probes real browser capability; full RP server challenge-response is pending backend.',
  },
  {
    name: 'QMS Network RPC, Live Balances & On-Chain Settlement',
    phase: 'Phase 1–2',
    state: 'upcoming',
    detail: 'Modular adapter ready. Awaiting verified official QMS RPC URL and chain ID.',
  },
  {
    name: 'Protected Vault Time-Locks & Guardian Co-Signing',
    phase: 'Phase 2',
    state: 'simulated',
    detail: 'Interactive local state machine demonstrates delays, cancellation, and guardian approvals.',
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
    detail: 'Local deterministic rule checks simulate pre-sign warnings; live RPC trace not yet connected.',
  },
  {
    name: 'Post-Quantum Smart Account & Hybrid Signatures',
    phase: 'Phase 5',
    state: 'upcoming',
    detail: 'Wallet is NOT yet quantum-safe. Awaits QMS chain verification of ML-DSA / SLH-DSA smart accounts.',
  },
];
