import { isValidAddressFormat, shortenAddress } from './crypto';
import { normalizeDecimalAmount, QMS_NETWORK_CONFIG, STANDARD_TRANSFER_GAS_LIMIT } from './network';
import type {
  EncryptedVaultRecord,
  TransactionRecord,
  TrustedAddress,
  WalletSettings,
} from '../types/wallet';

export const DEFAULT_DAILY_SPENDING_LIMIT_QMS = 10;
export const GAS_RESERVE_BUFFER = 1.25;

export interface TransferRowInput {
  to: string;
  amount: string | number;
}

export interface PolicyEvaluationResult {
  allowed: boolean;
  code?:
    | 'FROZEN'
    | 'PREVIEW_SESSION'
    | 'NO_WALLET'
    | 'CHAIN_UNAVAILABLE'
    | 'CHAIN_MISMATCH'
    | 'INVALID_RECIPIENT'
    | 'INVALID_AMOUNT'
    | 'SAFE_MODE_BLOCKED'
    | 'DAILY_LIMIT_EXCEEDED'
    | 'INSUFFICIENT_FUNDS_WITH_GAS'
    | 'CONCURRENT_TX';
  reason?: string;
  totalAmountQms: number;
  estimatedGasReserveQms: number;
  confirmedSpent24hQms: number;
  dailyLimitQms: number;
}

/**
 * Estimates gas reserve for N sequential native QMS transfers using live gas price.
 */
export function estimateTransferGasReserveQms(
  gasPriceGwei: string | null | undefined,
  transferCount = 1
): number {
  const gwei = Number(gasPriceGwei ?? '0.1');
  const safeGwei = Number.isFinite(gwei) && gwei > 0 ? gwei : 0.1;
  const singleFeeQms = (safeGwei * Number(STANDARD_TRANSFER_GAS_LIMIT)) / 1e9;
  return singleFeeQms * Math.max(1, transferCount) * GAS_RESERVE_BUFFER;
}

/**
 * Sums confirmed live QMS Testnet outgoing sends within the trailing 24-hour window.
 * Failed, cancelled, frozen, pending, and demo transactions never count as confirmed spend.
 */
export function getConfirmedLiveQmsSpentLast24h(
  transactions: TransactionRecord[],
  nowMs = Date.now()
): number {
  const cutoff = nowMs - 86_400_000;
  let total = 0;
  for (const tx of transactions) {
    if (tx.isDemo) continue;
    if (tx.type !== 'send' || tx.tokenSymbol !== 'QMS') continue;
    if (tx.status !== 'confirmed') continue;
    const ts = Date.parse(tx.timestamp);
    if (!Number.isFinite(ts) || ts < cutoff || ts > nowMs + 60_000) continue;
    if (Number.isFinite(tx.amount) && tx.amount > 0) {
      total += tx.amount;
    }
  }
  return Number(total.toFixed(12));
}

/**
 * Resolves the effective testnet daily spending limit in QMS (preserving backward compatibility
 * for stored settings created before `dailySpendingLimitQms` existed).
 */
export function resolveDailyLimitQms(settings: Pick<WalletSettings, 'dailySpendingLimitQms'>): number {
  const raw = settings.dailySpendingLimitQms;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return raw;
  }
  return DEFAULT_DAILY_SPENDING_LIMIT_QMS;
}

/**
 * Unified transaction security policy evaluator shared by Single Send, Batch Send,
 * and WalletContext.sendRealQmsTransfer so no alternate path can bypass protections.
 */
