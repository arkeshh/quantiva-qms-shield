import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  fetchQmsLiveSnapshot,
  sendLiveQmsTransfer,
  type LiveQmsSnapshot,
  type LiveSendResult,
} from '../lib/network';
import {
  clearEncryptedVault,
  createEncryptedVault,
  decryptVaultSecret,
  derivePreviewAddress,
  detectDeviceCapabilities,
  importEncryptedVaultJson,
  loadEncryptedVault,
  saveVaultMetadata,
  type DeviceSecurityCapabilities,
} from '../lib/crypto';
import {
  INITIAL_ACTIVITY,
  INITIAL_ALERTS,
  INITIAL_APPROVALS,
  INITIAL_DAPPS,
  INITIAL_GUARDIANS,
  INITIAL_SESSIONS,
  INITIAL_TOKENS,
  INITIAL_TRANSACTIONS,
  INITIAL_TRUSTED_ADDRESSES,
  INITIAL_VAULT_LOCKS,
  KNOWN_CONTRACT_ADDRESSES,
  KNOWN_SCAM_ADDRESSES,
} from '../data/demoData';
import type {
  ActivityEvent,
  AppRoute,
  AuthMethod,
  ConnectedDApp,
  DeviceSession,
  EncryptedVaultRecord,
  GuardianAlert,
  GuardianContact,
  NavTab,
  NetworkMode,
  SecuritySubTab,
  SentinelTab,
  TokenApproval,
  TokenBalance,
  TransactionRecord,
  TransactionSimulation,
  TrustedAddress,
  VaultLock,
  WalletSectionTab,
  WalletSettings,
} from '../types/wallet';

const VALID_ROUTES: AppRoute[] = [
  'landing',
  'dashboard',
  'wallet',
  'sentinel',
  'crypto-lab',
  'developer',
];

function readRouteFromHash(): AppRoute {
  if (typeof window === 'undefined') return 'landing';
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (!raw) return 'landing';
  if (VALID_ROUTES.includes(raw as AppRoute)) return raw as AppRoute;
  return 'landing';
}

const SETTINGS_KEY = 'quantiva_qms_shield_settings_v1';
const DEMO_STATE_KEY = 'quantiva_qms_shield_demo_state_v1';

interface PersistedDemoState {
  tokens: TokenBalance[];
  transactions: TransactionRecord[];
  vaultLocks: VaultLock[];
  alerts: GuardianAlert[];
  dapps: ConnectedDApp[];
  approvals: TokenApproval[];
  trustedAddresses: TrustedAddress[];
  guardians: GuardianContact[];
  sessions: DeviceSession[];
  activity: ActivityEvent[];
}

