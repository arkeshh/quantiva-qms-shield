export type NavTab = 'home' | 'vault' | 'transfer' | 'explore' | 'security';

export type AppRoute = 'landing' | 'dashboard' | 'wallet' | 'sentinel' | 'crypto-lab' | 'developer';

export type WalletSectionTab =
  | 'overview'
  | 'assets'
  | 'send'
  | 'batch'
  | 'receive'
  | 'activity'
  | 'vault'
  | 'security'
  | 'settings';

export type SentinelTab = 'alerts' | 'dapps' | 'policies' | 'timeline';

export type NetworkMode = 'testnet' | 'demo';

export type SecuritySubTab =
  | 'guardian'
  | 'quantum'
  | 'recovery'
  | 'controls'
  | 'activity';

export type AuthMethod =
  | 'create'
  | 'import'
  | 'passkey'
  | 'google'
  | 'apple'
  | 'biometric';

export type RiskLevel = 'low' | 'caution' | 'high';

export type FeatureStatus = 'implemented' | 'simulated' | 'upcoming';

export interface TokenBalance {
  symbol: string;
  name: string;
  network: string;
  contractAddress?: string;
  spending: number;
  vaulted: number;
  priceUsd: number;
  change24h: number;
  decimals: number;
  accentColor: string;
  isNativeQms?: boolean;
}

export interface TransactionRecord {
  id: string;
  type: 'send' | 'receive' | 'vault_lock' | 'vault_release' | 'approve' | 'revoke';
  tokenSymbol: string;
  amount: number;
  usdValue: number;
  counterparty: string;
  counterpartyLabel?: string;
  timestamp: string;
  status: 'confirmed' | 'pending' | 'failed' | 'cancelled' | 'frozen';
  txHash: string;
  networkFeeQms: number;
  riskLevel: RiskLevel;
  lifecycleStage?: 'draft' | 'validating' | 'submitted' | 'included' | 'finalized' | 'failed';
  note?: string;
  isDemo: boolean;
}

export interface VaultLock {
  id: string;
  tokenSymbol: string;
  amount: number;
  lockedAt: string;
  lockDurationDays: number;
  unlockEligibleAt: string;
  withdrawalDelayHours: number;
  requireGuardianApproval: boolean;
  status: 'locked' | 'withdrawal_pending' | 'released' | 'cancelled' | 'frozen';
  pendingWithdrawalAt?: string;
  guardianApproved?: boolean;
  note?: string;
}

export interface GuardianAlert {
  id: string;
  severity: 'info' | 'caution' | 'high';
  category:
    | 'suspicious_tx'
    | 'unknown_device'
    | 'malicious_contract'
    | 'unlimited_approval'
    | 'activity_anomaly';
  title: string;
  description: string;
  timestamp: string;
  status: 'active' | 'reviewed' | 'dismissed';
  recommendedAction: string;
  sourceLabel: string;
}

export interface ConnectedDApp {
  id: string;
  name: string;
  domain: string;
  category: string;
  connectedAt: string;
  lastActive: string;
  reputation: 'verified' | 'caution' | 'suspicious';
  reputationSummary: string;
  trusted: boolean;
  contractAddress: string;
  permissions: Array<'view_address' | 'request_signatures' | 'token_spend'>;
}

export interface TokenApproval {
  id: string;
  tokenSymbol: string;
  spenderName: string;
  spenderAddress: string;
  allowance: 'unlimited' | number;
  riskLevel: RiskLevel;
  grantedAt: string;
  lastUsed: string;
  contractVerified: boolean;
  status: 'active' | 'revoked';
}

export interface TrustedAddress {
  id: string;
  label: string;
  address: string;
  network: string;
  addedAt: string;
  verified: boolean;
}

export interface GuardianContact {
  id: string;
  name: string;
  role: string;
  identifier: string; // email or hardware device label
  status: 'active' | 'pending';
  addedAt: string;
  canApproveVault: boolean;
  canApproveRecovery: boolean;
}

export interface DeviceSession {
  id: string;
  deviceName: string;
  platform: string;
  locationApprox: string;
  lastActive: string;
  current: boolean;
  trusted: boolean;
  authType: 'Passkey' | 'Device Biometric' | 'Password + Vault Key';
}

export interface ActivityEvent {
  id: string;
  category: 'wallet' | 'vault' | 'guardian' | 'recovery' | 'dapp' | 'security';
  title: string;
  detail: string;
  timestamp: string;
  status: 'ok' | 'warn' | 'danger' | 'info';
  mode: FeatureStatus;
}

export interface EncryptedVaultRecord {
  version: 1;
  walletId: string;
  displayAddress: string;
  derivation?: 'bip44-evm' | 'legacy-preview';
  authMethod: AuthMethod;
  createdAt: string;
  recoveryBackedUp: boolean;
  passkeyEnabled: boolean;
  biometricEnabled: boolean;
  ephemeralPreview?: boolean;
  keyCustodyModel: 'device_encrypted' | 'passkey_smart_account_preview';
  cipher: {
    alg: 'AES-GCM';
    kdf: 'PBKDF2-SHA256';
    iterations: number;
    saltB64: string;
    ivB64: string;
    ciphertextB64: string;
  };
}

export interface WalletSettings {
  theme: 'dark' | 'light';
  safeMode: boolean;
  dailySpendingLimitUsd: number;
  dailySpendingLimitQms: number;
  guardianAutoFreeze: boolean;
  emergencyFrozen: boolean;
  defaultWithdrawalDelayHours: number;
  recoveryDelayHours: number;
  decoyVaultEnabled: boolean;
  hideBalances: boolean;
  showDemoBanner: boolean;
}

export interface TransactionSimulation {
  riskLevel: RiskLevel;
  summary: string;
  gasFeeQms: number;
  gasFeeUsd: number;
  balanceDelta: { symbol: string; amount: number }[];
  recipientVerified: boolean;
  recipientLabel?: string;
  isContractInteraction: boolean;
  contractNote?: string;
  approvalDetail?: {
    token: string;
    amount: string;
    isUnlimited: boolean;
  };
  warnings: string[];
  checksCompleted: string[];
  limitationsNote: string;
}