export function evaluateLiveQmsPolicy(params: {
  rows: TransferRowInput[];
  vaultRecord: EncryptedVaultRecord | null;
  settings: WalletSettings;
  trustedAddresses: TrustedAddress[];
  transactions: TransactionRecord[];
  availableBalanceQms: number;
  chainConnected: boolean;
  chainId: number | null;
  gasPriceGwei: string | null;
  isTxInFlight?: boolean;
  enforceConnectedCheck?: boolean;
  nowMs?: number;
}): PolicyEvaluationResult {
  const dailyLimitQms = resolveDailyLimitQms(params.settings);
  const confirmedSpent24hQms = getConfirmedLiveQmsSpentLast24h(params.transactions, params.nowMs);
  const estimatedGasReserveQms = estimateTransferGasReserveQms(
    params.gasPriceGwei,
    params.rows.length
  );

  const fail = (
    code: NonNullable<PolicyEvaluationResult['code']>,
    reason: string,
    totalAmountQms = 0
  ): PolicyEvaluationResult => ({
    allowed: false,
    code,
    reason,
    totalAmountQms,
    estimatedGasReserveQms,
    confirmedSpent24hQms,
    dailyLimitQms,
  });

  if (params.isTxInFlight) {
    return fail(
      'CONCURRENT_TX',
      'Another live transaction is currently in progress. Wait for it to finish before submitting another.'
    );
  }

  if (!params.vaultRecord) {
    return fail('NO_WALLET', 'No wallet initialized.');
  }

  if (params.settings.emergencyFrozen) {
    return fail(
      'FROZEN',
      'Blocked: Emergency Freeze is active. Outgoing transfers are paused until you lift the freeze.'
    );
  }

  if (params.vaultRecord.ephemeralPreview) {
    return fail(
      'PREVIEW_SESSION',
      'Quick Preview sessions cannot sign live transactions. Create a passcode-protected wallet first.'
    );
  }

  if (params.enforceConnectedCheck !== false) {
    if (!params.chainConnected) {
      return fail(
        'CHAIN_UNAVAILABLE',
        'QMS Testnet RPC is currently unavailable. Wait for a verified connection before signing.'
      );
    }
    if (params.chainId !== QMS_NETWORK_CONFIG.chainId) {
      return fail(
        'CHAIN_MISMATCH',
        `Network mismatch: active chain must be QMS Testnet (${QMS_NETWORK_CONFIG.chainId}), got ${params.chainId ?? 'unknown'}.`
      );
    }
  }

  if (params.rows.length === 0) {
    return fail('INVALID_AMOUNT', 'Add at least one recipient.');
  }

  let totalAmountQms = 0;
  for (const row of params.rows) {
    const cleanTo = row.to.trim();
    if (!isValidAddressFormat(cleanTo)) {
      return fail('INVALID_RECIPIENT', 'Enter a valid 42-character 0x address in every row.');
    }

    let normalized: string;
    try {
      normalized = normalizeDecimalAmount(row.amount);
    } catch {
      return fail('INVALID_AMOUNT', 'Enter a valid positive QMS amount in every row.');
    }

    const numeric = Number(normalized);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      return fail('INVALID_AMOUNT', 'Enter a valid positive QMS amount in every row.');
    }

    if (params.settings.safeMode) {
      const trusted = params.trustedAddresses.some(
        (t) => t.address.toLowerCase() === cleanTo.toLowerCase()
      );
      if (!trusted) {
        return fail(
          'SAFE_MODE_BLOCKED',
          `Blocked by Safe Mode: ${shortenAddress(cleanTo, 6, 4)} is not in Trusted Addresses.`,
          totalAmountQms
        );
      }
    }

    totalAmountQms += numeric;
  }

  if (dailyLimitQms >= 0 && confirmedSpent24hQms + totalAmountQms > dailyLimitQms + 1e-12) {
    const remainingLimit = Math.max(0, dailyLimitQms - confirmedSpent24hQms);
    return fail(
      'DAILY_LIMIT_EXCEEDED',
      `Exceeds daily QMS Testnet spending limit (${dailyLimitQms.toLocaleString(undefined, {
        maximumFractionDigits: 6,
      })} QMS). Remaining allowance today: ${remainingLimit.toLocaleString(undefined, {
        maximumFractionDigits: 6,
      })} QMS.`,
      totalAmountQms
    );
  }

  const requiredTotal = totalAmountQms + estimatedGasReserveQms;
  if (requiredTotal > params.availableBalanceQms + 1e-12) {
    return fail(
      'INSUFFICIENT_FUNDS_WITH_GAS',
      `Total amount (${totalAmountQms.toFixed(6)} QMS) plus estimated gas reserve (~${estimatedGasReserveQms.toFixed(
        6
      )} QMS) exceeds your available balance (${params.availableBalanceQms.toFixed(6)} QMS).`,
      totalAmountQms
    );
  }

  return {
    allowed: true,
    totalAmountQms,
    estimatedGasReserveQms,
    confirmedSpent24hQms,
    dailyLimitQms,
  };
}