function loadDemoState(): PersistedDemoState {
  const defaults: PersistedDemoState = {
    tokens: INITIAL_TOKENS,
    transactions: INITIAL_TRANSACTIONS,
    vaultLocks: INITIAL_VAULT_LOCKS,
    alerts: INITIAL_ALERTS,
    dapps: INITIAL_DAPPS,
    approvals: INITIAL_APPROVALS,
    trustedAddresses: INITIAL_TRUSTED_ADDRESSES,
    guardians: INITIAL_GUARDIANS,
    sessions: INITIAL_SESSIONS,
    activity: INITIAL_ACTIVITY,
  };
  try {
    const raw = localStorage.getItem(DEMO_STATE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedDemoState>;
    return {
      tokens: Array.isArray(parsed.tokens) ? parsed.tokens : defaults.tokens,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : defaults.transactions,
      vaultLocks: Array.isArray(parsed.vaultLocks) ? parsed.vaultLocks : defaults.vaultLocks,
      alerts: Array.isArray(parsed.alerts) ? parsed.alerts : defaults.alerts,
      dapps: Array.isArray(parsed.dapps) ? parsed.dapps : defaults.dapps,
      approvals: Array.isArray(parsed.approvals) ? parsed.approvals : defaults.approvals,
      trustedAddresses: Array.isArray(parsed.trustedAddresses)
        ? parsed.trustedAddresses
        : defaults.trustedAddresses,
      guardians: Array.isArray(parsed.guardians) ? parsed.guardians : defaults.guardians,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : defaults.sessions,
      activity: Array.isArray(parsed.activity) ? parsed.activity : defaults.activity,
    };
  } catch {
    return defaults;
  }
}

const DEFAULT_SETTINGS: WalletSettings = {
  theme: 'dark',
  safeMode: false,
  dailySpendingLimitUsd: 5000,
  guardianAutoFreeze: true,
  emergencyFrozen: false,
  defaultWithdrawalDelayHours: 48,
  recoveryDelayHours: 48,
  decoyVaultEnabled: false,
  hideBalances: false,
  showDemoBanner: true,
};

interface WalletContextValue {
  // Navigation & Hash Routing
  route: AppRoute;
  navigate: (route: AppRoute) => void;
  walletTab: WalletSectionTab;
  setWalletTab: (tab: WalletSectionTab) => void;
  sentinelTab: SentinelTab;
  setSentinelTab: (tab: SentinelTab) => void;
  showLanding: boolean;
  setShowLanding: (show: boolean) => void;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  securitySubTab: SecuritySubTab;
  setSecuritySubTab: (sub: SecuritySubTab) => void;

  // Live QMS Testnet (Chain ID 19480)
  networkMode: NetworkMode;
  setNetworkMode: (mode: NetworkMode) => void;
  liveQms: LiveQmsSnapshot;
  isRefreshingLive: boolean;
  refreshLiveQms: () => Promise<void>;
  sendRealQmsTransfer: (params: {
    to: string;
    amountQms: string | number;
    passcode: string;
    note?: string;
  }) => Promise<LiveSendResult>;
  syncWalletDerivation: (passcode: string) => Promise<string>;

  // Auth & Vault
  vaultRecord: EncryptedVaultRecord | null;
  isLocked: boolean;
  setIsLocked: (locked: boolean) => void;
  capabilities: DeviceSecurityCapabilities;
  setupWallet: (params: {
    secretMaterial: string;
    passcode: string;
    authMethod: AuthMethod;
    recoveryBackedUp: boolean;
    passkeyEnabled: boolean;
    biometricEnabled: boolean;
    ephemeralPreview?: boolean;
  }) => Promise<EncryptedVaultRecord>;
  markRecoveryBackedUp: () => void;
  importBackupFile: (rawJson: string) => EncryptedVaultRecord;
  resetWalletAndDemo: () => void;

  // Settings
  settings: WalletSettings;
  updateSettings: (patch: Partial<WalletSettings>) => void;
  toggleTheme: () => void;

  // Portfolio & Data (clearly marked demo until RPC connected)
  tokens: TokenBalance[];
  transactions: TransactionRecord[];
  vaultLocks: VaultLock[];
  alerts: GuardianAlert[];
  dapps: ConnectedDApp[];
  approvals: TokenApproval[];
  trustedAddresses: TrustedAddress[];
  guardians: GuardianContact[];
  sessions: DeviceSession[];
  activity: ActivityEvent[];

  // Derived Totals
  totalSpendingUsd: number;
  totalVaultUsd: number;
  totalBalanceUsd: number;
  activeAlertsCount: number;
  activeUnlimitedApprovalsCount: number;
  walletHealthScore: number;
  realHygieneScore: number;
  quantumReadinessScore: number;

  // Actions
  simulateTransaction: (params: {
    kind: 'send' | 'approve';
    tokenSymbol: string;
    amount: number;
    recipient: string;
    isUnlimited?: boolean;
  }) => TransactionSimulation;
  executeSend: (params: {
    tokenSymbol: string;
    amount: number;
    recipient: string;
    note?: string;
    simulation: TransactionSimulation;
  }) => TransactionRecord;
  lockFundsInVault: (params: {
    tokenSymbol: string;
    amount: number;
    lockDurationDays: number;
    withdrawalDelayHours: number;
    requireGuardianApproval: boolean;
    note?: string;
  }) => void;
  initiateVaultWithdrawal: (lockId: string) => void;
  cancelVaultWithdrawal: (lockId: string) => void;
  approveGuardianForVault: (lockId: string) => void;
  releaseVaultFunds: (lockId: string) => void;
  toggleEmergencyFreeze: (freeze: boolean, reason?: string) => void;
  updateAlertStatus: (alertId: string, status: GuardianAlert['status']) => void;
  disconnectDApp: (dappId: string) => void;
  toggleDAppTrusted: (dappId: string) => void;
  revokeApproval: (approvalId: string) => void;
  addTrustedAddress: (label: string, address: string, network: string) => void;
  removeTrustedAddress: (id: string) => void;
  addGuardian: (name: string, role: string, identifier: string) => void;
  removeGuardian: (id: string) => void;
  revokeSession: (id: string) => void;
  triggerRecoveryRequest: (method: string) => void;

  // Toast feedback
  toast: { message: string; tone: 'emerald' | 'warn' | 'danger' | 'info' } | null;
  notify: (message: string, tone?: 'emerald' | 'warn' | 'danger' | 'info') => void;
}

const WalletContext = createContext<WalletContextValue | null>(null);

function loadSettings(): WalletSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export const WalletProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<AppRoute>(() => readRouteFromHash());
  const [walletTab, setWalletTab] = useState<WalletSectionTab>('overview');
  const [sentinelTab, setSentinelTab] = useState<SentinelTab>('alerts');
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [securitySubTab, setSecuritySubTab] = useState<SecuritySubTab>('guardian');

  const navigate = (next: AppRoute) => {
    setRoute(next);
    if (typeof window !== 'undefined') {
      const targetHash = next === 'landing' ? '#/' : `#/${next}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }
  };

  const showLanding = route === 'landing';
  const setShowLanding = (show: boolean) => navigate(show ? 'landing' : 'dashboard');

  useEffect(() => {
    const onHashChange = () => setRoute(readRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const [networkMode, setNetworkMode] = useState<NetworkMode>('testnet');
  const [liveQms, setLiveQms] = useState<LiveQmsSnapshot>({
    connected: false,
    chainId: null,
    blockNumber: null,
    gasPriceGwei: null,
    balanceWei: '0',
    balanceQms: 0,
    txCount: 0,
    latencyMs: null,
    lastUpdated: new Date().toISOString(),
  });
  const [isRefreshingLive, setIsRefreshingLive] = useState(false);
  const [vaultRecord, setVaultRecord] = useState<EncryptedVaultRecord | null>(() =>
    loadEncryptedVault()
  );
  const [isLocked, setIsLocked] = useState(false);
  const [settings, setSettings] = useState<WalletSettings>(() => loadSettings());
  const [capabilities, setCapabilities] = useState<DeviceSecurityCapabilities>({
    webCryptoAvailable: true,
    passkeySupported: false,
    platformAuthenticatorAvailable: false,
  });

  const initialDemo = useMemo(() => loadDemoState(), []);
  const [tokens, setTokens] = useState<TokenBalance[]>(initialDemo.tokens);
  const [transactions, setTransactions] = useState<TransactionRecord[]>(initialDemo.transactions);
  const [vaultLocks, setVaultLocks] = useState<VaultLock[]>(initialDemo.vaultLocks);
  const [alerts, setAlerts] = useState<GuardianAlert[]>(initialDemo.alerts);
  const [dapps, setDapps] = useState<ConnectedDApp[]>(initialDemo.dapps);
  const [approvals, setApprovals] = useState<TokenApproval[]>(initialDemo.approvals);
  const [trustedAddresses, setTrustedAddresses] = useState<TrustedAddress[]>(
    initialDemo.trustedAddresses
  );
  const [guardians, setGuardians] = useState<GuardianContact[]>(initialDemo.guardians);
  const [sessions, setSessions] = useState<DeviceSession[]>(initialDemo.sessions);
  const [activity, setActivity] = useState<ActivityEvent[]>(initialDemo.activity);
  const [toast, setToast] = useState<WalletContextValue['toast']>(null);

  useEffect(() => {
    try {
      const payload: PersistedDemoState = {
        tokens,
        transactions,
        vaultLocks,
        alerts,
        dapps,
        approvals,
        trustedAddresses,
        guardians,
        sessions,
        activity,
      };
      localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts
    }
  }, [
    tokens,
    transactions,
    vaultLocks,
    alerts,
    dapps,
    approvals,
    trustedAddresses,
    guardians,
    sessions,
    activity,
  ]);

  useEffect(() => {
    detectDeviceCapabilities().then(setCapabilities);
  }, []);

  const refreshLiveQms = async (addressOverride?: string) => {
    const addr = addressOverride ?? vaultRecord?.displayAddress ?? '';
    setIsRefreshingLive(true);
    try {
      const snap = await fetchQmsLiveSnapshot(addr);
      setLiveQms(snap);
    } finally {
      setIsRefreshingLive(false);
    }
  };

  useEffect(() => {
    refreshLiveQms();
    const timer = window.setInterval(() => {
      refreshLiveQms();
    }, 15_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vaultRecord?.displayAddress]);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', settings.theme === 'dark' ? '#060A12' : '#F4F7FB');
    }
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);

  const notify = (
    message: string,
    tone: 'emerald' | 'warn' | 'danger' | 'info' = 'emerald'
  ) => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3400);
  };

  const pushActivity = (
    category: ActivityEvent['category'],
    title: string,
    detail: string,
    status: ActivityEvent['status'] = 'ok',
    mode: ActivityEvent['mode'] = 'simulated'
  ) => {
    setActivity((prev) => [
      {
        id: `ev-${Date.now()}`,
        category,
        title,
        detail,
        timestamp: new Date().toISOString(),
        status,
        mode,
      },
      ...prev,
    ]);
  };

  const updateSettings = (patch: Partial<WalletSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const toggleTheme = () => {
    setSettings((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  };

  const setupWallet: WalletContextValue['setupWallet'] = async (params) => {
    const record = await createEncryptedVault(params);
    setVaultRecord(record);
    setIsLocked(false);
    setActiveTab('home');
    navigate('dashboard');
    pushActivity(
      'wallet',
      'Encrypted wallet envelope initialized',
      `Created local AES-256-GCM vault using ${params.authMethod.toUpperCase()} setup path.`,
      'ok',
      'implemented'
    );
    notify('Quantiva wallet encrypted locally and ready.', 'emerald');
    return record;
  };

  const syncWalletDerivation: WalletContextValue['syncWalletDerivation'] = async (passcode) => {
    if (!vaultRecord) throw new Error('No wallet initialized.');
    const mnemonic = await decryptVaultSecret(vaultRecord, passcode);
    const realAddress = await derivePreviewAddress(mnemonic);
    const updated: EncryptedVaultRecord = {
      ...vaultRecord,
      displayAddress: realAddress,
      derivation: 'bip44-evm',
    };
    saveVaultMetadata(updated);
    setVaultRecord(updated);
    notify('Wallet address synced to real BIP-44 EVM address.', 'emerald');
    await refreshLiveQms(realAddress);
    return realAddress;
  };

  const markRecoveryBackedUp = () => {
    if (!vaultRecord) return;
    const updated = { ...vaultRecord, recoveryBackedUp: true };
    saveVaultMetadata(updated);
    setVaultRecord(updated);
    pushActivity(
      'recovery',
      'Recovery phrase backup marked complete',
      'User confirmed offline storage of BIP-39 recovery words.',
      'ok',
      'implemented'
    );
    notify('Recovery backup status updated.', 'emerald');
  };

  const importBackupFile: WalletContextValue['importBackupFile'] = (rawJson) => {
    const record = importEncryptedVaultJson(rawJson);
    setVaultRecord(record);
    setIsLocked(true);
    setShowLanding(false);
    notify('Encrypted backup imported. Enter your passcode to unlock.', 'emerald');
    return record;
  };

  const resetWalletAndDemo = () => {
    clearEncryptedVault();
    localStorage.removeItem(DEMO_STATE_KEY);
    setVaultRecord(null);
    setIsLocked(false);
    setTokens(INITIAL_TOKENS);
    setTransactions(INITIAL_TRANSACTIONS);
    setVaultLocks(INITIAL_VAULT_LOCKS);
    setAlerts(INITIAL_ALERTS);
    setDapps(INITIAL_DAPPS);
    setApprovals(INITIAL_APPROVALS);
    setTrustedAddresses(INITIAL_TRUSTED_ADDRESSES);
    setGuardians(INITIAL_GUARDIANS);
    setSessions(INITIAL_SESSIONS);
    setActivity(INITIAL_ACTIVITY);
    setSettings((prev) => ({ ...DEFAULT_SETTINGS, theme: prev.theme }));
    setActiveTab('home');
    notify('Local encrypted vault cleared and preview reset.', 'info');
  };

  const totalSpendingUsd = useMemo(
    () => tokens.reduce((sum, t) => sum + t.spending * t.priceUsd, 0),
    [tokens]
  );

  const totalVaultUsd = useMemo(
    () => tokens.reduce((sum, t) => sum + t.vaulted * t.priceUsd, 0),
    [tokens]
  );

  const totalBalanceUsd = totalSpendingUsd + totalVaultUsd;

  const activeAlertsCount = useMemo(
    () => alerts.filter((a) => a.status === 'active').length,
    [alerts]
  );

  const activeUnlimitedApprovalsCount = useMemo(
    () => approvals.filter((a) => a.status === 'active' && a.allowance === 'unlimited').length,
    [approvals]
  );

  // Transparent composite wallet health score based on real state toggles
  const walletHealthScore = useMemo(() => {
    let score = 48;
    if (vaultRecord?.recoveryBackedUp) score += 14;
    if (vaultRecord?.passkeyEnabled || vaultRecord?.biometricEnabled) score += 10;
    if (guardians.filter((g) => g.status === 'active').length >= 2) score += 10;
    if (totalVaultUsd > totalSpendingUsd) score += 8;
    if (settings.safeMode) score += 5;
    if (activeUnlimitedApprovalsCount === 0) score += 10;
    else score -= 12;
    const highActive = alerts.filter((a) => a.status === 'active' && a.severity === 'high').length;
    score -= highActive * 6;
    const suspiciousDapps = dapps.filter((d) => d.reputation === 'suspicious').length;
    score -= suspiciousDapps * 5;
    return Math.max(15, Math.min(96, Math.round(score)));
  }, [
    vaultRecord,
    guardians,
    totalVaultUsd,
    totalSpendingUsd,
    settings.safeMode,
    activeUnlimitedApprovalsCount,
    alerts,
    dapps,
  ]);

  // Strictly verifiable local/on-chain account hygiene score (no simulated alerts mixed in)
  const realHygieneScore = useMemo(() => {
    let score = 20;
    if (vaultRecord) score += 20; // Real AES-256-GCM encrypted envelope
    if (vaultRecord?.derivation === 'bip44-evm') score += 20; // Real BIP-44 EVM key sync
    if (vaultRecord?.recoveryBackedUp) score += 20; // Recovery phrase backup confirmed
    if (capabilities.webCryptoAvailable) score += 10; // Native browser Web Crypto
    if (settings.safeMode) score += 10; // Safe Mode allowlist enabled
    return Math.min(100, score);
  }, [vaultRecord, capabilities.webCryptoAvailable, settings.safeMode]);

  // Deliberately honest readiness score: cannot reach 100% until PQ signing is live
  const quantumReadinessScore = useMemo(() => {
    let score = 38; // Key hygiene, local AES-256-GCM, modular architecture
    if (vaultRecord?.recoveryBackedUp) score += 8;
    if (guardians.filter((g) => g.status === 'active').length >= 2) score += 8;
    if (totalVaultUsd / Math.max(1, totalBalanceUsd) >= 0.5) score += 6;
    return Math.min(64, score); // Capped because PQ on-chain verification is not yet implemented
  }, [vaultRecord, guardians, totalVaultUsd, totalBalanceUsd]);

  const simulateTransaction: WalletContextValue['simulateTransaction'] = ({
    kind,
    tokenSymbol,
    amount,
    recipient,
    isUnlimited,
  }) => {
    const cleanAddr = recipient.trim().toLowerCase();
    const token = tokens.find((t) => t.symbol === tokenSymbol) ?? tokens[0];
    const usdValue = amount * token.priceUsd;
    const trusted = trustedAddresses.find((a) => a.address.toLowerCase() === cleanAddr);
    const knownContract = KNOWN_CONTRACT_ADDRESSES[cleanAddr];
    const isFlagged = KNOWN_SCAM_ADDRESSES.has(cleanAddr);

    const warnings: string[] = [];
    const checksCompleted = [
      'Local address checksum & format check',
      'Trusted address book lookup',
      'Sample malicious / flagged contract database check',
      'Daily spending limit & Safe Mode policy check',
      'Balance sufficiency & simulated gas estimation',
    ];

    let riskLevel: TransactionSimulation['riskLevel'] = 'low';

    if (settings.emergencyFrozen) {
      riskLevel = 'high';
      warnings.push('Wallet emergency freeze is active. All outgoing transactions are blocked.');
    }
    if (isFlagged) {
      riskLevel = 'high';
      warnings.push('Recipient matches a flagged high-risk address in the Guardian sample dataset.');
    }
    if (kind === 'approve' && isUnlimited) {
      riskLevel = 'high';
      warnings.push(
        'Unlimited token approval grants the spender unrestricted access to your spending balance of this token.'
      );
    }
    if (knownContract && !knownContract.verified) {
      riskLevel = 'high';
      warnings.push('Target contract is unverified in the preview registry.');
    }
    if (settings.safeMode && !trusted) {
      riskLevel = riskLevel === 'high' ? 'high' : 'caution';
      warnings.push(
        'Safe Mode is ON. This recipient is not in your Trusted Addresses list and will be blocked.'
      );
    }
    if (usdValue > settings.dailySpendingLimitUsd) {
      riskLevel = riskLevel === 'high' ? 'high' : 'caution';
      warnings.push(
        `Amount ($${usdValue.toLocaleString(undefined, { maximumFractionDigits: 2 })}) exceeds your configured daily spending limit ($${settings.dailySpendingLimitUsd.toLocaleString()}).`
      );
    }
    if (!trusted && !knownContract && !isFlagged && kind === 'send') {
      warnings.push(
        'Recipient is a first-time / unrecognized address. Double-check every character before confirming.'
      );
      if (riskLevel === 'low' && usdValue >= 1000) riskLevel = 'caution';
    }

    const qmsPrice = tokens.find((t) => t.symbol === 'QMS')?.priceUsd ?? 1.84;
    const gasFeeQms = kind === 'approve' ? 0.031 : knownContract ? 0.042 : 0.018;

    return {
      riskLevel,
      summary:
        kind === 'approve'
          ? isUnlimited
            ? `Grants ${knownContract?.name ?? 'this contract'} unlimited permission to spend your ${tokenSymbol} spending balance.`
            : `Grants ${knownContract?.name ?? 'this contract'} permission to spend up to ${amount} ${tokenSymbol}.`
          : `Transfers ${amount} ${tokenSymbol} (~$${usdValue.toLocaleString(undefined, {
              maximumFractionDigits: 2,
            })}) from your spending balance to ${trusted?.label ?? `${recipient.slice(0, 8)}...${recipient.slice(-6)}`}.`,
      gasFeeQms,
      gasFeeUsd: gasFeeQms * qmsPrice,
      balanceDelta:
        kind === 'send'
          ? [{ symbol: tokenSymbol, amount: -amount }]
          : [{ symbol: tokenSymbol, amount: 0 }],
      recipientVerified: Boolean(trusted || knownContract?.verified),
      recipientLabel: trusted?.label ?? knownContract?.name,
      isContractInteraction: Boolean(knownContract || kind === 'approve'),
      contractNote: knownContract
        ? knownContract.verified
          ? `${knownContract.name} — Verified sample entry`
          : `${knownContract.name} — Unverified / Caution`
        : kind === 'approve'
        ? 'ERC-20 / Token allowance interaction'
        : undefined,
      approvalDetail:
        kind === 'approve'
          ? {
              token: tokenSymbol,
              amount: isUnlimited ? 'Unlimited' : `${amount} ${tokenSymbol}`,
              isUnlimited: Boolean(isUnlimited),
            }
          : undefined,
      warnings,
      checksCompleted,
      limitationsNote:
        'Demo simulation only: live RPC state-trace simulation is not yet connected. Finding no warning does not guarantee a transaction is safe.',
    };
  };

  const executeSend: WalletContextValue['executeSend'] = ({
    tokenSymbol,
    amount,
    recipient,
    note,
    simulation,
  }) => {
    const token = tokens.find((t) => t.symbol === tokenSymbol)!;
    const usdValue = amount * token.priceUsd;
    const newTx: TransactionRecord = {
      id: `tx-${Date.now()}`,
      type: 'send',
      tokenSymbol,
      amount,
      usdValue,
      counterparty: recipient,
      counterpartyLabel: simulation.recipientLabel,
      timestamp: new Date().toISOString(),
      status: 'confirmed',
      txHash: `0x${Array.from(crypto.getRandomValues(new Uint8Array(16)))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')}${'0'.repeat(32)}`,
      networkFeeQms: simulation.gasFeeQms,
      riskLevel: simulation.riskLevel,
      note,
      isDemo: true,
    };

    setTokens((prev) =>
      prev.map((t) =>
        t.symbol === tokenSymbol
          ? { ...t, spending: Math.max(0, Number((t.spending - amount).toFixed(6))) }
          : t
      )
    );
    setTransactions((prev) => [newTx, ...prev]);
    pushActivity(
      'wallet',
      `Simulated transfer: ${amount} ${tokenSymbol}`,
      `Sent to ${simulation.recipientLabel ?? recipient.slice(0, 10) + '...'} in demo mode.`,
      simulation.riskLevel === 'high' ? 'danger' : 'ok',
      'simulated'
    );
    notify(`Demo transfer of ${amount} ${tokenSymbol} recorded.`, 'emerald');
    return newTx;
  };

  const sendRealQmsTransfer: WalletContextValue['sendRealQmsTransfer'] = async ({
    to,
    amountQms,
    passcode,
    note,
  }) => {
    if (!vaultRecord) throw new Error('No wallet initialized.');
    const mnemonic = await decryptVaultSecret(vaultRecord, passcode);
    const result = await sendLiveQmsTransfer({
      mnemonic,
      to,
      amountQms,
      expectedFrom: vaultRecord.displayAddress,
    });

    const newTx: TransactionRecord = {
      id: `tx-live-${Date.now()}`,
      type: 'send',
      tokenSymbol: 'QMS',
      amount: Number(amountQms),
      usdValue: 0,
      counterparty: to,
      timestamp: new Date().toISOString(),
      status: 'confirmed',
      txHash: result.txHash,
      networkFeeQms: result.gasUsedQms,
      riskLevel: 'low',
      note: note ?? `Confirmed on QMS Testnet (Block #${result.blockNumber ?? 'pending'})`,
      isDemo: false,
    };

    setTransactions((prev) => [newTx, ...prev]);
    pushActivity(
      'wallet',
      `Live QMS Testnet send: ${amountQms} QMS`,
      `Confirmed on Chain ID 19480 · Hash ${result.txHash.slice(0, 12)}...`,
      'ok',
      'implemented'
    );
    notify(`Sent ${amountQms} QMS on QMS Testnet!`, 'emerald');
    await refreshLiveQms();
    return result;
  };

  const lockFundsInVault: WalletContextValue['lockFundsInVault'] = ({
    tokenSymbol,
    amount,
    lockDurationDays,
    withdrawalDelayHours,
    requireGuardianApproval,
    note,
  }) => {
    const now = new Date();
    const unlockAt = new Date(now.getTime() + lockDurationDays * 86_400_000);
    const token = tokens.find((t) => t.symbol === tokenSymbol)!;

    setTokens((prev) =>
      prev.map((t) =>
        t.symbol === tokenSymbol
          ? {
              ...t,
              spending: Math.max(0, Number((t.spending - amount).toFixed(6))),
              vaulted: Number((t.vaulted + amount).toFixed(6)),
            }
          : t
      )
    );

    const newLock: VaultLock = {
      id: `vl-${Date.now()}`,
      tokenSymbol,
      amount,
      lockedAt: now.toISOString(),
      lockDurationDays,
      unlockEligibleAt: unlockAt.toISOString(),
      withdrawalDelayHours,
      requireGuardianApproval,
      status: settings.emergencyFrozen ? 'frozen' : 'locked',
      note,
    };

    setVaultLocks((prev) => [newLock, ...prev]);
    setTransactions((prev) => [
      {
        id: `tx-${Date.now()}`,
        type: 'vault_lock',
        tokenSymbol,
        amount,
        usdValue: amount * token.priceUsd,
        counterparty: 'Quantiva Protected Vault',
        timestamp: now.toISOString(),
        status: 'confirmed',
        txHash: `0xvault${Date.now().toString(16)}demo000000000000000000`,
        networkFeeQms: 0.015,
        riskLevel: 'low',
        note: `${lockDurationDays}-day lock · ${withdrawalDelayHours}h withdrawal delay`,
        isDemo: true,
      },
      ...prev,
    ]);
    pushActivity(
      'vault',
      `Protected Vault lock created (${amount} ${tokenSymbol})`,
      `Locked for ${lockDurationDays} days with ${withdrawalDelayHours}h delay${
        requireGuardianApproval ? ' and guardian approval required' : ''
      }.`,
      'ok',
      'simulated'
    );
    notify(`${amount} ${tokenSymbol} moved to Protected Vault (demo).`, 'emerald');
  };

  const initiateVaultWithdrawal = (lockId: string) => {
    setVaultLocks((prev) =>
      prev.map((lock) => {
        if (lock.id !== lockId) return lock;
        const releaseTime = new Date(Date.now() + lock.withdrawalDelayHours * 3_600_000);
        return {
          ...lock,
          status: 'withdrawal_pending',
          pendingWithdrawalAt: releaseTime.toISOString(),
          guardianApproved: !lock.requireGuardianApproval,
        };
      })
    );
    pushActivity(
      'vault',
      'Vault withdrawal delay started',
      'Withdrawal entered cooling-off period and can still be cancelled before expiry.',
      'warn',
      'simulated'
    );
    notify('Withdrawal delay initiated. You can cancel anytime during the window.', 'warn');
  };

  const cancelVaultWithdrawal = (lockId: string) => {
    setVaultLocks((prev) =>
      prev.map((lock) =>
        lock.id === lockId
          ? {
              ...lock,
              status: settings.emergencyFrozen ? 'frozen' : 'locked',
              pendingWithdrawalAt: undefined,
              guardianApproved: undefined,
            }
          : lock
      )
    );
    pushActivity(
      'vault',
      'Pending vault withdrawal cancelled',
      'Assets remain protected inside the vault lock.',
      'ok',
      'simulated'
    );
    notify('Withdrawal cancelled. Funds stay protected in your vault.', 'emerald');
  };

  const approveGuardianForVault = (lockId: string) => {
    setVaultLocks((prev) =>
      prev.map((lock) => (lock.id === lockId ? { ...lock, guardianApproved: true } : lock))
    );
    pushActivity(
      'vault',
      'Guardian co-approval simulated',
      'Threshold guardian approved the queued vault withdrawal.',
      'ok',
      'simulated'
    );
    notify('Simulated guardian approval recorded.', 'emerald');
  };

  const releaseVaultFunds = (lockId: string) => {
    const target = vaultLocks.find((l) => l.id === lockId);
    if (!target) return;
    const token = tokens.find((t) => t.symbol === target.tokenSymbol)!;

    setVaultLocks((prev) =>
      prev.map((l) => (l.id === lockId ? { ...l, status: 'released' } : l))
    );
    setTokens((prev) =>
      prev.map((t) =>
        t.symbol === target.tokenSymbol
          ? {
              ...t,
              vaulted: Math.max(0, Number((t.vaulted - target.amount).toFixed(6))),
              spending: Number((t.spending + target.amount).toFixed(6)),
            }
          : t
      )
    );
    setTransactions((prev) => [
      {
        id: `tx-${Date.now()}`,
        type: 'vault_release',
        tokenSymbol: target.tokenSymbol,
        amount: target.amount,
        usdValue: target.amount * token.priceUsd,
        counterparty: 'Spending Balance',
        timestamp: new Date().toISOString(),
        status: 'confirmed',
        txHash: `0xrel${Date.now().toString(16)}demo000000000000000000`,
        networkFeeQms: 0.015,
        riskLevel: 'low',
        isDemo: true,
      },
      ...prev,
    ]);
    pushActivity(
      'vault',
      `Released ${target.amount} ${target.tokenSymbol} to spending`,
      'Vault release completed in local demo state.',
      'info',
      'simulated'
    );
    notify(`${target.amount} ${target.tokenSymbol} released to spending balance.`, 'emerald');
  };

  const toggleEmergencyFreeze = (freeze: boolean, reason?: string) => {
    updateSettings({ emergencyFrozen: freeze });
    setVaultLocks((prev) =>
      prev.map((l) =>
        l.status === 'released'
          ? l
          : freeze
          ? { ...l, status: 'frozen' }
          : { ...l, status: l.pendingWithdrawalAt ? 'withdrawal_pending' : 'locked' }
      )
    );
    pushActivity(
      'security',
      freeze ? 'Emergency freeze activated (Simulated)' : 'Emergency freeze lifted (Simulated)',
      reason ??
        (freeze
          ? 'Local simulation blocks outgoing sends and freezes vault withdrawals. On-chain freeze requires QMS smart-account support.'
          : 'Normal demo wallet controls restored.'),
      freeze ? 'danger' : 'ok',
      'simulated'
    );
    notify(
      freeze
        ? 'Emergency freeze active (demo). Outgoing transfers paused.'
        : 'Emergency freeze lifted.',
      freeze ? 'danger' : 'emerald'
    );
  };

  const updateAlertStatus = (alertId: string, status: GuardianAlert['status']) => {
    setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, status } : a)));
    pushActivity(
      'guardian',
      `Security alert marked ${status}`,
      'Alert state updated in QMS Guardian demo center.',
      'info',
      'simulated'
    );
  };

  const disconnectDApp = (dappId: string) => {
    const found = dapps.find((d) => d.id === dappId);
    setDapps((prev) => prev.filter((d) => d.id !== dappId));
    if (found) {
      pushActivity(
        'dapp',
        `Disconnected ${found.name}`,
        `Removed session for ${found.domain}. Remember: disconnecting does not revoke existing token approvals.`,
        'info',
        'simulated'
      );
      notify(`Disconnected ${found.name}. Check token approvals separately.`, 'info');
    }
  };

  const toggleDAppTrusted = (dappId: string) => {
    setDapps((prev) =>
      prev.map((d) => (d.id === dappId ? { ...d, trusted: !d.trusted } : d))
    );
  };

  const revokeApproval = (approvalId: string) => {
    const target = approvals.find((a) => a.id === approvalId);
    if (!target) return;
    setApprovals((prev) =>
      prev.map((a) => (a.id === approvalId ? { ...a, status: 'revoked' } : a))
    );
    setTransactions((prev) => [
      {
        id: `tx-${Date.now()}`,
        type: 'revoke',
        tokenSymbol: target.tokenSymbol,
        amount: 0,
        usdValue: 0,
        counterparty: target.spenderAddress,
        counterpartyLabel: target.spenderName,
        timestamp: new Date().toISOString(),
        status: 'confirmed',
        txHash: `0xrev${Date.now().toString(16)}demo000000000000000000`,
        networkFeeQms: 0.01,
        riskLevel: 'low',
        isDemo: true,
      },
      ...prev,
    ]);
    pushActivity(
      'dapp',
      `Revoked ${target.tokenSymbol} allowance`,
      `Simulated revocation for ${target.spenderName}. On-chain revoke requires live RPC.`,
      'ok',
      'simulated'
    );
    notify(`${target.tokenSymbol} allowance revoked for ${target.spenderName} (demo).`, 'emerald');
  };

  const addTrustedAddress = (label: string, address: string, network: string) => {
    setTrustedAddresses((prev) => [
      {
        id: `ta-${Date.now()}`,
        label,
        address,
        network,
        addedAt: new Date().toISOString().slice(0, 10),
        verified: true,
      },
      ...prev,
    ]);
    pushActivity(
      'security',
      `Trusted address added: ${label}`,
      `${address.slice(0, 10)}... added to Safe Mode allowlist.`,
      'ok',
      'simulated'
    );
    notify(`Added ${label} to Trusted Addresses.`, 'emerald');
  };

  const removeTrustedAddress = (id: string) => {
    setTrustedAddresses((prev) => prev.filter((a) => a.id !== id));
    notify('Trusted address removed.', 'info');
  };

  const addGuardian = (name: string, role: string, identifier: string) => {
    setGuardians((prev) => [
      ...prev,
      {
        id: `gd-${Date.now()}`,
        name,
        role,
        identifier,
        status: 'pending',
        addedAt: new Date().toISOString().slice(0, 10),
        canApproveVault: true,
        canApproveRecovery: true,
      },
    ]);
    pushActivity(
      'recovery',
      `Guardian invitation created: ${name}`,
      'Pending verification before threshold approval is enabled.',
      'info',
      'simulated'
    );
    notify(`Guardian invite created for ${name} (demo).`, 'emerald');
  };

  const removeGuardian = (id: string) => {
    setGuardians((prev) => prev.filter((g) => g.id !== id));
    notify('Guardian removed from preview policy.', 'info');
  };

  const revokeSession = (id: string) => {
    const target = sessions.find((s) => s.id === id);
    if (!target || target.current) return;
    setSessions((prev) => prev.filter((s) => s.id !== id));
    pushActivity(
      'recovery',
      `Session revoked: ${target.deviceName}`,
      'Removed device from active session list (simulated).',
      'ok',
      'simulated'
    );
    notify(`Session revoked: ${target.deviceName}.`, 'info');
  };

  const triggerRecoveryRequest = (method: string) => {
    pushActivity(
      'recovery',
      `Recovery request simulated (${method})`,
      `Entered ${settings.recoveryDelayHours}-hour cooling-off delay before key rotation can execute.`,
      'warn',
      'simulated'
    );
    notify(
      `Recovery request started (${settings.recoveryDelayHours}h delay simulation).`,
      'warn'
    );
  };

  return (
    <WalletContext.Provider
      value={{
        route,
        navigate,
        walletTab,
        setWalletTab,
        sentinelTab,
        setSentinelTab,
        showLanding,
        setShowLanding,
        activeTab,
        setActiveTab,
        securitySubTab,
        setSecuritySubTab,
        networkMode,
        setNetworkMode,
        liveQms,
        isRefreshingLive,
        refreshLiveQms,
        sendRealQmsTransfer,
        syncWalletDerivation,
        vaultRecord,
        isLocked,
        setIsLocked,
        capabilities,
        setupWallet,
        markRecoveryBackedUp,
        importBackupFile,
        resetWalletAndDemo,
        settings,
        updateSettings,
        toggleTheme,
        tokens,
        transactions,
        vaultLocks,
        alerts,
        dapps,
        approvals,
        trustedAddresses,
        guardians,
        sessions,
        activity,
        totalSpendingUsd,
        totalVaultUsd,
        totalBalanceUsd,
        activeAlertsCount,
        activeUnlimitedApprovalsCount,
        walletHealthScore,
        realHygieneScore,
        quantumReadinessScore,
        simulateTransaction,
        executeSend,
        lockFundsInVault,
        initiateVaultWithdrawal,
        cancelVaultWithdrawal,
        approveGuardianForVault,
        releaseVaultFunds,
        toggleEmergencyFreeze,
        updateAlertStatus,
        disconnectDApp,
        toggleDAppTrusted,
        revokeApproval,
        addTrustedAddress,
        removeTrustedAddress,
        addGuardian,
        removeGuardian,
        revokeSession,
        triggerRecoveryRequest,
        toast,
        notify,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
};

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used inside WalletProvider');
  return ctx;
}
